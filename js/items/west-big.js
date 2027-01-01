// Wild West items, part 2: buildings and landmarks. People, animals, plants,
// rocks and everything on wheels are in west.js.
// Fronts face +z. The camera looks down from the south, so false fronts, porch
// roofs and the roofs behind them carry the detail. Signs are shapes, no words.
(function () {
'use strict';

const PI = Math.PI, HALF = Math.PI / 2;
const ROCK = 0xc4623a, ROCK_L = 0xd98a4f, ROCK_D = 0x9c4630, SAND = 0xe3b877, SAND_D = 0xc99a5c;
const WOOD = 0xb98a5a, WOOD_L = 0xd6a870, WOOD_D = 0x8e6238, TIMBER = 0x6e4a30;
const SAGE = 0x7f9a5a, SAGE_L = 0x9db56a, CACTUS = 0x4f8f4a;
const TURQ = 0x2f9c95, TURQ_L = 0x58c0b4, TURQ_D = 0x23776f, BARN = 0xb23a2e, BARN_D = 0x8c2c24, RED = 0xd1452f, MUSTARD = 0xe8ae3c, GOLD = 0xf4c542;
const CREAM = 0xf3e2bd, WHITE = 0xfaf1de, IRON = 0x3a3d47, BLACK = 0x2a2728, STEEL = 0x9aa3ab;
const WATER = 0x46b4d6, HAY = 0xe6bb4a, PINK = 0xe85f86, GLOW = 0xffd66b, NAVY = 0x35507e, GLASS = 0x3a6f8c, DARK = 0x4a342a;
const SHAKE = 0x8a5a3c, SHAKE_L = 0xa8714a, SLATE = 0x56667a, SLATE_L = 0x6f8196, STONE = 0xcbb490, STONE_D = 0xa98f6c;

// ---- Shared parts ---------------------------------------------------------------
/** Round bar from point a to point b, r0 thick at a and r1 at b. */
function limb(k, a, b, r0, r1, color, seg) {
  const x = b[0] - a[0], y = b[1] - a[1], z = b[2] - a[2], l = Math.hypot(x, y, z);
  k.cyl(r1, r0, l, color, (a[0] + b[0]) / 2, (a[1] + b[1] - l) / 2, (a[2] + b[2]) / 2,
    { rx: Math.atan2(z, y), rz: -Math.asin(x / l), seg: seg || 5 });
}
/** Flat shape [[x, y], ...] standing up and facing south, t thick, its middle at (x, y, z). */
function plate(k, pts, t, color, x, y, z, o) {
  k.prism(pts.map(p => [p[0], -p[1]]), t, color, x, y - t / 2, z, Object.assign({ rx: HALF }, o));
}
/** Pitched roof with bands of shingles. across: eave to eave; long: along the ridge. */
function roof(k, across, h, long, c, band, x, y, z, n, ridgeX, end) {
  const o = { endColor: end === undefined ? c : end };
  if (!ridgeX) o.ry = HALF;
  k.gable(long, h, across, c, x, y, z, o);
  if (k.lite) return;
  const Z = across / 2, a = Math.atan2(h, Z), len = Math.hypot(h, Z);
  for (let i = 0; i < n; i++) for (const s of [1, -1]) {
    const t = (i + 0.3) / n, out = s * (Z * (1 - t) + 0.1), up = y + h * t - 0.12, w = len / n * 0.45;
    if (ridgeX) k.box(long + 0.3, 0.45, w, band, x, up, z + out, { rx: s * a }); else k.box(w, 0.45, long + 0.3, band, x + out, up, z, { rz: -s * a });
  }
  if (ridgeX) k.box(long + 0.5, 0.8, 1.2, band, x, y + h - 0.45, z); else k.box(1.2, 0.8, long + 0.5, band, x, y + h - 0.45, z);
}
/** Window on a south wall, with shutters. y: its bottom. */
function win(k, x, y, z, w, h, shut, frame) {
  const s = !k.lite && shut;
  if (s) k.panes('s', { w: w * 1.8, h: h + 0.6, gap: 0, color: shut, lit: 0 }, x, y - 0.3, z);
  k.panes('s', { w, h, cols: 2, rows: 1, gap: 0.45, color: GLASS, lit: 0.35, frame: frame || WHITE }, x, y, s ? z + 0.25 : z);
}
function door(k, x, y, z, w, h, c, frame) {
  if (!k.lite) k.box(w + 1, h + 0.6, 0.4, frame || WHITE, x, y, z);
  k.box(w, h, 0.5, c, x, y, z + 0.15);
}
/** Boardwalk, posts and a roof leaning out of a south wall at z. cover: [color, second stripe]. */
function porch(k, w, p, y, z, cover, post, n, drop) {
  const d = drop === undefined ? 1.6 : drop, len = Math.hypot(p + 0.6, d), m = k.lite || cover[1] === undefined ? 1 : Math.round(w / 4);
  k.box(w, 0.9, p, WOOD_L, 0, 0, z + p / 2);
  if (!k.lite) k.box(w + 0.05, 0.12, 0.3, WOOD_D, 0, 0.85, z + p * 0.6);
  for (let i = 0; i < m; i++) k.box(w / m, 0.7, len, cover[i % cover.length], -w / 2 + (i + 0.5) * w / m, y - d / 2, z + p / 2, { rx: Math.atan2(d, p) });
  const c = k.lite ? 2 : n;
  for (let i = 0; i < c; i++) k.box(0.8, y - d - 0.7, 0.8, post, (i / (c - 1) - 0.5) * (w - 1.4), 0.8, z + p - 0.7);
}
/** False front: a wall that stands taller than the roof behind it. h1: height at
 *  the shoulders, h2: how much higher its middle is. */
function front(k, shape, w, y, h1, h2, z, c, trim) {
  if (shape === 'step') {
    k.box(w, h1, 1.1, c, 0, y, z); k.box(w * 0.58, h2, 1.1, c, 0, y + h1, z);
    for (const s of [-1, 1]) k.box(w * 0.21 + 0.5, 0.9, 2, trim, s * (w * 0.395 + 0.2), y + h1 - 0.5, z); k.box(w * 0.58 + 0.9, 1, 2.1, trim, 0, y + h1 + h2 - 0.7, z);
    return;
  }
  const at = (e) => {
    const X = w / 2 + e, H = h1 + e, l = [[X, 0], [-X, 0], [-X, H]];
    if (shape === 'arch') for (let i = 1; i < (k.lite ? 4 : 7); i++) { const t = i / (k.lite ? 4 : 7) * PI; l.push([-Math.cos(t) * X, H + Math.sin(t) * h2]); }
    else l.push([-X * 0.3, H + h2], [X * 0.3, H + h2]);
    l.push([X, H]);
    return l;
  };
  plate(k, at(0.6), 1, trim, 0, y, z - 0.3); plate(k, at(-0.1), 1, c, 0, y, z + 0.1);
}
/** Simple shapes that say what a shop sells. s: about half as wide as the sign. */
const SIGN = {
  board(k, c, x, y, z, w, h) { if (!k.lite) k.box(w + 0.8, h + 0.8, 0.4, TIMBER, x, y - h / 2 - 0.4, z); k.box(w, h, 0.5, c, x, y - h / 2, z + 0.15); },
  disc(k, c, x, y, z, r, rim) { if (!k.lite) k.cyl(r + 0.5, r + 0.5, 0.4, rim || TIMBER, x, y - 0.2, z, { rx: HALF, seg: 9 }); k.cyl(r, r, 0.5, c, x, y - 0.25, z + 0.2, { rx: HALF, seg: 9 }); },
  star(k, c, x, y, z, r) {
    for (let i = 0; i < 5; i++) { const t = i / 5 * PI * 2, g = 0.42 * r, p = (a, q) => [Math.sin(a) * q, Math.cos(a) * q]; plate(k, [[0, 0], p(t - PI / 5, g), p(t, r), p(t + PI / 5, g)], 0.5, c, x, y, z); }
  },
  hat(k, c, x, y, z, s) { k.box(s * 2.2, s * 0.32, 0.6, c, x, y - s * 0.5, z); k.box(s * 1.25, s * 1.25, 0.6, c, x, y - s * 0.3, z, { taper: 0.78 }); if (!k.lite) k.box(s * 1.22, s * 0.2, 0.7, BARN, x, y - s * 0.2, z); },
  boot(k, c, x, y, z, s) { k.box(s * 0.75, s * 1.5, 0.6, c, x - s * 0.3, y - s * 0.6, z); k.box(s * 1.5, s * 0.6, 0.6, c, x + s * 0.1, y - s * 0.8, z); if (!k.lite) k.box(s * 0.85, s * 0.25, 0.7, GOLD, x - s * 0.3, y + s * 0.7, z); },
  mug(k, c, x, y, z, s) {
    k.box(s * 1.2, s * 1.5, 0.7, c, x - s * 0.1, y - s * 0.9, z); k.box(s * 1.45, s * 0.5, 0.9, WHITE, x - s * 0.1, y + s * 0.5, z);
    if (k.lite) return;
    k.box(s * 0.28, s * 1, 0.5, c, x + s * 1, y - s * 0.65, z); for (const q of [-0.65, 0.12]) k.box(s * 0.5, s * 0.25, 0.5, c, x + s * 0.72, y + s * q, z);
  },
  moon(k, c, x, y, z, r, back) { k.cyl(r, r, 0.5, c, x, y - 0.25, z, { rx: HALF, seg: 12 }); k.cyl(r * 0.82, r * 0.82, 0.5, back, x + r * 0.42, y - 0.25 + r * 0.14, z + 0.15, { rx: HALF, seg: 10 }); },
};
function chimney(k, x, y, z, h, c) {
  k.box(2.6, h, 2.6, c || 0xa5573a, x, y, z, { topColor: BLACK });
  if (!k.lite) { k.box(3.3, 0.8, 3.3, STONE, x, y + h - 1.2, z); }
}
function stovepipe(k, x, y, z, h) { k.cyl(0.55, 0.55, h, IRON, x, y, z, { seg: 6 }); if (!k.lite) k.cyl(0.1, 1.1, 0.8, IRON, x, y + h + 0.1, z, { seg: 6 }); }
function keg(k, x, z, s, y) { k.cyl(1.25 * s, 1.25 * s, 3 * s, WOOD, x, y || 0, z, { seg: 7, topColor: WOOD_L }); if (!k.lite) k.cyl(1.35 * s, 1.35 * s, 0.4 * s, IRON, x, (y || 0) + 1.3 * s, z, { seg: 7 }); }
function tuft(k, x, z, s, y) {
  for (const [a, b] of k.lite ? [[0, 0]] : [[0.5, 0.3], [-0.5, -0.3]])
    k.cyl(0, 0.8 * s, 2 * s, SAGE, x + a * s, y || 0, z + b * s, { seg: 4, rz: -a * 0.5 });
}
function boulder(k, w, h, d, x, y, z, ry, c) { k.box(w, h, d, c, x, y, z, { ry, taper: 0.66, bevel: h * 0.14, topColor: ROCK_L }); }

// ---- Small town buildings ----------------------------------------------------------
registerItem('wwwatertower', { r: 11, h: 42, label: 'Water tower' }, [[BARN, CREAM, 0x9c4630], [TURQ, MUSTARD, TURQ_D]].map(([c, band, top]) => k => {
  const L = k.lite, Y = 19, seg = L ? 6 : 12;
  for (const a of [-1, 1]) for (const b of [-1, 1]) limb(k, [a * 6.6, 0, b * 6.6], [a * 5, Y, b * 5], 0.9, 0.8, WOOD_D, L ? 3 : 4);
  if (!L) for (const s of [-1, 1]) { k.box(17, 0.8, 0.6, WOOD, 0, 8.6, s * 5.9, { rz: s * 0.9 }); k.box(0.6, 0.8, 17, WOOD, s * 5.9, 8.6, 0, { rx: s * 0.9 }); }
  k.box(14, 1.2, 14, WOOD_L, 0, Y, 0); k.cyl(7.6, 8.1, 13.4, c, 0, Y + 1, 0, { seg });
  k.cyl(8, 8.15, 3, band, 0, Y + 6, 0, { seg }); k.cyl(0.6, 9.2, 7, top, 0, Y + 14.2, 0, { seg }); k.ball(0.9, GOLD, 0, Y + 20.8, 0, { seg: 4 });
  if (L) return;
  for (const y of [Y + 2.4, Y + 12]) k.cyl(8.1, 8.1, 0.5, IRON, 0, y, 0, { seg }); k.cyl(5.1, 5.9, 1, band, 0, Y + 16.6, 0, { seg });
  limb(k, [2, Y + 3, 7.4], [4.6, 11, 9], 0.8, 0.7, IRON, 6); for (const x of [-4.2, -2.4]) k.box(0.3, Y + 12, 0.3, WOOD_L, x, 0, 8.4);
  for (let i = 0; i < 6; i++) k.box(1.8, 0.35, 0.3, WOOD_L, -3.3, 3 + i * 4.6, 8.5);
}));

/** One-room shop behind a tall front. */
function shop(k, o) {
  const L = k.lite, { w, d, p, h, c, trim, rf, band } = o, zf = (d + p) / 2 - p, zc = zf - d / 2;
  k.box(w - 0.8, h, d, o.side || c, 0, 0, zc); roof(k, w, o.rh || 4, d + 0.6, rf, band, 0, h, zc - 0.3, 3, false, c);
  front(k, o.shape, w + 0.6, 0, o.h1, o.h2, zf + 0.3, c, trim);
  porch(k, w + 0.6, p, h * 0.82, zf + 0.7, o.cover, o.post || trim, 3);
  const ww = w * 0.2, y = 2.6;
  for (const s of o.doorX ? [o.doorX > 0 ? -1 : 1] : [-1, 1]) win(k, s * w * 0.29, y, zf + 0.85, o.doorX ? ww * 1.7 : ww, h * 0.38, o.shut);
  door(k, o.doorX || 0, 0.9, zf + 0.9, 2.9, h * 0.55, o.door || BARN);
  if (!L) k.box(w * 0.94, 0.3, 0.3, trim, 0, h * 0.98, zf + 0.9);
  return { zf: zf + 0.95, zc, y: h + (o.h1 - h + o.h2) * 0.5 };
}
const barberPole = (k, x, z) => { k.cyl(0.85, 0.85, 7, WHITE, x, 0.9, z, { seg: 6 }); k.ball(1.1, GOLD, x, 7.7, z, { seg: k.lite ? 4 : 6 }); for (let i = 0; i < (k.lite ? 1 : 3); i++) k.cyl(0.95, 0.95, 1, i % 2 ? NAVY : RED, x, 2 + i * 2, z, { seg: 6, rz: 0.25 }); };
registerItem('wwbarber', { r: 13, h: 22, label: 'Barber shop' }, [
  { c: WHITE, trim: RED, rf: SLATE, band: SLATE_L, cover: [RED, WHITE], shape: 'arch', h1: 15.4, h2: 5, door: RED, shut: NAVY },
  { c: 0x8fc4d8, trim: WHITE, rf: 0x9c4630, band: 0xb8603f, cover: [NAVY, WHITE], shape: 'peak', h1: 15.6, h2: 4.8, door: NAVY, shut: WHITE },
].map(o => k => {
  const q = shop(k, Object.assign({ w: 16.4, d: 12.6, p: 4.6, h: 11.6 }, o));
  barberPole(k, 7.2, q.zf + 3.4); SIGN.disc(k, CREAM, 0, 16.2, q.zf, 2.5, o.trim === WHITE ? NAVY : RED);
  for (const s of k.lite ? [] : [-1, 1]) { k.box(0.5, 3.4, 0.4, STEEL, s * 0.15, 15, q.zf + 0.6, { rz: s * 0.45 }); k.box(1, 1, 0.4, IRON, s * 0.9, 14.3, q.zf + 0.6, { rz: 0.78 }); }   // scissors
  stovepipe(k, -5, 13, q.zc - 2, 4.2);
}));

registerItem('wwstore', { r: 15.5, h: 24, label: 'Store' }, [
  { c: TURQ, trim: CREAM, rf: SHAKE, band: SHAKE_L, cover: [MUSTARD, CREAM], shape: 'step', h1: 17, h2: 5.6, door: BARN, shut: CREAM },
  { c: MUSTARD, trim: BARN, rf: 0x9c4630, band: 0xb8603f, cover: [BARN, CREAM], shape: 'peak', h1: 16.6, h2: 6, door: TURQ, shut: BARN, doorX: 4.6 },
  { c: BARN, trim: CREAM, rf: SLATE, band: SLATE_L, cover: [TURQ, CREAM], shape: 'arch', h1: 16, h2: 7, door: MUSTARD, shut: CREAM, doorX: -4.6 },
].map((o, v) => k => {
  const L = k.lite, q = shop(k, Object.assign({ w: 20, d: 15.6, p: 5.8, h: 12.6, rh: 4.6 }, o)), z = q.zf + 3.6;
  const y = 18.3;
  SIGN.board(k, v === 1 ? CREAM : v ? MUSTARD : CREAM, 0, y, q.zf, 8.4, 5);
  if (v === 0) { k.box(2.6, 3.4, 0.6, WOOD_D, 0, y - 1.7, q.zf + 0.5); if (!L) for (const e of [-1.1, 0.6]) k.box(2.9, 0.5, 0.7, IRON, 0, y + e, q.zf + 0.5); }
  else if (v === 1) SIGN.hat(k, 0x7c4526, 0, y, q.zf + 0.5, 2.2); else SIGN.boot(k, 0x6e3f26, 0, y, q.zf + 0.5, 2);
  if (v === 1) { keg(k, 8, z, 1, 0.9); keg(k, 5.2, z + 0.4, 0.9, 0.9); } else { k.box(3, 2.4, 2.4, WOOD_L, v ? 7 : -7.6, 0.9, z, { topColor: v ? RED : 0xe87a24 }); if (!L) keg(k, v ? 3.8 : 7.8, z, 1, 0.9); }
  stovepipe(k, 5.6, 14.5, q.zc - 3, 4.6); if (L) return;
  k.box(4.4, 1.8, 4, CREAM, -4.2, 14.6, q.zc - 3, { topColor: GLASS, ry: 0 });                                   // roof light
  k.box(2.2, 2.2, 2, WOOD, 7, 0, q.zc - 9.4 + 1); 
}));

registerItem('wwhouse', { r: 14, h: 20, label: 'Homestead' }, [
  [CREAM, TURQ, TURQ_L, BARN], [BARN, SHAKE, SHAKE_L, WHITE], [0xe8b85a, BARN, 0xcc5a44, TURQ],
].map(([c, rf, band, trim], v) => k => {
  const L = k.lite, W = 18.6, D = 11.4, z = -2.6, zf = z + D / 2, flip = v === 1 ? -1 : 1;
  k.box(W, 9.4, D, c, 0, 0, z); roof(k, D + 2.4, 7.4, W + 1.8, rf, band, 0, 9.2, z, 3, true, c);
  porch(k, W, 5.2, 8.6, zf, [rf], v === 1 ? WHITE : CREAM, 4, 1.8);
  door(k, flip * -1, 0.9, zf, 2.9, 6, trim); win(k, flip * 6, 3, zf, 3.4, 3.4, trim); win(k, flip * -6.6, 3, zf, 3.4, 3.4, trim);
  chimney(k, flip * 6.6, 9, z - 2.4, 9.8, v === 2 ? STONE_D : 0);
  if (v !== 1) { const y = 12.5; k.box(5.2, 3.4, 4, c, flip * -4.4, y - 1.2, z + 3.2); roof(k, 6.6, 2.4, 5.4, rf, band, flip * -4.4, y + 2.1, z + 2.4, 1, false, c); win(k, flip * -4.4, y - 0.4, z + 5.2, 2.2, 1.8, 0); }   // dormer
  else { k.box(0.3, 3.4, 0.3, IRON, -7, 15.6, z); k.box(2.4, 0.4, 0.4, IRON, -7, 18.4, z); }
  if (L) return;
  k.box(2.2, 1.1, 1.8, WOOD, flip * 4, 1.6, zf + 2.6); k.box(2.2, 2.2, 0.4, WOOD, flip * 4, 1.8, zf + 1.6, { rx: -0.2 });   // chair on the porch
  k.box(4.4, 1, 1.4, WOOD_D, flip * -6.6, 0.9, zf + 1.1); for (const q of [-1.3, 0, 1.3]) k.box(0.9, 0.9, 0.9, q ? PINK : GOLD, flip * -6.6 + q, 1.9, zf + 1.1, { ry: 0.5 });
}));

registerItem('wwjail', { r: 14, h: 18, label: 'Jail' }, [k => {
  const L = k.lite, W = 19, D = 13.4, z = -2.3, zf = z + D / 2, H = 12;
  k.box(W, H, D, STONE, 0, 0, z); k.box(W + 1, 1.6, D + 1, STONE_D, 0, H, z); k.box(W - 1.4, 0.3, D - 1.4, 0x9a6a48, 0, H + 1.45, z);
  front(k, 'step', W + 0.6, H, 1.8, 3.6, zf + 0.2, STONE, TIMBER);
  porch(k, W, 4.8, 10, zf + 0.7, [BARN], TIMBER, 4, 1.4);
  door(k, 0, 0.9, zf + 0.4, 3.4, 6.6, TIMBER, IRON);
  SIGN.star(k, GOLD, 0, 14.4, zf + 1.2, 2.9);
  for (const s of [-1, 1]) { k.box(4, 3.6, 0.5, BLACK, s * 6, 3.6, zf + 0.1); if (!L) for (const q of [-1.2, 0, 1.2]) k.box(0.4, 3.7, 0.4, STEEL, s * 6 + q, 3.55, zf + 0.5); }
  if (L) return;
  for (const [x, y] of [[-9, 1.2], [9, 1.2], [-9, 6.4], [9, 6.4], [-3.4, 8.8]]) k.box(2.4, 1.6, 0.5, STONE_D, x, y, zf + 0.05);
  k.box(5, 1, 5, IRON, 4, H + 1.6, z - 2); for (const q of [-1.6, 0, 1.6]) k.box(0.4, 0.4, 5.4, STEEL, 4 + q, H + 2.5, z - 2); stovepipe(k, -6, H + 1.5, z - 3, 3.4);
  k.box(4, 0.5, 1.5, WOOD, -6, 2.2, zf + 2); k.box(3.6, 1.3, 1, WOOD_D, -6, 0.9, zf + 2);
}]);

// ---- Big town buildings ------------------------------------------------------------
registerItem('wwbank', { r: 22, h: 30, label: 'Bank' }, [k => {
  const L = k.lite, W = 30, D = 24, z = -2.6, zf = z + D / 2, H = 18, C = 0xc9684a;
  k.box(W + 1.6, 1.4, D + 1.6, STONE, 0, 0, z); k.box(W, H, D, C, 0, 0.6, z);
  k.box(W + 1.8, 1.8, D + 1.8, CREAM, 0, H, z); k.box(W - 1, 0.4, D - 1, 0x8f6a52, 0, H + 1.6, z);
  for (const s of [-1, 1]) k.box(2.4, H - 1, 1.4, CREAM, s * 14, 1, zf + 0.3);
  // porch of columns under a pointed gable
  k.box(19, 1.4, 6.4, STONE, 0, 0, zf + 3); k.box(16, 0.7, 7.6, STONE_D, 0, 0, zf + 3.4);
  for (const x of L ? [-7.6, 7.6] : [-7.6, -2.9, 2.9, 7.6]) k.cyl(0.95, 1.15, 12.6, WHITE, x, 1.4, zf + 4.8, { seg: 8 });
  k.box(19, 2.2, 6.4, CREAM, 0, 13.8, zf + 3); roof(k, 20, 6, 7.4, TURQ, TURQ_L, 0, 16, zf + 2.8, 2, false, CREAM);
  SIGN.disc(k, GOLD, 0, 18.6, zf + 6.6, 1.7, BARN); door(k, 0, 1.4, zf + 0.1, 5, 8.6, TIMBER, GOLD);
  for (const s of [-1, 1]) win(k, s * 11, 4, zf + 0.05, 3.2, 8.4, 0, CREAM);
  // the strongroom's glass roof and a dome with a big coin on top
  k.cyl(6.2, 6.6, 3.2, CREAM, 0, H + 1.6, z - 2.4, { seg: 12 }); k.lathe([[6.4, 0], [5.6, 2.6], [3.6, 4.6], [1.2, 5.6]], TURQ, 0, H + 4.6, z - 2.4, { seg: L ? 8 : 14 });
  k.cyl(2, 2, 0.8, GOLD, 0, H + 9.4, z - 2.4, { rx: HALF, seg: 10 }); if (L) return;
  for (const s of [-1, 1]) { k.box(6, 1.5, 9, WHITE, s * 10.6, H + 1.8, z - 2, { topColor: GLASS }); k.box(0.5, 0.4, 9.2, WHITE, s * 10.6, H + 3.2, z - 2); k.box(6.2, 0.4, 0.5, WHITE, s * 10.6, H + 3.2, z - 2); k.panes(s > 0 ? 'e' : 'w', { w: 18, h: 8, cols: 4, rows: 1, gap: 2, color: GLASS, lit: 0.3, frame: CREAM }, s * 15, 5, z); }
  for (let i = 0; i < 8; i++) { const t = i / 8 * PI * 2; k.box(1.5, 1.9, 0.4, GLASS, Math.sin(t) * 6.45, H + 2.2, z - 2.4 + Math.cos(t) * 6.45, { ry: t }); }
  for (const s of [-1, 1]) for (const e of [-1, 1]) k.box(2, 2, 2, CREAM, s * 14.4, H + 1.8, z + e * 11.4, { taper: 0.5 });
  k.box(1, 1, 0.6, CREAM, 0, 18.1, zf + 7.1, { rz: 0.78 }); for (const x of [-11, 11]) k.box(3.9, 1.2, 1, STONE, x, 12.9, zf + 0.2);
}]);

registerItem('wwchurch', { r: 22.5, h: 56, label: 'Church' }, [k => {
  const L = k.lite, W = 20, D = 29, z = -3.4, H = 13, zf = z + D / 2;
  k.box(W + 1.6, 1.2, D + 1.6, STONE_D, 0, 0, z); k.box(W, H, D, WHITE, 0, 0, z);
  roof(k, W + 3, 12, D + 2, TURQ, TURQ_L, 0, H - 0.3, z, 5, false, WHITE);
  for (const s of [-1, 1]) for (const q of L ? [0] : [-10, -3.4, 3.4, 10]) {
    k.panes(s > 0 ? 'e' : 'w', { w: L ? 24 : 2.6, h: 6, color: q > 0 ? MUSTARD : GLASS, lit: 0.4, gap: 0.2, frame: TURQ }, s * 10, 3.6, z + q);
    if (!L) k.box(1.3, 9.6, 1.5, CREAM, s * 10.3, 0, z + q + 3.3);
  }
  // bell tower over the door
  const t = zf + 1.4;
  k.box(9.6, 27, 9, WHITE, 0, 0, t); k.box(10.8, 1.2, 10.2, TURQ, 0, 20, t); k.box(10.8, 1.2, 10.2, TURQ, 0, 27, t);
  for (const a of [-1, 1]) for (const b of [-1, 1]) k.box(1.5, 6.6, 1.5, WHITE, a * 3.7, 28, t + b * 3.4);
  k.cyl(0.9, 2, 2.8, GOLD, 0, 30, t, { seg: 7 }); k.box(10.4, 1.2, 9.8, CREAM, 0, 34.4, t);
  k.hip(10.6, 14.6, 10, TURQ, 0, 35.4, t); k.box(0.8, 6.6, 0.8, GOLD, 0, 49.2, t); k.box(3.6, 0.8, 0.8, GOLD, 0, 52.9, t);
  door(k, 0, 1, t + 4.5, 4.4, 8, BARN, GOLD); k.cyl(1.9, 1.9, 0.6, MUSTARD, 0, 14.6, t + 4.4, { rx: HALF, seg: 10 }); k.box(7.4, 0.9, 3, STONE, 0, 0, t + 5.4);
  if (L) return;
  k.cyl(2.4, 2.4, 0.5, TURQ, 0, 14.65, t + 4.35, { rx: HALF, seg: 10 }); k.box(0.4, 3.6, 0.5, WHITE, 0, 13.1, t + 4.9); k.box(3.6, 0.4, 0.5, WHITE, 0, 14.7, t + 4.9);
  for (let i = 1; i < 4; i++) { const q = 10.9 * (1 - i * 0.24); k.box(q, 0.5, q * 0.94, TURQ_L, 0, 34.9 + i * 3.5, t); }
  for (const s of [-1, 1]) { win(k, s * 7.4, 4, zf, 2, 6, 0, TURQ); k.box(3, 1.6, 2, CACTUS, s * 7.6, 0, zf + 2, { bevel: 0.5 }); k.box(1, 0.8, 1, PINK, s * 7.2, 1.5, zf + 2.2); }
  chimney(k, -6, 18, z - 11, 7);
}]);

/** Balcony all along a south wall: floor, rail, posts. */
function balcony(k, w, p, y, z, rail, post, n) {
  const L = k.lite;
  k.box(w, 0.9, p, WOOD_L, 0, y, z + p / 2); k.box(w, 0.6, 0.6, rail, 0, y + 3.6, z + p - 0.4);
  const c = L ? 2 : n; for (let i = 0; i < c; i++) k.box(0.9, y + 0.2, 0.9, post, (i / (c - 1) - 0.5) * (w - 1.2), 0, z + p - 0.6);
  if (L) { k.box(w, 2.6, 0.3, rail, 0, y + 1, z + p - 0.4); return; }
  k.panes('s', { w, h: 2.9, cols: 14, gap: w / 14 - 0.5, color: rail, lit: 0 }, 0, y + 0.8, z + p - 0.4);
  for (const s of [-1, 1]) k.box(0.5, 0.6, p, rail, s * (w / 2 - 0.3), y + 3.6, z + p / 2);
}
registerItem('wwsaloon', { r: 24, h: 34, label: 'Saloon' }, [[BARN, CREAM, MUSTARD, SLATE, SLATE_L], [TURQ, CREAM, BARN, SHAKE, SHAKE_L]].map(([c, trim, acc, rf, band]) => k => {
  const L = k.lite, W = 33, D = 23, P = 7.6, z = -P / 2, zf = z + D / 2, H = 21;
  k.box(W - 1, H, D, c, 0, 0, z); roof(k, W, 6, D + 0.8, rf, band, 0, H, z - 0.4, 4, false, c);
  front(k, 'arch', W + 0.6, 0, 24, 8.4, zf + 0.3, c, trim);
  k.box(W + 0.6, 0.9, P, WOOD_L, 0, 0, zf + P / 2 + 0.7); balcony(k, W + 0.6, P, 10, zf + 0.7, trim, trim, 6);
  const f = zf + 0.85;
  for (const s of [-1, 1]) { k.box(2.5, 4.4, 0.5, acc, s * 1.35, 2.6, f + 0.6, { ry: s * 0.3 }); win(k, s * 9.6, 2.8, f, 5.4, 5, acc, trim); win(k, s * 6, 13, f, 3, 5, acc, trim); win(k, s * 12.6, 13, f, 3, 5, acc, trim); }
  k.box(5.6, 7.6, 0.3, DARK, 0, 0.9, f); k.box(3, 6.4, 0.4, TIMBER, 0, 10.9, f);
  SIGN.disc(k, CREAM, 0, 25.6, f + 0.1, 4.6, acc); SIGN.mug(k, 0xd98a2a, 0, 25.4, f + 0.6, 2.7);
  for (const s of [-1, 1]) keg(k, s * 14.6, zf + 3.4, 1.15, 0.9);
  chimney(k, -9, 21, z - 6, 7); if (L) return;
  for (const s of [-1, 1]) { k.box(5, 1.4, 0.5, acc, s * 10.4, 22.2, f + 0.1); k.cyl(0.9, 0.7, 1.8, GLOW, s * 4.6, 6, f + 0.9, { seg: 6 }); k.box(6, 1.8, 5, trim, s * 7, 23.4, z - 2 + s, { topColor: GLASS }); }
  k.box(7, 0.5, 4, TIMBER, 0, 0.2, zf + P + 0.4);
}));

registerItem('wwhotel', { r: 26, h: 42, label: 'Hotel' }, [[0xe9b94e, BARN, 0xcc5a44, TURQ, TURQ_L], [0x6fb8ae, SLATE, SLATE_L, BARN, 0xcc5a44]].map(([C, rf, band, hat, hat2]) => k => {
  const L = k.lite, W = 35, D = 24, P = 7, z = -P / 2, zf = z + D / 2, H = 28;
  k.box(W - 1, H, D, C, 0, 0, z); k.box(W + 1, 1.8, D + 1, WHITE, 0, H, z);
  k.box(W - 2, 5, D - 2, rf, 0, H + 1.6, z, { taper: 0.8, topColor: 0x8f6a52 });                                // steep red roof, flat on top
  k.box(W + 0.6, 0.9, P, WOOD_L, 0, 0, zf + P / 2); balcony(k, W, P, 9.6, zf, WHITE, WHITE, 6);
  k.box(W, 0.8, P + 0.4, WOOD_L, 0, 18.8, zf + P / 2); for (const x of L ? [-17, 17] : [-17, -10, -3.5, 3.5, 10, 17]) k.box(0.8, 9, 0.8, WHITE, x, 10, zf + P - 0.6);
  k.box(W, 0.6, 0.6, WHITE, 0, 22.2, zf + P - 0.4); if (!L) k.panes('s', { w: W, h: 2.8, cols: 14, gap: W / 14 - 0.5, color: WHITE, lit: 0 }, 0, 19.5, zf + P - 0.4);
  for (const y of [11.4, 20.4]) k.panes('s', { w: 30, h: 5.6, cols: 6, rows: 1, gap: 2.2, color: GLASS, lit: 0.5, frame: WHITE }, 0, y, zf);
  for (const s of [-1, 1]) win(k, s * 10, 2.4, zf, 7, 5.4, hat);
  door(k, 0, 0.9, zf, 4.6, 7.4, hat, WHITE);
  // round corner tower with a pointed hat
  const tx = -12.6, tz = zf + 0.6;
  k.cyl(4.9, 4.9, 33, WHITE, tx, 0, tz, { seg: 10 }); k.cyl(0.3, 6.4, 8.4, hat, tx, 32.8, tz, { seg: 10 }); k.ball(0.7, GOLD, tx, 40.6, tz, { seg: 4 });
  // gable with the sign: a moon to sleep under
  k.box(13, 7, 5, C, 5, H, zf - 2.6); roof(k, 14.6, 5, 6.4, rf, band, 5, H + 6.8, zf - 2.4, 2, false, WHITE); SIGN.disc(k, NAVY, 5, H + 4.4, zf + 0.1, 3.1, WHITE); SIGN.moon(k, GOLD, 4.8, H + 4.4, zf + 0.6, 2.1, NAVY);
  chimney(k, 12, H + 4, z - 7, 7.4); if (L) return;
  for (const t of [-0.6, 0.3]) for (const y of [22.6, 28.4]) k.box(1.9, 3.2, 0.4, GLASS, tx + Math.sin(t) * 4.85, y, tz + Math.cos(t) * 4.85, { ry: t });
  k.cyl(5.1, 5.1, 0.7, hat, tx, 27, tz, { seg: 10 }); k.cyl(3.5, 4.6, 1, hat2, tx, 35.6, tz, { seg: 10 });
  chimney(k, -9, H + 4, z - 8, 6.4); k.box(8, 1.5, 6, WHITE, 3, H + 6.4, z - 5, { topColor: GLASS });
  for (const s of [-1, 1]) k.panes(s > 0 ? 'e' : 'w', { w: 18, h: 22, cols: 3, rows: 3, gap: 3.2, color: GLASS, lit: 0.3, frame: WHITE }, s * 17, 3, z);
}));

registerItem('wwstable', { r: 26, h: 28, label: 'Stable' }, [[BARN, BARN_D, SHAKE, SHAKE_L, TURQ], [0xd99a3c, 0xb5782a, 0x9c4630, 0xb8603f, CREAM]].map(([c1, c1d, rf, band, hat]) => k => {
  const L = k.lite, W = 25, D = 32, x = -5, z = -1, zf = z + D / 2, H = 10;
  k.box(W, H, D, c1, x, 0, z);
  const g = [[-13.4, 0], [13.4, 0], [9.6, 8.6], [0, 14], [-9.6, 8.6]];                                          // barn roof with a knee
  plate(k, g, D + 2, rf, x, H, z); plate(k, g.map(([a, b]) => [a * 0.93, b * 0.93]), D + 2.5, c1, x, H - 0.1, z);
  if (!L) for (const s of [-1, 1]) {
    for (const [X, Y, a] of [[12.5, 2, 1.155], [10.9, 5.7, 1.155], [7.4, 9.9, 0.512], [3.2, 12.3, 0.512]]) k.box(1.9, 0.5, D + 2.2, band, x + s * X, H + Y, z, { rz: -s * a });
    for (const q of [-0.9, 0.9]) k.box(1, 11.5, 0.5, WHITE, x + s * 3.1, 0.5, zf + 0.7, { rz: q * 0.62 });                                    // crossed boards on the doors
  }
  k.box(1.6, 0.9, D + 2.4, WHITE, x, H + 13.4, z);
  k.box(12.6, 11.6, 0.6, WHITE, x, 0, zf + 0.15); for (const s of [-1, 1]) k.box(5.6, 10.6, 0.6, c1d, x + s * 3, 0.4, zf + 0.4);
  k.box(6, 5, 0.7, WHITE, x, H + 2.8, zf + 1.1); k.box(5, 4, 0.8, DARK, x, H + 3.3, zf + 1.2); k.box(4.6, 2, 1.8, HAY, x, H + 3.3, zf + 1.2);    // hay loft
  k.box(0.9, 0.9, 4, TIMBER, x, H + 10.4, zf + 2.4);
  // open stalls down the side, horses looking out
  const sx = x + W / 2 + 4.6;
  k.box(9.8, 0.8, D - 4, band, sx, 8.6, z, { rz: -0.22 }); k.box(8, 0.4, D - 5, HAY, sx, 0, z);
  for (const q of L ? [-12, 12] : [-13, -4.4, 4.4, 13]) { k.box(0.9, 8, 0.9, TIMBER, sx + 3.8, 0, z + q); k.box(8, 4, 0.5, WOOD, sx, 0, z + q); }
  k.box(0.5, 1, D - 5, WOOD_L, sx + 4, 3.4, z);
  [[-8.6, 0x6e3f26], [0, 0xd9b27a], [8.6, 0x9a5a30]].forEach(([q, c]) => { k.box(1.6, 3.6, 1.6, c, sx + 3.4, 3.6, z + q, { rz: -0.5 }); k.box(3, 1.5, 1.4, c, sx + 4.8, 6, z + q, { rz: -0.4 }); });
  if (L) return;
  k.cyl(3.4, 3.4, 4.2, WHITE, x, H + 14 - 1, z - 4, { seg: 6 }); k.cyl(0.2, 4, 3, hat, x, H + 16.4 - 0.4, z - 4, { seg: 6 });
  k.box(3.2, 2.6, 4, HAY, x - 15, 0, zf - 2, { bevel: 0.4 }); k.box(3, 2.4, 3.8, 0xf0cc62, x - 14.6, 0, zf - 8, { bevel: 0.4, ry: 0.3 });
  for (const s of [-1, 1]) win(k, x + s * 9.4, 4, zf + 0.05, 3, 3.4, 0); k.box(5, 2.4, 2, WATER, sx, 0.2, zf + 1); k.box(5.6, 2, 2.6, WOOD_D, sx, 0, zf + 1, { topColor: WATER });
}));

/** Rough outline of n corners for a slab of rock, as in west.js. */
const hash = (s, i) => { const v = Math.sin(s * 127.1 + i * 311.7) * 43758.5453; return v - Math.floor(v); };
function rough(rx, rz, n, seed, jag) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5 * hash(seed, i)) / n * PI * 2, f = 1 - (jag || 0.12) * hash(seed + 9, i);
    pts.push([Math.sin(t) * rx * f, Math.cos(t) * rz * f]);
  }
  return pts;
}

