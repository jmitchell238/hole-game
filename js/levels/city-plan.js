// The City layout as plain data (no THREE, no DOM), so Node can check it.
// planCity(rng) rolls one town: what stands where, what drives and walks where,
// and what is painted on the ground. js/levels/city.js turns it into a level.
//
// The town is a 4x4 grid of blocks. Each block is one zone (park, downtown,
// suburb ...) drawn by a function in ZONES, in block coordinates: middle at
// 0,0, x east, z south, building ground from -104 to 104, sidewalk out to 122.
// Every item goes through put(), which refuses a spot that is taken, in a lane
// or on a walking line, so a template can suggest more than fits.

// name: [radius, height]. The builders in js/items/ keep to the same list.
const CITY_SIZES = {
  // street, park and people
  pigeon: [1.6, 2.6], duck: [1.8, 3], ball: [1.5, 3], cone2: [1.7, 4], meter: [1.4, 7], streetsign: [1.6, 13],
  drum: [2, 5], hydrant2: [2.2, 6], bin: [2.3, 7], postbox: [2.3, 8], newsbox: [2.2, 6], lamp: [2.2, 26],
  trafficlight: [2.6, 22], kid: [2.4, 7], walker: [3, 10], pup: [2.8, 5], crate: [2.8, 5], planter: [3, 5],
  scooter: [3.2, 7], bicycle: [4.2, 6], cafetable: [4.6, 11], bench2: [5.5, 5], picnic: [5.6, 5], shrub: [5, 7],
  flowerbed: [6, 3], statue: [6, 18], trampoline: [6.5, 5], foodcart: [7, 13], slide: [7.5, 11], treepine: [7.5, 34],
  stall2: [8, 13], treeblossom: [8, 26], hedge: [8, 6], busstop: [8.5, 12], treeround: [8.5, 30], billboard: [9, 24],
  pool: [9.5, 3], fountain2: [14, 14], bandstand: [13, 20],
  // vehicles, homes, shops
  motorbike: [4.9, 6], hatch: [9, 8], sedan: [9.8, 8], taxi: [9.8, 9], suv: [9.8, 10], police: [9.8, 9], pickup: [9.9, 9],
  icecreamvan: [12, 13], van: [12.5, 13], digger: [12, 14], firetruck: [16, 14], citybus: [17, 14], container: [11.5, 10],
  kiosk: [10.5, 14], townhouse: [12, 38], housea: [14, 28], houseb: [15, 27], housec: [14, 34], housed: [16, 25],
  shopa: [14, 22], shopb: [14, 24], shopc: [13, 26], cafe: [15, 20], fuel: [18, 16],
  // big buildings and landmarks
  watertower2: [11, 40], towerlobby: [15, 14], towerfloor: [15, 14], towertop: [15, 20], crane: [21, 96],
  apartments: [22, 62], church2: [24, 58], office: [24, 78], cinema: [25, 32], glasstower: [26, 120],
  supermarket: [27, 22], hotel: [27, 88], warehouse: [28, 26], carpark: [29, 34], school: [32, 30], hospital: [34, 54],
  ferriswheel: [37, 84], cityhall: [42, 62], museum: [44, 40], stadium: [57, 36],
};

// Long thin things stand on a strip, not a circle: half its width, long side
// along the item's own x.
const CITY_HALF_WIDTH = {
  scooter: 1.6, bicycle: 1.6, bench2: 2.6, hedge: 3, busstop: 4.5, billboard: 3, flowerbed: 4, motorbike: 2,
  hatch: 5, sedan: 5, taxi: 5, suv: 5.2, police: 5, pickup: 5.2, icecreamvan: 5.6, van: 5.6, firetruck: 6, citybus: 6,
  container: 5.4,
};
const CITY_TRUNK = { treeround: 2, treepine: 2, treeblossom: 2 };   // people walk under a tree
const CITY_VEHICLES = new Set(['motorbike', 'hatch', 'sedan', 'taxi', 'suv', 'police', 'pickup', 'icecreamvan',
  'van', 'digger', 'firetruck', 'citybus', 'container', 'bicycle', 'scooter']);

const CITY_GRID = 4, CITY_BLOCK = 244, CITY_ROAD = 56, CITY_STEP = CITY_BLOCK + CITY_ROAD;
const CITY_WORLD = (CITY_GRID * CITY_STEP + CITY_ROAD) / 2;
const CITY_LANE = 136, CITY_WALK_IN = 107, CITY_WALK_OUT = 112.4, CITY_EDGE_LANE = CITY_WORLD - 14;
const CITY_INNER = 104;                       // half-width of a block inside its sidewalk
const CITY_PAD = 130;                         // how far the painted shore runs past the edge

const CITY_COLORS = {
  asphalt: 0x4a4f5a, asphalt2: 0x545a66, sidewalk: 0xc9c2b4, joint: 0xb8b0a1, kerb: 0xa79f90, white: 0xeee9dc,
  yellow: 0xe8ae3c, lawn: 0x72b84a, lawn2: 0x67ab42, garden: 0x7cc053, path: 0xe2cf9e, path2: 0xcdb884,
  plaza: 0xd8cdb8, plaza2: 0xc6b79c, plaza3: 0xb98f6a, brick: 0xc77a58, water: 0x4fb0d0, water2: 0x7cc9de,
  sand: 0xecd9a0, dirt: 0xb48a5c, dirt2: 0xa27a4e, court: 0x2f9c95, court2: 0xd97b45, drive: 0xb9b3a8,
  stone: 0x9a958b, boards: 0xb98a5a, shallow: 0x5cbfd6, mid: 0x3f9cc4, deep: 0x2f7fae, soil: 0x8a5a3a,
};

/** The strip an item stands on: { x, z, dx, dz, half, w }, half along (dx, dz). */
function cityFootprint(name, x, z, rot, out) {
  const r = CITY_SIZES[name][0], w = CITY_HALF_WIDTH[name] || r, o = out || {};
  o.x = x; o.z = z; o.w = w; o.half = r - w;
  o.dx = Math.cos(rot || 0); o.dz = -Math.sin(rot || 0);
  return o;
}

/** Shortest distance between two strips' centre lines. */
function footprintDistance(a, b) {
  const ends = f => [f.x - f.dx * f.half, f.z - f.dz * f.half, f.x + f.dx * f.half, f.z + f.dz * f.half];
  if (!a.half && !b.half) return Math.hypot(a.x - b.x, a.z - b.z);
  const p = ends(a), q = ends(b);
  const toSeg = (x, z, s) => {
    const ux = s[2] - s[0], uz = s[3] - s[1], l = ux * ux + uz * uz;
    const t = l ? Math.max(0, Math.min(1, ((x - s[0]) * ux + (z - s[1]) * uz) / l)) : 0;
    return Math.hypot(x - s[0] - ux * t, z - s[1] - uz * t);
  };
  const side = (s, x, z) => (s[2] - s[0]) * (z - s[1]) - (s[3] - s[1]) * (x - s[0]);
  if (a.half && b.half && side(p, q[0], q[1]) * side(p, q[2], q[3]) < 0 && side(q, p[0], p[1]) * side(q, p[2], p[3]) < 0) return 0;
  return Math.min(toSeg(p[0], p[1], q), toSeg(p[2], p[3], q), toSeg(q[0], q[1], p), toSeg(q[2], q[3], p));
}

