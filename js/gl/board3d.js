// FRACTION CHESS — WebGL-поле боя (three.js r170).
// Получает от ui.js модель клеток (FC.GL.render) и отдаёт обратно клики/наведение (FC.UI.click / hover / deselect).
import * as THREE from 'three';
import { GLTFLoader } from '../vendor/GLTFLoader.js';
import { OrbitControls } from '../vendor/OrbitControls.js';
import { stdPiece, STD_H } from './stdpieces.js';
import { makePuzzle, HOTSPOT_FOR, HOTSPOTS } from './puzzles.js';

const FC = window.FC;
let MAX_ANISO = 8;                 // максимум анизотропной фильтрации видеокарты (уточняется в init)
const MOBILE = matchMedia('(pointer: coarse)').matches;   // сенсорный экран (телефон/планшет)

/* ---------- разметка доски диорамы (координаты Blender: Z вверх) ----------
   Диорама собрана tools/make_board8.py: болото Meshy + модельная доска 8×8 из квадратных плиток.
   Значения — из models/boards/swamp.glb.json. */
/* Доски: болото (по умолчанию) и адская доска Демонов (tools/convert_board.py, поворот 90° — a1 тёмная).
   X0/CW — левая граница колонки a и ширина клетки; Y0/RH — нижняя граница ряда 1 (сторона белых, −Y) и высота клетки;
   ZS — высота верха светлых плиток; ZD — насколько ниже тёмные плитки (у демонов они утоплены).
   lights — точечные источники [x, y (Blender), цвет, сила]; rim — контровой свет; fog — цвет тумана; flies — цвет искр. */
const BOARDS = {
  swamp: { path: 'boards/swamp', X0: -0.4434, CW: 0.11036, Y0: -0.58601, RH: 0.11036, ZS: -0.1056, ZD: 0,
    lights: [[-0.371, 0.389, 0xffa64d, 6], [0.367, 0.395, 0xffa64d, 6]], rim: 0x7cff9a, fog: 0x0a0c12, flies: 0x9dff7a, own: 'north' },
  demons: { path: 'boards/demons', X0: -0.664, CW: 0.1663, Y0: -0.592, RH: 0.154, ZS: -0.1592, ZD: -0.0296,
    lights: [[-0.8, 0.5, 0xff5a1f, 9], [0.62, -0.72, 0xff3b1f, 9], [0.27, -0.78, 0xff7a2a, 6], [0.75, 0.75, 0xff4020, 5]],
    rim: 0xff4a2a, fog: 0x120707, flies: 0xff8a3a, own: 'south' },
  // каменная доска в стиле общих фигур (Meshy, арт reports/board-art/doska_1a.png): светлый камень, бронзовые руны,
  // бирюзовые кристаллы; сетка измерена по виду сверху, поле ровное (светлые и тёмные клетки на одной высоте)
  stone: { path: 'boards/stone', X0: -0.6549, CW: 0.16227, Y0: -0.5822, RH: 0.15957, ZS: -0.136, ZD: 0,
    lights: [[0.50, 0.79, 0x5eead4, 7], [-0.74, 0.76, 0x5eead4, 5], [-0.76, -0.63, 0x5eead4, 6], [0.79, -0.22, 0x5eead4, 4]],
    rim: 0x5eead4, fog: 0x0b1014, flies: 0x99f6e4, own: 'south', floaters: true },
  // доска Орков (Meshy по арту art/boards/orcs_concept_v6.png, 09.12.2026) — по образцу формы каменной доски:
  // ступенчатая деревянная подставка, широкая рамка со вставкой из костей. Клетка a7 у Meshy вышла светлой —
  // перекрашена в текстуре (tools/orc_board2.py). Сетка измерена по канавкам между плитками
  orcs: { path: 'boards/orcs', X0: -0.648, CW: 0.161, Y0: -0.566, RH: 0.1544, ZS: -0.205, ZD: 0,
    lights: [[-0.727, -0.582, 0xff9a3c, 5], [0.72, 0.746, 0xff7a2a, 7], [-0.707, 0.746, 0xffb060, 5], [0.68, -0.68, 0xffa050, 4]],
    rim: 0xffa24a, fog: 0x120d08, flies: 0xffc46b, own: 'south' },
  // доска Эльфов (Tripo H3.1 по арту art/boards/elves_concept_v6.png, 09.12.2026): белый мрамор и малахит, лунный храм и дерево
  // сзади, фонарь и фонтан спереди. Модель повёрнута и увеличена tools/elf_board.py; сетка — по канавкам между плитками
  // (ряды 1–4 по 0,18; верхний ряд у модели чуть уже — на своей половине Эльфов не виден)
  elves: { path: 'boards/elves', X0: -0.742, CW: 0.1778, Y0: -0.641, RH: 0.18, ZS: -0.253, ZD: 0,
    lights: [[-0.82, -0.72, 0xffe9a8, 5], [0.72, -0.72, 0x5eead4, 6], [-0.8, 0.8, 0x9be7ff, 6], [0.75, 0.75, 0x7fffd4, 4]],
    rim: 0x9fe8d0, fog: 0x0a1012, flies: 0xc8ffe8, own: 'south' },
  // доска Хтони (Tripo H3.1 по арту art/boards/chthon_concept_v6.png — образец автора, 09.12.2026): плоть и хитин, костяные клинки,
  // щупальца обвивают доску, разлом сзади справа. tools/board_prep.py: поворот, ×2, по высоте ниже поля ×0,575, выше ×0,6.
  // Сетка по канавкам (ряды 1–4 по 0,157; задние ряды модели чуть уже — на своей половине не видны).
  // wobble — щупальца шевелятся (шейдер wobbleShader): плоть за краем подставки и высокие части на углах
  // 09.12 вечером автор: доски делаем через Meshy → перегенерировано Meshy v7 (3600 кр., 01a25b1a-fc20-7b5e-817a-8155b54c4a2c):
  // board_prep.py -0.1415 0.924 0.6 meshy (низ −1,254, гребень рамки 0,3), tile_fix.py — e1/f1 были перепутаны. Tripo-версия —
  // meshy/board/tripo_old/. wobble выключен: на Tripo шевелилось не то (автор), маску переделать завтра под эту модель.
  chthon: { path: 'boards/chthon', X0: -0.568, CW: 0.1416, Y0: -0.58, RH: 0.1465, ZS: -0.1415, ZD: 0,
    lights: [[0.8, 0.75, 0xd23cff, 8], [-0.8, 0.75, 0xff3cc8, 5], [-0.8, -0.75, 0xff3cc8, 5], [0.8, -0.75, 0xc040ff, 5]],
    rim: 0xff4fd8, fog: 0x10060f, flies: 0xff6be6, own: 'south', wobble: false },
  // доска Ангелов (Tripo H3.1 по арту art/boards/angels_concept_v5.png, 09.12.2026): белый мрамор и лазурит, золото, облака,
  // храм сзади слева, крылья с солнцем сзади справа, арфа и жаровня спереди. tools/board_prep.py -0.186 0.683 0.8 (низ −1,25 клетки),
  // затем tools/tile_fix.py — Tripo перепутал цвет 8 клеток, перекрашены копиями правильных. Задние ряды модели чуть уже.
  // 09.12 перегенерировано Meshy v7 (3600 кр., 01a25b1b-00be-77ba-a949-63f0066f658b): сетка ровная, все клетки верные (tile_fix — без правок);
  // board_prep.py -0.1978 0.94 0.8 meshy (низ −1,254). Tripo-версия — meshy/board/tripo_old/.
  angels: { path: 'boards/angels', X0: -0.631, CW: 0.1577, Y0: -0.631, RH: 0.1594, ZS: -0.1978, ZD: 0,
    lights: [[-0.8, 0.8, 0xffe7a3, 6], [0.8, 0.8, 0xfff1c0, 7], [-0.85, -0.85, 0xffd27a, 5], [0.85, -0.8, 0xbfe3ff, 4]],
    rim: 0xfff0c8, fog: 0x161a2a, flies: 0xfff4c2, own: 'south' },
  // доска Рыболюдей (Meshy v7, 3600 кр., 01a25e5e-be83-794b-86e3-5d8623c035bd, по арту art/boards/fishfolk_concept_v8.png, 10.12.2026):
  // бирюзовый камень и жемчуг, риф по краям, храм сзади слева, устрица сзади справа, щупальца справа, фонарь удильщика, плавник акулы.
  // v9 (10.12.2026, автор: «перегенерировать, каждое исправление делает хуже»): арт art/boards/fishfolk_concept_v9.png (устрица за углом
  // рамки на камнях), Meshy v7 качество high (4200 кр., 01a25fb0-3d22-74aa-bf49-007c4136c93a). board_prep 0 1 1 meshy, clear_cells cells=a8
  // (основание храма), tile_fix force=a8 noauto, tex_upscale 4096. Прошлая версия — meshy/board/fishfolk_board_meshy_v8.glb, meshy/oyster_backup/.
  fishfolk: { path: 'boards/fishfolk', X0: -0.6263, CW: 0.1342, Y0: -0.4977, RH: 0.1366, ZS: -0.1442, ZD: 0,
    lights: [[0.75, 0.8, 0xdff6ff, 7], [-0.8, 0.8, 0x5eead4, 5], [-0.8, -0.8, 0x7dd3fc, 6], [0.8, -0.8, 0xff9fb0, 4]],
    rim: 0x7fe9ff, fog: 0x061420, flies: 0xbff6ff, own: 'south' },
  // доска Галларцев (Meshy v7, 3600 кр., 01a25e95-9fce-70dd-8e13-8044bad4fb88, по арту art/boards/gallars_concept_v4.png, 10.12.2026):
  // зимняя планета — стальная обшивка с фиолетовыми огнями, снег и иней на клетках, ёлки, капсула, кольцо телепорта, хомяк, излучатель.
  // board_prep.py -0.1137 0.821 1 meshy (низ −1,254); clear_cells.py cells=a1,h1,a8 — ледяные кристаллы и люк капсулы убраны;
  // tile_fix.py force=a1,h1,a8 noauto (снег на клетках сбивает поиск по яркости).
  gallars: { path: 'boards/gallars', X0: -0.479, CW: 0.1327, Y0: -0.363, RH: 0.129, ZS: -0.1137, ZD: 0,
    lights: [[0.8, 0.8, 0xb47cff, 8], [-0.8, 0.8, 0xc4d8ff, 5], [-0.8, -0.8, 0xa5b4fc, 5], [0.8, -0.8, 0xc084fc, 6]],
    rim: 0xc7d2fe, fog: 0x0c0a18, flies: 0xeef2ff, own: 'south' },
  // доска Дварфов (Meshy v7, 3600 кр., 01a25eb5-3497-72f8-b717-145f7e9cbd6b, по арту art/boards/dwarves_concept_v2.png, 10.12.2026):
  // гора над рекой лавы, каменная голова короля, паровая кузница, рельсы с вагонеткой, наковальня, бочки. board_prep.py -0.1748 0.605 0.85
  // meshy (лава глубоко — низ −2,07 → −1,254); clear_cells.py cells=a8,a1 (голова отодвинута с a8), tile_fix force=a8.
  // puzzle — КРИПТЕКС (js/gl/puzzles.js): на передней рунной полосе у правого угла.
  dwarves: { path: 'boards/dwarves', X0: -0.596, CW: 0.14475, Y0: -0.579, RH: 0.1555, ZS: -0.1748, ZD: 0,
    lights: [[0.75, 0.75, 0xff8a2a, 8], [-0.75, 0.8, 0xffb347, 6], [-0.85, -0.85, 0xff6a1a, 6], [0.85, -0.85, 0xffa040, 5]],
    rim: 0xffb070, fog: 0x140a06, flies: 0xffa64d, own: 'south',
    puzzle: { kind: 'cryptex', x: 2.6, z: 4.6, ry: 0 } },
  // доска Людей (Meshy v7, 3600 кр., 01a25ec2-3ab0-782c-8c3a-1e9726d59e3a, по арту art/boards/humans_concept_v1.png, 10.12.2026):
  // королевская крепость — белый мрамор и синий гранит, стена со рвом и подъёмным мостом, башня, статуя рыцаря, трон, алтарь, корона.
  // board_prep.py -0.1427 0.665 0.85 meshy (низ −1,886 → −1,254). Клетки без ошибок. Раньше Люди играли на общей каменной.
  humans: { path: 'boards/humans', X0: -0.596, CW: 0.149, Y0: -0.564, RH: 0.147, ZS: -0.1427, ZD: 0,
    lights: [[-0.8, 0.8, 0xffd59a, 6], [0.8, 0.8, 0xfff0d0, 5], [-0.85, -0.85, 0xffb347, 6], [0.85, -0.85, 0xffcf70, 5]],
    rim: 0xbcd4ff, fog: 0x0b0f1a, flies: 0xffe3a3, own: 'south' },
};
// своя доска есть у Демонов, Нежити, Орков, Эльфов, Хтони, Ангелов, Рыболюдей, Галларцев, Дварфов и Людей; все остальные фракции играют на общей каменной
const FACTION_BOARD = { demons: 'demons', undead: 'swamp', orcs: 'orcs', elves: 'elves', chthon: 'chthon', angels: 'angels', fishfolk: 'fishfolk', gallars: 'gallars', dwarves: 'dwarves', humans: 'humans' };
const DEFAULT_BOARD = 'stone';
for (const b of Object.values(BOARDS)) { b.CX = b.X0 + 4 * b.CW; b.CY = b.Y0 + 4 * b.RH; }
/* Игровое поле общее для обеих половин: клетка 1×1, центр доски в (0,0); ряды 1–4 (белые) — z > 0, ряды 5–8 — z < 0.
   Каждая диорама масштабируется так, чтобы её клетки совпали с этой сеткой, и обрезается по середине доски. */
const CELL_W = 1, CELL_H = 1;
let halves = [null, null];          // ключи досок: [половина белых, половина чёрных]
// захваченные клетки: 'x,y' → ключ доски, в дизайн которой клетка перекрашена (фигура чужой фракции встала на неё)
const conv = new Map();
const TILE_TOP = 0.004;            // верх плитки-«заплатки» захваченной клетки
// высота клетки: на демонической половине тёмные плитки утоплены
const cellY = (gx, gy) => {
  if (!Number.isInteger(gx) || !Number.isInteger(gy)) return 0;
  if (conv.has(gx + ',' + gy)) return TILE_TOP;
  if ((gx + gy) % 2 !== 0) return 0;
  const b = BOARDS[halves[gy < 4 ? 0 : 1] || DEFAULT_BOARD];
  return b.ZD / b.RH;
};
const cellPos = (gx, gy) => new THREE.Vector3(gx + 0.5 - 4, cellY(gx, gy), -(gy + 0.5 - 4));
function worldToCell(p) {
  const gx = Math.floor(p.x + 4), gy = Math.floor(-p.z + 4);
  const r = FC.Glitch && FC.Glitch.pickRing ? 1 : 0;             // dev-фракция: кольцо клеток вокруг доски
  return gx >= -r && gx < 8 + r && gy >= -r && gy < 8 + r ? [gx, gy] : null;
}
// точка диорамы (координаты Blender x, y) → мир
const boardToWorld = (b, bx, by, h = 0) => new THREE.Vector3((bx - b.CX) / b.CW, h, -(by - b.CY) / b.RH);

/* ---------- модели фигур ---------- */
const MODEL_FOR = {
  skeleton: 'undead/skeleton', skeleton_mage: 'undead/skeleton', skeleton_warrior: 'undead/skeleton',
  lich: 'undead/lich', phylactery: 'undead/phylactery', graveyard: 'undead/graveyard',
  soul_eater: 'undead/soul_eater', death_knight: 'undead/death_knight',
  imp: 'demons/imp', demon_king: 'demons/demon_king', summoner: 'demons/summoner', devourer: 'demons/devourer', obelisk: 'demons/obelisk', guard: 'demons/guard', satyr: 'demons/satyr',
};
const UP_PAWN = new Set(['hop_goblin']);   // во что превращается пешка на краю, если это по-прежнему класс «пешка»
const MODEL_H = { satyr: 1.45 };   // своя высота модели (Сатир по правилам пешка, но это превращённый Имп — крупнее)
const HEIGHT = { pawn: 1.15, pawn_up: 1.3, knight: 1.4, bishop: 1.4, rook: 1.45, queen: 1.7, king: 1.75 };
// общий набор моделей (models/std, Meshy) — для фигур без своей модели; одинаков для всех фракций, у чёрных затемнён
const STD_SHAPES = ['pawn', 'pawn_up', 'knight', 'bishop', 'rook', 'queen', 'king'];
const STD_YAW = { knight: 0.47 };                 // конь (Meshy, 10.12.2026) — голова к сопернику с лёгким разворотом, как у прежнего
const STD_TINT = [0xffffff, 0x4a4d57];            // белые — как есть, чёрные — тёмный камень
const OWNER_COLOR = [0xefe8d8, 0x1d2029];

let renderer, scene, camera, controls, clock, raycaster, pointer;
let boardGroup, piecesGroup, hlGroup, fxGroup, pickPlane, hoverMark;
let rimLight, boardLights, ground, labelGroup;
const models = {};                 // путь → { scene, size }
const pieces = new Map();          // id фигуры → { obj, x, y, type, owner, stat }
const anims = [];                  // активные анимации
let ready = false, pendingModel = null, lastTurn = null, lastGame = null;