registerItem('wwminehead', { r: 27, h: 48, label: 'Mine' }, [k => {
  const L = k.lite;
  // the hill with the way in
  let y = 0;
  [[17, 11, 4.4, ROCK_D], [15, 9.6, 4.4, ROCK], [13, 8.2, 4, SAND_D], [10.4, 6.4, 4, ROCK_L], [7, 4.4, 2.6, ROCK]].forEach(([a, b, h, c], i, l) => { if (L && i % 2) return; const q = L && l[i + 1] ? h + l[i + 1][2] : h; k.prism(rough(a, b, L ? 6 : 10, 4 + i), q, c, -7, y, -11, { topColor: ROCK_L }); y += q; });
  k.box(8, 9, 5, 0x1d1716, -9, 0, 0.5); for (const s of [-1, 1]) k.box(1.5, 10, 6, WOOD, -9 + s * 4.6, 0, 0.8); k.box(12.6, 1.8, 6.4, WOOD_L, -9, 9.6, 0.8);
  for (const q of [-1.4, 1.4]) k.box(0.5, 0.5, 20, STEEL, -9 + q, 0.3, 11); if (!L) for (let i = 0; i < 6; i++) k.box(4.8, 0.4, 1, TIMBER, -9, 0, 5 + i * 2.9);
  // headframe with the winding wheel
  const X = 9, Z = -2, top = 38;
  for (const a of [-1, 1]) for (const b of [-1, 1]) limb(k, [X + a * 7.2, 0, Z + b * 7], [X + a * 2.8, top, Z + b * 2.8], 1, 0.8, WOOD_D, L ? 3 : 4);
  limb(k, [X + 4, top - 2, Z], [X + 15.4, 0, Z + 1], 0.9, 1, WOOD_D, 4);
  for (const h of L ? [18] : [10, 20, 29]) { const q = 7.2 - 4.4 * h / top; for (const s of [-1, 1]) { k.box(q * 2 + 1, 0.9, 0.7, WOOD_L, X, h, Z + s * q); if (!L) k.box(0.7, 0.9, q * 2 + 1, WOOD_L, X + s * q, h, Z); } }
  k.box(9, 1.2, 9, WOOD_L, X, top - 0.4, Z); roof(k, 11, 4, 11, BARN, 0xcc5a44, X, top + 6, Z, 2, false); for (const a of [-1, 1]) for (const b of [-1, 1]) if (!L || a === b) k.box(0.8, 6, 0.8, TIMBER, X + a * 3.8, top, Z + b * 3.8);
  k.cyl(4.4, 4.4, 0.9, IRON, X, 33 - 0.5, Z + 5, { rx: HALF, seg: 14 }); k.cyl(3.4, 3.4, 1.1, GOLD, X, 33 - 0.6, Z + 5, { rx: HALF, seg: 12 }); if (!L) for (const q of [0.3, 1.35, 2.4]) k.box(7, 0.6, 0.4, IRON, X, 32.7, Z + 5.7, { rz: q });
  // winding house and ore bin
  k.box(13, 9, 9.6, TURQ, 13, 0, -13); roof(k, 11.4, 5, 14.6, SHAKE, SHAKE_L, 13, 8.8, -13, 3, true, TURQ); stovepipe(k, 18, 11, -16, 8);
  win(k, 13, 3, -8.2, 4, 3.6, CREAM);
  k.box(11, 6, 7.6, WOOD, 13, 4.4, 11.4, { taper: 1.15, topColor: ROCK_D }); k.box(10, 2.6, 6.6, GOLD, 13, 10.2, 11.4, { taper: 0.5 });
  for (const s of [-1, 1]) k.box(1, 5, 7, TIMBER, 13 + s * 4.6, 0, 11.4); if (L) return;
  for (const q of [-3, 0, 3]) k.box(0.7, 6.6, 9, TIMBER, 13 + q * 1.6, 4.2, 11.4); k.box(3, 0.6, 7, IRON, 6, 3, 14, { rz: 0.7 });
  k.cyl(0.4, 5, 3.6, ROCK_L, 1.6, 0, 16, { seg: 8 }); boulder(k, 5, 4, 4.6, -20, 0, 3, 0.5, ROCK); boulder(k, 3.4, 2.6, 3.2, -18, 0, 9.4, 0.1, ROCK_D); tuft(k, -14.6, 9, 1.6); tuft(k, 1, -4, 1.4);
  for (const [a, b, c] of [[1.2, 17, 0.6], [2.6, 15, 1.4]]) k.box(1.5, 1.3, 1.4, GOLD, a, 2.4, b, { ry: c, taper: 0.6 });
  k.cyl(0.9, 0.7, 1.9, GLOW, -9, 7, 4.3, { seg: 6 });
}]);

