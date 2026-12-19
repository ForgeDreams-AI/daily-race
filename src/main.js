// SO I DIED - Part One: The Forest
// Three.js (render) + Jolt Physics (bodies) + Recast Navigation (enemy pathing)
import * as THREE from 'three';
import initJolt from 'jolt-physics';
import { init as initRecast, NavMeshQuery } from '@recast-navigation/core';
import { threeToSoloNavMesh } from '@recast-navigation/three';

const $ = (id) => document.getElementById(id);
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------------------------------------------------------------- world data
const WORLD = 70;
const SPOT = {
  farm: new THREE.Vector3(0, 0, 0),
  grove: new THREE.Vector3(36, 0, -30),
  hollow: new THREE.Vector3(-38, 0, -42),
};
const COLORS = { kaelen: 0x2f4f8f, serena: 0xc8602a, sophie: 0xe8c36a, herlinda: 0xb9a3e8 };

// ---------------------------------------------------------------- state
const S = {
  started: false, over: false, stage: 0, t: 0,
  lvl: 1, xp: 0, gold: 0, hp: 100, maxHp: 100,
  atkCd: 0, face: new THREE.Vector3(0, 0, 1), free: 0, hurtT: 0,
  hasKey: false, party: ['Serena', 'Mochi'], msgT: 0, killsStage: 0, waveCleared: [false, false],
};
const maxHpFor = (l) => 80 + l * 10;
const dmgFor = (l) => 10 + l * 2.5;
const xpNeed = (l) => 40 + l * 25;

// ---------------------------------------------------------------- three setup
const renderer = new THREE.WebGLRenderer({ antialias: true, canvas: $('c') });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1c2a2a);
scene.fog = new THREE.Fog(0x1c2a2a, 28, 80);
const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 200);
scene.add(new THREE.HemisphereLight(0xbfd8c0, 0x2a2a1a, 0.9));
const sun = new THREE.DirectionalLight(0xffe2b0, 1.5);
sun.position.set(30, 50, 20);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -30, right: 30, top: 30, bottom: -30, near: 1, far: 120 });
scene.add(sun, sun.target);
function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

const mat = (c, o = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, flatShading: true, ...o });
const ground = new THREE.Mesh(new THREE.PlaneGeometry(WORLD * 2 + 20, WORLD * 2 + 20), mat(0x3d6b3a));
ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

// ---------------------------------------------------------------- model helpers
function mesh(geo, m, x = 0, y = 0, z = 0) {
  const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; return o;
}
function person(color, { hair = 0x2a1a10, tall = 1, cape = 0 } = {}) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.32, 0.38, 1.0 * tall, 8), mat(color), 0, 0.75 * tall, 0));
  g.add(mesh(new THREE.SphereGeometry(0.3, 10, 8), mat(0xf0c8a0), 0, 1.5 * tall, 0));
  g.add(mesh(new THREE.SphereGeometry(0.32, 10, 8, 0, Math.PI * 2, 0, Math.PI / 1.9), mat(hair), 0, 1.55 * tall, -0.02));
  if (cape) g.add(mesh(new THREE.BoxGeometry(0.7, 1.0, 0.08), mat(cape), 0, 0.8 * tall, -0.36));
  return g;
}
function goblin(scale = 1, c = 0x5a8f3a) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.3, 0.4, 0.8, 7), mat(c), 0, 0.55, 0));
  g.add(mesh(new THREE.SphereGeometry(0.32, 8, 6), mat(c), 0, 1.15, 0));
  for (const s of [-1, 1]) { const ear = mesh(new THREE.ConeGeometry(0.1, 0.5, 4), mat(c), s * 0.38, 1.2, 0); ear.rotation.z = -s * 1.2; g.add(ear); }
  g.add(mesh(new THREE.SphereGeometry(0.06, 6, 4), mat(0xffee55, { emissive: 0xffee55 }), -0.12, 1.2, 0.27));
  g.add(mesh(new THREE.SphereGeometry(0.06, 6, 4), mat(0xffee55, { emissive: 0xffee55 }), 0.12, 1.2, 0.27));
  g.scale.setScalar(scale); return g;
}
function wolf(c = 0xf2f2f2) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(0.7, 0.8, 1.6), mat(c), 0, 0.9, 0));
  g.add(mesh(new THREE.BoxGeometry(0.55, 0.55, 0.7), mat(c), 0, 1.15, 1.0));
  g.add(mesh(new THREE.BoxGeometry(0.25, 0.25, 0.4), mat(0x222222), 0, 1.05, 1.45));
  for (const x of [-0.25, 0.25]) for (const z of [-0.55, 0.55]) g.add(mesh(new THREE.BoxGeometry(0.2, 0.7, 0.2), mat(c), x, 0.35, z));
  g.scale.setScalar(0.9); return g;
}
function ring(r, color) {
  const m = new THREE.Mesh(new THREE.RingGeometry(r - 0.12, r, 40), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.0, side: THREE.DoubleSide, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.06; return m;
}
function treeMesh(h, r) {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(r * 0.35, r * 0.5, h * 0.4, 6), mat(0x4a3320), 0, h * 0.2, 0));
  const cm = mat(new THREE.Color().setHSL(rand(0.28, 0.36), 0.45, rand(0.18, 0.28)));
  g.add(mesh(new THREE.ConeGeometry(r * 1.7, h * 0.6, 7), cm, 0, h * 0.62, 0));
  g.add(mesh(new THREE.ConeGeometry(r * 1.2, h * 0.5, 7), cm, 0, h * 0.9, 0));
  return g;
}

