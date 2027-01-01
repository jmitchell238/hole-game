// The Island level. js/levels/island-plan.js rolls a new archipelago every match
// (where the coasts run, which place is where, every item, what sails, swims and
// strolls, and the painted sea and sand); this file hands it to the game. How to
// add a level: see city.js.
(function () {

let plan = null;

// world, spawns, zones, movers and loops are rolled every match.
function generate() {
  plan = planIsland(() => rand(0, 1));
  this.world = plan.world;
  this.playerSpawn = plan.playerSpawn;
  this.botSpawns = plan.botSpawns;
  this.movers = plan.movers;
  this.loops = plan.loops;
  this.zones = plan.zones;
}

function populate(addProp) {
  for (const o of plan.items) addProp(o.name, o.x, o.z, o.rot, { variant: o.v });
}

// ---- The old island props ------------------------------------------------------
// The map no longer uses them; they stay registered because Size Lab shows them.
const PALM_LEAF = new THREE.MeshLambertMaterial({ color: 0x3da157 });
const HUT_WALL  = new THREE.MeshLambertMaterial({ color: 0xc9a06a });
const THATCH    = new THREE.MeshLambertMaterial({ color: 0xb08d4f });
const HULL      = new THREE.MeshLambertMaterial({ color: 0x8a5a33 });
const SAIL      = new THREE.MeshLambertMaterial({ color: 0xf2ede0 });
const DRIFT     = new THREE.MeshLambertMaterial({ color: 0xb0a189 });
const FLAME     = new THREE.MeshBasicMaterial({ color: 0xff8c3a });

registerProp('palm', { r: 7, h: 30 }, function () {
  const g = new THREE.Group();
  const lean = rand(0, Math.PI*2);
  const lx = Math.cos(lean), lz = Math.sin(lean);
  for (let s = 0; s < 5; s++)
    g.add(part(new THREE.CylinderGeometry(1.1 - s*0.12, 1.3 - s*0.12, 5.4, 7),
      MAT.trunk, lx * s*s*0.32, 2.5 + s*4.9, lz * s*s*0.32));
  const tx = lx*5.1, tz = lz*5.1;
  for (let k = 0; k < 6; k++) {
    const th = k/6*Math.PI*2;
    const leaf = part(new THREE.BoxGeometry(11, 0.5, 3), PALM_LEAF,
      tx + Math.cos(th)*5, 25, tz + Math.sin(th)*5);
    leaf.rotation.z = -0.35; leaf.rotation.y = -th;
    g.add(leaf);
  }
  g.add(part(new THREE.SphereGeometry(1, 7, 6), MAT.trunk, tx+1, 23.5, tz));
  g.add(part(new THREE.SphereGeometry(1, 7, 6), MAT.trunk, tx-0.5, 23.5, tz+1));
  return g;
}, true);

registerProp('rock', { r: 6, h: 8 }, function () {
  const g = new THREE.Group();
  for (let k = 0; k < 3; k++) {
    const s = rand(2.2, 4.4);
    const m = part(new THREE.DodecahedronGeometry(s, 0), MAT.stone,
      rand(-3, 3), s*0.7, rand(-3, 3));
    m.rotation.set(rand(0, 3), rand(0, 3), rand(0, 3));
    g.add(m);
  }
  return g;
}, false);

registerProp('hut', { r: 11, h: 20 }, function () {
  const g = new THREE.Group();
  g.add(part(new THREE.CylinderGeometry(7.5, 8, 9, 10), HUT_WALL, 0, 4.5, 0));
  g.add(part(new THREE.ConeGeometry(11, 9, 10), THATCH, 0, 13, 0));
  g.add(part(new THREE.BoxGeometry(3.4, 5.5, 0.8), MAT.dark, 0, 2.75, 7.7));
  return g;
}, true);

registerProp('boat', { r: 9, h: 16 }, function () {
  const g = new THREE.Group();
  g.add(part(new THREE.BoxGeometry(16, 3, 6), HULL, 0, 2, 0));
  g.add(part(new THREE.BoxGeometry(13, 1.5, 4), MAT.wood, 0, 3.4, 0));
  g.add(part(new THREE.CylinderGeometry(0.4, 0.4, 12, 6), MAT.trunk, 1.5, 9, 0));
  g.add(part(new THREE.BoxGeometry(0.4, 7.5, 5.5), SAIL, 1.5, 9.8, 3));
  return g;
}, true);

registerProp('umbrella', { r: 4, h: 14 }, function () {
  const g = new THREE.Group();
  const colors = [0xf04040, 0x40a0f0, 0xf0d040];
  const color1 = pick(colors);
  const color2 = pick(colors.filter(c => c !== color1));
  g.add(part(new THREE.CylinderGeometry(0.3, 0.3, 11, 6), MAT.dark, 0, 6, 0));
  const canopy = part(new THREE.ConeGeometry(3.5, 3.5, 8), new THREE.MeshLambertMaterial({ color: color1 }), 0, 10.5, 0);
  g.add(canopy);
  for (let s = 0; s < 8; s++) {
    const th = s/8*Math.PI*2;
    const strip = part(new THREE.BoxGeometry(0.3, 2, 0.2), new THREE.MeshLambertMaterial({ color: color2 }),
      Math.cos(th)*2.8, 10.5, Math.sin(th)*2.8);
    g.add(strip);
  }
  return g;
}, true);

registerProp('driftwood', { r: 5, h: 4 }, function () {
  const g = new THREE.Group();
  const log1 = part(new THREE.CylinderGeometry(0.6, 0.6, 9, 5), DRIFT, 0, 2, 0);
  log1.rotation.z = Math.PI/4; g.add(log1);
  const log2 = part(new THREE.CylinderGeometry(0.6, 0.6, 9, 5), DRIFT, 0, 2, 0);
  log2.rotation.z = -Math.PI/4; g.add(log2);
  return g;
}, false);

registerProp('campfire', { r: 4, h: 7 }, function () {
  const g = new THREE.Group();
  for (let s = 0; s < 5; s++) {
    const th = s/5*Math.PI*2;
    const r = 2.5;
    const stone = part(new THREE.SphereGeometry(0.8, 6, 4), MAT.stone,
      Math.cos(th)*r, 0.8, Math.sin(th)*r);
    g.add(stone);
  }
  for (let l = 0; l < 3; l++) {
    const th = Math.random()*Math.PI*2;
    const log = part(new THREE.CylinderGeometry(0.4, 0.4, 4, 4), MAT.dark,
      Math.cos(th)*1.5, 2, Math.sin(th)*1.5);
    log.rotation.z = rand(0.2, 1.0);
    g.add(log);
  }
  const flame = part(new THREE.ConeGeometry(1.8, 3.5, 8), FLAME, 0, 3.5, 0);
  g.add(flame);
  return g;
}, false);

registerProp('chest', { r: 3.5, h: 5 }, function () {
  const g = new THREE.Group();
  const gold = new THREE.MeshLambertMaterial({ color: 0xd9a730 });
  g.add(part(new THREE.BoxGeometry(6, 3, 4), new THREE.MeshLambertMaterial({ color: 0x8b6f47 }), 0, 1.5, 0));
  g.add(part(new THREE.BoxGeometry(6.2, 0.4, 4.2), gold, 0, 3.2, 0));
  g.add(part(new THREE.BoxGeometry(6, 1.8, 4), new THREE.MeshLambertMaterial({ color: 0x704a2a }), 0, 3.8, 0));
  g.add(part(new THREE.BoxGeometry(0.4, 1, 4.2), gold, -3.2, 3.2, 0));
  g.add(part(new THREE.BoxGeometry(0.4, 1, 4.2), gold, 3.2, 3.2, 0));
  return g;
}, false);

registerProp('pier', { r: 13, h: 6 }, function () {
  const g = new THREE.Group();
  g.add(part(new THREE.BoxGeometry(34, 2, 10), MAT.wood, 0, 1, 0));
  for (const [lx, lz] of [[-16,-4],[16,-4],[-16,4],[16,4]])
    g.add(part(new THREE.CylinderGeometry(1.2, 1.2, 2, 6), MAT.dark, lx, 1, lz));
  for (const [mx, mz] of [[-14, 5],[14, 5]])
    g.add(part(new THREE.CylinderGeometry(0.8, 0.8, 3, 6), MAT.dark, mx, 1.5, mz));
  return g;
}, true);

// Larger meeting-hall hut for village centers
registerProp('longhouse', { r: 16, h: 22 }, function () {
  const g = new THREE.Group();
  g.add(part(new THREE.BoxGeometry(26, 10, 12), HUT_WALL, 0, 5, 0));
  g.add(part(new THREE.ConeGeometry(16, 10, 10), THATCH, 0, 14, 0));
  g.add(part(new THREE.BoxGeometry(4, 6, 0.8), MAT.dark, 0, 3, 6.2));
  // Side stilts
  for (const [sx, sz] of [[-10, -4], [10, -4], [-10, 4], [10, 4]])
    g.add(part(new THREE.CylinderGeometry(0.7, 0.7, 4, 6), MAT.trunk, sx, 2, sz));
  return g;
}, true);

// Coastal landmark: striped lighthouse
registerProp('lighthouse', { r: 10, h: 48 }, function () {
  const g = new THREE.Group();
  const white = new THREE.MeshLambertMaterial({ color: 0xf2f4f6 });
  const red = new THREE.MeshLambertMaterial({ color: 0xc23a24 });
  const dark = MAT.dark;
  g.add(part(new THREE.CylinderGeometry(5.5, 7, 34, 12), white, 0, 17, 0));
  // Red stripes
  for (const y of [8, 16, 24])
    g.add(part(new THREE.CylinderGeometry(5.7, 5.7, 3.2, 12), red, 0, y, 0));
  // Lantern room + roof
  g.add(part(new THREE.CylinderGeometry(4.2, 4.2, 6, 10), white, 0, 37, 0));
  g.add(part(new THREE.CylinderGeometry(3.2, 3.2, 3, 8),
    new THREE.MeshLambertMaterial({ color: 0xffe08a }), 0, 41, 0));
  g.add(part(new THREE.ConeGeometry(5.5, 5, 10), red, 0, 45, 0));
  g.add(part(new THREE.BoxGeometry(2.2, 4, 0.6), dark, 0, 2, 6.5));
  return g;
}, true);

// A bright tropical morning: turquoise sky, warm sun, sea-green bounce light.
registerLevel({
  id: 'island',
  name: 'Island',
  sky: 0xa6e6f7,
  hemi: [0xeafcff, 0x63b7ae, 0.9],
  sunColor: 0xfff0c8,
  soil: ['#c99a55', '#3f2a1c'],
  skirtColor: ISLAND_COLORS.deep,
  paintPad: ISLAND_PAD,
  progressLabel: 'Islands devoured',
  startR: 8,
  generate,
  paintGround(p) { plan.paint(p); },
  populate,
});

})();
