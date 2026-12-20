// Mega Città - mod 3D di Cmod (admin_2D). Modelli: Kenney (CC0).
import * as THREE from 'three';
import { GLTFLoader } from './lib/loaders/GLTFLoader.js';
import * as SkeletonUtils from './lib/utils/SkeletonUtils.js';

// ---------------- impostazioni città ----------------
const T = 10, EVERY = 6, TILES = 84, SIZE = TILES * T;          // città 840 x 840 metri
const LINES = []; for (let i = 0; i < TILES; i += EVERY) LINES.push(i * T + T / 2); // centri delle strade
const CENTER = SIZE / 2;
let seed = 12345; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
const pick = (a) => a[Math.floor(rnd() * a.length)];
const $ = (id) => document.getElementById(id);

// ---------------- three.js ----------------
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(renderer.domElement);
const scene = new THREE.Scene();
const SKY_DAY = new THREE.Color('#8fd3ff'), SKY_NIGHT = new THREE.Color('#0b1030'), SKY_SET = new THREE.Color('#ff9f6e');
scene.background = SKY_DAY.clone(); scene.fog = new THREE.Fog(SKY_DAY.clone(), 120, 420);
const camera = new THREE.PerspectiveCamera(60, 1, 0.5, 1200);
const hemi = new THREE.HemisphereLight(0xffffff, 0x8899aa, 1.8); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffffff, 2.2); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -90, right: 90, top: 90, bottom: -90, near: 1, far: 400 }); sun.shadow.bias = -0.0005;
scene.add(sun, sun.target);
function fit() { renderer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', fit); fit();

// ---------------- caricamento modelli ----------------
const LIST = {
  chars: ['character-male-a', 'character-male-b', 'character-male-c', 'character-male-d', 'character-male-e', 'character-male-f', 'character-male-g', 'character-female-a', 'character-female-b', 'character-female-c', 'character-female-d', 'character-female-e', 'character-female-f', 'character-worker', 'character-robot', 'character-alien', 'character-knight', 'character-soldier'],
  roads: ['road-straight', 'road-crossroad', 'light-square'],
  com: ['building-a', 'building-b', 'building-c', 'building-d', 'building-e', 'building-f', 'building-g', 'building-h', 'building-i', 'building-j', 'building-k', 'building-l', 'building-m', 'building-n', 'building-skyscraper-a', 'building-skyscraper-b', 'building-skyscraper-c', 'building-skyscraper-d', 'building-skyscraper-e', 'detail-awning-wide', 'detail-parasol-a'],
  ind: ['building-a', 'building-c', 'building-e', 'building-g', 'building-i', 'building-k', 'building-m', 'building-o', 'building-q', 'building-s', 'water-tower', 'shipping-container-a', 'shipping-container-b', 'shipping-container-c'],
  sub: ['building-type-a', 'building-type-b', 'building-type-c', 'building-type-d', 'building-type-e', 'building-type-f', 'building-type-g', 'building-type-h', 'building-type-i', 'building-type-j', 'building-type-k', 'building-type-l', 'building-type-m', 'building-type-n', 'building-type-o', 'building-type-p', 'building-type-q', 'building-type-r', 'building-type-s', 'building-type-t', 'building-type-u', 'tree-large', 'tree-small', 'planter', 'fence-1x3'],
  cars: ['sedan', 'sedan-sports', 'suv', 'suv-luxury', 'taxi', 'van', 'police', 'truck', 'delivery', 'garbage-truck', 'hatchback-sports', 'ambulance', 'firetruck'],
  train: ['railroad-straight', 'train-diesel-a', 'train-carriage-box', 'train-carriage-container-blue', 'train-carriage-container-red', 'train-carriage-tank'],
  boats: ['boat-sail-a', 'boat-speed-a', 'boat-speed-c', 'boat-fishing-small', 'boat-row-small', 'ship-large', 'ship-ocean-liner', 'ship-cargo-a', 'buoy'],
};
const M = {}; // "pack/nome" -> { scene, anims, box }
async function loadAll() {
  const loader = new GLTFLoader(), jobs = [];
  let done = 0; const total = Object.values(LIST).reduce((a, b) => a + b.length, 0);
  for (const [pack, names] of Object.entries(LIST)) for (const n of names) jobs.push(new Promise((ok) => loader.load(`assets/${pack}/${n}.glb`, (g) => {
    g.scene.updateMatrixWorld(true);
    M[pack + '/' + n] = { scene: g.scene, anims: g.animations, box: new THREE.Box3().setFromObject(g.scene) };
    $('bar').firstElementChild.style.width = (++done / total * 100) + '%'; ok();
  }, undefined, () => { done++; ok(); })));
  await Promise.all(jobs);
}

// matrice che mette il modello con la base in (x,z), ruotato e ridimensionato (fx = larghezza, fz = profondità; h = altezza, se 0 proporzionale)
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _v = new THREE.Vector3(), _s = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0);
function place(key, x, z, rot, fx, fz, h, y = 0) {
  const b = M[key].box, size = b.getSize(new THREE.Vector3());
  let sx = fx / size.x, sz = fz / size.z; const uni = Math.min(sx, sz);
  if (!fz) sx = sz = fx / Math.max(size.x, size.z);
  else { sx = sz = uni; }
  const sy = h ? h / size.y : sx;
  const off = new THREE.Matrix4().makeTranslation(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2);
  _m.compose(_v.set(x, y, z), _q.setFromAxisAngle(_up, rot), _s.set(sx, sy, sz));
  return { m: _m.clone().multiply(off), w: size.x * sx, d: size.z * sz, h: size.y * sy };
}
// tanti oggetti uguali disegnati insieme (veloce anche con migliaia di palazzi)
const INST = {};
function addInst(key, matrix) { (INST[key] = INST[key] || []).push(matrix); }
function buildInstances() {
  for (const [key, mats] of Object.entries(INST)) {
    const root = M[key].scene;
    root.traverse((o) => {
      if (!o.isMesh) return;
      const im = new THREE.InstancedMesh(o.geometry, o.material, mats.length);
      const local = o.matrixWorld;
      mats.forEach((m, i) => im.setMatrixAt(i, _m.copy(m).multiply(local)));
      im.castShadow = !/road|railroad/.test(key); im.receiveShadow = true;
      im.computeBoundingSphere();
      scene.add(im);
    });
  }
}

