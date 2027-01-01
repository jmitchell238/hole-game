// City items: vehicles, homes and shops. Built with the kit in js/kit.js.
// Vehicles point along +x. Homes and shops face +z. The camera looks down from
// the south, so bonnets, roofs and south walls carry the detail.
(function () {
'use strict';

const HALF_PI = Math.PI / 2;
const GLASS = 0x22364f, TIRE = 0x25272d, HUB = 0xc9ced4, TRIM = 0x3a3f4a, CHROME = 0xd9dde2;
const WARM = 0xffe9a0, TAIL = 0xe03a30, CREAM = 0xf1dfb8, WHITE = 0xf7f3e8;
const BRICK = 0xc4573a, TERRA = 0xd97b45, TEAL = 0x2f9c95, NAVY = 0x2c4a72, MUSTARD = 0xe8ae3c;
const LEAF = 0x4f9d3a, WOOD = 0x9c6238, STONE = 0xa89f92, SLATE = 0x4b5566, PANE = 0x3f8fc4;
const PAINTS = [0xd8433a, 0x2f6fc4, 0xf0b32e, 0xf4f0e4, 0x2f9c95, 0xe8743b, 0x7a4fb5, 0x3a4250];

// ---- Shared parts --------------------------------------------------------------
/** A side outline [[x, y], ...] pulled across the width: bonnets, cabs, noses. */
function side(k, pts, width, color, z, o) {
  return k.prism(pts.map(([x, y]) => [x, -y]), width, color, 0, -width / 2, z || 0,
    Object.assign({ rx: HALF_PI }, o));
}

/** One axle for each x: tyres that show on both sides, with hubcaps. */
function axles(k, xs, halfWidth, r) {
  const w = halfWidth * 2;
  for (const x of xs) {
    if (k.lite) { k.box(r * 1.8, r * 1.9, w, TIRE, x, 0.05, 0); continue; }
    k.cyl(r, r, w, TIRE, x, r - w / 2, 0, { rx: HALF_PI, seg: 10 });
    k.cyl(r * 0.5, r * 0.5, w + 0.3, HUB, x, r - w / 2 - 0.15, 0, { rx: HALF_PI, seg: 5 });
  }
}

/** Head and tail lights at both ends. */
function lights(k, xf, xb, z, y, size) {
  if (k.lite) return;
  const s = size || 1.5;
  for (const q of [-z, z]) {
    k.box(0.7, s * 0.8, s, WARM, xf, y, q);
    k.box(0.7, s * 0.7, s, TAIL, xb, y, q);
  }
}

/** Glass cabin under a painted roof with bright sides. */
function cabin(k, len, wide, h, x, y, o) {
  const q = o || {}, t = q.taper || 0.8;
  k.box(len, h, wide, GLASS, x, y, 0, { taper: t });
  k.box(len * t + 0.5, 0.9, wide * t + 0.7, q.roof === undefined ? WHITE : q.roof, x, y + h - 0.15, 0,
    { bevel: 0.4, tint: q.roof === undefined });
  if (!k.lite && !q.plain)              // door pillar, so the glass reads as windows
    k.box(0.7, h, wide * 0.93, 0xffffff, x - len * 0.04, y, 0, { taper: t, tint: q.roof === undefined });
}

/** Tile bands on a pitched roof (same numbers as the k.gable under it). */
function tiles(k, w, h, d, over, x, y, z, color, n, alongZ) {
  if (k.lite) return;
  const Z = d / 2 + over, a = Math.atan2(h, Z), len = Math.hypot(h, Z), wide = w + over * 2 + 0.3;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.28) / n, out = Z * (1 - t) + Math.sin(a) * 0.1, up = y + h * t + Math.cos(a) * 0.1 - 0.25;
    for (const s of [1, -1]) {
      if (alongZ) k.box(len / n * 0.45, 0.5, wide, color, x + s * out, up, z, { rz: -s * a });
      else k.box(wide, 0.5, len / n * 0.45, color, x, up, z + s * out, { rx: s * a });
    }
  }
  if (alongZ) k.box(1.3, 0.8, wide + 0.3, color, x, y + h - 0.45, z);
  else k.box(wide + 0.3, 0.8, 1.3, color, x, y + h - 0.45, z);
}

/** Striped awning leaning out of a south wall. y: its lower edge. */
function awning(k, w, out, color, x, y, z, n, color2) {
  const drop = out * 0.5, len = Math.hypot(out, drop), a = Math.atan2(drop, out);
  const c2 = color2 === undefined ? WHITE : color2, m = k.lite ? 1 : n || 7;
  for (let i = 0; i < m; i++)
    k.box(w / m, 0.6, len, k.lite ? color : i % 2 ? c2 : color,
      x - w / 2 + (i + 0.5) * w / m, y + drop / 2, z + out / 2, { rx: a });
}

/** Flat roof with a raised edge: trim all round, darker deck inside. */
function flatRoof(k, w, d, x, y, z, trim, deck, h) {
  const t = h || 1.6;
  k.box(w + 1, t, d + 1, trim, x, y, z, { bevel: 0.3 });
  k.box(w - 1.2, 0.3, d - 1.2, deck, x, y + t - 0.12, z);
}

function acUnit(k, x, y, z, s) {
  const q = s || 1;
  k.box(4 * q, 2.4 * q, 3.4 * q, 0xb9c0c8, x, y, z, { bevel: 0.3 });
  if (!k.lite) k.cyl(1.2 * q, 1.2 * q, 0.3, TRIM, x, y + 2.4 * q, z, { seg: 8 });
}

function chimney(k, x, y, z, h, color) {
  k.box(2.8, h, 2.8, color, x, y, z, { topColor: STONE });
  if (k.lite) return;
  k.box(3.6, 0.9, 3.6, STONE, x, y + h - 0.6, z);
  k.cyl(0.6, 0.8, 1.3, 0x7a3a2a, x, y + h + 0.2, z, { seg: 6 });
}

function bushBox(k, w, x, y, z, flowers) {
  if (k.lite) return;
  k.box(w, 1.1, 1.3, WOOD, x, y, z);
  k.box(w - 0.4, 0.9, 1.1, LEAF, x, y + 1, z, { bevel: 0.3 });
  if (flowers) for (const s of [-0.3, 0.05, 0.35]) k.box(0.7, 0.6, 0.7, flowers, x + w * s, y + 1.6, z + 0.2);
}

function door(k, x, z, color, h) {
  if (!k.lite) k.box(3.4, h || 6.6, 0.6, WHITE, x, 0, z);
  k.box(2.6, (h || 6.6) - 0.5, 0.8, color, x, 0, z + 0.1);
}

// ---- Small vehicles ------------------------------------------------------------
registerItem('motorbike', { r: 4.9, h: 6, label: 'Motorbike' }, [k => {
  const paint = { tint: true };
  for (const x of [-2.95, 2.95]) {
    if (k.lite) { k.box(3.2, 3.2, 1.4, TIRE, x, 0.05, 0); continue; }
    k.cyl(1.8, 1.8, 1.5, TIRE, x, 1.05, 0, { rx: HALF_PI, seg: 10 });
    k.cyl(1, 1, 1.7, CHROME, x, 0.95, 0, { rx: HALF_PI, seg: 6 });
  }
  k.box(3.8, 2.4, 2, TRIM, 0, 0.9, 0);                                       // engine
  side(k, [[-0.9, 3], [1.9, 2.6], [2.5, 3.9], [1.5, 5], [-0.4, 4.5]], 2.6, 0xffffff, 0, paint);   // tank
  k.box(3.2, 1.1, 2.3, 0x4a332a, -1.9, 3.4, 0, { bevel: 0.45, rz: -0.06 });  // seat
  k.box(2, 1.5, 2.1, 0xffffff, -3.7, 3, 0, { rz: -0.3, bevel: 0.4, tint: true });   // tail
  k.box(0.7, 0.7, 5.4, TRIM, 1.6, 5, 0);                                     // handlebar
  if (k.lite) return;
  for (const z of [-0.95, 0.95]) {
    k.box(0.5, 4.4, 0.5, CHROME, 2.65, 1.2, z, { rz: 0.3 });                 // fork
    k.cyl(0.5, 0.42, 4.2, CHROME, -2, -0.8, z * 1.5, { rz: HALF_PI, seg: 5 });   // exhausts
  }
  k.box(1.6, 1.7, 1.2, 0x6a4a34, -3.3, 1.9, 1.55, { bevel: 0.3 });           // saddle bags
  k.box(1.6, 1.7, 1.2, 0x6a4a34, -3.3, 1.9, -1.55, { bevel: 0.3 });
  k.box(2.4, 0.5, 1.9, 0xffffff, 3.2, 2.85, 0, { tint: true, taper: 0.8 });  // front guard
  k.ball(0.95, WARM, 2.7, 3.5, 0, { seg: 7 });
  k.box(0.3, 1.5, 2.2, 0xbfe4f0, 2.2, 4.7, 0, { rz: 0.45 });                 // windscreen
  k.box(0.9, 0.95, 1.1, TIRE, 1.6, 4.85, 2.3); k.box(0.9, 0.95, 1.1, TIRE, 1.6, 4.85, -2.3);
  k.box(1.8, 0.2, 0.8, WHITE, 0.6, 4.75, 0, { rz: 0.24 });                   // tank stripe
  k.box(0.4, 0.7, 1.4, TAIL, -4.55, 3.3, 0);
}], { tints: [0xd8433a, 0x2f6fc4, 0xf0b32e, 0x2f9c95, 0xe8743b, 0x7a4fb5] });

