'use strict';
/* FRACTION CHESS — чат реплик (REPLICAS.md, ECONOMY.md раздел 8).
   В партии с живым соперником (онлайн-игра с другом) кнопка 💬 открывает список реплик лидера своей фракции:
   8 бесплатных (новые, простые) и платные — уже озвученные реплики, которые покупаются за Власть (40 👑, набор лидера — 500 👑).
   Реплика звучит и показывается облачком у обоих игроков. Своего текста нет — только готовые реплики.
   Пока нет сервера экономики, купленных реплик нет: платные видны с замком и ценой.
   Защита от спама: не чаще раза в 5 с и не больше 3 за 30 с. Соперника можно заглушить (запоминается).
   Сообщение по сети: { t: 'chat', k: 'f3' | 'p:intro_0' }.
   FC.Chat.sync(G, net) — из render() в ui.js; FC.Chat.receive(m, side) — сообщение соперника. */
(function (FC) {
  const LS = (() => { try { return localStorage; } catch (e) { return null; } })();
  const PRICE = 40, PACK = 500;

  // бесплатные реплики: 8 смыслов × 10 лидеров; файлы voice/<фракция>/chat_<номер>.<ext>
  const FREE_MEAN = ['Привет', 'Удачи', 'Хороший ход', 'Ой', 'Думаю', 'Спасибо', 'Хорошая партия', 'Ещё одну?'];
  const FREE = {
    humans: ['Приветствую!', 'Удачи в бою!', 'Достойный ход.', 'Ой!', 'Дай подумать…', 'Благодарю!', 'Славная партия!', 'Ещё одну?'],
    orcs: ['Э! Привет!', 'Удачи! Она тебе нужна!', 'Хороший ход! Почти как у орка!', 'Ай!', 'Щас подумаю… Думать — тяжело!', 'Шпашибо!', 'Хорошая драка!', null],     // 8-ю («Ещё! ВААГХ!») автор убрал 09.12.2026
    demons: ['Приветствую, смертный.', 'Удачи. Она тебе понадобится.', 'Неплохой ход… для смертного.', 'Ой!', 'Тсс. Я обдумываю план.', 'Благодарю… МУА-ХА-ХА!', 'Достойная партия. Почти.', 'Ещё партию? Мой план не окончен!'],
    undead: ['Здравствуй, живой.', 'Удачи. Хотя она ничего не изменит.', 'Хороший ход.', 'Любопытно.', 'Подожди. Я никуда не спешу.', 'Благодарю.', 'Хорошая партия.', 'Ещё одну? У меня есть вечность.'],
    dwarves: ['Здорово, путник!', 'Удачи! Крепкой стали!', 'Добрый ход! По-дварфски!', 'Ох, борода!', 'Дай подумать… Крепко подумать.', 'Спасибо! С меня пиво.', 'Славная битва!', 'Ещё одну? Я только разогрелся!'],
    elves: ['Приветствую.', 'Удачи. Хоть она тебе и не поможет.', 'Неплохо… для тебя.', 'Ах!', 'Тише. Я думаю.', 'Благодарю.', 'Изящная партия.', 'Ещё одну? Так и быть.'],
    chthon: ['Приветствую тебя я.', 'Удача тебе понадобится.', 'Неплох ход твой.', 'Хм?!', 'Думаю я. Жди.', 'Благодарю тебя я.', 'Хороша партия была.', 'Ещё партию сыграть желаешь?'],
    angels: ['Мир тебе!', 'Удачи — и света.', 'Хороший ход. От души.', 'Ой!', 'Дай мне подумать…', 'Благодарю тебя.', 'Хорошая партия. Спасибо.', 'Ещё одну? С радостью.'],
    fishfolk: ['Приветствуем.', 'Удачи. Море изменчиво.', 'Хороший ход. Мы заметили.', 'Ох!', 'Тише. Мы думаем.', 'Благодарим.', 'Хорошая партия.', 'Ещё одну? Мы не торопимся.'],
    gallars: ['Трастфуйте!', 'Утатши!', 'Хороший хот!', 'Ой!', 'Потоштите, я тумаю…', 'Спасипо!', 'Хорошая партия!', 'Ещё отну? Тля науки!']
  };
  // у этих фракций записи проходят обработку голоса и хранятся в Opus/WebM
  const EXT = { demons: 'webm', angels: 'webm', fishfolk: 'webm', chthon: 'webm' };
  const freeVoice = (f, i) => 'voice/' + f + '/chat_' + i + '.' + (EXT[f] || 'mp3');

  // платные: имена уже озвученных записей voice/<фракция>/<имя>.* (текст берётся из FC.VOICE_LINES)
  const PAID = {
    humans: ['intro_0', 'intro_2', 'good_1', 'good_2', 'bad_1', 'bad_2', 'check_0', 'take_2', 'lost_2', 'win_1', 'lose_1', 'formation_0', 'formation_2'],
    orcs: ['intro_0', 'intro_1', 'intro_2', 'good_0', 'good_2', 'bad_0', 'bad_1', 'bad_2', 'take_0', 'take_2', 'lost_1', 'blunder_1', 'check_0', 'check_1', 'win_0', 'win_1', 'lose_0', 'lose_1'],
    demons: ['intro_0', 'intro_1', 'intro_2', 'good_0', 'good_1', 'good_2', 'bad_0', 'bad_1', 'bad_2', 'lost_1', 'check_1', 'checked_0', 'checked_1', 'win_0', 'win_1', 'lose_0', 'lose_1', 'useStolen_2', 'revive_2', 'vs_demons_3'],
    undead: ['intro_0', 'intro_1', 'intro_3', 'intro_4', 'good_0', 'good_1', 'good_3', 'good_5', 'bad_0', 'bad_1', 'bad_3', 'check_1', 'check_2', 'checked_1', 'win_0', 'win_2', 'lose_0', 'lose_1', 'take_4', 'extra_2'],
    dwarves: ['intro_0', 'intro_2', 'good_0', 'good_2', 'bad_0', 'bad_1', 'bad_2', 'take_1', 'lost_2', 'check_0', 'check_1', 'checked_0', 'win_0', 'win_1', 'lose_0', 'lose_1', 'extra_0', 'extra_1', 'extra_4'],
    elves: ['intro_0', 'intro_1', 'intro_3', 'intro_4', 'good_0', 'good_1', 'good_3', 'good_5', 'bad_0', 'bad_3', 'bad_4', 'check_1', 'check_2', 'checked_1', 'checked_2', 'win_0', 'win_2', 'lose_0', 'lose_2', 'take_2', 'lost_1', 'extra_0', 'extra_1', 'extra_2', 'extra_5'],
    chthon: ['intro_0', 'intro_1', 'intro_2', 'good_1', 'bad_0', 'bad_1', 'bad_2', 'check_0', 'check_1', 'checked_0', 'win_0', 'win_1', 'lose_0', 'lose_1', 'lost_2', 'extra_1', 'extra_2', 'extra_3', 'warp_2'],
    angels: ['intro_0', 'intro_2', 'intro_3', 'intro_4', 'good_1', 'good_2', 'good_4', 'bad_1', 'bad_5', 'check_0', 'check_2', 'checked_1', 'win_1', 'win_2', 'lose_0', 'lose_1', 'extra_1', 'extra_2', 'extra_3'],
    fishfolk: ['intro_0', 'intro_1', 'intro_3', 'good_0', 'good_1', 'good_3', 'bad_0', 'bad_1', 'bad_3', 'check_0', 'check_1', 'checked_0', 'checked_1', 'win_0', 'win_1', 'lose_0', 'lose_1', 'take_2', 'illusion_1'],
    gallars: ['intro_1', 'intro_4', 'good_0', 'good_5', 'bad_0', 'bad_1', 'bad_3', 'bad_4', 'check_2', 'checked_2', 'win_0', 'win_2', 'lose_0', 'lose_1', 'lose_2', 'extra_0', 'extra_2', 'extra_5', 'rollback_0',
      'oleg_intro_0', 'oleg_intro_2', 'oleg_good_1', 'oleg_good_2', 'oleg_bad_0', 'oleg_bad_2', 'oleg_check_0', 'oleg_checked_0', 'oleg_win_0', 'oleg_lose_1', 'oleg_foeBlunder_2', 'oleg_lost_2', 'oleg_draw']
  };
  // текст и запись платной реплики по имени файла
  let byFile = null;
  function paidLine(f, id) {
    if (!byFile) {
      byFile = {};
      for (const [t, path] of Object.entries(FC.VOICE_LINES || {})) {
        const m = /^voice\/([^/]+)\/(.+)\.(mp3|webm|wav)$/.exec(path);
        if (m && !byFile[m[1] + '/' + m[2]]) byFile[m[1] + '/' + m[2]] = { text: t, voice: path };
      }
    }
    return byFile[f + '/' + id] || null;
  }

  // купленное: пока нет сервера экономики — список на устройстве (наполнится, когда появится магазин)
  const owned = () => { try { return new Set(JSON.parse(LS && LS.getItem('fc.chat.owned') || '[]')); } catch (e) { return new Set(); } };
  let muted = !!(LS && LS.getItem('fc.chat.mute') === '1');
  const setMuted = v => { muted = v; if (LS) LS.setItem('fc.chat.mute', v ? '1' : '0'); };

  // одна реплика по ключу: { text, voice, paid }
  function resolve(f, k) {
    if (!FREE[f] || typeof k !== 'string') return null;
    let m = /^f([0-7])$/.exec(k);
    if (m && FREE[f][+m[1]]) return { text: FREE[f][+m[1]], voice: freeVoice(f, +m[1]), paid: false };
    m = /^p:([\w]+)$/.exec(k);
    if (m && PAID[f].includes(m[1])) { const l = paidLine(f, m[1]); return l && Object.assign({ paid: true }, l); }
    return null;
  }

  // показать и озвучить реплику стороны side
  let G = null, net = null;
  function show(side, k) {
    if (!G) return;
    const f = G.players[side].faction, l = resolve(f, k);
    if (!l || !FC.Talk) return;
    const mine = net && side === net.side;
    FC.Talk.say([{ who: FC.Chars.speaker(f), side: mine ? 'left' : 'right', text: l.text, voice: l.voice }], { modal: false, auto: 2000 });
  }

  /* ---------- спам ---------- */
  const sent = [];
  function canSend() {
    const now = Date.now();
    while (sent.length && now - sent[0] > 30000) sent.shift();
    if (sent.length && now - sent[sent.length - 1] < 5000) return 'Не чаще раза в 5 секунд';
    if (sent.length >= 3) return 'Не больше 3 реплик за 30 секунд';
    return '';
  }
  // соперник: те же ограничения, лишнее молча отбрасываем
  const got = [];
  function acceptIn() {
    const now = Date.now();
    while (got.length && now - got[0] > 30000) got.shift();
    if ((got.length && now - got[got.length - 1] < 4000) || got.length >= 3) return false;
    got.push(now); return true;
  }

  /* ---------- окно ---------- */
  let btn = null, panel = null;
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  function ensure() {
    if (btn) return;
    const host = document.getElementById('sideBtns'); if (!host) return;
    btn = document.createElement('button');
    btn.id = 'chatBtn'; btn.className = 'hudbtn hidden'; btn.title = 'Чат реплик'; btn.setAttribute('aria-label', 'Чат реплик');
    btn.innerHTML = '<svg viewBox="0 0 24 24"><path d="M4 5h16v11H9l-5 4z"/></svg>';
    btn.onclick = e => { e.stopPropagation(); toggle(); };
    host.appendChild(btn);
    panel = document.createElement('div');
    panel.id = 'chatPanel'; panel.className = 'hudpanel hidden';
    document.getElementById('game').appendChild(panel);
    panel.addEventListener('click', e => e.stopPropagation());
    document.addEventListener('click', () => panel.classList.add('hidden'));
  }
  function toggle() {
    if (!panel.classList.contains('hidden')) { panel.classList.add('hidden'); return; }
    fill(); panel.classList.remove('hidden');
  }
  function fill() {
    const f = G.players[net.side].faction, F = FC.FACTIONS[f], own = owned();
    const paid = PAID[f].map(id => ({ id, l: paidLine(f, id) })).filter(o => o.l);
    const left = paid.filter(o => !own.has(f + '/' + o.id)).length;
    panel.innerHTML = `<div class="chHead"><b>Чат реплик</b><small>${esc(F.name)}</small><button class="xbtn" aria-label="Закрыть">✕</button></div>
      <div class="chList">
        <div class="chSec">Бесплатные</div>
        ${FREE[f].map((t, i) => !t ? '' : `<button class="chLine" data-k="f${i}" title="${esc(FREE_MEAN[i])}">${esc(t)}</button>`).join('')}
        <div class="chSec">Реплики лидера <small>${left ? `${PRICE} 👑 за реплику · все ${left} — ${PACK} 👑` : 'все куплены'}</small></div>
        ${paid.map(o => own.has(f + '/' + o.id)
          ? `<button class="chLine" data-k="p:${o.id}">${esc(o.l.text)}</button>`
          : `<button class="chLine locked" data-lock="1" title="Покупается за ${PRICE} 👑 Власти">🔒 ${esc(o.l.text)} <i>${PRICE} 👑</i></button>`).join('')}
      </div>
      <label class="chMute"><input type="checkbox" ${muted ? 'checked' : ''}> Заглушить соперника</label>
      <div class="chNote"></div>`;
    panel.querySelector('.xbtn').onclick = () => panel.classList.add('hidden');
    panel.querySelector('.chMute input').onchange = e => setMuted(e.target.checked);
    const note = panel.querySelector('.chNote');
    for (const b of panel.querySelectorAll('.chLine')) b.onclick = () => {
      if (b.dataset.lock) { note.textContent = 'Магазин откроется позже: реплики лидера будут продаваться за Власть.'; return; }
      const why = canSend(); if (why) { note.textContent = why; return; }
      const m = { t: 'chat', k: b.dataset.k };
      if (!FC.Net || !FC.Net.send(m)) { note.textContent = 'Нет связи с соперником'; return; }
      sent.push(Date.now());
      show(net.side, b.dataset.k);
      panel.classList.add('hidden');
    };
  }

  // вызывается при каждой перерисовке партии
  function sync(g, n) {
    G = g; net = n || null;
    ensure(); if (!btn) return;
    const on = !!(G && net && !net.ranked);          // рейтинговая игра — когда сервер будет пересылать чат
    btn.classList.toggle('hidden', !on);
    if (!on && panel) panel.classList.add('hidden');
  }
  function receive(m) {
    if (!G || !net || muted || !acceptIn()) return;
    show(1 - net.side, m.k);
  }

  FC.Chat = { sync, receive, resolve, FREE, PAID, freeVoice, get muted() { return muted; }, set muted(v) { setMuted(!!v); } };
})(window.FC);
