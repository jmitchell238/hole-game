// The island layout as plain data (no THREE, no DOM), so Node can check it.
// planIsland(rng) rolls one archipelago: where the coasts run, what stands on
// land and what floats, what sails and swims and strolls, and what is painted.
// js/levels/island.js makes it a level.
//
// The home island is a four-pointed blob: the village in the middle and on its
// four points the harbour, the resort beach, the jungle with its temple and the
// volcano. In the four corners of the map, over a channel of water, lie small
// islands: the lighthouse, the sandbar party, the reef lagoon with its wreck and
// the cove of the old sailing ship. Which is where changes every match. Places on
// a point are drawn in their own coordinates: middle at 0,0, z running out to
// sea (the coast is about 165 out). The tools are in js/levels/plan-tools.js;
// P.allow keeps what floats on the water and everything else on land.
if (typeof module !== 'undefined' && module.exports) Object.assign(globalThis, require('./plan-tools.js'));

const { planIsland, ISLAND_SIZES, ISLAND_HALF_WIDTH, ISLAND_WATER, ISLAND_EITHER, ISLAND_COLORS, ISLAND_PAD, islandDepth } = (function () {

// name: [radius, height]. The builders in js/items/island*.js keep to the same list.
const ISLAND_SIZES = {
  isshell: [1.3, 1.4], isstarfish: [1.5, 1], iscoconut: [1.4, 2.6], iscrab: [1.8, 2.2], ispail: [1.5, 3], isgull: [1.7, 3.2],
  isflipflops: [1.5, 0.8], isbuoy: [2.4, 7.5], istorch: [1.7, 12], issurfboard: [2.6, 14], isturtle: [3, 3], isswimmer: [3, 4],
  istourist: [3, 10], issandcastle: [4, 6], isfern: [4, 6], isbarrel: [2.4, 5.4], iscooler: [2.4, 4],
  islounger: [5, 5], isparasol: [5.6, 12], ispalm: [7.2, 34], ispalmyoung: [5.4, 20], iskayak: [6, 3.4], isjetski: [5, 6],
  isrowboat: [7, 5], isdolphin: [5, 7], istiki: [5, 17], isrock: [7, 9], isvolley: [9.5, 9], ishammock: [8, 11],
  isfishrack: [5.6, 8], isbanana: [5.4, 8],
  ishut: [12, 21], istikibar: [14, 23], isstall: [10.5, 15], isspeedboat: [11, 9], isfishboat: [15, 25], issailboat: [13, 42],
  iscatamaran: [15.5, 38], ispier: [14, 5], islifeguard: [10.5, 23], isstilthut: [14, 23], isbungalow: [15, 22], isreef: [16, 10],
  isbeachbar: [22, 27], isvilla: [24, 32], islighthouse: [20, 86], isferry: [30, 34], iswing: [27, 54], istemple: [27, 46], iswreck: [28, 36],
  isvolcano: [58, 86], isliner: [58, 62], isresort: [43, 72], isgalleon: [40, 68],
};
// Long thin things: half their width, long side along their own x
const ISLAND_HALF_WIDTH = { iskayak: 3.6, isvolley: 3.5, isrowboat: 5.5, isspeedboat: 4.5, isfishboat: 5.5, issailboat: 4, iscatamaran: 7.5,
  ispier: 3.5, isferry: 10, isliner: 14, isgalleon: 13 };
// People, animals and boats look along +x
const ISLAND_VEHICLES = new Set(['istourist', 'isswimmer', 'isgull', 'isturtle', 'isdolphin', 'iskayak', 'isjetski', 'isrowboat',
  'isspeedboat', 'isfishboat', 'issailboat', 'iscatamaran', 'isferry', 'isliner', 'isgalleon']);
// What floats or stands in the water; gulls go anywhere, all the rest is on land
const ISLAND_WATER = new Set(['isbuoy', 'isswimmer', 'isdolphin', 'iskayak', 'isjetski', 'isrowboat', 'isspeedboat', 'isfishboat',
  'issailboat', 'iscatamaran', 'isferry', 'isliner', 'isgalleon', 'isreef', 'iswreck', 'ispier', 'isstilthut']);
const ISLAND_EITHER = new Set(['isgull']);

const IS_WORLD = 700, IS_MID = 385, IS_CORNER = 478, IS_LANE = 665;
const ISLAND_PAD = 130;
const ISLAND_COLORS = {
  deep: 0x1767ae, deeper: 0x1662a8, mid: 0x1a6fb4, shelf: 0x279fc9, turquoise: 0x35c2cc, lagoon: 0x74ded2, foam: 0xf6fdff, glint: 0x5fb3e0,
  wet: 0xe0bd7c, sand: 0xf7dd9a, sandL: 0xfde9b4, sandD: 0xeccb80, grass: 0x7cc255, grass2: 0x93d063, grass3: 0x62ac49, jungle: 0x3f8f45,
  jungle2: 0x2f7a3e, path: 0xe9c787, pathD: 0xd2a864, plank: 0xc98f55, plankD: 0x9c6a3c, stone: 0xd9cbb0, stoneD: 0xc0ae90,
  ash: 0x8d7c75, ashD: 0x6f605c, lava: 0xff7a24, lavaY: 0xffc63a, coral: 0xf08a7a, coral2: 0xb07ad0, coral3: 0xf5c04a, white: 0xfdf8ec, red: 0xe8604a, teal: 0x28a9b5,
};

const { N, E, S, W } = FACE, PI = Math.PI;

// ---- The coasts -------------------------------------------------------------------------
/** How far out an island's shore is on bearing t. */
function shoreR(q, t) {
  let r = q.r + q.a * Math.sin(5 * t + q.p) + q.a * 0.6 * Math.sin(9 * t + q.p * 2.3);
  if (q.tips) {                                     // the four points of the home island
    const c = Math.pow(Math.abs(Math.cos(2 * t)), 1.6), i = (Math.round(t / (PI / 2)) + 8) % 4;
    r += q.tips[i] * c;
  }
  return r;
}
/** Distance out to sea from the nearest shore; below 0 on land. */
function islandDepth(islands, x, z) {
  let d = Infinity;
  for (const q of islands) {
    const dx = x - q.x, dz = z - q.z, r = Math.hypot(dx, dz);
    if (r - q.max < d) d = Math.min(d, r - shoreR(q, Math.atan2(dz, dx)));
  }
  return d;
}
/** An island's outline, `more` further out than its shore. */
function coast(q, more, n) {
  const l = [];
  for (let i = 0; i < n; i++) { const t = i / n * 2 * PI, r = shoreR(q, t) + more; l.push([q.x + Math.cos(t) * r, q.z + Math.sin(t) * r]); }
  return l;
}

// ---- Shapes for the ground -----------------------------------------------------------
/** A smooth line through pts, n steps between two of them. */
function bend(pts, n, closed) {
  const l = [], m = pts.length, at = i => closed ? pts[(i + m) % m] : pts[Math.max(0, Math.min(m - 1, i))];
  for (let i = 0; i < (closed ? m : m - 1); i++) for (let j = 0; j < n; j++) {
    const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2), t = j / n, q = t * t, r = q * t;
    l.push([0, 1].map(k => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * q + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * r)));
  }
  if (!closed) l.push(pts[m - 1]);
  return l;
}
/** An uneven patch. */
function patch(b, x, z, rx, rz, color, a) {
  const l = [], t0 = b.rng() * 6.28, n = 7, c = Math.cos(a || 0), s = Math.sin(a || 0);
  for (let i = 0; i < n; i++) { const t = t0 + i / n * 2 * PI, q = 0.78 + b.rng() * 0.3, u = Math.cos(t) * rx * q, v = Math.sin(t) * rz * q; l.push([x + u * c - v * s, z + u * s + v * c]); }
  b.poly(bend(l, 3, true), color);
}
/** Flowers, pebbles and grass tufts, so that no ground lies flat and empty. */
function specks(b, rx, rz, n, tuft) {
  const c = ISLAND_COLORS;
  for (let i = 0; i < n; i++) {
    const t = b.rng() * 6.28, q = Math.sqrt(b.rng()), x = Math.cos(t) * rx * q, z = Math.sin(t) * rz * q;
    if (i % 2) for (const a of [-0.5, 0, 0.5]) b.poly([[x - 0.7, z], [x + 0.7, z], [x + a * 8, z - 6 + Math.abs(a) * 2]], tuft || c.grass3);
    else { const col = [c.white, c.red, c.coral3, c.coral2][b.rng() * 4 | 0]; for (let j = 0; j < 3; j++) b.rect(x + b.jit(6), z + b.jit(5), 2.2, 2.2, col, 0.78); }
  }
}
/** A striped beach towel. */
function towel(b, x, z, color, a) {
  const c = ISLAND_COLORS;
  b.rect(x, z, 8, 15, color, a); b.rect(x, z, 8, 2.6, c.white, a);
}
/** A plank walk along a line. */
function boards(b, pts, wide) {
  const c = ISLAND_COLORS;
  b.line(pts, wide + 3, c.plankD); b.line(pts, wide, c.plank); b.line(pts, wide, c.plankD, { dash: [0.9, 6] });
}
/** A sandy path. */
function path(b, pts, wide) {
  const c = ISLAND_COLORS, l = bend(pts, 6);
  b.line(l, wide + 5, c.pathD); b.line(l, wide, c.path);
}

