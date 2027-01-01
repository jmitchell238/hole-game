// Items of the medieval map, part 2: houses, big buildings and landmarks.
// Part 1 (js/items/medieval.js) has the small things; the rules are the same.
// Timber walls are a dark box with plaster panels laid on it (k.panes).
(function () {
'use strict';

const PI = Math.PI, HALF = PI / 2;
const LIME = 0xcbbf9f, LIME_D = 0xa89a7c, LIME_L = 0xe0d6ba, GREY = 0x8d9097, GREY_D = 0x6f737d;
const SLATE = 0x4f6a8c, SLATE_D = 0x3c5474, TERRA = 0xc9633c, TERRA_D = 0xa64a29;
const THATCH = 0xd9ac4e, THATCH_D = 0xb98a35, STRAW = 0xecc763, BEAM = 0x5b3d28, PLASTER = 0xf1dfb8;
const RED = 0xc63a32, BLUE = 0x2f5fa8, GOLD = 0xe8ae3c, WHITE = 0xf7f0de, CREAM = 0xf1dfb8;
const WOOD = 0xa9733f, WOOD_L = 0xcb9858, WOOD_D = 0x74492a, IRON = 0x3c4350, STEEL = 0xb3bdc7;
const LEAF = 0x4f9d3a, LEAF_D = 0x387c33, LEAF_L = 0x7dbb41, SOIL = 0x6b4a30, LAWN = 0x6fa843;
const WATER = 0x3fa0d6, WATER_L = 0x8fd4f0, GLASS = 0x35597d, LIT = 0xffd06a, DARK = 0x332a2b, FIRE = 0xf26a1f;
const PINK = 0xea7f9f, VIOLET = 0x7d4f9f, GREEN = 0x2f8a5c, SAND = 0xe3c98f, PAVE = 0xc9bd9f;

// ---- Shared parts ----------------------------------------------------------------
/** Upright plate: a convex outline [[x, y], ...] in the plane facing south. */
function plate(k, pts, thick, color, z, o) {
  return k.prism(pts.map(([x, y]) => [x, -y]), thick, color, 0, -thick / 2, z, Object.assign({ rx: HALF }, o));
}
/** The same facing east or west: outline [[z, y], ...]. */
function plateX(k, pts, thick, color, x, o) {
  return k.prism(pts.map(([z, y]) => [y, z]), thick, color, x, -thick / 2, 0, Object.assign({ rz: HALF }, o));
}
function bar(k, x, y, x2, y2, z, t, dep, color) {
  const l = Math.hypot(x2 - x, y2 - y);
  k.box(l, t, dep, color, (x + x2) / 2, (y + y2) / 2 - t / 2, z, { rz: Math.atan2(y2 - y, x2 - x) });
}
/** Pitched roof with tile bands. alongZ: the ridge points at the viewer, and w is
 *  then the length along z. */
function roof(k, w, h, d, over, x, y, z, c, band, n, alongZ, end) {
  k.gable(w, h, d, c, x, y, z, { over, endColor: end, ry: alongZ ? HALF : 0 });
  if (k.lite) return;
  const Z = d / 2 + over, a = Math.atan2(h, Z), len = Math.hypot(h, Z), wide = w + over * 2 + 0.3;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.28) / n, out = Z * (1 - t) + Math.sin(a) * 0.1, up = y + h * t + Math.cos(a) * 0.1 - 0.25;
    for (const s of [1, -1]) {
      if (alongZ) k.box(len / n * 0.45, 0.5, wide, band, x + s * out, up, z, { rz: -s * a });
      else if (s > 0) k.box(wide, 0.5, len / n * 0.45, band, x, up, z + s * out, { rx: s * a });
    }
  }
  if (alongZ) k.box(1.3, 0.8, wide + 0.3, band, x, y + h - 0.45, z);
  else k.box(wide + 0.3, 0.8, 1.3, band, x, y + h - 0.45, z);
}
/** Timber-framed storey: dark box, plaster panels on all four sides. */
function timber(k, w, h, d, x, y, z, cols, side, rows, color, beam) {
  k.box(w, h, d, beam || BEAM, x, y, z);
  const o = (W, n) => ({ w: W, h, cols: n, rows, gap: 1.1, color, lit: 0 });
  k.panes('s', o(w, cols), x, y, z + d / 2); k.panes('e', o(d, side), x + w / 2, y, z); k.panes('w', o(d, side), x - w / 2, y, z);
  if (!k.lite) k.panes('n', o(w, cols), x, y, z - d / 2);
}
/** Leaded window with a dark frame. f: wall it is on; x, z: point on that wall. */
function win(k, f, x, y, z, w, h, cols, lit) {
  const d = 0.25, X = x + (f === 'e' ? d : f === 'w' ? -d : 0), Z = z + (f === 's' ? d : f === 'n' ? -d : 0);
  k.panes(f, { w, h, cols: cols || 2, rows: 1, gap: 0.5, color: GLASS, lit: lit === undefined ? 0.5 : lit, litColor: LIT, frame: WOOD_D }, X, y, Z);
}
/** A few odd stones in another shade scattered over a wall. */
function stones(k, f, w, h, x, y, z, n, color) {
  if (k.lite) return;
  for (let i = 0; i < n; i++) {
    const u = ((i * 0.618 + 0.21) % 1 - 0.5) * (w - 4), v = ((i * 0.382 + 0.13) % 1) * (h - 2), s = f === 's' || f === 'n';
    k.panes(f, { w: 2.2 + (i % 3) * 0.6, h: 1.3, gap: 0.01, color, lit: 0 }, x + (s ? u : 0), y + v, z + (s ? 0 : u));
  }
}
/** Pointed or round arch on a south wall: trim behind, then the opening. */
function arch(k, x, y, z, w, h, color, trim, o) {
  const q = (o && o.point) || 0.5, out = (m, H) => q > 0.6
    ? [[-m, 0], [m, 0], [m, H * 0.6], [0, H], [-m, H * 0.6]]
    : [[-m, 0], [m, 0], [m, H - m], [m * 0.6, H - m * 0.25], [0, H], [-m * 0.6, H - m * 0.25], [-m, H - m]];
  const at = pts => pts.map(([a, b]) => [a + x, b + y]), t = (o && o.trim) || 0.9;
  if (trim !== undefined && !k.lite) plate(k, at(out(w / 2 + t, h + t * 1.3)), 0.6, trim, z);
  plate(k, at(out(w / 2, h)), 0.7, color, z + 0.15);
}
/** Crenels along the edge of a w x d block whose top is at y. */
function crenels(k, w, d, y, x, z, color, nx, nz, s, sides) {
  const S = s || 2, f = sides || 'snew';
  const row = (n, len, put) => { if (k.lite) n = Math.max(2, Math.ceil(n / 2)); for (let i = 0; i < n; i++) put((i / (n - 1) - 0.5) * (len - S)); };
  if (f.includes('s')) row(nx, w, u => k.box(S, S, S * 0.8, color, x + u, y, z + d / 2 - S * 0.4));
  if (f.includes('n') && !k.lite) row(nx, w, u => k.box(S, S, S * 0.8, color, x + u, y, z - d / 2 + S * 0.4));
  if (f.includes('e')) row(nz, d, u => k.box(S * 0.8, S, S, color, x + w / 2 - S * 0.4, y, z + u));
  if (f.includes('w')) row(nz, d, u => k.box(S * 0.8, S, S, color, x - w / 2 + S * 0.4, y, z + u));
}
/** Pennant on a pole. */
function pennant(k, x, y, z, h, color, s) {
  const S = s || 1;
  k.cyl(0.28 * S, 0.34 * S, h, WOOD_L, x, y, z, { seg: k.lite ? 4 : 5 });
  k.prism([[0, -1.3 * S], [0, 1.3 * S], [5 * S, 0]], 0.5 * S, color, x + 0.2, y + h - 1.6 * S, z, { rx: HALF });
}
/** Hanging banner with a swallow tail on a south wall; y: its top edge. */
function banner(k, x, y, z, w, h, color, mark) {
  const a = w / 2, t = h * 0.2;
  if (k.lite) { k.box(w, h * 0.9, 0.5, color, x, y - h * 0.9, z); return; }
  for (const s of [-1, 1]) plate(k, [[x, y], [x + s * a, y], [x + s * a, y - h], [x, y - h + t]], 0.5, color, z);
  k.box(w + 1, 0.8, 1, GOLD, x, y - 0.4, z + 0.1);
  if (mark) k.box(w * 0.42, w * 0.42, 0.4, mark, x, y - h * 0.5, z + 0.3, { rz: PI / 4 });
}
/** Round tower: shaft, flared top, and a cone roof or crenels. */
function tower(k, x, z, r, h, o) {
  const seg = o.seg || 12, c = o.color || LIME, T = o.trim || LIME_D, q = k.lite ? undefined : seg;
  k.cyl(r, r * 1.08, h, c, x, 0, z, { seg: q }); if (!k.lite) k.cyl(r * 1.1, r * 1.2, h * 0.08, T, x, 0, z, { seg });
  k.cyl(r * 1.16, r * 1.02, h * 0.08, T, x, h - h * 0.06, z, { seg: q }); k.cyl(r * 1.16, r * 1.16, h * 0.08, c, x, h + h * 0.02, z, { seg: q, topColor: PAVE });
  const y = h * 1.1;
  if (o.roof !== undefined) {
    const H = o.cone || r * 1.9;
    if (k.lite) k.cyl(0, r * 1.3, H, o.roof, x, y, z);
    else {                                                                     // two bells of tile, a lighter tip
      k.cyl(r * 0.72, r * 1.34, H * 0.42, o.roof, x, y, z, { seg }); k.cyl(r * 0.8, r * 0.88, 0.7, o.band, x, y + H * 0.38, z, { seg });
      k.cyl(0, r * 0.72, H * 0.58, o.roof, x, y + H * 0.42, z, { seg }); k.ball(r * 0.13, GOLD, x, y + H - r * 0.1, z, { seg: 5 });
    }
    if (o.flag) pennant(k, x, y + H - 0.5, z, o.fh || 6, o.flag, o.fs || 1);
  } else {
    const n = k.lite ? 5 : o.n || 8, s = r * 0.42;
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n * PI * 2; k.box(s, s, s * 0.7, c, x + Math.sin(t) * r * 1.02, y, z + Math.cos(t) * r * 1.02, { ry: t }); }
    if (o.flag) pennant(k, x, y, z, o.fh || 9, o.flag, o.fs || 1);
  }
  if (k.lite) return;
  for (let i = 0; i < (o.slits === undefined ? 3 : o.slits); i++) {
    const t = (i - 1) * 0.75 + 0.1; k.box(r * 0.16, h * 0.13, 0.6, DARK, x + Math.sin(t) * r * 1.02, h * (0.42 + (i % 2) * 0.24), z + Math.cos(t) * r * 1.02, { ry: t });
  }
  for (let i = 0; i < (o.stones === undefined ? 5 : o.stones); i++) {
    const t = -1.2 + i * 0.62, y2 = h * (0.16 + ((i * 0.382) % 1) * 0.68), R = r * (1.07 - 0.08 * y2 / h);
    k.box(r * 0.34, r * 0.17, 0.5, T, x + Math.sin(t) * R, y2, z + Math.cos(t) * R, { ry: t });
  }
}
function chimney(k, x, y, z, h, color, w) {
  const W = w || 3;
  k.box(W, h, W, color || LIME_D, x, y, z); if (k.lite) return;
  k.box(W + 0.9, 1, W + 0.9, GREY_D, x, y + h - 0.9, z); k.cyl(0.7, 0.9, 1.3, TERRA_D, x, y + h, z, { seg: 6 });
}
function bush(k, x, z, r, c, flower) {
  if (k.lite) { k.box(r * 1.7, r * 1.5, r * 1.7, c || LEAF, x, 0, z, { taper: 0.7 }); return; }
  k.ball(r, c || LEAF, x, -0.1, z, { seg: 6, sy: 0.9 });
  if (flower) for (const [a, b, h] of [[-0.5, 0.6, 1.3], [0.55, 0.45, 1.4], [0, 0.8, 0.8]]) k.box(0.8, 0.8, 0.8, flower, x + a * r, h * r - 0.4, z + b * r, { ry: 0.6, rx: 0.4 });
}
function barrel(k, x, y, z, s) {
  const q = s || 1;
  k.cyl(1.7 * q, 1.7 * q, 4.2 * q, WOOD_L, x, y, z, { seg: k.lite ? 5 : 8 }); if (!k.lite) k.cyl(1.85 * q, 1.85 * q, 1.2 * q, IRON, x, y + 1.5 * q, z, { seg: 8 });
}
/** Clipped tree. */
function tree(k, x, y, z, s, c) {
  if (!k.lite) k.cyl(0.4 * s, 0.6 * s, 2.4 * s, WOOD_D, x, y, z, { seg: 5 });
  k.ball(2.1 * s, c || LEAF, x, y + 1.5 * s, z, { seg: k.lite ? 4 : 7 }); if (!k.lite) k.ball(1.4 * s, LEAF_L, x + 0.3 * s, y + 4 * s, z, { seg: 6 });
}

