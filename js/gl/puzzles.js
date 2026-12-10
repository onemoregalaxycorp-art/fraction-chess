// FRACTION CHESS — интерактивные головоломки на досках (автор 10.12.2026: «подобную интерактивность нужно добавить на все доски»).
// Первая — КРИПТЕКС Дварфов (как у да Винчи): 7 колец, на каждом «·», I, V, X. Нажатие на кольцо поворачивает его на следующий символ.
// Кольца читаются слева направо как римское число (меньший символ перед большим вычитается). Как только набрано 42 — колпаки
// разъезжаются, из криптекса поднимается свиток и показывается послание. 42 набирается разными способами: XXXXII (пустые кольца
// где угодно), XXXVVII и т. п. Текст послания — MESSAGES (автор пришлёт позже, пока заглушка).
// Использование в board3d.js: const p = makePuzzle('cryptex', { key }); scene/группа.add(p.group); каждый кадр p.update(dt);
// по нажатию p.hit(raycaster) → true, если нажатие пришлось на головоломку (тогда клетку не выбираем).
import * as THREE from 'three';
import { makeFX } from './fx.js';

export const MESSAGES = {
  dwarves: 'Послание Дварфов скоро появится здесь.\n(текст пришлёт автор)',
};
const CODE = 42;
const SYMS = ['', 'I', 'V', 'X'];
const VAL = { I: 1, V: 5, X: 10 };

// римское число из символов колец; пустые кольца пропускаются; меньший перед большим — вычитается
export function romanValue(syms) {
  const s = syms.filter(Boolean);
  if (!s.length) return 0;
  let v = 0;
  for (let i = 0; i < s.length; i++) {
    const a = VAL[s[i]], b = i + 1 < s.length ? VAL[s[i + 1]] : 0;
    v += a < b ? -a : a;
  }
  return v;
}

/* ---------- текстуры ---------- */
function ringTexture() {
  const W = 512, H = 128, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, H);
  grd.addColorStop(0, '#5a3b17'); grd.addColorStop(0.5, '#b07a32'); grd.addColorStop(1, '#5a3b17');
  g.fillStyle = grd; g.fillRect(0, 0, W, H);
  g.strokeStyle = 'rgba(30,18,6,.8)'; g.lineWidth = 6;
  for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(i * W / 4, 0); g.lineTo(i * W / 4, H); g.stroke(); }
  g.fillStyle = 'rgba(255,220,150,.35)'; g.fillRect(0, 6, W, 4); g.fillRect(0, H - 10, W, 4);
  SYMS.forEach((s, i) => {
    g.save();
    g.translate((i + 0.5) * W / 4, H / 2);
    g.rotate(Math.PI / 2);                    // по окружности — «вверх» символа (см. разбор осей в makeCryptex)
    g.font = 'bold 86px "Times New Roman", serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = '#2a1606'; g.fillText(s || '·', 2, 4);
    g.fillStyle = '#ffd88a'; g.fillText(s || '·', 0, 0);
    g.restore();
  });
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function scrollTexture(text) {
  const W = 512, H = 384, c = document.createElement('canvas'); c.width = W; c.height = H;
  const g = c.getContext('2d');
  g.fillStyle = '#ead7a6'; g.fillRect(0, 0, W, H);
  g.strokeStyle = '#8a6a32'; g.lineWidth = 10; g.strokeRect(10, 10, W - 20, H - 20);
  g.fillStyle = '#3a2410'; g.font = '30px Georgia, serif'; g.textAlign = 'center';
  const lines = []; text.split('\n').forEach(p => {
    let cur = ''; p.split(' ').forEach(w => { const t = cur ? cur + ' ' + w : w; if (g.measureText(t).width > W - 60) { lines.push(cur); cur = w; } else cur = t; });
    lines.push(cur);
  });
  lines.forEach((l, i) => g.fillText(l, W / 2, H / 2 - (lines.length - 1) * 19 + i * 38));
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* ---------- окно с посланием (поверх игры) ---------- */
function showMessage(text) {
  let el = document.getElementById('fc-puzzle-msg');
  if (!el) {
    el = document.createElement('div'); el.id = 'fc-puzzle-msg';
    el.style.cssText = 'position:fixed;left:50%;top:50%;transform:translate(-50%,-50%);z-index:9999;max-width:min(520px,86vw);' +
      'padding:28px 34px;background:#ead7a6;color:#3a2410;border:6px double #8a6a32;border-radius:10px;font:20px/1.5 Georgia,serif;' +
      'text-align:center;white-space:pre-line;box-shadow:0 10px 40px rgba(0,0,0,.6);cursor:pointer';
    el.title = 'Закрыть';
    el.addEventListener('click', () => { el.style.display = 'none'; });
    document.body.appendChild(el);
  }
  el.textContent = text; el.style.display = 'block';
}

/* ---------- криптекс ----------
   Оси: группа лежит вдоль X. Кольцо — цилиндр (ось Y), повёрнутый на 90° вокруг Z. Точка текстуры u=0 смотрит на +Z (к белым);
   вдоль u на этой стороне поверхность идёт вверх (+Y мира), вдоль v — по оси криптекса. Символ i нарисован в u=(i+0.5)/4, поэтому
   чтобы он смотрел на +Z (и чуть вверх — TILT), кольцо поворачиваем на −(i+0.5)·π/2. */
function makeCryptex(opts) {
  const N = 7, R = 0.2, RW = 0.15, GAP = 0.012, CAP = 0.22;
  const TILT = 0.5;                                 // окно чтения — на 0,5 рад вверх от горизонтали, к камере
  const L = N * RW + (N - 1) * GAP;
  const group = new THREE.Group();
  const bronze = new THREE.MeshStandardMaterial({ color: 0xb07a32, metalness: 0.85, roughness: 0.35 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x3a2a18, metalness: 0.6, roughness: 0.5 });
  const tex = ringTexture();
  const ringMat = new THREE.MeshStandardMaterial({ map: tex, metalness: 0.7, roughness: 0.38, emissive: 0x000000 });
  // сердцевина
  const core = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.82, R * 0.82, L + 0.02, 24), dark);
  core.rotation.z = Math.PI / 2; group.add(core);
  // кольца
  const rings = [], state = [];
  const startState = [3, 0, 2, 1, 3, 0, 1];         // не 42 — XVIXI… → начальное значение не открывает
  for (let i = 0; i < N; i++) {
    const pv = new THREE.Group(); pv.rotation.z = Math.PI / 2;
    pv.position.x = -L / 2 + RW / 2 + i * (RW + GAP);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(R, R, RW, 40, 1, false), [ringMat, bronze, bronze]);
    m.userData.ring = i;
    pv.add(m); group.add(pv);
    // рёбра колец
    const rim = new THREE.Mesh(new THREE.TorusGeometry(R, 0.012, 6, 40), bronze);
    rim.rotation.y = Math.PI / 2; rim.position.x = pv.position.x + RW / 2 + GAP / 2; if (i < N - 1) group.add(rim);
    state.push(startState[i]); rings.push(m);
    m.rotation.y = m.userData.goal = -(state[i] + 0.5) * Math.PI / 2 + TILT;
  }
  // колпаки с остриём
  const caps = [-1, 1].map(sg => {
    const c = new THREE.Group();
    const cyl = new THREE.Mesh(new THREE.CylinderGeometry(R * 1.1, R * 1.1, CAP, 32), bronze); cyl.rotation.z = Math.PI / 2;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(R * 0.7, 0.16, 24), bronze); cone.rotation.z = -sg * Math.PI / 2; cone.position.x = sg * (CAP / 2 + 0.08);
    const band = new THREE.Mesh(new THREE.TorusGeometry(R * 1.1, 0.02, 6, 32), dark); band.rotation.y = Math.PI / 2; band.position.x = -sg * CAP * 0.3;
    c.add(cyl, cone, band);
    c.position.x = sg * (L / 2 + CAP / 2 + 0.01); c.userData.home = c.position.x; c.userData.sg = sg;
    group.add(c); return c;
  });
  // окно чтения — две светящиеся планки по краям ряда символов (над и под ним), сам ряд открыт
  const barMat = new THREE.MeshStandardMaterial({ color: 0xffc46b, emissive: 0xff9a2e, emissiveIntensity: 0.8 });
  [TILT + Math.PI / 4, TILT - Math.PI / 4].forEach(a => {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(L + 0.04, 0.014, 0.014), barMat);
    bar.position.set(0, Math.sin(a) * (R + 0.012), Math.cos(a) * (R + 0.012)); group.add(bar);
  });
  // подставки
  [-1, 1].forEach(sg => {
    const st = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.12, 0.34), dark); st.position.set(sg * (L / 2 - 0.15), -R - 0.02, 0); group.add(st);
  });
  // свиток (прячется внутри)
  const msg = MESSAGES[opts.key] || '…';
  const scroll = new THREE.Mesh(new THREE.PlaneGeometry(L * 0.9, L * 0.68), new THREE.MeshBasicMaterial({ map: scrollTexture(msg), side: THREE.DoubleSide, transparent: true, opacity: 0 }));
  scroll.position.set(0, 0, 0); scroll.scale.setScalar(0.01); group.add(scroll);
  const glow = new THREE.PointLight(0xffb84d, 0, 3, 2); glow.position.set(0, 0.6, 0.3); group.add(glow);

  let open = false, anim = [];
  const turn = (i) => {
    state[i] = (state[i] + 1) % SYMS.length;
    const m = rings[i], from = m.rotation.y, to = (m.userData.goal -= Math.PI / 2);   // от цели, а не от текущего угла (быстрые нажатия)
    anim = anim.filter(x => x.ring !== i);         // прежний поворот этого кольца больше не тянет его назад
    anim.push({ ring: i, t: 0, dur: 0.22, f: k => { m.rotation.y = from + (to - from) * (1 - (1 - k) * (1 - k)); } });
    if (!open && romanValue(state.map(s => SYMS[s])) === CODE) solve();
  };
  function solve() {
    open = true;
    anim.push({ t: -0.25, dur: 1.4, f: k => {
      const e = 1 - Math.pow(1 - k, 3);
      caps.forEach(c => { c.position.x = c.userData.home + c.userData.sg * 0.35 * e; });
      ringMat.emissive.setHex(0xff9a2e); ringMat.emissiveIntensity = 0.45 * Math.sin(k * Math.PI) + 0.1;
      glow.intensity = 3 * e;
      scroll.scale.setScalar(Math.max(0.01, e)); scroll.material.opacity = e;
      scroll.position.set(0, R + 0.45 * e, 0.05);
      scroll.rotation.x = -0.3;                     // лицом к игроку (+Z группы), чуть откинут назад
    }, end: () => showMessage(msg) });
  }
  return {
    group,
    // нажатие: true — пришлось на криптекс
    hit(raycaster) {
      const h = raycaster.intersectObject(group, true)[0];
      if (!h) return false;
      const i = h.object.userData.ring;
      if (open) showMessage(msg);
      else if (i != null) turn(i);
      return true;
    },
    press(i) { if (!open) turn(i); },                          // для проверки из консоли
    get open() { return open; },
    over(raycaster) { return !!raycaster.intersectObject(group, true)[0]; },
    update(dt) {
      for (let j = anim.length - 1; j >= 0; j--) {
        const a = anim[j]; a.t += dt; if (a.t < 0) continue;
        const k = Math.min(1, a.t / a.dur); a.f(k);
        if (k >= 1) { anim.splice(j, 1); if (a.end) a.end(); }
      }
    },
    get value() { return romanValue(state.map(s => SYMS[s])); },
    dispose() { group.traverse(o => { if (o.geometry) o.geometry.dispose(); }); tex.dispose(); scroll.material.map.dispose(); },
  };
}