/* ---------- старт ---------- */
function init() {
  const host = document.getElementById('glhost');
  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, MOBILE ? 1.5 : 2));   // телефон: меньше пикселей — плавнее и холоднее
  MAX_ANISO = Math.min(16, renderer.capabilities.getMaxAnisotropy());
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.localClippingEnabled = true;          // доска из двух половин разных фракций
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.45;
  host.appendChild(renderer.domElement);

  scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0a0c12);
  scene.fog = new THREE.FogExp2(0x0a0c12, 0.028);

  camera = new THREE.PerspectiveCamera(38, 1, 0.1, 200);
  controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.enablePan = false;
  controls.minDistance = 6; controls.maxDistance = 24; controls.maxPolarAngle = 1.42;
  controls.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: null };
  controls.touches = { ONE: THREE.TOUCH.ROTATE, TWO: THREE.TOUCH.DOLLY_ROTATE };   // палец — вращать, щипок — масштаб

  // свет: лунный направленный + небо/земля + тёплые свечи на диораме
  scene.add(new THREE.HemisphereLight(0x8193c4, 0x1b140c, 1.5));
  const moon = new THREE.DirectionalLight(0xd2e0ff, 3.0);
  moon.position.set(6, 13, 9); moon.castShadow = true;
  moon.shadow.mapSize.setScalar(MOBILE ? 1024 : 2048);
  Object.assign(moon.shadow.camera, { left: -8, right: 8, top: 8, bottom: -8, near: 1, far: 40 });
  moon.shadow.bias = -0.0004;
  scene.add(moon);
  rimLight = new THREE.DirectionalLight(0x7cff9a, 0.6); rimLight.position.set(-8, 5, -9); scene.add(rimLight);
  boardLights = new THREE.Group(); scene.add(boardLights);       // свечи / лава — у каждой доски свои

  boardGroup = new THREE.Group(); piecesGroup = new THREE.Group(); hlGroup = new THREE.Group(); fxGroup = new THREE.Group();
  scene.add(boardGroup, piecesGroup, hlGroup, fxGroup);

  // земля под диорамой и невидимая плоскость для кликов
  ground = new THREE.Mesh(new THREE.CircleGeometry(40, 48), new THREE.MeshStandardMaterial({ color: 0x0d1210, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; ground.position.y = -1.05; ground.receiveShadow = true; scene.add(ground);
  pickPlane = new THREE.Mesh(new THREE.PlaneGeometry(40, 40), new THREE.MeshBasicMaterial({ visible: false }));
  pickPlane.rotation.x = -Math.PI / 2; scene.add(pickPlane);
  hoverMark = cellFrame(0xffffff, 0.35); hoverMark.visible = false; scene.add(hoverMark);

  addFireflies();
  addLabels();
  raycaster = new THREE.Raycaster(); pointer = new THREE.Vector2();
  clock = new THREE.Clock();
  bindInput();
  bindCameraUI();
  new ResizeObserver(resize).observe(host); resize();
  setView(true);
  renderer.setAnimationLoop(tick);
  if (document.body.classList.contains('v2d')) setActive(false);   // игрок выбрал 2D-доску — 3D не рисуем
  loadAssets();
}

function resize() {
  const host = renderer.domElement.parentElement;
  const w = host.clientWidth, h = host.clientHeight;
  renderer.setSize(w, h, false); camera.aspect = w / h;
  camera.fov = camera.aspect > 1.4 ? 38 + Math.min(6, (camera.aspect - 1.4) * 12) : 38;   // широкий низкий экран (телефон) — шире угол, чтобы доска влезла по высоте
  camera.updateProjectionMatrix();
}

/* ---------- загрузка моделей ---------- */
let loadProg = () => '';
function loadAssets() {
  loadCoinFaces();
  const status = document.getElementById('glstatus');
  const loader = new GLTFLoader();
  const paths = [...Object.values(BOARDS).map(b => b.path), ...new Set(Object.values(MODEL_FOR)), ...STD_SHAPES.map(s => 'std/' + s), ...COIN_3D.map(f => 'coins/' + f)];
  let done = 0;
  loadProg = () => `${done}/${paths.length}`;
  const one = p => new Promise(res => loader.load(`models/${p}.glb`, g => {
    const root = g.scene;
    root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
    const box = new THREE.Box3().setFromObject(root), size = box.getSize(new THREE.Vector3());
    models[p] = { scene: root, size, min: box.min.clone() };
    status.textContent = `Загрузка 3D-моделей… ${++done}/${paths.length}`;
    res(true);
  }, undefined, () => { status.textContent = `Не удалось загрузить models/${p}.glb`; res(false); }));
  Promise.all(paths.map(one)).then(() => {
    switchBoard(pendingModel ? boardFor(pendingModel.game) : [DEFAULT_BOARD, DEFAULT_BOARD], true);
    ready = true;
    status.classList.add('hidden');
    if (location.protocol === 'file:') {
      status.classList.remove('hidden');
      status.textContent = 'Для 3D-моделей откройте игру через FractionChess.exe (или serve.ps1) — браузер не загружает модели с file://';
    }
    if (pendingModel) render(pendingModel);
  });
}
// доска партии: каждая половина — доска фракции, которая на ней стоит (белые — ряды 1–4, чёрные — 5–8)
function boardFor(G) {
  const f = G && G.players ? G.players.map(p => p.faction) : [];
  const pick = FC.Skins && FC.Skins.board(), mine = mySides();      // скин доски (Профиль → Скины) — на половинах своих сторон
  return [0, 1].map(i => (pick && pick !== 'auto' && BOARDS[pick] && mine.includes(i)) ? pick : FACTION_BOARD[f[i]] || DEFAULT_BOARD);
}
// стороны, за которые играет человек на этом устройстве: по сети — своя; иначе — все, кем не управляет компьютер
function mySides() {
  const U = FC.UI; if (!U) return [];
  if (U.netSide != null) return [U.netSide];
  const ai = U.ai || [false, false];
  return [0, 1].filter(s => !ai[s]);
}
// какой скин сейчас у фигуры: при смене (новая партия, другая сторона у человека) фигура пересоздаётся
function skinKey(p, def) {
  const pal = FC.Skins && def && mySides().includes(p.owner) && FC.Skins.recolor(def.faction);
  return pal ? def.faction + ':' + pal.main + pal.acc : '';
}
// перекраска фигур фракции (Профиль → Скины): основная модель — основной цвет фракции, кристаллы — побочный (светящийся цвет из артов).
// Кристаллы находим по текстуре: насыщенные голубые, бирюзовые и зелёные участки; у моделей со свечением — ещё и светящиеся части.
// Яркость текстуры сохраняется (тени и выступы остаются видны). У Чёрных основной цвет темнее.
function recolorPiece(inst, pal, owner, std) {
  const main = new THREE.Color(pal.main), acc = new THREE.Color(pal.acc);
  if (owner === 1) main.multiplyScalar(0.55);
  inst.traverse(o => {
    if (!o.isMesh) return;
    for (const m of [].concat(o.material)) {
      if (m.color) m.color.set(0xffffff);
      if ('metalness' in m) m.metalness = Math.min(m.metalness, 0.2);
      if ('envMapIntensity' in m) m.envMapIntensity = 0.5;
      if (m.emissive && m.emissiveMap) m.emissive.copy(acc);          // светящиеся части своих моделей — побочным цветом
      m.userData.recolor = { main, acc, detect: std ? 1 : 0 };   // у своих моделей фракций кристаллы — только светящиеся части
      m.onBeforeCompile = recolorShader;
      m.customProgramCacheKey = () => 'fcRecolor';
      m.needsUpdate = true;
    }
  });
}
// кристаллы стандартных фигур чёрных — красные: бирюзовые (насыщенные, синий/зелёный > красного) пиксели текстуры → красные со свечением
const RED_CRYS = new THREE.Color(0xff2b2b);
function redCrystalShader(sh) {
  sh.uniforms.uCrys = { value: RED_CRYS };
  sh.fragmentShader = 'uniform vec3 uCrys;\nfloat gCrys = 0.0;\n' + sh.fragmentShader
    .replace('#include <map_fragment>', `#include <map_fragment>
      {
        vec3 c = diffuseColor.rgb;
        float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b));
        float sat = mx > 0.001 ? (mx - mn) / mx : 0.0;
        float lum = dot(c, vec3(0.299, 0.587, 0.114));
        gCrys = smoothstep(0.22, 0.42, sat) * step(c.r * 1.05, max(c.g, c.b));
        diffuseColor.rgb = mix(c, uCrys * (0.35 + 2.4 * lum), gCrys);
      }`)
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += uCrys * gCrys * 0.55;');
}
function recolorShader(sh) {
  const rc = this.userData.recolor || { main: new THREE.Color(1, 1, 1), acc: new THREE.Color(1, 1, 1) };
  sh.uniforms.uMain = { value: rc.main }; sh.uniforms.uAcc = { value: rc.acc }; sh.uniforms.uDetect = { value: rc.detect == null ? 1 : rc.detect };
  sh.fragmentShader = 'uniform vec3 uMain;\nuniform vec3 uAcc;\nuniform float uDetect;\nfloat gCrys = 0.0;\n' + sh.fragmentShader
    .replace('#include <map_fragment>', `#include <map_fragment>
      {
        vec3 c = diffuseColor.rgb;
        float mx = max(c.r, max(c.g, c.b)), mn = min(c.r, min(c.g, c.b));
        float sat = mx > 0.001 ? (mx - mn) / mx : 0.0;
        float lum = dot(c, vec3(0.299, 0.587, 0.114));
        gCrys = uDetect * smoothstep(0.22, 0.42, sat) * step(c.r * 1.05, max(c.g, c.b));
        vec3 body = uMain * (0.45 + 1.25 * lum);
        vec3 crys = uAcc * (0.55 + 0.9 * lum);
        diffuseColor.rgb = mix(body, crys, gCrys);
      }`)
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += uAcc * gCrys * 0.45;');
}
/* ---------- подставка и наружный контур новых досок (решение автора 09.12.2026: старые доски не трогаем,
   новые подгоняем под старые) ----------
   У старых досок (каменная, адская, болото) основание примерно ±5,3–5,5 клетки и глубиной 1,1–1,25 клетки.
   Новые модели (Meshy) бывают тоньше и меньше — у них в BOARDS есть base: под половиной этой доски ставится
   подставка тех же размеров и с окантовкой в стиле фракции, а сама диорама обрезается по контуру подставки.
   base: { hx, hz — половина ширины и длины в клетках; top, bottom — верх и низ подставки, rim — верх окантовки (в клетках;
   у старых досок верх рамки около 0,2); body, trim — цвета } */
function basePlanes(B) {
  return [[1, 0, B.hx], [-1, 0, B.hx], [0, 1, B.hz], [0, -1, B.hz]].map(([x, z, h]) => new THREE.Plane(new THREE.Vector3(-x, 0, -z), h));
}
function pedestal(B, plane) {
  const g = new THREE.Group(), h = B.top - B.bottom, clip = plane ? [plane] : null;
  const body = new THREE.MeshStandardMaterial({ color: B.body, roughness: 0.95, metalness: 0, clippingPlanes: clip });
  const trim = new THREE.MeshStandardMaterial({ color: B.trim, roughness: 0.8, metalness: 0.05, clippingPlanes: clip });
  const box = (w, hh, d, m, y) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, hh, d), m); o.position.y = y; o.receiveShadow = true; g.add(o); };
  box(2 * B.hx, h, 2 * B.hz, body, B.bottom + h / 2);                         // основание
  box(2 * B.hx + 0.3, 0.2, 2 * B.hz + 0.3, body, B.bottom + 0.1);             // выступ внизу
  box(2 * B.hx + 0.06, 0.1, 2 * B.hz + 0.06, trim, B.bottom + 0.28);          // полоса по низу
  // окантовка по верхнему краю — наружный контур
  const W = 0.24, Hh = (B.rim != null ? B.rim : B.top + 0.14) - B.top, y = B.top + Hh / 2;   // rim — высота верха окантовки, как у рамок старых досок
  for (const s of [-1, 1]) {
    const a = new THREE.Mesh(new THREE.BoxGeometry(2 * B.hx + 0.04, Hh, W), trim); a.position.set(0, y, s * (B.hz - W / 2 + 0.02)); g.add(a);
    const b = new THREE.Mesh(new THREE.BoxGeometry(W, Hh, 2 * B.hz + 0.04), trim); b.position.set(s * (B.hx - W / 2 + 0.02), y, 0); g.add(b);
  }
  return g;
}
/* ---------- шевеление щупалец доски (b.wobble) ----------
   Модель неподвижная (Tripo), двигаем вершины в шейдере. Щупальца находим по цвету текстуры — розово-бордовая плоть
   (у кости клинков, гребней и рамки зелёного в цвете больше: g/r около 0,7, у плоти 0,45–0,5) — и по месту: плоть за краем
   подставки (дальше ≈5,5 клетки от центра поля) или высоко над рамкой на углах (там щупальца с пастями и разлом).
   Подставку и глаза на рамке не трогаем: по цвету они как плоть, но стоят ближе к полю и ниже. Соседние вершины сдвигаются
   почти одинаково (медленная волна по координатам), поэтому сетка модели не рвётся. */
const boardTime = { value: 0 };
function wobbleShader(b) {
  const S = (b.CW + b.RH) / 2;
  return sh => {
    sh.uniforms.uTime = boardTime;
    sh.vertexShader = `uniform float uTime;
#ifdef USE_MAP
uniform sampler2D map;
#endif
` + sh.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
    {
      float w = 0.0;
      #ifdef USE_MAP
        vec3 c = texture2D(map, MAP_UV).rgb;
        float flesh = (1.0 - smoothstep(0.52, 0.62, c.g / max(c.r, 0.02))) * step(0.1, c.r);
        // координаты Blender: x = position.x, y = −position.z, высота = position.y
        float dx = abs(position.x - ${b.CX.toFixed(4)}) / ${b.CW.toFixed(4)}, dy = abs(-position.z - ${b.CY.toFixed(4)}) / ${b.RH.toFixed(4)};
        float hc = (position.y - ${b.ZS.toFixed(4)}) / ${S.toFixed(4)};
        float outer = smoothstep(5.5, 6.0, max(dx, dy));
        float cornerHigh = step(3.6, min(dx, dy)) * smoothstep(0.35, 0.75, hc);
        w = flesh * max(outer, cornerHigh);
      #endif
      if (w > 0.0) {
        float ph = (position.x - position.z) * 7.0 + position.y * 9.0;
        float a = w * ${(S * 0.22).toFixed(4)} * (0.6 + 0.4 * clamp(hc, 0.0, 2.5));
        transformed.x += sin(uTime * 1.1 + ph) * a;
        transformed.z += cos(uTime * 0.85 + ph * 1.3) * a;
        transformed.y += sin(uTime * 1.5 + ph * 0.7) * a * 0.45;
      }
    }`);
  };
}
/* ---------- подсветка предметов доски (головоломки, js/gl/puzzles.js) ----------
   HI_N «пятен»: центр в мире, радиус, цвет, яркость. В шейдере досок поверхность модели внутри пятна светится этим цветом
   (с сохранением рисунка текстуры) — светится сам предмет доски, без добавленных объектов. */
const HI_N = 12;
const HI = { p: { value: Array.from({ length: HI_N }, () => new THREE.Vector4(0, -99, 0, 0.001)) },
  c: { value: Array.from({ length: HI_N }, () => new THREE.Vector4(0, 0, 0, 0)) } };
let hiNext = 0;
const hiApi = {
  alloc: () => (hiNext < HI_N ? hiNext++ : HI_N - 1),
  free: i => { HI.c.value[i].w = 0; },
  set: (i, pos, r, col, k) => { HI.p.value[i].set(pos.x, pos.y, pos.z, r); HI.c.value[i].set(col.r, col.g, col.b, k); },
};
function hiReset() { hiNext = 0; HI.c.value.forEach(v => v.set(0, 0, 0, 0)); HI.p.value.forEach(v => v.set(0, -99, 0, 0.001)); }
function hiliteShader(sh) {
  sh.uniforms.uHiP = HI.p; sh.uniforms.uHiC = HI.c;
  sh.vertexShader = 'varying vec3 vHiW;\n' + sh.vertexShader.replace('#include <worldpos_vertex>',
    '#include <worldpos_vertex>\n  vHiW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
  sh.fragmentShader = `uniform vec4 uHiP[${HI_N}];\nuniform vec4 uHiC[${HI_N}];\nvarying vec3 vHiW;\n` + sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
    for (int i = 0; i < ${HI_N}; i++) {
      if (uHiC[i].w <= 0.0) continue;
      float k = 1.0 - smoothstep(uHiP[i].w * 0.35, uHiP[i].w, distance(vHiW, uHiP[i].xyz));
      totalEmissiveRadiance += uHiC[i].rgb * uHiC[i].w * k * (0.35 + diffuseColor.rgb);
    }`);
}
// своя копия диорамы со своими материалами (у двух половин разные плоскости обрезки)
const dioramaCache = {};
function diorama(key, side) {
  const id = key + ':' + side;
  if (dioramaCache[id]) return dioramaCache[id];
  const m = models[BOARDS[key].path]; if (!m) return null;
  const d = m.scene.clone(true);
  const b = BOARDS[key];
  d.traverse(o => {
    if (!o.isMesh) return;
    o.castShadow = false; o.material = o.material.clone();
    // текстуры диорамы — максимальная анизотропная фильтрация: клетки под углом и вдали не размываются и не мерцают
    for (const k of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap', 'aoMap'])
      if (o.material[k] && o.material[k].anisotropy !== MAX_ANISO) { o.material[k].anisotropy = MAX_ANISO; o.material[k].needsUpdate = true; }
    // подсветка предметов головоломок (пятна HI) + шевеление щупалец (b.wobble)
    const wob = b.wobble ? wobbleShader(b) : null;
    o.material.onBeforeCompile = sh => { if (wob) wob(sh); hiliteShader(sh); };
    o.material.customProgramCacheKey = () => 'fcBoard:' + (wob ? key : '');
  });
  return dioramaCache[id] = d;
}
function switchBoard(keys, force) {
  if (!force && keys[0] === halves[0] && keys[1] === halves[1]) return;
  halves = keys.slice();
  clearConv(); convGame = null;
  for (const k in tileTex) { tileTex[k].dispose(); delete tileTex[k]; }
  for (const pz of puzzles) pz.dispose();
  puzzles = []; hiReset();
  boardGroup.clear();
  // фигуры стоят по старой высоте клеток — снимаем, render() расставит заново
  piecesGroup.clear(); pieces.clear();
  const same = keys[0] === keys[1];
  let groundY = -1.05, any = false;
  boardLights.clear();
  clearFloaters();
  keys.forEach((key, side) => {
    if (same && side === 1) return;                       // одна и та же доска — целиком, без шва
    const b = BOARDS[key], d = diorama(key, side), m = models[b.path];
    if (!d) return;
    any = true;
    if (b.floaters) addFloaters(same ? -1 : side);
    d.scale.set(1 / b.CW, 1 / ((b.CW + b.RH) / 2), 1 / b.RH);
    d.position.set(-b.CX / b.CW, -b.ZS / ((b.CW + b.RH) / 2), b.CY / b.RH);
    // белым — ближняя половина своей доски (ряды 1–4 диорамы), чёрным — дальняя (ряды 5–8), без разворота:
    // так видны обе стороны каждой доски (автор 10.12.2026). Раньше фракции всегда доставалась одна «своя» половина (b.own).
    const flip = false;
    const pivot = new THREE.Group(); pivot.add(d);
    pivot.rotation.y = flip ? Math.PI : 0;
    const plane = same ? null : new THREE.Plane(new THREE.Vector3(0, 0, side ? -1 : 1), 0);
    // у новых досок (b.base) — своя подставка размером со старые и обрезка по её контуру
    const planes = (b.base ? basePlanes(b.base) : []).concat(plane ? [plane] : []);
    d.traverse(o => { if (o.isMesh) o.material.clippingPlanes = planes.length ? planes : null; });
    if (b.base) { boardGroup.add(pedestal(b.base, plane)); groundY = Math.min(groundY, b.base.bottom - 0.02); }
    boardGroup.add(pivot);
    groundY = Math.min(groundY, (m.min.y - b.ZS) / ((b.CW + b.RH) / 2) - 0.02);
    // свет этой доски — только тот, что стоит на её «своей» половине
    // пасхалки: у каждой половины доски — своя (js/gl/puzzles.js HOTSPOT_FOR); целая доска — обе
    const H = HOTSPOT_FOR[key] || {};
    for (const [half, hs] of [['south', 0], ['north', 1]]) {
      if (!same && hs !== side) continue;
      if (half === 'south' && b.puzzle) addPuzzle(b, key, pivot, same, flip);
      if (H[half]) addHotspots(H[half], b, pivot, same, flip, hs);
    }
    for (const [bx, by, col, pow] of b.lights) {
      const p = boardToWorld(b, bx, by, 1.2);
      if (!same && (side === 0 ? p.z < 0 : p.z > 0)) continue;
      if (flip) { p.x = -p.x; p.z = -p.z; }
      const l = new THREE.PointLight(col, pow, 7, 2); l.position.copy(p); boardLights.add(l);
    }
  });
  if (!any) proceduralBoard();
  ground.position.y = groundY;
  // атмосфера — смесь двух досок
  const B0 = BOARDS[keys[0]], B1 = BOARDS[keys[1]];
  const mix = (a, b) => new THREE.Color(a).lerp(new THREE.Color(b), 0.5);
  rimLight.color.copy(mix(B0.rim, B1.rim));
  scene.fog.color.copy(mix(B0.fog, B1.fog)); scene.background.copy(scene.fog.color);
  ground.material.color.copy(mix(keys[0] === 'demons' ? 0x160909 : 0x0d1210, keys[1] === 'demons' ? 0x160909 : 0x0d1210));
  if (fireflies) fireflies.material.color.copy(mix(B0.flies, B1.flies));
  addLabels();
  scene.remove(hoverMark); hoverMark = cellFrame(0xffffff, 0.35); hoverMark.visible = false; scene.add(hoverMark);
}
/* ---------- интерактивные головоломки досок (js/gl/puzzles.js): b.puzzle = { kind, x, z, ry } ----------
   x, z — место в клетках мира для «своей» половины доски (как будто она у белых, z > 0); высоту ставим по поверхности модели
   (луч сверху). На чужой половине (обрезана) не ставим; при развороте доски — разворачиваем и головоломку. */
let puzzles = [];
const _down = new THREE.Vector3(0, -1, 0), _rc = new THREE.Raycaster();
function addPuzzle(b, key, pivot, same, flip) {
  const P = b.puzzle, pz = makePuzzle(P.kind, { key });
  if (!pz) return;
  let x = P.x, z = P.z;
  if (!same && z < 0) return;                                           // точка на обрезанной половине
  if (flip) { x = -x; z = -z; }
  pivot.updateMatrixWorld(true);
  _rc.set(new THREE.Vector3(x, 6, z), _down);
  const h = _rc.intersectObject(pivot, true)[0];
  pz.group.position.set(x, (h ? h.point.y : 0) + 0.24, z);
  pz.group.rotation.y = (P.ry || 0) + (flip ? Math.PI : 0);
  pz.group.scale.setScalar(P.scale || 1);
  boardGroup.add(pz.group); puzzles.push(pz);
}
// головоломка на предметах самой модели доски (js/gl/puzzles.js HOTSPOTS: feats — места предметов в координатах Blender).
// Место → мир — как у света доски (boardToWorld, разворот flip); высота — верх предмета (луч сверху).
function addHotspots(hkey, b, pivot, same, flip, side) {
  const C = HOTSPOTS[hkey];
  if (!C) return;
  pivot.updateMatrixWorld(true);
  const surfaceY = (x, z) => { _rc.set(new THREE.Vector3(x, 6, z), _down); const h = _rc.intersectObject(pivot, true)[0]; return h ? h.point.y : 0; };
  const toWorld = (bx, by) => {
    const p = boardToWorld(b, bx, by, 0);
    if (flip) { p.x = -p.x; p.z = -p.z; }
    p.y = surfaceY(p.x, p.z); return p;
  };
  const cut = box => cutPart(pivot, box);
  const lift = spec => liftPart(pivot, spec);
  const pxScale = () => renderer.domElement.height / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)));   // размер частиц в пикселях
  const pz = makePuzzle('hotspots', { key: hkey, side, shake, hi: hiApi, toWorld, pxScale, cut, lift });
  if (!pz) return;
  // [bx, by, r, h] — h (необязательно): высота точки в мире, если предмет не сверху (струны арфы, голова статуи)
  pz.place(C.feats.map(([bx, by, r, h]) => { const pos = toWorld(bx, by); if (h != null) pos.y = h; return { pos, r: r / b.CW }; }), surfaceY);
  boardGroup.add(pz.group); puzzles.push(pz);
}
/* ---------- «оживление» предметов доски (автор 10.12.2026) ----------
   Куски сетки модели (Meshy — тысячи отдельных кусков; кусок = связная часть индекса) разбираются на «острова»; предмет — острова,
   у которых центр в рамке spec.box = [x0,y0,z0, x1,y1,z1] (мир) и прошли фильтр spec.keep(info). Эти треугольники ВЫРЕЗАЮТСЯ из
   модели (своя копия геометрии у диорамы) и становятся отдельным объектом с осью в spec.pivot (мир) — его можно вращать и двигать.
   Повторный вызов на той же диораме (доска переключилась туда-обратно) берёт уже вырезанное из кэша. */