// ---- Homes and workshops --------------------------------------------------------------
/** Plump thatched roof, ridge along x. */
function thatch(k, w, h, d, x, y, z) {
  const Z = d / 2, pts = (m, t) => [[-Z * m, 0], [-Z * m * 1.02, h * 0.16], [-Z * m * 0.72, h * 0.62], [-Z * m * 0.26, h * t], [Z * m * 0.26, h * t], [Z * m * 0.72, h * 0.62], [Z * m * 1.02, h * 0.16], [Z * m, 0]];
  const pull = (p, len, c, X, Y) => k.prism(p.map(q => [q[1], q[0]]), len, c, X + h / 2, Y - len / 2, z, { rz: HALF });
  // the prism turns about its own middle, which lies on y = 0 of the outline
  const go = (p, len, c, X, Y) => k.prism(p.map(([a, b]) => [b, a]), len, c, X, Y - len / 2, z, { rz: HALF });
  void pull;
  go(pts(1, 1), w, THATCH, x, y);
  if (k.lite) { k.box(w * 0.86, h * 0.14, d * 0.3, STRAW, x, y + h * 0.94, z); return; }
  for (const s of [-1, 1]) go(pts(1.05, 1.03), 2.2, STRAW, x + s * (w / 2 - 0.9), y);      // thick verges
  k.box(w - 2, h * 0.2, d * 0.34, STRAW, x, y + h * 0.9, z, { bevel: 0.6 });               // ridge
  for (let i = 0; i < 5; i++) k.box(2, 0.5, d * 0.16, STRAW, x + (i - 2) * w * 0.17, y + h * 0.8, z + d * 0.19, { rx: 0.75, ry: 0 });
  k.box(w - 2.5, 0.6, 1, THATCH_D, x, y + h * 0.4, z + Z * 0.9, { rx: 0.95 });
}
const cottage = c => k => {
  const L = k.lite, m = c.flip ? -1 : 1;
  k.box(22.6, 1.2, 14.6, LIME_D, 0, 0, -1.6);
  timber(k, 21.4, 8.6, 13.4, 0, 1, -1.6, 5, 3, 1, c.wall);
  thatch(k, 24.6, 11.4, 18, 0, 9, -1.6);
  // eyebrow window in the thatch
  k.box(6, 3.8, 5, PLASTER, -4.4 * m, 10.6, 4.1); k.cyl(3.9, 3.9, 6, STRAW, -4.4 * m, 11.2, 3.6, { rx: HALF, seg: L ? 6 : 10 }); k.cyl(2.7, 2.7, 1, PLASTER, -4.4 * m, 13.2, 6.2, { rx: HALF, seg: L ? 6 : 10 });
  win(k, 's', -4.4 * m, 11.6, 6.75, 3.2, 2.8, 2, 1);
  chimney(k, 8.6 * m, 10, -3.6, 12, c.brick, 3.6);
  k.box(4, 7, 0.9, c.door, 1.4 * m, 1, 5.2); if (!L) { k.box(5.2, 7.8, 0.6, WOOD_D, 1.4 * m, 1, 5.1); k.box(0.6, 0.6, 0.4, GOLD, 2.6 * m, 4, 5.8); k.box(5.4, 0.8, 3, LIME, 1.4 * m, 0, 6.8); }
  win(k, 's', -5.6 * m, 3.8, 5.1, 5, 3.8, 3); win(k, 's', 7.4 * m, 3.8, 5.1, 4.2, 3.8, 2);
  win(k, 'e', 10.7, 3.8, -1.6, 4, 3.8, 2); win(k, 'w', -10.7, 3.8, -1.6, 4, 3.8, 2);
  bush(k, -6.4 * m, 7.2, 2, LEAF, c.flower); bush(k, 7.4 * m, 7.2, 1.8, 0x5aa548, c.flower);
  if (L) return;
  if (c.ivy) { k.ball(2.6, LEAF_D, 10.4 * m, 1, 4, { seg: 6, sy: 1.6, sx: 0.5 }); k.ball(1.9, LEAF, 9.6 * m, 6, 5, { seg: 6, sz: 0.5 }); }
  else for (const [x, y] of [[-1.4, 0], [1.4, 0], [0, 2]]) k.cyl(1.2, 1.2, 4, WOOD_L, -11.6 * m + x * 0.9 + 1.2 * m, y - 0.8, 6.2, { rx: HALF, seg: 7, topColor: 0xe6bd80 });
};
registerItem('mdcottage', { r: 14, h: 23, label: 'Thatched cottage' }, [
  cottage({ wall: PLASTER, brick: LIME_D, door: BLUE, flower: PINK }),
  cottage({ wall: 0xe9b877, brick: 0xa9573f, door: GREEN, flower: WHITE, flip: true, ivy: true }),
  cottage({ wall: 0xf3ead2, brick: GREY, door: RED, flower: GOLD }),
]);