/** Wheel arches, bumpers and mirrors of a car (full version only). */
function carTrim(k, o) {
  const { xs, half, r, front, back, mirrorX, mirrorY } = o;
  for (const x of xs) for (const s of [-1, 1])
    k.box(r * 2.6, 0.7, 0.7, 0xc4c4c4, x, r * 2 + 0.2, s * (half + 0.05), { tint: true });
  k.box(0.9, 1.1, half * 1.9, CHROME, front, 1.3, 0, { bevel: 0.3 });
  k.box(0.9, 1.1, half * 1.9, CHROME, back, 1.3, 0, { bevel: 0.3 });
  for (const s of [-1, 1]) k.box(1, 0.8, 1, 0xffffff, mirrorX, mirrorY, s * (half + 0.45), { tint: true });
}

registerItem('hatch', { r: 9, h: 8, label: 'Little car' }, [k => {
  k.box(16.4, 1.4, 7.2, TRIM, 0, 1, 0, { bevel: 0.4 });
  side(k, [[-8, 1.9], [8, 1.9], [8, 3.7], [7.2, 4.6], [3.2, 5.1], [-7.2, 5.1], [-8, 4.2]], 7.4, 0xffffff, 0, { tint: true });
  cabin(k, 10.4, 7.2, 2.6, -2, 5, { taper: 0.82, roof: WHITE });
  axles(k, [-4.9, 4.9], 4, 1.9);
  lights(k, 7.9, -7.9, 2.5, 2.9, 1.8);
  if (k.lite) return;
  carTrim(k, { xs: [-4.9, 4.9], half: 3.7, r: 1.9, front: 8.1, back: -8.1, mirrorX: 2.6, mirrorY: 4.8 });
  k.box(4.2, 0.6, 4, GLASS, -1.4, 7.95, 0);                                  // glass roof
  for (const z of [-1.3, 1.3]) k.box(3.6, 0.25, 0.9, WHITE, 5.3, 4.72, z, { rz: -0.13 });   // bonnet stripes
  k.box(1.5, 0.5, 6.6, 0xffffff, -6.9, 7.3, 0, { rz: 0.16, tint: true });    // spoiler
  k.box(0.5, 0.8, 2.6, TRIM, 8.1, 3, 0);
}], { tints: PAINTS });

registerItem('sedan', { r: 9.8, h: 8, label: 'Car' }, [k => {
  k.box(18, 1.4, 7.5, TRIM, 0, 1, 0, { bevel: 0.4 });
  side(k, [[-8.9, 2], [8.9, 2], [8.9, 3.4], [8.2, 4.2], [3.6, 4.8], [-8, 4.8], [-8.9, 4]], 7.6, 0xffffff, 0, { tint: true });
  cabin(k, 9.6, 7.2, 2.6, -1, 4.7, { taper: 0.76 });
  axles(k, [-5.5, 5.5], 4.1, 2);
  lights(k, 8.8, -8.8, 2.6, 2.7, 1.8);
  if (k.lite) return;
  carTrim(k, { xs: [-5.5, 5.5], half: 3.8, r: 2, front: 9, back: -9, mirrorX: 3.2, mirrorY: 4.5 });
  k.box(4, 0.35, 4.4, 0xe2e2e2, 5.9, 4.35, 0, { rz: -0.13, tint: true });    // bonnet panel
  k.box(2.2, 0.35, 5.4, 0xe2e2e2, -7, 4.65, 0, { tint: true });              // boot lid
  for (const z of [-2.2, 2.2]) k.box(6.4, 0.6, 0.45, CHROME, -1, 7.9, z);   // roof rails
  k.box(16.6, 0.5, 7.9, CHROME, 0, 3.1, 0);                                  // side trim
  k.box(0.5, 0.9, 2.8, TRIM, 8.9, 2.7, 0);
}], { tints: PAINTS });

registerItem('taxi', { r: 9.8, h: 9, label: 'Taxi' }, [k => {
  k.box(18, 1.4, 7.5, TRIM, 0, 1, 0, { bevel: 0.4 });
  side(k, [[-8.9, 2], [8.9, 2], [8.9, 3.4], [8.2, 4.2], [3.6, 4.8], [-8, 4.8], [-8.9, 4]], 7.6, 0xf7bb22);
  cabin(k, 9.6, 7.2, 2.6, -1, 4.7, { taper: 0.78, roof: 0xf7bb22 });
  axles(k, [-5.5, 5.5], 4.1, 2);
  lights(k, 8.8, -8.8, 2.6, 2.7, 1.7);
  k.box(1.8, 1.3, 4.4, WHITE, -1, 7.8, 0, { bevel: 0.35 });                  // roof sign
  if (k.lite) return;
  k.box(1.9, 0.5, 4.5, 0x25272d, -1, 7.9, 0);
  k.box(7.2, 1, 7.85, WHITE, -1, 3, 0);
  for (let i = 0; i < 3; i++) k.box(1.2, 1, 7.95, 0x25272d, -4 + i * 2.4, 3, 0);
  k.box(1.6, 0.25, 4.6, WHITE, 5.9, 4.42, 0, { rz: -0.13 });
  k.box(0.8, 0.7, 9.2, 0xf7bb22, 3, 4.6, 0);
}]);

registerItem('suv', { r: 9.8, h: 10, label: 'Off-roader' }, [k => {
  k.box(17.6, 1.6, 7.5, TRIM, 0, 1.3, 0, { bevel: 0.4 });
  side(k, [[-8.4, 2.5], [8.6, 2.5], [8.6, 5], [7.9, 5.8], [3.8, 6.2], [-8.4, 6.2]], 7.7, 0xffffff, 0, { tint: true });
  cabin(k, 12, 7.4, 2.6, -2.2, 6.1, { taper: 0.88 });
  axles(k, [-5.2, 5.4], 4.3, 2.3);
  lights(k, 8.5, -8.3, 2.7, 4, 1.7);
  if (k.lite) return;
  for (const z of [-2.6, 2.6]) k.box(9, 0.5, 0.5, TRIM, -2.2, 9.2, z);       // roof rack
  k.box(3.4, 0.9, 4, WOOD, -4.2, 9.2, 0, { bevel: 0.25 });
  k.box(2.4, 0.9, 3.4, TEAL, 0.6, 9.2, 0, { bevel: 0.3 });
  k.cyl(1.8, 1.8, 1, TIRE, -8.7, 3.8, 0, { rz: HALF_PI, seg: 10 });          // spare wheel
  k.box(3.4, 0.4, 4, 0xd0d0d0, 6, 5.75, 0, { rz: -0.09, tint: true });
}], { tints: [0x3f7d4a, 0xd8433a, 0x2f6fc4, 0xf4f0e4, 0xe8743b, 0x3a4250] });

registerItem('police', { r: 9.8, h: 9, label: 'Police car' }, [k => {
  const NV = 0x1f3a78;
  k.box(18, 1.4, 7.5, TRIM, 0, 1, 0, { bevel: 0.4 });
  side(k, [[-8.9, 2], [8.9, 2], [8.9, 3.4], [8.2, 4.2], [3.6, 4.8], [-8, 4.8], [-8.9, 4]], 7.6, NV);
  k.box(6.6, 2.9, 7.8, WHITE, -1, 2, 0);                                      // white doors
  cabin(k, 9.6, 7.2, 2.6, -1, 4.7, { taper: 0.78, roof: WHITE });
  axles(k, [-5.5, 5.5], 4.1, 2);
  lights(k, 8.8, -8.8, 2.6, 2.7, 1.7);
  k.box(1.7, 1.2, 2.5, 0xe83a30, -0.6, 7.9, 1.3, { bevel: 0.3 });
  k.box(1.7, 1.2, 2.5, 0x2f7df0, -0.6, 7.9, -1.3, { bevel: 0.3 });
  if (k.lite) return;
  k.cyl(1.1, 1.1, 0.25, MUSTARD, -1, 1.65, 3.9, { rx: HALF_PI, seg: 6 });     // badge
  k.box(3, 0.25, 4.4, WHITE, 6.1, 4.4, 0, { rz: -0.13 });
  k.box(0.9, 1.6, 4, TRIM, 9, 1.6, 0);                                        // push bar
  k.box(0.8, 0.7, 9.2, NV, 3, 4.6, 0);
}]);

