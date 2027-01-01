// The medieval layout as plain data (no THREE, no DOM), so Node can check it.
// planMedieval(rng) rolls one kingdom: what stands where, what walks and rolls
// where, and what is painted on the ground. js/levels/medieval.js makes it a level.
//
// From the middle outwards: the walled town with its market square; the ring
// road round the walls; eight places in a 3x3 pattern (castle, siege camp,
// cathedral close, abbey, tournament ground, farms, forest, mill village on a
// river); the king's road that passes them all; meadows. Each place is drawn by a
// function in PLACES in its own coordinates: middle at 0,0, about 165 to every
// side, z running away from the town. The tools are in js/levels/plan-tools.js:
// they refuse a spot that is taken, so a place may suggest more than fits.
if (typeof module !== 'undefined' && module.exports) Object.assign(globalThis, require('./plan-tools.js'));

const { planMedieval, MEDIEVAL_SIZES, MEDIEVAL_HALF_WIDTH, MEDIEVAL_COLORS, MEDIEVAL_PAD } = (function () {

// name: [radius, height]. The builders in js/items/medieval*.js keep to the same list.
const MEDIEVAL_SIZES = {
  mdcabbage: [1.5, 2.4], mdbasket: [1.7, 3], mdgoose: [1.8, 4], mdchick: [1.3, 2], mdbeehive: [2, 5], mdbanner: [2, 18],
  mdbarrel: [2.4, 5.4], mdtorch: [1.6, 11], mdstump: [2.5, 3], mdshieldrack: [3.6, 7], mdpeasant: [3, 10], mdlady: [3, 10],
  mdmonk: [3, 10], mdknight: [3.2, 11], mdtarget: [3.2, 8], mdsheep: [3.6, 6], mdpig: [3.3, 4.6], mdscarecrow: [3, 11],
  mdanvil: [5, 6], mdfence: [7, 5], mdwell: [5.8, 13], mdhay: [5.6, 7], mdrider: [5.8, 13], mdcow: [6, 8], mdcart: [7, 8],
  mdrock: [6.5, 8], mdstatue: [6, 20], mdbush: [5.2, 7], mdapple: [7.5, 24], mdoak: [9, 32], mdstall: [8.5, 14], mdtent: [9, 19],
  mdwagon: [11, 12], mdcottage: [14, 23], mdhouse: [13.5, 36], mdforge: [15.5, 24], mdbarn: [18, 27], mdcatapult: [13, 17],
  mdtrebuchet: [16, 36], mdtower: [13, 48], mdwall: [15, 20], mdstones: [18, 17],
  mdgatehouse: [25, 46], mdtavern: [22, 36], mdwindmill: [21, 58], mdwatermill: [24, 32], mdmanor: [27, 42], mdchapel: [24, 54], mdguild: [26, 46],
  mdcathedral: [47, 94], mdcastle: [58, 96], mdjoust: [48, 24], mdabbey: [41, 48],
  // City's trees and small things that belong in any century
  treepine: [7.5, 34], treeround: [8.5, 30], shrub: [5, 7], flowerbed: [6, 3], hedge: [8, 6],
};
// Long thin things: half their width, long side along their own x
const MEDIEVAL_HALF_WIDTH = { mdfence: 1.2, mdwall: 4, mdcart: 3.2, mdwagon: 4, mdrider: 2.6, mdcow: 2.6, mdjoust: 27 };
// People, animals and everything on wheels look along +x
const MEDIEVAL_VEHICLES = new Set(['mdgoose', 'mdchick', 'mdsheep', 'mdpig', 'mdcow', 'mdpeasant', 'mdlady', 'mdmonk', 'mdknight', 'mdrider',
  'mdcart', 'mdwagon', 'mdcatapult', 'mdtrebuchet']);
// Trees that people and carts may pass under
const MEDIEVAL_TRUNKS = {};

const MD_WORLD = 680, MD_MID = 422, MD_ROAD = 607, MD_RING = 237, MD_WALL = 196;
const MEDIEVAL_PAD = 130;
const MEDIEVAL_COLORS = {
  grass: 0x7fbf4a, grass2: 0x90cc55, grass3: 0x6dae42, grass4: 0xa6d466, forest: 0x4f8f3c, forest2: 0x5f9c40,
  road: 0xcfa968, roadEdge: 0xe0c184, rut: 0xab8750, cobble: 0xbcae93, cobble2: 0xa99a7f, yard: 0xd8c290, mud: 0xa98455, mud2: 0x8f6d44,
  wheat: 0xe8c04c, wheat2: 0xd4a93a, soil: 0x9a6b42, soil2: 0x84582f, crop: 0x67a83a, lavender: 0x9a78c0, lavender2: 0x8360ad,
  water: 0x3fa6d6, water2: 0x8fd4ee, bank: 0x5f9a3c, sand: 0xe6cc90, wood: 0xb07c46, woodDark: 0x80562f, stone: 0xc9bd9f,
};

const { N, E, S, W } = FACE, PI = Math.PI;
const FOLK = ['mdpeasant', 'mdpeasant', 'mdlady'];
const GOODS = ['mdbarrel', 'mdbasket', 'mdbarrel', 'mdcabbage'];
const FLOWERS = [0xffffff, 0xffd94a, 0xf08fb0, 0xe8574a, 0xb48ae0];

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
/** Grass tufts and flowers, so that no ground lies flat and empty. */
function specks(b, rx, rz, n, tuft) {
  const c = MEDIEVAL_COLORS;
  for (let i = 0; i < n; i++) {
    const t = b.rng() * 6.28, q = Math.sqrt(b.rng()), x = Math.cos(t) * rx * q, z = Math.sin(t) * rz * q;
    if (i % 2) for (const a of [-0.5, 0, 0.5]) b.poly([[x - 0.6, z], [x + 0.6, z], [x + a * 7, z - 5 + Math.abs(a) * 2]], tuft || c.grass3);
    else { const col = FLOWERS[b.rng() * FLOWERS.length | 0]; for (let j = 0; j < 3; j++) b.rect(x + b.jit(6), z + b.jit(5), 2.2, 2.2, col, 0.78); }
  }
}
/** A dirt road with wheel ruts. */
function road(b, pts, wide, closed) {
  const c = MEDIEVAL_COLORS, l = closed ? pts : bend(pts, 6);
  b.line(l, wide + 5, c.roadEdge, { closed }); b.line(l, wide, c.road, { closed });
  for (const q of [-wide * 0.17, wide * 0.17]) b.line(beside(l, q, closed), 1.4, c.rut, { closed });
}
/** The line q to the side of another. */
function beside(l, q, closed) {
  const n = l.length;
  return l.map((p, i) => {
    const a = l[closed ? (i + n - 1) % n : Math.max(0, i - 1)], d = l[closed ? (i + 1) % n : Math.min(n - 1, i + 1)], h = Math.hypot(d[0] - a[0], d[1] - a[1]) || 1;
    return [p[0] - (d[1] - a[1]) / h * q, p[1] + (d[0] - a[0]) / h * q];
  });
}
function cobbles(b, x, z, w, d, size) {
  const c = MEDIEVAL_COLORS;
  b.round(x, z, w + 8, d + 8, 14, c.cobble2); b.round(x, z, w, d, 12, c.cobble);
  for (let i = -w / 2 + size; i < w / 2 - 2; i += size * 2) for (let j = -d / 2 + size; j < d / 2 - 2; j += size * 2)
    b.rect(x + i + b.jit(3), z + j + b.jit(3), size * 0.8, size * 0.6, c.cobble2, b.jit(0.3));
}
/** A ploughed or sown field with a hedge-dark border. */
function field(b, x, z, w, d, c1, c2, along) {
  b.round(x, z, w + 7, d + 7, 6, MEDIEVAL_COLORS.bank); b.stripes(x, z, w, d, 6, c1, c2, along);
}

// ---- Things that belong together ------------------------------------------------------
/** A fence round a field of w by d, with a gate in the side towards -z. */
function pen(b, x, z, w, d) {
  const X = w / 2, Z = d / 2;
  b.row('mdfence', [x - X + 1.6, z + Z], [x + X - 1.6, z + Z], 14.6, 0);
  for (const s of [-1, 1]) {
    b.row('mdfence', [x + s * X, z - Z + 1.6], [x + s * X, z + Z - 1.6], 14.6, E);
    b.row('mdfence', [x + s * (X - 1.6), z - Z], [x + s * 9, z - Z], 14.6, 0);
  }
}
/** A camp fire (torches in a ring) with people round it. */
function fire(b, x, z, n, who) {
  b.disc(x, z, 12, MEDIEVAL_COLORS.mud2); b.disc(x, z, 6, 0x5a4334); b.disc(x, z, 2.6, 0xf2a13a);
  b.put('mdtorch', x, z, 0);
  for (let i = 0; i < n; i++) { const t = (i + b.rng() * 0.5) / n * 6.28, name = b.pick(who || FOLK); b.put(name, x + Math.sin(t) * 8.4, z + Math.cos(t) * 8.4, b.look(name, t + PI)); }
}
/** Loose goods stacked beside something. */
function goods(b, x, z, n) { b.scatter(GOODS, x, z, 4 + n, Math.max(2, n - 3)); }
/** Vegetables in rows. */
function garden(b, x, z, w, d, name) {
  const c = MEDIEVAL_COLORS; field(b, x, z, w, d, c.soil, c.soil2);
  for (let i = 0; i < w / 15 | 0; i++) for (let j = 0; j < d / 16 | 0; j++) b.put(name || 'mdcabbage', x - w / 2 + 6 + i * 15, z - d / 2 + 6 + j * 16, 0);
}
/** A cottage with its yard. */
function homestead(b, x, z, f) {
  b.round(x, z + 8, 46, 44, 12, MEDIEVAL_COLORS.yard);
  b.put('mdcottage', x, z, f);
  b.put(b.pick(['mdbarrel', 'mdbeehive', 'mdstump']), x - 18, z + 4, 0); 
  b.flock(x - 10, z + 22, 2, 'mdchick'); if (b.rng() < 0.5) b.put(b.pick(FOLK), x + 9, z + 21, b.rng() * 6);
}
/** An apple orchard in rows. */
function orchard(b, x, z, nx, nz) {
  b.round(x, z, nx * 22 + 10, nz * 22 + 10, 12, MEDIEVAL_COLORS.grass4);
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const px = x + (i - (nx - 1) / 2) * 22, pz = z + (j - (nz - 1) / 2) * 22;
    b.put('mdapple', px, pz, 0); if (b.rng() < 0.2) b.put(b.pick(['mdbasket', 'mdbeehive']), px + 11, pz + b.jit(4), 0);
  }
}

// ---- The places ------------------------------------------------------------------------
// b.south: the front that looks south on the map, where the camera is
const PLACES = {
  town(b) {
    const c = MEDIEVAL_COLORS, H = MD_WALL, F = b.south, rng = b.rng;
    b.round(0, 0, 2 * H, 2 * H, 16, c.yard);
    for (const q of [-140, -100, -50, 50, 100, 140]) for (const r of [-140, -60, 60, 140]) patch(b, q + b.jit(12), r + b.jit(12), 24, 18, rng() < 0.5 ? c.grass3 : c.mud, b.jit(3));
    for (const q of [0, 1]) { const w = q ? 2 * H : 26, d = q ? 26 : 2 * H; b.rect(0, 0, w + 5, d + 5, c.cobble2); b.rect(0, 0, w, d, c.cobble); }
    for (const s of [-1, 1]) for (let t = 18; t < H; t += 9) { b.rect(s * t, b.jit(8), 5, 3.4, c.cobble2); b.rect(b.jit(8), s * t, 3.4, 5, c.cobble2); }
    cobbles(b, 0, 0, 156, 156, 13);
    b.ring(0, 0, 30, 36, c.stone);
    // people walking round the market, and the watch inside the walls
    const walk = b.loop(squarePts(0, 0, 89), 30, 2.8), wl = b.P.loopLength(walk);
    for (let i = 0; i < 10; i++) { const name = i % 4 === 3 ? 'mdmonk' : FOLK[i % 3]; b.P.mover({ name, loop: walk, s: (i + rng() * 0.6) * wl / 10, speed: (i % 2 ? 1 : -1) * (6 + rng() * 2), walk: true }); }
    const watch = b.loop(squarePts(0, 0, H - 31), 20, 3.2), gl = b.P.loopLength(watch);
    for (let i = 0; i < 6; i++) b.P.mover({ name: 'mdknight', loop: watch, s: (i + rng() * 0.5) * gl / 6, speed: 9, walk: true });
    // walls, gates, corner towers
    for (const s of [-1, 1]) {
      b.put('mdgatehouse', 0, s * H, F); b.put('mdgatehouse', s * H, 0, F);
      for (const t of [-1, 1]) {
        b.row('mdwall', [t * 27, s * H], [t * (H - 14), s * H], 30.2, F);
        b.row('mdwall', [s * H, t * 27], [s * H, t * (H - 14)], 30.2, F + E);
        b.put('mdtower', s * H, t * H, F, { v: rng() * 2 | 0 });
      }
    }
    // the market
    b.put('mdstatue', 0, -50, F); b.put('mdwell', -48, 0, F); b.put('mdwell', 48, 0, F); b.put('mdstatue', 0, 54, F, { v: 1 });
    for (const [x, z] of [[-62, -58], [-40, -62], [40, -62], [62, -58], [-66, -34], [66, -34], [-66, 34], [66, 34], [-62, 60], [-40, 64], [40, 64], [62, 60]]) {
      b.put('mdstall', x + b.jit(2), z + b.jit(2), F); b.put(b.pick(GOODS), x + 13, z + b.jit(4), 0); b.put(b.pick(FOLK), x + b.jit(5), z + 13, b.look('mdpeasant', N + b.jit(0.5)));
    }
    b.group(-24, -24, ['mdpeasant', 'mdlady', 'mdpeasant']); b.group(26, 22, ['mdlady', 'mdmonk']); b.group(26, -28, ['mdpeasant', 'mdpeasant']); b.group(-26, 30, ['mdlady', 'mdlady', 'mdknight']);
    b.flock(-22, 58, 5, 'mdchick'); b.flock(24, -62, 4, 'mdgoose'); b.flock(22, 46, 4, 'mdchick');
    goods(b, -30, -46, 6); goods(b, 32, 44, 6);
    b.ringOf(['mdcabbage', 'mdbasket', 'mdchick'], 0, 0, 41, 16);
    b.disc(0, 0, 21, c.cobble2); b.disc(0, 0, 18, c.stone);
    for (let i = 0; i < 8; i++) { const t = i / 8 * 2 * PI; b.poly([[Math.sin(t - 0.16) * 44, Math.cos(t - 0.16) * 44], [Math.sin(t) * 72, Math.cos(t) * 72], [Math.sin(t + 0.16) * 44, Math.cos(t + 0.16) * 44]], c.yard); }
    b.each('mdbasket', [[20, -12], [-20, 12], [17, 14], [-19, -14]]); b.each('mdcabbage', [[25, 6], [-25, -6], [-8, -20], [8, 20]]);
    b.each('mdbanner', [[-18, -80], [18, -80], [-18, 80], [18, 80], [-80, -18], [-80, 18], [80, -18], [80, 18]], F);
    // four quarters of houses
    const big = b.shuffle(['mdguild', 'mdtavern', 'mdchapel', 'mdmanor']);
    let q = 0;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const at = (x, z) => [sx * x, sz * z];
      b.put(big[q++], ...at(132, 128), F);
      b.put(big[q % 4], ...at(46, 128), F);
      b.round(...at(46, 128), 58, 66, 8, c.cobble2); b.round(...at(128, 46), 66, 58, 8, c.mud);
      b.round(...at(132, 128), 66, 60, 10, c.cobble);
      for (let i = 0; i < 5; i++) b.rect(...at(36 + i * 9, 180), 5, 16, i % 2 ? c.crop : c.soil);
      for (let i = 0; i < 5; i++) b.rect(...at(180, 36 + i * 9), 16, 5, i % 2 ? c.crop : c.soil);
      for (let i = 0; i < 26; i++) b.rect(...at(18 + rng() * 158, 18 + rng() * 158), 3 + rng() * 4, 2 + rng() * 3, rng() < 0.5 ? c.cobble2 : FLOWERS[rng() * FLOWERS.length | 0], rng() * 3);
      for (const [x, z] of [[30, 110], [30, 141], [61, 112], [61, 144], [93, 143], [110, 30], [141, 30], [112, 61], [144, 61], [143, 93]])
        b.put(rng() < 0.72 ? 'mdhouse' : 'mdforge', ...at(x + b.jit(1.5), z + b.jit(1.5)), F);
      for (const [x, z] of [[20, 96], [76, 99], [96, 76], [96, 20], [166, 98], [98, 166], [166, 150], [150, 166], [47, 134], [134, 47], [82, 128]])
        b.put(b.pick(['mdbarrel', 'mdbasket', 'mdtorch', 'mdpeasant', 'mdlady', 'mdchick', 'mdbarrel', 'shrub', 'flowerbed']), ...at(x + b.jit(3), z + b.jit(3)), rng() * 6);
    }
  },

  castle(b) {
    const c = MEDIEVAL_COLORS, F = b.south;
    b.disc(0, 0, 112, c.grass4); b.disc(0, 0, 82, c.sand); b.disc(0, 0, 66, c.bank);
    road(b, [[0, -175], [0, -100], [0, -56]], 20);
    b.put('mdcastle', 0, 0, F);
    const patrol = b.loop(squarePts(0, 0, 78), 78, 3.4), len = b.P.loopLength(patrol);
    for (let i = 0; i < 6; i++) b.P.mover({ name: 'mdrider', loop: patrol, s: (i + b.rng() * 0.3) * len / 6, speed: 12, walk: true });
    b.put('mdwindmill', -148, 150, F); b.put('mdchapel', 146, 150, F);
    for (const s of [-1, 1]) {
      b.put('mdtower', s * 128, -122, F); b.put('mdcottage', s * 98, -146, F); b.put('mdcottage', s * 152, 24, F); b.put('mdhouse', s * 30, -122, F); b.put('mdtower', s * 60, -60, F); b.put('mdhouse', s * 100, -110, F); b.put('mdtower', s * 128, 118, F, { v: 1 });
      b.put('mdmanor', s * 120, 10, F); b.put('mdbarn', s * 66, 126, F, { v: s > 0 ? 0 : 1 }); b.put('mdhouse', s * 142, 64, F); b.put('mdhouse', s * 142, -46, F);
      b.put('mdforge', s * 72, -118, F); b.put('mdtavern', s * 130, -74, F);
      for (const z of [-66, -88, -110]) b.put('mdbanner', s * 16, z, F);
      b.put('mdshieldrack', s * 38, -104, F); b.put('mdanvil', s * 40, -138, F); b.put('mdtarget', s * 30, -150, F);
      b.put('mdtarget', s * 106, -40, F); b.put('mdtarget', s * 100, -56, F);
      b.group(s * 92, -88, ['mdknight', 'mdknight', 'mdknight']); b.group(s * 34, -84, ['mdknight', 'mdlady']); b.group(s * 104, 84, FOLK);
      b.scatter(['mdrider'], s * 100, 108, 18, 2); b.scatter(['mdhay', 'mdbarrel'], s * 26, 120, 20, 5); b.scatter(['treeround', 'mdoak', 'shrub'], s * 150, 150, 22, 4); b.scatter(['mdoak', 'mdbush'], s * 152, -150, 20, 4);
      goods(b, s * 92, 52, 6); goods(b, s * 44, 104, 5);
    }
    b.put('mdguild', 0, 120, F); b.put('mdwell', -26, 96, F); b.put('mdstatue', 26, 96, F, { v: 1 });
    b.scatter(['mdpeasant', 'mdlady', 'mdchick', 'mdgoose'], 0, 150, 30, 8);
    specks(b, 168, 160, 50);
  },

  siege(b) {
    const c = MEDIEVAL_COLORS, F = b.south, rng = b.rng;
    for (const [x, z, a, d] of [[0, 0, 150, 130], [-80, 80, 70, 60], [90, -70, 70, 56]]) patch(b, x, z, a, d, c.mud);
    for (let i = 0; i < 14; i++) patch(b, b.jit(140), b.jit(130), 12 + rng() * 16, 8 + rng() * 10, c.mud2, b.jit(3));
    road(b, [[0, -172], [-10, -90], [10, 0], [0, 80]], 18);
    // the engines in a line, facing away from the town, and the tents behind them
    for (const [i, x] of [-132, -88, -44, 44, 88, 132].entries()) {
      const name = i % 2 ? 'mdcatapult' : 'mdtrebuchet';
      b.put(name, x, 100 + b.jit(8), b.look(name, S));
      b.pile('mdrock', x, 134, 2, 1, 14); b.put('mdknight', x - 18, 92, b.look('mdknight', S)); b.put('mdpeasant', x + 18, 96, b.look('mdpeasant', W));
    }
    b.put('mdtrebuchet', 0, 134, b.look('mdtrebuchet', S));
    // a mill, the sutlers' inn and the field chapel at the edges of the camp
    b.put('mdwindmill', -144, 144, F); b.put('mdtavern', 142, 144, F); b.put('mdchapel', -140, -140, F);
    for (let i = 0; i < 6; i++) {
      const x = -130 + i * 52;
      for (const z of [-112, -62]) { b.put('mdtent', x + b.jit(4), z + b.jit(4), F, { v: (i + (z > -80 ? 1 : 0)) % 2 }); b.put(b.pick(['mdbarrel', 'mdtorch', 'mdshieldrack', 'mdbasket']), x + 15, z + 10, 0); b.put('mdbanner', x - 14, z + 8, F); }
    }
    for (const [x, z] of [[-96, -10], [-36, -22], [40, -8], [100, -16], [-60, 40], [66, 40], [0, 52]]) fire(b, x, z, 4, ['mdknight', 'mdknight', 'mdpeasant']);
    for (const [x, z] of [[-128, 24], [-18, 14], [128, 20]]) { b.put('mdtent', x, z, F, { v: 1 }); b.put('mdshieldrack', x + 16, z + 6, F); b.put('mdanvil', x - 15, z + 10, F); }
    b.row('mdfence', [-150, 160], [-24, 160], 14.6, 0); b.row('mdfence', [24, 160], [150, 160], 14.6, 0);
    b.scatter(['mdwagon'], -120, -146, 30, 2); b.scatter(['mdwagon', 'mdcart'], 112, -146, 30, 3); b.scatter(['mdrider'], 124, 64, 28, 4); b.scatter(['mdrider', 'mdcow'], -124, 62, 26, 4);
    for (const [x, z] of [[-60, -140], [60, -138], [-140, -30], [140, -50], [24, 20], [-70, -2], [80, 16]]) goods(b, x, z, 6);
    b.scatter(['mdstump', 'mdrock', 'mdbush', 'mdstump'], -130, 130, 30, 7); b.scatter(['mdstump', 'mdstump', 'mdrock'], 140, 126, 28, 7);
    b.group(-22, -86, ['mdknight', 'mdknight', 'mdlady']); b.group(32, -40, ['mdknight', 'mdknight']);
    specks(b, 168, 160, 24, c.mud2);
  },

  cathedral(b) {
    const c = MEDIEVAL_COLORS, F = b.south;
    b.round(0, 0, 320, 320, 50, c.grass2);
    cobbles(b, 0, 4, 128, 152, 12); b.disc(0, -92, 34, c.cobble);
    road(b, [[0, -175], [0, -74]], 22);
    b.put('mdcathedral', 0, 12, F);
    const walk = b.loop(squarePts(0, 4, 74), 34, 2.8), len = b.P.loopLength(walk);
    for (let i = 0; i < 6; i++) b.P.mover({ name: i % 3 === 2 ? 'mdlady' : 'mdmonk', loop: walk, s: (i + b.rng() * 0.5) * len / 6, speed: 6, walk: true });
    for (const s of [-1, 1]) {
      for (const z of [-48, -12, 24, 60]) { b.put('treeround', s * 91, z, 0); b.put('flowerbed', s * 91, z + 18, 0); }
      b.put('mdmanor', s * 132, -30, F); b.put('mdhouse', s * 124, -98, F); b.put('mdhouse', s * 152, -98, F); b.put('mdhouse', s * 138, 28, F); b.put('mdtavern', s * 150, -66, F); b.put('mdhouse', s * 60, -148, F); b.put('mdcottage', s * 100, 150, F); b.put('mdhouse', s * 152, 90, F); b.put('mdbarn', s * 30, 140, F);
      b.put('mdguild', s * 124, 88, F); b.put('mdchapel', s * 66, 124, F); b.put('mdcottage', s * 128, -140, F); b.put('mdcottage', s * 90, -140, F);
      b.put('mdstatue', s * 30, -108, F); b.put('mdstall', s * 60, -106, F); b.put('mdstall', s * 84, -104, F);
      b.row('hedge', [s * 20, -132], [s * 66, -132], 17, 0);
      for (const z of [-66, -90, -122, -150]) b.put('mdbanner', s * 16, z, F);
      b.group(s * 46, -82, ['mdmonk', 'mdlady', 'mdpeasant']); b.group(s * 108, 52, FOLK);
      goods(b, s * 100, -74, 6); goods(b, s * 150, 54, 5); b.scatter(['shrub', 'flowerbed'], s * 150, 130, 22, 5); b.scatter(['treeround', 'treepine', 'shrub'], s * 150, -150, 22, 4);
    }
    // the churchyard behind
    for (let i = 0; i < 9; i++) b.put(i % 3 ? 'flowerbed' : 'mdstump', -32 + i * 8 * 1.0, 108 + (i % 2) * 14, 0);
    b.put('mdoak', 0, 150, 0); b.scatter(['mdmonk', 'shrub', 'flowerbed'], 0, 124, 30, 7); b.scatter(['mdoak', 'treeround'], 20, 152, 40, 3);
    b.flock(44, -140, 5, 'mdgoose'); b.flock(-44, -142, 5, 'mdchick');
    specks(b, 168, 160, 40);
  },

  abbey(b) {
    const c = MEDIEVAL_COLORS, F = b.south;
    b.round(0, 0, 326, 326, 60, c.grass4); b.round(0, 0, 112, 104, 20, c.yard);
    road(b, [[0, -175], [0, -100], [0, -34]], 16);
    b.put('mdabbey', 0, 0, F);
    b.put('mdtavern', -150, -158, F); b.put('mdmanor', 146, 36, F); b.put('mdguild', -140, 156, F);
    orchard(b, -108, -94, 3, 4);
    orchard(b, 112, 96, 3, 4);
    // herb and cabbage gardens
    garden(b, 104, -76, 70, 42); garden(b, 104, -128, 70, 42);
    field(b, -108, 22, 72, 52, c.lavender, c.lavender2); for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) b.put('mdbeehive', -134 + i * 17, 6 + j * 16, 0);
    b.disc(-86, 112, 36, c.sand); b.disc(-86, 112, 30, c.water); b.disc(-92, 106, 16, c.water2); b.disc(-90, 108, 13, c.water);
    b.ringOf(['shrub', 'mdbush', 'mdmonk'], -86, 112, 40, 12); b.flock(-86, 112, 6, 'mdgoose'); b.keepOut(-86, 112, 31);
    b.put('mdchapel', 110, 14, F); b.put('mdbarn', -34, 118, F, { v: 1 }); b.put('mdbarn', 28, 124, F); b.put('mdwindmill', 0, 68, F); b.put('mdtavern', 146, -152, F); b.put('mdhouse', 152, 40 - 100, F); b.put('mdwindmill', -150, 104, F);
    b.put('mdcottage', -140, 66, F); b.put('mdhouse', -150, -30, F); b.put('mdcottage', -44, -130, F); b.put('mdbarn', 146, -150, F); b.put('mdcottage', 58, 62, F); b.put('mdcottage', -56, 66, F); b.put('mdhouse', 148, -24, F);
    pen(b, 62, -124, 46, 40); b.scatter(['mdsheep'], 62, -124, 14, 5);
    for (const s of [-1, 1]) {
      b.row('flowerbed', [s * 15, -140], [s * 15, -50], 15, 0);
      b.group(s * 34, -54, ['mdmonk', 'mdmonk']); b.scatter(['mdmonk', 'mdbasket', 'mdbarrel'], s * 56, -18, 18, 6); b.put('mdwell', s * 58, 28, F);
      b.scatter(['treepine', 'mdoak'], s * 152, s < 0 ? 140 : -150, 20, 4);
    }
    goods(b, -2, 100, 7); goods(b, 78, 40, 5); b.scatter(['mdpig', 'mdchick', 'mdchick'], -40, 154, 20, 8); b.scatter(['mdhay'], 70, 150, 18, 4);
    specks(b, 168, 160, 34);
  },

  joust(b) {
    const c = MEDIEVAL_COLORS, F = b.south, rng = b.rng;
    b.round(0, 0, 326, 326, 60, c.grass2); b.round(0, 0, 150, 104, 20, c.sand); b.round(0, -96, 200, 44, 16, c.yard);
    for (let i = -140; i <= 140; i += 40) b.rect(i, -2, 20, 300, c.grass4);
    b.round(0, 0, 136, 92, 16, c.sand);
    road(b, [[0, -175], [0, -60]], 18);
    b.put('mdjoust', 0, 0, F);
    // crowd in front of the lists
    for (let i = 0; i < 12; i++) { const x = -66 + i * 12; b.put(b.pick(['mdpeasant', 'mdlady', 'mdpeasant', 'mdknight']), x + b.jit(1), -38 + b.jit(2), b.look('mdpeasant', S)); if (i % 2) b.put(b.pick(FOLK), x + 4, -49, b.look('mdpeasant', S)); }
    // the knights' pavilions behind and beside
    for (const [i, x] of [-132, -100, -68, -36, -4, 28, 60, 92, 124].entries()) {
      b.put('mdtent', x + b.jit(3), 74 + (i % 2) * 8, F, { v: i % 2 }); b.put('mdbanner', x + 13, 58, F);
      b.put(b.pick(['mdshieldrack', 'mdbarrel', 'mdknight', 'mdshieldrack']), x + 14, 92, F);
      if (i % 2 === 0) b.put('mdrider', x + 4, 108, b.look('mdrider', E)); else b.put('mdknight', x - 2, 108, rng() * 6);
    }
    for (const s of [-1, 1]) {
      for (const z of [-30, 4, 38]) { b.put('mdtent', s * 112, z, F, { v: z > 0 ? 1 : 0 }); b.put('mdbanner', s * 66, z, F); b.put('mdknight', s * 130, z + 8, rng() * 6); }
      b.put('mdtavern', s * 132, 132, F); b.put('mdcottage', s * 150, 100, F); b.put('mdchapel', s * 150, -34, F); b.put('mdhouse', s * 148, -100, F); b.put('mdcottage', s * 100, -146, F); b.put('mdhouse', s * 30, 112, F); b.put('mdtower', s * 150, 40, F); b.put('mdmanor', s * 62, 138, F);
      for (const x of [40, 66, 92, 118]) { b.put('mdstall', s * x, -90, F); b.put(b.pick(GOODS), s * x + 12, -86, 0); b.put(b.pick(FOLK), s * x + 2, -76, rng() * 6); b.put('mdbanner', s * x - 12, -108, F); }
      for (const z of [-140, -122]) b.put('mdtarget', s * 136, z, F);
      b.group(s * 98, -132, ['mdknight', 'mdpeasant', 'mdknight']); b.group(s * 44, -122, ['mdlady', 'mdlady']);
      b.scatter(['mdhay', 'mdbarrel', 'mdwagon'], s * 142, -60, 20, 4); b.scatter(['mdcart', 'mdrider'], s * 70, -134, 22, 3); b.scatter(['mdoak', 'treeround', 'shrub'], s * 152, 76, 18, 5);
      goods(b, s * 24, -90, 5); b.scatter(['mdpeasant', 'mdchick'], s * 80, -60, 16, 5);
    }
    b.put('mdguild', 0, 138, F);
    specks(b, 168, 160, 40);
  },

  farm(b) {
    const c = MEDIEVAL_COLORS, F = b.south, rng = b.rng;
    // striped fields
    field(b, -104, -104, 104, 100, c.wheat, c.wheat2, true); field(b, 104, -104, 104, 100, c.soil, c.crop);
    field(b, -104, 106, 104, 96, c.lavender, c.lavender2); field(b, 104, 106, 104, 96, c.wheat, c.wheat2);
    field(b, 0, 132, 80, 56, c.crop, c.soil);
    road(b, [[0, -175], [0, -60], [-6, 30], [0, 96]], 18); road(b, [[-168, -6], [-60, 4], [60, -4], [168, 4]], 14);
    // wheat with sheaves, scarecrows and gleaners
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
      b.put(rng() < 0.65 ? 'mdhay' : b.pick(FOLK), -140 + i * 24 + b.jit(3), -136 + j * 30 + b.jit(3), 0);
      b.put(j % 2 ? 'mdhay' : 'mdbasket', 70 + i * 23 + b.jit(3), 74 + j * 28 + b.jit(3), 0);
    }
    for (let i = 0; i < 6; i++) for (let j = 0; j < 5; j++) if (rng() < 0.85) b.put('mdcabbage', 66 + i * 15, -140 + j * 18, 0);
    for (let i = 0; i < 3; i++) b.put('mdscarecrow', 80 + i * 24, -146 + (i % 2) * 90 + 6, F);
    b.put('mdscarecrow', -104, -92, F); b.put('mdscarecrow', 104, 102, F); b.put('mdscarecrow', 0, 130, F);
    // pens with sheep, cows and pigs
    pen(b, -104, 106, 98, 88); b.scatter(['mdsheep'], -104, 108, 34, 14); b.put('mdbarrel', -130, 84, 0);
    pen(b, -118, 34, 60, 34); b.scatter(['mdpig'], -118, 34, 18, 6);
    pen(b, 118, 34, 60, 34); b.scatter(['mdcow'], 118, 34, 18, 4);
    b.put('mdbarn', -40, -40, F); b.put('mdbarn', 44, -44, F, { v: 1 }); b.put('mdbarn', -48, 78, F, { v: 1 }); b.put('mdwindmill', 52, 44, F); b.put('mdwindmill', -50, 28, F); b.put('mdwindmill', 152, 148, F); b.put('mdmanor', -146, -140, F); b.put('mdchapel', 146, 40 + 110, F); b.put('mdtavern', 140, -82, F); b.put('mdbarn', -140, 158, F);
    homestead(b, -46, -108, F); homestead(b, 40, -112, F); homestead(b, 46, 90, F); homestead(b, -146, -38, F); homestead(b, 146, -34, F);
    b.scatter(['mdhay'], -82, -30, 22, 6); b.scatter(['mdhay', 'mdbarrel'], 90, -24, 20, 6); b.put('mdwagon', -6, -20, b.look('mdwagon', N)); b.put('mdcart', 20, 12, b.look('mdcart', E)); b.put('mdwell', 24, -14, F);
    b.flock(14, 58, 7, 'mdchick'); b.flock(-14, -70, 5, 'mdgoose'); b.flock(-18, 96, 4, 'mdchick'); goods(b, 24, -66, 6); goods(b, -20, -2, 5);
    b.scatter(['mdoak', 'mdbush'], -150, 160, 16, 4); b.scatter(['mdapple', 'mdbeehive'], 150, -160, 16, 4);
    specks(b, 160, 40, 20);
  },

  forest(b) {
    const c = MEDIEVAL_COLORS, F = b.south, rng = b.rng;
    for (const [x, z, a, d] of [[-70, -60, 110, 96], [80, 50, 104, 100], [-80, 90, 90, 76], [90, -90, 84, 74]]) patch(b, x, z, a, d, c.forest2);
    for (let i = 0; i < 16; i++) patch(b, b.jit(145), b.jit(140), 20 + rng() * 22, 14 + rng() * 16, c.forest, b.jit(3));
    b.disc(0, 14, 44, c.grass2); b.disc(0, 14, 24, c.grass4);
    const path = [[0, -175], [-20, -118], [30, -72], [0, -26], [0, 14], [40, 52], [20, 112], [60, 168]];
    road(b, path, 14);
    const line = bend(path, 8);
    b.put('mdstones', 0, 16, F);
    b.put('mdmanor', -112, 140, F); b.put('mdtavern', 128, 48, F); b.put('mdwindmill', 120, -124, F);
    b.put('mdcottage', -34, -104, F); b.put('mdcottage', 118, -2, F); b.put('mdbarn', -30, 140, F); b.put('mdcottage', -128, 30, F);
    for (const q of line) b.keepOut(q[0], q[1], 8);
    b.ringOf(['mdmonk', 'mdpeasant', 'mdlady'], 0, 16, 27, 7);
    // a woodcutter, charcoal burners, a hermit's chapel, hunters
    homestead(b, -104, -96, F); homestead(b, 112, 112, F); b.put('mdtavern', -110, -20, F); b.put('mdbarn', -124, -140, F); b.put('mdchapel', 110, -40, F); homestead(b, -118, 88, F);
    fire(b, 68, -108, 3); fire(b, -64, 44, 3); b.put('mdtent', 92, -112, F, { v: 1 }); b.put('mdtent', -90, 40, F);
    b.pile('mdstump', -60, -108, 3, 3, 9); b.put('mdcart', -66, -76, 0);
    b.scatter(['mdpig'], -30, 96, 26, 6); b.scatter(['mdrider'], 52, -32, 20, 2); b.flock(30, 78, 4, 'mdpig');
    for (let i = 0; i < 10; i++) for (let j = 0; j < 10; j++) {
      const x = -154 + i * 34 + b.jit(11), z = -154 + j * 34 + b.jit(11);
      if (Math.hypot(x, z - 14) < 56) continue;
      b.disc(x + 3, z + 3, 13, c.forest);
      b.put(b.pick(['mdoak', 'mdoak', 'treepine', 'treepine']), x, z, 0);
      if (rng() < 0.6) b.put(b.pick(['mdstump', 'mdbush', 'shrub', 'mdrock', 'mdstump', 'mdbeehive', 'mdstump', 'mdchick']), x + 16 + b.jit(3), z + 9 + b.jit(4), rng() * 6);
    }
    specks(b, 165, 160, 50, c.forest);
  },

  // The mill village on the river. The river itself is laid by planMedieval.
  mills(b, k) {
    const c = MEDIEVAL_COLORS, F = b.south, [px, pz] = k.pond;
    b.round(0, -74, 300, 150, 40, c.grass2); b.round(-4, -64, 220, 22, 10, c.road); road(b, [[0, -175], [0, -64]], 18);
    for (const [x, z] of k.corner ? [[-44, -32], [30, -46]] : [[-58, -18], [58, -18]]) b.put('mdwatermill', x, z, F);
    b.put('mdwindmill', -128, -8, F); b.put('mdwindmill', 134, -24, F);
    b.put('mdtavern', -36, -100, F); b.put('mdchapel', 44, -100, F); b.put('mdforge', 96, -100, F); b.put('mdbarn', -90, -104, F);
    b.put('mdmanor', -134, -66, F); b.put('mdguild', 134, 66 - 150, F); b.put('mdtavern', -136, 84, F); b.put('mdchapel', 128, 140, F);
    for (const x of [-132, -96, 100, 136]) homestead(b, x, -134, F);
    homestead(b, -40, -148, F); homestead(b, 40, -148, F); homestead(b, -76, -44, F); homestead(b, 82, -48, F);
    b.put('mdcottage', -150, 120, F); b.put('mdcottage', 150, 120, F); b.put('mdbarn', -96, 142, F, { v: 1 }); b.put('mdcottage', -40, 134, F); b.put('mdhouse', 36, 134, F); b.put('mdhouse', 100, 142, F);
    garden(b, -66, 104, 56, 28); garden(b, 70, 104, 56, 28);
    orchard(b, 0, 150, 2, 2); pen(b, 142, 60, 40, 44); b.scatter(['mdcow'], 142, 60, 12, 3); b.scatter(['mdsheep'], -140, 60, 20, 6);
    for (const x of [-22, 22]) { b.put('mdstall', x, -40, F); b.put(b.pick(GOODS), x + 14, -40, 0); }
    b.group(0, -82, ['mdpeasant', 'mdlady', 'mdpeasant']); b.group(-50, -76, FOLK); b.group(64, -74, FOLK); b.put('mdwell', 0, -126, F);
    goods(b, -16, -18, 6); goods(b, 24, -16, 6); goods(b, -100, -80, 5); b.flock(-60, -22, 5, 'mdchick'); b.flock(60, -18, 5, 'mdgoose');
    b.scatter(['mdbush', 'mdoak', 'shrub'], -140, 30, 22, 6); b.scatter(['mdbush', 'mdoak', 'mdhay'], 140, 20, 20, 5); b.scatter(['mdrock', 'mdbush'], -10, 100, 14, 4);
    specks(b, 168, 160, 40);
  },
};