/** Points along a loop with rounded corners, about `gap` apart. */
function sampleLoop(loop, gap) {
  const l = typeof makeLoop === 'function' ? makeLoop(loop.pts, loop.radius) : null, out = [];
  if (!l) return out;
  const n = Math.ceil(l.length / gap), pose = {};
  for (let i = 0; i < n; i++) { loopPose(l, l.length * i / n, pose); out.push([pose.x, pose.z]); }
  return out;
}

// ---- Zones --------------------------------------------------------------------
const N = Math.PI, E = Math.PI / 2, S = 0, W = -Math.PI / 2;     // which way a front looks
const CARS = ['hatch', 'sedan', 'suv', 'pickup', 'hatch', 'sedan', 'taxi'];
const HOUSES = ['housea', 'houseb', 'housec', 'housed'];
const SHOPS = ['shopa', 'shopb', 'shopc', 'cafe'];
const TREES = ['treeround', 'treeround', 'treeblossom', 'treepine'];

/** A lawn with mown stripes. */
function lawn(b, x, z, w, d, along) {
  const c = CITY_COLORS;
  b.rect(x, z, w, d, c.lawn);
  const n = Math.max(2, Math.round((along ? w : d) / 13)), s = (along ? w : d) / n;
  for (let i = 1; i < n; i += 2) {
    if (along) b.rect(x - w / 2 + (i + 0.5) * s, z, s, d, c.lawn2);
    else b.rect(x, z - d / 2 + (i + 0.5) * s, w, s, c.lawn2);
  }
}
/** Paving in squares of two tones. */
function tiles(b, x, z, w, d, size, c1, c2) {
  b.rect(x, z, w, d, c1);
  const nx = Math.max(1, Math.round(w / size)), nz = Math.max(1, Math.round(d / size)), tw = w / nx, td = d / nz;
  for (let i = 0; i < nx; i++) for (let j = i % 2; j < nz; j += 2)
    b.rect(x - w / 2 + (i + 0.5) * tw, z - d / 2 + (j + 0.5) * td, tw, td, c2);
}
/** A row of parking bays along x with cars in about `full` of them. nose: 1 = pointing south. */
function bays(b, x, z, n, full, nose, names) {
  const c = CITY_COLORS, bw = 13.5;
  for (let i = 0; i <= n; i++) b.rect(x + (i - n / 2) * bw, z, 0.9, 22, c.white);
  for (let i = 0; i < n; i++)
    if (b.rng() < full) b.put(b.pick(names || CARS), x + (i + 0.5 - n / 2) * bw, z + b.jit(1), nose > 0 ? -E : E);
}
/** People standing together, facing each other. */
function group(b, x, z, names) {
  const n = names.length, r = n < 3 ? 3.4 : 4.6, t0 = b.rng() * 6.28;
  names.forEach((name, i) => {
    const t = t0 + i / n * Math.PI * 2, px = Math.sin(t) * r, pz = Math.cos(t) * r;
    b.put(name, x + px, z + pz, Math.atan2(-px, -pz));
  });
}
/** Pigeons pecking about in a loose bunch. */
function flock(b, x, z, n, name) {
  for (let i = 0; i < n; i++) {
    const t = i * 2.4 + b.rng() * 0.3, r = 3.2 * Math.sqrt(i + 0.35);
    b.put(name || 'pigeon', x + Math.cos(t) * r, z + Math.sin(t) * r, b.rng() * 6.28);
  }
}
/** The same thing at several spots. */
function each(b, name, spots, f, o) { for (const [x, z, g] of spots) b.put(name, x, z, g !== undefined ? g : f || 0, o); }
/** A pile of loose stuff in rows. */
function pile(b, name, x, z, cols, rows, gap) {
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++)
    if (b.rng() < 0.9) b.put(name, x + (i - (cols - 1) / 2) * gap, z + (j - (rows - 1) / 2) * gap, b.jit(0.3));
}

