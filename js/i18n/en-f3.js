'use strict';
/* English: Angels, Fishfolk, Gallars — descriptions, rules, action labels, notes, log lines */
(function () {
  // «X» белых / «X» чёрных — kept as is: the global inl pass turns it into White «X» / Black «X»
  const T = s => FC.tr(s, 'en');
  const turns = n => n + (n === '1' ? ' turn' : ' turns');
  const cd = s => s === 'этот ход' ? 'this turn' : turns(s.replace(/ ход\(а\)$/, ''));
  const ABIL = {
    'Окаменение': 'Petrify', 'Кровавая пасть': 'Blood Maw', 'Иллюзия': 'Illusion', 'Обозримое будущее': 'Foresight',
    'Воскрешение': 'Resurrection'
  };
  const SUB_RULE = "Second tap — «Submerge»: in place, or onto a square of the piece's own pattern, ignoring pieces in the way. Diving onto an enemy piece captures it (except a king), and the piece stays underwater on that square. The piece spends exactly one opponent turn underwater: it cannot be captured and does not block moves or shots, but it cannot act either. Then it surfaces on the same square; if an enemy piece is standing there, it captures it.";
  const TP_RULE = "Second tap — «Teleportation»: swap places with an allied piece on any square this piece could move to or attack on an empty board. Pieces in the way do not matter. Uses the turn.";
  const FIELD = [
    'Does not capture.',
    'Suppression field — the 8 adjacent squares: any pieces inside it, enemy and friendly alike (including your own King), cannot move, capture, shoot or use abilities, and therefore cannot give check.',
    "Xal'Targon inside the field can capture and use abilities but cannot move; TH'Zsal ignores the field.",
    "No king (including your own) except TH'Zsal and the Demon King may enter the field. The Demon King inside the field is frozen — no draw.",
    "If the field covers the enemy king, the game is a draw (does not apply to the Demons' Summoner or the Demon King). Your own King inside your own field simply cannot move — no draw."
  ];

  FC.addTr('en', {
    exact: {
      'Нырком нельзя взять короля.': 'A dive cannot capture a king.',
      /* ---------- faction descriptions ---------- */
      'Небесная армия. Ангелы-пешки перепрыгивают фигуры, а их гибель делает Небесного генерала неуязвимым для убийцы. Архангел обращает соседних врагов в Ангелов, Херувим мечет молнии, Престолы с каждым ходом сильнее («Солнце»), Серафим воскрешает павших. Лидер — Серафим.':
        'The heavenly host. Angel pawns jump over pieces, and when one is killed, the Heavenly General becomes immune to its killer. The Archangel converts adjacent enemies into Angels, the Cherub hurls lightning, the Thrones grow stronger every turn («Sun»), and the Seraph resurrects the fallen. Leader: the Seraph.',
      'Подводная цивилизация. Любая фигура может погрузиться и на ход противника стать неуязвимой. Крабы ходят вбок, Осьминог превращает врагов в камень, Акула пожирает всех врагов рядом, а Великая устрица прячется среди своих иллюзий. Лидер — Великая устрица.':
        'An underwater civilization. Any piece can submerge and become invulnerable for the opponent\'s turn. Crabs move sideways, the Octopus turns enemies to stone, the Shark devours every adjacent enemy, and the Great Oyster hides among its illusions. Leader: the Great Oyster.',
      'Инопланетная научная экспедиция. Любая фигура может телепортом поменяться местами с союзником. Сдерживатели и Наблюдатели не берут, но замораживают все фигуры вокруг себя — и чужие, и свои. Архонт подсказывает лучшие ходы, Хомяк копит заряды на лишний прыжок, а раз за партию можно откатить время на 5 полуходов. Лидер — Король Галларцев.':
        'An alien scientific expedition. Any piece can teleport to swap places with an ally. Containments and Observers do not capture but freeze all pieces around them, enemy and friendly alike. The Archon suggests the best moves, the Hamster stores charges for an extra jump, and once per game time can be rolled back 5 half-moves. Leader: the Gallar King.',

      /* ---------- Angels: rules ---------- */
      'Ходит и берёт как обычная пешка: на 1 клетку вперёд (с начальной позиции — на 2), берёт по диагонали вперёд.':
        'Moves and captures like a normal pawn: 1 square forward (2 from the starting position), captures diagonally forward.',
      'Перепрыгивает фигуры: если клетка впереди занята, может перепрыгнуть одну фигуру на следующую свободную клетку. Двойной ход тоже идёт через фигуры. Взятие — обычное.':
        'Jumps over pieces: if the square ahead is occupied, it may jump over that one piece to the next empty square. The double move can also pass over pieces. Captures normally.',
      'На противоположном краю становится Небесным генералом.':
        'Becomes a Heavenly General on the far edge.',
      'Если вражеская фигура берёт Ангела, Небесный генерал до конца партии неуязвим именно для этой фигуры.':
        'If an enemy piece captures an Angel, the Heavenly General is immune to that particular piece for the rest of the game.',
      'Ходит как конь (2+1), перепрыгивает фигуры.':
        'Moves like a knight (2+1), jumps over pieces.',
      '2-е нажатие — «Искупление»: вражеская фигура на соседней клетке (по вертикали, горизонтали или диагонали) становится Ангелом-пешкой Ангелов. Прежние ход и способности исчезают. Тратит ход.':
        'Second tap — «Redemption»: an enemy piece on an adjacent square (orthogonal or diagonal) becomes an Angel pawn of the Angels. Its former movement and abilities are lost. Uses the turn.',
      'Нельзя обратить королей и лидеров фракций, Короля демонов, механизмы Дварфов.':
        "Cannot convert kings and faction leaders, the Demon King, or the Dwarves' mechanisms.",
      'Ходит и берёт как ладья, не перепрыгивает.':
        'Moves and captures like a rook, does not jump.',
      '2-е нажатие — «Бросок молнии» по вертикали и горизонтали: цель в 1–2 клетках — ближнее взятие (Херувим встаёт на её клетку); в 3 клетках и дальше — дальнее взятие без перемещения. Фигуры на пути закрывают удар.':
        'Second tap — «Lightning Strike» along ranks and files: a target 1–2 squares away is captured in melee (the Cherub moves onto its square); at 3 squares or more it is a ranged capture without moving. Pieces in the way block the strike.',
      'После дальней атаки — перезарядка: следующий свой ход дальняя атака недоступна.':
        'After a ranged attack there is a cooldown: the ranged attack is unavailable on your next turn.',
      'Ходит и берёт как слон, не перепрыгивает.':
        'Moves and captures like a bishop, does not jump.',
      '«Солнце» — сила растёт со временем: стадия +1 раз в два хода Ангелов, общая для всех Престолов.':
        '«Sun» — power grows over time: the stage rises by 1 every two Angel turns, shared by all Thrones.',
      '1-я стадия — ещё и на 1 клетку по вертикали и горизонтали; дальше дальность по прямой растёт на 1 с каждой стадией; с 8-й стадии — без ограничений.':
        'Stage 1 — also 1 square orthogonally; after that the orthogonal range grows by 1 with each stage; from stage 8 it is unlimited.',
      '9-я стадия — перепрыгивает фигуры. С 10-й — ещё и ход на любую клетку в радиусе 2, радиус растёт до 8, потом уменьшается до 2 и снова растёт.':
        'Stage 9 — jumps over pieces. From stage 10 — can also move to any square within radius 2; the radius grows to 8, then shrinks back to 2 and grows again.',
      'Всё накапливается: прежние возможности сохраняются.':
        'Everything accumulates: earlier abilities are kept.',
      'Шах Престол ставит только ходом ферзя или слона по свободной линии. Прыжком через фигуры и ходом в радиусе шаха нет — и короля так взять нельзя.':
        'A Throne gives check only with a queen or bishop move along a clear line. Jumps over pieces and radius moves give no check, and a king cannot be captured that way.',
      'Ходит и берёт как ферзь, не перепрыгивает.':
        'Moves and captures like a queen, does not jump.',
      'Пассивно: когда вражеская фигура берёт Ангела-пешку, генерал до конца партии неуязвим для этой конкретной фигуры (не для всех фигур того же вида). Остальные фигуры могут его брать.':
        'Passive: when an enemy piece captures an Angel pawn, the General is immune to that specific piece for the rest of the game (not to all pieces of that type). Other pieces can still capture it.',
      'Ходит на 1 клетку в любом направлении. Лидер: под шах ходить нельзя, мат — поражение.':
        'Moves 1 square in any direction. Leader: cannot move into check; checkmate means defeat.',
      '2-е нажатие — «Воскрешение»: погибшая союзная фигура возвращается на свою стартовую клетку, если та свободна, а Серафим стоит не дальше 1 клетки от неё. Тратит ход.':
        'Second tap — «Resurrection»: a fallen allied piece returns to its starting square if that square is empty and the Seraph is no more than 1 square away from it. Uses the turn.',
      'Перезарядка 10 своих ходов, не больше 2 воскрешений за партию. Фигура воскресает в том виде, в каком погибла; обращённые Искуплением не воскресают.':
        'Cooldown: 10 of your turns; no more than 2 resurrections per game. A piece returns in the form it had when it died; pieces converted by Redemption cannot be resurrected.',

      /* ---------- Angels: labels and notes ---------- */
      'Двойной ход': 'Double move',
      'Тройной ход': 'Triple move',
      'Прыжок через фигуру': 'Jump over a piece',
      'Бросок молнии (ближний): взятие с перемещением': 'Lightning Strike (close): capture and move',
      'Бросок молнии (дальний): Херувим остаётся на месте': 'Lightning Strike (ranged): the Cherub stays in place',
      'Рядом нет вражеских фигур для Искупления.': 'No adjacent enemy pieces to redeem.',
      'Нет целей для Броска молнии.': 'No targets for Lightning Strike.',
      'Прыжком и ходом в радиусе короля взять нельзя — только по свободной линии.': 'A king cannot be captured by a jump or a radius move — only along a clear line.',
      'Нет павших фигур для Воскрешения.': 'No fallen pieces to resurrect.',
      'Серафим должен стоять не дальше 1 клетки от стартовой клетки павшей фигуры.': "The Seraph must be no more than 1 square from the fallen piece's starting square.",
      // ability names on their own
      'Искупление': 'Redemption', 'Бросок молнии': 'Lightning Strike', 'Солнце': 'Sun',
      'Погружение': 'Submerge', 'Окаменение': 'Petrify', 'Кровавая пасть': 'Blood Maw', 'Иллюзия': 'Illusion',
      'Телепортация': 'Teleportation', 'Энергетические щёки': 'Energy Cheeks', 'Обозримое будущее': 'Foresight',
      'Хронологический откат': 'Chronological Rollback',

      /* ---------- Fishfolk: rules ---------- */
      '2-е нажатие — «Погружение»: на месте или на клетку своей схемы, не обращая внимания на фигуры на пути. Нырок на вражескую фигуру берёт её (кроме короля), фигура остаётся под водой на этой клетке. Под водой фигура проводит ровно один ход соперника: её нельзя взять, она не мешает ходам и выстрелам, но и сама ничего не делает. Потом всплывает на той же клетке; если там встал враг — берёт его.':
        SUB_RULE,
      'Ходит только на 1 клетку вправо или влево. Берёт по диагонали вперёд на 1 клетку.':
        'Moves only 1 square left or right. Captures 1 square diagonally forward.',
      'Стоят на 2-м и 3-м рядах через клетку: на клетках цвета, противоположного клетке своей Акулы.':
        "Stand on the 2nd and 3rd ranks on alternate squares: on squares of the opposite colour to their Shark's square.",
      'На дальнем ряду превращается в Рыболюда-омара.':
        'Promotes to a Lobster Fishfolk on the far rank.',
      'По вертикали и по диагонали на любое число клеток; по горизонтали не ходит.':
        'Moves any number of squares vertically or diagonally; does not move horizontally.',
      'Берёт на конечной клетке, не перепрыгивает.':
        'Captures on the destination square, does not jump.',
      'Ходит как конь (2+1), перепрыгивает фигуры, берёт на конечной клетке.':
        'Moves like a knight (2+1), jumps over pieces, captures on the destination square.',
      '2-е нажатие — «Окаменение»: вражеская фигура в 2–8 клетках по вертикали или горизонтали (фигуры на пути закрывают, подводные — нет) превращается в камень до конца партии. Тратит ход.':
        'Second tap — «Petrify»: an enemy piece 2–8 squares away along a rank or file (pieces in the way block it, submerged ones do not) is turned to stone for the rest of the game. Uses the turn.',
      'Окаменевшая фигура не ходит, не берёт, не использует способности, неуязвима и остаётся препятствием. Сдвинуть её может только сдвиг пространства Хтони.':
        "A petrified piece cannot move, capture or use abilities, is invulnerable and remains an obstacle. Only Chthon's space shift can move it.",
      "Не окаменяются механизмы Дварфов, Ксал'Таргон, короли и лидеры. Король демонов окаменяется — после этого Призывателю можно поставить шах и мат.":
        "The Dwarves' mechanisms, Xal'Targon, kings and leaders cannot be petrified. The Demon King can be petrified — after that the Summoner can be checked and checkmated.",
      'Перезарядка: 3 своих хода после Окаменения.':
        'Cooldown: 3 of your turns after Petrify.',
      'Ходит как слон и ещё на 1 клетку по вертикали или горизонтали.':
        'Moves like a bishop, and also 1 square orthogonally.',
      'Обычные взятия, не перепрыгивает.':
        'Captures normally, does not jump.',
      'Ходит и берёт как ферзь.':
        'Moves and captures like a queen.',
      '2-е нажатие — «Кровавая пасть»: съедает все вражеские фигуры на 8 соседних клетках, сама остаётся на месте. Тратит ход.':
        'Second tap — «Blood Maw»: devours every enemy piece on the 8 adjacent squares while staying in place. Uses the turn.',
      'Не съедает королей и лидеров, окаменевших и подводных. Раз в 4 своих хода.':
        'Does not devour kings and leaders, petrified or submerged pieces. Once every 4 of your turns.',
      'Ходит на 1 клетку в любом направлении. Лидер: если настоящую устрицу взяли, Рыболюди проигрывают.':
        'Moves 1 square in any direction. Leader: if the real oyster is captured, the Fishfolk lose.',
      '2-е нажатие — «Иллюзия» (раз в 4 своих хода, тратит ход, только под шахом — так можно уйти от шаха): выбираются две свободные клетки по линиям ферзя. Устрица остаётся на месте или переходит на первую клетку; на остальных двух из трёх клеток появляются иллюзии.':
        'Second tap — «Illusion» (once every 4 of your turns, uses the turn, only while in check — a way to escape check): choose two empty squares along queen lines. The oyster stays in place or moves to the first square; illusions appear on the other two of the three squares.',
      'Иллюзии ходят как король и погружаются. Брать фигуры может только одна из двух (та, что появилась первой: на первой выбранной клетке или на прежнем месте устрицы). Клетки вокруг себя обе они держат под ударом, как настоящая устрица (ставят шах), — иначе было бы видно, какая настоящая. Соперник не знает, какая устрица настоящая.':
        "Illusions move like a king and can submerge. Only one of the two can capture (the one that appeared first: on the first chosen square or on the oyster's former square). Both attack the squares around them like the real oyster (and give check) — otherwise it would be obvious which one is real. The opponent does not know which oyster is real.",
      'Пока есть хотя бы одна иллюзия, настоящей устрице нельзя поставить шах — но взять её можно. Новая «Иллюзия» заменяет обе прежние.':
        'While at least one illusion exists, the real oyster cannot be put in check — but it can be captured. A new «Illusion» replaces both previous ones.',

      /* ---------- Fishfolk: labels, prompts, notes ---------- */
      'Погружение на месте: на ход соперника фигура уйдёт под воду': "Submerge in place: the piece goes underwater for the opponent's turn",
      'Кровавая пасть: рядом нет врагов, которых можно съесть.': 'Blood Maw: no adjacent enemies that can be devoured.',
      'Иллюзию можно создать только под шахом.': 'An Illusion can only be created while in check.',
      'Для Иллюзии нужны две свободные клетки на линиях ферзя.': 'An Illusion needs two empty squares on queen lines.',
      'Иллюзия: выберите вторую клетку': 'Illusion: choose the second square',
      'Где будет настоящая Великая устрица? (соперник этого не увидит)': 'Where will the real Great Oyster be? (your opponent will not see this)',
      'Остаться на месте (иллюзии — на выбранных клетках)': 'Stay in place (illusions on the chosen squares)',
      'Это была иллюзия — она рассеивается.': 'It was an illusion — it dissolves.',

      /* ---------- Gallars: rules ---------- */
      '2-е нажатие — «Телепортация»: поменяться местами с союзной фигурой на любой клетке, куда эта фигура могла бы сходить или ударить на пустой доске. Фигуры на пути не мешают. Тратит ход.':
        TP_RULE,
      '2-е нажатие — «Телепортация»: поменяться местами с союзником на соседней клетке. Так можно уйти из-под шаха, если после обмена шаха нет. Король не может войти в подавляющее поле.':
        'Second tap — «Teleportation»: swap places with an ally on an adjacent square. This can be used to escape check if there is no check after the swap. The king cannot enter a suppression field.',
      'Ход на 1 клетку вперёд, взятие по диагонали вперёд на 1 клетку.':
        'Moves 1 square forward, captures 1 square diagonally forward.',
      'С начальной клетки: со 2-го ряда — до 2 клеток, с 1-го ряда — до 3 клеток (путь должен быть свободен).':
        'From its starting square: up to 2 squares from the 2nd rank, up to 3 squares from the 1st rank (the path must be clear).',
      'Может вернуться на клетку, с которой сделал свой предыдущий ход, — в любой момент, пока она свободна; возвратом не берёт.':
        'May return to the square it made its previous move from — at any time, as long as it is empty; a return move cannot capture.',
      'Взятие на проходе — как в шахматах, в том числе после тройного хода.':
        'En passant works as in chess, including after a triple move.',
      'На последнем ряду превращается в Полевого учёного.':
        'Promotes to a Field Scientist on the last rank.',
      'Усиленная пешка: в неё превращается Исследователь на последнем ряду.':
        'Enhanced pawn: an Explorer promotes to it on the last rank.',
      'Ходит и берёт на 1 клетку в любую сторону, как король, но сам не король: шах ему не ставят.':
        'Moves and captures 1 square in any direction, like a king, but is not a king: it cannot be checked.',
      'Возврат: может вернуться на клетку, где стоял два своих хода назад, — фигуры на пути не мешают, клетка должна быть свободна; возвратом не берёт. Возврат отменяет эти два хода: следующий возврат — снова только после двух новых ходов.':
        'Return: may go back to the square it stood on two of its own moves ago — pieces in the way do not matter, the square must be empty; a return does not capture. The return cancels those two moves: the next return is possible only after two new moves.',
      '«Энергетические щёки»: за каждый обычный ход без взятия — 1 заряд, не больше 3. За взятие заряд не даётся.':
        '«Energy Cheeks»: each normal move without a capture gives 1 charge, up to 3. A capture gives no charge.',
      '2-е нажатие при 3 зарядах — дополнительный прыжок коня этим Хомяком. Ход Галларцев он не тратит: после него Галларцы делают свой обычный ход. Заряды сбрасываются.':
        'Second tap with 3 charges — an extra knight jump by this Hamster. It does not use the Gallars\' turn: afterwards the Gallars make their normal move. The charges are reset.',
      'Дополнительным прыжком нельзя взять короля соперника.':
        "The extra jump cannot capture the opponent's king.",
      [FIELD_RU(0)]: FIELD[0],
      [FIELD_RU(1)]: FIELD[1],
      [FIELD_RU(2)]: FIELD[2],
      [FIELD_RU(3)]: FIELD[3],
      [FIELD_RU(4)]: FIELD[4],
      'Ходит по вертикали и горизонтали не дальше 3 клеток, не перепрыгивает.':
        'Moves up to 3 squares orthogonally, does not jump.',
      'Ходит по диагонали не дальше 3 клеток, не перепрыгивает.':
        'Moves up to 3 squares diagonally, does not jump.',
      'Классический ферзь, не перепрыгивает.':
        'A classic queen, does not jump.',
      '2-е нажатие — «Обозримое будущее»: подсказка по текущей позиции. Синим — лучший («бриллиантовый») ход Галларцев, зелёным — ещё три хороших; алым — лучший ход соперника, красным — ещё три его хороших хода.':
        "Second tap — «Foresight»: a hint for the current position. Blue — the Gallars' best («brilliant») move, green — three more good ones; scarlet — the opponent's best move, red — three more of their good moves.",
      'Подсказки видит только игрок за Галларцев. Ход не тратит, перезарядка 3 хода.':
        'Only the Gallars player sees the hints. Does not use the turn; cooldown 3 turns.',
      'Классический король. В начале партии случайно получает имя (Чатуранга, Шатрандж, Карлсен, Фишер, Каспаров, Карпов, Капабланка, Морфи, Полгар, Хармон, Вэньцзюнь, Накамура, изредка — Олег).':
        'A classic king. At the start of the game it gets a random name (Chaturanga, Shatranj, Carlsen, Fischer, Kasparov, Karpov, Capablanca, Morphy, Polgar, Harmon, Wenjun, Nakamura, and rarely Oleg).',
      'Не может войти в подавляющее поле — ни в своё, ни в чужое.':
        'Cannot enter a suppression field — neither its own nor the enemy\'s.',
      '«Хронологический откат» (2-е нажатие, раз за партию, в начале своего хода до любого действия): вся партия возвращается на 5 полуходов назад, со всеми взятыми фигурами, зарядами и перезарядками. Ход не тратит: после отката ходят Галларцы, но в этот ход брать вражеского короля нельзя. Само использование отката не отменяется.':
        "«Chronological Rollback» (second tap, once per game, at the start of your turn before any action): the whole game returns 5 half-moves back, with all captured pieces, charges and cooldowns. Does not use the turn: after the rollback the Gallars move, but they cannot capture the enemy king this turn. The use of the rollback itself is not undone.",

      /* ---------- Gallars: labels and notes ---------- */
      'Король не может войти в подавляющее поле — такой обмен невозможен.': 'A king cannot enter a suppression field — this swap is impossible.',
      'Обозримое будущее: показать лучшие ходы (ход Галларцев не тратится)': "Foresight: show the best moves (does not use the Gallars' turn)",
      'Хронологический откат уже использован в этой партии.': 'Chronological Rollback has already been used this game.',
      'Хронологический откат объявляется в начале хода, до любого действия.': 'Chronological Rollback must be declared at the start of the turn, before any action.'
    },
    re: [
      /* ---------- log lines (with optional "[12] " prefix) ---------- */
      [/^(\[\d+\] )?Небесный генерал отныне неуязвим для («[^»]+» (?:белых|чёрных))$/, '$1Heavenly General is now immune to $2'],
      [/^(\[\d+\] )?Искупление: («[^»]+» (?:белых|чёрных)) становится Ангелом-пешкой Ангелов$/, '$1Redemption: $2 becomes an Angel pawn of the Angels'],
      [/^(\[\d+\] )?Серафим воскрешает «([^»]+)» на ([a-h][1-8]) \(воскрешений: (\d+)\/(\d+)\)$/, (m, p, n, sq, a, b) => (p || '') + 'Seraph resurrects «' + T(n) + '» on ' + sq + ' (resurrections: ' + a + '/' + b + ')'],
      [/^(\[\d+\] )?Это была иллюзия — она рассеивается\.$/, '$1It was an illusion — it dissolves.'],
      [/^(\[\d+\] )?(«[^»]+» (?:белых|чёрных)) не может всплыть на ([a-h][1-8]): клетку заняла фигура, которую нельзя взять, — остаётся под водой$/, '$1$2 cannot surface on $3: the square is occupied by a piece that cannot be captured — it stays underwater'],
      [/^(\[\d+\] )?(«[^»]+» (?:белых|чёрных)) всплывает на ([a-h][1-8]) под фигурой соперника и берёт её$/, "$1$2 surfaces on $3 beneath an enemy piece and captures it"],
      [/^(\[\d+\] )?(«[^»]+» (?:белых|чёрных)) всплывает на ([a-h][1-8])$/, '$1$2 surfaces on $3'],
      [/^(\[\d+\] )?(«[^»]+» (?:белых|чёрных)) погружается на ([a-h][1-8])$/, '$1$2 submerges on $3'],
      [/^(\[\d+\] )?(«[^»]+» (?:белых|чёрных)) погружается и плывёт под водой: ([a-h][1-8]) → ([a-h][1-8])$/, '$1$2 submerges and swims underwater: $3 → $4'],
      [/^(\[\d+\] )?(«[^»]+» (?:белых|чёрных)) окаменяет («[^»]+» (?:белых|чёрных)) на ([a-h][1-8])$/, '$1$2 petrifies $3 on $4'],
      [/^(\[\d+\] )?Великая устрица создаёт иллюзии: теперь устрицы на ([a-h1-8, ]+)$/, '$1Great Oyster creates illusions: there are now oysters on $2'],
      [/^(\[\d+\] )?(«[^»]+» (?:белых|чёрных)) телепортируется: меняется местами с («[^»]+» (?:белых|чёрных)) \(([a-h][1-8]) ↔ ([a-h][1-8])\)$/, '$1$2 teleports: swaps places with $3 ($4 ↔ $5)'],
      [/^(\[\d+\] )?(«[^»]+» (?:белых|чёрных)) тратит заряды «Энергетических щёк»$/, '$1$2 spends its «Energy Cheeks» charges'],
      [/^(\[\d+\] )?(«[^»]+» (?:белых|чёрных)) заглядывает в обозримое будущее$/, '$1$2 looks into the foreseeable future'],
      [/^(\[\d+\] )?⏪ Хронологический откат: партия возвращена на (\d+) полуходов назад\. Ходят (Белые|Чёрные)\.$/, (m, p, n, c) => (p || '') + '⏪ Chronological Rollback: the game is returned ' + n + ' half-moves back. ' + (c === 'Белые' ? 'White' : 'Black') + ' to move.'],

      /* ---------- cooldown notes ---------- */
      [/^⏳ (Окаменение|Кровавая пасть|Иллюзия|Обозримое будущее|Воскрешение): перезарядка ещё (этот ход|\d+ ход\(а\))\.$/, (m, a, s) => '⏳ ' + ABIL[a] + ': cooldown, ' + cd(s) + ' left.'],

      /* ---------- Angels: labels and notes ---------- */
      [/^Искупление: «([^»]+)» становится Ангелом$/, (m, n) => 'Redemption: «' + T(n) + '» becomes an Angel'],
      [/^«([^»]+)» нельзя обратить Искуплением\.$/, (m, n) => '«' + T(n) + '» cannot be converted by Redemption.'],
      [/^«Солнце», стадия (\d+): по прямой — (без ограничений|до \d+)(, прыжки через фигуры)?(, радиус \d+)?\.$/, (m, s, r, j, rad) =>
        '«Sun», stage ' + s + ': straight line — ' + (r === 'без ограничений' ? 'unlimited' : 'up to ' + r.slice(3)) + (j ? ', jumps over pieces' : '') + (rad ? ', radius ' + rad.replace(', радиус ', '') : '') + '.'],
      [/^Воскрешение исчерпано \((\d+) за партию\)\.$/, 'Resurrection is used up ($1 per game).'],
      [/^Стартовая клетка ([a-h][1-8]) занята — «([^»]+)» не воскресить\.$/, (m, sq, n) => 'Starting square ' + sq + ' is occupied — «' + T(n) + '» cannot be resurrected.'],
      [/^Воскрешение: «([^»]+)» на ([a-h][1-8])$/, (m, n, sq) => 'Resurrection: «' + T(n) + '» on ' + sq],

      /* ---------- Fishfolk: labels and notes ---------- */
      [/^Погружение: под водой на ([a-h][1-8]), всплывёт там после хода соперника$/, "Submerge: underwater to $1, surfaces there after the opponent's turn"],
      [/^Нырок со взятием «([^»]+)»: останется под водой на ([a-h][1-8]), всплывёт после хода соперника$/, (m, n, q) => 'Dive capturing «' + T(n) + '»: stays underwater on ' + q + ", surfaces after the opponent's turn"],
      [/^Окаменение: «([^»]+)» станет камнем до конца партии$/, (m, n) => 'Petrify: «' + T(n) + '» turns to stone for the rest of the game'],
      [/^«([^»]+)» нельзя окаменить\.$/, (m, n) => '«' + T(n) + '» cannot be petrified.'],
      [/^Кровавая пасть: съесть соседних врагов \((\d+)\)$/, 'Blood Maw: devour adjacent enemies ($1)'],
      [/^Иллюзия: первая клетка ([a-h][1-8]) \(дальше — вторая клетка и где останется устрица\)$/, 'Illusion: first square $1 (next — the second square and where the oyster stays)'],
      [/^Перейти на первую клетку ([a-h][1-8]) \(иллюзия — на прежнем месте\)$/, 'Move to the first square $1 (an illusion stays on the former square)'],

      /* ---------- Gallars: labels and notes ---------- */
      [/^Телепортация: поменяться местами с «([^»]+)»$/, (m, n) => 'Teleportation: swap places with «' + T(n) + '»'],
      [/^«([^»]+)» окаменела — с ней нельзя поменяться местами\.$/, (m, n) => '«' + T(n) + '» is petrified — cannot swap places with it.'],
      [/^«([^»]+)» в подавляющем поле — с ней нельзя поменяться местами\.$/, (m, n) => '«' + T(n) + '» is in a suppression field — cannot swap places with it.'],
      [/^Взятие на проходе: «([^»]+)» на ([a-h][1-8])$/, (m, n, sq) => 'En passant: «' + T(n) + '» on ' + sq],
      [/^Возврат на предыдущую клетку ([a-h][1-8])$/, 'Return move to previous square $1'],
      [/^Возврат на 2 своих хода назад: ([a-h][1-8])$/, 'Return two own moves back: $1'],
      [/^Энергетические щёки: дополнительный прыжок( со взятием «([^»]+)»)? \(ход Галларцев не тратится\)$/, (m, w, n) =>
        'Energy Cheeks: extra jump' + (w ? ' capturing «' + T(n) + '»' : '') + " (does not use the Gallars' turn)"],
      [/^Энергетические щёки: заряды (\d+) из 3\.$/, 'Energy Cheeks: $1 of 3 charges.'],
      [/^Хронологический откат: в партии ещё нет (\d+) полуходов\.$/, 'Chronological Rollback: the game does not have $1 half-moves yet.'],
      [/^Хронологический откат: вернуть партию на (\d+) полуходов назад \(раз за партию, ход не тратится\)$/, 'Chronological Rollback: return the game $1 half-moves back (once per game, does not use the turn)']
    ]
  });

  // Russian texts of the shared suppression-field rules (Containment and Observer)
  function FIELD_RU(i) {
    return ['Не берёт фигуры.',
      'Подавляющее поле — 8 соседних клеток: любые фигуры в нём, и вражеские, и свои (в том числе свой Король), не ходят, не берут, не стреляют и не используют способности, а значит, и не ставят шах.',
      "Ксал'Таргон в поле может брать и использовать способности, но не перемещаться; ТХ'Зсал полю не подчиняется.",
      "Ни один король (и свой тоже), кроме ТХ'Зсала и Короля демонов, не может войти в поле. Король демонов в поле замирает, ничьей нет.",
      'Если поле накрыло вражеского короля — ничья (на Призывателя и Короля демонов не действует). Свой Король в своём поле просто не ходит — ничьей нет.'][i];
  }
})();
