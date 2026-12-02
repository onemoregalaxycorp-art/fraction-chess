'use strict';
/* English: Dwarves, Elves, Chthon — descriptions, rules, action labels, notes, log lines */
FC.addTr('en', {
  exact: {
    /* ================= ДВАРФЫ ================= */
    'Инженерия: фигуры создают механические копии — механические пешки, слонов, ладей, коней и Королевский механизм. Механизм Королевский + механический ферзь = Великий механизм и победа.':
      'Engineering: pieces build mechanical copies — Mechanical Pawns, Bishops, Rooks, Knights and the Royal Mechanism. Royal Mechanism + Mechanical Queen = Great Mechanism and victory.',
    // общие правила механизмов
    'Механизм: не может создавать другие механизмы. Нежить не может забрать его в пул, Лич не превращает, а поглощает его.':
      'Mechanism: cannot create other mechanisms. The Undead cannot take it into their pool; the Lich absorbs it instead of transforming it.',
    'Может встать на клетку своего Королевского механизма (или Королевский механизм — на его клетку): оба исчезают, появляется улучшенный механизм.':
      'Can move onto the square of its own Royal Mechanism (or the Royal Mechanism onto its square): both vanish and an upgraded mechanism appears.',
    "Остаётся под контролем своего призывателя: пока он жив, призыватель не может создать новый механизм, а при каждом ходе призывателя улучшенный механизм обязан тоже сходить. После взятия не уничтожается.":
      "Stays under its summoner's control: while it is alive, the summoner cannot create a new mechanism, and every time the summoner moves, the upgraded mechanism must move too. Not destroyed after capturing.",
    // Пешка дварфов
    'Ход на 1 клетку вперёд, без двойного хода.': 'Moves 1 square forward; no double step.',
    'Берёт по диагонали вперёд на 1 клетку.': 'Captures 1 square diagonally forward.',
    '2-е нажатие — вместо хода создаёт механическую пешку на свободной клетке прямо перед собой. Не больше 2 механических пешек за партию (у каждой пешки свой счёт).':
      'Second tap — instead of moving, creates a Mechanical Pawn on the empty square directly ahead. At most 2 Mechanical Pawns per game (each pawn keeps its own count).',
    'На краю доски становится Инженером I уровня.': 'On reaching the far edge, becomes a Level I Engineer.',
    'Эта пешка уже создала 2 механические пешки — больше нельзя.': 'This pawn has already created 2 Mechanical Pawns — no more are allowed.',
    'Клетка перед пешкой занята — механическую пешку создать негде.': 'The square ahead of the pawn is occupied — there is nowhere to create a Mechanical Pawn.',
    // Механическая пешка
    'Ход на 1 клетку вперёд (у механизмов Инженера «вперёд» — в обратную сторону).':
      "Moves 1 square forward (an Engineer's mechanisms advance in the reverse direction).",
    'Берёт фигуру прямо перед собой на 1 клетку и после взятия уничтожается.': 'Captures the piece 1 square directly ahead and is destroyed after capturing.',
    'На противоположном краю (по направлению своего движения) становится механическим ферзём.': 'On the opposite edge (in its direction of travel), becomes a Mechanical Queen.',
    'Взятие прямо перед собой': 'Capture straight ahead',
    // Механический ферзь
    'Ходит как ферзь, не перепрыгивает фигуры.': 'Moves like a queen; cannot jump over pieces.',
    'Обычное взятие — после него механизм уничтожается.': 'Normal capture — the mechanism is destroyed afterwards.',
    'Рядом с Королевским механизмом может стать частью Великого механизма.': 'Next to the Royal Mechanism, it can become part of the Great Mechanism.',
    // Инженер
    'Ходит на 1 клетку в любую сторону, берёт так же.': 'Moves 1 square in any direction and captures the same way.',
    '2-е нажатие — создаёт механическую пешку без ограничения за партию, но одновременно может существовать только одна его механическая пешка.':
      'Second tap — creates a Mechanical Pawn with no per-game limit, but only one of its Mechanical Pawns can exist at a time.',
    'Его механические пешки идут в обратную сторону (к своему краю доски); создаются на соседней клетке в этом направлении.':
      'Its Mechanical Pawns move in the reverse direction (toward your own edge of the board) and are created on the adjacent square in that direction.',
    'Механическая пешка Инженера ещё на доске — новую можно создать после её уничтожения.':
      "The Engineer's Mechanical Pawn is still on the board — a new one can be created once it is destroyed.",
    'Клетка, где создаётся механическая пешка, занята.': 'The square where the Mechanical Pawn would be created is occupied.',
    'Создать механическую пешку (идёт в обратную сторону)': 'Create a Mechanical Pawn (moves in reverse)',
    // Дварф-слон
    'Ходит как слон.': 'Moves like a bishop.',
    '2-е нажатие — призывает механического слона на свободную соседнюю клетку по диагонали (впереди или позади). Одновременно — один; повторный призыв разбирает старого.':
      'Second tap — summons a Mechanical Bishop onto an empty diagonally adjacent square (ahead or behind). One at a time; summoning again dismantles the old one.',
    'Пока жив его улучшенный механический слон — нового призвать нельзя, а при каждом ходе Дварф-слона улучшенный механизм обязан тоже сходить.':
      'While its Upgraded Mechanical Bishop is alive, no new one can be summoned, and every time the Dwarf Bishop moves, the upgraded mechanism must move too.',
    'Пока жив улучшенный механический слон, нового призвать нельзя.': 'While the Upgraded Mechanical Bishop is alive, a new one cannot be summoned.',
    'Призвать механического слона (старый будет разобран)': 'Summon a Mechanical Bishop (the old one will be dismantled)',
    'Призвать механического слона': 'Summon a Mechanical Bishop',
    'Нет свободных соседних клеток по диагонали.': 'No empty diagonally adjacent squares.',
    // Механический слон
    'По диагонали не дальше 3 клеток, не перепрыгивает фигуры.': 'Moves diagonally up to 3 squares; cannot jump over pieces.',
    'Созданный Дварф-слоном: не берёт фигуры, служит препятствием (его можно уничтожить).':
      'Created by a Dwarf Bishop: does not capture; serves as an obstacle (it can be destroyed).',
    'Созданный Дварф-ферзём: берёт фигуры и после взятия уничтожается.': 'Created by a Dwarf Queen: captures pieces and is destroyed after capturing.',
    'Может встать на клетку своего Королевского механизма (или он — на его клетку): оба исчезают, появляется улучшенный механический слон.':
      'Can move onto the square of its own Royal Mechanism (or the Royal Mechanism onto its square): both vanish and an Upgraded Mechanical Bishop appears.',
    // Дварф-ладья
    'Ходит как ладья.': 'Moves like a rook.',
    '2-е нажатие — создаёт механическую ладью на свободной соседней клетке по горизонтали или вертикали. Одновременно — одна; повторный призыв разбирает старую.':
      'Second tap — creates a Mechanical Rook on an empty orthogonally adjacent square. One at a time; summoning again dismantles the old one.',
    'Связь: если Дварф-ладья перемещается, её механическая ладья обязана переместиться в тот же ход (легальным ходом). Если механизм не может сходить — ладья не может переместиться. Нет механизма — ограничения нет. Механизм может ходить сам, без ладьи.':
      'Link: when the Dwarf Rook moves, its Mechanical Rook must also move on the same turn (with a legal move). If the mechanism cannot move, the rook cannot move. No mechanism — no restriction. The mechanism may also move on its own, without the rook.',
    'Пока жива улучшенная механическая ладья, новую создать нельзя.': 'While the Upgraded Mechanical Rook is alive, a new one cannot be created.',
    'Создать механическую ладью (старая будет разобрана)': 'Create a Mechanical Rook (the old one will be dismantled)',
    'Создать механическую ладью': 'Create a Mechanical Rook',
    'Нет свободных соседних клеток по горизонтали и вертикали.': 'No empty orthogonally adjacent squares.',
    // Механическая ладья
    'По горизонтали и вертикали не дальше 3 клеток, не перепрыгивает фигуры.': 'Moves orthogonally up to 3 squares; cannot jump over pieces.',
    'Созданная Дварф-ладьёй: не берёт фигуры, служит препятствием (её можно уничтожить); обязана сходить, когда ходит её Дварф-ладья.':
      'Created by a Dwarf Rook: does not capture; serves as an obstacle (it can be destroyed); must move whenever its Dwarf Rook moves.',
    'Созданная Дварф-ферзём: берёт фигуры и после взятия уничтожается.': 'Created by a Dwarf Queen: captures pieces and is destroyed after capturing.',
    'Может встать на клетку своего Королевского механизма (или он — на её клетку): обе исчезают, появляется улучшенная механическая ладья.':
      'Can move onto the square of its own Royal Mechanism (or the Royal Mechanism onto its square): both vanish and an Upgraded Mechanical Rook appears.',
    // Дварф-ферзь
    'Ходит как ферзь.': 'Moves like a queen.',
    '2-е нажатие — создаёт на выбор механического слона или механическую ладью на любой свободной клетке рядом с собой.':
      'Second tap — creates either a Mechanical Bishop or a Mechanical Rook on any empty adjacent square.',
    'Одновременно управляет не больше чем тремя механизмами; новые не убирают старые, пока лимит не превышен.':
      'Controls at most three mechanisms at a time; new ones do not remove old ones while within the limit.',
    'Её механизмы ходят сами (не дальше 3 клеток), берут фигуры и после взятия уничтожаются.':
      'Her mechanisms move on their own (up to 3 squares), capture pieces and are destroyed after capturing.',
    'Дварф-ферзь уже управляет тремя механизмами — больше нельзя.': 'The Dwarf Queen already controls three mechanisms — no more are allowed.',
    'Вокруг Дварф-ферзя нет свободных клеток.': 'There are no empty squares around the Dwarf Queen.',
    // Дварф на кабане
    'Ходит конём (2+1).': 'Moves like a knight (2+1).',
    'Перепрыгнуть может только одну фигуру на 1-й или 2-й клетке по длинной стороне хода (по горизонтали или вертикали). Если там две фигуры подряд — прыжок в эту сторону невозможен (союзные и вражеские — одинаково).':
      'Can jump over only one piece on the 1st or 2nd square along the long leg of the move (horizontal or vertical). If two pieces stand there in a row, the jump in that direction is impossible (allied and enemy pieces alike).',
    '2-е нажатие — создаёт механического коня на свободной соседней клетке. Одновременно — один, за партию — не больше двух.':
      'Second tap — creates a Mechanical Knight on an empty adjacent square. One at a time, no more than two per game.',
    'При каждом ходе Дварфа на кабане его улучшенный механический конь обязан тоже сходить.':
      'Every time the Boar Rider moves, its Upgraded Mechanical Knight must move too.',
    'Механический конь этого Дварфа ещё на доске.': "This Dwarf's Mechanical Knight is still on the board.",
    'Этот Дварф уже создал двух механических коней за партию.': 'This Dwarf has already created two Mechanical Knights this game.',
    'Нет свободных соседних клеток.': 'No empty adjacent squares.',
    // Механический конь
    'Ходит как конь, перепрыгивает любые фигуры, берёт обычным образом.': 'Moves like a knight, jumps over any pieces, captures normally.',
    // улучшенные механизмы
    'Ходит на любое число клеток по горизонтали и вертикали, не перепрыгивая фигуры, и берёт фигуры.':
      'Moves any number of squares orthogonally without jumping over pieces, and captures.',
    'Ходит на любое число клеток по диагонали, не перепрыгивая фигуры, и берёт фигуры.':
      'Moves any number of squares diagonally without jumping over pieces, and captures.',
    'Ходит «буквой Г» 3+1: на 3 клетки по вертикали или горизонтали и на 1 вбок; перепрыгивает фигуры и берёт.':
      'Moves in a 3+1 L-shape: 3 squares vertically or horizontally and 1 to the side; jumps over pieces and captures.',
    // Король дварфов
    'На 1 клетку в любую сторону или на 2 по вертикали/горизонтали (не перепрыгивая фигуры).':
      'Moves 1 square in any direction, or 2 squares vertically/horizontally (without jumping over pieces).',
    'Лидер: нельзя ходить под шах; мат — поражение.': 'Leader: cannot move into check; checkmate means defeat.',
    '2-е нажатие — создаёт Королевский механизм на свободной соседней клетке. Сколько угодно раз за партию, но пока на доске есть Королевский механизм — новый создать нельзя.':
      'Second tap — creates a Royal Mechanism on an empty adjacent square. Any number of times per game, but not while a Royal Mechanism is already on the board.',
    'Королевский механизм уже на доске — второй создать нельзя.': 'A Royal Mechanism is already on the board — a second one cannot be created.',
    'Создать Королевский механизм': 'Create the Royal Mechanism',
    // Королевский механизм
    'Ходит на 1 клетку в любую сторону (на свободную клетку).': 'Moves 1 square in any direction (to an empty square).',
    'Может встать на клетку соседнего своего механизма (или механизм — на его клетку): оба исчезают, а на этой клетке появляется улучшенный механизм — механическая ладья → улучшенная ладья (любое число клеток по прямой, берёт), механический слон → улучшенный слон (любое число клеток по диагонали, берёт), механический конь → улучшенный конь (ход 3+1, берёт).':
      'Can move onto the square of an adjacent mechanism of its own (or that mechanism onto its square): both vanish, and an upgraded mechanism appears on that square — Mechanical Rook → Upgraded Rook (any number of squares in a straight line, captures), Mechanical Bishop → Upgraded Bishop (any number of squares diagonally, captures), Mechanical Knight → Upgraded Knight (3+1 move, captures).',
    '2-е нажатие — если рядом стоит механический ферзь, объединяется с ним в Великий механизм. На следующем своём ходу Дварфы автоматически побеждают.':
      'Second tap — if a Mechanical Queen is adjacent, combines with it into the Great Mechanism. On their next turn, the Dwarves win automatically.',
    'Когда Королевского механизма нет на доске, Король дварфов может создать новый.': 'When there is no Royal Mechanism on the board, the Dwarf King can create a new one.',
    'Объединиться с механическим ферзём в Великий механизм': 'Combine with the Mechanical Queen into the Great Mechanism',
    'Рядом нет механического ферзя.': 'No Mechanical Queen nearby.',
    // Великий механизм
    'Создаётся объединением Королевского механизма с механическим ферзём.': 'Created by combining the Royal Mechanism with a Mechanical Queen.',
    'Если он на доске в начале следующего хода Дварфов — Дварфы автоматически побеждают.':
      "If it is on the board at the start of the Dwarves' next turn, the Dwarves win automatically.",
    'Не ходит. Его можно уничтожить.': 'Cannot move. It can be destroyed.',
    'Великий механизм Дварфов собран и дожил до их следующего хода — автоматическая победа':
      "The Dwarves' Great Mechanism was assembled and survived until their next turn — automatic victory",

    /* ================= ЭЛЬФЫ ================= */
    'Дальний бой и мобильность: лучники стреляют «буквой Т», Сокольничий бьёт сквозь всё, Архимаг телепортируется, Трент меняется местами с союзниками. Лидер — Эльфийская королева.':
      'Ranged combat and mobility: archers fire T-shots, the Falconer strikes through anything, the Archmage teleports, the Treant swaps places with allies. Leader — the Elf Queen.',
    'После выстрела — перезарядка: следующий свой ход фигура не стреляет (ходить может).':
      'After shooting — cooldown: the piece cannot shoot on its next turn (it may still move).',
    // Эльфийский лучник
    'Ходит только на 1 клетку вперёд (не назад и не вбок). Обычного взятия нет.': 'Moves only 1 square forward (not backward or sideways). No normal capture.',
    '2-е нажатие — выстрел «буквой Т»: 2 клетки вперёд и 1 влево или вправо. Мешает только фигура прямо перед лучником (на 1 клетку); остальные клетки выстрел не блокируют.':
      'Second tap — T-shot: 2 squares forward and 1 to the left or right. Only a piece directly in front of the archer (1 square ahead) blocks it; other squares do not block the shot.',
    'На противоположном краю становится Элитным лучником.': 'On the opposite edge, becomes an Elite Archer.',
    'Фигура прямо перед лучником закрывает выстрел.': 'The piece directly in front of the archer blocks the shot.',
    'Выстрел «буквой Т»': 'T-shot',
    'Нет целей для выстрела «буквой Т».': 'No targets for a T-shot.',
    // Элитный лучник
    'Ходит на 1 клетку в любую сторону (на свободную). Обычного взятия нет.': 'Moves 1 square in any direction (to an empty square). No normal capture.',
    '2-е нажатие — выстрел: «буквой Т» 2+1 во всех направлениях или ровно на 2 клетки по вертикали, горизонтали и диагонали.':
      'Second tap — shot: a 2+1 T-shot in all directions, or exactly 2 squares vertically, horizontally or diagonally.',
    'Мешает только фигура на соседней клетке в направлении выстрела; дальше промежуточные фигуры не блокируют.':
      'Only a piece on the adjacent square in the direction of the shot blocks it; pieces further along do not.',
    'Выстрел: «Буквой Т»': 'Shot: T-shot',
    'Выстрел: На 2 клетки': 'Shot: 2 squares',
    'Выстрел: На 2 клетки по диагонали': 'Shot: 2 squares diagonally',
    'Соседние фигуры закрывают выстрелы в своём направлении.': 'Adjacent pieces block shots in their direction.',
    'Нет целей для выстрела.': 'No targets to shoot.',
    // Сокольничий
    'Ходит конём 2+1 и «усиленным» ходом 3+1 вперёд, перепрыгивая фигуры. Встаёт только на свободную клетку; взятия перемещением нет.':
      'Moves like a knight (2+1) and with an extended 3+1 move forward, jumping over pieces. Lands only on empty squares; does not capture by moving.',
    '2-е нажатие — выстрел по тем же схемам (2+1 и 3+1 вперёд); стрельба не перемещает фигуру и полностью игнорирует препятствия.':
      'Second tap — shot using the same patterns (2+1, and 3+1 forward); shooting does not move the piece and ignores obstacles entirely.',
    'Усиленный ход 3+1': 'Extended move 3+1',
    'Выстрел 3+1': 'Shot 3+1',
    'Выстрел 2+1': 'Shot 2+1',
    'Нет целей по схемам 2+1 и 3+1 вперёд.': 'No targets for the 2+1 and forward 3+1 patterns.',
    // Трент
    'Ходит как ладья, не перепрыгивает фигуры, берёт обычным образом.': 'Moves like a rook, cannot jump over pieces, captures normally.',
    '«Переплетение корней» (2-е нажатие): рокировка с любой союзной фигурой на той же вертикали или горизонтали, если между ними нет фигур — в любой момент партии.':
      '«Root Weave» (second tap): castles with any allied piece on the same file or rank if there are no pieces between them — at any point in the game.',
    'Соседние фигуры меняются местами. Если между ними есть свободные клетки — союзная фигура сдвигается на 2 клетки к Тренту, а Трент встаёт с другой стороны от неё.':
      'Adjacent pieces simply swap places. If there are empty squares between them, the allied piece moves 2 squares toward the Treant and the Treant lands on its other side.',
    'Рокировка не может оставить своего лидера под шахом.': 'Castling cannot leave your leader in check.',
    'На вертикали и горизонтали Трента нет союзной фигуры без препятствий между ними.':
      "There is no allied piece on the Treant's file or rank with a clear path between them.",
    // Ветрокрылый
    'Ходит по диагонали на любое расстояние; перепрыгивает союзные фигуры, но не вражеские. Встаёт только на свободную клетку — взятия перемещением нет.':
      'Moves any distance diagonally; jumps over allied pieces but not enemy ones. Lands only on empty squares — does not capture by moving.',
    '2-е нажатие — выстрел по диагонали на любое расстояние; любые фигуры на пути закрывают выстрел. По соседним диагональным клеткам стрелять нельзя.':
      'Second tap — diagonal shot at any distance; any piece in the way blocks the shot. Cannot shoot at diagonally adjacent squares.',
    'Выстрел по диагонали': 'Diagonal shot',
    'По соседней диагональной клетке Ветрокрылый не стреляет.': 'The Windwing cannot shoot at a diagonally adjacent square.',
    'Нет целей на диагоналях.': 'No targets on the diagonals.',
    // Архимаг
    'Телепортируется на любую свободную клетку доски — путь не нужен.': 'Teleports to any empty square on the board — no path needed.',
    'На дальний ряд (родной ряд соперника) телепортироваться нельзя, пока вражеский ферзь хотя бы раз не покинет свой дальний ряд.':
      "Cannot teleport onto the far rank (the opponent's home rank) until the enemy queen has left its back rank at least once.",
    '2-е нажатие — атака любой фигуры по вертикали, горизонтали или диагонали на любом расстоянии (препятствия закрывают атаку); Архимаг при этом не перемещается.':
      'Second tap — attacks any piece along a file, rank or diagonal at any distance (obstacles block the attack); the Archmage does not move.',
    'Защита от шаха: если Эльфийской королеве шах, Архимаг может выстрелить даже на перезарядке — чтобы снять шах.':
      'Check defense: if the Elf Queen is in check, the Archmage may shoot even during cooldown — to remove the check.',
    'Телепортация': 'Teleport',
    'Дальний ряд закрыт для телепортации, пока вражеский ферзь не покинет свой дальний ряд.':
      'The far rank is closed to teleportation until the enemy queen leaves its back rank.',
    '⏳ Перезарядка: стрелять нельзя (кроме защиты Королевы от шаха).': '⏳ Cooldown: cannot shoot (except to defend the Queen from check).',
    'Магическая атака — защита Королевы от шаха': 'Magic attack — defending the Queen from check',
    'Магическая атака': 'Magic attack',
    'Королеве шах: Архимаг может выстрелить даже на перезарядке, если выстрел снимает шах.':
      'The Queen is in check: the Archmage may shoot even during cooldown if the shot removes the check.',
    'Нет целей по вертикали, горизонтали и диагоналям.': 'No targets along the files, ranks or diagonals.',
    // Эльфийская королева
    'Ходит на 1 клетку в любую сторону (на свободную).': 'Moves 1 square in any direction (to an empty square).',
    '2-е нажатие — атака фигуры на одной из 8 соседних клеток; королева при этом не перемещается.':
      'Second tap — attacks a piece on one of the 8 adjacent squares; the queen does not move.',
    'Без перезарядки: может атаковать каждый ход.': 'No cooldown: can attack every turn.',
    'Лидер Эльфов: нельзя ходить под шах; мат — поражение.': 'Leader of the Elves: cannot move into check; checkmate means defeat.',
    'Атака соседней клетки': 'Attack adjacent square',
    'Рядом нет вражеских фигур.': 'No enemy pieces nearby.',

    /* ================= ХТОНЬ ================= */
    "Космический ужас: союзные фигуры сливаются в одно существо с ходами всех составляющих, Ползучая плоть заражает врагов, Пожиратель разума берёт их под контроль, Ксал'Таргон и ТХ'Зсал искажают линии доски. Лидер — ТХ'Зсал.":
      "Cosmic horror: allied pieces merge into one creature with the moves of all its parts, Creeping Flesh infects enemies, the Mind Devourer takes control of them, Xal'Targon and TH'Zsal warp the lines of the board. Leader — TH'Zsal.",
    'Слияние: своим ходом может войти на клетку союзной фигуры (кроме короля) — получится объединение с ходами обеих. Разделение — ходом одной из составляющих (2-е нажатие на объединение).':
      'Merge: on its move it can enter the square of an allied piece (except the king), forming a merged piece with the moves of both. To separate, move one of the parts (second tap on the merged piece).',
    // Ползучая плоть
    'Ходит только на 1 клетку прямо вперёд или вбок (не по диагонали; назад — только усиленная). Обычного взятия нет.':
      'Moves only 1 square straight forward or sideways (not diagonally; backward only when evolved). No normal capture.',
    '«Паразитирование» (2-е нажатие): заражает вражескую фигуру на соседней клетке по диагонали вперёд (на 1 клетку). Назад заражает только усиленная плоть.':
      '«Parasitism» (second tap): infects an enemy piece on an adjacent diagonally-forward square (1 square). Only evolved flesh infects backward.',
    'После заражения плоть проникает внутрь фигуры и исчезает с доски. Заражённой фигурой управляет только игрок Аберраций. Когда она перемещается без взятия — гибнет, а на конечной клетке появляется Ползучая плоть.':
      'After infecting, the flesh enters the piece and leaves the board. The infected piece is controlled only by the Aberrations player. When it moves without capturing, it dies, and Creeping Flesh appears on the destination square.',
    'Усиление: достигнув противоположного края, плоть при заражении остаётся на доске и может заражать несколько существ одновременно (у каждой заражённой фигуры — своё действие). Усиленная плоть ходит и назад (на 1 клетку) и заражает по всем 4 диагоналям — и вперёд, и назад.':
      'Evolution: once it reaches the opposite edge, the flesh stays on the board when infecting and can infect several creatures at once (each infected piece acts separately). Evolved flesh also moves backward (1 square) and infects along all 4 diagonals — forward and backward.',
    'Заражённая фигура не может брать: вместо взятия она «своим способом взятия» заражает плотью следующую фигуру, а сама погибает.':
      'An infected piece cannot capture: instead, using its own capture pattern, it passes the flesh to the next piece and dies itself.',
    'Заражённая фигура может использовать свои способности. Если она кого-то призывает, призванные появляются уже заражёнными плотью (ими управляют Аберрации), а сам призыватель гибнет вместе с плотью внутри него.':
      'An infected piece can use its abilities. If it summons anything, the summoned pieces arrive already infected (controlled by the Aberrations), and the summoner dies together with the flesh inside it.',
    'Соперник Хтони может взять свою заражённую фигуру, как вражескую.': "The Chthon's opponent may capture their own infected piece as if it were an enemy.",
    'Короля заразить нельзя, но плоть грозит ему, как обычным взятием: может поставить шах и мат.':
      'The king cannot be infected, but the flesh threatens it like a normal capture: it can give check and checkmate.',
    'Заражённые пешки соперника ходят в обратную сторону — туда, куда идут фигуры Аберраций.':
      "The opponent's infected pawns move in the reverse direction — the way the Aberrations' pieces advance.",
    'Угроза королю (шах)': 'Threat to the king (check)',
    'Ползучая плоть уже заразила существо — до достижения края больше одного одновременно нельзя.':
      'This Creeping Flesh has already infected a creature — until it reaches the edge, it cannot infect more than one at a time.',
    'Короля заразить нельзя, но плоть грозит ему, как обычным взятием: это шах.':
      'The king cannot be infected, but the flesh threatens it like a normal capture: this is check.',
    'Нет вражеских фигур на соседних клетках по диагонали.': 'No enemy pieces on diagonally adjacent squares.',
    // Пожиратель разума
    'Ходит конём, перепрыгивает фигуры. Брать фигуры ходом коня может только в объединении (после слияния).':
      'Moves like a knight, jumping over pieces. It can capture with knight moves only as part of a merged piece.',
    '«Контроль разума» (2-е нажатие, без перемещения): проклинает вражескую фигуру ровно в 2 клетках по вертикали, горизонтали или диагонали либо по схеме коня; фигуры между ними не мешают.':
      "«Mind Control» (second tap, without moving): curses an enemy piece exactly 2 squares away vertically, horizontally or diagonally, or a knight's move away; pieces in between do not interfere.",
    'Проклятой фигурой по-прежнему ходит её владелец, но Аберрации могут один раз совершить ею действие (в т.ч. взятие или способность) вместо своего хода — после этого проклятие спадает.':
      'The cursed piece is still moved by its owner, but the Aberrations may perform one action with it (including a capture or an ability) instead of their own move — after that the curse ends.',
    'Если Аберрации призывают проклятой фигурой (Скелета, пешку, механизм и т. п.), призванные существа достаются Аберрациям. Короли и лидеры остаются у владельца.':
      'If the Aberrations use a cursed piece to summon (a Skeleton, a pawn, a mechanism, etc.), the summoned creatures go to the Aberrations. Kings and leaders stay with their owner.',
    'У одного Пожирателя разума под контролем может быть только одна фигура. Можно проклясть другую — тогда проклятие с прежней фигуры спадает.':
      'Each Mind Devourer can control only one piece. You may curse another one — the curse on the previous piece then ends.',
    'Пешки соперника под контролем Аберраций ходят в обратную сторону — туда, куда идут фигуры Аберраций.':
      "The opponent's pawns under Aberration control move in the reverse direction — the way the Aberrations' pieces advance.",
    'Можно проклясть и вражеского короля — это не взятие и не победа.': 'The enemy king can be cursed too — this is neither a capture nor a victory.',
    'Нет вражеских фигур в 2 клетках по прямой, по диагонали или по схеме коня.':
      "No enemy pieces 2 squares away in a straight line or diagonally, or a knight's move away.",
    // Аномалия и Слон Аберраций
    'По вертикали и горизонтали — только на 1, 3, 5 или 7 клеток; по диагонали — только на 2, 4 или 6.':
      'Vertically and horizontally — only 1, 3, 5 or 7 squares; diagonally — only 2, 4 or 6.',
    'Через фигуры не перепрыгивает: любая фигура на пути (и на промежуточной клетке) останавливает движение.':
      'Cannot jump over pieces: any piece in the way (even on an intermediate square) stops the movement.',
    'На допустимой клетке можно взять врага или слиться с союзником; дальше через занятую допустимую клетку идти нельзя.':
      'On an allowed square it can capture an enemy or merge with an ally; it cannot continue past an occupied allowed square.',
    '«Обратная Аномалия»: по диагонали — только на 1, 3, 5 или 7 клеток; по вертикали и горизонтали — только на 2, 4 или 6.':
      '«Reverse Anomaly»: diagonally — only 1, 3, 5 or 7 squares; vertically and horizontally — only 2, 4 or 6.',
    'Остальные правила — как у Аномалии: через фигуры не перепрыгивает, на допустимой клетке — взятие или слияние.':
      'Otherwise the same as the Anomaly: cannot jump over pieces; on an allowed square — capture or merge.',
    // Ксал'Таргон
    "«Пожелание реальности» (2-е нажатие): выбирается линия (вертикаль, горизонталь или диагональ) от края доски до Ксал'Таргона. Все фигуры на ней одновременно сдвигаются на 1 клетку к нему.":
      "«Reality Wish» (second tap): choose a line (file, rank or diagonal) from the edge of the board to Xal'Targon. All pieces on it shift 1 square toward him at once.",
    'Союзная фигура прямо перед ним сливается с ним, вражескую он пожирает.': 'An allied piece directly in front of him merges with him; an enemy piece there is devoured.',
    "Если прямо перед ним стоит ТХ'Зсал, король не сливается, а перемещается на клетку за Ксал'Таргоном (она должна быть свободна).":
      "If TH'Zsal stands directly in front of him, the king does not merge but moves to the square behind Xal'Targon (it must be empty).",
    "ТХ'Зсал перед Ксал'Таргоном не может перейти за него: клетка за Ксал'Таргоном занята или за краем доски.":
      "TH'Zsal in front of Xal'Targon cannot move behind him: the square behind Xal'Targon is occupied or off the board.",
    'Пожелание реальности: сдвинуть линию к себе': 'Reality Wish: pull the line toward himself',
    "На линиях от Ксал'Таргона до края доски нет фигур.": "There are no pieces on the lines from Xal'Targon to the edge of the board.",
    // ТХ'Зсал
    'Ходит как король, берёт обычным образом. Лидер Аберраций: нельзя ходить под шах; мат — поражение.':
      'Moves like a king and captures normally. Leader of the Aberrations: cannot move into check; checkmate means defeat.',
    '«Искажение пространства» (2-е нажатие, затем нажмите на клетку нужной линии): выбранный ряд сдвигается вправо/влево, столбец — вверх/вниз, диагональ — вперёд/назад. Все фигуры линии одновременно сдвигаются на 1 клетку; ушедшая за край появляется на противоположном конце той же линии.':
      '«Space Distortion» (second tap, then tap a square on the desired line): the chosen rank shifts right/left, a file — up/down, a diagonal — forward/back. All pieces on the line shift 1 square at once; a piece pushed off the edge reappears at the opposite end of the same line.',
    "ТХ'Зсал выбирает, участвовать ли ему. Если нет — фигура прямо перед ним перепрыгивает его и встаёт за ним; ни одна фигура не может оказаться на его клетке.":
      "TH'Zsal chooses whether to shift with the line. If not, the piece directly in front of him jumps over him and lands behind him; no piece can end up on his square.",
    'Объединения сдвигаются как одна фигура; сдвиг не создаёт и не разделяет объединений.':
      'Merged pieces shift as a single piece; a shift neither creates nor splits merged pieces.',
    "Сдвиг не может оставить своего короля под шахом и не может поставить мат; может вывести ТХ'Зсала из-под шаха и одновременно поставить шах.":
      "A shift cannot leave your own king in check and cannot deliver checkmate; it can take TH'Zsal out of check and give check at the same time.",
    'Перезарядка: после применения способность недоступна следующие 3 своих хода.':
      'Cooldown: after use, the ability is unavailable for the next 3 of your turns.',
    'Нет линий, которые можно сдвинуть.': 'No lines can be shifted.',
    'Искажением пространства нельзя поставить мат.': 'Space Distortion cannot deliver checkmate.',
    // направления сдвига
    'вправо': 'right', 'влево': 'left', 'вверх': 'up', 'вниз': 'down',
    'вперёд (вверх-вправо)': 'forward (up-right)', 'назад (вниз-влево)': 'back (down-left)',
    'вперёд (вверх-влево)': 'forward (up-left)', 'назад (вниз-вправо)': 'back (down-right)'
  },

  re: [
    /* ---------- Дварфы: журнал ---------- */
    [/^(\[\d+\] )?(«[^»]+» (?:белых|чёрных)) уничтожается после взятия$/, '$1$2 is destroyed after capturing'],
    [/^(\[\d+\] )?Старый механизм «([^»]+)» на ([a-h][1-8]) разобран$/, '$1Old mechanism «$2» on $3 dismantled'],
    [/^(\[\d+\] )?Королевский механизм и «([^»]+)» сливаются на ([a-h][1-8])$/, '$1The Royal Mechanism and «$2» merge on $3'],
    [/^(\[\d+\] )?Появляется «([^»]+)»$/, '$1«$2» appears'],
    [/^(\[\d+\] )?Создан «([^»]+)» на ([a-h][1-8])$/, '$1«$2» created on $3'],
    [/^(\[\d+\] )?Королевский механизм и механический ферзь объединяются в Великий механизм на ([a-h][1-8])! Если он доживёт до следующего хода Дварфов — они победят\.$/,
      "$1The Royal Mechanism and the Mechanical Queen combine into the Great Mechanism on $2! If it survives until the Dwarves' next turn, they win."],
    /* ---------- Дварфы: действия, подсказки ---------- */
    [/^Создать механическую пешку \((\d+)\/2\)$/, 'Create a Mechanical Pawn ($1/2)'],
    [/^Создать механического коня \((\d+)\/2 за партию\)$/, 'Create a Mechanical Knight ($1/2 per game)'],
    [/^Создать: (.+) \((\d+)\/3\)$/, 'Create: $1 ($2/3)'],
    [/^Слиться с Королевским механизмом → «([^»]+)»$/, 'Merge with the Royal Mechanism → «$1»'],
    [/^Слиться с «([^»]+)» → «([^»]+)»$/, 'Merge with «$1» → «$2»'],
    [/^Призыватель сходил — «([^»]+)» обязан переместиться: выберите клетку$/, 'The summoner has moved — «$1» must move now: choose a square'],
    [/^Часть ходов недоступна: после них «([^»]+)» не сможет легально сходить\.$/, 'Some moves are unavailable: after them «$1» would have no legal move.'],

    /* ---------- Эльфы ---------- */
    [/^Переплетение корней с «([^»]+)»$/, 'Root Weave with «$1»'],
    [/^(\[\d+\] )?Трент и «([^»]+)» меняются местами \(«Переплетение корней»\)$/, '$1The Treant and «$2» swap places («Root Weave»)'],

    /* ---------- Хтонь: Ползучая плоть ---------- */
    [/^Паразитирование: заразить «([^»]+)»( \(плоть уйдёт внутрь фигуры\))?$/, (m, a, b) => `Parasitism: infect «${a}»${b ? ' (the flesh will enter the piece)' : ''}`],
    [/^(\[\d+\] )?Ползучая плоть заражает («[^»]+» (?:белых|чёрных)) — теперь ею управляют Аберрации$/, '$1Creeping Flesh infects $2 — the Aberrations now control it'],
    [/^(\[\d+\] )?Ползучая плоть исчезает внутри заражённой фигуры$/, '$1Creeping Flesh vanishes inside the infected piece'],
    /* ---------- Хтонь: Пожиратель разума ---------- */
    [/^Сейчас под контролем: «([^»]+)» на ([a-h][1-8])\. Новое проклятие снимет прежнее\.$/, 'Currently controlled: «$1» on $2. A new curse will lift the previous one.'],
    [/^Контроль разума: «([^»]+)»( \(проклятие с прежней фигуры спадёт\))?$/, (m, a, b) => `Mind Control: «${a}»${b ? ' (the curse on the previous piece will end)' : ''}`],
    [/^(\[\d+\] )?Проклятие с («[^»]+» (?:белых|чёрных)) спадает$/, '$1The curse on $2 ends'],
    [/^(\[\d+\] )?Пожиратель разума проклинает («[^»]+» (?:белых|чёрных)): Аберрации могут один раз сходить этой фигурой$/,
      '$1The Mind Devourer curses $2: the Aberrations may make one move with this piece'],
    /* ---------- Хтонь: Ксал'Таргон ---------- */
    [/^Пожелание реальности: сдвинуть линию к себе — «([^»]+)» перемещается за Ксал'Таргона$/, "Reality Wish: pull the line toward himself — «$1» moves behind Xal'Targon"],
    [/^Пожелание реальности: сдвинуть линию к себе — «([^»]+)» сливается с ним$/, 'Reality Wish: pull the line toward himself — «$1» merges with him'],
    [/^Пожелание реальности: сдвинуть линию к себе — пожирает «([^»]+)»$/, 'Reality Wish: pull the line toward himself — devours «$1»'],
    [/^(\[\d+\] )?(«[^»]+» (?:белых|чёрных)) перемещается за Ксал'Таргона на ([a-h][1-8])$/, "$1$2 moves behind Xal'Targon to $3"],
    [/^(\[\d+\] )?Ксал'Таргон пожирает фигуру$/, "$1Xal'Targon devours the piece"],
    [/^(\[\d+\] )?«Пожелание реальности»: линия сдвинута к Ксал'Таргону$/, "$1«Reality Wish»: the line is pulled toward Xal'Targon"],
    /* ---------- Хтонь: ТХ'Зсал (Искажение пространства) ---------- */
    [/^⏳ Искажение пространства перезаряжается: ещё (\d+) свой\(их\) ход\(а\)\.$/, (m, n) => `⏳ Space Distortion is recharging: ${n} more of your turn${n === '1' ? '' : 's'}.`],
    // линия: «ряд 3», «столбец c», «диагональ a1–h8»
    [/^ряд (\d)$/, 'rank $1'],
    [/^столбец ([a-h])$/, 'file $1'],
    [/^диагональ ([a-h][1-8])–([a-h][1-8])$/, 'diagonal $1–$2'],
    // описание сдвига: «ряд 3 вправо (ТХ'Зсал остаётся на месте)»
    [/^(ряд \d|столбец [a-h]|диагональ [a-h][1-8]–[a-h][1-8]) (вправо|влево|вверх|вниз|вперёд \(вверх-вправо\)|назад \(вниз-влево\)|вперёд \(вверх-влево\)|назад \(вниз-вправо\))( \(ТХ'Зсал сдвигается вместе с линией\)| \(ТХ'Зсал остаётся на месте\))?$/,
      (m, line, dir, part) => `${FC.tr(line)} ${FC.tr(dir)}` +
        (!part ? '' : /вместе/.test(part) ? " (TH'Zsal shifts with the line)" : " (TH'Zsal stays in place)")],
    [/^Искажение: (.+)$/, (m, d) => `Distortion: ${FC.tr(d)}`],
    [/^(\[\d+\] )?ТХ'Зсал искажает пространство: (.+)$/, (m, p, d) => `${p || ''}TH'Zsal distorts space: ${FC.tr(d)}`],

    /* ---------- составные подписи (в самом конце: суффиксы к любым подписям) ---------- */
    [/^(.+) — механизм уничтожится$/, (m, a) => `${FC.tr(a)} — mechanism self-destructs`],
    [/^(.+) \+ обязательный ход: (.+)$/, (m, a, b) => `${FC.tr(a)} + forced move: ${b}`]
  ]
});