const ZONES = {
  // The player starts here: open middle, food in rings around it
  park(b) {
    const c = CITY_COLORS;
    b.ringWalk(0, 0, 59, 5);
    lawn(b, 0, 0, 208, 208, true);
    b.disc(-72, -70, 30, c.sand); b.disc(-72, -70, 26, c.water); b.disc(-76, -73, 15, c.water2);
    for (const [x, z, w, d] of [[0, -84, 10, 40], [84, 0, 40, 10], [0, 84, 10, 40], [-84, 0, 40, 10]]) b.rect(x, z, w, d, c.path);
    b.ring(0, 0, 53, 65, c.path);
    for (const [x, z, w, d] of [[0, -39, 10, 30], [39, 0, 30, 10], [0, 39, 10, 30], [-39, 0, 30, 10]]) b.rect(x, z, w, d, c.path);
    b.disc(0, 0, 27, c.path2); b.disc(0, 0, 25, c.plaza); b.ring(0, 0, 13, 15, c.plaza3);
    b.disc(72, -72, 20, c.plaza); b.disc(-72, 72, 26, c.garden); b.ring(-72, 72, 9, 13, c.path);
    for (const [x, z] of [[-42, 88], [88, 40], [30, -92], [-94, 30]]) b.disc(x, z, 9, c.garden);
    b.put('bandstand', 72, -72, S); b.put('kiosk', 92, 26, W); b.put('kiosk', -92, -22, E, { t: 2 }); b.put('icecreamvan', 26, 94, 0);
    flock(b, -72, -70, 5, 'duck');
    for (let i = 0; i < 8; i++) {
      const t = (i + 0.5) / 8 * Math.PI * 2, s = Math.sin(t), k = Math.cos(t);
      if (i % 2) b.put('bench2', s * 32, k * 32, t + N);             // benches look at the middle
      else b.put(i % 4 ? 'treeblossom' : 'treeround', s * 41, k * 41);
      b.put('planter', Math.sin(t + 0.34) * 24, Math.cos(t + 0.34) * 24);
    }
    flock(b, 15, -8, 3); group(b, 17, 13, ['kid', 'kid', 'ball']); group(b, -16, -10, ['walker', 'pup']);
    each(b, 'picnic', [[62, 80], [84, 66]], 0.4); group(b, 74, 78, ['kid', 'ball', 'kid']); b.put('foodcart', 54, 95, S);
    b.put('statue', -72, 72, S);
    for (let i = 0; i < 4; i++) { const t = (i + 0.5) / 4 * Math.PI * 2; b.put('flowerbed', -72 + Math.sin(t) * 20, 72 + Math.cos(t) * 20, t); }
    b.put('shrub', -96, -40);
    each(b, 'treepine', [[-96, -96], [-50, -96], [96, 94], [-96, 96]]);
    for (const [x, z] of [[96, -22], [30, -94], [-42, 92], [-96, 30]]) b.put(b.pick(TREES), x, z);
    each(b, 'lamp', [[8, -72], [8, 72], [-72, 8], [72, -8]]); each(b, 'bin', [[-8, -74], [74, 8]]);
  },

  funfair(b) {
    const c = CITY_COLORS;
    lawn(b, 0, 0, 208, 208);
    b.round(0, 14, 78, 180, 20, c.path); b.disc(0, -50, 46, c.path); b.disc(0, -50, 41, c.plaza);
    b.rect(0, 30, 208, 14, c.path); b.disc(0, 32, 21, c.plaza3); b.disc(0, 32, 18, 0xe6dcc8);
    b.put('ferriswheel', 0, -52, S); b.put('fountain2', 0, 32, S);
    for (const s of [-1, 1]) {
      each(b, 'stall2', [[s * 30, 8], [s * 30, 56], [s * 30, 76]], s > 0 ? W : E, { t: s + 2 });
      b.put('foodcart', s * 28, 95, s > 0 ? W : E); b.put('flowerbed', s * 52, -94);
      b.put('bench2', s * 13, -7, N); each(b, 'planter', [[s * 11, 56], [s * 11, 80]]);
      b.put('kiosk', s * 72, -88, S); b.disc(s * 74, -42, 23, c.sand);
      b.put('slide', s * 82, -50, S); b.put('trampoline', s * 65, -34); group(b, s * 82, -32, ['kid', 'kid', 'ball']);
    }
    b.disc(-76, 74, 20, c.plaza); b.put('bandstand', -76, 74, S); b.put('kiosk', 60, 48, W); b.put('icecreamvan', 78, 84, 0); b.put('van', -68, 8, 0);
    group(b, 0, 3, ['walker', 'kid', 'walker']); group(b, -2, 68, ['walker', 'kid']); group(b, 3, 94, ['walker', 'walker', 'pup']);
    flock(b, 74, 12, 4); each(b, 'cafetable', [[84, 50], [76, 62], [-54, 50]]);
    each(b, 'lamp', [[-50, 20], [50, 20], [-92, 40], [92, 40]]); each(b, 'bin', [[44, 40], [-44, 40]]);
    for (const [x, z] of [[-96, -66], [96, -66], [-96, 12], [96, 4], [50, 96]]) b.put(b.pick(TREES), x, z);
    each(b, 'shrub', [[-48, 97], [98, 64]]);
  },

  downtown(b, k) {
    const c = CITY_COLORS;
    tiles(b, 0, 0, 208, 208, 17.4, c.plaza, 0xcfc3ab);
    for (const [x, z, w, d] of [[-37, -90, 14, 26], [37, 90, 14, 26], [90, -37, 26, 14], [-90, 37, 26, 14]]) { b.round(x, z, w + 2.4, d + 2.4, 5, c.kerb); b.round(x, z, w, d, 4, c.garden); }
    b.round(0, 0, 80, 80, 16, c.plaza3); tiles(b, 0, 0, 64, 64, 10.7, 0xe6dcc8, c.plaza);
    const corner = b.shuffle([['glasstower', 'office', 'hotel', 'carpark'], ['glasstower', 'glasstower', 'office', 'apartments'],
      ['office', 'hotel', 'glasstower', 'carpark']][k % 3].slice());
    [[-73, -73], [73, -73], [73, 73], [-73, 73]].forEach(([x, z], i) => b.put(corner[i], x, z, z < 0 ? N : S, { v: i + k }));
    const side = b.shuffle(['stack', 'stack', 'office', 'apartments']);
    [[0, -80, N], [80, 0, E], [0, 80, S], [-80, 0, W]].forEach(([x, z, f], i) => {
      if (side[i] === 'stack') b.stack(x, z, f, 5 + (b.rng() < 0.7)); else b.put(side[i], x * 0.96, z * 0.96, f);
    });
    if (k % 3 === 0) b.put('fountain2', 0, 0, S);
    else {
      b.disc(0, 0, 20, c.kerb); b.disc(0, 0, 18.6, c.garden); b.put('statue', 0, 0, S);
      for (let i = 0; i < 4; i++) b.put('flowerbed', Math.sin(i * E) * 13, Math.cos(i * E) * 13, i * E);
    }
    b.put('kiosk', 32, 33, W, { t: k }); b.put('kiosk', -33, -32, E, { t: k + 1 });
    for (let i = 0; i < 4; i++) {
      const t = i * E, s = Math.sin(t), q = Math.cos(t);
      if (i % 2) b.put('bench2', s * 26, q * 26, t + N);
      b.put('planter', s * 35 + q * 9, q * 35 - s * 9); b.put('planter', s * 35 - q * 9, q * 35 + s * 9);
    }
    each(b, 'treeblossom', [[33, -33]]); each(b, 'treeround', [[-33, 33]]);
    flock(b, 17, 18, 4); group(b, -19, 18, ['walker', 'walker']); group(b, 18, -19, ['walker', 'walker', 'pup']);
    b.put('foodcart', -36, -60, E);
    each(b, 'treeround', [[-37, -92], [92, -37]]); each(b, 'shrub', [[37, 84], [37, 96], [-84, 37], [-97, 37]]);
    each(b, 'crate', [[37, -92], [-92, -37]]); b.put('drum', 37, -86);
    b.put('bicycle', -36, 92, E); b.put('motorbike', 97, 37, E); b.put('cafetable', 60, 32); b.put('cafetable', -36, 80);
    for (const [x, z] of [[-99, -99], [99, 99]]) b.put(b.pick(['planter', 'newsbox']), x, z);
  },

  // City hall and the museum either side of one long square
  civic(b) {
    const c = CITY_COLORS;
    lawn(b, 0, 0, 208, 208, true);
    b.rect(0, 0, 108, 208, c.kerb); b.rect(0, 0, 105, 208, c.plaza); tiles(b, 0, -2, 105, 42, 13, 0xe6dcc8, c.plaza2);
    b.rect(0, -2, 208, 20, c.path); b.disc(0, -2, 21, c.plaza3); b.disc(0, -2, 18, 0xe6dcc8);
    b.put('cityhall', 0, -60, S); b.put('museum', 0, 58, S); b.put('fountain2', 0, -2, S);
    for (const s of [-1, 1]) {
      b.round(s * 78, -36, 40, 26, 8, c.garden); b.round(s * 78, 32, 40, 26, 8, c.garden);
      b.put('statue', s * 34, -2, S); each(b, 'flowerbed', [[s * 68, -34], [s * 86, -34], [s * 77, 32]]);
      b.put('bench2', s * 48, -9, S); b.put('bench2', s * 48, 6, N);
      b.put('treeblossom', s * 68, -66); each(b, 'treeround', [[s * 92, -88], [s * 94, 82]]);
      b.put('hedge', s * 78, -17, 0);
      each(b, 'planter', [[s * 25, -16], [s * 25, 12], [s * 49, -88]]); each(b, 'lamp', [[s * 40, 10], [s * 98, -13]]);
      group(b, s * 74, -2, s > 0 ? ['walker', 'walker', 'kid'] : ['walker', 'pup']); group(b, s * 82, -76, ['walker', 'walker']);
      flock(b, s * 88, 0, 3); b.put('bin', s * 60, 2); b.put('shrub', s * 48, -99);
    }
    b.put('kiosk', 66, 92, S, { t: 1 }); b.put('kiosk', -66, 92, S, { t: 3 }); b.put('foodcart', 64, -94, W); b.put('icecreamvan', -84, 62, 0); b.put('bandstand', 74, 60, S);
  },

  stadium(b) {
    const c = CITY_COLORS;
    b.rect(0, 0, 208, 208, c.asphalt2);
    b.round(-43, -43, 122, 122, 30, c.kerb); b.round(-43, -43, 119, 119, 28, c.plaza); b.disc(-43, -43, 60, c.plaza2);
    b.put('stadium', -44, -44, S);
    b.rect(31, 0, 6, 208, c.garden); b.rect(0, 31, 208, 6, c.garden);
    bays(b, 70, -86, 4, 0.8, 1); bays(b, 70, -42, 4, 0.8, -1); bays(b, -64, 54, 5, 0.75, 1);
    for (const x of [-80, -42, -4]) b.put('citybus', x, 88, 0, { t: x + 80 }); b.put('van', 2, 54, 0); b.put('van', 64, -64, 0); b.put('icecreamvan', 72, -8, 0);
    tiles(b, 68, 68, 62, 62, 10.4, c.plaza, 0xd2a27e); b.rect(70, 14, 60, 22, c.plaza2);
    b.put('kiosk', 52, 50, S); b.put('kiosk', 86, 50, S, { t: 2 }); b.put('foodcart', 48, 78, E); b.put('foodcart', 92, 78, W); b.put('billboard', 70, 94, S); b.put('stall2', 70, 66, S); b.put('fountain2', 72, 16, S);
    each(b, 'cone2', [[-94, 68], [-80, 68], [-66, 68], [-52, 68], [-38, 68]]);
    group(b, 60, 78, ['walker', 'kid', 'walker']); group(b, 82, 66, ['walker', 'walker']); group(b, 52, 20, ['kid', 'kid', 'ball']); group(b, 94, 12, ['walker', 'kid']); flock(b, 78, 84, 4);
    for (const a of [-80, -20]) { b.put('shrub', a, 31); b.put('shrub', 31, a); } b.put('hedge', -50, 31, 0); b.put('hedge', 31, -50, E);
    each(b, 'treeround', [[-94, -94], [6, -94], [-94, 6], [10, 8]]);
    each(b, 'lamp', [[31, -96], [31, -4], [-98, 31], [4, 31]]); each(b, 'planter', [[-70, 14], [-52, 17], [17, -60], [17, -28]]); each(b, 'bin', [[40, 40], [98, 40]]);
    each(b, 'motorbike', [[30, 84], [30, 92]], 0);
  },

  // Two rows of shops facing the street, a walking street behind them
  shopping(b, k) {
    const c = CITY_COLORS;
    b.rect(0, 0, 208, 208, c.plaza2);
    tiles(b, 0, 0, 208, 30, 10.4, c.brick, 0xd18a66);
    b.rect(0, -98, 208, 12, c.plaza); b.rect(0, 98, 208, 12, c.plaza);
    const row = b.shuffle(SHOPS.concat(['shopa', 'shopb', 'shopc']));
    for (let i = 0; i < 6; i++) {
      b.put(row[i], -77 + i * 31, -86, N, { v: i, t: i }); b.put(row[(i + 3) % 7], -77 + i * 31, 86, S, { v: i + 1, t: i + 2 });
    }
    const big = b.shuffle(k % 2 ? ['apartments', 'cinema', 'apartments', 'apartments'] : ['apartments', 'apartments', 'office', 'apartments']).concat(k % 2 ? 'office' : 'hotel');
    [[-76, -45], [-24, -45], [28, -45], [77.5, -45], [77, 42]].forEach(([x, z], i) => b.put(big[i], x, z, z < 0 ? S : N, { v: i }));
    tiles(b, -26, 44, 144, 52, 13, c.plaza, 0xe6dcc8);              // market square
    for (let i = 0; i < 3; i++) { b.put('stall2', -86 + i * 26, 34, S, { v: i, t: i }); b.put('stall2', -86 + i * 26, 59, N, { v: i + 1, t: i + 2 }); }
    each(b, 'crate', [[-73, 33], [-47, 60]]);
    group(b, -62, 46, ['walker', 'walker', 'kid']); group(b, -20, 38, ['walker', 'pup']); group(b, 26, 58, ['walker', 'walker']);
    b.put('fountain2', 4, 46, S); b.put('kiosk', 34, 34, W); b.put('foodcart', 34, 62, W); b.put('foodcart', -16, 60, N);
    for (const x of [-92, -8, 64]) b.put('lamp', x, -11); for (const x of [-66, -14, 38]) b.put('planter', x, -11);
    each(b, 'cafetable', [[-80, 9], [-68, 10], [30, 9], [54, 9]]); each(b, 'bench2', [[-14, 10], [82, 9]], N); each(b, 'treeblossom', [[-44, 10], [96, -10]]);
    flock(b, 0, -3, 4); each(b, 'bicycle', [[20, -5], [-74, -5]], 0); each(b, 'bin', [[-2, 12], [68, 10]]); b.put('newsbox', -30, 11); each(b, 'shrub', [[99, 72]]);
    each(b, 'motorbike', [[-98, 90], [98, -90]], E);
  },

  // Supermarket, cinema and hotel round a car park, with a fuel station
  retail(b) {
    const c = CITY_COLORS;
    b.rect(0, 0, 208, 208, c.asphalt2); b.rect(0, -66, 208, 76, c.plaza); tiles(b, 0, -33, 208, 12, 12, c.plaza3, c.plaza);
    b.put('supermarket', -72, -70, S); b.put('cinema', -6, -70, S); b.put('hotel', 66, -70, S);
    bays(b, -44, -10, 8, 0.75, 1); bays(b, -14, 34, 6, 0.75, -1); bays(b, -14, 60, 6, 0.6, 1);
    b.rect(-14, 47, 84, 3, c.garden); b.round(-78, 66, 54, 78, 8, c.plaza); b.put('apartments', -78, 62, S);
    b.rect(66, 52, 72, 84, c.drive); b.put('fuel', 70, 40, S); b.put('kiosk', 92, 74, W); b.put('van', 48, 66, 0); b.put('citybus', -2, 94, 0); b.put('billboard', 80, 97, S);
    b.put('icecreamvan', 66, -10, 0); b.put('shopb', 44, 88, S); b.put('foodcart', 92, -20, W);
    each(b, 'crate', [[-98, -34], [-38, -36]]); each(b, 'scooter', [[-60, -36], [-56, -36], [-52, -36]], E); b.put('drum', 96, 40);
    each(b, 'planter', [[24, -36], [40, -36], [92, -36]]);
    each(b, 'treeround', [[-94, 94], [-36, 94], [28, 6]]); each(b, 'shrub', [[-78, 97], [-60, 97]]); b.put('shopc', -88, 22, W); each(b, 'treeblossom', [[96, -96]]);
    each(b, 'cafetable', [[46, 6], [90, 4]]); group(b, -8, -36, ['walker', 'walker', 'kid']); group(b, 66, -34, ['walker', 'walker']); group(b, 68, 8, ['kid', 'kid', 'ball']); flock(b, 28, -14, 4);
    each(b, 'cone2', [[31, 60], [31, 70], [98, 16]]); each(b, 'lamp', [[14, 14], [98, -4]]); each(b, 'bin', [[-100, -44], [12, -34]]);
  },

  suburb(b, k) {
    const c = CITY_COLORS;
    lawn(b, 0, 0, 208, 208, true);
    const town = k % 3 === 1, chapel = k % 3 === 2, names = b.shuffle(HOUSES.concat(HOUSES, ['housea', 'houseb']));
    let h = 0;
    for (const s of [-1, 1]) {
      const f = s < 0 ? N : S;
      if (town && s > 0) {                                   // a terrace of tall narrow houses
        b.rect(0, 97, 208, 14, c.plaza);
        for (let i = 0; i < 8; i++) { b.put('townhouse', -89 + i * 25.4, 80, f, { v: i, t: i }); if (i % 2 && i < 7) b.put('shrub', -89 + i * 25.4 + 12.7, 98); }
        continue;
      }
      for (let i = 0; i < 5; i++) {
        const x = -84 + i * 42, z = s * 76, car = x + 21;
        b.rect(x, s * 98, 5, 14, c.path);
        if (i < 4 && i % 2 === (s > 0 ? 0 : 1)) { b.rect(car, s * 98, 13, 48, c.drive); b.put(b.rng() < 0.3 ? 'van' : b.pick(CARS), car, s * 92, E * (b.rng() < 0.5 ? 1 : -1)); }
        b.put(names[h % 10], x, z, f, { v: h, t: h }); h++;
        if (i % 2 === 0) b.put(i === 2 ? 'flowerbed' : 'planter', x - 9, s * 98, 0);
      }
    }
    // back gardens, a hedge between neighbours
    if (chapel) { b.disc(0, 0, 40, c.garden); b.ring(0, 0, 30, 34, c.path); b.rect(0, 50, 7, 34, c.path); b.put('church2', 0, 0, S); }
    b.rect(-78, 0, 52, 3, c.path2); b.rect(78, 0, 52, 3, c.path2);
    for (const x of [-78, 78]) b.put('hedge', x, 0, 0);
    if (!chapel) { b.rect(0, 0, 104, 3, c.path2); for (const x of [-26, 26]) b.put('hedge', x, 0, 0); if (town) { b.put('hedge', 0, -27, E); b.put('hedge', 0, 27, E); } }
    for (const x of [-52, 52]) for (const z of [-27, 27]) b.put('hedge', x, z, E);
    if (chapel) for (const x of [-34, 34]) { b.put('treepine', x, 34); b.put('treepine', x, -34); }
    const kinds = b.shuffle(['pool', 'play', 'grow', 'party', 'pool', 'play', 'grow', 'party']);
    let g = 0;
    for (const z of [-28, 28]) for (const x of [-78, -26, 26, 78]) {
      const kind = kinds[g++], s = b.rng() < 0.5 ? -1 : 1;
      if (chapel && Math.abs(x) < 50) continue;
      if (!chapel && !town && x * z > 0 && Math.abs(x) < 50) {     // flats round a shared garden
        b.round(x, z, 46, 46, 8, c.plaza); b.put('apartments', x, z, S, { v: g }); continue;
      }
      if (town && z > 0 && Math.abs(x) > 50) { b.round(x, z, 44, 40, 8, c.plaza); b.put('apartments', x, z, S, { v: g }); continue; }
      if (kind === 'pool') { b.round(x + s * 6, z, 24, 26, 5, c.plaza); b.put('pool', x + s * 6, z, 0); b.put('kid', x - s * 9, z - 8); b.put('ball', x - s * 9, z + 2); }
      if (kind === 'play') { b.disc(x + s * 8, z - 4, 11, c.sand); b.put('slide', x + s * 9, z - 4, S); b.put('trampoline', x - s * 11, z + 6); group(b, x - s * 10, z - 10, ['kid', 'kid']); }
      if (kind === 'grow') { b.rect(x + s * 8, z, 20, 26, c.soil); each(b, 'flowerbed', [[x + s * 8, z - 7], [x + s * 8, z + 5]], 0); b.put(b.pick(TREES), x - s * 11, z - 4); b.put('walker', x - s * 12, z + 9); }
      if (kind === 'party') { b.disc(x, z, 13, c.plaza); b.put('picnic', x, z, 0.4); group(b, x + s * 12, z - 9, ['walker', 'walker']); b.put('pup', x - s * 11, z + 9); b.put(b.pick(TREES), x - s * 13, z - 9); }
    }
  },

  works(b) {
    const c = CITY_COLORS;
    b.rect(0, 0, 208, 208, c.dirt); b.round(20, 20, 150, 130, 40, c.dirt2); b.line([[-104, 34], [-30, 30], [20, 0], [104, 4]], 22, 0xc39a6a);
    b.rect(-64, -66, 74, 70, c.drive); b.put('warehouse', -72, -72, S); b.put('crane', 26, -70, S); b.rect(76, -64, 50, 56, c.stone); b.put('apartments', 78, -72, N);
    b.put('watertower2', -90, 92, S); b.put('office', 74, 72, E);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) b.put('container', -84 + i * 26, 50 + j * 13, 0, { t: i + j * 2 });
    b.put('container', -66, 78, 0, { t: 3 }); b.put('container', -40, 78, 0, { t: 5 }); b.put('container', 88, -28, 0, { t: 1 }); b.put('container', 88, -14, 0, { t: 4 });
    b.put('digger', 16, -14, 0.5); b.put('digger', 62, 26, 2.6); b.put('van', -46, -24, 0); b.put('pickup', -80, -22, 0); b.put('firetruck', 24, 90, 0);
    pile(b, 'crate', -16, -88, 3, 2, 6.4); pile(b, 'drum', -14, -58, 3, 2, 5); pile(b, 'crate', 32, 52, 2, 3, 6.4); pile(b, 'drum', 96, 26, 2, 2, 5);
    each(b, 'cone2', [[-98, 20], [-76, 19], [-54, 18], [-32, 16], [48, -26], [62, -26]]);
    group(b, 0, 20, ['walker', 'walker', 'walker']); group(b, 50, -40, ['walker', 'walker']); group(b, 84, 40, ['walker', 'pup']);
    b.put('container', -6, 44, E, { t: 2 }); b.put('digger', 4, 70, 2.2); b.put('billboard', -8, 97, S); b.put('streetsign', 98, 14);
    each(b, 'motorbike', [[-98, 8]], 0); each(b, 'shrub', [[-60, 97]]); each(b, 'treepine', [[50, 96], [-32, 96]]);
    each(b, 'lamp', [[-30, -98], [50, -98], [-100, -36]]);
  },

  school(b) {
    const c = CITY_COLORS;
    lawn(b, 0, 0, 208, 208);
    b.rect(-48, -28, 110, 22, c.plaza); b.rect(-48, 40, 8, 130, c.path); b.rect(20, 0, 9, 208, c.path);
    b.put('school', -48, -68, S);
    // court with painted lines
    b.rect(66, -56, 66, 84, c.court2); b.rect(66, -56, 58, 76, c.court); b.rect(66, -56, 58, 1.2, c.white); b.ring(66, -56, 9, 10.2, c.white);
    for (const z of [-94, -18]) b.ringArc(66, z, 15, 1.2, z < -50 ? 0 : N, c.white);
    group(b, 58, -70, ['kid', 'kid', 'ball']); group(b, 76, -44, ['kid', 'kid', 'kid']); group(b, 60, -30, ['kid', 'ball', 'kid']); b.put('ball', 88, -72);
    // playground
    b.round(62, 34, 74, 56, 16, c.sand);
    each(b, 'slide', [[42, 26], [84, 44]], S); each(b, 'trampoline', [[64, 20], [84, 20], [46, 50]]); group(b, 62, 38, ['kid', 'kid', 'ball']);
    // homes on the south street, a chapel, a garden
    b.rect(62, 98, 84, 12, c.plaza); for (let i = 0; i < 3; i++) b.put('townhouse', 40 + i * 25.4, 84, S, { v: i, t: i });
    b.disc(-76, 62, 27, c.garden); b.put('church2', -76, 62, S); b.put('apartments', -18, 78, S); b.put('citybus', -76, -20, 0); b.put('icecreamvan', 2, -10, E); b.put('kiosk', 4, -90, S); b.put('fountain2', -20, 20, S); b.disc(-20, 20, 17, c.plaza3);
    each(b, 'flowerbed', [[-66, 6], [-66, 24]], 0); each(b, 'bench2', [[-38, 40], [-40, 6]], E); b.put('picnic', -12, 46, 0.4);
    each(b, 'bicycle', [[-40, -28], [-36, -28], [-32, -28], [-28, -28]], E); each(b, 'planter', [[2, -34], [-10, -34]]);
    group(b, -52, -31, ['kid', 'kid', 'walker']); group(b, 6, 40, ['kid', 'pup']); flock(b, 4, 54, 4);
    each(b, 'treeround', [[4, -66], [-94, 10], [96, 0]]); each(b, 'treeblossom', [[4, -48], [32, -2]]); each(b, 'shrub', [[-96, -98], [-98, 94], [-48, 98]]);
    each(b, 'lamp', [[14, -30], [14, 34], [-54, 30]]); each(b, 'bin', [[12, -22]]);
  },

  hospital(b) {
    const c = CITY_COLORS;
    lawn(b, 0, 0, 208, 208, true); b.rect(-40, -24, 128, 20, c.drive); b.rect(-60, 58, 88, 92, c.asphalt2);
    b.put('hospital', -56, -64, S);
    b.round(54, -70, 74, 58, 10, c.asphalt2); b.disc(36, -72, 21, c.white); b.disc(36, -72, 19, c.court); b.rect(30, -72, 3, 16, c.white); b.rect(42, -72, 3, 16, c.white); b.rect(36, -72, 12, 3, c.white);
    b.put('apartments', 78, -24, E); b.put('apartments', 78, 26, E); b.put('apartments', 78, 76, E); b.put('watertower2', 86, -72, S);
    bays(b, -60, 30, 6, 0.6, 1); bays(b, -60, 72, 6, 0.6, -1); b.put('van', -76, -22, 0); b.put('van', -28, -22, 0); b.put('firetruck', 4, -22, 0); b.put('taxi', -52, -22, 0);
    b.rect(20, 50, 9, 108, c.path); b.disc(20, 36, 27, c.path); b.disc(20, 36, 17, c.garden); b.put('fountain2', 20, 36, S); b.put('kiosk', 6, 88, S); b.put('cafe', 38, 86, S);
    for (let i = 0; i < 3; i++) { const t = (i + 0.5) / 3 * 6.283; b.put('bench2', 20 + Math.sin(t) * 24, 36 + Math.cos(t) * 24, t + N); }
    each(b, 'cone2', [[14, -92], [20, -96], [54, -58], [57, -72], [54, -86]]);
    each(b, 'flowerbed', [[36, 0], [6, 2]], 0); each(b, 'treeround', [[-6, 66], [46, -34]]); each(b, 'treeblossom', [[50, 60], [-96, -96]]);
    each(b, 'shrub', [[-98, -26], [-14, -92]]); group(b, 20, 70, ['walker', 'walker']); group(b, 22, 0, ['walker', 'pup']); group(b, -40, -6, ['walker', 'walker', 'kid']); 
    each(b, 'planter', [[-88, -8], [-62, -8], [-26, -8]]); each(b, 'motorbike', [[-12, 40], [-12, 46]], 0); flock(b, 48, 10, 4);
    each(b, 'lamp', [[-100, 50], [-60, 50], [-18, 50]]); each(b, 'bin', [[-90, 50], [36, 16]]); each(b, 'crate', [[-98, -60], [-97, -52]]);
    b.rect(-60, 98, 88, 8, c.garden); for (const x of [-90, -60, -30]) b.put('hedge', x, 98, 0);
  },
};