/** Tall town house; each storey leans further out over the street. */
const townhouse = c => k => {
  const L = k.lite;
  k.box(16.6, 1, 15, LIME_D, 0, 0, -1.4); k.box(15.6, 8.6, 14, c.low, 0, 0.6, -1.4); stones(k, 's', 15, 7, 0, 1.4, 5.6, 7, c.low2); stones(k, 'e', 13, 7, 7.8, 1.4, -1.4, 5, c.low2); stones(k, 'w', 13, 7, -7.8, 1.4, -1.4, 5, c.low2);
  timber(k, 17, 8, 15.6, 0, 9.2, -0.8, 5, 4, 1, c.wall); timber(k, 18.4, 7.4, 17.2, 0, 17.2, -0.2, 5, 4, 1, c.wall);
  for (const [w, y, z] of [[17.8, 8.6, 7.1], [19.2, 16.7, 8.5]]) k.box(w, 1.1, 1.1, WOOD, 0, y, z);
  if (!L) for (const x of [-7, -2.4, 2.4, 7]) { k.box(0.9, 1.5, 2, WOOD_D, x, 7.6, 6.6); k.box(0.9, 1.4, 2, WOOD_D, x * 1.08, 15.8, 7.8); }
  // crossed braces in the outer panels
  if (!L) for (const s of [-1, 1]) { bar(k, s * 8, 9.8, s * 5.2, 16.4, 7.25, 0.9, 0.6, BEAM); bar(k, s * 8.6, 17.8, s * 5.7, 24, 8.65, 0.9, 0.6, BEAM); }
  for (const s of [-1, 1]) { win(k, 's', s * 3.1, 11, 7, 3.6, 4.4, 2); win(k, 's', s * 3.3, 18.8, 8.4, 3.8, 4, 2); }
  for (const f of ['e', 'w']) { const s = f === 'e' ? 1 : -1; win(k, f, s * 8.5, 11, -0.8, 4, 4.4, 2); win(k, f, s * 9.2, 18.8, -0.2, 4, 4, 2); }
  k.box(3.8, 7, 0.9, c.door, -3.8, 0.6, 5.7); if (!L) { k.box(5, 7.9, 0.6, WOOD_D, -3.8, 0.6, 5.6); k.box(5.4, 0.8, 2, LIME, -3.8, 0, 6.6); }
  win(k, 's', 3.4, 2.6, 5.6, 5.4, 4.2, 3, 1);
  if (c.front) {                                                               // gable to the street
    roof(k, 17.2, 10.2, 18.4, 0.7, 0, 24.5, -0.2, c.roof, c.band, 3, true, c.wall);
    if (!L) { bar(k, -8, 25.2, 0, 34, 9, 0.9, 0.5, BEAM); bar(k, 8, 25.2, 0, 34, 9, 0.9, 0.5, BEAM); k.box(0.9, 8, 0.5, BEAM, 0, 25, 9); k.box(9, 0.9, 0.5, BEAM, 0, 28.4, 9); }
    win(k, 's', 0, 25.4, 9.1, 3.4, 2.8, 2, 1); chimney(k, 5, 27, -5, 8.4, c.brick);
  } else {
    roof(k, 18.4, 10.4, 17.2, 0.7, 0, 24.5, -0.2, c.roof, c.band, 3, false, c.wall);
    k.box(5, 5, 6, c.wall, 0, 25.6, 4.2); roof(k, 6.6, 3.4, 5, 0.6, 0, 30.4, 4.2, c.band, c.roof, 1, true, c.wall); win(k, 's', 0, 26.6, 7.2, 3, 3, 2, 1);
    chimney(k, -6, 28, -2.4, 7, c.brick); if (!L) chimney(k, 6.6, 29, -2.4, 5.6, c.brick, 2.6);
  }
  if (L) return;
  k.box(5.4, 1.1, 1.3, WOOD, 3.4, 1.5, 6.4); for (const x of [2, 3.5, 5]) k.ball(0.85, c.flower, x, 2.2, 6.5, { seg: 4 });
  k.box(0.5, 0.5, 3, IRON, -7.4, 7.4, 7); k.cyl(1.5, 1.5, 0.5, c.sign, -7.4, 5.2, 7.9, { rz: HALF, seg: 7 });       // hanging sign
};
registerItem('mdhouse', { r: 13.5, h: 36, label: 'Town house' }, [
  townhouse({ low: LIME, low2: LIME_D, wall: PLASTER, roof: TERRA, band: TERRA_D, door: BLUE, brick: LIME_D, flower: RED, sign: GOLD, front: true }),
  townhouse({ low: 0xb9a07c, low2: 0x9a8261, wall: 0xeebb6c, roof: SLATE, band: SLATE_D, door: RED, brick: 0xa9573f, flower: WHITE, sign: RED }),
  townhouse({ low: GREY, low2: GREY_D, wall: 0xdf9070, roof: 0x7a5234, band: 0x5f3d26, door: GREEN, brick: GREY, flower: GOLD, sign: BLUE, front: true }),
  townhouse({ low: LIME, low2: LIME_D, wall: 0xa9c39a, roof: 0xb64f33, band: 0x953d26, door: GOLD, brick: LIME_D, flower: PINK, sign: GREEN }),
]);