// ---------------------------------------------------------------- particles (petals, sparks)
const PN = 600;
const pGeo = new THREE.BufferGeometry();
const pPos = new Float32Array(PN * 3), pCol = new Float32Array(PN * 3);
pGeo.setAttribute('position', new THREE.BufferAttribute(pPos, 3));
pGeo.setAttribute('color', new THREE.BufferAttribute(pCol, 3));
const points = new THREE.Points(pGeo, new THREE.PointsMaterial({ size: 0.4, vertexColors: true, transparent: true, depthWrite: false }));
points.frustumCulled = false; scene.add(points);
const parts = [];
function burst(p, n, color, spd = 5, up = 3, life = 0.6) {
  const c = new THREE.Color(color);
  for (let i = 0; i < n && parts.length < PN; i++) {
    const a = Math.random() * Math.PI * 2, s = rand(0.3, 1) * spd;
    parts.push({ x: p.x, y: p.y + 0.8, z: p.z, vx: Math.cos(a) * s, vy: rand(0.2, 1) * up, vz: Math.sin(a) * s, life: rand(0.5, 1) * life, c });
  }
}
function stepParticles(dt) {
  for (let i = parts.length - 1; i >= 0; i--) {
    const q = parts[i]; q.life -= dt;
    if (q.life <= 0) { parts.splice(i, 1); continue; }
    q.vy -= 4 * dt; q.x += q.vx * dt; q.y = Math.max(0.05, q.y + q.vy * dt); q.z += q.vz * dt;
  }
  for (let i = 0; i < PN; i++) {
    const q = parts[i];
    if (q) { pPos.set([q.x, q.y, q.z], i * 3); pCol.set([q.c.r, q.c.g, q.c.b], i * 3); } else pPos.set([0, -50, 0], i * 3);
  }
  pGeo.attributes.position.needsUpdate = true; pGeo.attributes.color.needsUpdate = true;
}

// ---------------------------------------------------------------- init engines
const Jolt = await initJolt();
await initRecast();

const LAYER_STATIC = 0, LAYER_MOVING = 1;
const jset = new Jolt.JoltSettings();
const objFilter = new Jolt.ObjectLayerPairFilterTable(2);
objFilter.EnableCollision(LAYER_STATIC, LAYER_MOVING);
objFilter.EnableCollision(LAYER_MOVING, LAYER_MOVING);
const bpInterface = new Jolt.BroadPhaseLayerInterfaceTable(2, 2);
bpInterface.MapObjectToBroadPhaseLayer(LAYER_STATIC, new Jolt.BroadPhaseLayer(0));
bpInterface.MapObjectToBroadPhaseLayer(LAYER_MOVING, new Jolt.BroadPhaseLayer(1));
jset.mObjectLayerPairFilter = objFilter;
jset.mBroadPhaseLayerInterface = bpInterface;
jset.mObjectVsBroadPhaseLayerFilter = new Jolt.ObjectVsBroadPhaseLayerFilterTable(bpInterface, 2, objFilter, 2);
const jolt = new Jolt.JoltInterface(jset);
Jolt.destroy(jset);
const BI = jolt.GetPhysicsSystem().GetBodyInterface();
const tv = new Jolt.Vec3(0, 0, 0);

function addStatic(shape, x, y, z) {
  const cs = new Jolt.BodyCreationSettings(shape, new Jolt.RVec3(x, y, z), new Jolt.Quat(0, 0, 0, 1), Jolt.EMotionType_Static, LAYER_STATIC);
  const b = BI.CreateBody(cs); Jolt.destroy(cs); BI.AddBody(b.GetID(), Jolt.EActivation_DontActivate); return b;
}
function addCapsule(x, z, radius = 0.4, half = 0.5, mass = 70) {
  const shape = new Jolt.CapsuleShape(half, radius);
  const cs = new Jolt.BodyCreationSettings(shape, new Jolt.RVec3(x, half + radius + 0.05, z), new Jolt.Quat(0, 0, 0, 1), Jolt.EMotionType_Dynamic, LAYER_MOVING);
  cs.mAllowedDOFs = Jolt.EAllowedDOFs_TranslationX | Jolt.EAllowedDOFs_TranslationY | Jolt.EAllowedDOFs_TranslationZ;
  cs.mFriction = 0; cs.mLinearDamping = 0.5;
  cs.mOverrideMassProperties = Jolt.EOverrideMassProperties_CalculateInertia;
  cs.mMassPropertiesOverride.mMass = mass;
  const b = BI.CreateBody(cs); Jolt.destroy(cs); BI.AddBody(b.GetID(), Jolt.EActivation_Activate); return b;
}
function setVel(b, x, z) {
  const v = b.GetLinearVelocity(); tv.Set(x, v.GetY(), z); BI.SetLinearVelocity(b.GetID(), tv);
}
function removeBody(b) { BI.RemoveBody(b.GetID()); BI.DestroyBody(b.GetID()); }

