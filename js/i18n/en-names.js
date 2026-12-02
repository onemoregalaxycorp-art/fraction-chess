'use strict';
/* Английский: глоссарий — фракции, фигуры, цвета, виды действий, имена Короля Галларцев, сокращения фигур на доске.
   Названия заменяются целыми словами внутри любого переводимого текста (см. js/i18n.js). */
FC.addTr('en', {
  names: {
    // фракции
    'Люди': 'Humans', 'Орки и гоблины': 'Orcs & Goblins', 'Демоны': 'Demons', 'Нежить': 'Undead', 'Дварфы': 'Dwarves',
    'Эльфы': 'Elves', 'Хтонь (Аберрации)': 'Chthon (Aberrations)', 'Хтонь': 'Chthon', 'Аберрации': 'Aberrations',
    'Ангелы': 'Angels', 'Рыболюди': 'Fishfolk', 'Галларцы': 'Gallars',
    // Люди
    'Пешка': 'Pawn', 'Ладья': 'Rook', 'Конь': 'Knight', 'Ферзь': 'Queen', 'Жрец': 'Priest', 'Король': 'King',
    // Орки
    'Гоблин': 'Goblin', 'Хоп-гоблин': 'Hop-Goblin', 'Гоблин-плут': 'Goblin Rogue', 'Большой орк-воин': 'Big Orc Warrior',
    'Всадник': 'Rider', 'Вождь орды': 'Horde Chieftain', 'Старейшина-шаман': 'Elder Shaman',
    // Демоны
    'Имп': 'Imp', 'Сатир': 'Satyr', 'Демонический обелиск': 'Demonic Obelisk', 'Обелиск': 'Obelisk', 'Демон-страж': 'Demon Guard',
    'Демон-пожиратель': 'Demon Devourer', 'Король демонов': 'Demon King', 'Призыватель': 'Summoner',
    // Нежить
    'Скелет': 'Skeleton', 'Скелет-маг': 'Skeleton Mage', 'Скелет-воин': 'Skeleton Warrior', 'Кладбище': 'Graveyard',
    'Пожиратель душ': 'Soul Eater', 'Рыцарь смерти': 'Death Knight', 'Лич': 'Lich', 'Филактерий Лича': "Lich's Phylactery", 'Филактерий': 'Phylactery',
    // Дварфы
    'Пешка дварфов': 'Dwarf Pawn', 'Механическая пешка': 'Mechanical Pawn', 'Механический ферзь': 'Mechanical Queen',
    'Инженер I уровня': 'Engineer (Level I)', 'Инженер': 'Engineer', 'Дварф-слон': 'Dwarf Bishop', 'Механический слон': 'Mechanical Bishop',
    'Дварф-ладья': 'Dwarf Rook', 'Механическая ладья': 'Mechanical Rook', 'Дварф-ферзь': 'Dwarf Queen', 'Дварф на кабане': 'Boar Rider',
    'Механический конь': 'Mechanical Knight', 'Улучшенная механическая ладья': 'Upgraded Mechanical Rook',
    'Улучшенный механический слон': 'Upgraded Mechanical Bishop', 'Улучшенный механический конь': 'Upgraded Mechanical Knight',
    'Король дварфов': 'Dwarf King', 'Королевский механизм': 'Royal Mechanism', 'Великий механизм': 'Great Mechanism',
    // Эльфы
    'Эльфийский лучник': 'Elven Archer', 'Элитный лучник': 'Elite Archer', 'Сокольничий': 'Falconer', 'Трент': 'Treant',
    'Ветрокрылый': 'Windwing', 'Архимаг': 'Archmage', 'Эльфийская королева': 'Elf Queen',
    // Хтонь
    'Ползучая плоть': 'Creeping Flesh', 'Пожиратель разума': 'Mind Devourer', 'Аномалия': 'Anomaly', 'Слон Аберраций': 'Aberration Bishop',
    "Ксал'Таргон": "Xal'Targon", "ТХ'Зсал": "TH'Zsal",
    // Ангелы
    'Ангел': 'Angel', 'Ангел-пешка': 'Angel pawn', 'Архангел': 'Archangel', 'Херувим': 'Cherub', 'Престол': 'Throne',
    'Небесный генерал': 'Heavenly General', 'Серафим': 'Seraph',
    // Рыболюди
    'Рыболюд-краб': 'Crab Fishfolk', 'Рыболюд-омар': 'Lobster Fishfolk', 'Морской конёк': 'Seahorse', 'Рыболюд-осьминог': 'Octopus Fishfolk',
    'Рыболюд-удильщик': 'Angler Fishfolk', 'Рыболюд-акула': 'Shark Fishfolk', 'Великая устрица': 'Great Oyster',
    // Галларцы
    'Исследователь': 'Explorer', 'Космический хомяк': 'Space Hamster', 'Сдерживатель': 'Containment', 'Наблюдатель': 'Observer',
    'Архонт': 'Archon', 'Полевой учёный': 'Field Scientist', 'Полевого учёного': 'Field Scientist', 'Король Галларцев': 'Gallar King', 'Глава экспедиции': 'Expedition Leader',
    // имена Короля Галларцев
    'Чатуранга': 'Chaturanga', 'Шатрандж': 'Shatranj', 'Карлсен': 'Carlsen', 'Фишер': 'Fischer', 'Каспаров': 'Kasparov',
    'Карпов': 'Karpov', 'Капабланка': 'Capablanca', 'Морфи': 'Morphy', 'Полгар': 'Polgar', 'Хармон': 'Harmon',
    'Вэньцзюнь': 'Wenjun', 'Накамура': 'Nakamura', 'Олег': 'Oleg',
    // цвета
    'Белые': 'White', 'Чёрные': 'Black', 'белых': 'White', 'чёрных': 'Black',
    // виды действий
    'Ближнее взятие': 'Capture', 'Дальняя атака': 'Ranged attack', 'Призыв': 'Summon', 'Воскрешение': 'Resurrection',
    'Превращение': 'Transformation', 'Особый ход': 'Special move', 'Перемещение': 'Move', 'Взятие': 'Capture'
  },
  // «Ладья» белых → White «Rook» (как пишет журнал партии)
  inl: [[/«([^»]+)» (белых|чёрных)/g, (m, a, c) => (c === 'белых' ? 'White' : 'Black') + ' «' + a + '»']],
  // сокращения на фигурах (по типу фигуры)
  abbr: {
    pawn: 'P', rook: 'R', knight: 'N', queen: 'Q', priest: 'Pr', king: 'K',
    goblin: 'Gb', hop_goblin: 'HG', rogue: 'Rg', orc_warrior: 'OW', rider: 'Rd', chief: 'Ch', shaman: 'Sh',
    imp: 'Im', satyr: 'St', obelisk: 'Ob', guard: 'DG', devourer: 'DD', demon_king: 'DK', summoner: 'Sm',
    skeleton: 'Sk', skeleton_mage: 'SM', skeleton_warrior: 'SW', graveyard: 'Gy', soul_eater: 'SE', death_knight: 'DK', lich: 'Li', phylactery: 'Ph',
    dw_pawn: 'DP', mech_pawn: 'MP', mech_queen: 'MQ', engineer: 'En', dw_bishop: 'DB', mech_bishop: 'MB', dw_rook: 'DR', mech_rook: 'MR',
    dw_queen: 'DQ', boar: 'Br', mech_knight: 'MN', up_mech_rook: 'UR', up_mech_bishop: 'UB', up_mech_knight: 'UN', dw_king: 'DK',
    royal_mech: 'RM', great_mech: 'GM',
    archer: 'Ar', elite_archer: 'EA', falconer: 'Fa', trent: 'Tr', windwing: 'Ww', archmage: 'AM', elf_queen: 'EQ',
    flesh: 'Fl', mind_devourer: 'MD', anomaly: 'An', ab_bishop: 'AB', xal: 'XT', tx: 'TX',
    angel: 'An', archangel: 'AA', cherub: 'Ch', throne: 'Th', heavenly_general: 'HG', seraph: 'Se',
    crab: 'Cb', lobster: 'Lb', seahorse: 'Sh', octopus: 'Oc', angler: 'Ag', shark: 'Sk', oyster: 'Oy', oyster_ill: 'Oy',
    explorer: 'Ex', scientist: 'FS', hamster: 'Hm', container: 'Ct', observer: 'Ob', archon: 'Ac', gking: 'K'
  }
});