registerItem('mdforge', { r: 15.5, h: 24, label: 'Blacksmith' }, [k => {
  const L = k.lite;
  k.box(27, 0.8, 18.6, GREY, 0, 0, 0, { topColor: 0xa39c8c });
  // stone house on the left, its ridge towards the street
  k.box(12.6, 11, 15, LIME, -6.6, 0.6, -1.4); stones(k, 's', 12, 9, -6.6, 1.6, 6.1, 6, LIME_D); stones(k, 'w', 14, 9, -12.9, 1.6, -1.4, 6, LIME_D);
  roof(k, 15, 8, 12.6, 0.9, -6.6, 11.6, -1.4, SLATE, SLATE_D, 3, true, WOOD_L);
  k.box(4, 7.4, 0.8, WOOD_D, -8.8, 0.8, 6.2); win(k, 's', -4.2, 3.6, 6.1, 3.6, 4, 2, 1); win(k, 'w', -12.9, 4, -1.4, 5, 4, 2);
  k.cyl(2.4, 2.4, 0.6, GOLD, -6.6, 12.2, 6.3, { rx: HALF, seg: L ? 6 : 9 }); k.box(1.5, 2.6, 0.8, WOOD_D, -6.6, 11.2, 6.5);     // horseshoe over the door
  // open shed with the hearth; its roof slopes to the right
  k.box(13.6, 1, 15.6, TERRA, 6.4, 10.2, -1.6, { rz: -0.26 });
  if (!L) for (const x of [-4, 0, 4]) k.box(1.7, 0.6, 15.9, TERRA_D, 6.6 + x, 11.1 - x * 0.266, -1.6, { rz: -0.26 });
  for (const z of L ? [5] : [-8, 5]) k.box(1.2, 9, 1.2, BEAM, 12, 0.6, z);
  k.box(12, 7, 1, LIME_D, 6, 0.6, -8.6);
  // hearth and chimney
  k.box(6.4, 4, 5, GREY_D, 4, 0.6, -5); k.box(4.6, 0.8, 3.6, FIRE, 4, 4.4, -4.6); k.box(4.6, 19, 4.6, GREY, 1.6, 4, -6, { taper: 0.8 }); k.box(4.6, 1.2, 4.6, GREY_D, 1.6, 22, -6);
  if (!L) { k.box(2.8, 0.6, 2.8, FIRE, 1.6, 22.8, -6); k.cyl(0, 1, 2, 0xffc93f, 4.6, 4.8, -3.8, { seg: 5 }); }
  // the yard: anvil, water barrel, swords to come as bars of iron
  k.cyl(1.9, 2.2, 2, WOOD_D, 6, 0.6, 6.6, { seg: L ? 5 : 7 }); k.box(5.4, 1.9, 2.2, IRON, 6, 2.6, 6.6, { bevel: 0.3, topColor: 0x8f9bab }); k.box(2.2, 0.5, 0.8, FIRE, 6.4, 4.5, 6.6);
  if (L) return;
  k.cyl(1.7, 1.5, 3.2, WOOD, 10.4, 0.6, 7.2, { seg: 8, topColor: WATER }); k.cyl(1.8, 1.8, 0.5, IRON, 10.4, 1.9, 7.2, { seg: 8, topColor: WATER });
  for (const [y, x] of [[0.7, 0], [0.7, 1.5], [1.9, 0.7]]) k.cyl(0.75, 0.75, 5, WOOD_L, -13 + 11.2 + x, y - 1.8, 7.4, { rx: HALF, seg: 6, topColor: 0xe6bd80 });
}]);

registerItem('mdbarn', { r: 18, h: 27, label: 'Barn' }, [[0xa9412e, 0x8b3222], [0x9a6a3c, 0x7c5230]].map(([red, dark], v) => k => {
  const L = k.lite, D = 25, W = 21;
  k.box(W + 2, 1, D + 1, LIME_D, 0, 0, -1.5); k.box(W, 11, D, red, 0, 0.8, -1.5);
  if (!L) { for (const s of [-1, 1]) for (let i = 0; i < 4; i++) k.box(0.6, 10.6, 1, dark, s * W / 2, 1, -11 + i * 6.2); }
  // roof with a kink: steep below, flatter on top
  const y = 11.6, g = (m, t) => plate(k, [[-11.6 * m, y], [11.6 * m, y], [8.6 * m, y + 8.4 * t], [0, y + 14 * t], [-8.6 * m, y + 8.4 * t]], D + 0.4, red, -1.5); g(0.92, 0.95);
  const slope = (x, y1, x2, y2, c, t, len) => { for (const s of [-1, 1]) bar(k, s * x, y1, s * x2, y2, -1.5, t, len, c); };
  slope(12.9, 10.9, 8.5, 20.5, THATCH, 1.3, D + 3.4); slope(8.9, 20, -0.2, 26.4, STRAW, 1.3, D + 3.4);
  if (!L) { slope(12, 13.8, 11.1, 15.8, THATCH_D, 1.6, D + 3.6); slope(10.4, 17, 9.5, 19, THATCH_D, 1.6, D + 3.6); slope(6.7, 21.9, 4.9, 23.2, THATCH_D, 1.6, D + 3.6); }
  k.box(1.6, 1, D + 4, THATCH_D, 0, 25.8, -1.5);
  // doors, hay loft and hoist
  const Z = 11.1;
  k.box(11, 9.6, 0.7, WHITE, 0, 0.8, Z); k.box(9.8, 8.8, 0.8, dark, 0, 0.8, Z + 0.1);
  bar(k, -4.6, 1.4, -0.4, 9, Z + 0.5, 0.9, 0.5, WHITE); bar(k, 4.6, 1.4, 0.4, 9, Z + 0.5, 0.9, 0.5, WHITE); if (!L) { bar(k, -4.6, 9, -0.4, 1.4, Z + 0.5, 0.9, 0.5, WHITE); bar(k, 4.6, 9, 0.4, 1.4, Z + 0.5, 0.9, 0.5, WHITE); k.box(0.8, 9, 0.5, WHITE, 0, 0.8, Z + 0.5); }
  k.box(6.4, 6, 0.7, WHITE, 0, 13, Z); k.box(5.2, 5, 0.8, 0x3a2a22, 0, 13.4, Z + 0.1); k.box(4.6, 2.8, 2.4, STRAW, 0, 13.4, Z + 0.4, { bevel: 0.7 });
  if (L) { k.box(5, 3.4, 4, THATCH, 11.4 * (v ? -1 : 1), 0, 10.4, { taper: 0.6 }); return; }
  k.box(0.9, 0.9, 4.6, WOOD_D, 0, 21, Z + 1); k.box(0.3, 3, 0.3, STRAW, 0, 18, Z + 2.8);
  const s = v ? -1 : 1;
  k.lathe([[3.2, 0], [3.3, 0.8], [2.2, 2.8], [0.2, 4]], THATCH, 11.2 * s, 0, 11, { seg: 8 }); k.box(3.6, 2.4, 2.4, STRAW, -9 * s, 0, 13.4, { bevel: 0.4, ry: 0.2 }); k.box(0.4, 2.5, 2.5, WOOD_D, -9 * s, 0, 13.4, { ry: 0.2 });
}));

registerItem('mdtower', { r: 13, h: 48, label: 'Watchtower' }, [
  k => { tower(k, 0, 0, 9.6, 27, { roof: BLUE, band: 0x234a86, cone: 14.5, flag: RED, fh: 5, fs: 0.9 });
    banner(k, 0, 24, 10.6, 5, 11, RED, GOLD); arch(k, 0, 0, 10.9, 4.4, 7, WOOD_D, LIME_L);
    if (!k.lite) { k.ball(2.6, LEAF_D, -7.6, 0, 7.6, { seg: 6 }); k.ball(2, LEAF, -8.6, 3.4, 5, { seg: 6 }); } },
  k => { tower(k, 0, 0, 9.8, 33, { flag: GOLD, fh: 11, fs: 1.2, color: GREY, trim: GREY_D, n: 9 });
    banner(k, 0, 28, 10.6, 5, 11, BLUE, WHITE); arch(k, 0, 0, 11.1, 4.4, 7, WOOD_D, LIME);
    k.cyl(4, 4.6, 1.4, WOOD_D, 0, 36.3, 0, { seg: k.lite ? 5 : 8 }); k.cyl(0, 2.4, 4, FIRE, -2.4, 37.4, 1.6, { seg: 5 });
    if (!k.lite) { k.ball(2.2, LEAF, 8.4, 0, 7.4, { seg: 6 }); k.cyl(0, 1.4, 2.6, 0xffc93f, -2, 37.4, 2.6, { seg: 5 }); } },
]);

