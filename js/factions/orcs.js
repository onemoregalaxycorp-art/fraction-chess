'use strict';
(function (FC) {
  FC.defineFaction('orcs', {
    name: 'Орки и гоблины', color: '#16a34a',
    desc: 'Бьют как в шашках: перепрыгивают врага на свободную клетку за ним и могут прыгнуть ещё раз — до 2 фигур за ход (второй — даже лидера: шах и мат). Нельзя перепрыгнуть — бьют как в шахматах. Вождь и Орк-воин 2-м нажатием съедают двух врагов, стоящих вплотную друг за другом. Всадник бьёт как конь.',
    back: ['orc_warrior', 'rider', 'rogue', 'chief', 'shaman', 'rogue', 'rider', 'orc_warrior'], pawn: 'goblin'
  });
  const WARRIOR_RANGE = 7;   // Большой орк-воин (было 5)
  const MAX_CHAIN = 2;       // не больше 2 взятий подряд за ход (решение автора 08.12.2026)

  /* ---------- Шашечное взятие (решение автора 08.12.2026) ----------
     Фигура идёт по своим направлениям (не дальше range клеток) до первого врага и перепрыгивает его
     на клетку сразу за ним, если она свободна. С клетки приземления — цепочка: следующий прыжок тем же
     способом, в любом из своих направлений. Взятие по желанию: можно остановиться после любого прыжка.
     Если за врагом занято или край доски — обычное взятие (встать на клетку врага), цепочка на этом кончается.
     Съеденные в цепочке фигуры остаются препятствием до конца хода: второй раз через них не прыгнуть.
     После взятия лидера цепочка не продолжается.
     o.move — добавлять обычные ходы на пустые клетки; o.passAllies — проходит сквозь одну свою фигуру за ход (Гоблин-плут). */
  const RULE_JUMP = 'Бьёт как в шашках: перепрыгивает врага на свободную клетку сразу за ним.';
  const RULE_CHAIN = 'С клетки приземления может прыгнуть ещё раз и съесть вторую фигуру (по желанию; не больше 2 взятий подряд за ход). Вторую фигуру — только прыжком: если перепрыгнуть её нельзя, взять её этим ходом нельзя. Вторым прыжком можно бить и вражеского лидера — это шах и мат.';
  const RULE_EDGE = 'Если перепрыгнуть первого врага нельзя (за ним занято или край доски) — бьёт его как в обычных шахматах: встаёт на его клетку, и на этом ход заканчивается.';
  const RULE_DOUBLE = r => `2-е нажатие — «Двойное взятие»: два врага стоят друг за другом вплотную по направлению хода (первый — не дальше ${r} клеток, путь до него свободен) — съедает обоих и встаёт за вторым, если там свободно, иначе — на место второго. Вторым можно бить и вражеского лидера.`;
  /* 2-е нажатие Вождя и Орка-воина: два врага вплотную друг за другом на линии */
  function doubleTake(c, dirs, range) {
    const G = c.G, p = c.p, fx = c.x, fy = c.y, R = Math.min(range, c.maxRange || 8);
    for (const [dx, dy] of dirs) {
      for (let k = 1; k <= R; k++) {
        const tx = fx + dx * k, ty = fy + dy * k;
        if (!G.inB(tx, ty)) break;
        if (!G.at(tx, ty)) continue;
        const ux = tx + dx, uy = ty + dy;
        if (c.cap(tx, ty) && G.inB(ux, uy) && G.at(ux, uy) && c.cap(ux, uy)) {
          const bx = ux + dx, by = uy + dy, land = G.inB(bx, by) && G.empty(bx, by) ? [bx, by] : [ux, uy];
          c.add('capture', land[0], land[1], `Двойное взятие: «${G.name(G.at(tx, ty))}» и «${G.name(G.at(ux, uy))}»`, g => {
            g.capture(tx, ty, p); if (g.at(ux, uy)) g.capture(ux, uy, p); g.move(fx, fy, land[0], land[1]);
          }, { hits: [[tx, ty], [ux, uy]], alt: land[0] === ux && land[1] === uy ? [[tx, ty]] : [[tx, ty], [ux, uy]] });
        }
        break;
      }
    }
    if (!c.acts.length) c.note('«Двойное взятие» — нужны два врага вплотную друг за другом по линии хода.');
  }
  function jumps(c, dirs, range, o) {
    o = o || {};
    const G = c.G, p = c.p, fx = c.x, fy = c.y, side = c.side;
    const R = Math.min(range, c.maxRange || 8);
    const has = (caps, x, y) => caps.some(q => q[0] === x && q[1] === y);
    const at = (x, y) => (x === fx && y === fy) ? null : G.at(x, y);   // своя исходная клетка пуста во время хода
    const royal = q => G.partsOf ? G.partsOf(q).some(t => FC.PIECES[t] && FC.PIECES[t].royal) : !!G.def(q).royal;
    const finish = (caps, land, label, alt) => c.add('capture', land[0], land[1], label, g => {
      for (const [hx, hy] of caps) if (g.at(hx, hy)) g.capture(hx, hy, p);
      g.move(fx, fy, land[0], land[1]);
    }, Object.assign({ hits: caps.map(q => q.slice()) }, alt ? { alt } : {}));
    const name = (caps) => caps.length === 1 ? '' : ` (${caps.length} ${caps.length < 5 ? 'фигуры' : 'фигур'}: ${caps.map(q => FC.sq(q[0], q[1])).join(', ')})`;
    // одна и та же позиция (клетка + набор съеденных), достигнутая разными путями, перебирается один раз
    const seen = new Set();
    const fresh = (x, y, caps) => {
      const key = x + ',' + y + '|' + caps.map(q => q[0] + q[1] * 8).sort((a, b) => a - b).join('.');
      if (seen.has(key)) return false;
      seen.add(key); return true;
    };
    function dfs(x, y, caps) {
      for (const [dx, dy] of dirs) {
        let ally = 0;
        for (let k = 1; k <= R; k++) {
          const tx = x + dx * k, ty = y + dy * k;
          if (!G.inB(tx, ty) || has(caps, tx, ty)) break;
          const q = at(tx, ty);
          if (!q) {
            if (!caps.length && o.move) c.melee(tx, ty, ally ? 'Перемещение (через союзника)' : 'Перемещение');
            continue;
          }
          if (q.owner === side) { if (o.passAllies && !ally) { ally = 1; continue; } break; }
          if (!c.cap(tx, ty)) break;
          const lx = tx + dx, ly = ty + dy, nc = caps.concat([[tx, ty]]);
          const free = G.inB(lx, ly) && !at(lx, ly) && !has(caps, lx, ly);
          if (free) {
            if (!fresh(lx, ly, nc)) break;
            finish(nc, [lx, ly], (caps.length ? 'Цепочка взятий' : `Прыжок через «${G.name(q)}»`) + name(nc), caps.length ? null : [[tx, ty]]);
            if (nc.length < MAX_CHAIN && !royal(q)) dfs(lx, ly, nc);
          } else if (!caps.length && fresh(tx, ty, nc)) {   // обычное взятие — только первым; второе в цепочке — только прыжком
            finish(nc, [tx, ty], (caps.length ? 'Цепочка взятий' : 'Взятие') + ' (перепрыгнуть некуда)' + name(nc));
          }
          break;
        }
      }
    }
    dfs(fx, fy, []);
  }

  FC.definePiece('goblin', {
    name: 'Гоблин', faction: 'orcs', cls: 'pawn', abbr: 'Гб', promote: 'hop_goblin',
    rules: ['Ходит на 1 клетку вперёд.', 'С начальной позиции — двойной ход на 2 клетки вперёд.',
      'Бьёт как шашка, прямо вперёд: перепрыгивает врага перед собой на свободную клетку за ним и может прыгать дальше вперёд цепочкой.',
      RULE_EDGE, 'На краю доски становится Хоп-гоблином.'],
    normal(c) {
      const [x1, y1] = c.rel(0, 1);
      if (c.empty(x1, y1)) {
        c.melee(x1, y1);
        const [x2, y2] = c.rel(0, 2);
        if (!c.p.moved && !c.p.summoned && c.empty(x2, y2)) c.melee(x2, y2, 'Двойной ход');
      }
      jumps(c, [[0, c.fwd]], 1);
    }
  });

  FC.definePiece('hop_goblin', {
    name: 'Хоп-гоблин', faction: 'orcs', cls: 'pawn', abbr: 'Хг',
    rules: ['На 1–2 клетки по вертикали или горизонтали, без прыжков через фигуры при обычном ходе.',
      'Бьёт как шашка: враг не дальше 2 клеток по прямой — перепрыгивает его на клетку за ним.', RULE_CHAIN, RULE_EDGE],
    normal(c) { jumps(c, FC.ORTH, 2, { move: true }); }
  });

  FC.definePiece('rogue', {
    name: 'Гоблин-плут', faction: 'orcs', cls: 'bishop', abbr: 'Пл',
    rules: ['Ходит как слон — по диагонали на любое расстояние.', 'За ход может перепрыгнуть одну свою фигуру (не больше одной).',
      RULE_JUMP + ' Враг — первый на диагонали.', RULE_CHAIN, RULE_EDGE],
    normal(c) { jumps(c, FC.DIAG, 7, { move: true, passAllies: true }); }
  });

  FC.definePiece('orc_warrior', {
    name: 'Большой орк-воин', faction: 'orcs', cls: 'rook', abbr: 'Ор',
    rules: [`По вертикали/горизонтали до ${WARRIOR_RANGE} клеток, без прыжков через фигуры при обычном ходе.`,
      RULE_JUMP + ` Враг — первый на линии, в пределах ${WARRIOR_RANGE} клеток.`, RULE_CHAIN, RULE_EDGE, RULE_DOUBLE(WARRIOR_RANGE)],
    normal(c) { jumps(c, FC.ORTH, WARRIOR_RANGE, { move: true }); },
    special(c) { doubleTake(c, FC.ORTH, WARRIOR_RANGE); }
  });

  FC.definePiece('rider', {
    name: 'Всадник', faction: 'orcs', cls: 'knight', abbr: 'Вс',
    rules: ['Ходит как конь — все 8 прыжков «буквой Г», вперёд и назад.',
      'Плюс дальний прыжок «3 вперёд + 1 вбок» (всего 10 вариантов).', 'Перепрыгивает фигуры.', 'Бьёт как конь — встаёт на клетку врага (шашечного взятия нет).'],
    normal(c) {
      // 8 прыжков коня и (±1, 3 вперёд)
      const f = c.fwd;
      c.leap([[1, 2], [-1, 2], [1, -2], [-1, -2], [2, 1], [-2, 1], [2, -1], [-2, -1], [1, 3 * f], [-1, 3 * f]]);
    }
  });

  FC.definePiece('chief', {
    name: 'Вождь орды', faction: 'orcs', cls: 'queen', abbr: 'Вж',
    rules: ['Ходит как ферзь.', RULE_JUMP + ' Враг — первый на линии, на любом расстоянии.', RULE_CHAIN, RULE_EDGE, RULE_DOUBLE(7)],
    normal(c) { jumps(c, FC.ALL8, 7, { move: true }); },
    special(c) { doubleTake(c, FC.ALL8, 7); }
  });

  FC.definePiece('shaman', {
    name: 'Старейшина-шаман', faction: 'orcs', cls: 'king', abbr: 'Шм', royal: true, ranged: true,
    rules: ['Ходит как король (допущение прототипа).',
      'Бьёт как шашка: соседнего врага перепрыгивает на клетку за ним; может прыгать дальше цепочкой.', RULE_EDGE,
      '2-е нажатие — дальняя атака ровно на 2 клетки по вертикали, горизонтали или диагонали; фигура посередине блокирует.',
      'Перезарядка после атаки.',
      'Лидер: нельзя ходить под шах; мат — поражение.'],
    normal(c) {
      c.leap(FC.ALL8, { capture: false });
      jumps(c, FC.ALL8, 1);
    },
    special(c) {
      const G = c.G;
      let blocked = 0;
      for (const [dx, dy] of FC.ALL8) {
        const mx = c.x + dx, my = c.y + dy, tx = c.x + 2 * dx, ty = c.y + 2 * dy;
        if (!G.inB(tx, ty)) continue;
        if (G.at(mx, my)) { if (c.cap(tx, ty)) { c.block(mx, my); blocked++; } continue; }
        c.zone(tx, ty);
        if (c.cap(tx, ty)) c.ranged(tx, ty, 'Магическая атака (ровно 2 клетки)');
      }
      if (blocked) c.note(`Целей, закрытых фигурой посередине: ${blocked}.`);
      if (!c.acts.length && !c.notes.length) c.note('Нет врагов ровно в 2 клетках (по вертикали, горизонтали или диагонали) с пустой клеткой посередине.');
    }
  });
})((typeof window !== 'undefined' ? window : globalThis).FC);