const pickup = load => k => {
  k.box(17.8, 1.5, 7.2, TRIM, 0, 1.2, 0, { bevel: 0.4 });
  side(k, [[-1, 2.4], [9, 2.4], [9, 4.3], [8.3, 5.1], [5, 5.5], [-1, 5.5]], 7.6, 0xffffff, 0, { tint: true });
  cabin(k, 6.6, 7.2, 2.7, 1.6, 5.4, { taper: 0.82 });
  k.box(8.2, 1, 7.4, 0x5a4634, -5, 2.4, 0);                                   // bed
  for (const z of [-3.5, 3.5]) k.box(8.4, 2.6, 0.7, 0xffffff, -5, 2.6, z, { tint: true });
  k.box(0.7, 2.6, 7.4, 0xffffff, -8.7, 2.6, 0, { tint: true });
  axles(k, [-5.4, 5.6], 4.1, 2.2);
  lights(k, 8.7, -8.9, 2.7, 3.2, 1.6);
  if (load) {                                                                  // crates of oranges
    k.box(3.2, 2.2, 5.8, WOOD, -6.8, 3.4, 0);
    k.box(2.9, 1.2, 5.4, 0xf08a2c, -6.8, 5.3, 0, { bevel: 0.6 });
    if (!k.lite) { k.box(3, 1.6, 2.6, TEAL, -3, 3.4, 1.6, { bevel: 0.3 }); k.ball(1.5, LEAF, -3, 3.4, -1.7); }
  } else {                                                                     // hay bales
    k.box(3.4, 2.6, 6, 0xe0b848, -6.7, 3.4, 0, { bevel: 0.3 });
    k.box(3, 2, 5.6, 0xe8c45a, -3.2, 3.4, 0, { bevel: 0.3 });
    if (!k.lite) for (const z of [-1.5, 1.5]) k.box(3.5, 2.7, 0.35, 0x8a5a2a, -6.7, 3.4, z);
  }
  if (!k.lite) k.box(0.8, 0.7, 9, 0xffffff, 4.2, 5.2, 0, { tint: true });
};
registerItem('pickup', { r: 9.9, h: 9, label: 'Pickup' }, [pickup(true), pickup(false)],
  { tints: [0xd8433a, 0x2f6fc4, 0x3f7d4a, 0xf4f0e4, 0xe8743b, 0x2f9c95] });

// ---- Bigger vehicles -------------------------------------------------------------
registerItem('icecreamvan', { r: 12, h: 13, label: 'Ice cream van' }, [k => {
  const PINK = 0xf27ba5, MINT = 0x8fd8c4;
  k.box(21, 1.4, 8.2, TRIM, 0, 1.1, 0, { bevel: 0.4 });
  k.box(15.6, 3.2, 8.8, PINK, -2.9, 2.2, 0, { bevel: 0 });
  k.box(15.6, 3, 8.8, 0xfff6e6, -2.9, 5.4, 0, { bevel: 0.8 });
  side(k, [[4.8, 2.2], [10.8, 2.2], [10.8, 4.4], [10, 5.4], [7.8, 5.8], [4.8, 5.8]], 8.4, PINK);
  side(k, [[4.8, 5.7], [8.2, 5.7], [6.6, 8.2], [4.8, 8.2]], 7.8, GLASS);
  axles(k, [-6.6, 7], 4.5, 2);
  // a big cone lying along the roof
  k.cyl(2.5, 0.4, 7.4, 0xd9943e, -6, 6.2, 0, { rz: -HALF_PI, seg: 9 });
  k.ball(2.7, 0xf27ba5, -1.2, 7.6, 0, { seg: 8 });
  k.box(6.6, 2.7, 0.4, GLASS, -4, 4.6, 4.4);
  lights(k, 10.7, -10.8, 2.9, 3, 1.6);
  if (k.lite) return;
  for (const q of [-8, -5.8]) k.cyl(q === -8 ? 1.35 : 2, q === -8 ? 1.2 : 1.85, 0.5, 0xa9682a, q, 9.65, 0, { rz: -HALF_PI, seg: 9 });
  k.ball(1.9, 0x8a4f3a, 1.6, 8.2, 0, { seg: 7 });
  k.ball(0.8, TAIL, 3.2, 9.6, 0, { seg: 5 });
  awning(k, 7, 1.6, PINK, -4, 6.8, 4.4, 5);
  k.box(6.8, 0.4, 1, WHITE, -4, 4.3, 4.8);
  k.box(15.8, 0.7, 9, MINT, -2.9, 5.2, 0);
}], {});

registerItem('van', { r: 12.5, h: 13, label: 'Delivery van' }, [k => {
  k.box(22.4, 1.5, 8.4, TRIM, 0, 1.2, 0, { bevel: 0.4 });
  k.box(15.4, 9.4, 9.2, 0xffffff, -3.7, 2.4, 0, { bevel: 0.8, tint: true });
  side(k, [[4, 2.4], [11.4, 2.4], [11.4, 5], [10.6, 6], [8.6, 6.4], [4, 6.4]], 8.6, 0xffffff, 0, { tint: true });
  side(k, [[4, 6.3], [9.2, 6.3], [7.4, 9.8], [4, 9.8]], 8, GLASS);
  k.box(3.4, 0.7, 8, 0xffffff, 5.7, 9.6, 0, { bevel: 0.3, tint: true });
  axles(k, [-7, 7.2], 4.75, 2.2);
  lights(k, 11.3, -11.5, 3, 3.2, 1.7);
  // parcels strapped to the roof, so it reads as a delivery van from above
  k.box(5.6, 1.2, 5, 0xc98f52, -6.4, 11.6, 0.8, { bevel: 0.2, ry: 0.06 });
  if (k.lite) return;
  k.box(3.8, 0.9, 3.4, 0xb5793e, -1.2, 11.6, -1.3, { bevel: 0.2, ry: -0.1 });
  k.box(0.9, 1.25, 5.05, 0xe8c08a, -6.4, 11.62, 0.8, { ry: 0.06 });          // tape
  k.box(0.7, 0.95, 3.45, 0xe8c08a, -1.2, 11.62, -1.3, { ry: -0.1 });
  k.box(1.5, 0.2, 1, WHITE, -7.8, 12.75, 2.1, { ry: 0.06 });                 // label
  // three speed stripes and a parcel on the side
  [[9.4, 9], [7.4, 7.6], [5.4, 6.2]].forEach(([w, y]) => k.box(w, 0.8, 9.4, WHITE, -11 + w / 2, y, 0));
  k.box(3.8, 3.4, 9.45, 0xc98f52, 0.6, 5.9, 0); k.box(3.8, 0.7, 9.5, 0xe8c08a, 0.6, 7.9, 0);
  k.box(0.8, 1.6, 10.4, TRIM, 7.6, 6.4, 0);
  k.box(0.3, 7.6, 0.4, TRIM, -11.5, 3, 0);
}], { tints: [0xe8743b, 0x2f6fc4, 0x2f9c95, 0xd8433a, 0x7a4fb5, 0x3f7d4a] });