// ---- Meadows between the places -------------------------------------------------------
// Small scenes, about 30 to every side: [how often, what stands there]
const WILD = [
  [3, b => { b.put('mdhouse', -17, -8, b.south); b.put('mdcottage', 17, -4, b.south); b.put('mdbarrel', -2, 16, 0); b.scatter(['mdchick', 'mdbasket', 'mdpeasant'], 0, 24, 14, 3); }],
  [5, b => { b.put(b.pick(['mdtavern', 'mdchapel', 'mdmanor']), 0, -6, b.south); b.scatter(['mdbarrel', 'mdpeasant', 'shrub', 'mdlady'], 0, 28, 18, 4); }],
  [3, b => { b.scatter(['mdoak', 'treeround', 'treepine'], 0, 0, 24, 3); b.scatter(['mdbush', 'mdstump', 'shrub', 'mdchick'], 0, 0, 28, 5); }],
  [2.4, b => { homestead(b, 0, -6, b.south); b.put('mdapple', 27, 6, 0); }],
  [2, b => { patch(b, 0, 0, 34, 26, MEDIEVAL_COLORS.wheat, b.jit(3)); b.scatter(['mdhay'], 0, 0, 22, 5); b.scatter(['mdpeasant', 'mdbasket'], 0, 0, 28, 4); }],
  [2, b => { b.scatter(['mdsheep'], 0, 0, 22, 6); b.put('mdpeasant', 26, 6, 1); b.scatter(['shrub', 'mdbush'], 0, 0, 32, 3); }],
  [1.6, b => { b.put('mdrock', 0, 0, b.jit(3)); b.scatter(['mdrock', 'mdbush'], 0, 0, 24, 3); b.scatter(['mdbush', 'mdstump', 'mdpig'], 0, 0, 30, 4); }],
  [1.6, b => { orchard(b, 0, 0, 2, 2); b.scatter(['mdbeehive', 'mdbasket'], 0, 0, 30, 4); }],
  [1.4, b => { fire(b, 0, 0, 3); b.put('mdtent', 2, -22, b.south, { v: b.rng() * 2 | 0 }); b.put('mdwagon', 2, 22, 0); b.scatter(GOODS, -22, 0, 10, 4); }],
  [1.2, b => { b.put('mdwindmill', 0, 0, b.south); b.scatter(['mdbasket', 'mdbarrel', 'mdpeasant', 'mdchick'], 0, 18, 20, 5); }],
  [1.4, b => { garden(b, 0, 0, 42, 28); b.put('mdscarecrow', 26, 0, b.south); b.put('mdbarrel', -27, 4, 0); }],
];
const WILD_SUM = WILD.reduce((a, q) => a + q[0], 0);