registerItem('mdwall', { r: 15, h: 20, label: 'Castle wall' }, [0, 1, 2].map(v => k => {
  const L = k.lite, W = 29.4, Y = 15;                                          // flat ends, so pieces join up
  k.box(W, 3, 7, LIME_D, 0, 0, 0, { taper: 1 }); k.box(W, Y, 6, LIME, 0, 0, 0, { topColor: PAVE }); k.box(W, 1.3, 7.2, LIME_D, 0, Y - 1.6, 0);
  k.box(W, 2, 1.2, LIME, 0, Y, 2.9); k.box(W, 1.2, 1, LIME, 0, Y, -3);
  const n = L ? 3 : 5; for (let i = 0; i < n; i++) k.box(W / n * 0.56, 3, 1.5, LIME, (i - (n - 1) / 2) * W / n, Y + 1.9, 2.9, { topColor: LIME_L });
  stones(k, 's', W, 10, 0, 3.4, 3, 11, LIME_D); stones(k, 'n', W, 10, 0, 3.4, -3, 8, LIME_D); stones(k, 's', W, 10, 1.4, 2.2, 3, 7, LIME_L);
  if (v === 0) { for (const x of [-9, 9]) { k.box(3.4, 8, 1.4, LIME_L, x, 0, 3.6, { taper: 0.9 }); k.box(1, 4.4, 0.5, DARK, x * 0.42, 6, 3); } if (!L) { bush(k, -3, 4, 1.4, LEAF, WHITE); } }
  if (v === 1) { banner(k, 0, 14, 3.9, 5, 10.4, RED, GOLD); for (const x of [-8.6, 8.6]) { k.box(1, 4.4, 0.5, DARK, x, 6, 3); } }
  if (v === 2) { if (L) { k.box(7, 9, 1, LEAF_D, -6, 0, 3.4); return; } for (const [x, y, r, c] of [[-9, 0, 2.6, LEAF_D], [-5.6, 0, 2.3, LEAF], [-7.6, 4, 2.4, LEAF], [-10, 7, 1.9, LEAF_D], [-6, 8.4, 1.8, LEAF_L]]) k.ball(r, c, x, y, 3.2, { seg: 6, sz: 0.5 });
    k.box(1, 4.4, 0.5, DARK, 5, 6, 3); k.box(0.7, 3.2, 0.7, WOOD_D, 9.6, 7, 3.8, { rx: 0.3 }); k.cyl(0, 1.1, 2.6, FIRE, 9.6, 10, 4.4, { seg: 6 }); }
}));

// ---- Radius 20 to 35 -----------------------------------------------------------------------
registerItem('mdgatehouse', { r: 25, h: 46, label: 'Gatehouse' }, [k => {
  const L = k.lite;
  k.box(17, 27, 13, LIME, 0, 0, -1, { topColor: PAVE }); stones(k, 's', 16, 7, 0, 17, 5.5, 6, LIME_D); stones(k, 'n', 16, 24, 0, 2, -7.5, 8, LIME_D);
  k.box(18, 1.6, 14.4, LIME_D, 0, 25, -1); k.box(18, 2, 14.4, LIME, 0, 26.6, -1, { topColor: PAVE }); crenels(k, 18, 14.4, 28.6, 0, -1, LIME, 5, 4, 2.2, 'sn');
  for (const s of [-1, 1]) tower(k, s * 14.4, 0, 8.2, 28, { roof: BLUE, band: 0x234a86, cone: 11.6, flag: RED, fh: 4.4, fs: 0.8, stones: 4 });
  // the way in, with the grate half up
  arch(k, 0, 0, 5.6, 11, 16, DARK, LIME_L, { trim: 1.5 }); k.box(10, 9, 0.5, 0x54433a, 0, 0, 6);
  for (const x of L ? [-3.4, 0, 3.4] : [-4.4, -2.2, 0, 2.2, 4.4]) k.box(0.7, 7.6, 0.6, IRON, x, 7.4, 6.5); for (const y of L ? [9] : [8.6, 11.2, 13.6]) k.box(10, 0.7, 0.6, IRON, 0, y, 6.6);
  banner(k, 0, 25, 6.1, 4.6, 7.4, RED, GOLD); for (const s of [-1, 1]) banner(k, s * 14.4, 21, 9.1, 4.4, 10, s < 0 ? BLUE : BLUE, GOLD);
  // plank bridge and its chains
  k.box(12, 1, 15, WOOD, 0, 0.2, 13); if (L) return;
  for (let i = 0; i < 5; i++) k.box(12.3, 0.4, 1.1, WOOD_D, 0, 1, 7.6 + i * 2.8);
  for (const s of [-1, 1]) { k.box(0.6, 0.6, 15.6, IRON, s * 5.8, 8, 12.4, { rx: 0.98 }); k.box(1.2, 1.4, 15, WOOD_D, s * 5.9, 0.8, 13); k.box(0.7, 3.4, 0.7, WOOD_D, s * 6.6, 8.6, 6.6, { rx: 0.3 }); k.cyl(0, 1.2, 2.8, FIRE, s * 6.6, 11.6, 7.4, { seg: 6 }); }
  k.box(7, 4.4, 5, LIME_L, 0, 27.8, -3); roof(k, 7, 4.2, 5, 0.7, 0, 32.2, -3, TERRA, TERRA_D, 1, false, LIME_L);
}]);

registerItem('mdtavern', { r: 22, h: 36, label: 'Tavern' }, [k => {
  const L = k.lite;
  k.box(38, 1, 25, LIME_D, 0, 0, 1, { topColor: 0xb6a98b });
  // long wing
  k.box(25, 9, 14, LIME, 5.4, 0.8, -4); stones(k, 's', 24, 7, 5.4, 2, 3, 6, LIME_D); stones(k, 'e', 13, 7, 17.9, 2, -4, 5, LIME_D);
  timber(k, 26.4, 8.4, 15.6, 5.4, 9.6, -3.4, 7, 4, 1, PLASTER); roof(k, 26.4, 10.4, 15.6, 1, 5.4, 18, -3.4, TERRA, TERRA_D, 4, false, PLASTER);
  // gabled wing on the left
  k.box(13, 9, 21, LIME, -11, 0.8, 0); stones(k, 's', 12, 7, -11, 2, 10.5, 5, LIME_D); stones(k, 'w', 20, 7, -17.5, 2, 0, 7, LIME_D);
  timber(k, 14.4, 9, 22.6, -11, 9.6, 0.6, 4, 5, 1, PLASTER); roof(k, 22.6, 11.6, 14.4, 1, -11, 18.6, 0.6, TERRA, TERRA_D, 4, true, PLASTER);
  if (!L) { for (const s of [-1, 1]) { bar(k, -11 + s * 6.6, 19.2, -11, 29, 12.15, 1, 0.5, BEAM); bar(k, -11 + s * 6.6, 10.4, -11 + s * 3.8, 18, 12.1, 1, 0.5, BEAM); } k.box(1, 9.6, 0.5, BEAM, -11, 19, 12.1); }
  for (const s of [-1, 1]) win(k, 's', -11 + s * 2.4 - 0.0, 11.6, 11.9, 3.2, 4.8, 2, 1); win(k, 's', -11, 20.4, 12.2, 4, 3.4, 2, 1);
  for (const x of [0, 6, 12]) win(k, 's', x, 11.6, 4.4, 3.6, 4.6, 2); win(k, 'e', 18.6, 11.6, -3.4, 5, 4.6, 2); win(k, 'w', -18.2, 11.6, 0.6, 6, 4.8, 3);
  win(k, 's', 11.4, 3, 3, 8, 4.4, 4, 1); win(k, 's', -11, 3, 10.5, 6, 4.6, 3, 1);
  arch(k, 2, 0.8, 3.1, 4.6, 7.6, 0x7c2f26, WOOD_D);
  for (const x of L ? [7] : [3, 11]) { k.box(4.6, 4, 5, PLASTER, x, 20, 1.8); roof(k, 6, 3, 4.6, 0.6, x, 24, 1.6, TERRA, TERRA_D, 1, true, PLASTER); win(k, 's', x, 20.8, 4.4, 3, 2.8, 2, 1); }
  chimney(k, 15, 20, -7, 14, LIME_D, 4); chimney(k, -14.6, 22, -6, 13, LIME_D, 3.6);
  // the sign: a foaming mug as big as a barrel
  k.box(1.1, 15, 1.1, WOOD_D, -1.4, 0.8, 12.4); k.box(7, 0.9, 0.9, WOOD_D, 1.4, 14.6, 12.4);
  k.cyl(1.9, 1.7, 4, GOLD, 3, 8.6, 12.4, { seg: L ? 5 : 8 }); k.ball(2.2, 0xffffff, 3, 11.6, 12.4, { seg: L ? 4 : 6, sy: 0.6 }); k.box(1.4, 2.4, 0.9, 0xc08a2a, 5.3, 9.4, 12.4);
  if (L) { k.box(8, 2.6, 5, WOOD_L, 11, 1, 9); return; }
  // tables outside
  for (const [x, z] of [[9, 9.4], [15, 7]]) { k.cyl(2.5, 2.5, 0.5, WOOD_L, x, 3.4, z, { seg: 9 }); k.cyl(0.8, 1.2, 2.6, WOOD_D, x, 1, z, { seg: 5 }); k.cyl(0.6, 0.6, 1.1, GOLD, x - 0.7, 3.9, z + 0.5, { seg: 6, topColor: WHITE }); k.cyl(0.6, 0.6, 1.1, GOLD, x + 0.9, 3.9, z - 0.4, { seg: 6, topColor: WHITE }); }
  barrel(k, -5.4, 1, 12, 0.8); barrel(k, 18, 1, 2, 0.8); bush(k, -17.2, 12, 1.8, LEAF, RED);
}]);