registerItem('digger', { r: 12, h: 14, label: 'Digger' }, [k => {
  const Y = 0xf2b01e, DK = 0x33363d;
  for (const z of [-4.2, 4.2]) {
    side(k, [[-7.2, 0], [4.6, 0], [6, 1.6], [4.8, 3.4], [-7.4, 3.4], [-8.6, 1.6]], 3, DK, z);
    if (!k.lite) {
      for (let i = 0; i < 4; i++) k.box(0.8, 0.4, 3.2, 0x6a6f78, -6.2 + i * 3.2, 3.2, z);
      if (z > 0) k.box(7.6, 1.5, 0.4, Y, -1.4, 1, z + 1.5);
    }
  }
  k.cyl(3, 3, 1.2, DK, -1.6, 3, 0, { seg: 10 });
  k.box(12, 3.4, 9, Y, -2.6, 4.2, 0, { bevel: 0.7 });
  k.box(3, 3.5, 8.6, DK, -8, 4.4, 0, { bevel: 0.6 });                          // counterweight
  k.box(4.8, 5.2, 4.2, GLASS, 0.4, 7.5, 2.2, { taper: 0.9 });                  // cab
  k.box(5.2, 1, 4.7, Y, 0.4, 12.2, 2.2, { bevel: 0.35 });
  // boom up, stick down, bucket
  k.box(8.6, 1.9, 1.9, Y, 4.2, 8.6, -1.9, { rz: 0.62 });
  k.box(8, 1.5, 1.5, 0xd99a14, 9, 7.2, -1.9, { rz: -1.25 });
  side(k, [[8.4, 1], [11.2, 0.6], [11.4, 3.4], [9, 4.2]], 4, DK, -1.6);
  if (k.lite) return;
  k.box(4.4, 0.6, 0.6, CHROME, 3.6, 7.4, -1.9, { rz: 0.8 });
  k.cyl(0.5, 0.5, 2, DK, -5.2, 7.5, -2.8, { seg: 6 });
  for (let i = 0; i < 3; i++) k.box(3.4, 0.2, 0.5, DK, -4.8, 7.55, -0.8 + i * 1.1);
  k.box(1.1, 0.8, 1.1, 0xff8a1e, 0.4, 13.1, 2.2);
}]);

registerItem('firetruck', { r: 16, h: 14, label: 'Fire truck' }, [k => {
  const RED = 0xd42f27;
  k.box(29.6, 1.7, 9.8, TRIM, 0, 1.4, 0);
  k.box(20.8, 7, 10.2, RED, -4.6, 2.8, 0, { bevel: 0.6 });
  side(k, [[6, 2.8], [15, 2.8], [15, 6.4], [13.8, 10.4], [6, 10.4]], 10.2, RED);
  side(k, [[8, 6.6], [15.1, 6.6], [14.1, 9.6], [8, 9.6]], 9.6, GLASS);
  k.box(3, 3.4, 10.3, GLASS, 9.1, 6.4, 0);
  axles(k, [-9.6, 9.8], 5.3, 2.5);
  k.box(30, 0.9, 10.45, WHITE, -0.1, 4.6, 0);
  // the ladder on its turntable
  if (!k.lite) k.cyl(2.8, 3.2, 1.6, 0xb9c0c8, -9, 9.6, 0, { seg: 10 });
  for (const z of [-1.5, 1.5]) k.box(21, 0.8, 0.7, 0xe6e9ec, -1.8, 11.5, z, { rz: 0.07 });
  if (k.lite) k.box(21, 0.4, 2.4, 0x8a929c, -1.8, 11.4, 0, { rz: 0.07 });
  else for (let i = 0; i < 6; i++) k.box(0.8, 0.5, 3, 0xe6e9ec, -10.8 + i * 3.6, 11.05 + i * 0.25, 0);
  k.box(1.8, 1.3, 3, 0x2f7df0, 9.6, 10.3, -3.2, { bevel: 0.3 });
  k.box(1.8, 1.3, 3, 0x2f7df0, 9.6, 10.3, 3.2, { bevel: 0.3 });
  lights(k, 15, -14.8, 3.6, 3.4, 1.9);
  if (k.lite) return;
  for (const x of [-12, -7.6, -3.2, 1.2]) k.box(3.4, 3, 10.35, 0xb9c0c8, x, 5.9, 0);
  k.box(0.9, 1.8, 9.4, CHROME, 14.9, 1.6, 0);
}]);

registerItem('citybus', { r: 17, h: 14, label: 'City bus' }, [k => {
  k.box(31.8, 1.8, 10.2, TRIM, 0, 1.4, 0);
  k.box(32, 4.2, 10.6, 0xffffff, 0, 3, 0, { tint: true });
  k.box(31.4, 3.8, 10.2, GLASS, 0, 7, 0);
  k.box(32, 1.8, 10.6, 0xffffff, 0, 10.6, 0, { bevel: 0.8, tint: true });
  k.box(29.4, 0.3, 8, WHITE, 0, 12.2, 0);                                      // pale roof
  axles(k, [-10, 10.4], 5.5, 2.5);
  k.box(5.4, 1.3, 5.4, 0xc4cad0, -8.6, 12.4, 0, { bevel: 0.35 });
  k.box(5.4, 1.3, 5.4, 0xc4cad0, 4.6, 12.4, 0, { bevel: 0.35 });
  if (k.lite) return;
  lights(k, 15.9, -15.9, 3.9, 3.6, 1.9);
  k.box(32.2, 1, 10.8, WHITE, 0, 4.2, 0);
  for (let i = 0; i < 4; i++) k.box(0.9, 3.8, 10.5, 0xffffff, -10.4 + i * 6.9, 7, 0, { tint: true });
  k.box(2.8, 0.7, 3, TRIM, -2, 12.4, 0); k.box(2.8, 0.7, 3, TRIM, 11.4, 12.4, 0);
  k.box(0.4, 1.5, 7, 0xffb02e, 16, 10.5, 0);                                   // destination board
  k.box(1.2, 2.2, 12.2, TRIM, 15, 7.6, 0);                                     // mirrors
  for (const x of [-8.6, 4.6]) k.box(3.4, 0.15, 3, 0x8a929c, x, 13.7, 0);
}], { tints: [0xd8433a, 0x2f6fc4, 0x2f9c95, 0xe8743b, 0x3f8f4f] });

registerItem('container', { r: 11.5, h: 10, label: 'Shipping container' }, [k => {
  k.box(20.6, 9.2, 9, 0xd0d0d0, 0, 0.3, 0, { tint: true, topColor: 0xe6e6e6 });
  for (const x of [-10.3, 10.3]) k.box(0.8, 9.8, 9.6, 0xffffff, x, 0, 0, { tint: true });
  for (const z of [-4.5, 4.5]) { k.box(21, 0.8, 0.8, 0xffffff, 0, 9.1, z, { tint: true }); }
  if (k.lite) return;
  for (let i = 0; i < 9; i++) k.box(1, 8.9, 9.5, 0xffffff, -8.8 + i * 2.2, 0.55, 0, { tint: true });
  for (const z of [-2.8, -0.9, 0.9, 2.8]) k.box(0.4, 8.6, 0.4, CHROME, 10.8, 0.6, z);
  k.box(4.6, 2.6, 9.7, WHITE, -4.4, 5, 0);
  k.box(1.2, 2.7, 9.75, MUSTARD, -5.6, 4.95, 0);
}], { tints: [0xd8433a, 0x2f6fc4, 0x2f9c95, 0xe8743b, 0x3f7d4a, 0xe8ae3c] });

/** Round kiosk: a small ringed roof, with the counter reaching out from under it. */
function kiosk(k, wall, roof, knob) {
  k.cyl(8.6, 8.8, 0.8, STONE, 0, 0, -0.6, { seg: 8 });
  k.cyl(5.8, 5.8, 8, wall, 0, 0.8, -1.6, { seg: 8 });
  if (!k.lite) k.cyl(7.6, 7.9, 0.8, WHITE, 0, 8.6, -2, { seg: 8 });
  k.cyl(4.9, 7.6, 2, roof, 0, 9.3, -2, { seg: 8 });
  k.cyl(2.4, 4.9, 1.5, WHITE, 0, 11.2, -2, { seg: 8 });
  k.cyl(0.5, 2.4, 1.2, roof, 0, 12.6, -2, { seg: 8 });
  k.box(7.6, 3.4, 1, 0x1f2b33, 0, 4.8, 3.5);
  k.box(11.4, 3.8, 3.6, wall, 0, 0.8, 5.8);
  k.box(12.2, 0.7, 4.6, 0xb9824a, 0, 4.6, 6);
  if (k.lite) return;
  k.ball(0.7, knob, 0, 13.2, -2, { seg: 5 });
  for (let i = 0; i < 5; i++) k.box(2.1, 2.6, 0.3, i % 2 ? WHITE : roof, -4.4 + i * 2.2, 1.4, 7.6);
}
registerItem('kiosk', { r: 10.5, h: 14, label: 'Kiosk' }, [k => {            // papers and magazines
  kiosk(k, 0x2a6b5e, 0xe05a3a, MUSTARD);
  if (k.lite) { k.box(9.4, 1, 2.6, WHITE, 0, 5.2, 6.4); return; }
  const mags = [0xd8433a, MUSTARD, 0x2f6fc4, 0xf08fb0, TEAL];
  mags.forEach((c, i) => {
    k.box(1.7, 0.5, 2.1, WHITE, -4.4 + i * 2.2, 5.2, 7); k.box(1.7, 0.2, 2.1, c, -4.4 + i * 2.2, 5.65, 7);
    k.box(1.7, 2.4, 0.4, mags[(i + 2) % 5], -4.4 + i * 2.2, 5.2, 5, { rx: -0.45 });
  });
}, k => {                                                                      // flowers
  kiosk(k, CREAM, TEAL, 0xd8433a);
  if (k.lite) { k.box(9.4, 1.8, 2.6, 0xe0608f, 0, 5.2, 6.4); return; }
  [[-4, 0xe0608f], [-1.3, 0xd8433a], [1.4, MUSTARD], [4.1, 0x9b5ad6]].forEach(([x, c]) => {
    k.cyl(1, 0.7, 1.5, 0xb9c0c8, x, 5.2, 6.4, { seg: 6 }); k.ball(1.35, c, x, 6.2, 6.4, { seg: 6 });
  });
  for (const s of [-1, 1]) { k.cyl(1.3, 0.9, 2, TERRA, s * 7.4, 0.6, 3.6, { seg: 6 }); k.ball(1.6, LEAF, s * 7.4, 2.2, 3.6, { seg: 6 }); }
}]);

