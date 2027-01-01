// The big landmarks of one map: medieval. See docs/superpowers/plans/2026-12-31-stage-5-four-maps.md.
// The cathedral (green copper spires, cross-shaped), the castle (red cones in a
// moat), the tournament ground (a long sand list with striped stands) and the
// abbey (warm sandstone round a cloister garden). Fronts face +z.
(function () {
'use strict';

const PI = Math.PI, HALF = PI / 2;
const LIME = 0xcbbf9f, LIME_D = 0xa89a7c, LIME_L = 0xe0d6ba, GREY = 0x8d9097;
const SLATE = 0x4f6a8c, SLATE_D = 0x3c5474, TERRA = 0xc9633c, TERRA_D = 0xa64a29, COPPER = 0x3f9a86, COPPER_D = 0x2d7768;
const RED = 0xc63a32, RED_D = 0x9c2b2a, BLUE = 0x2f5fa8, GOLD = 0xe8ae3c, WHITE = 0xf7f0de, GREEN = 0x2f8a5c, VIOLET = 0x7d4f9f;
const WOOD = 0xa9733f, WOOD_L = 0xcb9858, WOOD_D = 0x74492a, DARK = 0x332a2b, GLASS = 0x35597d, LIT = 0xffd06a;
const LEAF = 0x4f9d3a, LEAF_D = 0x387c33, LAWN = 0x6fa843, WATER = 0x3fa0d6, WATER_L = 0x8fd4f0;
const SAND = 0xe3c98f, SAND_D = 0xcfae73, STONE = 0xe3bd85, STONE_D = 0xbe9762, PAVE = 0xc9bd9f, IRON = 0x3c4350, STEEL = 0xb3bdc7;

// ---- Shared parts ----------------------------------------------------------------
/** Upright plate facing south: a convex outline [[x, y], ...]. */
function plate(k, pts, thick, color, z) {
  return k.prism(pts.map(([x, y]) => [x, -y]), thick, color, 0, -thick / 2, z, { rx: HALF });
}
/** Pitched roof with tile bands. alongZ: the ridge runs north to south, w is its length. */
function roof(k, w, h, d, over, x, y, z, c, band, n, alongZ, end) {
  k.gable(w, h, d, c, x, y, z, { over, endColor: end, ry: alongZ ? HALF : 0 });
  if (k.lite) return;
  const Z = d / 2 + over, a = Math.atan2(h, Z), len = Math.hypot(h, Z), wide = w + over * 2 + 0.3;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.28) / n, out = Z * (1 - t) + Math.sin(a) * 0.1, up = y + h * t + Math.cos(a) * 0.1 - 0.25;
    for (const s of [1, -1]) {
      if (alongZ) k.box(len / n * 0.4, 0.5, wide, band, x + s * out, up, z, { rz: -s * a });
      else if (s > 0) k.box(wide, 0.5, len / n * 0.4, band, x, up, z + s * out, { rx: s * a });
    }
  }
  if (alongZ) k.box(1.4, 0.9, wide + 0.3, GOLD, x, y + h - 0.45, z);
  else k.box(wide + 0.3, 0.9, 1.4, GOLD, x, y + h - 0.45, z);
}
/** Pointed window or door on a south wall. */
function arch(k, x, y, z, w, h, color, trim) {
  const pts = (m, H) => [[x - m, y], [x + m, y], [x + m, y + H * 0.62], [x, y + H], [x - m, y + H * 0.62]];
  if (trim !== undefined && !k.lite) plate(k, pts(w / 2 + 0.8, h + 1.1), 0.5, trim, z);
  plate(k, pts(w / 2, h), 0.5, color, z + 0.25);
}
/** Tall window on an east or west wall. */
function sideWin(k, x, y, z, w, h, color) { if (!k.lite) k.box(0.5, h, w, color, x, y, z); }
function flag(k, x, y, z, h, color, s) {
  k.cyl(0.25 * s, 0.35 * s, h, WOOD_D, x, y, z, { seg: 4 });
  k.prism([[0, -1.4 * s], [0, 1.4 * s], [5 * s, 0]], 0.5 * s, color, x + 0.2, y + h - 1.6 * s, z, { rx: HALF });
}
function cross(k, x, y, z, s) {
  k.box(0.7 * s, 4.2 * s, 0.7 * s, GOLD, x, y, z);
  k.box(2.6 * s, 0.7 * s, 0.7 * s, GOLD, x, y + 2.4 * s, z);
}
function rose(k, x, y, z, r) {
  const disc = (R, c, out, seg) => k.cyl(R, R, 0.5, c, x, y - 0.25, z + out, { rx: HALF, seg });
  disc(r * 1.2, LIME_L, 0, 12); disc(r, 0x27478c, 0.3, 12);
  if (!k.lite) {
    const cs = [RED, GOLD, 0x3f9fd0, 0xd35a9a];
    for (let i = 0; i < 8; i++) { const t = i / 8 * PI * 2; k.box(r * 0.34, r * 0.34, 0.4, cs[i % 4], x + Math.sin(t) * r * 0.64, y + Math.cos(t) * r * 0.64 - r * 0.17, z + 0.7, { rz: -t }); }
  }
  disc(r * 0.3, GOLD, 0.6, 8);
}
function tree(k, x, y, z, s, c) {
  if (!k.lite) k.cyl(0.4 * s, 0.6 * s, 2.4 * s, WOOD_D, x, y, z, { seg: 4 });
  k.ball(2.2 * s, c || LEAF, x, y + 1.4 * s, z, { seg: k.lite ? 4 : 6 });
}