// ---------------- mappa della città ----------------
const isRoad = (i) => i % EVERY === 0;
const blocks = []; // {x0,z0,x1,z1,cx,cz,zone}
const solids = []; // rettangoli dove non si passa {x0,z0,x1,z1}
const specials = []; // negozi e uffici {type,name,x,z,door:{x,z},color}
const doors = [];    // porte delle case (consegne)
const planters = []; // piante (giardiniere)
const mapCanvas = document.createElement('canvas'); mapCanvas.width = mapCanvas.height = 1024;
const mc = mapCanvas.getContext('2d');
const MS = 1024 / (SIZE + 260); // scala minimappa (comprende porto)
function buildCity() {
  // terreno
  const grass = new THREE.Mesh(new THREE.PlaneGeometry(3000, 3000), new THREE.MeshStandardMaterial({ color: '#6cc46c' }));
  grass.rotation.x = -Math.PI / 2; grass.position.set(CENTER, -0.05, CENTER); grass.receiveShadow = true; scene.add(grass);
  const asphalt = new THREE.Mesh(new THREE.PlaneGeometry(SIZE, SIZE), new THREE.MeshStandardMaterial({ color: '#7b8794' }));
  asphalt.rotation.x = -Math.PI / 2; asphalt.position.set(CENTER, -0.02, CENTER); asphalt.receiveShadow = true; scene.add(asphalt);
  // mare (porto a est)
  const water = new THREE.Mesh(new THREE.PlaneGeometry(400, 1400), new THREE.MeshStandardMaterial({ color: '#2f80ed', roughness: 0.2, metalness: 0.3, transparent: true, opacity: 0.92 }));
  water.rotation.x = -Math.PI / 2; water.position.set(SIZE + 230, 0.05, CENTER); scene.add(water);
  mc.fillStyle = '#5fb35f'; mc.fillRect(0, 0, 1024, 1024);
  mc.fillStyle = '#2f80ed'; mc.fillRect((SIZE + 30) * MS, 0, 400 * MS, 1024);
  // strade
  for (let i = 0; i < TILES; i++) for (let j = 0; j < TILES; j++) {
    const ri = isRoad(i), rj = isRoad(j); if (!ri && !rj) continue;
    const x = i * T + T / 2, z = j * T + T / 2;
    if (ri && rj) addInst('roads/road-crossroad', place('roads/road-crossroad', x, z, 0, T, T, 0.2).m);
    else addInst('roads/road-straight', place('roads/road-straight', x, z, ri ? 0 : Math.PI / 2, T, T, 0.2).m);
    mc.fillStyle = '#9aa5b1'; mc.fillRect(i * T * MS, j * T * MS, T * MS + 1, T * MS + 1);
    if (ri && rj && (i + j) % (EVERY * 2) === 0) addInst('roads/light-square', place('roads/light-square', x + T * 0.55, z + T * 0.55, Math.PI / 4, 0, 0, 7).m);
  }
  // isolati
  const blockMat = new THREE.MeshStandardMaterial({ color: '#cfd6de' }), parkMat = new THREE.MeshStandardMaterial({ color: '#7fd17f' });
  const B = (EVERY - 1) * T;
  for (let bi = 0; bi * EVERY + EVERY < TILES; bi++) for (let bj = 0; bj * EVERY + EVERY < TILES; bj++) {
    const x0 = (bi * EVERY + 1) * T, z0 = (bj * EVERY + 1) * T, cx = x0 + B / 2, cz = z0 + B / 2;
    const d = Math.hypot(cx - CENTER, cz - CENTER);
    const zone = d < 170 ? 'centro' : d < 290 ? 'negozi' : (bi + bj) % 7 === 3 ? 'industria' : 'case';
    const blk = { x0, z0, x1: x0 + B, z1: z0 + B, cx, cz, zone, bi, bj }; blocks.push(blk);
    const pad = new THREE.Mesh(new THREE.BoxGeometry(B, 0.25, B), zone === 'case' ? parkMat : blockMat);
    pad.position.set(cx, 0.1, cz); pad.receiveShadow = true; scene.add(pad);
    mc.fillStyle = zone === 'centro' ? '#94a3b8' : zone === 'negozi' ? '#cbd5e1' : zone === 'industria' ? '#d6c7a1' : '#86d486';
    mc.fillRect(x0 * MS, z0 * MS, B * MS, B * MS);
  }
  // edifici speciali: 5 supermercati, concessionaria, ufficio lavoro
  const shopBlocks = blocks.filter(b => b.zone === 'negozi' || b.zone === 'centro');
  const take = (filter) => { const c = shopBlocks.filter(b => !b.used && filter(b)); const b = c[Math.floor(rnd() * c.length)]; b.used = true; return b; };
  const SP = [
    ['supermercato', 'Supermercato Nord', '#10b981', b => b.cz < CENTER - 80], ['supermercato', 'Supermercato Sud', '#10b981', b => b.cz > CENTER + 80],
    ['supermercato', 'Supermercato Est', '#10b981', b => b.cx > CENTER + 80], ['supermercato', 'Supermercato Ovest', '#10b981', b => b.cx < CENTER - 80],
    ['supermercato', 'Supermercato Centrale', '#10b981', b => Math.hypot(b.cx - CENTER, b.cz - CENTER) < 120],
    ['auto', 'Concessionaria Auto', '#f59e0b', b => b.cx < CENTER], ['lavoro', 'Ufficio Lavoro', '#8b5cf6', b => b.cx >= CENTER],
  ];
  for (const [type, name, color, f] of SP) {
    const b = take(f); b.special = type;
    const x = b.cx, z = b.z1 - 14;
    const p = place('com/building-a', x, b.z0 + 18, 0, 34, 24, 13);
    addInst('com/building-a', p.m); solids.push({ x0: x - p.w / 2, z0: b.z0 + 18 - p.d / 2, x1: x + p.w / 2, z1: b.z0 + 18 + p.d / 2 });
    addInst('com/detail-awning-wide', place('com/detail-awning-wide', x, b.z0 + 18 + p.d / 2 + 1, 0, 14, 3, 0, 4).m);
    for (const s of [-1, 1]) addInst('com/detail-parasol-a', place('com/detail-parasol-a', x + s * 10, b.z1 - 6, 0, 3, 0, 0).m);
    const door = { x, z: b.z1 - 3 };
    specials.push({ type, name, color, x, z: b.z0 + 18, door });
    sign(name, color, x, 18, b.z0 + 18);
    const ring = new THREE.Mesh(new THREE.RingGeometry(1.6, 2.4, 32), new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(door.x, 0.3, door.z); scene.add(ring);
  }
  // riempio gli isolati
  const comB = LIST.com.filter(n => /^building-[a-n]$/.test(n)), sky = LIST.com.filter(n => n.includes('skyscraper'));
  for (const b of blocks) {
    if (b.special) continue;
    if (b.zone === 'centro' || b.zone === 'negozi') {
      const n = 2, step = B / n;
      for (let a = 0; a < n; a++) for (let c = 0; c < n; c++) {
        const x = b.x0 + step * (a + 0.5), z = b.z0 + step * (c + 0.5);
        const tall = b.zone === 'centro' || rnd() < 0.25;
        const key = 'com/' + (tall ? pick(sky) : pick(comB));
        const h = tall ? 40 + rnd() * (b.zone === 'centro' ? 90 : 30) : 12 + rnd() * 10;
        const p = place(key, x, z, Math.floor(rnd() * 4) * Math.PI / 2, step - 5, step - 5, h);
        addInst(key, p.m); solids.push({ x0: x - p.w / 2, z0: z - p.d / 2, x1: x + p.w / 2, z1: z + p.d / 2 });
        mc.fillStyle = tall ? '#475569' : '#64748b'; mc.fillRect((x - p.w / 2) * MS, (z - p.d / 2) * MS, p.w * MS, p.d * MS);
      }
    } else if (b.zone === 'industria') {
      for (let a = 0; a < 2; a++) for (let c = 0; c < 2; c++) {
        const x = b.x0 + B / 4 + a * B / 2, z = b.z0 + B / 4 + c * B / 2;
        const key = 'ind/' + pick(['building-a', 'building-c', 'building-e', 'building-g', 'building-i', 'building-k', 'building-m', 'building-o', 'building-q', 'building-s', 'water-tower']);
        const p = place(key, x, z, 0, B / 2 - 6, B / 2 - 6, 0);
        addInst(key, p.m); solids.push({ x0: x - p.w / 2, z0: z - p.d / 2, x1: x + p.w / 2, z1: z + p.d / 2 });
        mc.fillStyle = '#a08a5a'; mc.fillRect((x - p.w / 2) * MS, (z - p.d / 2) * MS, p.w * MS, p.d * MS);
      }
    } else { // case con giardino
      const n = 3, step = B / n;
      for (let a = 0; a < n; a++) for (let c = 0; c < n; c++) {
        if (a === 1 && c === 1) { // giardino in mezzo con alberi e una pianta
          for (let k = 0; k < 3; k++) addInst('sub/tree-large', place('sub/tree-large', b.x0 + step * 1.5 + (rnd() - 0.5) * 10, b.z0 + step * 1.5 + (rnd() - 0.5) * 10, rnd() * 6, 0, 0, 7 + rnd() * 4).m);
          const px = b.x0 + step * 1.5, pz = b.z0 + step * 1.5 + 6;
          addInst('sub/planter', place('sub/planter', px, pz, 0, 2.5, 0, 0).m); planters.push({ x: px, z: pz });
          continue;
        }
        const x = b.x0 + step * (a + 0.5), z = b.z0 + step * (c + 0.5);
        const face = a === 0 ? -Math.PI / 2 : a === 2 ? Math.PI / 2 : c === 0 ? Math.PI : 0;
        const key = 'sub/' + pick(LIST.sub.filter(n => n.startsWith('building-type')));
        const p = place(key, x, z, face, step - 5, step - 5, 0);
        addInst(key, p.m); solids.push({ x0: x - p.w / 2 - 0.5, z0: z - p.d / 2 - 0.5, x1: x + p.w / 2 + 0.5, z1: z + p.d / 2 + 0.5 });
        const dx = Math.round(Math.sin(face)), dz = Math.round(Math.cos(face));
        doors.push({ x: x + dx * (step / 2 - 1), z: z + dz * (step / 2 - 1), name: 'Via ' + pick(['Roma', 'Milano', 'dei Fiori', 'Verdi', 'del Sole', 'Garibaldi', 'Mazzini', 'delle Rose']) + ' ' + (1 + Math.floor(rnd() * 120)) });
        if (rnd() < 0.5) addInst('sub/tree-small', place('sub/tree-small', x + (rnd() - 0.5) * (step - 4), z + (rnd() - 0.5) * (step - 4), rnd() * 6, 0, 0, 4).m);
        mc.fillStyle = '#e2a76f'; mc.fillRect((x - p.w / 2) * MS, (z - p.d / 2) * MS, p.w * MS, p.d * MS);
      }
    }
  }
  // porto: barche e navi
  for (let k = 0; k < 14; k++) {
    const key = 'boats/' + pick(['boat-sail-a', 'boat-speed-a', 'boat-speed-c', 'boat-fishing-small', 'boat-row-small']);
    boats.push(makeObj(key, SIZE + 60 + rnd() * 120, 60 + rnd() * (SIZE - 120), rnd() * 6, 9, 0.1));
  }
  boats.push(makeObj('boats/ship-ocean-liner', SIZE + 260, CENTER - 200, Math.PI / 2, 120, 0.1), makeObj('boats/ship-cargo-a', SIZE + 240, CENTER + 220, -Math.PI / 2, 90, 0.1), makeObj('boats/ship-large', SIZE + 190, CENTER + 20, 0, 60, 0.1));
  boats.slice(0, 6).forEach(b => b.userData.move = 1);
  for (let k = 0; k < 10; k++) addInst('boats/buoy', place('boats/buoy', SIZE + 45, 40 + k * (SIZE / 10), 0, 1.5, 0, 0).m);
  // ferrovia tutto intorno alla città
  const R0 = -24, R1 = SIZE + 14;
  for (let s = R0; s <= R1; s += T) {
    addInst('train/railroad-straight', place('train/railroad-straight', s, R0, Math.PI / 2, 0, 0, 0.6).m);
    addInst('train/railroad-straight', place('train/railroad-straight', s, R1, Math.PI / 2, 0, 0, 0.6).m);
    addInst('train/railroad-straight', place('train/railroad-straight', R0, s, 0, 0, 0, 0.6).m);
    addInst('train/railroad-straight', place('train/railroad-straight', R1, s, 0, 0, 0, 0.6).m);
  }
  mc.strokeStyle = '#7c2d12'; mc.lineWidth = 3; mc.strokeRect((R0) * MS + 0.5, (R0) * MS + 0.5, (R1 - R0) * MS, (R1 - R0) * MS);
  for (const s of specials) { mc.fillStyle = s.color; mc.beginPath(); mc.arc(s.x * MS, s.z * MS, 7, 0, 7); mc.fill(); mc.strokeStyle = '#fff'; mc.lineWidth = 2; mc.stroke(); }
  buildInstances();
}
// insegne giganti sopra i negozi
function sign(text, color, x, y, z) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d');
  g.fillStyle = color; g.beginPath(); g.roundRect(4, 4, 504, 120, 30); g.fill(); g.fillStyle = '#fff'; g.font = 'bold 50px Segoe UI, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text.toUpperCase(), 256, 66);
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthWrite: false })); s.scale.set(28, 7, 1); s.position.set(x, y, z); scene.add(s);
}
// oggetto singolo (auto, barche, treno): copia del modello, lunghezza = len
function makeObj(key, x, z, rot, len, y = 0) {
  const src = M[key], o = new THREE.Group(), inner = src.scene.clone(true), size = src.box.getSize(new THREE.Vector3());
  const s = len / Math.max(size.x, size.z); inner.scale.setScalar(s);
  inner.position.set(-(src.box.min.x + src.box.max.x) / 2 * s, -src.box.min.y * s, -(src.box.min.z + src.box.max.z) / 2 * s);
  inner.traverse(n => { if (n.isMesh) { n.castShadow = true; n.receiveShadow = true; } });
  o.add(inner); o.position.set(x, y, z); o.rotation.y = rot; scene.add(o); return o;
}
const boats = [];

