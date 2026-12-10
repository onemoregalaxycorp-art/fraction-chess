'use strict';
/* FRACTION CHESS — профиль игрока, достижения и скины, этап 1: всё хранится на устройстве (PROFILE.md, ACHIEVEMENTS.md).
   Считаются партии, где есть «я»: против компьютера (и бои за открытие), обучение, онлайн с другом, рейтинговая игра.
   Игра вдвоём на одном устройстве и компьютер против компьютера не считаются.
   Достижения бывают одноразовые и развивающиеся (уровни I, II, III…; каждый уровень хранится как «id#уровень»).
   Скины: доска своей половины и перекраска фигур фракции (открывается победой над ботом обучения этой фракции, бот думает на 3+ хода).
   Связь с партией (js/ui.js, js/reactions.js, js/gl/board3d.js):
     FC.Profile.begin(G, { mode, me, aiLevel, unlock })   — партия началась
     FC.Profile.step(G, mover, pend, ab)                  — после каждого действия (pend — что за действие, ab — особенность фракции)
     FC.Profile.finish(G)                                 — партия окончена (засчитывается один раз)
     FC.Profile.open(tab)                                 — окно профиля
     FC.Skins.board(faction) / FC.Skins.recolor(faction)  — выбранная доска и палитра перекраски (для своих сторон) */