// static ground (top surface at y=0)
addStatic(new Jolt.BoxShape(new Jolt.Vec3(WORLD + 10, 1, WORLD + 10), 0.05), 0, -1, 0);

// ---------------------------------------------------------------- forest
const trees = []; // {x,z,r}
const clearings = [[0, 0, 13], [36, -30, 11], [-38, -42, 13], [18, -14, 5], [-18, -22, 5]];
const inClear = (x, z, pad = 0) => clearings.some(([cx, cz, cr]) => Math.hypot(x - cx, z - cz) < cr + pad);
for (let i = 0; i < 520 && trees.length < 150; i++) {
  const x = rand(-WORLD, WORLD), z = rand(-WORLD, WORLD);
  if (inClear(x, z, 1.5) || trees.some((t) => Math.hypot(t.x - x, t.z - z) < 4.2)) continue;
  trees.push({ x, z, r: rand(0.6, 0.9) });
}
for (let a = -WORLD; a <= WORLD; a += 5) // dense border
  for (const [x, z] of [[a, -WORLD], [a, WORLD], [-WORLD, a], [WORLD, a]]) trees.push({ x, z, r: 1.1 });
const navSrc = [ground];
for (const t of trees) {
  const h = rand(4, 6.5);
  const m = treeMesh(h, t.r); m.position.set(t.x, 0, t.z); scene.add(m);
  addStatic(new Jolt.CylinderShape(h / 2, t.r), t.x, h / 2, t.z);
  const nm = new THREE.Mesh(new THREE.CylinderGeometry(t.r, t.r, 6, 8), new THREE.MeshBasicMaterial());
  nm.position.set(t.x, 3, t.z); nm.updateMatrixWorld(); navSrc.push(nm);
}
// barn + shrine at Mossbrook
const barn = mesh(new THREE.BoxGeometry(7, 4, 5), mat(0x8a3d2a), -7, 2, 6); scene.add(barn);
const roof = mesh(new THREE.ConeGeometry(5.4, 2.2, 4), mat(0x5a2a1a), -7, 5.1, 6); roof.rotation.y = Math.PI / 4; scene.add(roof);
addStatic(new Jolt.BoxShape(new Jolt.Vec3(3.5, 2, 2.5), 0.05), -7, 2, 6);
const bm = new THREE.Mesh(new THREE.BoxGeometry(7, 4, 5), new THREE.MeshBasicMaterial()); bm.position.set(-7, 2, 6); bm.updateMatrixWorld(); navSrc.push(bm);
trees.push({ x: -7, z: 6, r: 4.2 });
const shrine = mesh(new THREE.CylinderGeometry(0.8, 1, 1.2, 6), mat(0xcfd8e8), 3, 0.6, 3); scene.add(shrine);

ground.updateMatrixWorld();
const nav = threeToSoloNavMesh(navSrc, { cs: 0.5, ch: 0.25, walkableRadius: 2, walkableHeight: 8, walkableClimb: 3, walkableSlopeAngle: 45 });
if (!nav.success) console.warn('navmesh failed');
const navQuery = new NavMeshQuery(nav.navMesh);
const navHalf = { x: 3, y: 4, z: 3 };

// ---------------------------------------------------------------- player + party
const player = { body: addCapsule(2, 6), group: person(COLORS.kaelen, { tall: 1, cape: 0x3a5ea8 }) };
const sword = mesh(new THREE.BoxGeometry(0.1, 0.1, 1.3), mat(0xcfd6e0, { metalness: 0.5 }), 0.5, 1.0, 0.7);
player.group.add(sword); scene.add(player.group);
const ppos = () => { const p = player.body.GetPosition(); return { x: p.GetX(), y: p.GetY(), z: p.GetZ() }; };

const companions = {};
function addCompanion(name, group, extra = {}) {
  group.position.set(rand(-2, 2) + 2, 0, rand(-2, 2) + 6); scene.add(group);
  companions[name] = { name, group, cd: rand(0, 1), ...extra };
}
addCompanion('Serena', person(COLORS.serena, { hair: 0xa03a20 }));
addCompanion('Mochi', wolf());