// ---- The cathedral: a cross seen from above, two front towers, a crossing spire ----
registerItem('mdcathedral', { r: 47, h: 94, label: 'Cathedral' }, [k => {
  const L = k.lite;
  k.box(52, 1.2, 70, PAVE, 0, 0, 0, { topColor: 0xbcae8c });
  // nave (north to south), transept (east to west) and the round east end
  k.box(20, 30, 50, LIME, 0, 1, -2);
  roof(k, 50, 15, 20, 1.2, 0, 31, -2, SLATE, SLATE_D, 4, true, LIME);
  k.box(44, 28, 16, LIME, 0, 1, -10);
  roof(k, 44, 12.6, 16, 1.2, 0, 29, -10, SLATE, SLATE_D, 4, false, LIME);
  k.cyl(10, 10, 26, LIME, 0, 1, -25, { seg: L ? 6 : 12 });
  k.cyl(0.3, 11.4, 12, SLATE, 0, 27, -25, { seg: L ? 6 : 12 });
  // low aisles with buttresses
  for (const s of [-1, 1]) {
    k.box(7, 14, 24, LIME_L, s * 13.4, 1, 10);
    k.box(8.6, 1.4, 25, SLATE_D, s * 13.6, 15, 10, { rz: -s * 0.38 });
    for (let i = 0; i < (L ? 2 : 4); i++) {
      const z = 2 + i * (L ? 15 : 5);
      k.box(2.4, 18, 1.8, LIME_D, s * 17.6, 1, z, { taper: 0.75 });
      if (!L) { k.hip(2, 3.6, 2, COPPER, s * 17.6, 19, z); k.box(7.6, 1, 1, LIME_L, s * 13.6, 19, z, { rz: -s * 0.55 }); sideWin(k, s * 17, 5, z + 2.5, 2.4, 8, [RED, BLUE, GOLD][i % 3]); }
    }
    // transept ends: tall windows and a spirelet
    if (!L) for (const z of [-14, -6]) sideWin(k, s * 22.1, 8, z, 3, 16, z < -10 ? BLUE : RED);
    k.box(2.6, 34, 2.6, LIME_D, s * 21, 1, -2.4, { taper: 0.8 });
    k.hip(3, 8, 3, COPPER, s * 21, 35, -2.4);
    arch(k, s * 15.8, 7, -1.9, 4.4, 16, GLASS, LIME_L);
  }
  // the two front towers
  for (const s of [-1, 1]) {
    const x = s * 13.4, z = 25;
    k.box(12, 46, 12, LIME, x, 1, z);
    for (const y of [17, 33, 45]) k.box(13.4, 1.5, 13.4, LIME_D, x, y, z);
    k.box(13.4, 2.4, 13.4, LIME_L, x, 47, z);
    arch(k, x, 5, z + 6, 4.2, 10, GLASS, LIME_L);
    arch(k, x, 20, z + 6, 4.2, 10, GLASS, LIME_L);
    for (const q of L ? [0] : [-1, 1]) arch(k, x + q * 2.6, 35, z + 6, 3.2, 9, DARK, LIME_L);
    sideWin(k, x + s * 6.1, 35, z, 5, 9, DARK);
    for (const a of [-1, 1]) for (const b of L ? [1] : [-1, 1]) k.hip(2.6, 9, 2.6, COPPER_D, x + a * 5.2, 49.4, z + b * 5.2);
    k.cyl(0.25, 6.8, 26, COPPER, x, 49.4, z, { seg: L ? 5 : 8 });
    if (!L) { k.cyl(4.9, 5.3, 1, COPPER_D, x, 56, z, { seg: 8 }); k.cyl(2.8, 3.2, 1, COPPER_D, x, 64, z, { seg: 8 }); }
    cross(k, x, 74.4, z, 1);
  }
  // west front: great door, rose window and gable between the towers
  k.box(14.8, 34, 4, LIME_L, 0, 1, 24);
  plate(k, [[-7.6, 35], [7.6, 35], [0, 49]], 3, LIME_L, 25);
  arch(k, 0, 1.2, 26.1, 10, 15, LIME_D, LIME_L);
  arch(k, 0, 1.2, 26.7, 7.4, 12.4, 0x7c2f26, GOLD);
  rose(k, 0, 25, 26.2, 5);
  cross(k, 0, 48.4, 25, 0.8);
  if (!L) {
    k.box(0.5, 10, 0.4, DARK, 0, 1.2, 27.5);
    for (let i = 0; i < 3; i++) k.box(18 - i * 3, 0.7, 3 - i * 0.6, LIME, 0, 1 + i * 0.5, 30 - i * 0.7);
    for (const s of [-1, 1]) { k.box(1.6, 5, 1.6, LIME_D, s * 6.2, 1.2, 28); k.ball(1, LIME_L, s * 6.2, 6.2, 28, { seg: 5 }); }
  }
  // the crossing tower and the tall spire
  k.box(15, 16, 15, LIME_L, 0, 32, -10);
  k.box(16.4, 2, 16.4, LIME_D, 0, 48, -10);
  arch(k, 0, 40, -2.4, 3.6, 7.4, DARK, LIME);
  for (const a of [-1, 1]) for (const b of [-1, 1]) k.hip(3, 11, 3, COPPER_D, a * 6.4, 50, -10 + b * 6.4);
  k.cyl(0.3, 8, 34, COPPER, 0, 50, -10, { seg: L ? 6 : 8 });
  if (!L) { for (const [r, y] of [[6.2, 58], [4.4, 66], [2.6, 74]]) k.cyl(r - 0.3, r + 0.3, 1.1, COPPER_D, 0, y, -10, { seg: 8 }); k.ball(1.2, GOLD, 0, 83, -10, { seg: 6 }); }
  cross(k, 0, 84, -10, 2.35);
  if (L) return;
  for (const s of [-1, 1]) { tree(k, s * 22, 1, 20, 1.5, LEAF_D); tree(k, s * 22, 1, 9, 1.2); }
}]);