/** Trellis sails on a hub that looks south. */
function sails(k, x, y, z, len, w, turn, cloth, rib) {
  for (let i = 0; i < 4; i++) {
    const t = turn + i * HALF, s = Math.sin(t), c = Math.cos(t);
    k.box(1.1, len, 1, WOOD_D, x + s * len / 2, y + c * len / 2 - len / 2, z, { rz: -t });
    const r = len * 0.6, L2 = len * 0.76, off = w * 0.34;                       // the cloth sits to one side of the spar
    k.box(w, L2, 0.5, cloth, x + s * r + c * off, y + c * r - s * off - L2 / 2, z + 0.4, { rz: -t });
    if (k.lite) continue;
    for (const q of [0.25, 0.43, 0.61, 0.79, 0.965]) k.box(w + 0.5, 0.7, 0.9, rib, x + s * len * q + c * off, y + c * len * q - s * off - 0.35, z + 0.5, { rz: -t });
    k.box(0.7, L2, 0.9, rib, x + s * r + c * (off + w / 2), y + c * r - s * (off + w / 2) - L2 / 2, z + 0.5, { rz: -t });
  }
  k.cyl(1.9, 1.9, 2, GOLD, x, y - 1, z + 0.8, { rx: HALF, seg: k.lite ? 6 : 10 });
}
registerItem('mdwindmill', { r: 21, h: 58, label: 'Windmill' }, [k => {
  const L = k.lite, seg = L ? undefined : 12;
  k.cyl(17, 18, 2, LAWN, 0, 0, -3, { seg: L ? undefined : 18 });
  k.cyl(11.2, 12.2, 11, LIME, 0, 1.6, -3, { seg }); k.cyl(7.6, 10.4, 23, WHITE, 0, 13, -3, { seg });
  k.cyl(14, 13.4, 1.4, WOOD, 0, 12.4, -3, { seg });                              // gallery
  k.cyl(8.8, 8.4, 1.8, WOOD_D, 0, 35.4, -3, { seg }); k.cyl(4.6, 9, 6.4, TERRA, 0, 37.2, -3, { seg }); k.cyl(0.4, 4.6, 4.2, TERRA_D, 0, 43.6, -3, { seg });
  k.cyl(1.5, 1.7, 10, WOOD_D, 0, 32.6, 5.6, { rx: HALF, seg: 7 }); k.box(6, 6, 6, TERRA_D, 0, 35.8, 3.4, { taper: 0.7 });
  sails(k, 0, 37.6, 10.4, 20, 5.2, 0.42, 0xfbf3dc, RED);
  arch(k, 0, 1.6, 8.8, 5, 8, BLUE, LIME_D);
  if (L) return;
  for (let i = 0; i < 12; i++) { const t = i / 12 * PI * 2; if (i === 6) continue; k.box(0.6, 3.2, 0.6, WOOD_D, Math.sin(t) * 13.2, 13.6, -3 + Math.cos(t) * 13.2); k.box(6.9, 0.5, 0.5, WOOD_L, Math.sin(t + PI / 12) * 12.9, 16.2, -3 + Math.cos(t + PI / 12) * 12.9, { ry: t + PI / 12 }); }
  for (const [t, y] of [[0.6, 17], [-0.6, 17], [0.55, 26], [-0.55, 26]]) { const r = 10.9 - y * 0.085; k.box(2.6, 4, 0.8, WOOD_D, Math.sin(t) * r, y, -3 + Math.cos(t) * r, { ry: t }); k.box(1.7, 3, 0.9, LIT, Math.sin(t) * (r + 0.15), y + 0.5, -3 + Math.cos(t) * (r + 0.15), { ry: t }); }
  for (const [t, y] of [[1, 3], [-0.9, 6], [0.7, 8], [-0.5, 3.4], [1.5, 7]]) k.box(3, 1.6, 0.6, LIME_D, Math.sin(t) * 11.8, y, -3 + Math.cos(t) * 11.8, { ry: t });
  for (const [x, z, y] of [[6, 11, 1.8], [8.6, 10, 1.8], [7.2, 10.4, 4]]) k.ball(1.6, y > 2 ? 0xe9d6a8 : 0xd8c08c, x, y, z, { seg: 6, sy: 0.9 });       // flour sacks
  bush(k, -9, 11, 2.2, LEAF, GOLD); k.ball(0.9, GOLD, 0, 47, -3, { seg: 6 });
}]);

registerItem('mdwatermill', { r: 24, h: 32, label: 'Watermill' }, [k => {
  const L = k.lite, wx = 9.6, wz = 9.4, R = 9, wy = 9.6;
  k.box(42, 1, 15, LAWN, -0.6, 0, -6.6); k.box(42, 0.7, 11.4, 0xbfae86, -0.6, 0, 6.6);
  k.box(41.4, 0.5, 9.4, WATER, -0.6, 0.5, 7.6); if (!L) for (const [x, z, w] of [[-14, 6, 6], [-6, 9.6, 8], [-12, 10.8, 4], [17, 10, 4], [1.6, 5.6, 4]]) k.box(w, 0.2, 0.7, WATER_L, x, 0.95, z);
  // house
  k.box(27, 10, 16, LIME, -2.4, 0.8, -6.4); stones(k, 's', 26, 8, -2.4, 2, 1.6, 8, LIME_D); stones(k, 'e', 15, 8, 11.1, 2, -6.4, 5, LIME_D); stones(k, 'w', 15, 8, -15.9, 2, -6.4, 5, LIME_D);
  timber(k, 28, 7, 17, -2.4, 10.8, -6.2, 7, 4, 1, PLASTER); roof(k, 28, 11, 17, 1.1, -2.4, 17.8, -6.2, TERRA, TERRA_D, 4, false, PLASTER);
  for (const x of [-12, -6.4]) win(k, 's', x, 12.2, 2.3, 3.8, 4, 2); win(k, 's', -11, 3.6, 1.6, 4.4, 4.4, 2, 1); win(k, 'w', -16.4, 12.2, -6.2, 5, 4, 2); win(k, 'e', 11.6, 12.2, -6.2, 5, 4, 2);
  arch(k, -4, 0.8, 1.7, 4.6, 7.6, GREEN, LIME_L);
  k.box(5, 4.4, 6, PLASTER, -9, 19.6, 0.2); roof(k, 6.6, 3.4, 5, 0.7, -9, 24, 0, TERRA_D, TERRA, 1, true, PLASTER); win(k, 's', -9, 20.4, 3.2, 3.2, 3, 2, 1);
  chimney(k, -13, 20, -9, 11.4, LIME_D, 3.6);
  // the wheel, its broad face to the south
  const n = L ? 8 : 12;
  k.cyl(R - 1, R - 1, 3.4, WOOD_D, wx, wy - 1.7, wz, { rx: HALF, seg: L ? undefined : 14 });
  k.cyl(R - 2.3, R - 2.3, 3.8, 0x3d2a20, wx, wy - 1.9, wz, { rx: HALF, seg: L ? undefined : 12 });
  for (let i = 0; i < n; i++) { const t = i / n * PI * 2; k.box(3, 0.8, 5, WOOD_L, wx + Math.sin(t) * (R - 0.9), wy + Math.cos(t) * (R - 0.9) - 0.4, wz, { rz: HALF - t }); }
  for (let i = 0; i < (L ? 2 : 4); i++) k.box(R * 1.9, 1.2, 4.3, WOOD_L, wx, wy - 0.6, wz, { rz: i * PI / (L ? 2 : 4) + 0.2 });
  k.cyl(1.6, 1.6, 5.6, GOLD, wx, wy - 2.8, wz, { rx: HALF, seg: L ? 5 : 8 });
  // trough from the hill, and the water coming down
  k.box(14, 1.6, 4, WOOD, wx + 5, wy + R + 0.2, wz - 0.2, { topColor: WATER_L, rz: 0.06 }); for (const z of L ? [1.6] : [-1.8, 1.8]) k.box(1, wy + R, 1, WOOD_D, wx + 10.4, 0.6, wz + z);
  k.box(1.6, 15, 3.6, WATER_L, wx - R + 0.0 + R * 2 - 0.1, 3, wz, { rz: 0.06 });
  if (L) return;
  for (const [x, z, r] of [[wx + 8, wz + 3, 1.6], [wx + 6, wz + 3.8, 1.3], [wx + 9.4, wz + 1, 1.5], [wx - 6, wz + 3.4, 1.2]]) k.ball(r, 0xe9f8ff, x, 0.3, z, { seg: 5, sy: 0.7 });
  for (const [x, z] of [[-17.4, 12.4], [-19, 2], [-10, 12.6]]) { k.ball(1.2, GREY, x, 0.3, z, { seg: 5 }); k.cyl(0.1, 0.9, 4.4, LEAF_D, x + 1.4, 0.6, z, { seg: 4 }); k.cyl(0.1, 0.8, 3.6, LEAF, x + 2.3, 0.6, z - 0.4, { seg: 4 }); }
  for (const [x, y] of [[-15, 0], [-17.4, 0], [-16.2, 2.4]]) k.ball(1.4, 0xdcc593, x, 1 + y, 0.6 + 1, { seg: 6 });
  bush(k, 15, -6, 2.4, LEAF, PINK); tree(k, 17.4, 1, -10, 1.5);
}]);

