'use strict';
/* ГАЛЛАРЦЫ — инопланетная научная экспедиция. Правила утверждены автором (NEW_FACTIONS_2.md, раздел 2, ответы Г1–Г7).
   Телепортация (2-е нажатие у любой фигуры): обмен местами с союзником на клетке своей схемы (Г2), фигуры на пути не мешают.
   Подавляющее поле (Сдерживатель, Наблюдатель): def.field — проверки в движке (frozen, kingEnteredField, checkFieldDraw).
   Действия, не тратящие ход (a.free): «Энергетические щёки» Хомяка, «Обозримое будущее» Архонта, Хронологический откат.
   После такого действия ход Галларцев продолжается. */
(function (FC) {
  const FORESIGHT_CD = 4;   // «перезарядка 3 хода»: 3 следующих своих хода способность недоступна
  const ROLL_PLIES = 5;
  const cdText = p => `перезарядка ещё ${p.cooldown - 1 > 0 ? p.cooldown - 1 + ' ход(а)' : 'этот ход'}`;

  /* ---------- имя Короля Галларцев: случайно в начале партии ---------- */
  // Чатуранга и Шатрандж — по 11,423…%, десять имён — по 7,615…%, Олег — 1% (99% делятся как 1,5 : 1,5 : 1 × 10)
  const NAMES = ['Чатуранга', 'Шатрандж', 'Карлсен', 'Фишер', 'Каспаров', 'Карпов', 'Капабланка', 'Морфи', 'Полгар', 'Хармон', 'Вэньцзюнь', 'Накамура'];
  FC.gallarName = r => {
    if (r < 0.01) return 'Олег';
    let u = (r - 0.01) / 0.99 * 13;              // 13 долей: 1,5 + 1,5 + 10 × 1
    if (u < 1.5) return NAMES[0];
    if (u < 3) return NAMES[1];
    return NAMES[Math.min(11, 2 + Math.floor(u - 3))];
  };

  FC.defineFaction('gallars', {
    name: 'Галларцы', color: '#7c8cff',
    desc: 'Инопланетная научная экспедиция. Любая фигура может телепортом поменяться местами с союзником. Сдерживатели и Наблюдатели не берут, но замораживают все фигуры вокруг себя — и чужие, и свои. Архонт подсказывает лучшие ходы, Хомяк копит заряды на лишний прыжок, а раз за партию можно откатить время на 5 полуходов. Лидер — Король Галларцев.',
    back: ['explorer', 'hamster', 'explorer', 'archon', 'gking', 'explorer', 'hamster', 'explorer'], pawn: 'explorer',
    fields: true, rollback: true,
    // Г3: 1-й ряд — Исследователь, Хомяк, Исследователь, Архонт, Король, Исследователь, Хомяк, Исследователь;
    //     2-й ряд — Сдерживатель, Исследователь, Наблюдатель, Исследователь, Исследователь, Наблюдатель, Исследователь, Сдерживатель
    layout(i, by, py) {
      const second = ['container', 'explorer', 'observer', 'explorer', 'explorer', 'observer', 'explorer', 'container'];
      return this.back.map((t, x) => [t, x, by]).concat(second.map((t, x) => [t, x, py]));
    },
    setup(g, i) { g.players[i].kingName = FC.gallarName(Math.random()); },
    // компьютер: действия, не тратящие ход (откат и лишний прыжок Хомяка); подсказки Архонта ему не нужны
    aiFree(G, owner) { return aiFree(G, owner); }
  });

  /* ---------- Телепортация: обмен местами с союзником ---------- */
  // клетки схемы инициатора на пустой доске (Г2)
  function patternOf(c) {
    const t = c.p.type, r = [];
    const ray = (dirs, max) => { for (const [dx, dy] of dirs) for (let k = 1; k <= max; k++) r.push([c.x + dx * k, c.y + dy * k]); };
    if (t === 'explorer') { r.push(c.rel(0, 1), c.rel(-1, 1), c.rel(1, 1)); }
    else if (t === 'hamster') for (const [dx, dy] of FC.KNIGHT) r.push([c.x + dx, c.y + dy]);
    else if (t === 'container') ray(FC.ORTH, 3);
    else if (t === 'observer') ray(FC.DIAG, 3);
    else if (t === 'archon') ray(FC.ALL8, 7);
    else if (t === 'gking' || t === 'scientist') ray(FC.ALL8, 1);
    return r.filter(([x, y]) => c.G.inB(x, y));
  }
  function teleport(c) {
    const g = c.G, p = c.p, side = c.side, fx = c.x, fy = c.y;
    if (side !== p.owner || c.threat) return;
    let fm = null;
    for (const [tx, ty] of patternOf(c)) {
      const q = g.at(tx, ty);
      if (!q || q.owner !== side || q.infBy || (q.mind != null && q.mind !== side)) continue;
      if (q.petrified) { c.note(`«${g.name(q)}» окаменела — с ней нельзя поменяться местами.`); continue; }
      if (g.frozen(q, tx, ty)) { c.note(`«${g.name(q)}» в подавляющем поле — с ней нельзя поменяться местами.`); continue; }
      // король не может войти в подавляющее поле — ни сам, ни при обмене
      fm = fm || g.fieldMap();
      if ((g.isKingLike(p) && fm.has(tx + ',' + ty)) || (g.isKingLike(q) && fm.has(fx + ',' + fy))) { c.note('Король не может войти в подавляющее поле — такой обмен невозможен.'); continue; }
      c.add('special', tx, ty, `Телепортация: поменяться местами с «${g.name(q)}»`, gg => {
        const a = gg.board[fy][fx], b = gg.board[ty][tx];
        gg.board[fy][fx] = b; gg.board[ty][tx] = a;
        a.moved = true; b.moved = true;
        if (a.type === 'explorer') a.prev = { x: fx, y: fy, free: true };
        if (a.type === 'scientist') a.trail = (a.trail || []).concat([[fx, fy]]).slice(-2);
        gg.log(`${gg.who(a)} телепортируется: меняется местами с ${gg.who(b)} (${FC.sq(fx, fy)} ↔ ${FC.sq(tx, ty)})`);
        gg.checkEdges();
      }, { teleport: true });
    }
  }
  const TP_RULE = '2-е нажатие — «Телепортация»: поменяться местами с союзной фигурой на любой клетке, куда эта фигура могла бы сходить или ударить на пустой доске. Фигуры на пути не мешают. Тратит ход.';
  const TP_RULE_KING = '2-е нажатие — «Телепортация»: поменяться местами с союзником на соседней клетке. Так можно уйти из-под шаха, если после обмена шаха нет. Король не может войти в подавляющее поле.';

  /* ---------- Исследователь (пешка) ---------- */
  // клетки строго между двумя клетками одной прямой (для возврата после двойного и тройного хода)
  function between(ax, ay, bx, by) {
    const dx = Math.sign(bx - ax), dy = Math.sign(by - ay), r = [];
    if (!(ax === bx || ay === by || Math.abs(bx - ax) === Math.abs(by - ay))) return r;
    for (let x = ax + dx, y = ay + dy; x !== bx || y !== by; x += dx, y += dy) r.push([x, y]);
    return r;
  }
  FC.definePiece('explorer', {
    name: 'Исследователь', faction: 'gallars', cls: 'pawn', abbr: 'Ис', glyph: '🔭', promote: 'scientist',
    rules: ['Ход на 1 клетку вперёд, взятие по диагонали вперёд на 1 клетку.',
      'С начальной клетки: со 2-го ряда — до 2 клеток, с 1-го ряда — до 3 клеток (путь должен быть свободен).',
      'Может вернуться на клетку, с которой сделал свой предыдущий ход, — в любой момент, пока она свободна; возвратом не берёт.',
      'Взятие на проходе — как в шахматах, в том числе после тройного хода.',
      'На последнем ряду превращается в Полевого учёного.', TP_RULE],
    normal(c) {
      const g = c.G, p = c.p, fx = c.x, fy = c.y, side = c.side;
      const steps = p.moved ? 1 : (p.home && p.home[1] === (g.players[p.owner].dir > 0 ? 0 : 7) ? 3 : 2);
      for (let k = 1; k <= steps; k++) {
        const [tx, ty] = c.rel(0, k);
        if (!c.empty(tx, ty)) break;
        c.melee(tx, ty, k === 1 ? 'Перемещение' : k === 2 ? 'Двойной ход' : 'Тройной ход');
      }
      for (const dx of [-1, 1]) { const [tx, ty] = c.rel(dx, 1); if (c.cap(tx, ty)) c.melee(tx, ty); }
      // взятие на проходе: вражеская пешка только что прошла 2+ клетки, и клетку, через которую она прошла, бьёт Исследователь
      const jp = g.players[1 - side] && g.players[1 - side].jump;
      if (jp && jp.ply === g.turnNo - 1) {
        const v = g.at(jp.x, jp.y);
        if (v && v.id === jp.id && v.owner !== side && c.cap(jp.x, jp.y))
          for (const dx of [-1, 1]) {
            const [tx, ty] = c.rel(dx, 1);
            if (!jp.passed.some(([px, py]) => px === tx && py === ty) || !c.empty(tx, ty)) continue;
            c.add('capture', tx, ty, `Взятие на проходе: «${g.name(v)}» на ${FC.sq(jp.x, jp.y)}`, gg => {
              gg.capture(jp.x, jp.y, p, { enPassant: true });
              gg.move(fx, fy, tx, ty);
            }, { hits: [[jp.x, jp.y]], enPassant: true });
          }
      }
      // возврат на клетку, с которой сделан предыдущий ход
      const pr = p.prev;
      if (pr && c.side === p.owner && c.empty(pr.x, pr.y) && !(pr.x === fx && pr.y === fy)) {
        const path = pr.free ? [] : between(fx, fy, pr.x, pr.y);
        if (path.every(([x, y]) => c.empty(x, y)))
          c.add('move', pr.x, pr.y, `Возврат на предыдущую клетку ${FC.sq(pr.x, pr.y)}`, gg => {
            gg.move(fx, fy, pr.x, pr.y);
            p.prev = { x: fx, y: fy, free: pr.free };
          }, { back: true });
      }
      // запомнить клетку, с которой сделан ход
      for (const a of c.acts) {
        if (a.back) continue;
        const ap = a.apply;
        a.apply = gg => { ap(gg); p.prev = { x: fx, y: fy, free: false }; };
      }
    },
    special: teleport
  });

  /* ---------- Полевой учёный — усиленная пешка (решение автора 26.11.2026, ответ на Г1) ---------- */
  // p.trail — клетки, с которых учёный сделал два своих последних хода (и телепорта, если он его начал)
  FC.definePiece('scientist', {
    name: 'Полевой учёный', faction: 'gallars', cls: 'knight', abbr: 'Пу', glyph: '🧪', value: 3,
    rules: ['Усиленная пешка: в неё превращается Исследователь на последнем ряду.',
      'Ходит и берёт на 1 клетку в любую сторону, как король, но сам не король: шах ему не ставят.',
      'Возврат: может вернуться на клетку, где стоял два своих хода назад, — фигуры на пути не мешают, клетка должна быть свободна; возвратом не берёт. Возврат отменяет эти два хода: следующий возврат — снова только после двух новых ходов.',
      TP_RULE],
    normal(c) {
      const g = c.G, p = c.p, fx = c.x, fy = c.y;
      c.leap(FC.ALL8);
      for (const a of c.acts) {
        const ap = a.apply;
        a.apply = gg => { ap(gg); p.trail = (p.trail || []).concat([[fx, fy]]).slice(-2); };
      }
      const tr = p.trail || [];
      if (c.side === p.owner && tr.length >= 2) {
        const [bx, by] = tr[tr.length - 2];
        if (!(bx === fx && by === fy) && c.empty(bx, by))
          c.add('move', bx, by, `Возврат на 2 своих хода назад: ${FC.sq(bx, by)}`, gg => {
            gg.move(fx, fy, bx, by);
            p.trail = [];
          }, { back: true });
      }
    },
    special: teleport
  });

  /* ---------- Космический хомяк (конь) — «Энергетические щёки» ---------- */
  const isLeader = (g, q) => { const L = g.leader(q.owner); return g.def(q).royal || q.type === g.faction(q.owner).heir || (L && L.p === q) || !!g.def(q).royalLook; };
  FC.definePiece('hamster', {
    name: 'Космический хомяк', faction: 'gallars', cls: 'knight', abbr: 'Хм', glyph: '🐹',
    rules: ['Ходит как конь (2+1), перепрыгивает фигуры, берёт на конечной клетке.',
      '«Энергетические щёки»: за каждый обычный ход без взятия — 1 заряд, не больше 3. За взятие заряд не даётся.',
      '2-е нажатие при 3 зарядах — дополнительный прыжок коня этим Хомяком. Ход Галларцев он не тратит: после него Галларцы делают свой обычный ход. Заряды сбрасываются.',
      'Дополнительным прыжком нельзя взять короля соперника.', TP_RULE],
    normal(c) {
      c.leap(FC.KNIGHT);
      const p = c.p;
      for (const a of c.acts) {
        if (a.kind !== 'move') continue;
        const ap = a.apply;
        a.apply = gg => { ap(gg); p.charge = Math.min(3, (p.charge || 0) + 1); };
      }
    },
    special(c) {
      const g = c.G, p = c.p, side = c.side, fx = c.x, fy = c.y;
      if (side === p.owner && !c.threat) {
        if ((p.charge || 0) < 3) c.note(`Энергетические щёки: заряды ${p.charge || 0} из 3.`);
        else for (const [dx, dy] of FC.KNIGHT) {
          const tx = fx + dx, ty = fy + dy;
          if (!g.inB(tx, ty)) continue;
          const q = g.at(tx, ty);
          if (q && (q.owner === side || !c.cap(tx, ty))) continue;
          if (q && isLeader(g, q)) { c.note('Дополнительным прыжком нельзя взять короля соперника.'); continue; }
          c.add(q ? 'capture' : 'move', tx, ty, `Энергетические щёки: дополнительный прыжок${q ? ` со взятием «${g.name(q)}»` : ''} (ход Галларцев не тратится)`, gg => {
            p.charge = 0;
            gg.players[side].acted = true;
            gg.log(`${gg.who(p)} тратит заряды «Энергетических щёк»`);
            gg.melee(p, fx, fy, tx, ty);
          }, { free: true, cheeks: true });
        }
      }
      teleport(c);
    }
  });

  /* ---------- Сдерживатель (ладья) и Наблюдатель (слон): подавляющее поле ---------- */
  const FIELD_RULES = ['Не берёт фигуры.',
    'Подавляющее поле — 8 соседних клеток: любые фигуры в нём, и вражеские, и свои (в том числе свой Король), не ходят, не берут, не стреляют и не используют способности, а значит, и не ставят шах.',
    'Ксал\'Таргон в поле может брать и использовать способности, но не перемещаться; ТХ\'Зсал полю не подчиняется.',
    'Ни один король (и свой тоже), кроме ТХ\'Зсала и Короля демонов, не может войти в поле. Король демонов в поле замирает, ничьей нет.',
    'Если поле накрыло вражеского короля — ничья (на Призывателя и Короля демонов не действует). Свой Король в своём поле просто не ходит — ничьей нет.'];
  FC.definePiece('container', {
    name: 'Сдерживатель', faction: 'gallars', cls: 'rook', abbr: 'Сд', glyph: '🛸', field: 1, value: 4,
    rules: ['Ходит по вертикали и горизонтали не дальше 3 клеток, не перепрыгивает.'].concat(FIELD_RULES, [TP_RULE]),
    normal(c) { c.slide(FC.ORTH, 3, { capture: false }); },
    special: teleport
  });
  FC.definePiece('observer', {
    name: 'Наблюдатель', faction: 'gallars', cls: 'bishop', abbr: 'Нб', glyph: '👁', field: 1, value: 3,
    rules: ['Ходит по диагонали не дальше 3 клеток, не перепрыгивает.'].concat(FIELD_RULES, [TP_RULE]),
    normal(c) { c.slide(FC.DIAG, 3, { capture: false }); },
    special: teleport
  });

  /* ---------- Архонт (ферзь) — «Обозримое будущее» ---------- */
  FC.definePiece('archon', {
    name: 'Архонт', faction: 'gallars', cls: 'queen', abbr: 'Ар', glyph: '♛',
    rules: ['Классический ферзь, не перепрыгивает.',
      '2-е нажатие — «Обозримое будущее»: подсказка по текущей позиции. Синим — лучший («бриллиантовый») ход Галларцев, зелёным — ещё три хороших; алым — лучший ход соперника, красным — ещё три его хороших хода.',
      'Подсказки видит только игрок за Галларцев. Ход не тратит, перезарядка 3 хода.', TP_RULE],
    normal(c) { c.slide(FC.ALL8); },
    special(c) {
      const p = c.p, side = c.side;
      if (side === p.owner && !c.threat) {
        if (p.cooldown > 0) c.note(`⏳ Обозримое будущее: ${cdText(p)}.`);
        else c.add('special', c.x, c.y, 'Обозримое будущее: показать лучшие ходы (ход Галларцев не тратится)', gg => {
          p.cooldown = FORESIGHT_CD;
          gg.players[side].acted = true;
          gg.players[side].foresight = gg.turnNo;
          gg.log(`${gg.who(p)} заглядывает в обозримое будущее`);
        }, { free: true, foresight: true });
      }
      teleport(c);
    }
  });
  // подсказки «Обозримого будущего»: лучшие ходы обеих сторон в текущей позиции (оценка на 1 ход)
  FC.gallarForesight = (G, owner) => {
    const top = side => {
      const t = G.turn; G.turn = side;
      try { return FC.AI.rank(G, side).filter(r => !r.a.free).slice(0, 4).map(r => ({ from: r.a.from, x: r.a.x, y: r.a.y, label: r.a.label, kind: r.a.kind })); }
      finally { G.turn = t; }
    };
    return { own: top(owner), opp: top(1 - owner) };
  };

  /* ---------- Король Галларцев — Хронологический откат ---------- */
  function rollbackTarget(g, side) {
    const pl = g.players[side];
    if (pl.rollUsed || pl.acted) return null;
    // снимок текущего хода ещё не сделан (он делается при первом действии хода) — считаем, что он будет последним
    const list = g.turnStartNo === g.turnNo ? g.plySnaps.slice(0, -1) : g.plySnaps;
    return list.length >= ROLL_PLIES ? { snap: list[list.length - ROLL_PLIES], keep: list.length - ROLL_PLIES } : null;
  }
  function doRollback(g, side) {
    const t = rollbackTarget(g, side);
    if (!t) return;
    const logs = g.logs.slice(), turnNo = g.turnNo, nextId = g.nextId, reps = g.reps, hist = g.plySnaps.slice(0, t.keep);
    g.restore(t.snap);
    g.logs = logs; g.reps = reps;
    g.turn = side; g.turnNo = turnNo; g.nextId = Math.max(nextId, g.nextId);
    g.players[side].rollUsed = true;
    g.players[side].acted = true;
    g.players[side].noKingCap = true;     // Г8: в этот ход вражеского короля брать нельзя
    // откат — тоже начало хода Галларцев: следующий откат (зеркальной стороны) отсчитывает полуходы от него
    const s = g.snapshot(); s.plySnaps = null;
    g.plySnaps = hist.concat([s]); g.turnStartNo = turnNo;
    g.irreversible = true;
    g.log(`⏪ Хронологический откат: партия возвращена на ${ROLL_PLIES} полуходов назад. Ходят ${FC.COLOR_NAME[side]}.`);
  }
  FC.definePiece('gking', {
    name: 'Король Галларцев', faction: 'gallars', cls: 'king', abbr: 'Кр', royal: true, glyph: '♚',
    talkName: 'Глава экспедиции',   // подпись в окне реплик: говорит как глава экспедиции, а не монарх
    nameOf(g, p) { const n = g.players[p.owner].kingName; return n ? `Король ${n}` : 'Король Галларцев'; },
    rules: ['Классический король. В начале партии случайно получает имя (Чатуранга, Шатрандж, Карлсен, Фишер, Каспаров, Карпов, Капабланка, Морфи, Полгар, Хармон, Вэньцзюнь, Накамура, изредка — Олег).',
      'Не может войти в подавляющее поле — ни в своё, ни в чужое.', TP_RULE_KING,
      '«Хронологический откат» (2-е нажатие, раз за партию, в начале своего хода до любого действия): вся партия возвращается на 5 полуходов назад, со всеми взятыми фигурами, зарядами и перезарядками. Ход не тратит: после отката ходят Галларцы, но в этот ход брать вражеского короля нельзя. Само использование отката не отменяется.'],
    normal(c) { c.leap(FC.ALL8); },
    special(c) {
      const g = c.G, p = c.p, side = c.side;
      if (side === p.owner && !c.threat) {
        const pl = g.players[side];
        if (pl.rollUsed) c.note('Хронологический откат уже использован в этой партии.');
        else if (pl.acted) c.note('Хронологический откат объявляется в начале хода, до любого действия.');
        else if (!rollbackTarget(g, side)) c.note(`Хронологический откат: в партии ещё нет ${ROLL_PLIES} полуходов.`);
        else c.add('special', c.x, c.y, `Хронологический откат: вернуть партию на ${ROLL_PLIES} полуходов назад (раз за партию, ход не тратится)`, gg => doRollback(gg, side), { free: true, rollback: true });
      }
      teleport(c);
    }
  });

  /* ---------- компьютер: действия, не тратящие ход ---------- */
  const PV = d => d.value != null ? d.value : FC.VALUE[d.cls];
  function matDiff(G, owner) {
    let s = 0;
    for (const { p } of G.allPieces()) { const d = G.def(p); if (!d.royal) s += (p.owner === owner ? 1 : -1) * PV(d); }
    return s;
  }
  function aiFree(G, owner) {
    const acts = G.allActions(owner).filter(a => a.free);
    if (!acts.length) return null;
    // откат — если 5 полуходов назад по материалу было заметно лучше
    const rb = acts.find(a => a.rollback);
    if (rb) {
      const s0 = G.snapshot(), now = matDiff(G, owner);
      let then;
      try { rb.apply(G); then = matDiff(G, owner); } finally { G.restore(s0); }
      if (then - now >= 3) return rb;
    }
    // лишний прыжок Хомяка — если он выгодно берёт и Хомяк после этого не под боем
    let best = null, bv = 0.5;
    for (const a of acts.filter(a => a.cheeks && a.kind === 'capture')) {
      const q = G.at(a.x, a.y), gain = PV(G.def(q));
      const s0 = G.snapshot();
      let v = gain;
      try {
        a.apply(G);
        const f = G.find(a.pid);
        if (f && G.threatSquares(1 - owner).has(f.x + ',' + f.y)) v -= 3 * 0.85;
      } finally { G.restore(s0); }
      if (v > bv) { bv = v; best = a; }
    }
    return best;
  }
})((typeof window !== 'undefined' ? window : globalThis).FC);