// ---------------- persone (animate) ----------------
function makeChar(name) {
  const src = M['chars/' + name], o = SkeletonUtils.clone(src.scene), size = src.box.getSize(new THREE.Vector3());
  o.scale.setScalar(1.8 / size.y);
  o.traverse(n => { if (n.isMesh) { n.castShadow = true; n.frustumCulled = false; } });
  const g = new THREE.Group(); g.add(o); scene.add(g);
  const mixer = new THREE.AnimationMixer(o), act = {};
  for (const a of src.anims) act[a.name] = mixer.clipAction(a);
  let cur = null;
  g.userData = { mixer, play(n) { if (cur === n || !act[n]) return; const a = act[n]; a.reset().fadeIn(0.2).play(); if (cur && act[cur]) act[cur].fadeOut(0.2); cur = n; } };
  g.userData.play('idle');
  return g;
}
const LINES_TALK = ['Ciao! Bella giornata, vero?', 'Hai visto il treno? Gira tutta la città!', 'All\'Ufficio Lavoro cercano sempre gente.', 'Il supermercato centrale ha la pizza migliore.', 'Con una macchina arrivi prima alle consegne!',
  'Al porto ci sono navi enormi.', 'Il centro è pieno di grattacieli, salgono fino al cielo.', 'Se sei stanco, mangia qualcosa!', 'Di notte la città è bellissima.', 'Mi sono perso... dov\'è via Roma?', 'Lavoro qui da anni, la città cresce sempre.', 'Ciao, sono di fretta!'];