export function makePuzzle(kind, opts = {}) {
  if (kind === 'cryptex') return makeCryptex(opts);
  if (kind === 'hotspots') return makeHotspots(opts);
  return null;
}

/* ======================================================================================================
   ГОЛОВОЛОМКИ ДРУГИХ ДОСОК (автор 10.12.2026, план — PUZZLES.md). Общий движок «точек»: на рамке/подставке своей половины
   доски стоят нажимаемые точки (огонь, глаз, жемчужина, струна, кнопка, свеча, барабан). Режимы:
     order  — нажать в нужном порядке; верное нажатие оставляет точку гореть, ошибка гасит всё (порядок находится перебором);
     all    — найти и нажать все точки;
     simon  — доска показывает последовательность (после нажатия на start-точку или на любую), игрок повторяет;
     cycle  — точка 0 меняет цвет по нажатию, точка 1 проверяет: верный цвет — победа;
     rhythm — отбить ритм на одной точке (s — быстро, l — с паузой).
   Награды (reward): ring, fall, burst, flash, orbit, rise, pillar, shake + звук. Послания здесь нет (оно только у Дварфов).
   Координаты точек — в клетках мира для хозяина доски, сидящего за белыми (z > 0 — его край); за чёрных зеркалится.
   ====================================================================================================== */
