/* Звуки игры: синтезируются прямо в браузере (Web Audio), без звуковых файлов.
   Чтобы звук не был «пиксельным»:
   — удары собираются из резонансов материала (дерево, камень, металл): набор затухающих тонов
     на «неровных» частотах, как у настоящего предмета, плюс короткий щелчок-шум в момент удара;
   — всё проходит через эхо небольшого зала (свёртка с синтетическим отзвуком);
   — каждый раз высота и громкость чуть-чуть меняются, поэтому повторы не звучат одинаково.
   FC.Sfx.play(имя, задержка_в_секундах) — имена: move, capture, ranged, summon, revive, convert, special, check, win, lose, draw.
   Включение и громкость — в настройках (FC.SET.sfx, FC.SET.sfxVol). */
(function (FC) {
  let S = null;   // { ac, master, noise, verb } — контекст и общие узлы
  // общие узлы для контекста: громкость, белый шум, зал (свёртка)
  function build(ac) {
    const master = ac.createGain();
    const comp = ac.createDynamicsCompressor();          // мягко выравнивает пики, когда звуки накладываются
    comp.threshold.value = -14; comp.ratio.value = 3; comp.attack.value = 0.003; comp.release.value = 0.2;
    master.connect(comp); comp.connect(ac.destination);
    const sr = ac.sampleRate;
    const noise = ac.createBuffer(1, sr, sr), nd = noise.getChannelData(0);
    for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;
    // отзвук зала ~1,6 с: шум с затуханием, верхние частоты гаснут быстрее (как в каменном помещении)
    const len = Math.floor(sr * 1.6), ir = ac.createBuffer(2, len, sr);
    for (let c = 0; c < 2; c++) {
      const d = ir.getChannelData(c); let lp = 0;
      for (let i = 0; i < len; i++) {
        const k = i / len, a = Math.pow(1 - k, 2.6);
        lp += (Math.random() * 2 - 1 - lp) * (0.55 - 0.45 * k);   // фильтр «темнеет» к концу хвоста
        d[i] = lp * a * (i < sr * 0.012 ? i / (sr * 0.012) : 1);
      }
    }
    const verb = ac.createConvolver(); verb.buffer = ir;
    const vg = ac.createGain(); vg.gain.value = 0.9; verb.connect(vg); vg.connect(master);
    return { ac, master, noise, verb };
  }
  function ctx() {
    if (!S) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      S = build(new AC());
    }
    if (S.ac.state === 'suspended') S.ac.resume();
    return S;
  }
  const rnd = (a, b) => a + Math.random() * (b - a);
  // выход звука: прямой сигнал + доля в зал
  function out(wet) {
    const g = S.ac.createGain(), send = S.ac.createGain();
    g.gain.value = S.g || 1; send.gain.value = wet; g.connect(S.master); g.connect(send); send.connect(S.verb);
    return g;
  }
  // «мощный» выход: подъём низа и мягкое насыщение (плотнее и тяжелее при той же громкости) + больше зала
  function outP(wet) {
    const ac = S.ac, g = ac.createGain(), shelf = ac.createBiquadFilter(), ws = ac.createWaveShaper(), post = ac.createGain(), send = ac.createGain();
    g.gain.value = 1;                                     // громкость выравнивается после насыщения — иначе тихий звук терял бы плотность
    shelf.type = 'lowshelf'; shelf.frequency.value = 140; shelf.gain.value = 5;
    if (!S.sat) { const c = new Float32Array(2048); for (let i = 0; i < 2048; i++) { const x = i / 1024 - 1; c[i] = Math.tanh(2.2 * x) / Math.tanh(2.2); } S.sat = c; }
    ws.curve = S.sat; ws.oversample = '2x';
    post.gain.value = 0.8 * (S.g || 1); send.gain.value = wet;
    g.connect(shelf); shelf.connect(ws); ws.connect(post); post.connect(S.master); post.connect(send); send.connect(S.verb);
    return g;
  }
  // суббас: глубокий удар, уходящий вниз, — ощущается телом, а не ушами
  function sub(t, f, vol, dec, dst) { partial(t, f, vol, dec, dst, 'sine', 0.006, f * 0.5); }
  function env(g, t, peak, att, dec) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + att);
    g.gain.exponentialRampToValueAtTime(0.0001, t + att + dec);
  }
  // затухающий тон (одна «мода» предмета)
  function partial(t, f, vol, dec, dst, type, att, f2) {
    const o = S.ac.createOscillator(), g = S.ac.createGain();
    o.type = type || 'sine'; o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + (att || 0.002) + dec);
    env(g, t, vol, att || 0.002, dec);
    o.connect(g); g.connect(dst); o.start(t); o.stop(t + (att || 0.002) + dec + 0.05);
    return o;
  }
  // шум через фильтр (щелчок удара, свист, хруст)
  function hiss(t, type, f1, f2, q, vol, att, dec, dst) {
    const s = S.ac.createBufferSource(), f = S.ac.createBiquadFilter(), g = S.ac.createGain();
    s.buffer = S.noise; s.playbackRate.value = rnd(0.9, 1.1);
    f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f1, t);
    if (f2 && f2 !== f1) f.frequency.exponentialRampToValueAtTime(f2, t + att + dec);
    env(g, t, vol, att, dec);
    s.connect(f); f.connect(g); g.connect(dst);
    s.start(t, Math.random() * 0.5); s.stop(t + att + dec + 0.05);
  }
  // удар по предмету: моды [множитель частоты, громкость, затухание] от базовой частоты + щелчок
  function strike(t, base, modes, vol, dst, click) {
    const p = rnd(0.95, 1.05);                            // каждый удар чуть другой
    for (const [m, v, d] of modes) partial(t, base * m * p * rnd(0.995, 1.005), vol * v, d * rnd(0.85, 1.15), dst);
    if (click) hiss(t, 'bandpass', click, click * 0.7, 1.2, vol * 0.6, 0.001, 0.018, dst);
  }
  // материалы: соотношения частот примерно как у настоящих предметов
  const WOOD = [[1, 1, 0.09], [2.42, 0.55, 0.05], [3.9, 0.3, 0.035], [6.1, 0.15, 0.02]];
  const STONE = [[1, 1, 0.12], [1.73, 0.6, 0.08], [2.91, 0.4, 0.05], [4.6, 0.25, 0.03]];
  const BELL = [[0.5, 0.35, 2.2], [1, 1, 1.6], [1.19, 0.45, 1.3], [1.5, 0.35, 1.0], [2.0, 0.5, 0.9], [2.74, 0.25, 0.6], [3.76, 0.15, 0.4]];
  const GLASS = [[1, 1, 0.9], [2.76, 0.45, 0.6], [5.4, 0.25, 0.35], [8.93, 0.1, 0.2]];
  // мелкие осколки и пыль после удара: россыпь коротких щелчков
  function debris(t, n, spread, vol, dst) {
    for (let i = 0; i < n; i++) {
      const tt = t + Math.pow(Math.random(), 1.6) * spread;
      hiss(tt, 'bandpass', rnd(1500, 5000), 0, 3, vol * rnd(0.3, 1), 0.001, rnd(0.008, 0.03), dst);
    }
  }
  // глухой удар корпуса (низ): тон, быстро уходящий вниз
  function thump(t, f, vol, dec, dst) { partial(t, f, vol, dec, dst, 'sine', 0.003, f * 0.45); hiss(t, 'lowpass', 400, 150, 0.7, vol * 0.5, 0.002, dec * 0.6, dst); }
  // «медный» тон для фанфар: пила через фильтр, который раскрывается при атаке
  function brass(t, f, vol, dur, dst) {
    const ac = S.ac, f1 = ac.createBiquadFilter(), g = ac.createGain();
    f1.type = 'lowpass'; f1.Q.value = 2;
    f1.frequency.setValueAtTime(f * 1.2, t); f1.frequency.linearRampToValueAtTime(f * 5, t + 0.06); f1.frequency.exponentialRampToValueAtTime(f * 2.2, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.05); g.gain.setValueAtTime(vol * 0.8, t + dur * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.25);
    for (const dt of [-6, 0, 7]) {                        // три чуть расстроенных голоса — как секция труб
      const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = dt + rnd(-3, 3);
      const vib = ac.createOscillator(), vg = ac.createGain(); vib.frequency.value = 5.2; vg.gain.value = 4;
      vib.connect(vg); vg.connect(o.detune); vib.start(t); vib.stop(t + dur + 0.3);
      o.connect(f1); o.start(t); o.stop(t + dur + 0.3);
    }
    f1.connect(g); g.connect(dst);
  }
  // литавры: удар с понижением тона и гулом
  function timpani(t, f, vol, dst) { partial(t, f * 1.4, vol, 0.9, dst, 'sine', 0.004, f); partial(t, f * 2.1, vol * 0.3, 0.4, dst, 'sine', 0.004, f * 1.6); hiss(t, 'lowpass', 900, 200, 0.8, vol * 0.4, 0.002, 0.25, dst); }
  // хор «а-а»: расстроенные пилы через фильтры гласной
  function choir(t, notes, vol, att, dur, dst) {
    const ac = S.ac, g = ac.createGain();
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + att); g.gain.setValueAtTime(vol, t + dur - 0.3); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.6);
    const sum = ac.createGain(); sum.gain.value = 0.5;
    for (const [ff, q, gv] of [[800, 6, 1], [1150, 8, 0.6], [2900, 10, 0.25]]) {   // форманты гласной «а»
      const bp = ac.createBiquadFilter(), fg = ac.createGain(); bp.type = 'bandpass'; bp.frequency.value = ff; bp.Q.value = q; fg.gain.value = gv;
      sum.connect(bp); bp.connect(fg); fg.connect(g);
    }
    for (const n of notes) for (const dt of [-9, -3, 4, 10]) {
      const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = n; o.detune.value = dt;
      o.connect(sum); o.start(t); o.stop(t + dur + 0.7);
    }
    g.connect(dst);
  }

  // искры: россыпь коротких высоких звоночков
  function sparkle(t, dur, n, vol, dst, lo, hi) {
    for (let i = 0; i < n; i++) partial(t + Math.random() * dur, rnd(lo || 2500, hi || 7000), vol * rnd(0.4, 1), rnd(0.06, 0.25), dst, 'sine', 0.003);
  }
  // щипок струны: быстрый яркий звук с затуханием (для мелодичных фраз)
  function pluck(t, f, vol, dst, dec) {
    partial(t, f, vol, dec || 0.35, dst, 'triangle', 0.003);
    partial(t, f * 2, vol * 0.35, (dec || 0.35) * 0.6, dst, 'sine', 0.003);
    partial(t, f * 3.01, vol * 0.15, (dec || 0.35) * 0.4, dst, 'sine', 0.002);
  }
  // нарастающий «обратный» шум — как запись, пущенная задом наперёд
  function swell(t, dur, f1, f2, vol, dst) {
    const s = S.ac.createBufferSource(), f = S.ac.createBiquadFilter(), g = S.ac.createGain();
    s.buffer = S.noise; s.loop = true; f.type = 'bandpass'; f.Q.value = 1.2;
    f.frequency.setValueAtTime(f1, t); f.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + dur); g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.04);
    s.connect(f); f.connect(g); g.connect(dst); s.start(t); s.stop(t + dur + 0.1);
  }
  // гонг: много «неровных» обертонов, долго гудит и переливается
  const GONG = [[1, 1, 3.2], [1.48, 0.6, 2.6], [1.97, 0.5, 2.3], [2.44, 0.35, 1.9], [2.91, 0.3, 1.6], [3.53, 0.22, 1.3], [4.1, 0.15, 1.0], [4.7, 0.1, 0.8]];
  function gong(t, f, vol, dst) {
    for (const [m, v, d] of GONG) {
      const o = partial(t, f * m * rnd(0.998, 1.002), vol * v, d, dst, 'sine', 0.01);
      o.frequency.linearRampToValueAtTime(f * m * 1.006, t + d);          // лёгкое «всплывание» тона, как у настоящего гонга
    }
    thump(t, f * 0.5, vol * 0.8, 0.5, dst);
    hiss(t, 'bandpass', 1200, 600, 1, vol * 0.3, 0.003, 0.15, dst);
  }
  // наковальня: звонкий металл с долгим «пением»
  const ANVIL = [[1, 1, 0.9], [2.63, 0.55, 0.6], [4.8, 0.35, 0.4], [7.2, 0.2, 0.25], [10.1, 0.1, 0.15]];
  // пила: шум, «нарезанный» зубьями, с движением туда-обратно
  function sawStroke(t, dur, up, vol, dst) {
    const ac = S.ac, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), am = ac.createGain();
    s.buffer = S.noise; s.loop = true;
    f.type = 'bandpass'; f.Q.value = 2.5;
    f.frequency.setValueAtTime(up ? 2200 : 3600, t); f.frequency.linearRampToValueAtTime(up ? 3600 : 2200, t + dur);
    const teeth = ac.createOscillator(), tg = ac.createGain();
    teeth.type = 'square'; teeth.frequency.setValueAtTime(up ? 38 : 46, t); teeth.frequency.linearRampToValueAtTime(up ? 46 : 38, t + dur);
    tg.gain.value = 0.5; am.gain.value = 0.5; teeth.connect(tg); tg.connect(am.gain);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + dur * 0.3); g.gain.linearRampToValueAtTime(vol * 0.8, t + dur * 0.75); g.gain.linearRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(am); am.connect(g); g.connect(dst);
    s.start(t, Math.random()); s.stop(t + dur + 0.05); teeth.start(t); teeth.stop(t + dur + 0.05);
  }
  // храповик и шестерни: частые металлические щелчки и тяжёлый «клац» в конце
  function gears(t, n, vol, dst) {
    for (let i = 0; i < n; i++) {
      const tt = t + i * rnd(0.035, 0.05);
      hiss(tt, 'bandpass', rnd(2500, 3500), 0, 4, vol * 0.5, 0.001, 0.02, dst);
      partial(tt, rnd(1300, 1700), vol * 0.25, 0.04, dst);
    }
    const e = t + n * 0.045 + 0.05;
    thump(e, 90, vol * 1.2, 0.25, dst);
    strike(e, rnd(420, 480), ANVIL, vol * 0.5, dst, 2500);
  }

  // рык: низкая «пила» через перегруз и фильтры гласной, с дрожанием
  function growl(t, dur, f1, f2, vol, dst) {
    const ac = S.ac, o = ac.createOscillator(), ws = ac.createWaveShaper(), g = ac.createGain(), lp = ac.createBiquadFilter();
    const c = new Float32Array(512); for (let i = 0; i < 512; i++) { const x = i / 256 - 1; c[i] = Math.tanh(4 * x); } ws.curve = c;
    o.type = 'sawtooth'; o.frequency.setValueAtTime(f1, t); o.frequency.linearRampToValueAtTime(f2, t + dur);
    const lfo = ac.createOscillator(), lg = ac.createGain(); lfo.frequency.value = 28; lg.gain.value = 12; lfo.connect(lg); lg.connect(o.frequency);
    lp.type = 'bandpass'; lp.Q.value = 2; lp.frequency.setValueAtTime(400, t); lp.frequency.linearRampToValueAtTime(900, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.9); g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.05);
    o.connect(ws); ws.connect(lp); lp.connect(g); g.connect(dst);
    o.start(t); o.stop(t + dur + 0.1); lfo.start(t); lfo.stop(t + dur + 0.1);
  }
  // шёпот: шум через случайные «согласные» и «гласные»
  function whisper(t, dur, vol, dst) {
    hiss(t, 'bandpass', rnd(4000, 7000), rnd(2500, 4000), 3, vol * 0.6, 0.02, dur * 0.4, dst);
    hiss(t + dur * 0.3, 'bandpass', rnd(700, 1200), rnd(500, 900), 5, vol, 0.04, dur * 0.6, dst);
  }
  // челеста: чистый колокольчиковый тон (частотная модуляция)
  function celesta(t, f, vol, dst) {
    const ac = S.ac, c = ac.createOscillator(), m = ac.createOscillator(), mg = ac.createGain(), g = ac.createGain();
    c.frequency.value = f; m.frequency.value = f * 3.5;
    mg.gain.setValueAtTime(f * 1.2, t); mg.gain.exponentialRampToValueAtTime(f * 0.05, t + 0.4);
    m.connect(mg); mg.connect(c.frequency);
    env(g, t, vol, 0.002, 0.9); c.connect(g); g.connect(dst);
    c.start(t); m.start(t); c.stop(t + 1); m.stop(t + 1);
  }
  // энергия: модулированный тон, глубина модуляции растёт — «заряжается»
  function fm(t, f1, f2, dur, vol, dst) {
    const ac = S.ac, c = ac.createOscillator(), m = ac.createOscillator(), mg = ac.createGain(), g = ac.createGain();
    c.type = 'sine'; c.frequency.setValueAtTime(f1, t); c.frequency.exponentialRampToValueAtTime(f2, t + dur);
    m.frequency.setValueAtTime(f1 * 1.5, t); m.frequency.exponentialRampToValueAtTime(f2 * 1.5, t + dur);
    mg.gain.setValueAtTime(10, t); mg.gain.linearRampToValueAtTime(f2 * 2, t + dur);
    m.connect(mg); mg.connect(c.frequency);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + dur); g.gain.linearRampToValueAtTime(0.0001, t + dur + 0.08);
    c.connect(g); g.connect(dst); c.start(t); m.start(t); c.stop(t + dur + 0.1); m.stop(t + dur + 0.1);
  }
  // раскат грома: низкий шум с неровной, «катящейся» громкостью, постепенно стихает
  function rumble(t, dur, vol, dst, fc) {
    const ac = S.ac, s = ac.createBufferSource(), f = ac.createBiquadFilter(), f2 = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = S.noise; s.loop = true; f.type = 'lowpass'; f.frequency.value = fc; f.Q.value = 0.8; f2.type = 'lowpass'; f2.frequency.value = fc * 1.5;
    const N = 48, c = new Float32Array(N);
    for (let i = 0; i < N; i++) { const x = i / (N - 1); c[i] = Math.max(0.0001, vol * Math.min(1, i / 2) * Math.pow(1 - x, 1.4) * rnd(0.35, 1.2)); }
    c[N - 1] = 0.0001;
    g.gain.setValueAtTime(0.0001, t); g.gain.setValueCurveAtTime(c, t + 0.001, dur);
    s.connect(f); f.connect(f2); f2.connect(g); g.connect(dst); s.start(t, Math.random()); s.stop(t + dur + 0.1);
  }
  // поток воды: широкий шум, фильтр идёт сверху вниз — вода падает
  function torrent(t, dur, vol, dst) {
    const ac = S.ac, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = S.noise; s.loop = true; f.type = 'bandpass'; f.Q.value = 0.6;
    f.frequency.setValueAtTime(6000, t); f.frequency.exponentialRampToValueAtTime(900, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.8); g.gain.linearRampToValueAtTime(vol * 0.7, t + dur); g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.9);
    s.connect(f); f.connect(g); g.connect(dst); s.start(t, Math.random()); s.stop(t + dur + 1);
  }

  // выравнивание громкости: тихие по природе звуки (звон, искры) подтянуты к остальным
  const GAIN = { shot_obelisk: 0.36, shot_lightning4: 0.38, shot_light4: 0.32, shot_magic4: 0.37, shot_laser4: 0.365, bow_c: 0.79, light_c: 0.72, laser_c: 0.75, bolt_c: 0.84, bow_a: 0.87, bow_b: 1.41, light_a: 0.88, light_b: 0.77, laser_a: 0.76, laser_b: 1.1, bolt_a: 0.87, bolt_b: 0.58, shot_bow: 1.07, shot_light: 1.73, shot_lightning: 0.68, shot_laser: 1.01, shot_spit: 1.62, shot_magic: 0.95, capture_i: 0.78, capture_j: 0.74, capture_k: 1.16, capture_g: 1.15, capture_h: 0.8, capture_f: 1.29, summon_f: 1.91, summon_g: 2.06, capture_c: 2.1, capture_d: 2.05, capture_e: 0.9, summon_c: 5.4, summon_d: 2.8, summon_e: 4.8, move_a: 2.1, move_b: 1.9, capture_a: 1.3, capture_b: 1.3, ranged_a: 1.5, ranged_b: 0.85, summon_a: 5, summon_b: 1.85, summonDark_a: 1, summonDark_b: 1, summonBuild_a: 1.5, summonBuild_b: 1.4, revive_a: 1.9, revive_b: 5.3, convert_a: 2.3, convert_b: 6.5, special_a: 3.6, special_b: 2.3,
    summon: 2.6, special: 2.4, revive: 2.3, convert: 2.0, summonBuild: 1.3, ranged: 1.1, draw: 1.3, lose: 1.1 };
  const SOUNDS = {
    /* ---- выстрелы, раунд 3 ---- */
    // лук: чёткий выстрел и попадание — сухой резкий щелчок тетивы, короткий ясный свист, звонкое «тхак» в цель, древко дрожит
    bow_c(t) {
      const o = out(0.06), fly = 0.22;
      hiss(t, 'highpass', 2000, 2000, 0.7, 0.5, 0.001, 0.008, o);
      partial(t, 120, 0.5, 0.12, o, 'triangle', 0.001, 100); partial(t, 240, 0.2, 0.08, o, 'triangle', 0.001, 200);
      hiss(t + 0.02, 'bandpass', 3500, 2000, 14, 0.25, fly * 0.7, fly * 0.3, o);
      const h = t + fly;
      hiss(h, 'bandpass', 3000, 1500, 1.5, 0.6, 0.001, 0.02, o);
      thump(h, 160, 0.9, 0.07, o); strike(h, 600, WOOD, 0.25, o, 4000);
      partial(h + 0.005, 190, 0.15, 0.2, o, 'triangle', 0.002, 180);
    },
    // люди: небесный водопад — сверху с сиянием и хором обрушивается поток воды, брызги, удар о врага
    light_c(t) {
      const o = out(0.5), d = 0.7;
      choir(t, [523, 659, 784], 0.05, 0.3, d + 0.3, o);
      [2637, 2349, 2093, 1760, 1568, 1319, 1047].forEach((f, i) => celesta(t + i * 0.07, f, 0.035, o));   // сияние льётся сверху вниз
      torrent(t + 0.1, d - 0.1, 0.35, o);
      for (let i = 0; i < 30; i++) partial(t + 0.25 + Math.random() * (d + 0.6), rnd(500, 1500), rnd(0.03, 0.08), 0.03, o, 'sine', 0.002, rnd(1500, 3500));   // брызги
      const h = t + d;
      thump(h, 55, 0.9, 0.6, o); hiss(h, 'lowpass', 2500, 300, 0.6, 0.5, 0.005, 0.8, o); strike(h, 523, BELL, 0.08, o);
    },
    // демоны: тёмный призыв + мощный лазерный луч — гул и шёпот портала, из него бьёт рычащий луч, взрыв
    laser_c(t) {
      const o = out(0.45), c = t + 0.55, d = 0.45;
      partial(t, 40, 0.5, 1.2, o, 'sine', 0.4, 34);
      for (let i = 0; i < 4; i++) whisper(t + 0.03 + i * 0.1, 0.22, 0.06, o);
      swell(t, 0.55, 3000, 600, 0.12, o);
      strike(c, 180, ANVIL, 0.15, o);
      growl(c, d, 90, 70, 0.3, o);
      partial(c, 440, 0.07, d, o, 'sawtooth', 0.01, 300); partial(c, 443, 0.07, d, o, 'sawtooth', 0.01, 302);
      hiss(c, 'bandpass', 2200, 1500, 2, 0.15, 0.02, d, o);
      const h = c + d;
      thump(h, 45, 1, 0.6, o); hiss(h, 'lowpass', 2000, 150, 0.7, 0.5, 0.003, 0.6, o);
    },
    // орки: молния — оглушительный треск разряда и долгий катящийся гром
    bolt_c(t) {
      const o = out(0.35);
      hiss(t, 'highpass', 800, 2500, 0.7, 0.9, 0.001, 0.15, o);
      for (let i = 0; i < 8; i++) hiss(t + Math.random() * 0.12, 'bandpass', rnd(1500, 6000), 0, 2, 0.4, 0.001, 0.012, o);
      thump(t, 35, 1, 1.0, o);
      rumble(t + 0.04, 2.6, 3.5, o, 220);
      rumble(t + 0.3, 3.0, 4, o, 100);
    },
    /* ---- выстрелы, раунд 2 ---- */
    // лук А: тяжёлый длинный лук — низкий гудящий удар тетивы, стрела с шумом проносится, глухо вонзается с треском
    bow_a(t) {
      const o = out(0.2), fly = 0.3;
      partial(t, 70, 0.6, 0.3, o, 'triangle', 0.002, 62); partial(t, 140, 0.25, 0.2, o, 'sine', 0.002, 124);
      hiss(t, 'lowpass', 1200, 400, 0.8, 0.35, 0.001, 0.05, o);
      hiss(t + 0.02, 'bandpass', 1800, 700, 3, 0.2, fly * 0.7, fly * 0.3, o);         // проносится, тон уходит вниз
      const h = t + fly;
      thump(h, 110, 0.8, 0.15, o); strike(h, rnd(380, 420), WOOD, 0.2, o, 2500);
      hiss(h, 'highpass', 2500, 1500, 0.7, 0.25, 0.001, 0.04, o);
    },
    // лук Б: лёгкий эльфийский лук — воздушный звон тетивы, быстрый свист «фьють», хлёсткий удар
    bow_b(t) {
      const o = out(0.2), fly = 0.18;
      partial(t, 330, 0.25, 0.25, o, 'triangle', 0.002, 300); partial(t, 660, 0.1, 0.18, o, 'sine', 0.002);
      hiss(t, 'highpass', 4000, 4000, 0.7, 0.15, 0.001, 0.01, o);
      hiss(t + 0.01, 'bandpass', 4500, 2500, 12, 0.2, fly * 0.8, fly * 0.2, o);       // «фьють»
      const h = t + fly;
      hiss(h, 'bandpass', 2500, 1200, 2, 0.4, 0.001, 0.04, o); thump(h, 180, 0.4, 0.06, o);
      strike(h, rnd(700, 760), WOOD, 0.12, o);
    },
    // луч А: святой луч — хор «а-а-а» быстро нарастает, луч шипит светом, удар-раскат света
    light_a(t) {
      const o = out(0.55), d = 0.45;
      choir(t, [523, 659, 784, 1047], 0.08, 0.2, d, o);
      hiss(t + 0.1, 'highpass', 5000, 8000, 0.7, 0.06, 0.1, d - 0.1, o);
      const h = t + d;
      thump(h, 70, 0.8, 0.5, o); strike(h, 523, BELL, 0.1, o, 6000);
      hiss(h, 'lowpass', 3000, 400, 0.7, 0.3, 0.002, 0.4, o);
      sparkle(h, 0.7, 22, 0.035, o, 3000, 10000);
    },
    // луч Б: вспышка силы — восходящий светлый аккорд «заряжается» и взрывается светом
    light_b(t) {
      const o = out(0.5), d = 0.35;
      for (const f of [262, 330, 392]) partial(t, f, 0.05, d, o, 'triangle', d * 0.9, f * 4);   // аккорд взмывает вверх
      swell(t, d, 1000, 8000, 0.1, o);
      const h = t + d;
      hiss(h, 'lowpass', 6000, 300, 0.6, 0.5, 0.002, 0.5, o); thump(h, 60, 0.8, 0.4, o);
      for (const f of [1047, 1319, 1568]) strike(h, f, GLASS, 0.05, o);
      sparkle(h, 0.6, 18, 0.03, o, 4000, 11000);
    },
    // лазер А: адский огненный луч — рык и рёв пламени, треск, огненный взрыв
    laser_a(t) {
      const o = out(0.35), d = 0.45;
      growl(t, d, 60, 80, 0.35, o);
      hiss(t, 'bandpass', 900, 1500, 1, 0.25, 0.05, d, o);                             // рёв пламени
      for (let i = 0; i < 12; i++) hiss(t + Math.random() * d, 'bandpass', rnd(1500, 4000), 0, 3, 0.08, 0.001, 0.015, o);   // треск
      const h = t + d;
      thump(h, 45, 1, 0.6, o); hiss(h, 'lowpass', 2000, 150, 0.7, 0.55, 0.003, 0.6, o);
      debris(h + 0.03, 10, 0.4, 0.08, o);
    },
    // лазер Б: тёмный разряд — короткий злой «вжиу» вниз через перегруз и шипение
    laser_b(t) {
      const o = out(0.3), d = 0.28;
      const ac = S.ac, a = ac.createOscillator(), ws = ac.createWaveShaper(), g = ac.createGain();
      const c = new Float32Array(512); for (let i = 0; i < 512; i++) c[i] = Math.tanh(6 * (i / 256 - 1)); ws.curve = c;
      a.type = 'sawtooth'; a.frequency.setValueAtTime(1400, t); a.frequency.exponentialRampToValueAtTime(90, t + d);
      env(g, t, 0.12, 0.004, d); a.connect(ws); ws.connect(g); g.connect(o); a.start(t); a.stop(t + d + 0.05);
      partial(t, 50, 0.4, d + 0.2, o, 'sine', 0.01, 40);
      const h = t + d;
      hiss(h, 'highpass', 3000, 5000, 0.7, 0.2, 0.005, 0.45, o); thump(h, 55, 0.6, 0.3, o);
    },
    // молния А: разряд и большой раскатистый гром, который катится и стихает
    bolt_a(t) {
      const o = out(0.45);
      hiss(t, 'highpass', 1200, 3000, 0.7, 0.8, 0.001, 0.1, o);                        // удар молнии
      for (let i = 0; i < 6; i++) hiss(t + i * 0.018, 'bandpass', rnd(2000, 6000), 0, 2, 0.35, 0.001, 0.015, o);
      thump(t, 40, 1, 0.9, o);
      for (const [d, f, v, dur] of [[0.05, 300, 0.7, 0.9], [0.35, 200, 0.6, 1.1], [0.75, 160, 0.45, 1.2], [1.2, 120, 0.3, 1.0]]) {   // раскаты грома
        hiss(t + d, 'lowpass', f, 50, 0.8, v, 0.08, dur, o);
        partial(t + d, rnd(35, 45), v * 0.5, dur, o, 'sine', 0.08, 30);
      }
    },
    // молния Б: электрический треск нарастает, удар молнии и короткий тяжёлый гром
    bolt_b(t) {
      const o = out(0.4), h = t + 0.25;
      for (let i = 0; i < 25; i++) hiss(t + Math.pow(Math.random(), 0.6) * 0.25, 'highpass', rnd(3000, 8000), 0, 1, 0.1, 0.001, 0.006, o);   // треск электричества
      partial(t, 120, 0.06, 0.25, o, 'sawtooth', 0.2);                                  // гудение
      hiss(h, 'highpass', 1200, 3500, 0.7, 0.8, 0.001, 0.1, o);
      thump(h, 42, 1, 0.8, o);
      hiss(h + 0.04, 'lowpass', 350, 50, 0.8, 0.75, 0.05, 1.0, o);                      // гром
      partial(h + 0.04, 40, 0.4, 1.0, o, 'sine', 0.05, 30);
      hiss(h + 0.4, 'lowpass', 200, 50, 0.8, 0.4, 0.1, 0.8, o);
    },
    /* ---- выстрелы по фракциям ---- */
    // эльфы: лук — скрип натяжения, звонкий щелчок тетивы, свист стрелы, стрела вонзается и дрожит
    shot_bow(t) {
      const o = out(0.2), r = t + 0.12, fly = 0.28;
      hiss(t, 'bandpass', 900, 1400, 6, 0.04, 0.1, 0.02, o);                           // натяжение
      partial(r, 98, 0.45, 0.22, o, 'triangle', 0.002, 88);                            // тетива
      partial(r, 196, 0.2, 0.15, o, 'sine', 0.002, 176);
      hiss(r, 'highpass', 3500, 3000, 0.7, 0.2, 0.001, 0.015, o);
      hiss(r + 0.02, 'bandpass', 2600, 1600, 10, 0.14, fly * 0.6, fly * 0.4, o);      // свист
      const h = r + fly;
      thump(h, 150, 0.6, 0.1, o); strike(h, rnd(520, 580), WOOD, 0.18, o, 3500);      // вонзилась
      partial(h + 0.01, 170, 0.14, 0.3, o, 'triangle', 0.002, 160);                    // древко дрожит
    },
    // люди: луч света — вспышка, поющий яркий луч, ослепительный удар
    shot_light(t) {
      const o = out(0.5), d = 0.4;
      swell(t, 0.08, 2000, 6000, 0.12, o);
      for (const f of [1047, 1319, 1568, 2093]) partial(t + 0.06, f, 0.035, d, o, 'sine', 0.03);   // сияющий луч
      choir(t + 0.05, [523, 784], 0.03, 0.05, d, o);
      hiss(t + 0.06, 'bandpass', 5000, 7000, 4, 0.05, 0.03, d, o);
      const h = t + d;
      strike(h, 1175, BELL, 0.08, o, 6000); thump(h, 100, 0.4, 0.2, o);
      sparkle(h, 0.5, 16, 0.035, o, 3500, 10000);
    },
    // орки: молния — треск заряда, оглушительный разряд, раскат грома
    shot_lightning(t) {
      const o = out(0.4), h = t + 0.18;
      for (let i = 0; i < 10; i++) hiss(t + Math.random() * 0.18, 'highpass', rnd(3000, 7000), 0, 1, 0.08, 0.001, 0.008, o);   // треск заряда
      hiss(h, 'highpass', 1500, 4000, 0.7, 0.7, 0.001, 0.12, o);                       // разряд
      for (let i = 0; i < 6; i++) hiss(h + i * 0.02, 'bandpass', rnd(2000, 6000), 0, 2, 0.3, 0.001, 0.015, o);
      thump(h, 48, 0.9, 0.6, o);
      hiss(h + 0.05, 'lowpass', 400, 60, 0.7, 0.5, 0.1, 1.1, o);                       // гром
      hiss(h + 0.3, 'lowpass', 250, 60, 0.7, 0.3, 0.1, 0.8, o);
    },
    // демоны: адский лазер — гудящий заряд, режущий пульсирующий луч, шипение прожига
    shot_laser(t) {
      const o = out(0.3), d = 0.35;
      fm(t, 110, 330, 0.12, 0.1, o);                                                   // заряд
      const s = t + 0.12;
      const a = partial(s, 1800, 0.12, d, o, 'sawtooth', 0.005, 300);                  // луч уходит вниз
      const b = partial(s, 1810, 0.08, d, o, 'square', 0.005, 310);
      const l = S.ac.createOscillator(), lg = S.ac.createGain(); l.frequency.value = 35; lg.gain.value = 80;
      l.connect(lg); lg.connect(a.frequency); lg.connect(b.frequency); l.start(s); l.stop(s + d + 0.1);
      partial(s, 55, 0.4, d + 0.2, o, 'sawtooth', 0.01, 45);                           // тёмный гул
      const h = s + d;
      hiss(h, 'highpass', 2500, 4000, 0.7, 0.25, 0.005, 0.5, o);                       // прожиг
      thump(h, 60, 0.6, 0.3, o);
    },
    // рыболюди: плевок — набирает воздух, влажное «пфу», шлепок с бульканьем
    shot_spit(t) {
      const o = out(0.15), p = t + 0.1, fly = 0.22;
      hiss(t, 'bandpass', 700, 1100, 2, 0.05, 0.08, 0.02, o);                          // вдох
      hiss(p, 'lowpass', 1800, 500, 1, 0.5, 0.003, 0.07, o);                           // «пфу»
      partial(p, 260, 0.3, 0.06, o, 'sine', 0.002, 120);
      hiss(p + 0.04, 'bandpass', 1400, 900, 3, 0.06, fly * 0.5, fly * 0.5, o);        // летит
      const h = p + fly;
      hiss(h, 'bandpass', 1200, 400, 1.5, 0.55, 0.002, 0.12, o);                       // шлепок
      thump(h, 120, 0.4, 0.08, o);
      for (let i = 0; i < 5; i++) partial(h + 0.04 + i * rnd(0.03, 0.06), rnd(300, 600), 0.15, 0.04, o, 'sine', 0.003, rnd(900, 1500));   // бульки
    },
    // архимаг и королева эльфов: магический снаряд — вспыхивает, с гулом летит и разрывается звонким магическим ударом
    shot_magic(t) {
      const o = out(0.45), fly = 0.32;
      celesta(t, 1568, 0.05, o);
      fm(t, 330, 660, fly, 0.07, o);                                                   // гудящий полёт
      swell(t, fly, 800, 3500, 0.12, o);
      sparkle(t, fly, 8, 0.025, o, 4000, 9000);
      const h = t + fly;
      strike(h, 880, BELL, 0.08, o, 5000); thump(h, 90, 0.55, 0.25, o);
      hiss(h, 'highpass', 2500, 1200, 0.7, 0.25, 0.002, 0.15, o);
      sparkle(h, 0.45, 14, 0.035, o, 3000, 9000);
    },
    /* ---- выстрелы, раунд 4: по образцам игрока (voice-samples/refs, только для разбора) ---- */
    // орки: молния (образцы «молния — вспышка и удар», «удар молнии — треск и гром»): сразу ослепительный
    // сухой щелчок, ~0,8 с плотного широкого треска, на 0,35 с — удар в самом низу, затем катящийся гром до ~2,8 с
    shot_lightning4(t) {
      const o = outP(0.5);
      sub(t, 90, 0.5, 0.3, o);                                                          // вспышка сразу бьёт «в грудь»
      sub(t + 0.35, 60, 1, 1.4, o);                                                     // удар молнии: глубокий провал вниз
      hiss(t, 'highpass', 7000, 9000, 0.7, 0.9, 0.001, 0.06, o);                       // вспышка-щелчок
      hiss(t + 0.01, 'bandpass', 3500, 2000, 0.8, 0.5, 0.002, 0.12, o);
      for (let i = 0; i < 70; i++) {                                                    // плотный треск разряда
        const tt = t + 0.05 + Math.pow(Math.random(), 1.3) * 0.9, k = (tt - t) / 0.95;
        hiss(tt, 'bandpass', rnd(250, 4000) * (1 - 0.5 * k), 0, rnd(0.8, 3), 0.45 * rnd(0.3, 1) * (1 - 0.6 * k), 0.001, rnd(0.006, 0.03), o);
      }
      hiss(t + 0.05, 'bandpass', 1800, 600, 0.6, 0.35, 0.02, 0.9, o);                  // «шипящая» основа треска
      thump(t + 0.35, 45, 1, 0.9, o); partial(t + 0.35, 70, 0.5, 0.7, o, 'sine', 0.01, 38);   // удар
      rumble(t + 0.3, 2.5, 0.75, o, 450);                                               // раскаты 150–500 Гц
      rumble(t + 0.9, 1.9, 0.45, o, 220);
    },
    // люди: свет (образец «магическая вспышка»): мерцающее сияние в середине (1,5–2 кГц), затем
    // звонкий высокий перелив уходит вверх к ~6 кГц и медленно тает
    shot_light4(t) {
      const o = outP(0.7), A = 0.55, B = 0.6;
      partial(t, 110, 0.35, 0.25, o, 'sine', A, 160);                                  // свет набирает силу: низкий гул нарастает
      partial(t, 220, 0.12, 0.2, o, 'triangle', A, 330);
      sub(t + A, 75, 0.9, 1.0, o);                                                      // и раскрывается тяжёлой волной
      const shimmer = (t0, dur, fs, vol, rate) => {                                    // тон с быстрым дрожанием громкости
        for (const f of fs) {
          const os = S.ac.createOscillator(), g = S.ac.createGain(), lfo = S.ac.createOscillator(), lg = S.ac.createGain();
          os.frequency.setValueAtTime(f, t0); os.frequency.linearRampToValueAtTime(f * 1.02, t0 + dur);
          lfo.frequency.value = rate * rnd(0.9, 1.1); lg.gain.value = vol * 0.5;
          g.gain.setValueAtTime(0.0001, t0); g.gain.linearRampToValueAtTime(vol, t0 + 0.06); g.gain.setValueAtTime(vol, t0 + dur * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
          lfo.connect(lg); lg.connect(g.gain); os.connect(g); g.connect(o);
          os.start(t0); lfo.start(t0); os.stop(t0 + dur + 0.05); lfo.stop(t0 + dur + 0.05);
        }
      };
      hiss(t, 'highpass', 6000, 8000, 0.7, 0.25, 0.002, 0.08, o);                      // вспышка
      shimmer(t, A + 0.15, [1568, 1760, 2093], 0.05, 14);                              // сияние в середине
      hiss(t, 'bandpass', 1700, 2100, 3, 0.12, 0.05, A, o);
      shimmer(t + A, B + 0.7, [5588, 6272, 7040], 0.03, 18);                           // перелив вверху
      hiss(t + A - 0.1, 'bandpass', 4500, 6300, 4, 0.12, B * 0.5, B + 0.5, o);
      sparkle(t + A, B + 0.4, 18, 0.03, o, 5000, 8000);
      thump(t + A, 110, 0.25, 0.25, o);
    },
    // архимаг и королева эльфов: магия (образец «ледяная стрела»): нарастающий гудящий полёт с тоном,
    // ползущим вверх (560→750 Гц), мощный удар с глубоким низом и звонкий ледяной хвост из высоких искр
    shot_magic4(t) {
      const o = outP(0.6), fly = 0.5, h = t + fly;
      partial(t, 45, 0.4, 0.05, o, 'sine', fly, 75);                                    // снаряд тянет за собой низкий гул
      sub(h, 55, 1, 1.3, o);                                                            // удар: глубокий провал вниз
      const a = partial(t, 560, 0.07, 0.06, o, 'triangle', fly);                       // тон полёта: громкость растёт до удара
      a.frequency.setValueAtTime(560, t); a.frequency.exponentialRampToValueAtTime(760, h);
      partial(t, 1120, 0.03, fly * 0.2, o, 'sine', fly * 0.8, 1500);
      swell(t, fly, 600, 4500, 0.2, o);                                                 // свист воздуха
      fm(t + 0.1, 280, 380, fly - 0.1, 0.05, o);
      hiss(h, 'highpass', 2500, 1500, 0.7, 0.6, 0.001, 0.1, o);                        // удар
      thump(h, 50, 1, 0.5, o); partial(h, 65, 0.6, 0.35, o, 'sine', 0.003, 40);
      strike(h, 2637, GLASS, 0.06, o, 7000);
      for (let i = 0; i < 30; i++) {                                                    // ледяной хвост: высокие звонкие искры, редеют к концу
        const tt = h + 0.05 + Math.pow(Math.random(), 1.8) * 2.2;
        partial(tt, rnd(5000, 11000), 0.025 * rnd(0.4, 1), rnd(0.05, 0.2), o, 'sine', 0.002);
      }
      hiss(h + 0.05, 'highpass', 7000, 9000, 0.7, 0.12, 0.05, 2.0, o);
    },
    // демоны: лазер (образец «стрела свистит — пуск»): чистый высокий свист ~2,8 кГц нарастает и чуть уходит вниз,
    // в конце — яркий щелчок и короткий низкий удар
    shot_laser4(t) {
      const o = outP(0.45), d = 0.45, h = t + d;
      const lpH = S.ac.createBiquadFilter(); lpH.type = 'lowpass'; lpH.frequency.value = 400; lpH.connect(o);
      partial(t, 55, 0.35, 0.1, lpH, 'sawtooth', d, 70);                               // тяжёлый гул заряда под свистом
      sub(h, 70, 1, 0.9, o);                                                            // удар
      const w = partial(t, 2820, 0.06, 0.08, o, 'sine', d);                            // свист: громкость нарастает до удара
      w.frequency.setValueAtTime(2820, t); w.frequency.linearRampToValueAtTime(2780, t + d * 0.6); w.frequency.exponentialRampToValueAtTime(2370, h);
      const w2 = partial(t, 2836, 0.04, 0.08, o, 'sine', d);                           // второй, чуть расстроенный — «биения» свиста
      w2.frequency.setValueAtTime(2836, t); w2.frequency.exponentialRampToValueAtTime(2380, h);
      hiss(t, 'bandpass', 2800, 2400, 18, 0.25, d, 0.05, o);                           // воздушная составляющая свиста
      hiss(h, 'bandpass', 5200, 4000, 1.5, 0.4, 0.001, 0.08, o);                       // щелчок
      thump(h + 0.03, 86, 0.8, 0.6, o);                                                 // удар
    },
    // ангелы: Херувим — «Бросок молнии», святая молния: сразу ослепительный щелчок и звон колокола, треск разряда
    // с поющим хором, на 0,35 с — удар (как у молнии орков, по анимации), светлый раскат и золотые искры
    shot_holy(t) {
      const o = outP(0.7), h = t + 0.35;
      hiss(t, 'highpass', 7000, 9500, 0.7, 0.8, 0.001, 0.05, o);                       // вспышка-щелчок
      strike(t + 0.005, 1568, BELL, 0.07, o, 8000);                                     // звон
      for (let i = 0; i < 40; i++) {                                                    // треск, светлее и реже, чем у орков
        const tt = t + 0.04 + Math.pow(Math.random(), 1.3) * 0.75;
        hiss(tt, 'bandpass', rnd(1500, 6000), 0, rnd(1, 3), 0.3 * rnd(0.3, 1), 0.001, rnd(0.005, 0.02), o);
      }
      choir(t + 0.02, [523, 659, 784], 0.035, 0.08, 0.8, o);                            // хор «а-а» поверх разряда
      sub(t, 95, 0.4, 0.25, o);
      sub(h, 62, 1, 1.1, o); thump(h, 70, 0.7, 0.5, o);                                 // удар
      strike(h, 784, BELL, 0.06, o, 6000);
      rumble(h + 0.05, 1.6, 0.4, o, 600);                                               // светлый раскат
      sparkle(h, 1.0, 18, 0.03, o, 3500, 9000);                                         // золотые искры
    },
    // нежить: Скелет-маг — 0,3 с призрачный вой нарастает и костяной треск в руках, выброс, сгусток летит 0,3 с;
    // удар — глухой костяной стук, тёмный провал вниз, души с воем уходят вверх
    shot_necro(t) {
      const ac = S.ac, o = outP(0.65), L = t + 0.3, h = t + 0.6;
      for (const [f, d] of [[196, -12], [233, 9], [294, -5]]) {                         // вой: расстроенные «у-у» с дрожью, ползут вверх
        const os = partial(t, f, 0.05, 0.12, o, 'sine', 0.3, f * 1.35); os.detune.value = d;
        const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = rnd(5, 7); lg.gain.value = 35;
        l.connect(lg); lg.connect(os.detune); l.start(t); l.stop(L + 0.2);
      }
      swell(t, 0.3, 300, 1800, 0.15, o);
      for (let i = 0; i < 7; i++) strike(t + rnd(0.02, 0.28), rnd(700, 1100), WOOD, 0.05, o, 2500);   // костяной треск в руках
      hiss(L, 'bandpass', 900, 2500, 1.2, 0.35, 0.01, 0.12, o);                          // выброс
      partial(L, 120, 0.25, 0.3, o, 'sawtooth', 0.01, 70);
      fm(L, 220, 160, 0.3, 0.05, o);                                                      // гул полёта уходит вниз
      strike(h, rnd(380, 420), WOOD, 0.3, o, 3000); thump(h, 90, 0.8, 0.35, o);           // костяной стук
      sub(h, 55, 1, 1.0, o);                                                             // тёмный провал вниз
      debris(h, 10, 0.25, 0.25, o);                                                      // кости рассыпаются
      for (const [f, dl] of [[880, 0.1], [740, 0.25], [988, 0.4]]) {                     // души с воем уходят вверх
        const os = partial(h + dl, f, 0.025, 0.5, o, 'sine', 0.15, f * 1.5);
        const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = 6; lg.gain.value = 25;
        l.connect(lg); lg.connect(os.detune); l.start(h + dl); l.stop(h + dl + 0.8);
      }
    },
    // демоны: Обелиск, «Трясина» (образец «hit sharp»), звук разложен по этапам анимации в js/gl/board3d.js:
    // 0–0,6 обелиск растёт — дрожащие тона нарастают; 0,6 — под целью вспыхивает пентаграмма — резкий тяжёлый удар;
    // 0,6–1,35 цель трясётся — шипение и треск усиливаются; 1,35–2,5 цель тонет — тон уходит вниз в низкое рычание;
    // 2,5 и 2,78 — фигура исчезла, расходятся круги — два глухих толчка; затем тихий хвост
    shot_obelisk(t) {
      const ac = S.ac, o = outP(0.6), h = t + 0.6, sink = t + 1.35, gone = t + 2.5;
      sub(h, 55, 1, 1.2, o);                                                            // удар: глубокий провал вниз
      partial(sink + 0.45, 90, 0.5, 0.8, o, 'sine', 0.15, 40);                         // рычание тонущей цели — ещё и в самом низу
      sub(gone, 80, 0.6, 0.5, o); sub(gone + 0.28, 70, 0.5, 0.5, o);
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1600; lp.Q.value = 2; lp.connect(o);
      for (const [f, v] of [[420, 0.05], [690, 0.04], [1150, 0.03]]) {                  // заряд: дрожащие тона ползут вверх
        const os = partial(t, f, v, 0.06, o, 'triangle', 0.55, f * 1.7);
        const l = ac.createOscillator(), lg = ac.createGain(); l.frequency.value = rnd(7, 11); lg.gain.value = 60;
        l.connect(lg); lg.connect(os.detune); l.start(t); l.stop(h + 0.1);
      }
      swell(t, 0.55, 400, 2000, 0.12, o);
      hiss(h, 'bandpass', 3200, 1500, 1, 0.55, 0.001, 0.05, o);                         // удар
      thump(h, 65, 1, 0.5, o); partial(h, 130, 0.4, 0.3, o, 'sine', 0.003, 60);
      partial(h, 2200, 0.1, 0.25, o, 'sine', 0.002, 2100);
      hiss(h + 0.05, 'highpass', 4000, 6500, 0.7, 0.18, 0.6, 0.25, o);                  // шипение пентаграммы нарастает, пока цель трясётся
      for (let i = 0; i < 45; i++) {                                                     // треск: всё гуще к началу погружения
        const tt = h + Math.sqrt(Math.random()) * 0.8;
        hiss(tt, 'bandpass', rnd(3000, 8000), 0, 2, 0.2 * rnd(0.3, 1), 0.001, rnd(0.006, 0.02), o);
      }
      partial(sink, 860, 0.22, 0.55, lp, 'sawtooth', 0.15, 430);                         // цель тонет: тон уходит вниз
      partial(sink + 0.45, 450, 0.4, 0.7, lp, 'sawtooth', 0.12, 170);                   // и переходит в низкое рычание
      hiss(sink + 0.4, 'lowpass', 700, 150, 0.8, 0.55, 0.2, 0.9, o);
      thump(gone, 200, 0.7, 0.25, o); partial(gone, 150, 0.35, 0.3, o, 'sine', 0.003, 110);   // исчезла — два глухих толчка
      thump(gone + 0.28, 170, 0.6, 0.3, o);
      for (let i = 0; i < 7; i++) partial(gone + 0.35 + i * rnd(0.06, 0.12), rnd(600, 1600), 0.015, rnd(0.3, 0.6), o, 'sine', 0.01);   // тихий хвост
    },
    // Е1 обрушение тяжёлое: глубже гул, крупные глыбы — меньше, но тяжелее, долгий хвост осыпи
    capture_i(t) {
      const o = out(0.4);
      hiss(t, 'highpass', 1500, 700, 0.8, 0.55, 0.001, 0.09, o);
      strike(t, rnd(220, 250), STONE, 0.2, o, 2000);
      thump(t, 45, 0.9, 0.6, o);
      partial(t, 38, 0.6, 1.6, o, 'sine', 0.04, 28);                                   // глубокий гул
      hiss(t + 0.03, 'lowpass', 500, 90, 0.7, 0.45, 0.08, 1.4, o);
      for (const [d, f, v] of [[0.12, 60, 0.8], [0.27, 75, 0.65], [0.38, 52, 0.75], [0.55, 85, 0.45]]) {
        thump(t + d, f * rnd(0.95, 1.05), v, 0.3, o);
        strike(t + d, rnd(150, 230), STONE, v * 0.18, o, 1500);
        debris(t + d, 6, 0.15, 0.16, o);
      }
      hiss(t + 0.5, 'bandpass', 1200, 500, 1, 0.12, 0.1, 0.9, o);                      // осыпь щебня
      debris(t + 0.6, 20, 0.9, 0.1, o);
    },
    // Е2 обрушение с трещиной: сначала камень трещит и трещина бежит, затем всё рушится
    capture_j(t) {
      const o = out(0.35);
      for (let i = 0; i < 7; i++) {                                                    // трещина бежит
        const tt = t + i * 0.035 + rnd(0, 0.01);
        hiss(tt, 'highpass', rnd(2000, 3500), 1200, 1, 0.25 + i * 0.04, 0.001, 0.025, o);
        strike(tt, rnd(600, 900), STONE, 0.04, o);
      }
      const c = t + 0.28;
      hiss(c, 'highpass', 1600, 800, 0.8, 0.5, 0.001, 0.07, o);                        // раскол
      thump(c, 50, 0.9, 0.5, o);
      partial(c, 45, 0.5, 1.2, o, 'sine', 0.03, 32);
      hiss(c + 0.02, 'lowpass', 700, 110, 0.7, 0.35, 0.05, 1.0, o);
      for (let i = 0; i < 6; i++) {
        const tt = c + 0.08 + i * rnd(0.07, 0.12);
        thump(tt, rnd(55, 90), rnd(0.35, 0.6), 0.22, o);
        strike(tt, rnd(180, 300), STONE, rnd(0.06, 0.12), o, 1800);
      }
      debris(c + 0.1, 30, 0.9, 0.17, o);
    },
    // Е3 обрушение короткое: то же обрушение, но сжатое до полсекунды — чтобы не утомляло в частых взятиях
    capture_k(t) {
      const o = out(0.3);
      hiss(t, 'highpass', 1800, 900, 0.8, 0.5, 0.001, 0.06, o);
      strike(t, rnd(280, 320), STONE, 0.18, o, 2400);
      thump(t, 55, 0.85, 0.35, o);
      hiss(t + 0.02, 'lowpass', 700, 130, 0.7, 0.3, 0.03, 0.55, o);
      for (let i = 0; i < 4; i++) {
        const tt = t + 0.06 + i * rnd(0.05, 0.08);
        thump(tt, rnd(60, 100), rnd(0.3, 0.5), 0.15, o);
        strike(tt, rnd(200, 320), STONE, rnd(0.05, 0.1), o, 1800);
      }
      debris(t + 0.08, 18, 0.45, 0.16, o);
    },
    // Е взятие: обрушение — резкий раскол камня, глыбы валятся одна за другой, низкий гул обвала
    capture_g(t) {
      const o = out(0.35);
      hiss(t, 'highpass', 1800, 900, 0.8, 0.5, 0.001, 0.07, o);                       // раскол
      strike(t, rnd(300, 340), STONE, 0.18, o, 2600);
      partial(t, 50, 0.5, 1.1, o, 'sine', 0.02, 35);                                   // гул
      hiss(t + 0.02, 'lowpass', 700, 120, 0.7, 0.35, 0.05, 1.0, o);
      for (let i = 0; i < 6; i++) {                                                    // глыбы падают
        const tt = t + 0.08 + i * rnd(0.07, 0.12);
        thump(tt, rnd(55, 95), rnd(0.35, 0.6), 0.2, o);
        strike(tt, rnd(180, 320), STONE, rnd(0.06, 0.12), o, 1800);
      }
      debris(t + 0.1, 30, 0.9, 0.18, o);                                               // каменная крошка
    },
    // Ж взятие: взрыв камня — глухой взрыв, фигуру разносит на куски, осколки разлетаются и стучат вокруг
    capture_h(t) {
      const o = out(0.35);
      thump(t, 42, 1, 0.7, o);
      hiss(t, 'lowpass', 3000, 150, 0.6, 0.6, 0.002, 0.6, o);                          // взрывная волна
      hiss(t, 'highpass', 3000, 1500, 0.7, 0.3, 0.001, 0.06, o);
      strike(t, 220, STONE, 0.15, o);
      for (let i = 0; i < 12; i++) {                                                   // куски падают на доску
        const tt = t + 0.15 + Math.pow(Math.random(), 1.3) * 0.7;
        strike(tt, rnd(350, 700), STONE, rnd(0.03, 0.08), o, 2500);
        thump(tt, rnd(110, 160), rnd(0.08, 0.18), 0.05, o);
      }
      debris(t + 0.05, 25, 0.6, 0.15, o);
    },
    // Г взятие: короткий каменный — один тяжёлый удар с треском, без долгого шелеста
    capture_f(t) {
      const o = out(0.2);
      thump(t, 62, 0.9, 0.28, o);
      strike(t, rnd(240, 270), STONE, 0.22, o, 2200);
      hiss(t, 'highpass', 2500, 1500, 0.7, 0.35, 0.001, 0.05, o);                     // треск
      debris(t + 0.01, 10, 0.12, 0.2, o);
    },
    // Б призыв светлый: торжественный горн — короткая фанфара вверх с литаврой
    summon_f(t) {
      const o = out(0.4);
      [[392, 0, 0.12], [523, 0.14, 0.12], [659, 0.28, 0.6]].forEach(([f, d, dur]) => { brass(t + d, f, 0.06, dur, o); brass(t + d, f * 1.5, 0.02, dur, o); });
      timpani(t + 0.28, 131, 0.35, o);
      sparkle(t + 0.3, 0.5, 8, 0.02, o, 3000, 8000);
    },
    // Г призыв светлый: один чистый торжественный удар колокола
    summon_g(t) {
      const o = out(0.6);
      strike(t, 392, BELL, 0.16, o, 4000);
      thump(t, 98, 0.25, 0.4, o);
    },
    // 2В взятие: фигуру сбивают с доски — удар фигуры о фигуру, падение и перекатывание
    capture_c(t) {
      const o = out(0.15);
      strike(t, rnd(400, 450), STONE, 0.2, o, 3500); thump(t, 110, 0.5, 0.1, o);     // удар
      let tt = t + 0.18, v = 0.35, gap = 0.16;
      for (let i = 0; i < 6; i++) {                                                   // подпрыгивает всё ниже и чаще
        thump(tt, rnd(120, 150), v, 0.06, o); strike(tt, rnd(380, 460), STONE, v * 0.35, o, 3000);
        tt += gap; gap *= 0.62; v *= 0.62;
      }
      hiss(tt, 'bandpass', 900, 700, 2, 0.05, 0.05, 0.45, o);                          // катится и замирает
    },
    // 2Г взятие: фигура рассыпается в пыль — хрусткий удар и долгий шелест осыпающегося песка
    capture_d(t) {
      const o = out(0.3);
      thump(t, 70, 0.6, 0.3, o);
      hiss(t, 'highpass', 2000, 1200, 0.7, 0.35, 0.001, 0.08, o);
      debris(t + 0.02, 20, 0.3, 0.15, o);
      hiss(t + 0.05, 'bandpass', 3500, 1500, 0.8, 0.18, 0.15, 1.2, o);                 // песок сыплется
      hiss(t + 0.1, 'lowpass', 900, 300, 0.7, 0.12, 0.2, 1.0, o);
    },
    // 2Д взятие: кинематографичный удар — короткий свист замаха и тяжёлый «бум»
    capture_e(t) {
      const o = out(0.35);
      swell(t, 0.18, 800, 3000, 0.18, o);
      const h = t + 0.18;
      thump(h, 45, 1, 0.8, o);
      hiss(h, 'lowpass', 2500, 150, 0.7, 0.5, 0.002, 0.5, o);
      strike(h, 300, STONE, 0.15, o);
      hiss(h, 'highpass', 3000, 2000, 0.7, 0.2, 0.001, 0.05, o);
    },
    // 4В призыв светлый: луч света — мягкий нарастающий вдох и светлый аккорд, который сияет
    summon_c(t) {
      const o = out(0.6);
      swell(t, 0.5, 600, 3500, 0.1, o);
      for (const f of [523, 659, 784, 1047]) partial(t + 0.3, f, 0.05, 1.2, o, 'triangle', 0.25);
      choir(t + 0.3, [523, 784], 0.04, 0.3, 0.8, o);
      sparkle(t + 0.5, 0.9, 16, 0.025, o, 3000, 9000);
    },
    // 4Г призыв светлый: «обратный» колокол втягивается и раскрывается ударом колокола
    summon_d(t) {
      const o = out(0.55);
      for (const f of [784, 1175, 1568]) partial(t, f, 0.06, 0.02, o, 'sine', 0.45);  // нарастающий колокольный тон
      swell(t, 0.45, 2000, 8000, 0.06, o);
      strike(t + 0.47, 784, BELL, 0.12, o, 6000);
      celesta(t + 0.5, 1568, 0.05, o);
    },
    // 4Д призыв светлый: феи — быстрая звенящая россыпь вверх и лёгкий аккорд
    summon_e(t) {
      const o = out(0.5);
      [1047, 1175, 1319, 1568, 1760, 2093, 2349, 2637].forEach((f, i) => celesta(t + i * 0.035, f, 0.045, o));
      sparkle(t + 0.2, 0.6, 20, 0.03, o, 4000, 11000);
      for (const f of [523, 659, 784]) partial(t + 0.3, f, 0.04, 0.8, o, 'sine', 0.05);
    },
    /* ---- варианты на выбор (А и Б) для звуков, которые переделываются ---- */
    // 1А ход: фигура из твёрдого дерева на лакированной доске — звонкий сухой «клак»
    move_a(t) {
      const o = out(0.1);
      hiss(t, 'highpass', 3500, 2500, 0.8, 0.25, 0.001, 0.012, o);
      strike(t, rnd(1150, 1300), WOOD, 0.2, o, 5000);
      strike(t, rnd(480, 540), WOOD, 0.14, o);
      thump(t, rnd(200, 230), 0.2, 0.04, o);
    },
    // 1Б ход: тяжёлая каменная фигура на каменной доске — низкий плотный «ток» с песчинкой
    move_b(t) {
      const o = out(0.14);
      hiss(t, 'bandpass', 1600, 900, 1.2, 0.06, 0.03, 0.05, o);
      const k = t + 0.06;
      thump(k, rnd(95, 110), 0.5, 0.09, o);
      strike(k, rnd(380, 430), STONE, 0.16, o, 2800);
      debris(k + 0.01, 3, 0.05, 0.05, o);
    },
    // 2А взятие: удар оружием — металлический лязг, тяжёлый удар, фигура рассыпается
    capture_a(t) {
      const o = out(0.3);
      hiss(t, 'highpass', 2500, 1500, 0.7, 0.4, 0.001, 0.06, o);
      strike(t, rnd(620, 700), ANVIL, 0.18, o);
      thump(t, 75, 0.8, 0.35, o);
      strike(t + 0.05, 260, STONE, 0.2, o);
      debris(t + 0.06, 22, 0.6, 0.14, o);
      hiss(t + 0.05, 'lowpass', 500, 120, 0.8, 0.3, 0.02, 0.5, o);
    },
    // 2Б взятие: фигура разлетается, как хрусталь, — звонкий взрыв осколков над глухим ударом
    capture_b(t) {
      const o = out(0.4);
      thump(t, 60, 0.75, 0.5, o);
      hiss(t, 'highpass', 4000, 2000, 0.6, 0.45, 0.001, 0.25, o);
      for (let i = 0; i < 16; i++) strike(t + Math.pow(Math.random(), 2) * 0.5, rnd(1800, 5200), GLASS, rnd(0.02, 0.06), o);
      sparkle(t + 0.05, 0.8, 20, 0.03, o, 4000, 10000);
    },
    // 3А выстрел: лук — щелчок тетивы, свист стрелы, стрела вонзается
    ranged_a(t) {
      const o = out(0.2), fly = 0.3;
      partial(t, 110, 0.4, 0.18, o, 'triangle', 0.002, 95);                  // тетива
      partial(t, 220, 0.15, 0.12, o, 'sine', 0.002, 190);
      hiss(t, 'highpass', 3000, 3000, 0.7, 0.15, 0.001, 0.02, o);
      hiss(t + 0.03, 'bandpass', 3000, 1800, 8, 0.12, fly * 0.5, fly * 0.5, o);   // свист стрелы
      thump(t + fly, 140, 0.55, 0.12, o);                                         // вонзилась
      strike(t + fly, rnd(500, 560), WOOD, 0.15, o, 3500);
      partial(t + fly + 0.01, 160, 0.12, 0.25, o, 'triangle', 0.002, 150);        // древко дрожит
    },
    // 3Б выстрел: огненный шар — гудящее пламя летит и взрывается
    ranged_b(t) {
      const o = out(0.35), fly = 0.45;
      swell(t, fly, 300, 1400, 0.3, o);
      for (let i = 0; i < 10; i++) hiss(t + Math.random() * fly, 'bandpass', rnd(1500, 4000), 0, 3, 0.05, 0.001, 0.015, o);   // треск огня
      thump(t + fly, 50, 0.9, 0.6, o);
      hiss(t + fly, 'lowpass', 1500, 150, 0.7, 0.55, 0.003, 0.7, o);              // взрыв
      hiss(t + fly + 0.05, 'bandpass', 900, 300, 1, 0.2, 0.05, 0.6, o);
      debris(t + fly + 0.05, 12, 0.6, 0.08, o);
    },
    // 4А призыв светлый: ангельский хор раскрывается под арфу
    summon_a(t) {
      const o = out(0.6);
      choir(t, [392, 494, 587], 0.1, 0.35, 0.9, o);
      [392, 440, 494, 587, 659, 784, 880, 988].forEach((f, i) => pluck(t + 0.05 + i * 0.04, f, 0.06, o, 0.9));   // глиссандо арфы
      strike(t + 0.4, 1568, BELL, 0.03, o);
    },
    // 4Б призыв светлый: открывается портал — нарастающий вихрь, яркий удар колокола, мерцание
    summon_b(t) {
      const o = out(0.55);
      swell(t, 0.45, 400, 5000, 0.18, o);
      strike(t + 0.45, 784, BELL, 0.12, o, 7000);
      thump(t + 0.45, 90, 0.3, 0.3, o);
      sparkle(t + 0.45, 0.9, 24, 0.035, o, 3000, 10000);
    },
    // 5А призыв тёмный: демонический рык нарастает и обрывается ударом
    summonDark_a(t) {
      const o = out(0.45), e = t + 0.65;
      growl(t, 0.65, 70, 95, 0.3, o);
      swell(t, 0.65, 200, 1500, 0.15, o);
      thump(e, 48, 0.9, 0.7, o);
      hiss(e, 'lowpass', 500, 90, 0.8, 0.4, 0.003, 0.6, o);
    },
    // 5Б призыв тёмный: тёмный портал — глубокий гул, шёпот, тяжёлый металлический удар
    summonDark_b(t) {
      const o = out(0.6), e = t + 0.7;
      partial(t, 40, 0.5, 1.4, o, 'sine', 0.5, 36);
      for (let i = 0; i < 5; i++) whisper(t + 0.05 + i * 0.12, 0.25, 0.06, o);
      swell(t + 0.1, 0.6, 3000, 800, 0.12, o);
      strike(e, 180, ANVIL, 0.18, o);
      thump(e, 52, 0.8, 0.6, o);
    },
    // 6А призыв дварфов: плотник — гвозди забиваются молотком, пила, механизм щёлкает
    summonBuild_a(t) {
      const o = out(0.2);
      for (const d of [0, 0.16, 0.3]) { strike(t + d, rnd(700, 800), WOOD, 0.18, o, 3000); thump(t + d, 160, 0.3, 0.05, o); strike(t + d, 2600, ANVIL, 0.02, o); }
      sawStroke(t + 0.5, 0.2, true, 0.18, o); sawStroke(t + 0.72, 0.2, false, 0.16, o);
      gears(t + 1.0, 5, 0.16, o);
    },
    // 6Б призыв дварфов: кузница — три тяжёлых удара по наковальне, шипит пар, механизм встаёт на место
    summonBuild_b(t) {
      const o = out(0.3);
      for (const d of [0, 0.32, 0.64]) { strike(t + d, rnd(820, 900), ANVIL, 0.16, o, 3000); thump(t + d, 110, 0.4, 0.12, o); }
      hiss(t + 0.9, 'highpass', 3000, 5000, 0.7, 0.12, 0.05, 0.6, o);                 // пар
      gears(t + 1.0, 4, 0.2, o);
    },
    // 7А воскрешение: удар сердца, потом свет поднимается и раскрывается аккорд
    revive_a(t) {
      const o = out(0.55);
      thump(t, 60, 0.6, 0.15, o); thump(t + 0.22, 58, 0.45, 0.15, o);
      swell(t + 0.3, 0.5, 1000, 6000, 0.1, o);
      choir(t + 0.6, [262, 330, 392, 523], 0.1, 0.15, 0.8, o);
      sparkle(t + 0.8, 0.8, 18, 0.03, o);
    },
    // 7Б воскрешение: глиссандо арфы снизу вверх и звон колокольчиков
    revive_b(t) {
      const o = out(0.6);
      [262, 294, 330, 392, 440, 523, 587, 659, 784, 880, 1047].forEach((f, i) => pluck(t + i * 0.045, f, 0.06, o, 1.0));
      strike(t + 0.5, 1047, GLASS, 0.05, o); strike(t + 0.6, 1319, GLASS, 0.04, o);
      choir(t + 0.3, [523, 659], 0.04, 0.3, 0.6, o);
    },
    // 8А превращение: волшебная волна вверх и оркестровый мажорный аккорд
    convert_a(t) {
      const o = out(0.4);
      swell(t, 0.35, 500, 4000, 0.12, o);
      for (const f of [262, 330, 392, 523]) brass(t + 0.35, f, 0.035, 0.45, o);
      timpani(t + 0.35, 131, 0.3, o);
      sparkle(t + 0.35, 0.6, 14, 0.03, o);
    },
    // 8Б превращение: звонкая челеста — «волшебная шкатулка» вверх
    convert_b(t) {
      const o = out(0.45);
      [784, 988, 1175, 1568, 1976, 2349].forEach((f, i) => celesta(t + i * 0.07, f, 0.07, o));
      sparkle(t + 0.4, 0.5, 10, 0.025, o, 4000, 10000);
    },
    // 9А особый ход: мягкий вихрь и тёплый магический колокол
    special_a(t) {
      const o = out(0.5);
      swell(t, 0.2, 800, 3000, 0.08, o);
      strike(t + 0.2, 620, BELL, 0.09, o);
      celesta(t + 0.25, 1240, 0.04, o);
    },
    // 9Б особый ход: заряд энергии — нарастающий гул и треск разряда
    special_b(t) {
      const o = out(0.35);
      fm(t, 220, 880, 0.35, 0.12, o);
      for (let i = 0; i < 8; i++) hiss(t + 0.3 + Math.random() * 0.15, 'highpass', rnd(3000, 6000), 0, 1, 0.08, 0.001, 0.01, o);
      thump(t + 0.35, 140, 0.3, 0.12, o);
    },
    // ход: деревянная шахматная фигура на войлочном донышке ставится на доску —
    // короткое шуршание, мягкий глухой «тук» и лёгкий звонкий отклик дерева
    move(t) {
      const o = out(0.06);
      hiss(t, 'bandpass', rnd(2500, 3200), 1800, 1.5, 0.05, 0.02, 0.05, o);     // донышко скользит по доске
      const k = t + rnd(0.05, 0.07);
      thump(k, rnd(150, 175), 0.38, 0.06, o);                                   // войлок гасит удар — глухой низ
      strike(k, rnd(820, 900), WOOD, 0.13, o, 4200);                            // звонкое дерево фигуры
      strike(k + 0.012, rnd(1250, 1400), WOOD, 0.04, o);                         // доска откликается
    },
    // ближнее взятие: рушится каменная статуя — трещины бегут по камню, она раскалывается,
    // тяжёлые глыбы одна за другой падают на пол и подскакивают, долго гудит обвал, оседает пыль
    capture(t) {
      const o = out(0.4);
      // 1) трещины: несколько сухих щелчков, всё чаще и громче (≈0,25 с)
      [0, 0.09, 0.15, 0.19, 0.22].forEach((d, i) => {
        hiss(t + d, 'bandpass', rnd(1800, 3200), 0, 2.5, 0.12 + i * 0.05, 0.001, 0.025, o);
        partial(t + d, rnd(700, 1100), 0.04 + i * 0.015, 0.04, o);
      });
      hiss(t, 'bandpass', 600, 900, 3, 0.06, 0.18, 0.1, o);               // скрип напряжённого камня
      // 2) раскол: громкий треск, глубокий удар
      const b = t + 0.25;
      hiss(b, 'highpass', 900, 400, 0.6, 0.6, 0.001, 0.09, o);
      hiss(b + 0.01, 'bandpass', 1800, 700, 1.2, 0.4, 0.001, 0.14, o);
      thump(b, 62, 0.8, 0.6, o);
      strike(b, rnd(180, 210), STONE, 0.3, o);
      // 3) глыбы: падают с разной высоты, бьются об пол низким глухим ударом и подскакивают
      for (let i = 0; i < 5; i++) {
        const tt = b + 0.18 + i * rnd(0.1, 0.2), big = 1 - i * 0.12;
        thump(tt, rnd(55, 85), 0.55 * big, 0.4, o);
        strike(tt, rnd(150, 260), STONE, 0.16 * big, o, 1800);
        const hop = tt + rnd(0.08, 0.14);                                 // отскок — тише и выше
        thump(hop, rnd(80, 110), 0.2 * big, 0.2, o);
        strike(hop, rnd(260, 400), STONE, 0.06 * big, o, 2500);
      }
      // 4) обвал: долгий низкий рокот осыпающейся массы
      hiss(b + 0.03, 'lowpass', 350, 90, 0.7, 0.45, 0.08, 1.4, o);
      hiss(b + 0.1, 'bandpass', 700, 250, 1, 0.2, 0.1, 1.0, o);
      // 5) мелкие обломки и щебень, потом пыль
      debris(b + 0.1, 40, 1.3, 0.12, o);
      hiss(b + 0.6, 'highpass', 3000, 5000, 0.7, 0.07, 0.25, 0.9, o);
    },
    // дальняя атака: магический снаряд — искрящийся свист нарастает, пролетает и бьёт с яркой вспышкой
    ranged(t) {
      const o = out(0.3), fly = 0.38;
      swell(t, fly, 600, 2600, 0.22, o);
      hiss(t + 0.05, 'bandpass', 1500, 5000, 6, 0.1, fly * 0.6, fly * 0.3, o);
      sparkle(t + 0.05, fly, 10, 0.03, o, 3000, 8000);
      thump(t + fly, 110, 0.55, 0.25, o);
      hiss(t + fly, 'highpass', 2000, 800, 0.7, 0.3, 0.002, 0.18, o);
      strike(t + fly, rnd(700, 800), GLASS, 0.07, o);
      sparkle(t + fly, 0.35, 12, 0.04, o, 2500, 7000);
    },
    // призыв (светлый): восходящее мерцание, светлый аккорд раскрывается и рассыпается искрами
    summon(t) {
      const o = out(0.5);
      swell(t, 0.3, 1500, 6000, 0.08, o);
      [523, 659, 784, 1047, 1319].forEach((f, i) => pluck(t + 0.2 + i * 0.05, f, 0.07, o, 0.6));
      choir(t + 0.15, [523, 659, 784], 0.05, 0.2, 0.6, o);
      sparkle(t + 0.25, 0.7, 18, 0.035, o, 3000, 9000);
    },
    // призыв (тёмный): звук «задом наперёд» нарастает со скрежещущим визгом, обрывается низким ударом и лязгом
    summonDark(t) {
      const o = out(0.45), e = t + 0.6;
      swell(t, 0.6, 300, 3500, 0.3, o);
      const sc = partial(t + 0.15, 900, 0.07, 0.48, o, 'sawtooth', 0.4, 2400);    // визг
      const lfo = S.ac.createOscillator(), lg = S.ac.createGain(); lfo.frequency.value = 23; lg.gain.value = 60;
      lfo.connect(lg); lg.connect(sc.frequency); lfo.start(t + 0.15); lfo.stop(e + 0.1);
      thump(e, 55, 0.8, 0.7, o);
      hiss(e, 'lowpass', 600, 100, 0.8, 0.35, 0.003, 0.6, o);
      hiss(e + 0.05, 'bandpass', 1400, 500, 6, 0.15, 0.02, 0.45, o);             // скрежет и остановка
      strike(e, 230, STONE, 0.12, o);
    },
    // призыв дварфов: стройка — пила туда-обратно, два удара по наковальне, щёлкают шестерни и механизм встаёт на место
    summonBuild(t) {
      const o = out(0.25);
      sawStroke(t, 0.22, true, 0.22, o); sawStroke(t + 0.24, 0.22, false, 0.2, o);
      for (const d of [0.55, 0.8]) { strike(t + d, rnd(1050, 1150), ANVIL, 0.13, o, 3500); thump(t + d, 120, 0.25, 0.1, o); }
      gears(t + 1.05, 6, 0.18, o);
    },
    // воскрешение: целительная магия — светлый хор поднимается, вокруг переливаются искры
    revive(t) {
      const o = out(0.55);
      swell(t, 0.4, 2000, 7000, 0.05, o);
      choir(t, [262, 330, 392, 523], 0.11, 0.5, 1.2, o);
      sparkle(t + 0.2, 1.2, 26, 0.03, o, 2500, 8000);
      [1047, 1319, 1568].forEach((f, i) => pluck(t + 0.5 + i * 0.12, f, 0.04, o, 0.8));
    },
    // превращение: «усиление» — бодрая мелодичная восходящая фраза с блеском на последней ноте
    convert(t) {
      const o = out(0.3);
      [523, 659, 784, 1047, 1319].forEach((f, i) => pluck(t + i * 0.07, f, 0.11, o, i === 4 ? 0.8 : 0.25));
      pluck(t + 0.28, 1568, 0.06, o, 0.9);
      sparkle(t + 0.28, 0.5, 12, 0.035, o, 3500, 9000);
    },
    // особый ход: заклинание записано — короткий шелест, магический перезвон и искры
    special(t) {
      const o = out(0.45);
      hiss(t, 'bandpass', 1800, 4000, 1.5, 0.06, 0.06, 0.12, o);
      strike(t + 0.08, rnd(1180, 1260), BELL, 0.07, o, 6000);
      pluck(t + 0.12, 1760, 0.05, o, 0.5); pluck(t + 0.2, 2349, 0.04, o, 0.5);
      sparkle(t + 0.1, 0.5, 12, 0.03, o);
    },
    // шах: шокирующий поворот — низкий удар, тревожный диссонанс и долгий металлический звон
    check(t) {
      const o = out(0.55);
      thump(t, 55, 0.9, 0.8, o);
      hiss(t, 'lowpass', 700, 120, 0.8, 0.3, 0.003, 0.5, o);
      [[220, 0.12], [233, 0.1], [311, 0.09], [466, 0.05]].forEach(([f, v]) => pluck(t, f, v, o, 1.4));   // напряжённый аккорд
      strike(t, 1480, BELL, 0.05, o, 5000);                                          // звенящий «хвост»
    },
    // победа: фанфара трубы «та-та-та-таам» с литаврами
    win(t) {
      const o = out(0.4);
      timpani(t, 98, 0.45, o);
      [[392, 0, 0.12], [392, 0.15, 0.12], [392, 0.3, 0.12], [523, 0.45, 0.5], [466, 0.98, 0.15], [523, 1.15, 1.1]].forEach(([f, d, dur]) => {
        brass(t + d, f, 0.065, dur, o); brass(t + d, f * 1.5, 0.025, dur, o);
      });
      timpani(t + 0.45, 131, 0.35, o); timpani(t + 1.15, 98, 0.5, o);
      sparkle(t + 1.15, 0.6, 10, 0.03, o);
    },
    // поражение: низкий гул медных медленно тянется и угасает
    lose(t) {
      const o = out(0.55);
      brass(t, 98, 0.06, 2.2, o); brass(t, 117, 0.045, 2.2, o); brass(t + 0.6, 73, 0.05, 1.8, o);
      timpani(t, 55, 0.35, o);
      swell(t + 1.2, 1.2, 200, 80, 0.06, o);
    },
    // ничья: двойной удар гонга
    draw(t) { const o = out(0.45); gong(t, 196, 0.14, o); gong(t + 0.7, 247, 0.1, o); }
  };
  // какой вариант звучит в игре (выбор автора); остальные варианты остаются для сравнения
  const CHOICE = { capture: 'capture_i', summon: 'summon_f', move: 'move_b', summonDark: 'summonDark_b', summonBuild: 'summonBuild_a', revive: 'revive_b', convert: 'convert_b', special: 'special_a' };
  function play(name, delay) {
    name = CHOICE[name] || name;
    const st = FC.SET || {};
    if (st.sfx === false || !SOUNDS[name]) return;
    try {
      if (!ctx()) return;
      S.master.gain.value = Math.max(0, Math.min(1, (st.sfxVol == null ? 70 : st.sfxVol) / 100)) * rnd(0.9, 1);
      S.g = GAIN[name] || 1;
      SOUNDS[name](S.ac.currentTime + 0.01 + (delay || 0));
    } catch (e) { console.warn('sfx', e); }
  }
  // звук действия по его виду
  // звук призыва зависит от фракции: светлые — сияние, тёмные — мрачный визг, дварфы — стройка
  const SUMMON_BY = { demons: 'summonDark', undead: 'summonDark', chthon: 'summonDark', dwarves: 'summonBuild' };
  const summonFor = f => SUMMON_BY[f] || 'summon';
  const BY_KIND = { move: 'move', capture: 'capture', ranged: 'ranged', revive: 'revive', convert: 'convert' };
  // выстрел: у фигуры может быть свой звук, иначе — звук её фракции, иначе — общий
  const RANGED_BY_TYPE = { archmage: 'shot_magic4', elf_queen: 'shot_magic4', obelisk: 'shot_obelisk', cherub: 'shot_holy', skeleton_mage: 'shot_necro' };
  const RANGED_BY = { elves: 'shot_bow', humans: 'shot_light4', orcs: 'shot_lightning4', demons: 'shot_laser4', fishfolk: 'shot_spit' };
  function rangedFor(type, faction) {
    const d = type && FC.PIECES && FC.PIECES[type];
    return RANGED_BY_TYPE[type] || RANGED_BY[(d && d.faction) || faction] || 'ranged';
  }
  function action(a, delay, faction, type) {
    if (a.kind === 'summon') { play(summonFor(faction), delay); return; }
    if (a.kind === 'ranged') { play(rangedFor(type, faction), delay); return; }
    play(BY_KIND[a.kind] || (a.line ? 'move' : 'special'), delay);
  }
  // выбор клетки в ожидании: призыв — звук призыва фракции, иначе — обычный ход
  function pending(pend, faction) { if (pend && pend.kind === 'cells') play(/призыв/i.test(pend.text || '') ? summonFor(faction) : 'move'); }
  // отрисовать несколько звуков подряд в буфер (для прослушивания вне игры): возвращает Promise<AudioBuffer>
  function demo(names, gap) {
    gap = gap || 1.6;
    const sr = 44100, off = new OfflineAudioContext(2, Math.ceil(sr * (names.length * gap + 2)), sr);
    const keep = S;
    S = build(off); S.master.gain.value = 0.8;
    try { names.forEach((n, i) => { S.g = GAIN[n] || 1; SOUNDS[n](0.05 + i * gap); }); } finally { S = keep; }
    return off.startRendering();
  }
  FC.Sfx = { play, action, pending, demo, names: Object.keys(SOUNDS) };

  /* фоновая музыка: один трек по кругу, тихо. Браузер не даёт звуку начаться без действия игрока,
     поэтому музыка включается после первого клика или нажатия клавиши. Настройки — FC.SET.music, FC.SET.musicVol. */
  /* два трека: спокойный (меню и начало партии) и эпичный (вторая половина партии, когда взята половина фигур).
     Смена — плавным переходом за 3 с; phase('calm' | 'battle') вызывает js/ui.js */
  const Music = (() => {
    const SRC = { calm: 'music/menu_theme.mp3', battle: 'music/battle_theme.mp3' };
    const els = {}, bad = {};
    let cur = 'calm', el = null, armed = false, fadeT = null;
    function want() { const st = FC.SET || {}; return st.music !== false && (st.musicVol == null ? 40 : st.musicVol) > 0; }
    function vol() { const st = FC.SET || {}; return Math.max(0, Math.min(1, (st.musicVol == null ? 40 : st.musicVol) / 100)) * 0.5; }
    function track(k) {
      if (!els[k]) { const a = els[k] = new Audio(SRC[k]); a.loop = true; a.preload = 'auto'; a.onerror = () => { bad[k] = true; if (cur === k) phase('calm'); }; }
      return els[k];
    }
    function apply() {
      if (!want()) { Object.values(els).forEach(a => a.pause()); return; }
      el = track(cur);
      if (!fadeT) el.volume = vol();
      if (el.paused) el.play().catch(() => arm());
    }
    // плавно перейти на другой трек; новый трек начинается сначала
    function phase(k) {
      if (!SRC[k] || bad[k] || k === cur) return;
      const from = els[cur]; cur = k;
      clearInterval(fadeT); fadeT = null;
      if (!want()) { if (from) from.pause(); return; }
      const to = track(k); to.currentTime = 0; to.volume = 0;
      to.play().catch(() => arm());
      const t0 = performance.now(), v = vol();
      fadeT = setInterval(() => {
        const x = Math.min(1, (performance.now() - t0) / 3000);
        to.volume = v * x; if (from) from.volume = v * (1 - x);
        if (x >= 1) { clearInterval(fadeT); fadeT = null; if (from) from.pause(); }
      }, 50);
      el = to;
    }
    function arm() {
      if (armed) return; armed = true;
      const go = () => { armed = false; removeEventListener('pointerdown', go, true); removeEventListener('keydown', go, true); apply(); };
      addEventListener('pointerdown', go, true); addEventListener('keydown', go, true);
    }
    return { apply, phase, get phaseNow() { return cur; }, get playing() { return !!el && !el.paused; } };
  })();
  FC.Music = Music;
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => Music.apply()); else Music.apply();
})((typeof window !== 'undefined' ? window : globalThis).FC = (typeof window !== 'undefined' ? window : globalThis).FC || {});