registerItem('mdmanor', { r: 27, h: 42, label: 'Manor house' }, [k => {
  const L = k.lite, S = 17;
  k.box(47, 1, 27, LAWN, 0, 0, -0.4); k.box(7, 1.2, 12, SAND, 0, 0, 7.4);
  // middle range
  k.box(24, 11, 15, LIME, 0, 0.8, -5); timber(k, 24, 9, 15.6, 0, 11.8, -4.8, 8, 4, 1, PLASTER); roof(k, 27, 10.6, 15.6, 0.9, 0, 20.8, -4.8, SLATE, SLATE_D, 4, false, PLASTER);
  // wings with gables to the front
  for (const s of [-1, 1]) {
    k.box(13, 11, 23, LIME, s * S, 0.8, -1); stones(k, 's', 12, 9, s * S, 2, 10.5, 6, LIME_D); stones(k, s > 0 ? 'e' : 'w', 22, 9, s * (S + 6.5), 2, -1, 7, LIME_D);
    timber(k, 14, 9, 24.4, s * S, 11.8, -0.6, 5, 6, 1, PLASTER); roof(k, 24.4, 11, 14, 0.9, s * S, 20.8, -0.6, SLATE, SLATE_D, 4, true, PLASTER);
    if (!L) { for (const q of [-1, 1]) bar(k, s * S + q * 6.4, 21.4, s * S, 30.8, 11.9, 1, 0.5, BEAM); k.box(1, 9, 0.5, BEAM, s * S, 21, 11.9); k.ball(1, GOLD, s * S, 31.8, 11.8, { seg: 5 }); }
    win(k, 's', s * S, 13.4, 11.7, 6, 5, 3, 0.7); win(k, 's', s * S, 3.6, 10.5, 6, 5.4, 3, 0.4); win(k, 's', s * S, 22.4, 11.9, 3.4, 3.4, 2, 1);
    for (const z of [-7, 4]) { win(k, s > 0 ? 'e' : 'w', s * (S + 7), 13.4, z, 4, 5, 2); win(k, s > 0 ? 'e' : 'w', s * (S + 6.5), 3.6, z, 4, 5, 2); }
    for (const x of [5.2, 9]) if (!L || x > 6) win(k, 's', s * x, 13.4, 3, 3, 5, 2); win(k, 's', s * 7, 3.6, 2.5, 4.4, 5, 2, 1);
    for (const z of [-7]) { k.box(5, 16, 3.4, 0xa9573f, s * 11, 24, z - 1); if (!L) { k.box(5.8, 1.2, 4.2, LIME_L, s * 11, 38, z - 1); for (const q of [-1.2, 1.2]) k.cyl(0.9, 1.1, 2, TERRA, s * 11 + q, 39.8, z - 1, { seg: 6 }); } }
  }
  // porch tower
  k.box(8, 24, 7, LIME_L, 0, 0.8, 4); k.box(9, 1.2, 8, LIME_D, 0, 12, 4); k.box(9, 1.2, 8, LIME_D, 0, 24, 4); k.hip(8.6, 9.4, 7.6, SLATE, 0, 25.2, 4, { over: 0.6 });
  if (!L) { k.ball(1, GOLD, 0, 34, 4, { seg: 6 }); k.hip(6.2, 0.8, 5.6, SLATE_D, 0, 27.8, 4, { over: 0.9, ridge: 0 }); }
  arch(k, 0, 1, 7.6, 4.8, 8.4, RED, LIME); win(k, 's', 0, 15.4, 7.5, 4.6, 5.4, 2, 1); pennant(k, 0, 34, 4, 7.4, RED);
  // garden in front
  for (const s of [-1, 1]) { k.box(6.4, 2.2, 1.6, LEAF_D, s * 7, 0.8, 12.4, { topColor: LEAF }); tree(k, s * 5.4, 1, 9, 0.95, LEAF_D); if (!L) { k.box(1.6, 2.2, 5, LEAF_D, s * 10, 0.8, 10.6 - 1, { topColor: LEAF }); for (const [x, z, c] of [[7.4, 7, RED], [8, 9.4, GOLD], [7.6, 5, WHITE]]) k.ball(0.9, c, s * x, 0.9, z, { seg: 4 }); bush(k, s * 17, 12.4, 1.5, LEAF, s > 0 ? PINK : GOLD); } }
}]);

/** Stained glass: a pointed window with a stone frame on a south wall. */
function stained(k, x, y, z, w, h, c, c2) {
  arch(k, x, y, z, w, h, c, LIME_L, { point: 1, trim: 0.7 });
  if (!k.lite) { k.box(0.45, h * 0.86, 0.4, LIME_L, x, y, z + 0.5); if (c2) k.box(w * 0.5, w * 0.5, 0.35, c2, x, y + h * 0.52, z + 0.5, { rz: PI / 4 }); }
}
function rose(k, x, y, z, r) {
  const f = (R, c, o, seg) => k.cyl(R, R, 0.7, c, x, y - 0.35, z + o, { rx: HALF, seg });
  f(r * 1.18, LIME_L, 0, 16); f(r, 0x27478c, 0.25, 16);
  if (k.lite) { f(r * 0.55, GOLD, 0.5, 6); return; }
  const cs = [RED, GOLD, 0x3f9fd0, 0xd35a9a];
  for (let i = 0; i < 8; i++) { const t = i / 8 * PI * 2; k.cyl(r * 0.22, r * 0.22, 0.7, cs[i % 4], x + Math.sin(t) * r * 0.66, y + Math.cos(t) * r * 0.66 - 0.35, z + 0.45, { rx: HALF, seg: 6 }); k.box(0.4, r * 0.55, 0.4, LIME_L, x + Math.sin(t + PI / 8) * r * 0.66, y + Math.cos(t + PI / 8) * r * 0.66 - r * 0.275, z + 0.6, { rz: -t - PI / 8 }); }
  f(r * 0.34, LIME_L, 0.5, 8); f(r * 0.24, GOLD, 0.7, 8);
}