// ---- Homes -----------------------------------------------------------------------
/** Gabled cottage with a porch and two dormers. */
const cottage = c => k => {
  k.box(20.4, 1.2, 15.6, STONE, 0, 0, -1);
  k.box(19.4, 12, 14.6, c.wall, 0, 0, -1);
  k.gable(19.4, 11, 14.6, c.roof, 0, 12, -1, { over: 1.1, endColor: c.wall });
  tiles(k, 19.4, 11, 14.6, 1.1, 0, 12, -1, c.roof2, 4);
  chimney(k, 0, 18, -4, 8.6, c.brick);
  for (const x of [-5.4, 5.4]) {                                               // dormers
    k.box(4.8, 5, 6, WHITE, x, 13.6, 2.8);
    k.gable(6.4, 3, 4.8, c.dormer, x, 18.4, 3, { over: 0.7, endColor: WHITE, ry: HALF_PI });
    k.panes('s', { w: 3, h: 3.2, cols: 2, rows: 1, gap: 0.5 }, x, 14.6, 5.8);
  }
  for (const x of [-6, 6]) k.panes('s', { w: 5, h: 5, cols: 2, rows: 2, frame: WHITE }, x, 4, 6.3);
  k.panes('e', { w: 9, h: 5, cols: 3, rows: 1, frame: WHITE }, 9.7, 4, -1);
  k.panes('w', { w: 9, h: 5, cols: 3, rows: 1, frame: WHITE }, -9.7, 4, -1);
  door(k, 0, 6.4, c.door);
  k.gable(4.6, 2.6, 6.4, c.dormer, 0, 8, 8.6, { over: 0.4, endColor: WHITE, ry: HALF_PI });   // porch
  if (k.lite) return;
  k.box(6, 0.8, 4, STONE, 0, 0, 8.4);
  for (const x of [-2.8, 2.8]) k.box(0.7, 7.4, 0.7, WHITE, x, 0.7, 10);
  bushBox(k, 5, -6, 2.2, 6.9, 0xf08fb0); bushBox(k, 5, 6, 2.2, 6.9, MUSTARD);
};
registerItem('housea', { r: 14, h: 28, label: 'Cottage' }, [
  cottage({ wall: CREAM, roof: 0xc4482f, roof2: 0xa6371f, dormer: 0xd9663f, brick: 0x8a5a48, door: TEAL }),
  cottage({ wall: 0x8fbcc9, roof: 0x35568a, roof2: 0x27426e, dormer: 0x4a76b4, brick: 0xb5593f, door: 0xd8433a }),
]);

/** L-shaped family house with a garage. */
const lHouse = c => k => {
  k.box(12.8, 14, 18.4, c.wall, 4, 0, -0.6);
  k.gable(18.4, 9.6, 12.8, c.roof, 4, 14, -0.6, { over: 0.9, endColor: c.wall, ry: HALF_PI });
  tiles(k, 18.4, 9.6, 12.8, 0.9, 4, 14, -0.6, c.roof2, 3, true);
  k.box(10.4, 8.6, 12, c.wall2, -7.2, 0, 0.4);
  k.gable(10.4, 5.6, 12, c.roof, -7.2, 8.6, 0.4, { over: 0.7, endColor: c.wall2 });
  tiles(k, 10.4, 5.6, 12, 0.7, -7.2, 8.6, 0.4, c.roof2, 2);
  k.box(7.2, 6.4, 0.6, WHITE, -7.6, 0, 6.5);
  if (!k.lite) for (let i = 0; i < 3; i++) k.box(6.6, 0.3, 0.7, 0xb9c0c8, -7.6, 1.4 + i * 1.7, 6.6);
  chimney(k, 7.4, 16, -6, 9, c.brick);
  k.panes('s', { w: 6.6, h: 4.6, cols: 3, rows: 1, frame: WHITE }, 4, 9, 8.6);
  k.panes('s', { w: 4.4, h: 4.6, cols: 2, rows: 1, frame: WHITE }, 7.2, 2.4, 8.6);
  k.panes('e', { w: 14, h: 11, cols: 4, rows: 2, gap: 1.8, frame: undefined }, 10.4, 2, -0.6);
  k.panes('w', { w: 5, h: 4, cols: 2, rows: 1, frame: WHITE }, -12.4, 3, 0.4);
  door(k, 1.2, 8.7, c.door);
  k.box(5.4, 0.7, 3, c.roof2, 1.2, 7.4, 9.7, { rx: 0.25 });
  if (k.lite) return;
  k.cyl(1.9, 1.9, 0.5, WHITE, 4, 17, 8.6, { rx: HALF_PI, seg: 8 }); k.cyl(1.4, 1.4, 0.6, PANE, 4, 17, 8.7, { rx: HALF_PI, seg: 8 });        // round attic window
  k.box(7, 0.3, 3.6, 0xb0a998, -7.4, 0, 8.4);                                    // drive
  k.ball(1.6, LEAF, -2.6, 0, 8.4, { seg: 7 }); k.ball(1.4, 0x64b04a, 8.4, 0, 9.6, { seg: 7 });
  k.box(2.6, 0.5, 2.6, PANE, -7.4, 11.6, 3.9, { rx: 0.7 });                    // skylight
};
registerItem('houseb', { r: 15, h: 27, label: 'Family house' }, [
  lHouse({ wall: 0xd98a4e, wall2: CREAM, roof: 0x4b5a6e, roof2: 0x3a4659, brick: BRICK, door: MUSTARD }),
  lHouse({ wall: 0xf4ecd8, wall2: 0x7fae7a, roof: 0x3f7f5c, roof2: 0x2f6447, brick: BRICK, door: 0xd8433a }),
]);