// Sidewalk furniture: busy streets carry meters and newsboxes, quiet ones trees.
const KERB_BUSY = { park: 0, funfair: 0, suburb: 0, school: 0, works: 0, hospital: 0.4, stadium: 0.5, civic: 0.7, retail: 0.7, shopping: 1, downtown: 1 };

function kerbs(b, zone) {
  const busy = b.rng() < KERB_BUSY[zone];
  for (let side = 0; side < 4; side++) {
    const put = (name, a, f) => b.kerb(name, side, a, f), m = side % 2 ? 1 : -1;
    put(b.pick(['hydrant2', 'bin', 'postbox', 'streetsign']), m * 94);
    put('lamp', m * -46);
    if (busy) {
      put(b.pick(TREES), m * -72); put(b.pick(['planter', 'planter', 'pup']), m * 30);
      if (side % 2) { put('meter', m * 60); put('meter', m * 67); put('bicycle', m * -16, 0); } else put(b.pick(['newsbox', 'bin']), 0);
    } else {
      put(b.pick(TREES), m * 68); if (b.rng() < 0.6) put(b.pick(TREES), m * -18);
      put(b.pick(['planter', 'scooter', 'walker', 'bin']), m * 28); if (b.rng() < 0.5) put('planter', m * -80);
    }
    const s = [[-1, -1], [1, -1], [1, 1], [-1, 1]][side];
    b.corner('trafficlight', s[0], s[1]);
  }
}