registerItem('mdchapel', { r: 24, h: 54, label: 'Chapel' }, [k => {
  const L = k.lite, TX = -14;
  k.box(43, 0.9, 23, LAWN, 0.4, 0, 0); k.box(8, 1, 9, PAVE, TX, 0, 9);
  // nave along x, with buttresses and colored windows
  k.box(28, 15, 14, LIME, 5.4, 0.8, -1.4); stones(k, 's', 26, 12, 5.4, 2, 5.6, 7, LIME_D); roof(k, 28, 11.6, 14, 1.2, 5.4, 15.8, -1.4, SLATE, SLATE_D, 4, false, LIME);
  [[-4.6, RED], [1.6, BLUE], [13.8, 0xd35a9a]].forEach(([x, c]) => stained(k, x + 0.4, 5, 5.8, 3.2, 8.6, c, GOLD));
  for (const x of L ? [-1, 18] : [-7.4, -1, 11, 18]) { k.box(1.8, 12, 2.6, LIME_D, x, 0.8, 6.4, { taper: 0.85 }); if (!L) k.hip(2, 1.6, 2.8, SLATE, x, 12.6, 6.2); }
  // round end to the east
  k.cyl(6, 6.2, 12, LIME, 19.4, 0.8, -1.4, { seg: L ? 6 : 12 }); k.cyl(0.3, 6.8, 7, SLATE, 19.4, 12.8, -1.4, { seg: L ? 6 : 12 });
  // porch
  k.box(6.4, 7, 5, LIME_L, 7.6, 0.8, 7.8); roof(k, 5, 4.4, 6.4, 0.7, 7.6, 7.8, 8, TERRA, TERRA_D, 2, true, LIME_L); arch(k, 7.6, 0.8, 10.4, 3.8, 6, 0x7c4a2c, LIME_D);
  // tower with an eight-sided spire
  k.box(11.6, 27, 11.6, LIME, TX, 0.8, -1.4); stones(k, 's', 11, 24, TX, 2, 4.4, 7, LIME_D); stones(k, 'w', 11, 24, TX - 5.8, 2, -1.4, 6, LIME_D);
  for (const y of [13.4, 27]) k.box(12.8, 1.4, 12.8, LIME_D, TX, y, -1.4);
  for (const s of L ? [0] : [-1, 1]) arch(k, TX + s * 2.4, 18, 4.5, 2.8, 7, DARK, LIME_L, { point: 1 }); if (!L) for (const f of ['w', 'e']) k.panes(f, { w: 7, h: 7, cols: 2, rows: 1, gap: 1.2, color: DARK, lit: 0 }, TX + (f === 'e' ? 5.8 : -5.8), 18, -1.4);
  k.cyl(4.6, 7.2, 3.4, SLATE, TX, 28.4, -1.4, { seg: L ? 6 : 8 }); k.cyl(0.2, 4.7, 16, SLATE, TX, 31.8, -1.4, { seg: L ? 6 : 8 }); if (!L) { k.cyl(3.5, 3.9, 0.9, SLATE_D, TX, 35.4, -1.4, { seg: 8 }); k.cyl(2.1, 2.5, 0.9, SLATE_D, TX, 40.6, -1.4, { seg: 8 }); }
  if (!L) for (const a of [-1, 1]) for (const b of [-1, 1]) k.hip(2.6, 5, 2.6, LIME_L, TX + a * 5, 28.4, -1.4 + b * 5);
  k.box(0.9, 6, 0.9, GOLD, TX, 47.4, -1.4); k.box(3.6, 0.9, 0.9, GOLD, TX, 50.4, -1.4);
  arch(k, TX, 0.8, 4.6, 4.6, 8.4, RED, LIME_L, { point: 1 });
  if (L) return;
  tree(k, -5.4, 0.8, 9, 1.2, LEAF_D); tree(k, 17, 0.8, 9, 1.4); bush(k, 1.6, 8.4, 1.6, LEAF, WHITE); bush(k, 12.4, 9, 1.4, LEAF, PINK);
}]);

registerItem('mdguild', { r: 26, h: 46, label: 'Guildhall' }, [k => {
  const L = k.lite, W = 40, n = 5;
  k.box(43, 1, 27, PAVE, 0, 0, 0);
  // arcade of stone with timber floors on top
  k.box(W - 3, 11, 20, LIME, 0, 0.8, -1.6); for (let i = 0; i < n; i++) arch(k, (i - 2) * 7.3, 0.8, 8.7, 5, 9, i === 2 ? 0x7c2f26 : 0x4a3a34, LIME_L); stones(k, 'e', 19, 9, 18.5, 2, -1.6, 6, LIME_D); stones(k, 'w', 19, 9, -18.5, 2, -1.6, 6, LIME_D);
  k.box(W, 1.3, 23, WOOD, 0, 11.4, -0.8); timber(k, W - 1, 9.6, 22, 0, 12.4, -0.8, 10, 5, 1, 0xf3d9a0);
  for (let i = 0; i < n; i++) win(k, 's', (i - 2) * 7.8, 14.4, 10.2, 4.4, 5.4, 3, 0.7); for (const f of ['e', 'w']) for (const z of [-6, 4]) win(k, f, f === 'e' ? 19.5 : -19.5, 14.4, z, 4, 5.4, 2);
  if (!L) for (const x of [-4, 4]) { bar(k, x * 1 - 1.3, 13, x + 1.3, 21, 10.5, 0.9, 0.5, BEAM); bar(k, x + 1.3, 13, x - 1.3, 21, 10.5, 0.9, 0.5, BEAM); }
  // steep roof, patterned with lighter bands
  k.hip(W, 15, 22, TERRA, 0, 22, -0.8, { ridge: 24, over: 1.2 });
  if (!L) { const a = Math.atan2(15, 12.2); for (const [t, c] of [[0.12, GOLD], [0.34, TERRA_D], [0.56, GOLD], [0.78, TERRA_D]]) k.box(42.4 - 18.4 * t - 1.6, 0.5, 2.1, c, 0, 22 + 15 * t, -0.8 + 12.2 * (1 - t) + 0.1, { rx: a }); }
  k.box(25, 1, 1.4, TERRA_D, 0, 36.4, -0.8); for (const s of [-1, 1]) k.ball(1.2, GOLD, s * 12, 37, -0.8, { seg: L ? 4 : 6 });
  // gables on the front of the roof
  for (const s of [-1, 1]) { k.box(7, 6.4, 7, 0xf3d9a0, s * 11.4, 22.6, 7); roof(k, 7.6, 5, 7, 0.7, s * 11.4, 29, 6.8, SLATE, SLATE_D, 2, true, 0xf3d9a0); win(k, 's', s * 11.4, 24, 10.5, 4, 4, 2, 1); }
  // clock tower
  k.box(8.6, 15, 8.6, LIME_L, 0, 22, 6.2); k.box(9.8, 1.2, 9.8, LIME_D, 0, 36, 6.2); k.cyl(3.4, 3.4, 0.6, GOLD, 0, 30.6, 10.6, { rx: HALF, seg: 12 }); k.cyl(2.8, 2.8, 0.6, 0xffffff, 0, 30.6, 10.8, { rx: HALF, seg: 12 });
  if (!L) { k.box(0.5, 2.3, 0.3, DARK, 0, 30.9, 11.3); k.box(1.8, 0.5, 0.3, DARK, 0.7, 30.7, 11.3); }
  k.lathe([[5.6, 0], [4.9, 1.6], [2.2, 3.4], [1.4, 5], [0.2, 8.4]], GREEN, 0, 37.2, 6.2, { seg: 8 }); k.ball(0.8, GOLD, 0, 45, 6.2, { seg: 5 });
  [[-16.4, RED], [-8.2 - 2.4, BLUE], [10.6, GREEN], [16.4, VIOLET]].forEach(([x, c], i) => { if (!L || i % 3 === 0) banner(k, x * 0.93 + (i === 1 ? -0.9 : i === 2 ? 0.9 : 0), 12.2, 10.9, 3.2, 8, c, GOLD); });
  if (L) return;
  for (const s of [-1, 1]) { barrel(k, s * 18.6, 1, 11, 0.9); tree(k, s * 7.6, 1, 12, 0.8, LEAF_D); }
}]);

})();