// ---------------------------------------------------------------- enemies
const enemies = [];
const KINDS = {
  goblin: { name: 'Goblin', hp: 32, dmg: 7, spd: 3.6, range: 1.3, wind: 0.5, xp: 18, gold: 6, r: 0.4, half: 0.35 },
  brute: { name: 'Thorn Brute', hp: 300, dmg: 26, spd: 2.6, range: 2.6, wind: 0.9, xp: 500, gold: 120, r: 0.9, half: 0.9, elite: true },
  grubnak: { name: 'Goblin King Grubnak', hp: 480, dmg: 22, spd: 3.0, range: 2.4, wind: 0.8, xp: 900, gold: 300, r: 0.8, half: 0.8, elite: true },
};
function spawn(kind, x, z, lvl) {
  const k = KINDS[kind];
  const e = { kind, k, lvl, hp: k.hp, maxHp: k.hp, body: addCapsule(x, z, k.r, k.half, k.r > 0.5 ? 400 : 50), stun: 0, atk: 0, pathT: Math.random() * 0.3, path: null, pi: 1 };
  e.group = kind === 'goblin' ? goblin(1) : kind === 'brute' ? goblin(2.4, 0x2f5a2a) : goblin(2.0, 0x7a8f2a);
  if (kind === 'brute') for (let i = 0; i < 7; i++) e.group.add(mesh(new THREE.ConeGeometry(0.12, 0.7, 4), mat(0x3a2a1a), rand(-0.4, 0.4), rand(0.4, 1.3), rand(-0.4, 0.4)));
  if (kind === 'grubnak') e.group.add(mesh(new THREE.ConeGeometry(0.35, 0.4, 5), mat(0xe8c040, { emissive: 0x403000 }), 0, 1.6, 0));
  e.ring = ring(k.range + 0.4, 0xff3030); scene.add(e.group, e.ring);
  enemies.push(e); return e;
}
function killEnemy(e) {
  burst(e.group.position, e.k.elite ? 40 : 14, 0xaadd77, 6, 4);
  removeBody(e.body); scene.remove(e.group, e.ring); enemies.splice(enemies.indexOf(e), 1);
  S.gold += e.k.gold; gainXp(e.k.xp); S.killsStage++;
  if (e.kind === 'brute') { S.hasKey = true; say('[Item] Key of Thorns obtained', 3); }
}
function hurtEnemy(e, dmg, from, knock = 6) {
  e.hp -= dmg; e.flash = 0.12; burst(e.group.position, 4, 0xffffff, 3, 2, 0.3);
  const ep = e.body.GetPosition(); let dx = ep.GetX() - from.x, dz = ep.GetZ() - from.z; const l = Math.hypot(dx, dz) || 1;
  e.stun = e.k.elite ? 0.05 : 0.3; setVel(e.body, (dx / l) * knock * (e.k.elite ? 0.3 : 1), (dz / l) * knock * (e.k.elite ? 0.3 : 1));
  if (e.hp <= 0) killEnemy(e);
}
const epos = (e) => { const p = e.body.GetPosition(); return { x: p.GetX(), y: p.GetY(), z: p.GetZ() }; };

function wave(kind, n, cx, cz, rad, lvl) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rand(-0.3, 0.3);
    spawn(kind, cx + Math.cos(a) * rad, cz + Math.sin(a) * rad, lvl);
  }
}

// ---------------------------------------------------------------- projectiles
const shots = [];
function shoot(from, dir, speed, dmg, friendly, color, life = 2.2) {
  const m = mesh(new THREE.SphereGeometry(friendly ? 0.12 : 0.22, 6, 4), new THREE.MeshBasicMaterial({ color }));
  m.position.set(from.x, 1.1, from.z); scene.add(m);
  shots.push({ m, vx: dir.x * speed, vz: dir.z * speed, dmg, friendly, life });
}

// ---------------------------------------------------------------- Thornmother (Warden)
let boss = null;
function spawnThornmother() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.8, 1.4, 5, 8), mat(0x4a3320), 0, 2.5, 0));
  for (let i = 0; i < 6; i++) {
    const b = mesh(new THREE.CylinderGeometry(0.12, 0.25, 3, 5), mat(0x5a4328), 0, 4, 0);
    b.rotation.z = rand(0.6, 1.1) * (i % 2 ? 1 : -1); b.rotation.y = i; b.position.set(Math.cos(i) * 0.9, 4.2, Math.sin(i) * 0.9); g.add(b);
  }
  g.add(mesh(new THREE.SphereGeometry(0.7, 10, 8), mat(0x2f5a2a), 0, 5.6, 0));
  g.add(mesh(new THREE.SphereGeometry(0.12, 6, 4), mat(0xff5030, { emissive: 0xff3010 }), -0.25, 5.7, 0.6));
  g.add(mesh(new THREE.SphereGeometry(0.12, 6, 4), mat(0xff5030, { emissive: 0xff3010 }), 0.25, 5.7, 0.6));
  g.position.set(SPOT.hollow.x, 0, SPOT.hollow.z); scene.add(g);
  const body = addStatic(new Jolt.CylinderShape(2.5, 1.2), SPOT.hollow.x, 2.5, SPOT.hollow.z);
  boss = { group: g, body, volley: 2, progress: 0, freed: false, lvl: 100 };
  say('[Warden] Thornmother - a prisoner bound to the First Seal. Do not strike her. HOLD [E] / FREE to free her.', 6);
}