/** Tall Victorian with a round corner turret. */
const victorian = c => k => {
  k.box(17.4, 1.4, 17.4, STONE, -0.8, 0, -1.2);
  k.box(16.4, 19, 16, c.wall, -0.8, 0, -1.2);
  k.box(16.9, 0.9, 16.5, WHITE, -0.8, 9.6, -1.2);
  k.hip(16.4, 9.6, 16, c.roof, -0.8, 19, -1.2, { over: 1, ridge: 5 });
  k.box(6.2, 0.9, 1.2, WHITE, -0.8, 28.1, -1.2);
  if (!k.lite) for (const [t, w] of [[0.3, 13.6], [0.66, 9.6]])               // tile bands on the front
    k.box(w, 0.5, 1.5, c.roof2, -0.8, 19 + 9.6 * t, 7.8 - 9 * t, { rx: 0.82 });
  // front gable
  k.box(7, 6, 5, c.wall, -4, 18, 5);
  k.gable(6, 5, 6.4, c.roof2, -4, 24, 4.6, { over: 0.6, endColor: WHITE, ry: HALF_PI });
  // turret
  k.cyl(3.9, 3.9, 22, c.wall2, 6.4, 0, 6, { seg: 10 });
  k.cyl(4.5, 4.5, 1, WHITE, 6.4, 21.6, 6, { seg: 10 });
  k.cyl(2.7, 4.9, 4.2, c.spire, 6.4, 22.4, 6, { seg: 10 });
  k.cyl(0, 2.7, 5.4, c.spire2, 6.4, 26.6, 6, { seg: 10 });
  k.ball(0.8, MUSTARD, 6.4, 32, 6, { seg: 6 });
  chimney(k, -6, 22, -5, 8, 0xa8543c);
  k.panes('s', { w: 5, h: 4.4, cols: 2, rows: 1, frame: WHITE }, -4, 12.4, 6.8);
  k.panes('s', { w: 3.8, h: 3.4, cols: 2, rows: 1, frame: WHITE }, -4, 19.2, 7.5);
  k.panes('e', { w: 7, h: 13, cols: 2, rows: 2, gap: 2 }, 7.4, 3, -4.4);
  k.panes('w', { w: 12, h: 13, cols: 3, rows: 2, gap: 2 }, -9, 3, -1.2);
  door(k, -2.6, 6.9, c.door, 7);
  k.box(9, 0.8, 4.2, c.spire, -4, 8.6, 8.4, { rx: 0.2 });                     // porch
  if (k.lite) return;
  k.box(9, 1.2, 3.6, STONE, -4, 0, 8.2);
  for (const x of [-8, -5, -0.2]) k.box(0.7, 6.9, 0.7, WHITE, x, 1, 9.6);
  k.box(3.6, 0.5, 0.5, WHITE, -6.5, 4, 9.6);
  for (const y of [3.6, 13]) for (const a of [-0.45, 0.45, 1.35])
    k.box(1.9, 4.6, 0.6, PANE, 6.4 + Math.sin(a) * 3.7, y, 6 + Math.cos(a) * 3.7, { ry: a });
};
registerItem('housec', { r: 14, h: 34, label: 'Old town house' }, [
  victorian({ wall: 0xe58aa0, wall2: 0xf7e6c4, roof: 0x5b5f96, roof2: 0x47497c, spire: TEAL, spire2: 0x43b3aa, door: TEAL }),
  victorian({ wall: 0x5fb0a4, wall2: 0xf7efdc, roof: 0xb24e34, roof2: 0x943c26, spire: 0xe8973a, spire2: 0xf2b04e, door: MUSTARD }),
]);

/** Modern flat-roofed house with a roof terrace. */
const modern = c => k => {
  k.box(27, 0.6, 16.4, 0xc9c2b4, 0, 0, 0);
  k.box(25, 10.4, 14.6, c.low, 0, 0, -0.8);
  k.box(26, 1.1, 15.8, WHITE, 0, 10.4, -0.4, { topColor: c.deck });
  k.box(14.6, 9, 13, c.up, 5.2, 11.4, -1.4);
  k.box(16.4, 1.3, 14.8, WHITE, 5.2, 20.3, -1.2, { bevel: 0.3 });
  k.box(14.6, 0.3, 13, c.top, 5.2, 21.4, -1.2);
  // solar panels, tilted to the sun
  for (const x of k.lite ? [4.6] : [1.6, 7]) k.box(k.lite ? 10 : 4.8, 0.5, 5.4, 0x27457a, x, 22.6, 1, { rx: 0.35 });
  k.box(3, 3, 3, STONE, 9.6, 21.4, -5);
  k.panes('s', { w: 12.6, h: 6.4, cols: 3, rows: 1, gap: 0.7, frame: TRIM }, 5.2, 12.6, 5.1);
  k.panes('s', { w: 9.4, h: 7.4, cols: 3, rows: 1, gap: 0.6, frame: TRIM }, 6, 1.4, 6.5);
  k.panes('e', { w: 9, h: 5, cols: 2, rows: 1, frame: TRIM }, 12.5, 13.4, -1.4);
  k.panes('w', { w: 9, h: 5, cols: 2, rows: 1, frame: TRIM }, -12.5, 3, -0.8);
  k.box(7.6, 7, 0.7, c.wood, -7.6, 0.6, 6.4);                                  // garage door
  // terrace: parasol, lounger, plants
  k.cyl(0.3, 0.3, 6, TRIM, -7.6, 11.4, -2.6, { seg: 5 });
  k.cyl(0.3, 3.9, 1.6, c.accent, -7.6, 16.6, -2.6, { seg: 8 });
  if (k.lite) return;
  k.box(4.2, 0.8, 1.8, WHITE, -7.4, 11.7, 1.6, { ry: 0.25 }); k.box(1.4, 0.7, 1.6, c.accent, -8.7, 12.4, 1.9, { ry: 0.25 });
  k.box(12.6, 0.4, 0.4, TRIM, -6.4, 14, 7); k.box(0.4, 0.4, 13.6, TRIM, -12.6, 14, 0.2);
  for (const x of [-12.6, -8.4, -4.2]) k.box(0.4, 2.8, 0.4, TRIM, x, 11.4, 7);
  k.ball(1.5, LEAF, -11, 11.6, -6, { seg: 8 }); k.ball(1.2, 0x64b04a, -4.4, 11.6, -6.2, { seg: 8 });
  k.box(2.9, 7.4, 0.7, c.accent, -0.8, 0.6, 6.5);
  for (let i = 0; i < 4; i++) k.box(7.8, 0.25, 0.8, WHITE, -7.6, 2 + i * 1.6, 6.45);
};
registerItem('housed', { r: 16, h: 25, label: 'Modern house' }, [
  modern({ low: 0xf4efe2, up: 0xb8743f, deck: 0xc89a62, top: 0x8a909a, wood: 0x9c6238, accent: 0xe8743b }),
  modern({ low: 0xd8cbb4, up: NAVY, deck: 0xb98a58, top: 0x767d88, wood: 0x4a5a6c, accent: 0xf0b32e }),
]);

/** Narrow terrace unit; variants differ in top and color and share a floor line. */
function terrace(k, wall, trim, doorColor) {
  k.box(16, 28, 15.4, wall, 0, 0, -0.6);
  k.box(16.4, 1.6, 16, STONE, 0, 0, -0.6);
  k.box(16.5, 0.8, 16, trim, 0, 10, -0.6);
  k.panes('s', { w: 12.6, h: 15.6, cols: 3, rows: 2, gap: 1.9, frame: undefined }, 0, 11.4, 7.1);
  k.panes('s', { w: 6.6, h: 5.4, cols: 2, rows: 1, frame: WHITE }, 3, 3, 7.1);
  k.panes('n', { w: 12, h: 22, cols: 3, rows: 3, gap: 1.9 }, 0, 3, -8.3);
  door(k, -4.6, 7.2, doorColor, 7);
  if (k.lite) return;
  k.box(4.6, 1.3, 2.4, STONE, -4.6, 0, 8.4);
  k.box(4.6, 0.6, 1.8, trim, -4.6, 7.6, 8);
  for (const x of [-4.2, 0, 4.2]) k.box(3, 0.6, 1, trim, x, 11, 7.6);
  bushBox(k, 6, 3, 1.4, 7.9, 0xd8433a);
}
registerItem('townhouse', { r: 12, h: 38, label: 'Townhouse' }, [k => {       // stepped gable
  terrace(k, 0xb84a34, WHITE, NAVY);
  k.gable(15.4, 8.6, 15, 0x4f5868, 0, 28, -0.8, { over: 0.2, endColor: 0xb84a34, ry: HALF_PI });
  tiles(k, 15.4, 8.6, 15, 0.2, 0, 28, -0.8, 0x3e4656, 3, true);
  for (let i = 0; i < (k.lite ? 2 : 4); i++) {
    const s = k.lite ? 2 : 1;
    k.box(16 - i * 4 * s, 2.4 * s, 1.8, 0xb84a34, 0, 28 + i * 2.4 * s, 6.4, { topColor: WHITE });
  }
  k.panes('s', { w: 3, h: 3.4, cols: 1, rows: 1, frame: WHITE }, 0, 30, 7.4);
  chimney(k, 5, 31, -5, 6, 0x8a5a48);
}, k => {                                                                      // mansard with dormers
  terrace(k, CREAM, 0xd9b98a, 0xc4482f);
  k.box(16.8, 1.2, 16, WHITE, 0, 28, -0.6, { bevel: 0.3 });
  k.box(16.2, 7, 15.6, 0x3f6f8f, 0, 29, -0.6, { taper: 0.8, topColor: 0x8a909a });
  for (const x of k.lite ? [0] : [-3.8, 3.8]) {
    k.box(k.lite ? 9 : 3.6, 4.4, 3, WHITE, x, 29.6, 5.8, { topColor: 0x2f5670 });
    k.panes('s', { w: 2.2, h: 3, cols: 1, rows: 1, gap: 0.3 }, x, 30.2, 7.3);
  }
  chimney(k, -4.6, 32, -5, 4.4, 0xb5593f);
  if (!k.lite) k.box(3.4, 0.5, 3.4, PANE, 2.4, 35.9, -2);
}, k => {                                                                      // flat top with a roof garden
  terrace(k, 0x3f8f88, CREAM, MUSTARD);
  k.box(17, 1.7, 16.4, CREAM, 0, 28, -0.6, { bevel: 0.5 });
  k.box(15.4, 0.4, 14.6, 0xc89a62, 0, 29.5, -0.8);
  k.box(5, 5.4, 4.6, 0x3f8f88, 4.4, 29.6, -5, { topColor: CREAM });
  k.box(15, 1.6, 2.2, WOOD, 0, 29.6, 5.6); k.box(14.4, 1.5, 1.8, LEAF, 0, 30.9, 5.6, { bevel: 0.6 });
  k.box(2.4, 1.6, 8, WOOD, -6.2, 29.6, -1.6); k.box(2, 1.5, 7.6, 0x64b04a, -6.2, 30.9, -1.6, { bevel: 0.6 });
  k.cyl(3.4, 3.6, 4.4, 0xa8683c, 3.8, 31.6, -4.6, { seg: 8 });                     // water tank
  k.cyl(0, 3.9, 2.4, 0xd8433a, 3.8, 35.8, -4.6, { seg: 8 });
  if (k.lite) return;
  for (const [x, c] of [[-5, 0xf08fb0], [-2, MUSTARD], [1, 0xd8433a], [4.4, 0xf08fb0]]) k.ball(0.8, c, x, 31.8, 5.8, { seg: 6 });
  k.box(3.4, 0.7, 1.6, WHITE, -1, 29.8, 0.6, { ry: 0.4 });
}]);

