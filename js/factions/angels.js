'use strict';
/* АНГЕЛЫ — небесная армия по ангельской иерархии. Правила утверждены автором (NEW_FACTIONS_2.md, раздел 1).
   Состояние стороны (players[i]):
     sun        — сколько ходов Ангелы уже сделали; стадия «Солнца» (общая для всех Престолов) растёт раз в два хода (автор, 25.11.2026)
     genImmune  — id вражеских фигур, взявших Ангела-пешку: Небесный генерал для них неуязвим
     fallen     — погибшие фигуры с исходной клеткой (для Воскрешения), resCd — перезарядка, resUsed — сколько раз воскрешали */
(function (FC) {
  const RES_MAX = 2, RES_CD = 10;
  const pl = (g, o) => g.players[o];
  const cheb = (ax, ay, bx, by) => Math.max(Math.abs(ax - bx), Math.abs(ay - by));

  FC.defineFaction('angels', {
    name: 'Ангелы', color: '#facc15',
    desc: 'Небесная армия. Ангелы-пешки перепрыгивают фигуры, а их гибель делает Небесного генерала неуязвимым для убийцы. Архангел обращает соседних врагов в Ангелов, Херувим мечет молнии, Престолы с каждым ходом сильнее («Солнце»), Серафим воскрешает павших. Лидер — Серафим.',
    back: ['cherub', 'archangel', 'throne', 'heavenly_general', 'seraph', 'throne', 'archangel', 'cherub'], pawn: 'angel',
    // гибель фигуры Ангелов: иммунитет генерала и запись для Воскрешения
    onLost(g, v, x, y, by) {
      const P = pl(g, v.owner);
      if (v.type === 'angel' && by && by.owner !== v.owner) {
        P.genImmune = P.genImmune || [];
        if (!P.genImmune.includes(by.id)) {
          P.genImmune.push(by.id);
          g.log(`Небесный генерал отныне неуязвим для ${g.who(by)}`);
        }
      }
      // воскресить можно только фигуру со своей стартовой клеткой (превращённые Искуплением её не имеют)
      if (v.home && !FC.PIECES[v.type].royal) (P.fallen = P.fallen || []).push({ type: v.type, home: v.home });
    },
    onEndTurn(g, cur) {
      const P = pl(g, cur);
      P.sun = (P.sun || 0) + 1;
      if (P.resCd > 0) P.resCd--;
    }
  });

  /* ---------- Ангел (пешка) ---------- */
  FC.definePiece('angel', {
    name: 'Ангел', faction: 'angels', cls: 'pawn', abbr: 'Ан', promote: 'heavenly_general', glyph: '☩',
    rules: ['Ходит и берёт как обычная пешка: на 1 клетку вперёд (с начальной позиции — на 2), берёт по диагонали вперёд.',
      'Перепрыгивает фигуры: если клетка впереди занята, может перепрыгнуть одну фигуру на следующую свободную клетку. Двойной ход тоже идёт через фигуры. Взятие — обычное.',
      'На противоположном краю становится Небесным генералом.',
      'Если вражеская фигура берёт Ангела, Небесный генерал до конца партии неуязвим именно для этой фигуры.'],
    normal(c) {
      const [x1, y1] = c.rel(0, 1), [x2, y2] = c.rel(0, 2);
      if (c.empty(x1, y1)) {
        c.melee(x1, y1);
        if (!c.p.moved && !c.p.summoned && c.empty(x2, y2)) c.melee(x2, y2, 'Двойной ход');
      } else if (c.G.inB(x1, y1) && c.empty(x2, y2)) c.melee(x2, y2, 'Прыжок через фигуру');
      for (const dx of [-1, 1]) { const [tx, ty] = c.rel(dx, 1); if (c.cap(tx, ty)) c.melee(tx, ty); }
    }
  });

  /* ---------- Архангел (конь) ---------- */
  // кого нельзя обратить: короли и лидеры всех фракций, Король демонов, механизмы Дварфов, объединения с лидером
  const redeemable = (g, q) => {
    if (!q) return false;
    const L = g.leader(q.owner);
    if (L && L.p === q) return false;
    if (g.partsOf(q).some(t => FC.PIECES[t].royal || FC.PIECES[t].mech)) return false;
    if (q.type === 'demon_king' || q.type === g.faction(q.owner).heir) return false;
    if (q.petrified || q.submerged || q.illusion) return false;
    return true;
  };
  FC.definePiece('archangel', {
    name: 'Архангел', faction: 'angels', cls: 'knight', abbr: 'Арх', glyph: '✠',
    rules: ['Ходит как конь (2+1), перепрыгивает фигуры.',
      '2-е нажатие — «Искупление»: вражеская фигура на соседней клетке (по вертикали, горизонтали или диагонали) становится Ангелом-пешкой Ангелов. Прежние ход и способности исчезают. Тратит ход.',
      'Нельзя обратить королей и лидеров фракций, Короля демонов, механизмы Дварфов.'],
    normal(c) { c.leap(FC.KNIGHT); },
    special(c) {
      const g = c.G, side = c.side;
      for (const [dx, dy] of FC.ALL8) {
        const tx = c.x + dx, ty = c.y + dy, q = g.at(tx, ty);
        if (!q || q.owner === side || !g.canCaptureAs(side, c.p, q)) continue;
        if (!redeemable(g, q)) { c.note(`«${g.name(q)}» нельзя обратить Искуплением.`); continue; }
        c.add('convert', tx, ty, `Искупление: «${g.name(q)}» становится Ангелом`, gg => {
          const t = gg.at(tx, ty); if (!t) return;
          gg.log(`Искупление: ${gg.who(t)} становится Ангелом-пешкой Ангелов`);
          const fresh = { id: t.id, type: 'angel', owner: side, moved: true, cooldown: 0, bloodlust: 0, cursedTtl: 0, cursedBy: -1, summoned: false, stolen: null, redeemed: true };
          for (const k of Object.keys(t)) delete t[k];
          Object.assign(t, fresh);
          gg.irreversible = true;
        });
      }
      if (!c.acts.length && !c.notes.length) c.note('Рядом нет вражеских фигур для Искупления.');
    }
  });

  /* ---------- Херувим (ладья) ---------- */
  FC.definePiece('cherub', {
    name: 'Херувим', faction: 'angels', cls: 'rook', abbr: 'Хер', ranged: true, glyph: '⚡',
    rules: ['Ходит и берёт как ладья, не перепрыгивает.',
      '2-е нажатие — «Бросок молнии» по вертикали и горизонтали: цель в 1–2 клетках — ближнее взятие (Херувим встаёт на её клетку); в 3 клетках и дальше — дальнее взятие без перемещения. Фигуры на пути закрывают удар.',
      'После дальней атаки — перезарядка: следующий свой ход дальняя атака недоступна.'],
    normal(c) { c.slide(FC.ORTH); },
    special(c) {
      for (const [dx, dy] of FC.ORTH) {
        for (let k = 1; k <= 8; k++) {
          const tx = c.x + dx * k, ty = c.y + dy * k;
          if (!c.G.inB(tx, ty)) break;
          if (k >= 3) c.zone(tx, ty);
          const q = c.G.at(tx, ty);
          if (!q) continue;
          if (c.cap(tx, ty)) {
            if (k <= 2) c.melee(tx, ty, 'Бросок молнии (ближний): взятие с перемещением');
            else c.ranged(tx, ty, 'Бросок молнии (дальний): Херувим остаётся на месте');
          }
          break;
        }
      }
      if (!c.acts.length && !c.notes.length) c.note('Нет целей для Броска молнии.');
    }
  });

  /* ---------- Престол (слон) — «Солнце» ---------- */
  // стадия — раз в два хода Ангелов (общая для всех Престолов): 1..7 — ход по прямой на 1..7 клеток, 8 — без ограничений,
  // 9 — ещё и прыжки через фигуры, 10+ — ход в радиусе: 2,3…8,7…3,2,3… (неограниченный ход и прыжки сохраняются)
  const RADII = [2, 3, 4, 5, 6, 7, 8, 7, 6, 5, 4, 3];
  const sunStage = (g, owner) => {
    const s = Math.floor((pl(g, owner).sun || 0) / 2) + 1;
    return { s, orth: Math.min(s, 8), jump: s >= 9, radius: s >= 10 ? RADII[(s - 10) % RADII.length] : 0 };
  };
  FC.sunStage = sunStage;
  function jumpLines(c, dirs, max) {
    for (const [dx, dy] of dirs)
      for (let k = 1; k <= max; k++) {
        const tx = c.x + dx * k, ty = c.y + dy * k;
        if (!c.G.inB(tx, ty)) break;
        if (c.empty(tx, ty) || c.cap(tx, ty)) c.melee(tx, ty);
      }
  }
  FC.definePiece('throne', {
    name: 'Престол', faction: 'angels', cls: 'bishop', abbr: 'Пр', glyph: '☀',
    rules: ['Ходит и берёт как слон, не перепрыгивает.',
      '«Солнце» — сила растёт со временем: стадия +1 раз в два хода Ангелов, общая для всех Престолов.',
      '1-я стадия — ещё и на 1 клетку по вертикали и горизонтали; дальше дальность по прямой растёт на 1 с каждой стадией; с 8-й стадии — без ограничений.',
      '9-я стадия — перепрыгивает фигуры. С 10-й — ещё и ход на любую клетку в радиусе 2, радиус растёт до 8, потом уменьшается до 2 и снова растёт.',
      'Всё накапливается: прежние возможности сохраняются.',
      'Шах Престол ставит только ходом ферзя или слона по свободной линии. Прыжком через фигуры и ходом в радиусе шаха нет — и короля так взять нельзя.'],
    normal(c) {
      const st = sunStage(c.G, c.p.owner), n0 = c.acts.length;
      // ход ферзя/слона по свободным линиям — только им Престол угрожает королю (решение автора)
      c.slide(FC.DIAG); c.slide(FC.ORTH, st.orth);
      if (c.threat) return;
      const lineCells = new Set(c.acts.slice(n0).map(a => a.x + ',' + a.y));
      if (st.jump) { jumpLines(c, FC.DIAG, 8); jumpLines(c, FC.ORTH, st.orth); }
      if (st.radius) {
        const offs = [];
        for (let dx = -st.radius; dx <= st.radius; dx++) for (let dy = -st.radius; dy <= st.radius; dy++) if (dx || dy) offs.push([dx, dy]);
        c.leap(offs);
      }
      // одна клетка — одно действие
      const seen = new Set();
      c.acts = c.acts.filter((a, i) => { if (i < n0) return true; const k = a.kind + '@' + a.x + ',' + a.y; if (seen.has(k)) return false; seen.add(k); return true; });
      // прыжком и ходом в радиусе нельзя взять короля (только линией ферзя/слона)
      const g = c.G, before = c.acts.length;
      c.acts = c.acts.filter((a, i) => { if (i < n0 || lineCells.has(a.x + ',' + a.y)) return true; const q = g.at(a.x, a.y); return !(q && q.owner !== c.side && g.isKingLike(q)); });
      if (c.acts.length < before) c.note('Прыжком и ходом в радиусе короля взять нельзя — только по свободной линии.');
      c.note(`«Солнце», стадия ${st.s}: по прямой — ${st.orth >= 8 ? 'без ограничений' : 'до ' + st.orth}${st.jump ? ', прыжки через фигуры' : ''}${st.radius ? ', радиус ' + st.radius : ''}.`);
    }
  });

  /* ---------- Небесный генерал (ферзь) ---------- */
  FC.definePiece('heavenly_general', {
    name: 'Небесный генерал', faction: 'angels', cls: 'queen', abbr: 'НГ', glyph: '♛',
    rules: ['Ходит и берёт как ферзь, не перепрыгивает.',
      'Пассивно: когда вражеская фигура берёт Ангела-пешку, генерал до конца партии неуязвим для этой конкретной фигуры (не для всех фигур того же вида). Остальные фигуры могут его брать.'],
    normal(c) { c.slide(FC.ALL8); },
    immuneTo(g, q, p) { const im = g.players[q.owner].genImmune; return !!(im && p && im.includes(p.id)); }
  });

  /* ---------- Серафим (король) ---------- */
  FC.definePiece('seraph', {
    name: 'Серафим', faction: 'angels', cls: 'king', abbr: 'Сер', royal: true, glyph: '✺',
    rules: ['Ходит на 1 клетку в любом направлении. Лидер: под шах ходить нельзя, мат — поражение.',
      '2-е нажатие — «Воскрешение»: погибшая союзная фигура возвращается на свою стартовую клетку, если та свободна, а Серафим стоит не дальше 1 клетки от неё. Тратит ход.',
      `Перезарядка ${RES_CD} своих ходов, не больше ${RES_MAX} воскрешений за партию. Фигура воскресает в том виде, в каком погибла; обращённые Искуплением не воскресают.`],
    normal(c) { c.leap(FC.ALL8); },
    special(c) {
      const g = c.G, owner = c.p.owner, P = pl(g, owner);
      if (c.side !== owner) return;
      if ((P.resUsed || 0) >= RES_MAX) { c.note(`Воскрешение исчерпано (${RES_MAX} за партию).`); return; }
      if (P.resCd > 0) { c.note(`⏳ Воскрешение: перезарядка ещё ${P.resCd} ход(а).`); return; }
      const fallen = P.fallen || [];
      if (!fallen.length) { c.note('Нет павших фигур для Воскрешения.'); return; }
      const seen = new Set();
      fallen.forEach((f, i) => {
        const [hx, hy] = f.home, key = f.type + '@' + hx + ',' + hy;
        if (seen.has(key)) return; seen.add(key);
        if (cheb(c.x, c.y, hx, hy) > 1) return;
        if (!g.empty(hx, hy)) { c.note(`Стартовая клетка ${FC.sq(hx, hy)} занята — «${FC.PIECES[f.type].name}» не воскресить.`); return; }
        c.add('revive', hx, hy, `Воскрешение: «${FC.PIECES[f.type].name}» на ${FC.sq(hx, hy)}`, gg => {
          const PP = gg.players[owner];
          const j = PP.fallen.findIndex(e => e.type === f.type && e.home[0] === hx && e.home[1] === hy);
          if (j >= 0) PP.fallen.splice(j, 1);
          gg.spawn(f.type, owner, hx, hy, { moved: true, home: [hx, hy] });
          PP.resUsed = (PP.resUsed || 0) + 1; PP.resCd = RES_CD + 1;   // +1: перезарядка уменьшается уже в конце этого хода
          gg.log(`Серафим воскрешает «${FC.PIECES[f.type].name}» на ${FC.sq(hx, hy)} (воскрешений: ${PP.resUsed}/${RES_MAX})`);
          gg.irreversible = true;
        });
      });
      if (!c.acts.length && !c.notes.length) c.note('Серафим должен стоять не дальше 1 клетки от стартовой клетки павшей фигуры.');
    }
  });
})((typeof window !== 'undefined' ? window : globalThis).FC);