// ---- Landmarks -----------------------------------------------------------------------
registerItem('wwstation', { r: 40, h: 36, label: 'Station' }, [k => {
  const L = k.lite, C = MUSTARD;
  k.box(70, 2, 34, WOOD_L, 0, 0, 0, { topColor: WOOD }); if (!L) { for (let i = -5; i <= 5; i++) k.box(70.1, 0.14, 0.35, WOOD_D, 0, 1.95, i * 3.1); }
  k.box(70, 2.1, 1.8, CREAM, 0, 0, 16.2); k.box(70, 2.1, 1.2, BARN_D, 0, 0.05, 14.6);
  // the long house
  const z = -7, H = 15;
  k.box(56, H, 15, C, 0, 1.6, z); k.box(57, 1, 16, BARN, 0, 1.6, z); k.box(57, 1.4, 16, WHITE, 0, H, z);
  roof(k, 19, 8.6, 60, BARN, 0xcc5a44, 0, H + 1.2, z, 5, true, CREAM);
  for (const s of [-1, 1]) {
    k.panes('s', { w: 18, h: 6, cols: 4, rows: 1, gap: 1.8, color: GLASS, lit: 0.5, frame: WHITE }, s * 17.4, 5, z + 7.5); door(k, s * 6.6, 2, z + 7.5, 3.6, 8, TURQ);
    chimney(k, s * 18, H + 5, z - 3, 8);
    k.box(6.4, 3.6, 5, C, s * 15, H + 3.4, z + 5); roof(k, 8, 3.4, 7, BARN, 0xcc5a44, s * 15, H + 6.8, z + 4.6, 1, false, CREAM); if (!L) win(k, s * 15, H + 4, z + 7.5, 3, 2.4, 0);
  }
  // canopy over the platform, striped
  const n = L ? 1 : 20, w = 64; for (let i = 0; i < n; i++) k.box(w / n, 0.8, 15.4, L ? TURQ : i % 2 ? CREAM : TURQ, -w / 2 + (i + 0.5) * w / n, 12.4, 7.6, { rx: 0.12 });
  for (const x of L ? [-30, -10, 10, 30] : [-30, -20, -10, 10, 20, 30]) { k.box(1.1, 10.6, 1.1, WHITE, x, 1.8, 13.4); if (!L) for (const s of [-1, 1]) k.box(3.2, 0.6, 0.6, WHITE, x + s * 1.3, 10, 13.4, { rz: s * 0.8 }); }
  // clock tower in the middle
  const t = z + 3.4;
  k.box(11, 27, 11, CREAM, 0, 1.6, t); k.box(12.6, 1.4, 12.6, BARN, 0, 17.8, t); k.box(12.6, 1.4, 12.6, BARN, 0, 27.6, t); k.hip(13.4, 7.6, 13.4, TURQ, 0, 28.8, t); k.ball(0.8, GOLD, 0, 35.2 - 0.9, t, { seg: 5 });
  const face = (x, zz, ry) => { k.cyl(3.7, 3.7, 0.6, TIMBER, x, 23.4 - 0.3, zz, { rx: HALF, ry: 0, rz: ry, seg: 12 }); };
  face(0, t + 5.5, 0); k.cyl(3.1, 3.1, 0.6, WHITE, 0, 23.1, t + 5.8, { rx: HALF, seg: 12 }); k.box(0.5, 2.6, 0.4, BLACK, 0, 23.3, t + 6.3); k.box(2, 0.5, 0.4, BLACK, 0.9, 23.2, t + 6.3);
  door(k, 0, 2, t + 5.5, 5, 8.6, BARN, WHITE);
  // luggage, benches, signal
  for (const [x, c, s] of [[-26, BARN, 1], [-22.6, NAVY, 0.8], [24, 0x7c4526, 1.1]]) { k.box(4 * s, 2.6 * s, 2.6 * s, c, x, 2, 9.6, { ry: s - 1 }); if (!L) k.box(0.5, 2.8 * s, 2.8 * s, GOLD, x + 0.7, 2, 9.6, { ry: s - 1 }); }
  k.box(1, 17, 1, WHITE, 32.6, 2, -12); k.box(7, 1.8, 0.7, RED, 29.6, 15.6, -11.4, { rz: -0.35 }); if (L) return;
  for (let i = 1; i < 3; i++) k.box(13.4 - i * 4, 0.5, 13.4 - i * 4, TURQ_L, 0, 28.7 + i * 2.4, t);
  for (const x of [-13, 13]) { k.box(6, 0.7, 2, WOOD_D, x, 4, 3.4); k.box(6, 2, 0.5, WOOD_D, x, 4.6, 2.5); k.box(5, 2, 1.4, IRON, x, 2, 3.4); }
  for (const x of [-15, 15]) { k.cyl(0.9, 0.7, 2, GLOW, x, 9.4, 13.4, { seg: 6 }); }
  for (const s of [-1, 1]) k.panes(s > 0 ? 'e' : 'w', { w: 9, h: 6, cols: 2, rows: 1, gap: 1.6, color: GLASS, lit: 0.5, frame: WHITE }, s * 28, 5, z);
  k.box(1.2, 1.2, 1.2, GOLD, 32.6, 19, -12, { ry: 0.78 }); for (const [x, c] of [[-33, TURQ], [-31, MUSTARD]]) k.cyl(1.2, 1.2, 3.4, c, x, 2, -6, { seg: 7 });
  for (const s of [-1, 1]) { k.box(5, 1.6, 2.2, WOOD, s * 33, 2, 2, { topColor: CACTUS, ry: HALF }); for (const q of [-1.4, 0, 1.4]) k.box(0.9, 1, 0.9, q ? PINK : GOLD, s * 33, 3.5, 2 + q, { ry: 0.6 }); }
}]);