// ---- Things that belong together ------------------------------------------------------
/** A few palms with what lies under them. */
function grove(b, x, z, r, n) {
  b.scatter(['ispalm', 'ispalm', 'ispalmyoung'], x, z, r, n);
  b.scatter(['iscoconut', 'iscoconut', 'isfern', 'isbanana', 'iscrab'], x, z, r + 8, Math.ceil(n * 0.8));
}
/** A parasol with loungers and the things people bring. */
function camp(b, x, z) {
  const F = b.south;
  b.put('isparasol', x, z, F, { v: b.rng() * 2 | 0 });
  b.put('islounger', x - 12, z + 3, F, { v: b.rng() * 2 | 0 }); b.put('islounger', x + 12, z + 3, F, { v: b.rng() * 2 | 0 });
  b.put(b.pick(['iscooler', 'ispail', 'isflipflops', 'issandcastle']), x + 2, z + 12, b.jit(1));
  if (b.rng() < 0.6) b.put(b.pick(['isflipflops', 'ispail', 'isshell']), x - 6, z + 13, b.jit(3));
}
/** People round torches. */
function party(b, x, z, n) {
  b.disc(x, z, 14, ISLAND_COLORS.sandD); b.disc(x, z, 5, ISLAND_COLORS.lavaY);
  b.put('istorch', x, z, 0);
  for (let i = 0; i < n; i++) { const t = (i + b.rng() * 0.5) / n * 6.28, name = b.pick(['istourist', 'istourist', 'istourist', 'iscoconut']); b.put(name, x + Math.sin(t) * 9.5, z + Math.cos(t) * 9.5, b.look(name, t + PI)); }
}
/** Loose goods stacked beside something. */
function goods(b, x, z, n) { b.scatter(['isbarrel', 'isbarrel', 'iscooler', 'ispail', 'iscoconut'], x, z, 5 + n, Math.max(2, n - 2)); }
/** A market stall with its keeper and wares. */
function market(b, x, z) {
  const F = b.south;
  if (!b.put('isstall', x, z, F, { v: b.rng() * 3 | 0 })) return;
  b.put(b.pick(['isbarrel', 'iscoconut', 'iscooler']), x + 14, z + b.jit(4), 0);
  b.put('istourist', x + b.jit(5), z + 13, b.look('istourist', N + b.jit(0.5)));
}