// ---- The plan -----------------------------------------------------------------------------
function planMedieval(rng) {
  rng = rng || Math.random;
  const P = makePlan(rng, { world: MD_WORLD, sizes: MEDIEVAL_SIZES, halfWidth: MEDIEVAL_HALF_WIDTH, trunk: MEDIEVAL_TRUNKS, vehicles: MEDIEVAL_VEHICLES });
  const c = MEDIEVAL_COLORS, { pick, jit, shuffle } = P, B = MD_MID, all = P.zone('meadow', 0, 0);
  const builder = (name, x, z, ry, flip) => { const b = P.zone(name, x, z, { ry, flip }); b.P = P; b.south = flip < 0 ? ry : -ry; return b; };

  // Who goes where, round the ring: the castle anywhere, the siege camp beside it
  const first = rng() * 8 | 0, beside1 = (first + (rng() < 0.5 ? 1 : 7)) % 8;
  const order = [];
  order[first] = 'castle'; order[beside1] = 'siege';
  const rest = shuffle(['cathedral', 'abbey', 'joust', 'farm', 'forest', 'mills']);
  for (let i = 0; i < 8; i++) if (!order[i]) order[i] = rest.pop();
  const places = order.map((name, slot) => {       // even slots are sides (0 south, then east), odd ones corners
    const i = slot >> 1, quarter = i * PI / 2, flip = rng() < 0.5 ? -1 : 1;
    if (slot % 2 === 0) return { name, b: builder(name, [0, 1, 0, -1][i] * B, [1, 0, -1, 0][i] * B, quarter, flip) };
    return { name, corner: true, b: builder(name, (i < 2 ? 1 : -1) * B, (i === 0 || i === 3 ? 1 : -1) * B, quarter + (flip < 0 ? PI / 2 : 0), flip) };
  });
  const town = builder('town', 0, 0, 0, rng() < 0.5 ? -1 : 1);
  town.south = 0;

  // ---- The roads, before anything stands in their way
  const ring = P.addLoop(squarePts(0, 0, MD_RING), 60, 5.8);
  const far = [0, 1, 2, 3].map(() => jit(5));
  const kingPts = [[-MD_ROAD, -MD_ROAD], [far[0], -MD_ROAD + far[0]], [MD_ROAD, -MD_ROAD], [MD_ROAD + far[1], far[1]],
    [MD_ROAD, MD_ROAD], [far[2], MD_ROAD + far[2]], [-MD_ROAD, MD_ROAD], [-MD_ROAD + far[3], far[3]]];
  const king = P.addLoop(kingPts, 110, 6), edge = P.addLoop(squarePts(0, 0, MD_WORLD - 20), 120, 3);

  // ---- The river, through the mill village and out again
  const mills = places.find(q => q.name === 'mills'), pond = mills.corner ? [6, 6] : [0, 26];
  const bed = !mills.corner ? [[-190, 330], [-176, 210], [-140 + jit(12), 90], [-70, 34], pond, [70, 34], [140 + jit(12), 70], [174, 190], [188, 330]]
    : [[330, -120], [214, -92], [150, -64 + jit(10)], [92, -34 + jit(12)], [50, 10], pond, [-4, 54], [-38 + jit(12), 96], [-56 + jit(10), 150], [-84, 214], [-120, 330]];
  const river = bend(bed, 8).map(q => mills.b.at(q[0], q[1]));
  for (const q of sampleLine(river, 8)) P.keepOut(q[0], q[1], 13);

  // ---- Where everybody starts
  const playerSpawn = [0, 0], gaps = [];
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const t = i * PI / 2, a = s * 214, d = 390 + jit(70); gaps.push([Math.round(a * Math.cos(t) + d * Math.sin(t)), Math.round(-a * Math.sin(t) + d * Math.cos(t))]); }
  const botSpawns = shuffle(gaps).filter(q => river.every(w => Math.hypot(w[0] - q[0], w[1] - q[1]) > 28)).slice(0, 7);
  P.keepOut(0, 0, 13); for (const [x, z] of botSpawns) P.keepOut(x, z, 12);

  // ---- What moves on the roads
  const along = (loop, i, n, off) => (off + (i + jit(0.15)) * P.loopLength(loop) / n + P.loopLength(loop)) % P.loopLength(loop);
  const ringAt = rng() * 1800, kingAt = rng() * 4000;
  for (let i = 0; i < 8; i++) P.mover({ name: i % 3 === 2 ? 'mdwagon' : 'mdcart', loop: ring, s: along(ring, i, 8, ringAt), speed: 17, v: i % 2 });
  for (let i = 0; i < 9; i++) P.mover({ name: i % 2 ? 'mdwagon' : 'mdcart', loop: king, s: along(king, i, 9, kingAt), speed: 20, v: i % 2 });
  const kl = P.loopLength(king), herd = (kingAt + kl / 18) % kl;
  for (let i = 0; i < 6; i++) P.mover({ name: 'mdsheep', loop: king, s: (herd + i * 8.4) % kl, speed: 20, walk: true });
  const el = P.loopLength(edge), flock = rng() * el;
  for (let t = 0; t < 3; t++) for (let i = 0; i < 4; i++) P.mover({ name: 'mdgoose', loop: edge, s: (flock + t * el / 3 + i * 6) % el, speed: 7, walk: true });

  // ---- The ground, far to near
  paintMeadow(P, all, rng);
  const roadLine = i => sampleLoop(P.loops[i], 9);
  const bridge = (l, wide) => {                  // planks where a road meets the water
    const runs = [[]];
    for (const q of l) if (river.some(w => Math.hypot(w[0] - q[0], w[1] - q[1]) < 22)) runs[runs.length - 1].push(q); else if (runs[runs.length - 1].length) runs.push([]);
    for (const run of runs) if (run.length > 1) { all.line(run, wide + 5, c.woodDark); all.line(run, wide, c.wood); all.line(run, wide - 2, c.woodDark, { dash: [1.2, 4] }); }
  };
  road(all, roadLine(king), 18, true);
  road(all, roadLine(ring), 18, true);
  for (let i = 0; i < 4; i++) { const s = [0, 1, 0, -1][i], k = [1, 0, -1, 0][i]; road(all, [[s * 214, k * 214], [s * 250, k * 250]], 22); }

  // ---- The places, the town, and the meadows between them
  for (const q of places) PLACES[q.name](q.b, { pond, corner: q.corner });
  // a few more roofs and wagons wherever a place still has room
  for (const q of places) q.b.scatter(['mdcottage', 'mdwagon', 'mdwagon'], 0, 0, 160, 2);
  PLACES.town(town);
  paintRiver(all, river, mills.b, pond);
  bridge(sampleLoop(P.loops[king], 6), 22);
  // inns, mills and houses beside the ways that lead out between the places
  for (let i = 0; i < 4; i++) for (const side of [-1, 1]) {
    const b = builder('wayside', 0, 0, i * PI / 2, 1), f = -i * PI / 2, x = side * 210;
    const big = shuffle(['mdwindmill', 'mdtavern', 'mdchapel', 'mdmanor', 'mdguild']);
    b.put(big[0], x, 278 + jit(5), f); b.put(big[1], x, 545 + jit(8), f);
    for (const z of [322, 455, 490]) b.put(rng() < 0.5 ? 'mdhouse' : 'mdcottage', x + jit(6), z + jit(5), f);
    b.put('mdtower', x, 350 + jit(4), f, { v: rng() * 2 | 0 });
    b.put('mdbarn', x - side * 2, 580, f);
    for (const z of [300, 515]) b.put(pick(['mdbarrel', 'mdbasket', 'mdstump', 'mdpeasant', 'shrub', 'mdbush']), x + side * 20 + jit(5), z + jit(6), rng() * 6);
  }
  const wild = [];
  for (const [x, z] of P.scan(0, 0, MD_WORLD - 40, 56)) {
    if (P.items.length + P.movers.length > 1420) break;
    if (Math.max(Math.abs(x), Math.abs(z)) < 265 || wild.some(q => Math.hypot(q[0] - x, q[1] - z) < 50) || P.items.some(o => Math.hypot(o.x - x, o.z - z) < MEDIEVAL_SIZES[o.name][0] + 18)) continue;
    let t = rng() * WILD_SUM, i = 0;
    while (t > WILD[i][0]) t -= WILD[i++][0];
    wild.push([x, z]); WILD[i][1](builder('wild', x, z, 0, rng() < 0.5 ? -1 : 1));
  }
  // the meadow's edge beyond the king's road: hay, flocks and stones, so that nobody starves out there
  for (let i = 0; i < 4; i++) {
    const b = builder('verge', 0, 0, i * PI / 2, 1);
    for (let x = -600; x < 590; x += 112) b.scatter(pick([['mdsheep'], ['mdstump'], ['mdbarrel'], ['mdpig']]), x + jit(30), 642, 16, 1);
  }
  const small = ['mdbarrel', 'mdstump', 'mdchick', 'mdgoose', 'mdbasket', 'mdsheep', 'mdcabbage', 'mdbeehive'];
  P.fairStarts(botSpawns.concat([playerSpawn]), small);
  P.fillCells(small);

  paintYards(P, all, rng);

  const zones = [{ zone: 'town', x: 0, z: 0 }].concat(places.map(q => ({ zone: q.name, x: q.b.at(0, 0)[0], z: q.b.at(0, 0)[1] })));
  return P.finish({ playerSpawn, botSpawns, zones });
}