// ---- Which zone goes where ------------------------------------------------------
// Pairs that belong side by side, and zones that belong at the edge or the middle.
const CITY_PAIRS = { 'downtown+downtown': 6, 'civic+park': 4, 'civic+downtown': 3, 'downtown+shopping': 3, 'retail+shopping': 1, 'suburb+suburb': 4,
  'school+suburb': 4, 'funfair+suburb': 1, 'park+suburb': 1, 'suburb+works': -4, 'park+works': -4, 'school+works': -5, 'hospital+works': -4, 'funfair+stadium': 3, 'civic+works': -3,
  'downtown+suburb': -2, 'park+shopping': 1, 'stadium+suburb': -1, 'funfair+park': -4 };
const CITY_EDGE = { stadium: 2, works: 3, suburb: 1, funfair: 1, retail: 1, downtown: -1.5, civic: -2, shopping: -1 };

function arrangeZones(rng) {
  const list = ['park', 'funfair', 'downtown', 'downtown', 'downtown', 'civic', 'stadium', 'shopping', 'shopping', 'retail',
    'suburb', 'suburb', 'suburb', 'works', 'school', 'hospital'];
  const at = (i, j) => i + j * CITY_GRID, inner = [at(1, 1), at(2, 1), at(1, 2), at(2, 2)];
  for (let i = list.length - 1; i > 0; i--) { const j = rng() * (i + 1) | 0; [list[i], list[j]] = [list[j], list[i]]; }
  const home = inner[rng() * 4 | 0], p = list.indexOf('park');
  [list[p], list[home]] = [list[home], list[p]];
  const score = () => {
    let s = 0;
    for (let j = 0; j < CITY_GRID; j++) for (let i = 0; i < CITY_GRID; i++) {
      const a = list[at(i, j)];
      s += (CITY_EDGE[a] || 0) * ((i % 3 === 0) + (j % 3 === 0));
      for (const q of [i < 3 ? at(i + 1, j) : -1, j < 3 ? at(i, j + 1) : -1])
        if (q >= 0) s += CITY_PAIRS[[a, list[q]].sort().join('+')] || 0;
    }
    return s;
  };
  let best = score();
  for (let t = 0; t < 260; t++) {                  // good, not perfect, so that towns differ
    const a = rng() * 16 | 0, b = rng() * 16 | 0;
    if (a === home || b === home || list[a] === list[b]) continue;
    [list[a], list[b]] = [list[b], list[a]];
    const s = score();
    if (s >= best) best = s; else [list[a], list[b]] = [list[b], list[a]];
  }
  return { list, home };
}