// ---- The places on the four points -----------------------------------------------------
// b.south: the front that looks south on the map; b.shore(x): how far out the
// coast is (in the place's own z) at x; b.out: the turn that points out to sea
const PLACES = {
  harbour(b) {
    const c = ISLAND_COLORS, F = b.south, rng = b.rng;
    const walk = b.loop([[-66, 44], [66, 44], [66, 74], [-66, 74]], 12, 3), len = b.P.loopLength(walk);
    for (let i = 0; i < 6; i++) b.P.mover({ name: 'istourist', loop: walk, s: (i + rng() * 0.6) * len / 6, speed: (i % 2 ? 1 : -1) * (6 + rng() * 2), walk: true, v: i % 5 });
    patch(b, 0, -40, 130, 100, c.sandL);
    b.round(0, 78, 166, 76, 10, c.stoneD);
    for (let x = -70; x <= 70; x += 20) b.rect(x, 78, 18.5, 70, x % 40 ? c.stone : c.path);
    b.rect(0, 40, 170, 7, c.stoneD);
    // the quay, the jetties running out from it and what is tied up there
    b.put('isliner', 0, b.shore(0) + 55, 0);
    for (const x of [-112, -76, 76, 112]) {
      const z = b.shore(x);
      boards(b, [[x, z - 34], [x, z + 58]], 7);
      b.put('ispier', x, z + 20, b.out); b.put('ispier', x, z + 49, b.out);
      b.put(b.pick(['isbarrel', 'iscooler', 'isfishrack']), x - 9, z - 40, 0); b.put('isgull', x + 8, z - 26, rng() * 6);
      b.put(b.pick(['isrowboat', 'isspeedboat', 'isjetski', 'isfishboat']), x + (x < 0 ? -17 : 17), z + 30, b.out);
      b.put(b.pick(['isrowboat', 'isspeedboat', 'iskayak']), x + (x < 0 ? 17 : -17), z + 38, b.out);
    }
    // the liner lies off the end, broadside; the ferry comes in between the jetties
    b.put('isferry', 0, b.shore(0) + 20, 0);
    b.put('isvilla', -104, -46, F, { v: 0 }); b.put('isvilla', 104, -46, F, { v: 1 }); b.put('isbeachbar', 0, -38, F);
    b.put('isbungalow', -52, -96, F); b.put('isbungalow', 56, -96, F, { v: 1 }); b.put('istikibar', -54, 22, F); b.put('isvilla', 60, 10, F);
    for (const x of [-96, -68, -14, 14]) market(b, x, 60);
    market(b, 98, 58); market(b, 40, 64);
    b.each('isfishrack', [[-100, 16], [-112, 30], [100, 20], [112, 34]]); goods(b, -30, 90, 9); goods(b, 30, 92, 9); goods(b, -76, 88, 8); goods(b, 78, 90, 8); goods(b, 0, 16, 7);
    b.scatter(['istourist', 'istourist', 'isgull', 'isbarrel'], 0, 86, 60, 12); b.group(-20, 30, ['istourist', 'istourist', 'istourist']); b.group(28, 34, ['istourist', 'istourist']);
    b.each('istorch', [[-40, 40], [40, 40], [-80, 40], [80, 40]]);
  },

  resort(b) {
    const c = ISLAND_COLORS, F = b.south, rng = b.rng;
    const walk = b.loop(squarePts(0, 30, 50), 50, 3), len = b.P.loopLength(walk);
    for (let i = 0; i < 6; i++) b.P.mover({ name: 'istourist', loop: walk, s: (i + rng() * 0.5) * len / 6, speed: 7, walk: true, v: i % 5 });
    patch(b, 0, 40, 160, 110, c.sandL); patch(b, 0, -90, 110, 60, c.grass2);
    b.disc(0, 30, 64, c.stone); b.ring(0, 30, 54, 60, c.coral);
    b.put('isresort', 0, 30, F);
    b.put('iswing', -100, -20, F, { v: 0 }); b.put('iswing', 100, -20, F, { v: 1 }); b.put('iswing', 0, -82, F, { v: 0 }); b.put('iswing', -62, -116, F, { v: 1 }); b.put('iswing', 66, -116, F, { v: 0 });
    path(b, [[0, -170], [0, -130], [-40, -60], [-70, 30], [-60, 90]], 12); path(b, [[-40, -60], [50, -50], [76, 40], [60, 90]], 12);
    // the beach: rows of parasols, each with loungers and towels
    for (let x = -120; x <= 120; x += 40) for (const dz of [-30, -58]) {
      const z = b.shore(x) + dz + b.jit(3);
      camp(b, x + b.jit(4), z);
      for (const s of [-1, 1]) towel(b, x + s * 12, z + 6, [c.red, c.teal, c.coral3, c.coral2][rng() * 4 | 0], b.jit(0.3));
    }
    for (let x = -130; x <= 130; x += 26) b.put(b.pick(['issurfboard', 'issandcastle', 'iscrab', 'isshell', 'isstarfish', 'ispail']), x + b.jit(6), b.shore(x) - 12 + b.jit(3), b.jit(3), { v: rng() * 3 | 0 });
    b.put('islifeguard', -60, b.shore(-60) - 14, F); b.put('islifeguard', 60, b.shore(60) - 14, F);
    b.put('isbeachbar', -112, 40, F); b.put('isbeachbar', 112, 42, F); b.put('isvolley', -66, 70, 0); b.put('isvolley', 70, 72, 0);
    for (const x of [-66, 70]) for (const s of [-1, 1]) { b.put('istourist', x + s * 7, 60, b.look('istourist', S)); b.put('istourist', x - s * 5, 82, b.look('istourist', N)); }
    b.row('ispalm', [-140, -54], [-140, 30], 18); b.row('ispalm', [140, -54], [140, 30], 18);
    party(b, -40, -34, 6); party(b, 46, -34, 6); b.each('istorch', [[-22, -44], [22, -44], [-20, 98], [20, 98]]);
    // swimmers off the beach, and people along the promenade
    for (const x of [-70, -24, 24, 70]) { const z = b.shore(x) + 24; b.put('isswimmer', x, z, rng() * 6, { v: rng() * 3 | 0 }); b.put('isbuoy', x + 18, z + 14, 0, { v: 0 }); b.put(b.pick(['iskayak', 'isjetski']), x - 20, z + 16, b.jit(3)); }
  },

  jungle(b) {
    const c = ISLAND_COLORS, F = b.south, rng = b.rng;
    const walk = b.loop([[-4, -104], [18, -104], [18, -12], [-4, -12]], 10, 3), len = b.P.loopLength(walk);
    for (let i = 0; i < 4; i++) b.P.mover({ name: 'istourist', loop: walk, s: (i + rng() * 0.6) * len / 4, speed: 6, walk: true, v: i });
    patch(b, 0, 0, 170, 150, c.jungle); patch(b, -50, 30, 80, 70, c.jungle2); patch(b, 70, -50, 60, 60, c.jungle2); patch(b, 0, 40, 56, 50, c.grass);
    specks(b, 140, 140, 90, c.jungle2);
    path(b, [[0, -170], [-20, -110], [10, -60], [0, 0], [0, 40]], 14); path(b, [[10, -60], [60, -30], [80, 30], [60, 80]], 10);
    b.disc(0, 44, 42, c.stoneD); b.disc(0, 44, 36, c.stone);
    b.put('istemple', 0, 40, F);
    // the temple court
    for (const s of [-1, 1]) { b.put('istiki', s * 36, 62, F, { v: s < 0 ? 0 : 1 }); b.put('istiki', s * 40, 28, F, { v: s < 0 ? 1 : 0 }); b.put('istorch', s * 24, 74, 0); b.put('istorch', s * 12, 82, 0); }
    b.put('istemple', -86, -40, F);
    for (const s of [-1, 1]) b.put('istiki', -86 + s * 34, -12, F, { v: 0 });
    b.put('isvilla', 98, -78, F); b.put('ishut', -40, -90, F); b.put('ishut', 40, -100, F, { v: 1 }); b.put('ishut', 96, 10, F, { v: 2 }); b.put('isbeachbar', -100, 40, F);
    b.put('ishammock', 58, 56, 0); b.put('ishammock', -54, 92, 0); b.put('istikibar', 60, -8, F);
    for (const [x, z, n] of [[-120, 0, 7], [-60, 20, 6], [-100, 84, 7], [40, 110, 7], [110, 60, 7], [60, -50, 6], [-20, -130, 6], [-70, -110, 6], [70, -130, 6], [120, -30, 6], [-30, 118, 5], [0, -40, 5]]) grove(b, x, z, 28, n);
    b.scatter(['isrock', 'isfern', 'isfern'], -130, 60, 30, 8); b.scatter(['isrock', 'isfern', 'isbanana'], 100, 100, 30, 8); b.scatter(['isbanana', 'isfern'], -40, 50, 24, 7);
    b.flock(20, -10, 4, 'iscrab'); b.group(-18, 84, ['istourist', 'istourist']); b.group(22, -70, ['istourist', 'istourist', 'istourist']);
  },

  volcano(b) {
    const c = ISLAND_COLORS, F = b.south, rng = b.rng;
    const walk = b.loop([[-54, -54], [54, -54], [54, -40], [-54, -40]], 6, 3), len = b.P.loopLength(walk);
    for (let i = 0; i < 4; i++) b.P.mover({ name: 'istourist', loop: walk, s: (i + rng() * 0.5) * len / 4, speed: 6, walk: true, v: (i + 2) % 5 });
    patch(b, 0, 20, 140, 130, c.jungle); b.disc(0, 30, 82, c.ash); patch(b, 4, 34, 76, 70, c.ashD);
    specks(b, 140, 140, 70, c.jungle2);
    // lava that has run down and set, glowing in the middle
    for (const [a, len] of [[0.4, 120], [2.4, 108], [4.3, 128], [5.5, 100]]) {
      const l = [];
      for (let i = 0; i <= 4; i++) { const r = 40 + (len - 40) * i / 4, t = a + (i % 2 ? 0.1 : -0.06); l.push([Math.sin(t) * r, 30 + Math.cos(t) * r]); }
      const line = bend(l, 5);
      b.line(line, 13, c.ashD); b.line(line, 7, c.lava); b.line(line, 2.4, c.lavaY);
      b.disc(l[4][0], l[4][1], 10, c.ashD); b.disc(l[4][0], l[4][1], 7, c.lava); b.disc(l[4][0], l[4][1], 3, c.lavaY);
    }
    b.put('isvolcano', 0, 30, F);
    path(b, [[0, -170], [-6, -120], [-60, -80], [-96, -20], [-92, 60]], 12);
    b.put('ishut', -48, -112, F); b.put('ishut', 42, -112, F, { v: 1 }); b.put('isvilla', 96, -76, F, { v: 1 }); b.put('isvilla', -104, -64, F); b.put('isbeachbar', -2, -74, F); b.put('isbungalow', 106, -20, F);
    b.each('istiki', [[-30, -46], [30, -46]], F); b.each('istorch', [[-14, -40], [14, -40], [-70, -40], [72, -40]]);
    b.ringOf(['isrock', 'isrock', 'isfern', 'istorch'], 0, 30, 72, 30);
    for (const [x, z, n] of [[-108, 30, 7], [-90, 100, 6], [106, 40, 7], [84, 104, 6], [-130, -20, 5], [130, -50, 5], [0, -134, 5], [-40, 122, 5], [40, 124, 5]]) grove(b, x, z, 26, n);
    b.scatter(['isrock', 'isfern'], -70, 100, 30, 8); b.scatter(['isrock', 'isfern'], 110, 80, 30, 8); b.scatter(['isrock', 'isbanana', 'isfern'], 70, -50, 22, 6);
    party(b, -62, -106, 5); party(b, 64, -44, 4); b.flock(-26, -96, 4, 'iscrab');
  },
};

