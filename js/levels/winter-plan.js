// The winter layout as plain data (no THREE, no DOM), so Node can check it.
// planWinter(rng) rolls one snow town: what stands where, what walks, skates and
// drives, and what is painted on the ground. js/levels/winter.js makes it a level.
//
// From the middle outwards: the market square with the great tree; the ring road
// round it; eight places in a 3x3 pattern (rink, ski slope, pine forest, ice
// park, sledding hill, old town, winter fair, frozen lake); the long road that
// passes them all; woods and farmsteads. Each place is drawn by a function in
// PLACES in its own coordinates: middle at 0,0, about 165 to every side, z
// running away from the square. In a corner place the far corner (x and z both
// big) is cut off by the long road. The tools are in js/levels/plan-tools.js:
// they refuse a spot that is taken.
if (typeof module !== 'undefined' && module.exports) Object.assign(globalThis, require('./plan-tools.js'));

const { planWinter, WINTER_SIZES, WINTER_HALF_WIDTH, WINTER_TRUNK, WINTER_COLORS, WINTER_PAD } = (function () {

// name: [radius, height]. The builders in js/items/winter.js and winter-big.js keep to the same list.
const SIZES = {
  wisnowball: [1.7, 2.4], wigift: [2, 3.6], wicane: [1.5, 9], wipenguin: [1.7, 4.6], wicandle: [1.6, 6], wilantern: [2, 18],
  wibarrel: [2.4, 5.4], wisled: [3.4, 4], wilogs: [3.6, 4], wisnowman: [3.4, 9.5], wikid: [2.5, 7.5], wiwalker: [3, 10],
  wiskater: [3, 10], wihusky: [3, 5], wifox: [2.9, 4.6], wiskis: [2.2, 12],
  wifirepit: [5, 5.5], wibench: [5.5, 5.4], wipinesmall: [5, 17], wipine: [7.6, 33], wireindeer: [5.6, 12], wisnowmobile: [5.5, 7],
  wiicesculpt: [6, 21], wihedge: [8, 6.4], wifort: [8, 7], wisleigh: [8, 9], wistall: [8.6, 15], wiigloo: [9.6, 9], wicar: [9.8, 9.5],
  wibirch: [10, 30], wihut: [11, 17], wilift: [11, 44], wiplough: [13, 14], wibus: [17, 15], wicabin: [14, 25], wishop: [14, 25],
  witownhouse: [12, 39], wichalet: [16, 31], wicarousel: [16, 26],
  wibakery: [21, 36], wiclocktower: [20.5, 80], witoyshop: [24, 45], wichurch: [24, 60], wihotel: [27, 80], wigingerbread: [22, 37], wiskijump: [30, 56],
  wilodge: [46, 54], witree: [36, 104], wiicepalace: [48, 82], wirink: [50, 14],
};
// Long thin things: half their width, long side along their own x
const HALF_WIDTH = {
  wisled: 1.7, wihusky: 1.4, wifox: 1.4, wibench: 2.5, wireindeer: 2.4, wisnowmobile: 2.4, wihedge: 2.5, wisleigh: 3.4,
  wicar: 4.8, wiplough: 6.4, wibus: 6, wiskijump: 11,
};
// The rink's floor is open ice: skaters' paths cross it, only its middle bars them
const TRUNK = { wirink: 1 };
// People, animals and everything that slides or drives look along +x
const VEHICLES = new Set(['wiwalker', 'wikid', 'wiskater', 'wipenguin', 'wihusky', 'wifox', 'wireindeer', 'wisnowmobile', 'wisled',
  'wisleigh', 'wicar', 'wiplough', 'wibus']);

const WORLD = 670, EDGE = 648, LONG = 566, RING = 205, MID = 386;   // half-widths: map, woods path, long road, ring road; middle of a place
const PAD = 130;
const C = {
  snow: 0xc6d8f0, lit: 0xd7e5f7, bright: 0xeaf3ff, shade: 0xb0c8ea, deep: 0x98b5e0, track: 0x86a6d8,
  pack: 0xcfc3bd, packD: 0xb3a59f, plow: 0x66738c, road: 0x55607a, line: 0xf2c14e, bank: 0xf6faff,
  stone: 0xc98c74, stoneD: 0xb27663, stoneL: 0xe0ac8e, wood: 0xb98458, woodD: 0x8f5f3c,
  ice: 0x8fd0f0, iceL: 0xbfe6f8, iceD: 0x5faedd, water: 0x2f78b8,
  glow: 0xe6ddd8, glowIn: 0xf7dfa8, red: 0xc94444, green: 0x2f8560, greenD: 0x1f664a, gold: 0xeab23c, pink: 0xe58aa6, violet: 0x9b86cf, violetL: 0xc5bbea,
};

const { N, E, S, W } = FACE, PI = Math.PI, HP = Math.PI / 2;
const FOLK = ['wiwalker', 'wiwalker', 'wiwalker', 'wikid'];
const LITTLE = ['wisnowball', 'wigift', 'wicane', 'wicandle', 'wibarrel', 'wisled', 'wilogs', 'wisnowman'];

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
/** The same line with fewer points: none where it runs straight, one every few degrees in a bend. */
function thin(l) {
  const n = l.length, out = [], dir = i => Math.atan2(l[(i + 1) % n][1] - l[i][1], l[(i + 1) % n][0] - l[i][0]);
  let last = dir(n - 1);
  for (let i = 0; i < n; i++) { const a = dir(i), d = Math.abs(Math.atan2(Math.sin(a - last), Math.cos(a - last))); if (d > 0.13 || (d > 0.02 && Math.abs(dir((i + 1) % n) - a) < 1e-6)) { out.push(l[i]); last = a; } }
  return out;
}
/** The line q to the side of another. */
function beside(l, q, closed) {
  const n = l.length;
  return l.map((p, i) => {
    const a = l[closed ? (i + n - 1) % n : Math.max(0, i - 1)], d = l[closed ? (i + 1) % n : Math.min(n - 1, i + 1)], h = Math.hypot(d[0] - a[0], d[1] - a[1]) || 1;
    return [p[0] - (d[1] - a[1]) / h * q, p[1] + (d[0] - a[0]) / h * q];
  });
}
/** Ploughed road: banks of snow, dark tarmac and a broken yellow line. */
function road(b, l, wide) {
  b.line(l, wide + 13, C.deep, { closed: true }); b.line(l, wide + 9, C.bank, { closed: true });
  b.line(l, wide + 2, C.plow, { closed: true }); b.line(l, wide - 4, C.road, { closed: true });
  b.line(l, 1.6, C.line, { closed: true, dash: [9, 11] });
}
/** A path of packed snow. */
function path(b, pts, wide) {
  const l = bend(pts, 5);
  b.line(l, wide + 5, C.shade); b.line(l, wide, C.pack);
  for (const q of [-wide * 0.2, wide * 0.2]) b.line(beside(l, q), 1.1, C.packD, { dash: [4, 5] });
}
/** A pair of ski or sled tracks. */
function tracks(b, pts, gap) {
  const l = bend(pts, 7);
  for (const q of [-(gap || 3), gap || 3]) b.line(beside(l, q), 1.2, C.track);
}
/** Warm light spilling on the snow from a lamp, a door or a window. */
function glow(b, x, z, r) { b.disc(x, z, r, C.glow); b.disc(x, z, r * 0.52, C.glowIn); }
/** A trail of footprints. */
function steps(b, x, z, a, n) {
  for (let i = 0; i < n; i++) {
    const s = i % 2 ? 1.6 : -1.6;
    b.rect(x + Math.cos(a) * i * 5 - Math.sin(a) * s, z + Math.sin(a) * i * 5 + Math.cos(a) * s, 2.2, 1.4, C.track, -a);
  }
}
/** Sprigs of holly, drifts and footprints, so that no snow lies flat and empty. */
function specks(b, rx, rz, n) {
  for (let i = 0; i < n; i++) {
    const t = b.rng() * 6.28, q = Math.sqrt(b.rng()), x = Math.cos(t) * rx * q, z = Math.sin(t) * rz * q;
    if (i % 9 === 0) steps(b, x, z, b.rng() * 6.28, 5);
    else if (i % 9 === 1) { for (const [u, v] of [[-2, 0], [2, 0.6], [0, -1.8]]) b.disc(x + u, z + v, 1.7, C.greenD); b.disc(x, z, 1, C.red); b.disc(x + 1.5, z + 1.3, 0.8, C.red); }
    else if (i % 3 === 0) { patch(b, x, z + 1.5, 8 + b.rng() * 7, 3.5 + b.rng() * 2.5, C.deep); patch(b, x - 1, z - 0.5, 7 + b.rng() * 6, 3 + b.rng() * 2, C.bright); }
    else b.rect(x, z, 1.2 + b.rng() * 2, 1 + b.rng() * 1.2, i % 2 ? C.bright : C.deep, b.rng() * 3);
  }
}
/** A ring of alternating red and green wedges. */
function garland(b, x, z, r0, r1, n) {
  for (let i = 0; i < n; i++) b.ring(x, z, r0, r1, i % 2 ? C.green : C.red, { from: i / n * 2 * PI, to: (i + 1) / n * 2 * PI });
}

// ---- Things that belong together ------------------------------------------------------
/** A lantern in its pool of light. */
function lamp(b, x, z) { glow(b, x, z, 8); b.put('wilantern', x, z, 0); }
/** A fire with people and benches round it. */
function fire(b, x, z, n) {
  b.disc(x, z, 16, C.pack); glow(b, x, z, 12);
  b.put('wifirepit', x, z, b.jit(3));
  for (let i = 0; i < n; i++) { const t = (i + b.rng() * 0.4) / n * 6.28 + 1; b.put(b.pick(FOLK), x + Math.sin(t) * 10.5, z + Math.cos(t) * 10.5, b.look('wiwalker', t + PI)); }
  b.put('wibench', x, z + 19, N); b.put('wilogs', x + 16, z - 8, 0.6); b.put(b.pick(['wigift', 'wibarrel', 'wisnowball']), x - 15, z - 7, 0);
}
/** Small loose things heaped beside something. */
function goods(b, x, z, n, names) { b.scatter(names || ['wigift', 'wigift', 'wibarrel', 'wicane', 'wisnowball'], x, z, 5 + n * 1.2, Math.ceil(n * 0.3)); }
/** A cabin, chalet or house with its yard. f: which way its front looks on this place. */
function home(b, name, x, z, f) {
  const r = SIZES[name][0];
  if (!b.put(name, x, z, f)) return;
  const at = (u, v) => [x + u * Math.cos(f) + v * Math.sin(f), z - u * Math.sin(f) + v * Math.cos(f)];
  const [dx, dz] = at(-3, r + 3);
  glow(b, dx, dz, 7);
  const [px, pz] = at(0, r + 12);
  steps(b, dx, dz, Math.atan2(pz - dz, px - dx), 4);
  const things = b.shuffle(['wisnowman', 'wilogs', 'wisled', 'wiskis', 'wibarrel', 'wigift', 'wilantern', 'wicandle']);
  [[r + 5, 5]].forEach(([u, v], i) => { const [a, c] = at(u, v); b.put(things[i], a, c, f + b.jit(0.3)); });
}
/** A row of buildings shoulder to shoulder, fronts south on the map, with lamps and gifts between. */
function terrace(b, names, x, z, width, f) {
  const sum = names.reduce((a, n) => a + 2 * SIZES[n][0], 0), gap = Math.max(0.8, (width - sum) / (names.length - 1));
  let u = x - width / 2;
  for (const n of names) {
    const r = SIZES[n][0];
    if (b.put(n, u + r, z, f)) glow(b, u + r, z + (r + 2) * Math.cos(f), 6.5);
    b.put(b.pick(['wibarrel', 'wigift', 'wicane', 'wilantern', 'wisnowman']), u + 2 * r + gap / 2, z + Math.cos(f) * (r - 2), f);
    u += 2 * r + gap;
  }
}
/** A stall with buyers in front of it. */
function stall(b, x, z) {
  b.put('wistall', x, z, b.south); glow(b, x, z + 10, 7.5);
  b.put(b.pick(FOLK), x + b.jit(5), z + 13, b.look('wiwalker', N));
  }
/** A clump of trees. */
function grove(b, x, z, r, n) { patch(b, x + 4, z + 5, r + 9, r + 5, C.shade); patch(b, x, z, r + 2, r, C.lit); b.scatter(['wipine', 'wipine', 'wipinesmall'], x, z, r, n); }
/** More houses, trees and huts wherever there is still room for them. Not in the
 *  far corner, which the long road may cut off. */
function infill(b, names, n, not) {
  let put = 0;
  for (let i = 0; i < n * 14 && put < n; i++) {
    const x = b.jit(150), z = b.jit(150), name = b.pick(names);
    if (x + z < 200 && !(not && not(x, z)) && b.put(name, x, z, b.south)) { put++; glow(b, x, z + SIZES[name][0] * 0.9 * Math.cos(b.south), 6); }
  }
}
/** Dogs or reindeer in front of a sleigh, going round together. */
function team(P, loop, s, speed, beast, n, t) {
  const len = P.loopLength(loop), r = SIZES[beast][0];
  for (let i = 0; i < n; i++) P.mover({ name: beast, loop, s: ((s - i * (2 * r + 0.6)) % len + len) % len, speed, train: t, engine: i === 0 });
  P.mover({ name: 'wisleigh', loop, s: ((s - (n - 1) * (2 * r + 0.6) - r - SIZES.wisleigh[0] - 0.6) % len + len) % len, speed, train: t });
}
function walkers(b, loop, n, names, speed) {
  const len = b.P.loopLength(loop), s = b.rng() * len;
  for (let i = 0; i < n; i++) b.P.mover({ name: b.pick(names), loop, s: (s + (i + b.rng() * 0.6) * len / n) % len, speed, walk: true });
}

// ---- The places ------------------------------------------------------------------------
// b.south: the front that looks south on the map, where the camera is
const PLACES = {
  square(b) {
    const F = b.south, tx = 0, tz = -14;
    // paving swept clear of snow, warm stone against the blue
    b.round(0, 0, 348, 348, 70, C.deep); b.round(0, 0, 336, 336, 66, C.bank); b.round(0, 0, 310, 310, 56, C.stone);
    b.tiles(0, 0, 250, 250, 25, C.stone, C.stoneD);
    for (const s of [-1, 1]) { b.rect(s * 92, 0, 3, 250, C.stoneL); b.rect(0, s * 92, 250, 3, C.stoneL); }
    b.disc(tx, tz, 68, C.stoneL); b.disc(tx, tz, 62, C.bank); garland(b, tx, tz, 47, 57, 24); b.ring(tx, tz, 57, 59, C.gold); b.disc(tx, tz, 45, C.glow); b.disc(tx, tz, 39, C.glowIn);
    b.rect(0, 100, 20, 100, C.red); for (const s of [-1, 1]) { b.rect(s * 11.5, 100, 3, 100, C.gold); }
    const inner = b.loop(squarePts(tx, tz, 74), 74, 2.6), outer = b.loop([[-100, -96], [100, -96], [100, 96], [-100, 96]], 34, 2.6);
    walkers(b, inner, 4, FOLK, 7); walkers(b, outer, 4, FOLK, -8);

    b.put('witree', tx, tz, F);
    b.ringOf(['wigift', 'wicane'], tx, tz, 41, 12);
    b.ringOf(['wicandle', 'wikid', 'wigift', 'wiwalker'], tx, tz, 52, 9);
    b.ringOf(['wilantern'], tx, tz, 64, 10);
    // market stalls in rows to the west and east of the tree
    for (const s of [-1, 1]) for (const z of [-62, -14, 34]) stall(b, s * 122, z + b.jit(3));
    for (const s of [-1, 1]) for (const z of [-42, 12, 58]) stall(b, s * 84 + s * (z === 58 ? 24 : 0), z);
    // the north side: clock tower, bakery and toy shop
    const big = b.shuffle(['wibakery', 'witoyshop']);
    b.put('wiclocktower', 0, -132, F); b.put(big[0], -62, -126, F); b.put(big[1], 64, -126, F);
    for (const s of [-1, 1]) { b.put(b.pick(['wichalet', 'wicabin']), s * 118, -124, F); b.put('witownhouse', s * 150, -96, F); }
    // the south side: a carousel in one corner, gingerbread in the other
    const corner = b.shuffle([-1, 1]);
    b.put('wicarousel', corner[0] * 112, 112, F); b.put('wigingerbread', corner[1] * 116, 110, F);
    for (const s of [-1, 1]) { b.put('wishop', s * 60, 134, F); b.put('witownhouse', s * 32, 139, F); b.put('witownhouse', s * 152, 70, F); b.put('wishop', s * 154, -54, F); b.put('witownhouse', s * 156, 22, F); }
    for (const s of [-1, 1]) { fire(b, s * 46, 98, 3); for (const z of [62, 88, 114]) lamp(b, s * 22, z); b.row('wihedge', [s * 70, 160], [s * 140, 160], 17, 0); }
    // round the player's feet, and down the carpet for a narrow screen
    b.each('wisnowball', [[6, 82], [-6, 106], [-15, 128], [15, 70]]); b.each('wigift', [[-6, 83], [6, 103], [15, 118], [-15, 76], [-5, 137]]);
    b.each('wicane', [[-15, 90], [15, 88], [-15, 109], [15, 106], [-15, 66]]); b.each('wicandle', [[-6, 68], [6, 134], [15, 132]]); b.each('wipenguin', [[5, 69], [-6, 118], [6, 117]]);
    b.each('wisnowball', [[-7, 74], [8, 110]]); b.each('wigift', [[7, 77], [-8, 108], [7, 124]]); b.each('wicandle', [[-9, 120], [9, 60]]); b.each('wipenguin', [[-3, 130], [3, 44]]);
    b.flock(24, 62, 4, 'wipenguin'); b.each('wisnowball', [[-20, 64], [-25, 82], [17, 84]]); b.each('wigift', [[-14, 58], [14, 56], [-30, 72], [30, 80]]);
    b.group(-36, 56, FOLK); b.group(44, 74, ['wikid', 'wikid', 'wiwalker']); b.each('wisnowman', [[-66, 78], [70, 100]]); b.each('wisled', [[-16, 96], [34, 48]], 0.4);
    b.group(-66, 42, ['wiwalker', 'wikid']); b.group(62, -48, FOLK); b.group(-58, -66, ['wiwalker', 'wiwalker']); b.put('wisleigh', -98, 80, 0.2); b.put('wireindeer', -84, 82, 0.2); b.put('wireindeer', -72, 80, 0.2);
  },

  rink(b) {
    const F = b.south;
    b.round(0, 0, 324, 300, 70, C.lit); b.disc(0, 0, 70, C.pack); b.disc(0, 0, 61, C.bank); garland(b, 0, 0, 51, 55, 36);
    b.disc(0, 0, 40, C.iceL); b.disc(0, 0, 33, C.ice);
    path(b, [[-170, 0], [-110, 14], [-60, 8]], 16); path(b, [[60, 4], [110, -12], [170, 0]], 16);
    specks(b, 160, 150, 15);
    b.ringWalk(0, 0, 26, 7, ['wiskater'], 13); b.ringWalk(0, 0, 14, 4, ['wiskater'], -10);
    b.put('wirink', 0, 0, F);
    for (let i = 0; i < 12; i++) { const t = (i + 0.5) / 12 * 6.28; lamp(b, Math.sin(t) * 60, Math.cos(t) * 60); if (i % 2) b.put(b.pick(['wikid', 'wiwalker', 'wisnowman', 'wibench', 'wiskis']), Math.sin(t + 0.26) * 60, Math.cos(t + 0.26) * 60, b.look('wiwalker', t + PI)); }
    b.put('wibakery', -108, -98, F); b.put('wihotel', 112, -96, F); b.put('wichalet', -126, 58, F); b.put('wichalet', 130, 60, F);
    for (const x of [-44, -14, 16, 46]) stall(b, x, -92 + b.jit(3));
    b.put('wihut', -88, 106, F); b.put('wihut', 92, 108, F); b.put('wishop', -50, 128, F); b.put('wishop', 52, 132, F); b.put('witownhouse', -138, -32, F); b.put('witownhouse', 140, -34, F);
    b.put('witownhouse', -46, -138, F); b.put('wishop', 2, -140, F); b.put('witownhouse', 48, -140, F);
    b.each('wicar', [[-130, 122], [128, 124]], 0); b.put('wibus', 0, 150, 0);
    infill(b, GRAND, 7, (x, z) => Math.hypot(x, z) < 82); infill(b, HOUSES, 18, (x, z) => Math.hypot(x, z) < 82);
    infill(b, PINES, 3, (x, z) => Math.hypot(x, z) < 82);
    fire(b, -92, -34, 4); fire(b, 94, -30, 4); fire(b, -92, 42, 3); fire(b, 92, 46, 3);
    b.group(-12, 72, ['wikid', 'wikid', 'wiwalker']); b.group(22, 86, FOLK); b.group(-40, 84, ['wikid', 'wiwalker']); b.group(74, -62, FOLK);
    grove(b, -150, 106, 20, 6); grove(b, 152, -126, 20, 6); grove(b, -154, -136, 18, 5); grove(b, 152, 120, 18, 4);
    goods(b, -70, 88, 4, ['wiskis', 'wigift', 'wibarrel', 'wisled']); goods(b, 62, 96, 4, ['wiskis', 'wisnowman', 'wibarrel', 'wisled']);
  },

  ski(b) {
    const F = b.south, rng = b.rng;
    // the piste, falling away from the lodge
    b.poly([[-34, -52], [34, -52], [88, 30], [104, 165], [-104, 165], [-88, 30]], C.bright);
    for (const s of [-1, 1]) { b.line(bend([[s * 36, -52], [s * 90, 30], [s * 106, 165]], 6), 7, C.shade); }
    for (let i = 0; i < 9; i++) { const x = -70 + i * 17 + b.jit(6); tracks(b, [[x * 0.35, -40], [x * 0.7 + b.jit(22), 20], [x + b.jit(26), 80], [x + b.jit(20), 158]], 2.4); }
    b.round(0, -88, 132, 108, 30, C.pack); glow(b, 0, -46, 22);
    specks(b, 165, 155, 16);
    const run = b.loop([[-30, -6], [30, -6], [46, 148], [-46, 148]], 30, 3.2), lap = b.P.loopLength(run);
    for (let i = 0; i < 4; i++) b.P.mover({ name: 'wisled', loop: run, s: (i + rng() * 0.5) * lap / 4, speed: 30, walk: true, headX: true });
    b.put('wilodge', 0, -92, F);
    for (const x of [-72, 72]) { b.line([[x, -44], [x, 150]], 1.4, C.plow); for (const z of [-34, 14, 62, 110]) b.put('wilift', x, z, F); }
    // slalom gates of candy canes
    for (let i = 0; i < 9; i++) { const z = 4 + i * 17, x = (i % 2 ? 1 : -1) * 14; b.put('wicane', x - 8, z, 0); b.put('wicane', x + 8, z, 0); }
    b.put('wiskijump', -126, 60, F); b.put('wihotel', 122, -96, F); b.put('wichalet', -112, -104, F); b.put('wichalet', 128, 8, F); b.put('wicabin', -130, -52, F); b.put('wicabin', 132, -44, F);
    b.put('wihut', -96, 120, F); b.put('wihut', 78, 138, F); b.put('wihut', 102, 60, F); b.put('wihut', -100, -14, F); b.put('wishop', -138, 20, F);
    infill(b, GRAND, 7, x => Math.abs(x) < 112); infill(b, HOUSES, 16, x => Math.abs(x) < 112);
    infill(b, PINES, 3, x => Math.abs(x) < 112);
    b.row('wiskis', [-62, -40], [-42, -40], 5, 0); b.row('wiskis', [42, -40], [62, -40], 5, 0);
    fire(b, -44, -30, 3); fire(b, 46, -28, 3);
    b.scatter(['wikid', 'wiskis', 'wisled', 'wisnowball'], 0, 20, 30, 3); b.group(-56, 10, FOLK); b.group(56, 44, ['wikid', 'wiwalker']); b.group(-56, 96, ['wikid', 'wikid']); b.group(0, -34, FOLK);
    b.each('wisnowmobile', [[-148, 6], [106, 30], [-58, 152], [112, -138]], 0.4); goods(b, 96, -20, 4); goods(b, -124, 108, 4); goods(b, 58, 106, 5, ['wiskis', 'wisled', 'wisnowman']);
    grove(b, -148, 132, 20, 7); grove(b, 146, 136, 20, 6); grove(b, -150, -138, 18, 6); grove(b, 62, -142, 18, 5); grove(b, -60, -146, 16, 4); grove(b, -148, -12, 12, 3);
  },

  forest(b, k) {
    const F = b.south;
    for (const [x, z, a, d] of [[-80, -70, 90, 70], [90, -50, 70, 80], [-70, 90, 80, 60], [80, 100, 72, 50]]) patch(b, x, z, a, d, C.shade);
    b.disc(0, -6, 54, C.lit);
    path(b, [[0, -175], [-10, -100], [6, -40], [-4, 20], [14, 100], [0, 175]], 15); path(b, [[-170, 10], [-90, -2], [-30, 8], [40, 0], [100, 16], [170, 4]], 13);
    specks(b, 165, 158, 18);
    const trail = b.loop([[-108, -96], [108, -96], [108, 96], [-108, 96]], 62, 5.5);
    b.P.zone('paths', 0, 0).line(thin(sampleLoop(b.P.loops[trail], 5)), 13, C.bank, { closed: true });
    for (const q of [-3, 3]) b.P.zone('paths', 0, 0).line(beside(thin(sampleLoop(b.P.loops[trail], 5)), q, true), 1.2, C.track, { closed: true });
    team(b.P, trail, b.rng() * 500, 17, 'wihusky', 3, 'dogs' + k.n);
    b.put('wichurch', 0, -44, F); glow(b, 0, -12, 18);
    for (const [x, z] of [[-70, -52], [66, -56], [-64, 44], [62, 48], [-140, -48]]) home(b, 'wicabin', x, z, F);
    home(b, 'wichalet', 142, 44, F); home(b, 'wigingerbread', -132, 132, F); home(b, 'wicabin', 40, 136, F); home(b, 'wicabin', -40, -140, F);
    b.put('wibakery', 124, -132, F); b.put('wihut', -142, 42, F); b.put('wihut', 142, -46, F);
    infill(b, GRAND, 7); infill(b, HOUSES, 13);
    infill(b, PINES, 3);
    for (const z of [-140, -96, 30, 80, 128]) { lamp(b, -20, z); lamp(b, 26, z + 14); }
    fire(b, -36, 54, 4); fire(b, 34, -2, 3);
    for (const [x, z] of [[-140, -120], [-82, -132], [74, -134], [146, -6], [-146, 88], [84, 132], [-70, 134], [142, 100], [-36, -76], [40, -76]]) grove(b, x, z, 24, 7);
    b.scatter(['wibirch'], 66, 76, 24, 3); b.scatter(['wibirch'], -46, -20, 24, 3);
    b.each('wireindeer', [[42, 40], [54, 30], [-46, 100], [-34, 110]], 1); b.flock(28, 100, 3, 'wifox'); b.flock(-96, -18, 3, 'wifox'); b.flock(96, -20, 2, 'wifox');
    b.scatter(['wilogs', 'wisnowball', 'wilogs', 'wifox', 'wigift'], -20, 132, 24, 8); b.scatter(['wilogs', 'wisnowman', 'wisled', 'wikid'], 0, 66, 30, 8); b.group(-22, -6, FOLK); b.put('wisleigh', 40, -30, 0.3);
  },

  icepark(b) {
    const F = b.south;
    b.round(0, 0, 326, 310, 80, C.violetL); b.round(0, 0, 310, 294, 74, C.lit);
    b.disc(0, -38, 82, C.iceD); b.disc(0, -38, 76, C.iceL); b.ring(0, -38, 58, 63, C.ice);
    for (let i = 0; i < 8; i++) { const t = i / 8 * 6.28; b.line([[Math.sin(t) * 63, -38 + Math.cos(t) * 63], [Math.sin(t) * 112, -38 + Math.cos(t) * 112]], 9, i % 2 ? C.violet : C.ice); }
    b.round(0, 94, 220, 74, 34, C.ice); b.round(0, 94, 206, 62, 30, C.iceL);
    for (let i = 0; i < 22; i++) b.line([[b.jit(90), 94 + b.jit(24)], [b.jit(90), 94 + b.jit(24)]], 0.8, C.bright);
    path(b, [[0, 170], [0, 40], [0, 14]], 18);
    specks(b, 160, 150, 13);
    const parade = b.loop([[-70, 80], [70, 80], [70, 112], [-70, 112]], 16, 2.6);
    walkers(b, parade, 4, ['wipenguin'], 6);
    b.put('wiicepalace', 0, -38, F);
    b.ringOf(['wiicesculpt'], 0, -38, 70, 12); b.ringOf(['wilantern', 'wipenguin'], 0, -38, 56, 10);
    b.each('wiicesculpt', [[-34, 46], [34, 46], [-96, 52], [96, 52], [-46, 140], [46, 140]], F);
    for (const [x, z] of [[-126, -8], [128, -4], [-122, 44], [126, 46], [-116, -118], [118, -120]]) { b.put('wiigloo', x, z, F); b.put(b.pick(['wilogs', 'wisled', 'wibarrel']), x + 14, z + 7, 0.4); b.put(b.pick(FOLK), x - 13, z + 9, b.look('wiwalker', S)); }
    b.put('witoyshop', -126, -74, F); b.put('wibakery', 128, -72, F); b.put('wigingerbread', -130, 116, F); b.put('wihotel', 128, 82, F);
    b.put('wishop', -76, -128, F); b.put('wishop', 76, -130, F); b.put('witownhouse', -36, -138, F); b.put('witownhouse', 36, -138, F); b.put('wicarousel', -86, 142, F); b.put('wihut', 88, 142, F); b.put('wichalet', 144, -28, F); b.put('wichalet', -144, -36, F);
    infill(b, GRAND, 7, (x, z) => Math.hypot(x, z + 38) < 96 || (Math.abs(x) < 112 && z > 50)); infill(b, HOUSES, 14, (x, z) => Math.hypot(x, z + 38) < 96 || (Math.abs(x) < 112 && z > 50));
    infill(b, PINES, 3, (x, z) => Math.hypot(x, z + 38) < 96 || (Math.abs(x) < 112 && z > 50));
    for (const x of [-18, 18]) for (const z of [36, 62, 126, 154]) lamp(b, x, z);
    for (const s of [-1, 1]) { fire(b, s * 72, 40, 3); grove(b, s * 154, 78, 12, 3); grove(b, s * 150, -134, 16, 4); }
    b.scatter(['wipenguin', 'wisnowball', 'wipenguin', 'wikid'], 0, 96, 40, 6); b.group(-24, 30, FOLK); b.group(26, 24, ['wikid', 'wiwalker']); goods(b, -70, 60, 6); goods(b, 70, 62, 6);
  },

  sledding(b) {
    const F = b.south, rng = b.rng, hx = -10, hz = -30;
    // a hill drawn in rings, lighter towards the top
    for (const [r, c, dz] of [[116, C.deep, 14], [110, C.shade, 10], [86, C.lit, 4], [58, C.bright, -2]]) patch(b, hx, hz + dz, r, r * 0.86, c);
    specks(b, 165, 155, 20);
    for (let i = 0; i < 7; i++) { const x = -76 + i * 24 + b.jit(8); tracks(b, [[hx + x * 0.25, hz - 20], [hx + x * 0.65 + b.jit(12), hz + 44], [x + b.jit(14), 100], [x + b.jit(10), 130]], 2.2); }
    for (const [n, pts] of [[2, [[-64, -50], [-26, -50], [-40, 104], [-92, 104]]], [2, [[4, -50], [42, -50], [78, 104], [24, 104]]]]) {
      const l = b.loop(pts, 19, 3.2), len = b.P.loopLength(l);
      for (let i = 0; i < n; i++) b.P.mover({ name: 'wisled', loop: l, s: (i + rng() * 0.4) * len / n, speed: 28, walk: true, headX: true });
    }
    // the warming hut at the top, with a flag of candy canes
    home(b, 'wihut', hx, hz - 62, F); b.each('wicane', [[hx - 22, hz - 64], [hx + 22, hz - 64], [hx - 22, hz - 44], [hx + 22, hz - 44]], 0);
    b.put('wichurch', 128, -100, F); home(b, 'wigingerbread', -128, -108, F); home(b, 'wigingerbread', 128, 96, F);
    home(b, 'wichalet', -132, -18, F); home(b, 'wichalet', 132, 14, F); home(b, 'wicabin', -130, 60, F); home(b, 'wicabin', 130, -40, F); home(b, 'wicabin', -124, 128, F); home(b, 'wicabin', 70, -132, F); home(b, 'wicabin', -66, -138, F);
    b.put('wibakery', -60, 140, F); b.put('wicarousel', 52, 140, F); b.put('wiclocktower', 4, 144, F);
    infill(b, GRAND, 7, (x, z) => Math.abs(x + 10) < 96 && z < 104); infill(b, HOUSES, 13, (x, z) => Math.abs(x + 10) < 96 && z < 104);
    infill(b, PINES, 3, (x, z) => Math.abs(x + 10) < 96 && z < 104);
    for (const [x, z] of [[-96, -62], [88, -62], [100, 56], [-96, 100]]) { b.put('wifort', x, z, F); b.scatter(['wisnowball', 'wikid', 'wisnowball'], x, z + 16, 12, 5); }
    fire(b, -4, 114, 4); fire(b, 100, 116, 3);
    for (const x of [-34, -4, 26]) stall(b, x, 88 + b.jit(2));
    b.scatter(['wisnowman'], -110, 20, 22, 4); b.scatter(['wisnowman'], 106, -6, 20, 4); b.scatter(['wikid', 'wisled', 'wikid', 'wisnowball'], 0, -40, 52, 8); b.scatter(['wikid', 'wisled'], 0, 30, 60, 6);
    goods(b, -44, 118, 4, ['wisled', 'wigift', 'wisled']); goods(b, 44, 116, 4, ['wisled', 'wiskis', 'wibarrel']); b.group(-16, 66, FOLK); b.group(20, 68, ['wikid', 'wikid']);
    grove(b, -150, 98, 16, 4); grove(b, 150, 60, 16, 5); grove(b, 152, -136, 18, 5); grove(b, -154, -142, 16, 4); grove(b, -34, -146, 18, 5); grove(b, 36, -150, 16, 4); grove(b, -152, -62, 14, 4);
  },

  oldtown(b) {
    const F = b.south, rng = b.rng;
    b.round(0, 0, 326, 306, 30, C.pack);
    specks(b, 160, 150, 9);
    for (const z of [-48, 52]) {                   // two streets with their pavements
      b.rect(0, z, 326, 44, C.stoneL); b.rect(0, z, 326, 24, C.plow); b.rect(0, z, 326, 20, C.road);
      for (let x = -152; x < 160; x += 22) b.rect(x, z, 10, 1.4, C.line);
      for (const x of [-56, 58]) for (let i = -2; i < 3; i++) b.rect(x + i * 5, z, 2.6, 20, C.bank);
    }
    b.rect(0, 2, 26, 306, C.stone); b.disc(0, 2, 30, C.stone); garland(b, 0, 2, 17, 21, 16);
    const walk = b.loop([[-159, -30], [159, -30], [159, 34], [-159, 34]], 14, 2.6);
    walkers(b, walk, 4, FOLK, 7);
    const rows = [b.shuffle(['witownhouse', 'witownhouse', 'wishop', 'witownhouse', 'wishop', 'wichalet', 'witownhouse', 'wishop']),
      b.shuffle(['wishop', 'witownhouse', 'wibakery', 'witownhouse', 'wishop', 'witownhouse', 'witownhouse']),
      b.shuffle(['wishop', 'witownhouse', 'witoyshop', 'witownhouse', 'wishop', 'witownhouse', 'wishop'])];
    terrace(b, rows[0].slice(0, 7), 0, -92, 318, F);
    terrace(b, rows[1].slice(0, 3), -84, 4, 128, F); terrace(b, rows[1].slice(3, 6), 84, 4, 128, F);
    terrace(b, rows[2].slice(0, 7), 0, 100, 316, F);
    b.put('wiclocktower', 0, -138, F); b.put('wichurch', -108, -140, F); b.put('wihotel', 108, -136, F); b.put('wibakery', -54, -140, F); b.put('witoyshop', 56, -140, F);
    b.put('wihotel', -116, 144, F); b.put('wichurch', 110, 144, F); b.put('wigingerbread', 40, 142, F); b.put('wibakery', -40, 142, F);
    b.put('wicarousel', 0, 140, F);
    b.put('wibus', -96 + b.jit(6), -53, 0); b.put('wicar', -30, -53, 0); b.put('wicar', 112, -42, PI); b.put('wicar', -118, 47, 0); b.put('wiplough', 30, 58, PI); b.put('wibus', 112, 47, PI); b.put('wicar', -36, 57, 0);
    for (const z of [-66, -30, 34, 70]) for (const x of [-118, -44, 0, 44, 118]) { if (x || z === -66 || z === 70) lamp(b, x + (x ? 0 : 20), z); if (z === -30 || z === 34) b.put(b.pick(['wigift', 'wicane', 'wibarrel', 'wisnowman', 'wibench', 'wikid', 'wipinesmall', 'wisnowmobile']), x + 14 + b.jit(3), z, 0); }
    b.put('wistall', 0, 2, F); b.group(0, 24, FOLK); b.group(-6, -20, ['wikid', 'wiwalker']); b.group(-158, 4, FOLK); b.group(156, -2, ['wiwalker', 'wikid']);
    for (const s of [-1, 1]) { b.flock(s * 156, 128, 4, 'wipenguin'); b.scatter(['wipine', 'wipinesmall'], s * 158, 80, 10, 3); b.scatter(['wipine', 'wipinesmall'], s * 156, -114, 12, 3); goods(b, s * 20, 40, 3); }
  },

  fair(b, k) {
    const F = b.south, rng = b.rng, x = -8, z = 6;
    b.round(0, 0, 326, 310, 70, C.lit); specks(b, 165, 155, 16); b.disc(x, z, 116, C.pack); b.disc(x, z, 70, C.bank); garland(b, x, z, 62, 68, 30); b.disc(x, z, 30, C.red); b.disc(x, z, 24, C.bank); b.disc(x, z, 18, C.green);
    path(b, [[0, -175], [-8, -116]], 20); path(b, [[-170, 20], [-122, 10]], 20);
    const ride = b.loop(squarePts(x, z, 88), 88, 5.5);     // sleigh rides behind reindeer
    for (const q of [-3.4, 3.4]) b.ring(x, z, 88 + q - 0.6, 88 + q + 0.6, C.track);
    team(b.P, ride, rng() * 500, 14, 'wireindeer', 2, 'deer' + k.n);
    b.put('wigingerbread', x, z - 44, F); b.put('wicarousel', x - 42, z + 18, F); b.put('wicarousel', x + 44, z + 20, F); b.put('wicarousel', x, z + 52, F);
    for (let i = 0; i < 12; i++) { const t = (i + 0.5) / 12 * 6.28; stall(b, x + Math.sin(t) * 108, z + Math.cos(t) * 108 - 5); }
    b.ringOf(['wicane'], x, z, 66, 8); b.ringOf(['wigift', 'wikid', 'wiwalker'], x, z, 76, 10);
    b.scatter(['wikid', 'wiwalker', 'wigift', 'wisnowman'], x, z, 56, 10);
    b.put('witoyshop', -130, -116, F); b.put('wigingerbread', 112, 78, F); b.put('wibakery', 130, -114, F); b.put('wihotel', -132, 120, F); b.put('wiskijump', 44, -140, F); b.put('wiclocktower', -62, -138, F);
    b.put('wishop', 142, -52, F); b.put('wishop', 144, 44, F); b.put('wichalet', -146, -48, F); b.put('wichalet', -144, 56, F); b.put('witownhouse', -54, 140, F); b.put('wishop', 40, 142, F); b.put('witownhouse', -12, 150, F);
    infill(b, HOUSES, 14, (x, z) => Math.hypot(x + 8, z - 6) < 112);
    fire(b, 128, -8, 4); fire(b, -130, 10, 4);
    for (const [q, r, n] of [[-96, -96, 9], [96, -96, 9], [92, 100, 8], [-90, 104, 8], [140, 76, 6], [-142, -82, 6]]) goods(b, q, r, n);
    for (const q of [-30, 14]) for (const r of [-160, -130]) lamp(b, q, r);
    grove(b, 152, 142, 14, 3); grove(b, -154, -146, 14, 3); grove(b, 154, -150, 14, 3); grove(b, 90, 146, 16, 4); grove(b, -94, 150, 14, 3);
  },

  lake(b) {
    const F = b.south, x = 0, z = 0;
    specks(b, 165, 155, 13);
    patch(b, x, z, 122, 106, C.deep); patch(b, x - 2, z - 2, 110, 95, C.bank); patch(b, x, z, 102, 88, C.iceD); patch(b, x - 3, z - 4, 90, 76, C.ice); patch(b, x - 22, z - 20, 38, 24, C.iceL);
    for (let i = 0; i < 34; i++) { const t = b.rng() * 6.28, q = b.rng() * 66, px = Math.cos(t) * q, pz = Math.sin(t) * q * 0.85, a = b.rng() * 6.28; b.line([[px, pz], [px + Math.cos(a) * 14, pz + Math.sin(a) * 14]], 0.9, C.bright); }
    const skate = b.loop(squarePts(x, z, 52), 52, 2.6), hole = b.loop(squarePts(x, z, 30), 30, 2.6);
    walkers(b, skate, 2, ['wiskater'], 14); walkers(b, hole, 1, ['wiskater'], -11);
    // fishing holes in the middle and huts round the shore
    for (const [u, v] of [[-12, -8], [9, 10], [14, -12]]) { b.disc(u, v, 5, C.bank); b.disc(u, v, 3.4, C.water); b.put('wibarrel', u + 8, v, 0); b.put('wiwalker', u - 8, v + 1, 0); }
    b.flock(-70, -30, 4, 'wipenguin'); b.flock(68, 34, 4, 'wipenguin'); b.scatter(['wisled', 'wikid', 'wipenguin'], 0, 74, 20, 5); b.scatter(['wisled', 'wikid', 'wipenguin'], -2, -72, 18, 4); b.scatter(['wigift', 'wisnowball', 'wikid'], 76, -30, 16, 3); b.scatter(['wigift', 'wisnowball', 'wikid'], -76, 30, 16, 3);
    for (let i = 0; i < 14; i++) { const t = (i + 0.5) / 14 * 6.28; if (i % 2) lamp(b, Math.sin(t) * 112, Math.cos(t) * 98); else b.put(b.pick(['wibench', 'wisnowman', 'wibench']), Math.sin(t) * 112, Math.cos(t) * 98, F); }
    for (const [u, v] of [[-136, -40], [136, -38], [-134, 46], [136, 44]]) { b.put('wiigloo', u, v, F); b.put('wilogs', u + 15, v + 6, 0.5); b.put('wiwalker', u - 13, v + 8, b.look('wiwalker', S)); }
    home(b, 'wichalet', -124, -106, F); home(b, 'wichalet', 124, -108, F); home(b, 'wicabin', -122, 112, F); home(b, 'wigingerbread', 104, 80, F);
    b.put('wihotel', 0, -136, F); b.put('wibakery', -58, -132, F); b.put('wichurch', 60, -132, F);
    home(b, 'wicabin', -44, 134, F); home(b, 'wicabin', 44, 136, F); b.put('wihut', 0, 128, F); b.put('wihut', -146, 2, F); b.put('wihut', 146, 2, F);
    infill(b, GRAND, 7, (x, z) => Math.hypot(x, z) < 124); infill(b, HOUSES, 14, (x, z) => Math.hypot(x, z) < 124);
    infill(b, PINES, 3, (x, z) => Math.hypot(x, z) < 124);
    b.scatter(['wibirch'], -96, -80, 20, 3); b.scatter(['wibirch'], 96, -80, 20, 3); b.scatter(['wibirch'], 94, 84, 20, 3); b.scatter(['wibirch'], -94, 84, 20, 3);
    grove(b, -152, 138, 14, 4); grove(b, 152, 140, 14, 3); grove(b, -154, -142, 14, 3); grove(b, 154, -82, 14, 4); grove(b, -154, 86, 14, 4); grove(b, 152, 82, 14, 4); grove(b, -156, -80, 12, 3);
    fire(b, -86, 58, 3); fire(b, 88, -54, 3); goods(b, 24, 108, 6, ['wisled', 'wilogs', 'wibarrel']); goods(b, -24, -108, 6, ['wisled', 'wigift', 'wibarrel']);
  },
};

// ---- The woods and farmsteads between ------------------------------------------------
// Small scenes, about 30 to every side: [how often, what stands there]
const HOUSES = ['wicabin', 'wicabin', 'witownhouse', 'witownhouse', 'wishop', 'wichalet', 'wihut', 'wibirch'];
const PINES = ['wipine', 'wipinesmall'];
const GRAND = ['wibakery', 'wigingerbread', 'wichurch', 'wihotel'];
const WILD = [
  [4, b => { grove(b, 0, 0, 27, 8); b.scatter(['wifox', 'wisnowball', 'wilogs'], 0, 0, 34, 3); }],
  [3, b => { patch(b, 0, 3, 38, 27, C.shade); b.scatter(['wibirch'], 0, 0, 20, 3); b.scatter(['wipinesmall', 'wisnowman', 'wireindeer'], 0, 0, 32, 5); }],
  [3, b => { patch(b, 0, 6, 40, 30, C.lit); home(b, 'wicabin', 0, -6, b.south); b.scatter(['wipine'], -24, -6, 10, 2); b.scatter(['wipine'], 24, -10, 10, 2); b.row('wihedge', [-26, 25], [26, 25], 17, 0); }],
  [1.4, b => { home(b, 'wichalet', 0, -8, b.south); b.scatter(['wipinesmall', 'wipine'], 22, 16, 12, 3); b.put('wisnowmobile', -18, 20, 0.4); }],
  [1.4, b => { patch(b, 0, 0, 34, 24, C.pack); b.put('wifort', -14, -4, b.south); b.scatter(['wikid', 'wisnowball', 'wisled'], 6, 4, 24, 9); b.scatter(['wisnowman'], 16, -12, 12, 2); }],
  [1.4, b => { fire(b, 0, 0, 3); b.put('wiigloo', 2, -24, b.south); b.put('wisled', 20, 2, 1); goods(b, -22, 2, 4); b.scatter(['wipine'], 24, -18, 8, 2); }],
  [1.2, b => { patch(b, 0, 0, 34, 24, C.ice); patch(b, -2, -2, 22, 15, C.iceL); b.flock(0, 0, 5, 'wipenguin'); b.scatter(['wipine', 'wipinesmall'], 0, -30, 18, 3); b.put('wibench', 0, 28, N); }],
  [1.2, b => { path(b, [[-34, 14], [0, 4], [34, 16]], 12); b.put('wisleigh', 0, 5, b.jit(0.3)); b.put('wireindeer', 16, 7, 0); b.scatter(['wigift'], -14, 18, 10, 5); b.scatter(['wipine'], 0, -18, 24, 4); }],
];
const WILD_SUM = WILD.reduce((a, q) => a + q[0], 0);

// ---- Outside the long road -----------------------------------------------------------
// Small scenes of cheap things in the corners and along the edges. b.south: the
// front that looks south on the map.
/** Trampled, shaded snow with a drift or two, so that a scene has ground under it. */
function clearing(b, rx, rz) {
  patch(b, 4, 5, rx + 7, rz + 5, C.shade); patch(b, 0, 0, rx, rz, C.lit);
  for (const [u, v] of [[-rx * 0.6, rz * 0.65], [rx * 0.55, -rz * 0.7]]) { patch(b, u, v + 2, 13, 5.5, C.deep); patch(b, u - 1, v - 0.5, 11, 4.5, C.bright); }
  steps(b, -rx * 0.8, b.jit(rz * 0.5), b.jit(0.5), 5);
}
function pond(b, x, z, rx, rz) { patch(b, x, z, rx + 5, rz + 4, C.bank); patch(b, x, z, rx, rz, C.iceD); patch(b, x - 2, z - 2, rx * 0.78, rz * 0.74, C.ice); b.line([[x - rx * 0.5, z - 2], [x - 1, z + 3], [x + rx * 0.45, z - 3]], 0.9, C.bright); }
function each(b, name, spots, f) { for (const [x, z] of spots) b.put(name, x, z, f === undefined ? b.jit(3) : f); }
/** The big ones, one to a corner: about 44 to every side. */
const CORNERS = [
  b => {                                          // a snowball fight between two forts
    clearing(b, 42, 32); patch(b, 0, 2, 20, 16, C.deep); patch(b, 0, 2, 17, 13, C.snow);
    for (let i = 0; i < 4; i++) steps(b, b.jit(14), -10 + i * 7, b.jit(3), 4);
    each(b, 'wifort', [[-27, -3], [27, 3]], b.south);
    each(b, 'wikid', [[-14, -10], [-15, 5], [-26, 14]], 0); each(b, 'wikid', [[14, -6], [15, 10], [26, -12]], PI);
    each(b, 'wisnowball', [[-18, -18], [-8, 2], [-19, 13], [18, 17], [8, -2], [19, -18], [0, 14], [-1, -13]]);
    each(b, 'wipine', [[-22, -28], [22, -28]]); b.put('wisnowman', 0, 29, b.south);
  },
  b => {                                          // an igloo camp: penguins, and a dog sled waiting
    clearing(b, 42, 34); pond(b, 20, -14, 17, 12); tracks(b, [[-40, 22], [-12, 16], [14, 18], [42, 26]], 2.8);
    each(b, 'wiigloo', [[-24, -12], [-2, -24], [-30, 12]], b.south);
    b.put('wifirepit', -8, -2, 0); glow(b, -8, -2, 9);
    b.put('wisleigh', -6, 17, 0); each(b, 'wihusky', [[6.5, 17], [13.5, 17], [20.5, 17]], 0);
    each(b, 'wipenguin', [[12, -18], [19, -11], [27, -17], [24, -8], [15, -8], [32, -6]]);
    each(b, 'wilogs', [[4, -2], [-18, 4]]); each(b, 'wiwalker', [[-14, 6], [-1, 6]]); each(b, 'wipinesmall', [[32, 6], [-16, -30]]);
  },
  b => {                                          // a family out sledding, and the snowmen they built
    clearing(b, 42, 34); for (const [r, c, u] of [[27, C.shade, 0], [20, C.lit, -2], [11, C.bright, -4]]) patch(b, -10, -8 + u, r, r * 0.75, c);
    for (const q of [-18, -6, 8]) tracks(b, [[-10 + q * 0.2, -16], [-6 + q * 0.6, 2], [4 + q, 18], [10 + q, 32]], 2);
    each(b, 'wisled', [[-18, 4], [-4, 12], [9, 24], [-12, -14]], -1.2); each(b, 'wikid', [[-14, 10], [2, 18], [-3, -14], [16, 30]]);
    each(b, 'wiwalker', [[-22, -12], [-15, -22]]); each(b, 'wisnowman', [[18, -8], [27, -4], [23, 6]], b.south);
    each(b, 'wigift', [[16, 2], [30, 6]]); each(b, 'wipine', [[12, -26], [28, -20], [-30, 16]]); b.put('wilogs', -28, -2, 0.5);
  },
  b => {                                          // a logging clearing with a fire
    clearing(b, 42, 34); patch(b, 0, 0, 22, 17, C.pack); tracks(b, [[-44, 8], [-20, 2], [-4, 10], [6, 38]], 3); glow(b, 0, -2, 10);
    b.put('wifirepit', 0, -2, 0); each(b, 'wiwalker', [[-9, -4], [9, -1], [2, 8]]);
    each(b, 'wilogs', [[-17, -12], [-17, -4], [-26, -8], [16, 12], [24, 12], [20, 5], [12, -14]], 0);
    b.put('wisnowmobile', -12, 15, 0.3); b.put('wisled', 14, -4, 0.2); b.put('wihusky', 5, -12, 2);
    each(b, 'wipine', [[-34, -18], [-18, -27], [0, -28], [20, -26], [34, -14], [-36, 8], [36, 6]]);
    each(b, 'wipinesmall', [[-28, 22], [28, 24]]);
  },
  b => {                                          // foxes trotting through a birch wood
    clearing(b, 42, 34); tracks(b, [[-42, 26], [-18, 12], [4, 12], [22, -4], [42, -10]], 1.4);
    for (let i = 0; i < 4; i++) steps(b, -38 + i * 19, 23 - i * 10, -0.5, 4);
    each(b, 'wibirch', [[-26, -14], [-4, -24], [22, -22], [-16, 26], [28, 14]]);
    each(b, 'wifox', [[-24, 15], [-8, 10], [8, 9], [22, -3]], 0.4);
    each(b, 'wipinesmall', [[-36, 6], [8, -12], [12, 28], [36, -12]]); each(b, 'wilogs', [[-6, -4], [16, 16]]); each(b, 'wisnowball', [[-14, -2], [2, 24], [32, 0]]);
  },
];
/** Smaller ones along the edges: about 40 along and 26 across. */
const VERGES = [
  b => { clearing(b, 34, 19); tracks(b, [[-40, 12], [-8, 4], [12, 8], [40, -6]], 1.4); each(b, 'wibirch', [[-20, -10], [22, 9]]); each(b, 'wifox', [[-10, 7], [4, 5], [17, -7]], 0.3); b.put('wisnowball', 1, -10, 0); },
  b => { clearing(b, 34, 19); pond(b, -6, 0, 20, 12); each(b, 'wipenguin', [[-16, -3], [-9, 4], [-2, -4], [5, 3]]); b.put('wibench', 21, -6, 0); b.put('wikid', 20, 6, PI); each(b, 'wipinesmall', [[-32, -6], [33, 8]]); },
  b => { clearing(b, 34, 19); patch(b, 0, 2, 14, 11, C.pack); glow(b, 0, 2, 8); b.put('wifirepit', 0, 2, 0); b.put('wiwalker', 9, 3, PI); each(b, 'wilogs', [[-13, -3], [-13, 6], [15, -8]], 0); each(b, 'wipine', [[-27, -8], [-8, -14], [28, 5]]); },
  b => { clearing(b, 34, 19); for (const q of [-7, 7]) tracks(b, [[-36, q - 6], [-10, q], [14, q - 2], [38, q + 6]], 2); each(b, 'wisled', [[-16, -7], [2, 6], [17, -3]], 0.1); each(b, 'wikid', [[-23, -6], [-5, 7], [26, -2]], 0); each(b, 'wipine', [[-32, 10], [31, -11]]); },
  b => { clearing(b, 34, 19); patch(b, 0, 0, 11, 9, C.deep); each(b, 'wifort', [[-23, 0], [23, 0]], b.south); each(b, 'wikid', [[-11, -4], [11, 4]], 0); each(b, 'wisnowball', [[-6, 8], [0, -6], [7, -10], [-13, 11]]); },
  b => { clearing(b, 34, 19); tracks(b, [[-40, 12], [-10, 9], [14, 11], [40, 4]], 2.6); b.put('wiigloo', -19, -5, b.south); b.put('wisleigh', 2, 9, 0); each(b, 'wihusky', [[14.5, 9], [21.5, 9]], 0); each(b, 'wipenguin', [[-6, -8], [1, -6], [-4, -1]]); b.put('wipine', 27, -8, 0); },
  b => { clearing(b, 34, 19); each(b, 'wisnowman', [[-12, -3], [-3, -5], [5, -2]], b.south); each(b, 'wigift', [[-18, 7], [12, 6]]); each(b, 'wikid', [[-5, 8], [3, 9]], -HP); b.put('wihedge', 22, -8, 0); each(b, 'wipinesmall', [[-27, -6], [28, 7]]); },
  b => { clearing(b, 34, 19); for (const q of [-6, 5]) tracks(b, [[-40, q], [-14, q + 7], [10, q - 5], [40, q + 2]], 2.2); each(b, 'wiskis', [[-22, -9], [20, 10]], 0); each(b, 'wikid', [[-8, 1], [9, -3]], 0); each(b, 'wipine', [[-32, 7], [4, -13], [31, -6]]); b.put('wilogs', -9, 13, 0.4); },
];
/** A frozen river round the outside of the map, with drifts on its near bank and
 *  sled tracks across it, so that the snow past the edge is not bare. */
function frozenRiver(b, cuts, rng) {
  const l = octagon(WORLD + 52, cuts, [null, null, null, null]);
  b.line(l, 88, C.deep, { closed: true }); b.line(l, 76, C.bank, { closed: true }); b.line(l, 64, C.iceD, { closed: true }); b.line(l, 44, C.ice, { closed: true });
  b.line(beside(l, 9, true), 2, C.bright, { closed: true, dash: [16, 44] });
  for (let i = 0; i < 24; i++) {
    const side = i % 4, t = -480 + (i >> 2) * 190 + rng() * 70, out = WORLD + 52;
    const at = (u, v) => side % 2 ? [(side === 1 ? 1 : -1) * (out + v), t + u] : [t + u, (side ? 1 : -1) * (out + v)];
    if (i % 3) { b.poly([at(-26, -47), at(0, -58), at(28, -47), at(0, -50)], C.bright); b.poly([at(-22, 47), at(4, 60), at(26, 47), at(2, 50)], C.lit); }
    else tracks(b, [at(-26, -70), at(-6, -20), at(8, 22), at(24, 74)], 2.4);
  }
}
/** Scenes in the corners beyond the long road and on the verges beside it. */
function outskirts(P, builder, cuts, rng, shuffle) {
  const scene = (draw, x, z, ry, flip) => draw(builder('outskirts', x, z, ry, flip));
  const flip = () => rng() < 0.5 ? -1 : 1, big = shuffle(CORNERS.slice()), small = shuffle(VERGES.slice());
  let n = 0;
  const verge = (x, z, ry) => scene(small[n++ % small.length], x, z, ry, flip());
  [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([sx, sz], i) => {
    const c = cuts[i], tip = WORLD - 0.29 * (68 + c) - 2, mid = (1202 - c) / 2;
    scene(big[i], sx * tip, sz * tip, 0, flip());
    for (const q of [-40, 40]) verge(sx * (mid + q), sz * (mid - q), sx * sz * PI / 4);
  });
  // the four sides: north, east, south, west, each between its two corners
  [[0, 1, 0, -1], [1, 2, 1, 0], [3, 2, 0, 1], [0, 3, -1, 0]].forEach(([a, b, sx, sz]) => {
    const from = -(LONG - cuts[a]) + 10, to = LONG - cuts[b] - 10, k = Math.max(1, Math.round((to - from) / 96));
    for (let j = 0; j < k; j++) {
      const t = from + (j + 0.5) * (to - from) / k;
      verge(sx ? sx * 611 : t, sz ? sz * 611 : t, sx ? PI / 2 : 0);
    }
  });
}

// ---- The plan -----------------------------------------------------------------------------
/** An eight-sided road, half-width h, corners cut off by cuts, its long sides bent a little by mids. */
function octagon(h, cuts, mids) {
  const l = [];
  [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([x, z], i) => {
    const c = cuts[i], a = [x * (h - c), z * h], b = [x * h, z * (h - c)];
    l.push(...(i % 2 ? [a, b] : [b, a]));
    const m = mids[i]; if (m === null) return;
    l.push([[0, -h + m], [h - m, 0], [0, h - m], [-h + m, 0]][i]);
  });
  return l;
}

function planWinter(rng) {
  rng = rng || Math.random;
  const P = makePlan(rng, { world: WORLD, sizes: SIZES, halfWidth: HALF_WIDTH, trunk: TRUNK, vehicles: VEHICLES });
  const { pick, jit, shuffle } = P, all = P.zone('snow', 0, 0);
  const builder = (name, x, z, ry, flip) => { const b = P.zone(name, x, z, { ry, flip }); b.P = P; b.south = flip < 0 ? ry : -ry; return b; };

  // Who goes where
  const sides = shuffle([0, 1, 2, 3]), corners = shuffle([0, 1, 2, 3]);
  const names = shuffle(['rink', 'ski', 'forest', 'icepark', 'sledding', 'oldtown', 'fair', 'lake']);
  const places = names.map((name, n) => {        // side 0 is south, then east, north, west; corner 0 is south-east
    const i = n < 4 ? sides[n] : corners[n - 4], quarter = i * PI / 2, flip = rng() < 0.5 ? -1 : 1;
    const s = [0, 1, 0, -1][i], k = [1, 0, -1, 0][i];
    return { name, n, b: n < 4 ? builder(name, s * MID, k * MID, quarter, flip)
      : builder(name, (i < 2 ? 1 : -1) * MID, (i === 0 || i === 3 ? 1 : -1) * MID, quarter + (flip < 0 ? PI / 2 : 0), flip) };
  });
  const square = builder('square', 0, 0, 0, rng() < 0.5 ? -1 : 1);

  // ---- Everything that goes round, before anything stands in its way
  const cuts = [0, 1, 2, 3].map(() => 112 + rng() * 58), mids = [0, 1, 2, 3].map(() => jit(10) + 3), rings = [0, 1, 2, 3].map(() => 50 + rng() * 24);
  const long = P.addLoop(octagon(LONG, cuts, mids), 90, 7.5), edge = P.addLoop(octagon(EDGE, cuts.map(q => q + 24), mids.map(() => null)), 120, 5.6);
  const ringA = P.addLoop(octagon(RING - 8, rings, [null, null, null, null]), 60, 7), ringB = P.addLoop(octagon(RING + 8, rings.map(q => q + 8), [null, null, null, null]).reverse(), 60, 7);
  const driving = (loop, list, speed) => { const len = P.loopLength(loop), s = rng() * len; list.forEach((name, i) => P.mover({ name, loop, s: (s + (i + jit(0.15)) * len / list.length + len) % len, speed })); };
  driving(long, shuffle(['wibus', 'wicar', 'wiplough', 'wicar', 'wibus', 'wisnowmobile']), 24);
  driving(ringA, shuffle(['wibus', 'wicar', 'wisnowmobile']), 20); driving(ringB, shuffle(['wiplough', 'wicar', 'wicar']), 20);
  const edgeLen = P.loopLength(edge), first = rng() * edgeLen;
  for (let t = 0; t < 2; t++) team(P, edge, first + t * edgeLen / 2, 18, 'wihusky', 3, 'edge' + t);

  // Lanes from the corners of the ring out to the long road
  const turn = rng() < 0.5, lanes = [0, 1, 2, 3].map(i => {
    const b = P.zone('lane', 0, 0, { ry: i * PI / 2, flip: turn ? 1 : -1 }), x = 196;
    const loop = b.loop([[x - 5, 232], [x + 5, 232], [x + 5, 500], [x - 5, 500]], 5, 2.6), len = P.loopLength(loop);
    P.mover({ name: pick(FOLK), loop, s: rng() * len, speed: 8, walk: true });
    return b;
  });

  // ---- Where everybody starts
  const playerSpawn = [0, 92], gaps = [];
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const t = i * PI / 2, a = s * 196, d = 372 + jit(70); gaps.push([Math.round(a * Math.cos(t) + d * Math.sin(t)), Math.round(-a * Math.sin(t) + d * Math.cos(t))]); }
  const botSpawns = shuffle(gaps).slice(0, 7);
  P.keepOut(playerSpawn[0], playerSpawn[1], 12); for (const [x, z] of botSpawns) P.keepOut(x, z, 12);

  // ---- The ground, far to near
  paintSnow(P, all, rng);
  for (const b of lanes) {
    path(b, [[196, 204], [192, 290], [201, 390], [194, 470], [196, 556]], 22);
    for (const z of [330]) { glow(b, 210, z, 10); glow(b, 182, z + 36, 10); }
  }
  // ---- The places, the square, and the woods between them
  for (const q of places) PLACES[q.name](q.b, { n: q.n });
  PLACES.square(square);
  for (const b of lanes) for (const z of [330]) { b.put('wilantern', 210, z, 0); b.put('wilantern', 182, z + 36, 0); b.put(pick(['wipine', 'wisnowman', 'wibench', 'wipinesmall']), 214, z + 30, 0); }
  frozenRiver(all, cuts, rng);
  outskirts(P, builder, cuts, rng, shuffle);
  const wild = [];
  for (const [x, z] of P.scan(0, 0, WORLD - 24, 60)) {
    if (P.items.length + P.movers.length > 1050) break;
    if (Math.max(Math.abs(x), Math.abs(z)) < 225 || wild.some(q => Math.hypot(q[0] - x, q[1] - z) < 48) || P.items.some(o => Math.hypot(o.x - x, o.z - z) < SIZES[o.name][0] + 20)) continue;
    let t = rng() * WILD_SUM, i = 0;
    while (t > WILD[i][0]) t -= WILD[i++][0];
    wild.push([x, z]); WILD[i][1](builder('wild', x, z, 0, rng() < 0.5 ? -1 : 1));
  }
  // wherever the snow is still bare, the corners above all: a clump of firs
  for (const [x, z] of P.scan(0, 0, WORLD - 14, 44)) {
    if (P.items.length + P.movers.length > 1330) break;
    if (P.items.some(o => Math.abs(o.x - x) < 46 && Math.abs(o.z - z) < 46 && Math.hypot(o.x - x, o.z - z) < SIZES[o.name][0] + 34)) continue;
    const b = builder('woods', x, z, 0, 1);
    patch(b, 3, 4, 22, 15, C.shade);
    b.scatter(['wipine', 'wipine', 'wipinesmall', 'wisnowman'], 0, 0, 16, 2); b.scatter(['wigift', 'wifox', 'wisnowman', 'wilogs', 'wisled', 'wisnowball'], 0, 0, 24, 2);
  }
  const small = ['wipinesmall', 'wisnowman', 'wigift', 'wisnowball', 'wilogs', 'wisled', 'wicane'];
  P.fairStarts(botSpawns.concat([playerSpawn]), LITTLE);
  P.fillCells(small);

  // the roads go over whatever the places painted near them
  road(all, thin(sampleLoop(P.loops[long], 8)), 25);
  road(all, thin(sampleLoop({ pts: octagon(RING, rings.map(q => q + 4), [null, null, null, null]), radius: 60 }, 6)), 32);
  const dogs = thin(sampleLoop(P.loops[edge], 8));
  all.line(dogs, 14, C.lit, { closed: true }); for (const q of [-3, 3]) all.line(beside(dogs, q, true), 1.3, C.track, { closed: true });

  clearLines(P);

  const zones = [{ zone: 'square', x: 0, z: 0 }].concat(places.map(q => ({ zone: q.name, x: q.b.at(0, 0)[0], z: q.b.at(0, 0)[1] })));
  return P.finish({ playerSpawn, botSpawns, zones });
}

/** A place draws its walking lines when its turn comes, so a neighbour before it
 *  may have left something on one: take that away. */
function clearLines(P) {
  const widest = name => HALF_WIDTH[name] || SIZES[name][0];
  P.loops.forEach((loop, n) => {
    const on = P.movers.filter(m => m.loop === n), half = Math.max(on.some(m => m.walk) ? 2.4 : 5.4, ...on.map(m => widest(m.name) - 0.6));
    const line = sampleLoop(loop, 5).map(([x, z]) => ({ x, z, dx: 1, dz: 0, half: 0 }));
    for (let i = P.items.length - 1; i >= 0; i--) {
      const q = P.items[i], f = TRUNK[q.name] ? { x: q.x, z: q.z, dx: 1, dz: 0, half: 0, w: TRUNK[q.name] } : footprint(SIZES, HALF_WIDTH, q.name, q.x, q.z, q.rot);
      if (line.some(p => Math.abs(p.x - q.x) < 70 && Math.abs(p.z - q.z) < 70 && footprintDistance(f, p) < f.w + half - 0.3)) P.items.splice(i, 1);
    }
  });
}

/** Snow in blue and white tones, drifts, paw and ski marks, out past the edge. */
function paintSnow(P, b, rng) {
  const R = WORLD + PAD, jit = P.jit;
  b.rect(0, 0, 2 * R + 400, 2 * R + 400, C.snow);
  for (const [x, z] of P.scan(0, 0, R, 210)) patch(b, x, z, 90 + rng() * 60, 50 + rng() * 40, rng() < 0.55 ? C.lit : C.shade, jit(3));
  for (const [x, z] of P.scan(0, 0, R, 320)) {     // drifts: a white crest with a blue shadow under it
    if (rng() < 0.4) continue;
    const l = 22 + rng() * 30, a = -0.3 + jit(0.4), h = l * (0.26 + rng() * 0.12), ca = Math.cos(a), sa = Math.sin(a), at = (u, v) => [x + u * ca - v * sa, z + u * sa + v * ca];
    const crest = bend([at(-l, h * 0.3), at(-l * 0.5, -h * 0.3), at(0, -h * 0.1), at(l * 0.5, -h * 0.35), at(l, h * 0.3)], 2);
    b.poly(crest.concat(bend([at(l, h * 0.3), at(l * 0.4, h * 0.55), at(-l * 0.4, h * 0.65), at(-l, h * 0.3)], 2)), C.deep);
    b.poly(crest.concat(bend([at(l, h * 0.3), at(l * 0.4, -h * 0.9), at(-l * 0.4, -h), at(-l, h * 0.3)], 2)), C.bright);
  }
  for (const [x, z] of P.scan(0, 0, R, 520)) {     // somebody has been skiing
    if (rng() < 0.45) continue;
    const a = rng() * 6.28, at = (u, v) => [x + u * Math.cos(a) - v * Math.sin(a), z + u * Math.sin(a) + v * Math.cos(a)];
    tracks(b, [at(-60, jit(18)), at(-20, jit(18)), at(20, jit(18)), at(60, jit(18))], 2.6);
  }
  for (const [x, z] of P.scan(0, 0, R, 520)) if (rng() < 0.6) steps(b, x, z, rng() * 6.28, 6);
  for (const [x, z] of P.scan(0, 0, R, 330)) for (let i = rng() * 3 | 0; i < 2; i++) b.rect(x + jit(20), z + jit(20), 1.2 + rng() * 2.2, 1 + rng() * 1.4, i ? C.bright : C.deep, rng() * 3);
}

return { planWinter, WINTER_SIZES: SIZES, WINTER_HALF_WIDTH: HALF_WIDTH, WINTER_TRUNK: TRUNK, WINTER_COLORS: C, WINTER_PAD: PAD };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = { planWinter, WINTER_SIZES, WINTER_HALF_WIDTH, WINTER_TRUNK };