// ---------------------------------------------------------------- input
const keys = {};
addEventListener('keydown', (e) => { keys[e.code] = true; if (e.code === 'Space') e.preventDefault(); });
addEventListener('keyup', (e) => { keys[e.code] = false; });
const joy = { x: 0, z: 0, id: null, ox: 0, oy: 0 };
const touchBtn = { atk: false, free: false };
const jz = $('joy');
jz.addEventListener('pointerdown', (e) => { joy.id = e.pointerId; joy.ox = e.clientX; joy.oy = e.clientY; jz.setPointerCapture(e.pointerId); });
jz.addEventListener('pointermove', (e) => {
  if (e.pointerId !== joy.id) return;
  const dx = e.clientX - joy.ox, dy = e.clientY - joy.oy, l = Math.min(Math.hypot(dx, dy), 50);
  const a = Math.atan2(dy, dx); joy.x = Math.cos(a) * l / 50; joy.z = Math.sin(a) * l / 50;
  $('knob').style.transform = `translate(${joy.x * 40}px,${joy.z * 40}px)`;
});
const joyEnd = (e) => { if (e.pointerId === joy.id) { joy.id = null; joy.x = joy.z = 0; $('knob').style.transform = ''; } };
jz.addEventListener('pointerup', joyEnd); jz.addEventListener('pointercancel', joyEnd);
const hold = (id, k) => { const b = $(id); b.addEventListener('pointerdown', (e) => { e.preventDefault(); touchBtn[k] = true; }); for (const ev of ['pointerup', 'pointerleave', 'pointercancel']) b.addEventListener(ev, () => { touchBtn[k] = false; }); };
hold('btnAtk', 'atk'); hold('btnFree', 'free');
addEventListener('pointerdown', (e) => { if (e.target === renderer.domElement && S.started) touchBtn.atk = true; });
addEventListener('pointerup', (e) => { if (e.target === renderer.domElement) touchBtn.atk = false; });

// ---------------------------------------------------------------- HUD
let msgTimer = 0;
function say(t, secs = 4) { $('msg').textContent = t; $('msg').style.opacity = 1; msgTimer = secs; }
function gainXp(n) {
  S.xp += n;
  while (S.xp >= xpNeed(S.lvl)) { S.xp -= xpNeed(S.lvl); S.lvl++; S.maxHp = maxHpFor(S.lvl); S.hp = S.maxHp; say(`[Level Up] Kaelen is now Lv.${S.lvl}`, 3); burst(ppos(), 30, 0xffe070, 5, 5, 0.9); }
}
function questText() {
  const n = enemies.filter((e) => e.kind === 'goblin').length;
  switch (S.stage) {
    case 0: return `[Survive] Hold Mossbrook against the goblin raid. Goblins left: ${n}`;
    case 1: return `[The Rot Spreads] Follow the black rot to the Rotting Grove.`;
    case 2: return `[Thorn Brute] Kill the Lv.22 Thorn Brute. Take the Key of Thorns.`;
    case 3: return `[Rootdeep Hollow] Reach the Hollow with the Key of Thorns.`;
    case 4: return `[Goblin King] Defeat Grubnak and his goblins.`;
    case 5: return `[The First Seal] Free the Thornmother. Hold [E] / FREE near her. Do not strike her.`;
    default: return `[Quest Complete] The First Seal is broken.`;
  }
}
function target() {
  return [null, SPOT.grove, SPOT.grove, SPOT.hollow, SPOT.hollow, SPOT.hollow][S.stage] || null;
}
function hud() {
  $('lvl').textContent = `Lv.${S.lvl}`; $('hpfill').style.width = `${clamp(S.hp / S.maxHp, 0, 1) * 100}%`;
  $('hptxt').textContent = `${Math.ceil(S.hp)} / ${S.maxHp}`; $('xpfill').style.width = `${(S.xp / xpNeed(S.lvl)) * 100}%`;
  $('gold').textContent = `${Math.floor(S.gold)} gold`;
  $('party').textContent = 'Turnip Company: Kaelen, ' + S.party.join(', ');
  $('quest').textContent = questText();
  // elite warning
  const p = ppos(); let warn = null;
  for (const e of enemies) if (e.k.elite && e.lvl >= S.lvl + 15) { const q = epos(e); if (Math.hypot(q.x - p.x, q.z - p.z) < 22) warn = e; }
  $('warn').style.display = warn ? 'block' : 'none';
  if (warn) $('warn').textContent = `[WARNING] ${warn.k.name} Lv.${warn.lvl} - 15+ levels above you. Aldric's rule: run. (Or fight with the whole party.)`;
  const t = target();
  const arrow = $('arrow');
  if (t) {
    const dx = t.x - p.x, dz = t.z - p.z; arrow.style.display = 'block';
    arrow.style.transform = `rotate(${Math.atan2(dz, dx) + Math.PI / 2}rad)`; $('dist').textContent = `${Math.round(Math.hypot(dx, dz))}m`;
  } else { arrow.style.display = 'none'; $('dist').textContent = ''; }
  const fb = $('freebar'); fb.style.display = boss && !boss.freed && S.stage === 5 ? 'block' : 'none';
  if (boss) $('freefill').style.width = `${(boss.progress / 3) * 100}%`;
}