// ---- Shops -----------------------------------------------------------------------
/** Shop front: big window, door and a striped awning. */
function shopFront(k, w, z, awnColor, doorX, doorColor, n) {
  const winW = w - 7.4, wx = doorX < 0 ? 3 : -3;
  k.box(w + 0.4, 1.8, 0.7, STONE, 0, 0, z);
  k.panes('s', { w: winW, h: 5.8, cols: 3, rows: 1, gap: 0.6, frame: WHITE, color: 0x8fc8dc, lit: 0.4 }, wx, 2, z + 0.4);
  door(k, doorX, z + 0.1, doorColor, 7.4);
  awning(k, w, 4, awnColor, 0, 8, z, n || 8);
}

registerItem('shopa', { r: 14, h: 22, label: 'Corner shop' }, [k => {
  const W = 0xc4573a;
  k.prism([[-9.6, -10], [9.6, -10], [9.6, 2.6], [5.2, 7], [-9.6, 7]], 17, W, 0, 0, 0);
  k.prism([[-10.1, -10.5], [10.1, -10.5], [10.1, 2.9], [5.5, 7.5], [-10.1, 7.5]], 1.5, CREAM, 0, 17, 0);
  k.prism([[-8.9, -9.3], [8.9, -9.3], [8.9, 2.4], [5, 6.3], [-8.9, 6.3]], 0.4, 0x8a8f98, 0, 18.25, 0);
  k.panes('s', { w: 12.8, h: 4.8, cols: 3, rows: 1, gap: 1.6 }, -2.4, 11, 7);
  k.panes('e', { w: 11, h: 4.8, cols: 3, rows: 1, gap: 1.6 }, 9.6, 11, -3.6);
  k.panes('w', { w: 14, h: 4.8, cols: 3, rows: 1, gap: 1.6 }, -9.6, 11, -1.4);
  k.panes('s', { w: 11.6, h: 5.4, cols: 3, rows: 1, gap: 0.6, frame: WHITE, color: 0x8fc8dc, lit: 0.4 }, -2.8, 2, 7);
  k.box(3.6, 7.4, 0.8, 0x2f7d4a, 7.4, 0, 4.8, { ry: Math.PI / 4 });
  awning(k, 14.6, 3.4, 0x2f8f4a, -2.2, 8, 7, 7);
  acUnit(k, -5, 18.5, -5);
  k.box(5, 3.4, 4, W, 4.8, 18.4, -5.4, { topColor: CREAM });                   // stair hut
  if (k.lite) return;
  k.cyl(0.7, 0.7, 3, 0xb9c0c8, -0.6, 18.4, -6, { seg: 6 });
  // fruit and veg out front
  for (const [x, c] of [[-7, 0xf08a2c], [-4, 0xd8433a], [-1, 0x7cbf3a], [2, MUSTARD]]) {
    k.box(2.7, 1.7, 2.4, WOOD, x, 0, 10.4); k.box(2.3, 0.7, 2, c, x, 1.6, 10.4, { bevel: 0.3 });
  }
  k.box(4, 0.3, 4, PANE, -4.6, 18.6, 2.4);
}, k => {
  const W = 0x4f86b0;
  k.prism([[-9.6, -10], [9.6, -10], [9.6, 2.6], [5.2, 7], [-9.6, 7]], 17, W, 0, 0, 0);
  k.prism([[-10.1, -10.5], [10.1, -10.5], [10.1, 2.9], [5.5, 7.5], [-10.1, 7.5]], 1.5, WHITE, 0, 17, 0);
  k.prism([[-8.9, -9.3], [8.9, -9.3], [8.9, 2.4], [5, 6.3], [-8.9, 6.3]], 0.4, 0xb08a68, 0, 18.25, 0);
  k.panes('s', { w: 12.8, h: 4.8, cols: 3, rows: 1, gap: 1.6 }, -2.4, 11, 7);
  k.panes('e', { w: 11, h: 4.8, cols: 3, rows: 1, gap: 1.6 }, 9.6, 11, -3.6);
  k.panes('w', { w: 14, h: 4.8, cols: 3, rows: 1, gap: 1.6 }, -9.6, 11, -1.4);
  k.panes('s', { w: 11.6, h: 5.4, cols: 3, rows: 1, gap: 0.6, frame: WHITE, color: 0x8fc8dc, lit: 0.4 }, -2.8, 2, 7);
  k.box(3.6, 7.4, 0.8, MUSTARD, 7.4, 0, 4.8, { ry: Math.PI / 4 });
  awning(k, 14.6, 3.4, 0xe8743b, -2.2, 8, 7, 7);
  acUnit(k, 5, 18.5, -5.4);
  k.box(5, 3.4, 4, W, -5.4, 18.4, -5.4, { topColor: WHITE });
  if (k.lite) return;
  for (const [x, c] of [[-7, 0xf08fb0], [-4, MUSTARD], [-1, 0xd8433a], [2, 0x9b5ad6]]) {   // flower buckets
    k.cyl(1.1, 0.8, 1.8, 0xb9c0c8, x, 0, 10.6, { seg: 6 }); k.ball(1.3, c, x, 1.4, 10.6, { seg: 6 });
  }
  k.box(6, 1, 1.6, WOOD, 0, 18.5, 3.6); k.box(5.6, 1, 1.3, LEAF, 0, 19.4, 3.6, { bevel: 0.4 });
}]);

registerItem('shopb', { r: 14, h: 24, label: 'Bakery' }, [k => {
  k.box(19.6, 15, 16, 0xf0b9a0, 0, 0, -1.4);
  flatRoof(k, 19.6, 16, 0, 15, -1.4, 0x8a4f34, 0xd9a878);
  shopFront(k, 19.4, 6.6, 0xd8433a, -6.8, 0x8a4f34, 9);
  k.panes('s', { w: 15, h: 3.6, cols: 4, rows: 1, gap: 1.6, frame: undefined }, 0, 10.9, 6.6);
  k.panes('e', { w: 11, h: 9, cols: 3, rows: 1, gap: 1.6 }, 9.8, 3, -1.4);
  k.panes('w', { w: 11, h: 9, cols: 3, rows: 1, gap: 1.6 }, -9.8, 3, -1.4);
  // the loaf
  k.box(12, 1, 6.6, WHITE, 1, 16.6, 0.6, { bevel: 0.4 });
  k.ball(4.4, 0xd18a3e, 1, 17.2, 0.6, { sx: 1.36, sy: 0.62, sz: 0.76, seg: 12 });
  chimney(k, -6.8, 16, -6.6, 6.6, BRICK);
  if (k.lite) return;
  for (const x of [-2.6, -0.2, 2.2, 4.6]) k.box(0.8, 0.8, 4, 0xf6d79a, x, 21.9 - Math.abs(x - 1) * 0.28, 0.6, { ry: 0.5 });
  acUnit(k, 6.8, 16.5, -6.6, 0.9);
}]);

