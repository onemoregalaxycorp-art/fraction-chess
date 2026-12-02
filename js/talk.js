'use strict';
/* FRACTION CHESS — реплики персонажей во всплывающем окне.
   Снизу экрана выезжает портрет персонажа в рамке с именем, рядом — «облачко», где реплика печатается по буквам.
   Используется в обучении, а дальше — в открытии фракций и приключениях.

   FC.Talk.say(lines, opts) → Promise        диалог: реплики по очереди, нажатие — дальше (ждёт игрока)
   FC.Talk.bark(who, text, opts) → Promise   короткая фраза во время партии: исчезает сама, игру не останавливает
   FC.Talk.scene(id, lines | ctx => lines)   зарегистрировать именованную сцену (обучение, приключения)
   FC.Talk.play(id, ctx, opts) → Promise     проиграть сцену
   FC.Talk.skip()                            закрыть текущий диалог

   Реплика: { who, text, side: 'left' | 'right', voice: 'путь/к/файлу.mp3', mood: 'angry' | 'happy' | ... }
   who: тип фигуры ('xal', 'lich'…) — имя, цвет фракции и значок берутся из правил,
        или объект { name, color, glyph, img, title } — для персонажей, которых нет на доске.
   opts: { modal: true (затемнить и ждать), auto: мс (сам листать через столько после конца текста) }
   Портреты-картинки: FC.Talk.portraits['xal'] = 'portraits/xal.png' (пока их нет — рисуется значок фигуры). */
