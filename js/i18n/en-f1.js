'use strict';
/* English: Humans, Orcs, Demons, Undead — descriptions, rules, action labels, notes, log lines */
FC.addTr('en', {
  exact: {
    // ---------- Shared ----------
    'Лидер: нельзя ходить под шах; мат — поражение.': 'Leader: cannot move into check; checkmate means defeat.',
    'Двойной ход': 'Double move',
    'Перезарядка после атаки.': 'Cooldown after attacking.',
    'Перемещение': 'Move',

    // ---------- Humans ----------
    'Классические шахматы. Вместо слонов — Жрецы с дальней атакой. Король призывает Пешки. Пешки могут ходить по схеме соседней союзной фигуры (не дальше 2 клеток и не назад).':
      'Classic chess. Priests with a ranged attack replace the bishops. The King summons Pawns. Pawns can move using the pattern of an adjacent friendly piece (at most 2 squares, never backward).',
    'Строй: может сходить или взять по схеме соседней союзной фигуры (вплотную, в т.ч. по диагонали), но не дальше 2 клеток и не назад (вперёд и вбок — можно). Например, Пешка рядом со Жрецом — на 1–2 клетки по диагонали; рядом с Конём — прыжком коня.':
      'Formation: may move or capture using the pattern of an adjacent friendly piece (touching it, diagonals included), but no more than 2 squares and never backward (forward and sideways are allowed). For example, a Pawn next to a Priest moves 1–2 squares diagonally; next to a Knight, it jumps like a knight.',
    // Pawn
    'Ход на 1 клетку вперёд, с начальной позиции — на 2.': 'Moves 1 square forward; 2 squares from its starting position.',
    'Взятие по диагонали вперёд.': 'Captures diagonally forward.',
    'На последней горизонтали превращается в Ферзя, Ладью, Жреца или Коня.': 'On the last rank, promotes to a Queen, Rook, Priest or Knight.',
    'Взятие на проходе в прототипе отсутствует.': 'No en passant in this prototype.',
    // Rook, Knight, Queen
    'Классическая ладья.': 'Classic rook.',
    'Классический конь, перепрыгивает фигуры.': 'Classic knight; jumps over pieces.',
    'Классический ферзь.': 'Classic queen.',
    // Priest
    'Движется по диагонали на любое число свободных клеток.': 'Moves diagonally any number of empty squares.',
    'Ближнее взятие: враг на 1–2 клетки по диагонали, Жрец встаёт на его место.': 'Capture: an enemy 1–2 squares away diagonally; the Priest takes its square.',
    '2-е нажатие — дальняя атака: враг на расстоянии 3+ по диагонали, Жрец не двигается. Любая фигура на пути блокирует.':
      'Second tap — ranged attack: an enemy 3+ squares away diagonally; the Priest stays put. Any piece in the way blocks it.',
    'Перезарядка: после дальней атаки следующий свой ход без дальней атаки.': 'Cooldown: after a ranged attack, no ranged attack on your next turn.',
    'Ближнее взятие (1–2 клетки)': 'Capture (1–2 squares)',
    'Дальняя атака по диагонали': 'Diagonal ranged attack',
    'Нет врагов на расстоянии 3+ по открытой диагонали.': 'No enemies 3+ squares away along an open diagonal.',
    // King
    'Ход на 1 клетку в любую сторону.': 'Moves 1 square in any direction.',
    'Рокировка (нельзя проходить через атакованные поля).': 'Castling (cannot pass through attacked squares).',
    '2-е нажатие — вместо хода призывает Пешку на любую свободную соседнюю клетку (кроме последней горизонтали). Призванная пешка не имеет двойного первого хода.':
      'Second tap — instead of moving, summons a Pawn onto any empty adjacent square (except the last rank). A summoned pawn has no double first move.',
    'Лимиты призыва: на доске не больше 8 Пешек (считаются все Пешки, включая стартовые) и не больше 16 призывов за партию.':
      'Summon limits: at most 8 Pawns on the board (all Pawns count, including the starting ones) and at most 16 summons per game.',
    'Вокруг Короля нет свободных клеток для призыва Пешки.': 'No empty squares around the King to summon a Pawn.',
    'Рокировка запрещена: король под ударом или проходит через атакованное поле.': 'Castling not allowed: the king is in check or passes through an attacked square.',
    'Длинная рокировка': 'Long castling',
    'Короткая рокировка': 'Short castling',

    // ---------- Orcs & Goblins ----------
    'Агрессия, прорывы и прыжки через фигуры. Орк-воин, Вождь, Хоп-гоблин и Шаман едят две фигуры подряд, если они стоят вплотную друг к другу (вторым взятием — даже лидера: шах и мат).':
      'Aggression, breakthroughs and leaps over pieces. The Orc Warrior, Chieftain, Hop-Goblin and Shaman eat two pieces in a row if they stand right next to each other (the second capture can even be the leader: check and checkmate).',
    '«Двойной прорыв» (2-е нажатие): если между двумя врагами на линии есть свободные клетки, а второй стоит не дальше 4 клеток, съедает обоих и шагает на 1 клетку дальше (если свободно).':
      '«Double Breakthrough» (second tap): if there are empty squares between two enemies on a line and the second one is no more than 4 squares away, eats both and steps 1 square further (if free).',
    '«Двойной прорыв» (2-е нажатие): если между двумя врагами на линии есть свободные клетки, а второй стоит не дальше 7 клеток, съедает обоих и шагает на 1 клетку дальше (если свободно).':
      '«Double Breakthrough» (second tap): if there are empty squares between two enemies on a line and the second one is no more than 7 squares away, eats both and steps 1 square further (if free).',
    'Двойное взятие: если сразу за взятой фигурой (вплотную, в том же направлении) стоит ещё один враг — съедает обоих и встаёт на место второго. Вторым взятием можно бить и вражеского лидера — это шах, а если уйти некуда — мат.':
      "Double capture: if another enemy stands right behind the captured piece (adjacent, in the same direction), eats both and takes the second one's square. The second capture may hit the enemy leader — that is check, and if it has nowhere to go, checkmate.",
    'Двойное взятие: две фигуры подряд': 'Double capture: two pieces in a row',
    // Goblin
    'Ходит на 1 клетку вперёд.': 'Moves 1 square forward.',
    'Берёт фигуру прямо перед собой (только одну — двойного взятия нет).': 'Captures the piece directly in front of it (only one — no double capture).',
    'С начальной позиции — двойной ход на 2 клетки вперёд.': 'From its starting position — a double move 2 squares forward.',
    'На краю доски становится Хоп-гоблином.': 'At the far edge of the board it becomes a Hop-Goblin.',
    'Взятие прямо перед собой': 'Capture straight ahead',
    // Hop-Goblin
    'На 1–2 клетки по вертикали или горизонтали, без прыжков.': '1–2 squares vertically or horizontally, no jumping.',
    'Берёт на клетке приземления (допущение прототипа).': 'Captures on the landing square (prototype assumption).',
    // Goblin Rogue
    'Ходит и берёт как обычный слон — по диагонали на любое расстояние.': 'Moves and captures like a normal bishop — diagonally, any distance.',
    'Перепрыгивать может только союзные фигуры; вражеская фигура останавливает его.': 'Can jump only over friendly pieces; an enemy piece stops it.',
    '«Прорыв»: берёт первого врага на диагонали и обязан шагнуть ещё на 1 клетку дальше, если она свободна. Если занята — остаётся на клетке взятой фигуры.':
      "«Breakthrough»: captures the first enemy on the diagonal and must step 1 more square beyond it if that square is free. If it is occupied, stays on the captured piece's square.",
    'Двух врагов вплотную одним ходом не берёт.': 'Cannot capture two adjacent enemies in one move.',
    'Нет диагонали с двумя врагами (с промежутком) для двойного прорыва.': 'No diagonal with two enemies (with a gap) for a Double Breakthrough.',
    'Перемещение (через союзника)': 'Move (over an ally)',
    'Прорыв: взятие + шаг вперёд': 'Breakthrough: capture + step forward',
    'Прорыв: взятие (шаг вперёд невозможен)': 'Breakthrough: capture (no step forward possible)',
    'Прорыв: двойное взятие через клетку + шаг вперёд': 'Breakthrough: double capture across a gap + step forward',
    // Big Orc Warrior
    'По вертикали/горизонтали до 7 клеток, без прыжков.': 'Up to 7 squares vertically/horizontally, no jumping.',
    '«Прорыв»: берёт первого врага на линии (в пределах 7) и обязан шагнуть на 1 клетку дальше, если она свободна.':
      '«Breakthrough»: captures the first enemy on the line (within 7) and must step 1 square further if it is free.',
    'Два врага вплотную друг к другу — съедает обоих и шагает дальше.': 'Two enemies right next to each other — eats both and steps on.',
    'Нет линии с двумя врагами (с промежутком) для двойного прорыва.': 'No line with two enemies (with a gap) for a Double Breakthrough.',
    // Rider
    'Ходит как конь — все 8 прыжков «буквой Г», вперёд и назад.': 'Moves like a knight — all 8 L-shaped jumps, forward and backward.',
    'Плюс дальний прыжок «3 вперёд + 1 вбок» (всего 10 вариантов).': 'Plus a long jump «3 forward + 1 sideways» (10 options in total).',
    'Перепрыгивает фигуры.': 'Jumps over pieces.',
    'Двойного взятия нет.': 'No double capture.',
    // Horde Chieftain
    '«Рывок завоевателя» (1-е нажатие): ходит как ферзь; после взятия обязан шагнуть ещё на 1 клетку в том же направлении, если она свободна.':
      "«Conqueror's Dash» (first tap): moves like a queen; after a capture it must step 1 more square in the same direction if it is free.",
    'Два врага вплотную друг к другу — съедает обоих, затем шаг на 1 клетку.': 'Two enemies right next to each other — eats both, then steps 1 square.',
    '«Неудержимая ярость» (2-е нажатие): враг вплотную + следующий враг на той же линии — оба уничтожаются, Вождь перепрыгивает всё и встаёт на самую дальнюю свободную клетку к краю.':
      '«Unstoppable Fury» (second tap): an adjacent enemy + the next enemy on the same line — both are destroyed; the Chieftain leaps over everything and lands on the farthest free square toward the edge.',
    'Рывок завоевателя: взятие + шаг на 1 клетку': "Conqueror's Dash: capture + 1-square step",
    'Взятие (дальнейший шаг невозможен)': 'Capture (no further step possible)',
    'За первым врагом стоит не враг — ярость невозможна.': 'The piece behind the first enemy is not an enemy — Fury is not possible.',
    '«Ярость» требует врага вплотную и ещё одного врага дальше на той же линии; «Двойной прорыв» — двух врагов на линии с промежутком.':
      '«Fury» needs an adjacent enemy and another enemy further along the same line; «Double Breakthrough» needs two enemies on a line with a gap.',
    // Elder Shaman
    'Ходит как король (допущение прототипа).': 'Moves like a king (prototype assumption).',
    '2-е нажатие — дальняя атака ровно на 2 клетки по вертикали, горизонтали или диагонали; фигура посередине блокирует.':
      'Second tap — ranged attack exactly 2 squares away vertically, horizontally or diagonally; a piece in between blocks it.',
    'Магическая атака (ровно 2 клетки)': 'Magic attack (exactly 2 squares)',
    'Нет врагов ровно в 2 клетках (по вертикали, горизонтали или диагонали) с пустой клеткой посередине.':
      'No enemies exactly 2 squares away (vertically, horizontally or diagonally) with an empty square in between.',

    // ---------- Demons ----------
    'Берут и врагов, и союзников; похищают ходы. Взяв врага Демоном-стражем, Демоном-пожирателем или Обелиском, призывают Импа у ближайшего Обелиска. Шаха и мата у Демонов нет: они проигрывают, только когда мертвы и Призыватель, и Король демонов (или Король пал, а Призывателю некого принести в жертву).':
      'They capture both enemies and allies, and steal moves. When a Demon Guard, Demon Devourer or Obelisk captures an enemy, an Imp is summoned next to the nearest Obelisk. Demons have no check or checkmate: they lose only when both the Summoner and the Demon King are dead (or the King has fallen and the Summoner has no one to sacrifice).',
    'Может брать союзные фигуры (кроме Призывателя).': 'Can capture friendly pieces (except the Summoner).',
    'У каждой фигуры Демонов свой похищенный ход: взяв фигуру, она запоминает её ход (1 шт.) и может один раз применить его по 2-му нажатию.':
      "Each Demon piece has its own stolen move: after capturing a piece, it remembers that piece's move (one at a time) and can use it once with a second tap.",
    // Imp
    'Ход на 1 вперёд, с начальной позиции — на 2.': 'Moves 1 forward; 2 from its starting position.',
    'Взятие по диагонали вперёд. Может брать союзные фигуры (кроме Призывателя).': 'Captures diagonally forward. Can capture friendly pieces (except the Summoner).',
    '«Кровожадность»: после взятия любой пешки Имп впадает в Кровожадность и держит её, пока не использует: 2-е нажатие — взятие на 1 или 2 прямо вперёд или на 2 по диагонали вперёд; промежуточная клетка должна быть свободна. После такого взятия Кровожадность спадает.':
      '«Bloodlust»: after capturing any pawn, the Imp enters Bloodlust and keeps it until used: second tap — capture 1 or 2 squares straight ahead or 2 squares diagonally forward; the square in between must be empty. After such a capture, Bloodlust ends.',
    'На краю доски становится Сатиром.': 'At the far edge of the board it becomes a Satyr.',
    '«Кровожадность» неактивна: нужно сначала взять любую пешку.': '«Bloodlust» is inactive: capture any pawn first.',
    'Кровожадность: взятие': 'Bloodlust: capture',
    'Кровожадность активна, но целей нет.': 'Bloodlust is active, but there are no targets.',
    // Satyr
    'На 1 клетку в любом направлении, берёт так же (допущение прототипа).': '1 square in any direction; captures the same way (prototype assumption).',
    // Demonic Obelisk
    'Перемещение на 1 клетку в любую сторону; так же берёт фигуры в ближнем бою (врагов и, как все Демоны, союзников).':
      'Moves 1 square in any direction; captures in melee the same way (enemies and, like all Demons, allies).',
    '2-е нажатие — дальняя атака по схеме коня (2+1), препятствия не мешают. Может бить и союзников.':
      "Second tap — ranged attack in a knight pattern (2+1); obstacles don't block it. Can hit allies too.",
    'Рядом с Обелисками появляются Импы: когда Демон-страж, Демон-пожиратель или сам Обелиск берёт вражескую фигуру — у Обелиска, ближайшего к месту взятия. Взятия другими фигурами Импов не дают. Нет Обелисков или свободных клеток — Имп не появляется.':
      "Imps appear next to Obelisks: when a Demon Guard, Demon Devourer or the Obelisk itself captures an enemy piece, an Imp appears at the Obelisk nearest to the capture. Captures by other pieces don't produce Imps. No Obelisks or no free squares — no Imp appears.",
    'Дальняя атака (схема коня)': 'Ranged attack (knight pattern)',
    'Нет целей по схеме коня.': 'No targets in a knight pattern.',
    // Demon Guard, Demon Devourer
    'Ходит как ладья.': 'Moves like a rook.',
    'Ходит как слон.': 'Moves like a bishop.',
    'Взяв врага, не похищает его ход (только призывает Импа у Обелиска).': 'Capturing an enemy does not steal its move (it only summons an Imp at an Obelisk).',
    // Demon King
    'Ходит как ферзь.': 'Moves like a queen.',
    'Шаха и мата у Демонов нет — может вставать на атакованные клетки.': 'Demons have no check or checkmate — it may move onto attacked squares.',
    'После его гибели следующий ход Демонов уходит на возрождение: Призыватель приносит в жертву соседнюю союзную фигуру, и Король появляется на её месте. Нет жертвы — поражение.':
      "After its death, the Demons' next turn is spent on revival: the Summoner sacrifices an adjacent friendly piece and the King appears in its place. No sacrifice — defeat.",
    'Если Призыватель погиб, Король демонов становится последним лидером: Демоны играют дальше, пока он жив. Свои фигуры брать его тогда не могут.':
      'If the Summoner has died, the Demon King becomes the last leader: the Demons play on while he lives. Friendly pieces then cannot capture him.',
    // Summoner
    'На 1 клетку в любую сторону.': '1 square in any direction.',
    'Лидер Демонов, но шаха и мата у Демонов нет: может стоять и ходить под удар. Демоны проигрывают, только когда мертвы и Призыватель, и Король демонов: если Призывателя взяли, а Король жив — игра продолжается (но возрождать Короля уже некому).':
      'Leader of the Demons, but Demons have no check or checkmate: it may stand on and move onto attacked squares. The Demons lose only when both the Summoner and the Demon King are dead: if the Summoner is captured while the King lives, the game goes on (but no one is left to revive the King).',
    'Если Король демонов погиб — 2-е нажатие: жертвоприношение соседней союзной фигуры для его возрождения (занимает весь ход).':
      'If the Demon King has died — second tap: sacrifice an adjacent friendly piece to revive him (takes the whole turn).',

    // ---------- Undead ----------
    'Проклятия, превращение врагов и воскрешение павших. На доске не больше 12 Скелетов.': 'Curses, converting enemies and raising the fallen. At most 12 Skeletons on the board.',
    // Skeleton
    'Ход на 1 клетку по диагонали вперёд.': 'Moves 1 square diagonally forward.',
    'С начальной позиции — на 1 или 2 клетки прямо вперёд.': 'From its starting position — 1 or 2 squares straight forward.',
    'Взятие — только на 1 клетку прямо вперёд.': 'Captures only 1 square straight forward.',
    'На краю доски — выбор: Скелет-маг или Скелет-воин.': 'At the far edge of the board — choice: Skeleton Mage or Skeleton Warrior.',
    'Призванные Скелеты не имеют начального хода прямо.': 'Summoned Skeletons have no initial straight move.',
    'Ход по диагонали': 'Diagonal move',
    'Взятие прямо': 'Capture straight ahead',
    'Ход прямо (с начальной позиции)': 'Straight move (from the starting position)',
    'Двойной ход прямо': 'Double straight move',
    // Skeleton Mage
    'На 1 клетку в любую сторону, без взятия.': '1 square in any direction, without capturing.',
    '2-е нажатие — дальняя атака по диагонали на 1–2 клетки (фигура посередине блокирует).': 'Second tap — diagonal ranged attack at 1–2 squares (a piece in between blocks it).',
    'Магический снаряд': 'Magic missile',
    'Нет врагов в 1–2 клетках по диагонали.': 'No enemies 1–2 squares away diagonally.',
    // Skeleton Warrior
    'На 1 клетку по диагонали или на 1–2 по вертикали/горизонтали.': '1 square diagonally, or 1–2 squares vertically/horizontally.',
    'Берёт всеми этими ходами.': 'Captures with all of these moves.',
    'Не перепрыгивает фигуры и не бьёт сквозь них: если на соседней клетке кто-то стоит, дальше по этой линии хода нет.':
      'Does not jump over pieces or capture through them: if the adjacent square is occupied, there is no further move along that line.',
    // Graveyard
    'Перемещение на 1 клетку в любую сторону; так же берёт вражеские фигуры (как король).': 'Moves 1 square in any direction; captures enemy pieces the same way (like a king).',
    '2-е нажатие — призыв Скелета или воскрешение фигуры из пула на одну из 3 клеток перед Кладбищем (прямо или по диагонали вперёд).':
      'Second tap — summon a Skeleton or resurrect a piece from the pool onto one of the 3 squares in front of the Graveyard (straight or diagonally forward).',
    'Пул: конь → Пожиратель душ, ладья → Рыцарь смерти, слон → Кладбище. Пешки в пул не попадают.':
      'Pool: knight → Soul Eater, rook → Death Knight, bishop → Graveyard. Pawns do not enter the pool.',
    'Лимит: на доске не больше 12 Скелетов (считая стартовых). При 12 призыв Скелетов недоступен.':
      'Limit: at most 12 Skeletons on the board (counting the starting ones). At 12, summoning Skeletons is unavailable.',
    'Все три клетки перед Кладбищем заняты — призыв и воскрешение невозможны.': 'All three squares in front of the Graveyard are occupied — no summoning or resurrection possible.',
    'Пул воскрешения пуст.': 'The resurrection pool is empty.',
    // Soul Eater
    'Прыжок на 2 или 3 клетки по вертикали/горизонтали или на 1 по диагонали; перепрыгивает фигуры; берёт на конечной клетке.':
      'Jumps 2 or 3 squares vertically/horizontally or 1 square diagonally; jumps over pieces; captures on the destination square.',
    'Проклинает начальную, пройденные и конечную клетки до конца следующего хода Нежити.':
      "Curses the starting, crossed and destination squares until the end of the Undead's next turn.",
    'Вражеские фигуры, входящие/выходящие с проклятых клеток, становятся проклятыми.': 'Enemy pieces entering or leaving cursed squares become cursed.',
    'Его жертвы и фигуры, взятые Нежитью на проклятых клетках, попадают в пул воскрешения.':
      'Its victims, and pieces captured by the Undead on cursed squares, go to the resurrection pool.',
    'Взятие + проклятие пути': 'Capture + curse the path',
    'Перемещение + проклятие пути': 'Move + curse the path',
    // Death Knight
    'Каждая взятая им фигура попадает в пул воскрешения.': 'Every piece it captures goes to the resurrection pool.',
    // Lich
    'Обычным взятием берёт только вражеского ферзя; может ставить шах и мат лидеру.': 'Its normal capture takes only the enemy queen; it can give check and checkmate to the leader.',
    'Остальные фигуры не берёт, а только превращает.': 'It does not capture other pieces — it only converts them.',
    '2-е нажатие — превращение: Лич встаёт на клетку перед вражеской фигурой, а та становится Нежитью (пешка → Скелет, конь → Пожиратель душ, ладья → Рыцарь смерти, слон → Кладбище).':
      'Second tap — conversion: the Lich moves to the square in front of an enemy piece, and that piece becomes Undead (pawn → Skeleton, knight → Soul Eater, rook → Death Knight, bishop → Graveyard).',
    'Нельзя превратить лидера и ферзя.': 'Leaders and queens cannot be converted.',
    'Пешку нельзя превратить в Скелета, если на доске уже 12 Скелетов.': 'A pawn cannot be converted into a Skeleton if there are already 12 Skeletons on the board.',
    'Механизмы Дварфов Лич не превращает, а поглощает — уничтожает без превращения (и они не попадают в пул).':
      'The Lich does not convert Dwarf mechanisms — it absorbs them: destroys them without conversion (and they do not go to the pool).',
    'Взятие лидера': 'Capture the leader',
    'Взятие ферзя': 'Capture the queen',
    'Обычные фигуры Лич не берёт — только превращает (2-е нажатие).': 'The Lich does not capture ordinary pieces — it only converts them (second tap).',
    'Лидера противника превращать нельзя.': 'The enemy leader cannot be converted.',
    'Окаменевшую фигуру превратить нельзя.': 'A petrified piece cannot be converted.',
    'Поглотить механизм (без превращения)': 'Absorb the mechanism (no conversion)',
    'Превращение объединения Хтони не определено правилами.': 'Converting a Chthon merger is not defined by the rules.',
    'Превращение ферзя — отдельная механика (не утверждена в GDD).': 'Converting a queen is a separate mechanic (not approved in the GDD).',
    'Нельзя получить больше 12 Скелетов: пешки сейчас не превращаются (остальные фигуры — можно).':
      'Cannot have more than 12 Skeletons: pawns cannot be converted right now (other pieces can).',
    'Нет вражеских фигур в линиях ферзя.': 'No enemy pieces along queen lines.',
    // Lich's Phylactery
    'Ходит как король.': 'Moves like a king.',
    '2-е нажатие — призыв нового Лича на соседнюю клетку, если Лича нет на доске и вражеский ферзь уже был захвачен.':
      'Second tap — summon a new Lich onto an adjacent square, if there is no Lich on the board and the enemy queen has already been captured.',
    'Возродить Лича можно только один раз за партию.': 'The Lich can be revived only once per game.',
    'Лич ещё на доске — возрождение не требуется.': 'The Lich is still on the board — no revival needed.',
    'Лича уже возрождали в этой партии — возрождение доступно только один раз.': 'The Lich has already been revived this game — revival is available only once.',
    'Возрождение Лича станет доступно после захвата вражеского ферзя.': 'Lich revival becomes available after the enemy queen is captured.',
    'Призвать нового Лича (единственный раз за партию)': 'Summon a new Lich (once per game)',
    'Все соседние клетки заняты.': 'All adjacent squares are occupied.'
  },
  re: [
    // ---------- Humans ----------
    [/^Лимит призыва исчерпан: за партию уже призвано (\d+) из (\d+) Пешек\.$/, 'Summon limit reached: $1 of $2 Pawns already summoned this game.'],
    [/^На доске уже (\d+) Пешек — больше (\d+) призывать нельзя\.$/, 'Already $1 Pawns on the board — cannot summon more than $2.'],
    [/^Призвать Пешку \(призвано (\d+)\/(\d+) за партию\)$/, 'Summon a Pawn ($1/$2 summoned this game)'],
    [/^(\[\d+\] )?Король призывает Пешку на ([a-h]\d+) \((\d+)\/(\d+)\)$/, '$1King summons a Pawn on $2 ($3/$4)'],

    // ---------- Orcs & Goblins ----------
    [/^Неудержимая ярость: 2 взятия, рывок на ([a-h]\d+)$/, 'Unstoppable Fury: 2 captures, dash to $1'],
    [/^Целей, закрытых фигурой посередине: (\d+)\.$/, 'Targets blocked by a piece in between: $1.'],
    [/^По вертикали\/горизонтали до (\d+) клеток, без прыжков\.$/, 'Up to $1 squares vertically/horizontally, no jumping.'],
    [/^«Прорыв»: берёт первого врага на линии \(в пределах (\d+)\) и обязан шагнуть на 1 клетку дальше, если она свободна\.$/,
      '«Breakthrough»: captures the first enemy on the line (within $1) and must step 1 square further if it is free.'],
    [/^«Двойной прорыв» \(2-е нажатие\): если между двумя врагами на линии есть свободные клетки, а второй стоит не дальше (\d+) клеток, съедает обоих и шагает на 1 клетку дальше \(если свободно\)\.$/,
      '«Double Breakthrough» (second tap): if there are empty squares between two enemies on a line and the second one is no more than $1 squares away, eats both and steps 1 square further (if free).'],

    // ---------- Undead ----------
    [/^Нельзя призвать больше (\d+) Скелетов: на доске уже (\d+)\. Воскрешение из пула по-прежнему доступно\.$/,
      'Cannot summon more than $1 Skeletons: $2 already on the board. Resurrection from the pool is still available.'],
    [/^Призвать Скелета \(на доске (\d+)\/(\d+)\)$/, 'Summon a Skeleton ($1/$2 on the board)'],
    [/^(\[\d+\] )?Кладбище призывает Скелета на ([a-h]\d+)$/, '$1Graveyard summons a Skeleton on $2'],
    [/^(\[\d+\] )?Кладбище воскрешает «(.+?)» на ([a-h]\d+)$/, '$1Graveyard resurrects «$2» on $3'],
    [/^Воскресить: (.+)$/, 'Resurrect: $1'],
    [/^Превратить в «(.+?)»$/, 'Convert into «$1»'],
    [/^(\[\d+\] )?Лич поглощает механизм$/, '$1Lich absorbs a mechanism'],
    [/^(\[\d+\] )?Филактерий возрождает Лича на ([a-h]\d+) \(больше возрождений не будет\)$/, '$1Phylactery revives the Lich on $2 (no more revivals)'],
    [/^Нельзя получить больше (\d+) Скелетов: пешки сейчас не превращаются \(остальные фигуры — можно\)\.$/,
      'Cannot have more than $1 Skeletons: pawns cannot be converted right now (other pieces can).']
  ]
});