/** Points along an open line, about `gap` apart or closer. */
function sampleLine(l, gap) {
  const out = [l[0]];
  for (let i = 1; i < l.length; i++) {
    const a = l[i - 1], b = l[i], n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / gap));
    for (let j = 1; j <= n; j++) out.push([a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n]);
  }
  return out;
}

/** Paths, flagstones and crates' worth of colour round every house outside the walls. */
function paintYards(P, b, rng) {
  const c = MEDIEVAL_COLORS;
  for (const o of P.items) {
    const r = MEDIEVAL_SIZES[o.name][0];
    if (r < 13 || r > 35 || /mdwall|mdgatehouse|mdtower|mdstones|mdwatermill|mdtrebuchet|mdcatapult/.test(o.name) || Math.max(Math.abs(o.x), Math.abs(o.z)) < 260) continue;
    const x = o.x, z = o.z;
    b.round(x, z + r * 0.75, r * 1.5, r * 0.7, 6, c.yard);
    b.rect(x - r * 0.1, z + r * 1.25, 7, r * 0.6, c.road);
    for (let i = 0; i < 7; i++) b.rect(x + P.jit(r * 1.1), z + r * 0.9 + P.jit(r * 0.5), 3.4, 2.6, i % 3 ? c.cobble2 : pickFlower(rng), rng() * 3);
  }
}

