'use strict';
/* FRACTION CHESS — интерфейс */
(function (FC) {
  const $ = id => document.getElementById(id);
  let G = null, sel = null, ctx = null, ai = [false, false], busy = false, specialHint = 0;
  let net = null;          // сетевая партия: { side } — сторона этого устройства; ходы соперника приходят через FC.Net
  let tutorMode = false;   // режим обучения: бот (Чёрные) объясняет свои ходы в окне наставника
  let threatCache = { key: '', val: [false, false] };

  const ASSUMPTIONS = [
    'Шах: лидер (Король, Шаман, Филактерий) не может ходить под удар, и нельзя оставлять его под ударом. Мат — поражение. Пат (у соперника нет ни одного допустимого хода, но шаха нет) — поражение того, кто его поставил: ставить пат нельзя.',
    'Ничья: если одна и та же позиция повторилась 3 раза, или прошло 50 ходов каждой стороны без единого взятия (превращение Личем тоже считается взятием). Счётчики появляются вверху, когда ничья близко.',
    'У Демонов нет шаха и мата: Призыватель и Король демонов могут стоять и ходить под удар. Демоны проигрывают, только когда мертвы и Призыватель, и Король демонов (или Король пал, а Призывателю некого принести в жертву). Если Призыватель погиб, а Король жив — игра продолжается.',
    'Импы появляются у ближайшего Обелиска, только когда вражескую фигуру берёт Демон-страж, Демон-пожиратель или Обелиск.',
    'Нежить: на доске не больше 12 Скелетов — при попытке призвать больше вверху появится предупреждение.',
    'После гибели Короля демонов следующий ход Демонов уходит на жертвоприношение (2-е нажатие на Призывателя). Нет жертвы — поражение.',
    'У каждой фигуры Демонов свой похищенный ход (🎭 на фигуре).',
    'Орки бьют как в шашках: перепрыгивают врага на свободную клетку сразу за ним и могут прыгнуть ещё раз — не больше 2 взятий подряд (по желанию). Вторую фигуру — только прыжком; вторым прыжком можно бить и вражеского лидера — это шах и мат. Если первого врага перепрыгнуть нельзя (за ним занято или край доски) — его бьют как в обычных шахматах. Гоблин бьёт только прямо вперёд, Шаман — соседей, Орк-воин — по прямой до 7 клеток, Вождь — как ферзь, Гоблин-плут — по диагонали и за ход может перепрыгнуть одну свою фигуру. 2-е нажатие Вождя и Орка-воина — «Двойное взятие»: два врага вплотную друг за другом по линии хода. Всадник ходит как конь плюс «3 вперёд + 1 вбок» и бьёт как конь.',
    'Перезарядка дальней атаки: после выстрела следующий свой ход без дальней атаки.',
    'Пешка, оказавшаяся на дальнем краю доски любым способом (своим ходом, сдвигом линии, рокировкой, притягиванием, появившись там), сразу превращается.',
    'Проклятие Пожирателя душ держится до конца следующего хода Нежити.',
    'Ходы можно отматывать назад и вперёд без ограничений: «↶ Ход назад» (Ctrl+Z) и «↷ Ход вперёд» (Ctrl+Y). Новый ход после отмены стирает отменённые.',
    'Выбрать можно только фигуры стороны, чья сейчас очередь.',
    'Полный разбор — в файле ANALYSIS.md.'
  ];

  function init() {
    for (const i of [0, 1]) {
      const s = $('f' + i);
      for (const id in FC.FACTIONS) { const o = document.createElement('option'); o.value = id; o.textContent = FC.FACTIONS[id].name; s.appendChild(o); }
      s.value = Object.keys(FC.FACTIONS)[i === 0 ? 0 : 1];
      s.onchange = () => descFaction(i);
      descFaction(i);
    }
    refreshLocks();
    $('startBtn').onclick = () => { tutorMode = false; gameAI = null; unlockTarget = null; startGame(); };
    if ($('unlockBtn')) $('unlockBtn').onclick = unlockMenu;
    if ($('openAllBtn')) $('openAllBtn').onclick = unlockAll;
    if ($('onlineBtn')) $('onlineBtn').onclick = () => onlineMenu();
    if ($('rankedBtn')) $('rankedBtn').onclick = () => rankedMenu();
    rkLoadProfile();
    { const m = /[?&]room=([A-Za-z0-9]+)/.exec(location.search); if (m) setTimeout(() => onlineMenu(m[1]), 0); }   // ссылка-приглашение
    if ($('tutorBtn')) $('tutorBtn').onclick = () => { tutorMode = true; gameAI = SET.tutorLevel || '1'; unlockTarget = null; $('ai0').checked = false; $('ai1').checked = true; startGame(); };
    if ($('tutorHead')) $('tutorHead').onclick = () => {
      const t = $('tutor'); t.classList.toggle('min'); t.classList.remove('unread');
      $('tutorMin').textContent = t.classList.contains('min') ? '+' : '–';
      $('tutorLog').scrollTop = $('tutorLog').scrollHeight;
    };
    $('newGame').onclick = () => { closeMenu(); modal(rk && rk.row && rk.row.status === 'active'
      ? '<h2>Выйти из рейтинговой партии?</h2><p>Партия продолжится без вас: если не вернуться (кнопка «Рейтинговая игра»), через 1–2 минуты засчитается поражение. Лучше сдаться — кнопка 🏳 над доской.</p>'
      : 'Начать новую игру?', [{ label: 'Да', fn: toSetup }, { label: 'Отмена' }]); };
    $('rulesBtn').onclick = () => { closeMenu(); modal('<b>Правила прототипа</b><ul>' + ASSUMPTIONS.map(a => `<li>${a}</li>`).join('') + '</ul>', [{ label: 'Понятно' }]); };
    $('undoBtn').onclick = undo;
    $('redoBtn').onclick = redo;
    for (const b of document.querySelectorAll('.cardsBtn')) b.onclick = () => { closeMenu(); openCards(); };
    $('cardsClose').onclick = () => $('cards').classList.add('hidden');
    initHud();
    document.addEventListener('keydown', e => {
      if (e.key === 'Escape') { $('cards').classList.add('hidden'); closeMenu(); closeSettings(); setPanel(false); }
      const k = e.key.toLowerCase();
      if (e.ctrlKey && (k === 'y' || k === 'н' || (e.shiftKey && (k === 'z' || k === 'я')))) { e.preventDefault(); redo(); }
      else if (e.ctrlKey && (k === 'z' || k === 'я')) { e.preventDefault(); undo(); }
    });
    bindView();
    const b = $('board');
    if (b) {   // доска из клеток (2D); в 3D-режиме WebGL-страницы ввод идёт из js/gl/board3d.js
      b.addEventListener('click', e => { const c = e.target.closest('.cell'); if (c) onCell(+c.dataset.x, +c.dataset.y); });
      b.addEventListener('mousemove', onHover);
      b.addEventListener('mouseleave', () => $('tip').classList.add('hidden'));
      b.addEventListener('contextmenu', e => { e.preventDefault(); sel = null; ctx = null; render(); });
    }
    if ($('legend')) renderLegend();
  }

  /* ---------- HUD WebGL-страницы: меню, журнал, карточка фигуры, предупреждения ---------- */
  const store = { get: k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { } } };
  let swallowUntil = 0;
  function closeMenu() { if ($('menu')) { $('menu').classList.add('hidden'); $('menuBtn').classList.remove('open'); } }
  function setPanel(open) {
    if (!$('piecePanel')) return;
    $('piecePanel').classList.toggle('hidden', !open);
    $('pieceBtn').classList.toggle('open', !!open);
  }
  /* ---------- настройки (хранятся в localStorage как fc.set; читает и js/gl/board3d.js) ---------- */
  const SET_DEF = { mm: true, mmOp: 85, mmSize: 'm', hist: true, histOp: 85, tips: true, view: 'iso', train: false, trThreat: true, trDef: false,
    animSpeed: '1', aiDepth: '5', aiPause: '700', lineConfirm: true, aiV: 2, talk: true, tutorLevel: '1', allOpen: false, sfx: true, sfxVol: 70, music: true, musicVol: 40,
    board2d: '' };                                        // '' — 3D-поле, '1' — плоская 2D-доска (на WebGL-странице)
  const SET = FC.SET = Object.assign({}, SET_DEF, (() => { try { return JSON.parse(store.get('fc.set') || '{}'); } catch (e) { return {}; } })());
  function saveSet() { store.set('fc.set', JSON.stringify(SET)); }

  /* ---------- уровень компьютера на одну партию (обучение, бой за открытие фракции) ----------
     '1' — думает на 1 ход вперёд, '3' — на 3 полухода, '5' — на 5 и глубже (пока хватает времени),
     'dumb' — «Новичок»: думает на 1 ход вперёд, но часто не замечает опасности для своих фигур (слабее уровня '1').
     null — уровень из настроек («Сила компьютера»). */
  let gameAI = null, botMoves = 0;
  const AI_NAME = { dumb: 'Новичок: думает на 1 ход вперёд, но часто не замечает, что его фигура встаёт под удар', '1': 'Лёгкий: думает на 1 ход вперёд', '3': 'Средний: думает на 3 хода вперёд', '5': 'Сложный: думает на 5 ходов вперёд' };
  function aiPick(G) {
    if (gameAI === 'dumb') {
      // «Новичок»: думает на 1 ход вперёд (берёт, атакует, ставит шах, развивает фигуры),
      // но примерно в 2 случаях из 3 не замечает, что его фигура встаёт под удар или остаётся без защиты
      botMoves++;
      if (Math.random() < 0.65) return Promise.resolve(FC.AI.chooseCareless(G, G.turn));
      FC.AI.depth = 1;
    } else FC.AI.depth = +(gameAI || SET.aiDepth);
    return FC.AI.chooseAsync(G, G.turn);
  }

  /* ---------- открытие фракций: чтобы играть за фракцию, её нужно победить ----------
     Сначала открыты только Люди. Бой за открытие: вы (белые, своей открытой фракцией) против закрытой фракции (компьютер). */
  const START_OPEN = ['humans'];
  const UNLOCK_AI = { elves: 'dumb', orcs: 'dumb', demons: 'dumb', undead: '1', dwarves: '1', chthon: '1', angels: '1', fishfolk: '1', gallars: '1' };
  let opened = (() => { try { return JSON.parse(store.get('fc.open') || 'null'); } catch (e) { return null; } })() || START_OPEN.slice();
  let unlockTarget = null, forceFac = null;
  const isDev = f => !!(FC.FACTIONS[f] && FC.FACTIONS[f].dev);      // фракция только для разработки (папка dev/, в сборки не попадает)
  const isOpen = f => isDev(f) || !!SET.allOpen || opened.includes(f);
  function unlockFaction(f) {
    if (!opened.includes(f)) { opened.push(f); store.set('fc.open', JSON.stringify(opened)); }
    refreshLocks();
    if (FC.Profile) FC.Profile.sync();
  }
  // открыть все фракции сразу (без боёв за открытие)
  function unlockAll() {
    for (const f of Object.keys(FC.FACTIONS)) if (!opened.includes(f)) opened.push(f);
    store.set('fc.open', JSON.stringify(opened));
    refreshLocks();
  }
  // закрытые фракции в списках выбора — с замком и недоступны
  function refreshLocks() {
    if ($('openAllBtn')) $('openAllBtn').style.display = Object.keys(FC.FACTIONS).every(isOpen) ? 'none' : '';
    for (const i of [0, 1]) {
      const s = $('f' + i); if (!s || !s.options.length) continue;
      for (const o of s.options) { const op = isOpen(o.value); o.disabled = !op; o.textContent = (op ? '' : '🔒 ') + FC.FACTIONS[o.value].name; }
      if (!isOpen(s.value)) { s.value = Object.keys(FC.FACTIONS).find(isOpen); descFaction(i); }
    }
  }
  function unlockMenu() {
    const ids = Object.keys(FC.FACTIONS).filter(f => !isDev(f)), me = isOpen($('f0').value) && !isDev($('f0').value) ? $('f0').value : START_OPEN[0];
    const rows = ids.map(f => `<div class="ul-row"><b style="color:${FC.FACTIONS[f].color}">${FC.FACTIONS[f].name}</b> — ${isOpen(f) ? '✅ открыта' : '🔒 ' + AI_NAME[UNLOCK_AI[f] || '1']}</div>`).join('');
    const locked = ids.filter(f => !isOpen(f));
    modal(`<h2>🔓 Открытие фракций</h2><p>Победите фракцию — и сможете играть за неё. Вы играете белыми за «${FC.FACTIONS[me].name}» (фракция Игрока 1 на экране выбора).</p>${rows}` +
      (locked.length ? '' : '<p><b>Все фракции открыты!</b></p>'),
      locked.map(f => ({ label: `⚔ Сразиться: ${FC.FACTIONS[f].name}`, fn: () => unlockBattle(f, me) }))
        .concat(locked.length ? [{ label: '🔓 Открыть все фракции', fn: () => { unlockAll(); unlockMenu(); } }] : [])
        .concat([{ label: 'Закрыть' }]));
  }
  function unlockBattle(f, me) {
    tutorMode = false; gameAI = UNLOCK_AI[f] || '1'; unlockTarget = f; forceFac = [me, f];
    $('ai0').checked = false; $('ai1').checked = true;
    startGame();
  }
  if (SET.aiV !== 2) { SET.aiDepth = '5'; SET.aiV = 2; saveSet(); }   // новый ИИ: по умолчанию — «Мастер»
  function applySet() {
    const tl = $('hudTL') && $('game');                     // размер карты нужен и меню/настройкам (они открываются справа от неё)
    if (tl) { tl.classList.remove('mm-s', 'mm-l'); if (SET.mmSize !== 'm') tl.classList.add('mm-' + SET.mmSize); }
    if ($('minimap')) { $('minimap').classList.toggle('hidden', !SET.mm); $('minimap').style.setProperty('--mmop', SET.mmOp / 100); }
    if ($('logDock')) { $('logDock').classList.toggle('hidden', !SET.hist); $('logDock').style.setProperty('--histop', SET.histOp / 100); }
    if (FC.AI) FC.AI.depth = +SET.aiDepth;
    refreshLocks();
    // все переключатели с одним ключом (в меню и в настройках) показывают одно и то же
    for (const el of document.querySelectorAll('[data-set]')) {
      const k = el.dataset.set, v = SET[k];
      if (el.type === 'checkbox') el.checked = !!v;
      else if (el.type === 'radio') el.checked = String(v) === el.value;
      else el.value = v;
    }
    for (const o of document.querySelectorAll('[data-out]')) o.textContent = SET[o.dataset.out] + '%';
    if (FC.Music) FC.Music.apply();
    applyView();
  }
  /* ---------- вид доски на WebGL-странице: 3D-поле или плоская 2D-доска (вся остальная игра — общая) ---------- */
  let tossing = false;                                    // монетку всегда бросают над 3D-полем
  const is2D = () => FC.VIEW === 'gl' && !!SET.board2d && !tossing;
  function applyView() {
    if (FC.VIEW !== 'gl') return;
    const on = is2D();
    document.body.classList.toggle('v2d', on);
    document.body.classList.toggle('pref2d', !!SET.board2d);
    if ($('v2dBtn')) $('v2dBtn').classList.toggle('on', !!SET.board2d);
    if (FC.GL && FC.GL.setActive) FC.GL.setActive(!on);
  }
  function setBoard2d(on) {
    if (!!SET.board2d === !!on) return;
    SET.board2d = on ? '1' : ''; saveSet(); applySet();
    if (G) render();
  }
  function bindView() {
    if (!$('v2dBtn')) return;
    $('v2dBtn').onclick = () => setBoard2d(!SET.board2d);
    // кнопки видов камеры возвращают 3D-поле (сам вид переключает js/gl/board3d.js)
    for (const b of document.querySelectorAll('#views [data-preset]')) b.addEventListener('click', () => setBoard2d(false), true);
    document.addEventListener('keydown', e => { if (!e.ctrlKey && !e.altKey && e.key === '4' && !/INPUT|SELECT|TEXTAREA/.test(e.target.tagName)) setBoard2d(!SET.board2d); });
  }
  function bindSet() {
    for (const el of document.querySelectorAll('[data-set]')) {
      const k = el.dataset.set;
      const on = () => {
        if (el.type === 'checkbox') SET[k] = el.checked;
        else if (el.type === 'radio') { if (!el.checked) return; SET[k] = el.value; }
        else SET[k] = el.type === 'range' ? +el.value : el.value;
        saveSet(); applySet();
        if (G) render();
      };
      el.addEventListener(el.type === 'range' ? 'input' : 'change', on);
    }
    applySet();
  }
  function openSettings(sec) {
    const s = $('settings'); if (!s) return;
    closeMenu(); setPanel(false);
    s.classList.remove('hidden'); $('setBtn').classList.add('open');
    if (sec) showSec(sec);
  }
  function closeSettings() { if ($('settings')) { $('settings').classList.add('hidden'); $('setBtn').classList.remove('open'); } }
  function showSec(sec) {
    for (const b of document.querySelectorAll('#setTabs button')) b.classList.toggle('on', b.dataset.sec === sec);
    for (const p of document.querySelectorAll('#setPane section')) p.hidden = p.dataset.sec !== sec;
    $('setPane').scrollTop = 0;
  }
  function initHud() {
    bindSet();
    // язык интерфейса (js/i18n.js): переключается сразу, без перезагрузки
    if ($('langSel') && FC.setLang) {
      $('langSel').value = FC.LANG;
      $('langSel').onchange = () => FC.setLang($('langSel').value);
      FC.onLang = () => { refreshLocks(); if (G) render(); };
    }
    if (!$('menuBtn')) return;
    $('menuBtn').onclick = e => {
      e.stopPropagation();
      const open = $('menu').classList.contains('hidden');
      closeSettings();
      $('menu').classList.toggle('hidden', !open); $('menuBtn').classList.toggle('open', open);
      if (open) setPanel(false);
    };
    if ($('setBtn')) {
      $('setBtn').onclick = e => { e.stopPropagation(); if ($('settings').classList.contains('hidden')) openSettings(); else closeSettings(); };
      $('setClose').onclick = closeSettings;
      for (const b of document.querySelectorAll('#setTabs button')) b.onclick = () => showSec(b.dataset.sec);
    }
    $('menu').addEventListener('click', e => e.stopPropagation());
    document.addEventListener('pointerdown', e => {          // нажатие мимо меню/настроек — закрыть их
      const menuOpen = !$('menu').classList.contains('hidden'), setOpen = $('settings') && !$('settings').classList.contains('hidden');
      if ((menuOpen || setOpen) && !e.target.closest('#menu, #menuBtn, #settings, #setBtn, #minimap')) {
        closeMenu(); closeSettings();
        swallowUntil = performance.now() + 600;          // это нажатие только закрывает окно, по доске не срабатывает
      }
    });
    $('logBtn').onclick = () => {
      closeMenu();
      modal('<b>Журнал событий</b><div class="fullLog">' + (G ? G.logs.slice().reverse().map(l => `<div>${l}</div>`).join('') : '') + '</div>', [{ label: 'Закрыть' }]);
    };
    if ($('minimap')) $('minimap').addEventListener('click', e => {
      const c = e.target.closest('.mc'); if (c) { closeMenu(); closeSettings(); onCell(+c.dataset.x, +c.dataset.y); }
    });
    $('pieceBtn').onclick = () => { closeMenu(); closeSettings(); setPanel($('piecePanel').classList.contains('hidden')); };
    $('pieceClose').onclick = () => setPanel(false);
    $('players').onclick = () => $('players').classList.toggle('expanded');
    // раздел «Анимации»: плитки, выбор хранится в localStorage (fc.anim.<ключ>), его читает js/gl/board3d.js
    const DEF = { priest: 'prayer', obelisk: 'sink' };
    $('animBtn').onclick = () => openSettings('anim');
    for (const box of document.querySelectorAll('.atiles')) {
      const key = box.dataset.key, cur = store.get('fc.anim.' + key) || DEF[key];
      for (const t of box.querySelectorAll('.atile')) {
        t.classList.toggle('on', t.dataset.val === cur);
        t.onclick = () => {
          store.set('fc.anim.' + key, t.dataset.val);
          for (const o of box.querySelectorAll('.atile')) o.classList.toggle('on', o === t);
        };
      }
    }
  }
  let toastTimer = 0;
  function toast(msg, icon) {
    const t = $('toast');
    if (!t) return;
    t.textContent = (icon == null ? '⚠' : icon) + ' ' + msg; t.classList.remove('hidden');
    t.style.animation = 'none'; void t.offsetWidth; t.style.animation = '';
    clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.add('hidden'), 5000);   // уведомление держится 5 секунд
  }
  const diaCache = {};
  const neonDiagram = type => diaCache[type] || (diaCache[type] = `<div class="neon">${diagram(type)}<div class="neon-cap">схема ходов</div></div>`);

  /* ---------- выбор фракции: окно с артом лидера фракции вместо простого списка ---------- */
  // арт: портрет говорящего персонажа фракции (js/characters.js); если его нет — значок короля
  function facArt(f) {
    const ch = FC.Chars, who = ch && ch.C[f] && ch.C[f].who;
    if (who && ch.PORTRAITS[who]) return { src: ch.PORTRAITS[who].src, who };
    const F = FC.FACTIONS[f], king = F.back.find(t => FC.PIECES[t].royal || FC.PIECES[t].cls === 'king');
    return { glyph: king ? FC.PIECES[king].glyph : '♚', who: king };
  }
  const artHtml = a => a.src ? `<img src="${a.src}" alt="" draggable="false">` : `<span class="fw-glyph">${a.glyph || '♚'}</span>`;
  function descFaction(i) {
    const id = $('f' + i).value, F = FC.FACTIONS[id], a = facArt(id);
    const types = [...new Set(F.back.concat(F.pawn))].map(t => FC.PIECES[t].name);
    const lead = a.who && FC.PIECES[a.who] ? FC.PIECES[a.who].name : '';
    const box = $('fd' + i);
    box.classList.add('fwin');
    box.style.borderColor = F.color; box.style.setProperty('--fc', F.color);
    const pc = box.closest('.pcard'); if (pc) { pc.style.setProperty('--fc', F.color); pc.classList.add('fac'); }
    const grid = box.closest('.setup-grid'); if (grid && $('f0') && $('f1')) grid.classList.toggle('same', $('f0').value === $('f1').value);
    box.innerHTML = `<div class="fw-art" title="Выбрать фракцию">${artHtml(a)}</div>
      <div class="fw-body"><div class="fw-name">${F.name}</div>${lead ? `<div class="fw-lead">${lead}</div>` : ''}
        <p>${F.desc}</p><p class="small">${types.join(' · ')}</p></div>
      <div class="fw-nav"><button class="fw-prev" title="Предыдущая фракция">‹</button><button class="fw-all">Все фракции</button><button class="fw-next" title="Следующая фракция">›</button></div>`;
    const step = d => {
      const ids = Object.keys(FC.FACTIONS).filter(f => isOpen(f) || f === id);
      const n = ids[(ids.indexOf(id) + d + ids.length) % ids.length];
      if (n !== id) { $('f' + i).value = n; descFaction(i); }
    };
    box.querySelector('.fw-prev').onclick = () => step(-1);
    box.querySelector('.fw-next').onclick = () => step(1);
    box.querySelector('.fw-all').onclick = box.querySelector('.fw-art').onclick = () => facPicker(i);
  }
  // окно со всеми фракциями: закрытые — с замком
  function facPicker(i) {
    let ov = $('facPicker');
    if (!ov) { ov = document.createElement('div'); ov.id = 'facPicker'; ov.className = 'overlay'; document.body.appendChild(ov); }
    const cur = $('f' + i).value;
    const cards = Object.keys(FC.FACTIONS).map(f => {
      const F = FC.FACTIONS[f], op = isOpen(f);
      return `<button class="fp-card${op ? '' : ' locked'}${f === cur ? ' cur' : ''}" data-f="${f}" style="--fc:${F.color}">
        <div class="fp-art">${artHtml(facArt(f))}</div><div class="fp-name">${F.name}</div>${op ? '' : '<div class="fp-lock">🔒 Закрыта</div>'}</button>`;
    }).join('');
    ov.innerHTML = `<div class="fp-box"><h2>${i ? 'Чёрные · Игрок 2' : 'Белые · Игрок 1'}: выберите фракцию</h2><div class="fp-grid">${cards}</div><button class="fp-close">Закрыть</button></div>`;
    ov.classList.remove('hidden');
    const close = () => ov.classList.add('hidden');
    ov.onclick = e => { if (e.target === ov) close(); };
    ov.querySelector('.fp-close').onclick = close;
    for (const b of ov.querySelectorAll('.fp-card')) b.onclick = () => {
      const f = b.dataset.f;
      if (!isOpen(f)) { toast('Эта фракция закрыта: победите её в «Открытии фракций» — или откройте все фракции сразу', '🔒'); return; }
      $('f' + i).value = f; descFaction(i); close();
    };
  }
  /* ---------- наставник (режим обучения) ---------- */
  const TUTOR_SIDE = 1;
  function tutorSay(html, cls) {
    const log = $('tutorLog'); if (!log || !tutorMode) return;
    const d = document.createElement('div');
    d.className = 'tmsg ' + (cls || 'bot');
    d.innerHTML = (G ? `<div class="tturn">ход ${G.turnNo}</div>` : '') + html;
    log.appendChild(d);
    while (log.children.length > 60) log.removeChild(log.firstChild);
    log.scrollTop = log.scrollHeight;
    if ($('tutor').classList.contains('min')) $('tutor').classList.add('unread');   // свёрнуто — мигаем значком
  }
  // возвращает Promise: в обучении партия начинается после вступительного диалога персонажей
  function tutorStart() {
    talkStart();
    const t = $('tutor');
    if (t) t.classList.toggle('hidden', !tutorMode);
    if (!tutorMode || !t) {
      if (talkOn) {                                         // персонажи представляются или говорят друг с другом
        const r = FC.React.intro(G);
        if (r.wait) { const game = G; busy = true; return r.done.then(() => { if (game === G) busy = false; }); }
      }
      return Promise.resolve();
    }
    $('tutorLog').innerHTML = '';
    const sp = FC.Tutor.speaker(G, TUTOR_SIDE);
    t.style.setProperty('--tc', sp.color);
    $('tutorAva').textContent = sp.glyph;
    $('tutorName').innerHTML = `${sp.name}<small>наставник · ${G.faction(TUTOR_SIDE).name} (Чёрные)</small>`;
    tutorSay(FC.Tutor.intro(G, TUTOR_SIDE), 'sys');
    if (!FC.Talk) return Promise.resolve();
    const game = G;
    busy = true;
    return FC.Talk.play('tutorial.intro', tutorCtx()).then(() => { if (game === G) busy = false; });
  }
  const tutorCtx = extra => Object.assign({ bot: G.players[TUTOR_SIDE].faction, me: G.players[1 - TUTOR_SIDE].faction }, extra || {});
  /* реакции персонажей (js/reactions.js): в любой партии — с компьютером, вдвоём за одним устройством, по сети
     (если не выключены в настройках; в обучении — всегда). Великий механизм говорит «42» в любой партии. */
  let talkOn = false;
  function talkStart() {
    if (!FC.React || !G) { talkOn = false; return; }
    const vsBot = !net && ai[0] !== ai[1];
    talkOn = !!FC.Talk && (tutorMode || SET.talk !== false);
    // против компьютера: человек слева, компьютер справа и говорит чуть чаще; по сети: своя сторона слева;
    // вдвоём за одним устройством (или компьютер против компьютера): Белые слева, Чёрные справа, поровну
    const other = tutorMode ? TUTOR_SIDE : net ? 1 - net.side : vsBot ? (ai[1] ? 1 : 0) : 1;
    const w = tutorMode || vsBot ? [0.4, 0.6] : [0.5, 0.5];
    FC.React.start(G, { talk: talkOn, sides: [true, true], place: other === 1 ? ['left', 'right'] : ['right', 'left'], weight: other === 1 ? w : [w[1], w[0]] });
    // профиль и достижения (js/profile.js): партии, где есть «я»; вдвоём на одном устройстве и компьютер против компьютера — не считаются
    if (FC.Profile) FC.Profile.begin(G, {
      mode: net ? (net.ranked ? 'ranked' : 'online') : tutorMode ? 'tutor' : vsBot ? 'ai' : 'local',
      me: net ? net.side : tutorMode ? 1 - TUTOR_SIDE : vsBot ? (ai[1] ? 0 : 1) : null,
      aiLevel: gameAI || SET.aiDepth, unlock: unlockTarget });
  }

  function toSetup() {
    const wasRanked = !!(net && net.ranked);
    rkStop();
    if (wasRanked) net = null;
    if (FC.Net) { if (net) FC.Net.send({ t: 'bye' }); setTimeout(() => { if (!net && !onlineRole) FC.Net.stop(); }, 300); }
    net = null; onlineRole = null; netQueue.length = 0;
    if (FC.Talk) FC.Talk.skip();
    gameAI = null; unlockTarget = null;
    if (FC.Music) FC.Music.phase('calm');
    G = null; busy = false; sel = null; ctx = null; closeMenu(); setPanel(false); if ($('tutor')) $('tutor').classList.add('hidden'); if ($('pieceBtn')) $('pieceBtn').classList.add('hidden'); $('game').classList.add('hidden'); $('setup').classList.remove('hidden'); }

  // online: { f0, f1, first, side } — сетевая партия (side — за какую сторону играет это устройство)
  function startGame(online) {
    net = online ? { side: online.side, ranked: online.ranked || null } : null;
    if (!online) FC.Net && FC.Net.stop();
    const ff = online ? [online.f0, online.f1] : forceFac || [$('f0').value, $('f1').value];
    forceFac = null; botMoves = 0;
    if (online) { gameAI = null; unlockTarget = null; }
    G = new FC.Game(ff[0], ff[1]);
    if (FC.Music) FC.Music.phase('calm');
    { const n = [0, 0]; for (const row of G.board) for (const p of row) if (p) n[p.owner]++; G._stat = { t0: Date.now(), n }; }
    // имя Короля Галларцев по сети — одно на оба устройства
    if (online && online.names && FC.gallarName) G.players.forEach((pl, i) => { if (pl.kingName) pl.kingName = FC.gallarName(online.names[i]); });
    ai = online ? [false, false] : [$('ai0').checked, $('ai1').checked];
    if (online) tutorMode = false;
    sel = null; ctx = null; busy = false;
    const first = online ? online.first : Math.random() < 0.5 ? 0 : 1;
    // 3D-поле: сначала открывается доска, и монетку подбрасывают прямо над ней
    if (FC.GL && FC.GL.coinToss) {
      closeMenu(); $('setup').classList.add('hidden'); $('game').classList.remove('hidden');
      G.turn = first; busy = true;
      const game = G;
      tossing = true; applyView();                        // в 2D-режиме на время броска показывается 3D-поле с монеткой
      render();
      if ($('banner')) $('banner').innerHTML = '🪙 Жеребьёвка: монетка в воздухе…';
      FC.GL.coinToss(first, () => {
        tossing = false; applyView();
        if (game !== G) return;                           // за это время начали новую партию
        busy = false;
        G.log(`Бросок монеты: первыми ходят ${FC.COLOR_NAME[first]}`);
        toast(`Выпало «${first ? 'Ч' : 'Б'}» — первыми ходят ${FC.COLOR_NAME[first]} (${G.faction(first).name})` +
          (net ? `. Вы играете за ${FC.COLOR_NAME[net.side]}${first === net.side ? ' — ваш ход' : ''}` : ''), '🪙');
        render();
        tutorStart().then(() => { if (game !== G) return; render(); maybeAI(); flushNet(); });
      });
      return;
    }
    const coin = $('coinEl');
    $('coin').classList.remove('hidden'); $('coinOk').classList.add('hidden'); $('coinText').innerHTML = 'Монета в воздухе…';
    coin.style.transition = 'none'; coin.style.transform = 'rotateY(0deg)';
    void coin.offsetWidth;
    coin.style.transition = 'transform 2.2s cubic-bezier(.2,.7,.2,1)';
    coin.style.transform = `rotateY(${1800 + (first ? 180 : 0)}deg)`;
    setTimeout(() => {
      $('coinText').innerHTML = `Выпало: <b>${first ? 'Ч' : 'Б'}</b> — первым ходят <b>${FC.COLOR_NAME[first]}</b> (${G.faction(first).name})`;
      $('coinOk').classList.remove('hidden');
    }, 2300);
    $('coinOk').onclick = () => {
      $('coin').classList.add('hidden'); $('setup').classList.add('hidden'); $('game').classList.remove('hidden');
      G.turn = first;
      G.log(`Бросок монеты: первыми ходят ${FC.COLOR_NAME[first]}`);
      const game = G;
      render();
      tutorStart().then(() => { if (game !== G) return; render(); maybeAI(); });
    };
  }

  /* ---------- ввод ---------- */
  // действие относится к клетке: основная клетка или одна из клеток выбранной линии (сдвиги Хтони)
  const onCellOf = (a, x, y) => (a.x === x && a.y === y) || !!(a.alt && a.alt.some(c => c[0] === x && c[1] === y));
  const cellsOf = a => [[a.x, a.y]].concat(a.alt || []);
  function select(x, y, mode) {
    const p = G.uiAt ? G.uiAt(x, y) : G.at(x, y);
    if (G.onSeen) G.onSeen(x, y);
    sel = { x, y, mode, own: G.canAct(p, G.turn) };
    specialHint = 0;
    if (sel.own) {
      ctx = G.legalActionsFor(x, y, mode);
      ctx.ghost = [];
      const warns = (ctx.warns || []).slice();
      if (mode === 'normal') {
        // особые действия видны и кликабельны уже при 1-м нажатии (тусклыми маркерами)
        const sp = G.legalActionsFor(x, y, 'special');
        // по 1-му нажатию — только ходы: выстрелы и сдвиги линий видны лишь по 2-му нажатию на фигуру
        ctx.ghost = sp.acts.filter(a => !a.line && a.kind !== 'ranged' && !a.noGhost);   // noGhost — только по 2-му нажатию
        specialHint = ctx.ghost.length;
        for (const w of (sp.warns || [])) if (!warns.includes(w)) warns.push(w);
      }
      if (warns.length) toast(warns[0]);
      if (tutorMode && mode === 'normal' && !ai[p.owner]) { const h = FC.Tutor.pieceHint(G, x, y); if (h) tutorSay(h, 'hint'); }
    } else {
      ctx = { acts: [], obstacles: [], notes: ['Сейчас ход соперника — ходы этой фигуры не показываются.'] };
    }
  }
  function onCell(x, y) {
    if (!G || G.winner != null || busy) return;
    if (linePrev) { clearPreview(); render(); return; }        // нажатие на доску во время предпросмотра — отмена
    const pend = G.nextPending();
    if (net && (pend ? pend.owner : G.turn) !== net.side) {      // сетевая партия: сейчас действует соперник
      if (G.at(x, y)) toast('Сейчас ход соперника — дождитесь его хода', '⏳');
      return;
    }
    if (pend) {
      if (ai[pend.owner]) return;
      if (pend.kind === 'cells') { const c = pend.cells.find(c => c.x === x && c.y === y); if (c) resolveLocal(pend, pend.cells.indexOf(c)); }
      return;
    }
    // сдвиг линий (ТХ'Зсал, Ксал'Таргон): нажатие на клетку выбирает её линии, дальше — джойстик справа
    const la = shiftActs();
    if (la) {
      if (x === sel.x && y === sel.y) { sel = null; ctx = null; shift = null; render(); return; }
      if (la.some(a => onCellOf(a, x, y))) { shift.cell = [x, y]; shift.dir = null; shift.dist = 0; render(); return; }
    }
    if (sel && ctx && sel.own && !ai[G.turn]) {
      const acts = ctx.acts.filter(a => onCellOf(a, x, y) && !(la && a.line));
      let ghost = (ctx.ghost || []).filter(a => onCellOf(a, x, y));
      // повторное нажатие на выбранную фигуру — это 2-е нажатие (способности), а не действие «на месте»
      // (иначе, например, «Погружение на месте» срабатывало сразу и до способностей Рыболюдов было не добраться)
      if (sel.mode === 'normal' && x === sel.x && y === sel.y) ghost = [];
      // если туда можно пойти обычным ходом, нырок туда — только через 2-е нажатие
      if (ghost.length && acts.length && sel.mode === 'normal') ghost = ghost.filter(a => !a.submerge);
      // 1-е нажатие: если фигура вообще может пойти на эту клетку (например, Король), клик — это ход,
      // а не призыв; призыв туда — только 2-м нажатием на фигуру
      if (ghost.length && sel.mode === 'normal' && G.actionsFor(sel.x, sel.y, 'normal').acts.some(a => a.x === x && a.y === y)) {
        ghost = ghost.filter(a => a.kind !== 'summon' && a.kind !== 'revive');
        if (!acts.length && !ghost.length) { toast('Туда ходить нельзя: поле под ударом. Чтобы призвать фигуру — нажмите на неё ещё раз.'); return; }
      }
      if (acts.length || ghost.length) { chooseAction(acts.concat(ghost)); return; }
    }
    const p = G.uiAt ? G.uiAt(x, y) : G.at(x, y);
    if (p && G.canAct(p, G.turn) && !ai[G.turn]) {
      // 1-е нажатие — выбрать (фигура приподнимается), 2-е — способности (если есть), 3-е — снять выбор
      const same = sel && sel.x === x && sel.y === y;
      if (!same) select(x, y, 'normal');
      else if (sel.mode === 'normal' && hasAbility(x, y)) {
        select(x, y, 'special');
        diveChoice();
        if (shiftActs()) toast('Нажмите на клетку — замерцают её линии, а справа появится джойстик сдвига', '🌀');
      }
      else { sel = null; ctx = null; }
    } else if (p) {
      return; // фигура стороны, чья очередь ещё не наступила, — ничего не выделяем
    } else { sel = null; ctx = null; }
    render();
  }
  // Рыболюди: по 2-му нажатию — выбор между способностью фигуры и нырком
  function diveChoice() {
    if (!ctx || !sel || !sel.own) return;
    const sub = ctx.acts.filter(a => a.submerge), oth = ctx.acts.filter(a => !a.submerge);
    if (!sub.length || !oth.length) return;
    const s0 = sel, name = oth[0].label.split(':')[0];
    const pick = list => () => { if (sel !== s0) return; ctx.acts = list; if (list === sub) ctx.zones = []; render(); };
    modal('Что сделать?', [{ label: '✨ ' + name, cls: 'k-special', fn: pick(oth) }, { label: '🌊 Нырок', cls: 'k-move', fn: pick(sub) },
      { label: 'Отмена', fn: () => { if (sel === s0) { sel = null; ctx = null; render(); } } }]);
  }
  // есть ли у фигуры способности по 2-му нажатию (даже если сейчас они недоступны — тогда покажем причину)
  function hasAbility(x, y) {
    const p = G.at(x, y); if (!p) return false;
    const d = G.def(p);
    if (d.special || p.stolen) return true;
    const sp = G.legalActionsFor(x, y, 'special');
    return !!(sp.acts.length || (sp.notes && sp.notes.length));
  }
  function chooseAction(acts) {
    // сдвиг линии (ТХ'Зсал): сначала показать стрелками на доске, куда сдвинется линия, потом подтвердить
    const go = a => a.dir && SET.lineConfirm ? previewLine(a) : tryExec(a);
    if (acts.length === 1) return go(acts[0]);
    modal('Выберите действие:', acts.map(a => ({ label: a.label, cls: 'k-' + a.kind, fn: () => go(a) })).concat([{ label: 'Отмена' }]));
  }
  let linePrev = null;
  function lineBar(a) {
    let el = document.getElementById('lineBar');
    if (!el) { el = document.createElement('div'); el.id = 'lineBar'; document.body.appendChild(el); }
    if (!a) { el.classList.add('hidden'); return; }
    el.innerHTML = `<span>${a.label}</span>`;
    const ok = document.createElement('button'); ok.textContent = '✔ Применить'; ok.className = 'k-special';
    const no = document.createElement('button'); no.textContent = '✖ Отмена';
    ok.onclick = () => { const x = linePrev; linePrev = null; lineBar(null); if (x) tryExec(x); };
    no.onclick = () => { linePrev = null; lineBar(null); render(); };
    el.append(ok, no);
    el.classList.remove('hidden');
  }
  let linePrevKey = null;
  const posKey = () => G ? [G.turnNo, G.turn, G.history.length, G.logs.length].join(':') : '';
  function previewLine(a) { linePrev = a; linePrevKey = { G, k: posKey() }; lineBar(a); render(); }
  function clearPreview() { if (linePrev) { linePrev = null; lineBar(null); } }
  /* ---------- сдвиг линий: мерцающее поле + джойстик «коробка передач» ---------- */
  // shift = { sel, cell, dir: 'dx,dy', dist, part } — живёт, пока выбрана та же фигура во 2-м режиме
  let shift = null;
  function shiftActs() {
    if (!G || !sel || sel.mode !== 'special' || !sel.own || !ctx || ai[G.turn] || G.nextPending()) { shift = null; return null; }
    const la = ctx.acts.filter(a => a.line && a.dir);
    if (!la.length) { shift = null; return null; }
    if (!shift || shift.sel !== sel || shift.G !== G) shift = { sel, G, cell: null, dir: null, dist: 0, part: true };
    return la;
  }
  // варианты для выбранной клетки: { 'dx,dy': { dir, dists: { 1: [acts], 2: [...] } } }
  function shiftOptions(la) {
    const o = {};
    if (!shift || !shift.cell) return o;
    for (const a of la) {
      if (!onCellOf(a, shift.cell[0], shift.cell[1])) continue;
      const k = a.dir.join(',');
      const e = o[k] = o[k] || { dir: a.dir, dists: {} };
      (e.dists[a.dist || 1] = e.dists[a.dist || 1] || []).push(a);
    }
    return o;
  }
  function shiftPick(la) {
    if (!shift || !shift.dir || !shift.dist) return null;
    const e = shiftOptions(la)[shift.dir]; if (!e) return null;
    const v = e.dists[shift.dist]; if (!v) return null;
    return v.find(a => a.part == null || a.part === shift.part) || v[0];
  }
  // поворот звезды джойстика под камеру: направление «вправо по доске» округляется до 45°
  function padRot() {
    if (!FC.GL || !FC.GL.screenAngle) return 0;
    const a = FC.GL.screenAngle(1, 0);
    return Math.round(a / (Math.PI / 4)) * (Math.PI / 4);
  }
  function renderPad() {
    let el = document.getElementById('shiftPad');
    const la = shiftActs();
    if (!la || !shift.cell) { if (el) el.classList.add('hidden'); return; }
    if (!el) {
      el = document.createElement('div'); el.id = 'shiftPad';
      ($('game') || document.body).appendChild(el);
    }
    el.classList.remove('hidden');
    const opts = shiftOptions(la), pick = shiftPick(la);
    const R = 110, rot = padRot();
    // кристаллы стоят в каменном кольце с рунами; при сдвиге больше чем на 1 клетку ближние — внутри круга
    let maxD = 1;
    for (const k in opts) maxD = Math.max(maxD, ...Object.keys(opts[k].dists).map(Number));
    const RING = 106, STEP = maxD > 1 ? (RING - 50) / (maxD - 1) : 0;   // кристалл наполовину за ободом (r = 106)
    const PAD = 20, W = R * 2 + PAD * 2;                                 // поле вокруг круга, куда выступают кристаллы
    // экранное положение кристалла: направление (dx, dy) доски, k-я дальность
    const pt = (dir, k) => {
      const ang = Math.atan2(dir[1], dir[0]) + rot, r = RING - (maxD - k) * STEP;
      return [R + Math.cos(ang) * r, R - Math.sin(ang) * r];
    };
    let dots = '';
    for (const k in opts) {
      for (const d of Object.keys(opts[k].dists).map(Number)) {
        const [px, py] = pt(opts[k].dir, d), on = shift.dir === k && shift.dist === d;
        // острые концы ромба — по радиусу: наружу от центра и к центру
        const deg = Math.atan2(py - R, px - R) * 180 / Math.PI + 90;
        dots += `<g class="dot${on ? ' on' : ''}" data-dir="${k}" data-dist="${d}" transform="translate(${px.toFixed(1)} ${py.toFixed(1)}) rotate(${deg.toFixed(1)})">
          <polygon class="cr-f" points="0,-20 11,0 0,20 -11,0"/>
          <polygon class="cr-b" points="0,-15 7.5,0 0,15 -7.5,0"/>
          <polygon class="cr-1" points="0,-15 -7.5,0 0,0"/><polygon class="cr-2" points="0,-15 7.5,0 0,0"/>
          <polygon class="cr-3" points="-7.5,0 0,15 0,0"/><polygon class="cr-4" points="7.5,0 0,15 0,0"/>
          <polygon class="cr-h" points="-1,-11 -4.5,-2 -2,-2"/></g>`;
      }
    }
    // руны по кольцу и светящиеся трещины в камне
    const RUNES = 'ᚠᚢᚦᚨᚱᚲᚷᚹᚺᚾᛁᛃᛇᛈᛉᛊᛏᛒᛖᛗᛚᛜᛞᛟ';
    // трещина идёт от обода внутрь: шаги вдоль радиуса со сдвигами вбок + короткая ветка
    const crack = (a, len) => {
      const t = a * Math.PI / 180, ux = Math.cos(t), uy = -Math.sin(t), vx = -uy, vy = ux;
      const P = (r, s) => `${(R + ux * r + vx * s).toFixed(1)},${(R + uy * r + vy * s).toFixed(1)}`;
      const off = [0, 2.5, -1.5, 3, -2.5, 1], pts = [];
      for (let i = 0; i < off.length; i++) pts.push(P(84 - i * len / (off.length - 1), off[i]));
      const bi = 2, br = 84 - bi * len / (off.length - 1);
      return `<polyline points="${pts.join(' ')}" class="crk"/><polyline points="${P(br, off[bi])} ${P(br - 5, off[bi] + 6)} ${P(br - 8, off[bi] + 8)}" class="crk"/>`;
    };
    const cracks = [[22, 26], [68, 18], [118, 24], [160, 16], [205, 28], [250, 18], [292, 24], [338, 20]].map(([a, l]) => crack(a, l)).join('');
    // сфера встаёт вплотную к выбранному кристаллу (не закрывая его)
    const KGAP = 43;
    const toward = ([x, y]) => { const dx = x - R, dy = y - R, l = Math.hypot(dx, dy) || 1; return [R + dx * (l - KGAP) / l, R + dy * (l - KGAP) / l]; };
    const [kx, ky] = pick ? toward(pt(pick.dir, shift.dist)) : [R, R];
    const parts = pick ? (opts[shift.dir].dists[shift.dist] || []).filter(a => a.part != null) : [];
    const p = G.at(sel.x, sel.y), nm = p ? G.name(p) : '';
    el.innerHTML = `<div class="sp-h">${nm}: клетка ${FC.sq(shift.cell[0], shift.cell[1])}</div>
      <svg viewBox="${-PAD} ${-PAD} ${W} ${W}" width="${W}" height="${W}">
        <defs><radialGradient id="knobG" cx="40%" cy="35%"><stop offset="0" stop-color="#f5f3ff"/><stop offset=".5" stop-color="#a78bfa"/><stop offset="1" stop-color="#5b21b6"/></radialGradient>
          <radialGradient id="plateG" cx="50%" cy="45%"><stop offset="0" stop-color="#2e2350"/><stop offset="1" stop-color="#171127"/></radialGradient>
          <path id="runeP" d="M ${R} ${R - 89} a 89 89 0 1 1 -0.01 0"/></defs>
        <circle cx="${R}" cy="${R}" r="82" fill="url(#plateG)"/>
        ${cracks}
        <circle cx="${R}" cy="${R}" r="94" class="ring"/>
        <circle cx="${R}" cy="${R}" r="94" class="seam"/>
        <circle cx="${R}" cy="${R}" r="106" class="rim"/><circle cx="${R}" cy="${R}" r="82" class="rim2"/>
        <text class="rune"><textPath href="#runeP" textLength="555" lengthAdjust="spacing">${RUNES}${RUNES.slice(0, 10)}</textPath></text>
        ${dots}
        <circle cx="${kx}" cy="${ky}" r="21" class="knob" fill="url(#knobG)"/>
      </svg>
      <div class="sp-t">Потяните сферу в желаемом направлении</div>
      ${parts.length > 1 ? `<div class="sp-part"><button data-part="1" class="${shift.part ? 'on' : ''}">ТХ'Зсал едет с линией</button><button data-part="0" class="${shift.part ? '' : 'on'}">ТХ'Зсал стоит</button></div>` : ''}
      <div class="sp-b"><button class="k-special" id="spOk"${pick ? '' : ' disabled'}>✔ Применить</button><button id="spNo">✖ Отмена</button></div>`;
    // нажатие на точку
    el.querySelectorAll('.dot').forEach(d => d.onclick = () => { shift.dir = d.dataset.dir; shift.dist = +d.dataset.dist; render(); });
    el.querySelectorAll('.sp-part button').forEach(b => b.onclick = () => { shift.part = b.dataset.part === '1'; render(); });
    $('spOk').onclick = () => { const a = shiftPick(shiftActs() || []); if (a) { shift = null; tryExec(a); } };
    $('spNo').onclick = () => { if (shift.dir) { shift.dir = null; shift.dist = 0; } else shift.cell = null; render(); };
    // перетаскивание кружка: он скользит по ближайшему пазу и защёлкивается на точке
    const svg = el.querySelector('svg'), knob = el.querySelector('.knob');
    const cand = [];
    for (const k in opts) for (const d of Object.keys(opts[k].dists).map(Number)) cand.push({ k, d, xy: pt(opts[k].dir, d) });
    let drag = false;
    const loc = e => { const r = svg.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width - PAD, (e.clientY - r.top) * W / r.height - PAD]; };
    const near = ([x, y]) => {
      if (Math.hypot(x - R, y - R) < 26) return null;
      let best = null, bd = 1e9;
      for (const c of cand) { const dd = Math.hypot(c.xy[0] - x, c.xy[1] - y); if (dd < bd) { bd = dd; best = c; } }
      return best;
    };
    svg.onpointerdown = e => {
      if (e.target.closest('.dot')) return;
      drag = true; svg.setPointerCapture(e.pointerId); e.preventDefault();
    };
    svg.onpointermove = e => {
      if (!drag) return;
      const [x, y] = loc(e), c = near([x, y]);
      // сфера следует за пальцем, но только по прямой к ближайшему кристаллу
      el.querySelectorAll('.dot').forEach(d => d.classList.toggle('on', !!c && d.dataset.dir === c.k && +d.dataset.dist === c.d));
      if (!c) { knob.setAttribute('cx', R); knob.setAttribute('cy', R); return; }
      const ex = c.xy[0] - R, ey = c.xy[1] - R, len = Math.hypot(ex, ey), ux = ex / len, uy = ey / len;
      const dmax = Math.max(...cand.filter(q => q.k === c.k).map(q => Math.hypot(q.xy[0] - R, q.xy[1] - R))) - KGAP;
      const t = Math.max(0, Math.min(dmax, (x - R) * ux + (y - R) * uy));
      knob.setAttribute('cx', R + ux * t); knob.setAttribute('cy', R + uy * t);
    };
    svg.onpointerup = svg.onpointercancel = e => {
      if (!drag) return; drag = false;
      const c = near(loc(e));
      if (c) { shift.dir = c.k; shift.dist = c.d; } else { shift.dir = null; shift.dist = 0; }
      render();
    };
  }
  function tryExec(a) {
    if (a.confirm) modal(a.confirm, [{ label: 'Подтвердить', fn: () => exec(a) }, { label: 'Отмена' }]);
    else exec(a);
  }
  function exec(a) {
    if (tutorMode && !ai[G.turn]) { try { const r = FC.Tutor.reviewPlayer(G, G.turn, a); if (r) tutorSay(r, 'player'); } catch (e) { } }
    if (net) {                                               // сетевая партия: отправить ход сопернику
      if (G.turn !== net.side || G.nextPending()) return;
      const m = netRef(a);
      if (!m) { toast('Ход не удалось передать сопернику'); return; }
      if (net.ranked ? !rkSend(m) : !FC.Net.send(m)) { toast('Нет связи с соперником — ход не сделан'); return; }
    }
    setAnim(a); record(a); if (FC.React) FC.React.action(G, a); G.doAction(a); sel = null; ctx = null; afterAction();
  }
  // выбор в ожидании (клетка призыва, вариант из списка): применить у себя и сообщить сопернику
  function resolveLocal(pend, i) {
    const list = pend.kind === 'cells' ? pend.cells : pend.options;
    if (net) { if (pend.owner !== net.side) return; const mm = { t: 'pend', i, h: syncKey() }; if (net.ranked) rkSend(mm); else FC.Net.send(mm); }
    if (FC.Sfx) FC.Sfx.pending(pend, G.players[pend.owner].faction);
    G.resolvePending(list[i]); afterAction();
  }

  /* ---------- сетевая партия: ходы передаются как «ссылка» на действие, соперник находит то же действие у себя ---------- */
  // правила детерминированы, поэтому у обоих устройств одинаковые списки допустимых действий
  const actSig = a => JSON.stringify([a.kind, a.x, a.y, a.from, a.label, a.dir, a.dist, a.part, a.alt, a.line, a.revive]);
  const syncKey = () => [G.turnNo, G.turn, G.history.length, G.queue.length].join(':');
  function actList(sx, sy) {
    const r = [];
    if (sx != null && G.at(sx, sy)) for (const m of ['normal', 'special']) r.push(...G.legalActionsFor(sx, sy, m).acts);
    return r;
  }
  function netRef(a) {
    const sig = actSig(a), sx = sel ? sel.x : null, sy = sel ? sel.y : null;
    let list = actList(sx, sy), src = [sx, sy];
    if (!list.some(b => actSig(b) === sig)) { list = G.allActions(G.turn); src = null; }
    const same = list.filter(b => actSig(b) === sig);
    if (!same.length) return null;
    return { t: 'act', src, sig, n: Math.max(0, same.findIndex(b => b === a)), h: syncKey() };
  }
  function netFind(m) {
    const list = m.src ? actList(m.src[0], m.src[1]) : G.allActions(G.turn);
    const same = list.filter(b => actSig(b) === m.sig);
    return same[m.n] || same[0] || null;
  }
  function netDesync() {
    if (net && net.ranked && rk) { const id = rk.id; ON().call('state', { id }).then(r => { if (r.match && rk && rk.id === id) rankedResync(r.match); }); return; }
    busy = true;
    modal('<h2>Партия рассинхронизировалась</h2><p>Позиции на устройствах разошлись (возможно, у одного из игроков старая версия игры — обновите страницу). Начните новую онлайн-игру.</p>',
      [{ label: 'В меню', fn: () => { FC.Net.stop(); net = null; toSetup(); } }], true);
  }
  function onNet(e) {
    if (e.type === 'close') {
      if (net && G) { netLost(); return; }
      onlineWaitClosed('Соединение закрыто.'); return;
    }
    if (e.type === 'error') {
      if (net && G) { toast(e.text); return; }
      onlineWaitClosed(e.text); return;
    }
    if (e.type === 'code') { onlineShowCode(e.code); return; }
    if (e.type === 'stage') { const s = $('onlStage'); if (s) s.textContent = '⏳ ' + e.text; return; }
    if (e.type === 'open') { if (onlineRole === 'guest') FC.Net.send({ t: 'hello', f: onlinePick, v: NET_V }); return; }
    if (e.type !== 'msg') return;
    const m = e.data;
    if (m.t === 'busy') { onlineWaitClosed('В этой комнате уже идёт игра.'); return; }
    if (m.t === 'hello' && onlineRole === 'host' && !net) {
      if (m.v !== NET_V) { FC.Net.send({ t: 'ver' }); onlineWaitClosed('У друга другая версия игры — пусть обновит страницу.'); return; }
      const start = { t: 'start', f0: onlinePick, f1: m.f, first: Math.random() < 0.5 ? 0 : 1, v: NET_V, names: [Math.random(), Math.random()] };
      FC.Net.send(start);
      $('modal').classList.add('hidden');
      startGame(Object.assign({ side: 0 }, start));
      return;
    }
    if (m.t === 'ver') { onlineWaitClosed('У вас и у друга разные версии игры — обновите страницу.'); return; }
    if (m.t === 'start' && onlineRole === 'guest' && !net) {
      $('modal').classList.add('hidden');
      startGame({ f0: m.f0, f1: m.f1, first: m.first, side: 1, names: m.names });
      return;
    }
    if (m.t === 'bye') { if (net && G) netLost(true); return; }
    if (!net || !G) return;
    if (m.t === 'chat') { if (FC.Chat) FC.Chat.receive(m); return; }     // чат реплик (js/chat.js)
    if (m.t === 'act' || m.t === 'pend') {
      if (busy) { netQueue.push(m); return; }           // ещё летит монетка — применим, когда закончится
      applyRemote(m);
    }
  }
  const netQueue = [];
  function applyRemote(m) {
    const pend = G.nextPending();
    if (m.h !== syncKey() || (pend ? pend.owner : G.turn) === net.side) { netDesync(); return; }
    if (m.t === 'act') {
      if (pend) { netDesync(); return; }
      const a = netFind(m);
      if (!a) { netDesync(); return; }
      clearPreview(); $('modal').classList.add('hidden');
      setAnim(a); record(a); if (FC.React) FC.React.action(G, a); G.doAction(a); sel = null; ctx = null; afterAction();
    } else {
      const list = pend && (pend.kind === 'cells' ? pend.cells : pend.options);
      if (!list || !list[m.i]) { netDesync(); return; }
      G.resolvePending(list[m.i]); afterAction();
    }
  }
  function flushNet() { while (netQueue.length && net && G && !busy) applyRemote(netQueue.shift()); }
  function netLost(left) {
    if (!net) return;
    net = null; ai = [false, false]; onlineRole = null; netQueue.length = 0; FC.Net.stop();
    busy = false; render();
    if (G.winner != null) { toast(left ? 'Соперник вышел из игры' : 'Соединение с соперником закрыто', '🔌'); return; }
    modal(`<h2>${left ? 'Соперник вышел из игры' : 'Связь с соперником потеряна'}</h2><p>Можно доиграть партию на этом устройстве (ходы за обе стороны) или вернуться в меню.</p>`,
      [{ label: 'В меню', fn: toSetup }, { label: 'Доиграть здесь' }], true);
  }

  /* ---------- рейтинговая игра: аккаунт, подбор соперника, часы, «Сдаться» (сервер — Supabase, см. supabase/) ----------
     Ход сначала делается у себя (как в игре с другом) и отправляется на сервер; сервер проверяет его тем же движком.
     Ходы соперника приходят живыми обновлениями партии; раз в 10 с — сигнал «я на связи» и сверка с сервером. */
  let rk = null;            // { id, side, n — ходов сервера уже в партии, mine — свои ходы, ещё не подтверждённые, row, off — сдвиг часов сервера }
  let rkSearch = null, rkProfile = null;
  const ON = () => FC.Online;
  const esc = t => String(t == null ? '' : t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const RK_ERR = {
    net: 'Нет связи с сервером', auth: 'Войдите в аккаунт ещё раз', offline: 'Сервер рейтинговой игры не настроен',
    version: 'У вас старая версия игры — обновите страницу (Ctrl+F5)', banned: 'Аккаунт заблокирован', faction: 'Неизвестная фракция',
    'nick-taken': 'Этот ник уже занят', 'nick-bad': 'Ник: 3–20 букв, цифр, «_», «-» или пробелов', server: 'Ошибка сервера', 'no-profile': 'Сначала выберите ник'
  };
  const rkErr = r => RK_ERR[r.error] || ('Ошибка: ' + r.error) + (r.reason ? ` (${r.reason})` : '');
  function rkAcctLine() {
    const el = $('acctLine'); if (!el) return;
    if (!ON() || !ON().configured()) { el.innerHTML = ''; return; }
    if (!ON().session) { el.innerHTML = `<a href="#" id="acctIn">Войти или создать аккаунт</a> — для рейтинговой игры`; $('acctIn').onclick = e => { e.preventDefault(); accountModal(rkAcctLine); }; return; }
    const p = rkProfile;
    el.innerHTML = p ? `👤 <b>${esc(p.nick)}</b> · рейтинг <b>${Math.round(p.rating)}</b>${p.rd > 150 ? '?' : ''} · ${p.wins}–${p.losses}–${p.draws} · <a href="#" id="acctTop">Лучшие</a> · <a href="#" id="acctOut">Выйти</a>`
      : `👤 ${esc(ON().session.email || '')} · <a href="#" id="acctOut">Выйти</a>`;
    $('acctOut').onclick = e => { e.preventDefault(); ON().signOut().then(() => { rkProfile = null; rkAcctLine(); }); };
    if ($('acctTop')) $('acctTop').onclick = e => { e.preventDefault(); rkTop(); };
  }
  function rkLoadProfile() {
    if (!ON() || !ON().configured() || !ON().session) { rkAcctLine(); return Promise.resolve(null); }
    return ON().call('me').then(r => { if (!r.error) rkProfile = r.profile; rkAcctLine(); return r; });
  }
  function accountModal(then) {
    modal(`<h2>Аккаунт</h2><p>Аккаунт нужен для рейтинговой игры: в нём хранятся ваш рейтинг и статистика.</p>
      <p><input id="acEmail" type="email" placeholder="Почта" autocomplete="email" style="width:100%"></p>
      <p><input id="acPass" type="password" placeholder="Пароль (не короче 6 символов)" autocomplete="current-password" style="width:100%"></p>
      <p id="acMsg" class="hint"></p>`,
    [{ label: 'Войти', cls: 'k-special', keep: true, fn: () => go('in') }, { label: 'Создать аккаунт', keep: true, fn: () => go('up') },
     { label: 'Забыли пароль?', keep: true, fn: () => go('rec') }, { label: 'Отмена' }], true);
    function go(kind) {
      const email = $('acEmail').value.trim(), pass = $('acPass').value, msg = $('acMsg');
      if (!email) { msg.textContent = 'Введите почту'; return; }
      msg.textContent = '⏳ …';
      const p = kind === 'in' ? ON().signIn(email, pass) : kind === 'up' ? ON().signUp(email, pass) : ON().recover(email);
      p.then(r => {
        if (kind === 'rec') { msg.textContent = 'Письмо для смены пароля отправлено на ' + email; return; }
        if (r && r.confirm) { msg.textContent = 'Аккаунт создан. Откройте письмо, подтвердите почту и нажмите «Войти».'; return; }
        $('modal').classList.add('hidden');
        rkLoadProfile().then(() => { if (then) then(); });
      }).catch(e => { msg.textContent = '⚠ ' + e.message; });
    }
  }
  function nickModal(then) {
    modal(`<h2>Ваш ник</h2><p>Его увидят соперники и таблица лучших.</p><p><input id="acNick" maxlength="20" placeholder="Ник" style="width:100%" value="${esc(rkProfile ? rkProfile.nick : '')}"></p><p id="acMsg" class="hint"></p>`,
      [{ label: 'Сохранить', cls: 'k-special', keep: true, fn: () => {
        $('acMsg').textContent = '⏳ …';
        ON().call('nick', { nick: $('acNick').value }).then(r => {
          if (r.error) { $('acMsg').textContent = '⚠ ' + rkErr(r); return; }
          rkProfile = r.profile; rkAcctLine(); $('modal').classList.add('hidden'); if (then) then();
        });
      } }, { label: 'Отмена' }], true);
  }
  function rkTop() {
    ON().call('top').then(r => {
      if (r.error) { toast(rkErr(r)); return; }
      const rows = r.top.map((p, i) => `<tr><td>${i + 1}</td><td>${esc(p.nick)}</td><td><b>${Math.round(p.rating)}</b></td><td>${p.wins}–${p.losses}–${p.draws}</td></tr>`).join('');
      modal(`<h2>🏆 Лучшие игроки</h2><table style="width:100%;text-align:left"><tr><th>#</th><th>Ник</th><th>Рейтинг</th><th>П–П–Н</th></tr>${rows || '<tr><td colspan=4>Пока никто не сыграл</td></tr>'}</table>`, [{ label: 'Закрыть' }]);
    });
  }
  function rankedMenu() {
    if (!ON() || !ON().configured()) { modal('<h2>Рейтинговая игра</h2><p>Сервер рейтинговой игры ещё не подключён.</p>', [{ label: 'Закрыть' }]); return; }
    if (!ON().session) { accountModal(rankedMenu); return; }
    toast('Связь с сервером…', '⏳');
    rkLoadProfile().then(r => {
      if (!r || r.error) { toast(rkErr(r || { error: 'net' })); return; }
      if (!r.profile) { nickModal(rankedMenu); return; }
      if (r.active) { ON().call('state', { id: r.active }).then(s => s.match ? rankedStart(s.match) : toast(rkErr(s))); return; }
      rankedQueue();
    });
  }
  function rankedQueue() {
    const fac = $('f0').value, F = FC.FACTIONS[fac];
    if (isDev(fac)) { toast('Эта фракция недоступна в рейтинговой игре — выберите другую'); return; }
    rkSearch = { t0: Date.now() };
    modal(`<h2>⚔ Поиск соперника</h2><p>Ваша фракция: <b>${esc(F.name)}</b> · рейтинг <b>${Math.round(rkProfile.rating)}</b></p>
      <p id="rkWait">⏳ Ищем соперника вашего уровня…</p>
      <p class="hint">По 20 минут на партию каждому. Если отключиться, поражение засчитывается через 1 минуту (в первых 5 ходах) или через 2 минуты. Сдаться — кнопка 🏳 над доской.</p>`,
      [{ label: 'Отмена', fn: rankedCancel }], true);
    const tick = setInterval(() => {
      if (!rkSearch) { clearInterval(tick); return; }
      const s = Math.floor((Date.now() - rkSearch.t0) / 1000), w = $('rkWait');
      if (w) w.textContent = `⏳ Ищем соперника… ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` + (s >= 60 ? ' (ищем среди всех рейтингов)' : '');
    }, 1000);
    const handle = r => {
      if (!rkSearch) return;
      if (r.error) { rkSearch = null; modal(`<h2>Поиск остановлен</h2><p>${esc(rkErr(r))}</p>`, [{ label: 'Закрыть' }]); return; }
      if (r.match) { rkSearch = null; $('modal').classList.add('hidden'); rankedStart(r.match); return; }
      setTimeout(() => { if (rkSearch) ON().call('poll').then(handle); }, 2000);
    };
    ON().call('queue', { faction: fac, rules_v: FC.RULES_V }).then(handle);
  }
  function rankedCancel() {
    rkSearch = null;
    ON().call('leave').then(r => { if (r.match && r.match.status === 'active') { toast('Соперник нашёлся в последний момент — партия начинается', '⚔'); rankedStart(r.match); } });
  }
  const seedOf = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0) / 4294967296; };
  function rankedStart(row) {
    const side = row.p0 === ON().uid ? 0 : 1;
    rkStop();
    rk = { id: row.id, side, n: 0, mine: [], row, off: row.now ? Date.parse(row.now) - Date.now() : 0, chain: Promise.resolve() };
    startGame({ f0: row.f0, f1: row.f1, first: row.first, side, ranked: row.id, names: [seedOf(row.id), seedOf(row.id + 'b')] });
    // продолжение прерванной партии: применить уже сделанные ходы
    if (row.moves.length) {
      for (const m of row.moves) { const err = FC.Ranked.apply(G, m, m.s, true); if (err) { rankedResync(row); break; } }
      rk.n = row.moves.length; sel = null; ctx = null; render();
    }
    rk.unwatch = ON().watch(row.id, rkRow);
    rk.beat = setInterval(rkBeat, 10000);
    rk.clockT = setInterval(rkClock, 250);
    rkClock();
    if (row.status !== 'active') rkRow(row);
  }
  function rkStop() {
    if (!rk) return;
    if (rk.unwatch) rk.unwatch();
    clearInterval(rk.beat); clearInterval(rk.clockT);
    const bar = $('rkBar'); if (bar) bar.remove();
    rk = null;
  }
  function rkBeat() {
    if (!rk) return;
    const id = rk.id;
    ON().call('state', { id, since: rk.n + rk.mine.length }).then(r => {
      if (!rk || rk.id !== id) return;
      if (r.same) { Object.assign(rk.row, { clock0: r.clock0, clock1: r.clock1, turn_since: r.turn_since, actor: r.actor }); if (r.now) rk.off = Date.parse(r.now) - Date.now(); return; }
      if (r.match) rkRow(r.match);
    });
  }
  // новая версия партии с сервера (живое обновление, ответ на ход или сверка)
  function rkRow(row) {
    if (!rk || row.id !== rk.id) return;
    if (row.now) rk.off = Date.parse(row.now) - Date.now();
    rk.row = Object.assign({}, rk.row, row, { players: row.players || rk.row.players });
    const moves = row.moves || [];
    if (moves.length < rk.n) return;                          // устаревшее обновление
    for (let k = rk.n; k < moves.length; k++) {
      const m = moves[k];
      if (m.s === rk.side) {
        if (!rk.mine.length) { rankedResync(row); return; }   // свой ход, которого нет у себя (другое устройство?) — сверить всё
        rk.mine.shift();
      } else if (G && G.winner == null) {
        if (busy) netQueue.push(m); else applyRemote(m);
        if (!rk) return;
      }
      rk.n = k + 1;
    }
    if (row.status === 'finished') rkFinished(rk.row);
    rkClock();
  }
  function rkSend(m) {
    if (!rk) return false;
    rk.mine.push(m);
    const id = rk.id, plies = rk.n + rk.mine.length - 1;
    rk.chain = rk.chain.then(() => ON().call('move', { id, plies, m }).then(r => {
      if (!rk || rk.id !== id) return;
      if (r.error === 'net') { toast('Нет связи с сервером — ход отправится заново'); rk.mine.pop(); return ON().call('state', { id }).then(s => s.match && rankedResync(s.match)); }
      if (r.error) { toast('Сервер не принял ход (' + r.error + ') — позиция сверена с сервером'); if (r.match) rankedResync(r.match); return; }
      if (r.match) rkRow(r.match);
    }));
    return true;
  }
  // позиция разошлась с сервером — перестроить партию по ходам сервера
  function rankedResync(row) {
    if (!rk) return;
    const keep = G && G._stat;
    try { G = FC.Ranked.replay(row.f0, row.f1, row.first, row.moves); }
    catch (e) { netDesync(); return; }
    G._stat = keep;
    if (FC.gallarName) G.players.forEach((pl, i) => { if (pl.kingName) pl.kingName = FC.gallarName(seedOf(row.id + (i ? 'b' : ''))); });
    rk.n = row.moves.length; rk.mine = []; rk.row = Object.assign({}, rk.row, row, { players: row.players || rk.row.players });
    netQueue.length = 0; busy = false; sel = null; ctx = null;
    $('modal').classList.add('hidden');
    render();
    if (row.status === 'finished') { rkFinished(rk.row); return; }
    const pend = G.nextPending();
    if (pend && pend.owner === rk.side && pend.kind === 'options') modal(pend.text, pend.options.map((o, i) => ({ label: o.label, fn: () => resolveLocal(pend, i) })), true);
  }
  function rkFinished(row) {
    if (!rk || rk.done === row.id + ':' + !!row.rating0) return;
    const first = !rk.done;
    rk.done = row.id + ':' + !!row.rating0;
    const loser = row.result === -1 ? null : 1 - row.result;
    if (first && G && G.winner == null) {
      G.winner = row.result;
      const me = loser === rk.side;
      const T = { time: me ? 'У вас вышло время' : 'У соперника вышло время', disconnect: me ? 'Вы отключились от партии' : 'Соперник отключился от партии',
        resign: me ? 'Вы сдались' : 'Соперник сдался' };
      G.winReason = loser != null && T[row.reason] || row.reason || '';
      G.log(`★ ${G.winReason}`);
      render(); gameOver();
    }
    const rr = rk.side ? row.rating1 : row.rating0;
    if (rr) {
      const d = Math.round(rr.after) - Math.round(rr.before);
      toast(`Рейтинг: ${Math.round(rr.before)} → ${Math.round(rr.after)} (${d >= 0 ? '+' : ''}${d})`, d >= 0 ? '📈' : '📉');
      rkLoadProfile();
      clearInterval(rk.beat); clearInterval(rk.clockT); if (rk.unwatch) rk.unwatch(); rk.unwatch = null;
    }
    rkClock();
  }
  const mmss = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
  function rkClock() {
    if (!rk || !G) return;
    let bar = $('rkBar');
    if (!bar) {
      bar = document.createElement('div'); bar.id = 'rkBar';
      bar.style.cssText = 'position:fixed;top:6px;left:50%;transform:translateX(-50%);z-index:60;display:flex;gap:10px;align-items:center;padding:5px 10px;border-radius:10px;background:rgba(15,15,25,.85);color:#eee;font:14px system-ui,sans-serif;box-shadow:0 2px 10px rgba(0,0,0,.5)';
      document.body.appendChild(bar);
    }
    const r = rk.row, now = Date.now() + rk.off, live = r.status === 'active';
    const left = s => { const c = s ? r.clock1 : r.clock0; return live && r.actor === s ? c - Math.max(0, now - Date.parse(r.turn_since)) : c; };
    const pl = r.players || [];
    const one = s => {
      const ms = left(s), act = live && r.actor === s, p = pl[s] || {};
      return `<span style="padding:2px 8px;border-radius:6px;${act ? 'background:#3b6;color:#000;' : ''}${ms < 60000 && live ? 'color:' + (act ? '#600' : '#f66') + ';' : ''}">${s ? '⚫' : '⚪'} ${esc(p.nick || '…')} <small>${p.rating ? Math.round(p.rating) : ''}</small> <b style="font-variant-numeric:tabular-nums">${mmss(ms)}</b>${s === rk.side ? ' <small>(вы)</small>' : ''}</span>`;
    };
    bar.innerHTML = one(0) + one(1) + (live ? '<button id="rkResign" title="Сдаться" style="padding:2px 8px">🏳 Сдаться</button>' : '<button id="rkClose" style="padding:2px 8px">✕</button>');
    if ($('rkResign')) $('rkResign').onclick = rkResign;
    if ($('rkClose')) $('rkClose').onclick = () => bar.remove();
  }
  function rkResign() {
    if (!rk) return;
    const id = rk.id;
    modal('<h2>Сдаться?</h2><p>Партия закончится вашим поражением.</p>', [{ label: '🏳 Сдаться', cls: 'k-special', fn: () => ON().call('resign', { id }).then(r => { if (r.match) rkRow(r.match); else if (r.error) toast(rkErr(r)); }) }, { label: 'Играть дальше' }]);
  }

  /* ---------- экран «Онлайн-игра»: создать комнату или войти по коду ---------- */
  const NET_V = 4;                                           // версия протокола: у обоих игроков должна совпадать
  let onlineRole = null, onlinePick = null;
  const facOptions = sel0 => Object.keys(FC.FACTIONS).filter(id => !isDev(id)).map(id => `<option value="${id}"${id === sel0 ? ' selected' : ''}${isOpen(id) ? '' : ' disabled'}>${isOpen(id) ? '' : '🔒 '}${FC.FACTIONS[id].name}</option>`).join('');
  function onlineMenu(code) {
    if (!FC.Net || !window.WebSocket) { modal('Сетевая игра недоступна в этом браузере.',[{ label: 'Закрыть' }]); return; }
    code = FC.Net.norm(code);
    FC.Net.prepare();               // заранее подключаемся к серверу — «Подключиться» сработает быстрее
    modal(`<h2>🌐 Онлайн-игра</h2>
      <p class="small">Играйте с другом на разных устройствах. Один создаёт комнату и отправляет ссылку, второй открывает её.</p>
      <label class="onl-l">Ваша фракция <select id="onlFac">${facOptions($('f0').value)}</select></label>
      ${code ? `<p>Приглашение в комнату <b class="onl-code">${code}</b></p>`
        : `<label class="onl-l">Код комнаты друга <input id="onlCode" maxlength="8" placeholder="например, K7Q2M" autocomplete="off"></label>`}`,
      (code ? [{ label: '▶ Подключиться', cls: 'k-special', fn: () => onlineJoin(code) }]
        : [{ label: '＋ Создать комнату', cls: 'k-special', fn: onlineHost }, { label: '→ Войти по коду', fn: () => onlineJoin(FC.Net.norm($('onlCode').value)) }])
        .concat([{ label: 'Отмена', fn: () => clearRoomParam() }]), true);
  }
  function clearRoomParam() { if (/[?&]room=/.test(location.search)) history.replaceState(null, '', location.pathname); }
  function onlineHost() {
    onlinePick = $('onlFac').value; onlineRole = 'host';
    modal('<h2>🌐 Создаём комнату…</h2><p class="small onl-wait" id="onlStage">⏳ Подключение к серверу соединения…</p>',[{ label: 'Отмена', fn: onlineCancel }], true);
    FC.Net.host(onNet);
  }
  function onlineShowCode(code) {
    const link = FC.Net.link(code);
    modal(`<h2>🌐 Комната ${code}</h2>
      <p>Вы играете <b>Белыми</b> (${FC.FACTIONS[onlinePick].name}). Отправьте другу ссылку — или код <b class="onl-code">${code}</b>:</p>
      <p><input id="onlLink" class="onl-link" readonly value="${link}"></p>
      <p class="small onl-wait" id="onlStage">⏳ Ждём соперника… Не закрывайте эту страницу.</p>`,
      [{ label: '📋 Копировать ссылку', keep: true, fn: () => copyLink(link) }].concat(navigator.share ? [{ label: '📤 Поделиться', keep: true, fn: () => navigator.share({ title: 'Fraction Chess', text: 'Сыграем в Fraction Chess? Комната ' + code, url: link }).catch(() => { }) }] : [])
        .concat([{ label: 'Отмена', fn: onlineCancel }]), true);
    const inp = $('onlLink'); if (inp) inp.onclick = () => inp.select();
  }
  function copyLink(link) {
    const ok = () => toast('Ссылка скопирована', '📋');
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(link).then(ok, () => { $('onlLink').select(); document.execCommand('copy'); ok(); });
    else { $('onlLink').select(); document.execCommand('copy'); ok(); }
  }
  function onlineJoin(code) {
    if (!code || code.length < 4) { toast('Введите код комнаты'); onlineMenu(); return; }
    onlinePick = $('onlFac').value; onlineRole = 'guest';
    clearRoomParam();
    modal(`<h2>🌐 Подключение к комнате ${code}…</h2><p class="small">Вы будете играть <b>Чёрными</b> (${FC.FACTIONS[onlinePick].name})</p>
      <p class="small onl-wait" id="onlStage">⏳ Подключение к серверу соединения…</p>`,[{ label: 'Отмена', fn: onlineCancel }], true);
    FC.Net.join(code, onNet);
  }
  function onlineCancel() { onlineRole = null; FC.Net.stop(); }
  function onlineWaitClosed(text) {
    if (!onlineRole) return;
    onlineRole = null; FC.Net.stop();
    modal(`<h2>🌐 Онлайн-игра</h2><p>${text}</p>`, [{ label: 'Попробовать снова', fn: () => onlineMenu() }, { label: 'Закрыть' }], true);
  }

  /* ---------- история ходов: только клетки, как в шахматах ---------- */
  let notesG = null, notes = [];
  function nota(a) {
    const sq = c => FC.sq(c[0], c[1]);
    const f = a.from ? sq(a.from) : '', t = FC.sq(a.x, a.y);
    const dd = a.dist > 1 ? '×' + a.dist : '';
    if (a.pull) return f + '*' + t + dd;                     // притяжение линии Ксал'Таргоном
    if (a.dir && a.line) {                                   // сдвиг линии ТХ'Зсала
      const [dx, dy] = a.dir, L = a.line;
      if (dy === 0) return '~' + (L[0][1] + 1) + (dx > 0 ? '→' : '←') + dd;
      if (dx === 0) return '~' + 'abcdefgh'[L[0][0]] + (dy > 0 ? '↑' : '↓') + dd;
      return '~' + sq(L[0]) + (dy > 0 ? (dx > 0 ? '↗' : '↖') : (dx > 0 ? '↘' : '↙')) + dd;
    }
    switch (a.kind) {
      case 'move': return f + '-' + t;
      case 'capture': case 'convert': return f + 'x' + t;
      case 'ranged': return f + '→' + t;
      case 'summon': case 'revive': return '@' + t;
      default: return f === t || !f ? (f || t) + '*' : f + '*' + t;
    }
  }
  function record(a) {
    if (notesG !== G) { notesG = G; notes = []; }
    const n = nota(a);
    if (G.queue.length && G.history.length) {                // продолжение того же хода (второй шаг)
      const i = G.history.length - 1; notes[i] = (notes[i] || '') + ' ' + n;
    } else notes[G.history.length] = n;
  }
  function renderHistory() {
    const el = $('log');
    if (notesG !== G) { notesG = G; notes = []; }
    const list = notes.slice(0, G.history.length);
    if (!list.length) { el.innerHTML = '<div class="empty">Ходов пока нет</div>'; return; }
    let h = '';
    for (let i = 0; i < list.length; i += 2)
      h += `<div class="hl1"><span class="n">${i / 2 + 1}.</span><span class="m">${list[i] || '…'}</span><span class="m">${list[i + 1] || ''}</span></div>`;
    el.innerHTML = h;
    el.scrollTop = el.scrollHeight;
  }

  let seenLogs = 0;
  // заметить превращение фигуры (пешка → Инженер и т. п.) и показать подсказку
  function noticeTransforms() {
    if (!G) return;
    if (seenLogs > G.logs.length) seenLogs = 0;
    const fresh = G.logs.slice(seenLogs); seenLogs = G.logs.length;
    const tr = fresh.filter(l => /превращается в/.test(l)).pop();
    if (tr) toast(tr.replace(/^\[\d+\]\s*/, ''), '✨');
  }
  function afterAction() {
    noticeTransforms();
    if (G.winner != null) { G.queue = []; render(); gameOver(); return; }
    const pend = G.nextPending();
    if (pend) {
      render();
      if (net && pend.owner !== net.side) {                  // выбирает соперник — ждём его сообщения
        if ($('banner')) $('banner').innerHTML = '⏳ Соперник делает выбор…';
        return;
      }
      if (ai[pend.owner]) {
        busy = true;
        const game = G;
        setTimeout(() => {
          if (game !== G) return;   // за это время начали новую партию
          busy = false; if (FC.Sfx) FC.Sfx.pending(pend, G.players[pend.owner].faction); G.resolvePending(FC.AI.resolve(G, pend)); afterAction();
        }, 500);
      } else if (pend.kind === 'options') {
        modal(pend.text, pend.options.map((o, i) => ({ label: o.label, fn: () => resolveLocal(pend, i) })), true);
      }
      return;
    }
    if (G.winner != null) { render(); gameOver(); return; }
    // действие, не тратящее ход (Галларцы: щёки Хомяка, подсказки Архонта, откат) — ход продолжается
    const la = G.lastAction;
    if (la && la.free) {
      G.lastAction = null;
      if (la.foresight) showForesight(G.turn);
      G.checkNoMoves(G.turn);                                // после такого действия ходить может быть уже нечем
      sel = null; ctx = null; render();
      if (G.winner != null) { gameOver(); return; }
      if (FC.React) FC.React.after(G, true);
      maybeAI();
      return;
    }
    G.endTurn(); sel = null; ctx = null; render();
    musicPhase();
    if (G.winner != null) { gameOver(); return; }
    if (FC.Sfx && threats()[G.turn]) FC.Sfx.play('check', 0.35);
    if (FC.React) FC.React.after(G);
    maybeAI();
  }
  // эпичная музыка во второй половине партии: на доске осталась половина фигур (или меньше) от начального числа
  function musicPhase() {
    if (!FC.Music || !G || !G._stat) return;
    let now = 0; for (const row of G.board) for (const p of row) if (p) now++;
    const start = G._stat.n[0] + G._stat.n[1];
    if (now * 2 <= start) FC.Music.phase('battle');
  }
  function maybeAI() {
    if (!G || G.winner != null || !ai[G.turn]) return;
    busy = true;
    const game = G, turnNo = G.turnNo, t0 = performance.now(), pause = +SET.aiPause || 450;
    const still = () => game === G && G.turnNo === turnNo && G.winner == null;
    // компьютер начинает думать сразу (в отдельном потоке), а ходит не раньше выбранной паузы
    setTimeout(() => {
      if (!still()) { busy = false; return; }
      aiPick(G).then(a => {
        setTimeout(() => {
          busy = false;
          if (!still() || !a) return;
          if (tutorMode && G.turn === TUTOR_SIDE) { try { tutorSay(FC.Tutor.explainBot(G, G.turn, a).html, 'bot'); } catch (e) { console.warn('tutor', e); } }
          setAnim(a); record(a); if (FC.React) FC.React.action(G, a); G.doAction(a); afterAction();
        }, Math.max(0, pause - (performance.now() - t0)));
      });
    }, 30);
  }
  function undo() {
    if (net) { toast('В онлайн-игре ход назад недоступен'); return; }
    if (!G || busy || !G.history.length) return;
    $('modal').classList.add('hidden');
    let ok = G.undo();
    // против компьютера — откатываем и его ход, чтобы вернуть ход человеку
    while (ok && ai[G.turn] && !ai[1 - G.turn] && G.history.length) ok = G.undo();
    tutorSay('↶ Ход отменён — попробуй другой вариант.', 'sys'); if (FC.React) FC.React.sync(G);
    sel = null; ctx = null; render();
    if (ai[G.turn] && ai[1 - G.turn]) return;
    maybeAI();
  }
  function redo() {
    if (net) return;
    if (!G || busy || !G.future.length) return;
    $('modal').classList.add('hidden');
    let ok = G.redo();
    while (ok && ai[G.turn] && !ai[1 - G.turn] && G.future.length) ok = G.redo();
    sel = null; ctx = null;
    if (G.queue.length) { afterAction(); return; } // ход был отменён посреди выбора — продолжить выбор
    render();
    if (G.winner != null) { gameOver(); return; }
    if (ai[G.turn] && ai[1 - G.turn]) return;
    maybeAI();
  }
  function gameOver() {
    const w = G.winner;
    if (FC.Profile) FC.Profile.finish(G);
    // звук конца партии: у себя — победа или поражение; два человека за одним экраном — всегда фанфара победителю
    if (FC.Sfx && !gameOver.talked) {
      const me = net ? net.side : ai[0] && !ai[1] ? 1 : !ai[0] && ai[1] ? 0 : null;
      FC.Sfx.play(w === -1 ? 'draw' : me == null || me === w ? 'win' : 'lose', 0.4);
    }
    const title = w === -1 ? 'Ничья' : `Победа: ${FC.COLOR_NAME[w]} (${G.faction(w).name})`;
    tutorSay(w === TUTOR_SIDE ? `Партия за мной: ${G.winReason}. Отмени пару ходов (↶) и попробуй найти защиту — так учиться быстрее всего.`
      : w === -1 ? `Ничья: ${G.winReason}.` : `Ты победил! ${G.winReason}. Отличная партия!`, 'sys');
    const you = net ? (w === -1 ? '' : w === net.side ? '<p><b>Вы победили!</b></p>' : '<p>Победил соперник.</p>') : '';
    // бой за открытие фракции: победа белыми (игрок) открывает фракцию соперника
    const ut = unlockTarget, won = !!ut && w === 0 && !ai[0];
    if (won) unlockFaction(ut);
    const ulHtml = !ut ? '' : won ? `<p>🔓 <b>Фракция открыта: «${FC.FACTIONS[ut].name}»!</b> Теперь за неё можно играть.</p>`
      : `<p>Фракция «${FC.FACTIONS[ut].name}» пока не открыта — попробуйте ещё раз.</p>`;
    // с репликами персонажей — сначала их прощание (в обучении после поражения — ещё и совет), потом
    // (если фракция открыта) — сцена открытия фракции, потом итоговое окно
    if (talkOn && FC.React && !gameOver.talked) {
      const game = G;
      gameOver.talked = true;
      FC.React.end(G, tutorMode && w === TUTOR_SIDE ? [{ who: FC.Chars.speaker(G.players[TUTOR_SIDE].faction), side: 'right', text: 'Совет наставника: отмени пару ходов кнопкой <b>↶</b> и поищи защиту — так учиться быстрее всего.' }] : null)
        .then(() => won && FC.Talk ? FC.Talk.play('faction.unlock', { faction: ut }) : null)
        .then(() => { gameOver.talked = false; if (game === G && G.winner != null) showEnd(); });
      return;
    }
    showEnd();
    function showEnd() {
      const again = ut && !won ? [{ label: '⚔ Сразиться снова', fn: () => unlockBattle(ut, G.players[0].faction) }] : [];
      modal(endHtml(w, you, ulHtml),
        again.concat([{ label: 'Новая игра', fn: toSetup }]).concat(net ? [] : [{ label: '↶ Отменить последний ход', fn: undo }]).concat([{ label: 'Посмотреть доску' }]), true, 'endbox');
    }
  }
  // экран конца партии: портрет победителя, его фраза и короткая статистика
  function endHtml(w, you, ulHtml) {
    const esc = t => String(t).replace(/<[^>]*>/g, '');
    const cnt = side => { let n = 0; for (const row of G.board) for (const p of row) if (p && p.owner === side) n++; return n; };
    const st = G._stat || {};
    const secs = st.t0 ? Math.round((Date.now() - st.t0) / 1000) : 0;
    const time = secs ? `${Math.floor(secs / 60)}:${String(secs % 60).padStart(2, '0')}` : '—';
    const moves = Math.ceil(G.history.length / 2);
    const side = i => {
      const F = G.faction(i), a = facArt(G.players[i].faction);
      return `<div class="es-side${w === i ? ' won' : w === -1 ? '' : ' lost'}" style="--fc:${F.color}">
        <div class="es-art">${artHtml(a)}</div><div class="es-name">${FC.COLOR_NAME[i]} · ${F.name}</div>
        <div class="es-n">${cnt(i)} фиг.${st.n ? ` <small>(было ${st.n[i]})</small>` : ''}</div></div>`;
    };
    let quote = '';
    if (w !== -1 && FC.Chars) {
      const f = G.players[w].faction, t = FC.Chars.line(f, 'win', { name: G.players[w].kingName });
      const who = FC.Chars.speaker(f), nm = who && FC.PIECES[who] ? FC.PIECES[who].name : '';
      if (t) quote = `<blockquote class="es-quote">«${esc(t)}»${nm ? `<cite>— ${nm}</cite>` : ''}</blockquote>`;
    }
    const title = w === -1 ? 'Ничья' : `Победа: ${FC.COLOR_NAME[w]}`;
    return `<div class="es-head${w === -1 ? ' draw' : ''}" style="--fc:${w === -1 ? '#94a3b8' : G.faction(w).color}">
        <h2>${title}</h2>${you}<p class="es-reason">${G.winReason}</p></div>
      <div class="es-sides">${side(0)}<div class="es-vs">${w === -1 ? '=' : 'VS'}</div>${side(1)}</div>
      ${quote}
      <div class="es-stats"><span>Ходов: <b>${moves}</b></span><span>Время: <b>${time}</b></span></div>${ulHtml}`;
  }

  /* ---------- модальное окно ---------- */
  function modal(html, buttons, noClose, cls) {
    $('modalText').innerHTML = html;
    const mb = $('modal').querySelector('.modalbox'); if (mb) mb.className = 'modalbox' + (cls ? ' ' + cls : '');
    const box = $('modalBtns'); box.innerHTML = '';
    for (const b of buttons) {
      const el = document.createElement('button');
      el.textContent = b.label; if (b.cls) el.className = b.cls;
      el.onclick = () => { if (!b.keep) $('modal').classList.add('hidden'); if (b.fn) b.fn(); };
      box.appendChild(el);
    }
    $('modal').classList.remove('hidden');
    $('modal').onclick = e => { if (!noClose && e.target === $('modal')) $('modal').classList.add('hidden'); };
  }

  /* ---------- отрисовка ---------- */
  function threats() {
    const key = G.turnNo + ':' + G.logs.length + ':' + G.history.length;
    if (threatCache.key !== key) threatCache = { key, val: [G.leaderThreatened(0), G.leaderThreatened(1)] };
    return threatCache.val;
  }
  function render() { renderBoard(); renderPad(); renderBanner(); renderPlayers(); renderInfo(); renderLog(); $('undoBtn').disabled = !!net || !G.history.length; $('redoBtn').disabled = !!net || !G.future.length; if (FC.Chat) FC.Chat.sync(G, net); if (FC.UI.onRender) FC.UI.onRender(G, ai); }

  const KIND_ORDER = ['convert', 'revive', 'summon', 'ranged', 'capture', 'special', 'move', 'zone'];
  const IS3D = FC.VIEW === '3d';
  let anim = null; // анимация последнего хода: { pid, from, hit }
  // значки состояний новых фракций: объединение, заражение, контроль разума, механизм, усиление
  function statusIcons(p) {
    const r = [];
    if (p.parts && p.parts.length) r.push([`⧉${p.parts.length + 1}`, 'Объединение: ' + [p.type].concat(p.parts.map(c => c.type)).map(t => FC.PIECES[t].name).join(' + ')]);
    if (p.infBy) r.push(['🦠', 'Заражена Ползучей плотью — ею управляют Аберрации']);
    if (p.mind != null) r.push(['🌀', 'Контроль разума: Аберрации могут один раз сходить этой фигурой']);
    if (FC.PIECES[p.type].mech) r.push([p.armed ? '⚙⚔' : '⚙', p.armed ? 'Механизм (берёт фигуры и после взятия уничтожается)' : 'Механизм']);
    if (p.evolved) r.push(['⬆', 'Достигла края доски: может заражать несколько существ']);
    if (p.petrified) r.push(['🗿', 'Окаменела: не действует и неуязвима до конца партии']);
    if (p.subView) r.push(['🌊', 'Под водой: всплывёт после хода соперника']);
    if (p.surfaced) r.push(['💧', 'Только что всплыла: в этот ход не двигается']);
    // Галларцы: заряды щёк Хомяка, заморозка подавляющим полем
    if (p.charge) r.push([`⚡${p.charge}`, `Энергетические щёки: заряды ${p.charge} из 3`]);
    if (G && G.fieldsOn && !p.subView) { const f = G.find(p.id); if (f && G.frozen(p, f.x, f.y)) r.push(['🧲', 'В подавляющем поле Галларцев: не ходит, не берёт, не использует способности']); }
    // Рыболюди: какая устрица настоящая — видит только тот, кто за них играет
    if ((p.type === 'oyster_ill' || (p.type === 'oyster' && G && FC.oysterSecret && FC.oysterSecret(G, p.owner))) && secretVisible(p.owner))
      r.push(p.type === 'oyster' ? ['★', 'Настоящая Великая устрица (соперник не знает какая)'] : (p.canTake ? ['👻⚔', 'Иллюзия, которая может брать фигуры (соперник не знает, что это иллюзия)'] : ['👻', 'Иллюзия, фигуры не берёт (соперник не знает, что это иллюзия)']));
    if (FC.Glitch && FC.Glitch.status && G) r.push(...FC.Glitch.status(G, p));   // dev-фракция
    return r;
  }
  FC.statusIcons = p => statusIcons(p);
  // видит ли смотрящий тайны стороны owner (настоящую устрицу): по сети — только свои, против компьютера — только
  // человек, за одним экраном — только в свой ход
  function secretVisible(owner) {
    if (net) return net.side === owner;
    if (ai[0] !== ai[1]) return !ai[owner];
    if (ai[0] && ai[1]) return true;
    const pend = G && G.nextPending();
    return !!G && (pend ? pend.owner : G.turn) === owner;
  }
  FC.secretVisible = secretVisible;
  /* «Обозримое будущее» Архонта: подсказки видит только игрок за Галларцев, до конца текущего хода */
  const FORE_COL = { own0: '#3b82f6', own: '#22c55e', opp0: '#ff2d2d', opp: '#991b1b' };
  let fore = null;
  function showForesight(owner) {
    if (!secretVisible(owner)) return;
    let r;
    try { r = FC.gallarForesight(G, owner); } catch (e) { console.warn('foresight', e); return; }
    fore = { G, turnNo: G.turnNo, own: r.own, opp: r.opp };
    const row = (m, col, tag) => `<div style="margin:3px 0"><span style="display:inline-block;width:12px;height:12px;border-radius:3px;background:${col};margin-right:6px;vertical-align:-1px"></span><b>${tag}</b> ${FC.sq(m.from[0], m.from[1])} → ${FC.sq(m.x, m.y)}: ${m.label}</div>`;
    const list = (arr, c0, c, t0, t) => arr.length ? arr.map((m, i) => row(m, i ? c : c0, i ? t : t0)).join('') : '<div class="muted">нет ходов</div>';
    modal(`<h2>🔮 Обозримое будущее</h2><p class="small">Оценка только текущей позиции. Подсказки видны лишь вам и останутся на поле до конца хода.</p>
      <h3>Ваши ходы</h3>${list(r.own, FORE_COL.own0, FORE_COL.own, '💎 Бриллиантовый:', 'Хороший:')}
      <h3>Ходы соперника</h3>${list(r.opp, FORE_COL.opp0, FORE_COL.opp, '💎 Бриллиантовый:', 'Хороший:')}`, [{ label: 'Понятно' }]);
  }
  // клетки с подсказками: 'x,y' → цвет (у клетки «куда» — кольцо, у клетки «откуда» — точка)
  function foreMarks() {
    if (!fore || fore.G !== G || fore.turnNo !== G.turnNo || G.winner != null) { fore = null; return null; }
    const m = {};
    const put = (arr, c0, c) => arr.forEach((mv, i) => {
      const col = i ? c : c0;
      const k = mv.x + ',' + mv.y, f = mv.from[0] + ',' + mv.from[1];
      if (!m[k] || !m[k].to) m[k] = { col, to: true };
      if (!m[f]) m[f] = { col, to: false };
    });
    put(fore.own, FORE_COL.own0, FORE_COL.own); put(fore.opp, FORE_COL.opp0, FORE_COL.opp);
    return m;
  }
  // подводные фигуры: клетка → список { p, owner }
  function underMap() {
    const m = {};
    if (G) for (const pl of G.players) for (const u of pl.under || []) (m[u.x + ',' + u.y] = m[u.x + ',' + u.y] || []).push(Object.assign({}, u.p, { subView: true }));
    return m;
  }
  function pieceHTML(p, def, extraCls, flat, sty) {
    sty = sty || '';
    if (FC.Glitch) extraCls = (extraCls || '') + FC.Glitch.cls2d(G, p, def);
    const F = FC.FACTIONS[def.faction];
    let st = '';
    if (p.cooldown > 0) st += '<i title="Перезарядка">⏳</i>';
    if (p.bloodlust > 0) st += '<i title="Кровожадность">🩸</i>';
    if (p.cursedTtl > 0) st += '<i title="Проклят">☠</i>';
    if (p.stolen) st += `<i title="Похищенный ход: ${FC.PIECES[p.stolen].name}">🎭</i>`;
    st += statusIcons(p).map(([i, t]) => `<i title="${t}">${i}</i>`).join('');
    const glyph = `<span class="glyph">${def.glyph || FC.GLYPH[def.cls]}︎</span>`;
    if (IS3D && !flat)
      return `<div class="unit o${p.owner}${extraCls || ''}${def.royal || def.royalLook ? ' royal' : ''}${p.petrified ? ' stone' : ''}" style="--fc:${F.color}${sty}"><div class="ushadow"></div><div class="ubase"></div>` +
        `<div class="ustand"><div class="ucard">${glyph}<span class="abbr" data-noi18n>${FC.ab ? FC.ab(def) : def.abbr}</span></div>${st ? `<span class="st">${st}</span>` : ''}</div></div>`;
    // 2D-доска WebGL-страницы: круглый жетон, как значок над фигурой в 3D — диск цвета фракции, внутри силуэт фигуры;
    // белые — тёмный силуэт и светлый ободок, чёрные — белый силуэт и тёмный ободок
    // значок — силуэт фигуры (js/icons2d.js) и маленький шахматный значок хода в углу; у механизмов и классических
    // фигур — обычная шахматная фигура
    if (FC.VIEW === 'gl' && !flat) {
      let cell = null;
      if (p.type === 'archon' && G) { const f = G.find(p.id); if (f) cell = 'abcdefgh'[f.x] + (f.y + 1); }
      const ic = FC.TOKEN_ICON ? FC.TOKEN_ICON(p, def, cell) : { svg: null, glyph: def.glyph || FC.GLYPH[def.cls] };
      const inner = ic.svg ? `<svg class="ticon" viewBox="0 0 100 100">${ic.svg}</svg><span class="pcls">${FC.GLYPH[def.cls]}︎</span>`
        : `<span class="tglyph">${ic.glyph}︎</span>`;
      return `<div class="piece tok o${p.owner}${extraCls || ''}${def.royal || def.royalLook ? ' royal' : ''}${p.petrified ? ' stone' : ''}" style="--fc:${F.color}${sty}">${inner}${st ? `<span class="st">${st}</span>` : ''}</div>`;
    }
    return `<div class="piece o${p.owner}${extraCls || ''}${p.petrified ? ' stone' : ''}" style="--fc:${F.color}${sty}">${glyph}<span class="abbr" data-noi18n>${FC.ab ? FC.ab(def) : def.abbr}</span>${st ? `<span class="st">${st}</span>` : ''}</div>`;
  }
  // последний ход: откуда и куда (подсвечивается на доске до следующего хода; после отмены — предыдущий)
  const lastMoves = new WeakMap();
  function markLast(a) {
    if (!G) return;
    let arr = lastMoves.get(G); if (!arr) lastMoves.set(G, arr = []);
    const h = G.queue.length && G.history.length ? G.history.length - 1 : G.history.length;   // второй шаг того же хода — дополняем
    const cells = h === G.history.length - 1 && arr[h] ? arr[h].slice() : [];
    const push = (c, t) => { if (c && c[0] != null) cells.push([c[0], c[1], t]); };
    if (a.line && a.dir) for (const c of a.line) push(c, 'to');
    else { push(a.from, 'from'); push([a.x, a.y], 'to'); }
    arr[h] = cells; arr.length = h + 1;
  }
  function lastMap() {
    const arr = G && lastMoves.get(G), m = {};
    const cells = arr && arr[G.history.length - 1];
    if (cells) for (const [x, y, t] of cells) if (!(m[x + ',' + y] === 'to')) m[x + ',' + y] = t;
    return m;
  }
  function setAnim(a) {
    markLast(a);
    if (FC.Sfx) FC.Sfx.action(a, FC.VIEW === 'gl' && !is2D() && a.kind === 'convert' ? 0.3 : FC.VIEW === 'gl' && !is2D() && a.kind === 'ranged' && FC.GL && FC.GL.shotDelay ? FC.GL.shotDelay((G.at(a.from[0], a.from[1]) || {}).type) : 0, G.players[G.turn].faction, (G.at(a.from[0], a.from[1]) || {}).type);   // у взятия своё вступление — трещины, пока фигура подходит   // в 3D удар звучит, когда фигура доходит до жертвы
    anim = { pid: a.pid, from: a.from, hit: (a.kind === 'capture' || a.kind === 'ranged' || a.kind === 'convert') ? (a.hits || [[a.x, a.y]]) : [], kind: a.kind };
  }
  // что подсвечивать на клетке: вид действия, похищенный ход, «особое» (тусклое), число действий
  function hlFor(acts) {
    const main = acts.filter(a => !a.ghost);
    const use = main.length ? main : acts;
    const kinds = use.map(a => a.kind);
    return {
      k: kinds.includes('pending') ? 'pending' : KIND_ORDER.find(kk => kinds.includes(kk)),
      stolen: use.some(a => a.stolen), ghost: !main.length, cnt: acts.length
    };
  }
  function renderBoard() {
    const b = $('board'); if (b) b.innerHTML = '';
    const pend = G.nextPending();
    const map = {};
    // предпросмотр сдвига линии: подсвечена только эта линия, на клетках — стрелки направления сдвига
    const arrows = {};
    // предпросмотр живёт, пока та же партия, та же позиция и та же выбранная фигура
    if (linePrev && (!ctx || !ctx.acts.includes(linePrev) || !linePrevKey || linePrevKey.G !== G || linePrevKey.k !== posKey() || ai[G.turn])) clearPreview();
    if (linePrev) {
      for (const [cx, cy] of linePrev.line) {
        if (linePrev.stay && linePrev.stay[0] === cx && linePrev.stay[1] === cy) continue;
        arrows[cx + ',' + cy] = linePrev.dir;
        map[cx + ',' + cy] = [linePrev];
      }
    }
    else if (pend && pend.kind === 'cells') for (const c of pend.cells) (map[c.x + ',' + c.y] = map[c.x + ',' + c.y] || []).push({ kind: 'pending' });
    // сдвиг линий: клетки мерцают (1 — всё доступное поле, 2 — линии выбранной клетки, 3 — сама клетка)
    const pulse = {};
    const la = !linePrev && !(pend && pend.kind === 'cells') ? shiftActs() : null;
    if (la) {
      const pick = shiftPick(la);
      if (pick) {
        for (const [cx, cy] of pick.line) {
          pulse[cx + ',' + cy] = 2;
          if (!(pick.stay && pick.stay[0] === cx && pick.stay[1] === cy)) arrows[cx + ',' + cy] = pick.dir;
        }
      } else if (shift.cell) {
        for (const a of la) if (onCellOf(a, shift.cell[0], shift.cell[1])) for (const [cx, cy] of a.line) pulse[cx + ',' + cy] = 2;
      } else for (const a of la) for (const [cx, cy] of a.line) pulse[cx + ',' + cy] = 1;
      if (shift.cell) pulse[shift.cell.join(',')] = 3;
    }
    if (linePrev || (pend && pend.kind === 'cells')) { }
    else if (ctx) {
      for (const a of ctx.acts) if (!(la && a.line)) for (const [cx, cy] of cellsOf(a)) (map[cx + ',' + cy] = map[cx + ',' + cy] || []).push(a);
      for (const a of (ctx.ghost || [])) for (const [cx, cy] of cellsOf(a)) (map[cx + ',' + cy] = map[cx + ',' + cy] || []).push(Object.assign({}, a, { ghost: true }));
      // 2-е нажатие на стрелка: подсветить всю зону выстрела (и пустые клетки, куда он может стрелять)
      if (sel && sel.mode === 'special') for (const [zx, zy] of (ctx.zones || [])) { const k = zx + ',' + zy; if (!map[k]) map[k] = [{ kind: 'zone' }]; }
    }
    const obst = new Set(ctx && !pend ? ctx.obstacles.map(o => o[0] + ',' + o[1]) : []);
    const th = threats();
    let mover = null, shot = null;
    const hits = new Set();
    if (anim) {
      const f = G.find(anim.pid);
      if (f && (f.x !== anim.from[0] || f.y !== anim.from[1])) mover = { pid: anim.pid, x: f.x, y: f.y, fx: anim.from[0], fy: anim.from[1], dx: anim.from[0] - f.x, dy: f.y - anim.from[1], kind: anim.kind };
      if (f && anim.kind === 'ranged') shot = { pid: anim.pid, x: f.x, y: f.y, hits: anim.hit };   // выстрел: фигура стоит, бьёт издалека
      for (const h of anim.hit) hits.add(h[0] + ',' + h[1]);
      anim = null;
    }
    // WebGL-поле: отдаём модель клеток рендереру three.js
    const LM = lastMap();
    const on = new Set();
    for (const k in map) { const hl = hlFor(map[k]); if (hl.k && hl.k !== 'zone') on.add(hl.k); if (hl.stolen) on.add('stolen'); }
    if (obst.size) on.add('block');
    if (G.curses.length) on.add('cursed');
    if (Object.keys(LM).length) on.add('last');
    renderLegend(on);
    if (FC.VIEW === 'gl' && !is2D()) {
      prev2d = null;
      const cells = [];
      for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
        const p = G.board[y][x], key = x + ',' + y, def = p ? G.def(p) : null;
        cells.push({
          x, y, p, def, threatened: !!(p && def.royal && th[p.owner]),
          cursed: G.curses.some(c => c.x === x && c.y === y),
          hl: map[key] ? hlFor(map[key]) : null, last: LM[key] || null, block: obst.has(key), boom: hits.has(key), arrow: arrows[key] || null, pulse: pulse[key] || 0
        });
      }
      const UM = underMap();
      for (const k in UM) for (const up of UM[k]) { const [x, y] = k.split(',').map(Number); cells.push({ x, y, p: up, def: G.def(up), sub: true, threatened: false }); }
      if (FC.Glitch) FC.Glitch.cells3d(G, cells, map, hlFor, LM);
      if (FC.GL) FC.GL.render({ cells, sel, mover, shot, turn: G.turn, game: G });
      renderMini(map, arrows, th, pulse, LM);
      return;
    }
    const UM2 = underMap();
    const FM = foreMarks();
    // эффекты 2D-доски (только на WebGL-странице): снаряд, вспышки и гибнущие фигуры рисуются в отдельном слое
    // поверх доски — его не стирает следующая перерисовка клеток
    const fx = FC.VIEW === 'gl' ? (shot ? shotKind2d(shot) : mover ? { k: 'melee', t: 0.22 } : null) : null;
    if (fx && hits.size) fx2d(b, fx, shot, hits, prev2d);
    const RG = FC.Glitch ? FC.Glitch.range(G) : null, lo = RG ? RG[0] : 0, hi = RG ? RG[1] : 7, n = hi - lo + 1;
    b.style.gridTemplateColumns = b.style.gridTemplateRows = n === 8 ? '' : `repeat(${n}, calc(var(--cs) * 8 / ${n}))`;
    const GH = FC.Glitch ? FC.Glitch.ghosts2d(G) : null;
    for (let y = hi; y >= lo; y--) for (let x = lo; x <= hi; x++) {
      const inside = x >= 0 && x < 8 && y >= 0 && y < 8;
      const d = document.createElement('div');
      d.className = 'cell ' + ((x + y) % 2 === 0 ? 'dark' : 'light') + (inside ? '' : ' ring');
      d.dataset.x = x; d.dataset.y = y;
      let h = '';
      if (x === 0 && inside) h += `<span class="rk">${y + 1}</span>`;
      if (y === 0 && inside) h += `<span class="fl">${'abcdefgh'[x]}</span>`;
      if (LM[x + ',' + y]) d.classList.add('last-' + LM[x + ',' + y]);
      if (G.curses.some(c => c.x === x && c.y === y)) { d.classList.add('cursed'); h += '<span class="curse">☠</span>'; }
      const p = inside ? G.board[y][x] : (FC.Glitch ? FC.Glitch.ringPiece(G, x, y) : null);
      for (const up of (UM2[x + ',' + y] || [])) h += pieceHTML(up, G.def(up), ' sub', false, '');
      if (GH && GH[x + ',' + y]) h += pieceHTML(GH[x + ',' + y], G.def(GH[x + ',' + y]), ' sub ghost', false, '');
      if (p) {
        const def = G.def(p);
        let cls = def.royal && th[p.owner] ? ' threatened' : '';
        if (sel && sel.x === x && sel.y === y) cls += ' lifted';
        let sty = '';
        if (mover && mover.x === x && mover.y === y) { cls += ' arrive'; sty = `;--mx:${mover.dx};--my:${mover.dy}`; }
        h += pieceHTML(p, def, cls, false, sty);
      }
      if (hits.has(x + ',' + y) && !fx) h += '<div class="boom"></div>';
      const acts = map[x + ',' + y];
      if (acts) {
        const hl = hlFor(acts);
        h += `<div class="hl k-${hl.k}${hl.stolen ? ' stolen' : ''}${hl.ghost ? ' ghost' : ''}${p ? ' occ' : ''}"></div>`;
        if (hl.cnt > 1) h += `<span class="cnt">${hl.cnt}</span>`;
      }
      if (obst.has(x + ',' + y)) h += '<div class="hl k-block"></div>';
      const fmk = FM && FM[x + ',' + y];
      if (fmk) h += `<div class="fore${fmk.to ? ' to' : ''}" style="--fc:${fmk.col}"></div>`;
      if (pulse[x + ',' + y]) h += `<div class="shp l${pulse[x + ',' + y]}"></div>`;
      const ar = arrows[x + ',' + y];
      if (ar) h += `<div class="lnarrow" style="transform:rotate(${Math.round(Math.atan2(-ar[1], ar[0]) * 180 / Math.PI)}deg)">➜</div>`;
      if (sel && sel.x === x && sel.y === y) d.classList.add(sel.mode === 'special' ? 'sel-special' : 'sel');
      d.innerHTML = h;
      b.appendChild(d);
    }
    // что стояло на доске — чтобы при следующем ходе показать, как гибнет взятая фигура
    prev2d = {};
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const p = G.board[y][x]; if (p) prev2d[x + ',' + y] = { p, def: G.def(p) }; }
  }
  let prev2d = null;
  // какой выстрел рисовать на 2D-доске и когда он попадает (с), — по типу стрелка, как в 3D
  function shotKind2d(shot) {
    const f = G.find(shot.pid), t = f && f.p.type;
    if (['archer', 'elite_archer', 'falconer', 'windwing'].includes(t)) return { k: 'bow', t: 0.4 };
    if (t === 'shaman') return { k: 'bolt', t: 0.12, col: '#7dff6a' };
    if (t === 'cherub') return { k: 'bolt', t: 0.12, col: '#ffc940' };
    if (t === 'archmage' || t === 'elf_queen') return { k: 'ice', t: 0.5 };
    if (t === 'skeleton_mage') return { k: 'necro', t: 0.6 };
    if (t === 'octopus') return { k: 'ink', t: 0.32 };
    if (t === 'obelisk') return { k: 'sink', t: 0.6 };
    if (t === 'priest') return { k: 'light', t: 0.5 };
    return { k: 'fire', t: 0.35 };
  }
  function fx2d(b, fx, shot, hits, prev) {
    const host = b.parentElement; if (!host || !b.clientWidth) return;
    const cs = b.clientWidth / 8, ox = b.offsetLeft + b.clientLeft, oy = b.offsetTop + b.clientTop;
    const L = document.createElement('div'); L.className = 'fx2d';
    L.style.cssText = `left:${ox}px;top:${oy}px;width:${cs * 8}px;height:${cs * 8}px;--cs:${cs}px;--t:${fx.t}s`;
    const at = (x, y) => [(x + 0.5) * cs, (7 - y + 0.5) * cs];
    let html = '';
    if (shot) {
      const [ax, ay] = at(shot.x, shot.y), [hx, hy] = at(shot.hits[0][0], shot.hits[0][1]);
      const dx = hx - ax, dy = hy - ay, ang = Math.atan2(dy, dx) * 180 / Math.PI;
      if (fx.k === 'bolt') {                                // ломаная молния от стрелка к цели, мерцает
        const n = Math.max(5, Math.round(Math.hypot(dx, dy) / cs * 3)), pts = [];
        for (let i = 0; i <= n; i++) { const k = i / n, j = i && i < n ? (Math.random() - 0.5) * cs * 0.35 : 0; pts.push(`${ax + dx * k - dy / Math.hypot(dx, dy) * j},${ay + dy * k + dx / Math.hypot(dx, dy) * j}`); }
        html += `<svg class="bolt2d" style="--col:${fx.col}" viewBox="0 0 ${cs * 8} ${cs * 8}"><polyline points="${pts.join(' ')}"/><polyline class="core" points="${pts.join(' ')}"/></svg>`;
      } else if (fx.k === 'light') {                        // Жрец: столб света бьёт в цель
        html += `<div class="beam2d" style="left:${hx}px;top:${hy}px"></div>`;
      } else if (fx.k === 'sink') {                         // Обелиск: под целью загорается пентаграмма
        html += `<div class="penta2d" style="left:${hx}px;top:${hy}px"></div><div class="penta2d own" style="left:${ax}px;top:${ay}px"></div>`;
      } else {                                              // снаряд летит: стрела, лёд, некромантия, чернила, огонь
        const del = fx.k === 'necro' ? 0.3 : fx.k === 'ink' ? 0.1 : fx.k === 'bow' ? 0.1 : 0;
        html += `<div class="proj2d k-${fx.k}" style="left:${ax}px;top:${ay}px;--dx:${dx}px;--dy:${dy}px;--ang:${ang}deg;--fly:${fx.t - del}s;--del:${del}s"><i></i></div>`;
        if (fx.k === 'necro') html += `<div class="charge2d" style="left:${ax}px;top:${ay}px"></div>`;
      }
    }
    for (const k of hits) {
      const [x, y] = k.split(',').map(Number), [cx, cy] = at(x, y);
      html += `<div class="hit2d k-${fx.k}" style="left:${cx}px;top:${cy}px"></div>`;
      const was = prev && prev[k], now = G.board[y][x];
      if (was && (!now || now.id !== was.p.id))             // взятая фигура гибнет в момент попадания
        html += `<div class="die2d${fx.k === 'sink' ? ' sink' : ''}" style="left:${cx - cs / 2}px;top:${cy - cs / 2}px">${pieceHTML(was.p, was.def, '', false, '')}</div>`;
    }
    L.innerHTML = html;
    host.appendChild(L);
    setTimeout(() => L.remove(), (fx.t + 1.6) * 1000);
  }
  /* ---------- 2D-карта (левый верхний угол 3D-экрана) ---------- */
  const HC = { move: '#22c55e', capture: '#ef4444', ranged: '#f97316', summon: '#a855f7', revive: '#14b8a6', convert: '#c084fc',
    special: '#3b82f6', pending: '#fbbf24', zone: '#fb923c' };
  let trainCache = { key: '', red: {}, green: {} };
  // сколько фигур стороны side бьют каждую клетку (каждая фигура считается один раз)
  // на каждую клетку по очереди ставится «пробная» фигура противника этой стороны, и считается, сколько фигур могут её взять
  function attackCounts(side) {
    const cnt = {}, actors = G.threatActors(side).map(o => [o.x, o.y]);
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      const orig = G.board[y][x];
      G.board[y][x] = { id: -7, type: 'pawn', owner: 1 - side, moved: true, cooldown: 0, bloodlust: 0, cursedTtl: 0, cursedBy: -1, stolen: null };
      let n = 0;
      try {
        for (const [ax, ay] of actors) {
          if (ax === x && ay === y) continue;
          let hit = false;
          for (const m of ['normal', 'special']) {
            for (const a of G.actionsFor(ax, ay, m, { threat: true, side }).acts)
              if ((a.kind === 'capture' || a.kind === 'ranged') && (a.hits || [[a.x, a.y]]).some(h => h[0] === x && h[1] === y)) { hit = true; break; }
            if (hit) break;
          }
          if (hit) n++;
        }
      } finally { G.board[y][x] = orig; }
      if (n) cnt[x + ',' + y] = n;
    }
    return cnt;
  }
  function renderMini(map, arrows, th, pulse, LM) {
    pulse = pulse || {}; LM = LM || {};
    const mm = $('minimap'); if (!mm || !SET.mm) return;
    const me = G.turn;
    let red = {}, green = {};
    if (SET.train && G.winner == null) {
      const key = [G.turnNo, G.turn, G.history.length, G.logs.length, SET.trThreat, SET.trDef].join(':');
      if (trainCache.key !== key || trainCache.G !== G) {
        try { trainCache = { key, G, red: SET.trThreat ? attackCounts(1 - me) : {}, green: SET.trDef ? attackCounts(me) : {} }; }
        catch (e) { console.warn('training', e); trainCache = { key, G, red: {}, green: {} }; }
      }
      red = trainCache.red; green = trainCache.green;
    }
    let h = '';
    const FMM = foreMarks();
    for (let y = 7; y >= 0; y--) for (let x = 0; x < 8; x++) {
      const k = x + ',' + y, p = G.board[y][x];
      let cls = 'mc ' + ((x + y) % 2 === 0 ? 'd' : 'l');
      if (sel && sel.x === x && sel.y === y) cls += ' sel' + (sel.mode === 'special' ? ' sp' : '');
      if (LM[k]) cls += ' last';
      let inner = '';
      if (pulse[k]) inner += `<span class="shp l${pulse[k]}"></span>`;
      const fmk = FMM && FMM[k];
      if (fmk) inner += `<span class="fore${fmk.to ? ' to' : ''}" style="--fc:${fmk.col}"></span>`;
      if (red[k]) inner += `<span class="tr red"></span><span class="tn red">${red[k]}</span>`;
      if (green[k]) inner += `<span class="tr green"></span><span class="tn green">${green[k]}</span>`;
      if (p) {
        const d = G.def(p), F = FC.FACTIONS[d.faction];
        const ic = FC.TOKEN_ICON ? FC.TOKEN_ICON(p, d, p.type === 'archon' ? 'abcdefgh'[x] + (y + 1) : null) : null;   // тот же значок, что на 2D-доске
        inner += `<span class="mp tk o${p.owner}${d.royal || d.royalLook ? ' roy' : ''}${d.royal && th[p.owner] ? ' chk' : ''}" style="--fc:${F.color}">` +
          (ic && ic.svg ? `<svg viewBox="0 0 100 100">${ic.svg}</svg>` : ic ? `${ic.glyph}︎` : d.glyph || (FC.ab ? FC.ab(d) : d.abbr)) + `</span>`;
      }
      const acts = map[k];
      if (acts) {
        const hl = hlFor(acts);
        inner += `<span class="mh ${p || hl.k === 'capture' ? 'ring' : 'dot'}${hl.ghost ? ' ghost' : ''}" style="--hc:${HC[hl.k] || '#fff'}"></span>`;
      }
      const ar = arrows[k];
      if (ar) inner += `<span class="mar" style="transform:rotate(${Math.round(Math.atan2(-ar[1], ar[0]) * 180 / Math.PI)}deg)">➜</span>`;
      h += `<div class="${cls}" data-x="${x}" data-y="${y}">${inner}</div>`;
    }
    mm.innerHTML = h;
  }
  function renderBanner() {
    const pend = G.nextPending();
    const th = threats();
    let s = `<b>Ход ${G.turnNo}</b> · ходят <span class="pc o${G.turn}">${FC.COLOR_NAME[G.turn]}</span> (${G.faction(G.turn).name})`;
    if (ai[G.turn]) s += ' · <i>думает компьютер…</i>';
    if (net) s = '🌐 ' + s + (G.turn === net.side ? ' · <b class="netme">ваш ход</b>' : ' · <i>ход соперника…</i>');
    if (pend) s =`<span class="pend">⚑ ${FC.COLOR_NAME[pend.owner]}: ${pend.text}</span>`;
    if (G.winner == null && G.players[G.turn].reviveDue) s += ' <span class="pend">· Король демонов пал: Призыватель должен принести жертву (2-е нажатие на Призывателя)</span>';
    if (th[G.turn] && G.winner == null) s += ' <span class="warn">⚠ ШАХ! Уведите лидера, закройтесь или уничтожьте атакующего (в том числе особой атакой)</span>';
    if (G.winner == null) {
      const dc = G.drawCounters();
      const quiet = dc.quietMoves >= 30 ? ` <span class="${dc.quietMoves >= 45 ? 'warn' : 'pend'}">· без взятий ${dc.quietMoves}/${FC.QUIET_MOVES_LIMIT}</span>` : '';
      const rep = dc.reps >= 2 ? ` <span class="warn">· позиция повторилась ${dc.reps}/${FC.REPETITION_LIMIT}</span>` : '';
      s += quiet + rep;
    }
    if (G.winner != null) s = `<b>Партия окончена.</b> ${G.winner === -1 ? 'Ничья' : 'Победа: ' + FC.COLOR_NAME[G.winner]} — ${G.winReason}`;
    $('banner').innerHTML = s;
  }
  function renderPlayers() {
    const th = threats();
    $('players').innerHTML = [0, 1].map(i => {
      const pl = G.players[i], F = G.faction(i);
      let extra = '';
      if (F.stealsMoves) {
        const st = G.pieces(i).filter(o => o.p.stolen).map(o => `${o.p.type === 'imp' ? 'Имп' : G.def(o.p).abbr} ${FC.sq(o.x, o.y)}: ${FC.PIECES[o.p.stolen].name}`);
        extra += `<div>Похищенные ходы 🎭: <b>${st.join('; ') || '—'}</b></div>`;
        if (pl.reviveDue) extra += '<div class="warn">Король демонов пал — нужно жертвоприношение</div>';
      }
      if (F.id === 'humans') {
        const pawns = G.pieces(i).filter(o => o.p.type === 'pawn').length;
        extra += `<div>Призыв Пешек: <b>${pl.pawnSummons || 0}/16</b> за партию · на доске <b>${pawns}/8</b></div>`;
      }
      if (F.id === 'undead') {
        const cnt = {}; pl.pool.forEach(t => cnt[t] = (cnt[t] || 0) + 1);
        extra += `<div>Скелетов на доске: <b>${G.pieces(i).filter(o => o.p.type === 'skeleton').length}/12</b></div>`;
        extra += `<div>Пул воскрешения: <b>${Object.keys(cnt).map(t => `${FC.PIECES[t].name} ×${cnt[t]}`).join(', ') || 'пусто'}</b></div>`;
        extra += `<div>Возрождение Лича (1 раз): <b>${pl.lichRevived ? 'уже использовано' : pl.queenCaptured ? 'доступно' : 'нет (ферзь врага не захвачен)'}</b></div>`;
      }
      return `<div class="pcard2${G.turn === i && G.winner == null ? ' active' : ''}" style="border-color:${F.color}">
        <div class="ph"><span class="pc o${i}">${FC.COLOR_NAME[i]}</span> · ${F.name}${ai[i] ? ' · 🤖' : ''}<span class="cntp">${G.pieces(i).length} фиг.</span></div>
        ${extra}${th[i] ? '<div class="warn">⚠ Шах</div>' : ''}</div>`;
    }).join('');
  }
  function renderInfo() {
    const el = $('info');
    const hasSel = !!(sel && G.at(sel.x, sel.y));
    if ($('pieceBtn')) {                     // WebGL-страница: кнопка карточки загорается при выборе фигуры
      $('pieceBtn').classList.toggle('hidden', !hasSel);
      if (!hasSel) setPanel(false);
    }
    if (!hasSel) {
      el.innerHTML = '<h3>Фигура</h3><p class="muted">Нажмите на свою фигуру: 1-е нажатие — обычные ходы, 2-е — особые способности. ' + (matchMedia('(pointer: coarse)').matches
        ? 'Нажмите на подсвеченную клетку, чтобы сделать ход. Нажатие мимо доски — снять выбор. Палец — вращать камеру, щипок — масштаб.'
        : 'Наведите на подсвеченную клетку, чтобы увидеть действие. Правый клик — снять выбор.') + '</p>';
      return;
    }
    const p = G.at(sel.x, sel.y), d = G.def(p), F = FC.FACTIONS[d.faction];
    const st = [];
    if (d.royal || d.royalLook) st.push('👑 Лидер');
    else { const l = G.leader(p.owner); if (l && l.p === p) st.push('👑 Последний лидер (Призыватель пал)'); }
    if (p.cooldown > 0) st.push('⏳ Перезарядка дальней атаки');
    else if (d.ranged) st.push('🎯 Дальняя атака готова');
    if (p.bloodlust > 0) st.push('🩸 Кровожадность');
    if (p.cursedTtl > 0) st.push('☠ Проклят');
    if (p.stolen) st.push(`🎭 Похищенный ход: «${FC.PIECES[p.stolen].name}»`);
    if (p.summoned) st.push('Призван / превращён');
    for (const [i, t] of statusIcons(p)) st.push(`${i} ${t}`);
    if (sel.own && p.owner !== G.turn) st.push('Фигура соперника под вашим контролем');
    const counts = {};
    for (const a of ctx.acts.concat(ctx.ghost || [])) counts[a.kind] = (counts[a.kind] || 0) + 1;
    const modeT = sel.mode === 'normal' ? 'Обычные действия (1-е нажатие)' : 'Особые способности (2-е нажатие)';
    const notes = ctx.notes.slice();
    if (sel.own && sel.mode === 'special' && !d.special && !p.stolen && !ctx.acts.length && !notes.length)
      notes.push('У этой фигуры нет отдельных способностей по 2-му нажатию — её особенности срабатывают при обычном ходе.');
    let hint = '';
    if (sel.own) hint = sel.mode === 'normal'
      ? (specialHint ? `<div class="hint2">✦ Особых действий: <b>${specialHint}</b> — они уже видны на поле мигающими маркерами, можно нажать сразу. Ещё одно нажатие на фигуру — подробный режим способностей.</div>`
        : (d.special || p.stolen ? '<div class="muted small">Нажмите на фигуру ещё раз — особые способности (сейчас недоступны, причина будет показана).</div>'
          : '<div class="muted small">Нажмите на фигуру ещё раз — снять выбор.</div>'))
      : '<div class="muted small">Нажмите на фигуру ещё раз — снять выбор.</div>';
    el.innerHTML = `<h3 style="color:${F.color}">${d.name}</h3>
      <div class="muted">${F.name} · ${FC.COLOR_NAME[p.owner]} · замена: ${FC.CLASS_NAME[d.cls]} · ${FC.sq(sel.x, sel.y)}</div>
      ${st.length ? `<div class="stl">${st.join(' · ')}</div>` : ''}
      <ul class="rules">${d.rules.map(r => `<li>${r}</li>`).join('')}</ul>
      ${(p.parts || []).map(cp => `<div class="muted small">+ в объединении: <b>${FC.PIECES[cp.type].name}</b> — ${FC.PIECES[cp.type].rules[0]}</div>`).join('')}
      ${$('pieceBtn') ? `<div class="schemes">${neonSchemes(p.type)}</div>` : ''}
      ${sel.own ? `<div class="mode ${sel.mode}">${modeT}</div>
      <div>${Object.keys(counts).map(k => `<span class="tag k-${k}">${FC.KINDS[k]}: ${counts[k]}</span>`).join(' ') || '<span class="muted">Нет доступных действий.</span>'}</div>` : ''}
      ${notes.map(n => `<div class="note">${n}</div>`).join('')}
      ${hint}`;
  }
  function renderLog() { if ($('logDock')) { renderHistory(); return; } $('log').innerHTML =G.logs.slice(-120).reverse().map(l => `<div>${l}</div>`).join(''); }
  const LEGEND = [['move', 'Перемещение'], ['capture', 'Ближнее взятие'], ['ranged', 'Дальняя атака'], ['summon', 'Призыв'], ['revive', 'Воскрешение'],
    ['convert', 'Превращение'], ['special', 'Особый ход'], ['stolen', 'Похищенный ход'], ['block', 'Препятствие'], ['pending', 'Выбор клетки']];
  // легенда показывает только те цвета, что горят на доске сейчас; нечего объяснять — легенда скрыта
  let legendKey = null;
  function renderLegend(on) {
    const el = $('legend'); if (!el) return;
    on = on || new Set();
    const key = [...on].sort().join(',');
    if (key === legendKey) return; legendKey = key;
    const items = LEGEND.filter(([k]) => on.has(k)).map(([k, t]) => `<span class="lg"><span class="sw k-${k}"></span>${t}</span>`);
    if (on.has('cursed')) items.push('<span class="lg"><span class="sw cursedsw">☠</span>Проклятая клетка</span>');
    if (on.has('last')) items.push('<span class="lg"><span class="sw k-last"></span>Последний ход</span>');
    el.innerHTML = items.join('');
    el.classList.toggle('empty', !items.length);
  }
  function onHover(e) {
    const c = e.target.closest('.cell');
    if (!c) { $('tip').classList.add('hidden'); return; }
    hoverAt(+c.dataset.x, +c.dataset.y, e.clientX, e.clientY);
  }
  function hoverAt(x, y, cx, cy) {
    const tip = $('tip');
    if (!G || x == null || !SET.tips) { tip.classList.add('hidden'); return; }
    const lines = [];
    const pend = G.nextPending();
    if (pend && pend.kind === 'cells' && pend.cells.some(q => q.x === x && q.y === y)) lines.push('<b>Выбрать эту клетку</b>');
    else if (ctx) {
      for (const a of ctx.acts) if (a.x === x && a.y === y) lines.push(`<span class="tag k-${a.stolen ? 'stolen' : a.kind}">${FC.KINDS[a.kind]}</span> ${a.label}`);
      for (const a of (ctx.ghost || [])) if (a.x === x && a.y === y) lines.push(`<span class="tag k-${a.stolen ? 'stolen' : a.kind}">${FC.KINDS[a.kind]}</span> ${a.label} <span class="muted">(особое действие)</span>`);
    }
    const p = G.at(x, y);
    if (p) lines.push(`<span class="muted">${G.name(p)} (${FC.COLOR_NAME[p.owner]})${p.stolen ? ' · 🎭 ' + FC.PIECES[p.stolen].name : ''}</span>`);
    if (G.curses.some(q => q.x === x && q.y === y)) lines.push('<span class="muted">☠ Проклятая клетка</span>');
    if (!lines.length) { tip.classList.add('hidden'); return; }
    tip.innerHTML = lines.join('<br>');
    tip.style.left = (cx + 16) + 'px'; tip.style.top = (cy + 16) + 'px';
    tip.classList.remove('hidden');
  }

  /* ---------- справочник: карточки фигур ---------- */
  // инфографика в карточке выбранной фигуры: столько схем, сколько нужно (ходы, взятие, выстрелы, способность)
  const SCHEMES = [
    ['Ходы', { modes: ['normal'], move: ['move'], atk: [] }],
    ['Взятие (пожирание)', { modes: ['normal'], move: [], atk: ['capture', 'convert'] }],
    ['Выстрелы', { modes: ['normal', 'special'], move: [], atk: ['ranged'] }],
    ['Способность — 2-е нажатие', { modes: ['special'], move: ['move', 'summon', 'special'], atk: ['capture', 'convert'] }]
  ];
  const schCache = {};
  function neonSchemes(type) {
    if (schCache[type]) return schCache[type];
    let h = '';
    for (const [title, opt] of SCHEMES) {
      let r; try { r = diagram(type, opt); } catch (e) { continue; }
      if (r.empty) continue;
      h += `<div class="neon">${r.html}<div class="neon-cap">${title}</div></div>`;
    }
    return schCache[type] = h || neonDiagram(type);
  }
  function diagram(type, opt) {
    const d = FC.PIECES[type];
    const O = opt || { modes: ['normal', 'special'], move: ['move', 'summon', 'special'], atk: ['capture', 'ranged', 'convert'] };
    const g = new FC.Game('humans', 'humans');
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) g.board[y][x] = null;
    g.players[0].faction = d.faction;
    g.players[0].queenCaptured = true;
    const start = d.cls === 'pawn' && !!d.promote;
    const px = 3, py = start ? 1 : 3;
    const mk = () => g.spawn(type, 0, px, py, { moved: !start, bloodlust: 1 });
    const move = {}, atk = {};
    mk();
    for (const m of O.modes)
      for (const a of g.actionsFor(px, py, m).acts)
        if (O.move.includes(a.kind) && !(a.x === px && a.y === py)) move[a.x + ',' + a.y] = a.kind;
    if (O.atk.length) for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
      if (x === px && y === py) continue;
      g.board[y][x] = { id: -5, type: 'pawn', owner: 1, moved: true, cooldown: 0, bloodlust: 0, cursedTtl: 0, cursedBy: -1, stolen: null };
      for (const m of O.modes)
        for (const a of g.actionsFor(px, py, m).acts) {
          if (!O.atk.includes(a.kind)) continue;
          if ((a.hits || [[a.x, a.y]]).some(h => h[0] === x && h[1] === y)) {
            const prev = atk[x + ',' + y];
            if (!prev || a.kind === 'capture') atk[x + ',' + y] = a.kind;
          }
        }
      g.board[y][x] = null;
    }
    const piece = g.at(px, py);
    let h = '<div class="dia">';
    for (let y = 7; y >= 0; y--) for (let x = 0; x < 8; x++) {
      const k = x + ',' + y;
      let inner = '';
      if (x === px && y === py) inner = pieceHTML(Object.assign({}, piece, { bloodlust: 0 }), d, ' mini', true);
      else {
        if (atk[k]) inner += `<span class="da a-${atk[k]}"></span>`;
        if (move[k]) inner += `<span class="dm m-${move[k]}"></span>`;
      }
      h += `<div class="dc ${(x + y) % 2 === 0 ? 'dark' : 'light'}">${inner}</div>`;
    }
    h += '</div>';
    // без параметров — как раньше (справочник фигур): просто разметка схемы
    return opt ? { html: h, empty: !Object.keys(move).length && !Object.keys(atk).length } : h;
  }
  function openCards() {
    const ids = Object.keys(FC.FACTIONS);
    const tabs = $('cardTabs');
    tabs.innerHTML = ids.map(id => `<button data-f="${id}" style="--fc:${FC.FACTIONS[id].color}">${FC.FACTIONS[id].name}</button>`).join('');
    const show = id => {
      for (const b of tabs.children) b.classList.toggle('on', b.dataset.f === id);
      const F = FC.FACTIONS[id];
      const types = [...new Set([F.pawn].concat(F.back))];
      for (const t of Object.keys(FC.PIECES)) if (FC.PIECES[t].faction === id && !types.includes(t) && !FC.PIECES[t].hidden) types.push(t);
      $('cardList').innerHTML = `<p class="fdesc2" style="border-color:${F.color}">${F.desc}</p>` + types.map(t => {
        const d = FC.PIECES[t];
        const tags = [d.royal ? '👑 лидер' : '', d.ranged ? '🎯 дальняя атака' : '', d.promote ? 'превращается' : ''].filter(Boolean).join(' · ');
        return `<div class="pcard3" style="--fc:${F.color}">
          <div class="ch"><h3>${d.name}</h3><span class="muted small">замена: ${FC.CLASS_NAME[d.cls]}${tags ? ' · ' + tags : ''}</span></div>
          <div class="cb">${diagram(t)}<ul class="rules">${d.rules.map(r => `<li>${r}</li>`).join('')}</ul></div></div>`;
      }).join('');
    };
    for (const b of tabs.children) b.onclick = () => show(b.dataset.f);
    show(G ? G.players[G.turn].faction : ids[0]);
    $('cards').classList.remove('hidden');
  }

  window.addEventListener('DOMContentLoaded', init);
  FC.UI = {
    get G() { return G; }, get ai() { return ai; }, get netSide() { return net ? net.side : null; }, onRender: null, toast: (m, i) => toast(m, i),
    // для автопроверки 2D-эффектов: выстрел фигурой с клетки (x,y) по клетке (tx,ty), фигура-цель не трогается
    fx2dTest: (x, y, tx, ty, type) => { const p = G.at(x, y); if (!p) return null; const was = p.type; if (type) p.type = type;
      const k = shotKind2d({ pid: p.id }); p.type = was; fx2d($('board'), k, { pid: p.id, x, y, hits: [[tx, ty]] }, new Set([tx + ',' + ty]), null); return k; },
    // для WebGL-поля: клик, наведение и снятие выбора по координатам клетки
    click: (x, y) => { if (performance.now() < swallowUntil) return; onCell(x, y); },
    hover: (x, y, cx, cy) => hoverAt(x, y, cx, cy),
    deselect: () => { sel = null; ctx = null; if (G) render(); }
  };
})(window.FC);