// ---------------------------------------------------------------- death / Toll
function die() {
  const loss = Math.floor(S.gold * 0.3), oldL = S.lvl;
  S.gold -= loss; S.lvl = Math.max(1, S.lvl - 2); S.xp = 0; S.maxHp = maxHpFor(S.lvl); S.hp = S.maxHp;
  const p = player.body; BI.SetPosition(p.GetID(), new Jolt.RVec3(3, 1, 5), Jolt.EActivation_Activate); setVel(p, 0, 0);
  const t = $('toll'); t.style.display = 'block'; t.innerHTML = `<b>[Status: Deceased]</b><br>The Toll: -${loss} gold (30%), 15% of your items, ${oldL - S.lvl} levels.<br>You wake at the Mossbrook shrine.`;
  setTimeout(() => { t.style.display = 'none'; }, 3500);
  S.hurtT = 2;
}

// ---------------------------------------------------------------- stage logic
function startGame() {
  S.started = true; $('title').style.display = 'none'; $('hud').style.display = 'block';
  wave('goblin', 6, 0, 0, 20, 3); say('[Quest] Survive. Goblins are raiding the farm.', 5);
}
function updateStage() {
  const p = ppos(), goblins = enemies.filter((e) => e.kind === 'goblin');
  if (S.stage === 0) {
    if (!S.waveCleared[0] && goblins.length === 0) {
      S.waveCleared[0] = true; S.party.push('Sophie', 'Herlinda');
      addCompanion('Sophie', person(COLORS.sophie, { hair: 0xe0b060, tall: 1.25 }));
      addCompanion('Herlinda', person(COLORS.herlinda, { hair: 0xb090e0 }));
      say('Sophie and Herlinda join the Turnip Company. Mossbrook is under siege!', 5);
      setTimeout(() => wave('goblin', 10, 0, 0, 22, 5), 2500);
    } else if (S.waveCleared[0] && !S.waveCleared[1] && goblins.length === 0 && enemies.length === 0 && S.killsStage >= 16) {
      S.waveCleared[1] = true; S.stage = 1; say('[Quest Complete] Mossbrook holds. The black rot is spreading...', 5);
    }
  } else if (S.stage === 1 && Math.hypot(p.x - SPOT.grove.x, p.z - SPOT.grove.z) < 12) {
    S.stage = 2; const e = spawn('brute', SPOT.grove.x + 6, SPOT.grove.z + 4, 22); wave('goblin', 3, SPOT.grove.x, SPOT.grove.z, 9, 4);
    say('A Lv.22 Thorn Brute blocks the grove. Fight with the party. Dodge its red ring.', 5);
  } else if (S.stage === 2 && S.hasKey) { S.stage = 3; say('Key of Thorns in hand. Rootdeep Hollow lies to the north-west.', 4); }
  else if (S.stage === 3 && Math.hypot(p.x - SPOT.hollow.x, p.z - SPOT.hollow.z) < 14) {
    S.stage = 4; spawn('grubnak', SPOT.hollow.x + 7, SPOT.hollow.z + 4, 36); wave('goblin', 6, SPOT.hollow.x, SPOT.hollow.z, 10, 12);
    say('Goblin King Grubnak (Lv.36) and his horde.', 4);
  } else if (S.stage === 4 && enemies.length === 0) { S.stage = 5; spawnThornmother(); }
  else if (S.stage === 5 && boss && boss.freed) { S.stage = 6; finish(); }
}
function finish() {
  S.lvl = Math.max(S.lvl, 35); S.maxHp = maxHpFor(S.lvl); S.hp = S.maxHp;
  setTimeout(() => { S.over = true; $('end').style.display = 'flex'; }, 3500);
}