export const HOTSPOTS = {
  // feats — предметы САМОЙ модели доски: [x, y, радиус] в координатах Blender (вид сверху tools/top_render.py, кадр [-1, 1]).
  // Нажимаются невидимые зоны поверх предмета, светится сама поверхность модели (подсветка в шейдере доски, board3d.js).
  humans: {
    // подъёмный мост: при победе поднимается (ось — край у ворот), стоит, медленно опускается
    parts: [{ id: 'bridge', box: [-0.75, -1.3, 5.1, 0.75, -0.95, 6.7], pivot: [0, -1.1, 5.15], anim: 'drawbridge', axis: [1, 0, 0], on: ['win'] }],
    mode: 'order', color: 0xffc94d, order: [1, 3, 0, 2],          // стойка с оружием, алтарь, корона, подъёмный мост
    feats: [[-0.68, -0.62, 0.1], [0.77, -0.04, 0.09], [0.67, -0.64, 0.08], [0.0, -0.84, 0.1]],
    reward: { at: 2, ring: 0xffd166, fall: [0x3b82f6, 0xffd166], sound: 'fanfare' } },
  elves: { ambient: [{ kind: 'fountain', at: 1 }],                          // фонтан бьёт струйкой всегда, при победе — высоко
    mode: 'cycle', colors: [0x60a5fa, 0x34d399, 0xc084fc, 0xfff7d6, 0xfacc15], target: 3,   // фонарь, фонтан
    feats: [[-0.83, -0.72, 0.1], [0.72, -0.70, 0.15]],
    reward: { at: 1, burst: 0x7fffd4, orbit: { color: 0xc8ffe8, n: 14 }, sound: 'chime' } },
  chthon: {
    // большой глаз следит за курсором
    parts: [{ id: 'eye', box: [-0.45, 0.12, 4.6, 0.45, 0.4, 5.2], pivot: [0, 0.15, 4.95], anim: 'look' }],
    mode: 'simon', color: 0xff3cf0, len: 4,                         // большие глаза слева, спереди, справа и два малых спереди
    feats: [[-0.68, 0.0, 0.08], [-0.22, -0.664, 0.045], [0.0, -0.684, 0.08], [0.22, -0.664, 0.045], [0.68, 0.0, 0.08]],
    reward: { at: 2, burst: 0xd946ef, flash: 0xff4fd8, shake: 0.08, sound: 'drone' } },
  // струны арфы (автор 10.12.2026: хитбоксы — на струнах); 4-й элемент — высота точки в мире (середина струн)
  angels: {
    // арфа дрожит от каждой струны
    parts: [{ id: 'harp', box: [4.1, 0.6, 4.3, 5.0, 1.9, 5.05], pivot: [4.55, 0.45, 4.55], anim: 'shake', on: ['press', 'win'] }],
    mode: 'order', color: 0xffe7a3, order: [0, 2, 3, 1], notes: [523, 659, 784, 1047], minR: 0.1,
    feats: [[0.7016, -0.7398, 0.012, 0.8], [0.7226, -0.7228, 0.012, 0.8], [0.7436, -0.7058, 0.012, 0.8], [0.7646, -0.6888, 0.012, 0.8]],
    reward: { at: -1, atXY: [0.71, -0.72], fall: [0xffffff, 0xfff1c0], flash: 0xffe7a3, sound: 'chord' } },
  fishfolk: { mode: 'all', color: 0xbff6ff, glint: true,                   // три «особые» жемчужины рамки (иногда поблёскивают)
    feats: [[-0.353, -0.58, 0.03], [-0.70, -0.244, 0.03], [0.52, -0.144, 0.03]],   // доска v9
    reward: { at: -1, atXY: [0.62, -0.54], burst: 0xdff6ff, orbit: { fin: true }, rise: 0x9ff3ff, sound: 'bubbles' } },
  gallars: { mode: 'simon', color: 0xc084fc, len: 4, start: 4,              // огни передней полосы, колесо хомяка — показать код
    feats: [[-0.307, -0.461, 0.03], [-0.111, -0.461, 0.03], [0.094, -0.461, 0.03], [0.289, -0.461, 0.03], [0.689, 0.062, 0.09]],
    reward: { at: -1, atXY: [0.65, -0.465], flash: 0xb47cff, orbit: { drone: true }, sound: 'blip' } },
  demons: { ambient: [{ kind: 'steam', at: 3, dy: -0.55 }],                             // котёл кипит: пар и пузыри, от нажатий — сильнее
    mode: 'order', color: 0xff4a1a, order: [1, 0, 2, 3],            // три точки лавовой рамки, котёл
    feats: [[-0.453, -0.598, 0.05], [-0.102, -0.598, 0.05], [0.25, -0.598, 0.05], [0.60, -0.729, 0.12]],
    reward: { at: 3, pillar: 0xff5a1f, shake: 0.05, sound: 'roar' } },
  undead: { ambient: [{ kind: 'flame', at: 0 }, { kind: 'flame', at: 1 }],   // на свечах горят зелёные огоньки
    mode: 'order', color: 0x9dff7a, order: [0, 2, 4, 3, 1],         // свечи по углам, столбы по бокам, середина задней стены
    feats: [[-0.371, 0.379, 0.05], [0.377, 0.385, 0.05], [-0.521, 0.043, 0.05], [0.514, 0.043, 0.05], [0.0, 0.463, 0.06]],
    reward: { at: 4, rise: 0xc8ffd0, sound: 'ghost' } },
  orcs: { mode: 'rhythm', color: 0xff9a3c, pattern: ['s', 's', 'l'],         // барабан спереди слева
    // ожившие предметы (мир): барабан подпрыгивает и сжимается от каждого удара
    parts: [{ id: 'drum', box: [-5.25, 0.45, 3.4, -3.7, 1.5, 5.0], pivot: [-4.45, 0.05, 4.2], top: 1.6, anim: 'pulse', on: ['press', 'win'] }],
    feats: [[-0.73, -0.59, 0.1]],
    reward: { at: 0, burst: 0xff9a3c, shake: 0.1, sound: 'drums' } },
  stone: { pressFx: 0x5eead4,                                                 // руна вспыхивает искрами
    mode: 'order', color: 0x5eead4, order: [2, 0, 3, 1],             // руны на передней полосе
    feats: [[-0.404, -0.66, 0.035], [-0.156, -0.66, 0.035], [0.152, -0.66, 0.035], [0.406, -0.66, 0.035]],
    reward: { at: -1, atXY: [0.0, -0.66], ring: 0x5eead4, fall: [0x5eead4], sound: 'chime' } },

  /* ---- вторые пасхалки — на ДАЛЬНЕЙ половине доски (автор 10.12.2026: белым — ближняя сторона доски, чёрным — дальняя,
     на каждой доске по две пасхалки). Ключ «<фракция>_n» (у болота наоборот — «undead_s»: его ближняя половина — вторая). ---- */
  humans_n: { pressFx: 0xffd166,                                              // (на стене флагштоки, не фонари — огня нет, только искры)
    mode: 'simon', color: 0xffc94d, len: 4, start: 4,             // башня, фонари на стене, руины; шатёр — показать код
    feats: [[-0.67, 0.68, 0.12], [-0.30, 0.75, 0.04], [0.29, 0.75, 0.04], [0.68, 0.69, 0.1], [0.0, 0.86, 0.08]],
    reward: { at: 4 } },
  elves_n: {
    // хрустальное дерево покачивается, при показе кода и победе — шумит сильнее
    parts: [{ id: 'tree', box: [3.2, 0.6, -4.3, 5.6, 3.8, -2.3], pivot: [4.2, 0.3, -3.5], anim: 'sway', on: ['show', 'win', 'press'] }],
    pressFx: 0x9fffe0,
    mode: 'simon', color: 0x7fffd4, len: 4, start: 5,              // самоцветы верхней полосы; хрустальное дерево — показать
    feats: [[-0.293, 0.848, 0.03], [-0.217, 0.859, 0.035], [-0.037, 0.863, 0.04], [0.137, 0.863, 0.035], [0.227, 0.848, 0.03], [0.72, 0.68, 0.15]],
    reward: { at: 5 } },
  // малые глаза верхней полосы от центра наружу, потом портал в углу — портал оживает (автор 10.12.2026)
  chthon_n: { mode: 'order', color: 0xff3cf0, order: [1, 2, 0, 3, 4],
    feats: [[-0.289, 0.678, 0.025], [-0.146, 0.678, 0.025], [0.152, 0.678, 0.025], [0.293, 0.678, 0.025], [0.579, 0.636, 0.07, 1.15]],
    reward: { at: -1, atXY: [0.5662, 0.6213, 1.16], portal: 0.5, portalN: [-0.63, 0.49, 0.6], shake: 0.08 } },
  // крылья на линии доски, крылатая сфера в углу, купол храма (автор 10.12.2026; статуя ангела стоит на половине белых —
  // за чёрных против другой фракции её не видно, поэтому вместо неё сфера)
  angels_n: {
    // сфера на крылатом постаменте медленно вращается, при победе — быстро
    parts: [{ id: 'orb', box: [3.6, 1.0, -4.85, 4.35, 1.45, -4.15], pivot: [3.98, 1.2, -4.5], anim: 'spin', axis: [0, 1, 0], radius: 0.26, idle: 0.5, on: ['win'] }],
    pressFx: 0xffe7a3,
    mode: 'order', color: 0xffe7a3, order: [1, 0, 2, 3], notes: [587, 659, 784, 1047],
    feats: [[0.2963, 0.70, 0.04], [-0.2967, 0.70, 0.04], [0.6227, 0.7139, 0.04, 1.0], [-0.6452, 0.7091, 0.07]],
    reward: { at: 3 } },
  fishfolk_n: {
    // верхняя створка устрицы «дышит», хлопает при нажатиях, при победе захлопывается и раскрывается широко (ось — петля сзади)
    parts: [{ id: 'oyster', box: [4.3, 1.7, -6.2, 7.0, 3.2, -3.2], pivot: [6.2, 1.6, -5.1], anim: 'hinge', axis: [0.63, 0, 0.77], on: ['press', 'win'] }],
    mode: 'cycle', colors: [0xff7eb6, 0x7fe9ff, 0xffd166, 0xb38cff], target: 2,   // арка меняет цвет, раковина проверяет
    feats: [[-0.667, 0.667, 0.08], [0.66, 0.68, 0.1]],   // доска v9: арка храма, устрица за углом
    reward: { at: 1 } },
  gallars_n: {
    // найденный ледяной кристалл вздрагивает (свой предмет — spot)
    parts: [{ id: 'ice1', box: [-6.4, 0.45, -4.9, -5.5, 1.7, -4.1], pivot: [-5.95, 0.3, -4.55], anim: 'pulse', spot: 0, on: ['press', 'win'] },
      { id: 'ice2', box: [0.85, 0.5, -4.95, 1.45, 2.3, -4.3], pivot: [1.12, 0.3, -4.6], anim: 'pulse', spot: 1, on: ['press', 'win'] }],
    mode: 'all', color: 0x9fe8ff, glint: true,                  // два ледяных кристалла и капсула-купол → оживает портал
    feats: [[-0.756, 0.756, 0.07], [0.195, 0.775, 0.05], [-0.53, 0.73, 0.1]],
    reward: { at: -1, atXY: [0.6065, 0.727, 1.72], portal: 0.62, portalN: [-0.63, 0.05, 0.78] } },
  demons_n: { ambient: [{ kind: 'embers', at: 0 }],                            // лавовый поток пускает искры
    pressFx: 0xff6a1a,
    mode: 'simon', color: 0xff4a1a, len: 4,                       // лавовый поток, руна-печать, крыло дракона
    feats: [[-0.8, 0.49, 0.1], [0.006, 0.785, 0.04], [0.367, 0.844, 0.1]],
    reward: { at: 0, shake: 0.05 } },
  undead_s: { ambient: [{ kind: 'flame', at: 1 }],                            // над воротами горит зелёный огонёк
    pressFx: 0x9dff7a,
    mode: 'simon', color: 0x9dff7a, len: 4,                       // ромбы по углам и знак над воротами (ближняя сторона болота)
    feats: [[-0.584, -0.514, 0.05], [-0.01, -0.787, 0.06], [0.582, -0.523, 0.05]],
    reward: { at: 1 } },
  orcs_n: { mode: 'order', color: 0x4fb0ff, order: [1, 0, 3, 2],            // щиты с ладонью, черепа (подсветка синяя — как свет тотема)
    feats: [[-0.434, 0.834, 0.07], [-0.727, 0.551, 0.06], [-0.6, 0.678, 0.06], [0.738, 0.746, 0.08]],
    // тотем в углу (череп — его верх): в него бьёт молния, и он загорается синим (автор 10.12.2026); totem — низ и верх тотема в мире
    reward: { at: 3, shake: 0.14, totem: { y0: 0.3, y1: 3.64 }, sound: 'thunder' } },
  stone_n: {
    // кристаллы в чашах при победе взлетают, кружатся и опускаются
    parts: [{ id: 'crysL', box: [-5.2, 1.25, -5.0, -4.0, 2.0, -3.8], bottom: 1.12, pivot: [-4.56, 1.15, -4.42], anim: 'levitate', on: ['win'] },
      { id: 'crysR', box: [3.9, 1.9, -5.1, 5.1, 3.0, -3.9], bottom: 1.8, pivot: [4.48, 1.86, -4.5], anim: 'levitate', on: ['win'] }],
    mode: 'simon', color: 0x5eead4, len: 4,                        // чаши и друзы по углам
    feats: [[-0.756, 0.756, 0.06], [-0.756, 0.56, 0.05], [0.729, 0.775, 0.06], [0.729, 0.58, 0.05]],
    reward: { at: -1, atXY: [0.0, 0.78] } },
  dwarves_n: {
    // шестерня на буре: тихо вертится, при показе кода и победе раскручивается
    parts: [{ id: 'gear', box: [3.6, 1.0, -4.3, 4.6, 1.9, -3.4], bottom: 1.0, top: 1.86, pivot: [4.08, 1.45, -3.86], anim: 'spin', axis: [-0.7, 0, 0.71], radius: 0.42, idle: 0.5, on: ['show', 'win'] }],
    mode: 'simon', color: 0xffb347, len: 4, start: 3,            // самоцвет полосы, вагонетка, туннель; бур — показать
    feats: [[-0.023, 0.74, 0.03], [0.23, 0.775, 0.05], [-0.55, 0.746, 0.1], [0.54, 0.668, 0.1]],
    reward: { at: 3 } },
};
// ключ доски → пасхалки её половин: south — ближняя (у белых), north — дальняя (у чёрных).
// Дварфы: на ближней половине — криптекс (BOARDS.dwarves.puzzle), на дальней — точки.
export const HOTSPOT_FOR = {
  humans: { south: 'humans', north: 'humans_n' }, elves: { south: 'elves', north: 'elves_n' },
  chthon: { south: 'chthon', north: 'chthon_n' }, angels: { south: 'angels', north: 'angels_n' },
  fishfolk: { south: 'fishfolk', north: 'fishfolk_n' }, gallars: { south: 'gallars', north: 'gallars_n' },
  demons: { south: 'demons', north: 'demons_n' }, swamp: { south: 'undead_s', north: 'undead' },
  orcs: { south: 'orcs', north: 'orcs_n' }, stone: { south: 'stone', north: 'stone_n' }, dwarves: { north: 'dwarves_n' } };