const JOKES = ['Sai perché il libro di matematica è triste? Perché ha troppi problemi!', 'Qual è il colmo per un elettricista? Non fare mai una scossa d’affetto!', 'Cosa fa un pomodoro in salita? Il sugo... tto!',
  'Perché lo scheletro non va alle feste? Perché non ha nessun corpo con cui andare!', 'Qual è il colmo per un giardiniere? Avere un sacco di piante e non riuscire a piantarla!', 'Sai cosa dice un muro all’altro muro? Ci vediamo all’angolo!',
  'Qual è il pesce più divertente? Il pesce pagliaccio, ovvio!', 'Perché il computer va dal dottore? Perché ha un virus!', 'Qual è il colmo per un panettiere? Avere una figlia di nome Rosetta!', 'Cosa fa un gatto in un garage? Il micio... meccanico!',
  'Sai perché le stelle non vanno a scuola? Perché sono già brillanti!', 'Qual è il colmo per un postino? Perdere la linea!', 'Perché il pomodoro non riesce a dormire? Perché l’insalata russa!', 'Che cosa fa una mucca sulla luna? La via lattea!',
  'Perché il treno di questa città non si stanca mai? Perché va sempre in tondo!', 'Ho comprato una macchina senza freni... ora sono un tipo inarrestabile!', 'Qual è il colmo per un idraulico? Avere un figlio che non vale un tubo!'];
const REQ = [['Pizza', 'Ho una fame da lupo... mi porteresti una Pizza?'], ['Gelato', 'Che caldo! Mi compreresti un Gelato?'], ['Bibita', 'Ho sete, mi porti una Bibita per favore?'], ['Panino', 'Sono in pausa pranzo, mi prendi un Panino?'],
  ['Mela', 'Il dottore dice una mela al giorno... me ne porti una?'], ['Torta', 'Oggi è il compleanno di mia figlia, mi serve una Torta!'], ['Fiori', 'Devo farmi perdonare da mia moglie, mi trovi dei Fiori?'], ['Pane', 'Ho finito il pane, me ne porti un po’?']];
const bang = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#fbbf24'; g.beginPath(); g.arc(32, 32, 28, 0, 7); g.fill(); g.fillStyle = '#1e1b4b'; g.font = 'bold 46px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('!', 32, 35); return new THREE.CanvasTexture(c); })();
const npcs = [];
function sidewalkPoint() { // punto a caso su un marciapiede
  const along = rnd() * (SIZE - 40) + 20, line = pick(LINES), side = rnd() < 0.5 ? -1 : 1;
  return rnd() < 0.5 ? { x: along, z: line + side * 6.6, ax: 'x' } : { x: line + side * 6.6, z: along, ax: 'z' };
}
function spawnNPCs(n) {
  const names = LIST.chars.filter(c => c !== 'character-male-a');
  for (let k = 0; k < n; k++) {
    const g = makeChar(pick(names)), p = sidewalkPoint();
    g.position.set(p.x, 0.25, p.z);
    Object.assign(g.userData, { ax: p.ax, dir: rnd() < 0.5 ? -1 : 1, speed: 1.2 + rnd() * 0.6, line: p.ax === 'x' ? p.z : p.x, talk: rnd() < 0.5 ? pick(JOKES) : pick(LINES_TALK), wait: 0 });
    if (rnd() < 0.3) { const [item, text] = pick(REQ); g.userData.req = { item, text }; const b = new THREE.Sprite(new THREE.SpriteMaterial({ map: bang, depthWrite: false })); b.scale.set(0.8, 0.8, 1); b.position.y = 2.4; g.add(b); g.userData.bang = b; }
    g.userData.play('walk'); npcs.push(g);
  }
}

// ---------------- traffico ----------------
const cars = [];
const LANE = 2.6;
function spawnCars(n) {
  const keys = ['sedan', 'sedan-sports', 'suv', 'suv-luxury', 'taxi', 'van', 'police', 'truck', 'delivery', 'hatchback-sports', 'ambulance', 'garbage-truck'];
  for (let k = 0; k < n; k++) {
    const key = 'cars/' + pick(keys), o = makeObj(key, 0, 0, 0, 4.6);
    const ax = rnd() < 0.5 ? 'x' : 'z', dir = rnd() < 0.5 ? -1 : 1, line = pick(LINES), s = 30 + rnd() * (SIZE - 60);
    Object.assign(o.userData, { ax, dir, line, s, speed: 9 + rnd() * 6, cur: 0, turned: -1 });
    cars.push(o);
  }
}
function carPos(c) { const u = c.userData, off = u.dir * LANE; if (u.ax === 'x') c.position.set(u.s, 0.2, u.line + off); else c.position.set(u.line - off, 0.2, u.s); c.rotation.y = u.ax === 'x' ? (u.dir > 0 ? Math.PI / 2 : -Math.PI / 2) : (u.dir > 0 ? 0 : Math.PI); }