// ---------------------------------------------------------------- update loop
const clock = new THREE.Clock(); let acc = 0;
const tmp = new THREE.Vector3();
function pushOutOfTrees(g, rad) {
  for (const t of trees) { const dx = g.position.x - t.x, dz = g.position.z - t.z, d = Math.hypot(dx, dz), m = t.r + rad; if (d < m && d > 0.001) { g.position.x = t.x + (dx / d) * m; g.position.z = t.z + (dz / d) * m; } }
}
function nearestEnemy(p, maxD) {
  let best = null, bd = maxD;
  for (const e of enemies) { const q = epos(e), d = Math.hypot(q.x - p.x, q.z - p.z); if (d < bd) { bd = d; best = e; } }
  return best ? { e: best, d: bd } : null;
}
function step(dt) {
  S.t += dt;
  const p = ppos();
  // --- movement input
  let ix = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + joy.x;
  let iz = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0) + joy.z;
  const il = Math.hypot(ix, iz); if (il > 1) { ix /= il; iz /= il; }
  const spd = 7.2;
  if (S.hurtT > 0) S.hurtT -= dt;
  setVel(player.body, ix * spd, iz * spd);
  if (il > 0.15) S.face.set(ix, 0, iz).normalize();
  // --- attack
  S.atkCd -= dt;
  const wantAtk = keys.Space || keys.KeyJ || touchBtn.atk;
  if (wantAtk && S.atkCd <= 0) {
    S.atkCd = 0.42;
    const ne = nearestEnemy(p, 4); if (ne && il < 0.15) { const q = epos(ne.e); S.face.set(q.x - p.x, 0, q.z - p.z).normalize(); }
    sword.userData.swing = 0.22;
    for (const e of enemies.slice()) {
      const q = epos(e), dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz);
      if (d < 2.8 + e.k.r && (dx * S.face.x + dz * S.face.z) / (d || 1) > 0.1) hurtEnemy(e, dmgFor(S.lvl), p, 9);
    }
    if (boss && !boss.freed) { const d = Math.hypot(SPOT.hollow.x - p.x, SPOT.hollow.z - p.z); if (d < 4.5) { boss.progress = Math.max(0, boss.progress - 0.6); say('Wardens are prisoners, not monsters. Do not strike her.', 2); } }
  }
  // --- free the warden
  if (boss && !boss.freed && S.stage === 5) {
    const d = Math.hypot(SPOT.hollow.x - p.x, SPOT.hollow.z - p.z);
    if ((keys.KeyE || touchBtn.free) && d < 6) boss.progress += dt; else boss.progress = Math.max(0, boss.progress - dt * 0.3);
    if (boss.progress >= 3) {
      boss.freed = true; burst({ x: SPOT.hollow.x, y: 2, z: SPOT.hollow.z }, 220, 0xffb0d0, 7, 7, 2.2);
      scene.remove(boss.group); removeBody(boss.body); shots.forEach((s) => scene.remove(s.m)); shots.length = 0;
      say('[Seal Broken] The Thornmother dissolves into flower petals. The First Seal breaks. Kaelen reaches Lv.35.', 6);
    }
    boss.volley -= dt;
    if (boss.volley <= 0 && !boss.freed) {
      boss.volley = 2.6; const n = 14, off = Math.random() * 6;
      for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2 + off; shoot({ x: SPOT.hollow.x, z: SPOT.hollow.z }, { x: Math.cos(a), z: Math.sin(a) }, 6, 9, false, 0xaa4422, 4.5); }
      // aimed shot
      const dx = p.x - SPOT.hollow.x, dz = p.z - SPOT.hollow.z, l = Math.hypot(dx, dz) || 1;
      shoot({ x: SPOT.hollow.x, z: SPOT.hollow.z }, { x: dx / l, z: dz / l }, 9, 9, false, 0xff6633, 3.5);
    }
  }
  // --- enemies
  for (const e of enemies) {
    const q = epos(e), dx = p.x - q.x, dz = p.z - q.z, d = Math.hypot(dx, dz);
    if (e.stun > 0) { e.stun -= dt; continue; }
    if (e.atk > 0) { // winding up
      e.atk -= dt; setVel(e.body, 0, 0); e.ring.material.opacity = 0.7 * (1 - e.atk / e.k.wind);
      if (e.atk <= 0) {
        e.ring.material.opacity = 0;
        if (d < e.k.range + 0.8 && S.hurtT <= 0) { S.hp -= e.k.dmg; S.hurtT = 0.35; burst(p, 6, 0xff4040, 3, 3, 0.4); if (S.hp <= 0) die(); }
      }
    } else if (d < e.k.range) { e.atk = e.k.wind; e.ring.scale.setScalar(1); }
    else {
      e.pathT -= dt;
      if (e.pathT <= 0) {
        e.pathT = 0.35 + Math.random() * 0.15;
        const r = navQuery.computePath({ x: q.x, y: 0, z: q.z }, { x: p.x, y: 0, z: p.z }, { halfExtents: navHalf });
        e.path = r.success && r.path.length > 1 ? r.path : null; e.pi = 1;
      }
      let tx = p.x, tz = p.z;
      if (e.path) {
        while (e.pi < e.path.length - 1 && Math.hypot(e.path[e.pi].x - q.x, e.path[e.pi].z - q.z) < 0.7) e.pi++;
        tx = e.path[Math.min(e.pi, e.path.length - 1)].x; tz = e.path[Math.min(e.pi, e.path.length - 1)].z;
      }
      const vx = tx - q.x, vz = tz - q.z, vl = Math.hypot(vx, vz) || 1;
      setVel(e.body, (vx / vl) * e.k.spd, (vz / vl) * e.k.spd);
    }
    e.group.rotation.y = Math.atan2(dx, dz);
  }
  // --- projectiles
  for (let i = shots.length - 1; i >= 0; i--) {
    const s = shots[i]; s.life -= dt; s.m.position.x += s.vx * dt; s.m.position.z += s.vz * dt;
    let dead = s.life <= 0;
    if (!dead && s.friendly) for (const e of enemies.slice()) { const q = epos(e); if (Math.hypot(q.x - s.m.position.x, q.z - s.m.position.z) < e.k.r + 0.5) { hurtEnemy(e, s.dmg, s.m.position, 3); dead = true; break; } }
    if (!dead && !s.friendly && Math.hypot(p.x - s.m.position.x, p.z - s.m.position.z) < 0.7 && S.hurtT <= 0) { S.hp -= s.dmg; S.hurtT = 0.4; if (boss) boss.progress = Math.max(0, boss.progress - 0.5); burst(p, 5, 0xff4040, 3, 3, 0.4); dead = true; if (S.hp <= 0) die(); }
    if (dead) { scene.remove(s.m); shots.splice(i, 1); }
  }
  // --- companions
  const pp = new THREE.Vector3(p.x, 0, p.z);
  let slot = 0;
  for (const c of Object.values(companions)) {
    const g = c.group; c.cd -= dt;
    const a = Math.PI + slot * 0.9 - 0.9, off = new THREE.Vector3(Math.sin(a), 0, Math.cos(a)).multiplyScalar(2.4 + slot * 0.3); slot++;
    const ne = nearestEnemy(pp, 16);
    let goal = pp.clone().add(off), sp = 6.5;
    if (c.name === 'Mochi' && ne && ne.d < 11) { const q = epos(ne.e); goal.set(q.x, 0, q.z); sp = 9; if (ne.d < 2.2 && c.cd <= 0) { c.cd = 0.8; hurtEnemy(ne.e, 6 + S.lvl * 1.5, g.position, 4); } }
    if (c.name === 'Sophie' && ne && ne.d < 6) { const q = epos(ne.e); goal.set(q.x, 0, q.z).lerp(pp, 0.35); if (ne.d < 2.6 && c.cd <= 0) { c.cd = 1.4; hurtEnemy(ne.e, 5 + S.lvl, g.position, 12); burst(g.position, 8, 0xe8c36a, 4, 2, 0.4); } }
    if (c.name === 'Serena' && ne && ne.d < 15 && c.cd <= 0) { c.cd = 1.0; const q = epos(ne.e), dx = q.x - g.position.x, dz = q.z - g.position.z, l = Math.hypot(dx, dz) || 1; shoot(g.position, { x: dx / l, z: dz / l }, 22, 8 + S.lvl * 1.4, true, 0xffe0a0, 1.2); }
    if (c.name === 'Herlinda' && c.cd <= 0 && S.hp < S.maxHp * 0.7 && g.position.distanceTo(pp) < 8) { c.cd = 4; S.hp = Math.min(S.maxHp, S.hp + S.maxHp * 0.25); burst(p, 18, 0xfff0a0, 3, 4, 0.8); }
    tmp.copy(goal).sub(g.position); tmp.y = 0; const dl = tmp.length();
    if (dl > 0.4) { tmp.multiplyScalar(Math.min(dl * 3, sp) / dl * dt); g.position.add(tmp); g.rotation.y = Math.atan2(tmp.x, tmp.z); }
    g.position.y = 0; pushOutOfTrees(g, 0.5);
    if (g.position.distanceTo(pp) > 18) g.position.copy(pp).add(off);
  }
  updateStage();
}