// ---- The small islands in the corners ------------------------------------------------------
// b.out(x, z): how deep the water is there (the place's own coordinates are the map's, shifted)
const CORNERS = {
  lighthouse: { r: 112, draw(b) {
    const c = ISLAND_COLORS, F = S;
    patch(b, 0, 0, 78, 70, c.grass); patch(b, -14, 10, 46, 40, c.grass2); specks(b, 70, 66, 40);
    path(b, [[0, 100], [6, 50], [0, 20]], 10); boards(b, [[-6, 92], [-6, 150]], 7);
    b.put('ispier', -6, 136, E); b.put('isrowboat', 14, 142, E);
    b.put('islighthouse', 0, -8, F);
    b.put('isbungalow', -54, 12, F); b.put('ishut', 50, 20, F, { v: 1 }); b.put('isvilla', 20, -62, F);
    b.scatter(['isrock', 'isrock', 'isfern'], -60, -46, 30, 10); b.scatter(['isrock'], 70, -24, 24, 5); b.scatter(['ispalm', 'ispalmyoung', 'isfern'], -30, 56, 30, 9); b.scatter(['ispalm', 'isbanana'], 44, 62, 26, 6);
    b.scatter(['isgull', 'isgull', 'iscrab', 'isshell'], 0, 30, 60, 22); b.group(12, 44, ['istourist', 'istourist']); goods(b, -24, 22, 7);
  } },
  sandbar: { r: 114, draw(b) {
    const c = ISLAND_COLORS, F = S, rng = b.rng;
    patch(b, 0, 0, 84, 76, c.sandL); b.disc(0, 0, 26, c.path); b.ring(0, 0, 26, 31, c.coral);
    for (let i = 0; i < 10; i++) { const t = i / 10 * 2 * PI; towel(b, Math.sin(t) * 58, Math.cos(t) * 58, [c.red, c.teal, c.coral3, c.coral2][i % 4], -t); }
    b.put('isbeachbar', 0, -50, F); b.put('isbeachbar', -58, 22, F); b.put('isvolley', 50, 18, 0);
    party(b, 0, 2, 8); party(b, 44, -44, 5); party(b, -10, 58, 6);
    for (const [x, z] of [[-44, -36], [60, 52], [-46, 66], [26, 44], [74, -14]]) camp(b, x, z);
    b.scatter(['ispalm', 'ispalmyoung'], -74, -44, 22, 5); b.scatter(['ispalm'], 72, -50, 22, 4);
    b.scatter(['istourist', 'istourist', 'iscooler', 'isflipflops', 'issandcastle', 'issurfboard'], 0, 20, 80, 34);
    for (let i = 0; i < 9; i++) { const t = (i + rng() * 0.5) / 9 * 2 * PI; b.put('isswimmer', Math.sin(t) * 132, Math.cos(t) * 132, rng() * 6, { v: i % 3 }); }
  } },
  reef: { r: 84, draw(b) {
    const c = ISLAND_COLORS, F = S;
    patch(b, 0, -6, 52, 46, c.grass); specks(b, 46, 40, 26);
    b.put('iswreck', 0, 122, F);
    // stilt huts over the shallows, each with its plank walk
    for (const t of [PI * 0.55, PI * 0.95, PI * 1.45, PI * 0.25 + PI, PI * 1.75 + 0.1]) {
      const s = Math.sin(t), k = Math.cos(t);
      if (b.put('isstilthut', s * 108, k * 108, F, { v: b.rng() * 2 | 0 })) boards(b, [[s * 66, k * 66], [s * 100, k * 100]], 6);
    }
    b.put('isbungalow', -14, -26, F); b.put('ishut', 28, 2, F); b.put('ishut', -34, 20, F, { v: 2 });
    b.scatter(['ispalm', 'ispalmyoung'], 20, -40, 26, 6); b.scatter(['ispalm', 'isbanana', 'isfern'], -4, 38, 30, 8); b.scatter(['isshell', 'isstarfish', 'isturtle', 'iscrab'], 0, 0, 66, 24);
    for (let i = 0; i < 12; i++) { const t = (i + 0.5) / 12 * 2 * PI; patch(b, Math.sin(t) * 124, Math.cos(t) * 124, 15, 11, c.turquoise, t); for (let j = 0; j < 5; j++) b.disc(Math.sin(t) * 124 + b.jit(10), Math.cos(t) * 124 + b.jit(8), 2.2 + b.rng() * 2.4, [c.coral, c.coral2, c.coral3][(i + j) % 3]); }
    b.ringOf(['isreef', 'isswimmer', 'isbuoy', 'iskayak'], 0, 0, 134, 20);
  } },
  cove: { r: 82, draw(b) {
    const c = ISLAND_COLORS, F = S;
    patch(b, 0, -6, 52, 48, c.jungle); specks(b, 46, 40, 26, c.jungle2);
    path(b, [[0, 78], [-4, 40], [4, 6]], 9); boards(b, [[-40, 62], [-52, 104]], 7);
    b.put('isgalleon', 0, 116, 0);
    b.put('ispier', -46, 96, -PI / 2 + 0.28);
    b.put('isrowboat', -66, 92, 2); b.put('isrowboat', 62, 86, 0.6);
    b.put('ishut', -24, -20, F); b.put('istikibar', 24, -22, F); party(b, 4, 30, 6);
    b.scatter(['ispalm', 'ispalm', 'ispalmyoung', 'isfern'], -10, -48, 34, 10); b.scatter(['ispalm', 'isrock'], 48, 24, 24, 6); b.scatter(['isbarrel', 'isbarrel', 'iscooler', 'iscoconut'], -24, 44, 20, 9);
    b.scatter(['isshell', 'iscrab', 'isgull', 'isstarfish', 'isbarrel'], 0, 0, 68, 20); b.each('istiki', [[-14, 58], [16, 58]], F);
    b.ringOf(['isbuoy', 'isbuoy', 'isrowboat', 'isreef'], 0, 0, 132, 18);
  } },
};