// ---- The plan ------------------------------------------------------------------
function planCity(rng) {
  rng = rng || Math.random;
  const items = [], loops = [], movers = [], ground = [], cells = new Map(), lanes = new Map();
  const pickOf = l => l[rng() * l.length | 0];
  const CELL = 60, key = (x, z) => Math.floor(x / CELL) * 1000 + Math.floor(z / CELL);
  const near = (map, x, z, reach, test) => {
    for (let i = Math.floor((x - reach) / CELL); i <= Math.floor((x + reach) / CELL); i++)
      for (let j = Math.floor((z - reach) / CELL); j <= Math.floor((z + reach) / CELL); j++) {
        const l = map.get(i * 1000 + j);
        if (l) for (const q of l) if (test(q)) return true;
      }
    return false;
  };
  const file = (map, x, z, v) => { const k = key(x, z); if (!map.has(k)) map.set(k, []); map.get(k).push(v); };

  /** Put an item down if its spot is free. */
  function place(name, x, z, rot, extra) {
    const f = cityFootprint(name, x, z, rot), r = CITY_SIZES[name][0];
    if (near(cells, x, z, r + 57, q => footprintDistance(f, q) < f.w + q.w + 0.5)) return false;
    const trunk = CITY_TRUNK[name], half = trunk ? 0 : f.half, w = trunk || f.w;
    const strip = { x, z, dx: f.dx, dz: f.dz, half, w };
    if (near(lanes, x, z, r + 8, q => footprintDistance(strip, q) < w + q.w)) return false;
    file(cells, x, z, f);
    items.push(Object.assign({ name, x, z, rot }, extra));
    return true;
  }
  function addLoop(pts, radius, w) {
    const i = loops.push({ pts, radius }) - 1;
    for (const [x, z] of sampleLoop(loops[i], 5)) file(lanes, x, z, { x, z, dx: 1, dz: 0, half: 0, w });
    return i;
  }
  const square = (x, z, h) => [[x - h, z - h], [x + h, z - h], [x + h, z + h], [x - h, z + h]];   // clockwise from above

  const { list, home } = arrangeZones(rng);
  const mid = i => -CITY_WORLD + CITY_ROAD + CITY_BLOCK / 2 + i * CITY_STEP;
  const zones = list.map((zone, i) => ({ zone, x: mid(i % CITY_GRID), z: mid(i / CITY_GRID | 0) }));

  // Traffic first, so that nothing is put in its way
  for (const q of zones) {
    q.lane = addLoop(square(q.x, q.z, CITY_LANE), 15, 5.6);
    q.walk = [addLoop(square(q.x, q.z, CITY_WALK_IN), 13, 2.6), addLoop(square(q.x, q.z, CITY_WALK_OUT), 15, 2.6)];
  }
  const edge = addLoop(square(0, 0, CITY_EDGE_LANE).reverse(), 17, 5.6);

  // The ground under everything
  paintTown(ground, zones, rng);

  const seen = {};
  for (const q of zones) {
    const k = seen[q.zone] = (seen[q.zone] || 0) + 1;
    const turn = q.zone === 'suburb' || q.zone === 'shopping' ? (rng() * 4 | 0) : q.zone === 'park' ? 0 : pickOf([0, 0, 1, 3]);
    const flip = rng() < 0.5 ? -1 : 1, ry = turn * Math.PI / 2, c = Math.round(Math.cos(ry)), s = Math.round(Math.sin(ry));
    const at = (x, z) => { x *= flip; return [q.x + x * c + z * s, q.z - x * s + z * c]; };
    const o = { ry };
    const b = {
      rng, pick: pickOf, jit: a => (rng() - 0.5) * 2 * a,
      shuffle(l) { for (let i = l.length - 1; i > 0; i--) { const j = rng() * (i + 1) | 0; [l[i], l[j]] = [l[j], l[i]]; } return l; },
      put(name, x, z, f, extra) {
        const r = CITY_HALF_WIDTH[name] || CITY_SIZES[name][0];
        if (Math.max(Math.abs(x), Math.abs(z)) + r > CITY_INNER + 0.6) return false;
        const [wx, wz] = at(x, z);
        f = f || 0;
        return place(name, wx, wz, (flip < 0 ? (CITY_VEHICLES.has(name) ? Math.PI - f : -f) : f) + ry, extra);
      },
      stack(x, z, f, floors) {
        const id = 'tower' + items.length, [wx, wz] = at(x, z), rot = (flip < 0 ? -f : f) + ry, v = rng() * 8 | 0;
        if (!place('towerlobby', wx, wz, rot, { y: 0, stackId: id, v, t: v })) return;
        for (let i = 1; i < floors; i++) items.push({ name: i === floors - 1 ? 'towertop' : 'towerfloor', x: wx, z: wz, rot, y: i * 14, stackId: id, v, t: v });
      },
      kerb(name, side, a, f) {
        const w = CITY_TRUNK[name] ? 3.4 : CITY_HALF_WIDTH[name] || CITY_SIZES[name][0], off = CITY_BLOCK / 2 - 0.3 - w;
        const dir = [Math.PI, Math.PI / 2, 0, -Math.PI / 2][side], sx = Math.sin(dir), cz = Math.cos(dir);
        place(name, q.x + sx * off + cz * a, q.z + cz * off - sx * a, dir + (f || 0));
      },
      corner(name, sx, sz) { place(name, q.x + sx * 113.2, q.z + sz * 113.2, Math.atan2(sx, sz)); },
      /** People strolling round a circle inside the block. */
      ringWalk(x, z, r, n) {
        const [wx, wz] = at(x, z), i = addLoop(square(wx, wz, r), r, 2.6), len = 2 * Math.PI * r;
        for (let j = 0; j < n; j++) movers.push({ name: j % 4 === 3 ? 'kid' : 'walker', loop: i, s: (j + rng() * 0.6) * len / n, speed: 7, walk: true });
      },
      rect(x, z, w, d, col) { const [a, e] = at(x, z); ground.push(p => p.rect(a, e, w, d, col, o)); },
      round(x, z, w, d, r, col) { const [a, e] = at(x, z); ground.push(p => p.round(a, e, w, d, r, col, o)); },
      disc(x, z, r, col) { const [a, e] = at(x, z); ground.push(p => p.disc(a, e, r, col)); },
      ring(x, z, r0, r1, col) { const [a, e] = at(x, z); ground.push(p => p.ring(a, e, r0, r1, col)); },
      line(pts, w, col) { const l = pts.map(t => at(t[0], t[1])); ground.push(p => p.line(l, w, col)); },
      /** Half circle opening towards f. */
      ringArc(x, z, r, w, f, col) {
        const l = [];
        for (let i = 0; i <= 14; i++) { const t = f - Math.PI / 2 + i / 14 * Math.PI; l.push(at(x + Math.sin(t) * r, z + Math.cos(t) * r)); }
        ground.push(p => p.line(l, w, col));
      },
    };
    ZONES[q.zone](b, k - 1);
    kerbs(b, q.zone);
    q.turn = turn; q.flip = flip;

    // Cars round the block, people both ways on its sidewalk
    const busy = KERB_BUSY[q.zone] >= 0.7, laneLen = CITY_LANE * 8 - 30 * (4 - Math.PI);
    const cars = busy ? 4 : 2 + (rng() < 0.5), first = rng();
    for (let i = 0; i < cars; i++) {
      const name = rng() < 0.42 ? pickOf(['van', 'citybus']) : pickOf(CARS.concat(['taxi', 'police']));
      movers.push({ name, loop: q.lane, s: (first + (i + (rng() - 0.5) * 0.4) / cars) * laneLen, speed: 26 });
    }
    const people = busy ? 7 : 5;
    for (let i = 0; i < people; i++) {
      const m = { name: rng() < 0.2 ? 'kid' : 'walker', loop: q.walk[i % 2], s: rng() * 820, speed: (i % 2 ? 1 : -1) * (6.5 + rng() * 2.5), walk: true };
      movers.push(m);
      if (rng() < 0.12) movers.push({ name: 'pup', loop: m.loop, s: m.s + Math.sign(m.speed) * 6.5, speed: m.speed, walk: true, headX: true });   // on a lead
    }
  }
  // Nobody starts hungry, and no corner of the map is bare: where food is thin,
  // stand a few more small things along the kerb
  const corners = [], playerSpawn = [zones[home].x, zones[home].z];
  for (const x of [-CITY_STEP, 0, CITY_STEP]) for (const z of [-CITY_STEP, 0, CITY_STEP]) corners.push([x, z, rng()]);
  const far = q => Math.hypot(q[0] - playerSpawn[0], q[1] - playerSpawn[1]);
  corners.sort((p, q) => (far(q) > 230) - (far(p) > 230) || p[2] - q[2]);
  const botSpawns = corners.slice(0, 7).map(q => [q[0], q[1]]);
  const topUp = (enough, inside) => {
    let n = items.filter(o => !o.y && CITY_SIZES[o.name][0] <= 8 && inside(o.x, o.z)).length;
    for (const a of [84, -84, 22, -22, 54, -54, 36, -36, 100, -100, 8, -8]) for (const q of zones) for (let side = 0; side < 4; side++) {
      if (n >= enough) return;
      const t = side * Math.PI / 2, s = Math.round(Math.sin(t)), c = Math.round(Math.cos(t)), off = CITY_BLOCK / 2 - 3.2;
      const x = q.x + s * off + c * a, z = q.z + c * off - s * a;
      if (inside(x, z) && place(pickOf(['planter', 'planter', 'newsbox', 'bin']), x, z, t)) n++;
    }
  };
  for (const [x, z] of botSpawns) topUp(26, (a, b) => Math.hypot(a - x, b - z) < 122);
  for (let i = 0; i < 64; i++) {
    const s = CITY_WORLD / 4, x = -CITY_WORLD + (i % 8) * s, z = -CITY_WORLD + (i / 8 | 0) * s;
    topUp(9, (a, b) => a > x && a < x + s && b > z && b < z + s);
  }

  const edgeLen = CITY_EDGE_LANE * 8 - 34 * (4 - Math.PI);
  for (let i = 0; i < 14; i++) movers.push({ name: i % 3 === 0 ? 'citybus' : i % 3 === 1 ? pickOf(i < 9 ? ['van', 'icecreamvan', 'van'] : ['van']) : pickOf(CARS), loop: edge, s: (i + rng() * 0.5) * edgeLen / 14, speed: 32 });

  // A fire truck on the road is a rare sight: one of the vans is one, now and then two
  const vans = movers.filter(m => m.name === 'van'), engines = rng() < 0.2 ? 2 : 1, pick = rng() * vans.length | 0;
  for (let i = 0; i < engines && i < vans.length; i++) vans[(pick + i * (vans.length >> 1)) % vans.length].name = 'firetruck';

  // The player starts in the park, rivals on the street corners furthest away
  return {
    world: CITY_WORLD, playerSpawn, botSpawns,
    zones, items, movers, loops, paint(p) { for (const f of ground) f(p); },
  };
}