// ---- The castle: moat, curtain wall, four red-capped towers and a tall keep ------
function turret(k, x, z, r, h, cone, color, flagColor) {
  const L = k.lite, seg = L ? 5 : 8;
  k.cyl(r, r * 1.08, h, LIME, x, 0, z, { seg });
  if (!L || flagColor) k.cyl(r * 1.18, r * 1.02, 2.4, LIME_D, x, h - 2, z, { seg });
  k.cyl(0.2, r * 1.38, cone, color, x, h + 0.4, z, { seg });
  if (flagColor) flag(k, x, h + cone - 1.4, z, 6, flagColor, 0.9);
  if (L) return;
  if (!flagColor) { k.box(1.1, 3.4, 0.6, DARK, x, h * 0.72, z + r * 1.02); return; }
  k.cyl(r * 0.78, r * 0.94, 0.9, RED_D, x, h + 0.4 + cone * 0.34, z, { seg });
  for (const [t, y] of [[-0.5, 0.52], [0.45, 0.68]]) k.box(1.1, 3.4, 0.6, DARK, x + Math.sin(t) * r * 1.03, h * y, z + Math.cos(t) * r * 1.03, { ry: t });
}
registerItem('mdcastle', { r: 58, h: 96, label: 'Royal castle' }, [k => {
  const L = k.lite, S = 33;
  // moat and the island in it
  k.cyl(57, 57.6, 0.8, LIME_D, 0, 0, 0, { seg: L ? 12 : 18 });
  k.cyl(55, 55, 0.5, WATER, 0, 0.5, 0, { seg: L ? 12 : 18 });
  k.box(74, 2.2, 74, GREY, 0, 0, 0, { taper: 0.96, topColor: LAWN });
  k.box(52, 0.5, 40, PAVE, 0, 2.1, 10);
  if (!L) k.box(9, 0.25, 1, WATER_L, -44, 1, 14);
  // curtain wall with crenels
  const wall = (x, z, w, d) => {
    k.box(w, 17, d, LIME, x, 2, z, { topColor: PAVE });
    const along = w > d, len = along ? w : d, n = L ? 2 : Math.max(3, Math.round(len / 11));
    for (let i = 0; i < n; i++) {
      const u = (i / (n - 1) - 0.5) * (len - 4);
      k.box(along ? 3.2 : 1.6, 2.6, along ? 1.6 : 3.2, LIME_L, x + (along ? u : (x < 0 ? -1.8 : 1.8)), 19, z + (along ? (z < 0 ? -1.8 : 1.8) : u));
    }
  };
  wall(0, -S, 2 * S - 8, 5); wall(-S, 0, 5, 2 * S - 8); wall(S, 0, 5, 2 * S - 8);
  for (const s of [-1, 1]) wall(s * 20.5, S, 17, 5);
  for (const a of [-1, 1]) for (const b of [-1, 1]) turret(k, a * S, b * S, 7.4, 28, 17, RED, b > 0 ? GOLD : BLUE);
  // gatehouse and drawbridge
  k.box(18, 24, 9, LIME_L, 0, 2, S);
  k.box(20, 2, 11, LIME_D, 0, 26, S);
  for (let i = 0; i < 5; i++) k.box(2.4, 2.6, 2, LIME_L, -8 + i * 4, 28, S + 4.6);
  for (const s of [-1, 1]) turret(k, s * 10, S + 2, 4.4, 30, 11, RED, null);
  arch(k, 0, 2, S + 4.6, 9, 14, DARK, GREY);
  for (const x of L ? [0] : [-3, -1, 1, 3]) k.box(0.6, 7, 0.4, IRON, x, 8, S + 5.4);
  if (!L) for (const s of [-1, 1]) { k.box(3.4, 9, 0.5, s < 0 ? BLUE : RED, s * 6, 14, S + 5); k.box(1.6, 1.6, 0.4, GOLD, s * 6, 18, S + 5.4, { rz: PI / 4 }); }
  k.box(11, 1, 19, WOOD, 0, 1.6, S + 12);
  if (!L) { for (let i = 0; i < 3; i++) k.box(11.4, 0.4, 0.9, WOOD_D, 0, 2.5, S + 5 + i * 6); for (const s of [-1, 1]) k.box(0.5, 0.5, 20, IRON, s * 5, 9, S + 12, { rx: 0.72 }); }
  // the great hall, against the west wall
  k.box(14, 13, 30, LIME_L, -21, 2, -2);
  roof(k, 30, 9, 14, 1, -21, 15, -2, TERRA, TERRA_D, 4, true, LIME_L);
  for (let i = 0; i < (L ? 2 : 3); i++) sideWin(k, -13.8, 5, -10 + i * 8, 3, 6, LIT);
  arch(k, -21, 2.2, 13.2, 4, 7.4, WOOD_D, LIME);
  // the keep
  const kx = 6, kz = -10;
  k.box(28, 44, 24, LIME, kx, 2, kz, { topColor: PAVE });
  k.box(30, 2.4, 26, LIME_D, kx, 44, kz);
  k.box(31, 1.4, 27, LIME_D, kx, 2, kz);
  const n = L ? 4 : 6;
  for (let i = 0; i < n; i++) {
    const u = (i / (n - 1) - 0.5) * 19;
    k.box(2.6, 3, 2, LIME_L, kx + u, 46.4, kz + 12);
    if (!L) for (const s of [-1, 1]) k.box(2, 3, 2.4, LIME_L, kx + s * 14, 46.4, kz + u * 0.82);
  }
  for (const y of L ? [28] : [14, 28]) for (const x of [-7, 0, 7]) arch(k, kx + x, y, kz + 12, 3.6, 8, y > 20 ? LIT : GLASS, LIME_L);
  if (!L) for (const z of [-5, 5]) for (const s of [-1, 1]) sideWin(k, kx + s * 14.2, 26, kz + z, 3, 6.4, GLASS);
  arch(k, kx, 2.2, kz + 12.2, 6, 10, WOOD_D, LIME_L);
  for (const a of [-1, 1]) for (const b of [-1, 1]) turret(k, kx + a * 13, kz + b * 11, 4, 54, 14, b > 0 ? RED : RED_D, null);
  // the high tower with the royal standard
  turret(k, kx, kz - 2, 7, 66, 20, RED, null);
  k.cyl(0.5, 0.7, 10, WOOD_D, kx, 84.6, kz - 2, { seg: 4 });
  k.box(11, 6.6, 0.7, RED, kx + 5.6, 88, kz - 2);
  k.box(3, 3, 0.9, GOLD, kx + 5.4, 89.8, kz - 2, { rz: PI / 4 });
  k.ball(0.8, GOLD, kx, 94.3, kz - 2, { seg: 4 });
  if (L) return;
  // life in the yard
  for (const [x, z] of [[18, 20], [22, 24]]) k.cyl(1.9, 1.9, 4, WOOD_L, x, 2.4, z, { seg: 7, topColor: WOOD_D });
  k.cyl(3.4, 3.6, 2.6, GREY, -6, 2.4, 18, { seg: 10, topColor: WATER });
  k.box(6, 2.6, 4, 0xecc763, 25, 2.4, 10, { bevel: 0.8 });
  for (const [x, z] of [[-26, 22], [26, -25]]) tree(k, x, 2.4, z, 1.7);
}]);