registerItem('wwarch', { r: 41, h: 54, label: 'Rock arch' }, [k => {
  // slab upon slab: two feet, and over the gap one back
  const L = k.lite, n = L ? 6 : 9;
  const T = [[4.6, 38, 13, 15.5, ROCK_D], [4.6, 36, 14, 14, ROCK], [2, 35.6, 14.4, 13.6, SAND], [5.6, 33, 16, 12, ROCK_L], [5.6, 32.6, 17, 11.4, ROCK], [2, 33.6, 16, 11.8, ROCK_D], [5.4, 32.4, 14, 11, ROCK_L], [4, 32, 9.6, 11, ROCK],
    [2, 33, 0, 11.4, SAND], [5, 31, 0, 10.6, ROCK], [2, 30, 0, 10.6, ROCK_D], [5.4, 27, 0, 9.6, ROCK_L], [3, 20, 0, 8, ROCK], [2.4, 12, 0, 6, ROCK_L]];
  let y = 0;
  for (let i = 0; i < T.length; i++) {
    let [h, out, gap, d, c] = T[i];
    if (L && i !== 8 && i !== 7 && i + 1 < T.length && !(T[i][2] && !T[i + 1][2])) h += T[++i][0];
    if (!gap) k.prism(rough(out, d, n + 3, 3 + (i >> 1), 0.1), h, c, 0, y, 0, { topColor: ROCK_L });
    else for (const s of [-1, 1]) { const w = (out - gap) / 2, e = s < 0 ? 1 : 0.94; k.prism(rough(w, d * e, n, 5 + (i >> 1) + s, 0.16), h, c, s * (gap + w) * e, y, s * 1.2, { topColor: ROCK_L }); }
    y += h;
  }
  if (!L) for (const s of [-1, 1]) { k.box(7, 3.4, 9, ROCK, s * 12.4, 29.4, 0, { rz: s * -0.7 }); }                                                 // rounds the corners of the gap
  boulder(k, 9, 7, 8, -24, 0, 17, 0.5, ROCK); boulder(k, 6, 5, 6, 20, 0, 18, 0.2, ROCK_D); boulder(k, 5, 4, 5, 3, 0, 10, 0.8, ROCK_L);
  for (const [x, z, s, h] of [[-15, 19, 2.2, 0], [28, 16, 2, 0], [-6, 2, 1.8, 53 - 5.6], [12, -3, 2, 53 - 5.6], [-31, 3, 1.6, 0]]) if (!L || !h) tuft(k, x, z, s, h);
  if (L) return;
  for (const [x, z, w] of [[-14, 3, 7], [6, -3, 8], [15, 2, 5]]) k.box(w, 0.8, w * 0.6, SAGE, x, y - 5.6, z, { ry: x, taper: 0.7 });
  for (const [x, yy, z] of [[-33, 9, 12.5], [25, 11, 11]]) k.box(5, 1, 3, ROCK_L, x, yy, z, { ry: 0.3 });
}]);

