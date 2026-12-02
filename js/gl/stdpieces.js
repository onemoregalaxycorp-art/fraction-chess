// FRACTION CHESS — общий набор классических 3D-фигур (пешка, конь, слон, ладья, ферзь, король).
// Используется для фигур без своей модели; форма одна для всех фракций и обеих сторон, цвет задаёт материал.
import * as THREE from 'three';

/* ---------- общий набор классических фигур (для фигур без своей модели; одинаков для всех фракций и обеих сторон) ---------- */
const STD_BASE = [[0, 0], [0.33, 0], [0.34, 0.02], [0.335, 0.05], [0.31, 0.07], [0.295, 0.09], [0.31, 0.11], [0.3, 0.13], [0.26, 0.15], [0.22, 0.17]];
const arc = (cy, r, from, to, n = 10) => Array.from({ length: n + 1 }, (_, i) => {
  const a = from + (to - from) * i / n; return [Math.max(0, Math.cos(a) * r), cy + Math.sin(a) * r];
});
const STD_PROFILE = {
  pawn: [...STD_BASE, [0.19, 0.2], [0.15, 0.25], [0.12, 0.31], [0.1, 0.38], [0.095, 0.42], [0.16, 0.43], [0.19, 0.445], [0.19, 0.465], [0.15, 0.48], [0.1, 0.49], [0.07, 0.5],
    ...arc(0.6, 0.12, -1.0, Math.PI / 2)],
  bishop: [...STD_BASE, [0.17, 0.23], [0.12, 0.38], [0.095, 0.56], [0.18, 0.59], [0.185, 0.62], [0.1, 0.645],
    ...Array.from({ length: 13 }, (_, i) => { const t = i / 12; return [0.16 * Math.pow(Math.sin(Math.PI * (0.12 + 0.88 * t)), 0.75), 0.65 + 0.36 * t]; }),
    ...arc(1.055, 0.04, -Math.PI / 2, Math.PI / 2, 6)],
  pawn_up: [...STD_BASE, [0.2, 0.2], [0.15, 0.26], [0.12, 0.34], [0.1, 0.46], [0.098, 0.52], [0.17, 0.535], [0.205, 0.555], [0.205, 0.58], [0.16, 0.595],
    [0.11, 0.605], [0.075, 0.62], ...arc(0.745, 0.135, -1.0, Math.PI / 2)],
  rook: [...STD_BASE, [0.21, 0.22], [0.19, 0.32], [0.18, 0.68], [0.23, 0.72], [0.25, 0.76], [0.25, 0.88], [0.185, 0.88], [0.185, 0.84], [0, 0.84]],
  queen: [...STD_BASE, [0.19, 0.22], [0.13, 0.38], [0.1, 0.62], [0.09, 0.88], [0.19, 0.92], [0.195, 0.95], [0.11, 0.98],
    [0.12, 1.04], [0.17, 1.15], [0.21, 1.24], [0.2, 1.26], [0.15, 1.265], [0.07, 1.25], [0, 1.25]],
  king: [...STD_BASE, [0.2, 0.22], [0.14, 0.38], [0.105, 0.64], [0.095, 0.94], [0.2, 0.98], [0.205, 1.01], [0.115, 1.04],
    [0.125, 1.1], [0.18, 1.22], [0.205, 1.3], [0.19, 1.32], [0.12, 1.33], ...arc(1.33, 0.09, 0, Math.PI / 2, 6)],
  knight: [...STD_BASE, [0.24, 0.2], [0.25, 0.23], [0, 0.23]],
};
export const STD_H = { pawn: 0.72, pawn_up: 0.98, knight: 1.07, bishop: 1.1, rook: 0.96, queen: 1.4, king: 1.62 };
export function stdPiece(shape, mat) {
  const g = new THREE.Group();
  const add = (geo, m = mat) => { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; g.add(o); return o; };
  add(new THREE.LatheGeometry(STD_PROFILE[shape].map(([r, y]) => new THREE.Vector2(r, y)), 48));
  const dark = new THREE.MeshStandardMaterial({ color: 0x0b0c10, roughness: 0.6 });
  if (shape === 'pawn') {                      // бусинки: на основании и под воротником
    const t1 = add(new THREE.TorusGeometry(0.205, 0.014, 10, 48)); t1.rotation.x = Math.PI / 2; t1.position.y = 0.19;
    const t2 = add(new THREE.TorusGeometry(0.105, 0.012, 10, 36)); t2.rotation.x = Math.PI / 2; t2.position.y = 0.405;
  } else if (shape === 'pawn_up') {             // улучшенная пешка (дошла до края): выше, с коронкой и светящимися обручами цвета фракции
    const glow = new THREE.MeshStandardMaterial({ color: mat.emissive, emissive: mat.emissive, emissiveIntensity: 0.9, roughness: 0.3 });
    const t1 = add(new THREE.TorusGeometry(0.215, 0.014, 10, 48)); t1.rotation.x = Math.PI / 2; t1.position.y = 0.19;
    const t2 = add(new THREE.TorusGeometry(0.208, 0.012, 10, 48), glow); t2.rotation.x = Math.PI / 2; t2.position.y = 0.567;
    const t3 = add(new THREE.TorusGeometry(0.132, 0.014, 10, 48), glow); t3.rotation.x = Math.PI / 2; t3.position.y = 0.745;
    for (let i = 0; i < 5; i++) {
      const a = i / 5 * Math.PI * 2, c = add(new THREE.ConeGeometry(0.026, 0.09, 10));
      c.position.set(Math.cos(a) * 0.075, 0.885, Math.sin(a) * 0.075); c.rotation.set(Math.sin(a) * 0.35, 0, -Math.cos(a) * 0.35);
      add(new THREE.SphereGeometry(0.014, 8, 6), glow).position.set(Math.cos(a) * 0.09, 0.935, Math.sin(a) * 0.09);
    }
  } else if (shape === 'bishop') {                     // косая прорезь в митре
    const sg = new THREE.TorusGeometry(0.148, 0.013, 6, 24, Math.PI * 0.8); sg.rotateZ(-Math.PI * 0.4); sg.rotateX(Math.PI / 2);
    const s = add(sg, dark); s.position.y = 0.85; s.rotation.z = 0.6;
  } else if (shape === 'rook') {                // зубцы
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * Math.PI * 2, b = add(new THREE.BoxGeometry(0.07, 0.09, 0.11));
      b.position.set(Math.cos(a) * 0.215, 0.925, Math.sin(a) * 0.215); b.rotation.y = -a;
    }
  } else if (shape === 'queen') {               // корона из шариков и шар на вершине
    for (let i = 0; i < 9; i++) {
      const a = i / 9 * Math.PI * 2, b = add(new THREE.SphereGeometry(0.034, 12, 8)); b.position.set(Math.cos(a) * 0.19, 1.285, Math.sin(a) * 0.19);
    }
    add(new THREE.SphereGeometry(0.06, 20, 14)).position.y = 1.33;
  } else if (shape === 'king') {                // крест
    add(new THREE.BoxGeometry(0.055, 0.22, 0.055)).position.y = 1.5;
    add(new THREE.BoxGeometry(0.17, 0.055, 0.055)).position.y = 1.53;
  } else if (shape === 'knight') {              // голова коня: плавный профиль, выдавленный в объём; морда уже шеи; смотрит по +z
    const H = new THREE.Group(); H.rotation.y = -Math.PI / 2; g.add(H);   // внутри группы: x — вперёд (морда), z — вбок
    const part = (geo, m = mat) => { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; H.add(o); return o; };
    const sh = new THREE.Shape();
    sh.moveTo(-0.2, 0.22); sh.lineTo(0.17, 0.22);
    sh.bezierCurveTo(0.2, 0.32, 0.07, 0.42, 0.085, 0.52);       // грудь и горло
    sh.bezierCurveTo(0.1, 0.58, 0.2, 0.6, 0.26, 0.64);          // нижняя челюсть
    sh.bezierCurveTo(0.315, 0.67, 0.315, 0.75, 0.27, 0.785);    // морда
    sh.bezierCurveTo(0.2, 0.83, 0.12, 0.9, 0.08, 0.97);         // переносица и лоб
    sh.bezierCurveTo(0.05, 1.02, -0.04, 1.02, -0.07, 0.97);     // темя
    sh.bezierCurveTo(-0.16, 0.9, -0.22, 0.75, -0.21, 0.58);     // затылок и шея
    sh.bezierCurveTo(-0.2, 0.45, -0.24, 0.32, -0.2, 0.22);
    const geo = new THREE.ExtrudeGeometry(sh, { depth: 0.15, bevelEnabled: true, bevelThickness: 0.075, bevelSize: 0.04, bevelSegments: 8, curveSegments: 14 });
    geo.translate(0, 0, -0.075);
    const pos = geo.attributes.position;                        // сужение: морда и темя тоньше шеи
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), y = pos.getY(i);
      const k = 1 - 0.3 * THREE.MathUtils.clamp((x - 0.02) / 0.28, 0, 1) - 0.15 * THREE.MathUtils.clamp((y - 0.85) / 0.17, 0, 1);
      pos.setZ(i, pos.getZ(i) * k);
    }
    geo.computeVertexNormals(); part(geo);
    for (const s of [-1, 1]) {
      const ear = part(new THREE.ConeGeometry(0.03, 0.1, 12)); ear.position.set(-0.005, 1.03, s * 0.06); ear.rotation.set(s * -0.15, 0, 0.35);
      const eye = part(new THREE.SphereGeometry(0.02, 12, 8), dark); eye.position.set(0.11, 0.875, s * 0.132);
      const nos = part(new THREE.SphereGeometry(0.014, 10, 6), dark); nos.position.set(0.29, 0.73, s * 0.055);
    }
    for (const s of [-1, 1]) { const ch = part(new THREE.SphereGeometry(0.1, 20, 14)); ch.scale.set(0.85, 0.65, 0.4); ch.position.set(0.04, 0.73, s * 0.1); }   // скулы
    const mouth = part(new THREE.BoxGeometry(0.07, 0.008, 0.16), dark); mouth.position.set(0.27, 0.665, 0); mouth.rotation.z = -0.35;
    for (let i = 0; i < 7; i++) {                               // грива — гребень вдоль затылка
      const t = i / 6, m = part(new THREE.SphereGeometry(0.045, 12, 8));
      m.scale.set(0.85, 1.3, 0.75); m.position.set(-0.1 - 0.12 * t, 0.97 - 0.42 * t, 0); m.rotation.z = 0.5 + 0.3 * t;
    }
  }
  return g;
}