// ---- The tournament: a long list, knights at full tilt, the royal stand ---------
function charger(k, x, z, dir, coat, cloth) {
  const L = k.lite, b = (w, h, d, c, X, y, o) => k.box(w, h, d, c, x + X * dir, y, z, o);
  if (L) b(7, 3.4, 2.6, coat, 0, 0);
  else for (const [X, q] of [[2.6, 0.5], [1.4, -0.25], [-2.4, -0.55], [-3.4, 0.2]]) b(1, 4, 1, coat, X, 0.4, { rz: q * dir });
  b(8.4, 3.6, 3.6, cloth, -0.3, 3, { taper: 0.9 });
  b(2, 4.4, 2, coat, 4, 5, { rz: -0.55 * dir });
  b(3.4, 2, 1.8, coat, 5.8, 7.8, { rz: -0.35 * dir });
  b(2.6, 3.6, 3, cloth, -0.6, 6.4);
  b(2.4, 2.4, 2.4, STEEL, -0.4, 9.8);
  b(2.6, 1.2, 1, cloth, -1.6, 12);
  b(12, 0.8, 0.8, WHITE, 4, 7.6, { rz: 0.07 * dir });
  if (!L) { b(1.6, 2, 0.5, GOLD, 10.4, 7.4); b(0.9, 4, 1, WOOD_D, -4.8, 2.6, { rz: -0.5 * dir }); b(8.6, 0.6, 3.8, GOLD, -0.3, 3); }
}
function crowd(k, x, y, z, n, gap, seed) {
  const L = k.lite, hues = [RED, BLUE, GREEN, GOLD, VIOLET, WHITE], skin = [0xf0bd94, 0xd99c6c, 0x8a5a38];
  if (L) { for (let i = 0; i < 3; i++) k.box(n * gap / 3 - 0.6, 3, 1.6, hues[(i + seed) % 6], x + (i - 1) * n * gap / 3, y, z); return; }
  for (let i = 0; i < n; i++) {
    const X = x + (i - (n - 1) / 2) * gap;
    k.box(1.7, 2.2, 1.4, hues[(i * 5 + seed) % 6], X, y, z, { taper: 0.75 });
    k.box(1.2, 1.2, 1.2, skin[(i + seed) % 3], X, y + 2.2, z);
  }
}
registerItem('mdjoust', { r: 48, h: 24, label: 'Tournament' }, [k => {
  const L = k.lite;
  // sand list with a painted fence
  k.box(86, 0.8, 34, SAND_D, 0, 0, 5);
  k.box(80, 0.5, 28, SAND, 0, 0.8, 5);
  for (const z of [-11, 21]) {
    k.box(84, 0.8, 0.7, WHITE, 0, 3, z);
    const n = L ? 5 : 13;
    for (let i = 0; i < n; i++) k.box(1.1, 3.8, 1.1, i % 2 ? WHITE : RED, -42 + i * 84 / (n - 1), 0.8, z);
  }
  // the tilt barrier down the middle, striped
  for (let i = 0; i < 10; i++) k.box(6, 3.4, 1.2, i % 2 ? WHITE : RED, -27 + i * 6, 1.2, 5);
  k.box(61, 0.6, 1.8, GOLD, 0, 4.6, 5);
  charger(k, -17, 10.5, 1, 0x5a3a28, BLUE);
  charger(k, 17, -0.5, -1, 0xece4d2, RED);
  // the stand: three tiers, crowd, a striped roof and the royal box
  for (let i = 0; i < 3; i++) k.box(62, 3 + i * 3, 4.4, i % 2 ? WOOD : WOOD_D, 0, 0, -13.6 - i * 4.2, { topColor: WOOD_L });
  for (let i = 0; i < 2; i++) for (const s of [-1, 1]) crowd(k, s * 19, 3 + i * 3, -13.8 - i * 4.2, 8, 2.8, i * 2 + (s > 0 ? 1 : 0));
  for (const x of [-30, -8, 8, 30]) k.box(1, 15, 1, WOOD_D, x, 0, -23.6);
  for (const s of [-1, 1]) for (let i = 0; i < (L ? 3 : 7); i++) {
    const w = 22 / (L ? 3 : 7), x = s * 8 + s * (i + 0.5) * w, c = i % 2 ? WHITE : (s < 0 ? BLUE : RED);
    k.box(w, 0.6, 9, c, x, 14.4, -20.4, { rx: 0.2 });
    if (!L) k.box(w * 0.8, 1.6, 0.4, c, x, 12, -15.9, { rx: PI, taper: 0.4 });
  }
  k.box(15, 8, 8, RED_D, 0, 0, -18.4);
  k.box(15.4, 1.2, 1, GOLD, 0, 7.4, -14.2);
  for (const s of [-1, 1]) k.box(1.1, 10, 1.1, GOLD, s * 7, 8, -14.8);
  k.hip(16, 4.6, 10, GOLD, 0, 17, -18.4, { ridge: 5, over: 0.6 });
  crowd(k, 0, 8.2, -16, 3, 4, 3);
  if (!L) { plate(k, [[-3.4, 7.4], [3.4, 7.4], [3.4, 3], [0, 1.2], [-3.4, 3]], 0.5, BLUE, -14); k.box(2.4, 2.4, 0.4, GOLD, 0, 3.6, -13.6, { rz: PI / 4 }); }
  flag(k, 0, 20.4, -18.4, 3.4, RED, 0.7);
  // the knights' tents at both ends and pennants along the fence
  for (const s of [-1, 1]) {
    const x = s * 36.5, z = -17, c = s < 0 ? BLUE : RED;
    k.cyl(5.6, 6, 7, WHITE, x, 0, z, { seg: L ? 6 : 10 });
    k.cyl(6.4, 6.4, 1.2, c, x, 6.4, z, { seg: L ? 6 : 10 });
    k.cyl(0, 6.8, 7.6, c, x, 7.4, z, { seg: L ? 6 : 10 });
    if (!L) k.cyl(0, 4.3, 5, WHITE, x, 10.2, z, { seg: 10 });
    arch(k, x, 0, z + 5.8, 3.6, 5.6, DARK);
    flag(k, x, 14, z, 7, GOLD, 0.9);
    flag(k, s * 42, 0.8, 21, 12, c, 1);
    flag(k, s * 14, 0.8, 21, 11, GOLD, 1);
  }
  if (L) return;
  // lance racks
  for (const s of [-1, 1]) { k.box(5, 0.6, 0.6, WOOD_D, s * 36, 3.4, 16); for (let i = 0; i < 4; i++) k.box(0.5, 10, 0.5, [WHITE, RED, BLUE, GOLD][i], s * 36 - 1.8 + i * 1.2, 0.9, 16.4, { rx: -0.12 }); }
}]);