registerItem('wwfort', { r: 50, h: 42, label: 'Fort' }, [k => {
  const L = k.lite, Q = 30.4, H = 13;
  k.box(Q * 2 + 2, 0.4, Q * 2 + 2, SAND, 0, 0, 0); k.box(13, 0.5, 46, SAND_D, 0, 0, 12); k.box(44, 0.5, 11, SAND_D, 0, 0, -2);
  // stockade: a log wall round an open yard
  const wall = (x0, z0, x1, z1) => {
    const d = Math.hypot(x1 - x0, z1 - z0), ry = Math.atan2(-(z1 - z0), x1 - x0);
    k.box(d, L ? H : H - 3.6, 1.4, L ? WOOD : WOOD_D, (x0 + x1) / 2, 0, (z0 + z1) / 2, { ry, topColor: WOOD_L }); if (L) return;
    const n = Math.round(d / 2.9);
    for (let i = 0; i < n; i++) { const t = (i + 0.5) / n; k.cyl(1.1, 1.4, H - (i % 3) * 0.5, [WOOD, WOOD_L, 0xc89a68][i % 3], x0 + (x1 - x0) * t, 0, z0 + (z1 - z0) * t, { seg: 5, topColor: CREAM }); }
  };
  wall(-Q, -Q, Q, -Q); wall(-Q, -Q, -Q, Q); wall(Q, -Q, Q, Q); wall(-Q, Q, -7.4, Q); wall(7.4, Q, Q, Q);
  if (!L) { k.box(Q * 2 - 6, 0.7, 3, WOOD_L, 0, 8.4, -Q + 2.4); for (const s of [-1, 1]) k.box(3, 0.7, Q * 2 - 6, WOOD_L, s * (Q - 2.4), 8.4, 0); }   // walk behind the logs
  for (const a of [-1, 1]) for (const b of [-1, 1]) {                                                                                       // corner towers
    const x = a * (Q - 0.4), z = b * (Q - 0.4), c = a === b ? BARN : TURQ;
    k.box(7.8, 15, 7.8, WOOD_D, x, 0, z); k.box(10, 1, 10, WOOD_L, x, 15, z); k.box(10, 2.4, 10, WOOD, x, 16, z, { topColor: TIMBER });
    for (const p of [-1, 1]) for (const q of [-1, 1]) if (!L || p === q) k.box(0.9, 6.4, 0.9, TIMBER, x + p * 4.2, 18, z + q * 4.2);
    k.hip(11.8, 5.6, 11.8, c, x, 23.6, z); if (L) continue;
    k.box(7, 0.5, 7, c === BARN ? 0xcc5a44 : TURQ_L, x, 25.2, z, { taper: 0.8 }); for (const y of [4, 9.4]) k.box(8.2, 0.7, 8.2, WOOD_L, x, y, z); k.box(2, 3, 0.3, DARK, x, 10.6, z + 4);
  }
  // gate
  for (const s of [-1, 1]) { k.box(2.6, 20, 2.6, TIMBER, s * 7.6, 0, Q); k.box(6.4, 11, 0.9, WOOD_L, s * 9.4, 0.6, Q - 4, { ry: s * -1.2 }); if (!L) k.box(6.6, 1, 1.1, IRON, s * 9.4, 8, Q - 4, { ry: s * -1.2 }); }
  k.box(20, 2.4, 2.8, TIMBER, 0, 17, Q); k.box(7, 3.6, 0.8, BARN, 0, 15.4, Q + 1.4); SIGN.star(k, GOLD, 0, 17.2, Q + 2, 1.7);
  // quarters along the back, stores at the side
  k.box(40, 9, 11, CREAM, 0, 0, -22); roof(k, 14, 6, 42, BARN, 0xcc5a44, 0, 8.8, -22, 3, true, CREAM); k.box(40, 0.8, 4.6, WOOD_L, 0, 0, -14.4); k.box(40, 0.6, 5, SHAKE, 0, 7.6, -14.4, { rx: 0.25 });
  for (const x of L ? [-19, 19] : [-19, -9.5, 0, 9.5, 19]) k.box(0.8, 7.2, 0.8, WHITE, x, 0.6, -12.6); k.panes('s', { w: 34, h: 3.6, cols: 6, rows: 1, gap: 3, color: GLASS, lit: 0.4, frame: TURQ }, 0, 3, -16.5); chimney(k, -12, 11, -24, 7); chimney(k, 12, 11, -24, 7);
  k.box(10, 8, 18, 0xd9a24e, 23, 0, 5); roof(k, 12.6, 5, 20, TURQ, TURQ_L, 23, 7.8, 5, 3, false, 0xd9a24e);
  // flag, plain stripes
  k.box(0.9, 38, 0.9, WHITE, -4, 0, 4, { taper: 0.7 }); k.ball(1, GOLD, -4, 38, 4, { seg: 5 }); k.box(11, 2.6, 0.5, TURQ, 1.8, 35, 4); k.box(11, 2.4, 0.5, CREAM, 1.8, 32.6, 4); k.box(11, 2.4, 0.5, BARN, 1.8, 30.2, 4); k.box(4, 1.4, 4, STONE, -4, 0, 4);
  // things in the yard
  for (const [x, z, c] of [[-22, 8, BARN], [-22, 18, TURQ]]) { k.box(9, 0.6, 7.4, WOOD, x, 0.3, z); k.gable(8, 7, 7.6, CREAM, x, 0.8, z, { endColor: c }); if (!L) k.box(8.4, 0.5, 1, c, x, 7.3, z); }
  k.cyl(2.6, 2.6, 2.6, STONE, 11, 0, 14, { seg: 8, topColor: WATER }); if (L) return;
  for (const s of [-1, 1]) k.box(0.6, 7, 0.6, TIMBER, 11 + s * 2.5, 0, 14); k.gable(7, 2.4, 5, BARN, 11, 6.8, 14, {});
  for (const [x, z] of [[14, 24], [17, 23], [15.6, 20.6]]) keg(k, x, z, 1); k.box(4, 3, 3.6, HAY, 15, 0, -6, { bevel: 0.4 }); k.box(4, 3, 3.6, 0xf0cc62, 14.6, 3, -6, { bevel: 0.4, ry: 0.4 });
  k.box(5, 3, 3, WOOD_L, -12, 0, 24, { ry: 0.3 }); k.box(3, 3, 3, WOOD, -11.6, 3, 24, { ry: 0.7 });
}]);