// ---- The plan -----------------------------------------------------------------------------
function planIsland(rng) {
  rng = rng || Math.random;
  const P = makePlan(rng, { world: IS_WORLD, sizes: ISLAND_SIZES, halfWidth: ISLAND_HALF_WIDTH, vehicles: ISLAND_VEHICLES });
  const c = ISLAND_COLORS, { pick, jit, shuffle } = P, all = P.zone('sea', 0, 0);

  // ---- Who is where, and the coasts
  const names = shuffle(['harbour', 'resort', 'jungle', 'volcano']), corners = shuffle(['lighthouse', 'sandbar', 'reef', 'cove']);
  const home = { x: 0, z: 0, r: 328, a: 8, p: rng() * 6.28, tips: names.map(n => (n === 'harbour' ? 196 : 212) + jit(8)) };
  const small = corners.map((name, i) => {          // 0 south-east, then on round
    const sx = i < 2 ? 1 : -1, sz = i === 0 || i === 3 ? 1 : -1;
    return { name, x: sx * (IS_CORNER + jit(6)), z: sz * (IS_CORNER + jit(6)), r: CORNERS[name].r - 12, a: 5, p: rng() * 6.28 };
  });
  // side 0 of the home island is to the south, then east, north, west
  const tipAt = t => home.tips[((Math.round(t / (PI / 2)) % 4) + 4) % 4];
  const bySide = home.tips.slice();
  for (let side = 0; side < 4; side++) home.tips[[1, 0, 3, 2][side]] = bySide[side];   // tips[] goes by bearing: east, south, west, north
  const islands = [home, ...small];
  for (const q of islands) q.max = q.r + q.a * 1.6 + (q.tips ? Math.max(...q.tips) : 0);
  const depth = (x, z) => islandDepth(islands, x, z);
  P.allow = (name, x, z, r, f) => {
    if (ISLAND_EITHER.has(name)) return true;
    const water = ISLAND_WATER.has(name), d = depth(x, z);
    if (water ? d < 0 : d > 0) return false;
    const need = f.w * (water ? 0.75 : 0.7) + 2;
    for (let s = f.half ? -1 : 0; s <= (f.half ? 1 : 0); s++) {
      const q = s ? depth(x + f.dx * f.half * s, z + f.dz * f.half * s) : d;
      if (water ? q < need : q > -need) return false;
    }
    return true;
  };

  const builder = (name, x, z, ry, flip) => { const b = P.zone(name, x, z, { ry, flip }); b.P = P; b.south = flip < 0 ? ry : -ry; const f = b.scatter; b.scatter = (names, px, pz, r, n) => f(names, px, pz, r, Math.ceil(n * 0.45)); return b; };
  const places = names.map((name, i) => {
    const flip = rng() < 0.5 ? -1 : 1, s = [0, 1, 0, -1][i], k = [1, 0, -1, 0][i];
    const b = builder(name, s * IS_MID, k * IS_MID, i * PI / 2, flip);
    b.out = E;                                      // in the place's own turn: long side out to sea
    b.shore = x => { let z = 60; while (z < 260 && depth(...b.at(x, z)) < 0) z += 2; return z; };
    return { name, b };
  });
  const village = builder('village', 0, 0, 0, rng() < 0.5 ? -1 : 1);
  village.south = 0;
  const isles = small.map(q => ({ name: q.name, q, b: builder(q.name, q.x, q.z, 0, 1) }));

  // ---- Everything that goes round, before anything stands in its way
  const lane = P.addLoop(squarePts(0, 0, IS_LANE), 170, 8.5);
  const rings = small.map((q, j) => { const pts = squarePts(q.x, q.z, 166); return P.addLoop(j % 2 ? pts : pts.reverse(), 166, 8.5); });   // every other one the other way round
  const pods = [0, 1, 2, 3].map(i => {
    const sx = i < 2 ? 1 : -1, sz = i === 0 || i === 3 ? 1 : -1, d = 288;
    return P.addLoop(squarePts(sx * d, sz * d, 24), 24, 5);
  });
  const ringWalk = P.addLoop(squarePts(0, 0, 93), 93, 3);
  const along = (loop, i, n, off) => { const len = P.loopLength(loop); return (off + (i + jit(0.14)) * len / n + len) % len; };
  const fleet = ['issailboat', 'isspeedboat', 'isfishboat', 'iscatamaran', 'isjetski', 'issailboat', 'isspeedboat', 'iscatamaran'];
  const first = rng() * 5000;
  for (let i = 0; i < 10; i++) P.mover({ name: fleet[i % 8], loop: lane, s: along(lane, i, 10, first), speed: 18 });
  rings.forEach((loop, j) => {
    const off = rng() * 1000;
    for (let i = 0; i < 3; i++) P.mover({ name: fleet[(i + j * 3 + 1) % 8], loop, s: along(loop, i, 3, off), speed: 15 });
  });
  pods.forEach((loop, j) => {
    for (let i = 0; i < 2 + (j < 2 ? 1 : 0); i++) P.mover({ name: 'isdolphin', loop, s: i * 17 + j * 31, speed: 14, walk: true });
    for (let i = 0; i < 2; i++) P.mover({ name: 'isswimmer', loop, s: P.loopLength(loop) * 0.6 + i * 16 + j * 31, speed: 14, walk: true, v: (i + j) % 3 });
  });
  for (let i = 0; i < 10; i++) P.mover({ name: 'istourist', loop: ringWalk, s: along(ringWalk, i, 10, 0), speed: i % 2 ? 7 : -7, walk: true, v: i % 5 });

  // ---- Where everybody starts
  const playerSpawn = [0, 0];
  const gaps = places.map(q => q.b.at(pick([-1, 1]) * (64 + jit(8)), -30 + jit(10))).concat(shuffle(isles.slice()).map(q => [q.q.x + jit(8), q.q.z + 20 + jit(6)]));
  const botSpawns = shuffle(gaps.map(q => [Math.round(q[0]), Math.round(q[1])])).slice(0, 7);
  P.keepOut(0, 0, 13); for (const [x, z] of botSpawns) P.keepOut(x, z, 12);

  // ---- The sea and the sand, then the places
  paintSea(P, all, rng, islands);
  paintVillage(all);
  for (const q of isles) CORNERS[q.name].draw(q.b);
  drawVillage(village);
  for (const q of places) PLACES[q.name](q.b);

  // ---- Villas, beach bars and hotel wings wherever the home island still has room
  let n = 0;
  for (const [x, z] of P.scan(0, 0, 540, 40)) {
    if (n >= 22) break;
    const name = ['isvilla', 'isvilla', 'iswing', 'isvilla', 'isbeachbar', 'isvilla'][n % 6];
    if (depth(x, z) < -ISLAND_SIZES[name][0] && P.place(name, x, z, 0, { v: n % 2 })) { n++; all.round(x, z + 14, 44, 30, 10, c.sandL); }
  }
  // then moorings round every island: stilt huts, boats and reefs in the shallows
  const moored = ['isstilthut', 'isfishboat', 'isreef', 'issailboat', 'isstilthut', 'isspeedboat', 'iscatamaran', 'isreef', 'isfishboat'];
  let m = 0;
  for (const q of islands) {
    const k = Math.round(2 * PI * (q.r + (q.tips ? 90 : 0)) / 64), off = rng() * 6.28;
    for (let i = 0; i < k; i++) {
      const t = off + i / k * 2 * PI, name = moored[m % moored.length], r = shoreR(q, t) + (name === 'isstilthut' ? 22 : 28) + rng() * 8;
      if (P.place(name, q.x + Math.cos(t) * r, q.z + Math.sin(t) * r, name === 'isstilthut' ? 0 : PI / 2 - t, { v: m % 2 })) m++;
    }
  }
  for (const [x, z, name] of [[-1, 1, 'islighthouse'], [1, 1, 'isferry'], [1, -1, 'iswreck'], [-1, -1, 'isferry']]) {
    // one more of these out in a channel or on a point of land, wherever it fits first
    P.scan(x * 320, z * 320, 280, 36).some(([px, pz]) => P.place(name, px, pz, 0));
  }

  // ---- The rest of the home island, corner to corner: small scenes where there is room
  const clear = (x, z, r) => !P.items.some(o => Math.hypot(o.x - x, o.z - z) < ISLAND_SIZES[o.name][0] + r);
  for (const [x, z] of P.scan(0, 0, 520, 52)) {
    if (depth(x, z) > -26 || !clear(x, z, 16)) continue;
    const b = builder('wild', x, z, 0, rng() < 0.5 ? -1 : 1);
    b.south = 0;
    WILD[rng() * WILD.length | 0](b);
  }
  // along every beach: shells, crabs, turtles, people and their boards; off it: bathers and buoys
  for (const q of islands) {
    const n = Math.round(2 * PI * (q.r + (q.tips ? 90 : 0)) / 32), b = all;
    for (let i = 0; i < n; i++) {
      const t = i / n * 2 * PI + jit(0.01), r = shoreR(q, t), at = d => [q.x + Math.cos(t) * (r + d), q.z + Math.sin(t) * (r + d)];
      b.put(pick(['isshell', 'isstarfish', 'iscrab', 'isturtle', 'isgull', 'iscoconut', 'isshell', 'issurfboard', 'issandcastle', 'istourist']), ...at(-9 - rng() * 8), rng() * 6);
      if (i % 3 === 1) b.put(pick(['ispalm', 'ispalm', 'ispalmyoung', 'isshell', 'iscrab', 'istourist', 'isfern']), ...at(-26 - rng() * 12), rng() * 6);
      if (i % 3 === 0) b.put(pick(['isswimmer', 'isswimmer', 'isbuoy', 'iskayak', 'isrowboat']), ...at(16 + rng() * 22), rng() * 6);
    }
  }
  // the open sea: reefs, moored boats, buoys and bathers
  const sea = ['isbuoy', 'isswimmer', 'isrowboat', 'isfishboat', 'iskayak', 'isreef', 'isjetski', 'isreef', 'issailboat', 'isreef', 'isspeedboat', 'iscatamaran'];
  for (const [x, z] of P.scan(0, 0, IS_WORLD - 14, 66)) {
    if (depth(x, z) < 22 || !clear(x, z, 20)) continue;
    const name = pick(sea), rot = rng() * 6.28;
    if (!P.place(name, x, z, rot)) continue;
    if (name === 'isreef') for (let i = 0; i < 2; i++) { const t = rot + i * 2.7; P.place(pick(['isswimmer', 'isbuoy']), x + Math.cos(t) * 25, z + Math.sin(t) * 25, t); }
    patch(all, x + jit(8), z + jit(8), 12 + rng() * 10, 8 + rng() * 6, pick([c.mid, c.shelf, c.deeper]), jit(3));
  }
  const dry = ['iscrab', 'isshell', 'iscoconut', 'isstarfish', 'ispail', 'isbarrel', 'isfern', 'istourist', 'isbuoy', 'isswimmer'];
  P.fairStarts(botSpawns.concat([playerSpawn]), dry);
  P.fillCells(dry);

  paintYards(P, all, rng);

  const zones = [{ zone: 'village', x: 0, z: 0 }]
    .concat(places.map(q => ({ zone: q.name, x: q.b.at(0, 0)[0], z: q.b.at(0, 0)[1] })), isles.map(q => ({ zone: q.name, x: q.q.x, z: q.q.z })));
  const plan = P.finish({ playerSpawn, botSpawns, zones });
  plan.islands = islands;
  return plan;
}