// ---- The abbey: church, bell tower and a cloister garden -----------------------
registerItem('mdabbey', { r: 41, h: 48, label: 'Abbey' }, [k => {
  const L = k.lite;
  k.box(60, 0.9, 52, LAWN, 0, 0, 0, { topColor: 0x79b34a });
  // the church along the north side
  k.box(40, 16, 13, STONE, -3, 0.8, -17);
  roof(k, 40, 10, 13, 1.2, -3, 16.8, -17, TERRA, TERRA_D, 4, false, STONE);
  k.cyl(6, 6.2, 13, STONE, -23, 0.8, -17, { seg: L ? 6 : 12 });
  k.cyl(0.3, 6.8, 6.6, TERRA, -23, 13.8, -17, { seg: L ? 6 : 12 });
  for (let i = 0; i < 5; i++) {
    const x = -19 + i * 7;
    arch(k, x, 7, -10.4, 2.8, 8, i % 2 ? BLUE : RED, WHITE);
    if (!L) k.box(1.4, 12, 1.8, STONE_D, x + 3.5, 0.8, -10, { taper: 0.8 });
  }
  // the bell tower
  const tx = 20, tz = -17;
  k.box(12, 30, 12, STONE, tx, 0.8, tz);
  for (const y of [16, 30]) k.box(13.4, 1.4, 13.4, STONE_D, tx, y, tz);
  for (const q of L ? [0] : [-1, 1]) arch(k, tx + q * 2.6, 20, tz + 6, 3.4, 8.4, DARK, WHITE);
  if (!L) { for (const s of [-1, 1]) sideWin(k, tx + s * 6.1, 20, tz, 4.4, 7, DARK); k.ball(1.5, GOLD, tx, 21.4, tz + 5.6, { seg: 6 }); }
  rose(k, tx, 11, tz + 6.1, 2.8);
  k.hip(13.6, 11.4, 13.6, TERRA, tx, 31.4, tz);
  if (!L) k.hip(10.4, 1, 10.4, TERRA_D, tx, 34.6, tz);
  cross(k, tx, 42.2, tz, 1.3);
  // the cloister: three ranges round a garden, open arcades on the inside
  const range = (x, z, w, d, alongZ) => {
    k.box(w, 8, d, STONE, x, 0.8, z);
    roof(k, alongZ ? d : w, 4.4, alongZ ? w : d, 0.8, x, 8.8, z, TERRA, TERRA_D, 2, alongZ, STONE);
  };
  range(-22, 6, 9, 33, true);
  range(22, 6, 9, 33, true);
  range(-11.9, 19.5, 11.2, 8, false);
  range(11.9, 19.5, 11.2, 8, false);
  // arcades facing the garden
  for (const s of [-1, 1]) for (let i = 0; i < (L ? 3 : 6); i++) {
    const z = -7 + i * (L ? 10 : 4.6);
    k.box(0.7, 5.4, L ? 4 : 2.6, DARK, s * 17.4, 1, z);
    if (!L) { k.box(0.9, 5.8, 0.8, WHITE, s * 17.2, 0.9, z + 2.2); k.box(1.6, 2.6, 0.5, DARK, s * 26.6, 3.4, z); }
  }
  for (let i = 0; i < 4; i++) arch(k, -13.4 + i * 4.4, 1, -10.4, 3, 5.6, DARK, WHITE);
  // gate in the south range
  k.box(11, 11, 6, STONE_D, 0, 0.8, 20.5);
  roof(k, 6, 5, 11, 0.8, 0, 11.8, 20.5, TERRA_D, TERRA, 2, true, STONE_D);
  arch(k, 0, 0.9, 23.6, 5, 8.4, WOOD_D, WHITE);
  cross(k, 0, 16.4, 23.4, 0.7);
  if (!L) for (const x of [-14.4, -9.4, 9.4, 14.4]) arch(k, x, 2.4, 23.6, 2.2, 4.6, GLASS, WHITE);
  // the garden: paths, a fountain and herb beds
  k.box(34, 0.3, 4, PAVE, 0, 0.9, 4);
  k.box(4, 0.35, 26, PAVE, 0, 0.9, 3);
  k.cyl(5, 5.2, 1.8, WHITE, 0, 0.9, 4, { seg: L ? 6 : 12, topColor: WATER });
  k.cyl(0.8, 1.2, 4, STONE_D, 0, 2.4, 4, { seg: 5 });
  k.cyl(2, 1, 1, WHITE, 0, 6, 4, { seg: L ? 5 : 8, topColor: WATER_L });
  for (const [x, z, c] of [[-9.4, -3.4, VIOLET], [9.4, -3.4, GOLD], [-9.4, 11, RED], [9.4, 11, WHITE]]) {
    k.box(10.4, 1.2, 7.4, LEAF_D, x, 0.9, z, { topColor: LEAF });
    if (!L) for (let i = 0; i < 6; i++) k.box(1.2, 0.9, 1.2, c, x - 3 + (i % 3) * 3, 2.1, z - 1.6 + (i / 3 | 0) * 3.2, { ry: 0.6 });
  }
  if (L) return;
  for (const s of [-1, 1]) tree(k, s * 14, 0.9, 3.6, 1.3, LEAF_D);
  k.cyl(0.5, 1.7, 3, 0xecc763, -27, 0.9, -23, { seg: 6 });
}]);

})();