function meshIslands(o) {
  const g = o.geometry, pos = g.attributes.position, idx = g.index.array, nT = idx.length / 3;
  const par = new Int32Array(pos.count); for (let i = 0; i < par.length; i++) par[i] = i;
  const find = a => { while (par[a] !== a) { par[a] = par[par[a]]; a = par[a]; } return a; };
  for (let t = 0; t < nT; t++) { const a = find(idx[3 * t]), b = find(idx[3 * t + 1]), c = find(idx[3 * t + 2]); par[b] = a; par[find(c)] = a; }
  const isl = new Map(), v = new THREE.Vector3();
  for (let t = 0; t < nT; t++) {
    const r = find(idx[3 * t]); let I = isl.get(r);
    if (!I) { I = { tris: [], c: new THREE.Vector3(), n: 0, box: new THREE.Box3() }; isl.set(r, I); }
    I.tris.push(t);
    for (let j = 0; j < 3; j++) { v.fromBufferAttribute(pos, idx[3 * t + j]).applyMatrix4(o.matrixWorld); I.c.add(v); I.n++; I.box.expandByPoint(v); }
  }
  for (const I of isl.values()) I.c.multiplyScalar(1 / I.n);
  return [...isl.values()];
}
function liftPart(pivot, spec) {
  pivot.updateMatrixWorld(true);
  const B = new THREE.Box3(new THREE.Vector3(...spec.box.slice(0, 3)), new THREE.Vector3(...spec.box.slice(3)));
  const P = new THREE.Vector3(...spec.pivot), grp = new THREE.Group(); grp.position.copy(P);
  pivot.traverse(o => {
    if (!o.isMesh || !o.geometry.attributes.position) return;
    o.userData.lifted = o.userData.lifted || {};
    let part = o.userData.lifted[spec.id];
    if (!part) {
      if (!o.userData.ownGeo) { o.geometry = o.geometry.clone(); o.userData.ownGeo = true; }
      const g = o.geometry; if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]);
      const take = meshIslands(o).filter(I => B.containsPoint(I.c) && (!spec.keep || spec.keep(I)));
      if (!take.length) return;
      const idx = g.index.array, drop = new Uint8Array(idx.length / 3);
      const P2 = [], N = [], U = [], v = new THREE.Vector3(), nm = new THREE.Matrix3().getNormalMatrix(o.matrixWorld);
      const pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv;
      for (const I of take) for (const t of I.tris) {
        drop[t] = 1;
        for (let j = 0; j < 3; j++) {
          const k = idx[3 * t + j];
          v.fromBufferAttribute(pos, k).applyMatrix4(o.matrixWorld).sub(P); P2.push(v.x, v.y, v.z);
          if (nor) { v.fromBufferAttribute(nor, k).applyMatrix3(nm).normalize(); N.push(v.x, v.y, v.z); }
          if (uv) U.push(uv.getX(k), uv.getY(k));
        }
      }
      const keepIdx = []; for (let t = 0; t < drop.length; t++) if (!drop[t]) keepIdx.push(idx[3 * t], idx[3 * t + 1], idx[3 * t + 2]);
      g.setIndex(keepIdx);
      const ng = new THREE.BufferGeometry();
      ng.setAttribute('position', new THREE.Float32BufferAttribute(P2, 3));
      if (N.length) ng.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); else ng.computeVertexNormals();
      if (U.length) ng.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
      part = o.userData.lifted[spec.id] = { geo: ng, mat: o.material, tris: drop.reduce((a, b) => a + b, 0) };
    }
    const m = new THREE.Mesh(part.geo, part.mat); m.castShadow = m.receiveShadow = true; grp.add(m);
  });
  grp.userData.tris = grp.children.reduce((a, m) => a + m.geometry.attributes.position.count / 3, 0);
  boardGroup.add(grp);
  return grp;
}
// кусок модели доски (например, плавник акулы) — отдельным объектом для анимации награды. box — область в мире.
// Результат: группа, у которой основание куска в (0,0,0), длинная сторона вдоль x, верх наклонён к −x; userData.h — высота.
function cutPart(pivot, box) {
  pivot.updateMatrixWorld(true);
  const P = [], N = [], U = [], mats = [];
  const a = new THREE.Vector3(), nm = new THREE.Matrix3(), nv = new THREE.Vector3(), cen = new THREE.Vector3();
  let mat = null;
  pivot.traverse(o => {
    if (!o.isMesh || !o.geometry.attributes.position) return;
    const g = o.geometry, pos = g.attributes.position, nor = g.attributes.normal, uv = g.attributes.uv, idx = g.index;
    nm.getNormalMatrix(o.matrixWorld);
    const n = idx ? idx.count : pos.count, vi = k => idx ? idx.getX(k) : k;
    for (let i = 0; i < n; i += 3) {
      cen.set(0, 0, 0);
      for (let j = 0; j < 3; j++) cen.add(a.fromBufferAttribute(pos, vi(i + j)).applyMatrix4(o.matrixWorld));
      if (!box.containsPoint(cen.multiplyScalar(1 / 3))) continue;
      mat = mat || o.material;
      for (let j = 0; j < 3; j++) {
        const k = vi(i + j);
        a.fromBufferAttribute(pos, k).applyMatrix4(o.matrixWorld); P.push(a.x, a.y, a.z);
        if (nor) { nv.fromBufferAttribute(nor, k).applyMatrix3(nm).normalize(); N.push(nv.x, nv.y, nv.z); }
        if (uv) U.push(uv.getX(k), uv.getY(k));
      }
    }
  });
  if (!P.length) return null;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  if (N.length) g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); else g.computeVertexNormals();
  if (U.length) g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  g.computeBoundingBox();
  const bb = g.boundingBox, c = bb.getCenter(new THREE.Vector3());
  g.translate(-c.x, -bb.min.y, -c.z);
  // длинная сторона — вдоль x
  if (bb.max.z - bb.min.z > bb.max.x - bb.min.x) g.rotateY(Math.PI / 2);
  // кончик (верхняя треть) — назад, к −x
  const pa = g.attributes.position, H = bb.max.y - bb.min.y; let sx = 0, cnt = 0;
  for (let i = 0; i < pa.count; i++) if (pa.getY(i) > H * 0.66) { sx += pa.getX(i); cnt++; }
  if (cnt && sx / cnt > 0) g.rotateY(Math.PI);
  const m = mat.clone(); m.clippingPlanes = null; m.side = THREE.DoubleSide;
  const mesh = new THREE.Mesh(g, m), grp = new THREE.Group(); grp.add(mesh); grp.userData.h = H;
  return grp;
}
// тряска доски (награда головоломки): короткие толчки доски и фигур
function shake(amp) {
  anims.push({ t: 0, dur: 0.8, f: k => {
    const a = amp * (1 - k);
    const dx = (Math.random() - 0.5) * a, dz = (Math.random() - 0.5) * a;
    boardGroup.position.set(dx, 0, dz); piecesGroup.position.set(dx, 0, dz);
  }, end: () => { boardGroup.position.set(0, 0, 0); piecesGroup.position.set(0, 0, 0); } });
}
/* ---------- парящие кристаллы над рамкой каменной доски: медленно вращаются и покачиваются (в модели их нет) ---------- */
let floaters = null;
// точки над рамкой со стороны белых (z > 0); для чёрных — зеркально; [x, высота, z, размер]
const FLOAT_SPOTS = [[-5.3, 1.7, 2.4, 1], [-4.9, 2.7, 0.7, 0.7], [5.25, 1.5, 1.3, 0.9], [4.8, 2.5, 3.4, 0.6], [1.9, 2.9, 5.1, 0.8], [-2.5, 2.1, 5.3, 1.1], [5.5, 1.1, 4.4, 0.5]];
function clearFloaters() {
  if (!floaters) return;
  scene.remove(floaters);
  floaters.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
  floaters = null;
}
function addFloaters(side) {                             // side: 0 — половина белых, 1 — чёрных, -1 — вся доска
  if (!floaters) { floaters = new THREE.Group(); scene.add(floaters); }
  const mat = new THREE.MeshStandardMaterial({ color: 0xa5f3e6, emissive: 0x2dd4bf, emissiveIntensity: 1.3, metalness: 0.1, roughness: 0.18, transparent: true, opacity: 0.92 });
  const sides = side < 0 ? [0, 1] : [side];
  for (const s of sides) FLOAT_SPOTS.forEach(([x, y, z, k], i) => {
    const g = new THREE.Group(), sg = s ? -1 : 1;
    const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.2 * k), mat); c.scale.y = 2.3; c.castShadow = false;
    const glowS = glowSprite(0x5eead4, 1.3 * k); glowS.material.opacity = 0.45;
    g.add(c, glowS); g.position.set(x * sg, y, z * sg);
    g.userData = { y, ph: i * 1.7 + s * 0.9, spin: 0.25 + (i % 3) * 0.12, tilt: 0.25 * ((i % 2) ? 1 : -1) };
    c.rotation.z = g.userData.tilt;
    floaters.add(g);
  });
}
/* ---------- захват клеток: клетка на чужой половине перекрашивается в дизайн доски фракции, которая на неё встала ----------
   Картинку клетки снимаем ортокамерой сверху с настоящей доски этой фракции (без фигур и подсветки), по одной на цвет клетки. */
let tileGroup = null, convGame = null;
const tileTex = {};
function captureTile(key, parity) {
  const id = key + ':' + parity;
  if (tileTex[id]) return tileTex[id];
  const s = halves[0] === key ? 0 : 1, gy = s === 0 ? 1 : 6;
  const gx = (3 + gy) % 2 === parity ? 3 : 4;
  const p = cellPos(gx, gy);
  const cam = new THREE.OrthographicCamera(-0.5, 0.5, 0.5, -0.5, 0.05, 20);
  cam.up.set(0, 0, -1); cam.position.set(p.x, 4, p.z); cam.lookAt(p.x, -1, p.z);
  const hide = [piecesGroup, hlGroup, fxGroup, labelGroup, hoverMark, fireflies, tileGroup].filter(Boolean);
  const vis = hide.map(o => o.visible); hide.forEach(o => { o.visible = false; });
  const pr = renderer.getPixelRatio(), sz = renderer.getSize(new THREE.Vector2()), fog = scene.fog;
  scene.fog = null; renderer.setPixelRatio(1); renderer.setSize(256, 256, false);
  renderer.render(scene, cam);
  const c = document.createElement('canvas'); c.width = c.height = 256;
  c.getContext('2d').drawImage(renderer.domElement, 0, 0, 256, 256);
  renderer.setPixelRatio(pr); renderer.setSize(sz.x, sz.y, false); scene.fog = fog;
  hide.forEach((o, i) => { o.visible = vis[i]; });
  renderer.render(scene, camera);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  return tileTex[id] = tex;
}
const homeBoard = (x, y) => halves[y < 4 ? 0 : 1];
function clearConv() {
  conv.clear();
  if (tileGroup) { tileGroup.traverse(o => { if (o.isMesh) { o.geometry.dispose(); [].concat(o.material).forEach(m => m.dispose()); } }); tileGroup.clear(); }
}
// клетка (x, y) теперь в дизайне доски key; delay — когда фигура до неё дойдёт
function setConv(x, y, key, delay) {
  const k = x + ',' + y;
  const old = tileGroup.children.find(o => o.userData.cell === k);
  if (old) { tileGroup.remove(old); old.geometry.dispose(); [].concat(old.material).forEach(m => m.dispose()); }
  if (key === homeBoard(x, y)) { conv.delete(k); return; }          // вернулась к хозяину половины
  conv.set(k, key);
  const top = new THREE.MeshBasicMaterial({ map: captureTile(key, (x + y) % 2), transparent: true, opacity: 0 });
  const side = new THREE.MeshStandardMaterial({ color: key === 'demons' ? 0x3a0d0a : 0x23261f, roughness: 0.9, transparent: true, opacity: 0 });
  const h = 0.3, mesh = new THREE.Mesh(new THREE.BoxGeometry(1, h, 1), [side, side, top, side, side, side]);
  const p = cellPos(x, y); mesh.position.set(p.x, TILE_TOP - h / 2, p.z);
  mesh.receiveShadow = true; mesh.userData.cell = k;
  tileGroup.add(mesh);
  // плитка проявляется, когда фигура встаёт на клетку
  anims.push({ t: -delay, dur: 0.45, f: q => { const v = Math.max(0, q); top.opacity = side.opacity = v; },
    end: () => { top.transparent = side.transparent = false; top.opacity = side.opacity = 1; top.needsUpdate = side.needsUpdate = true; } });
}
// у каждой фигуры на доске — дизайн доски её фракции под ногами
function updateConv(model, delayFor) {
  if (!tileGroup) { tileGroup = new THREE.Group(); scene.add(tileGroup); }
  if (model.game !== convGame) { clearConv(); convGame = model.game; }
  if (halves[0] === halves[1]) return;                                  // одна доска на всех — нечего перекрашивать
  for (const c of model.cells) {
    if (!c.p || !c.def || c.ghost || c.x < 0 || c.x > 7 || c.y < 0 || c.y > 7) continue;
    const key = FACTION_BOARD[c.def.faction] || DEFAULT_BOARD, k = c.x + ',' + c.y;
    if ((conv.get(k) || homeBoard(c.x, c.y)) !== key) setConv(c.x, c.y, key, delayFor(c));
  }
}
function proceduralBoard() {   // запасной вариант без диорамы
  const g = new THREE.BoxGeometry(CELL_W, 0.2, CELL_H);
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: (x + y) % 2 ? 0x8f7a5c : 0x3b3026, roughness: 0.8 }));
    m.position.copy(cellPos(x, y)); m.position.y = -0.1; m.receiveShadow = true; boardGroup.add(m);
  }
}

/* ---------- фигуры ---------- */
function textSprite(text, color, bg, size = 128, scale = 0.5) {
  const c = document.createElement('canvas'); c.width = c.height = size;
  const g = c.getContext('2d');
  if (bg) { g.fillStyle = bg; g.beginPath(); g.arc(size / 2, size / 2, size / 2 - 4, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `bold ${Math.round(size * (text.length > 2 ? 0.34 : 0.55))}px "Segoe UI Symbol","Segoe UI Emoji",sans-serif`;
  g.fillText(text, size / 2, size / 2 + 4);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false, transparent: true }));
  s.scale.setScalar(scale); s.renderOrder = 5;
  return s;
}
/* значок над фигурой — тот же жетон, что на 2D-доске и 2D-карте (js/icons2d.js): диск цвета фракции, силуэт и ободок
   цветом игрока; силуэт из SVG рисуется на холст, когда картинка загрузится */
