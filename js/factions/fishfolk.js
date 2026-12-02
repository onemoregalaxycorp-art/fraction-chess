'use strict';
/* РЫБОЛЮДИ — подводная цивилизация. Правила утверждены автором (NEW_FACTIONS_2.md, раздел 3).
   Погружение: фигура уходит с доски в players[i].under = [{ x, y, p }] и всплывает в начале следующего хода Рыболюдей
   (то есть проводит под водой ровно один ход соперника). Подводную фигуру нельзя взять, она не мешает ходам и выстрелам.
   Окаменение: p.petrified — фигура не действует, неуязвима и остаётся препятствием (проверки — в движке).
   Иллюзии устрицы: фигуры 'oyster_ill' (не лидеры). Пока есть хоть одна, настоящей устрице нельзя поставить шах. */
(function (FC) {
  const CD = 4;   // «раз в 4 своих хода» и «перезарядка 3 своих хода»: 3 следующих своих хода способность недоступна
  const OYSTERS = new Set(['oyster', 'oyster_ill']);
  const under = (g, o) => g.players[o].under || (g.players[o].under = []);
  const isOyster = q => !!q && OYSTERS.has(q.type);
  const illusions = (g, o) => g.pieces(o).filter(e => e.p.type === 'oyster_ill').concat((g.players[o].under || []).filter(e => e.p.type === 'oyster_ill'));

  FC.defineFaction('fishfolk', {
    name: 'Рыболюди', color: '#14b8a6',
    desc: 'Подводная цивилизация. Любая фигура может погрузиться и на ход противника стать неуязвимой. Крабы ходят вбок, Осьминог превращает врагов в камень, Акула пожирает всех врагов рядом, а Великая устрица прячется среди своих иллюзий. Лидер — Великая устрица.',
    back: ['octopus', 'seahorse', 'angler', 'shark', 'oyster', 'angler', 'seahorse', 'octopus'], pawn: 'crab',
    // крабы: 2-й и 3-й ряды по 4 краба — на клетках цвета, противоположного клетке своего ферзя (Акулы)
    pawnCells(i, by, py) {
      const qx = this.back.indexOf('shark'), qc = (qx + by) % 2, dir = i ? -1 : 1, r = [];
      for (const y of [py, py + dir]) for (let x = 0; x < 8; x++) if ((x + y) % 2 !== qc) r.push([x, y]);
      return r;
    },
    // пока есть иллюзии, настоящей устрице нельзя поставить шах
    checkImmune(g, owner) { return illusions(g, owner).length > 0; },
    onLost(g, v) { if (v.type === 'oyster_ill') g.log('Это была иллюзия — она рассеивается.'); },
    // перезарядка идёт и у подводных фигур
    // всплывшая в этот ход фигура со следующего хода Рыболюдов снова действует
    onEndTurn(g, cur) {
      for (const u of g.players[cur].under || []) if (u.p.cooldown > 0) u.p.cooldown--;
      for (const { p } of g.pieces(cur)) if (p.surfaced) delete p.surfaced;
    },
    // начало хода Рыболюдей: все подводные фигуры всплывают на своих клетках
    onTurnStart(g, t) {
      const list = g.players[t].under || [];
      if (!list.length) return;
      const stay = [];
      for (const u of list) {
        if (g.winner != null) { stay.push(u); continue; }
        const q = g.at(u.x, u.y);
        if (q && (q.owner === t || !g.canCaptureAs(t, u.p, q))) {
          stay.push(u);
          g.log(`${g.who(u.p)} не может всплыть на ${FC.sq(u.x, u.y)}: клетку заняла фигура, которую нельзя взять, — остаётся под водой`);
          continue;
        }
        if (q) { g.log(`${g.who(u.p)} всплывает на ${FC.sq(u.x, u.y)} под фигурой соперника и берёт её`); g.capture(u.x, u.y, u.p, { surface: true }); }
        else g.log(`${g.who(u.p)} всплывает на ${FC.sq(u.x, u.y)}`);
        g.board[u.y][u.x] = u.p;
        u.p.surfaced = true;          // решение автора: в ход всплытия фигура не двигается
      }
      g.players[t].under = stay;
    }
  });

  /* ---------- Погружение (у всех фигур, 2-е нажатие) ---------- */
  // клетки «по своей схеме на пустой доске»: обычные ходы фигуры, если бы на доске была только она
  function patternCells(c) {
    const g = c.G, saved = g.board;
    g.board = [...Array(8)].map(() => Array(8).fill(null));
    g.board[c.y][c.x] = c.p;
    const c2 = new FC.Ctx(g, c.p, c.x, c.y, 'normal', { side: c.side });
    try { FC.PIECES[c.p.type].normal(c2); } finally { g.board = saved; }
    const seen = new Set(), r = [];
    for (const a of c2.acts) { const k = a.x + ',' + a.y; if (a.kind === 'move' && !seen.has(k)) { seen.add(k); r.push([a.x, a.y]); } }
    return r;
  }
  function submerge(c) {
    const g = c.G, p = c.p, owner = p.owner, fx = c.x, fy = c.y;
    if (c.side !== owner || c.threat) return;
    const go = (tx, ty) => gg => {
      gg.board[fy][fx] = null;
      p.moved = true;
      under(gg, owner).push({ x: tx, y: ty, p });
      gg.log(tx === fx && ty === fy ? `${gg.who(p)} погружается на ${FC.sq(tx, ty)}` : `${gg.who(p)} погружается и плывёт под водой: ${FC.sq(fx, fy)} → ${FC.sq(tx, ty)}`);
    };
    c.add('special', fx, fy, 'Погружение на месте: на ход соперника фигура уйдёт под воду', go(fx, fy), { submerge: true });
    for (const [tx, ty] of patternCells(c)) {
      // нырок на вражескую фигуру берёт её (правка автора 26.11.2026); короля и лидера так взять нельзя.
      // Фигура остаётся под водой на этой клетке и всплывает после хода соперника, как при обычном погружении.
      const q = g.at(tx, ty);
      if (q && q.owner !== owner) {
        const L = g.leader(q.owner);
        if (g.isKingLike(q) || (L && L.p === q)) { c.note('Нырком нельзя взять короля.'); continue; }
        if (!c.cap(tx, ty) || g.underAt(owner, tx, ty)) continue;
        c.add('capture', tx, ty, `Нырок со взятием «${g.name(q)}»: останется под водой на ${FC.sq(tx, ty)}, всплывёт после хода соперника`, gg => {
          gg.capture(tx, ty, p, { dive: true });
          go(tx, ty)(gg);
        }, { submerge: true, diveCap: true });
        continue;
      }
      if (!g.empty(tx, ty) || g.underAt(owner, tx, ty)) continue;
      c.add('special', tx, ty, `Погружение: под водой на ${FC.sq(tx, ty)}, всплывёт там после хода соперника`, go(tx, ty), { submerge: true });
    }
  }
  const SUB_RULE = '2-е нажатие — «Погружение»: на месте или на клетку своей схемы, не обращая внимания на фигуры на пути. Нырок на вражескую фигуру берёт её (кроме короля), фигура остаётся под водой на этой клетке. Под водой фигура проводит ровно один ход соперника: её нельзя взять, она не мешает ходам и выстрелам, но и сама ничего не делает. Потом всплывает на той же клетке; если там встал враг — берёт его.';

  /* ---------- Рыболюд-краб (пешка) ---------- */
  FC.definePiece('crab', {
    name: 'Рыболюд-краб', faction: 'fishfolk', cls: 'pawn', abbr: 'Кб', promote: 'lobster', glyph: '🦀',
    rules: ['Ходит только на 1 клетку вправо или влево. Берёт по диагонали вперёд на 1 клетку.',
      'Стоят на 2-м и 3-м рядах через клетку: на клетках цвета, противоположного клетке своей Акулы.',
      'На дальнем ряду превращается в Рыболюда-омара.', SUB_RULE],
    normal(c) {
      c.leap([[1, 0], [-1, 0]], { capture: false });
      for (const dx of [-1, 1]) { const [tx, ty] = c.rel(dx, 1); if (c.cap(tx, ty)) c.melee(tx, ty); }
    },
    special: submerge
  });

  /* ---------- Рыболюд-омар (из краба) ---------- */
  FC.definePiece('lobster', {
    name: 'Рыболюд-омар', faction: 'fishfolk', cls: 'rook', shape: 'queen', value: 7, abbr: 'Ом', glyph: '🦞',
    rules: ['По вертикали и по диагонали на любое число клеток; по горизонтали не ходит.',
      'Берёт на конечной клетке, не перепрыгивает.', SUB_RULE],
    normal(c) { c.slide([[0, 1], [0, -1]].concat(FC.DIAG)); },
    special: submerge
  });

  /* ---------- Морской конёк (конь) ---------- */
  FC.definePiece('seahorse', {
    name: 'Морской конёк', faction: 'fishfolk', cls: 'knight', abbr: 'Мк', glyph: '♞',
    rules: ['Ходит как конь (2+1), перепрыгивает фигуры, берёт на конечной клетке.', SUB_RULE],
    normal(c) { c.leap(FC.KNIGHT); },
    special: submerge
  });

  /* ---------- Рыболюд-осьминог (ладья) — «Окаменение» ---------- */
  // кого нельзя окаменить: механизмы Дварфов, Ксал'Таргона, королей и лидеров (кроме Короля демонов при живом Призывателе),
  // а в зеркальной партии — ни одну устрицу (иначе стало бы видно, какая настоящая)
  const petrifiable = (g, q) => {
    if (!q || q.petrified || isOyster(q)) return false;
    if (g.partsOf(q).some(t => FC.PIECES[t].royal || FC.PIECES[t].mech || t === 'xal')) return false;
    const L = g.leader(q.owner);
    return !(L && L.p === q);
  };
  FC.definePiece('octopus', {
    name: 'Рыболюд-осьминог', faction: 'fishfolk', cls: 'rook', abbr: 'Ос', ranged: true, glyph: '🐙',
    rules: ['Ходит и берёт как ладья, не перепрыгивает.',
      '2-е нажатие — «Окаменение»: вражеская фигура в 2–8 клетках по вертикали или горизонтали (фигуры на пути закрывают, подводные — нет) превращается в камень до конца партии. Тратит ход.',
      'Окаменевшая фигура не ходит, не берёт, не использует способности, неуязвима и остаётся препятствием. Сдвинуть её может только сдвиг пространства Хтони.',
      'Не окаменяются механизмы Дварфов, Ксал\'Таргон, короли и лидеры. Король демонов окаменяется — после этого Призывателю можно поставить шах и мат.',
      'Перезарядка: 3 своих хода после Окаменения.', SUB_RULE],
    normal(c) { c.slide(FC.ORTH); },
    special(c) {
      const g = c.G, p = c.p;
      if (c.side === p.owner && !c.threat) {
        if (p.cooldown > 0) c.note(`⏳ Окаменение: перезарядка ещё ${p.cooldown - 1 > 0 ? p.cooldown - 1 + ' ход(а)' : 'этот ход'}.`);
        else for (const [dx, dy] of FC.ORTH)
          for (let k = 1; k <= 8; k++) {
            const tx = c.x + dx * k, ty = c.y + dy * k;
            if (!g.inB(tx, ty)) break;
            if (k >= 2) c.zone(tx, ty);
            const q = g.at(tx, ty);
            if (!q) continue;
            if (k >= 2 && q.owner !== c.side) {
              if (!petrifiable(g, q)) c.note(`«${g.name(q)}» нельзя окаменить.`);
              else c.add('ranged', tx, ty, `Окаменение: «${g.name(q)}» станет камнем до конца партии`, gg => {
                const t = gg.at(tx, ty); if (!t) return;
                t.petrified = true; t.mind = null;
                p.cooldown = CD;
                gg.irreversible = true;
                gg.log(`${gg.who(p)} окаменяет ${gg.who(t)} на ${FC.sq(tx, ty)}`);
              }, { petrify: true });
            }
            break;
          }
      }
      submerge(c);
    }
  });

  /* ---------- Рыболюд-удильщик (слон) ---------- */
  FC.definePiece('angler', {
    name: 'Рыболюд-удильщик', faction: 'fishfolk', cls: 'bishop', abbr: 'Уд', glyph: '♝',
    rules: ['Ходит как слон и ещё на 1 клетку по вертикали или горизонтали.', 'Обычные взятия, не перепрыгивает.', SUB_RULE],
    normal(c) { c.slide(FC.DIAG); c.leap(FC.ORTH); },
    special: submerge
  });

  /* ---------- Рыболюд-акула (ферзь) — «Кровавая пасть» ---------- */
  const edible = (g, side, shark, q) => {
    if (!q || q.owner === side || !g.canCaptureAs(side, shark, q) || isOyster(q)) return false;
    if (g.partsOf(q).some(t => FC.PIECES[t].royal) || q.type === g.faction(q.owner).heir) return false;
    const L = g.leader(q.owner);
    return !(L && L.p === q);
  };
  FC.definePiece('shark', {
    name: 'Рыболюд-акула', faction: 'fishfolk', cls: 'queen', abbr: 'Ак', glyph: '🦈',
    rules: ['Ходит и берёт как ферзь.',
      '2-е нажатие — «Кровавая пасть»: съедает все вражеские фигуры на 8 соседних клетках, сама остаётся на месте. Тратит ход.',
      'Не съедает королей и лидеров, окаменевших и подводных. Раз в 4 своих хода.', SUB_RULE],
    normal(c) { c.slide(FC.ALL8); },
    special(c) {
      const g = c.G, p = c.p, side = c.side;
      if (side === p.owner && !c.threat) {
        if (p.cooldown > 0) c.note(`⏳ Кровавая пасть: перезарядка ещё ${p.cooldown - 1 > 0 ? p.cooldown - 1 + ' ход(а)' : 'этот ход'}.`);
        else {
          const hits = [];
          for (const [dx, dy] of FC.ALL8) { const tx = c.x + dx, ty = c.y + dy; if (edible(g, side, p, g.at(tx, ty))) hits.push([tx, ty]); }
          if (!hits.length) c.note('Кровавая пасть: рядом нет врагов, которых можно съесть.');
          else c.add('ranged', c.x, c.y, `Кровавая пасть: съесть соседних врагов (${hits.length})`, gg => {
            for (const [hx, hy] of hits) if (gg.winner == null && gg.at(hx, hy)) gg.capture(hx, hy, p, { maw: true });
            p.cooldown = CD;
          }, { hits, maw: true });
        }
      }
      submerge(c);
    }
  });

  /* ---------- Великая устрица (король) — «Иллюзия» ---------- */
  const OYSTER_RULES = ['Ходит на 1 клетку в любом направлении. Лидер: если настоящую устрицу взяли, Рыболюди проигрывают.',
    '2-е нажатие — «Иллюзия» (раз в 4 своих хода, тратит ход, только под шахом — так можно уйти от шаха): выбираются две свободные клетки по линиям ферзя. Устрица остаётся на месте или переходит на первую клетку; на остальных двух из трёх клеток появляются иллюзии.',
    'Иллюзии ходят как король и погружаются. Брать фигуры может только одна из двух (та, что появилась первой: на первой выбранной клетке или на прежнем месте устрицы). Клетки вокруг себя обе они держат под ударом, как настоящая устрица (ставят шах), — иначе было бы видно, какая настоящая. Соперник не знает, какая устрица настоящая.',
    'Пока есть хотя бы одна иллюзия, настоящей устрице нельзя поставить шах — но взять её можно. Новая «Иллюзия» заменяет обе прежние.', SUB_RULE];
  // свободные клетки по линиям ферзя от (x, y), путь — без фигур
  function queenCells(g, owner, x, y) {
    const r = [];
    for (const [dx, dy] of FC.ALL8)
      for (let k = 1; k < 8; k++) {
        const tx = x + dx * k, ty = y + dy * k;
        if (!g.empty(tx, ty)) break;
        if (!g.underAt(owner, tx, ty)) r.push([tx, ty]);
      }
    return r;
  }
  // создать иллюзии: real — остаётся ли устрица на месте (stay) или переходит на c1
  function makeIllusions(g, owner, from, c1, c2, stay) {
    const o = g.find(from.id); if (!o) return;
    const real = o.p;
    // прежние иллюзии рассеиваются
    for (const e of g.pieces(owner)) if (e.p.type === 'oyster_ill') g.board[e.y][e.x] = null;
    g.players[owner].under = (g.players[owner].under || []).filter(u => u.p.type !== 'oyster_ill');
    let cells;
    if (stay) cells = [c1, c2];
    else { g.board[o.y][o.x] = null; g.board[c1[1]][c1[0]] = real; cells = [[o.x, o.y], c2]; }
    // настоящая устрица получает новый номер — все три фигуры «появляются» одинаково
    const oldId = real.id; real.id = g.nextId++;
    const im = g.players[1 - owner].genImmune; if (im) { const j = im.indexOf(oldId); if (j >= 0) im[j] = real.id; }
    real.moved = true;
    // решение автора (25.11.2026): одна иллюзия берёт фигуры, другая — нет (берёт та, что появляется первой)
    cells.forEach(([x, y], i) => g.spawn('oyster_ill', owner, x, y, Object.assign({ moved: true, cooldown: real.cooldown, illusion: true }, i === 0 ? { canTake: true } : {})));
    const all = [[o.x, o.y], c1, c2].map(([x, y]) => FC.sq(x, y)).sort();
    g.log(`Великая устрица создаёт иллюзии: теперь устрицы на ${all.join(', ')}`);
  }
  FC.definePiece('oyster', {
    name: 'Великая устрица', faction: 'fishfolk', cls: 'king', abbr: 'Ус', royal: true, glyph: '🦪',
    rules: OYSTER_RULES,
    normal(c) { c.leap(FC.ALL8); },
    special(c) {
      const g = c.G, p = c.p, owner = p.owner;
      if (c.side === owner && !c.threat) {
        if (p.cooldown > 0) c.note(`⏳ Иллюзия: перезарядка ещё ${p.cooldown - 1 > 0 ? p.cooldown - 1 + ' ход(а)' : 'этот ход'}.`);
        // решение автора (25.11.2026): Иллюзию можно создать только под шахом
        else if (!g.leaderThreatened(owner)) c.note('Иллюзию можно создать только под шахом.');
        else {
          const cells = queenCells(g, owner, c.x, c.y);
          if (cells.length < 2) c.note('Для Иллюзии нужны две свободные клетки на линиях ферзя.');
          else for (const c1 of cells) {
            c.add('special', c1[0], c1[1], `Иллюзия: первая клетка ${FC.sq(c1[0], c1[1])} (дальше — вторая клетка и где останется устрица)`, gg => {
              p.cooldown = CD;
              const seed = gg.turnNo * 7 + p.id * 3 + c1[0] + c1[1] * 8;
              gg.queue.push({
                owner, kind: 'cells', text: 'Иллюзия: выберите вторую клетку',
                cells: cells.filter(e => e !== c1).map(([x, y]) => ({
                  x, y, fn: g2 => g2.queue.push({
                    owner, kind: 'options', text: 'Где будет настоящая Великая устрица? (соперник этого не увидит)',
                    aiPick: (seed + x + y) % 2,
                    options: [
                      { label: 'Остаться на месте (иллюзии — на выбранных клетках)', fn: g3 => makeIllusions(g3, owner, p, c1, [x, y], true) },
                      { label: `Перейти на первую клетку ${FC.sq(c1[0], c1[1])} (иллюзия — на прежнем месте)`, fn: g3 => makeIllusions(g3, owner, p, c1, [x, y], false) }
                    ]
                  })
                }))
              });
            }, { illusion: true, escapesCheck: true });
          }
        }
      }
      submerge(c);
    }
  });
  FC.definePiece('oyster_ill', {
    // для соперника неотличима от настоящей: то же имя, значок и описание
    name: 'Великая устрица', faction: 'fishfolk', cls: 'king', abbr: 'Ус', royalLook: true, value: 2, glyph: '🦪',
    rules: OYSTER_RULES,
    // решение автора (25.11.2026): берёт фигуры только одна из двух иллюзий (canTake). Обе угрожают и ставят шах как устрица — иначе по шаху
    // было бы видно, какая настоящая
    normal(c) { if (c.threat || c.p.canTake) c.leap(FC.ALL8); else c.leap(FC.ALL8, { capture: false }); },
    special: submerge
  });

  /* ---------- скрытность: какая устрица настоящая (для компьютера-соперника и интерфейса) ---------- */
  // все устрицы стороны (на доске и под водой); null — если иллюзий нет и скрывать нечего
  FC.oysterSecret = (g, owner) => {
    if (g.players[owner].faction !== 'fishfolk' || !illusions(g, owner).length) return null;
    return g.pieces(owner).concat(g.players[owner].under || []).filter(e => isOyster(e.p)).map(e => e.p);
  };
})((typeof window !== 'undefined' ? window : globalThis).FC);