// ---------------- treno ----------------
const train = [];
const R0 = -24, R1 = SIZE + 14, PER = (R1 - R0) * 4;
let trainS = 0;
function trackPoint(s) {
  s = ((s % PER) + PER) % PER; const L = R1 - R0;
  if (s < L) return [R0 + s, R0, Math.PI / 2]; s -= L;
  if (s < L) return [R1, R0 + s, 0]; s -= L;
  if (s < L) return [R1 - s, R1, -Math.PI / 2]; s -= L;
  return [R0, R1 - s, Math.PI];
}

// ---------------- giocatore ----------------
const save = (() => { try { return JSON.parse(localStorage.getItem('megacitta') || 'null'); } catch { return null; } })() || {};
const S = Object.assign({ money: 50, energy: 100, inv: {}, cars: [], car: null, time: 8 * 60 }, save);
let player, myCar = null, driving = false, carSpeed = 0, vy = 0, yaw = Math.PI, camYaw = Math.PI, camPitch = 0.35, camDist = 9;
const keys = {};
addEventListener('keydown', (e) => { const k = e.key.toLowerCase(); keys[k] = true; if (k === ' ') e.preventDefault(); onKey(k); });
addEventListener('keyup', (e) => { keys[e.key.toLowerCase()] = false; });
let drag = false; renderer.domElement.addEventListener('mousedown', () => drag = true); addEventListener('mouseup', () => drag = false);
addEventListener('mousemove', (e) => { if (!drag) return; camYaw -= e.movementX * 0.005; camPitch = Math.max(0.05, Math.min(1.2, camPitch + e.movementY * 0.004)); });
addEventListener('wheel', (e) => { camDist = Math.max(4, Math.min(30, camDist + Math.sign(e.deltaY) * 1.5)); });
function blocked(x, z, r) { for (const s of solids) if (x > s.x0 - r && x < s.x1 + r && z > s.z0 - r && z < s.z1 + r) return s; return null; }
function pushOut(p, r) {
  for (const s of solids) {
    if (p.x > s.x0 - r && p.x < s.x1 + r && p.z > s.z0 - r && p.z < s.z1 + r) {
      const dl = p.x - (s.x0 - r), dr = (s.x1 + r) - p.x, dt = p.z - (s.z0 - r), db = (s.z1 + r) - p.z, m = Math.min(dl, dr, dt, db);
      if (m === dl) p.x = s.x0 - r; else if (m === dr) p.x = s.x1 + r; else if (m === dt) p.z = s.z0 - r; else p.z = s.z1 + r;
    }
  }
  p.x = Math.max(-60, Math.min(SIZE + 40, p.x)); p.z = Math.max(-60, Math.min(SIZE + 60, p.z));
}