/** Shore, streets and sidewalks. */
function paintTown(ground, zones, rng) {
  const c = CITY_COLORS, W = CITY_WORLD;
  const g = f => ground.push(f), phase = rng() * 6.28;
  const shore = (out, wobble) => {                      // a rounded square with a soft uneven edge
    const l = [], n = 140;
    for (let i = 0; i < n; i++) {
      const t = i / n * Math.PI * 2, co = Math.cos(t), si = Math.sin(t);
      const r = (W + out) / Math.pow(Math.pow(Math.abs(co), 14) + Math.pow(Math.abs(si), 14), 1 / 14);
      const d = r + wobble * (Math.sin(t * 9 + phase) + Math.sin(t * 17 + phase * 2) * 0.6);
      l.push([co * d, si * d]);
    }
    return l;
  };
  g(p => p.poly(shore(106, 5), c.mid)); g(p => p.poly(shore(78, 5), c.shallow)); g(p => p.poly(shore(62, 4), 0x9adbe4)); g(p => p.poly(shore(54, 4), c.sand));
  g(p => p.round(0, 0, 2 * W + 56, 2 * W + 56, 46, c.stone)); g(p => p.round(0, 0, 2 * W + 50, 2 * W + 50, 44, c.boards));
  for (let a = -W; a <= W; a += 14) for (const s of [-1, 1]) {   // planks
    g(p => p.rect(a, s * (W + 13), 0.8, 24, 0x9c7145)); g(p => p.rect(s * (W + 13), a, 24, 0.8, 0x9c7145));
  }
  g(p => p.round(0, 0, 2 * W + 4, 2 * W + 4, 30, c.kerb)); g(p => p.round(0, 0, 2 * W, 2 * W, 28, c.asphalt));
  // Lines down the middle of every street, between the crossings
  for (let k = 0; k <= CITY_GRID; k++) {
    const r = -W + CITY_ROAD / 2 + k * CITY_STEP;
    for (let i = 0; i < CITY_GRID; i++) {
      const m = -W + CITY_ROAD + CITY_BLOCK / 2 + i * CITY_STEP;
      g(p => p.line([[r, m - 92], [r, m + 92]], 1.8, c.yellow, { dash: [12, 9.5] }));
      g(p => p.line([[m - 92, r], [m + 92, r]], 1.8, c.yellow, { dash: [12, 9.5] }));
      for (const s of [-1, 1]) {
        for (let j = -2.5; j <= 2.5; j++) {                 // crossings
          g(p => p.rect(r + j * 8.6, m + s * 107, 4.6, 11, c.white)); g(p => p.rect(m + s * 107, r + j * 8.6, 11, 4.6, c.white));
        }
        g(p => p.rect(r - s * 13.5, m + s * 97, 23, 1.6, c.white)); g(p => p.rect(m + s * 97, r + s * 13.5, 1.6, 23, c.white));
      }
    }
  }
  for (const q of zones) {
    g(p => p.round(q.x, q.z, CITY_BLOCK, CITY_BLOCK, 22, c.kerb)); g(p => p.round(q.x, q.z, CITY_BLOCK - 2.4, CITY_BLOCK - 2.4, 21, c.sidewalk));
    for (let a = -104; a <= 104; a += 13) for (const s of [-1, 1]) {
      g(p => p.rect(q.x + a, q.z + s * 112.4, 0.6, 16.8, c.joint)); g(p => p.rect(q.x + s * 112.4, q.z + a, 16.8, 0.6, c.joint));
    }
  }
}

if (typeof module !== 'undefined' && module.exports) {
  Object.assign(globalThis, require('../traffic.js'));      // makeLoop, loopPose
  module.exports = { planCity, CITY_SIZES, CITY_HALF_WIDTH, CITY_TRUNK, CITY_WORLD, cityFootprint, footprintDistance, sampleLoop };
}
