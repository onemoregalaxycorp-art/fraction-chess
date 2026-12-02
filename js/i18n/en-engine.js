'use strict';
/* English: engine messages (js/engine.js) — labels, notes, game log, results */
(function () {
  const T = s => FC.tr(s);
  const P = s => s || '';                       // optional "[12] " turn prefix of a log line
  const SIDE = { 'Белые': 'White', 'Чёрные': 'Black' };

  FC.addTr('en', {
    exact: {
      // action labels
      'Перемещение': 'Move',
      'Взятие': 'Capture',
      'Дальняя атака (фигура остаётся на месте)': 'Ranged attack (the piece stays in place)',
      // notes / warnings
      '⏳ Перезарядка: дальняя атака недоступна в этот ход (обычное перемещение разрешено).':
        '⏳ Cooldown: no ranged attack this turn (normal moves are allowed).',
      '🗿 Фигура окаменела: не ходит, не берёт и не использует способности до конца партии.':
        '🗿 The piece is petrified: it cannot move, capture or use abilities for the rest of the game.',
      '🌊 Фигура только что всплыла: в этот ход она не двигается и не действует.':
        '🌊 The piece has just surfaced: it cannot move or act this turn.',
      '🧲 Фигура в подавляющем поле Галларцев: не ходит, не берёт, не стреляет и не использует способности.':
        '🧲 The piece is in a Gallar suppression field: it cannot move, capture, shoot or use abilities.',
      "🧲 Ксал'Таргон в подавляющем поле: перемещаться не может, но может использовать способности и брать (2-е нажатие).":
        "🧲 Xal'Targon is in a suppression field: it cannot move, but it can use abilities and capture (second tap).",
      'На клетку своей подводной фигуры вставать нельзя.': 'You cannot move onto a square occupied by your own submerged piece.',
      'Король демонов пал: в этот ход Призыватель обязан принести жертву (2-е нажатие на Призывателя). Другие действия недоступны.':
        'The Demon King has fallen: this turn the Summoner must make a sacrifice (second tap on the Summoner). No other actions are available.',
      'Король демонов пал, но жертвоприношение сейчас оставит Призывателя под шахом — сначала уйдите от шаха.':
        'The Demon King has fallen, but a sacrifice now would leave the Summoner in check — get out of check first.',
      '⏪ Сразу после Хронологического отката брать вражеского короля нельзя.':
        '⏪ The enemy king cannot be captured right after a Chronological Rollback.',
      'Искажением пространства нельзя поставить мат.': 'Space Distortion cannot deliver checkmate.',
      // log lines without parameters (the turn prefix is handled by a pattern below)
      'Король демонов пал! Своим следующим ходом Призыватель должен принести жертву.':
        'The Demon King has fallen! On its next turn the Summoner must make a sacrifice.',
      'Призыв Импа невозможен: нет Обелисков': 'Cannot summon an Imp: no Obelisks',
      'Призыв Импа невозможен: у ближайшего Обелиска нет свободных клеток': 'Cannot summon an Imp: no free squares next to the nearest Obelisk',
      // win reasons
      'Великий механизм Дварфов собран и дожил до их следующего хода — автоматическая победа':
        "The Dwarves' Great Mechanism was assembled and survived until their next turn — automatic victory",
      'Король демонов пал, а рядом с Призывателем нет союзной фигуры для жертвоприношения':
        'The Demon King has fallen and there is no allied piece next to the Summoner to sacrifice',
      // FC.CLASS_NAME (piece classes)
      'пешка': 'pawn', 'конь': 'knight', 'слон': 'bishop', 'ладья': 'rook', 'ферзь': 'queen', 'король': 'king'
    },
    re: [
      // ---- composite action labels (prefix + another label) ----
      [/^\[под контролем\] (.*)$/, (m, a) => `[controlled] ${T(a)}`],
      [/^Ход как «(.+?)» \(соседняя фигура\): (.*)$/, (m, a, b) => `Move as «${a}» (adjacent piece): ${T(b)}`],
      [/^Похищенный ход «(.+?)»: (.*)$/, (m, a, b) => `Stolen move «${a}»: ${T(b)}`],
      [/^Отделить «(.+?)»: (.*)$/, (m, a, b) => `Detach «${a}»: ${T(b)}`],
      [/^\[заражение\] Заразить «(.+?)» плотью — заражённая фигура погибнет$/, '[infection] Infect «$1» with flesh — the infected piece will die'],
      [/^Слияние с «(.+?)»$/, 'Merge with «$1»'],
      [/^Жертвоприношение «(.+?)»: возродить Короля демонов на этой клетке$/, 'Sacrifice «$1»: revive the Demon King on this square'],
      [/^Заменить на «(.+?)»$/, 'Replace with «$1»'],
      [/^Оставить «(.+?)»$/, 'Keep «$1»'],

      // ---- notes ----
      [/^Похищенный ход «(.+?)» сейчас некуда применить\.$/, 'Stolen move «$1» has no valid targets right now.'],
      [/^Недоступно действий: (\d+) — после них лидер оказался бы под шахом\.$/, (m, n) => `${n} action${n === '1' ? ' is' : 's are'} unavailable — they would leave your leader in check.`],

      // ---- prompts ----
      [/^«(.+?)» достиг края доски — выберите превращение:$/, '«$1» reached the far edge — choose a promotion:'],
      [/^(.+?) похитил ход «(.+?)», но у него уже сохранён ход «(.+?)»\. Заменить\?$/, '$1 stole the move «$2», but already holds the move «$3». Replace it?'],
      [/^(.*?)выберите клетку рядом с Обелиском для призыва Импа$/, (m, pre) => {
        let p = '';
        const k = /^«(.+?)» взял врага — $/.exec(pre);
        if (k) p = `«${k[1]}» captured an enemy — `;
        else if (pre.trim()) p = T(pre.trim().replace(/\s*—$/, '')) + ' — ';
        return p + (p ? 'choose' : 'Choose') + ' a square next to an Obelisk to summon an Imp';
      }],

      // ---- game end lines: "★ reason" and "★ reason. Победа: Белые" ----
      [/^(\[\d+\] )?★ (.+)\. Победа: (Белые|Чёрные)$/, (m, p, r, c) => `${P(p)}★ ${T(r)}. Winner: ${SIDE[c]}`],
      [/^(\[\d+\] )?★ (.+)$/, (m, p, r) => `${P(p)}★ ${T(r)}`],

      // ---- win / draw reasons ----
      [/^(.+) уничтожен\(а\) — у Демонов не осталось ни Призывателя, ни Короля демонов$/, '$1 is destroyed — the Demons have neither a Summoner nor a Demon King left'],
      [/^(.+) уничтожен\(а\)$/, '$1 is destroyed'],
      [/^Ничья: позиция повторилась (\d+) раза?$/, 'Draw: the position was repeated $1 times'],
      [/^Ничья: (\d+) ходов подряд \(каждой стороны\) без единого взятия$/, 'Draw: $1 moves in a row (by each side) without a single capture'],
      [/^Мат! Лидеру «(Белые|Чёрные)» некуда уйти от удара$/, (m, c) => `Checkmate! ${SIDE[c]}'s leader has nowhere to escape`],
      [/^Пат: у «(Белые|Чёрные)» нет допустимых ходов — поставившие пат «(Белые|Чёрные)» проигрывают$/,
        (m, a, b) => `Stalemate: ${SIDE[a]} has no legal moves — ${SIDE[b]}, who delivered the stalemate, loses`],
      [/^Ничья: подавляющее поле Галларцев накрыло (.+)$/, 'Draw: a Gallar suppression field has covered $1'],

      // ---- game log ----
      [/^(\[\d+\] )?(.+?) сливается с (.+?) на ([a-h][1-8]) \(в объединении: (\d+)\)$/, '$1$2 merges with $3 on $4 (pieces in the merger: $5)'],
      [/^(\[\d+\] )?(.+?) принесён в жертву$/, '$1$2 is sacrificed'],
      [/^(\[\d+\] )?Король демонов возрождён на ([a-h][1-8])$/, '$1The Demon King is revived on $2'],
      [/^(\[\d+\] )?(.+?) использует похищенный ход «(.+?)»$/, '$1$2 uses the stolen move «$3»'],
      [/^(\[\d+\] )?«(.+?)» отделяется от объединения на ([a-h][1-8])$/, '$1«$2» detaches from the merger on $3'],
      [/^(\[\d+\] )?Заражённая фигура (.+?) передаёт заразу: (.+?) теперь заражён\(а\)$/, '$1Infected piece $2 passes on the infection: $3 is now infected'],
      [/^(\[\d+\] )?Заражённая фигура (.+?) отдаёт силы на призыв и гибнет вместе с плотью внутри$/, '$1Infected piece $2 spends its strength on the summon and dies along with the flesh inside'],
      [/^(\[\d+\] )?Заражённая фигура (.+?) гибнет$/, '$1Infected piece $2 dies'],
      [/^(\[\d+\] )?(.+?) появляется заражённым плотью — им управляют Аберрации$/, '$1$2 appears infected with flesh — the Aberrations control it'],
      [/^(\[\d+\] )?(.+?) призван под контролем разума и переходит к Аберрациям$/, '$1$2 is summoned under mind control and goes over to the Aberrations'],
      [/^(\[\d+\] )?Контроль разума над (.+?) снят$/, '$1Mind control over $2 is lifted'],
      [/^(\[\d+\] )?Заражение (.+?) снято$/, '$1Infection of $2 is removed'],
      [/^(\[\d+\] )?(.+?) достигает края доски и усиливается$/, '$1$2 reaches the edge of the board and is upgraded'],
      [/^(\[\d+\] )?Проклятие на клетках: (.+)$/, '$1Curse on squares: $2'],
      [/^(\[\d+\] )?(.+?) превращается в «(.+?)»$/, '$1$2 turns into «$3»'],
      [/^(\[\d+\] )?(.+?) поражает издалека (.+?) на ([a-h][1-8])$/, '$1$2 shoots $3 on $4'],
      [/^(\[\d+\] )?(.+?) берёт (.+?) на ([a-h][1-8])$/, '$1$2 captures $3 on $4'],
      [/^(\[\d+\] )?Вместе с объединением гибнет «(.+?)»$/, '$1«$2» dies along with the merger'],
      [/^(\[\d+\] )?(.+?) пал, но Король демонов жив — Демоны продолжают бой\. Возрождать Короля больше некому\.$/,
        '$1$2 has fallen, but the Demon King lives — the Demons fight on. There is no one left to revive the King.'],
      [/^(\[\d+\] )?В пул воскрешения добавлен «(.+?)»$/, '$1«$2» added to the resurrection pool'],
      [/^(\[\d+\] )?(.+?) впадает в Кровожадность$/, '$1$2 falls into Bloodlust'],
      [/^(\[\d+\] )?(.+?) похищает ход фигуры «(.+?)»$/, '$1$2 steals the move of «$3»'],
      [/^(\[\d+\] )?(.+?): похищенный ход заменён на «(.+?)»$/, '$1$2: stolen move replaced with «$3»'],
      [/^(\[\d+\] )?Призван Имп на ([a-h][1-8])$/, '$1Imp summoned on $2'],
      [/^(\[\d+\] )?(«[^»]+» (?:белых|чёрных)): ([a-h][1-8]) → ([a-h][1-8])$/, '$1$2: $3 → $4'],   // только «фигура» белых/чёрных: e2 → e4
      // parameterless log lines with a turn prefix: translate the rest via exact
      [/^(\[\d+\] )(.+)$/, (m, p, r) => { const t = T(r); return t === r ? m : p + t; }]
    ],
    inl: [
      // piece class after "замена: " (piece cards: FC.CLASS_NAME)
      [/(замена|replaces): (пешка|конь|слон|ладья|ферзь|король)(?![А-Яа-яЁё])/g,
        (m, w, c) => 'replaces: ' + ({ 'пешка': 'pawn', 'конь': 'knight', 'слон': 'bishop', 'ладья': 'rook', 'ферзь': 'queen', 'король': 'king' })[c]]
    ]
  });
})();
