(() => {
'use strict';

const $ = id => document.getElementById(id);
const bn = v => String(v).replace(/\d/g, d => '০১২৩৪৫৬৭৮৯'[d]);
const rand = (a, b) => a + Math.random() * (b - a);
const pick = list => list[Math.floor(Math.random() * list.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

const LANES = [-5.25, -1.75, 1.75, 5.25];
const ROAD_HALF = 7.4;
const VIEW = 260;          // কত মিটার সামনে পর্যন্ত গাড়ি তৈরি হবে

// ---------- লেভেল ----------
// লেভেল n এর দূরত্ব = ২n কিমি। লেভেল যত বাড়ে, চ্যালেঞ্জ তত বাড়ে।
function levelConfig(n) {
  return {
    length: n * 2000,
    cruise: Math.min(145 + (n - 1) * 10, 210),        // কিমি/ঘণ্টা
    max: Math.min(230 + (n - 1) * 14, 320),
    traffic: Math.min(60 + (n - 1) * 4, 90),          // অন্য গাড়ির গতি
    reaction: Math.max(1.05 - (n - 1) * 0.09, 0.55),  // দুই সারি গাড়ির মাঝে সময় (সেকেন্ড)
    twoCars: Math.min(0.45 + (n - 1) * 0.1, 0.8),
    threeCars: Math.min(0.2 + (n - 1) * 0.11, 0.75),
    laneChange: Math.min(0.15 + (n - 1) * 0.1, 0.65),
    heavy: Math.min(0.2 + (n - 1) * 0.05, 0.45)
  };
}

const THEMES = [
  { sky: 0x87ceeb, ground: 0x4c9a3b, light: 1.0,  night: false }, // দিন
  { sky: 0xf59e6b, ground: 0x8a7b3a, light: 0.85, night: false }, // সন্ধ্যা
  { sky: 0x0b1533, ground: 0x16301f, light: 0.4,  night: true  }, // রাত
  { sky: 0xb8c4cc, ground: 0x607a55, light: 0.8,  night: false }, // কুয়াশা
  { sky: 0xe9c58b, ground: 0xc9a25c, light: 1.0,  night: false }  // মরুভূমি
];

// ---------- দৃশ্য ----------
const renderer = new THREE.WebGLRenderer({ canvas: $('game'), antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
const scene = new THREE.Scene();
scene.background = new THREE.Color();
scene.fog = new THREE.Fog(0xffffff, 70, 240);
const camera = new THREE.PerspectiveCamera(65, 1, 0.1, 600);

const hemi = new THREE.HemisphereLight(0xffffff, 0x445533, 0.7);
const sun = new THREE.DirectionalLight(0xffffff, 0.8);
sun.position.set(30, 60, 20);
scene.add(hemi, sun);

function resize() {
  const w = window.innerWidth || 1, h = window.innerHeight || 1;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = w < h ? 80 : 65;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

const matCache = {};
function mat(color, glow) {
  const key = color + (glow ? 'g' : '');
  if (!matCache[key]) {
    matCache[key] = glow
      ? new THREE.MeshBasicMaterial({ color })
      : new THREE.MeshLambertMaterial({ color });
  }
  return matCache[key];
}
const boxGeo = new THREE.BoxGeometry(1, 1, 1);
function box(parent, w, h, d, color, x, y, z, glow) {
  const m = new THREE.Mesh(boxGeo, mat(color, glow));
  m.scale.set(w, h, d);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

// রাস্তা ও মাঠ
const groundMat = new THREE.MeshLambertMaterial({ color: 0x4c9a3b });
const ground = new THREE.Mesh(new THREE.PlaneGeometry(600, 700), groundMat);
ground.rotation.x = -Math.PI / 2;
ground.position.set(0, -0.05, -250);
scene.add(ground);

const road = new THREE.Mesh(new THREE.PlaneGeometry(ROAD_HALF * 2, 700), mat(0x2f3238));
road.rotation.x = -Math.PI / 2;
road.position.z = -250;
scene.add(road);
box(scene, 0.22, 0.02, 700, 0xffffff, -ROAD_HALF + 0.3, 0.01, -250);
box(scene, 0.22, 0.02, 700, 0xffffff, ROAD_HALF - 0.3, 0.01, -250);

// চলমান জিনিস: লেনের দাগ, কার্ব, গাছ, ল্যাম্প, পাহাড়
const scrollers = [];
function addScroller(obj, z, span) {
  obj.position.z = z;
  scene.add(obj);
  scrollers.push({ obj, span });
}
for (let i = 0; i < 30; i++) {
  const g = new THREE.Group();
  for (const x of [-3.5, 0, 3.5]) box(g, 0.18, 0.02, 4, 0xf8fafc, x, 0.02, 0);
  addScroller(g, 10 - i * 10, 300);
}
for (let i = 0; i < 75; i++) {
  const g = new THREE.Group();
  const c = i % 2 ? 0xdc2626 : 0xf1f5f9;
  box(g, 0.6, 0.18, 4, c, -ROAD_HALF - 0.3, 0.09, 0);
  box(g, 0.6, 0.18, 4, c, ROAD_HALF + 0.3, 0.09, 0);
  addScroller(g, 10 - i * 4, 300);
}

const trunkGeo = new THREE.CylinderGeometry(0.25, 0.35, 2, 6);
const leafGeo = new THREE.ConeGeometry(1.7, 3.8, 7);
function makeTree() {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(trunkGeo, mat(0x6b4423));
  trunk.position.y = 1;
  const leaf = new THREE.Mesh(leafGeo, mat(pick([0x166534, 0x15803d, 0x3f6212])));
  leaf.position.y = 3.6;
  g.add(trunk, leaf);
  g.scale.setScalar(rand(0.8, 1.5));
  return g;
}
for (let i = 0; i < 90; i++) {
  const t = makeTree();
  t.position.x = (i % 2 ? 1 : -1) * rand(12, 38);
  addScroller(t, 10 - rand(0, 300), 300);
}

const lampBulbs = new THREE.MeshBasicMaterial({ color: 0xfff3b0 });
for (let i = 0; i < 10; i++) {
  const g = new THREE.Group();
  const side = i % 2 ? 1 : -1;
  box(g, 0.18, 6, 0.18, 0x94a3b8, side * 9, 3, 0);
  box(g, 1.8, 0.12, 0.18, 0x94a3b8, side * 8.2, 6, 0);
  const bulb = new THREE.Mesh(boxGeo, lampBulbs);
  bulb.scale.set(0.6, 0.2, 0.35);
  bulb.position.set(side * 7.4, 5.9, 0);
  g.add(bulb);
  addScroller(g, 10 - i * 30, 300);
}

const hillGeo = new THREE.ConeGeometry(1, 1, 6);
for (let i = 0; i < 30; i++) {
  const h = new THREE.Mesh(hillGeo, mat(pick([0x64748b, 0x52735a, 0x7c6f64])));
  const height = rand(18, 46);
  h.scale.set(rand(24, 44), height, rand(20, 36));
  h.position.set((i % 2 ? 1 : -1) * rand(75, 130), height / 2 - 1, 0);
  addScroller(h, 10 - i * 11, 330);
}

// ফিনিশ গেট
const finish = new THREE.Group();
box(finish, 0.5, 7, 0.5, 0xf8fafc, -ROAD_HALF - 0.6, 3.5, 0);
box(finish, 0.5, 7, 0.5, 0xf8fafc, ROAD_HALF + 0.6, 3.5, 0);
for (let i = 0; i < 20; i++) {
  for (let j = 0; j < 2; j++) {
    const c = (i + j) % 2 ? 0x111111 : 0xffffff;
    box(finish, 0.82, 0.7, 0.3, c, -7.8 + i * 0.82, 6 + j * 0.7, 0, true);
    box(finish, 0.74, 0.02, 0.8, c, -7.03 + i * 0.74, 0.04, j * 0.8, true);
  }
}
scene.add(finish);

// ---------- বাইক ----------
const wheelGeo = new THREE.TorusGeometry(0.42, 0.15, 10, 22);
function makeWheel(parent, z) {
  const w = new THREE.Group();
  const tyre = new THREE.Mesh(wheelGeo, mat(0x111111));
  tyre.rotation.y = Math.PI / 2;
  w.add(tyre);
  box(w, 0.08, 0.74, 0.08, 0xcbd5e1, 0, 0, 0);
  box(w, 0.08, 0.08, 0.74, 0xcbd5e1, 0, 0, 0);
  w.position.set(0, 0.57, z);
  parent.add(w);
  return w;
}
const bike = new THREE.Group();
const body = new THREE.Group();
bike.add(body);
const wheels = [makeWheel(body, 0.85), makeWheel(body, -0.85)];
box(body, 0.42, 0.4, 1.35, 0xdc2626, 0, 0.9, 0);
box(body, 0.46, 0.32, 0.6, 0xef4444, 0, 1.18, -0.3);
box(body, 0.34, 0.14, 0.7, 0x111111, 0, 1.15, 0.38);
box(body, 0.4, 0.3, 0.45, 0x334155, 0, 0.62, -0.05);
box(body, 0.12, 0.12, 0.8, 0x94a3b8, 0.3, 0.55, 0.65);
box(body, 0.1, 0.9, 0.1, 0xcbd5e1, 0, 0.95, -0.82).rotation.x = 0.4;
box(body, 0.95, 0.08, 0.08, 0x111111, 0, 1.42, -0.62);
box(body, 0.26, 0.18, 0.1, 0xfef9c3, 0, 1.2, -0.9, true);
box(body, 0.22, 0.12, 0.08, 0xff3030, 0, 1.1, 0.8, true);
// আরোহী
box(body, 0.5, 0.75, 0.36, 0x1d4ed8, 0, 1.72, 0.12).rotation.x = -0.5;
const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.27, 16, 12), mat(0xfacc15));
helmet.position.set(0, 2.24, -0.2);
body.add(helmet);
box(body, 0.34, 0.12, 0.1, 0x0f172a, 0, 2.24, -0.44);
for (const s of [-1, 1]) {
  box(body, 0.13, 0.13, 0.7, 0x1d4ed8, s * 0.32, 1.68, -0.33).rotation.x = -0.4;
  box(body, 0.18, 0.2, 0.6, 0x1f2937, s * 0.28, 1.2, 0.12).rotation.x = 0.35;
  box(body, 0.16, 0.6, 0.18, 0x1f2937, s * 0.3, 0.88, -0.1);
}
scene.add(bike);

const headlight = new THREE.SpotLight(0xfff5cc, 0, 90, 0.55, 0.6);
headlight.position.set(0, 2, -1);
headlight.target.position.set(0, 0, -30);
bike.add(headlight, headlight.target);

// ---------- অন্য গাড়ি ----------
const carWheelGeo = new THREE.CylinderGeometry(0.4, 0.4, 0.3, 12);
function addWheels(g, halfW, zs) {
  for (const z of zs) for (const s of [-1, 1]) {
    const w = new THREE.Mesh(carWheelGeo, mat(0x111111));
    w.rotation.z = Math.PI / 2;
    w.position.set(s * halfW, 0.4, z);
    g.add(w);
  }
}
function makeVehicle(heavy) {
  const g = new THREE.Group();
  const color = pick([0x2563eb, 0xf59e0b, 0x16a34a, 0x9333ea, 0xe2e8f0, 0x0891b2, 0xdb2777]);
  let halfW, halfL, rear;
  if (heavy) {
    halfW = 1.2; halfL = 4.2; rear = 4.2;
    box(g, 2.4, 2.4, 5.8, color, 0, 2.05, 1.25);
    box(g, 2.3, 1.9, 2.1, 0xdc2626, 0, 1.6, -3.05);
    box(g, 2.1, 0.7, 0.1, 0x0f172a, 0, 2.05, -4.12);
    box(g, 2.2, 0.35, 8.2, 0x1f2937, 0, 0.7, 0);
    addWheels(g, 1.1, [-3, 1.6, 3.2]);
  } else {
    halfW = 0.98; halfL = 2.1; rear = 2.1;
    box(g, 1.95, 0.7, 4.2, color, 0, 0.8, 0);
    box(g, 1.7, 0.65, 2.1, 0x1e293b, 0, 1.45, 0.15);
    box(g, 1.75, 0.12, 1.8, color, 0, 1.83, 0.2);
    addWheels(g, 0.9, [-1.35, 1.35]);
  }
  const blinkers = [];
  for (const s of [-1, 1]) {
    box(g, 0.4, 0.2, 0.08, 0xff2222, s * (halfW - 0.35), 0.9, rear + 0.03, true);
    const b = box(g, 0.28, 0.28, 0.12, 0xffb000, s * (halfW - 0.05), 1.2, rear + 0.04, true);
    b.visible = false;
    blinkers.push(b);
  }
  return { mesh: g, halfW, halfL, blinkers };
}

// ---------- অবস্থা ----------
const S = {
  mode: 'menu',        // menu | play | pause | crashing | crashed | ad | level
  level: 1,
  cfg: levelConfig(1),
  dist: 0,             // এই লেভেলে কত মিটার
  speed: 0,            // কিমি/ঘণ্টা
  lane: 1,
  x: LANES[1],
  lifeUsed: false,
  invincible: 0,
  crashT: 0,
  nextRow: 0,
  safeLane: 1,
  time: 0
};
let cars = [];
const keys = { gas: false, brake: false };

function clearCars() {
  for (const c of cars) scene.remove(c.mesh);
  cars = [];
}

// প্রতিটি সারিতে অন্তত একটি লেন খালি থাকে, আর খালি লেন একবারে এক ঘরের বেশি সরে না।
function spawnRow(at) {
  const c = S.cfg;
  // খালি লেন প্রায় প্রতি সারিতেই সরে যায়, তাই বারবার লেন বদলাতে হয়
  let shift = pick([-1, -1, 0, 1, 1]);
  if (S.safeLane + shift < 0 || S.safeLane + shift > 3) shift = -shift;
  S.safeLane += shift;
  const r = Math.random();
  const count = r < c.threeCars ? 3 : r < c.threeCars + c.twoCars ? 2 : 1;
  const free = [0, 1, 2, 3].filter(l => l !== S.safeLane).sort(() => Math.random() - 0.5);
  let longest = 0;
  for (const lane of free.slice(0, count)) {
    const v = makeVehicle(Math.random() < c.heavy);
    Object.assign(v, { s: at, lane, x: LANES[lane], safe: S.safeLane, signal: 0, target: lane });
    v.willChange = Math.random() < c.laneChange;
    v.mesh.position.x = v.x;
    scene.add(v.mesh);
    cars.push(v);
    longest = Math.max(longest, v.halfL * 2);
  }
  const rel = (c.max - c.traffic) / 3.6;
  // লেভেলের শেষের দিকে সারিগুলো আরও ঘন হয়
  const ramp = 1.1 - 0.2 * clamp(at / c.length, 0, 1);
  return at + rel * c.reaction * ramp * rand(1, 1.15) + longest + 3;
}

function fillTraffic() {
  // S.nextRow হলো গাড়ির নিজস্ব ফ্রেমে (traffic offset সহ) পরের সারির অবস্থান
  while (S.nextRow - S.trafficShift < S.dist + VIEW) {
    const at = S.nextRow - S.trafficShift;
    if (at > S.cfg.length - 60) break;
    S.nextRow = spawnRow(at) + S.trafficShift;
  }
}

function canMoveTo(car, lane) {
  if (lane < 0 || lane > 3 || lane === car.safe) return false;
  return !cars.some(o => o !== car && (o.lane === lane || o.target === lane) && Math.abs(o.s - car.s) < 22);
}

function updateCars(dt) {
  const move = S.cfg.traffic / 3.6 * dt;
  S.trafficShift -= move;
  for (const c of cars) {
    c.s += move;
    const ahead = c.s - S.dist;
    if (c.willChange && ahead < 120 && ahead > 60) {
      c.willChange = false;
      const options = [c.lane - 1, c.lane + 1].filter(l => canMoveTo(c, l));
      if (options.length) { c.target = pick(options); c.signal = 0.7; }
    }
    if (c.target !== c.lane) {
      const dir = Math.sign(c.target - c.lane);
      c.signal -= dt;
      c.blinkers[dir < 0 ? 0 : 1].visible = Math.floor(S.time * 8) % 2 === 0;
      if (c.signal <= 0) {
        const tx = LANES[c.target];
        c.x += clamp(tx - c.x, -4.5 * dt, 4.5 * dt);
        if (Math.abs(tx - c.x) < 0.01) {
          c.lane = c.target;
          c.blinkers.forEach(b => { b.visible = false; });
        }
      }
    }
  }
  cars = cars.filter(c => {
    if (c.s - S.dist < -25) { scene.remove(c.mesh); return false; }
    return true;
  });
}

function placeCars() {
  for (const c of cars) c.mesh.position.set(c.x, 0, -(c.s - S.dist));
}

// ---------- শব্দ ----------
let audio = null, engine = null, engineGain = null, muted = false;
function initAudio() {
  if (audio) { audio.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  audio = new AC();
  engine = audio.createOscillator();
  engine.type = 'sawtooth';
  const filter = audio.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 500;
  engineGain = audio.createGain();
  engineGain.gain.value = 0;
  engine.connect(filter).connect(engineGain).connect(audio.destination);
  engine.start();
}
function updateAudio() {
  if (!audio) return;
  const on = S.mode === 'play' && !muted;
  engine.frequency.setTargetAtTime(45 + (S.speed % 75) * 0.9 + S.speed * 0.25, audio.currentTime, 0.05);
  engineGain.gain.setTargetAtTime(on ? 0.05 : 0, audio.currentTime, 0.05);
}
function beep(freq, dur, type) {
  if (!audio || muted) return;
  const o = audio.createOscillator(), g = audio.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, audio.currentTime);
  o.frequency.exponentialRampToValueAtTime(freq * (type === 'square' ? 0.25 : 2), audio.currentTime + dur);
  g.gain.setValueAtTime(0.2, audio.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + dur);
  o.connect(g).connect(audio.destination);
  o.start();
  o.stop(audio.currentTime + dur);
}

// ---------- ক্র্যাশ ইফেক্ট ----------
const sparks = [];
for (let i = 0; i < 60; i++) {
  const p = box(scene, 0.16, 0.16, 0.16, pick([0xff4d00, 0xffd000, 0x666666]), 0, -5, 0, true);
  p.visible = false;
  sparks.push({ mesh: p, v: new THREE.Vector3() });
}
function burst() {
  for (const p of sparks) {
    p.mesh.visible = true;
    p.mesh.position.set(S.x, 1.2, -0.8);
    p.v.set(rand(-7, 7), rand(2, 11), rand(-7, 7));
  }
}
function updateSparks(dt) {
  for (const p of sparks) {
    if (!p.mesh.visible) continue;
    p.v.y -= 20 * dt;
    p.mesh.position.addScaledVector(p.v, dt);
    if (p.mesh.position.y < 0) p.mesh.visible = false;
  }
}

// ---------- UI ----------
const screens = ['screenStart', 'screenPause', 'screenLevel', 'screenCrash'];
function show(id) {
  screens.forEach(s => $(s).classList.toggle('hidden', s !== id));
}
function setPlayingUI(on) {
  $('hud').classList.toggle('hidden', !on);
  $('touch').classList.toggle('hidden', !on);
}
let toastTimer;
function toast(text) {
  $('toast').textContent = text;
  $('toast').classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').classList.remove('show'), 1800);
}
function updateHud() {
  $('hudLevel').textContent = bn(S.level);
  $('hudDist').textContent = bn((Math.min(S.dist, S.cfg.length) / 1000).toFixed(2));
  $('hudGoal').textContent = bn(S.cfg.length / 1000);
  $('hudBar').style.width = Math.min(100, S.dist / S.cfg.length * 100) + '%';
  $('hudSpeed').textContent = bn(Math.round(S.speed));
}

function applyTheme(level) {
  const t = THEMES[(level - 1) % THEMES.length];
  scene.background.setHex(t.sky);
  scene.fog.color.setHex(t.sky);
  groundMat.color.setHex(t.ground);
  hemi.intensity = 0.75 * t.light;
  sun.intensity = 0.8 * t.light;
  headlight.intensity = t.night ? 2.2 : 0;
  lampBulbs.color.setHex(t.night ? 0xfff3b0 : 0xd1d5db);
}

function resetBike() {
  body.rotation.set(0, 0, 0);
  body.position.set(0, 0, 0);
  bike.visible = true;
}

// ---------- খেলার ধাপ ----------
function startLevel(n) {
  S.level = n;
  S.cfg = levelConfig(n);
  S.dist = 0;
  S.speed = 60;
  S.lane = 1;
  S.x = LANES[1];
  S.safeLane = 1;
  S.trafficShift = 0;
  S.nextRow = 90;
  S.invincible = 0;
  keys.gas = keys.brake = false;
  clearCars();
  resetBike();
  applyTheme(n);
  fillTraffic();
  S.mode = 'play';
  show(null);
  setPlayingUI(true);
  updateHud();
  toast('লেভেল ' + bn(n) + ' — ' + bn(n * 2) + ' কিমি');
}

function newAttempt(level) {
  S.lifeUsed = false;
  startLevel(level);
}

function crash() {
  S.mode = 'crashing';
  S.crashT = 0;
  burst();
  beep(220, 0.7, 'square');
}

function showCrashScreen() {
  S.mode = 'crashed';
  setPlayingUI(false);
  $('toast').classList.remove('show');
  $('crashInfo').textContent = 'লেভেল ' + bn(S.level) + ' — ' + bn((S.dist / 1000).toFixed(2)) + ' / ' + bn(S.cfg.length / 1000) + ' কিমি';
  // প্রথম ক্র্যাশে লাইফ বাটন, দ্বিতীয় ক্র্যাশে শুধু Play Again
  $('btnLife').classList.toggle('hidden', S.lifeUsed);
  show('screenCrash');
}

function revive() {
  S.lifeUsed = true;
  // সামনের গাড়ি সরিয়ে দেওয়া হয়, যাতে ফিরেই আবার ক্র্যাশ না হয়
  cars = cars.filter(c => {
    if (c.s - S.dist < 80) { scene.remove(c.mesh); return false; }
    return true;
  });
  resetBike();
  S.speed = 60;
  S.invincible = 3;
  S.x = LANES[S.lane];
  keys.gas = keys.brake = false;
  S.mode = 'play';
  show(null);
  setPlayingUI(true);
  toast('লাইফ পেয়েছ! ❤');
}

function completeLevel() {
  S.mode = 'level';
  clearCars();
  resetBike();
  beep(440, 0.6, 'triangle');
  setPlayingUI(false);
  $('levelTitle').textContent = '🏁 লেভেল ' + bn(S.level) + ' সম্পন্ন!';
  $('levelNext').textContent = 'পরের লেভেল ' + bn(S.level + 1) + ': ' + bn((S.level + 1) * 2) + ' কিমি — আরও কঠিন!';
  show('screenLevel');
}

function togglePause() {
  if (S.mode === 'play') { S.mode = 'pause'; show('screenPause'); }
  else if (S.mode === 'pause') { S.mode = 'play'; show(null); }
}

function steer(dir) {
  if (S.mode !== 'play') return;
  S.lane = clamp(S.lane + dir, 0, 3);
}

// ---------- ইনপুট ----------
window.addEventListener('keydown', e => {
  const k = e.key.toLowerCase();
  if (k.startsWith('arrow')) e.preventDefault();
  if ((k === 'arrowleft' || k === 'a') && !e.repeat) steer(-1);
  if ((k === 'arrowright' || k === 'd') && !e.repeat) steer(1);
  if (k === 'arrowup' || k === 'w') keys.gas = true;
  if (k === 'arrowdown' || k === 's') keys.brake = true;
  if ((k === 'p' || k === 'escape') && !e.repeat) togglePause();
});
window.addEventListener('keyup', e => {
  const k = e.key.toLowerCase();
  if (k === 'arrowup' || k === 'w') keys.gas = false;
  if (k === 'arrowdown' || k === 's') keys.brake = false;
});
document.querySelectorAll('#touch button').forEach(btn => {
  const k = btn.dataset.key;
  btn.addEventListener('pointerdown', e => {
    e.preventDefault();
    if (k === 'left') steer(-1);
    else if (k === 'right') steer(1);
    else keys[k] = true;
  });
  for (const type of ['pointerup', 'pointercancel', 'pointerleave']) {
    btn.addEventListener(type, () => { if (k in keys) keys[k] = false; });
  }
});

function onClick(id, fn) {
  $(id).addEventListener('click', () => { $(id).blur(); fn(); });
}
onClick('btnStart', () => { initAudio(); newAttempt(1); });
onClick('btnResume', togglePause);
onClick('btnPause', togglePause);
onClick('btnSound', () => { muted = !muted; $('btnSound').textContent = muted ? '🔇' : '🔊'; });
onClick('btnNext', () => startLevel(S.level + 1));
onClick('btnAgain', () => newAttempt(S.level));   // বর্তমান লেভেল আবার শুরু
onClick('btnLife', () => {
  if (S.mode !== 'crashed' || S.lifeUsed) return;
  S.mode = 'ad';
  show(null);
  showRewardedAd(revive);
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden && S.mode === 'play') togglePause();
});

// ---------- লুপ ----------
function scrollWorld(meters) {
  for (const { obj, span } of scrollers) {
    obj.position.z += meters;
    if (obj.position.z > 20) obj.position.z -= span;
  }
  for (const w of wheels) w.rotation.x -= meters / 0.57;
}

function update(dt) {
  if (S.mode === 'pause') return;
  S.time += dt;
  let shake = 0;

  if (S.mode === 'play') {
    const c = S.cfg;
    const target = keys.brake ? c.traffic + 45 : keys.gas ? c.max : c.cruise;
    const rate = keys.brake ? 130 : keys.gas ? 60 : 45;
    S.speed += clamp(target - S.speed, -rate * dt, rate * dt);
    const step = S.speed / 3.6 * dt;
    S.dist += step;
    scrollWorld(step);

    const tx = LANES[S.lane];
    const before = S.x;
    S.x += (tx - S.x) * Math.min(1, dt * 12);
    const lean = clamp(-(S.x - before) / dt * 0.035, -0.55, 0.55);
    body.rotation.z += (lean - body.rotation.z) * Math.min(1, dt * 14);
    body.position.y = Math.sin(S.time * 38) * 0.012;

    updateCars(dt);
    fillTraffic();

    S.invincible = Math.max(0, S.invincible - dt);
    bike.visible = S.invincible <= 0 || Math.floor(S.time * 10) % 2 === 0;

    if (S.invincible <= 0 && cars.some(v =>
        Math.abs(v.x - S.x) < v.halfW + 0.3 && Math.abs(v.s - S.dist) < v.halfL + 1.1)) {
      bike.visible = true;
      crash();
    } else if (S.dist >= c.length) {
      completeLevel();
    }
    updateHud();
  } else if (S.mode === 'crashing') {
    S.crashT += dt;
    const t = Math.min(S.crashT, 1.2);
    body.rotation.z = Math.min(t * 4, Math.PI / 2) * (S.lane < 2 ? 1 : -1);
    body.rotation.y = t * 3.2;
    body.position.y = Math.abs(Math.sin(t * 7)) * (1.2 - t) * 1.3 + Math.min(t, 0.35);
    shake = Math.max(0, 0.7 - S.crashT) * 0.6;
    $('flash').style.opacity = Math.max(0, 0.55 - S.crashT);
    S.speed = 0;
    if (S.crashT > 1.4) showCrashScreen();
  } else if (S.mode === 'menu' || S.mode === 'level') {
    scrollWorld(14 * dt);
    if (S.mode === 'level') S.dist += 14 * dt;
  }

  updateSparks(dt);
  placeCars();
  finish.position.z = -(S.cfg.length - S.dist);
  finish.visible = S.mode !== 'menu' && finish.position.z > -VIEW && finish.position.z < 20;
  bike.position.x = S.x;

  const portrait = camera.aspect < 1;
  camera.position.set(S.x * 0.7 + rand(-shake, shake), (portrait ? 4.8 : 4.1) + rand(-shake, shake), portrait ? 7.4 : 6.6);
  camera.lookAt(S.x * 0.8, 1.2, -9);
  updateAudio();
}

S.trafficShift = 0;
applyTheme(1);

let last = performance.now();
function loop(now) {
  const dt = clamp((now - last) / 1000, 0.001, 0.05);
  last = now;
  update(dt);
  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

// পরীক্ষার জন্য
window.__game = { S, update, steer, startLevel, levelConfig, cars: () => cars };
})();
