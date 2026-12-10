'use strict';
/* FRACTION CHESS — рейтинговая игра: общая часть для браузера и сервера (Supabase Edge Function).
   Сервер держит у себя список ходов партии и проверяет каждый новый ход тем же движком правил, что и игра:
   прогоняет партию с начала и ищет присланное действие среди допустимых. Невозможный ход не пройдёт.
   Здесь же — часы, правила отключения, рейтинг Glicko-2 и разбор партии для аналитики.
   Ход передаётся так же, как в игре с другом: { t:'act', src:[x,y]|null, sig, n, h } или { t:'pend', i, h }. */
(function (root) {
  const FC = root.FC;
  const R = FC.Ranked = FC.Ranked || {};

  // правила рейтинговых партий (утверждены 04.12.2026)
  R.RULES = {
    clockMs: 20 * 60 * 1000,      // 20 минут на всю партию каждому игроку; кончилось время — поражение
    startGraceMs: 8000,           // часы первого хода стартуют после броска монеты
    dcEarlyMs: 60 * 1000,         // отключился в первых 5 ходах (каждой стороны) — поражение через 1 минуту
    dcLateMs: 2 * 60 * 1000,      // позже — через 2 минуты
    earlyTurns: 10                // «первые 5 ходов» = 10 полуходов (turnNo ≤ 10)
  };

  /* ---------- поиск действия по ссылке (как в сетевой игре с другом) ---------- */
  const actSig = a => JSON.stringify([a.kind, a.x, a.y, a.from, a.label, a.dir, a.dist, a.part, a.alt, a.line, a.revive]);
  const syncKey = G => [G.turnNo, G.turn, G.history.length, G.queue.length].join(':');
  function actList(G, sx, sy) {
    const r = [];
    if (sx != null && G.at(sx, sy)) for (const m of ['normal', 'special']) r.push(...G.legalActionsFor(sx, sy, m).acts);
    return r;
  }
  function find(G, m) {
    const list = m.src ? actList(G, m.src[0], m.src[1]) : G.allActions(G.turn);
    const same = list.filter(b => actSig(b) === m.sig);
    return same[m.n] || null;
  }
  /* Быстрый повтор уже проверенных ходов: список действий строится без проверки «не подставит ли ход лидера под шах»
     (это самая дорогая часть). Чтобы найти то же действие, при проверке хода запоминается его номер m.r
     среди действий с той же подписью в таком «сыром» списке. */
  function raw(G, fn) {
    G.isLegal = () => true; G.givesMate = () => false;
    try { return fn(); } finally { delete G.isLegal; delete G.givesMate; }
  }
  const rawList = (G, m) => raw(G, () => m.src ? actList(G, m.src[0], m.src[1]) : G.allActions(G.turn)).filter(b => actSig(b) === m.sig);
  function rawIndex(G, m, side) {
    const list = rawList(G, m);
    let k = -1;
    for (let j = 0; j < list.length; j++) {
      const b = list[j];
      if (G.isLegal(b, side) && !(b.noMate && G.givesMate(b, side)) && ++k === m.n) return j;
    }
    return -1;
  }
  // кто сейчас должен действовать: владелец ожидающего выбора или сторона, чей ход
  function actor(G) { const p = G.nextPending(); return p ? p.owner : G.turn; }
  // после действия — то же, что делает игра: ждать выбор, продолжить ход (действие «без траты хода») или передать ход
  function settle(G) {
    if (G.winner != null) { G.queue = []; return; }
    if (G.nextPending()) return;
    const la = G.lastAction;
    if (la && la.free) { G.lastAction = null; G.checkNoMoves(G.turn); return; }
    G.endTurn();
  }
  function newGame(f0, f1, first) {
    if (!FC.FACTIONS[f0] || !FC.FACTIONS[f1]) throw new Error('faction');
    const G = new FC.Game(f0, f1);
    G.turn = first;
    return G;
  }
  // применить ход стороны side; вернуть текст ошибки или null.
  // trusted — ход уже был проверен раньше (повтор партии на сервере): берётся быстрый путь по m.r
  function apply(G, m, side, trusted) {
    if (!m || typeof m !== 'object') return 'bad';
    if (G.winner != null) return 'over';
    if (side != null && actor(G) !== side) return 'not-your-turn';
    if (m.h != null && m.h !== syncKey(G)) return 'sync';
    const pend = G.nextPending();
    if (m.t === 'act') {
      if (pend) return 'pending';
      if (typeof m.sig !== 'string' || !Number.isInteger(m.n) || m.n < 0 || (m.src && !(Array.isArray(m.src) && m.src.length === 2 && m.src.every(Number.isInteger)))) return 'bad';
      let a = null;
      if (trusted && Number.isInteger(m.r)) a = rawList(G, m)[m.r] || null;
      else {
        a = find(G, m);
        if (a) { const r = rawIndex(G, m, G.turn); if (r >= 0) m.r = r; }
      }
      if (!a) return 'illegal';
      G.doAction(a);
    } else if (m.t === 'pend') {
      if (!pend) return 'no-pending';
      const list = pend.kind === 'cells' ? pend.cells : pend.options;
      if (!list || !Number.isInteger(m.i) || !list[m.i]) return 'illegal';
      G.resolvePending(list[m.i]);
    } else return 'bad';
    settle(G);
    return null;
  }
  // прогнать партию с начала; onPly(G, m, k) вызывается до каждого хода
  function replay(f0, f1, first, moves, onPly, onAfter, check) {
    const G = newGame(f0, f1, first);
    for (let k = 0; k < moves.length; k++) {
      const m = moves[k];
      if (onPly) onPly(G, m, k);
      const err = apply(G, m, m.s, !check);
      if (err) throw new Error('replay ' + k + ': ' + err);
      if (onAfter) onAfter(G, m, k);
    }
    return G;
  }

  /* ---------- часы и отключение ---------- */
  // сколько осталось у стороны side на момент now (у действующей стороны часы идут с turnSince)
  function clockLeft(match, side, now, G) {
    const c = side ? match.clock1 : match.clock0;
    if (G && actor(G) === side && G.winner == null) return c - Math.max(0, now - Date.parse(match.turn_since));
    return c;
  }
  function dcLimit(turnNo) { return turnNo <= R.RULES.earlyTurns ? R.RULES.dcEarlyMs : R.RULES.dcLateMs; }

  /* ---------- Glicko-2 (Glickman, 2012) ---------- */
  const G2 = 173.7178, TAU = 0.5;
  function glicko(me, opp, score) {
    const mu = (me.rating - 1500) / G2, phi = me.rd / G2, sigma = me.vol;
    const muj = (opp.rating - 1500) / G2, phij = opp.rd / G2;
    const g = 1 / Math.sqrt(1 + 3 * phij * phij / (Math.PI * Math.PI));
    const E = 1 / (1 + Math.exp(-g * (mu - muj)));
    const v = 1 / (g * g * E * (1 - E));
    const delta = v * g * (score - E);
    const a = Math.log(sigma * sigma), eps = 1e-6;
    const f = x => { const ex = Math.exp(x); return ex * (delta * delta - phi * phi - v - ex) / (2 * Math.pow(phi * phi + v + ex, 2)) - (x - a) / (TAU * TAU); };
    let A = a, B;
    if (delta * delta > phi * phi + v) B = Math.log(delta * delta - phi * phi - v);
    else { let k = 1; while (f(a - k * TAU) < 0) k++; B = a - k * TAU; }
    let fA = f(A), fB = f(B);
    for (let it = 0; Math.abs(B - A) > eps && it < 100; it++) {
      const C = A + (A - B) * fA / (fB - fA), fC = f(C);
      if (fC * fB <= 0) { A = B; fA = fB; } else fA /= 2;
      B = C; fB = fC;
    }
    const sig2 = Math.exp(A / 2);
    const phiStar = Math.sqrt(phi * phi + sig2 * sig2);
    const phiNew = 1 / Math.sqrt(1 / (phiStar * phiStar) + 1 / v);
    const muNew = mu + phiNew * phiNew * g * (score - E);
    return { rating: 1500 + G2 * muNew, rd: Math.max(30, Math.min(350, G2 * phiNew)), vol: sig2 };
  }

  /* ---------- разбор партии для аналитики ---------- */
  // по каждому ходу: кто, чем, какое действие, кого потерял каждый, время на ход; по партии — итоги
  function analyze(f0, f1, first, moves) {
    const sum = {
      plies: moves.length, turns: 0,
      lost: [{}, {}],            // какие фигуры потеряла каждая сторона: тип → число
      used: [{}, {}],            // чем ходили: тип фигуры → число действий
      acts: [{}, {}],            // какие действия: подпись → число (способности видны по подписи)
      ms: [[], []],              // время на каждый ход (мс)
      material: [],              // число фигур [белые, чёрные] после каждого полного хода
      firstBlood: null           // на каком ходу первое взятие
    };
    let before = null, mover = null;
    const ids = G => { const r = new Map(); for (const row of G.board) for (const p of row) if (p) { r.set(p.id, p); if (p.parts) for (const c of p.parts) r.set('c' + c.id, c); } return r; };
    const G = replay(f0, f1, first, moves, (G, m) => {
      before = ids(G);
      mover = m.t === 'act' && m.src ? G.at(m.src[0], m.src[1]) : null;
    }, (G, m) => {
      const s = m.s;
      if (m.ms != null && m.t === 'act') sum.ms[s].push(m.ms);
      if (m.t === 'act') {
        const type = mover ? mover.type : '?';
        sum.used[s][type] = (sum.used[s][type] || 0) + 1;
        const label = JSON.parse(m.sig)[4] || JSON.parse(m.sig)[0] || '?';
        sum.acts[s][label] = (sum.acts[s][label] || 0) + 1;
      }
      const after = ids(G);
      for (const [id, p] of before) if (!after.has(id)) {
        sum.lost[p.owner][p.type] = (sum.lost[p.owner][p.type] || 0) + 1;
        if (sum.firstBlood == null) sum.firstBlood = G.turnNo;
      }
      if (sum.material.length < G.turnNo - 1) {
        const n = [0, 0]; for (const p of after.values()) if (p.owner === 0 || p.owner === 1) n[p.owner]++;
        sum.material.push(n);
      }
    });
    sum.turns = G.turnNo;
    sum.winner = G.winner; sum.reason = G.winReason;
    return sum;
  }

  // подозрительные признаки по одной партии (окончательное решение — за человеком в аналитике)
  function suspicion(sum, s) {
    const f = [];
    const t = sum.ms[s];
    if (t.length >= 15) {
      const mean = t.reduce((a, b) => a + b, 0) / t.length;
      const sd = Math.sqrt(t.reduce((a, b) => a + (b - mean) * (b - mean), 0) / t.length);
      if (mean > 2500 && sd / mean < 0.25) f.push('ровное время на ход');   // как у программы: каждый ход ~одинаково
    }
    return f;
  }

  Object.assign(R, { actSig, syncKey, actList, find, actor, settle, newGame, apply, replay, clockLeft, dcLimit, glicko, analyze, suspicion });
})(typeof window !== 'undefined' ? window : globalThis);