registerItem('shopc', { r: 13, h: 26, label: 'Bookshop' }, [k => {
  k.box(17.8, 18, 14.8, 0x31518a, 0, 0, -1.4);
  k.box(18.2, 0.8, 15.2, CREAM, 0, 9.4, -1.4);
  flatRoof(k, 17.8, 14.8, 0, 18, -1.4, CREAM, 0x7a8494);
  shopFront(k, 17.8, 6, 0xe8ae3c, 6, 0xc4482f, 7);
  k.panes('s', { w: 14, h: 4.8, cols: 4, rows: 1, gap: 1.6, frame: undefined }, 0, 12, 6);
  k.panes('e', { w: 11, h: 4.8, cols: 3, rows: 1, gap: 1.6 }, 8.9, 12, -1.4);
  k.panes('w', { w: 11, h: 4.8, cols: 3, rows: 1, gap: 1.6 }, -8.9, 12, -1.4);
  // the open book
  for (const s of [-1, 1]) {
    k.box(7, 0.8, 9.4, 0xc4302a, s * 3.3, 21.4, -1, { rz: s * 0.24 });
    k.box(6.3, 1.1, 8.6, 0xfffaf0, s * 3.1, 22.1, -1, { rz: s * 0.24 });
    if (!k.lite) for (let i = 0; i < 4; i++) k.box(4.4, 0.2, 0.5, 0x8a94a4, s * 3.1, 23.25, -3.8 + i * 1.8, { rz: s * 0.24 });
  }
  k.box(2, 2.4, 6, TRIM, 0, 19.4, -1);
  if (k.lite) return;
  k.box(1, 0.4, 3.4, MUSTARD, 1.2, 22.7, 4.6);                                 // bookmark
}, k => {                                                                      // toy shop: building blocks on the roof
  k.box(17.8, 18, 14.8, 0x7a4fb5, 0, 0, -1.4);
  k.box(18.2, 0.8, 15.2, CREAM, 0, 9.4, -1.4);
  flatRoof(k, 17.8, 14.8, 0, 18, -1.4, CREAM, 0x8a909a);
  shopFront(k, 17.8, 6, 0x2f9c95, 6, MUSTARD, 7);
  k.panes('s', { w: 14, h: 4.8, cols: 4, rows: 1, gap: 1.6, frame: undefined }, 0, 12, 6);
  k.panes('e', { w: 11, h: 4.8, cols: 3, rows: 1, gap: 1.6 }, 8.9, 12, -1.4);
  k.panes('w', { w: 11, h: 4.8, cols: 3, rows: 1, gap: 1.6 }, -8.9, 12, -1.4);
  k.box(4.6, 4.4, 4.6, 0xd8433a, -4.6, 19.5, 0.6, { bevel: 0.5, ry: 0.15 });
  k.box(4.6, 4.4, 4.6, 0xf0b32e, 0.8, 19.5, 0.8, { bevel: 0.5, ry: -0.12 });
  k.ball(2.6, 0x2f9be0, 6, 19.5, 0.2, { seg: 10 });
  if (k.lite) return;
  k.hip(4.4, 3, 4.4, 0x3f9d4a, -4.6, 23.8, 0.6, { ry: 0.15 });
  k.ball(2.7, WHITE, 6, 19.4, 0.2, { sy: 0.3, seg: 10 });
  k.cyl(1.3, 1.3, 0.5, WHITE, 0.8, 23.8, 0.8, { seg: 10 });
}]);

registerItem('cafe', { r: 15, h: 20, label: 'Cafe' }, [k => {
  k.box(24, 0.7, 17.4, 0xc89a62, 0, 0, 0.4);                                   // decking
  k.box(20.6, 11, 11, 0x3f8f7a, 0, 0, -4.6);
  flatRoof(k, 20.6, 11, 0, 11, -4.6, CREAM, 0x9aa2ac);
  k.panes('s', { w: 12, h: 5.6, cols: 4, rows: 1, gap: 0.6, frame: WHITE, color: 0x8fc8dc, lit: 0.5 }, 3, 2.4, 0.9);
  k.panes('e', { w: 8, h: 5, cols: 2, rows: 1, frame: WHITE }, 10.3, 3, -4.6);
  k.panes('w', { w: 8, h: 5, cols: 2, rows: 1, frame: WHITE }, -10.3, 3, -4.6);
  door(k, -6.8, 1, 0xc4482f, 7.4);
  awning(k, 20.4, 3, 0xe05a3a, 0, 8, 0.9, 7);
  // the cup and saucer
  k.cyl(5.6, 4.2, 0.8, WHITE, 0.6, 12.6, -4.8, { seg: 11 });
  k.cyl(3.8, 2.4, 5, WHITE, 0.6, 13.3, -4.8, { seg: 10 });
  k.cyl(3.1, 3.1, 0.4, 0x6b3f22, 0.6, 18.1, -4.8, { seg: k.lite ? 5 : 10 });
  if (!k.lite) {
    k.box(1.6, 0.7, 1.1, WHITE, 4.8, 16.6, -4.8); k.box(0.7, 2.6, 1.1, WHITE, 5.6, 14.6, -4.8); k.box(1.6, 0.7, 1.1, WHITE, 4.6, 14.4, -4.8);
    k.box(1.4, 0.3, 1.4, 0xf1dfb8, 0.3, 18.4, -4.6, { ry: 0.6 });
  }
  // terrace tables
  [[-7.6, 0xe8ae3c], [0, 0xe05a3a], [7.6, 0xe8ae3c]].forEach(([x, c], i) => {
    const z = i === 1 ? 9 : 7.4;
    if (!k.lite) k.box(0.5, 6, 0.5, WHITE, x, 0.6, z);
    k.cyl(0, 3.4, 1.7, c, x, 6, z, { seg: 7 });
    if (k.lite) return;
    k.box(1.1, 1.6, 1.1, WOOD, x - 2.3, 0.7, z + 0.6); k.box(1.1, 1.6, 1.1, WOOD, x + 2.3, 0.7, z + 0.6);
  });
}]);

registerItem('fuel', { r: 18, h: 16, label: 'Fuel station' }, [k => {
  const RED = 0xd8433a;
  k.box(29.6, 0.5, 20.4, 0xa9adb3, 0, 0, 0.6);
  // the shop behind
  k.box(21, 8.6, 7.4, CREAM, 0, 0, -10.2);
  flatRoof(k, 21, 7.4, 0, 8.6, -10.2, TEAL, 0x9aa2ac);
  acUnit(k, -5.4, 10, -10.4);
  k.panes('s', { w: 16, h: 5, cols: 5, rows: 1, gap: 0.6, frame: WHITE, color: 0x8fc8dc, lit: 0.4 }, 1, 2, -6.5);
  // canopy
  for (const x of [-9, 9]) for (const z of k.lite ? [1] : [-2.6, 4.6]) k.box(1.3, 11.6, 1.3, WHITE, x, 0.4, z);
  k.box(28.4, 1.6, 11, RED, 0, 11.4, 0.6);
  k.box(28.6, 1.2, 11.2, WHITE, 0, 13, 0.6, { bevel: 0.4 });
  k.box(26.2, 0.3, 8.8, 0xe6e2d6, 0, 14.05, 0.6);
  // a drop of fuel on top, so it reads from above
  k.cyl(2.8, 2.8, 1, RED, 0, 14.3, 1.9, { seg: 14 });
  k.prism([[-2.4, 0.7], [2.4, 0.7], [0, -3.4]], 1, RED, 0, 14.3, 0);
  // pumps
  for (const x of [-9, 9]) {
    k.box(3.4, 0.8, 7.4, 0xd6d9dd, x, 0.5, 5.6);
    k.box(2.4, 5.4, 2.6, RED, x, 1.2, 7.4, { bevel: 0.3 });
    if (!k.lite) { k.box(1.8, 1.6, 0.4, 0xfff1c0, x, 4.2, 8.7); k.box(0.7, 2.4, 0.7, TRIM, x + 1.5, 2.4, 7.6); }
  }
  if (k.lite) return;
  k.cyl(1, 1, 0.3, WHITE, -0.9, 15.15, 2.3, { seg: 8 });
  for (const x of [-4.5, 4.5]) k.box(0.5, 0.15, 8, WHITE, x, 0.45, 6.6);
  door(k, -9, -6.4, TEAL, 6.6);
  k.cyl(1.2, 1.2, 2.4, 0x2f6fc4, 12.4, 0.5, -5, { seg: 8 });
}]);
})();