// Small scenes for the ground between the places, about 24 to every side
const WILD = [
  b => grove(b, 0, 0, 22, 5),
  b => grove(b, 0, 0, 24, 4),
  b => grove(b, 0, 0, 24, 6),
  b => { market(b, 0, -14); market(b, 4, 18); },
  b => { b.put('istikibar', 0, 0, b.south); b.scatter(['isbarrel', 'ispalm'], 0, 0, 26, 4); },
  b => { b.put('isbungalow', 0, 0, b.south, { v: 1 }); b.put('ishut', 2, 29, b.south, { v: b.rng() * 3 | 0 }); },
  b => { b.put('ishut', 0, 0, b.south, { v: b.rng() * 3 | 0 }); b.scatter(['isbarrel', 'ispail', 'iscoconut', 'istourist', 'isfern'], 0, 4, 26, 7); b.put('ispalm', 20, -14, 0); },
  b => { b.put('isbungalow', 0, 0, b.south, { v: b.rng() * 2 | 0 }); b.put('ispalm', -22, 6, 0); b.scatter(['isfern', 'istorch', 'iscooler', 'isflipflops'], 4, 8, 24, 5); },
  b => { b.put('ishammock', 0, 0, b.jit(0.4)); b.scatter(['ispalmyoung', 'isbanana', 'isfern', 'iscoconut', 'iscooler'], 0, 2, 25, 9); },
  b => { camp(b, 0, 0); b.scatter(['ispalm', 'issurfboard', 'istourist'], 0, 0, 27, 4); },
  b => { b.scatter(['isrock'], 0, 0, 16, 2); b.scatter(['isfern', 'isbanana', 'iscrab', 'isturtle'], 0, 0, 25, 9); },
  b => { party(b, 0, 0, 5); b.scatter(['ispalm', 'isfern', 'iscoconut'], 0, 0, 27, 5); },
  b => { market(b, 0, 0); b.scatter(['isbarrel', 'iscoconut', 'istourist', 'ispalmyoung'], 0, 0, 27, 6); },
];