// ---------------- negozi, inventario, lavori ----------------
const FOOD = [['Mela', 1, 8], ['Pane', 2, 15], ['Bibita', 2, 10], ['Gelato', 3, 12], ['Panino', 4, 25], ['Pizza', 6, 35], ['Torta', 15, 60], ['Fiori', 8, 0]];
const CARS = [['hatchback-sports', 'Utilitaria', 250], ['sedan', 'Berlina', 400], ['taxi', 'Taxi', 500], ['suv', 'SUV', 650], ['van', 'Furgone', 700], ['truck', 'Camion', 900], ['suv-luxury', 'SUV di lusso', 1200], ['sedan-sports', 'Sportiva', 1600], ['police', 'Auto della polizia', 2500], ['firetruck', 'Camion dei pompieri', 4000]];
let job = null;
function panel(html) { $('pbox').innerHTML = '<button class="close" id="pc">Chiudi</button>' + html; $('panel').style.display = 'flex'; $('pc').onclick = closePanel; }
function closePanel() { $('panel').style.display = 'none'; }
function shop(sp) {
  if (sp.type === 'supermercato') {
    panel(`<h2>${sp.name}</h2><p>Hai <b>€${S.money}</b>. Clicca per comprare: il cibo ti ridà energia (tasti 1-6 per mangiare).</p><div class="items">${FOOD.map(([n, p, e], i) => `<div class="it ${S.money < p ? 'no' : ''}" data-f="${i}"><div class="n">${n}</div><div class="p">€${p}</div><div class="d">${e ? '+' + e + ' energia' : 'regalo per le persone'}</div></div>`).join('')}</div>`);
    document.querySelectorAll('[data-f]').forEach(d => d.onclick = () => { const [n, p] = FOOD[+d.dataset.f]; if (S.money < p) return say('Non hai abbastanza soldi! Fai un lavoro.'); S.money -= p; S.inv[n] = (S.inv[n] || 0) + 1; ding(); shop(sp); hud(); });
  } else if (sp.type === 'auto') {
    panel(`<h2>${sp.name}</h2><p>Hai <b>€${S.money}</b>. Le auto comprate restano tue. Premi E vicino all'auto per salire.</p><div class="items">${CARS.map(([k, n, p]) => `<div class="it ${S.money < p && !S.cars.includes(k) ? 'no' : ''}" data-c="${k}"><div class="n">${n}</div><div class="p">${S.cars.includes(k) ? 'Tua: chiamala qui' : '€' + p}</div></div>`).join('')}</div>`);
    document.querySelectorAll('[data-c]').forEach(d => d.onclick = () => { const [k, n, p] = CARS.find(c => c[0] === d.dataset.c); if (!S.cars.includes(k)) { if (S.money < p) return say('Ti servono €' + p + '. Lavora ancora un po\'!'); S.money -= p; S.cars.push(k); } S.car = k; spawnMyCar(sp.door.x, sp.door.z + 6); ding(); closePanel(); say('La tua ' + n + ' ti aspetta qui fuori! Premi E per salire.'); hud(); });
  } else if (sp.type === 'lavoro') {
    const J = [['fattorino', 'Fattorino', 'Porta i pacchi alle case. €35 a consegna + bonus se sei veloce.'], ['netturbino', 'Netturbino', 'Raccogli 8 sacchi della spazzatura. €70.'], ['giardiniere', 'Giardiniere', 'Annaffia 5 piante nei giardini. €60.'], ['tassista', 'Tassista', 'Porta i clienti a destinazione. €50 a corsa (meglio con l\'auto).']];
    panel(`<h2>${sp.name}</h2><p>${job ? 'Lavoro attuale: <b>' + job.title + '</b>' : 'Scegli un lavoro per guadagnare soldi.'}</p><div class="items">${J.map(([k, n, d]) => `<div class="it" data-j="${k}"><div class="n">${n}</div><div class="d">${d}</div></div>`).join('')}${job ? '<div class="it" data-j="stop"><div class="n">Lascia il lavoro</div></div>' : ''}</div>`);
    document.querySelectorAll('[data-j]').forEach(d => d.onclick = () => { startJob(d.dataset.j); closePanel(); });
  }
}
const markerMat = new THREE.MeshBasicMaterial({ color: '#fbbf24', transparent: true, opacity: 0.55, depthWrite: false });
const marker = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 60, 24, 1, true), markerMat); marker.visible = false; scene.add(marker);
const bags = [];
function nearDoor(maxD) { const c = doors.filter(d => Math.hypot(d.x - player.position.x, d.z - player.position.z) < maxD); return pick(c.length ? c : doors); }
function startJob(k) {
  for (const b of bags) scene.remove(b); bags.length = 0; job = null; marker.visible = false;
  if (k === 'stop') { say('Hai lasciato il lavoro.'); return hud(); }
  if (k === 'fattorino') { const d = nearDoor(260); job = { k, title: 'Fattorino', target: d, info: 'Consegna il pacco in ' + d.name, t0: performance.now() }; }
  if (k === 'netturbino' || k === 'giardiniere') {
    const n = k === 'netturbino' ? 8 : 5; job = { k, title: k === 'netturbino' ? 'Netturbino' : 'Giardiniere', left: n, info: '' };
    for (let i = 0; i < n; i++) {
      let p; if (k === 'giardiniere') { const c = planters.slice().sort((a, b) => Math.hypot(a.x - player.position.x, a.z - player.position.z) - Math.hypot(b.x - player.position.x, b.z - player.position.z)); p = c[i * 2 + 1] || pick(planters); }
      else { const s = sidewalkPoint(); const a = Math.atan2(s.z - player.position.z, s.x - player.position.x); p = { x: player.position.x + Math.cos(a) * (30 + rnd() * 120), z: player.position.z + Math.sin(a) * (30 + rnd() * 120) }; const fix = { x: p.x, z: p.z }; pushOut(fix, 1); p = fix; }
      const m = new THREE.Mesh(k === 'netturbino' ? new THREE.SphereGeometry(0.6, 12, 10) : new THREE.CylinderGeometry(0.5, 0.5, 0.4, 12), new THREE.MeshStandardMaterial({ color: k === 'netturbino' ? '#1f2937' : '#38bdf8', emissive: k === 'netturbino' ? '#000' : '#0369a1' }));
      m.position.set(p.x, k === 'netturbino' ? 0.8 : 2.2, p.z); m.castShadow = true; m.userData = { x: p.x, z: p.z }; scene.add(m); bags.push(m);
    }
  }
  if (k === 'tassista') { const p = sidewalkPoint(); job = { k, title: 'Tassista', stage: 0, target: p, info: 'Vai a prendere il cliente' }; }
  ding(); say('Nuovo lavoro: ' + job.title + '!'); hud();
}
function jobTick() {
  if (!job) return;
  const px = player.position.x, pz = player.position.z;
  if (job.k === 'netturbino' || job.k === 'giardiniere') {
    for (let i = bags.length - 1; i >= 0; i--) { const b = bags[i]; b.rotation.y += 0.03; if (Math.hypot(b.userData.x - px, b.userData.z - pz) < 2.5) { scene.remove(b); bags.splice(i, 1); job.left--; ding(); } }
    const near = bags.slice().sort((a, b) => Math.hypot(a.userData.x - px, a.userData.z - pz) - Math.hypot(b.userData.x - px, b.userData.z - pz))[0];
    job.target = near ? near.userData : null; job.info = (job.k === 'netturbino' ? 'Sacchi da raccogliere: ' : 'Piante da annaffiare: ') + job.left;
    if (job.left <= 0) { pay(job.k === 'netturbino' ? 70 : 60); job = null; }
  } else if (job.k === 'fattorino' && Math.hypot(job.target.x - px, job.target.z - pz) < 3) {
    const secs = (performance.now() - job.t0) / 1000; const bonus = Math.max(0, Math.round(30 - secs / 4)); pay(35 + bonus);
    const d = nearDoor(260); job.target = d; job.info = 'Consegna il pacco in ' + d.name; job.t0 = performance.now();
  } else if (job.k === 'tassista' && Math.hypot(job.target.x - px, job.target.z - pz) < (driving ? 6 : 3)) {
    if (job.stage === 0) { job.stage = 1; const d = nearDoor(400); job.target = d; job.info = 'Porta il cliente in ' + d.name; say('Cliente a bordo! Portalo in ' + d.name); }
    else { pay(50); job.stage = 0; job.target = sidewalkPoint(); job.info = 'Vai a prendere un nuovo cliente'; }
  }
  if (job && job.target) { marker.visible = true; marker.position.set(job.target.x, 30, job.target.z); } else marker.visible = false;
}
function pay(n) { S.money += n; say('+€' + n + '! Ottimo lavoro.'); [660, 880, 1100].forEach((f, i) => setTimeout(() => beep(f, 0.15), i * 90)); hud(); }
function spawnMyCar(x, z) { if (myCar) scene.remove(myCar); myCar = makeObj('cars/' + S.car, x, z, 0, 4.6); myCar.userData.mine = true; }
function eat(i) {
  const names = FOOD.filter(f => f[2] > 0 && S.inv[f[0]]).map(f => f[0]); const n = names[i]; if (!n) return;
  const e = FOOD.find(f => f[0] === n)[2]; S.inv[n]--; if (!S.inv[n]) delete S.inv[n]; S.energy = Math.min(100, S.energy + e); say('Gnam! ' + n + ' (+' + e + ' energia)'); beep(520, 0.1); hud();
}
function onKey(k) {
  if ($('panel').style.display === 'flex') { if (k === 'escape' || k === 'e') closePanel(); return; }
  if (k >= '1' && k <= '6') eat(+k - 1);
  if (k === 'm') { bigMap = !bigMap; }
  if (k !== 'e') return;
  const px = player.position.x, pz = player.position.z;
  if (driving) { driving = false; player.visible = true; player.position.set(myCar.position.x + 3, 0.25, myCar.position.z); pushOut(player.position, 0.5); say('Sei sceso dall\'auto.'); return; }
  if (myCar && Math.hypot(myCar.position.x - px, myCar.position.z - pz) < 4) { driving = true; player.visible = false; carSpeed = 0; say('Guida! W/S accelera e frena, A/D sterza, E per scendere.'); return; }
  for (const sp of specials) if (Math.hypot(sp.door.x - px, sp.door.z - pz) < 4) return shop(sp);
  const npc = npcs.find(n => Math.hypot(n.position.x - px, n.position.z - pz) < 2.6);
  if (npc) {
    npc.userData.wait = 4; npc.userData.play('emote-yes'); npc.lookAt(px, npc.position.y, pz);
    const u = npc.userData;
    if (u.req) {
      if (S.inv[u.req.item]) {
        S.inv[u.req.item]--; if (!S.inv[u.req.item]) delete S.inv[u.req.item];
        const price = (FOOD.find(f => f[0] === u.req.item) || [0, 5])[1], reward = price * 2 + 10;
        S.money += reward; say('"Grazie mille! Eccoti €' + reward + '!"'); [660, 880, 1100].forEach((f, i) => setTimeout(() => beep(f, 0.15), i * 90));
        npc.remove(u.bang); u.req = null; u.talk = pick(JOKES); hud();
      } else say('"' + u.req.text + '" (compralo al supermercato e torna da me)');
    }
    else say('"' + u.talk + '"');
  }
}
let sayT = 0; function say(t) { $('talk').textContent = t; $('talk').style.display = 'block'; sayT = 4; }
let ac; function beep(f, d) { try { ac = ac || new AudioContext(); const o = ac.createOscillator(), g = ac.createGain(); o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0.08, ac.currentTime); g.gain.exponentialRampToValueAtTime(0.001, ac.currentTime + d); o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + d); } catch {} }
const ding = () => beep(990, 0.12);
function hud() {
  $('money').textContent = '€ ' + S.money;
  $('energy').firstElementChild.style.width = S.energy + '%';
  const h = Math.floor(S.time / 60) % 24, m = Math.floor(S.time % 60); $('clock').textContent = String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0');
  $('job').textContent = job ? job.title + ': ' + job.info : 'Nessun lavoro: vai all\'Ufficio Lavoro (viola sulla mappa)';
  const food = FOOD.filter(f => f[2] > 0 && S.inv[f[0]]);
  $('inv').innerHTML = food.map((f, i) => `<div class="slot" data-e="${i}"><b>${i + 1}</b>${f[0]} x${S.inv[f[0]]}</div>`).join('') + (S.inv['Fiori'] ? `<div class="slot">Fiori x${S.inv['Fiori']}</div>` : '');
  document.querySelectorAll('[data-e]').forEach(d => d.onclick = () => eat(+d.dataset.e));
}
setInterval(() => { try { localStorage.setItem('megacitta', JSON.stringify({ money: S.money, energy: S.energy, inv: S.inv, cars: S.cars, car: S.car, time: S.time, px: player.position.x, pz: player.position.z })); } catch {} }, 5000);