function frame() {
  const dt = Math.min(clock.getDelta(), 0.1);
  if (S.started && !S.over) {
    acc += dt; let n = 0;
    while (acc >= 1 / 60 && n++ < 4) { step(1 / 60); jolt.Step(1 / 60, 1); acc -= 1 / 60; }
  }
  // sync visuals
  const p = ppos(); player.group.position.set(p.x, 0, p.z);
  player.group.rotation.y = Math.atan2(S.face.x, S.face.z);
  const sw = sword.userData.swing || 0; if (sw > 0) { sword.userData.swing = sw - dt; sword.rotation.x = -1.3 + (1 - sw / 0.22) * 2.2; } else sword.rotation.x = 0;
  player.group.visible = S.hurtT <= 0 || Math.floor(S.t * 20) % 2 === 0;
  for (const e of enemies) { const q = epos(e); e.group.position.set(q.x, 0, q.z); e.ring.position.set(q.x, 0.06, q.z); if (e.flash > 0) e.flash -= dt; e.group.scale.y = 1 + (e.flash > 0 ? 0.12 : 0); }
  if (boss && !boss.freed) boss.group.rotation.y += dt * 0.2;
  stepParticles(dt);
  if (msgTimer > 0 && (msgTimer -= dt) <= 0) $('msg').style.opacity = 0;
  camera.position.lerp(tmp.set(p.x, 24, p.z + 17), 0.12); camera.lookAt(p.x, 0.5, p.z - 1);
  sun.position.set(p.x + 30, 50, p.z + 20); sun.target.position.set(p.x, 0, p.z);
  if (S.started) hud();
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
$('play').addEventListener('click', startGame);
$('replay')?.addEventListener('click', () => location.reload());
function teleport(x, z) { BI.SetPosition(player.body.GetID(), new Jolt.RVec3(x, 1, z), Jolt.EActivation_Activate); }
function killAll() { for (const e of enemies.slice()) killEnemy(e); }
window.__game = { teleport, killAll, key: (k, v) => { keys[k] = v; }, S, enemies, startGame, player, ppos, trees, nav, get boss() { return boss; }, step, jolt };
camera.position.set(2, 24, 23);
frame();
