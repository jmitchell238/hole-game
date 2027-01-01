// The Winter City level. js/levels/winter-plan.js rolls a new snow town every
// match (which place is where, every item, what moves and the painted ground);
// this file hands it to the game. How to add a level: see city.js.
(function () {

let plan = null;

// world, spawns, zones, movers and loops are rolled every match.
function generate() {
  plan = planWinter(() => rand(0, 1));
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

// The old Winter map's items. Nothing on the map uses them now; Size Lab shows them.
registerProp('snowman', {r:3.5,h:9}, function() {
  const g = new THREE.Group();
  const snow = new THREE.MeshLambertMaterial({ color: 0xf2f4f6 });
  const coal = new THREE.MeshLambertMaterial({ color: 0x1a1a1a });
  const stick = new THREE.MeshLambertMaterial({ color: 0x5a4a3a });
  // Three stacked white spheres
  g.add(part(new THREE.SphereGeometry(3, 10, 8), snow, 0, 3, 0));
  g.add(part(new THREE.SphereGeometry(2.4, 10, 8), snow, 0, 7.5, 0));
  g.add(part(new THREE.SphereGeometry(1.8, 10, 8), snow, 0, 10.5, 0));
  // Carrot nose
  const noseCone = part(new THREE.ConeGeometry(0.4, 1.2, 8),
    new THREE.MeshLambertMaterial({ color: 0xff9933 }), 1.8, 9.5, 0);
  noseCone.rotation.z = Math.PI/2;
  g.add(noseCone);
  // Coal eyes
  g.add(part(new THREE.SphereGeometry(0.3, 6, 5), coal, 0.6, 11, 0.6));
  g.add(part(new THREE.SphereGeometry(0.3, 6, 5), coal, -0.6, 11, 0.6));
  // Stick arms
  g.add(part(new THREE.BoxGeometry(3, 0.3, 0.3), stick, -2.5, 7.5, 0));
  g.add(part(new THREE.BoxGeometry(3, 0.3, 0.3), stick, 2.5, 7.5, 0));
  // Top hat
  g.add(part(new THREE.CylinderGeometry(1.4, 1.4, 0.3, 10), coal, 0, 12.2, 0));
  g.add(part(new THREE.CylinderGeometry(1.0, 1.0, 1.6, 10), coal, 0, 13.1, 0));
  return g;
}, false);

registerProp('snowpine', {r:5,h:22}, function() {
  const g = new THREE.Group();
  const greenMat = new THREE.MeshLambertMaterial({ color: 0x1a5c3a });
  const whiteMat = new THREE.MeshLambertMaterial({ color: 0xf2f4f6 });
  // Three stacked green cones with snow caps
  for (let i = 0; i < 3; i++) {
    const y = 4 + i*7;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(5-i*1.2, 6, 12), greenMat);
    cone.position.y = y;
    g.add(cone);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(5-i*1.2+0.5, 1.5, 12), whiteMat);
    cap.position.y = y + 3.5;
    g.add(cap);
  }
  return g;
}, false);

registerProp('igloo', {r:8,h:10}, function() {
  const g = new THREE.Group();
  const iceMat = new THREE.MeshLambertMaterial({ color: 0xcfe6f4 });
  // White dome (hemisphere)
  const dome = new THREE.Mesh(new THREE.SphereGeometry(8, 12, 8), iceMat);
  dome.position.y = 5;
  dome.scale.y = 0.7;
  g.add(dome);
  // Tunnel entrance (box)
  const tunnel = new THREE.Mesh(new THREE.BoxGeometry(4, 3, 3), iceMat);
  tunnel.position.set(0, 2, 7);
  g.add(tunnel);
  return g;
}, false);

registerProp('giftbox', {r:2.5,h:4}, function() {
  const colors = [0xff4444, 0x4444ff, 0x44ff44];
  const color = pick(colors);
  const g = new THREE.Group();
  const boxMat = new THREE.MeshLambertMaterial({ color });
  const lidMat = new THREE.MeshLambertMaterial({ color: 0xffd700 });
  // Main box
  const box = new THREE.Mesh(new THREE.BoxGeometry(5, 3.2, 5), boxMat);
  box.position.set(0, 1.6, 0);
  g.add(box);
  // Lid
  const lid = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.6, 5.2), lidMat);
  lid.position.set(0, 3.2, 0);
  g.add(lid);
  // Ribbon strips
  const ribV = new THREE.Mesh(new THREE.BoxGeometry(0.4, 4.2, 5.4), lidMat);
  ribV.position.set(0, 2, 0);
  g.add(ribV);
  const ribH = new THREE.Mesh(new THREE.BoxGeometry(5.4, 4.2, 0.4), lidMat);
  ribH.position.set(0, 2, 0);
  g.add(ribH);
  return g;
}, false);

registerProp('sled', {r:4,h:3}, function() {
  const g = new THREE.Group();
  const redMat = new THREE.MeshLambertMaterial({ color: 0xd84040 });
  const metalMat = new THREE.MeshLambertMaterial({ color: 0x7a8a9a });
  g.add(part(new THREE.BoxGeometry(8, 0.8, 3), redMat, 0, 0.8, 0));
  g.add(part(new THREE.BoxGeometry(8, 0.6, 1), metalMat, 0, 0.3, -1.5));
  g.add(part(new THREE.BoxGeometry(8, 0.6, 1), metalMat, 0, 0.3, 1.5));
  return g;
}, false);

registerProp('xmastree', {r:10,h:46}, function() {
  const g = new THREE.Group();
  const darkGreenMat = new THREE.MeshLambertMaterial({ color: 0x0a3a1a });
  const ornamentColors = [0xff4444, 0x4444ff, 0x44ff44, 0xffdd00, 0xff8844];

  // Tall dark-green cone stack
  for (let i = 0; i < 4; i++) {
    const h = 14 - i*2;
    const r = 10 - i*2;
    const cone = new THREE.Mesh(new THREE.ConeGeometry(r, h, 16), darkGreenMat);
    cone.position.y = 7 + i*6;
    g.add(cone);
  }

  // Colored ornament spheres scattered on tree
  for (let k = 0; k < 16; k++) {
    const angle = Math.random() * Math.PI * 2;
    const height = 10 + Math.random() * 30;
    const rad = 8 * (1 - height/40);
    const x = Math.cos(angle) * rad;
    const z = Math.sin(angle) * rad;
    const ornColor = pick(ornamentColors);
    const ornament = new THREE.Mesh(new THREE.SphereGeometry(0.8, 8, 6),
      new THREE.MeshLambertMaterial({ color: ornColor }));
    ornament.position.set(x, height, z);
    g.add(ornament);
  }

  // Gold star on top
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(1.2, 0),
    new THREE.MeshLambertMaterial({ color: 0xffd700 }));
  star.position.y = 44;
  g.add(star);

  return g;
}, true);  // casts shadow

registerLevel({
  id: 'winter',
  name: 'Winter City',
  sky: 0xa9c6f0,
  hemi: [0xdfeaff, 0x8c94c4, 0.9],
  sunColor: 0xffd9a8,
  soil: ['#7d6a8e', '#2f3358'],
  skirtColor: WINTER_COLORS.snow,
  paintPad: WINTER_PAD,
  progressLabel: 'City devoured',
  startR: 8,
  generate,
  paintGround(p) { plan.paint(p); },
  populate,
});

})();