// ---------------- minimappa ----------------
const mini = $('mini').getContext('2d'); let bigMap = false;
function drawMini() {
  const W = bigMap ? Math.min(innerWidth, innerHeight) - 80 : 220; const el = $('mini');
  if (el.width !== W) { el.width = el.height = W; el.style.width = el.style.height = W + 'px'; el.style.borderRadius = bigMap ? '20px' : '50%'; }
  const px = player.position.x * MS, pz = player.position.z * MS, z = bigMap ? W / 1024 : 1.6;
  mini.save(); mini.fillStyle = '#5fb35f'; mini.fillRect(0, 0, W, W);
  if (bigMap) mini.drawImage(mapCanvas, 0, 0, W, W); else { mini.translate(W / 2, W / 2); mini.scale(z, z); mini.drawImage(mapCanvas, -px, -pz); }
  const P = (x, y) => bigMap ? [x * MS * z, y * MS * z] : [(x * MS - px) * z + W / 2, (y * MS - pz) * z + W / 2];
  mini.restore();
  if (job && job.target) { const [a, b] = P(job.target.x, job.target.z); mini.fillStyle = '#fbbf24'; mini.beginPath(); mini.arc(a, b, 6, 0, 7); mini.fill(); mini.strokeStyle = '#000'; mini.stroke(); }
  if (myCar) { const [a, b] = P(myCar.position.x, myCar.position.z); mini.fillStyle = '#ef4444'; mini.fillRect(a - 4, b - 4, 8, 8); }
  const [a, b] = P(player.position.x, player.position.z), r = (driving ? myCar.rotation.y : yaw);
  mini.save(); mini.translate(a, b); mini.rotate(-r + Math.PI); mini.fillStyle = '#fff'; mini.strokeStyle = '#1e7ff0'; mini.lineWidth = 2; mini.beginPath(); mini.moveTo(0, -8); mini.lineTo(6, 6); mini.lineTo(-6, 6); mini.closePath(); mini.fill(); mini.stroke(); mini.restore();
}