/* ---------- звук (Web Audio, по настройкам FC.SET.sfx / sfxVol) ---------- */
/* ---------- звук: синтез в Web Audio (автор 10.12.2026: «звуки в коде»), по настройкам FC.SET.sfx / sfxVol ----------
   Общая шина: сухой сигнал + реверберация (свёртка с шумовым «хвостом» зала). Гром, барабан, вода с пузырями,
   фанфара, стон призраков — собраны из генераторов, шума и фильтров, без звуковых файлов. */
let AC = null, BUS = null, VERB = null, NOISE = null;
function ac() {
  const SET = window.FC && window.FC.SET;
  if (SET && SET.sfx === false) return null;
  try {
    if (!AC || !BUS) {
      AC = AC || new (window.AudioContext || window.webkitAudioContext)();
      BUS = AC.createGain(); BUS.connect(AC.destination);
      // реверберация: импульс — затухающий стерео-шум ~2,6 с
      const len = AC.sampleRate * 2.6, ir = AC.createBuffer(2, len, AC.sampleRate);
      for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.8); }
      VERB = AC.createConvolver(); VERB.buffer = ir; const wet = AC.createGain(); wet.gain.value = 0.35; VERB.connect(wet); wet.connect(BUS);
      NOISE = AC.createBuffer(1, AC.sampleRate * 4, AC.sampleRate); const n = NOISE.getChannelData(0); for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1;
    }
    if (AC.state === 'suspended' && !(window.OfflineAudioContext && AC instanceof OfflineAudioContext)) AC.resume();
    BUS.gain.value = SET && SET.sfxVol != null ? +SET.sfxVol : 1;
    loadSamples();                                   // записанные звуки — заранее, при первом же звуке
    return AC;
  } catch (e) { return null; }
}
// выход звука: в шину и (долей wet) в реверберацию
function out(node, wet = 0.3) { node.connect(BUS); if (wet > 0) { const g = AC.createGain(); g.gain.value = wet; node.connect(g); g.connect(VERB); } }
// огибающая громкости: атака a, затухание до нуля за d
function env(g, t, v, a, d) { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); }
function noise(t, dur) { const s = AC.createBufferSource(); s.buffer = NOISE; s.start(t, Math.random() * 2); s.stop(t + dur); return s; }
function tone(f, dur = 0.5, type = 'sine', vol = 0.18, delay = 0, f2, wet = 0.25) {
  if (!ac()) return;
  const t = AC.currentTime + delay, o = AC.createOscillator(), g = AC.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  env(g, t, vol, 0.01, dur); o.connect(g); out(g, wet); o.start(t); o.stop(t + dur + 0.05);
}
// удар большого барабана: мембрана (тон падает 110→42 Гц) + щелчок палки + гул корпуса
function drum(delay = 0, vol = 0.5, pitch = 1) {
  if (!ac()) return;
  const t = AC.currentTime + delay;
  const o = AC.createOscillator(), g = AC.createGain();
  o.type = 'sine'; o.frequency.setValueAtTime(110 * pitch, t); o.frequency.exponentialRampToValueAtTime(42 * pitch, t + 0.35);
  env(g, t, vol, 0.004, 0.9); o.connect(g); out(g, 0.35); o.start(t); o.stop(t + 1);
  const o2 = AC.createOscillator(), g2 = AC.createGain();            // обертон кожи
  o2.type = 'triangle'; o2.frequency.setValueAtTime(190 * pitch, t); o2.frequency.exponentialRampToValueAtTime(90 * pitch, t + 0.15);
  env(g2, t, vol * 0.35, 0.003, 0.25); o2.connect(g2); out(g2, 0.3); o2.start(t); o2.stop(t + 0.3);
  const n = noise(t, 0.12), f = AC.createBiquadFilter(), gn = AC.createGain();   // удар колотушки
  f.type = 'bandpass'; f.frequency.value = 900; f.Q.value = 0.8; env(gn, t, vol * 0.5, 0.002, 0.07);
  n.connect(f); f.connect(gn); out(gn, 0.2);
}
// пузырёк: короткий тон, высота резко растёт (как всплывающий пузырь)
function bubble(delay, vol = 0.12) {
  if (!ac()) return;
  const t = AC.currentTime + delay, f0 = 300 + Math.random() * 700, o = AC.createOscillator(), g = AC.createGain();
  o.type = 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f0 * (2.2 + Math.random()), t + 0.07);
  env(g, t, vol, 0.004, 0.08); o.connect(g); out(g, 0.35); o.start(t); o.stop(t + 0.12);
}
// течение воды: шум через полосовой фильтр, частота «плавает»
function water(dur, vol = 0.22, delay = 0) {
  if (!ac()) return;
  const t = AC.currentTime + delay, n = noise(t, dur), f = AC.createBiquadFilter(), g = AC.createGain();
  f.type = 'bandpass'; f.Q.value = 1.2; f.frequency.setValueAtTime(500, t);
  for (let k = 0; k < dur; k += 0.25) f.frequency.linearRampToValueAtTime(350 + Math.random() * 700, t + k + 0.25);
  const lp = AC.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1400;
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.6); g.gain.setValueAtTime(vol, t + dur - 1.2); g.gain.linearRampToValueAtTime(0.0001, t + dur);
  n.connect(f); f.connect(lp); lp.connect(g); out(g, 0.4);
}
// медная нота: пила через фильтр с «раскрытием» (атака трубы) и лёгким вибрато
function brass(f, t, dur, vol) {
  [1, 1.004].forEach((det, i) => {
    const o = AC.createOscillator(), flt = AC.createBiquadFilter(), g = AC.createGain(), lfo = AC.createOscillator(), lg = AC.createGain();
    o.type = 'sawtooth'; o.frequency.value = f * det;
    lfo.frequency.value = 5.5; lg.gain.value = f * 0.006; lfo.connect(lg); lg.connect(o.frequency);
    flt.type = 'lowpass'; flt.Q.value = 2; flt.frequency.setValueAtTime(f * 1.2, t); flt.frequency.linearRampToValueAtTime(f * 6, t + 0.06); flt.frequency.exponentialRampToValueAtTime(f * 3, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.04); g.gain.setValueAtTime(vol * 0.85, t + dur * 0.7); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(flt); flt.connect(g); out(g, 0.35); o.start(t); o.stop(t + dur + 0.05); lfo.start(t); lfo.stop(t + dur + 0.05);
  });
}
// записанные звуки (сгенерированы за кредиты Artlist, 10.12.2026): гром — Veo 3.1 Lite, барабан — Lyria 3. Грузятся при первом звуке;
// пока не загрузились (или если файла нет) — играет синтез.
const SAMPLE_FILES = { thunder: 'sfx/thunder.wav', drumHit: 'sfx/orc_drum_hit.wav', drumsWin: 'sfx/orc_drums_win.wav' };
const SAMPLES = {};
let samplesAsked = false;
function loadSamples() {
  if (samplesAsked || !AC || (window.OfflineAudioContext && AC instanceof OfflineAudioContext)) return;
  samplesAsked = true;
  for (const [k, url] of Object.entries(SAMPLE_FILES))
    fetch(url).then(r => r.ok ? r.arrayBuffer() : Promise.reject()).then(b => AC.decodeAudioData(b)).then(buf => { SAMPLES[k] = buf; }).catch(() => { });
}
function sample(name, vol = 1, delay = 0, wet = 0.2) {
  if (!ac()) return true;
  loadSamples();
  const buf = SAMPLES[name]; if (!buf) return false;
  const src = AC.createBufferSource(), g = AC.createGain(); src.buffer = buf; g.gain.value = vol;
  src.connect(g); out(g, wet); src.start(AC.currentTime + delay);
  return true;
}
// для прослушивания вне игры: звук name → AudioBuffer (OfflineAudioContext), игровой звук не трогается
export async function renderSfx(name, sec = 6, rate = 44100) {
  const keep = [AC, BUS, VERB, NOISE];
  AC = new OfflineAudioContext(2, Math.round(sec * rate), rate); BUS = null;
  try { ac(); SOUNDS[name](); return await AC.startRendering(); }
  finally { [AC, BUS, VERB, NOISE] = keep; }
}
const SOUNDS = {
  // королевская фанфара: па-па-па-пам и аккорд, под ним литавры
  fanfare: () => {
    if (!ac()) return;
    const t = AC.currentTime + 0.02, q = 0.13;
    [[392, 0, 0.12], [392, q, 0.12], [392, 2 * q, 0.12], [523, 3 * q, 0.5], [392, 3 * q + 0.55, 0.14], [523, 3 * q + 0.72, 1.4]].forEach(([f, d, l]) => brass(f, t + d, l, 0.07));
    [659, 784].forEach(f => brass(f, t + 3 * q + 0.72, 1.4, 0.05));
    drum(3 * q, 0.35, 1.4); drum(3 * q + 0.72, 0.4, 1.4);
  },
  chime: () => [1319, 1568, 1976, 2637].forEach((f, i) => tone(f, 1.2, 'sine', 0.1, i * 0.12, null, 0.5)),
  drone: () => { tone(55, 2.2, 'sawtooth', 0.12, 0, 40); tone(82, 2.2, 'sine', 0.1, 0.1, 60); },
  chord: () => [523, 659, 784, 1047].forEach(f => tone(f, 2.0, 'triangle', 0.08, 0, null, 0.5)),
  // вода: течение + россыпь пузырей (акула и пузыри Рыболюдей)
  bubbles: () => { water(7, 0.45); for (let i = 0; i < 30; i++) bubble(0.1 + Math.random() * 4, 0.16 + Math.random() * 0.12); },
  blip: () => [880, 1320, 1760].forEach((f, i) => tone(f, 0.15, 'square', 0.05, i * 0.1)),
  roar: () => { tone(90, 1.0, 'sawtooth', 0.18, 0, 45); tone(140, 0.9, 'square', 0.06, 0.05, 70); },
  // три удара боевого барабана
  drums: () => { if (!sample('drumsWin', 1)) { drum(0, 0.55); drum(0.25, 0.55); drum(0.5, 0.7, 0.9); } },
  fail: () => tone(150, 0.35, 'square', 0.06, 0, 90, 0.1),
  // гром: хлёсткий треск разряда, потом долгий перекатывающийся раскат
  thunder: () => {
    if (!ac()) return;
    if (sample('thunder', 1, 0, 0.3)) return;
    const t = AC.currentTime;
    const c = noise(t, 0.35), hp = AC.createBiquadFilter(), gc = AC.createGain();          // треск
    hp.type = 'highpass'; hp.frequency.value = 1200; env(gc, t, 0.45, 0.002, 0.3); c.connect(hp); hp.connect(gc); out(gc, 0.5);
    const r = noise(t, 4.5), lp = AC.createBiquadFilter(), gr = AC.createGain();           // раскат
    lp.type = 'lowpass'; lp.Q.value = 0.7; lp.frequency.setValueAtTime(2500, t); lp.frequency.exponentialRampToValueAtTime(140, t + 0.8);
    gr.gain.setValueAtTime(0.0001, t); gr.gain.linearRampToValueAtTime(0.55, t + 0.04);
    for (let k = 0.3; k < 4.2; k += 0.3) gr.gain.linearRampToValueAtTime(0.55 * Math.pow(1 - k / 4.4, 1.5) * (0.55 + 0.45 * Math.random()), t + k);
    gr.gain.linearRampToValueAtTime(0.0001, t + 4.4);
    r.connect(lp); lp.connect(gr); out(gr, 0.6);
    const sub = AC.createOscillator(), gs = AC.createGain();                                // удар в груди
    sub.type = 'sine'; sub.frequency.setValueAtTime(60, t); sub.frequency.exponentialRampToValueAtTime(28, t + 1.2);
    env(gs, t, 0.38, 0.01, 1.4); sub.connect(gs); out(gs, 0); sub.start(t); sub.stop(t + 1.5);
  },
  // стон призраков: несколько «голосов» — пила через два полосовых фильтра (гласная «у-о»), тягучее вибрато и сползание тона, ветер
  ghost: () => {
    if (!ac()) return;
    const t = AC.currentTime;
    [[220, 0, 4.2], [262, 0.6, 3.6], [196, 1.3, 3.4]].forEach(([f, d, l]) => {
      const o = AC.createOscillator(), lfo = AC.createOscillator(), lg = AC.createGain(), g = AC.createGain();
      o.type = 'sawtooth'; o.frequency.setValueAtTime(f, t + d); o.frequency.linearRampToValueAtTime(f * 1.35, t + d + l * 0.45); o.frequency.linearRampToValueAtTime(f * 0.8, t + d + l);
      lfo.frequency.value = 4 + Math.random() * 2; lg.gain.value = f * 0.03; lfo.connect(lg); lg.connect(o.frequency);
      const f1 = AC.createBiquadFilter(), f2 = AC.createBiquadFilter(), mix = AC.createGain();
      f1.type = 'bandpass'; f1.Q.value = 8; f1.frequency.setValueAtTime(400, t + d); f1.frequency.linearRampToValueAtTime(650, t + d + l * 0.5); f1.frequency.linearRampToValueAtTime(350, t + d + l);
      f2.type = 'bandpass'; f2.Q.value = 10; f2.frequency.value = 900;
      o.connect(f1); o.connect(f2); f1.connect(mix); f2.connect(mix);
      g.gain.setValueAtTime(0.0001, t + d); g.gain.linearRampToValueAtTime(0.34, t + d + l * 0.35); g.gain.linearRampToValueAtTime(0.0001, t + d + l);
      mix.connect(g); out(g, 0.8); o.start(t + d); o.stop(t + d + l + 0.1); lfo.start(t + d); lfo.stop(t + d + l + 0.1);
    });
    const w = noise(t, 5), bf = AC.createBiquadFilter(), gw = AC.createGain();               // ветер
    bf.type = 'bandpass'; bf.Q.value = 3; bf.frequency.setValueAtTime(600, t); bf.frequency.linearRampToValueAtTime(1400, t + 2.5); bf.frequency.linearRampToValueAtTime(500, t + 5);
    gw.gain.setValueAtTime(0.0001, t); gw.gain.linearRampToValueAtTime(0.22, t + 1.5); gw.gain.linearRampToValueAtTime(0.0001, t + 5);
    w.connect(bf); bf.connect(gw); out(gw, 0.6);
  },
};