(function (FC) {
  const LS = typeof localStorage !== 'undefined' ? localStorage : null;
  const prefs = {
    voice: LS ? LS.getItem('fc.talk.voice') === '1' : false,          // голос (синтез речи браузера) — по умолчанию выключен
    cps: 45                                                            // скорость печати, букв в секунду
  };
  const portraits = {};
  const scenes = {};

  function who(w) {
    if (typeof w === 'string' && FC.PIECES && FC.PIECES[w]) {
      const d = FC.PIECES[w], F = FC.FACTIONS && FC.FACTIONS[d.faction];
      return { key: w, name: d.talkName || d.name, title: F ? F.name : '', color: F ? F.color : '#a78bfa', glyph: d.glyph || (FC.GLYPH && FC.GLYPH[d.cls]) || '?', img: portraits[w] };
    }
    const o = Object.assign({ name: '', title: '', color: '#a78bfa', glyph: '✦' }, w || {});
    o.key = o.key || o.name;
    if (!o.img && portraits[o.key]) o.img = portraits[o.key];
    return o;
  }
  const esc = s => String(s).replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]);

  /* ---------- окно ---------- */
  let root = null;
  function ensure() {
    if (root) return root;
    root = document.createElement('div');
    root.id = 'talk';
    root.className = 'hidden';
    root.innerHTML = `<div class="talk-dim"></div>
      <div class="talk-stage"></div>
      <div class="talk-bar"><button class="talk-voice" title="Голос персонажей"></button><button class="talk-skip">Пропустить ⏭</button></div>`;
    document.body.appendChild(root);
    root.querySelector('.talk-skip').onclick = e => { e.stopPropagation(); skip(); };
    const vb = root.querySelector('.talk-voice');
    const vset = () => { vb.textContent = prefs.voice ? '🔊' : '🔇'; vb.classList.toggle('on', prefs.voice); };
    vset();
    vb.onclick = e => {
      e.stopPropagation(); prefs.voice = !prefs.voice; if (LS) LS.setItem('fc.talk.voice', prefs.voice ? '1' : '0'); vset();
      if (!prefs.voice) stopVoice(); else if (dlg && dlg.line) speak(dlg.line, dlg.who);
    };
    root.addEventListener('click', () => { if (dlg) advance(); });
    document.addEventListener('keydown', e => {
      if (!dlg || !dlg.modal) return;
      if (e.key === 'Escape') { skip(); e.preventDefault(); }
      else if (e.key === ' ' || e.key === 'Enter') { advance(); e.preventDefault(); }
    });
    return root;
  }

  // карточка персонажа: портрет + имя + облачко
  function card(w, side) {
    const c = document.createElement('div');
    c.className = 'talk-card ' + (side === 'right' ? 'side-r' : 'side-l');
    c.style.setProperty('--c', w.color);
    // портрет: строка (картинка в круге) или { src, pop: true } — персонаж на прозрачном фоне «вылезает» головой за круг
    const P = typeof w.img === 'string' ? { src: w.img } : w.img;
    if (P && P.pop) c.classList.add('pop');
    const art = !P ? `<span class="talk-glyph">${esc(w.glyph)}</span>` : `<img class="in" src="${esc(P.src)}" alt="">`;
    c.innerHTML = `<div class="talk-por"><div class="talk-art"><div class="talk-frame">${art}</div>${P && P.pop ? `<img class="out" src="${esc(P.src)}" alt="">` : ''}</div>
        <div class="talk-name">${esc(w.name)}${w.title ? `<small>${esc(w.title)}</small>` : ''}</div></div>
      <div class="talk-bubble"><div class="talk-text"></div><div class="talk-next">▼</div></div>`;
    return c;
  }

  /* ---------- голос ---------- */
  let audio = null;
  function stopVoice() {
    if (audio) { audio.pause(); audio = null; }
    if (typeof speechSynthesis !== 'undefined') speechSynthesis.cancel();
  }
  // записи для текста реплики: целиком или «основная + добавка» (line() иногда дописывает фразу из extra через пробел)
  function recordings(text) {
    const V = FC.VOICE_LINES; if (!V || !text) return null;
    if (V[text]) return [V[text]];
    for (let i = text.indexOf(' '); i > 0; i = text.indexOf(' ', i + 1)) {
      const a = V[text.slice(0, i)], b = V[text.slice(i + 1)];
      if (a && b) return [a, b];
    }
    return null;
  }
  // записи по очереди; done — когда доиграла последняя (или не смогла заиграть)
  function playChain(list, done) {
    const next = () => {
      if (!list.length) { audio = null; if (done) done(); return; }
      try {
        const a = audio = new Audio(list.shift());
        const go = () => { if (audio === a) next(); };
        a.onended = go; a.onerror = go; a.play().catch(go);
      } catch (e) { next(); }
    };
    next();
  }
  // голос реплики. Пока он звучит, сам диалог дальше не листается (см. autoNext): фраза не обрывается на конце
  function speak(line, w) {
    stopVoice();
    const d = dlg, done = () => { if (d && dlg === d && d.line === line && d.voicing) { d.voicing = false; autoNext(); } };
    if (d) d.voicing = false;
    const rec = line.voice ? [].concat(line.voice) : recordings(line.text);   // записанная озвучка: своя у реплики или по тексту (js/characters.js)
    if (rec) { if (d) d.voicing = true; playChain(rec.slice(), done); return; }   // записанная озвучка — всегда
    if (!prefs.voice || typeof speechSynthesis === 'undefined' || typeof SpeechSynthesisUtterance === 'undefined') return;
    const u = new SpeechSynthesisUtterance(String(line.text).replace(/<[^>]+>/g, ''));
    u.lang = 'ru-RU';
    const ru = speechSynthesis.getVoices().filter(v => /^ru/i.test(v.lang));
    if (ru.length) u.voice = ru[hash(w.key) % ru.length];
    // у каждого персонажа свой тембр: высота голоса зависит от имени
    u.pitch = 0.6 + (hash(w.key) % 9) / 10; u.rate = 1.02;
    if (d) d.voicing = true;
    u.onend = done; u.onerror = done;
    speechSynthesis.speak(u);
  }
  const hash = s => { let h = 7; for (const ch of String(s || '')) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h; };

  /* ---------- диалог ---------- */
  let dlg = null;           // текущий диалог
  const queue = [];         // диалоги, ждущие очереди

  function say(lines, opts) {
    lines = (Array.isArray(lines) ? lines : [lines]).filter(l => l && l.text);
    if (!lines.length) return Promise.resolve();
    return new Promise(res => {
      queue.push({ lines, opts: Object.assign({ modal: true }, opts || {}), res });
      if (!dlg) next();
    });
  }
  function bark(w, text, opts) {
    return say([{ who: w, text, side: (opts && opts.side) || 'left' }], Object.assign({ modal: false, auto: 2600 }, opts || {}));
  }

  function next() {
    const d = queue.shift();
    if (!d) { hide(); return; }
    ensure();
    // короткие фразы не прерывают длинный диалог, а ждут; длинный диалог сбрасывает недоигранные короткие
    dlg = { lines: d.lines, i: -1, res: d.res, modal: d.opts.modal, auto: d.opts.auto, cards: {}, timer: null, typing: null };
    root.classList.remove('hidden', 'out');
    root.classList.toggle('modal', !!dlg.modal);
    root.querySelector('.talk-stage').innerHTML = '';
    root.querySelector('.talk-skip').style.display = dlg.modal ? '' : 'none';
    advance();
  }

  function advance() {
    if (!dlg) return;
    clearTimeout(dlg.timer);
    // текст ещё печатается — сначала допечатать
    if (dlg.typing) { dlg.typing(true); return; }
    dlg.i++;
    if (dlg.i >= dlg.lines.length) { finish(); return; }
    const line = dlg.lines[dlg.i], w = who(line.who), side = line.side === 'right' ? 'right' : 'left';
    const stage = root.querySelector('.talk-stage');
    // одна карточка на сторону: новый говорящий на той же стороне — карточка меняется
    let c = dlg.cards[side];
    if (!c || c.dataset.key !== w.key) {
      if (c) { c.classList.add('leave'); const old = c; setTimeout(() => old.remove(), 260); }
      c = card(w, side); c.dataset.key = w.key; stage.appendChild(c);
      dlg.cards[side] = c;
      void c.offsetWidth; c.classList.add('in');
    }
    for (const k in dlg.cards) dlg.cards[k].classList.toggle('speaking', dlg.cards[k] === c);
    c.classList.toggle('mood-angry', line.mood === 'angry');
    c.classList.toggle('mood-happy', line.mood === 'happy');
    c.classList.remove('done');
    dlg.line = line; dlg.who = w; dlg.typed = false;
    speak(line, w);
    dlg.voiced = dlg.voicing;
    type(c, line);
  }

  // печать по буквам (HTML-теги вставляются целиком)
  function type(c, line) {
    const box = c.querySelector('.talk-text');
    const html = String(line.text);
    const parts = html.split(/(<[^>]+>)/).filter(Boolean);
    let shown = '', pi = 0, ci = 0;
    const step = 1000 / prefs.cps;
    let tm = null;
    const end = () => {
      clearInterval(tm); box.innerHTML = html; dlg.typing = null; dlg.typed = true; c.classList.add('done');
      autoNext();
    };
    dlg.typing = finishNow => { if (finishNow) end(); };
    box.innerHTML = '';
    tm = setInterval(() => {
      if (!dlg || dlg.line !== line) { clearInterval(tm); return; }
      // за один тик — одна буква (теги — сразу целиком)
      while (pi < parts.length) {
        const p = parts[pi];
        if (p[0] === '<') { shown += p; pi++; continue; }
        if (ci < p.length) { shown += p[ci++]; break; }
        pi++; ci = 0;
      }
      box.innerHTML = shown;
      if (pi >= parts.length) end();
    }, step);
  }

  // само листание коротких фраз: после печати текста и после конца голоса (с записью — короткая пауза, без — время на чтение).
  // Страховка: голос, который так и не закончился, не держит окно дольше 20 с
  function autoNext() {
    const d = dlg;
    if (!d || !d.auto || !d.typed) return;
    clearTimeout(d.timer);
    if (d.voicing) { d.timer = setTimeout(() => { if (dlg === d && d.voicing) { d.voicing = false; autoNext(); } }, 20000); return; }
    d.timer = setTimeout(advance, d.voiced ? 700 : d.auto + String(d.line.text).length * 15);
  }

  function finish() {
    const d = dlg; dlg = null;
    stopVoice();
    if (d) d.res();
    if (queue.length) { next(); return; }
    hide();
  }
  function hide() {
    if (!root) return;
    root.classList.add('out');
    setTimeout(() => { if (!dlg) { root.classList.add('hidden'); root.querySelector('.talk-stage').innerHTML = ''; } }, 280);
  }
  // закрыть всё: текущий диалог и очередь
  function skip() {
    if (!dlg) return;
    const rest = queue.splice(0);
    clearTimeout(dlg.timer);
    const d = dlg; dlg = null; stopVoice();
    d.res(); rest.forEach(q => q.res());
    hide();
  }

  /* ---------- сцены ---------- */
  function scene(id, lines) { scenes[id] = lines; }
  function play(id, ctx, opts) {
    const s = scenes[id];
    if (!s) return Promise.resolve();
    return say(typeof s === 'function' ? s(ctx || {}) : s, opts);
  }

  FC.Talk = { say, bark, scene, play, skip, portraits, prefs, get active() { return !!dlg; } };
})((typeof window !== 'undefined' ? window : globalThis).FC);