(function (FC) {
  const LS = (() => { try { return localStorage; } catch (e) { return null; } })();
  const KEY = 'fc.profile';
  const blank = () => ({ v: 2, created: Date.now(), nick: 'Игрок', modes: {}, fac: {}, won: {}, beat: {}, wins: 0, games: 0, streak: 0, best: 0,
    hist: [], ach: {}, prog: {}, show: [], skin: { board: 'auto', recolor: {} } });
  let P = (() => { try { return Object.assign(blank(), JSON.parse(LS && LS.getItem(KEY) || 'null') || {}); } catch (e) { return blank(); } })();
  P.skin = Object.assign({ board: 'auto', recolor: {} }, P.skin || {});
  const save = () => { try { LS && LS.setItem(KEY, JSON.stringify(P)); } catch (e) { } };
  const IDS = () => Object.keys(FC.FACTIONS).filter(f => !FC.FACTIONS[f].dev);
  const FNAME = f => (FC.FACTIONS[f] || {}).name || f;
  const opened = () => { try { return JSON.parse(LS && LS.getItem('fc.open') || '["humans"]'); } catch (e) { return ['humans']; } };
  const MODE = { ai: 'Против компьютера', online: 'Онлайн с другом', ranked: 'Рейтинговая игра' };
  const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
  const FAC10 = ['humans', 'orcs', 'demons', 'undead', 'dwarves', 'elves', 'chthon', 'angels', 'fishfolk', 'gallars'];

  /* ---------- перекраска: палитры фракций, как в артах персонажей (art/STYLE_PROMPT.md) ----------
     main — основная модель, acc — кристаллы и светящиеся части (решение автора 09.12.2026) */
  const PALETTE = {
    humans: { name: 'Сталь и сапфир', main: '#9aa6b6', acc: '#3b6fd6' },
    orcs: { name: 'Зелень и кровь', main: '#5f8f36', acc: '#c0281f' },
    demons: { name: 'Багрянец и лава', main: '#8a1a1f', acc: '#ff7a1a' },
    undead: { name: 'Могильный камень', main: '#7d8f82', acc: '#6ee05a' },
    dwarves: { name: 'Медь и рубин', main: '#b8733c', acc: '#d0203c' },
    elves: { name: 'Серебро и изумруд', main: '#c3ccd4', acc: '#1fbf74' },
    chthon: { name: 'Обсидиан и аметист', main: '#3a3046', acc: '#b06bff' },
    angels: { name: 'Огонь серафима', main: '#f2a22c', acc: '#f2330a' },   // автор 09.12.2026: золотисто-оранжевый — модель, сочный красно-оранжевый — кристаллы
    fishfolk: { name: 'Глубина и коралл', main: '#2a5aa8', acc: '#ff8fa3' },
    gallars: { name: 'Экспедиция', main: '#5d7aa0', acc: '#9aa5ff' }
  };
  for (const p of Object.values(PALETTE)) p.colors = [p.main, p.acc];
  // доски (js/gl/board3d.js BOARDS); 'auto' — доска фракции, как раньше
  const BOARDS = [['auto', 'Доска фракции', 'у Демонов — адская, у Нежити — болото, у Орков — саванна, у Эльфов — лунный сад, у Хтони — бездна, у Ангелов — небесный чертог, у Рыболюдей — коралловый риф, у Галларцев — ледяная станция, у Дварфов — горная кузница, у Людей — королевская крепость, у остальных — каменная'],
    ['stone', 'Каменная', 'светлый камень с рунами'], ['swamp', 'Болото', 'топкая доска Нежити'], ['demons', 'Адская', 'лава и обсидиан Демонов'],
    ['orcs', 'Саванна', 'земля саванны, тотем волка и боевой барабан Орков'],
    ['elves', 'Лунный сад', 'белый мрамор и малахит, лунный храм, фонарь и фонтан Эльфов'],
    ['chthon', 'Бездна', 'плоть и хитин, костяные клинки, живые щупальца и разлом Хтони'],
    ['angels', 'Небесный чертог', 'белый мрамор и лазурит, золото и облака, храм и крылья Ангелов'],
    ['fishfolk', 'Коралловый риф', 'перламутр и морской камень, жемчуг и кораллы, устрица, щупальца и плавник акулы'],
    ['gallars', 'Ледяная станция', 'сталь и фиолетовые огни, снег и ёлки, телепорт, капсула и колесо хомяка'],
    ['dwarves', 'Горная кузница', 'гранит и базальт над рекой лавы, голова короля, кузница и криптекс с римскими цифрами'],
    ['humans', 'Королевская крепость', 'мрамор и королевский синий, стены и ров, башня, рыцарь, трон и корона']];

  /* ---------- достижения ---------- */
  // later: true — засчитываются, когда появятся сервер, рейтинговая игра или магазин.
  // tiers — развивающееся: числа для уровней I, II, … по счётчику of
  const A = [
    ['start', 'first_game', 'Первый ход', 'Сыграть первую партию'],
    ['start', 'first_win', 'Первая кровь', 'Первая победа'],
    ['start', 'new_blood', 'Новая кровь', 'Открыть первую фракцию'],
    ['start', 'online', 'Знакомство', 'Сыграть онлайн-партию с другом'],
    ['tutor', 'tutor', 'Ученик', 'Победить бота в «Обучении с ботом»: уровень I — Лёгкий, II — Средний, III — Сложный', { tiers: [1, 2, 3], of: 'tutor', unit: '' }],
    ...FAC10.map(f => ['tutor', 'bot_' + f, 'Бот: ' + FNAME(f), `Победить бота «${FNAME(f)}» в «Обучении с ботом» на Среднем или Сложном (3+ хода) — открывает перекраску фигур «${FNAME(f)}»`]),
    ['wins', 'g_wins', 'Победитель', 'Побед', { tiers: [10, 50, 100, 500, 1000], of: 'wins' }],
    ['wins', 'g_games', 'Ветеран битв', 'Сыгранных партий', { tiers: [10, 50, 200, 500, 1000], of: 'games' }],
    ['wins', 'g_caps', 'Охотник', 'Взятых фигур', { tiers: [100, 500, 2000, 5000, 10000], of: 'p:caps' }],
    ['wins', 'g_streak', 'Серия', 'Побед подряд (лучшая серия)', { tiers: [3, 5, 7, 10, 15], of: 'best' }],
    ['wins', 'g_beat', 'Покоритель', 'Разных фракций, которых ты победил', { tiers: [3, 5, 7, 9, 10], of: 'beat' }],
    ['wins', 'blitz', 'Блиц', 'Победить меньше чем за 20 ходов'],
    ['wins', 'flawless', 'Без потерь', 'Победить, потеряв не больше 2 фигур'],
    ['wins', 'comeback', 'Из пепла', 'Победить, когда у соперника было на 10+ очков материала больше'],
    ['wins', 'master', 'Мастер', 'Победить компьютер на уровне «Мастер»'],
    ...FAC10.map(f => ['cmd', 'cmd_' + f, 'Полководец: ' + FNAME(f), 'Побед за фракцию «' + FNAME(f) + '»', { tiers: [5, 25, 50, 100, 250, 500, 1000], of: 'fw:' + f }]),
    ['fac', 'f_humans', 'Весенний призыв', 'Люди: призвать 16 Пешек за партию'],
    ['fac', 'f_orcs', 'Цепная реакция', 'Орки: 10 раз взять 2 фигуры одной цепочкой прыжков', { goal: 10, of: 'p:chain' }],
    ['fac', 'f_demons', 'Бессмертный план', 'Демоны: Король демонов возродился, и партия выиграна'],
    ['fac', 'f_undead', 'Армия мёртвых', 'Нежить: поднять 5 Скелетов за партию'],
    ['fac', 'f_dwarves', 'Венец творения', 'Дварфы: собрать Великий механизм'],
    ['fac', 'f_elves', 'Меткий глаз', 'Эльфы: взять 5 фигур выстрелами за партию'],
    ['fac', 'f_chthon', 'Пожиратель пространства', 'Хтонь: пожрать 3 клетки за партию'],
    ['fac', 'f_angels', 'Второй шанс', 'Ангелы: воскресить фигуру и выиграть партию'],
    ['fac', 'f_fishfolk', 'Где же настоящая?', 'Рыболюди: применить Иллюзию 3 раза за партию'],
    ['fac', 'f_gallars', 'Машина времени', 'Галларцы: сделать хронологический откат и выиграть партию'],
    ['feat', 't_humans', 'Королевский призыв', 'Люди: призванных Пешек', { tiers: [20, 100, 300, 750, 1500], of: 'p:pawn' }],
    ['feat', 't_orcs', 'Шашечник', 'Орки: цепочек из 2 взятий', { tiers: [3, 10, 30, 75, 150], of: 'p:chain' }],
    ['feat', 't_demons', 'Похититель', 'Демоны: ходов похищенными умениями', { tiers: [10, 50, 150, 400, 800], of: 'p:stolen' }],
    ['feat', 't_undead', 'Повелитель костей', 'Нежить: поднятых Скелетов', { tiers: [20, 100, 300, 750, 1500], of: 'p:skel' }],
    ['feat', 't_dwarves', 'Главный инженер', 'Дварфы: созданных механизмов', { tiers: [50, 250, 750, 2000, 4000], of: 'p:mech' }],
    ['feat', 't_elves', 'Лучник', 'Эльфы: фигур, взятых выстрелами', { tiers: [25, 125, 400, 1000, 2000], of: 'p:shot' }],
    ['feat', 't_chthon', 'Пожиратель', 'Хтонь: пожранных клеток', { tiers: [5, 20, 60, 150, 300], of: 'p:devour' }],
    ['feat', 't_angels', 'Милосердие', 'Ангелы: воскрешений', { tiers: [10, 50, 150, 400, 800], of: 'p:res' }],
    ['feat', 't_fishfolk', 'Мастер иллюзий', 'Рыболюди: Иллюзий', { tiers: [3, 10, 30, 75, 150], of: 'p:illu' }],
    ['feat', 't_gallars', 'Телепортёр', 'Галларцы: телепортаций', { tiers: [20, 100, 300, 750, 1500], of: 'p:tele' }],
    ['ranked', 'r10', 'В строю', 'Сыграть 10 рейтинговых партий', { later: true }],
    ['ranked', 'r_1200', 'Воин', 'Получить звание Воин (рейтинг 1200)', { later: true }],
    ['ranked', 'r_1400', 'Ветеран', 'Получить звание Ветеран (рейтинг 1400)', { later: true }],
    ['ranked', 'r_1600', 'Капитан', 'Получить звание Капитан (рейтинг 1600)', { later: true }],
    ['ranked', 'r_1800', 'Полководец', 'Получить звание Полководец (рейтинг 1800)', { later: true }],
    ['ranked', 'r_2000', 'Магистр', 'Получить звание Магистр (рейтинг 2000)', { later: true }],
    ['ranked', 'r_2200', 'Легенда', 'Получить звание Легенда (рейтинг 2200)', { later: true }],
    ['ranked', 'giant', 'Гроза сильных', 'Победить соперника с рейтингом на 200+ выше', { later: true }],
    ['coll', 'all_open', 'Все знамёна', 'Открыть все 10 фракций', { goal: 10, of: 'open' }],
    ['coll', 'voice', 'Голос лидера', 'Купить первую реплику лидера', { later: true }],
    ['coll', 'skin', 'Модник', 'Купить первый скин', { later: true }],
    ['hidden', 'glitch_win', 'Ошибка реальности', 'Победить Глюклингов', { hidden: true }],
    ['hidden', 'glitch_meet', 'Встреча', 'Впервые встретить Глюклингов', { hidden: true }],
    ['hidden', 'oleg', 'Олег одобряет', 'Сыграть против Короля галларцев по имени Олег', { hidden: true }],
    ['hidden', 'mirror_demons', 'Кто громче?', 'Встреча двух Королей демонов', { hidden: true }]
  ].map(([sec, id, name, desc, o]) => Object.assign({ sec, id, name, desc }, o || {}));
  const SEC = { start: 'Первые шаги', tutor: 'Обучение с ботом', wins: 'Победы', cmd: 'Полководцы', fac: 'Фракции', feat: 'Особенности фракций',
    ranked: 'Рейтинг', coll: 'Коллекция', hidden: 'Скрытые' };
  const byId = Object.fromEntries(A.map(a => [a.id, a]));

  function value(of) {
    if (of === 'wins') return P.wins;
    if (of === 'games') return P.games;
    if (of === 'best') return P.best;
    if (of === 'beat') return Object.keys(P.beat).filter(f => f !== 'glitchlings').length;
    if (of === 'open') return opened().filter(f => FC.FACTIONS[f]).length;
    if (of === 'tutor') return P.prog.tutor || 0;
    if (of.startsWith('fw:')) return (P.fac[of.slice(3)] || { w: 0 }).w;
    if (of.startsWith('p:')) return P.prog[of.slice(2)] || 0;
    return 0;
  }
  const level = a => a.tiers ? a.tiers.filter((n, i) => P.ach[a.id + '#' + (i + 1)]).length : (P.ach[a.id] ? 1 : 0);
  const fresh = [];
  function give(id) {
    const base = id.split('#')[0];
    if (P.ach[id] || !byId[base]) return;
    P.ach[id] = Date.now(); fresh.push(id);
  }
  function checkGoals() {
    for (const a of A) {
      if (a.later) continue;
      if (a.tiers) { const v = value(a.of); a.tiers.forEach((n, i) => { if (v >= n) give(a.id + '#' + (i + 1)); }); }
      else if (a.goal && value(a.of) >= a.goal) give(a.id);
    }
  }
  const title = id => { const [b, l] = id.split('#'), a = byId[b]; return l ? `${a.name} ${ROMAN[l - 1]}` : a.name; };
  function announce() {
    if (!fresh.length) return;
    save();
    const list = fresh.splice(0);
    list.forEach((id, i) => setTimeout(() => {
      const a = byId[id.split('#')[0]], l = id.split('#')[1];
      const what = a.tiers ? `${a.desc}: ${a.tiers[l - 1]}` : a.desc;
      if (FC.UI && FC.UI.toast) FC.UI.toast(`Достижение: «${title(id)}» — ${what}` + (/^bot_/.test(id) ? ' · открыта перекраска фигур (Профиль → Скины)' : ''), '🏆');
    }, 600 + i * 2600));
  }

  /* ---------- партия ---------- */
  let cur = null;      // { G, mode, me, aiLevel, unlock, lost, maxDef, n, revive, rollback, ids, opp }
  const mat = (G, o) => G.pieces(o).reduce((s, e) => { const d = G.def(e.p); return s + (d.royal ? 0 : (FC.VALUE[d.cls] || 0)); }, 0);
  const idsOf = (G, o) => new Set(G.pieces(o).map(e => e.p.id));
  const bumpP = (k, d) => { P.prog[k] = (P.prog[k] || 0) + (d || 1); };

  function begin(G, info) {
    cur = null;
    if (!G || !info || info.me == null || !/^(ai|online|ranked|tutor)$/.test(info.mode)) return;
    cur = Object.assign({ G, lost: 0, maxDef: 0, n: {}, revive: false, rollback: false, ids: idsOf(G, info.me), opp: idsOf(G, 1 - info.me) }, info);
    const opp = G.players[1 - info.me];
    if (opp.faction === 'glitchlings') give('glitch_meet');
    if (opp.faction === 'gallars' && opp.kingName === 'Олег') give('oleg');
    if (G.players[0].faction === 'demons' && G.players[1].faction === 'demons') give('mirror_demons');
    announce();
  }
  function step(G, mover, pend, ab) {
    if (!cur || cur.G !== G) return;
    const me = cur.me;
    // свои потери, взятые фигуры соперника, отставание по материалу
    const now = idsOf(G, me), opp = idsOf(G, 1 - me);
    for (const id of cur.ids) if (!now.has(id)) cur.lost++;
    if (mover === me) { let k = 0; for (const id of cur.opp) if (!opp.has(id)) k++; if (k) bumpP('caps', k); }
    cur.ids = now; cur.opp = opp;
    cur.maxDef = Math.max(cur.maxDef, mat(G, 1 - me) - mat(G, me));
    if (mover !== me || !pend) { checkGoals(); announce(); return; }
    const f = G.players[me].faction, L = pend.label || '', n = cur.n, inc = k => (n[k] = (n[k] || 0) + 1);
    if (f === 'humans' && pend.kind === 'summon' && /Призвать Пешку/.test(L)) { bumpP('pawn'); if (inc('pawn') >= 16) give('f_humans'); }
    if (f === 'orcs' && /^Цепочка взятий/.test(L)) bumpP('chain');
    if (f === 'demons' && pend.stolen) bumpP('stolen');
    if (f === 'undead' && pend.kind === 'summon' && /Скелет/.test(L)) { bumpP('skel'); if (inc('skel') >= 5) give('f_undead'); }
    if (f === 'dwarves' && pend.kind === 'summon') bumpP('mech');
    if (f === 'elves' && pend.kind === 'ranged' && pend.target) { bumpP('shot'); if (inc('ranged') >= 5) give('f_elves'); }
    if (f === 'chthon' && ab && ab.key === 'devour') { bumpP('devour'); if (inc('devour') >= 3) give('f_chthon'); }
    if (f === 'angels' && pend.kind === 'revive') { bumpP('res'); cur.revive = true; }
    if (f === 'fishfolk' && ab && ab.key === 'illusion') { bumpP('illu'); if (inc('illusion') >= 3) give('f_fishfolk'); }
    if (f === 'gallars' && /^Телепортация/.test(L)) bumpP('tele');
    if (f === 'demons' && ab && ab.key === 'revive') cur.revive = true;
    if (f === 'gallars' && ab && ab.key === 'rollback') cur.rollback = true;
    if (f === 'dwarves' && G.pieces(me).some(e => e.p.type === 'great_mech')) give('f_dwarves');
    checkGoals(); announce();
  }
  function finish(G) {
    if (!cur || cur.G !== G || cur.done || G.winner == null) return;
    cur.done = true;
    const me = cur.me, w = G.winner, f = G.players[me].faction, of = G.players[1 - me].faction;
    const res = w === -1 ? 'd' : w === me ? 'w' : 'l';
    const mode = cur.mode === 'tutor' ? 'ai' : cur.mode;
    const bump = (o, k) => { o[k] = o[k] || { g: 0, w: 0, l: 0, d: 0 }; o[k].g++; o[k][res]++; };
    bump(P.modes, mode); bump(P.fac, f);
    P.games++;
    if (res === 'w') { P.wins++; P.streak++; P.best = Math.max(P.best, P.streak); P.won[f] = 1; P.beat[of] = 1; }
    else if (res === 'l') P.streak = 0;
    const moves = Math.ceil(G.history.length / 2);
    P.hist.unshift({ t: Date.now(), mode: cur.mode, f, of, res, moves, lvl: cur.mode === 'tutor' ? String(cur.aiLevel) : undefined,
      why: String(G.winReason || '').replace(/<[^>]+>/g, '').slice(0, 80) });
    P.hist.length = Math.min(P.hist.length, 20);
    give('first_game');
    if (cur.mode === 'online') give('online');
    if (res === 'w') {
      give('first_win');
      if (moves < 20) give('blitz');
      if (cur.lost <= 2) give('flawless');
      if (cur.maxDef >= 10) give('comeback');
      if (cur.mode === 'ai' && String(cur.aiLevel) === '5') give('master');
      if (f === 'demons' && cur.revive) give('f_demons');
      if (f === 'angels' && cur.revive) give('f_angels');
      if (f === 'gallars' && cur.rollback) give('f_gallars');
      if (of === 'glitchlings') give('glitch_win');
      // обучение с ботом: уровень бота 1 / 3 / 5 → «Ученик» I / II / III; на 3+ ходах — перекраска фигур фракции бота
      if (cur.mode === 'tutor') {
        const lv = { 1: 1, 3: 2, 5: 3 }[String(cur.aiLevel)] || 0;
        P.prog.tutor = Math.max(P.prog.tutor || 0, lv);
        if (lv >= 2 && FAC10.includes(of)) give('bot_' + of);
      }
    }
    if (opened().length > 1) give('new_blood');
    checkGoals(); save(); announce();
  }
  // открытие фракции (бой или кнопка) — проверить «Новую кровь» и «Все знамёна»
  function sync() { if (opened().length > 1) give('new_blood'); checkGoals(); announce(); }

  /* ---------- скины ---------- */
  const Skins = {
    PALETTE, BOARDS,
    owned: f => !!P.ach['bot_' + f],
    board: () => P.skin.board || 'auto',
    recolor: f => (P.skin.recolor[f] && P.ach['bot_' + f] && PALETTE[f]) || null,
    setBoard(b) { P.skin.board = b; save(); },
    setRecolor(f, on) { P.skin.recolor[f] = !!on; save(); }
  };

  /* ---------- окно ---------- */
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const pct = (w, g) => g ? Math.round(w * 100 / g) + '%' : '—';
  let root = null, tab = 'over';
  function open(t) {
    sync();
    if (!root) {
      root = document.createElement('div'); root.id = 'profile'; root.className = 'pf-back';
      root.addEventListener('click', e => { if (e.target === root) close(); });
      document.body.appendChild(root);
    }
    if (t) tab = t;
    root.classList.remove('hidden');
    draw();
  }
  function close() { if (root) root.classList.add('hidden'); }
  function achCard(a) {
    if (a.tiers) {
      const lv = level(a), max = a.tiers.length, v = value(a.of), next = a.tiers[lv];
      const dots = a.tiers.map((n, i) => `<i class="${i < lv ? 'on' : ''}" title="${ROMAN[i]}: ${n}"></i>`).join('');
      return `<div class="pf-ach${lv ? ' got' : ''}${lv === max ? ' full' : ''}">
        <span class="pf-ico">${lv ? '🏅' : '🔒'}</span>
        <div><b>${esc(a.name)}${lv ? ' ' + ROMAN[lv - 1] : ''}</b><small>${esc(a.desc)}: ${lv === max ? `${a.tiers[max - 1]} — все уровни` : `${Math.min(v, next)} / ${next}${lv ? '' : ' (уровень I)'}`}</small><span class="pf-dots">${dots}</span></div>
        ${lv ? `<button class="pf-star" data-id="${a.id + '#' + lv}" title="На витрину профиля">${P.show.some(s => s.split('#')[0] === a.id) ? '★' : '☆'}</button>` : ''}</div>`;
    }
    const have = !!P.ach[a.id], hid = a.hidden && !have, pr = a.goal ? Math.min(value(a.of), a.goal) : null;
    return `<div class="pf-ach${have ? ' got' : ''}${a.later && !have ? ' later' : ''}">
      <span class="pf-ico">${have ? '🏆' : hid ? '❔' : '🔒'}</span>
      <div><b>${hid ? '???' : esc(a.name)}</b><small>${hid ? 'Скрытое достижение' : esc(a.desc)}${a.later && !have ? ' · появится позже' : ''}${pr != null && !have ? ` · ${pr}/${a.goal}` : ''}${have ? ' · ' + new Date(P.ach[a.id]).toLocaleDateString('ru-RU') : ''}</small></div>
      ${have ? `<button class="pf-star" data-id="${a.id}" title="На витрину профиля">${P.show.includes(a.id) ? '★' : '☆'}</button>` : ''}</div>`;
  }
  function draw() {
    const total = A.reduce((s, a) => s + (a.tiers ? a.tiers.length : 1), 0), got = Object.keys(P.ach).filter(k => byId[k.split('#')[0]]).length;
    const tabs = [['over', 'Обзор'], ['fac', 'Фракции'], ['ach', `Достижения ${got}/${total}`], ['skins', 'Скины'], ['hist', 'История']];
    const showcase = P.show.filter(id => P.ach[id]).map(id => `<span class="pf-badge">${id.includes('#') ? '🏅' : '🏆'} ${esc(title(id))}</span>`).join('') || '<small>Выберите до 3 достижений звёздочкой ☆ во вкладке «Достижения»</small>';
    let body = '';
    if (tab === 'over') {
      const row = k => { const m = P.modes[k] || { g: 0, w: 0, l: 0, d: 0 }; return `<tr><td>${MODE[k]}</td><td>${m.g}</td><td>${m.w}</td><td>${m.l}</td><td>${m.d}</td><td>${pct(m.w, m.g)}</td></tr>`; };
      const all = Object.values(P.modes).reduce((s, m) => ({ g: s.g + m.g, w: s.w + m.w, l: s.l + m.l, d: s.d + m.d }), { g: 0, w: 0, l: 0, d: 0 });
      const fav = Object.entries(P.fac).sort((a, b) => b[1].g - a[1].g)[0];
      body = `<div class="pf-cards">
          <div class="pf-card"><b>${all.g}</b><small>партий</small></div><div class="pf-card"><b>${pct(all.w, all.g)}</b><small>побед</small></div>
          <div class="pf-card"><b>${P.streak}</b><small>серия побед (лучшая ${P.best})</small></div>
          <div class="pf-card"><b>${fav ? esc(FNAME(fav[0])) : '—'}</b><small>любимая фракция</small></div></div>
        <table class="pf-tab"><tr><th>Режим</th><th>Партий</th><th>Победы</th><th>Поражения</th><th>Ничьи</th><th>% побед</th></tr>${['ai', 'online', 'ranked'].map(row).join('')}</table>
        <p class="pf-note">Рейтинг и звание: появятся вместе с рейтинговой игрой. Кошелёк (🪙 Золото · 👑 Власть · ♟ Пешки) — вместе с магазином.<br>
        Игра вдвоём на одном устройстве в профиле не учитывается.</p>`;
    } else if (tab === 'fac') {
      const op = opened();
      body = `<div class="pf-facs">${IDS().map(f => { const F = FC.FACTIONS[f], s = P.fac[f] || { g: 0, w: 0 }; const on = op.includes(f);
        const cmd = byId['cmd_' + f], lv = cmd ? level(cmd) : 0;
        return `<div class="pf-fac${on ? '' : ' off'}" style="--fc:${F.color}"><b>${on ? '' : '🔒 '}${esc(F.name)}</b><span>${s.g} партий · ${pct(s.w, s.g)} побед</span>
          <small>${lv ? 'Полководец ' + ROMAN[lv - 1] : 'Полководец — с 5 побед'}${P.ach['bot_' + f] ? ' · 🎨 перекраска открыта' : ''}</small></div>`; }).join('')}</div>`;
    } else if (tab === 'ach') {
      body = Object.keys(SEC).map(sec => `<h3>${SEC[sec]}</h3><div class="pf-achs">${A.filter(a => a.sec === sec).map(achCard).join('')}</div>`).join('');
    } else if (tab === 'skins') {
      const b = Skins.board();
      body = `<h3>Доска</h3><p class="pf-note">Ваша половина доски. Новые доски будут в магазине.</p>
        <div class="pf-skins">${BOARDS.map(([k, n, d]) => `<label class="pf-skin${b === k ? ' on' : ''}"><input type="radio" name="pfBoard" value="${k}" ${b === k ? 'checked' : ''}><b>${n}</b><small>${d}</small></label>`).join('')}</div>
        <h3>Перекраска фигур</h3><p class="pf-note">Открывается победой над ботом этой фракции в «Обучении с ботом» на уровне Средний или Сложный. Перекрашиваются фигуры ваших сторон (в 3D).</p>
        <div class="pf-skins">${FAC10.map(f => { const pl = PALETTE[f], own = Skins.owned(f), on = own && P.skin.recolor[f];
          return `<label class="pf-skin${on ? ' on' : ''}${own ? '' : ' locked'}"><input type="checkbox" data-f="${f}" ${on ? 'checked' : ''} ${own ? '' : 'disabled'}>
            <b>${own ? '' : '🔒 '}${esc(FNAME(f))}</b><span class="pf-sw">${pl.colors.map(c => `<i style="background:${c}"></i>`).join('')}</span>
            <small>${esc(pl.name)}${own ? '' : ' · победите бота «' + esc(FNAME(f)) + '» (3+ хода)'}</small></label>`; }).join('')}</div>
        <p class="pf-note">Скины меняются со следующей партии.</p>`;
    } else {
      const RES = { w: 'Победа', l: 'Поражение', d: 'Ничья' }, LV = { 1: 'лёгкий', 3: 'средний', 5: 'сложный' };
      body = P.hist.length ? `<table class="pf-tab"><tr><th>Когда</th><th>Режим</th><th>Вы</th><th>Соперник</th><th>Итог</th><th>Ходов</th></tr>${P.hist.map(h =>
        `<tr class="r-${h.res}"><td>${new Date(h.t).toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}</td><td>${MODE[h.mode === 'tutor' ? 'ai' : h.mode]}${h.mode === 'tutor' ? ` (обучение${LV[h.lvl] ? ', ' + LV[h.lvl] : ''})` : ''}</td>
        <td>${esc(FNAME(h.f))}</td><td>${esc(FNAME(h.of))}</td><td title="${esc(h.why)}">${RES[h.res]}</td><td>${h.moves}</td></tr>`).join('')}</table>`
        : '<p class="pf-note">Партий пока нет.</p>';
    }
    root.innerHTML = `<div class="pf-box">
      <div class="pf-head"><div class="pf-ava">👤</div><div class="pf-who"><input class="pf-nick" maxlength="20" value="${esc(P.nick)}" title="Ник — нажмите, чтобы изменить">
        <small>в игре с ${new Date(P.created).toLocaleDateString('ru-RU')} · профиль на этом устройстве</small><div class="pf-show">${showcase}</div></div>
        <button class="pf-x" aria-label="Закрыть">✕</button></div>
      <div class="pf-tabs">${tabs.map(([k, n]) => `<button data-t="${k}" class="${k === tab ? 'on' : ''}">${n}</button>`).join('')}</div>
      <div class="pf-body">${body}</div></div>`;
    root.querySelector('.pf-x').onclick = close;
    root.querySelector('.pf-nick').onchange = e => { P.nick = e.target.value.trim().slice(0, 20) || 'Игрок'; save(); };
    for (const b of root.querySelectorAll('.pf-tabs button')) b.onclick = () => { tab = b.dataset.t; draw(); };
    for (const b of root.querySelectorAll('.pf-star')) b.onclick = () => {
      const id = b.dataset.id, base = id.split('#')[0], i = P.show.findIndex(s => s.split('#')[0] === base);
      if (i >= 0) P.show.splice(i, 1); else { P.show.push(id); if (P.show.length > 3) P.show.shift(); }
      save(); draw();
    };
    for (const r of root.querySelectorAll('input[name=pfBoard]')) r.onchange = () => { Skins.setBoard(r.value); draw(); };
    for (const c of root.querySelectorAll('input[data-f]')) c.onchange = () => { Skins.setRecolor(c.dataset.f, c.checked); draw(); };
  }
  window.addEventListener('DOMContentLoaded', () => {
    for (const id of ['profileBtn', 'profileMi']) { const b = document.getElementById(id); if (b) b.addEventListener('click', e => { e.stopPropagation(); const m = document.getElementById('menu'); if (m) m.classList.add('hidden'); open(); }); }
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && root && !root.classList.contains('hidden')) close(); });

  FC.Skins = Skins;
  FC.Profile = { begin, step, finish, sync, open, close, ACH: A, get data() { return P; }, reset() { P = blank(); save(); } };
})(window.FC);