function drawVillage(b) {
  const F = b.south, rng = b.rng;
  // round the green: torches, benches of sorts and people
  b.ringOf(['istorch', 'isfern', 'istorch', 'iscoconut'], 0, 0, 40, 16);
  b.ringOf(['istourist', 'ispail', 'istourist', 'isshell', 'istourist', 'iscrab'], 0, 0, 24, 12);
  b.each('iscoconut', [[15, 8], [-15, -8], [-9, 15], [9, -15], [18, -5], [-18, 5]]);
  for (let i = 0; i < 10; i++) { const t = (i + 0.5) / 10 * 2 * PI; market(b, Math.sin(t) * 64, Math.cos(t) * 64); }
  for (let i = 0; i < 12; i++) {
    const t = i / 12 * 2 * PI + 0.13, x = Math.sin(t) * 130, z = Math.cos(t) * 130;
    b.put(i % 4 === 1 ? 'istikibar' : i % 2 ? 'isbungalow' : 'ishut', x, z, F, { v: rng() * 2 | 0 });
    b.put(pick2(rng, ['isbarrel', 'iscooler', 'issurfboard', 'isfern']), x + 20, z + 6, 0);
  }
  for (let i = 0; i < 10; i++) { const t = i / 10 * 2 * PI + 0.31; b.put(i === 2 ? 'isbeachbar' : 'isvilla', Math.sin(t) * 196, Math.cos(t) * 196, F, { v: i % 2 }); }
  b.ringOf(['ispalm', 'ispalm', 'isfern', 'ispalmyoung'], 0, 0, 108, 24);
  b.ringOf(['ispalm', 'isbanana', 'ispalmyoung', 'istourist'], 0, 0, 160, 26);
  b.ringOf(['isfern', 'iscoconut', 'istourist', 'ispail', 'isbarrel'], 0, 0, 78, 16);
  b.ringOf(['ispalm', 'isfern', 'iscrab', 'isbanana', 'iscoconut'], 0, 0, 232, 30);
  b.group(-30, 44, ['istourist', 'istourist', 'istourist']); b.group(40, -30, ['istourist', 'istourist']);
}
const pick2 = (rng, l) => l[rng() * l.length | 0];