/* ---------- общие картинки ---------- */
let GLOW = null;
function glowTex() {
  if (GLOW) return GLOW;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.35, 'rgba(255,255,255,.45)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, 64, 64);
  return GLOW = new THREE.CanvasTexture(c);
}
const sprite = (color, size, op = 1) => {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending }));
  s.scale.setScalar(size); s.raycast = () => { }; return s;
};

/* ---------- головоломка из точек ---------- */
function makeHotspots(opts) {
  const C = HOTSPOTS[opts.key];
  if (!C) return null;
  const theme = opts.key.split('_')[0];               // оформление награды и звуки — по фракции доски
  const group = new THREE.Group();
  const fx = new THREE.Group(); group.add(fx);
  const FX = makeFX(fx, { pxScale: opts.pxScale || (() => 900) });
  const spots = [];
  const parts = [], ambient = [], lookAt = { x: 0, y: 0 };
  // событие для оживших предметов: press — нажатие, show — показ последовательности, win — победа
  function partEvent(ev, i) {
    for (const E of ambient) if (E.boost) E.boost(ev === 'win' ? 3 : 1);
    for (const A of parts) if (A.P.on && A.P.on.includes(ev) && (A.P.spot == null || ev === 'win' || A.P.spot === i)) {
      A.kt = 0;
      if (A.P.anim === 'shake' || A.P.anim === 'levitate' || A.P.anim === 'drawbridge' || A.P.anim === 'sway') A.kick = ev === 'win' ? 1.5 : 1;
      if (A.P.anim === 'pulse') A.kick = ev === 'win' ? 1.6 : 1;
      if (A.P.anim === 'spin') A.spin = ev === 'win' ? 14 : 6;
      if (A.P.anim === 'hinge') { A.kick = ev === 'win' ? 1 : 0.35; A.kt = 0; A.win = ev === 'win'; }
    }
  }
  let anim = [], lit = [], busy = false, solved = false, seq = [], input = [], taps = [], cyc = 0;
  const add = a => anim.push(a);
  const S = opts.side === 1 ? -1 : 1;                 // за чёрных — зеркально (для эффектов у рамки)
  const _c = new THREE.Color();
  let totem = null;
  function totemLit(base, top) {
    if (totem) return;
    const h = top.y - base.y, slots = [opts.hi.alloc(), opts.hi.alloc()];
    const l = new THREE.PointLight(0x5ab4ff, 0, 7, 2); l.position.copy(base).y += h * 0.6; group.add(l);
    totem = { base, top, h, slots, l, t: 0, emb: 0 };
    FX.aura(base, top, 0x7cc8ff);
  }
  // подсветка предмета модели: пятно в шейдере доски (opts.hi из board3d.js)
  function glow(i, col, k) {
    const u = spots[i].userData;
    _c.setHex(col);
    opts.hi.set(u.slot, u.pos, u.r, _c, k);
  }
  function setLit(i, on, col) {
    const u = spots[i].userData, c = col != null ? col : (C.colors ? C.colors[cyc] : C.color);
    u.on = on; u.col = c; glow(i, c, on ? 2.2 : 0);
  }
  function pulse(i, col, dur = 0.45) {
    setLit(i, true, col);
    add({ t: 0, dur, f: () => { }, end: () => { if (!(C.mode === 'order' || C.mode === 'all') || !lit[i]) setLit(i, false); } });
  }
  function note(i) {
    if (C.notes) tone(C.notes[i], 0.9, 'triangle', 0.12);
    else if (C.mode === 'rhythm') { if (!sample('drumHit', 0.9)) drum(0, 0.5); }   // барабан орков (запись, иначе синтез)
    else tone(440 + i * 110, 0.25, theme === 'gallars' ? 'square' : 'sine', 0.06);
  }
  function fail() {
    SOUNDS.fail();
    lit = lit.map(() => false); input = []; taps = [];
    spots.forEach((s, i) => { setLit(i, true, 0xff2a2a); add({ t: 0, dur: 0.35, f: () => { }, end: () => setLit(i, false) }); });
  }
  function win() {
    solved = true; busy = true;
    partEvent('win');
    const R = C.reward;
    const snd = R.sound || (HOTSPOTS[theme] && HOTSPOTS[theme].reward.sound) || 'chime';   // вторые пасхалки звучат как первые своей доски
    if (SOUNDS[snd]) SOUNDS[snd]();
    spots.forEach((s, i) => setLit(i, true));
    // точка награды — предмет модели (R.at) или место на доске (R.atXY, координаты Blender)
    const p0 = R.at >= 0 ? spots[R.at].userData.pos.clone() : opts.toWorld(R.atXY[0], R.atXY[1]);
    if (R.at < 0 && R.atXY[2] != null) p0.y = R.atXY[2]; else p0.y += 0.1;
    // портал: плоскость — по нормали поверхности модели (R.portalN), воронка чуть впереди неё
    const facing = R.portalN ? new THREE.Vector3(...R.portalN).normalize() : new THREE.Vector3(-p0.x, 0, -p0.z).normalize();
    if (R.portalN) p0.addScaledVector(facing, 0.06);
    const up = (v, h) => v.clone().add(new THREE.Vector3(0, h, 0));
    const area = { x: 4.4, z0: 0.6 * S, z1: 4.8 * S, y: 5.5 };
    // предметы-головоломки вспыхивают волной по очереди
    spots.forEach((s, i) => add({ t: -0.12 * i, dur: 0.6, f: k => glow(i, C.colors ? C.colors[cyc] : C.color, 2.2 + 4 * Math.sin(k * Math.PI)), end: () => glow(i, C.colors ? C.colors[cyc] : C.color, 2.2) }));
    switch (theme) {
      case 'humans':      // золотой столб света на корону, искры, конфетти цветов герба, огни бегут по стене
        FX.beam(p0, 0xffd166, 8, 0.6); FX.sparks(up(p0, 0.4), 0xffd166, 140, 3.4, 0xff9a2e);
        FX.confetti([0x2f6bff, 0xffd166, 0xffffff, 0x1e3fae], 160, area); FX.ringLights(0xffd166, opts.surfaceY, S); break;
      case 'elves':       // вспышка у фонтана, рой светлячков разлетается вокруг доски
        FX.flash(up(p0, 0.5), 0x7fffd4, 2.6); FX.shock(p0, 0x7fffd4, 2.2); FX.sparks(up(p0, 0.4), 0xc8ffe8, 70, 2.2, 0x34d399);
        FX.fireflies(up(p0, 0.3), 0xc8ffe8, 60, 6.5); break;
      case 'chthon':      // глаз вспыхивает, три волны бездны, фиолетовые искры, доска дрожит; на дальней стороне — оживает портал
        if (R.portal) { FX.portal(p0, facing, 0xd946ef, R.portal, 8, 0xffb3f5); FX.sparks(p0, 0xff4fd8, 90, 2.4, 0x6a00ff); break; }
        FX.flash(up(p0, 0.3), 0xff4fd8, 3.2, 1.6);
        [0, 0.3, 0.6].forEach(d => FX.shock(p0, 0xd946ef, 3.5, 1.3, d));
        FX.sparks(up(p0, 0.3), 0xff4fd8, 160, 3.6, 0x6a00ff); break;
      case 'angels':      // столб небесного света на арфу, падают перья, золотые искры
        FX.beam(p0, 0xffe7a3, 9, 0.7, 3.6); FX.sparks(up(p0, 0.6), 0xffe7a3, 120, 3, 0xffb347); FX.feathers(46, area); break;
      case 'fishfolk':    // всплеск, пузыри, плавник акулы проплывает круг вокруг доски
        FX.flash(up(p0, 0.4), 0xdff6ff, 2.2); FX.shock(p0, 0xbff6ff, 2.4); FX.sparks(up(p0, 0.3), 0xdff6ff, 80, 2.6, 0x38bdf8);
        FX.bubbles(Object.assign(new THREE.Vector3(0, 0, 0), { yAt: opts.surfaceY }), 600, 4.5, 4.3, 9);   // пузыри по всей доске
        FX.shark(opts.surfaceY(0, 2.6 * S) + 0.06, 2.9, 7, 2.6 * S,
          opts.cut && opts.cut(new THREE.Box3(new THREE.Vector3(0.18, -0.75, 6.45), new THREE.Vector3(1.0, 0.4, 6.92)))); break;   // плавник с модели доски
      case 'gallars':     // луч телепорта, из него вылетает дрон и облетает доску восьмёркой; на дальней стороне — из ожившего портала
        if (R.portal) { FX.portal(p0, facing, 0x8b5cf6, R.portal, 8.5, 0x7dd3fc); FX.drone(p0.clone().addScaledVector(facing, 0.3), 0xb47cff, 7.5); break; }
        FX.drone(p0, 0xb47cff, 7.5); FX.sparks(up(p0, 0.5), 0xc084fc, 110, 3.2, 0x38bdf8); break;
      case 'demons':      // огненный столб из котла с дымом и угольками
        FX.fire(p0, 3.4); break;
      case 'undead':      // из болота поднимается призрак
        FX.shock(p0, 0x9dff7a, 2.4); FX.ghost(up(p0, 0.2), 0x9dff7a, 6); break;
      case 'orcs':        // три удара — три ударные волны, искры и вспышка; на дальней стороне — молния в тотем, тотем горит синим
        if (R.totem) {
          const top = new THREE.Vector3(p0.x, R.totem.y1, p0.z), base = new THREE.Vector3(p0.x, R.totem.y0, p0.z);
          FX.lightning(top, 0x9fd8ff, 0.9);
          add({ t: -0.25, dur: 0.01, f: () => { }, end: () => { totemLit(base, top); FX.shock(base, 0x7cc8ff, 3, 1.2); } });
          break;
        }
        [0, 0.25, 0.5].forEach(d => FX.shock(p0, 0xff9a3c, 3.2, 1, d));
        FX.flash(up(p0, 0.4), 0xffb070, 2.6); FX.sparks(up(p0, 0.3), 0xffb070, 110, 3, 0xff3b1f); break;
      case 'dwarves':     // искры из бура, вспышка горна и ударная волна
        FX.flash(up(p0, 0.4), 0xffb347, 2.6); FX.shock(p0, 0xff8a1f, 2.6); FX.sparks(up(p0, 0.3), 0xffd27a, 150, 3.6, 0xff4a1a); break;
      case 'stone':       // огни бегут по рамке, бирюзовые искры
        FX.ringLights(0x5eead4, opts.surfaceY, S); FX.flash(up(p0, 0.4), 0x5eead4, 2.4); FX.sparks(up(p0, 0.3), 0x5eead4, 120, 3, 0x2dd4bf); break;
    }
    if (R.shake && opts.shake) opts.shake(R.shake);
    // через 8 с всё гаснет — головоломку можно пройти снова
    add({ t: 0, dur: 8, f: () => { }, end: () => { solved = false; busy = false; lit = lit.map(() => false); spots.forEach((s, i) => setLit(i, false)); } });
  }

  /* ----- логика нажатий ----- */
  function simonPlay() {
    busy = true; input = [];
    const n = C.start != null ? C.feats.length - 1 : C.feats.length;
    seq = Array.from({ length: C.len }, () => Math.floor(Math.random() * n));
    seq.forEach((i, j) => add({ t: -0.6 * j - 0.3, dur: 0.01, f: () => { }, end: () => { pulse(i, null, 0.4); note(i); } }));
    add({ t: -0.6 * seq.length - 0.3, dur: 0.01, f: () => { }, end: () => { busy = false; } });
  }
  function press(i) {
    if (busy) return;
    if (C.mode !== 'rhythm') partEvent('press', i);
    if (C.pressFx != null && spots[i]) FX.sparks(spots[i].userData.pos.clone().add(new THREE.Vector3(0, 0.15, 0)), C.pressFx, 26, 1.5);
    if (C.mode === 'order') {
      const need = C.order[input.length];
      if (i === need) { input.push(i); lit[i] = true; setLit(i, true); note(i); if (input.length === C.order.length) win(); }
      else if (!lit[i]) fail();
    } else if (C.mode === 'all') {
      if (!lit[i]) { lit[i] = true; setLit(i, true); note(i); if (lit.every(Boolean)) win(); }
    } else if (C.mode === 'simon') {
      if (C.start != null && i === C.start) { pulse(i, null, 0.3); partEvent('show'); simonPlay(); return; }
      if (!seq.length) { simonPlay(); return; }
      pulse(i, null, 0.3); note(i);
      if (seq[input.length] !== i) { seq = []; fail(); return; }
      input.push(i);
      if (input.length === seq.length) { seq = []; win(); }
    } else if (C.mode === 'cycle') {
      if (i === 0) { cyc = (cyc + 1) % C.colors.length; setLit(0, true, C.colors[cyc]); note(cyc); }
      else if (cyc === C.target && spots[0].userData.on) win();
      else { pulse(1, C.colors[cyc], 0.4); fail(); }
    } else if (C.mode === 'rhythm') {
      const now = performance.now() / 1000;
      taps.push(now); pulse(0, null, 0.15); note(0); partEvent('press');
      if (taps.length > C.pattern.length + 1) taps.shift();
      if (taps.length === C.pattern.length + 1) {
        const ok = C.pattern.every((p, j) => { const d = taps[j + 1] - taps[j]; return p === 's' ? d < 0.42 : d > 0.6 && d < 1.8; });
        if (ok) { taps = []; win(); }
      }
    }
  }

  return {
    group,
    // board3d: surfaceY(x, z) — высота поверхности модели в точке
    // feats — предметы модели уже в мире: [{ pos (верх предмета), r (радиус) }] — board3d.js addHotspots
    place(feats, surfaceY) {
      opts.surfaceY = surfaceY;
      const hitMat = new THREE.MeshBasicMaterial({ visible: false });
      feats.forEach((f, i) => {
        // невидимая зона нажатия поверх предмета модели (не меньше 0,22 клетки — по мелким предметам легко промахнуться)
        const minR = C.minR != null ? C.minR : 0.22;
        const m = new THREE.Mesh(new THREE.SphereGeometry(Math.max(minR, f.r * 1.1), 10, 8), hitMat);
        m.position.copy(f.pos); m.position.y -= Math.min(0.1, f.r * 0.3);
        m.userData = { spot: i, pos: f.pos.clone(), r: Math.max(Math.min(0.18, minR), f.r * 1.15), slot: opts.hi.alloc(), on: false };
        group.add(m); spots.push(m); lit.push(false);
      });
      if (C.mode === 'cycle') setLit(0, true, C.colors[0]);
      // живые эффекты у предметов (фонтан, пар котла, огоньки свечей)
      if (C.ambient) for (const A of C.ambient) { const q = spots[A.at].userData.pos.clone(); q.y += A.dy || 0; ambient.push(FX[A.kind](q, A.color)); }
      // ожившие предметы: вырезаются из модели доски (board3d liftPart) и анимируются в update()
      if (C.parts && opts.lift) for (const P of C.parts) {
        const grp = opts.lift({ id: opts.key + ':' + P.id, box: P.box, pivot: P.pivot,
          keep: I => (P.top == null || I.box.max.y <= P.top) && (P.bottom == null || I.box.min.y >= P.bottom) &&
            // radius — только куски внутри цилиндра вокруг оси вращения (без трубок и подставок рядом)
            (P.radius == null || I.c.clone().sub(new THREE.Vector3(...P.pivot)).projectOnPlane(new THREE.Vector3(...P.axis)).length() < P.radius) });
        if (grp && grp.userData.tris) parts.push({ P, grp, kick: 0, spin: P.idle || 0, ang: 0, t: 0, base: grp.position.clone() });
      }
    },
    hit(raycaster) {
      const h = raycaster.intersectObjects(spots, true)[0];
      if (!h) return false;
      press(h.object.userData.spot);
      return true;
    },
    look(x, y) { lookAt.x = x; lookAt.y = y; },        // курсор (экран -1..1) — для глаз, следящих за ним
    over(raycaster) { return !!raycaster.intersectObjects(spots, true)[0]; },
    press,
    update(dt) {
      FX.tick(dt);
      for (const A of parts) {
        A.t += dt;
        if (A.P.anim === 'pulse') {          // удар: сжатие по высоте, расширение вбок и подскок, затухающие колебания
          A.kick = Math.max(0, A.kick - dt * 3.2);
          const w = A.kick * Math.sin(A.t * 38) * 0.06 + A.kick * 0.05;
          A.grp.scale.set(1 + w * 0.6, 1 - w, 1 + w * 0.6);
          A.grp.position.y = A.base.y + Math.max(0, A.kick * Math.sin(A.t * 19)) * 0.06;
        } else if (A.P.anim === 'hinge') {   // створка: дыхание + хлопок (закрыть), при победе потом раскрыться шире и подержать
          A.kt = (A.kt || 0) + dt;
          let ang = 0.04 * Math.sin(A.t * 0.9);
          if (A.kick) {
            const k = A.kt;
            if (k < 0.18) ang += A.kick * 0.36 * (k / 0.18);                               // быстро закрыть
            else if (!A.win) ang += A.kick * 0.36 * Math.max(0, 1 - (k - 0.18) / 0.5);       // и открыть обратно
            else if (k < 0.7) ang += 0.36 - 0.56 * ((k - 0.18) / 0.52);                       // победа: раскрыть широко
            else if (k < 5) ang += -0.2;
            else if (k < 6) ang += -0.2 * (1 - (k - 5));
            else A.kick = 0;
          }
          A.grp.quaternion.setFromAxisAngle(new THREE.Vector3(...A.P.axis), ang);
        } else if (A.P.anim === 'sway') {    // покачивание от основания (дерево): тихо всегда, сильнее после события
          A.kick = Math.max(0, (A.kick || 0) - dt * 0.5);
          const a = 0.012 + 0.05 * A.kick;
          A.grp.rotation.set(Math.sin(A.t * 1.3) * a, 0, Math.sin(A.t * 1.7 + 0.8) * a);
        } else if (A.P.anim === 'shake') {   // дрожь: быстрые затухающие покачивания
          A.kick = Math.max(0, A.kick - dt * 2.2);
          A.grp.rotation.set(Math.sin(A.t * 47) * 0.025 * A.kick, 0, Math.sin(A.t * 53 + 1) * 0.03 * A.kick);
        } else if (A.P.anim === 'levitate') {   // взлететь, кружиться, опуститься
          A.kt = (A.kt || 0) + dt; const k = A.kt;
          const up = !A.kick ? 0 : k < 1 ? k : k < 4 ? 1 : k < 5.5 ? 1 - (k - 4) / 1.5 : (A.kick = 0, 0);
          const e = up * up * (3 - 2 * up);
          A.grp.position.y = A.base.y + e * 0.6 + e * Math.sin(A.t * 2.2) * 0.05;
          A.grp.rotation.y += dt * e * 2.4;
        } else if (A.P.anim === 'drawbridge') { // подъёмный мост
          A.kt = (A.kt || 0) + dt; const k = A.kt;
          const u = !A.kick ? 0 : k < 1.2 ? k / 1.2 : k < 4.2 ? 1 : k < 6 ? 1 - (k - 4.2) / 1.8 : (A.kick = 0, 0);
          A.grp.quaternion.setFromAxisAngle(new THREE.Vector3(...A.P.axis), -1.15 * u * u * (3 - 2 * u));
        } else if (A.P.anim === 'look') {      // глаз смотрит туда, где курсор (экранные координаты -1..1), плавно
          const tx = (lookAt.x || 0) * 0.35, ty = -(lookAt.y || 0) * 0.22;
          A.yaw = (A.yaw || 0) + (tx - (A.yaw || 0)) * Math.min(1, dt * 6);
          A.pitch = (A.pitch || 0) + (ty - (A.pitch || 0)) * Math.min(1, dt * 6);
          A.grp.rotation.set(A.pitch, A.yaw, 0);
        } else if (A.P.anim === 'spin') {    // вращение: разгон до A.spin, потом плавно к холостому ходу
          const idle = A.P.idle || 0;
          A.spin += (idle - A.spin) * Math.min(1, dt * 0.5);
          A.ang += A.spin * dt;
          A.grp.quaternion.setFromAxisAngle(new THREE.Vector3(...A.P.axis), A.ang);
        }
      }
      if (totem) {                       // синий свет тотема: разгорается и дышит
        const T = totem; T.t += dt;
        const k = Math.min(1, T.t / 1.2) * (0.8 + 0.2 * Math.sin(T.t * 3.1) + 0.05 * Math.sin(T.t * 17));
        _c.setHex(0x3fa2ff);
        opts.hi.set(T.slots[0], new THREE.Vector3(T.base.x, T.base.y + T.h * 0.72, T.base.z), 0.95, _c, 3.2 * k);
        opts.hi.set(T.slots[1], new THREE.Vector3(T.base.x, T.base.y + T.h * 0.3, T.base.z), 0.9, _c, 2.4 * k);
        T.l.intensity = 9 * k;
      }
      for (let j = anim.length - 1; j >= 0; j--) {
        const a = anim[j]; a.t += dt; if (a.t < 0) continue;
        const k = Math.min(1, a.t / a.dur); a.f(k);
        if (k >= 1) { anim.splice(j, 1); if (a.end) a.end(); }
      }
      // ожидание: предметы-головоломки еле заметно «дышат» светом (жемчужины Рыболюдей лишь изредка поблёскивают)
      const t = performance.now() / 1000;
      spots.forEach((s, i) => {
        const u = s.userData;
        if (u.on) return;
        const k = C.glint ? Math.max(0, Math.sin(t * 0.9 + i * 2.1) - 0.93) * 12 : 0.22 + 0.18 * Math.sin(t * 1.8 + i * 1.3);
        glow(i, C.colors ? C.colors[cyc] : C.color, k);
      });
    },
    get solved() { return solved; },
    get _dbg() { return { mode: C.mode, seq: seq.slice(), busy, order: C.order, target: C.target, start: C.start }; },   // для проверки из консоли
    dispose() { if (totem) { totem.slots.forEach(s => opts.hi.free(s)); } FX.dispose(); group.traverse(o => { if (o.geometry) o.geometry.dispose(); }); spots.forEach(s => opts.hi.free(s.userData.slot)); },
  };
}