// ---------------- ciclo principale ----------------
const clock = new THREE.Clock();
let promptT = '';
function update(dt) {
  S.time += dt * 2; // 1 secondo = 2 minuti in città (un giorno = 12 minuti)
  const hour = (S.time / 60) % 24, dayK = Math.max(0, Math.sin((hour - 6) / 12 * Math.PI));
  const sky = SKY_NIGHT.clone().lerp(SKY_DAY, dayK); if (hour > 17 && hour < 20) sky.lerp(SKY_SET, 0.35 * (1 - Math.abs(hour - 18.5) / 1.5));
  scene.background.copy(sky); scene.fog.color.copy(sky); hemi.intensity = 0.5 + dayK * 1.6; sun.intensity = 0.3 + dayK * 2.8;
  const pp = driving ? myCar.position : player.position;
  sun.position.set(pp.x + 60 * Math.cos(hour / 24 * 6.28), 120, pp.z + 40); sun.target.position.copy(pp);
  // giocatore o auto
  const run = keys.shift && S.energy > 0, fw = (keys.w || keys.arrowup ? 1 : 0) - (keys.s || keys.arrowdown ? 1 : 0), st = (keys.a || keys.arrowleft ? 1 : 0) - (keys.d || keys.arrowright ? 1 : 0);
  if (driving) {
    const maxV = S.car === 'sedan-sports' || S.car === 'police' ? 38 : S.car === 'truck' || S.car === 'firetruck' ? 22 : 30;
    carSpeed += fw * 18 * dt; carSpeed *= fw ? 0.995 : 0.97; carSpeed = Math.max(-8, Math.min(maxV, carSpeed));
    myCar.rotation.y += st * dt * 1.8 * Math.min(1, Math.abs(carSpeed) / 6) * Math.sign(carSpeed || 1);
    const nx = myCar.position.x + Math.sin(myCar.rotation.y) * carSpeed * dt, nz = myCar.position.z + Math.cos(myCar.rotation.y) * carSpeed * dt;
    if (blocked(nx, nz, 1.6)) carSpeed *= -0.3; else { myCar.position.x = nx; myCar.position.z = nz; }
    player.position.copy(myCar.position); camYaw += (myCar.rotation.y + Math.PI - camYaw) * Math.min(1, dt * 3);
  } else {
    const slow = S.energy <= 0 ? 0.5 : 1, sp = (run ? 9 : 4.2) * slow;
    let mx = 0, mz = 0;
    if (fw || st) {
      const a = camYaw + Math.PI; mx = Math.sin(a) * fw + Math.sin(a + Math.PI / 2) * st; mz = Math.cos(a) * fw + Math.cos(a + Math.PI / 2) * st;
      const l = Math.hypot(mx, mz); mx /= l; mz /= l; yaw = Math.atan2(mx, mz);
      player.position.x += mx * sp * dt; player.position.z += mz * sp * dt; pushOut(player.position, 0.45);
      S.energy = Math.max(0, S.energy - dt * (run ? 0.5 : 0.12));
    }
    if (keys[' '] && player.position.y <= 0.26) vy = 6;
    vy -= 18 * dt; player.position.y = Math.max(0.25, player.position.y + vy * dt); if (player.position.y <= 0.25) vy = 0;
    player.rotation.y += (((yaw - player.rotation.y + Math.PI * 3) % (Math.PI * 2)) - Math.PI) * Math.min(1, dt * 12);
    player.userData.play(player.position.y > 0.3 ? 'jump' : fw || st ? (run ? 'sprint' : 'walk') : 'idle');
    player.userData.mixer.update(dt);
  }
  // telecamera
  const tx = pp.x, tz = pp.z, ty = driving ? 2 : 1.6, d = driving ? Math.max(camDist, 11) : camDist;
  camera.position.lerp(new THREE.Vector3(tx + Math.sin(camYaw) * Math.cos(camPitch) * d, ty + Math.sin(camPitch) * d + 1, tz + Math.cos(camYaw) * Math.cos(camPitch) * d), Math.min(1, dt * 8));
  camera.lookAt(tx, ty + 0.6, tz);
  // persone
  for (const n of npcs) {
    const u = n.userData, dist = Math.hypot(n.position.x - pp.x, n.position.z - pp.z);
    n.visible = dist < 220; if (dist > 220) continue;
    if (u.wait > 0) { u.wait -= dt; if (u.wait <= 0) u.play('walk'); u.mixer.update(dt); continue; }
    if (u.ax === 'x') { n.position.x += u.dir * u.speed * dt; n.rotation.y = u.dir > 0 ? Math.PI / 2 : -Math.PI / 2; if (n.position.x < 15 || n.position.x > SIZE - 15) u.dir *= -1; }
    else { n.position.z += u.dir * u.speed * dt; n.rotation.y = u.dir > 0 ? 0 : Math.PI; if (n.position.z < 15 || n.position.z > SIZE - 15) u.dir *= -1; }
    u.mixer.update(dt);
  }
  // traffico
  for (const c of cars) {
    const u = c.userData;
    const ahead = { x: c.position.x + Math.sin(c.rotation.y) * 7, z: c.position.z + Math.cos(c.rotation.y) * 7 };
    const stop = Math.hypot(ahead.x - player.position.x, ahead.z - player.position.z) < 3.5 && !driving;
    u.cur += ((stop ? 0 : u.speed) - u.cur) * Math.min(1, dt * 3);
    u.s += u.dir * u.cur * dt;
    if (u.s < 20 || u.s > SIZE - 20) { u.dir *= -1; u.s = Math.max(20, Math.min(SIZE - 20, u.s)); }
    const near = LINES.find(L => Math.abs(L - u.s) < 0.6);
    if (near !== undefined && u.turned !== near && rnd() < 0.35) { const old = u.line; u.line = near; u.s = old; u.ax = u.ax === 'x' ? 'z' : 'x'; u.dir = rnd() < 0.5 ? -1 : 1; u.turned = old; }
    else if (near === undefined) u.turned = -1;
    carPos(c);
    c.visible = Math.hypot(c.position.x - pp.x, c.position.z - pp.z) < 260;
  }
  // treno
  trainS += dt * 16;
  train.forEach((w, i) => { const [x, z, r] = trackPoint(trainS - i * 11); w.position.set(x, 0.6, z); w.rotation.y = r; });
  // barche
  const tt = performance.now() / 1000;
  boats.forEach((b, i) => { b.position.y = 0.1 + Math.sin(tt * 1.3 + i) * 0.25; b.rotation.z = Math.sin(tt + i) * 0.04; if (b.userData.move) { b.position.z += Math.sin(i) * 3 * dt + 2 * dt; if (b.position.z > SIZE) b.position.z = 0; } });
  // missioni e suggerimenti
  jobTick();
  let pr = '';
  if (driving) pr = 'E: scendi dall\'auto';
  else if (myCar && Math.hypot(myCar.position.x - pp.x, myCar.position.z - pp.z) < 4) pr = 'E: sali in auto';
  else { for (const sp of specials) if (Math.hypot(sp.door.x - pp.x, sp.door.z - pp.z) < 4) pr = 'E: entra in ' + sp.name; if (!pr) { const nn = npcs.find(n => Math.hypot(n.position.x - pp.x, n.position.z - pp.z) < 2.6); if (nn) pr = nn.userData.req ? 'E: ascolta la richiesta (!)' : 'E: parla'; } }
  if (pr !== promptT) { promptT = pr; $('prompt').textContent = pr; $('prompt').style.display = pr ? 'block' : 'none'; }
  if (sayT > 0 && (sayT -= dt) <= 0) $('talk').style.display = 'none';
  // freccia verso il lavoro
  if (job && job.target) { const a = Math.atan2(job.target.x - pp.x, job.target.z - pp.z) - camYaw - Math.PI; $('arrow').style.display = 'block'; $('arrow').style.transform = `rotate(${-a * 180 / Math.PI}deg)`; } else $('arrow').style.display = 'none';
}
let hudT = 0;
function loop() {
  const dt = Math.min(clock.getDelta(), 0.05);
  update(dt);
  if ((hudT += dt) > 0.25) { hudT = 0; hud(); }
  drawMini();
  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}

// ---------------- avvio ----------------
(async () => {
  await loadAll();
  $('ltxt').textContent = 'Metto i palazzi, le strade e le persone...';
  await new Promise(r => setTimeout(r, 30));
  buildCity();
  spawnNPCs(90); spawnCars(70);
  train.push(makeObj('train/train-diesel-a', 0, 0, 0, 10, 0.6));
  for (const k of ['train-carriage-container-blue', 'train-carriage-box', 'train-carriage-container-red', 'train-carriage-tank', 'train-carriage-box']) train.push(makeObj('train/' + k, 0, 0, 0, 10, 0.6));
  player = makeChar('character-male-a');
  const home = specials.find(s => s.type === 'lavoro');
  player.position.set(save.px ?? home.door.x, 0.25, save.pz ?? home.door.z + 5); pushOut(player.position, 0.5);
  if (S.car) spawnMyCar(player.position.x + 4, player.position.z + 4);
  $('load').remove(); hud();
  say('Benvenuto a Mega Città! Vai all\'Ufficio Lavoro (viola sulla mappa) per guadagnare, poi fai spesa al supermercato (verde).');
  loop();
})();