function paintVillage(b) {
  const c = ISLAND_COLORS;
  b.disc(0, 0, 252, c.grass);
  for (let i = 0; i < 26; i++) { const t = i * 2.4, r = 60 + (i * 37 % 170); patch(b, Math.cos(t) * r, Math.sin(t) * r, 34, 26, i % 2 ? c.grass2 : c.grass3, t); }
  specks(b, 240, 240, 240);
  for (let i = 0; i < 4; i++) { const s = [0, 1, 0, -1][i], k = [1, 0, -1, 0][i]; path(b, [[s * 40, k * 40], [s * 140 + k * 8, k * 140 + s * 8], [s * 250, k * 250]], 20); }
  b.ring(0, 0, 88, 100, c.path); b.ring(0, 0, 86, 88, c.pathD); b.ring(0, 0, 100, 102, c.pathD);
  b.disc(0, 0, 52, c.stoneD); b.disc(0, 0, 48, c.stone);
  for (let i = 0; i < 12; i++) { const t = i / 12 * 2 * PI; b.poly([[Math.sin(t - 0.13) * 18, Math.cos(t - 0.13) * 18], [Math.sin(t) * 46, Math.cos(t) * 46], [Math.sin(t + 0.13) * 18, Math.cos(t + 0.13) * 18]], i % 2 ? c.coral : c.teal); }
  b.disc(0, 0, 17, c.white); b.disc(0, 0, 13, c.lagoon);
}

/** Paths and decking in front of every house, so the ground round it is busy. */
function paintYards(P, b, rng) {
  const c = ISLAND_COLORS;
  for (const o of P.items) {
    if (!/^(ishut|isbungalow|isvilla|istikibar|isbeachbar|isstall)$/.test(o.name)) continue;
    const r = ISLAND_SIZES[o.name][0], x = o.x, z = o.z;
    b.round(x, z + r * 0.8, r * 1.5, r * 0.7, 7, c.sand);
    for (let i = 0; i < 6; i++) b.rect(x + P.jit(r), z + r * 0.9 + P.jit(r * 0.45), 3.2, 2.6, i % 2 ? c.white : c.coral, rng() * 3);
  }
}

/** Blue water in several depths, the shelves round every island, foam and beaches. */
function paintSea(P, b, rng, islands) {
  const c = ISLAND_COLORS, R = IS_WORLD + ISLAND_PAD, jit = P.jit;
  b.rect(0, 0, 2 * R + 400, 2 * R + 400, c.deep);
  for (const [x, z] of P.scan(0, 0, R, 230)) patch(b, x, z, 90 + rng() * 70, 50 + rng() * 40, rng() < 0.55 ? c.deeper : c.mid, jit(0.5));
  const n = q => q.tips ? 128 : 48;
  for (const [more, col, wob] of [[66, c.mid, 10], [46, c.shelf, 8], [29, c.turquoise, 5], [15, c.lagoon, 3], [6, c.foam, 1.5], [1.5, c.lagoon, 0], [0, c.wet, 0], [-7, c.sand, 0]]) {
    for (const q of islands) b.poly(coast(wob ? Object.assign({}, q, { a: q.a + wob * 0.5, p: q.p + more }) : q, more, n(q)), col);
  }
  // a second, broken line of foam
  for (const q of islands) b.line(coast(q, 13, n(q)), 1.6, c.foam, { closed: true, dash: [9, 13] });
  // dry sand in two tones on every beach
  for (const q of islands) for (let i = 0, m = Math.round(q.r / 5); i < m; i++) {
    const t = i / m * 2 * PI + jit(0.05), r = shoreR(q, t) - 16 - rng() * 18;
    patch(b, q.x + Math.cos(t) * r, q.z + Math.sin(t) * r, 14 + rng() * 10, 8 + rng() * 6, rng() < 0.5 ? c.sandL : c.sandD, t + PI / 2);
  }
  // green inland
  for (const q of islands) if (q.tips) b.poly(coast(Object.assign({}, q, { r: q.r - 6 }), -44, 96), c.grass3);
  // waves: little arcs all over the water
  for (const [x, z] of P.scan(0, 0, R, 58)) {
    if (islandDepth(islands, x, z) < 20) continue;
    const w = 5 + rng() * 6;
    b.line([[x - w, z + w * 0.3], [x - w * 0.4, z - w * 0.1], [x + w * 0.4, z - w * 0.1], [x + w, z + w * 0.3]], 1.3, rng() < 0.75 ? c.glint : c.lagoon);
  }
  // coral heads in the shallows
  for (const q of islands) for (let i = 0, m = Math.round(q.r / 16); i < m; i++) {
    const t = rng() * 6.28, r = shoreR(q, t) + 30 + rng() * 26, x = q.x + Math.cos(t) * r, z = q.z + Math.sin(t) * r;
    if (islandDepth(islands, x, z) < 22) continue;
    patch(b, x, z, 14, 10, c.turquoise, t);
    for (let j = 0; j < 5; j++) b.disc(x + jit(10), z + jit(7), 2 + rng() * 2.4, [c.coral, c.coral2, c.coral3][j % 3]);
  }
}

return { planIsland, ISLAND_SIZES, ISLAND_HALF_WIDTH, ISLAND_WATER, ISLAND_EITHER, ISLAND_COLORS, ISLAND_PAD, islandDepth };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = { planIsland, ISLAND_SIZES, ISLAND_HALF_WIDTH, ISLAND_WATER, ISLAND_EITHER, islandDepth };
