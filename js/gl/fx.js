// FRACTION CHESS — красивые эффекты наград головоломок досок (автор 10.12.2026: «анимации пасхалок сделать лучше и красивее»).
// Частицы с размером, цветом по жизни, вращением, гравитацией и мерцанием (шейдер точек); кувыркающиеся перья и конфетти
// (instanced-квадраты); вспышки с лучами, ударные волны, световые столбы, пламя с дымом, пузыри, призрак, плавник, дрон.
// Использование: const fx = makeFX(group, { pxScale }); fx.tick(dt) каждый кадр; fx.<эффект>(...)
import * as THREE from 'three';

/* ---------- картинки (рисуются один раз на canvas) ---------- */
const TEX = {};
function canvasTex(key, size, draw) {
  if (TEX[key]) return TEX[key];
  const c = document.createElement('canvas'); c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  return TEX[key] = t;
}
const glow = () => canvasTex('glow', 64, (g, s) => {
  const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.3, 'rgba(255,255,255,.55)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, s, s);
});
const star = () => canvasTex('star', 128, (g, s) => {             // четырёхлучевая искра со свечением
  const h = s / 2;
  const r = g.createRadialGradient(h, h, 0, h, h, h * 0.5);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, s, s);
  g.globalCompositeOperation = 'lighter';
  for (const [w, l] of [[0.06, 1], [0.03, 0.7]]) for (let k = 0; k < 2; k++) {
    g.save(); g.translate(h, h); g.rotate(k * Math.PI / 2 + (l < 1 ? Math.PI / 4 : 0));
    const lg = g.createLinearGradient(-h * l, 0, h * l, 0);
    lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(0.5, 'rgba(255,255,255,1)'); lg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = lg; g.beginPath(); g.ellipse(0, 0, h * l, s * w, 0, 0, Math.PI * 2); g.fill(); g.restore();
  }
});
const rays = () => canvasTex('rays', 256, (g, s) => {              // лучи вспышки
  const h = s / 2; g.translate(h, h);
  for (let i = 0; i < 18; i++) {
    const a = i / 18 * Math.PI * 2 + (i % 2) * 0.08, L = h * (i % 3 ? 0.75 : 1), w = i % 2 ? 0.05 : 0.09;
    const lg = g.createLinearGradient(0, 0, Math.cos(a) * L, Math.sin(a) * L);
    lg.addColorStop(0, 'rgba(255,255,255,.9)'); lg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = lg; g.beginPath(); g.moveTo(0, 0);
    g.lineTo(Math.cos(a - w) * L, Math.sin(a - w) * L); g.lineTo(Math.cos(a + w) * L, Math.sin(a + w) * L); g.closePath(); g.fill();
  }
  const r = g.createRadialGradient(0, 0, 0, 0, 0, h * 0.35);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(-h, -h, s, s);
});
const ringTex = () => canvasTex('ring', 256, (g, s) => {
  const h = s / 2, r = g.createRadialGradient(h, h, h * 0.62, h, h, h);
  r.addColorStop(0, 'rgba(255,255,255,0)'); r.addColorStop(0.55, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, s, s);
});
const smoke = () => canvasTex('smoke', 128, (g, s) => {
  for (let i = 0; i < 14; i++) {
    const x = s * (0.3 + Math.random() * 0.4), y = s * (0.3 + Math.random() * 0.4), R = s * (0.15 + Math.random() * 0.2);
    const r = g.createRadialGradient(x, y, 0, x, y, R);
    r.addColorStop(0, 'rgba(255,255,255,.35)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, s, s);
  }
});
const bubble = () => canvasTex('bubble', 64, (g, s) => {
  const h = s / 2;
  g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 3; g.beginPath(); g.arc(h, h, h - 4, 0, Math.PI * 2); g.stroke();
  const r = g.createRadialGradient(h, h, h * 0.2, h, h, h); r.addColorStop(0, 'rgba(255,255,255,.05)'); r.addColorStop(1, 'rgba(255,255,255,.35)');
  g.fillStyle = r; g.beginPath(); g.arc(h, h, h - 4, 0, Math.PI * 2); g.fill();
  g.fillStyle = 'rgba(255,255,255,.95)'; g.beginPath(); g.ellipse(h * 0.68, h * 0.62, s * 0.09, s * 0.05, -0.6, 0, Math.PI * 2); g.fill();
});
const feather = () => canvasTex('feather', 128, (g, s) => {
  g.translate(s / 2, s / 2); g.rotate(-0.5);
  const lg = g.createLinearGradient(0, -s * 0.45, 0, s * 0.45);
  lg.addColorStop(0, '#ffffff'); lg.addColorStop(1, '#f2ecdc'); g.fillStyle = lg;
  g.beginPath(); g.moveTo(0, -s * 0.45);
  g.bezierCurveTo(s * 0.2, -s * 0.25, s * 0.16, s * 0.25, 0, s * 0.42); g.bezierCurveTo(-s * 0.16, s * 0.25, -s * 0.2, -s * 0.25, 0, -s * 0.45); g.fill();
  g.strokeStyle = 'rgba(190,170,130,.9)'; g.lineWidth = 2; g.beginPath(); g.moveTo(0, -s * 0.42); g.lineTo(0, s * 0.48); g.stroke();
  g.strokeStyle = 'rgba(200,190,160,.5)'; g.lineWidth = 1;
  for (let i = -6; i < 7; i++) { g.beginPath(); g.moveTo(0, i * s * 0.05); g.lineTo((i % 2 ? 1 : -1) * s * 0.14, i * s * 0.05 - s * 0.06); g.stroke(); }
});
const swirl = () => canvasTex('swirl', 256, (g, s) => {            // воронка портала: спиральные рукава к центру
  const h = s / 2; g.translate(h, h);
  for (let arm = 0; arm < 5; arm++) for (let i = 0; i < 90; i++) {
    const t = i / 90, a = arm / 5 * Math.PI * 2 + t * 5.5, r = h * (0.08 + 0.9 * t);
    g.fillStyle = `rgba(255,255,255,${(1 - t) * 0.5})`;
    g.beginPath(); g.arc(Math.cos(a) * r, Math.sin(a) * r, 2 + 10 * t, 0, Math.PI * 2); g.fill();
  }
  const r = g.createRadialGradient(0, 0, 0, 0, 0, h);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.25, 'rgba(255,255,255,.35)'); r.addColorStop(0.95, 'rgba(255,255,255,.08)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(-h, -h, s, s);
});
const confetti = () => canvasTex('confetti', 32, (g, s) => { g.fillStyle = '#fff'; g.fillRect(2, 6, s - 4, s - 12); });
const ghostTex = () => canvasTex('ghost', 256, (g, s) => {
  const lg = g.createLinearGradient(0, s * 0.1, 0, s * 0.95);
  lg.addColorStop(0, 'rgba(235,255,240,.95)'); lg.addColorStop(0.7, 'rgba(200,255,215,.6)'); lg.addColorStop(1, 'rgba(200,255,215,0)');
  g.fillStyle = lg; g.beginPath();
  g.moveTo(s * 0.22, s * 0.45); g.bezierCurveTo(s * 0.2, s * 0.05, s * 0.8, s * 0.05, s * 0.78, s * 0.45);
  g.lineTo(s * 0.8, s * 0.85);
  for (let i = 0; i < 4; i++) { const x0 = s * (0.8 - i * 0.145); g.quadraticCurveTo(x0 - s * 0.035, s * (i % 2 ? 0.98 : 0.8), x0 - s * 0.145, s * 0.88); }
  g.closePath(); g.fill();
  g.fillStyle = 'rgba(20,60,30,.85)';
  for (const x of [0.4, 0.6]) { g.beginPath(); g.ellipse(s * x, s * 0.36, s * 0.05, s * 0.07, 0, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = 'rgba(120,255,160,1)';
  for (const x of [0.4, 0.6]) { g.beginPath(); g.arc(s * x, s * 0.37, s * 0.02, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = 'rgba(20,60,30,.6)'; g.beginPath(); g.ellipse(s * 0.5, s * 0.52, s * 0.05, s * 0.07, 0, 0, Math.PI * 2); g.fill();
});
const beamTex = () => canvasTex('beam', 128, (g, s) => {
  const lg = g.createLinearGradient(0, 0, 0, s);
  lg.addColorStop(0, 'rgba(255,255,255,0)'); lg.addColorStop(0.35, 'rgba(255,255,255,.55)'); lg.addColorStop(1, 'rgba(255,255,255,.95)');
  g.fillStyle = lg; g.fillRect(0, 0, s, s);
  for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(255,255,255,${0.1 + Math.random() * 0.25})`; g.fillRect(Math.random() * s, 0, 1 + Math.random() * 3, s); }
});

/* ---------- система частиц (точки со своим шейдером) ---------- */
const PVS = `attribute float aSize; attribute float aAlpha; attribute vec3 aColor; attribute float aRot;
uniform float uScale; varying float vA; varying vec3 vC; varying float vR;
void main() { vA = aAlpha; vC = aColor; vR = aRot; vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = aSize * uScale / max(0.1, -mv.z); gl_Position = projectionMatrix * mv; }`;
const PFS = `uniform sampler2D map; varying float vA; varying vec3 vC; varying float vR;
void main() { vec2 p = gl_PointCoord - 0.5; float c = cos(vR), s = sin(vR); p = vec2(c * p.x - s * p.y, s * p.x + c * p.y) + 0.5;
  vec4 t = texture2D(map, p); float a = t.a * vA; if (a < 0.004) discard; gl_FragColor = vec4(vC * t.rgb, a); }`;
class Particles {
  // o: { n, tex, add (сложение света), size: [начало, конец], color: [THREE.Color начала, конца], life: [мин, макс],
  //      gravity, drag, spin, twinkle, fade: [вход, выход] }
  constructor(root, ctx, o) {
    this.o = Object.assign({ size: [0.2, 0.05], life: [1, 2], gravity: 0, drag: 0, spin: 0, twinkle: 0, fade: [0.08, 0.5], add: true }, o);
    const n = this.n = o.n;
    this.p = new Float32Array(n * 3); this.v = new Float32Array(n * 3); this.age = new Float32Array(n).fill(-1);
    this.life = new Float32Array(n); this.rot = new Float32Array(n); this.rv = new Float32Array(n); this.seed = new Float32Array(n);
    const g = this.geo = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.p, 3));
    this.aS = new THREE.BufferAttribute(new Float32Array(n), 1); this.aA = new THREE.BufferAttribute(new Float32Array(n), 1);
    this.aC = new THREE.BufferAttribute(new Float32Array(n * 3), 3); this.aR = new THREE.BufferAttribute(this.rot, 1);
    g.setAttribute('aSize', this.aS); g.setAttribute('aAlpha', this.aA); g.setAttribute('aColor', this.aC); g.setAttribute('aRot', this.aR);
    this.mat = new THREE.ShaderMaterial({ vertexShader: PVS, fragmentShader: PFS, transparent: true, depthWrite: false,
      blending: this.o.add ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: { map: { value: o.tex }, uScale: { value: ctx.pxScale() } } });
    this.pts = new THREE.Points(g, this.mat); this.pts.frustumCulled = false; this.pts.raycast = () => { };
    this.ctx = ctx; root.add(this.pts); this.root = root;
    this.c0 = new THREE.Color(); this.c1 = new THREE.Color(); this.cc = new THREE.Color(); this.next = 0;
  }
  spawn(x, y, z, vx, vy, vz) {
    const i = this.next; this.next = (this.next + 1) % this.n;
    this.p.set([x, y, z], i * 3); this.v.set([vx, vy, vz], i * 3);
    const L = this.o.life; this.age[i] = 0; this.life[i] = L[0] + Math.random() * (L[1] - L[0]);
    this.rot[i] = Math.random() * 6.28; this.rv[i] = (Math.random() - 0.5) * 2 * this.o.spin; this.seed[i] = Math.random() * 100;
  }
  // false — все частицы угасли и время o.hold прошло (можно убирать)
  tick(dt) {
    const o = this.o; let alive = 0; this.t = (this.t || 0) + dt;
    this.mat.uniforms.uScale.value = this.ctx.pxScale();
    const dragK = Math.max(0, 1 - o.drag * dt);
    for (let i = 0; i < this.n; i++) {
      if (this.age[i] < 0) { this.aA.array[i] = 0; continue; }
      const a = (this.age[i] += dt), k = a / this.life[i];
      if (k >= 1) { this.age[i] = -1; this.aA.array[i] = 0; continue; }
      alive++;
      const j = i * 3;
      this.v[j] *= dragK; this.v[j + 1] = this.v[j + 1] * dragK - o.gravity * dt; this.v[j + 2] *= dragK;
      if (o.turb) { this.v[j] += Math.sin(a * 3 + this.seed[i]) * o.turb * dt; this.v[j + 2] += Math.cos(a * 2.7 + this.seed[i]) * o.turb * dt; }
      this.p[j] += this.v[j] * dt; this.p[j + 1] += this.v[j + 1] * dt; this.p[j + 2] += this.v[j + 2] * dt;
      this.rot[i] += this.rv[i] * dt;
      this.aS.array[i] = o.size[0] + (o.size[1] - o.size[0]) * k;
      let al = Math.min(1, k / o.fade[0]) * Math.min(1, (1 - k) / o.fade[1]);
      if (o.twinkle) al *= 1 - o.twinkle * (0.5 + 0.5 * Math.sin(a * 22 + this.seed[i]));
      this.aA.array[i] = al;
      this.cc.copy(o.color[0]).lerp(o.color[1] || o.color[0], k);
      this.aC.array[j] = this.cc.r; this.aC.array[j + 1] = this.cc.g; this.aC.array[j + 2] = this.cc.b;
    }
    this.geo.attributes.position.needsUpdate = true; this.aS.needsUpdate = this.aA.needsUpdate = this.aC.needsUpdate = this.aR.needsUpdate = true;
    return alive > 0 || this.t < (o.hold || 0);
  }
  dispose() { this.root.remove(this.pts); this.geo.dispose(); this.mat.dispose(); }
}

/* ---------- кувыркающиеся квадраты (перья, конфетти) ---------- */
class Tumblers {
  constructor(root, o) {
    this.o = o; const n = this.n = o.n;
    this.mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(o.size, o.size * (o.aspect || 1)),
      new THREE.MeshBasicMaterial({ map: o.tex, transparent: true, side: THREE.DoubleSide, depthWrite: false, alphaTest: 0.05 }), n);
    this.mesh.frustumCulled = false; this.mesh.raycast = () => { };
    this.st = []; const c = new THREE.Color();
    for (let i = 0; i < n; i++) {
      const sp = o.spawn(i);
      this.st.push({ p: sp.p, v: sp.v, r: new THREE.Euler(Math.random() * 6, Math.random() * 6, Math.random() * 6),
        rv: new THREE.Vector3((Math.random() - .5) * 5, (Math.random() - .5) * 3, (Math.random() - .5) * 5), ph: Math.random() * 6, age: -(sp.delay || 0) });
      c.setHex(o.colors[i % o.colors.length]); this.mesh.setColorAt(i, c);
    }
    root.add(this.mesh); this.root = root; this.t = 0;
    this._m = new THREE.Matrix4(); this._q = new THREE.Quaternion(); this._s = new THREE.Vector3(1, 1, 1);
  }
  tick(dt) {
    this.t += dt; let alive = 0;
    for (let i = 0; i < this.n; i++) {
      const s = this.st[i]; s.age += dt;
      let sc = 0;
      if (s.age > 0 && s.age < this.o.life) {
        alive++;
        s.v.y = Math.max(s.v.y - this.o.gravity * dt, -this.o.fall);       // падают плавно, с предельной скоростью
        s.p.x += (s.v.x + Math.sin(s.age * 2.3 + s.ph) * this.o.flutter) * dt; s.p.y += s.v.y * dt;
        s.p.z += (s.v.z + Math.cos(s.age * 1.9 + s.ph) * this.o.flutter) * dt;
        s.r.x += s.rv.x * dt; s.r.y += s.rv.y * dt; s.r.z += s.rv.z * dt;
        sc = Math.min(1, s.age * 4) * Math.min(1, (this.o.life - s.age) * 1.5);
      } else if (s.age <= 0) alive++;
      this._q.setFromEuler(s.r); this._s.setScalar(sc);
      this.mesh.setMatrixAt(i, this._m.compose(s.p, this._q, this._s));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    return alive > 0;
  }
  dispose() { this.root.remove(this.mesh); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}

/* ---------- набор эффектов ---------- */
export function makeFX(root, ctx) {
  const live = [];                       // { tick(dt) → bool, dispose() }
  const keep = o => { live.push(o); return o; };
  const C = h => new THREE.Color(h);
  const timer = (delay, fn) => { let t = -delay; keep({ tick: dt => { t += dt; if (t >= 0) { fn(); return false; } return true; }, dispose() { } }); };
  // простой объект с кривой жизни: f(k), dur
  const life = (dur, f, end) => { let t = 0; keep({ tick: dt => { t += dt; const k = Math.min(1, t / dur); f(k, t); if (k >= 1) { if (end) end(); return false; } return true; }, dispose() { if (end) end(); } }); };
  const sprite = (tex, color, add = true) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, color, transparent: true, depthWrite: false, blending: add ? THREE.AdditiveBlending : THREE.NormalBlending }));
    s.raycast = () => { }; root.add(s); return s;
  };
  const parts = o => { const P = new Particles(root, ctx, o); P._p = true; P.dispose = P.dispose.bind(P); return keep(P); };
  const tumble = o => { const T = new Tumblers(root, o); T._p = true; T.dispose = T.dispose.bind(T); return keep(T); };
  const drop = o => { root.remove(o); if (o.material) o.material.dispose(); if (o.geometry && o.geometry.dispose) o.geometry.dispose(); };

  const FX = {
    tick(dt) { for (let i = live.length - 1; i >= 0; i--) if (!live[i].tick(dt)) { if (live[i]._p) live[i].dispose(); live.splice(i, 1); } },
    dispose() { live.forEach(o => o.dispose && o.dispose()); live.length = 0; },   // и вечные эффекты (aura)

    // вспышка: ядро + вращающиеся лучи + свет
    flash(p, color, size = 2.4, dur = 1.4) {
      const core = sprite(glow(), color), r = sprite(rays(), color), l = new THREE.PointLight(color, 0, 10, 2);
      core.position.copy(p); r.position.copy(p); l.position.copy(p); root.add(l);
      life(dur, k => {
        const e = 1 - Math.pow(1 - k, 3), f = Math.pow(1 - k, 1.6);
        core.scale.setScalar(size * (0.4 + 0.8 * e)); core.material.opacity = f;
        r.scale.setScalar(size * (0.8 + 1.6 * e)); r.material.opacity = 0.85 * f; r.material.rotation = k * 1.2;
        l.intensity = 16 * f * Math.min(1, k * 12);
      }, () => { drop(core); drop(r); root.remove(l); });
    },
    // ударная волна по поверхности (плоское кольцо)
    shock(p, color, radius = 3, dur = 1.1, delay = 0) {
      timer(delay, () => {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: ringTex(), color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
        m.rotation.x = -Math.PI / 2; m.position.copy(p).y += 0.05; m.raycast = () => { }; root.add(m);
        life(dur, k => { const e = 1 - Math.pow(1 - k, 2); m.scale.setScalar(0.2 + radius * 2 * e); m.material.opacity = 1 - k; }, () => drop(m));
      });
    },
    // взрыв искр: звёздочки с гравитацией, мерцанием, медленно гаснущие угольки
    sparks(p, color, n = 120, speed = 3.2, color2) {
      const P = parts({ n, tex: star(), size: [0.32, 0.06], color: [C(0xffffff), C(color2 || color)], life: [0.9, 1.8], gravity: 3.2, drag: 1.4, spin: 3, twinkle: 0.6, fade: [0.03, 0.6] });
      for (let i = 0; i < n; i++) {
        const a = Math.random() * 6.283, u = Math.pow(Math.random(), 0.5), up = 0.6 + Math.random() * 1.2;
        P.spawn(p.x, p.y, p.z, Math.cos(a) * u * speed, up * speed, Math.sin(a) * u * speed);
      }
      const E = parts({ n: 50, tex: glow(), size: [0.12, 0.02], color: [C(color), C(color2 || color)], life: [2, 3.5], gravity: -0.35, drag: 0.6, turb: 1.5, fade: [0.1, 0.5] });
      for (let i = 0; i < 50; i++) E.spawn(p.x + (Math.random() - .5), p.y + Math.random() * 0.4, p.z + (Math.random() - .5), (Math.random() - .5) * 0.6, 0.3 + Math.random() * 0.6, (Math.random() - .5) * 0.6);
    },
    // конфетти и перья — кувыркаются и плавно падают над половиной доски
    confetti(colors, n = 140, area = { x: 4.5, z0: 0.5, z1: 5, y: 5.5 }) {
      tumble({ n, tex: confetti(), size: 0.13, aspect: 0.55, colors, life: 6, gravity: 2.5, fall: 0.9, flutter: 0.8,
        spawn: () => ({ p: new THREE.Vector3((Math.random() - .5) * 2 * area.x, area.y + Math.random() * 1.5, area.z0 + Math.random() * (area.z1 - area.z0)),
          v: new THREE.Vector3((Math.random() - .5) * 0.6, -0.3, (Math.random() - .5) * 0.6), delay: Math.random() * 1.2 }) });
    },
    feathers(n = 40, area = { x: 4.5, z0: 0.5, z1: 5, y: 5.5 }) {
      tumble({ n, tex: feather(), size: 0.42, aspect: 1, colors: [0xffffff, 0xfff6e0], life: 7, gravity: 1.2, fall: 0.45, flutter: 1.1,
        spawn: () => ({ p: new THREE.Vector3((Math.random() - .5) * 2 * area.x, area.y + Math.random() * 1.5, area.z0 + Math.random() * (area.z1 - area.z0)),
          v: new THREE.Vector3((Math.random() - .5) * 0.4, -0.2, (Math.random() - .5) * 0.4), delay: Math.random() * 2 }) });
    },
    // световой столб сверху (на предмет)
    beam(p, color, height = 7, radius = 0.55, dur = 3.2) {
      const m = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 1.25, height, 32, 1, true),
        new THREE.MeshBasicMaterial({ map: beamTex(), color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
      m.position.copy(p).y += height / 2; m.raycast = () => { }; root.add(m);
      life(dur, (k, t) => { m.material.opacity = Math.sin(Math.min(1, k * 1.3) * Math.PI) * 0.38; m.scale.set(0.4 + 0.6 * Math.min(1, k * 5), 1, 0.4 + 0.6 * Math.min(1, k * 5)); m.rotation.y = t * 0.6; }, () => drop(m));
      FX.flash(p.clone().add(new THREE.Vector3(0, 0.3, 0)), color, 2.6, 1.6);
    },
    // огненный столб с дымом и угольками
    fire(p, dur = 3.2) {
      const F = parts({ n: 260, tex: glow(), size: [0.75, 0.18], color: [C(0xfff0a0), C(0xff2a00)], life: [0.6, 1.1], gravity: -4.2, drag: 0.8, turb: 2.2, fade: [0.05, 0.6], hold: dur + 1 });
      const S = parts({ n: 90, tex: smoke(), add: false, size: [0.6, 2.0], color: [C(0x3a2a22), C(0x120c0a)], life: [1.6, 2.6], gravity: -1.6, drag: 0.6, turb: 1.2, spin: 1, fade: [0.2, 0.7], hold: dur + 1 });
      const E = parts({ n: 120, tex: star(), size: [0.14, 0.03], color: [C(0xffd27a), C(0xff4a1a)], life: [1.2, 2.4], gravity: -2.5, drag: 0.4, turb: 3, twinkle: 0.7, fade: [0.05, 0.4], hold: dur + 1 });
      const l = new THREE.PointLight(0xff6a1a, 0, 9, 2); l.position.copy(p).y += 1.2; root.add(l);
      let acc = 0;
      life(dur, (k, t) => {
        acc += 1;
        const on = k < 0.75;
        if (on) for (let i = 0; i < 6; i++) { const a = Math.random() * 6.28, r = Math.random() * 0.28; F.spawn(p.x + Math.cos(a) * r, p.y + 0.1, p.z + Math.sin(a) * r, Math.cos(a) * 0.3, 2 + Math.random() * 2, Math.sin(a) * 0.3); }
        if (on && acc % 2 === 0) S.spawn(p.x, p.y + 1.6 + Math.random(), p.z, (Math.random() - .5) * 0.3, 0.6, (Math.random() - .5) * 0.3);
        if (on && acc % 3 === 0) E.spawn(p.x, p.y + 0.4, p.z, (Math.random() - .5) * 2, 1 + Math.random() * 2, (Math.random() - .5) * 2);
        l.intensity = (on ? 14 : 14 * (1 - k) * 4) * (0.8 + 0.2 * Math.sin(t * 40));
      }, () => root.remove(l));
      FX.shock(p, 0xff6a1a, 2.6); FX.flash(p.clone().add(new THREE.Vector3(0, 0.6, 0)), 0xffaa44, 2.4, 1);
    },
    // светлячки: рой поднимается спиралью из точки и разлетается вокруг доски
    fireflies(p, color, n = 60, dur = 6) {
      const P = parts({ n, tex: glow(), size: [0.22, 0.22], color: [C(color)], life: [dur - 0.5, dur], fade: [0.08, 0.25] });
      const st = []; for (let i = 0; i < n; i++) { P.spawn(p.x, p.y, p.z, 0, 0, 0); st.push({ a: Math.random() * 6.28, r: 0.2 + Math.random() * 0.3, h: Math.random(), w: 0.7 + Math.random() * 0.8 }); }
      const T = parts({ n: 400, tex: glow(), size: [0.1, 0.01], color: [C(color)], life: [0.5, 0.8], fade: [0.01, 0.8], hold: dur });
      life(dur, (k, t) => {
        for (let i = 0; i < n; i++) {
          const s = st[i], spread = Math.min(1, t / 2.2), R = s.r + spread * (4.2 + s.h * 1.6), ang = s.a + t * s.w;
          const x = p.x * (1 - spread) + Math.cos(ang) * R, z = p.z * (1 - spread) + Math.sin(ang) * R * 0.85;
          const y = p.y + 0.3 + (1 - spread) * t * 1.2 + spread * (0.9 + s.h * 1.4 + Math.sin(t * 2 + s.a) * 0.25);
          P.p[i * 3] = x; P.p[i * 3 + 1] = y; P.p[i * 3 + 2] = z;
          if (Math.random() < 0.35) T.spawn(x, y, z, 0, 0, 0);
        }
      });
    },
    // пузыри
    bubbles(p, n = 80, dur = 3, spread = 0.6, per = 3) {
      const B = parts({ n, tex: bubble(), add: false, size: [0.12, 0.32], color: [C(0xdff6ff)], life: [1.6, 2.8], gravity: -1.4, drag: 0.5, turb: 2.5, fade: [0.1, 0.25], hold: dur + 1 });
      let c = 0; life(dur, k => { if (k < 0.7 && (c++ % 2 === 0)) for (let i = 0; i < per; i++) { const x = p.x + (Math.random() - .5) * 2 * spread, z = p.z + (Math.random() - .5) * 2 * spread; B.spawn(x, (p.yAt ? p.yAt(x, z) : p.y) + 0.05, z, 0, 0.5 + Math.random(), 0); } });
    },
    // плавник акулы плывёт кругом вокруг доски, за ним пена и расходящиеся круги
    // finObj — плавник, вырезанный из модели доски (board3d cutPart: основание в (0,0,0), лезвие вдоль x, кончик назад, к −x)
    shark(level, radius = 3.2, dur = 7, cz = 0, finObj) {
      let fin = finObj;
      if (!fin) {
        fin = new THREE.Mesh(new THREE.ConeGeometry(0.28, 0.75, 4, 1), new THREE.MeshStandardMaterial({ color: 0x5b6470, roughness: 0.45, metalness: 0.1 }));
        fin.scale.set(1.9, 1.9, 0.4);
      }
      fin.traverse(o => { o.raycast = () => { }; }); root.add(fin);
      const sink = finObj ? finObj.userData.h || 0.6 : 0;   // свой плавник в начале и в конце уходит под воду целиком
      const foam = parts({ n: 300, tex: glow(), add: false, size: [0.16, 0.42], color: [C(0xffffff), C(0xbfe9ff)], life: [0.8, 1.4], fade: [0.05, 0.7], hold: dur + 1 });
      let lastRip = 0;
      life(dur, (k, t) => {
        const a = k * Math.PI * 2.2 - Math.PI / 2, x = Math.cos(a) * radius, z = cz + Math.sin(a) * radius * 0.55;
        const rise = Math.min(1, k * 8) * Math.min(1, (1 - k) * 8);
        fin.position.set(x, level + (finObj ? -sink * (1 - rise) - 0.05 : 0.55 * rise - 0.4), z); fin.rotation.y = -a - Math.PI / 2; fin.rotation.z = finObj ? 0 : 0.15;
        for (let i = 0; i < 3; i++) foam.spawn(x + (Math.random() - .5) * 0.3, level + 0.02, z + (Math.random() - .5) * 0.3, (Math.random() - .5) * 0.5, 0, (Math.random() - .5) * 0.5);
        if (t - lastRip > 0.35) { lastRip = t; FX.shock(new THREE.Vector3(x, level - 0.04, z), 0xdff6ff, 0.9, 1.2); }
      }, () => { root.remove(fin); if (!finObj) drop(fin); });
    },
    // дрон: сфера с кольцом и светом облетает доску восьмёркой, оставляя след
    drone(from, color, dur = 7) {
      const g = new THREE.Group(); g.raycast = () => { };
      const body = new THREE.Mesh(new THREE.SphereGeometry(0.18, 24, 16), new THREE.MeshStandardMaterial({ color: 0xc7d2fe, metalness: 0.85, roughness: 0.2 }));
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.025, 8, 40), new THREE.MeshBasicMaterial({ color }));
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 8), new THREE.MeshBasicMaterial({ color })); eye.position.z = 0.16;
      g.add(body, ring, eye); root.add(g);
      const halo = sprite(glow(), color); halo.scale.setScalar(1.1);
      const trail = parts({ n: 400, tex: glow(), size: [0.18, 0.02], color: [C(color), C(0x4a3aff)], life: [0.7, 1.0], fade: [0.02, 0.9], hold: dur + 1 });
      const prev = new THREE.Vector3();
      life(dur, (k, t) => {
        const a = k * Math.PI * 4, R = 4.2, e = Math.min(1, k * 6);
        const tgt = new THREE.Vector3(Math.sin(a) * R, 1.6 + Math.sin(a * 2) * 0.4, Math.sin(a) * Math.cos(a) * R * 1.2);
        g.position.copy(from).lerp(tgt, e); halo.position.copy(g.position);
        ring.rotation.x = t * 3; ring.rotation.y = t * 2;
        if (prev.lengthSq()) g.lookAt(g.position.clone().add(g.position.clone().sub(prev)));
        prev.copy(g.position);
        for (let i = 0; i < 2; i++) trail.spawn(g.position.x, g.position.y, g.position.z, (Math.random() - .5) * 0.2, (Math.random() - .5) * 0.2, (Math.random() - .5) * 0.2);
        const f = Math.min(1, (1 - k) * 6); g.scale.setScalar(f); halo.material.opacity = f;
      }, () => { root.remove(g); drop(halo); });
      FX.beam(from, color, 5, 0.4, 2);
    },
    // призрак поднимается из болота, покачиваясь, со шлейфом и зелёной дымкой
    ghost(p, color, dur = 5.5) {
      const s = sprite(ghostTex(), 0xffffff, false), aura = sprite(glow(), color);
      const W = parts({ n: 260, tex: smoke(), add: false, size: [0.35, 1.1], color: [C(0x9fdcaa), C(0x2a5a36)], life: [1, 1.8], gravity: -0.4, drag: 0.8, turb: 1, spin: 1, fade: [0.1, 0.7], hold: dur + 1 });
      for (let i = 0; i < 40; i++) W.spawn(p.x + (Math.random() - .5) * 1.6, p.y, p.z + (Math.random() - .5) * 1.6, 0, 0.2, 0);
      life(dur, (k, t) => {
        const y = p.y + 0.4 + k * 3.4, x = p.x + Math.sin(t * 1.7) * 0.6, z = p.z + Math.cos(t * 1.3) * 0.3;
        const o = Math.sin(Math.min(1, k * 1.15) * Math.PI);
        s.position.set(x, y, z); s.scale.set(1.3, 1.55 + Math.sin(t * 5) * 0.06, 1); s.material.opacity = 0.9 * o;
        aura.position.set(x, y, z); aura.scale.setScalar(2.4); aura.material.opacity = 0.5 * o;
        for (let i = 0; i < 1; i++) W.spawn(x + (Math.random() - .5) * 0.4, y - 0.6, z + (Math.random() - .5) * 0.2, (Math.random() - .5) * 0.2, -0.3, 0);
      }, () => { drop(s); drop(aura); });
    },
    // огни бегут по периметру своей половины рамки и вспыхивают все разом
    // портал оживает: воронка раскручивается, частицы втягиваются, свет пульсирует. p — центр, n — куда смотрит
    portal(p, n, color, radius = 0.6, dur = 8, color2) {
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), n.clone().normalize());
      const mk = (tex, c, op) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: tex, color: c, transparent: true, opacity: op, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
        m.position.copy(p); m.quaternion.copy(q); m.raycast = () => { }; root.add(m); return m; };
      const d1 = mk(swirl(), color, 0), d2 = mk(swirl(), color2 || 0xffffff, 0), halo = mk(glow(), color, 0);
      const l = new THREE.PointLight(color, 0, 8, 2); l.position.copy(p).addScaledVector(n, 0.4); root.add(l);
      const P = parts({ n: 320, tex: glow(), size: [0.05, 0.16], color: [C(color2 || 0xffffff), C(color)], life: [0.9, 1.3], fade: [0.15, 0.2], hold: dur + 1 });
      const u = new THREE.Vector3(1, 0, 0).applyQuaternion(q), v = new THREE.Vector3(0, 1, 0).applyQuaternion(q), tmp = new THREE.Vector3();
      const spin = (m, k) => { m.rotateOnAxis(new THREE.Vector3(0, 0, 1), k); };
      life(dur, (k, t) => {
        const open = Math.min(1, t / 0.8) * Math.min(1, (dur - t) / 1.2), e = 1 - Math.pow(1 - open, 3);
        d1.scale.setScalar(radius * e); d2.scale.setScalar(radius * 0.7 * e); halo.scale.setScalar(radius * 2.4 * e);
        d1.material.opacity = 0.95 * open; d2.material.opacity = 0.6 * open; halo.material.opacity = 0.5 * open * (0.8 + 0.2 * Math.sin(t * 6));
        spin(d1, -0.09); spin(d2, 0.15);
        l.intensity = 10 * open * (0.75 + 0.25 * Math.sin(t * 7));
        // частицы с края втягиваются по спирали к центру
        if (open > 0.3) for (let i = 0; i < 4; i++) {
          const a = Math.random() * 6.283, r = radius * (1.2 + Math.random() * 0.6);
          tmp.copy(p).addScaledVector(u, Math.cos(a) * r).addScaledVector(v, Math.sin(a) * r).addScaledVector(n, (Math.random() - 0.5) * 0.2);
          const to = p.clone().sub(tmp), sw = new THREE.Vector3().crossVectors(n, to).multiplyScalar(1.4);
          P.spawn(tmp.x, tmp.y, tmp.z, to.x + sw.x, to.y + sw.y, to.z + sw.z);
        }
      }, () => { drop(d1); drop(d2); drop(halo); root.remove(l); });
      FX.flash(p.clone().addScaledVector(n, 0.2), color, radius * 3, 1.2);
    },
    // молния с неба в точку: ломаная из тонких светящихся трубок, 3 разряда подряд, вспышка неба, свет, искры
    lightning(p, color, dur = 0.9) {
      const g = new THREE.Group(); g.raycast = () => { }; root.add(g);
      const core = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
      const halo = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending });
      const unit = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true);
      const seg = (a, b, w, m) => {
        const d = b.clone().sub(a), mesh = new THREE.Mesh(unit, m);
        mesh.position.copy(a).addScaledVector(d, 0.5); mesh.scale.set(w, d.length(), w);
        mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()); g.add(mesh);
      };
      const bolt = (from, to, w, depth) => {         // ломаная: середины сдвигаются вбок, иногда отходит ветка
        let pts = [from, to];
        for (let k = 0; k < 6; k++) {
          const np = [pts[0]];
          for (let i = 1; i < pts.length; i++) {
            const a = pts[i - 1], b = pts[i], m = a.clone().lerp(b, 0.5), L = a.distanceTo(b);
            m.x += (Math.random() - 0.5) * L * 0.35; m.z += (Math.random() - 0.5) * L * 0.35; m.y += (Math.random() - 0.5) * L * 0.1;
            np.push(m, b);
          }
          pts = np;
        }
        for (let i = 1; i < pts.length; i++) { seg(pts[i - 1], pts[i], w, core); seg(pts[i - 1], pts[i], w * 3.5, halo); }
        if (depth < 1) for (let i = 8; i < pts.length - 10; i += 14) if (Math.random() < 0.6) {
          const a = pts[i], e = a.clone().add(new THREE.Vector3((Math.random() - 0.5) * 2.4, -1 - Math.random() * 1.5, (Math.random() - 0.5) * 2.4));
          bolt(a, e, w * 0.5, depth + 1);
        }
      };
      const sky = p.clone().add(new THREE.Vector3((Math.random() - 0.5) * 3, 10, (Math.random() - 0.5) * 3));
      const l = new THREE.PointLight(color, 0, 30, 1.5); l.position.copy(p).y += 1.5; root.add(l);
      let next = 0, n = 0;
      life(dur, (k, t) => {
        if (t >= next && n < 3) {                      // новый разряд
          g.clear(); bolt(sky, p, 0.055, 0); next = t + 0.16 + Math.random() * 0.1; n++;
          FX.flash(p.clone(), color, 3.4, 0.5);
          FX.sparks(p.clone(), color, 70, 3.4, 0x2f7dff);
        }
        const f = Math.max(0, 1 - (t - (next - 0.2)) / 0.2);
        core.opacity = f; halo.opacity = 0.45 * f; l.intensity = 60 * f;
      }, () => { root.remove(g); root.remove(l); core.dispose(); halo.dispose(); unit.dispose(); });
    },
    // синее сияние предмета (тотема): искры-угольки поднимаются вдоль него, ореол на верхушке. Горит, пока FX не уничтожат
    aura(base, top, color) {
      const P = parts({ n: 160, tex: glow(), size: [0.16, 0.02], color: [C(0xdff3ff), C(color)], life: [1.2, 2.2], gravity: -0.6, drag: 0.4, turb: 1.2, fade: [0.1, 0.5], hold: 1e9 });
      const hs = sprite(glow(), color); hs.position.copy(top); hs.scale.setScalar(2.2);
      let t = 0, acc = 0;
      keep({ tick: dt => {
        t += dt; acc += dt;
        hs.material.opacity = Math.min(1, t) * (0.55 + 0.15 * Math.sin(t * 3.1));
        while (acc > 0.05) { acc -= 0.05; const y = base.y + Math.random() * (top.y - base.y);
          P.spawn(base.x + (Math.random() - 0.5) * 0.7, y, base.z + (Math.random() - 0.5) * 0.7, 0, 0.3, 0); }
        return true;
      }, dispose() { drop(hs); } });
    },
    /* ---- живые эффекты у предметов досок: горят постоянно, boost(k) — усилить на время (нажатие, победа) ---- */
    // фонтан: струйка вверх и капли падают обратно
    fountain(p) {
      const P = parts({ n: 400, tex: glow(), size: [0.2, 0.08], color: [C(0xf0fdff), C(0x6fd3ff)], life: [0.7, 1.1], gravity: 4.5, drag: 0.2, fade: [0.05, 0.4], hold: 1e9 });
      let acc = 0, boost = 0;
      keep({ tick: dt => {
        acc += dt; boost = Math.max(0, boost - dt * 0.6);
        const rate = 0.012 / (1 + boost * 2), up = 1.6 + boost * 1.6;
        while (acc > rate) { acc -= rate; const a = Math.random() * 6.283, s = 0.12 + Math.random() * 0.2;
          P.spawn(p.x, p.y + 0.15, p.z, Math.cos(a) * s, up * (0.85 + Math.random() * 0.3), Math.sin(a) * s); }
        return true; }, dispose() { } });
      return { boost(k) { boost = Math.max(boost, k); } };
    },
    // котёл: густой пар вверх и лопающиеся пузыри
    steam(p) {
      const S = parts({ n: 120, tex: smoke(), add: false, size: [0.35, 1.3], color: [C(0xc9aaa2), C(0x5a4040)], life: [1.6, 2.6], gravity: -0.8, drag: 0.5, turb: 0.8, spin: 0.8, fade: [0.2, 0.6], hold: 1e9 });
      const B = parts({ n: 80, tex: glow(), size: [0.2, 0.32], color: [C(0xffb347), C(0xff3b1f)], life: [0.25, 0.45], gravity: -0.6, fade: [0.1, 0.4], hold: 1e9 });
      let acc = 0, bacc = 0, boost = 0;
      keep({ tick: dt => {
        acc += dt; bacc += dt; boost = Math.max(0, boost - dt * 0.7);
        while (acc > 0.18 / (1 + boost)) { acc -= 0.18 / (1 + boost); S.spawn(p.x + (Math.random() - .5) * 0.4, p.y + 0.2, p.z + (Math.random() - .5) * 0.4, 0, 0.5 + boost * 0.3, 0); }
        while (bacc > 0.12 / (1 + boost)) { bacc -= 0.12 / (1 + boost); B.spawn(p.x + (Math.random() - .5) * 0.5, p.y + 0.05, p.z + (Math.random() - .5) * 0.5, 0, 0.3, 0); }
        return true; }, dispose() { } });
      return { boost(k) { boost = Math.max(boost, k); } };
    },
    // огонёк свечи: язычок пламени из частиц, мерцающий свет
    flame(p, color = 0x3dff6a) {
      const F = parts({ n: 60, tex: glow(), size: [0.22, 0.04], color: [C(0xffffe8), C(color)], life: [0.35, 0.6], gravity: -1.6, turb: 0.6, fade: [0.1, 0.5], hold: 1e9 });
      const l = new THREE.PointLight(color, 0, 3.5, 2); l.position.copy(p).y += 0.35; root.add(l);
      let acc = 0, t = 0, boost = 0;
      keep({ tick: dt => {
        acc += dt; t += dt; boost = Math.max(0, boost - dt * 0.8);
        while (acc > 0.03) { acc -= 0.03; F.spawn(p.x + (Math.random() - .5) * 0.05, p.y + 0.12, p.z + (Math.random() - .5) * 0.05, 0, 0.2 + boost * 0.4, 0); }
        l.intensity = (1.6 + boost * 3) * (0.8 + 0.2 * Math.sin(t * 13) + 0.1 * Math.sin(t * 31));
        return true; }, dispose() { root.remove(l); } });
      return { boost(k) { boost = Math.max(boost, k); } };
    },
    // искры лавы: угольки вылетают вверх и гаснут
    embers(p) {
      const E = parts({ n: 120, tex: star(), size: [0.14, 0.03], color: [C(0xffe0a0), C(0xff3b1f)], life: [0.8, 1.6], gravity: 1.2, drag: 0.4, turb: 1.5, twinkle: 0.6, fade: [0.05, 0.5], hold: 1e9 });
      let acc = 0, boost = 0;
      keep({ tick: dt => {
        acc += dt; boost = Math.max(0, boost - dt * 0.7);
        const rate = 0.09 / (1 + boost * 2);
        while (acc > rate) { acc -= rate; E.spawn(p.x + (Math.random() - .5) * 0.6, p.y, p.z + (Math.random() - .5) * 0.6, (Math.random() - .5) * 0.6, 1.2 + Math.random() * 1.4, (Math.random() - .5) * 0.6); }
        return true; }, dispose() { } });
      return { boost(k) { boost = Math.max(boost, k); } };
    },
    // огни бегут из точки по всему периметру доски (обе половины) в обе стороны и встречаются напротив
    ringLights(color, surfaceY, S, dur = 6) {
      const ring = [], N = 24, E = 4.75;
      for (let i = 0; i < N; i++) ring.push([-E + 2 * E * i / N, E]);
      for (let i = 0; i < N; i++) ring.push([E, E - 2 * E * i / N]);
      for (let i = 0; i < N; i++) ring.push([E - 2 * E * i / N, -E]);
      for (let i = 0; i < N; i++) ring.push([-E, -E + 2 * E * i / N]);
      // начало — середина «своего» края, порядок — расстояние по кольцу от него
      const L = ring.length, start = S > 0 ? N / 2 : 2 * N + N / 2;
      const pts = ring.map((q, i) => ({ q, d: Math.min((i - start + L) % L, (start - i + L) % L) })).sort((a, b) => a.d - b.d).map(o => o.q);
      const P = parts({ n: pts.length, tex: star(), size: [0.55, 0.55], color: [C(color)], life: [dur, dur], twinkle: 0.4, fade: [0.02, 0.15] });
      const ys = pts.map(([x, z]) => surfaceY(x, z) + 0.18);
      pts.forEach(([x, z], i) => P.spawn(x, -50, z, 0, 0, 0));
      life(dur, (k, t) => {
        const head = Math.min(pts.length, t * 48);
        pts.forEach(([x, z], i) => { P.p[i * 3 + 1] = i < head ? ys[i] + Math.sin(t * 6 + i * 0.5) * 0.04 : -50; });
      });
    },
  };
  return FX;
}