registerItem('wwmesa', { r: 56, h: 64, label: 'Mesa' }, [k => {
  const L = k.lite;
  // the same bands run through the table and the buttresses leaning on it
  const B = [[1, 4, ROCK_D], [0.94, 4.4, ROCK], [0.87, 3, SAND_D], [0.8, 4, ROCK_D], [0.7, 11, ROCK], [0.715, 2.4, SAND], [0.69, 9, ROCK_L], [0.705, 2.4, ROCK_D], [0.67, 10, ROCK], [0.685, 2.4, SAND], [0.65, 8.4, ROCK_L]];
  const rock = (x, z, rx, rz, n, seed, upTo) => {
    let y = 0;
    for (let i = 0; i < upTo; i++) {
      let [s, h, c] = B[i];
      if (L && i < 3) h += B[++i][1];
      k.prism(rough(rx * s, rz * s, n, seed + (i > 3 ? 1 : 0), 0.12), h, c, x, y, z, { topColor: i < 4 ? SAND_D : ROCK_L }); y += h;
    }
    return y;
  };
  const top = rock(0, 0, 54, 46, L ? 9 : 15, 2, B.length);
  for (const [x, z, a, b, m, up] of L ? [[-30, 24, 18, 16, 5, 7], [26, 26, 20, 16, 5, 9]] : [[-31, 25, 18, 16, 7, 7], [-6, 34, 17, 14, 7, 9], [26, 26, 21, 17, 8, 9], [39, 2, 16, 18, 7, 7], [-40, -4, 15, 18, 7, 9]]) rock(x, z, a, b, m, m + up, up);
  k.prism(rough(32, 26, L ? 8 : 13, 6, 0.1), 0.9, 0xc9a25a, 0, top, 0, null);                                                 // grass on the table top, in patches
  const green = [[-14, 6, 11, 8, SAGE], [10, -8, 13, 9, SAGE_L], [15, 11, 9, 7, SAGE], [-10, -13, 9, 6, SAGE_L], [0, 15, 8, 5, 0x6f9148]];
  green.forEach(([x, z, a, b, c], i) => { if (!L || i < 3) k.prism(rough(a, b, L ? 5 : 8, 20 + i, 0.3), 0.6, c, x, top + 0.8, z); });
  boulder(k, 8, 6, 7, -47 + 8, 0, 33 - 1, 0.5, ROCK); boulder(k, 6, 5, 6, 8, 0, 49, 0.2, ROCK_D); if (L) return;
  for (const [x, z, s] of [[-20, 9, 2], [-8, 3, 2.4], [6, -12, 2.2], [18, -5, 2], [19, 14, 2.3], [-14, -14, 1.9], [2, 16, 2.1], [25, 2, 1.8]]) k.box(s * 1.8, s * 1.2, s * 1.6, x > 0 ? 0x5f8a48 : SAGE, x, top + 1, z, { ry: x, taper: 0.6 });
  for (const [x, z] of [[-3, -5], [13, 4]]) { k.cyl(0.8, 0.9, 6, CACTUS, x, top + 0.9 - 2, z, { seg: 6 }); k.box(3.4, 0.9, 0.9, CACTUS, x, top + 1.4, z); }
  boulder(k, 5, 4, 5, 40, 0, 32, 0.9, ROCK_L); boulder(k, 4, 3, 4, -14, 0, 51, 0.9, ROCK_L); tuft(k, -25, 44, 2.2); tuft(k, 20, 47, 2); tuft(k, 46, 21, 2); tuft(k, -50, 14, 2);
  for (const [x, y, z, w] of [[-11, 21, 30, 9], [8, 33, 30, 7], [31, 19, 28, 10]]) k.box(w, 1, 4, 0xe9c58a, x, y, z, { ry: x * 0.02 });
}]);

})();