const cellName = (x, y) => 'abcdefgh'[x] + (y + 1);
function badgeTexture(p, def, cell) {
  const S = 128, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d'), fc = FC.FACTIONS[def.faction].color;
  const fg = p.owner ? '#f8fafc' : '#111827', ring = p.owner ? '#15171d' : '#f8f5ec';
  if (def.royal || def.royalLook) { g.beginPath(); g.arc(64, 64, 62, 0, Math.PI * 2); g.fillStyle = '#f5c518'; g.fill(); }
  g.beginPath(); g.arc(64, 64, 57, 0, Math.PI * 2); g.fillStyle = ring; g.fill();
  g.beginPath(); g.arc(64, 64, 51, 0, Math.PI * 2); g.fillStyle = fc; g.fill();
  const hl = g.createRadialGradient(48, 42, 4, 64, 64, 52); hl.addColorStop(0, 'rgba(255,255,255,0.35)'); hl.addColorStop(1, 'rgba(0,0,0,0.18)');
  g.fillStyle = hl; g.fill();
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
  const ic = FC.TOKEN_ICON ? FC.TOKEN_ICON(p, def, cell) : { svg: null, glyph: def.glyph || FC.GLYPH[def.cls] };
  if (ic.svg) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="200" height="200">${ic.svg.replace(/currentColor/g, fg).replace(/var\(--fc\)/g, fc)}</svg>`;
    const im = new Image();
    im.onload = () => { g.drawImage(im, 26, 26, 76, 76); tex.needsUpdate = true; };
    im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  } else {
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `bold ${ic.glyph.length > 2 ? 40 : 62}px "Segoe UI Symbol","Segoe UI Emoji",sans-serif`; g.fillText(ic.glyph + '︎', 64, 68);
  }
  return tex;
}
function badgeSprite(p, def, cell) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: badgeTexture(p, def, cell), depthWrite: false, transparent: true }));
  s.scale.setScalar(0.44); s.renderOrder = 5; return s;
}// фигуры стоят прямо на доске, без подставок; у своих моделей фракций (нежить, демоны) чёрные чуть затемнены,
// чтобы стороны различались (раньше их различала подставка цвета игрока)
const OWN_TINT = [0xffffff, 0x8a8e99];
function makePiece(p, def, cell) {
  const root = new THREE.Group();
  let shape = def.shape || def.cls;     // def.shape — свой силуэт фигуры (например, Инженер не похож на пешку)
  // пешка, дошедшая до края доски: усилилась, осталась пешкой или превратилась в свою единственную фигуру (у кого есть выбор — обычная фигура)
  if ((shape === 'pawn' && (p.evolved || UP_PAWN.has(p.type))) || p.fromPawn) shape = 'pawn_up';
  const path = MODEL_FOR[p.type], own = path && models[path], std = !own && models['std/' + shape], m = own || std;
  let top;
  if (m) {
    const inst = m.scene.clone(true);
    if (std) inst.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.color.setHex(STD_TINT[p.owner]); } });
    // у чёрных кристаллы — красные (автор 10.12.2026); скин игрока (recolorPiece ниже) это перекрывает
    if (std && p.owner === 1) inst.traverse(o => { if (o.isMesh) { o.material.onBeforeCompile = redCrystalShader; o.material.customProgramCacheKey = () => 'fcRedCrys'; } });
    else if (p.owner === 1) inst.traverse(o => { if (o.isMesh) { o.material = o.material.clone(); o.material.color.multiply(new THREE.Color(OWN_TINT[1])); } });
    const pal = FC.Skins && mySides().includes(p.owner) && FC.Skins.recolor(def.faction);
    if (pal && std) recolorPiece(inst, pal, p.owner, true);   // свои модели фракций (Нежить, Демоны) — покупные скины, их не перекрашиваем
    const h = (own && MODEL_H[p.type]) || HEIGHT[shape] || 1.4;
    let k = h / m.size.y;
    const wide = Math.max(m.size.x, m.size.z) * k;
    if (wide > 0.92) k *= 0.92 / wide;
    inst.scale.setScalar(k);
    inst.position.y = 0;
    inst.rotation.y = (p.owner === 0 ? Math.PI : 0) + (std ? STD_YAW[shape] || 0 : 0);     // фигуры смотрят на соперника
    root.add(inst); root.userData.body = inst;
    top = m.size.y * k + 0.15;
    {                                   // значок над фигурой (у всех фигур, и у своих моделей Нежити и Демонов)
      const glyph = badgeSprite(p, def, cell);
      glyph.position.y = top + 0.2; root.add(glyph); root.userData.glyph = glyph;
      top += 0.45;
    }
  } else {                              // запасной вариант без моделей: фигуры из кода (stdpieces.js)
    const body = stdPiece(shape, new THREE.MeshStandardMaterial({
      color: OWNER_COLOR[p.owner], roughness: 0.3, metalness: 0.2,
      emissive: new THREE.Color(FC.FACTIONS[def.faction].color), emissiveIntensity: 0.06 }));
    body.position.y = 0;
    body.rotation.y = p.owner === 0 ? Math.PI : 0;     // конь смотрит на соперника, как и модели
    root.add(body); root.userData.body = body;
    top = STD_H[shape] + 0.1;
    const glyph = badgeSprite(p, def, cell);
    glyph.position.y = top + 0.25; root.add(glyph); root.userData.glyph = glyph;
    top += 0.5;
  }
  root.userData.top = top;
  root.userData.pid = p.id;
  root.traverse(o => { o.userData.pid = p.id; });
  return root;
}
function pieceLook(obj, sub, stone) {
  obj.traverse(o => {
    if (!o.material) return;
    if (!o.userData.ownMat) {
      const src = o.material; o.material = src.clone(); o.userData.ownMat = true;
      if (src.onBeforeCompile === recolorShader) { o.material.onBeforeCompile = recolorShader; o.material.customProgramCacheKey = src.customProgramCacheKey; o.material.userData.recolor = src.userData.recolor; }
      o.userData.base = { opacity: o.material.opacity, transparent: o.material.transparent, color: o.material.color ? o.material.color.clone() : null };
    }
    const b = o.userData.base, m = o.material;
    m.transparent = sub || b.transparent; m.opacity = sub ? b.opacity * 0.35 : b.opacity;
    if (m.color && b.color) { m.color.copy(b.color); if (stone) m.color.lerp(new THREE.Color(0x8a8f96), 0.75); }
    m.needsUpdate = true;
  });
}
function statusText(p) {
  return (p.cooldown > 0 ? '⏳' : '') + (p.bloodlust > 0 ? '🩸' : '') + (p.cursedTtl > 0 ? '☠' : '') + (p.stolen ? '🎭' : '') +
    (FC.statusIcons ? FC.statusIcons(p).map(s => s[0]).join('') : '');
}

/* ---------- подсветка ---------- */
const HL_COLOR = { move: 0x22c55e, capture: 0xef4444, ranged: 0xf97316, summon: 0xa855f7, revive: 0x14b8a6,
  convert: 0xc084fc, special: 0x3b82f6, pending: 0xfbbf24, block: 0x6b7280, zone: 0xfb923c };
const matCache = {};
const hlMat = (color, opacity = 0.85) => matCache[color + ':' + opacity] = matCache[color + ':' + opacity] ||
  new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, side: THREE.DoubleSide });
function flat(geo, mat, y = 0.03) { const m = new THREE.Mesh(geo, mat); m.rotation.x = -Math.PI / 2; m.position.y = y; m.renderOrder = 3; return m; }
function cellFrame(color, opacity = 0.9) {
  const g = new THREE.Group(), t = 0.06, w = CELL_W * 0.94, h = CELL_H * 0.94, m = hlMat(color, opacity);
  for (const [sx, sz, px, pz] of [[w, t, 0, h / 2], [w, t, 0, -h / 2], [t, h, w / 2, 0], [t, h, -w / 2, 0]]) {
    const b = flat(new THREE.PlaneGeometry(sx, sz), m, 0.035); b.position.x = px; b.position.z = pz; g.add(b);
  }
  return g;
}
// мигающая подсветка — со своими копиями материалов, чтобы не мигали остальные
function makePulse(g) {
  g.traverse(o => { if (o.material) { o.material = o.material.clone(); o.material.userData.base = o.material.opacity; } });
  g.userData.pulse = true;
  return g;
}
function highlight(c) {
  const g = new THREE.Group(), hl = c.hl, col = HL_COLOR[hl.k] || 0xffffff;
  const op = hl.ghost ? 0.5 : 0.9, m = hlMat(col, op), occ = !!c.p;
  switch (hl.k) {
    case 'move': g.add(flat(new THREE.CircleGeometry(0.24, 32), m), flat(new THREE.RingGeometry(0.3, 0.34, 40), hlMat(col, op * 0.6))); break;
    case 'capture': g.add(flat(new THREE.RingGeometry(0.4, 0.5, 40), m)); break;
    case 'ranged':
      for (let i = 0; i < 8; i++) g.add(flat(new THREE.RingGeometry(0.4, 0.5, 6, 1, i * Math.PI / 4, Math.PI / 6), m));
      if (!occ) g.add(flat(new THREE.CircleGeometry(0.1, 16), m));
      break;
    case 'convert': g.add(flat(new THREE.RingGeometry(0.38, 0.44, 40), m), flat(new THREE.RingGeometry(0.48, 0.52, 40), m)); break;
    case 'special': { const d = flat(new THREE.PlaneGeometry(0.3, 0.3), m); d.rotation.z = Math.PI / 4; g.add(occ ? flat(new THREE.RingGeometry(0.4, 0.5, 4, 1, Math.PI / 4), m) : d); break; }
    case 'summon': case 'revive': g.add(flat(new THREE.PlaneGeometry(CELL_W * 0.6, CELL_H * 0.6), hlMat(col, hl.ghost ? 0.3 : 0.55))); break;
    case 'pending': g.add(cellFrame(col, 1), flat(new THREE.PlaneGeometry(CELL_W * 0.9, CELL_H * 0.9), hlMat(col, 0.25))); break;
    // зона выстрела: прозрачная оранжевая клетка с прицелом — сюда фигура может выстрелить
    case 'zone': {
      g.add(flat(new THREE.PlaneGeometry(CELL_W * 0.86, CELL_H * 0.86), hlMat(col, 0.16)));
      g.add(flat(new THREE.RingGeometry(0.16, 0.2, 28), hlMat(col, 0.55)));
      for (const r of [0, Math.PI / 2]) { const l = flat(new THREE.PlaneGeometry(0.5, 0.025), hlMat(col, 0.45)); l.rotation.z = r; g.add(l); }
      break;
    }
  }
  if (hl.stolen) g.add(flat(new THREE.RingGeometry(0.54, 0.58, 40), hlMat(0xec4899, 0.9)));
  if (hl.ghost || hl.k === 'pending') makePulse(g);
  return g;
}

// стрелка сдвига линии (ТХ'Зсал): плоская, лежит на клетке и смотрит туда, куда сдвинутся фигуры
let arrowGeo = null;
function lineArrow([dx, dy]) {
  if (!arrowGeo) {
    const s = new THREE.Shape();
    s.moveTo(-0.3, -0.07); s.lineTo(0.06, -0.07); s.lineTo(0.06, -0.19); s.lineTo(0.32, 0);
    s.lineTo(0.06, 0.19); s.lineTo(0.06, 0.07); s.lineTo(-0.3, 0.07); s.closePath();
    arrowGeo = new THREE.ShapeGeometry(s);
  }
  // flat() кладёт фигуру на доску: локальная ось Y смотрит в -Z мира, а +y клетки — тоже в -Z
  // рисуется поверх фигур, чтобы стрелку было видно и на занятых клетках
  if (!lineArrow.mat) lineArrow.mat = new THREE.MeshBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.9, depthWrite: false, depthTest: false, side: THREE.DoubleSide });
  const m = flat(arrowGeo.clone(), lineArrow.mat, 0.06);
  m.rotation.z = Math.atan2(dy * CELL_H, dx * CELL_W);
  m.renderOrder = 20;
  return m;
}

// мерцание клеток при выборе сдвига линии (ТХ'Зсал, Ксал'Таргон): медленно и плавно, светло-фиолетовым
// lvl 1 — всё доступное поле (ещё не выбрана клетка), 2 — линии через выбранную клетку, 3 — сама выбранная клетка
function shiftPulse(lvl) {
  const g = new THREE.Group();
  const op = lvl === 1 ? 0.4 : lvl === 2 ? 0.62 : 0.78;
  g.add(flat(new THREE.PlaneGeometry(CELL_W * 0.96, CELL_H * 0.96), hlMat(lvl === 3 ? 0xc4b5fd : 0xa78bfa, op), 0.025));
  if (lvl >= 2) g.add(cellFrame(lvl === 3 ? 0xf5f3ff : 0xd8b4fe, 0.8));
  makePulse(g);
  g.traverse(o => { if (o.material) o.material.userData.slow = true; });
  return g;
}

/* ---------- отрисовка состояния ---------- */
function render(model) {
  if (!ready) { pendingModel = model; return; }
  pendingModel = null;
  switchBoard(boardFor(model.game));          // каждая половина — доска своей фракции
  if (model.game !== convGame) { clearConv(); convGame = model.game; }   // новая партия — захваченных клеток нет
  const seen = new Set();
  let moveInfo = null;     // { fx, fy, tx, ty, dur } — ход фигуры: когда она доберётся до клетки жертвы
  for (const c of model.cells) {
    if (!c.p) continue;
    const p = c.p; seen.add(p.id);
    let e = pieces.get(p.id);
    const skin = skinKey(p, c.def);
    if (e && (e.type !== p.type || e.owner !== p.owner || e.evolved !== !!p.evolved || e.skin !== skin)) { piecesGroup.remove(e.obj); pieces.delete(p.id); e = null; }
    const target = cellPos(c.x, c.y);
    if (!e) {
      const obj = makePiece(p, c.def, cellName(c.x, c.y));
      obj.position.copy(target);
      piecesGroup.add(obj);
      e = { obj, x: c.x, y: c.y, type: p.type, owner: p.owner, evolved: !!p.evolved, skin, stat: '', baseY: target.y };
      pieces.set(p.id, e);
      if (lastTurn !== null) { obj.scale.setScalar(0.01); anims.push({ t: 0, dur: 0.35, f: k => obj.scale.setScalar(Math.max(0.01, easeOut(k))) }); }
    } else if (e.x !== c.x || e.y !== c.y) {
      if (model.mover && model.mover.pid === p.id) moveInfo = animateMove(e, c, target);
      else e.obj.position.copy(target);
      e.x = c.x; e.y = c.y; e.baseY = target.y;
      if (p.type === 'archon' && e.obj.userData.glyph) {   // у Архонта на значке — его клетка
        const m = e.obj.userData.glyph.material; m.map.dispose(); m.map = badgeTexture(p, c.def, cellName(c.x, c.y)); m.needsUpdate = true;
      }
    }
    // статусы и приподнятая выбранная фигура
    const st = statusText(p);
    if (st !== e.stat) {
      if (e.statSprite) e.obj.remove(e.statSprite);
      e.statSprite = st ? textSprite(st, '#fff', 'rgba(0,0,0,0.55)', 128, 0.42) : null;
      if (e.statSprite) { e.statSprite.position.y = e.obj.userData.top + 0.2; e.obj.add(e.statSprite); }
      e.stat = st;
    }
    e.lifted = !!(model.sel && model.sel.x === c.x && model.sel.y === c.y) && !c.sub;
    e.threatened = c.threatened;
    // Рыболюди: подводная фигура — полупрозрачная и утоплена в доску; окаменевшая — серая
    const look = (c.sub ? 's' : '') + (c.ghost ? 'g' : '') + (p.petrified ? 'p' : '');
    if (look !== (e.look || '')) { pieceLook(e.obj, !!c.sub || !!c.ghost, !!p.petrified); e.look = look; }
    e.sub = !!c.sub;
  }
  // захват клеток: под фигурой — дизайн доски её фракции (проявляется, когда ходящая фигура дойдёт)
  updateConv(model, c => moveInfo && c.x === moveInfo.tx && c.y === moveInfo.ty ? moveInfo.dur * 0.85 : 0);
  for (const e of pieces.values()) e.baseY = cellPos(e.x, e.y).y - (e.sub ? 0.55 : 0);
  // выстрел: стрелок достаёт трубу и стреляет; когда снаряд долетит — жертвы разбиваются
  let shotImpact = null, shotDeath = 'shatter';
  if (model.shot) { const se = pieces.get(model.shot.pid); if (se) { const r = fireShot(se, model.shot); shotImpact = r.impact; shotDeath = r.death; } }
  const isShotHit = (x, y) => shotImpact != null && model.shot.hits.some(h => h[0] === x && h[1] === y);
  const boomCells = new Set(model.cells.filter(c => c.boom).map(c => c.x + ',' + c.y));
  // когда событие на клетке (x,y) должно «случиться»: попадание снаряда или приход атакующей фигуры
  const hitDelay = (x, y) => {
    if (shotImpact != null && model.shot.hits.some(h => h[0] === x && h[1] === y)) return shotImpact;
    if (moveInfo) {
      const all = Math.hypot(moveInfo.tx - moveInfo.fx, moveInfo.ty - moveInfo.fy) || 1;
      const part = Math.hypot(x - moveInfo.fx, y - moveInfo.fy);
      return moveInfo.dur * Math.min(1, part / all) * 0.92;
    }
    return 0;
  };
  for (const [id, e] of pieces) if (!seen.has(id)) {
    const obj = e.obj; pieces.delete(id);
    if (boomCells.has(e.x + ',' + e.y)) {                                          // убита
      const d = hitDelay(e.x, e.y), shotHit = isShotHit(e.x, e.y);
      if (shotHit && shotDeath === 'abduct') abductLater(obj, d);                    // НЛО забирает фигуру
      else if (shotHit && shotDeath === 'sink') sinkLater(obj, d);                   // Обелиск: фигура тонет в доске
      else shatterLater(obj, d, shotHit && shotDeath === 'burn');                   // осколки (после молнии — обугленные)
    }
    else anims.push({ obj, t: 0, dur: 0.3, f: k => { obj.scale.setScalar(Math.max(0.01, 1 - k)); obj.position.y = -k * 0.5; }, end: () => piecesGroup.remove(obj) });
  }

  // подсветка клеток (старые геометрии освобождаем)
  hlGroup.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material && o.material.userData.base != null) o.material.dispose(); });
  hlGroup.clear();
  for (const c of model.cells) {
    const pos = cellPos(c.x, c.y);
    const add = o => { o.position.x += pos.x; o.position.y += pos.y; o.position.z += pos.z; hlGroup.add(o); };
    if (c.cursed) add(flat(new THREE.PlaneGeometry(CELL_W * 0.96, CELL_H * 0.96), hlMat(0x6d28d9, 0.35), 0.02));
    // последний ход: «откуда» — тусклая жёлтая клетка, «куда» — ярче и с рамкой
    if (c.last) {
      add(flat(new THREE.PlaneGeometry(CELL_W * 0.96, CELL_H * 0.96), hlMat(0xfacc15, c.last === 'to' ? 0.3 : 0.16), 0.018));
      if (c.last === 'to') add(cellFrame(0xfde047, 0.55));
    }
    if (c.pulse) add(shiftPulse(c.pulse));
    if (c.hl) add(highlight(c));
    if (c.arrow) add(lineArrow(c.arrow));
    if (c.block) { for (const r of [Math.PI / 4, -Math.PI / 4]) { const b = flat(new THREE.PlaneGeometry(0.7, 0.09), hlMat(HL_COLOR.block, 0.9)); b.rotation.z = r; add(b); } }
    if (c.threatened) add(makePulse(flat(new THREE.RingGeometry(0.5, 0.6, 40), hlMat(0xef4444, 0.9), 0.1)));
    if (c.boom && !(shotDeath !== 'shatter' && isShotHit(c.x, c.y))) boom(pos, hitDelay(c.x, c.y));
  }
  if (model.sel) {
    const f = cellFrame(model.sel.mode === 'special' ? 0x22d3ee : 0xfacc15, 1);
    const pos = cellPos(model.sel.x, model.sel.y); f.position.copy(pos); hlGroup.add(f);
  }
  // новая партия — показать поле со своей стороны; смена хода — поворот только в режиме «к игроку»
  if (model.game !== lastGame) { lastGame = model.game; lastTurn = model.turn; rot = 0; startPreset(); setView(); clearScorches(); }
  else if (model.turn !== lastTurn) { lastTurn = model.turn; if (camMode === 'turn') setView(); }
}
function boom(pos, delay = 0) {
  later(delay, () => {
    const r = flat(new THREE.RingGeometry(0.3, 0.42, 40), new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, depthWrite: false, side: THREE.DoubleSide }), 0.06);
    r.position.x = pos.x; r.position.z = pos.z; fxGroup.add(r);
    anims.push({ t: 0, dur: 0.7, f: k => { r.scale.setScalar(0.4 + k * 1.6); r.material.opacity = 1 - k; }, end: () => { fxGroup.remove(r); r.geometry.dispose(); r.material.dispose(); } });
  });
}
const later = (delay, fn) => { if (delay <= 0) fn(); else anims.push({ t: 0, dur: delay, f: () => { }, end: fn }); };

/* ---------- анимации ходов ---------- */
// Перемещение: «скользящие» фигуры едут по доске, прыгуны (конь и все непрямые ходы) перепрыгивают по дуге
function animateMove(e, c, target) {
  const obj = e.obj, from = obj.position.clone(), fx = e.x, fy = e.y;
  const dx = c.x - fx, dy = c.y - fy, cells = Math.max(Math.abs(dx), Math.abs(dy));
  const straight = dx === 0 || dy === 0 || Math.abs(dx) === Math.abs(dy);
  const jump = !straight || c.def.cls === 'knight';
  const dir = new THREE.Vector3().subVectors(target, from).setY(0).normalize();
  let dur;
  if (jump) {
    dur = 0.42 + 0.07 * cells;
    const h = 0.75 + 0.18 * cells;
    anims.push({ obj, t: 0, dur, f: k => {
      const q = easeInOut(k);
      obj.position.lerpVectors(from, target, q); obj.position.y += Math.sin(q * Math.PI) * h;
      // кувырок вперёд в полёте и «приседание» при отрыве и приземлении
      obj.rotation.x = dir.z * Math.sin(q * Math.PI) * 0.35; obj.rotation.z = -dir.x * Math.sin(q * Math.PI) * 0.35;
      const sq = k < 0.12 ? 1 - Math.sin(k / 0.12 * Math.PI) * 0.12 : k > 0.88 ? 1 - Math.sin((k - 0.88) / 0.12 * Math.PI) * 0.12 : 1;
      obj.scale.set(1, sq, 1);
    }, end: () => { obj.rotation.x = obj.rotation.z = 0; obj.scale.set(1, 1, 1); } });
  } else {
    dur = Math.min(1.15, 0.3 + 0.14 * cells);
    anims.push({ obj, t: 0, dur, f: k => {
      const q = easeInOut(k);
      obj.position.lerpVectors(from, target, q);
      obj.position.y += Math.abs(Math.sin(q * Math.PI * Math.max(1, cells))) * 0.05;   // лёгкое покачивание на каждой клетке
      const lean = Math.sin(k * Math.PI) * 0.16;                                         // наклон в сторону движения
      obj.rotation.x = dir.z * lean; obj.rotation.z = -dir.x * lean;
    }, end: () => { obj.rotation.x = obj.rotation.z = 0; } });
  }
  return { fx, fy, tx: c.x, ty: c.y, dur };
}

/* Выстрел: у стрелка появляется большая труба, он целится, стреляет огненным снарядом; взрыв на цели */
let glowTex = null;
function glow() {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.3, 'rgba(255,255,255,0.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
  glowTex = new THREE.CanvasTexture(c); return glowTex;
}
function glowSprite(color, size) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  s.scale.setScalar(size); s.renderOrder = 6; return s;
}
function makeLauncher(color) {
  const g = new THREE.Group(), metal = new THREE.MeshStandardMaterial({ color: 0x6b7385, metalness: 0.7, roughness: 0.3 });
  const fc = new THREE.Color(color);
  const glowMat = new THREE.MeshStandardMaterial({ color: fc, emissive: fc, emissiveIntensity: 1.6 });
  const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.075, 0.68, 18), metal); tube.rotation.x = Math.PI / 2;
  const muzzle = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.024, 8, 24), glowMat); muzzle.position.z = 0.34;
  const back = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.12, 0.12, 18), metal); back.rotation.x = Math.PI / 2; back.position.z = -0.38;
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.087, 0.012, 6, 24), glowMat); band.position.z = 0.05;
  const grip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.14, 0.06), metal); grip.position.set(0, -0.12, -0.05);
  const sight = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.05, 0.12), metal); sight.position.set(0, 0.1, 0.1);
  const band2 = band.clone(); band2.position.z = -0.22;
  g.add(tube, muzzle, back, band, band2, grip, sight);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  const outer = new THREE.Group(); g.scale.setScalar(1.45); outer.add(g);   // большая «базука»
  return outer;
}
/* Выбор анимации выстрела: у Жреца людей — по настройке в меню «Анимации», у остальных — базука.
   Возвращает { impact: когда поражена цель (с), death: 'shatter' | 'burn' | 'abduct' }. */
const animPref = (key, def) => { try { return localStorage.getItem('fc.anim.' + key) || def; } catch (e) { return def; } };
function fireShot(se, shot) {
  if (se.type === 'priest') {
    const mode = animPref('priest', 'prayer');
    if (mode === 'ufo') return priestUfo(se, shot);
    if (mode === 'lightning') return priestLightning(se, shot);
    return priestPrayer(se, shot);
  }
  if (se.type === 'obelisk') return obeliskSink(se, shot);
  if (BOW_SHOOTERS.has(se.type)) return bowShot(se, shot);
  if (LIGHTNING_SHOOTERS[se.type]) return lightningShot(se, shot, LIGHTNING_SHOOTERS[se.type]);
  if (se.type === 'archmage' || se.type === 'elf_queen') return magicShot(se, shot);
  if (se.type === 'skeleton_mage') return necroShot(se, shot);
  if (se.type === 'octopus') return spitShot(se, shot);
  return bazookaShot(se, shot);
}

/* ---------- Демонический обелиск: вытягивается вдвое, под ним и под целью горят красные пентаграммы,
   цель дрожит и тонет в своей пентаграмме, по «воде» расходятся красные круги ---------- */
const T_SINK_SHAKE = 0.75, T_SINK = 1.15, T_OB_HIT = 0.6;
let pentaTex = null;
function pentagramTexture() {
  if (pentaTex) return pentaTex;
  const S = 256, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d'), m = S / 2;
  g.strokeStyle = '#ff2a2a'; g.shadowColor = '#ff0000'; g.shadowBlur = 14; g.lineJoin = 'round';
  const circ = (r, w) => { g.lineWidth = w; g.beginPath(); g.arc(m, m, r, 0, Math.PI * 2); g.stroke(); };
  circ(S * 0.46, 7); circ(S * 0.40, 3);
  g.lineWidth = 6; g.beginPath();                                   // звезда одной линией: через вершину
  for (let i = 0; i <= 5; i++) {
    const a = -Math.PI / 2 + i * (Math.PI * 4 / 5), r = S * 0.40;
    const x = m + Math.cos(a) * r, y = m + Math.sin(a) * r;
    if (i) g.lineTo(x, y); else g.moveTo(x, y);
  }
  g.stroke();
  g.fillStyle = '#ff2a2a';                                          // руны-точки между кругами
  for (let i = 0; i < 15; i++) { const a = i / 15 * Math.PI * 2; g.beginPath(); g.arc(m + Math.cos(a) * S * 0.43, m + Math.sin(a) * S * 0.43, 3, 0, Math.PI * 2); g.fill(); }
  pentaTex = new THREE.CanvasTexture(c); return pentaTex;
}
// пентаграмма на клетке: появляется, медленно вращается и пульсирует; возвращает { mesh, fade(dur) }
function pentagram(pos, size = 1.0) {
  const mat = new THREE.MeshBasicMaterial({ map: pentagramTexture(), transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
  const m = flat(new THREE.PlaneGeometry(CELL_W * size, CELL_W * size), mat, 0.04);
  m.position.x = pos.x; m.position.z = pos.z; m.renderOrder = 5; fxGroup.add(m);
  const glowS = glowSprite(0xff1a1a, CELL_W * 1.2); glowS.position.set(pos.x, 0.08, pos.z); glowS.material.opacity = 0; fxGroup.add(glowS);
  const st = { alive: true, target: 1 };
  const tick = { t: 0, dur: 1e9, f: () => {
    const t = tick.t;                                             // секунды с появления (tick.t копит dt)
    m.rotation.z = t * 0.6;
    const cur = mat.opacity, want = st.target * (0.85 + Math.sin(t * 9) * 0.15);
    mat.opacity = cur + (want - cur) * 0.15;
    glowS.material.opacity = mat.opacity * 0.45;
    if (!st.alive && mat.opacity < 0.02) tick.t = tick.dur;     // погасла — убрать
  }, end: () => { disposeObj(m); fxGroup.remove(glowS); glowS.material.dispose(); } };
  anims.push(tick);
  return { fade() { st.target = 0; st.alive = false; } };
}
function obeliskSink(se, shot) {
  const obj = se.obj;
  const total = T_OB_HIT + T_SINK_SHAKE + T_SINK + 0.2;               // обелиск вытянут, пока цель не утонет
  // пентаграмма под обелиском
  const own = pentagram(obj.position, 1.45);
  later(total, () => own.fade());
  // обелиск плавно увеличивается (равномерно, без вытягивания) и в конце возвращается к обычному размеру;
  // меняется только сама фигура, значок над ней не деформируется — просто поднимается вместе с верхушкой
  const GROW = 0.25;
  const b = obj.userData.body || obj, g = obj.userData.glyph;
  const s0 = b.scale.clone(), gy0 = g ? g.position.y : 0;
  const set = s => { b.scale.copy(s0).multiplyScalar(s); if (g) g.position.y = gy0 * s; };
  anims.push({ t: 0, dur: total + 0.4, f: k => {
    const t = k * (total + 0.4);
    const up = t < 0.45 ? easeOut(t / 0.45) : t > total ? 1 - easeInOut((t - total) / 0.4) : 1;
    set(1 + up * GROW + (t > 0.45 && t < total ? Math.sin(t * 6) * 0.015 : 0));
  }, end: () => set(1) });
  // удар (в звуке — резкий тяжёлый удар): вспышка на верхушке обелиска
  later(T_OB_HIT, () => {
    const topP = obj.position.clone(); topP.y += (obj.userData.top || 1.4) * (1 + GROW) * 0.92;
    const fl = glowSprite(0xff2a1a, 0.3); fl.position.copy(topP); fxGroup.add(fl);
    anims.push({ t: 0, dur: 0.35, f: k => { fl.scale.setScalar(0.3 + easeOut(k) * 1.1); fl.material.opacity = 1 - k; }, end: () => { fxGroup.remove(fl); fl.material.dispose(); } });
  });
  // пентаграммы под целями загораются чуть позже; цель тонет в них (см. sinkLater)
  return { impact: T_OB_HIT, death: 'sink' };
}
function sinkLater(obj, delay) {
  later(delay, () => {
    const p0 = obj.position.clone(), depth = (obj.userData.top || 1.4) + 0.3;
    // тёмная «трясина» и горящая пентаграмма под фигурой
    const pool = flat(new THREE.CircleGeometry(CELL_W * 0.44, 40), new THREE.MeshBasicMaterial({ color: 0x1a0202, transparent: true, opacity: 0, depthWrite: false }), 0.035);
    pool.position.x = p0.x; pool.position.z = p0.z; pool.renderOrder = 3; fxGroup.add(pool);
    const pent = pentagram(p0, 1.0);
    // в момент удара: красная вспышка и волна по земле вокруг цели
    const hitFl = glowSprite(0xff3020, 0.4); hitFl.position.set(p0.x, 0.35, p0.z); fxGroup.add(hitFl);
    anims.push({ t: 0, dur: 0.4, f: k => { hitFl.scale.setScalar(0.4 + easeOut(k) * 1.4); hitFl.material.opacity = 1 - k; }, end: () => { fxGroup.remove(hitFl); hitFl.material.dispose(); } });
    const wave = flat(new THREE.RingGeometry(0.3, 0.42, 48), new THREE.MeshBasicMaterial({ color: 0xff2a2a, transparent: true, depthWrite: false, side: THREE.DoubleSide }), 0.05);
    wave.position.x = p0.x; wave.position.z = p0.z; wave.renderOrder = 4; fxGroup.add(wave);
    anims.push({ t: 0, dur: 0.45, f: k => { wave.scale.setScalar(0.6 + easeOut(k) * 1.6); wave.material.opacity = 0.9 * (1 - k); }, end: () => disposeObj(wave) });
    const D = T_SINK_SHAKE + T_SINK;
    anims.push({ obj, t: 0, dur: D, f: k => {
      const t = k * D;
      const shake = t < T_SINK_SHAKE ? 0.015 + 0.04 * (t / T_SINK_SHAKE) : 0.05 * (1 - (t - T_SINK_SHAKE) / T_SINK);
      const s = easeIn(Math.max(0, t - T_SINK_SHAKE) / T_SINK);
      obj.position.set(p0.x + (Math.random() - 0.5) * shake * 2, p0.y - s * depth, p0.z + (Math.random() - 0.5) * shake * 2);
      obj.rotation.x = Math.sin(t * 37) * shake * 1.4; obj.rotation.z = Math.cos(t * 41) * shake * 1.4;
      pool.material.opacity = 0.8 * Math.min(1, t / 0.4);
    }, end: () => {
      piecesGroup.remove(obj);
      pent.fade();
      anims.push({ t: 0, dur: 0.6, f: k => { pool.material.opacity = 0.8 * (1 - k); }, end: () => disposeObj(pool) });
      // фигура исчезла — по поверхности, как по воде, расходятся красные круги
      for (let i = 0; i < 4; i++) later(i * 0.28, () => {
        const r = flat(new THREE.RingGeometry(0.2, 0.26, 64), new THREE.MeshBasicMaterial({ color: 0xff2a2a, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide }), 0.045 + i * 0.001);
        r.renderOrder = 4;
        r.position.x = p0.x; r.position.z = p0.z; fxGroup.add(r);
        anims.push({ t: 0, dur: 2.0, f: k => {
          r.scale.setScalar(0.6 + easeOut(k) * 3.4);
          r.material.opacity = (k < 0.1 ? k / 0.1 : 1) * (1 - k) * 1.0;
        }, end: () => disposeObj(r) });
      });
      // красный всплеск в центре — два, под два глухих толчка в звуке (через 0,28 с)
      for (const [d, s] of [[0, 1], [0.28, 0.7]]) later(d, () => {
        const fl = glowSprite(0xff3030, 0.3 * s); fl.position.set(p0.x, 0.15, p0.z); fxGroup.add(fl);
        anims.push({ t: 0, dur: 0.6, f: k => { fl.scale.setScalar((0.3 + k * 0.9) * s); fl.material.opacity = 1 - k; }, end: () => { fxGroup.remove(fl); fl.material.dispose(); } });
      });
    } });
  });
}
function bazookaShot(se, shot) {
  const obj = se.obj, top = obj.userData.top || 1.4;
  const tgt = cellPos(shot.hits[0][0], shot.hits[0][1]); tgt.y = 0.45;
  const dir = new THREE.Vector3().subVectors(tgt, obj.position).setY(0).normalize();
  const side = new THREE.Vector3(-dir.z, 0, dir.x);                               // «плечо» стрелка
  const shoulder = obj.position.clone().addScaledVector(side, 0.36); shoulder.y = Math.max(0.6, top * 0.62);
  const L = makeLauncher(FC.FACTIONS[FC.PIECES[se.type].faction].color);
  L.position.copy(obj.position); L.position.y = 0.1; L.scale.setScalar(0.01); fxGroup.add(L);
  const cells = Math.max(1, shot.hits[0] ? Math.hypot(shot.hits[0][0] - se.x, shot.hits[0][1] - se.y) : 1);
  const T_OUT = 0.4, T_FIRE = 0.8, travel = 0.16 + 0.07 * cells, T_HIT = T_FIRE + travel;
  // 1) труба «достаётся»: вырастает и поднимается на плечо, разворачиваясь к цели
  anims.push({ t: 0, dur: T_OUT, f: k => {
    const q = easeOut(k);
    L.position.lerpVectors(new THREE.Vector3(obj.position.x, 0.1, obj.position.z), shoulder, q);
    L.scale.setScalar(Math.max(0.01, q));
    L.lookAt(tgt); L.rotateZ((1 - q) * 2.5);
  } });
  // 2) выстрел: отдача, вспышка, снаряд со шлейфом
  later(T_FIRE, () => {
    const back = dir.clone().multiplyScalar(-0.14), base = L.position.clone();
    anims.push({ t: 0, dur: 0.3, f: k => L.position.copy(base).addScaledVector(back, Math.sin(Math.min(1, k * 2.2) * Math.PI) * (1 - k)) });
    const muzzle = L.position.clone().add(new THREE.Vector3().subVectors(tgt, L.position).normalize().multiplyScalar(0.55));
    const flash = glowSprite(0xffd27a, 0.2); flash.position.copy(muzzle); fxGroup.add(flash);
    anims.push({ t: 0, dur: 0.22, f: k => { flash.scale.setScalar(0.2 + k * 1.1); flash.material.opacity = 1 - k; }, end: () => { fxGroup.remove(flash); flash.material.dispose(); } });
    const ball = glowSprite(0xff8a3d, 0.42), core = glowSprite(0xffffff, 0.16);
    fxGroup.add(ball, core);
    let trailT = 0;
    anims.push({ t: 0, dur: travel, f: k => {
      const p = new THREE.Vector3().lerpVectors(muzzle, tgt, k); p.y += Math.sin(k * Math.PI) * 0.18;
      ball.position.copy(p); core.position.copy(p);
      if (k - trailT > 0.06) {                       // шлейф: гаснущие огоньки позади снаряда
        trailT = k; const s = glowSprite(0xff6a1a, 0.26); s.position.copy(p); fxGroup.add(s);
        anims.push({ t: 0, dur: 0.35, f: q => { s.material.opacity = 0.8 * (1 - q); s.scale.setScalar(0.26 * (1 - q * 0.6)); }, end: () => { fxGroup.remove(s); s.material.dispose(); } });
      }
    }, end: () => { fxGroup.remove(ball, core); ball.material.dispose(); core.material.dispose(); } });
  });
  // 3) взрыв на всех поражённых клетках
  later(T_HIT, () => { for (const [hx, hy] of shot.hits) explosion(cellPos(hx, hy)); });
  // 4) труба убирается
  later(T_HIT + 0.45, () => {
    const s0 = L.position.clone();
    anims.push({ t: 0, dur: 0.3, f: k => { L.scale.setScalar(Math.max(0.01, 1 - easeInOut(k))); L.position.y = s0.y - k * 0.3; },
      end: () => { fxGroup.remove(L); L.traverse(o => { if (o.geometry) o.geometry.dispose(); }); } });
  });
  return { impact: T_HIT, death: 'shatter' };
}

/* ---------- Лук эльфов: перед стрелком появляется лук, тетива натягивается, стрела летит по дуге,
   вокруг неё закручивается ветер (вихревые искры и кольца воздуха), в цели — порыв ветра ---------- */
const BOW_SHOOTERS = new Set(['archer', 'elite_archer', 'falconer', 'windwing']);
function makeBow() {
  const R = 0.42, A = 2.0, g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x5b3a1e, roughness: 0.6, metalness: 0.1 });
  const rune = new THREE.MeshStandardMaterial({ color: 0x2dd4bf, emissive: 0x2dd4bf, emissiveIntensity: 1.4 });
  const arc = new THREE.Mesh(new THREE.TorusGeometry(R, 0.024, 8, 32, A), wood);
  arc.rotation.set(0, -Math.PI / 2, -A / 2); arc.position.z = -R;              // середина дуги (рукоять) в начале координат, дуга выгнута к цели (+Z)
  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.14, 10), rune);
  const tipY = R * Math.sin(A / 2), tipZ = -R * (1 - Math.cos(A / 2));
  const tips = [1, -1].map(s => { const t = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), rune); t.position.set(0, s * tipY, tipZ); return t; });
  const sGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute([0, tipY, tipZ, 0, 0, tipZ, 0, -tipY, tipZ], 3));
  const string = new THREE.Line(sGeo, new THREE.LineBasicMaterial({ color: 0xe8fff9 }));
  g.add(arc, grip, string, ...tips);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  // натяжение: точка тетивы уходит назад на draw (0..1); возвращает z этой точки
  g.userData.draw = d => { const p = sGeo.attributes.position; p.setZ(1, tipZ - d * 0.36); p.needsUpdate = true; return tipZ - d * 0.36; };
  return g;
}
function makeArrow() {
  const g = new THREE.Group();
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.62, 6), new THREE.MeshStandardMaterial({ color: 0xc9a46a, roughness: 0.7 }));
  shaft.rotation.x = Math.PI / 2;
  const head = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.11, 8), new THREE.MeshStandardMaterial({ color: 0xd9f7f2, metalness: 0.8, roughness: 0.25, emissive: 0x2dd4bf, emissiveIntensity: 0.5 }));
  head.rotation.x = Math.PI / 2; head.position.z = 0.36;
  const featherMat = new THREE.MeshStandardMaterial({ color: 0xecfdf5, side: THREE.DoubleSide, roughness: 0.9 });
  for (let i = 0; i < 3; i++) {
    const f = new THREE.Mesh(new THREE.PlaneGeometry(0.13, 0.05), featherMat);   // перо: вдоль древка (z) и наружу (y)
    f.rotation.y = Math.PI / 2; f.position.set(0, 0.035, -0.25);
    const holder = new THREE.Group(); holder.rotation.z = i * Math.PI * 2 / 3; holder.add(f); g.add(holder);
  }
  g.add(shaft, head);
  return g;
}
// кольцо воздуха поперёк полёта: расширяется и тает
function windRing(pos, look, r0, grow, dur, opacity = 0.75) {
  const ring = new THREE.Mesh(new THREE.TorusGeometry(r0, r0 * 0.07, 6, 40), addMat(0xd5fff6, opacity));
  ring.position.copy(pos); ring.lookAt(look); ring.renderOrder = 6; fxGroup.add(ring);
  anims.push({ t: 0, dur, f: k => { ring.scale.setScalar(1 + k * grow); ring.material.opacity = opacity * (1 - k); ring.rotateZ(0.12); }, end: () => disposeObj(ring) });
}
function bowShot(se, shot) {
  const obj = se.obj, top = obj.userData.top || 1.4;
  const tgt = cellPos(shot.hits[0][0], shot.hits[0][1]); tgt.y = 0.5;
  const dir = new THREE.Vector3().subVectors(tgt, obj.position).setY(0).normalize();
  const bowY = Math.max(0.55, top * 0.55);
  const bowPos = obj.position.clone().addScaledVector(dir, 0.32); bowPos.y = bowY;
  const aim = new THREE.Vector3(tgt.x, bowY, tgt.z);
  const bow = makeBow(), arrow = makeArrow();
  bow.position.copy(bowPos); bow.scale.setScalar(0.01); fxGroup.add(bow);
  arrow.visible = false; fxGroup.add(arrow);
  const cells = Math.max(1, Math.hypot(shot.hits[0][0] - se.x, shot.hits[0][1] - se.y));
  const T_OUT = 0.35, T_DRAW = 0.4, T_FIRE = T_OUT + T_DRAW + 0.08, travel = 0.24 + 0.08 * cells, T_HIT = T_FIRE + travel;
  const nockArrow = nz => {                                // стрела лежит на тетиве и смотрит на цель
    const nock = bow.localToWorld(new THREE.Vector3(0, 0, nz));
    arrow.position.copy(nock).addScaledVector(new THREE.Vector3().subVectors(aim, nock).normalize(), 0.3); arrow.lookAt(aim);
  };
  // 1) лук появляется и разворачивается к цели; 2) тетива натягивается, вокруг наконечника собирается ветер
  anims.push({ t: 0, dur: T_OUT, f: k => { const q = easeOut(k); bow.scale.setScalar(Math.max(0.01, q)); bow.lookAt(aim); bow.rotateZ((1 - q) * 1.6); } });
  later(T_OUT, () => {
    arrow.visible = true;
    let swirlT = 0;
    anims.push({ t: 0, dur: T_DRAW, f: k => {
      const nz = bow.userData.draw(easeInOut(k)); nockArrow(nz);
      if (k - swirlT > 0.12) {                             // лёгкие вихри вокруг стрелы во время натяжения
        swirlT = k; const tip = arrow.localToWorld(new THREE.Vector3(0, 0, 0.3));
        windRing(tip, aim, 0.07, 1.2, 0.3, 0.5);
      }
    } });
  });
  // 3) выстрел: тетива дрожит, лук отдаёт назад, у лука — кольцо порыва ветра
  later(T_FIRE, () => {
    const nz0 = bow.userData.draw(1);
    anims.push({ t: 0, dur: 0.35, f: k => bow.userData.draw(-Math.sin(k * Math.PI * 5) * 0.25 * (1 - k)) });
    const base = bow.position.clone();
    anims.push({ t: 0, dur: 0.25, f: k => bow.position.copy(base).addScaledVector(dir, -Math.sin(k * Math.PI) * 0.06) });
    const p0 = bow.localToWorld(new THREE.Vector3(0, 0, nz0 + 0.3)), h = 0.22 + 0.07 * cells;
    windRing(p0, aim, 0.16, 2.4, 0.45, 0.9);
    const at = k => { const p = new THREE.Vector3().lerpVectors(p0, tgt, k); p.y += Math.sin(k * Math.PI) * h; return p; };
    let wispT = 0, ringT = 0;
    anims.push({ t: 0, dur: travel, f: k => {
      const p = at(k), ahead = at(Math.min(1, k + 0.02));
      arrow.position.copy(p); if (ahead.distanceToSquared(p) > 1e-8) arrow.lookAt(ahead);
      arrow.rotateZ(k * 18);                               // стрела вращается в полёте
      const fwd = new THREE.Vector3().subVectors(ahead, p).normalize();
      const side = new THREE.Vector3().crossVectors(fwd, new THREE.Vector3(0, 1, 0)).normalize(), up = new THREE.Vector3().crossVectors(side, fwd);
      if (k - wispT > 0.025) {                             // спираль ветра: искры по винтовой линии вокруг стрелы
        wispT = k;
        for (let i = 0; i < 2; i++) {
          const a = k * 26 + i * Math.PI, r = 0.11;
          const off = side.clone().multiplyScalar(Math.cos(a) * r).addScaledVector(up, Math.sin(a) * r);
          const s = glowSprite(i ? 0x99f6e4 : 0xf0fffb, 0.13); s.position.copy(p).add(off); fxGroup.add(s);
          anims.push({ t: 0, dur: 0.42, f: q => { s.position.addScaledVector(off, 0.04); s.material.opacity = 0.85 * (1 - q); s.scale.setScalar(0.13 * (1 - q * 0.5)); },
            end: () => { fxGroup.remove(s); s.material.dispose(); } });
        }
      }
      if (k - ringT > 0.2) { ringT = k; windRing(p, ahead, 0.1, 1.8, 0.4, 0.6); }   // кольца воздуха вдоль пути
    }, end: () => disposeObj(arrow) });
  });
  // 4) попадание: порыв ветра на каждой поражённой клетке
  later(T_HIT, () => {
    for (const [hx, hy] of shot.hits) {
      const c = cellPos(hx, hy), up = c.clone(); up.y += 1;
      const ground = c.clone(); ground.y += 0.08; windRing(ground, up, 0.25, 2.2, 0.55, 0.85);
      const mid = c.clone(); mid.y += 0.5; windRing(mid, up, 0.18, 2.6, 0.5, 0.6);
      const puff = glowSprite(0xccfbf1, 0.5); puff.position.copy(mid); fxGroup.add(puff);
      anims.push({ t: 0, dur: 0.45, f: k => { puff.scale.setScalar(0.5 + k * 1.2); puff.material.opacity = 0.9 * (1 - k); }, end: () => { fxGroup.remove(puff); puff.material.dispose(); } });
    }
  });
  // 5) лук исчезает
  later(T_HIT + 0.35, () => anims.push({ t: 0, dur: 0.3, f: k => bow.scale.setScalar(Math.max(0.01, 1 - easeInOut(k))), end: () => disposeObj(bow) }));
  return { impact: T_HIT, death: 'shatter' };
}

/* ---------- Молния стрелка (Шаман орков, Херувим ангелов): со вспышкой сразу бьёт ломаная молния от верхушки
   стрелка к цели и трещит, перескакивая; на 0,35 с — главный удар (в звуке — удар в самом низу), след и дым ---------- */
// цвета в режиме «сложения света»: насыщенные и тёмные, иначе на светлой доске всё уходит в белое
const LIGHTNING_SHOOTERS = { shaman: { core: 0xe8ffe0, glow: 0x2fd61a, halo: 0x0f4a08, branch: 0x6fe85a, flash: 0x9dff8a },
  cherub: { core: 0xfffbe8, glow: 0xd99a10, halo: 0x4a3204, branch: 0xf2c84a, flash: 0xffe9a8 } };
function lightningShot(se, shot, col) {
  const obj = se.obj, top = obj.userData.top || 1.4, tgt = targetOf(shot);
  const dir = new THREE.Vector3().subVectors(tgt, obj.position).setY(0).normalize();
  const T_HIT = 0.35, T_END = 0.95;
  const from = obj.position.clone().addScaledVector(dir, 0.12); from.y = top * 0.95 + 0.1;
  const hit = new THREE.Vector3(tgt.x, 0.35, tgt.z);
  anims.push({ t: 0, dur: T_END, f: k => pose(obj, dir, 0, k < 0.2 ? k / 0.2 : 1 - easeInOut((k - 0.2) / 0.8)), end: () => pose(obj, dir, 0) });
  const hand = glowSprite(col.glow, 0.5); hand.position.copy(from); fxGroup.add(hand);
  let bolt = null, flip = -1;                             // -1: молния строится в первом же кадре
  const rebuild = () => {                                // молния каждый раз ломается по-новому — «треск»
    if (bolt) disposeObj(bolt);
    const len = from.distanceTo(hit), pts = boltPath(from, hit, Math.max(6, Math.round(len * 4)), 0.35 + len * 0.08);
    bolt = new THREE.Group(); bolt.add(boltMesh(pts, 0.012, col.core), boltMesh(pts, 0.045, col.glow), boltMesh(pts, 0.13, col.halo));
    for (let b = 0; b < 2; b++) {
      const p = pts[1 + Math.floor(Math.random() * (pts.length - 2))];
      const end = p.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.9, -0.2 - Math.random() * 0.5, (Math.random() - 0.5) * 0.9));
      bolt.add(boltMesh(boltPath(p, end, 4, 0.25), 0.014, col.branch));
    }
    fxGroup.add(bolt);
  };
  anims.push({ t: 0, dur: T_END, f: k => {
    const t = k * T_END;
    if (t - flip > 0.07) { flip = t; rebuild(); }
    const a = t < T_HIT ? 1 : Math.max(0, 1 - (t - T_HIT) / (T_END - T_HIT)) * (Math.random() < 0.25 ? 0.25 : 1);
    bolt.traverse(o => { if (o.material) o.material.opacity = a; });
    hand.scale.setScalar(0.4 + Math.random() * 0.3); hand.material.opacity = a;
  }, end: () => { if (bolt) disposeObj(bolt); fxGroup.remove(hand); hand.material.dispose(); } });
  // вспышка в начале — у руки, главный удар — в цели
  const f0 = glowSprite(col.flash, 0.4); f0.position.copy(from); fxGroup.add(f0);
  anims.push({ t: 0, dur: 0.25, f: k => { f0.scale.setScalar(0.4 + k * 1.8); f0.material.opacity = 1 - k; }, end: () => { fxGroup.remove(f0); f0.material.dispose(); } });
  later(T_HIT, () => {
    const fl = glowSprite(col.flash, 0.6); fl.position.copy(hit); fxGroup.add(fl);
    anims.push({ t: 0, dur: 0.5, f: k => { fl.scale.setScalar(0.6 + easeOut(k) * 3); fl.material.opacity = 1 - k; }, end: () => { fxGroup.remove(fl); fl.material.dispose(); } });
    const ring = flat(new THREE.RingGeometry(0.3, 0.4, 48), addMat(col.glow, 0.9), 0.05); ring.position.x = tgt.x; ring.position.z = tgt.z; fxGroup.add(ring);
    anims.push({ t: 0, dur: 0.5, f: k => { ring.scale.setScalar(0.5 + easeOut(k) * 2.2); ring.material.opacity = 0.9 * (1 - k); }, end: () => disposeObj(ring) });
    addScorch(tgt);
    for (let i = 0; i < 4; i++) later(i * 0.1, () => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), color: 0x3a3a3a, transparent: true, depthWrite: false, opacity: 0.5 }));
      s.position.set(tgt.x + (Math.random() - 0.5) * 0.3, 0.2, tgt.z + (Math.random() - 0.5) * 0.3); s.scale.setScalar(0.35); fxGroup.add(s);
      anims.push({ t: 0, dur: 1.4, f: k => { s.position.y = 0.2 + k * 1.3; s.scale.setScalar(0.35 + k); s.material.opacity = 0.5 * (1 - k); }, end: () => { fxGroup.remove(s); s.material.dispose(); } });
    });
  });
  return { impact: T_HIT, death: 'burn' };
}

/* ---------- Снаряд-сгусток (магия, некромантия, чернила): летит от стрелка к цели по дуге со шлейфом.
   cfg: { t0 — когда вылетает, fly — время полёта, arc — высота дуги, make() — сам снаряд (Object3D),
          trail(p) — след в точке p, charge(pos, dur) — что видно у стрелка до вылета, hit(pos) — что в цели } ---------- */
function orbShot(se, shot, cfg) {
  const obj = se.obj, top = obj.userData.top || 1.4, tgt = targetOf(shot);
  const dir = new THREE.Vector3().subVectors(tgt, obj.position).setY(0).normalize();
  const start = obj.position.clone().addScaledVector(dir, 0.3); start.y = Math.max(0.55, top * 0.7);
  const end = new THREE.Vector3(tgt.x, 0.45, tgt.z), T_HIT = cfg.t0 + cfg.fly;
  if (cfg.pose) anims.push({ t: 0, dur: T_HIT, f: k => cfg.pose(obj, dir, k * T_HIT), end: () => pose(obj, dir, 0) });
  if (cfg.charge && cfg.t0 > 0) cfg.charge(start, cfg.t0);
  later(cfg.t0, () => {
    const p0 = start.clone(), orb = cfg.make(); orb.position.copy(p0); fxGroup.add(orb);
    let tr = 0;
    anims.push({ t: 0, dur: cfg.fly, f: k => {
      const p = new THREE.Vector3().lerpVectors(p0, end, k); p.y += Math.sin(k * Math.PI) * cfg.arc;
      orb.position.copy(p); if (orb.userData.spin) orb.userData.spin(k);
      if (cfg.trail && k - tr > 0.04) { tr = k; cfg.trail(p); }
    }, end: () => disposeObj(orb) });
  });
  later(T_HIT, () => { for (const [hx, hy] of shot.hits) cfg.hit(cellPos(hx, hy)); });
  return { impact: T_HIT, death: cfg.death || 'shatter' };
}
const fadeSprite = (color, size, pos, dur, grow, rise = 0, blend = true) => {   // тающая искра/облачко
  const s = blend ? glowSprite(color, size) : new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), color, transparent: true, depthWrite: false }));
  s.scale.setScalar(size); s.position.copy(pos); fxGroup.add(s);
  const y0 = pos.y, o0 = s.material.opacity;
  anims.push({ t: 0, dur, f: k => { s.scale.setScalar(size * (1 + k * grow)); s.position.y = y0 + rise * k; s.material.opacity = o0 * (1 - k); }, end: () => { fxGroup.remove(s); s.material.dispose(); } });
  return s;
};
// разлёт частиц-мешей с гравитацией (осколки льда, капли чернил)
function burstBits(pos, n, makeBit, speed, up, life) {
  const bits = [];
  for (let i = 0; i < n; i++) {
    const m = makeBit(); m.position.copy(pos); fxGroup.add(m);
    const a = Math.random() * Math.PI * 2, s = speed * (0.5 + Math.random() * 0.7);
    bits.push({ m, v: new THREE.Vector3(Math.cos(a) * s, up * (0.5 + Math.random()), Math.sin(a) * s), r: new THREE.Vector3(Math.random() * 9, Math.random() * 9, 0) });
  }
  let last = 0;
  anims.push({ t: 0, dur: life, f: k => {
    const dt = (k - last) * life; last = k;
    for (const b of bits) {
      b.v.y -= 9 * dt; b.m.position.addScaledVector(b.v, dt);
      if (b.m.position.y < 0.05) { b.m.position.y = 0.05; b.v.set(b.v.x * 0.4, -b.v.y * 0.25, b.v.z * 0.4); }
      b.m.rotation.x += b.r.x * dt; b.m.rotation.y += b.r.y * dt;
      if (k > 0.6) b.m.scale.setScalar(Math.max(0.01, (1 - k) / 0.4));
    }
  }, end: () => bits.forEach(b => disposeObj(b.m)) });
}
// Архимаг и Королева эльфов: ледяная магия — сгусток с гудением летит 0,5 с (тон в звуке ползёт вверх),
// удар — разлёт ледяных осколков и иней, потом долго сыплются искры (в звуке — звонкий ледяной хвост)
function magicShot(se, shot) {
  return orbShot(se, shot, { t0: 0, fly: 0.5, arc: 0.35,
    make: () => {
      const g = new THREE.Group(), outer = glowSprite(0x7dd3fc, 0.55), core = glowSprite(0xffffff, 0.2);
      const crys = new THREE.Mesh(new THREE.OctahedronGeometry(0.09), new THREE.MeshStandardMaterial({ color: 0xe0f7ff, emissive: 0x67e8f9, emissiveIntensity: 1.2, metalness: 0.3, roughness: 0.1 }));
      g.add(outer, core, crys);
      g.userData.spin = k => { crys.rotation.y = k * 20; crys.rotation.x = k * 11; outer.scale.setScalar(0.45 + Math.sin(k * 40) * 0.08 + k * 0.15); };
      return g;
    },
    trail: p => { fadeSprite(0x67e8f9, 0.22, p, 0.45, -0.5); fadeSprite(0xffffff, 0.08, p.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.2, (Math.random() - 0.5) * 0.2, (Math.random() - 0.5) * 0.2)), 0.6, 0, -0.15); },
    hit: c => {
      const m = c.clone(); m.y = 0.45;
      fadeSprite(0xe0f7ff, 0.7, m, 0.45, 2.5);
      const ring = flat(new THREE.RingGeometry(0.25, 0.36, 6), addMat(0x7dd3fc, 0.9), 0.05); ring.position.x = c.x; ring.position.z = c.z; fxGroup.add(ring);
      anims.push({ t: 0, dur: 0.8, f: k => { ring.scale.setScalar(0.6 + easeOut(k) * 2.2); ring.rotation.z = k; ring.material.opacity = 0.9 * (1 - k); }, end: () => disposeObj(ring) });
      const iceMat = new THREE.MeshStandardMaterial({ color: 0xdff6ff, emissive: 0x38bdf8, emissiveIntensity: 0.6, metalness: 0.2, roughness: 0.1, transparent: true, opacity: 0.9 });
      burstBits(m, 14, () => { const b = new THREE.Mesh(new THREE.OctahedronGeometry(0.04 + Math.random() * 0.05), iceMat.clone()); b.scale.y = 1.8; return b; }, 2.2, 2.6, 1.3);
      for (let i = 0; i < 26; i++) later(Math.pow(Math.random(), 1.6) * 1.8, () => {       // искры инея сыплются
        const p = c.clone().add(new THREE.Vector3((Math.random() - 0.5) * 1.1, 0.3 + Math.random() * 1.1, (Math.random() - 0.5) * 1.1));
        fadeSprite(Math.random() < 0.5 ? 0xffffff : 0x7dd3fc, 0.1, p, 0.5, -0.3, -0.25);
      });
    } });
}
// Скелет-маг: некромантия — у костлявых рук 0,3 с собирается зелёное пламя (в звуке — призрачный вой нарастает),
// сгусток с тёмным дымом летит 0,3 с, удар — зелёная вспышка и души-огоньки, кружась, уходят вверх
function necroShot(se, shot) {
  return orbShot(se, shot, { t0: 0.3, fly: 0.3, arc: 0.25,
    pose: (obj, dir, t) => pose(obj, dir, 0, t < 0.3 ? t / 0.3 : Math.max(0, 1 - (t - 0.3) / 0.3)),
    charge: (pos, dur) => {
      const g = glowSprite(0x4ade80, 0.1); g.position.copy(pos); fxGroup.add(g);
      anims.push({ t: 0, dur, f: k => { g.scale.setScalar(0.1 + k * 0.45 + Math.random() * 0.05); }, end: () => { fxGroup.remove(g); g.material.dispose(); } });
      for (let i = 0; i < 8; i++) later(Math.random() * dur * 0.8, () => {                // огоньки слетаются к рукам
        const a = Math.random() * Math.PI * 2, p0 = pos.clone().add(new THREE.Vector3(Math.cos(a) * 0.5, (Math.random() - 0.3) * 0.4, Math.sin(a) * 0.5));
        const s = glowSprite(0x86efac, 0.09); s.position.copy(p0); fxGroup.add(s);
        anims.push({ t: 0, dur: 0.22, f: k => { s.position.lerpVectors(p0, pos, k); s.material.opacity = 0.4 + k * 0.6; }, end: () => { fxGroup.remove(s); s.material.dispose(); } });
      });
    },
    make: () => {
      const g = new THREE.Group(), outer = glowSprite(0x22c55e, 0.5), core = glowSprite(0xeaffea, 0.18); g.add(outer, core);
      g.userData.spin = k => outer.scale.setScalar(0.45 + Math.sin(k * 50) * 0.1);
      return g;
    },
    trail: p => { fadeSprite(0x0f1a12, 0.3, p, 0.6, 0.8, 0.15, false); fadeSprite(0x4ade80, 0.16, p, 0.35, -0.4); },
    hit: c => {
      const m = c.clone(); m.y = 0.45;
      fadeSprite(0x86efac, 0.7, m, 0.45, 2.2);
      const ring = flat(new THREE.RingGeometry(0.3, 0.4, 40), addMat(0x22c55e, 0.85), 0.05); ring.position.x = c.x; ring.position.z = c.z; fxGroup.add(ring);
      anims.push({ t: 0, dur: 0.6, f: k => { ring.scale.setScalar(0.5 + easeOut(k) * 2); ring.material.opacity = 0.85 * (1 - k); }, end: () => disposeObj(ring) });
      for (let i = 0; i < 5; i++) later(i * 0.07, () => {                                  // души уходят вверх по спирали
        const s = glowSprite(0xbbf7d0, 0.16), a0 = Math.random() * Math.PI * 2; fxGroup.add(s);
        anims.push({ t: 0, dur: 1.3, f: k => { const a = a0 + k * 7; s.position.set(c.x + Math.cos(a) * 0.25 * (1 - k * 0.5), 0.3 + k * 1.8, c.z + Math.sin(a) * 0.25 * (1 - k * 0.5)); s.material.opacity = Math.min(1, k * 5) * (1 - k); }, end: () => { fxGroup.remove(s); s.material.dispose(); } });
      });
    } });
}
// Осьминог рыболюдов: чернильный плевок — 0,1 с раздувается (в звуке — вдох), «пфу» и сгусток чернил
// летит 0,22 с, роняя капли; шлепок — брызги разлетаются, на доске растекается и тает чернильная лужа
function spitShot(se, shot) {
  const inkMat = () => new THREE.MeshStandardMaterial({ color: 0x1e1036, roughness: 0.15, metalness: 0.1, emissive: 0x2a0f4a, emissiveIntensity: 0.4 });
  return orbShot(se, shot, { t0: 0.1, fly: 0.22, arc: 0.45,
    pose: (obj, dir, t) => pose(obj, dir, t < 0.1 ? -0.0 : 0, t < 0.1 ? t / 0.1 * 0.8 : Math.max(0, 0.8 - (t - 0.1) * 6)),
    make: () => {
      const m = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 10), inkMat());
      m.userData.spin = k => m.scale.set(1 + Math.sin(k * 30) * 0.18, 1 - Math.sin(k * 30) * 0.15, 1.25);
      return m;
    },
    trail: p => {                                         // капли падают из сгустка
      if (Math.random() < 0.6) return;
      const d = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 5), inkMat()); d.position.copy(p); fxGroup.add(d);
      const y0 = p.y; anims.push({ t: 0, dur: 0.35, f: k => { d.position.y = Math.max(0.05, y0 - 4 * k * k * 0.35); }, end: () => disposeObj(d) });
    },
    hit: c => {
      const m = c.clone(); m.y = 0.4;
      burstBits(m, 16, () => new THREE.Mesh(new THREE.SphereGeometry(0.025 + Math.random() * 0.035, 6, 5), inkMat()), 1.8, 2.2, 0.9);
      const pool = flat(new THREE.CircleGeometry(CELL_W * 0.4, 32), new THREE.MeshBasicMaterial({ color: 0x150a26, transparent: true, opacity: 0.85, depthWrite: false }), 0.035);
      pool.position.x = c.x; pool.position.z = c.z; pool.renderOrder = 3; fxGroup.add(pool);
      anims.push({ t: 0, dur: 1.6, f: k => { pool.scale.setScalar(0.3 + easeOut(Math.min(1, k * 3)) * 0.9); pool.material.opacity = 0.85 * (k < 0.6 ? 1 : (1 - k) / 0.4); }, end: () => disposeObj(pool) });
      for (let i = 0; i < 5; i++) later(0.1 + i * rand(0.04, 0.1), () => {                // пузырьки на луже
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 6), new THREE.MeshStandardMaterial({ color: 0x3b2a5c, roughness: 0.1, transparent: true, opacity: 0.8 }));
        b.position.set(c.x + (Math.random() - 0.5) * 0.4, 0.05, c.z + (Math.random() - 0.5) * 0.4); fxGroup.add(b);
        anims.push({ t: 0, dur: 0.3, f: k => b.scale.setScalar(0.5 + k), end: () => disposeObj(b) });
      });
    } });
}
const rand = (a, b) => a + Math.random() * (b - a);

/* ---------- анимации Жреца людей ---------- */
const disposeObj = o => { fxGroup.remove(o); o.traverse(m => { if (m.geometry) m.geometry.dispose(); if (m.material) m.material.dispose(); }); };
const addMat = (color, opacity = 1) => new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
// поза фигуры: k=0 — стоит, k=1 — на коленях (сжата и склонилась к цели); stretch>0 — наоборот, тянется вверх
function pose(obj, dir, kneel, stretch = 0) {
  const b = obj.userData.body, g = obj.userData.glyph; if (!b) return;
  if (b.userData.y0 == null) { b.userData.y0 = b.position.y; b.userData.s0 = b.scale.clone(); if (g) g.userData.y0 = g.position.y; }
  const s0 = b.userData.s0, sy = 1 - 0.38 * kneel + 0.14 * stretch, sx = 1 + 0.1 * kneel - 0.04 * stretch;
  b.scale.set(s0.x * sx, s0.y * sy, s0.z * sx);
  const bow = 0.32 * kneel;
  b.rotation.x = dir.z * bow; b.rotation.z = -dir.x * bow;
  if (g) g.position.y = g.userData.y0 * (sy * 0.9 + 0.1);
}
function targetOf(shot) { const t = cellPos(shot.hits[0][0], shot.hits[0][1]); return t; }

// 1) Молитва: Жрец опускается на колени, над ним нимб и золотые искры, с неба бьёт столб света
function priestPrayer(se, shot) {
  const obj = se.obj, top = obj.userData.top || 1.4, tgt = targetOf(shot);
  const dir = new THREE.Vector3().subVectors(tgt, obj.position).setY(0).normalize();
  const T_BEAM = 1.05, T_HIT = 1.25, T_END = 2.3;
  anims.push({ t: 0, dur: T_END, f: k => {
    const t = k * T_END, kn = t < 0.45 ? easeInOut(t / 0.45) : t > T_END - 0.45 ? easeInOut((T_END - t) / 0.45) : 1;
    pose(obj, dir, kn);
  }, end: () => pose(obj, dir, 0) });
  // нимб
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.03, 8, 36), addMat(0xffd76a, 0));
  halo.rotation.x = Math.PI / 2; fxGroup.add(halo);
  anims.push({ t: 0, dur: T_END, f: k => {
    const t = k * T_END;
    halo.position.set(obj.position.x, top * 0.7 + 0.15 + Math.sin(t * 6) * 0.03, obj.position.z);
    halo.material.opacity = Math.min(1, t / 0.4) * Math.min(1, (T_END - t) / 0.4);
    halo.rotation.z = t * 2;
  }, end: () => disposeObj(halo) });
  // золотые искры молитвы, поднимающиеся вверх
  for (let i = 0; i < 14; i++) later(0.25 + i * 0.05, () => {
    const s = glowSprite(0xffe08a, 0.12), a = Math.random() * Math.PI * 2, r = 0.25 + Math.random() * 0.2;
    s.position.set(obj.position.x + Math.cos(a) * r, 0.3, obj.position.z + Math.sin(a) * r); fxGroup.add(s);
    anims.push({ t: 0, dur: 1.0, f: k => { s.position.y = 0.3 + k * 2.2; s.material.opacity = Math.sin(k * Math.PI); }, end: () => { fxGroup.remove(s); s.material.dispose(); } });
  });
  // столб света с неба
  later(T_BEAM, () => {
    const H = 16, beam = new THREE.Group();
    const core = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, H, 24, 1, true), addMat(0xffffff, 0));
    const outer = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, H, 32, 1, true), addMat(0xffd76a, 0));
    beam.add(core, outer); beam.position.set(tgt.x, H / 2, tgt.z); fxGroup.add(beam);
    const ring = flat(new THREE.RingGeometry(0.2, 0.5, 40), addMat(0xffe7a0, 0), 0.05); ring.position.x = tgt.x; ring.position.z = tgt.z; fxGroup.add(ring);
    anims.push({ t: 0, dur: 1.0, f: k => {
      const a = k < 0.15 ? k / 0.15 : 1 - (k - 0.15) / 0.85;
      core.material.opacity = a; outer.material.opacity = a * 0.45;
      beam.scale.set(1 + Math.sin(k * 30) * 0.06, 1, 1 + Math.sin(k * 30) * 0.06);
      ring.material.opacity = a; ring.scale.setScalar(1 + k * 1.8);
    }, end: () => { disposeObj(beam); disposeObj(ring); } });
    const flash = glowSprite(0xfff3c4, 0.4); flash.position.set(tgt.x, 0.6, tgt.z); fxGroup.add(flash);
    anims.push({ t: 0, dur: 0.6, f: k => { flash.scale.setScalar(0.4 + k * 2.4); flash.material.opacity = 1 - k; }, end: () => { fxGroup.remove(flash); flash.material.dispose(); } });
  });
  return { impact: T_HIT, death: 'shatter' };
}

// 2) НЛО: Жрец подаёт сигнал, прилетает тарелка, луч прожектора поднимает фигуру, вращая её, и тарелка улетает
function makeSaucer() {
  const g = new THREE.Group();
  const hull = new THREE.Mesh(new THREE.SphereGeometry(0.9, 32, 12), new THREE.MeshStandardMaterial({ color: 0x9aa4b5, metalness: 0.85, roughness: 0.25 }));
  hull.scale.set(1, 0.22, 1);
  const dome = new THREE.Mesh(new THREE.SphereGeometry(0.38, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2),
    new THREE.MeshStandardMaterial({ color: 0x7ef9ff, emissive: 0x2bd9ff, emissiveIntensity: 0.8, transparent: true, opacity: 0.75, metalness: 0.2, roughness: 0.1 }));
  dome.position.y = 0.12;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.88, 0.05, 8, 48), new THREE.MeshStandardMaterial({ color: 0x3a3f4b, metalness: 0.9, roughness: 0.3 }));
  rim.rotation.x = Math.PI / 2;
  g.add(hull, dome, rim);
  const lights = [];
  for (let i = 0; i < 10; i++) {
    const a = i / 10 * Math.PI * 2, l = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshBasicMaterial({ color: 0x9dff7a }));
    l.position.set(Math.cos(a) * 0.82, -0.04, Math.sin(a) * 0.82); g.add(l); lights.push(l);
  }
  g.userData.lights = lights;
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}
function priestUfo(se, shot) {
  const obj = se.obj, tgt = targetOf(shot);
  const dir = new THREE.Vector3().subVectors(tgt, obj.position).setY(0).normalize();
  const HOVER = 3.4, T_ARRIVE = 1.0, T_BEAM = 1.15, T_HIT = 1.35, T_UP = 1.3, T_LEAVE = T_HIT + T_UP + 0.15;
  // сигнал Жреца: тянется вверх, от него расходятся зелёные кольца
  anims.push({ t: 0, dur: 1.0, f: k => pose(obj, dir, 0, Math.sin(k * Math.PI)), end: () => pose(obj, dir, 0) });
  for (let i = 0; i < 3; i++) later(i * 0.22, () => {
    const r = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.025, 6, 36), addMat(0x9dff7a, 1)); r.rotation.x = Math.PI / 2;
    r.position.set(obj.position.x, 1.2, obj.position.z); fxGroup.add(r);
    anims.push({ t: 0, dur: 0.8, f: k => { r.position.y = 1.2 + k * 2; r.scale.setScalar(1 + k * 2); r.material.opacity = 1 - k; }, end: () => disposeObj(r) });
  });
  // тарелка
  const ufo = makeSaucer(); fxGroup.add(ufo);
  const from = new THREE.Vector3(tgt.x - 9, 9, tgt.z - 7), hover = new THREE.Vector3(tgt.x, HOVER, tgt.z), away = new THREE.Vector3(tgt.x + 11, 10, tgt.z + 4);
  ufo.position.copy(from);
  const TOTAL = T_LEAVE + 0.9;
  anims.push({ t: 0, dur: TOTAL, f: k => {
    const t = k * TOTAL;
    if (t < T_ARRIVE) { const q = easeOut(t / T_ARRIVE); ufo.position.lerpVectors(from, hover, q); ufo.rotation.z = (1 - q) * 0.4; }
    else if (t < T_LEAVE) { ufo.position.copy(hover); ufo.position.y += Math.sin(t * 4) * 0.06; ufo.rotation.z = Math.sin(t * 3) * 0.05; }
    else { const q = easeInOut((t - T_LEAVE) / 0.9); ufo.position.lerpVectors(hover, away, q); ufo.rotation.z = -q * 0.5; }
    ufo.rotation.y = t * 2.5;
    ufo.userData.lights.forEach((l, i) => l.material.color.setHSL(((t * 0.8 + i / 10) % 1), 1, 0.6));
  }, end: () => disposeObj(ufo) });
  // луч прожектора
  later(T_BEAM, () => {
    const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.62, HOVER, 32, 1, true), addMat(0xb7ffcf, 0));
    cone.position.set(tgt.x, HOVER / 2, tgt.z); fxGroup.add(cone);
    const spot = flat(new THREE.CircleGeometry(0.6, 40), addMat(0xb7ffcf, 0), 0.05); spot.position.x = tgt.x; spot.position.z = tgt.z; fxGroup.add(spot);
    const D = T_LEAVE - T_BEAM;
    anims.push({ t: 0, dur: D, f: k => {
      const a = Math.min(1, k * D / 0.2) * Math.min(1, (1 - k) * D / 0.25);
      cone.material.opacity = 0.32 * a * (0.85 + 0.15 * Math.sin(k * 40)); spot.material.opacity = 0.5 * a;
    }, end: () => { disposeObj(cone); disposeObj(spot); } });
  });
  return { impact: T_HIT, death: 'abduct', hover: HOVER, up: T_UP };
}
function abductLater(obj, delay) {
  later(delay, () => {
    const y0 = obj.position.y, D = 1.3;
    anims.push({ obj, t: 0, dur: D, f: k => {
      const q = easeInOut(k);
      obj.position.y = y0 + q * 3.1;
      obj.rotation.y += 0.25 + k * 0.4;
      obj.rotation.z = Math.sin(k * 12) * 0.12;
      obj.scale.setScalar(Math.max(0.05, 1 - q * 0.65));
    }, end: () => piecesGroup.remove(obj) });
  });
}

// 3) Молния: Жрец вскидывает руки, над целью сгущается туча, молния бьёт в фигуру, на клетке остаётся чёрный след
let scorchGroup = null, scorchTex = null;
function clearScorches() { if (scorchGroup) { scorchGroup.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); scorchGroup.clear(); } }
function scorchTexture() {
  if (scorchTex) return scorchTex;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 4, 64, 64, 62);
  gr.addColorStop(0, 'rgba(0,0,0,0.95)'); gr.addColorStop(0.45, 'rgba(10,8,6,0.8)'); gr.addColorStop(0.8, 'rgba(20,14,8,0.35)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
  g.strokeStyle = 'rgba(0,0,0,0.9)'; g.lineWidth = 2;
  for (let i = 0; i < 9; i++) {                     // трещины от удара
    let a = i / 9 * Math.PI * 2 + Math.random() * 0.4, x = 64, y = 64; g.beginPath(); g.moveTo(x, y);
    for (let s = 0; s < 5; s++) { a += (Math.random() - 0.5) * 0.8; x += Math.cos(a) * 11; y += Math.sin(a) * 11; g.lineTo(x, y); }
    g.stroke();
  }
  scorchTex = new THREE.CanvasTexture(c); return scorchTex;
}
function addScorch(pos) {
  if (!scorchGroup) { scorchGroup = new THREE.Group(); scene.add(scorchGroup); }
  const m = flat(new THREE.PlaneGeometry(CELL_W * 1.1, CELL_H * 1.1), new THREE.MeshBasicMaterial({ map: scorchTexture(), transparent: true, depthWrite: false, opacity: 0 }), 0.032);
  m.rotation.z = Math.random() * Math.PI * 2; m.position.x = pos.x; m.position.z = pos.z; m.renderOrder = 2;
  scorchGroup.add(m);
  anims.push({ t: 0, dur: 0.4, f: k => { m.material.opacity = k * 0.9; } });
  while (scorchGroup.children.length > 24) { const o = scorchGroup.children[0]; scorchGroup.remove(o); o.geometry.dispose(); o.material.dispose(); }
}
function boltPath(a, b, segs, jag) {
  const pts = [a.clone()];
  for (let i = 1; i < segs; i++) {
    const p = new THREE.Vector3().lerpVectors(a, b, i / segs);
    const j = jag * (1 - Math.abs(i / segs - 0.5));
    p.x += (Math.random() - 0.5) * j; p.z += (Math.random() - 0.5) * j; p.y += (Math.random() - 0.5) * j * 0.3;
    pts.push(p);
  }
  pts.push(b.clone()); return pts;
}
function boltMesh(pts, radius, color) {
  const g = new THREE.Group(), mat = addMat(color, 1), up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < pts.length - 1; i++) {
    const a = pts[i], b = pts[i + 1], len = a.distanceTo(b);
    const m = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, len, 6, 1, true), mat);
    m.position.lerpVectors(a, b, 0.5);
    m.quaternion.setFromUnitVectors(up, new THREE.Vector3().subVectors(b, a).normalize());
    g.add(m);
  }
  return g;
}
function priestLightning(se, shot) {
  const obj = se.obj, tgt = targetOf(shot);
  const dir = new THREE.Vector3().subVectors(tgt, obj.position).setY(0).normalize();
  const T_STRIKE = 0.85, T_END = 1.6;
  anims.push({ t: 0, dur: T_END, f: k => { const t = k * T_END; pose(obj, dir, 0, t < 0.35 ? easeOut(t / 0.35) : t > T_END - 0.4 ? (T_END - t) / 0.4 : 1); }, end: () => pose(obj, dir, 0) });
  // искры у поднятых рук Жреца
  const charge = glowSprite(0x9fd4ff, 0.2); charge.position.set(obj.position.x, (obj.userData.top || 1.4) + 0.1, obj.position.z); fxGroup.add(charge);
  anims.push({ t: 0, dur: T_STRIKE + 0.1, f: k => { charge.scale.setScalar(0.2 + k * 0.5 + Math.random() * 0.15); charge.material.opacity = 0.9; }, end: () => { fxGroup.remove(charge); charge.material.dispose(); } });
  // грозовая туча над целью
  const cloud = new THREE.Group(); fxGroup.add(cloud);
  for (let i = 0; i < 9; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), color: 0x1a1d26, transparent: true, depthWrite: false, opacity: 0 }));
    s.position.set(tgt.x + (Math.random() - 0.5) * 1.6, 5.2 + Math.random() * 0.5, tgt.z + (Math.random() - 0.5) * 1.6);
    s.scale.setScalar(1.4 + Math.random()); cloud.add(s);
  }
  anims.push({ t: 0, dur: T_END + 0.4, f: k => {
    const t = k * (T_END + 0.4), a = Math.min(1, t / 0.5) * Math.min(1, (T_END + 0.4 - t) / 0.5);
    cloud.children.forEach(s => { s.material.opacity = 0.85 * a; });
  }, end: () => disposeObj(cloud) });
  // удар молнии: несколько вспышек подряд, ветвления, свет в туче
  later(T_STRIKE - 0.18, () => {
    const top = new THREE.Vector3(tgt.x + (Math.random() - 0.5) * 0.8, 5.3, tgt.z + (Math.random() - 0.5) * 0.8), hit = new THREE.Vector3(tgt.x, 0.15, tgt.z);
    const pts = boltPath(top, hit, 12, 1.0);
    const bolt = new THREE.Group();
    bolt.add(boltMesh(pts, 0.035, 0xffffff), boltMesh(pts, 0.11, 0x6fb6ff));
    for (let b = 0; b < 3; b++) {                     // ветки
      const from = pts[2 + Math.floor(Math.random() * 6)];
      const end = from.clone().add(new THREE.Vector3((Math.random() - 0.5) * 2, -1 - Math.random() * 1.2, (Math.random() - 0.5) * 2));
      bolt.add(boltMesh(boltPath(from, end, 5, 0.5), 0.02, 0xbfe0ff));
    }
    fxGroup.add(bolt);
    const skyFlash = glowSprite(0xbfe0ff, 3); skyFlash.position.copy(top); fxGroup.add(skyFlash);
    const D = 0.5;
    anims.push({ t: 0, dur: D, f: k => {
      const on = (k < 0.15) || (k > 0.28 && k < 0.42) || (k > 0.55 && k < 0.8);   // мерцание молнии
      const a = on ? 1 - k * 0.6 : 0.08;
      bolt.traverse(o => { if (o.material) o.material.opacity = a; });
      skyFlash.material.opacity = a * 0.8;
    }, end: () => { disposeObj(bolt); fxGroup.remove(skyFlash); skyFlash.material.dispose(); } });
  });
  later(T_STRIKE, () => {
    const flash = glowSprite(0xe6f2ff, 0.5); flash.position.set(tgt.x, 0.5, tgt.z); fxGroup.add(flash);
    anims.push({ t: 0, dur: 0.5, f: k => { flash.scale.setScalar(0.5 + k * 3); flash.material.opacity = 1 - k; }, end: () => { fxGroup.remove(flash); flash.material.dispose(); } });
    addScorch(tgt);
    for (let i = 0; i < 6; i++) later(i * 0.08, () => {                 // дым от удара
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow(), color: 0x3a3a3a, transparent: true, depthWrite: false, opacity: 0.6 }));
      s.position.set(tgt.x + (Math.random() - 0.5) * 0.3, 0.2, tgt.z + (Math.random() - 0.5) * 0.3); s.scale.setScalar(0.4); fxGroup.add(s);
      anims.push({ t: 0, dur: 1.6, f: k => { s.position.y = 0.2 + k * 1.6; s.scale.setScalar(0.4 + k * 1.1); s.material.opacity = 0.55 * (1 - k); }, end: () => { fxGroup.remove(s); s.material.dispose(); } });
    });
  });
  return { impact: T_STRIKE, death: 'burn' };
}
function explosion(pos) {
  const c = pos.clone(); c.y = 0.5;
  const fire = glowSprite(0xff7a1a, 0.3), white = glowSprite(0xfff3c4, 0.2);
  fire.position.copy(c); white.position.copy(c); fxGroup.add(fire, white);
  anims.push({ t: 0, dur: 0.55, f: k => {
    fire.scale.setScalar(0.3 + easeOut(k) * 2.2); fire.material.opacity = 1 - k;
    white.scale.setScalar(0.2 + easeOut(k) * 1.2); white.material.opacity = Math.max(0, 1 - k * 2);
  }, end: () => { fxGroup.remove(fire, white); fire.material.dispose(); white.material.dispose(); } });
  // искры
  const n = 36, pos3 = new Float32Array(n * 3), vel = [];
  for (let i = 0; i < n; i++) {
    pos3.set([c.x, c.y, c.z], i * 3);
    const a = Math.random() * Math.PI * 2, u = Math.random() * 0.9 + 0.1, sp = 2 + Math.random() * 3;
    vel.push(Math.cos(a) * sp * (1 - u * 0.5), u * sp * 0.9 + 1, Math.sin(a) * sp * (1 - u * 0.5));
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos3, 3));
  const pts = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffb347, size: 0.09, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  fxGroup.add(pts);
  let last = 0;
  anims.push({ t: 0, dur: 0.8, f: k => {
    const dt = (k - last) * 0.8; last = k;
    const a = g.attributes.position;
    for (let i = 0; i < n; i++) {
      vel[i * 3 + 1] -= 9 * dt;
      a.setXYZ(i, a.getX(i) + vel[i * 3] * dt, Math.max(0.03, a.getY(i) + vel[i * 3 + 1] * dt), a.getZ(i) + vel[i * 3 + 2] * dt);
    }
    a.needsUpdate = true; pts.material.opacity = 1 - k;
  }, end: () => { fxGroup.remove(pts); g.dispose(); pts.material.dispose(); } });
}

/* Гибель: фигура разлетается на осколки, они падают на доску и постепенно тают */
function shatterLater(obj, delay, burn) {
  later(delay, () => { shatter(obj, burn); piecesGroup.remove(obj); });
}
function shatter(obj, burn) {
  obj.updateMatrixWorld(true);
  const center = new THREE.Box3().setFromObject(obj).getCenter(new THREE.Vector3());
  const CS = 0.2;                                                 // размер «ячейки» осколка
  const buckets = new Map(), mats = new Map();
  const v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], nrm = new THREE.Matrix3();
  obj.traverse(m => {
    if (!m.isMesh || !m.geometry || !m.geometry.attributes.position) return;
    const geo = m.geometry, pa = geo.attributes.position, na = geo.attributes.normal, ua = geo.attributes.uv, idx = geo.index;
    nrm.getNormalMatrix(m.matrixWorld);
    let mat = mats.get(m.material);
    if (!mat) {
      mat = m.material.clone(); mat.transparent = true; mat.side = THREE.DoubleSide; mat.depthWrite = true;
      if (burn && mat.color) {                       // после молнии осколки обуглены и тлеют
        mat.color.multiplyScalar(0.12);
        if (mat.emissive) { mat.emissive.setHex(0x5a1a00); mat.emissiveIntensity = 0.8; }
      }
      mats.set(m.material, mat);
    }
    const triCount = (idx ? idx.count : pa.count) / 3;
    const n3 = new THREE.Vector3();
    for (let t = 0; t < triCount; t++) {
      const ids = idx ? [idx.getX(t * 3), idx.getX(t * 3 + 1), idx.getX(t * 3 + 2)] : [t * 3, t * 3 + 1, t * 3 + 2];
      for (let j = 0; j < 3; j++) v[j].fromBufferAttribute(pa, ids[j]).applyMatrix4(m.matrixWorld);
      const cx = (v[0].x + v[1].x + v[2].x) / 3, cy = (v[0].y + v[1].y + v[2].y) / 3, cz = (v[0].z + v[1].z + v[2].z) / 3;
      const key = mat.uuid + ':' + Math.floor(cx / CS) + ',' + Math.floor(cy / CS) + ',' + Math.floor(cz / CS);
      let b = buckets.get(key);
      if (!b) { b = { mat, p: [], n: [], uv: ua ? [] : null }; buckets.set(key, b); }
      for (let j = 0; j < 3; j++) {
        b.p.push(v[j].x, v[j].y, v[j].z);
        if (na) { n3.fromBufferAttribute(na, ids[j]).applyMatrix3(nrm).normalize(); b.n.push(n3.x, n3.y, n3.z); }
        if (b.uv) b.uv.push(ua.getX(ids[j]), ua.getY(ids[j]));
      }
    }
  });
  const shards = [];
  for (const b of buckets.values()) {
    if (b.p.length < 9) continue;
    let sx = 0, sy = 0, sz = 0; const cnt = b.p.length / 3;
    for (let i = 0; i < b.p.length; i += 3) { sx += b.p[i]; sy += b.p[i + 1]; sz += b.p[i + 2]; }
    const c = new THREE.Vector3(sx / cnt, sy / cnt, sz / cnt);
    for (let i = 0; i < b.p.length; i += 3) { b.p[i] -= c.x; b.p[i + 1] -= c.y; b.p[i + 2] -= c.z; }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(b.p, 3));
    if (b.n.length) g.setAttribute('normal', new THREE.Float32BufferAttribute(b.n, 3)); else g.computeVertexNormals();
    if (b.uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(b.uv, 2));
    const mesh = new THREE.Mesh(g, b.mat); mesh.position.copy(c); mesh.castShadow = true;
    const out = new THREE.Vector3().subVectors(c, center).setY(0);
    if (out.lengthSq() < 1e-4) out.set(Math.random() - 0.5, 0, Math.random() - 0.5);
    out.normalize().multiplyScalar(0.5 + Math.random() * 1.2);
    mesh.userData = { vel: new THREE.Vector3(out.x, 1.0 + Math.random() * 1.8 + (c.y - center.y) * 1.2, out.z),
      spin: new THREE.Vector3((Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9, (Math.random() - 0.5) * 9), rest: false };
    fxGroup.add(mesh); shards.push(mesh);
  }
  // вспышка в момент разрушения
  const f = glowSprite(0xffe0b0, 0.4); f.position.copy(center); fxGroup.add(f);
  anims.push({ t: 0, dur: 0.3, f: k => { f.scale.setScalar(0.4 + k * 1.4); f.material.opacity = 0.9 * (1 - k); }, end: () => { fxGroup.remove(f); f.material.dispose(); } });
  const DUR = 2.6, FADE_FROM = 0.9;
  let last = 0;
  anims.push({ t: 0, dur: DUR, f: k => {
    const t = k * DUR, dt = t - last; last = t;
    for (const s of shards) {
      const u = s.userData;
      if (!u.rest) {
        u.vel.y -= 9.8 * dt;
        s.position.addScaledVector(u.vel, dt);
        s.rotation.x += u.spin.x * dt; s.rotation.y += u.spin.y * dt; s.rotation.z += u.spin.z * dt;
        if (s.position.y < 0.04) {                 // удар о доску: отскок с потерей скорости
          s.position.y = 0.04; u.vel.y *= -0.28; u.vel.x *= 0.55; u.vel.z *= 0.55; u.spin.multiplyScalar(0.5);
          if (Math.abs(u.vel.y) < 0.4) { u.rest = true; }
        }
      }
    }
    const op = t < FADE_FROM ? 1 : 1 - (t - FADE_FROM) / (DUR - FADE_FROM);
    for (const m of mats.values()) { m.opacity = Math.max(0, op); m.depthWrite = op > 0.6; }
  }, end: () => {
    for (const s of shards) { fxGroup.remove(s); s.geometry.dispose(); }
    for (const m of mats.values()) m.dispose();
  } });
}

/* ---------- кадр ---------- */
const easeOut = k => 1 - Math.pow(1 - k, 3);
const easeIn = k => k * k * k;
const easeInOut = k => k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
let fireflies;
function tick() {
  const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
  boardTime.value = t;                                       // шевеление щупалец доски Хтони
  for (const pz of puzzles) pz.update(dt);
  const spd = +(FC.SET && FC.SET.animSpeed) || 1;            // скорость анимаций из настроек
  for (let i = anims.length - 1; i >= 0; i--) {
    const a = anims[i]; a.t += dt * spd; const k = Math.min(1, a.t / a.dur);
    try { a.f(k); if (k >= 1) { anims.splice(i, 1); if (a.end) a.end(); } }
    catch (err) { console.error('анимация', err); const j = anims.indexOf(a); if (j >= 0) anims.splice(j, 1); }   // сломанная анимация убирается, остальные (и игра) идут дальше
  }
  if (FC.Glitch && FC.Glitch.fx3d) FC.Glitch.fx3d(pieces, t);       // dev-фракция: «сбоящие» фигуры
  for (const e of pieces.values()) {
    const goal = (e.baseY || 0) + (e.lifted ? 0.18 : 0);   // baseY — высота клетки (тёмные клетки демонической доски утоплены)
    if (!anims.some(a => a.obj === e.obj)) e.obj.position.y += (goal - e.obj.position.y) * Math.min(1, dt * 10);
  }
  const pulse = 0.55 + 0.45 * Math.sin(t * 5);
  const slow = 0.3 + 0.7 * (0.5 + 0.5 * Math.sin(t * 2.2));     // медленное мерцание сдвига линий
  hlGroup.traverse(o => { if (o.material && o.material.userData.base != null) o.material.opacity = o.material.userData.base * (o.material.userData.slow ? slow : pulse); });
  if (floaters) for (const g of floaters.children) { const u = g.userData; g.position.y = u.y + Math.sin(t * 0.7 + u.ph) * 0.18; g.children[0].rotation.y += dt * u.spin; }
  if (fireflies) {
    const a = fireflies.geometry.attributes.position, seed = fireflies.userData.seed;
    for (let i = 0; i < a.count; i++) a.setY(i, seed[i * 3 + 1] + Math.sin(t * 0.8 + seed[i * 3]) * 0.4);
    a.needsUpdate = true; fireflies.rotation.y = t * 0.02;
  }
  camTween(dt);
  controls.update();
  renderer.render(scene, camera);
}

/* ---------- атмосфера ---------- */
function addFireflies() {
  const n = 70, pos = new Float32Array(n * 3), seed = [];
  for (let i = 0; i < n; i++) {
    const r = 6 + Math.random() * 9, a = Math.random() * Math.PI * 2, y = 0.3 + Math.random() * 3.5;
    pos.set([Math.cos(a) * r, y, Math.sin(a) * r], i * 3); seed.push(Math.random() * 10, y, 0);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  fireflies = new THREE.Points(g, new THREE.PointsMaterial({ color: 0x9dff7a, size: 0.09, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false }));
  fireflies.userData.seed = seed; scene.add(fireflies);
}
function addLabels() {   // буквы и цифры по краю доски — пересобираются при смене доски
  if (!labelGroup) { labelGroup = new THREE.Group(); scene.add(labelGroup); }
  labelGroup.traverse(o => { if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } });
  labelGroup.clear();
  for (let i = 0; i < 8; i++) {
    const f = textSprite('abcdefgh'[i], '#d6c9a8', null, 64, 0.32); f.position.copy(cellPos(i, -0.62)); f.position.y = 0.15; labelGroup.add(f);
    const r = textSprite(String(i + 1), '#d6c9a8', null, 64, 0.32); r.position.copy(cellPos(-0.62, i)); r.position.y = 0.15; labelGroup.add(r);
  }
}

/* ---------- ввод ---------- */
function pick(ev) {
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.set(((ev.clientX - rect.left) / rect.width) * 2 - 1, -((ev.clientY - rect.top) / rect.height) * 2 + 1);
  raycaster.setFromCamera(pointer, camera);
  const hitP = raycaster.intersectObjects(piecesGroup.children, true)[0];
  if (hitP && hitP.object.userData.pid != null) {
    for (const [id, e] of pieces) if (id === hitP.object.userData.pid) return [e.x, e.y];
  }
  const hit = raycaster.intersectObject(pickPlane)[0];
  return hit ? worldToCell(hit.point) : null;
}
function puzzleRay(ev) {
  const rect = renderer.domElement.getBoundingClientRect();
  pointer.set(((ev.clientX - rect.left) / rect.width) * 2 - 1, -((ev.clientY - rect.top) / rect.height) * 2 + 1);
  raycaster.setFromCamera(pointer, camera);
  return true;
}
function bindInput() {
  const el = renderer.domElement;
  let down = null;
  let touches = 0;                   // сколько пальцев на экране: щипок (2 пальца) — не нажатие
  el.addEventListener('pointerdown', e => {
    if (e.pointerType === 'touch') touches++;
    down = touches > 1 ? null : { x: e.clientX, y: e.clientY, b: e.button, t: performance.now(), touch: e.pointerType === 'touch' };
  });
  const lift = e => { if (e.pointerType === 'touch') touches = Math.max(0, touches - 1); };
  el.addEventListener('pointercancel', e => { lift(e); down = null; });
  el.addEventListener('pointerup', e => {
    lift(e);
    if (!down) return;
    const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y) > (down.touch ? 12 : 6);
    if (!moved && down.b === 0 && puzzles.length && puzzleRay(e) && puzzles.some(pz => pz.hit(raycaster))) { down = null; return; }
    if (!moved && down.b === 0) {
      const c = pick(e);
      if (c) {
        if (down.touch) { const p = cellPos(c[0], c[1]); hoverMark.position.copy(p); hoverMark.visible = true; }
        FC.UI.click(c[0], c[1]);
      } else if (down.touch) FC.UI.deselect();     // тап мимо доски — снять выбор (на телефоне нет правой кнопки)
    }
    down = null;
  });
  el.addEventListener('contextmenu', e => { e.preventDefault(); FC.UI.deselect(); });
  el.addEventListener('pointermove', e => {
    if (e.pointerType === 'touch') return;          // на сенсорном экране нет наведения
    if (e.buttons) { FC.UI.hover(null); hoverMark.visible = false; return; }
    if (puzzles.length) {
      el.style.cursor = puzzleRay(e) && puzzles.some(pz => pz.over(raycaster)) ? 'pointer' : '';
      puzzles.forEach(pz => pz.look && pz.look(pointer.x, pointer.y));   // глаза на досках следят за курсором
    }
    const c = pick(e);
    if (c) { const p = cellPos(c[0], c[1]); hoverMark.position.copy(p); hoverMark.visible = true; FC.UI.hover(c[0], c[1], e.clientX, e.clientY); }
    else { hoverMark.visible = false; FC.UI.hover(null); }
  });
  el.addEventListener('pointerleave', () => { hoverMark.visible = false; FC.UI.hover(null); });
}

/* ---------- камера ---------- */
const PRESETS = { iso: { polar: 0.95, az: Math.PI / 4, dist: 14 }, angled: { polar: 0.72, az: 0, dist: 13 }, top: { polar: 0.02, az: 0, dist: 15 } };
/* Режимы камеры: 'free' — остаётся там, куда её повернул игрок (по умолчанию);
   'turn' — после каждого хода поворачивается к стороне ходящего (против компьютера — к человеку). */
const readMode = () => { try { return localStorage.getItem('fc.cam') === 'turn' ? 'turn' : 'free'; } catch (e) { return 'free'; } };
let preset = 'iso', rot = 0, camMode = readMode(), tween = null;
function viewSide() {
  const G = FC.UI.G, ai = FC.UI.ai || [false, false];
  if (!G) return 0;
  if (FC.UI.netSide != null) return FC.UI.netSide;   // онлайн-игра — всегда со своей стороны
  if (ai[0] !== ai[1]) return ai[0] ? 1 : 0;   // против компьютера — всегда со стороны человека
  return camMode === 'turn' ? G.turn : 0;
}
// opts: { instant, keepAz } — keepAz: не менять поворот (свободная камера), только наклон и расстояние
function setView(instant, keepAz) {
  const p = PRESETS[preset];
  const sph = new THREE.Spherical().setFromVector3(camera.position.clone().sub(controls.target));
  const az = keepAz && camera.position.lengthSq() ? sph.theta + rot : p.az + rot + viewSide() * Math.PI;
  rot = keepAz ? 0 : rot;
  const goal = { polar: p.polar, az, dist: p.dist };
  if (instant || !camera.position.lengthSq()) {
    camera.position.setFromSpherical(new THREE.Spherical(goal.dist, goal.polar, goal.az)); return;
  }
  let daz = goal.az - sph.theta; daz = Math.atan2(Math.sin(daz), Math.cos(daz));
  tween = { t: 0, dur: 0.9, from: { polar: sph.phi, az: sph.theta, dist: sph.radius }, to: { polar: goal.polar, az: sph.theta + daz, dist: goal.dist } };
}
// вид при старте партии — из настроек (Камера → «Вид при старте партии»)
function startPreset() {
  const v = FC.SET && FC.SET.view;
  if (!v || !PRESETS[v]) return;
  preset = v;
  for (const o of document.querySelectorAll('#views [data-preset]')) o.classList.toggle('on', o.dataset.preset === v);
}
function camTween(dt) {
  if (!tween) return;
  tween.t += dt; const k = easeInOut(Math.min(1, tween.t / tween.dur)), f = tween.from, g = tween.to;
  camera.position.setFromSpherical(new THREE.Spherical(f.dist + (g.dist - f.dist) * k, f.polar + (g.polar - f.polar) * k, f.az + (g.az - f.az) * k));
  if (k >= 1) tween = null;
}
function bindCameraUI() {
  const presetBtns = document.querySelectorAll('#views [data-preset]');
  for (const b of presetBtns) b.onclick = () => {
    preset = b.dataset.preset;
    for (const o of presetBtns) o.classList.toggle('on', o === b);
    if (camMode === 'free') setView(false, true); else { rot = 0; setView(); }
  };
  const turn = d => { if (camMode === 'free') { rot = d; setView(false, true); } else { rot += d; setView(); } };
  const zoom = f => { const p = PRESETS[preset]; p.dist = Math.min(24, Math.max(6, p.dist * f)); setView(false, camMode === 'free'); };
  const on = (id, fn) => { const el = document.getElementById(id); if (el) el.onclick = fn; };
  on('rotL', () => turn(-Math.PI / 2));
  on('rotR', () => turn(Math.PI / 2));
  for (const r of document.querySelectorAll('input[name="cammode"]')) {
    r.checked = r.value === camMode;
    r.onchange = () => {
      camMode = r.value;
      try { localStorage.setItem('fc.cam', camMode); } catch (e) { }
      rot = 0; setView();                 // сразу показать поле со стороны нужного игрока
    };
  }
  document.addEventListener('keydown', e => {
    if (e.ctrlKey || e.altKey || /INPUT|SELECT/.test(e.target.tagName)) return;
    const k = e.key.toLowerCase();
    if (k === 'q' || k === 'й') turn(-Math.PI / 2); else if (k === 'e' || k === 'у') turn(Math.PI / 2);
    else if (k === '+' || k === '=') zoom(1 / 1.15); else if (k === '-') zoom(1.15);
    else if ('123'.includes(k) && k) presetBtns[+k - 1].click();
  });
}

/* ---------- жеребьёвка: монетка подлетает над центром доски и падает стороной «Б» или «Ч» ---------- */
// гербы фракций для монетки (art/coins/<фракция>.jpg — чеканка с камнями/эмалью); грузятся заранее
const coinImg = {};
// объёмные гербы (Meshy): models/coins/<фракция>.glb — половинка монеты гербом к +Z, срез в z=0, диаметр 1
const COIN_3D = ['humans', 'orcs', 'demons', 'undead', 'dwarves'];
function loadCoinFaces() { for (const f of Object.keys(FC.FACTIONS)) { const im = new Image(); im.src = `art/coins/${f}.jpg`; coinImg[f] = im; } }
function coinFace(letter, fg, bg, faction) {
  const c = document.createElement('canvas'); c.width = c.height = 512;
  const g = c.getContext('2d'), im = faction && coinImg[faction];
  if (im && im.complete && im.naturalWidth) {
    g.drawImage(im, 0, 0, 512, 512);
    // маленькая метка стороны («Б»/«Ч») внизу, на ободке
    g.fillStyle = bg; g.strokeStyle = '#c08a4a'; g.lineWidth = 6;
    g.beginPath(); g.arc(256, 452, 40, 0, Math.PI * 2); g.fill(); g.stroke();
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 52px "Segoe UI",sans-serif';
    g.fillText(letter, 256, 456);
  } else {                                             // запасной вариант без картинки
    g.fillStyle = '#b8860b'; g.fillRect(0, 0, 512, 512);
    g.fillStyle = bg; g.beginPath(); g.arc(256, 256, 224, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#facc15'; g.lineWidth = 20; g.beginPath(); g.arc(256, 256, 224, 0, Math.PI * 2); g.stroke();
    g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 260px "Segoe UI",sans-serif';
    g.fillText(letter, 256, 272);
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t;
}
function coinToss(first, done) {
  if (!ready) {                                        // модели ещё грузятся (первое открытие сайта на телефоне) — показываем прогресс
    const b = document.getElementById('banner'); if (b) b.innerHTML = `⏳ Загрузка 3D-моделей… ${loadProg()} — после неё бросим монетку`;
    setTimeout(() => coinToss(first, done), 200); return;
  }
  const R = 0.62, G = FC.UI && FC.UI.G, fac = i => G && G.players && G.players[i] && G.players[i].faction;
  // сторона «Б» — герб фракции белых, сторона «Ч» — герб фракции чёрных
  const mA = fac(0) && models['coins/' + fac(0)], mB = fac(1) && models['coins/' + fac(1)];
  let coin, dispose;
  if (mA && mB && fac(0) !== fac(1)) {
    // объёмная монета: две половинки с гербами, спиной к спине (геометрия и материалы общие с кэшем моделей — не удаляем)
    coin = new THREE.Group();
    const half = (m, up) => { const s = m.scene.clone(true); s.scale.setScalar(2 * R); s.rotation.set(up ? -Math.PI / 2 : Math.PI / 2, 0, 0); return s; };
    coin.add(half(mA, true), half(mB, false));
    dispose = () => {};
  } else {                                             // плоская монета с картинками гербов (у фракции нет модели или фракции одинаковые)
    const rim = new THREE.MeshStandardMaterial({ color: 0x8a5a33, metalness: 0.75, roughness: 0.45, emissive: 0x2a1606, emissiveIntensity: 0.4 });
    const top = new THREE.MeshStandardMaterial({ map: coinFace('Б', '#111827', '#f3f4f6', fac(0)), metalness: 0.35, roughness: 0.5 });
    const bot = new THREE.MeshStandardMaterial({ map: coinFace('Ч', '#f3f4f6', '#111827', fac(1)), metalness: 0.35, roughness: 0.5 });
    coin = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 0.11, 64), [rim, top, bot]);
    coin.castShadow = true;
    dispose = () => { coin.geometry.dispose(); [rim, top, bot].forEach(m => { if (m.map) m.map.dispose(); m.dispose(); }); };
  }
  const c0 = cellPos(3.5, 3.5);
  // монетка в «подвесе», развёрнутом к камере, — чтобы буква читалась ровно, откуда бы ни смотрел игрок
  const holder = new THREE.Group();
  holder.position.set(c0.x, 0, c0.z);
  holder.rotation.y = Math.atan2(camera.position.x - c0.x, camera.position.z - c0.z) + Math.PI;
  holder.add(coin); fxGroup.add(holder);
  coin.position.set(0, 0.15, 0);
  const glow = glowSprite(0xffd76a, 0.1); glow.position.set(c0.x, 0.2, c0.z); fxGroup.add(glow);
  const D = 2.3, finalA = first === 0 ? 0 : Math.PI, spins = 7 * Math.PI * 2;
  anims.push({ t: 0, dur: D, f: k => {
    const h = Math.sin(Math.PI * k) * 3.4 * (1 - 0.15 * k);
    coin.position.y = 0.15 + h;
    coin.rotation.x = (spins + finalA) * easeOut(k);
    coin.rotation.z = Math.sin(k * 9) * 0.25 * (1 - k);
    glow.position.y = coin.position.y; glow.scale.setScalar(0.4 + h * 0.25); glow.material.opacity = 0.6 * Math.sin(Math.PI * k);
  }, end: () => {
    // приземление: лёгкий отскок, вспышка, затем монетка тает
    const ring = flat(new THREE.RingGeometry(0.5, 0.62, 48), new THREE.MeshBasicMaterial({ color: 0xffd76a, transparent: true, depthWrite: false, side: THREE.DoubleSide }), 0.05);
    ring.position.x = c0.x; ring.position.z = c0.z; fxGroup.add(ring);
    anims.push({ t: 0, dur: 0.7, f: k => { ring.scale.setScalar(1 + k * 2.2); ring.material.opacity = 1 - k; coin.position.y = 0.15 + Math.abs(Math.sin(k * Math.PI * 2)) * 0.25 * (1 - k); },
      end: () => { fxGroup.remove(ring); ring.geometry.dispose(); ring.material.dispose(); } });
    later(1.6, () => anims.push({ t: 0, dur: 0.45, f: k => { coin.scale.setScalar(Math.max(0.01, 1 - k)); coin.position.y = 0.15 + k * 0.6; }, end: () => {
      fxGroup.remove(holder, glow); dispose(); glow.material.dispose();
      if (done) done();
    } }));
  } });
}

// куда на экране смотрит направление доски (dx, dy) — угол в радианах (0 — вправо, +π/2 — вверх); для джойстика сдвига
function screenAngle(dx, dy) {
  if (!camera) return Math.atan2(dy, dx);
  const a = cellPos(3.5, 3.5).project(camera), b = cellPos(3.5 + dx, 3.5 + dy).project(camera);
  const aspect = renderer ? renderer.domElement.clientWidth / Math.max(1, renderer.domElement.clientHeight) : 1;
  return Math.atan2(b.y - a.y, (b.x - a.x) * aspect);
}
/* ---------- 2D-доска: пока она на экране, 3D-сцена на паузе ---------- */
let glActive = true;
function setActive(on) {                                 // 2D-режим: 3D-сцена не рисуется (экономит батарею и видеокарту)
  if (on === glActive || !renderer) return;
  glActive = on; renderer.setAnimationLoop(on ? tick : null);
  if (on) { clock.getDelta(); resize(); }
}
FC.GL = { _dev: { islands: (box) => { const out = []; boardGroup.traverse(o => { if (o.isMesh && o.geometry.index && o.geometry.attributes.uv && o.geometry.attributes.position.count > 5000) { o.updateMatrixWorld(true); const B = new THREE.Box3(new THREE.Vector3(...box.slice(0, 3)), new THREE.Vector3(...box.slice(3))); meshIslands(o).forEach(I => { if (B.containsPoint(I.c)) out.push({ n: I.tris.length, c: I.c.toArray().map(v => +v.toFixed(2)), min: I.box.min.toArray().map(v => +v.toFixed(2)), max: I.box.max.toArray().map(v => +v.toFixed(2)) }); }); } }); return out; },
  puzzles: () => puzzles, camera: () => camera, controls: () => controls, board: (a, b) => switchBoard([a, b], true),
    snap: (w = 640) => { renderer.render(scene, camera); const src = renderer.domElement, c = document.createElement('canvas'); c.width = w; c.height = Math.round(w * src.height / src.width); c.getContext('2d').drawImage(src, 0, 0, c.width, c.height); return c.toDataURL('image/jpeg', 0.72); } },   // для проверки головоломок из консоли
  render, coinToss, screenAngle, setActive,
  shotDelay: type => BOW_SHOOTERS.has(type) ? 0.7 : 0,   // звук лука ждёт, пока в 3D натянется тетива (щелчок тетивы — в момент выстрела)
  fxCount: () => fxGroup.children.length, hlCount: () => hlGroup.children.length,
  hlSnap: () => { const r = []; hlGroup.traverse(o => { if (o.material) r.push([o.material.opacity.toFixed(2), !!o.material.userData.slow, o.position.y.toFixed(3), o.parent && o.parent.position.x.toFixed(2)]); }); return r.slice(0, 6); },
  shot: () => { renderer.render(scene, camera); return renderer.domElement.toDataURL('image/jpeg', 0.6); },
  bowTest: (x, y, tx, ty, close) => {
    const se = [...pieces.values()].find(e => e.x === x && e.y === y); if (!se) return null;
    if (close) {                                         // крупный план для проверки: камера сбоку от линии выстрела
      const a = se.obj.position, b = cellPos(tx, ty), mid = a.clone().lerp(b, 0.35); mid.y = 0.6;
      const d = b.clone().sub(a).setY(0).normalize(), side = new THREE.Vector3(-d.z, 0, d.x);
      controls.minDistance = 1; controls.target.copy(mid); camera.position.copy(mid).addScaledVector(side, close).addScaledVector(d, -0.8); camera.position.y += close * 0.45;
    }
    return bowShot(se, { hits: [[tx, ty]] });
  },
  shotTest: (x, y, tx, ty, type, close) => {             // выстрел любой анимацией (type — тип стрелка) с любой фигуры, для автопроверки
    const se = [...pieces.values()].find(e => e.x === x && e.y === y); if (!se) return null;
    if (close) { const a = se.obj.position, b = cellPos(tx, ty), mid = a.clone().lerp(b, 0.5); mid.y = 0.5;
      const d = b.clone().sub(a).setY(0).normalize(), side = new THREE.Vector3(-d.z, 0, d.x);
      controls.minDistance = 1; controls.target.copy(mid); camera.position.copy(mid).addScaledVector(side, close); camera.position.y += close * 0.5; }
    return fireShot(Object.assign({}, se, { type }), { hits: [[tx, ty]] });
  },
  obTest: (x, y, tx, ty) => {                            // проверка «Трясины» на любых фигурах (цель тонет по-настоящему, только для автопроверки)
    const se = [...pieces.values()].find(e => e.x === x && e.y === y), te = [...pieces.values()].find(e => e.x === tx && e.y === ty);
    if (!se || !te) return null; const r = obeliskSink(se, { hits: [[tx, ty]] }); sinkLater(te.obj, r.impact); return r;
  } };   // fxCount, hlCount, hlSnap, shot, bowTest — для автопроверки
if (document.readyState === 'loading') window.addEventListener('DOMContentLoaded', init); else init();
