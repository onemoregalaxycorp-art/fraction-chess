'use strict';
/* ИИ Fraction Chess.
   1) Быстрая оценка каждого действия «на 1 ход» (rank): материал, безопасность фигур, шах, мат (пат сопернику — поражение),
      наступление на лидера, уход от ничьих, план Великого механизма. Используется для порядка ходов и уровня «Обычная».
   2) Поиск на 3 или 5 полуходов вперёд (think): альфа-бета с итеративным углублением, таблицей позиций и досчётом
      взятий. Оценка позиции учитывает механики фракций (захваченные Хтонью фигуры, «жизни» Демонов, «Строй» Людей,
      перезарядку выстрелов, похищенные ходы, план Дварфов, подвижность — призывы и способности тоже считаются).
   Компьютер думает в отдельном потоке (js/ai-worker.js), поэтому поле не замирает. */
(function (FC) {
  // ценность фигуры: у механизмов своя (механизм-препятствие слабее настоящего слона/ладьи)
  const pv = d => d.value != null ? d.value : FC.VALUE[d.cls];
  const val = (G, q) => { const d = G.def(q); return d.royal ? 1000 : pv(d); };
  const dist = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
  const now = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
  const WIN = 100000;

  // материал стороны (без лидера); фигуры в объединении Хтони считаются все.
  // Захваченные Хтонью фигуры: заражённая работает на Хтонь (но погибнет при использовании), проклятая — частично
  function material(G, owner) {
    let s = 0;
    for (const { p } of G.allPieces()) {
      let k = 0;
      if (p.infBy) k = p.infBy.side === owner ? 0.7 : 0;
      else if (p.owner === owner) k = p.mind != null && p.mind !== owner ? 0.7 : 1;
      else if (p.mind === owner) k = 0.3;
      if (!k) continue;
      if (p.petrified) k *= 0.1;                  // окаменевшая фигура — только препятствие
      for (const t of G.partsOf(p)) { const d = FC.PIECES[t]; if (!d.royal) s += pv(d) * k; }
    }
    // подводные фигуры Рыболюдей живы, просто временно не на доске
    for (const u of G.players[owner].under || []) { const d = FC.PIECES[u.p.type]; if (!d.royal) s += pv(d); }
    return s;
  }
  const hasAnyMove = (G, owner) => G.hasAnyMove(owner);

  /* План Дварфов — Великий механизм: механическая пешка идёт к краю и становится механическим ферзём,
     Король создаёт Королевский механизм, они сходятся и объединяются. Чем ближе к цели — тем выше оценка. */
  function dwarfPlan(G, owner) {
    if (G.players[owner].faction !== 'dwarves') return 0;
    let v = 0;
    const mq = [], rm = [], um = [];
    for (const o of G.pieces(owner)) {
      const t = o.p.type;
      if (t === 'great_mech') v += 60;
      else if (t === 'mech_rook' || t === 'mech_bishop' || t === 'mech_knight') um.push(o);
      else if (t.startsWith('up_mech_')) v += 1.5;          // улучшенный механизм — цель слияния с Королевским механизмом
      else if (t === 'mech_queen') mq.push(o);
      else if (t === 'royal_mech') rm.push(o);
      else if (t === 'mech_pawn') {
        const dir = o.p.dir || G.players[owner].dir, prog = dir > 0 ? o.y : 7 - o.y;
        // новая механическая пешка у себя в лагере плану ничего не даёт — ценится только продвижение к краю
        v += Math.max(0, prog - 3) * 0.5 + (prog >= 5 ? 1.5 : 0) + (prog >= 6 ? 2.5 : 0);
      }
    }
    if (mq.length) v += 5 + (mq.length - 1);
    if (rm.length) v += mq.length ? 2 : 0.4;          // Королевский механизм ценен, когда есть механический ферзь для Великого механизма
    if (mq.length && rm.length) {
      let d = 9;
      for (const a of mq) for (const b of rm) d = Math.min(d, dist(a, b));
      v += Math.max(0, 7 - d) * 0.7;
    } else if (rm.length && um.length) {
      // без механического ферзя Королевский механизм идёт к обычному механизму, чтобы улучшить его
      let d = 9;
      for (const a of um) for (const b of rm) d = Math.min(d, dist(a, b));
      v += Math.max(0, 6 - d) * 0.15;
    }
    return v;
  }

  // применить действие и сразу разрешить отложенные выборы (призыв Импа, обязательный ход механизма…)
  function play(G, a) {
    a.apply(G);
    if (G.winner == null) G.checkEdges();          // пешка на краю любым способом превращается
    let p, g = 0;
    while (G.winner == null && (p = G.nextPending()) && g++ < 10) G.resolvePending(FC.AI.resolve(G, p));
    G.queue = [];
  }

  /* --- быстрая оценка всех действий стороны «на 1 ход» --- */
  // careless: «невнимательная» оценка (уровень «Новичок») — не замечает, что фигура встаёт под удар или остаётся без защиты
  function rank(G, owner, careless) {
    // действия, не тратящие ход (Галларцы), решаются отдельно (aiFree) — в оценке хода их нет
    const acts = G.allActions(owner).filter(a => !a.free);
    if (!acts.length) return [];
    const opp = 1 - owner;
    const T0 = G.threatSquares(opp);
    const ahead = material(G, owner) - material(G, opp);          // > 0 — мы впереди и ничья нам не нужна
    const quiet = G.quietPlies || 0;
    const L0 = G.leader(opp);
    const plan0 = dwarfPlan(G, owner), oppPlan0 = dwarfPlan(G, opp);
    const own0 = material(G, owner);
    const out = [];
    for (const a of acts) {
      let s = Math.random() * 0.4;
      const mover = a.mover || G.at(a.from[0], a.from[1]), md = G.def(mover), mv = pv(md);   // a.mover — фигура не на клетке доски (dev-фракция)
      if (a.kind === 'capture' || a.kind === 'ranged') {
        for (const [hx, hy] of (a.hits || [[a.x, a.y]])) {
          const q = G.at(hx, hy); if (!q) continue;
          s += q.owner === owner ? -val(G, q) * 1.5 : val(G, q) * 1.2;
        }
      }
      if (a.kind === 'convert') { const q = G.at(a.x, a.y); if (q) s += (pv(G.def(q)) || 0) * 1.6; }
      if (a.kind === 'summon' && a.revive) s += 50;
      if (a.kind === 'revive') s += 2.5;
      if (a.stolen) s -= 0.2;
      if (md.cls === 'pawn' && a.kind === 'move') s += 0.25;
      if (md.royal && a.kind === 'move') s -= 0.3;
      const from = { x: a.from[0], y: a.from[1] };

      // последствия хода: безопасность, шах, мат, пат, ничья
      const snap = G.snapshot();
      const pid = mover.id;
      const wasAttacked = T0.has(a.from[0] + ',' + a.from[1]);
      a.apply(G);
      if (G.winner == null) G.checkEdges();
      if (G.winner === owner) s += WIN;                             // победа прямо сейчас
      // реальная прибавка или убыль своей армии: призыв, который лишь заменяет старый механизм, ничего не даёт;
      // своя фигура, пропавшая по собственной вине (разобранный механизм, ушедшая в жертву плоть), — потеря
      const dOwn = material(G, owner) - own0;
      if (a.kind === 'summon' || a.kind === 'revive') s += dOwn * 0.3;
      // (прибавка тоже в зачёт: улучшение механизма Королевским механизмом, превращение пешки)
      else if (a.kind !== 'capture' && a.kind !== 'ranged' && a.kind !== 'convert' && !a.merge && !a.split) s += dOwn;
      // продвинуть свой план Великого механизма / сорвать план соперника-Дварфов
      // (Великий механизм — лишь один из путей к победе: план весит меньше, чем материал и атака на лидера)
      if (plan0 || oppPlan0 || G.players[owner].faction === 'dwarves') s += ((dwarfPlan(G, owner) - plan0) + (oppPlan0 - dwarfPlan(G, opp)) * 0.8) * 0.5;
      const T = G.threatSquares(opp);
      const f = G.find(pid);
      // своя фигура исчезла после собственного хода (механизм разрушился после взятия и т. п.) — это потеря
      // (дешёвый механизм, разрушившийся после взятия, — потеря меньше: его можно создать заново)
      // (но не когда фигура превратилась во что-то не хуже — слияние в улучшенный механизм)
      if (!f && mover.owner === owner && !a.merge && !a.split && G.winner !== owner && dOwn < 0) s -= mv * (md.mech ? 0.6 : 1.1);
      if (careless) { /* опасность не замечает */ }
      else if (f && T.has(f.x + ',' + f.y) && !md.royal) s -= mv * 0.85;
      else if (wasAttacked && !md.royal) s += mv * 0.4;
      // другие свои фигуры под боем после хода (зевок)
      let hang = 0;
      for (const o of G.pieces(owner)) {
        if (o.p.id === pid || G.def(o.p).royal) continue;
        if (!careless && T.has(o.x + ',' + o.y)) hang = Math.max(hang, pv(G.def(o.p)));
      }
      s -= hang * 0.35;
      // без правила шаха (Демоны) лидера можно подставить — не оставлять его под ударом
      if (G.faction(owner).noCheck && G.winner == null) {
        const l = G.leader(owner);
        if (l && T.has(l.x + ',' + l.y)) s -= 900;
      }
      if (G.winner == null) {
        const check = G.leaderThreatened(opp);
        if (check) s += 1.5;
        // у соперника не останется ни одного допустимого хода: под шахом — это мат (победа),
        // без шаха — пат, а поставивший пат проигрывает
        if (G.queue.length === 0 && !hasAnyMove(G, opp)) s += check ? 10000 : -10000;
        // наступление: фигуры (кроме пешек и лидера) подбираются к вражескому лидеру
        const L = G.leader(opp);
        if (L && f && L0 && !md.royal && md.cls !== 'pawn') s += (dist(from, L0) - dist(f, L)) * 0.12;
        // ничья — не цель: избегаем повторения позиции, особенно когда впереди
        const t = G.turn; G.turn = opp;
        const rep = (G.reps && G.reps[G.positionKey()]) || 0;
        G.turn = t;
        if (rep >= FC.REPETITION_LIMIT - 1) s -= ahead >= 0 ? 60 : 5;
        else if (rep >= 1) s -= ahead >= 0 ? 1.5 : 0.3;
        // правило 50 ходов: чем ближе к ничьей, тем ценнее взятие или ход пешкой
        if (quiet > 40 && ahead >= 0 && (a.kind === 'capture' || a.kind === 'ranged' || md.cls === 'pawn')) s += (quiet - 40) * 0.08;
      }
      G.restore(snap);
      // выгодное взятие важнее создания механизмов и спокойных ходов
      if ((a.kind === 'capture' || a.kind === 'ranged') && s > 0.5) s += 0.8;
      out.push({ a, s });
    }
    out.sort((u, v) => v.s - u.s);
    return out;
  }

  /* ===================== Поиск на N полуходов вперёд =====================
     Альфа-бета (негамакс) с итеративным углублением 1…N, таблицей уже просчитанных позиций,
     «ходами-убийцами» и историей удачных ходов для порядка перебора. На последнем уровне —
     досчёт взятий (размены доигрываются до конца, чтобы не оценивать позицию посреди размена).
     Внутри поиска ходы генерируются без полной проверки легальности (это главная экономия):
     ход, после которого свой лидер под ударом, просто отбрасывается после выполнения. */
  const CENTER = (x, y) => 3.5 - Math.max(Math.abs(x - 3.5), Math.abs(y - 3.5));

  // ценность фигур, которые у этой фракции нельзя терять (у Демонов нет шаха: Призыватель и Король демонов — «жизни»)
  function royalWorth(G, owner) { return G.faction(owner).noCheck ? 7 : 0; }

  // материал + «жизни» Демонов — для быстрых отсечений
  function quickMat(G, s) {
    let w = material(G, s);
    const rw = royalWorth(G, s), F = G.faction(s);
    if (rw) for (const { p } of G.pieces(s)) if (G.def(p).royal || p.type === F.heir) w += rw;
    return w;
  }
  /* Дварфы: Великий механизм — не единственный путь к победе. Собранный механизм почти выигрывает (+30),
     а подготовка к нему (продвижение механических пешек, механический ферзь, Королевский механизм) ограничена
     и весит меньше, когда Дварфы и так впереди по материалу: тогда выгоднее давить на лидера и ставить мат. */
  function planScore(G, s) {
    const plan = dwarfPlan(G, s);
    if (!plan) return 0;
    const gm = G.pieces(s).some(o => o.p.type === 'great_mech') ? 1 : 0;
    const prep = Math.min(plan - gm * 60, 6);
    const ahead = material(G, s) - material(G, 1 - s);
    return gm * 30 + prep * (ahead >= 3 ? 0.15 : 0.3);
  }
  // фигуры Хтони со сдвигом линий: десятки вариантов «Искажения» — в оценке подвижности их не перебираем
  const SHIFTERS = new Set(['tx', 'xal']);
  // сырые (без проверки шаха) действия стороны; forEval — для подсчёта подвижности (без дорогих сдвигов линий)
  function rawActs(G, side, capsOnly, forEval) {
    const r = [];
    for (const { x, y, p } of G.acting(side))
      for (const m of ['normal', 'special']) {
        if (forEval && m === 'special' && G.partsOf(p).some(t => SHIFTERS.has(t))) { r.extra = (r.extra || 0) + 6; continue; }
        const acts = G.actionsFor(x, y, m, { side }).acts;
        for (const a of acts) if (!a.free && (!capsOnly || isGain(G, a))) r.push(a);
      }
    return r;
  }
  // окончание хода без дорогих проверок (мат/пат поиск находит сам — у стороны не окажется ходов)
  function endFast(G) {
    const cur = G.turn;
    for (const { p } of G.pieces(cur)) if (p.cooldown > 0) p.cooldown--;
    const CF = G.faction(cur); if (CF.onEndTurn) CF.onEndTurn(G, cur);
    G.players[cur].acted = false; G.players[cur].noKingCap = false;
    for (const { p } of G.allPieces()) if (p.cursedBy === cur && p.cursedTtl > 0) { p.cursedTtl--; if (!p.cursedTtl) p.cursedBy = -1; }
    G.curses = G.curses.filter(c => c.owner !== cur || --c.ttl > 0);
    G.turn = 1 - cur; G.turnNo++;
    const t = G.turn;
    const NF = G.faction(t); if (G.winner == null && NF.onTurnStart) NF.onTurnStart(G, t);
    if (G.winner == null && G.pieces(t).some(o => o.p.type === 'great_mech' && o.p.born < G.turnNo)) G.winner = t;
  }

  /* Оценка позиции с точки зрения стороны side. Кроме материала учитывает:
     подвижность (сколько действий доступно — в том числе призывы, выстрелы, сдвиги линий, похищенные ходы),
     продвижение пешек к превращению, центр, безопасность лидера, захваченные Хтонью фигуры,
     перезарядку дальних атак, «Строй» Людей, план Великого механизма Дварфов, «жизни» Демонов. */
  function evaluate(G, side, box) {
    if (G.winner === side) return WIN;
    if (G.winner === 1 - side) return -WIN;
    if (G.winner === -1) return 0;
    const opp = 1 - side;
    let v = 0;
    for (const s of [side, opp]) {
      const sg = s === side ? 1 : -1, F = G.faction(s), dir = G.players[s].dir;
      let w = material(G, s) + planScore(G, s), cd = 0;
      const L = G.leader(s), O = FC.AI.opts || {};
      for (const { p, x, y } of G.pieces(s)) {
        if (p.infBy) continue;
        const d = G.def(p);
        if (d.royal || (F.heir && p.type === F.heir)) { w += royalWorth(G, s); continue; }
        if (d.cls === 'pawn') {
          const prog = (p.dir || dir) > 0 ? y : 7 - y;             // продвижение к краю превращения
          w += prog >= 3 ? (prog - 2) * (prog - 2) * 0.04 : 0;
        } else if (d.cls === 'knight' || d.cls === 'bishop') w += CENTER(x, y) * 0.06;
        if (p.cooldown > 0) { w -= 0.15; cd++; }                   // дальняя атака перезаряжается
        if (p.stolen) w += 0.25;                                   // у фигуры Демонов есть похищенный ход
        if (F.borrowMoves) {                                       // Люди: «Строй» — соседние свои фигуры дают ходы
          for (const [dx, dy] of FC.ALL8) { const n = G.at(x + dx, y + dy); if (n && n.owner === s && n.type !== p.type) w += 0.04; }
        }
      }
      // подвижность: сколько действий доступно (дешёвая оценка без проверки шаха)
      const all = rawActs(G, s, false, true);
      if (O.mobCap) {
        // подвижность одной фигуры считается не больше чем за 20 ходов: иначе десятки телепортаций Архимага
        // перевешивают всё остальное, и компьютер «гуляет» одной фигурой (у ферзя в центре — до 27 ходов,
        // поэтому порог не ниже 20: при 12 компьютер переставал ценить активность ферзей и ладей)
        const per = new Map();
        for (const a of all) if (a.from) { const k = a.from[0] * 8 + a.from[1]; per.set(k, (per.get(k) || 0) + 1); }
        let mob = all.extra || 0; for (const n of per.values()) mob += Math.min(n, 20);
        w += mob * 0.025;
      } else w += (all.length + (all.extra || 0)) * 0.025;
      // несколько стрелков на перезарядке одновременно — сторона на ход почти без защиты
      if (O.cdCluster && cd >= 2) w -= (cd - 1) * 0.2;
      // лидер, который не берёт ходом (Эльфийская королева), беззащитен перед подошедшей вплотную фигурой
      if (O.leaderMelee && L && G.def(L.p).meleeless) {
        for (const [dx, dy] of FC.ALL8) { const n = G.at(L.x + dx, L.y + dy); if (n && n.owner !== s && !(n.infBy && n.infBy.side === s)) w -= 0.35; }
      }
      if (box && s === side) box.caps = all.filter(a => isGain(G, a));
      // Орки: угрозы цепочки шашечных взятий (две и больше вражеских фигур одним ходом, в т.ч. шах лидеру
      // последним взятием), и прикрытие Шамана своими фигурами
      if (G.players[s].faction === 'orcs') {
        let dbl = 0;
        for (const a of all) if (a.hits && a.hits.length >= 2) dbl++;
        w += Math.min(dbl, 4) * 0.12;
        if (L) {
          let guard = 0;
          for (const [dx, dy] of FC.ALL8) { const n = G.at(L.x + dx, L.y + dy); if (n && n.owner === s && !n.infBy) guard++; }
          w += Math.min(guard, 3) * 0.1;
        }
      }
      // безопасность лидера: сколько соседних клеток бьёт соперник
      if (L && !F.noCheck) {
        const T = G.threatSquares(1 - s);
        let around = 0;
        for (const [dx, dy] of FC.ALL8) if (T.has((L.x + dx) + ',' + (L.y + dy))) around++;
        w -= around * 0.18;                                       // давление на лидера — путь к мату для любой фракции
        if (T.has(L.x + ',' + L.y)) w -= 0.4;
      }
      v += sg * w;
    }
    return v;
  }

  // ход внутри поиска: выполнить, разрешить отложенные выборы, проверить, не остался ли свой лидер под ударом
  function makeMove(G, a, side) {
    const kb = G.fieldsOn ? G.kingSpots() : null;
    a.apply(G);
    if (kb && G.winner == null && G.kingEnteredField(kb)) return false;   // король не может войти в подавляющее поле
    if (G.winner == null) G.checkEdges();
    let p, g = 0;
    while (G.winner == null && (p = G.nextPending()) && g++ < 10) G.resolvePending(resolve(G, p));
    G.queue = [];
    if (G.winner == null && G.leaderThreatened(side)) return false;   // нелегальный ход: свой лидер под ударом
    if (G.winner == null) endFast(G);
    return true;
  }
  function isCap(a) { return a.kind === 'capture' || a.kind === 'ranged' || a.kind === 'convert'; }
  // взятие, которое бьёт фигуру соперника (у Демонов много взятий своих фигур — это не размен, а обычный ход)
  function isGain(G, a) {
    if (!isCap(a)) return false;
    const me = G.turn;
    for (const [hx, hy] of (a.hits || [[a.x, a.y]])) { const q = G.at(hx, hy); if (q && q.owner !== me && !(q.infBy && q.infBy.side === me)) return true; }
    return false;
  }
  const moveKey = a => a.kind + (a.from ? a.from.join('') : '') + '>' + a.x + a.y + '#' + (a.label || '').length + (a.dist || '') + (a.part ? 'p' : '');
  // предварительная ценность хода для порядка перебора (без выполнения)
  function orderScore(G, a, S, ply) {
    let s = 0;
    if (isCap(a)) {
      for (const [hx, hy] of (a.hits || [[a.x, a.y]])) { const q = G.at(hx, hy); if (q) s += (q.owner === G.turn ? -1 : 1) * Math.min(val(G, q), 20) * 10; }
      const m = a.from && G.at(a.from[0], a.from[1]); if (m) s += 50 - Math.min(pv(G.def(m)), 20);
      s += isGain(G, a) ? 1000 : -100;                               // взятие своей фигуры — в конец
    } else {
      if (a.kind === 'summon' || a.kind === 'revive') s += 300;
      const k = moveKey(a);
      if (S.killers[ply] && S.killers[ply].includes(k)) s += 500;
      s += Math.min(200, S.history.get(k) || 0);
      if (a.merge) s += 40;

    }
    return s;
  }
  class Timeout { }
  const SHARED = { tt: new Map(), ev: new Map() };

  function negamax(G, S, depth, alpha, beta, ply) {
    if ((++S.nodes & 127) === 0 && now() > S.deadline) throw new Timeout();
    const side = G.turn;
    if (depth <= 0) return quiesce(G, S, alpha, beta, ply, 4);
    const key = G.positionKey(), tt = S.tt.get(key);
    let ttMove = null;
    if (tt) {
      ttMove = tt.move;
      if (tt.depth >= depth) {
        if (tt.flag === 0) return tt.v;
        if (tt.flag === 1 && tt.v >= beta) return tt.v;
        if (tt.flag === 2 && tt.v <= alpha) return tt.v;
      }
    }
    // возрождение Короля демонов и другие особые случаи — через полную проверку правил
    const acts = G.players[side].reviveDue ? G.allActions(side).filter(a => !a.free) : rawActs(G, side);
    const sc = acts.map(a => ({ a, s: (ttMove && moveKey(a) === ttMove ? 1e6 : 0) + orderScore(G, a, S, ply) }));
    sc.sort((u, v) => v.s - u.s);
    // ширина перебора: все взятия + лучшие спокойные ходы (чем глубже, тем уже)
    // (ответы соперника — полностью: иначе можно пропустить его тихий матующий ход)
    const quietMax = ply <= 1 ? Infinity : ply === 2 ? 20 : ply === 3 ? 10 : 6;
    let quiet = 0, shifts = 0;
    const shiftMax = ply <= 1 ? 16 : ply === 2 ? 6 : 3;   // сдвиги линий Хтони: их десятки — глубже берём лучшие
    const a0 = alpha;
    let best = -Infinity, bestMove = null, legal = 0;
    for (const { a } of sc) {
      const cap = isGain(G, a);
      if (!cap && !(ttMove && moveKey(a) === ttMove)) {
        if (a.line) { if (shifts >= shiftMax && legal) continue; shifts++; }
        else { if (quiet >= quietMax && legal) continue; quiet++; }
      }
      const snap = G.snapshot();
      let v;
      try {
        if (!makeMove(G, a, side)) continue;
        legal++;
        if (G.winner != null) v = G.winner === side ? WIN - ply : G.winner === -1 ? 0 : -(WIN - ply);
        else if (legal === 1) v = -negamax(G, S, depth - 1, -beta, -alpha, ply + 1);
        else {
          // остальные ходы сначала проверяются «узким окном»; поздние спокойные — ещё и на 1 полуход мельче
          const r = cap || depth < 2 || legal <= 3 ? 0 : Math.min(depth - 1, legal > 10 && depth >= 3 ? 2 : 1);
          v = -negamax(G, S, depth - 1 - r, -alpha - 0.01, -alpha, ply + 1);
          if (v > alpha && r) v = -negamax(G, S, depth - 1, -alpha - 0.01, -alpha, ply + 1);
          if (v > alpha && v < beta) v = -negamax(G, S, depth - 1, -beta, -alpha, ply + 1);
        }
      } finally { G.restore(snap); }
      if (v > best) { best = v; bestMove = a; }
      if (v > alpha) alpha = v;
      if (alpha >= beta) {
        if (!cap) {
          const k = moveKey(a), kl = S.killers[ply] = S.killers[ply] || [];
          if (!kl.includes(k)) { kl.unshift(k); kl.length = Math.min(kl.length, 2); }
          S.history.set(k, (S.history.get(k) || 0) + depth * depth);
        }
        break;
      }
    }
    // некуда ходить: под шахом — мат (поражение); без шаха — пат, и проигрывает тот, кто его поставил
    if (!legal) return G.leaderThreatened(side) || (G.players[side].reviveDue && !G.reviveOptions(side).raw) ? -(WIN - ply) : WIN - ply;
    S.tt.set(key, { depth, v: best, flag: best <= a0 ? 2 : best >= beta ? 1 : 0, move: bestMove && moveKey(bestMove) });
    return best;
  }
  // досчёт взятий: позиция оценивается только когда размены закончились
  function quiesce(G, S, alpha, beta, ply, left) {
    if ((++S.nodes & 127) === 0 && now() > S.deadline) throw new Timeout();
    const side = G.turn;
    // шах: оценивать позицию нельзя — перебираем все защиты; если их нет, это мат
    if (left > 0 && G.leaderThreatened(side)) {
      let best = -(WIN - ply);
      for (const a of rawActs(G, side)) {
        const snap = G.snapshot();
        let v;
        try {
          if (!makeMove(G, a, side)) continue;
          if (G.winner != null) v = G.winner === side ? WIN - ply : G.winner === -1 ? 0 : -(WIN - ply);
          else v = -quiesce(G, S, -beta, -Math.max(alpha, best), ply + 1, left - 1);
        } finally { G.restore(snap); }
        if (v > best) best = v;
        if (best >= beta) return best;
      }
      return best;
    }
    const key = G.positionKey();
    // оценка позиции кэшируется; список взятий берём из той же оценки (действия годятся только для этой позиции сейчас)
    let stand = S.ev.get(key), fresh = null;
    if (stand == null) {
      // быстрая проверка по материалу: позиция и так намного лучше нужного — точная оценка не нужна
      const quick = quickMat(G, side) - quickMat(G, 1 - side);
      if (quick - 3 >= beta) return quick - 3;
      const box = {}; stand = evaluate(G, side, box); fresh = box.caps; S.ev.set(key, stand);
    }
    if (stand >= beta || left <= 0) return stand;
    if (stand > alpha) alpha = stand;
    const caps = (fresh || rawActs(G, side, true)).map(a => ({ a, s: orderScore(G, a, S, ply) })).sort((u, v) => v.s - u.s);
    for (const { a } of caps) {
      const snap = G.snapshot();
      let v;
      try {
        if (!makeMove(G, a, side)) continue;
        if (G.winner != null) v = G.winner === side ? WIN - ply : G.winner === -1 ? 0 : -(WIN - ply);
        else v = -quiesce(G, S, -beta, -alpha, ply + 1, left - 1);
      } finally { G.restore(snap); }
      if (v >= beta) return v;
      if (v > alpha) alpha = v;
    }
    return alpha;
  }

  /* Корень: точный список допустимых ходов, итеративное углубление до maxDepth в пределах времени */
  function think(G, owner, maxDepth, budgetMs) {
    const R = rank(G, owner);
    if (!R.length) return null;
    if (R[0].s >= WIN / 2) return R[0].a;                         // мгновенная победа
    // таблица позиций и оценок сохраняется между ходами (позиции повторяются), пока не разрастётся
    if (SHARED.tt.size > 150000) SHARED.tt.clear();
    if (SHARED.ev.size > 100000) SHARED.ev.clear();
    // Время: жёсткий предел — budgetMs + до 1 с (при 9 с — не больше 10 с на ход). Новую глубину начинаем, только если
    // прошло меньше половины бюджета: следующая глубина обычно в 3–5 раз дольше предыдущей.
    // Глубину 2 (свой ход + любой ответ соперника) досчитываем всегда — иначе компьютер не видит даже мата в 1 ход
    // (так «зевала» Хтонь с её десятками «Искажений» при малом времени): на неё даётся до 3 бюджетов, но не больше 2,5 с сверх обычного.
    const legacy = !!FC.AI.legacyTime;                               // прежний учёт времени — только для сравнения версий
    const t0 = now(), hardSpan = legacy ? budgetMs * 2 : budgetMs + Math.min(1000, budgetMs * 0.5);
    const S = { deadline: t0 + (legacy ? hardSpan : Math.max(hardSpan, Math.min(budgetMs * 3, budgetMs + 2500))), nodes: 0, tt: SHARED.tt, ev: SHARED.ev, killers: [], history: new Map() };
    // «Мастер» (5) считает глубже, если хватает времени
    if (maxDepth >= 5 && !legacy) maxDepth = Math.max(maxDepth, FC.AI.masterMax || 5);
    const soft = legacy ? budgetMs : budgetMs * 0.5;
    const s0 = G.snapshot(), turn0 = G.turn;
    const order = R.map(r => ({ a: r.a, s: r.s, v: -Infinity }));
    let best = order[0].a, done = 0, bestV = null, top = [];
    const ahead = material(G, owner) - material(G, 1 - owner);
    // Хтонь: «Искажений» у корня бывает 80 и больше. Глубже 1 полухода считаем только лучшие из них
    // (по оценке прошлой глубины) — иначе даже глубина 2 занимает больше секунды и мат в 1 ход остаётся незамеченным
    const ROOT_SHIFTS = 24;
    let alpha = -Infinity, bestHere = null, firstDone = false;
    try {
      G.turn = owner;
      for (let depth = 1; depth <= maxDepth; depth++) {
        if (depth > 2 && now() > t0 + soft) break;
        alpha = -Infinity; bestHere = null; firstDone = false;
        let i = 0, shifts = 0;
        for (const o of order) {
          if (!legacy && depth >= 2 && o.a.line && !(o.a === best) && ++shifts > ROOT_SHIFTS) continue;
          const snap = G.snapshot(), gain = isGain(G, o.a);
          let v;
          try {
            if (!makeMove(G, o.a, owner)) { o.v = -WIN * 2; continue; }
            i++;
            if (G.winner != null) v = G.winner === owner ? WIN : G.winner === -1 ? 0 : -WIN;
            else {
              const rep = (G.reps && G.reps[G.positionKey()]) || 0;
              if (i === 1) v = -negamax(G, S, depth - 1, -Infinity, Infinity, 1);
              else {
                // остальные ходы: сначала «узким окном» — может ли ход оказаться лучше найденного;
                // поздние спокойные ходы на большой глубине — сначала на полуход мельче
                const r = !gain && depth >= 4 && i > 8 ? 1 : 0;
                v = -negamax(G, S, depth - 1 - r, -alpha - 0.01, -alpha, 1);
                if (v > alpha && r) v = -negamax(G, S, depth - 1, -alpha - 0.01, -alpha, 1);
                if (v > alpha) v = -negamax(G, S, depth - 1, -Infinity, -alpha, 1);
              }
              // уход от повторения позиции, когда мы впереди
              if (rep >= FC.REPETITION_LIMIT - 1) v -= ahead >= 0 ? 50 : 0;
              else if (rep >= 1 && ahead > 0) v -= 0.5;
            }
          } finally { G.restore(snap); }
          // лучший ход — только если он действительно лучше (оценки «узким окном» — лишь верхняя граница);
          // быстрая оценка влияет только на порядок перебора на следующей глубине
          o.v = v + o.s * 0.0005;
          if (v > alpha) { alpha = v; bestHere = o.a; }
          firstDone = true;
        }
        if (bestHere) { best = bestHere; done = depth; bestV = alpha; }
        if (depth >= 2) S.deadline = Math.min(S.deadline, t0 + hardSpan);   // запас на глубину 2 больше не нужен
        order.sort((u, v) => v.v - u.v);                             // лучшие варианты — первыми на следующей глубине
        // для объяснения хода: лучшие кандидаты этой глубины (у всех, кроме первого, оценка — лишь верхняя граница)
        if (bestHere) top = order.slice(0, 4).filter(o => o.v > -WIN * 2).map(o => ({ label: o.a.label, from: o.a.from, x: o.a.x, y: o.a.y, v: Math.round(o.v * 100) / 100 }));
        for (const o of order) o.v = -Infinity;
        if (alpha >= WIN - 50) break;                                // найден форсированный выигрыш
      }
    } catch (e) {
      if (!(e instanceof Timeout)) throw e;                          // время вышло — берём лучший ход последней полной глубины
      // …или недосчитанной: первым на ней идёт прежний лучший ход, и если он (или найденный лучше) уже точно оценён,
      // эта оценка надёжнее прошлой глубины (так компьютер замечает, что прежний лучший ход ведёт под мат)
      if (!legacy && firstDone && bestHere && alpha > -WIN / 2) { best = bestHere; bestV = alpha; done += 0.5; }
    } finally { G.restore(s0); G.turn = turn0; }
    FC.AI.last = { depth: done, nodes: S.nodes, score: bestV, top, ms: Math.round(now() - t0) };
    return best;
  }

  /* Отложенные выборы (клетка призыва Импа и т. п.): ближе к вражескому лидеру */
  function resolve(G, pend) {
    if (pend.kind === 'options') return pend.options[pend.aiPick || 0];
    const L = G.leader(1 - pend.owner);
    if (!L) return pend.cells[0];
    let best = pend.cells[0], bd = 99;
    for (const c of pend.cells) { const d = dist(c, L); if (d < bd) { bd = d; best = c; } }
    return best;
  }

  /* Компьютер думает в отдельном потоке (js/ai-worker.js), чтобы 3D-поле не замирало.
     Если поток недоступен (страница открыта с диска), думает здесь же. */
  let worker = null, workerOk = true, reqId = 0;
  const waiting = new Map();
  function getWorker() {
    if (!workerOk || typeof Worker === 'undefined' || typeof location === 'undefined' || location.protocol === 'file:') return null;
    if (worker) return worker;
    try {
      worker = new Worker('js/ai-worker.js');
      worker.onmessage = e => { const w = waiting.get(e.data.id); if (w) { waiting.delete(e.data.id); w(e.data); } };
      worker.onerror = () => { workerOk = false; worker = null; for (const w of waiting.values()) w({ fail: true }); waiting.clear(); };
    } catch (e) { workerOk = false; worker = null; }
    return worker;
  }
  function chooseAsync(G, owner) {
    const w = getWorker();
    if (!w || G.queue.length || FC.AI.depth < 3) return Promise.resolve(FC.AI.choose(G, owner));
    const id = ++reqId, snap = G.snapshot(true);
    snap.queue = [];
    return new Promise(res => {
      waiting.set(id, r => {
        if (r.fail || r.idx == null) { res(FC.AI.choose(G, owner)); return; }
        const acts = G.allActions(owner), a = acts[r.idx];
        FC.AI.last = r.last;
        res(a && a.label === r.label ? a : FC.AI.choose(G, owner));   // позиция не совпала — думаем здесь
      });
      w.postMessage({ id, f: G.players.map(p => p.faction), snap, owner, depth: FC.AI.depth, budget: FC.AI.budgetMs, extra: FC.WORKER_EXTRA || null });
    });
  }

  /* Компьютер не знает, какая Великая устрица Рыболюдей настоящая: думает в позиции, где настоящей
     назначена случайная из трёх, а потом находит то же действие в настоящей позиции. */
  function hidden(G, owner, fn) {
    const os = FC.oysterSecret ? FC.oysterSecret(G, 1 - owner) : null;
    if (!os || os.length < 2) return fn();
    const real = os.find(p => p.type === 'oyster'), pick = os[Math.floor(Math.random() * os.length)];
    if (!real || pick === real) return fn();
    const s0 = G.snapshot();
    let a;
    try {
      real.type = 'oyster_ill'; real.illusion = true;
      pick.type = 'oyster'; delete pick.illusion;
      // подводные фигуры хранятся копиями в players — меняем и там
      for (const u of G.players[1 - owner].under || []) {
        if (u.p.id === real.id) { u.p.type = 'oyster_ill'; u.p.illusion = true; }
        else if (u.p.id === pick.id) { u.p.type = 'oyster'; delete u.p.illusion; }
      }
      a = fn();
    } finally { G.restore(s0); }
    if (!a) return a;
    const key = b => [b.kind, b.x, b.y, String(b.from), b.label].join('|');
    // в угаданной позиции ход мог быть допустим, а в настоящей — нет (король встаёт рядом с настоящей устрицей):
    // тогда думаем без догадки
    return G.allActions(owner).find(b => key(b) === key(a)) || fn();
  }

  // действия, не тратящие ход (откат Галларцев, лишний прыжок Хомяка): решает сама фракция
  function freeFirst(G, owner) {
    const F = G.faction(owner);
    if (!F.aiFree || G.queue.length) return null;
    try { return F.aiFree(G, owner); } catch (e) { return null; }
  }
  FC.AI = {
    hasAnyMove,
    depth: 5,                 // 1 — быстрая оценка на 1 ход; 3 и 5 — поиск на столько полуходов вперёд
    // ВРЕМЕННО (проверка): 9 с на ход, жёсткий предел — 10 с (было 3 с, не больше 6 с)
    budgetMs: 9000,
    masterMax: 8,             // «Мастер» углубляется до 8 полуходов, пока хватает времени
    // улучшения оценки позиции (можно выключить для сравнения со старой версией)
    opts: { mobCap: true, cdCluster: true, leaderMelee: true },
    // очистить запомненные позиции и оценки (нужно при смене opts — оценки становятся другими)
    reset() { SHARED.tt.clear(); SHARED.ev.clear(); },
    rank, dwarfPlan, evaluate, resolve, chooseAsync, think,
    // уровень «Новичок»: лучший ход по невнимательной оценке на 1 ход (опасность для своих фигур не учитывается)
    chooseCareless(G, owner) { return freeFirst(G, owner) || hidden(G, owner, () => { const R = rank(G, owner, true); return R.length ? R[0].a : null; }); },
    choose(G, owner) {
      return freeFirst(G, owner) || hidden(G, owner, () => {
        const R = rank(G, owner);
        if (!R.length) return null;
        if (FC.AI.depth < 3 || R[0].s >= WIN / 2) return R[0].a;
        return think(G, owner, FC.AI.depth, FC.AI.budgetMs) || R[0].a;
      });
    }
  };
})((typeof window !== 'undefined' ? window : globalThis).FC);