/** Grass in several greens with flowers, out past the edge. */
function paintMeadow(P, b, rng) {
  const c = MEDIEVAL_COLORS, R = MD_WORLD + MEDIEVAL_PAD, jit = P.jit;
  b.rect(0, 0, 2 * R + 400, 2 * R + 400, c.grass);
  for (const [x, z] of P.scan(0, 0, R, 190)) patch(b, x, z, 70 + rng() * 60, 44 + rng() * 40, rng() < 0.5 ? c.grass2 : c.grass3, jit(3));
  for (const [x, z] of P.scan(0, 0, R, 210)) patch(b, x, z, 36 + rng() * 30, 22 + rng() * 22, rng() < 0.5 ? c.grass4 : c.grass, jit(3));
  for (const [x, z] of P.scan(0, 0, R, 118)) {           // a patchwork of fields beyond the king's road, strips elsewhere
    const out = Math.max(Math.abs(x), Math.abs(z)) > MD_ROAD + 50;
    if (rng() < (out ? 0.15 : 0.72)) continue;
    const [c1, c2] = [[c.wheat, c.wheat2], [c.soil, c.soil2], [c.grass4, c.grass2], [c.crop, c.grass3], [c.lavender, c.lavender2]][rng() * (out ? 5 : 4) | 0];
    const w = out ? 78 + rng() * 22 : 46 + rng() * 20, d = out ? 70 + rng() * 26 : 30 + rng() * 14;
    b.round(x, z, w + 8, d + 8, 7, c.bank); b.stripes(x, z, w, d, 7, c1, c2, rng() < 0.5);
  }
  for (const [x, z] of P.scan(0, 0, R, 62)) {            // tufts and flower drifts
    if (rng() < 0.5) for (const a of [-0.5, 0, 0.5]) b.poly([[x - 0.7, z], [x + 0.7, z], [x + a * 8, z - 6 + Math.abs(a) * 2]], c.bank);
    else { const col = pickFlower(rng); for (let i = 0; i < 4; i++) b.rect(x + jit(10), z + jit(8), 2.4, 2.4, col, 0.78); }
  }
}
const pickFlower = rng => FLOWERS[rng() * FLOWERS.length | 0];

function paintRiver(all, river, b, pond) {
  const c = MEDIEVAL_COLORS, [x, z] = pond;
  all.line(river, 42, c.bank); patch(b, x, z, 56, 40, c.bank);
  all.line(river, 30, c.sand); patch(b, x, z, 46, 32, c.sand);
  all.line(river, 22, c.water); patch(b, x, z, 38, 25, c.water);
  all.line(beside(river, 4), 1.6, c.water2, { dash: [13, 17] }); all.line(beside(river, -5), 1.3, c.water2, { dash: [8, 25] });
}

return { planMedieval, MEDIEVAL_SIZES, MEDIEVAL_HALF_WIDTH, MEDIEVAL_COLORS, MEDIEVAL_PAD };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = { planMedieval, MEDIEVAL_SIZES, MEDIEVAL_HALF_WIDTH };
