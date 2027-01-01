// The Wild West layout as plain data (no THREE, no DOM), so Node can check it.
// planWest(rng) rolls one frontier: what stands where, what rides and rolls
// where, and what is painted on the ground. js/levels/desert.js makes it a level.
//
// From the middle outwards: the town with its main street; the ring trail round
// it; eight places in a 3x3 pattern (station, canyon, ranch, mine, tipi camp,
// fort, wagon camp, mission); the long trail that passes them all; the railroad;
// open desert. Each place is drawn by a function in PLACES in its own
// coordinates: middle at 0,0, about 165 to every side, z running away from the
// town. In a corner place the far corner (x and z both big) is cut off by the
// trail. Groups of cactus, rocks and camps (WILD) fill what is left.
// The tools are in js/levels/plan-tools.js: they refuse a spot that is taken.
if (typeof module !== 'undefined' && module.exports) Object.assign(globalThis, require('./plan-tools.js'));

const { planWest, WEST_SIZES, WEST_HALF_WIDTH, WEST_COLORS, WEST_PAD } = (function () {

// name: [radius, height]. The builders in js/items/west.js and west-big.js keep to the same list.
const WEST_SIZES = {
  wwtumble: [1.9, 3.8], wwbottle: [1.3, 3.4], wwbucket: [1.5, 3], wwsack: [2, 3.4], wwhen: [1.7, 3], wwskull: [1.9, 2.4],
  wwsign: [2, 9], wwlantern: [1.8, 16], wwbarrel: [2.4, 5.4], wwpricklypear: [2.5, 6], wwcowboy: [3, 10.5], wwlady: [3, 10],
  wwcoyote: [3, 5], wwcrates: [3.6, 7], wwcalf: [3.8, 5.6], wwtrough: [4.4, 4], wwagave: [3, 4],
  wwcampfire: [5, 5], wwcactus: [5.2, 21], wwhay: [5.4, 6], wwhorse: [5.6, 10], wwrider: [5.8, 15], wwlonghorn: [6, 8], wwrock: [6, 7],
  wwminecart: [6.2, 7], wwhitch: [6.4, 5], wwfence: [7, 5], wwdeadtree: [7, 23], wwhandcar: [7.2, 8], wwwindpump: [7.8, 40], wwoutcrop: [9, 14],
  wwwagon: [11, 14], wwtipi: [11, 25], wwwatertower: [11, 42], wwtent: [11.5, 14], wwstagecoach: [12.5, 14], wwbarber: [13, 22],
  wwhouse: [14, 20], wwjail: [14, 18], wwstore: [15.5, 24], wwcoach: [16.5, 15], wwbutte: [18.5, 36],
  wwengine: [20.5, 19], wwbank: [22, 30], wwchurch: [22.5, 56], wwsaloon: [24, 34], wwhotel: [26, 42], wwstable: [26, 28], wwminehead: [27, 48],
  wwstation: [40, 36], wwarch: [41, 54], wwfort: [50, 42], wwmesa: [56, 64],
};
// Long thin things: half their width, long side along their own x
const WEST_HALF_WIDTH = {
  wwtrough: 2.4, wwhorse: 2, wwrider: 2.4, wwlonghorn: 3.4, wwcalf: 1.9, wwminecart: 3.7, wwhitch: 1.7, wwfence: 1.2, wwhandcar: 3.7,
  wwwagon: 4.9, wwstagecoach: 4.9, wwcoach: 4.9, wwengine: 4.9, wwstation: 18,
};
// People, animals and everything on wheels look along +x
const WEST_VEHICLES = new Set(['wwtumble', 'wwhen', 'wwcowboy', 'wwlady', 'wwcoyote', 'wwcalf', 'wwhorse', 'wwrider', 'wwlonghorn', 'wwminecart',
  'wwhandcar', 'wwwagon', 'wwstagecoach', 'wwcoach', 'wwengine']);

const WEST_WORLD = 670, WEST_RAIL = 600, WEST_TRAIL = 566, WEST_RING = 205, WEST_MID = 386;   // half-widths: map, railroad, long trail, ring trail; middle of a place
const WEST_PAD = 130;
const WEST_COLORS = {
  sand: 0xe2b06a, light: 0xf0c987, pale: 0xf7d9a0, dark: 0xd09a55, red: 0xcf8450, redDark: 0xb86d3f, crack: 0xb07f48,
  trail: 0xc99258, rut: 0xa87442, dust: 0xe9c48c, yard: 0xd8a664, wood: 0xb98a5a, woodDark: 0x93693f, sleeper: 0x7b5334, gravel: 0xb39a80, steel: 0x6a6f78,
  sage: 0xb5b06a, sage2: 0x9aa65c, bank: 0x86a94c, bank2: 0xa9ba5e, water: 0x3fa9c9, water2: 0x7fd0de, mud: 0xb98652, hay: 0xe6c25a, field: 0xb98a4a, field2: 0xa97a3e,
};

const { N, E, S, W } = FACE, PI = Math.PI;
const FOLK = ['wwcowboy', 'wwcowboy', 'wwlady'];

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
/** Loose stones, dry grass and wheel marks, so that no ground lies flat and empty. */
function specks(b, rx, rz, n, ...colors) {
  for (let i = 0; i < n; i++) {
    const t = b.rng() * 6.28, q = Math.sqrt(b.rng()), x = Math.cos(t) * rx * q, z = Math.sin(t) * rz * q, col = colors[i % colors.length];
    if (i % 3) b.rect(x, z, 1.4 + b.rng() * 2.4, 1 + b.rng() * 1.3, col, b.rng() * 3);
    else for (const a of [-0.5, 0, 0.5]) b.poly([[x - 0.5, z], [x + 0.5, z], [x + a * 7, z - 4.4 + Math.abs(a) * 2]], col);   // a tuft
  }
}
/** A wagon trail: packed sand with two ruts, or four where it is wide. */
function trail(b, pts, wide, closed) {
  const c = WEST_COLORS, l = closed ? pts : bend(pts, 6);
  b.line(l, wide + 5, c.dust, { closed }); b.line(l, wide, c.trail, { closed });
  for (const q of wide > 24 ? [-9.6, -4.4, 4.4, 9.6] : [-2.7, 2.7]) b.line(beside(l, q, closed), 1.3, c.rut, { closed });
}
/** The line q to the side of another. */
function beside(l, q, closed) {
  const n = l.length;
  return l.map((p, i) => {
    const a = l[closed ? (i + n - 1) % n : Math.max(0, i - 1)], d = l[closed ? (i + 1) % n : Math.min(n - 1, i + 1)], h = Math.hypot(d[0] - a[0], d[1] - a[1]) || 1;
    return [p[0] - (d[1] - a[1]) / h * q, p[1] + (d[0] - a[0]) / h * q];
  });
}
function rails(b, l, closed, bridge) {
  const c = WEST_COLORS;
  b.line(l, 15, c.gravel, { closed }); if (bridge) bridge(); b.line(l, 10.5, c.sleeper, { closed, dash: [3.2, 5.2] });
  for (const q of [-3.4, 3.4]) b.line(beside(l, q, closed), 1, c.steel, { closed });
}

// ---- Things that belong together ------------------------------------------------------
/** A fence round a field of w by d, with a gate in the side towards -z. */
function corral(b, x, z, w, d, gate) {
  const X = w / 2, Z = d / 2;
  b.row('wwfence', [x - X + 1.6, z + Z], [x + X - 1.6, z + Z], 14.6);
  for (const s of [-1, 1]) b.row('wwfence', [x + s * X, z - Z + 1.6], [x + s * X, z + Z - 1.6], 14.6, E);
  for (const s of gate ? [-1, 1] : []) b.row('wwfence', [x + s * (X - 1.6), z - Z], [x + s * 9, z - Z], 14.6, 0);
  if (!gate) b.row('wwfence', [x - X + 1.6, z - Z], [x + X - 1.6, z - Z], 14.6);
}
/** People round a fire. */
function fire(b, x, z, n) {
  b.disc(x, z, 13, WEST_COLORS.dark); b.disc(x, z, 7, WEST_COLORS.redDark);
  b.put('wwcampfire', x, z, b.jit(3));
  for (let i = 0; i < n; i++) { const t = (i + b.rng() * 0.5) / n * 6.28; b.put(b.pick(FOLK), x + Math.sin(t) * 9.4, z + Math.cos(t) * 9.4, b.look('wwcowboy', t + PI)); }
  b.each(b.pick(['wwbucket', 'wwsack', 'wwbottle']), [[x + 12, z + 5], [x - 8, z + 11], [x - 11, z - 6]], b.jit(3));
}
/** Loose goods stacked beside something. */
function goods(b, x, z, n) { b.scatter(['wwcrates', 'wwbarrel', 'wwbarrel', 'wwsack', 'wwbucket'], x, z, 5 + n, Math.ceil(n * 0.6)); }
/** Horses tied to a rail. f: which way they look. */
function tied(b, x, z, n, f) {
  const s = Math.sin(f), c = Math.cos(f);
  b.put('wwhitch', x, z, f);
  for (let i = 0; i < n; i++) { const a = (i - (n - 1) / 2) * 5.4; b.put('wwhorse', x - s * 8 + c * a, z - c * 8 - s * a, b.look('wwhorse', f) + b.jit(0.12)); }
}
function garden(b, x, z, w, d) {
  const c = WEST_COLORS; b.stripes(x, z, w, d, 4, c.field, c.field2);
  for (let i = 0; i < w / 9 | 0; i++) for (let j = 0; j < d / 8 | 0; j++) b.put(b.rng() < 0.85 ? 'wwagave' : 'wwpricklypear', x - w / 2 + 5 + i * 9, z - d / 2 + 4 + j * 8, 0);
}
/** A prospector's or soldier's tent with his things. */
function tentSpot(b, x, z, f, v) { b.put('wwtent', x, z, f, { v }); b.put(b.pick(['wwbarrel', 'wwcrates', 'wwsack']), x + 14, z + 9, 1); b.put(b.pick(['wwbucket', 'wwlantern', 'wwbottle']), x - 13, z + 10, 0); }

// ---- The places ------------------------------------------------------------------------
// F: the front that looks south on the map, where the camera is
const PLACES = {
  town(b) {
    const c = WEST_COLORS, rng = b.rng;
    b.round(-4, 0, 376, 340, 60, c.yard); b.round(-6, 0, 382, 62, 20, c.dust); b.rect(160, 0, 54, 96, c.dust);
    for (const s of [-1, 1]) {
      b.round(0, s * 128, 320, 62, 24, c.dark);
      b.rect(-22, s * 37, 330, 27, c.woodDark); b.rect(-22, s * 37, 329, 25, c.wood);
      for (let i = 0; i < 27; i++) b.rect(-180 + i * 12.2, s * 37, 0.7, 25, c.woodDark);
      for (const x of [-120, 10, 120]) b.rect(x, s * 92, 11, 60, c.trail);
    }
    for (const q of [-9, -5, 5, 9]) b.line([[-190, q], [140, q * 1.1]], 1.3, c.trail);
    const walk = b.loop([[-184, -27], [136, -27], [136, 27], [-184, 27]], 9, 2.7), len = 2 * 320 + 2 * 54;
    for (let i = 0; i < 8; i++) b.P.mover({ name: b.pick(FOLK), loop: walk, s: (i + rng() * 0.7) * len / 8, speed: (i % 2 ? 1 : -1) * (6 + rng() * 2.5), walk: true });
    const roll = b.loop([[-178, -4], [130, -4], [130, 4], [-178, 4]], 4, 1.9);
    for (let i = 0; i < 2; i++) b.P.mover({ name: 'wwtumble', loop: roll, s: rng() * 600, speed: 15, walk: true, headX: true, roll: 1.9 });

    b.put('wwchurch', 164, 0, W);
    // the two rows of false fronts
    b.put('wwstagecoach', 104, 13.5, PI); b.put('wwwagon', -104, -13.5, 0);
    const rows = b.shuffle([['wwsaloon', 'wwbank', 'wwhotel'], ['wwsaloon', 'wwhotel', 'wwsaloon']]);
    const extra = b.shuffle(['wwjail', 'wwbarber', 'wwbarber', 'wwbarber']), look = { wwstore: rng() * 3 | 0, wwsaloon: rng() * 2 | 0, wwbarber: rng() * 2 | 0, wwhotel: rng() * 2 | 0 };
    rows.forEach((big, i) => {
      const s = i ? 1 : -1, small = b.shuffle(['wwstore', 'wwstore', 'wwstore', extra[i * 2], extra[i * 2 + 1]]), l = [];
      b.shuffle(big).forEach((n, j) => { l.push(small[j * 2], n); if (small[j * 2 + 1] && j < 2) l.push(small[j * 2 + 1]); });
      const sum = l.reduce((a, n) => a + 2 * WEST_SIZES[n][0], 0), gap = Math.max(0.7, (322 - sum) / (l.length - 1));
      let x = -184;
      for (const n of l) {
        const r = WEST_SIZES[n][0];
        b.put(n, x + r, s * (31 + r), s < 0 ? S : N, { v: look[n] !== undefined ? look[n]++ : 0 });
        if (rng() < 0.75) b.put(b.pick(['wwbarrel', 'wwcrates', 'wwlantern', 'wwbarrel']), x + 2 * r + gap / 2, s * 33.5, s < 0 ? S : N);
        x += 2 * r + gap;
      }
      for (const q of [-150, -78, -10, 62]) { const a = q + b.jit(10); if (rng() < 0.75) tied(b, a, s * 20.6, 1 + (rng() * 3 | 0), s < 0 ? N : S); else b.put('wwtrough', a, s * 20, 0); b.put('wwlantern', a + 11, s * 21.4, W); b.put(b.pick(['wwbarrel', 'wwbucket', 'wwsack']), a - 11, s * 21, 0); }
      for (const q of [-114, -44, 26, 96]) b.put(b.pick(['wwcrates', 'wwbarrel', 'wwsign', 'wwbottle']), q + b.jit(8), s * (17 + rng() * 4), b.look('wwsign', s < 0 ? S : N));
    });
    b.group(116, -14, ['wwcowboy', 'wwlady', 'wwcowboy']);
    b.each('wwsign', [[-187, 16], [-187, -16]], W);
    // a little something round the player's feet
    b.flock(19, 14, 3, 'wwhen'); b.flock(-20, -14, 3, 'wwhen'); b.each('wwbucket', [[22, -13], [-24, 11]]); b.each('wwtumble', [[34, -11], [-36, 12]]); b.each('wwsack', [[-15, 15], [14, -15]]); b.each('wwbarrel', [[38, 14], [-40, -13]]);
    // behind the shops: homes, stables, yards
    for (const s of [-1, 1]) {
      const kinds = b.shuffle(['home', 'stable', 'yard', 'home', 'stable', 'home']);
      let x = -172;
      kinds.forEach((k, i) => {
        const w = k === 'stable' ? 62 : 52, m = x + w / 2; x += w + 3;
        if (k === 'stable') { b.put('wwstable', m, s * 139, b.south); b.each('wwhay', [[m - 22, s * 168], [m + 21, s * 169]]); b.put('wwtrough', m, s * 171, 0); return; }
        if (k === 'yard') { b.put('wwwatertower', m - 12, s * 128, b.south); b.put('wwwindpump', m + 12, s * 150, b.south); goods(b, m + 12, s * 122, 5); b.put('wwwagon', m, s * 170, 0); return; }
        b.put('wwhouse', m, s * (132 + b.jit(4)), b.south, { v: i }); b.row('wwfence', [m - 22, s * 158], [m + 22, s * 158], 14.6, 0);
        if (rng() < 0.5) garden(b, m, s * 172, 36, 16); else { b.flock(m - 8, s * 169, 4, 'wwhen'); b.put(b.pick(['wwhay', 'wwhorse']), m + 12, s * 168, 0); }
        b.put(b.pick(['wwbarrel', 'wwbucket', 'wwsack']), m + 19, s * 138, 0); b.put(b.pick(FOLK), m - 19, s * 140, rng() * 6);
      });
      // back lots between the shops and the homes
      b.shuffle([-150, -96, -40, 18, 74, 128]).forEach((q, i) => {
        const a = q + b.jit(8), z = s * (101 + b.jit(5));
        if (i < 2) { b.put('wwwagon', a, z, b.jit(0.5) + (rng() < 0.5 ? PI : 0), { v: i }); b.put('wwcrates', a + 2, z + 11, 0.4); } else if (i === 2) { b.put('wwstagecoach', a, z, b.jit(0.3)); b.put('wwhay', a + 20, z, 0); }
        else if (i === 3) { b.scatter(['wwhorse'], a, z, 15, 5); b.put('wwtrough', a, z + s * 15, 0); } else if (i === 4) { b.scatter(['wwhay', 'wwhay', 'wwcactus'], a, z, 15, 6); b.flock(a + 18, z, 3, 'wwhen'); } else { b.put('wwtent', a, z, b.south, { v: 2 }); b.put('wwcactus', a + 19, z + 5, 0); b.put('wwbarrel', a - 15, z + 4, 0); }
      });
    }
  },

  station(b, k) {
    const c = WEST_COLORS, F = b.south, rng = b.rng, zs = k.stationZ - WEST_MID, z1 = k.out ? 196 : 138;
    b.round(0, 10, 330, 200, 40, c.yard); b.rect(0, 62, 300, 22, c.dust); b.rect(0, -40, 20, 180, c.dust); b.rect(0, k.out ? 120 : 84, 60, k.out ? 130 : 60, c.dust);
    specks(b, 168, 158, 84, c.dark, c.sage2);
    rails(b, [[-150, z1], [150, z1]]);
    b.put('wwstation', 0, zs, k.out ? N : S);
    // cars waiting on the siding
    b.put('wwengine', 112, z1, 0); b.each('wwcoach', [[72, z1], [37, z1]], 0); b.put('wwcoach', -62, z1, 0, { v: 2 }); b.put('wwcoach', -98, z1, 0, { v: 2 }); b.put('wwhandcar', -132, z1, 0);
    b.put('wwhotel', -104, 14, F); b.put('wwsaloon', 104, 12, F); b.put('wwstable', -118, -104, F); b.put('wwbank', 62, -20, F); b.put('wwstable', 120, -106, F);
    b.put('wwstore', -52, 10, F); b.put('wwstore', -46, -40, F, { v: 1 }); b.put('wwbarber', 148, 42, F); b.put('wwhouse', -150, 54, F); b.put('wwhouse', 66, -76, F, { v: 1 }); b.put('wwwatertower', 54, 42, F); b.put('wwwatertower', -52, 44, F, { v: 1 });
    b.put('wwstagecoach', -24, 70, 0); b.put('wwstagecoach', 28, 84, PI); b.put('wwwagon', -66, -98, 0.3); b.put('wwwagon', 70, -116, 0); b.put('wwwagon', -116, 72, 0);
    for (const s of [-1, 1]) { tied(b, s * 84, 52, 3, F); goods(b, s * 30, 42, 7); goods(b, s * 132, k.out ? 104 : 84, 6); b.put('wwlantern', s * 16, 20, 0); b.put('wwlantern', s * 16, -60, 0); b.row('wwfence', [s * 20, -140], [s * 90, -140], 14.6, 0); }
    b.group(0, 46, ['wwcowboy', 'wwlady', 'wwlady']); b.group(-14, -10, FOLK); b.group(78, 74, ['wwlady', 'wwcowboy']); b.put('wwsign', 16, 0, 0); b.flock(-86, -66, 5, 'wwhen'); b.put('wwwindpump', 30, -112, F);
    b.each('wwhay', [[-84, -128], [-152, -74], [84, -96]]); b.scatter(['wwcactus', 'wwagave'], 148, -44, 18, 5); b.scatter(['wwpricklypear', 'wwcactus'], -156, -20, 16, 5);
    if (k.out) { b.put('wwstore', -96, 112, F, { v: 2 }); b.put('wwhouse', 92, 112, F, { v: 2 }); b.put('wwtent', 44, 118, F); b.put('wwtent', -44, 118, F); b.put('wwstagecoach', -140, 148, 0); tied(b, 62, 150, 2, F); b.scatter(['wwbarrel', 'wwcrates', 'wwsack'], 0, 130, 24, 8); b.scatter(['wwcactus', 'wwagave', 'wwrock'], 150, 130, 22, 6); }
  },

  ranch(b) {
    const c = WEST_COLORS, F = b.south;
    b.round(-10, -6, 320, 300, 50, c.yard); b.round(-62, 42, 156, 112, 8, c.dust); b.stripes(88, 70, 96, 74, 8, c.hay, 0xd9b04c); b.line([[-10, -170], [0, -90], [-40, -30]], 18, c.trail);
    specks(b, 168, 158, 84, c.sage2, c.dark, c.sage);
    patch(b, -90, 60, 34, 22, c.sage2); patch(b, -30, 26, 26, 18, c.sage);
    corral(b, -62, 42, 150, 106, true);
    b.scatter(['wwlonghorn', 'wwlonghorn', 'wwlonghorn', 'wwcalf'], -62, 46, 46, 17); b.put('wwtrough', -62, 84, 0); b.put('wwtrough', -120, 42, E);
    b.put('wwstable', -116, -58, F, { v: 0 }); b.put('wwstable', -52, -66, F, { v: 1 }); b.put('wwstable', 62, -4, F, { v: 0 }); b.put('wwstable', 130, -112, F, { v: 1 });
    b.put('wwhouse', 42, -74, F, { v: 1 }); b.put('wwhouse', 84, -78, F, { v: 2 }); b.put('wwwindpump', 24, 24, F); b.put('wwwatertower', 24, -34, F); b.put('wwsaloon', -138, -126, F, { v: 1 });
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) b.put('wwhay', 56 + i * 20, 48 + j * 18, b.jit(0.3));
    corral(b, -66, -126, 92, 46, true); b.scatter(['wwhorse', 'wwhorse', 'wwcalf'], -66, -126, 26, 7);
    b.put('wwwagon', 112, 8, 0.4); b.put('wwwagon', 16, 108, 0); b.put('wwstagecoach', 74, -122, 0); b.put('wwtent', 30, 142, F); b.put('wwwagon', -128, 130, 0); b.put('wwwagon', 138, 24, 1);
    b.flock(54, -46, 7, 'wwhen'); b.flock(98, -52, 5, 'wwhen'); garden(b, 112, -42, 46, 22); b.row('wwfence', [90, -56], [136, -56], 14.6, 0); goods(b, -4, -62, 7); goods(b, 92, -24, 6);
    tied(b, 62, -46, 3, F); b.group(-4, -20, FOLK); b.group(36, 56, ['wwcowboy', 'wwcowboy']); b.group(-96, -94, ['wwcowboy', 'wwlady']); b.each('wwlantern', [[12, -74], [-10, -112], [28, 4]]); fire(b, -4, 142, 3);
    b.scatter(['wwcactus', 'wwagave', 'wwpricklypear'], -76, 134, 26, 9); b.scatter(['wwcactus', 'wwrock', 'wwskull'], 150, -58, 18, 5); b.scatter(['wwsack', 'wwbucket', 'wwbarrel'], 30, -112, 18, 7);
  },

  mine(b) {
    const c = WEST_COLORS, F = b.south, rng = b.rng;
    patch(b, 0, -10, 176, 160, c.red); patch(b, -70, 40, 84, 78, c.redDark); patch(b, 90, -60, 60, 50, c.redDark); b.round(0, 0, 300, 26, 10, c.trail); b.rect(0, -84, 22, 166, c.trail);
    specks(b, 168, 158, 84, c.dark, 0x9a5532);
    // carts going round between the shafts
    const pts = [[-118, 22], [58, 22], [58, 66], [-118, 66]], loop = b.loop(pts, 18, 5.6);
    rails(b.P.zone('rails', 0, 0), thin(sampleLoop(b.P.loops[loop], 3)), true);
    for (let i = 0; i < 4; i++) b.P.mover({ name: 'wwminecart', loop, s: i * 17 + rng() * 2, speed: 11 });
    b.put('wwminehead', -84, 104, F); b.put('wwminehead', -12, 102, F); b.put('wwminehead', 104, -72, F); b.put('wwminehead', -140, 138, F);
    b.put('wwsaloon', -58, -52, F, { v: 1 }); b.put('wwbank', 42, -46, F); b.put('wwstore', -104, -44, F, { v: 1 }); b.put('wwstable', -126, -112, F, { v: 1 }); b.put('wwjail', 84, -18, F); b.put('wwstable', 140, -20, F, { v: 0 });
    for (let i = 0; i < 4; i++) tentSpot(b, -74 + i * 32 + (i > 1 ? 24 : 0), -112 + b.jit(4), F, i);
    for (let i = 0; i < 2; i++) tentSpot(b, 92 + i * 36, 34, F, i + 1); b.put('wwtent', -146, 2, F, { v: 1 }); b.put('wwbutte', 52, 118, F); b.put('wwbutte', -148, 78, F, { v: 1 }); b.put('wwbutte', 148, -132, F);
    b.put('wwwatertower', 20, -16, F, { v: 1 }); b.put('wwwagon', -28, -12, 0); b.put('wwwagon', 54, 2, PI); b.put('wwhandcar', -70, 40, 0); b.each('wwminecart', [[86, 74], [102, 78], [-130, -12]], 0.2);
    b.scatter(['wwrock', 'wwrock', 'wwoutcrop', 'wwcrates'], 44, 84, 16, 4); b.scatter(['wwrock', 'wwoutcrop'], 136, 74, 20, 4); b.scatter(['wwrock', 'wwagave'], -30, 44, 34, 9); b.scatter(['wwrock', 'wwpricklypear', 'wwagave'], 140, -92, 18, 6);
    goods(b, -112, -8, 8); goods(b, 68, -84, 7); goods(b, 10, -58, 7); goods(b, -92, 44, 5); goods(b, 24, 46, 4); b.each('wwlantern', [[-14, -24], [-14, -96], [70, 12], [-124, 84]]); 
    b.group(-2, -40, FOLK); b.group(78, 50, ['wwcowboy', 'wwcowboy']); b.group(-82, -14, ['wwcowboy', 'wwcowboy', 'wwlady']); b.group(-48, 76, ['wwcowboy', 'wwcowboy']); tied(b, -60, -82, 3, F); fire(b, 42, -140, 4); b.scatter(['wwbottle', 'wwbucket', 'wwsack', 'wwskull'], -40, -140, 30, 9);
    b.scatter(['wwcactus', 'wwpricklypear', 'wwdeadtree'], 8, 148, 26, 6);
  },

  // By the water. The creek is laid by planWest, before anything else
  camp(b, k) {
    const F = b.south, c = WEST_COLORS, [px, pz] = k.pond;
    for (const [x, z, a, d] of [[-90, -60, 70, 56], [70, -90, 76, 48], [-100, 70, 54, 50], [90, 70, 50, 46]]) { patch(b, x, z, a, d, c.sage); patch(b, x + 8, z + 4, a * 0.6, d * 0.6, c.sage2); }
    b.put('wwstore', -6, -64, F, { v: 1 });
    for (const [x, z, n] of [[-86, -66, 6], [74, -84, 6]]) {          // two rings of tipis
      b.disc(x, z, 20, c.dust); fire(b, x, z, 4);
      for (let i = 0; i < n; i++) { const t = (i + 0.3 + b.jit(0.12)) / n * 6.28, r = 44 + b.jit(3); b.put('wwtipi', x + Math.sin(t) * r, z + Math.cos(t) * r, t + PI, { v: i }); b.put(b.pick(['wwbucket', 'wwsack', 'wwhay', 'wwbarrel']), x + Math.sin(t + 0.45) * 31, z + Math.cos(t + 0.45) * 31, t); }
      b.scatter(['wwbucket', 'wwsack', 'wwlady', 'wwcowboy'], x, z, 30, 6);
    }
    for (const [x, z] of [[-118, 62], [-84, 92], [104, 62], [84, 24], [-60, 26]]) b.put('wwtipi', x + b.jit(4), z + b.jit(4), F, { v: x & 3 });
    b.scatter(['wwhorse'], -2, -112, 30, 8); b.scatter(['wwhorse', 'wwcalf'], -140, 14, 22, 6); b.scatter(['wwlonghorn', 'wwcalf'], 136, -6, 26, 7); b.row('wwfence', [-30, -142], [30, -142], 14.6, 0);
    b.ringOf(['wwagave', 'wwagave', 'wwpricklypear', 'wwrock', 'wwcactus'], px, pz, 47, 17); b.ringOf(['wwagave', 'wwhorse', 'wwlady', 'wwpricklypear'], px, pz, 58, 14); b.ringOf(['wwdeadtree', 'wwcactus'], px, pz, 70, 6);
    b.put('wwbutte', -146, -142, F); b.put('wwbutte', 148, 40, F, { v: 1 }); b.put('wwbutte', -146, 130, F); b.put('wwbutte', 146, -142, F, { v: 1 }); goods(b, -6, -40, 7); b.put('wwwagon', 4, -128, 0.2); b.put('wwwagon', -136, -18, 1.2);
    fire(b, -98, 30, 3); b.scatter(['wwrock', 'wwagave', 'wwskull'], 0, 130, 40, 9); b.scatter(['wwcactus', 'wwpricklypear', 'wwagave'], -146, -60, 24, 7); b.group(26, -38, FOLK); b.scatter(['wwcoyote', 'wwagave', 'wwcactus'], 118, 112, 24, 6);
  },

  canyon(b) {
    const c = WEST_COLORS, F = b.south;
    patch(b, 0, 0, 180, 176, c.red); patch(b, -50, -40, 112, 96, c.redDark); patch(b, 80, 60, 74, 62, c.redDark);
    specks(b, 168, 158, 84, 0x9a5532, c.dark, c.light);
    specks(b, 168, 158, 84, c.sage2, c.bank, c.dark);
    b.line(bend([[-170, 70], [-80, 52], [0, 62], [40, 10], [60, -70], [90, -170]], 7), 30, c.dark); b.line(bend([[-170, 70], [-80, 52], [0, 62], [40, 10], [60, -70], [90, -170]], 7), 15, c.light);   // dry river
    b.put('wwmesa', -76, -54, F); b.put('wwarch', 72, 62, F); b.put('wwminehead', 106, -24, F); b.put('wwminehead', -84, 142, F);
    b.each('wwbutte', [[-142, 30], [-4, 138], [16, -122], [132, -84], [152, 14], [-134, 102], [-146, -136], [64, -144]], F); b.put('wwbutte', -46, 96, F, { v: 1 }); b.put('wwbutte', 106, -128, F, { v: 1 });
    b.each('wwoutcrop', [[-88, 34], [20, -60], [148, -40], [-20, -128], [-112, -118], [36, 122], [124, 128]], b.jit(3));
    b.scatter(['wwrock'], -66, 30, 34, 4); b.scatter(['wwrock', 'wwcactus'], 92, -44, 30, 6); b.scatter(['wwrock', 'wwagave', 'wwpricklypear'], 86, 76, 22, 7); b.scatter(['wwrock', 'wwagave'], 30, 30, 30, 8);
    tentSpot(b, 62, -92, F, 2); tentSpot(b, 36, -12, F, 0); tentSpot(b, -24, 64, F, 1); fire(b, 62, -60, 3);
    b.scatter(['wwskull', 'wwcoyote', 'wwpricklypear', 'wwagave', 'wwtumble'], 20, 80, 46, 14); b.scatter(['wwskull', 'wwpricklypear', 'wwagave', 'wwbottle'], 46, -106, 40, 14); b.scatter(['wwpricklypear', 'wwagave', 'wwskull', 'wwcoyote'], -110, 70, 40, 14); b.scatter(['wwpricklypear', 'wwagave', 'wwtumble'], -60, -146, 50, 12);
    b.scatter(['wwdeadtree', 'wwcactus'], 0, 20, 60, 6); b.scatter(['wwcactus', 'wwdeadtree'], 110, -100, 60, 5); goods(b, 82, -10, 6); b.group(70, 20, ['wwcowboy', 'wwcowboy']); b.put('wwwagon', 14, 24, 0.5); b.put('wwhandcar', 78, -2, 1); b.scatter(['wwpricklypear', 'wwagave', 'wwskull', 'wwsack'], 140, -120, 30, 7);
  },

  fort(b) {
    const c = WEST_COLORS, F = b.south, x = -8, z = 18;
    b.round(0, 0, 320, 310, 60, c.yard); b.disc(x, z, 84, c.trail); b.disc(x, z, 78, c.dust); b.line([[0, -170], [x, -90], [x, z - 50]], 20, c.trail);
    specks(b, 168, 158, 84, c.dark, c.sage2);
    b.put('wwfort', x, z, F);
    const loop = b.loop(squarePts(x, z, 69), 69, 3.4);               // the patrol
    for (let i = 0; i < 4; i++) b.P.mover({ name: 'wwrider', loop, s: i * 15 + 20, speed: 12, walk: true, headX: true });
    for (let i = 0; i < 5; i++) { b.put('wwtent', -124 + i * 27, -108, F, { v: 1 }); b.put('wwtent', -124 + i * 27, -140, F, { v: 1 }); if (i < 4) b.put(b.pick(['wwbarrel', 'wwcrates', 'wwlantern', 'wwsack']), -110.5 + i * 27, -123, 0); }
    b.put('wwstable', 112, -116, F, { v: 0 }); b.put('wwstable', 118, 20, F, { v: 1 }); b.put('wwsaloon', -124, 104, F); b.put('wwhouse', -132, -62, F, { v: 0 }); b.put('wwhouse', 128, -46, F, { v: 1 }); b.put('wwstore', -76, 128, F); b.put('wwstore', 82, -72, F, { v: 2 });
    b.put('wwwatertower', -88, -62, F, { v: 1 }); b.put('wwwindpump', 92, 74, F); b.put('wwwatertower', 60, 110, F);
    b.each('wwwagon', [[-36, 118], [22, 112], [54, -132], [-138, 44]], 0); b.put('wwstagecoach', 30, -84, 0); b.put('wwbutte', 4, 148, F); b.put('wwbutte', -148, 148, F, { v: 1 });
    corral(b, 110, 62, 62, 34, true); b.scatter(['wwhorse'], 110, 62, 16, 5); tied(b, -120, 12, 3, F); tied(b, -122, -24, 2, F); tied(b, 46, -106, 3, F);
    for (const [q, r, n] of [[-60, -76, 7], [44, -60, 6], [-94, 76, 6], [72, 84, 6], [84, -150, 5]]) goods(b, q, r, n); fire(b, 74, -144 + 30, 4); fire(b, -146, -94, 3); fire(b, -50, 104, 2);
    b.group(-20, -76, ['wwcowboy', 'wwcowboy', 'wwcowboy']); b.group(14, -70, ['wwcowboy', 'wwlady']); b.group(-104, 62, FOLK); b.each('wwlantern', [[-22, -92], [6, -92], [-22, -56], [6, -56]]); b.each('wwhay', [[146, -88], [148, 46], [78, -100]]);
    b.scatter(['wwpricklypear', 'wwagave', 'wwcactus'], 30, 142, 32, 6); b.scatter(['wwagave', 'wwcactus', 'wwrock'], -148, -6, 14, 4); b.scatter(['wwagave', 'wwpricklypear', 'wwskull'], 148, -4, 14, 5); b.scatter(['wwsack', 'wwbucket', 'wwbarrel'], -50, -94, 50, 6);
  },

  wagons(b) {
    const c = WEST_COLORS, F = b.south, x = -24, z = 10;
    patch(b, 0, 0, 170, 160, c.sage); patch(b, x, z, 104, 100, c.dust); b.ring(x, z, 52, 72, c.trail); b.line([[-10, -170], [-30, -100], [x, z - 60]], 16, c.trail);
    specks(b, 168, 158, 84, c.sage2, c.bank, c.dark);
    for (let i = 0; i < 13; i++) { const t = (i + 0.5) / 14 * 6.28 + PI; b.put('wwwagon', x + Math.sin(t) * 62, z + Math.cos(t) * 62, b.look('wwwagon', t + E), { v: i }); }   // the circle, open towards the trail
    fire(b, x, z, 6); for (const [q, r] of [[-26, -18], [28, 16], [-10, 32]]) fire(b, x + q, z + r, 3); b.scatter(['wwsack', 'wwbucket', 'wwlady', 'wwbarrel', 'wwcrates', 'wwcowboy'], x, z, 42, 15); b.scatter(['wwhen'], x + 18, z - 22, 10, 4);
    for (let i = 0; i < 6; i++) { const t = i / 6 * 4.4 - 0.9; b.put('wwtent', x + Math.sin(t) * 98, z + Math.cos(t) * 98, F, { v: i }); b.put(b.pick(['wwcrates', 'wwbarrel', 'wwlantern']), x + Math.sin(t + 0.17) * 92, z + Math.cos(t + 0.17) * 92, 0); }
    b.put('wwstable', 116, -106, F, { v: 1 }); b.put('wwhotel', 60, -106, F, { v: 1 }); b.put('wwstore', 88, -56, F, { v: 2 }); b.put('wwstore', 130, -52, F, { v: 0 }); b.put('wwbarber', -62, -124, F); b.put('wwwatertower', -14, -130, F); b.put('wwsaloon', -106, -118, F, { v: 0 }); b.put('wwstable', -134, -66, F);
    corral(b, 112, 40, 76, 62, true); b.scatter(['wwlonghorn', 'wwlonghorn', 'wwcalf', 'wwhorse'], 112, 40, 26, 8); b.put('wwwindpump', 78, 92, F);
    tied(b, 56, -72, 3, F); tied(b, 106, -78, 2, F); goods(b, 116, -28, 7); goods(b, -84, -86, 7); goods(b, 36, -96, 5); b.group(-36, -98, FOLK); b.group(64, -46, ['wwlady', 'wwlady', 'wwcowboy']); b.put('wwstagecoach', 18, -146, 0); b.each('wwlantern', [[-14, -76], [-48, -80], [40, -62]]);
    b.put('wwbutte', -146, 142, F); b.put('wwbutte', 52, 142, F, { v: 1 }); b.scatter(['wwcactus', 'wwagave', 'wwpricklypear', 'wwrock'], -144, 60, 26, 9); b.scatter(['wwcactus', 'wwrock', 'wwagave', 'wwskull'], 6, 142, 26, 8); b.scatter(['wwhorse', 'wwlonghorn'], -126, -8, 20, 5); b.scatter(['wwagave', 'wwpricklypear'], 120, 88, 20, 6);
  },

  // An old mission village under its own mesa
  mission(b) {
    const c = WEST_COLORS, F = b.south;
    b.round(0, -40, 320, 220, 50, c.yard); b.disc(-34, -48, 46, c.dust); b.ring(-34, -48, 20, 24, c.trail); patch(b, 30, 96, 110, 62, c.red); b.line([[-34, -170], [-34, -90]], 20, c.trail); b.rect(40, -48, 130, 16, c.dust);
    specks(b, 168, 158, 84, c.dark, c.sage2);
    b.put('wwmesa', 42, 100, F); b.put('wwchurch', -34, 14, F); b.put('wwhotel', -102, -36, F, { v: 1 }); b.put('wwsaloon', 42, -84, F); b.put('wwbank', 42, -14, F); b.put('wwstable', 112, -106, F); b.put('wwstable', -122, 76, F, { v: 1 });
    b.put('wwtrough', -34, -48, 0); b.ringOf(['wwagave', 'wwpricklypear', 'wwagave', 'wwlantern'], -34, -48, 14, 8); b.ringOf(FOLK, -34, -48, 30, 7);
    b.put('wwhouse', -84, -94, F, { v: 0 }); b.put('wwhouse', -124, -98, F, { v: 1 }); b.put('wwhouse', 98, -14, F, { v: 2 }); b.put('wwhouse', 138, -24, F, { v: 0 }); b.put('wwhouse', 4, -140, F, { v: 2 }); b.put('wwstore', 92, -52, F, { v: 1 }); b.put('wwsaloon', -143, 10, F, { v: 1 }); b.put('wwbarber', 8, -102, F); b.put('wwwatertower', 128, -60, F, { v: 1 }); b.put('wwjail', -66, 46, F);
    garden(b, -104, -138, 72, 32); garden(b, -60, 84, 40, 30); garden(b, 142, 14, 30, 30); b.row('wwfence', [-142, -118], [-66, -118], 14.6, 0); b.row('wwfence', [-84, 104], [-36, 104], 14.6, 0);
    b.put('wwwindpump', -90, 120, F); b.put('wwstagecoach', 34, -142, 0); b.put('wwwagon', 68, -134, 0); b.put('wwwagon', -130, 122, 0.5); b.put('wwwagon', 124, 42, 1.2); b.put('wwbutte', -146, 148, F); b.put('wwbutte', 136, 74, F, { v: 1 }); b.put('wwbutte', -52, 146, F, { v: 1 });
    tied(b, 42, -50, 3, F); tied(b, -100, 2, 2, F); goods(b, 72, -34, 6); goods(b, 74, -98, 7); goods(b, -146, 46, 6); b.group(0, -66, FOLK); b.group(70, -66, ['wwlady', 'wwcowboy']); b.flock(-92, 44, 6, 'wwhen'); b.flock(100, -76, 4, 'wwhen'); b.each('wwlantern', [[-20, -96], [-48, -96], [-14, 44]]);
    b.scatter(['wwcactus', 'wwrock', 'wwagave', 'wwskull'], -24, 100, 26, 9); b.scatter(['wwrock', 'wwcactus', 'wwpricklypear', 'wwoutcrop'], 110, 108, 30, 7); b.each('wwhay', [[148, -106], [-92, 82]]);
  },
};

// ---- Open desert ------------------------------------------------------------------------
// Small scenes, about 30 to every side: [how often, what stands there]
const WILD = [
  [3, b => { b.scatter(['wwcactus'], 0, 0, 22, 3 + (b.rng() * 2 | 0)); b.scatter(['wwpricklypear', 'wwagave', 'wwskull'], 0, 0, 27, 5); }],
  [3, b => { b.put('wwoutcrop', 0, 0, b.jit(3)); b.scatter(['wwrock'], 0, 0, 24, 2); b.scatter(['wwskull', 'wwpricklypear', 'wwagave', 'wwcoyote'], 0, 0, 26, 5); }],
  [4, b => { b.put('wwbutte', 0, 0, b.jit(1)); b.scatter(['wwrock', 'wwcactus'], 0, 0, 34, 3); b.scatter(['wwagave', 'wwpricklypear', 'wwtumble'], 0, 0, 36, 5); }],
  [1.6, b => { b.put('wwdeadtree', 0, 0, b.jit(3)); b.scatter(['wwskull', 'wwskull', 'wwagave', 'wwtumble', 'wwcoyote'], 0, 0, 22, 6); b.put('wwrock', 15, 8, 1); }],
  [3, b => { patch(b, 0, 0, 34, 24, WEST_COLORS.sage, b.jit(3)); b.scatter(['wwagave', 'wwagave', 'wwpricklypear', 'wwtumble'], 0, 0, 28, 9); b.put('wwcactus', 6, -9, 0); }],
  [2.4, b => { fire(b, 0, 0, 2); b.put('wwtent', 2, -23, b.south, { v: b.rng() * 3 | 0 }); b.put('wwhorse', 21, 2, 1); b.put('wwhorse', 22, 10, 1.3); goods(b, -21, 2, 4); }],
  [2.2, b => { b.put('wwwagon', 0, 0, b.jit(3)); b.scatter(['wwcrates', 'wwbarrel', 'wwsack', 'wwbottle', 'wwskull'], 4, 6, 20, 7); b.put('wwlonghorn', -16, 15, 0); }],
  [1.4, b => { b.scatter(['wwlonghorn', 'wwlonghorn', 'wwcalf'], 0, 0, 24, 5); b.put('wwrider', 20, -18, 2); b.scatter(['wwagave', 'wwskull'], 0, 0, 28, 3); }],
  [1.6, b => { b.put('wwhouse', 0, -12, b.south, { v: b.rng() * 3 | 0 }); b.put('wwwindpump', 22, 6, b.south); b.row('wwfence', [-22, 14], [10, 14], 14.6, 0); b.flock(-10, 7, 3, 'wwhen'); b.put('wwtrough', 20, 20, 0); b.put(b.pick(FOLK), 6, 8, 0); }],
];
const WILD_SUM = WILD.reduce((a, q) => a + q[0], 0);

// ---- The plan -----------------------------------------------------------------------------
/** An eight-sided path, half-width h, corners cut off by cuts, its long sides bent a little by mids. */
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

function planWest(rng) {
  rng = rng || Math.random;
  const P = makePlan(rng, { world: WEST_WORLD, sizes: WEST_SIZES, halfWidth: WEST_HALF_WIDTH, vehicles: WEST_VEHICLES });
  const c = WEST_COLORS, { pick, jit, shuffle } = P, B = WEST_MID, all = P.zone('desert', 0, 0);
  const builder = (name, x, z, ry, flip) => { const b = P.zone(name, x, z, { ry, flip }); b.P = P; b.south = flip < 0 ? ry : -ry; if (name !== 'wild') { const f = b.scatter; b.scatter = (names, px, pz, r, n) => f(names, px, pz, r, Math.ceil(n * 0.55)); } return b; };

  // Who goes where: the station beside the track north or south, the canyon in a corner
  const south = rng() < 0.5, sides = shuffle([0, 1, 2, 3].filter(i => i !== (south ? 0 : 2))), corners = shuffle([0, 1, 2, 3]);
  const rest = shuffle(['ranch', 'mine', 'camp', 'fort', 'wagons', 'mission']);
  const spots = [{ name: 'station', side: south ? 0 : 2 }, { name: 'canyon', corner: corners[0] }];
  rest.forEach((name, i) => spots.push(i < 3 ? { name, side: sides[i] } : { name, corner: corners[i - 2] }));
  const places = [];
  for (const q of spots) {                       // side 0 is south, then east, north, west; corner 0 is south-east
    const i = q.side !== undefined ? q.side : q.corner, quarter = i * PI / 2;
    const flip = rng() < 0.5 ? -1 : 1, s = [0, 1, 0, -1][i], k = [1, 0, -1, 0][i];
    if (q.side !== undefined) places.push({ name: q.name, side: true, b: builder(q.name, s * B, k * B, quarter, flip) });
    else places.push({ name: q.name, b: builder(q.name, (i < 2 ? 1 : -1) * B, (i === 0 || i === 3 ? 1 : -1) * B, quarter + (flip < 0 ? PI / 2 : 0), flip) });
  }
  const townTurn = pick([0, E, E, PI]), town = builder('town', 0, 0, townTurn, rng() < 0.5 ? -1 : 1);

  // ---- Everything that goes round, before anything stands in its way
  const cuts = [0, 1, 2, 3].map(() => 112 + rng() * 58), mids = [0, 1, 2, 3].map(() => jit(12) + 4), rings = [0, 1, 2, 3].map(() => 48 + rng() * 26);
  mids[south ? 2 : 0] = null;                    // the track runs straight past the station
  const railPts = octagon(WEST_RAIL, cuts, mids), longPts = octagon(WEST_TRAIL, cuts.map(q => q - 20), mids.map(m => m === null ? null : m));
  if (south) {                                   // the long trail goes round behind the station
    const i = longPts.findIndex(q => q[1] === WEST_TRAIL && q[0] > 0);
    longPts.splice(i + 1, 0, [230, WEST_TRAIL], [160, 498], [-160, 498], [-230, WEST_TRAIL]);
  }
  const rail = P.addLoop(railPts, 170, 7.6), long = P.addLoop(longPts, 90, 6), edge = P.addLoop(octagon(WEST_WORLD - 22, cuts.map(q => q + 24), mids.map(() => null)), 120, 2.9);
  const ringA = P.addLoop(octagon(WEST_RING - 7, rings, [null, null, null, null]), 60, 6), ringB = P.addLoop(octagon(WEST_RING + 7, rings.map(q => q + 8), [null, null, null, null]).reverse(), 60, 6);

  const railLen = P.loopLength(rail), first = rng() * railLen;
  for (let t = 0; t < 3; t++) {                  // engine in front, the rest coupled on behind it
    let s = first + t * railLen / 3 + jit(60);
    const cars = 4 + (rng() < 0.4), freight = t === 2;
    P.mover({ name: 'wwengine', loop: rail, s: (s + railLen) % railLen, speed: 34, train: t, engine: true });
    s -= 20.5 + 16.5 + 0.6;
    for (let i = 0; i < cars; i++, s -= 33.6) P.mover({ name: 'wwcoach', loop: rail, s: (s + 2 * railLen) % railLen, speed: 34, train: t, v: freight || i === cars - 1 ? 2 : t });
  }
  const longLen = P.loopLength(long), herd = rng() * longLen;
  P.mover({ name: 'wwrider', loop: long, s: herd % longLen, speed: 13 });
  for (let i = 0; i < 8; i++) P.mover({ name: i % 4 === 3 ? 'wwcalf' : 'wwlonghorn', loop: long, s: (herd - 20 - i * 17.5 + longLen) % longLen, speed: 13 });
  P.mover({ name: 'wwrider', loop: long, s: (herd - 162 + longLen) % longLen, speed: 13 });
  for (let i = 1; i < 6; i++) P.mover({ name: ['', 'wwstagecoach', 'wwwagon', 'wwrider', 'wwstagecoach', 'wwwagon'][i], loop: long, s: (herd + i * (longLen - 200) / 6.2) % longLen, speed: 13 });
  for (const [loop, n] of [[ringA, 3], [ringB, 4]]) { const len = P.loopLength(loop), s = rng() * len; for (let i = 0; i < n; i++) P.mover({ name: pick(i % 2 ? ['wwrider'] : ['wwstagecoach', 'wwwagon']), loop, s: (s + (i + jit(0.2)) * len / n + len) % len, speed: 22 }); }
  const edgeLen = P.loopLength(edge);
  for (let i = 0; i < 6; i++) P.mover({ name: 'wwtumble', loop: edge, s: (i + rng() * 0.8) * edgeLen / 6, speed: 17, walk: true, headX: true, roll: 1.9 });

  // Side trails from the corners of the ring out to the long trail, each with riders
  const turn = rng() < 0.5, sidings = [0, 1, 2, 3].map(i => {
    const b = P.zone('trail', 0, 0, { ry: i * PI / 2, flip: turn ? 1 : -1 }), x = 196;
    const loop = b.loop([[x - 6, 232], [x + 6, 232], [x + 6, 490], [x - 6, 490]], 6, 3.2), len = P.loopLength(loop);
    for (let j = 0; j < 1 + (i % 2); j++) P.mover({ name: 'wwrider', loop, s: rng() * len * 0.45 + j * len / 2, speed: 15, walk: true, headX: true });
    return b;
  });

  // The creek: in from the desert, through the waterhole of the tipi camp and out again
  const camp = places.find(q => q.name === 'camp'), pond = camp.side ? [0, 22] : [6, 6];
  const bed = camp.side ? [[-190, 330], [-168, 214], [-150 + jit(12), 160], [-76 + jit(12), 112], [-50, 54], pond, [48, 58], [70 + jit(12), 112], [132 + jit(12), 150], [152, 214], [186, 330]]
    : [[330, -120], [214, -92], [150, -64 + jit(10)], [92, -34 + jit(12)], [50, 10], pond, [0, 54], [-38 + jit(12), 96], [-50 + jit(10), 150], [-84, 214], [-120, 330]];
  const creek = bend(bed, 8).map(q => camp.b.at(q[0], q[1]));
  creek.forEach((q, i) => { if (i % 2 === 0) P.keepOut(q[0], q[1], 10.5); });
  camp.b.keepOut(pond[0], pond[1], 39);

  // ---- Where everybody starts
  const playerSpawn = [0, 0], gaps = [];
  for (let i = 0; i < 4; i++) for (const s of [-1, 1]) { const t = i * PI / 2, a = s * 196, d = 372 + jit(70); gaps.push([Math.round(a * Math.cos(t) + d * Math.sin(t)), Math.round(-a * Math.sin(t) + d * Math.cos(t))]); }
  const botSpawns = shuffle(gaps).filter(q => creek.every(w => Math.hypot(w[0] - q[0], w[1] - q[1]) > 24)).slice(0, 7);
  P.keepOut(0, 0, 12); for (const [x, z] of botSpawns) P.keepOut(x, z, 12);

  // ---- The ground, far to near
  paintDesert(P, all, rng);
  creek.length && paintCreek(all, creek, camp.b, pond);
  const track = sampleLoop(P.loops[rail], 8), road = sampleLoop(P.loops[long], 8);
  const bridge = (l, wide) => { const run = l.filter(q => creek.some(w => Math.hypot(w[0] - q[0], w[1] - q[1]) < 17)); run.forEach((q, i) => { if (i % 2 === 0) all.disc(q[0], q[1], wide / 2 + 1.5, c.woodDark); }); run.forEach((q, i) => { if (i % 2 === 0) all.disc(q[0], q[1], wide / 2, c.wood); }); };
  for (const b of sidings) trail(b, [[196, 206], [190, 290], [203, 390], [194, 470], [196, 556]], 20);
  trail(all, thin(road), 17, true); bridge(road, 25);
  trail(all, thin(sampleLoop({ pts: octagon(WEST_RING, rings.map(q => q + 4), [null, null, null, null]), radius: 60 }, 6)), 32, true);
  rails(all, thin(track), true, () => bridge(track, 21));

  // ---- The places, the town, and the desert between them
  for (const q of places) PLACES[q.name](q.b, q.name === 'station' ? { out: !south, stationZ: south ? 572 : 626, } : { pond });
  PLACES.town(town);
  const wild = [];
  for (const [x, z] of P.scan(0, 0, WEST_WORLD - 30, 64)) {
    if (P.items.length + P.movers.length > 1400) break;
    if (Math.max(Math.abs(x), Math.abs(z)) < 215 || wild.some(q => Math.hypot(q[0] - x, q[1] - z) < 50) || P.items.some(o => Math.hypot(o.x - x, o.z - z) < WEST_SIZES[o.name][0] + 17)) continue;
    let t = rng() * WILD_SUM, i = 0;
    while (t > WILD[i][0]) t -= WILD[i++][0];
    wild.push([x, z]); WILD[i][1](builder('wild', x, z, rng() * 6.28, 1));
  }
  const small = ['wwagave', 'wwpricklypear', 'wwcactus', 'wwskull', 'wwtumble', 'wwrock'];
  P.fairStarts(botSpawns.concat([playerSpawn]), small.concat(['wwbarrel', 'wwhay', 'wwsack']));
  P.fillCells(small);

  const zones = [{ zone: 'town', x: 0, z: 0, ry: townTurn }].concat(places.map(q => ({ zone: q.name, x: q.b.at(0, 0)[0], z: q.b.at(0, 0)[1] })));
  return P.finish({ playerSpawn, botSpawns, zones });
}

/** Sand in several tones, dunes, cracked earth and sage, out past the edge. */
function paintDesert(P, b, rng) {
  const c = WEST_COLORS, R = WEST_WORLD + WEST_PAD, jit = P.jit;
  b.rect(0, 0, 2 * R + 400, 2 * R + 400, c.sand);
  for (const [x, z] of P.scan(0, 0, R, 210)) patch(b, x, z, 90 + rng() * 60, 50 + rng() * 40, rng() < 0.55 ? c.light : c.dark, jit(3));
  for (const [x, z] of P.scan(0, 0, R, 260)) patch(b, x, z, 60 + rng() * 40, 30 + rng() * 24, rng() < 0.5 ? c.sand : c.red, jit(3));
  for (const [x, z] of P.scan(0, 0, R, 150)) {     // dunes: a lit back and a dark hollow under the crest
    if (rng() < 0.35) continue;
    const l = 34 + rng() * 34, a = -0.35 + jit(0.45), h = l * (0.3 + rng() * 0.14), ca = Math.cos(a), sa = Math.sin(a), at = (u, v) => [x + u * ca - v * sa, z + u * sa + v * ca];
    const crest = bend([at(-l, h * 0.3), at(-l * 0.5, -h * 0.3), at(0, -h * 0.1), at(l * 0.5, -h * 0.35), at(l, h * 0.3)], 2);
    b.poly(crest.concat(bend([at(l, h * 0.3), at(l * 0.4, h * 0.5), at(-l * 0.4, h * 0.62), at(-l, h * 0.3)], 2)), c.dark);
    b.poly(crest.concat(bend([at(l, h * 0.3), at(l * 0.4, -h * 0.95), at(-l * 0.4, -h), at(-l, h * 0.3)], 2)), c.pale);
  }
  for (const [x, z] of P.scan(0, 0, R, 175)) {     // dry cracks
    if (rng() < 0.3) continue;
    let px = x, pz = z, a = rng() * 6.28; const l = [[x, z]];
    for (let i = 0; i < 7; i++) {
      a += jit(0.9); px += Math.cos(a) * (6 + rng() * 6); pz += Math.sin(a) * (6 + rng() * 6); l.push([px, pz]);
      if (i % 3 === 1) b.line([[px, pz], [px + Math.cos(a + 1.2) * 13, pz + Math.sin(a + 1.2) * 13]], 0.9, c.crack);
    }
    b.line(l, 1.5, c.crack);
  }
  for (const [x, z] of P.scan(0, 0, R, 190)) {     // sage
    if (rng() < 0.4) continue;
    patch(b, x, z, 22 + rng() * 16, 13 + rng() * 9, c.sage, jit(3));
    for (let i = 0; i < 6; i++) b.rect(x + jit(24), z + jit(13), 2 + rng() * 3, 1.6 + rng() * 1.6, c.sage2, rng() * 3);
  }
  for (const [x, z] of P.scan(0, 0, R, 70)) for (let i = rng() * 3 | 0; i < 2; i++) b.rect(x + jit(9), z + jit(9), 1.4 + rng() * 2, 1.2 + rng() * 1.4, i ? c.dark : c.redDark, rng() * 3);   // pebbles
}

function paintCreek(all, creek, b, pond) {
  const c = WEST_COLORS, [x, z] = pond;
  all.line(creek, 40, c.bank2); patch(b, x, z, 62, 58, c.bank2); all.line(creek, 31, c.bank); patch(b, x, z, 52, 49, c.bank);
  all.line(creek, 22, c.mud); b.disc(x, z, 39, c.mud);
  all.line(creek, 17, c.water); b.disc(x, z, 36, c.water); b.disc(x - 5, z - 4, 22, c.water2); b.disc(x - 2, z - 1, 19, c.water);
  all.line(beside(creek, 3), 1.6, c.water2, { dash: [13, 17] }); all.line(beside(creek, -4), 1.2, c.water2, { dash: [8, 25] });
}

return { planWest, WEST_SIZES, WEST_HALF_WIDTH, WEST_COLORS, WEST_PAD };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = { planWest, WEST_SIZES, WEST_HALF_WIDTH };
