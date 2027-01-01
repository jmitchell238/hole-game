// Items of one map: medieval. See docs/superpowers/plans/2026-12-31-stage-5-four-maps.md.
//
// Sizes follow the "Medieval (md)" list there. People, animals, carts and riders
// look along +x; everything else faces +z. The camera looks down from the south,
// so roofs, canopies and south faces carry the detail. Timber walls are a dark
// box with plaster panels laid on it (k.panes), which costs next to nothing.
(function () {
'use strict';

const PI = Math.PI, HALF = PI / 2;
const LIME = 0xcbbf9f, LIME_D = 0xa89a7c, LIME_L = 0xe0d6ba, GREY = 0x8d9097, GREY_D = 0x6f737d, GREY_L = 0xabadb0;
const SLATE = 0x4f6a8c, SLATE_D = 0x3c5474, TERRA = 0xc9633c, TERRA_D = 0xa64a29;
const THATCH = 0xd9ac4e, THATCH_D = 0xb98a35, STRAW = 0xecc763, BEAM = 0x5b3d28, PLASTER = 0xf1dfb8;
const RED = 0xc63a32, BLUE = 0x2f5fa8, GOLD = 0xe8ae3c, WHITE = 0xf7f0de, CREAM = 0xf1dfb8;
const WOOD = 0xa9733f, WOOD_L = 0xcb9858, WOOD_D = 0x74492a, IRON = 0x3c4350, STEEL = 0xb3bdc7, STEEL_D = 0x8893a0;
const LEAF = 0x4f9d3a, LEAF_D = 0x387c33, LEAF_L = 0x7dbb41, MOSS = 0x7fa548, TRUNK = 0x7a4e2f;
const WATER = 0x3fa0d6, WATER_L = 0x8fd4f0, SOIL = 0x6b4a30, BLACK = 0x2a2629, GLOW = 0xffb13b, FIRE = 0xf26a1f;
const PINK = 0xea7f9f, VIOLET = 0x7d4f9f, GREEN = 0x2f8a5c;
const HERALD = [RED, BLUE, 0x2f8a5c, 0xe0932a, 0x7d4f9f, 0x2b93a0];

// ---- Shared parts ----------------------------------------------------------------
/** Upright plate: a convex outline [[x, y], ...] in the plane facing south. */
function plate(k, pts, thick, color, z, o) {
  return k.prism(pts.map(([x, y]) => [x, -y]), thick, color, 0, -thick / 2, z, Object.assign({ rx: HALF }, o));
}
/** Straight bar from (x, y) to (x2, y2) in the plane facing south. */
function bar(k, x, y, x2, y2, z, t, dep, color) {
  const l = Math.hypot(x2 - x, y2 - y);
  k.box(l, t, dep, color, (x + x2) / 2, (y + y2) / 2 - t / 2, z, { rz: Math.atan2(y2 - y, x2 - x) });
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
/** Heap of balls: [r, color, x, y, z, squash, extra]. Lite leaves out the extra ones. */
function crown(k, list, seg) {
  for (const [r, c, x, y, z, sy] of k.lite ? list.filter(l => !l[6]) : list)
    k.ball(k.lite ? r * 1.1 : r, c, x, y, z, { seg: k.lite ? (r > 5.5 ? 5 : 4) : seg, sy: sy || 1 });
}
/** Spoked cart wheel standing in the plane facing south. */
function wheel(k, x, z, r, spokes) {
  if (k.lite) { k.cyl(r, r, 0.8, WOOD_D, x, r - 0.4, z, { rx: HALF, ry: PI / 6, seg: 6 }); return; }
  k.cyl(r, r, 0.8, WOOD_D, x, r - 0.4, z, { rx: HALF, ry: PI / 8, seg: 8 });
  k.cyl(r * 0.74, r * 0.74, 1, WOOD_L, x, r - 0.5, z, { rx: HALF, seg: 6 });
  for (let i = 0; i < spokes; i++) k.box(r * 1.7, 0.45, 1.2, WOOD_D, x, r - 0.22, z, { rz: i * PI / spokes + 0.4 });
}
function flame(k, x, y, z, s) {
  k.cyl(0, 1.25 * s, 2.9 * s, FIRE, x, y, z, { seg: k.lite ? 4 : 6 });
  if (!k.lite) k.cyl(0, 0.75 * s, 2 * s, 0xffdc55, x + 0.25 * s, y, z + 0.65 * s, { seg: 5, rz: -0.1 });
}

// ---- People ------------------------------------------------------------------------
// top: color, or null for the item's paint color. robe: long gown in that color
// (null = paint color). hat: leave the hair out, the caller puts something there.
function person(k, p) {
  const L = k.lite, paint = c => c == null ? { c: 0xffffff, tint: true } : { c, tint: false };
  const t = paint(p.top), hr = 1.75;
  if (L) {
    if (p.robe !== undefined) { const r = paint(p.robe); k.cyl(1.2, 2.5, 6.2, r.c, 0, 0, 0, { seg: 5, tint: r.tint }); }
    else { k.box(1.7, 3.2, 2.6, p.pants, 0, 0, 0); k.box(2.4, 3.4, 4.6, t.c, 0, 3, 0, { tint: t.tint, taper: 0.8 }); }
    k.box(2.8, 2.9, 2.8, p.skin, 0.2, 6.3, 0);
    k.box(3.3, 1.5, 3.3, p.hat || p.hair, -0.25, 8.3, 0, { taper: 0.75 });
    return;
  }
  if (p.robe !== undefined) {
    const r = paint(p.robe);
    k.cyl(1.35, p.hem ? 2.35 : 2.5, 4.4, r.c, 0, 0, 0, { seg: 7, tint: r.tint });
    if (p.hem) k.cyl(2.35, 2.55, 0.7, p.hem, 0, 0, 0, { seg: 7 });
  } else {
    k.box(1.3, 3.3, 1.35, p.pants, 0.55, 0.05, 0.85, { rz: 0.24 });
    k.box(1.3, 3.3, 1.35, p.pants, -0.55, 0.05, -0.85, { rz: -0.24 });
  }
  k.box(2.2, 3.5, 3.3, t.c, 0, 3, 0, { bevel: 0.7, tint: t.tint });
  if (p.belt) k.box(2.35, 0.6, 3.45, p.belt, 0, 3.5, 0);
  const st = t.tint && !p.sleeve, sc = p.sleeve || t.c;
  k.box(1, 3.1, 1, sc, -0.4, 3.2, 2.05, { rz: -0.4, tint: st });
  k.box(1, 3.1, 1, sc, 0.4, 3.2, -2.05, { rz: 0.4, tint: st });
  k.ball(hr, p.skin, 0.25, 6.2, 0, { seg: 7 });
  if (!p.hat) k.ball(hr * 1.13, p.hair, -0.38, 6.7, 0, { seg: 6, sy: 0.9 });
}

registerItem('mdpeasant', { r: 3, h: 10, label: 'Villager' }, [
  // straw hat
  k => { person(k, { skin: 0xf0bd94, pants: 0x6d5236, hat: STRAW });
    if (!k.lite) { k.cyl(2.6, 2.75, 0.4, STRAW, 0, 8.2, 0, { seg: 8 }); k.cyl(1.3, 2, 1.6, 0xf3d67e, 0.15, 8.5, 0, { seg: 6 }); } },
  // hood with a shoulder cape
  k => { person(k, { skin: 0xd99c6c, pants: 0x4b5a45, hat: 0x3f7d4a });
    if (!k.lite) { k.ball(2.05, 0x3f7d4a, -0.45, 6.1, 0, { seg: 7 }); k.cyl(1.2, 2.3, 1.5, 0x356b3f, -0.1, 5.3, 0, { seg: 6 }); } },
  // flat cap, sack over the shoulder
  k => { person(k, { skin: 0x8a5a38, hair: 0x2a1c14, pants: 0x574434 });
    k.ball(1.5, 0xd8c08c, -1.6, 4.2, 0.7, { seg: k.lite ? 4 : 6 });
    if (!k.lite) k.box(3.7, 1.7, 3.7, RED, -0.2, 8.4, 0, { rz: 0.1, taper: 0.75 }); },
  // bald and bearded, apron
  k => { person(k, { skin: 0xeab890, pants: 0x5a4a6a, hat: 0xeab890 });
    k.box(1.2, 1.9, 2.4, 0xb5622c, 1.2, 5.6, 0, { taper: 1.3 }); k.box(0.5, 3.4, 2.5, WHITE, 1.2, 2.2, 0); },
], { tints: [0xc9633c, 0x3f8a4a, 0x3d74b8, 0xe0a032, 0x8f5aa6, 0xb8433c, 0x2f8f8a], clutter: true });

registerItem('mdlady', { r: 3, h: 10, label: 'Lady' }, [
  // pointed hat with a veil
  k => { person(k, { skin: 0xf2c7a2, robe: 0x3569b4, top: 0x3569b4, hem: GOLD, belt: GOLD, hat: 0xc9489a });
    if (k.lite) return;
    k.ball(1.85, 0xa5632c, -0.45, 6.1, 0, { seg: 6 }); k.cyl(0.15, 1.6, 3.3, 0xd2559f, -1.75, 7.6, 0, { seg: 7, rz: 0.8 });
    k.box(0.35, 4.2, 2.2, 0xf9dbe7, -2.7, 5.6, 0, { rz: -0.05, taper: 0.5 }); },
  // headscarf and basket
  k => { person(k, { skin: 0xe0a578, robe: 0x3c8f5a, top: 0xc98a3a, hat: WHITE });
    if (!k.lite) { k.ball(2, WHITE, -0.35, 6.2, 0, { seg: 7 }); k.box(0.5, 3, 2.2, WHITE, 1.5, 0.8, 0, { rz: 0.18 }); }
    k.box(1.7, 1.1, 1.2, WOOD_L, 0.9, 2.5, 2.1); if (!k.lite) k.box(1.3, 0.5, 0.9, RED, 0.9, 3.5, 2.1); },
  // red gown, gold circlet
  k => { person(k, { skin: 0x8a5a38, hair: 0x2a1a15, robe: 0xc2382f, top: 0xc2382f, hem: GOLD, belt: GOLD });
    k.box(1.1, 3.6, 2.9, 0x2a1a15, -1.5, 5, 0); if (!k.lite) k.cyl(1.9, 2.05, 0.6, GOLD, -0.2, 8.5, 0, { seg: 7, topColor: 0x2a1a15 }); },
], { clutter: true });

registerItem('mdmonk', { r: 3, h: 10, label: 'Monk' }, [
  // tonsure, rope belt
  k => { person(k, { skin: 0xf0bd94, robe: 0x86552f, top: 0x86552f, belt: CREAM, hat: 0x4f3220 });
    if (k.lite) { k.box(1.9, 0.5, 1.9, 0xf0bd94, -0.2, 9.7, 0); return; }
    k.cyl(1.65, 1.95, 1.6, 0x4f3220, 0, 7.5, 0, { seg: 8, topColor: 0xf0bd94 }); k.ball(1.25, 0xf0bd94, 0, 8.3, 0, { seg: 6, sy: 0.65 });
    k.box(0.5, 2.6, 0.5, CREAM, 1.5, 1.2, 0.8);  },
  // hood up, big red book
  k => { person(k, { skin: 0x9a6742, robe: 0x5d6472, top: 0x5d6472, belt: GOLD, hat: 0x4b515e });
    k.box(0.8, 2, 2.3, RED, 1.9, 3.7, 0, { rz: -0.2 });
    if (!k.lite) { k.box(0.5, 1.6, 2, WHITE, 1.65, 4.1, 0, { rz: -0.2 }); k.ball(2.1, 0x4b515e, -0.5, 6.1, 0, { seg: 7 }); k.cyl(0, 0.9, 1.7, 0x4b515e, -1.9, 7.9, 0, { seg: 5, rz: 1 }); } },
], { clutter: true });

/** Heater shield facing south: edge, field and a simple charge. */
function shield(k, x, y, z, s, field, mark, rx, tint) {
  const pts = m => [[-1, 1.15], [1, 1.15], [0.95, -0.2], [0, -1.35], [-0.95, -0.2]].map(([a, b]) => [a * m * s, b * m * s]);
  const g = (p, t, c, dz, o) => k.prism(p.map(([a, b]) => [a, -b]), t, c, x, y - t / 2, z + dz, Object.assign({ rx: HALF + rx }, o));
  if (k.lite) { k.box(1.9 * s, 2.3 * s, 0.4, tint ? 0xffffff : field, x, y - 1.2 * s, z, { rx, tint }); return; }
  g(pts(1.12), 0.35, STEEL, 0); g(pts(0.95), 0.35, tint ? 0xffffff : field, 0.18, { tint });
  if (mark) { k.box(0.42 * s, 1.9 * s, 0.3, mark, x, y - 0.95 * s, z + 0.35, { rx }); k.box(1.7 * s, 0.42 * s, 0.3, mark, x, y + 0.2 * s, z + 0.37, { rx }); }
}

/** Armored figure from the belt up; y: height of the belt. */
function knightTop(k, x, y) {
  const L = k.lite;
  k.box(2.4, 3.3, 3.5, 0xffffff, x, y, 0, { bevel: 0.6, tint: true });
  k.box(2.6, 3.2, 2.7, STEEL, x + 0.1, y + 3.3, 0, { bevel: 0.7 });           // helmet
  k.box(1, 1.8, 0.9, 0xffffff, x - 0.5, y + 6, 0, { tint: true, rz: 0.3, taper: 1.5 });   // plume
  if (L) return;
  k.box(0.4, 0.55, 2.2, BLACK, x + 1.35, y + 4.8, 0);
  for (const s of [-1, 1]) k.box(1.2, 3, 1.1, STEEL_D, x + 0.45, y + 0.3, s * 2, { rz: 0.5 });
}
registerItem('mdknight', { r: 3.2, h: 11, label: 'Knight' }, [k => {
  if (k.lite) k.box(1.9, 3.2, 2.8, STEEL_D, 0, 0, 0);
  else { k.box(1.3, 3.4, 1.4, STEEL_D, 0.55, 0.05, 0.85, { rz: 0.2 }); k.box(1.3, 3.4, 1.4, STEEL_D, -0.55, 0.05, -0.85, { rz: -0.2 });
    k.box(2.6, 1.4, 3.3, 0xd6d6d6, 0, 2.1, 0, { tint: true, taper: 0.9 }); }
  knightTop(k, 0, 3.1);
  shield(k, 0.3, 4.3, 2.5, 1.3, WHITE, WHITE, 0, true);
}], { tints: HERALD, clutter: true });

// ---- Animals ------------------------------------------------------------------------
/** Four legs, or one block of them in lite. */
function legs(k, xs, z, h, w, color, foot) {
  if (k.lite) { k.box(xs[1] - xs[0] + w, h, z * 2 + w, color, (xs[0] + xs[1]) / 2, 0, 0, { taper: 1 }); return; }
  for (const x of xs) for (const s of [-1, 1]) k.box(w, h, w, color, x, 0, s * z);
  if (foot) for (const x of xs) k.box(w + 0.25, 0.7, z * 2 + w + 0.25, foot, x, 0, 0);
}
/** Horse, nose to +x; s: size; cover: [color, tint] for a cloth to the knees. */
function horse(k, c, mane, x, s, cover) {
  const L = k.lite, b = (w, h, d, col, X, y, z, o) => k.box(w * s, h * s, d * s, col, x + X * s, y * s, z * s, o);
  if (L) b(5.2, 3.5, 2.2, c, -0.7, 0, 0);
  else for (const [X, z, q] of [[1.6, 0.95, 0.16], [1.9, -0.95, -0.2], [-3, 0.95, -0.2], [-2.7, -0.95, 0.16]]) b(1, 3.9, 1, c, X, 0, z, { rz: q });
  b(6.6, 3, 3, c, -0.6, 3.2, 0, { bevel: 0.8 * s });
  b(1.8, 4.2, 1.8, c, 3, 4.7, 0, { rz: -0.5 });
  b(3.3, 1.8, 1.7, c, 4.9, 7.3, 0, { rz: -0.4, bevel: 0.4 * s });
  if (cover) { const o = { tint: cover[1], taper: 0.86 }; b(2.9, 4, 3.9, cover[0], -2.9, 2.3, 0, o); b(2.5, 4, 3.9, cover[0], 1.8, 2.3, 0, o); }
  if (L) return;
  b(0.8, 4.6, 0.9, mane, 2, 5.2, 0, { rz: -0.5 }); b(0.9, 3.4, 0.9, mane, -4.3, 2.6, 0, { rz: -0.3 });
  b(0.5, 1, 0.5, c, 4, 8.8, 0.5); b(0.5, 1, 0.5, c, 4, 8.8, -0.5);
}

registerItem('mdgoose', { r: 1.8, h: 4, label: 'Goose' }, [[0xfbf7ea, 0xe4e0d0, 0xf08a24], [0xa58d70, 0x7f6a52, 0xe9a03a]].map(([c, w, beak]) => k => {
  const s = k.lite ? 4 : 6;
  k.ball(0.95, c, -0.2, k.lite ? 0.1 : 0.45, 0, { seg: s, sx: 1.25, sy: k.lite ? 1.1 : 0.9 });
  k.box(0.6, 2, 0.6, c, 0.85, 1.4, 0, { rz: -0.15 }); k.ball(0.55, c, 1.05, 2.9, 0, { seg: k.lite ? 4 : 5 });
  k.box(0.6, 0.3, 0.45, beak, 1.45, 3.2, 0);
  if (k.lite) return;
  k.box(1.3, 0.7, 0.3, w, -0.4, 1, 0.85); k.box(1.3, 0.7, 0.3, w, -0.4, 1, -0.85); k.box(0.7, 0.4, 0.9, w, -1.5, 1.4, 0, { rz: -0.5 });
  k.box(0.6, 0.6, 1.3, beak, 0, 0, 0);
}), { clutter: true });

registerItem('mdchick', { r: 1.3, h: 2, label: 'Chicken' }, [[0xfbd03e, 0xf0b526, 0xfbd03e], [0xb5602c, 0x8a4520, 0xc63a32], [0xf7f0de, 0xd9cdb2, 0xc63a32]].map(([c, w, comb], i) => k => {
  k.ball(0.78, c, -0.15, 0.12, 0, { seg: k.lite ? 4 : 6, sx: 1.15 });
  k.ball(0.5, c, 0.6, 0.95, 0, { seg: k.lite ? 4 : 5 }); k.box(0.4, 0.22, 0.3, 0xf07a20, 1.05, 1.3, 0);
  if (k.lite) return;
  if (i) { k.box(0.5, 0.32, 0.18, comb, 0.6, 1.8, 0); k.box(0.3, 1, 0.7, w, -0.95, 0.9, 0, { rz: 0.5 }); }
  k.box(0.8, 0.5, 0.2, w, -0.2, 0.7, 0.72); k.box(0.8, 0.5, 0.2, w, -0.2, 0.7, -0.72); k.box(0.4, 0.3, 0.9, 0xf07a20, 0, 0, 0);
}), { clutter: true });

registerItem('mdsheep', { r: 3.6, h: 6, label: 'Sheep' }, [[0xf8f3e3, 0xe7dfc8, 0x3b3432], [0xe2cfa6, 0xcdb78a, 0x6b4a34], [0x5c5350, 0x4a4240, 0x2b2627]].map(([c, c2, face]) => k => {
  const L = k.lite;
  legs(k, [-1.6, 1], 0.9, 1.7, 0.75, face);
  k.ball(2, c, -0.6, 1.1, 0, { seg: L ? 5 : 7, sx: 1.25, sy: 0.95, sz: 1 });
  if (!L) { k.ball(1.2, c2, 0.5, 2.9, 0.4, { seg: 5 }); k.ball(1.2, c, -1.6, 2.8, -0.3, { seg: 5 }); }
  k.box(1.5, 1.7, 1.4, face, 2.4, 2.9, 0, { rz: -0.3 }); k.ball(1, c, 1.8, 4, 0, { seg: 4 });
  if (!L) k.box(0.5, 0.5, 3, face, 1.95, 4, 0);
}), { clutter: true });

registerItem('mdpig', { r: 3.3, h: 4.6, label: 'Pig' }, [[0xf2a29a, 0xe08379, 0], [0xf2a29a, 0xe08379, 0x5b4542], [0x8d5a3c, 0x6e432b, 0xf0c9a0]].map(([c, d, spot]) => k => {
  const L = k.lite;
  legs(k, [-1.7, 1.1], 0.85, 1.4, 0.8, d);
  k.ball(1.65, c, -0.4, 0.95, 0, { seg: L ? 5 : 7, sx: 1.5 });
  k.ball(1.2, c, 1.7, 1.7, 0, { seg: L ? 4 : 6 }); k.cyl(0.62, 0.62, 0.7, d, 2.85, 2.3, 0, { rz: HALF, seg: L ? 4 : 5 });
  if (L) return;
  if (spot) k.ball(1.25, spot, -1.2, 2.5, 0.35, { seg: 5, sy: 0.75 });
  for (const q of [-1, 1]) k.box(0.3, 0.9, 0.8, d, 1.75, 3.5, q * 0.75, { rz: -0.9, rx: q * 0.3 });
  k.box(0.35, 0.9, 0.35, d, -2.85, 2.6, 0, { rz: 0.7 });
}), { clutter: true });

registerItem('mdcow', { r: 6, h: 8, label: 'Cow' }, [[0xf6efdf, 0x8f4f2b], [0x9c5730, 0xf0dcb8], [0xf6efdf, 0x3a3436]].map(([c, p]) => k => {
  const L = k.lite;
  legs(k, [-3.2, 1.9], 1.3, 2.9, 1.2, c, L ? 0 : BLACK);
  k.box(8, 3.9, 4, c, -0.7, 2.4, 0, { bevel: 0.9 });
  k.box(3, 2.8, 2.5, c, 4, 4.7, 0, { bevel: 0.6, rz: -0.15 }); k.box(1.1, 1.6, 2.1, 0xf0b3a0, 5.3, 4.5, 0, { bevel: 0.3 });
  k.box(3.2, 1.9, 4.15, p, -1.9, 4.5, 0, { bevel: 0.5 });
  k.box(0.6, 0.7, 4.3, WHITE, 3.4, 7.1, 0);                                       // horns
  if (L) return;
  for (const s of [-1, 1]) { k.box(0.6, 1.1, 0.6, WHITE, 3.4, 7.1, s * 2); k.box(0.5, 0.9, 1.4, p, 3.3, 6, s * 1.9, { rx: s * 0.3 }); }
  k.box(1.8, 1.4, 4.2, p, 1.9, 3.2, 0, { bevel: 0.4 }); k.box(0.5, 3.4, 0.5, c, -4.9, 2.4, 0, { rz: -0.15 }); k.box(0.8, 1, 0.8, p, -5.2, 1.6, 0);
  k.box(1.6, 1, 1.8, 0xf0b3a0, -2, 1.7, 0);
}), { clutter: true });

registerItem('mdrider', { r: 5.8, h: 13, label: 'Rider' }, [0xf4efe4, 0x8a5530].map(c => k => {
  const X = -0.9;
  horse(k, c, c === 0x8a5530 ? 0x3a2418 : 0xcfc6b4, X, 0.95, [0xffffff, true]);
  k.box(1.6, 3, 4.5, STEEL_D, X, 3.4, 0);
  knightTop(k, X - 0.4, 5.6);
  // a pennant on a pole, held in the right hand
  k.box(0.4, 9.2, 0.4, WOOD_L, X + 0.9, 3.6, 2.4);
  if (k.lite) { k.box(3, 1.8, 0.3, GOLD, X - 0.7, 10.9, 2.4); return; }
  k.prism([[0, -1.1], [0, 1.1], [-3.9, 0]], 0.35, GOLD, X + 0.8, 11.3, 2.4, { rx: HALF });
  k.box(2.1, 0.4, 3.9, 0xffffff, X - 2.9, 5.8, 0, { tint: true }); k.box(6.4, 0.5, 4, GOLD, X - 0.5, 2.1, 0);
}), { tints: HERALD });

// ---- Small things ---------------------------------------------------------------------
registerItem('mdcabbage', { r: 1.5, h: 2.4, label: 'Cabbage' }, [[0xb5dc74, 0x5fae3f, 0x468f35], [0xc08ac9, 0x8a4f9c, 0x5f8f4a]].map(([a, b, c]) => k => {
  k.ball(1.1, a, 0, 0.25, 0, { seg: k.lite ? 5 : 6 });
  if (k.lite) { k.cyl(1.4, 0.7, 1, c, 0, 0, 0, { seg: 5 }); return; }
  for (let i = 0; i < 5; i++) { const t = i / 5 * PI * 2; k.box(1.3, 1.5, 0.3, i % 2 ? b : c, Math.sin(t) * 1.05, 0.1, Math.cos(t) * 1.05, { ry: t, rx: 0, taper: 0.7 }); }
  k.lathe([[0.5, 0], [1.25, 0.5], [1.45, 1.1]], b, 0, 0, 0, { seg: 7 });
}), { clutter: true });

registerItem('mdbasket', { r: 1.7, h: 3, label: 'Basket' }, [
  [RED, 0xd9542c, 0xe8b33c], [0xe0a04e, 0xc98238, 0xf0c27c], [WHITE, 0xf0dcc0, WHITE]].map(load => k => {
  const L = k.lite, seg = L ? 5 : 8;
  k.cyl(1.5, 1.05, 1.5, WOOD_L, 0, 0, 0, { seg, topColor: WOOD_D }); if (!L) k.cyl(1.62, 1.62, 0.4, WOOD, 0, 1.2, 0, { seg, topColor: WOOD_D });
  if (L) { k.ball(1.1, load[0], 0, 1, 0, { seg: 4 }); return; }
  [[-0.6, 0.45], [0.6, 0.5], [0, -0.6]].forEach(([x, z], i) => k.ball(0.66, load[i], x, 1.2, z, { seg: 5 }));
  k.box(0.3, 1.4, 0.5, WOOD, -1.3, 1.4, 0, { rz: -0.25 }); k.box(0.3, 1.4, 0.5, WOOD, 1.3, 1.4, 0, { rz: 0.25 }); k.box(2.3, 0.35, 0.5, WOOD, 0, 2.6, 0);
}), { clutter: true });

registerItem('mdbeehive', { r: 2, h: 5, label: 'Beehive' }, [k => {
  const L = k.lite;
  if (L) { k.box(3, 1, 2.6, WOOD, 0, 0, 0); k.cyl(1.5, 1.8, 2, THATCH, 0, 1, 0, { seg: 5 }); k.cyl(0.3, 1.5, 1.9, STRAW, 0, 3, 0, { seg: 5 }); return; }
  k.box(2, 0.9, 2, WOOD_D, 0, 0, 0); k.cyl(1.95, 1.95, 0.4, WOOD, 0, 0.8, 0, { seg: 6 });
  k.cyl(1.65, 1.75, 1.2, STRAW, 0, 1.2, 0, { seg: 8 }); k.cyl(1.3, 1.75, 1.15, 0xc8912f, 0, 2.3, 0, { seg: 8 }); k.cyl(0.35, 1.4, 1.45, STRAW, 0, 3.4, 0, { seg: 7 });
  k.box(0.9, 0.9, 0.3, BLACK, 0, 1.3, 1.6); k.box(0.7, 0.5, 0.5, 0xffce2e, 1.05, 3.2, 1.3); k.box(0.25, 0.55, 0.55, BLACK, 1.05, 3.2, 1.3);
}]);

registerItem('mdbanner', { r: 2, h: 18, label: 'Banner' }, [0, 1, 2].map(v => k => {
  const L = k.lite, Z = 0.55;
  k.box(0.7, 17, 0.7, WOOD_D, 0, 0, 0); k.box(3.8, 0.55, 0.6, GOLD, 0, 15.9, 0.35);
  if (L) { k.box(3.4, 9, 0.35, 0xffffff, 0, 6.9, Z, { tint: true }); k.box(3.4, 1.4, 0.45, v === 1 ? WHITE : GOLD, 0, 11, Z); return; }
  k.cyl(0.9, 1.5, 0.9, LIME_D, 0, 0, 0, { seg: 6 }); k.ball(0.65, GOLD, 0, 16.8, 0, { seg: 5 });
  plate(k, [[-1.75, 16], [0, 16], [0, 7.6], [-1.75, 5.6]], 0.3, 0xffffff, Z, { tint: true });
  plate(k, [[0, 16], [1.75, 16], [1.75, 5.6], [0, 7.6]], 0.3, v === 2 ? WHITE : 0xe2e2e2, Z, { tint: v !== 2 });
  if (v === 0) { k.box(2.1, 2.1, 0.3, GOLD, 0, 10.8, Z + 0.15, { rz: PI / 4 }); k.box(3.5, 0.5, 0.45, GOLD, 0, 14.6, Z); }
  if (v === 1) { k.box(0.8, 6.4, 0.3, WHITE, 0, 8.6, Z + 0.15); k.box(3.5, 0.8, 0.32, WHITE, 0, 11.6, Z + 0.15); }
  if (v === 2) { k.cyl(0.95, 0.95, 0.3, GOLD, 0, 11.8, Z + 0.15, { rx: HALF, seg: 8 }); k.box(3.5, 0.5, 0.45, GOLD, 0, 14.6, Z); }
}), { tints: HERALD });

registerItem('mdbarrel', { r: 2.4, h: 5.4, label: 'Barrel' }, [
  k => barrel(k, WOOD_L), k => { barrel(k, WATER); }, k => { barrel(k, 0); if (k.lite) { k.cyl(1, 1.6, 0.7, RED, 0, 5.1, 0, { seg: 4 }); return; }
    for (const [x, z, c] of [[-0.8, 0.5, RED], [0.8, 0.6, 0x9ec53c], [0, -0.8, RED]]) k.ball(0.85, c, x, 4.5, z, { seg: 4, sy: 0.8 }); },
], { clutter: true });
function barrel(k, top) {
  const L = k.lite;
  if (L) { k.cyl(1.9, 2, 5.2, WOOD, 0, 0, 0, { seg: 6, topColor: top || WOOD_D }); k.cyl(2.25, 2.25, 0.7, IRON, 0, 2.1, 0, { seg: 5 }); return; }
  k.lathe([[1.75, 0], [2.35, 1.8], [2.35, 3.3], [1.75, 5.2]], WOOD, 0, 0, 0, { seg: 8 });
  k.cyl(2.25, 2.1, 0.6, IRON, 0, 0.5, 0, { seg: 8, ry: PI / 8 }); k.cyl(2.1, 2.3, 0.6, IRON, 0, 4, 0, { seg: 8, ry: PI / 8 }); if (top) k.cyl(1.5, 1.5, 0.2, top, 0, 5.1, 0, { seg: 7 });
}

registerItem('mdtorch', { r: 1.6, h: 11, label: 'Torch' }, [k => {
  const L = k.lite;
  k.box(0.8, 7.4, 0.8, WOOD_D, 0, 0, 0);
  if (!L) { k.cyl(0.9, 1.4, 0.9, LIME_D, 0, 0, 0, { seg: 6 }); k.cyl(0.7, 0.7, 0.5, GOLD, 0, 5.9, 0, { seg: 6 }); }
  k.cyl(1.5, 0.7, 1.6, IRON, 0, 6.8, 0, { seg: L ? 5 : 7, topColor: GLOW });
  flame(k, 0, 8, 0, 1);
}]);

registerItem('mdstump', { r: 2.5, h: 3, label: 'Tree stump' }, [k => {
  const L = k.lite;
  k.cyl(1.75, 2.1, 2.2, TRUNK, 0, 0, 0, { seg: L ? 6 : 9, topColor: 0xdfb273 });
  if (L) { k.cyl(0.3, 0.9, 0.8, RED, 1.2, 1.6, 1.2, { seg: 4 }); return; }
  k.cyl(1.15, 1.15, 0.15, 0xb0763c, 0, 2.15, 0, { seg: 8 }); k.cyl(0.7, 0.7, 0.15, 0xdfb273, 0, 2.23, 0, { seg: 6 });
  for (const t of [-0.5, 2.4, 4.4]) k.box(0.9, 0.9, 1.3, TRUNK, Math.sin(t) * 1.7, 0, Math.cos(t) * 1.7, { ry: t, taper: 0.5 });
  k.box(0.5, 2, 0.5, WHITE, 1.25, 0.2, 1.3); k.cyl(0.25, 0.95, 0.85, RED, 1.25, 2, 1.3, { seg: 7 });
}], { clutter: true });

registerItem('mdshieldrack', { r: 3.6, h: 7, label: 'Shield rack' }, [k => {
  const L = k.lite;
  if (L) k.box(6.4, 6, 0.6, WOOD_D, 0, 0, -0.3);
  else {
    k.box(6.8, 0.6, 0.6, WOOD, 0, 5.4, -0.4); k.box(6.8, 0.6, 0.6, WOOD, 0, 1.2, 0.3);
    for (const x of [-3, 3]) k.box(0.7, 6.6, 0.7, WOOD_D, x, 0, -0.3, { rx: -0.1 });
  }
  [[-2.15, 3.3, RED, GOLD], [2.15, 3.3, BLUE, WHITE], [0, 4.7, GOLD, RED]].forEach(([x, y, c, m], i) => {
    shield(k, x, y, 0.9 + (i === 2 ? 0.5 : 0), i === 2 ? 1.5 : 1.25, c, 0, -0.25);
    if (!L) k.box(0.55, i ? 2.3 : 2.7, 0.3, m, x, y - 1.2, 1.35 + (i === 2 ? 0.55 : 0), { rx: -0.25, rz: i ? 0 : 0.7 });
  });
}]);

registerItem('mdtarget', { r: 3.2, h: 8, label: 'Archery target' }, [k => {
  const L = k.lite, rx = HALF - 0.3;
  if (L) k.box(3.4, 5, 0.6, WOOD_D, 0, 0, 0.2);
  else { for (const x of [-1.8, 1.8]) k.box(0.6, 7.2, 0.6, WOOD_D, x, 0.02, 0.2, { rx: -0.25 }); k.box(0.6, 6.4, 0.6, WOOD_D, 0, 0, -1.7, { rx: 0.25 }); }
  k.cyl(3.05, 3.05, 1, STRAW, 0, 4.2, 0.2, { rx, seg: L ? 6 : 11 });
  const ring = (r, c, i) => k.cyl(r, r, 0.2, c, 0, 4.6 + i * 0.05, 0.8 + i * 0.14, { rx, seg: L ? 5 : 8 });
  if (L) { ring(2, RED, 0); return; }
  ring(2.5, WHITE, 0); ring(1.75, RED, 1); ring(0.85, GOLD, 2);
  for (const [x, y, c] of [[0.3, 5.1, BLUE], [-1.2, 5.9, RED]]) k.box(0.32, 0.32, 2, c, x, y, 1.9, { rx: 0.35 });
}]);

registerItem('mdscarecrow', { r: 3, h: 11, label: 'Scarecrow' }, [k => {
  const L = k.lite, blue = 0x3f78b5;
  k.box(0.6, 4, 0.6, WOOD_D, 0, 0, 0); k.box(2.9, 3.8, 1.9, blue, 0, 3.3, 0, { taper: 0.85 }); k.box(4.6, 1.3, 1.3, blue, 0, 5.6, 0);
  if (L) { k.box(2.2, 2.4, 2.2, 0xe3c48b, 0, 6.7, 0); k.cyl(2.2, 2.3, 0.4, THATCH_D, 0, 8.8, 0, { seg: 4 }); k.hip(2.6, 1.8, 2.6, THATCH, 0, 9.1, 0); return; }
  k.ball(1.4, 0xe3c48b, 0, 6.7, 0, { seg: 7 }); k.cyl(2.2, 2.3, 0.4, THATCH_D, 0, 8.7, 0, { seg: 8 }); k.cyl(0.4, 1.4, 1.9, THATCH, 0, 9.05, 0, { seg: 7 });
  for (const x of [-2.45, 2.45]) k.box(0.9, 1.3, 1, STRAW, x, 5.3, 0); k.box(2.6, 1, 1.7, STRAW, 0, 2.5, 0, { taper: 1.1 });
  k.box(1.1, 1.1, 0.25, RED, 0.6, 4.3, 0.9, { rz: 0.15 });
  k.box(1.2, 0.8, 0.7, BLACK, -2, 6.9, 0.1); k.box(0.5, 0.3, 0.35, GOLD, -2.7, 7.2, 0.1);   // crow
}]);

// ---- Radius 5 to 10 -----------------------------------------------------------------------
registerItem('mdanvil', { r: 5, h: 6, label: 'Anvil' }, [k => {
  const L = k.lite;
  k.cyl(2.6, 2.9, 2.3, TRUNK, 0, 0, 0, { seg: L ? 6 : 9, topColor: 0xd9a865 }); if (!L) k.cyl(2.85, 2.95, 0.5, IRON, 0, 1.2, 0, { seg: 9 });
  k.box(4, 0.8, 2.6, IRON, 0, 2.3, 0); k.box(2.2, 1, 1.7, IRON, 0, 3, 0); k.box(6, 1.6, 2.5, 0x566072, -0.5, 3.9, 0, { bevel: 0.25, topColor: 0x8f9bab });
  k.cyl(0.2, 1.05, 2.9, 0x566072, 3.45, 3.2, 0, { rz: -HALF, seg: L ? 4 : 6 });                        // horn
  k.box(2, 0.35, 0.6, FIRE, -1.2, 5.45, 0.5); k.box(2, 0.35, 0.6, FIRE, -1.2, 5.45, -0.6); k.box(0.6, 0.35, 1.7, GLOW, -2.2, 5.45, 0);   // hot horseshoe
  if (L) return;
  k.box(1.9, 0.9, 1.1, GREY, 1.1, 5.4, 0.2, { ry: 0.5 }); k.box(0.45, 0.45, 2.6, WOOD_L, 0.6, 5.6, 1.5, { ry: 0.5 });    // hammer
  k.cyl(1.4, 1.1, 2, WOOD, -2.7, 0, 2.4, { seg: 7, topColor: WATER }); k.cyl(1.38, 1.3, 0.35, IRON, -2.7, 1.2, 2.4, { seg: 7 });
}]);

registerItem('mdfence', { r: 7, h: 5, label: 'Fence' }, [
  k => { const L = k.lite;                                                     // rails
    for (const x of L ? [-6, 6] : [-6, -2, 2, 6]) { k.box(1, 4.8, 1, WOOD_D, x, 0, 0); if (!L) k.hip(1.1, 0.5, 1.1, WOOD_L, x, 4.8, 0); }
    for (const y of [1.3, 3.1]) k.box(13.6, 0.9, 0.7, WOOD_L, 0, y, 0.3, { rz: y > 2 ? 0.02 : -0.02 });
    if (!L) bar(k, -5.4, 1.2, -2.4, 4, 0.7, 0.6, 0.4, WOOD); },
  k => { const L = k.lite;                                                     // woven hurdle
    k.box(13.2, 3.6, 0.7, WOOD, 0, 0.3, 0);
    for (const y of L ? [2.6] : [0.7, 1.9, 3.1]) k.box(13.6, 0.55, 1.1, WOOD_L, 0, y, 0);
    for (const x of L ? [0] : [-6.1, -3.05, 0, 3.05, 6.1]) k.cyl(0.35, 0.5, 4.9, WOOD_D, x, 0, 0.1, { seg: 5 });
    if (!L) k.ball(1, LEAF, 4.6, 0, 0.9, { seg: 5 }); },
]);

registerItem('mdwell', { r: 5.8, h: 13, label: 'Well' }, [[TERRA, TERRA_D], [SLATE, SLATE_D]].map(([a, b]) => k => {
  const L = k.lite, seg = L ? 6 : 10;
  k.cyl(5.5, 5.7, 0.6, LIME_D, 0, 0, 0, { seg }); k.cyl(4.1, 4.3, 3.4, LIME, 0, 0.5, 0, { seg, topColor: WATER });
  for (const x of [-3.6, 3.6]) k.box(0.9, 8.4, 0.9, BEAM, x, 0.6, 0);
  k.gable(8.2, 3.5, 5.8, a, 0, 9, 0, { over: 0.4, endColor: WOOD_L }); tiles(k, 8.2, 3.5, 5.8, 0.4, 0, 9, 0, b, 2);
  if (L) return;
  k.cyl(4.5, 4.5, 0.8, LIME_L, 0, 3.4, 0, { seg }); k.cyl(3.3, 3.3, 0.2, WATER, 0, 4.12, 0, { seg: 8 });
  k.cyl(0.5, 0.5, 8, WOOD_L, 0, 3.4, 0, { rz: HALF, seg: 5 });
  k.cyl(0.85, 0.65, 1.5, WOOD, 0.8, 4.6, 1.6, { seg: 6, topColor: WATER_L }); k.box(0.25, 2, 0.25, STRAW, 0.8, 6, 1.2, { rx: -0.3 });
}));

/** Tied sheaf of corn. */
function sheaf(k, x, z, s, ry) {
  const q = k.lite ? 4 : 7;
  k.cyl(0.6 * s, 1.75 * s, 2.7 * s, THATCH, x, 0, z, { seg: q }); k.cyl(1.35 * s, 0.5 * s, 1.5 * s, STRAW, x, 2.6 * s, z, { seg: q, ry });
  k.cyl(0, 1.45 * s, 1.3 * s, 0xf6dd8a, x, 4 * s, z, { seg: q, ry });
  if (!k.lite) k.cyl(0.85 * s, 0.85 * s, 0.5 * s, RED, x, 2.4 * s, z, { seg: 6 });
}
registerItem('mdhay', { r: 5.6, h: 7, label: 'Haystack' }, [
  k => { const L = k.lite;                                                     // dome of hay with a fork in it
    k.lathe([[5.2, 0], [5.4, 1], [4.7, 3.1], [3, 5], [0.3, 6.4]], THATCH, 0, 0, 0, { seg: L ? 7 : 11 });
    if (L) { k.cyl(1.2, 3.2, 1.7, STRAW, 0, 4.9, 0, { seg: 6 }); return; }
    k.cyl(4.9, 5.35, 0.7, STRAW, 0, 2, 0, { seg: 11 }); k.cyl(3.4, 4.2, 0.7, STRAW, 0, 3.9, 0, { seg: 10 }); k.cyl(0.2, 1.7, 1.2, STRAW, 0, 5.6, 0, { seg: 7 });
    k.box(0.4, 6, 0.4, WOOD_D, 2.9, 1.4, 2.9, { rx: 0.45, rz: -0.3 }); k.ball(0.9, THATCH_D, -3.8, 0, 3, { seg: 5 }); },
  k => { sheaf(k, -2.7, 0.9, 1.3, 0); sheaf(k, 2.6, 1.3, 1.25, 0.5); sheaf(k, 0, -2.3, 1.36, 0.2);
    if (!k.lite) { k.box(0.8, 0.5, 2.6, STRAW, 0.2, 0, 3.6, { ry: 0.9 }); k.box(0.7, 0.5, 2, THATCH, -1, 0, 4, { ry: -0.5 }); } },
]);

function donkey(k, x) {
  const c = 0x9a8f86, b = (w, h, d, col, X, y, z, o) => k.box(w, h, d, col, x + X, y, z, o);
  if (k.lite) b(3.4, 2.4, 1.5, 0x6f6660, -0.2, 0, 0); else for (const X of [-1.6, 1.1]) for (const s of [-1, 1]) b(0.8, 2.6, 0.8, 0x6f6660, X, 0, s * 0.65, { rz: s * 0.15 });
  b(4.4, 2.1, 2.1, c, -0.3, 2.2, 0, { bevel: 0.5 }); b(1.3, 2.4, 1.2, c, 2, 3.2, 0, { rz: -0.5 }); b(2.2, 1.3, 1.2, c, 3, 4.8, 0, { rz: -0.35 });
  if (k.lite) return;
  b(0.8, 1, 1.25, WHITE, 3.9, 4.4, 0, { rz: -0.35 }); for (const s of [-1, 1]) b(0.45, 1.8, 0.5, 0x6f6660, 2.3, 5.7, s * 0.45, { rz: 0.25, rx: s * 0.2 });
  b(1.7, 0.4, 2.3, RED, -0.3, 4.15, 0);
}
registerItem('mdcart', { r: 7, h: 8, label: 'Donkey cart' }, [0, 1, 2].map(v => k => {
  const L = k.lite, X = -2.9;
  donkey(k, 2.75);
  for (const z of [-1.4, 1.4]) k.box(7, 0.4, 0.4, WOOD_D, 1.3, 3, z);
  for (const z of [-2.9, 2.9]) wheel(k, X - 0.2, z, 2.1, 2);
  k.box(6.4, 0.7, 4.6, WOOD_D, X, 2.6, 0);
  if (L) k.box(6.4, 1.9, 4.6, 0xffffff, X, 3.1, 0, { tint: true, topColor: 0xffffff });
  else { for (const z of [-2.2, 2.2]) k.box(6.5, 1.9, 0.5, 0xffffff, X, 3.1, z, { tint: true }); for (const x of [-3.1, 3.1]) k.box(0.5, 1.9, 4.6, 0xffffff, X + x, 3.1, 0, { tint: true }); }
  if (v === 0) {                                                               // hay
    k.box(6.4, 2.6, 4.2, THATCH, X, 4, 0, { bevel: 1, taper: 0.8 }); if (!L) { k.box(4.4, 1.3, 3, STRAW, X - 0.3, 6.3, 0, { bevel: 0.5, taper: 0.7 }); }
  } else if (v === 1) {                                                        // cabbages and pumpkins
    if (L) { k.box(3, 2.2, 3.8, 0x6fb546, X - 1.5, 4, 0, { taper: 0.8 }); k.box(3, 2.2, 3.8, 0xee8428, X + 1.5, 4, 0, { taper: 0.8 }); return; }
    for (const [x, z, c, y] of [[-1.9, 0.8, 0x8cc955, 3.3], [-1.7, -1, 0xee8428, 3.5], [0.1, 0.9, 0xee8428, 3.4], [0.5, -0.9, 0x6fb546, 3.5], [2, 0.5, 0x8cc955, 3.3], [-0.8, 0, 0xf39a35, 4.7]])
      k.ball(1.4, c, X + x, y, z, { seg: 5, sy: 0.9 });
  } else {                                                                     // two barrels
    for (const x of [-1.6, 1.6]) { k.cyl(1.5, 1.5, 4.4, WOOD_L, X + x, 2.8, 0, { rx: HALF, seg: L ? 5 : 7 }); if (!L) k.cyl(1.65, 1.65, 1.4, IRON, X + x, 4.3, 0, { rx: HALF, seg: 7 }); }
  }
}), { tints: [0xc9633c, 0x3f8a5a, 0x3d74b8, 0xd79a35] });

registerItem('mdrock', { r: 6.5, h: 8, label: 'Boulder' }, [
  [[6.2, 8, 5.8, -1, -0.8, 0.3, GREY, MOSS], [4.8, 4.8, 4.6, 2.6, 1.2, 0.9, GREY_L, 0xc4c5c6], [2.8, 2.4, 2.8, -2.6, 3.2, 0.2, GREY_D, GREY]],
  [[5.2, 8, 5, 1.2, -0.9, 0.7, LIME_D, LIME], [4.6, 5.2, 4.4, -2.5, 0.8, 0.2, GREY, MOSS], [3, 2.8, 3, 2.7, 2.9, 1.1, LIME_D, LIME]],
].map((rocks, v) => k => {
  rocks.forEach(([w, h, d, x, z, ry, c, top]) => k.box(w, h, d, c, x, 0, z, { ry, taper: 0.66, bevel: 1.3, topColor: top }));
  if (k.lite) return;
  rocks.forEach(([w, h, d, x, z, ry, c]) => k.box(w * 0.8, h * 0.55, d * 0.8, c, x + w * 0.2, 0, z + d * 0.2, { ry: ry + 0.8, taper: 0.6, bevel: 0.6 }));
  k.ball(1.3, LEAF, -4.4, 0, -1.4 + v, { seg: 5, sy: 0.8 }); k.ball(1, LEAF_L, 1, 0, 4.9, { seg: 5, sy: 0.8 });
  for (const [x, z, c] of [[0.3, 5.5, WHITE], [1.5, 5.4, GOLD], [-5, -0.4 + v, PINK]]) k.box(0.7, 0.6, 0.7, c, x, 1.2, z, { ry: 0.6 });
}));

registerItem('mdstatue', { r: 6, h: 20, label: 'Statue' }, [k => {
  const L = k.lite, S = 0xb9bcc0, S2 = 0xd4d5d3;
  k.cyl(5.7, 5.9, 1, LIME_D, 0, 0, 0, { seg: L ? 6 : 8 }); k.box(6.2, 6.2, 5.4, LIME, 0, 1, 0, { taper: 0.9 });
  if (!L) k.box(6.6, 0.8, 5.8, LIME_L, 0, 7, 0);
  const y = 7.7;                                                               // a king with a scepter and a long cloak
  k.cyl(1.5, 2.6, 6, S, 0, y, 0, { seg: L ? 5 : 8 }); k.box(3.6, 3.2, 2.3, S2, 0, y + 4, 0, { bevel: 0.6 });
  k.ball(1.45, S2, 0, y + 7, 0.1, { seg: L ? 4 : 7 }); k.cyl(1.75, 1.45, 1.5, GOLD, 0, y + 9.2, 0, { seg: 6, topColor: 0xb07a20 });
  k.box(0.6, 9.4, 0.6, GOLD, 2.7, y, 1.2);
  if (L) return;
  k.cyl(0.9, 0.7, 0.9, RED, 0, y + 10.1, 0, { seg: 5 });
  k.ball(0.9, GOLD, 2.7, y + 9, 1.2, { seg: 5 }); k.box(0.9, 1, 3, S, 2.1, y + 5.2, 0.9); k.box(0.9, 3, 0.9, S, -2, y + 3.9, 0.5, { rz: -0.3 });
  k.box(1.8, 1.7, 1, S, 0, y + 5.8, 1.1, { taper: 0.6 }); k.box(3.3, 2.4, 0.3, GOLD, 0, 3.4, 2.65);
  for (const s of [-1, 1]) k.ball(1.2, s < 0 ? RED : GOLD, s * 3.7, 0.7, 2.9, { seg: 4, sy: 0.8 });
}, k => {                                                                      // a sitting lion
  const L = k.lite, S = 0xc79a4a, S2 = 0xa5762f;
  k.cyl(5.7, 5.9, 1, LIME_D, 0, 0, 0, { seg: L ? 6 : 8 }); k.box(6.2, 7, 6.2, LIME, 0, 1, 0, { taper: 0.9 });
  if (!L) k.box(6.6, 0.8, 6.6, LIME_L, 0, 7.8, 0);
  const y = 8.5;
  k.box(3.6, 6, 3.4, S, 0, y, -0.4, { taper: 0.75, rx: 0.12 }); k.box(4.8, 2.3, 3.6, S, 0, y, -0.9, { bevel: 0.6 });
  k.ball(2.7, S2, 0, y + 4.9, 0.3, { seg: L ? 5 : 7, sz: 0.75 }); k.ball(1.7, S, 0, y + 5.7, 1.3, { seg: L ? 4 : 7 }); k.cyl(1.5, 1.2, 1.1, GOLD, 0, y + 9.8, 0.3, { seg: 6 });
  if (L) return;
  for (const s of [-1, 1]) { k.box(1.3, 4.4, 1.5, S, s * 1.2, y, 1.9, { rx: -0.12 }); k.box(0.4, 0.45, 0.3, BLACK, s * 0.75, y + 7.7, 2.75); }
  k.box(1.5, 1.1, 0.9, CREAM, 0, y + 6.1, 2.75); k.box(0.6, 0.4, 0.3, BLACK, 0, y + 7, 3.1);
  shield(k, 0, 5, 3.15, 1.5, RED, 0, -0.05);
}]);

registerItem('mdbush', { r: 5.2, h: 7, label: 'Bush' }, [
  k => { crown(k, [[3.5, LEAF_D, -1, 0, -0.6, 0.92], [2.8, LEAF, 2, -0.1, 0.9], [2.4, LEAF, -1.9, 0, 2.3], [2.3, LEAF_L, 0.2, 2.6, 0.2, 0.9]], 7);
    if (!k.lite) for (const [x, y, z] of [[2.4, 4.6, 2], [-1.6, 3.9, 3.2], [0.2, 5.8, 1.5], [3.3, 2.9, 2.6], [-2.9, 4.8, 1.2]]) k.box(0.8, 0.8, 0.8, 0x5a4bc4, x, y, z, { ry: 0.6, rx: 0.5 }); },
  k => { crown(k, [[3.3, 0x3f8a45, 1.2, 0, -1, 0.95], [3, 0x55a24e, -1.7, 0, 0.6], [2.3, 0x55a24e, 1.7, -0.1, 2.3], [2.2, 0x86c45a, 0, 2.8, 0, 0.9]], 7);
    if (!k.lite) for (const [x, y, z, c] of [[-2, 5.4, 1.6, RED], [2.4, 3.7, 3.4, PINK], [1.9, 5.5, -0.6, RED], [-3.8, 3.6, 1.8, PINK], [0.3, 5.8, 1.5, PINK]]) k.ball(0.75, c, x, y, z, { seg: 4 }); },
], { clutter: true });

function trunk(k, rTop, rBottom, h, color) {
  if (k.lite) k.box(rBottom * 1.7, h, rBottom * 1.7, color, 0, 0, 0); else k.cyl(rTop, rBottom, h, color, 0, 0, 0, { seg: 6 });
}
registerItem('mdapple', { r: 7.5, h: 24, label: 'Apple tree' }, [[0x3f8a35, 0x5aa83c, 0x86c748, RED], [0x6b9a2c, 0x8bb838, 0xb5d452, GOLD]].map(([a, b, c, fruit], v) => k => {
  trunk(k, 1.3, 1.9, 9, TRUNK);
  crown(k, [[6, a, v ? 1 : -1, 6.6, -0.3, 0.88], [4.5, b, v ? -2.8 : 2.8, 7.8, 1.9, 0.95, true], [4.6, b, v ? 1.4 : -1.5, 12.2, 0.9], [3.7, c, v ? -0.8 : 1, 16.3, -0.4, 0.98]], 7);
  for (const [x, y, z] of [[-3.8, 11, 4.4], [3.6, 12.6, 4.8], [-2.4, 16.2, 4.4], [1.8, 18, 3], [-5.2, 13, 1.9], [0.4, 9.6, 5.5]].slice(0, k.lite ? 3 : 6))
    k.box(1.3, 1.3, 1.3, fruit, x * (v ? -1 : 1), y, z, { ry: 0.6, rx: 0.5 });
}));

registerItem('mdoak', { r: 9, h: 32, label: 'Oak tree' }, [
  [LEAF_D, LEAF, LEAF_L, TRUNK], [0x2f7a4a, 0x45995a, 0x74bd6b, 0x6b452c], [0xb9581f, 0xd97a26, 0xf0a63a, 0x74492c],
].map(([a, b, c, t], v) => k => {
  const m = v === 1 ? -1 : 1;
  trunk(k, 1.9, 3, 12, t);
  if (!k.lite) { k.box(1.2, 7, 1.2, t, 2.8 * m, 7, 1, { rz: -0.7 * m }); k.box(1.2, 6, 1.2, t, -2.6 * m, 7, 1, { rz: 0.7 * m }); }
  crown(k, [[6, a, -2.7 * m, 9.4, -1, 0.86], [5.2, b, 3.6 * m, 10.6, 0.8, 0.9], [4.4, b, -1.2 * m, 10.6, 4.2, 0.9, true], [5.6, b, -0.6 * m, 16.4, -0.6, 0.92], [4.3, c, 1.1 * m, 23, 0.4, 0.98]], 7);
}));

/** Canopy with its ridge along x: paint color with white stripes and a scalloped edge. */
function canopy(k, w, h, d, n, x, y, z) {
  const a = Math.atan2(h, d / 2), len = Math.hypot(h, d / 2), s = w / n;
  k.gable(w, h, d, 0xffffff, x, y, z, { tint: true });
  for (let i = 1; i < n; i += 2) for (const q of k.lite ? [1] : [1, -1]) k.box(s, 0.4, len + 0.1, WHITE, x - w / 2 + s * (i + 0.5), y + h / 2 - 0.2, z + q * d / 4, { rx: q * a });
  if (!k.lite) for (let i = 0; i < n; i++) k.box(s, 1.6, 0.35, i % 2 ? WHITE : 0xffffff, x - w / 2 + s * (i + 0.5), y - 1.4, z + d / 2, { tint: i % 2 === 0, taper: 0.55, rx: PI });
}
registerItem('mdstall', { r: 8.5, h: 14, label: 'Market stall' }, [0, 1, 2].map(v => k => {
  const L = k.lite, y = 3.4, Z = 3.6;
  canopy(k, 13.2, 4, 8.4, 5, 0, 9.6, -1.1);
  k.box(12.2, 9.7, 0.6, BEAM, 0, 0, -4.2);
  if (!L) for (const x of [-6, 6]) k.box(0.7, 9.8, 0.7, BEAM, x, 0, 2.2);
  k.box(11.8, 3, 4, WOOD, 0, 0, Z, { topColor: WOOD_L }); if (!L) { k.box(12.4, 0.5, 4.5, WOOD_L, 0, 2.9, Z); k.box(5, 2, 0.3, 0xffffff, 0, 0.6, 5.65, { tint: true }); }
  if (v === 0) {                                                               // bread and cheese
    if (L) { k.box(5, 1.2, 3, 0xcf8a3c, -3, y, Z); k.box(4.6, 1.2, 3, 0xf5c94a, 3, y, Z); return; }
    for (const [x, z] of [[-4.8, 4.6], [-4.6, 2.9], [-2.6, 4.5]]) k.ball(1, 0xcf8a3c, x, y - 0.3, z, { seg: 5, sx: 1.15, sz: 0.8 });
    k.cyl(1.45, 1.45, 1.2, 0xf5c94a, 0.6, y, 4, { seg: 8 }); k.cyl(1.45, 1.45, 1.2, RED, 3.9, y, 4, { seg: 8 }); k.cyl(1, 1, 1, 0xf5c94a, 3.9, y + 1.2, 4, { seg: 6 });
  } else if (v === 1) {                                                        // rolls of cloth
    [BLUE, 0xd7a02c, 0xb8385a, GREEN].forEach((c, i) => { if (!L || i % 2) k.cyl(1.15, 1.15, 3.6, c, -4.4 + i * 2.95, y - 0.7, 4, { rx: HALF + 0.12, seg: L ? 4 : 7, topColor: WHITE }); });
  } else {                                                                     // pots
    const pot = (x, z, s, c) => k.lathe([[0.7 * s, 0], [1.3 * s, 1 * s], [0.6 * s, 2 * s]], c, x, y, z, { seg: L ? 4 : 6 });
    if (L) { pot(-3.4, 4, 1.2, TERRA); pot(1.6, 4, 1.2, 0x3f8fa0); return; }
    pot(-4.5, 4.1, 1, TERRA); pot(-1.6, 3.9, 1.1, 0x3f8fa0); pot(1.4, 4.2, 0.9, GOLD); pot(4.4, 4, 1.1, TERRA);
  }
}), { tints: [RED, BLUE, 0x2f8a5c, 0xe0932a, 0x7d4f9f] });

/** Pennant on a pole. */
function pennant(k, x, y, z, h, color, s, tint) {
  const S = s || 1;
  k.cyl(0.25 * S, 0.3 * S, h, WOOD_L, x, y, z, { seg: k.lite ? 4 : 5 });
  k.prism([[0, -1.1 * S], [0, 1.1 * S], [4.2 * S, 0]], 0.4 * S, color, x + 0.2, y + h - 1.4 * S, z, { rx: HALF, tint });
}
registerItem('mdtent', { r: 9, h: 19, label: 'Tent' }, [
  k => { const L = k.lite, n = L ? 6 : 12;                                       // round pavilion
    k.cyl(7.4, 8.2, 7, WHITE, 0, 0, 0, { seg: n });
    for (const q of [0, 1]) k.cyl(0, 8.8, 7.6, q ? WHITE : 0xffffff, 0, 7.4, 0, { seg: n / 2, ry: q * PI * 2 / n, tint: !q });
    if (L) { k.box(4, 5.6, 0.6, BEAM, 0, 0, 7.5); pennant(k, 0, 14, 0, 4.6, GOLD); return; }
    k.cyl(8.9, 8.5, 1.3, 0xffffff, 0, 6.3, 0, { seg: n, tint: true }); k.cyl(8.95, 8.95, 0.4, GOLD, 0, 7.4, 0, { seg: n });
    plate(k, [[-1.8, 0], [1.8, 0], [0.1, 6.2], [-0.1, 6.2]], 0.5, BEAM, 7.9);
    for (const s of [-1, 1]) plate(k, [[s * 1.3, 0], [s * 3, 0], [s * 0.3, 6.2]], 0.6, 0xffffff, 8.1, { tint: true });
    k.ball(0.8, GOLD, 0, 14.4, 0, { seg: 5 }); pennant(k, 0, 14.6, 0, 4.3, GOLD); },
  k => { const L = k.lite;                                                     // long tent, ridge along x
    k.box(12, 5.4, 9, WHITE, 0, 0, -0.4); k.gable(12, 6.6, 9, 0xffffff, 0, 5.4, -0.4, { over: 0.9, tint: true });
    if (L) { k.box(4, 5, 0.6, BEAM, 0, 0, 4.1); pennant(k, -5.5, 11.4, -0.4, 6, GOLD); return; }
    const a = Math.atan2(6.6, 5.4), l = Math.hypot(6.6, 5.4);
    for (const x of [-4.4, 0, 4.4]) for (const s of [1, -1]) k.box(2, 0.4, l, WHITE, x, 8.65, -0.4 + s * 2.8, { rx: s * a });
    for (let i = 0; i < 7; i++) k.box(1.9, 1.5, 0.3, 0xffffff, -5.7 + i * 1.9, 4, 5.1, { rx: PI, taper: 0.5, tint: true });
    plate(k, [[-2, 0], [2, 0], [1.2, 4.6], [-1.2, 4.6]], 0.5, BEAM, 4.2); k.box(1, 4.6, 0.5, 0xffffff, -2, 0, 4.5, { tint: true, rz: -0.18 }); k.box(1, 4.6, 0.5, 0xffffff, 2, 0, 4.5, { tint: true, rz: 0.18 });
    pennant(k, -6.2, 11.6, -0.4, 6.6, GOLD); k.ball(0.7, GOLD, 6.2, 11.4, -0.4, { seg: 4 }); },
], { tints: HERALD });

// ---- Radius 10 to 20, outdoors -------------------------------------------------------------
/** Plain spoked wheel, cheaper than wheel(). */
function wheelB(k, x, z, r) {
  k.cyl(r, r, 0.9, WOOD_D, x, r - 0.45, z, { rx: HALF, ry: PI / (k.lite ? 5 : 7), seg: k.lite ? 5 : 7 });
  if (!k.lite) for (const a of [0.4, 0.4 + HALF]) k.box(r * 1.6, 0.6, 1.2, WOOD_L, x, r - 0.3, z, { rz: a });
}
registerItem('mdwagon', { r: 11, h: 12, label: 'Wagon' }, [0, 1].map(v => k => {
  const L = k.lite, X = -5.3;
  horse(k, v ? 0x6b4026 : 0xb98a5a, v ? 0x2e1d14 : 0xf0dcb0, 5.1, 0.86);
  for (const z of [-1.7, 1.7]) k.box(8, 0.5, 0.5, WOOD_D, 3.4, 4.1, z);
  for (const z of [-3, 3]) { wheelB(k, X - 3.2, z, 2.4); wheelB(k, X + 3, z, 2); }
  k.box(10, 2.6, 5, 0xffffff, X, 3.2, 0, { tint: true, taper: 1.06, topColor: WOOD_D }); if (!L) k.box(10.7, 0.5, 5.6, GOLD, X, 5.5, 0);
  // the driver
  k.box(1.8, 3, 2.6, v ? GREEN : 0x3d74b8, -0.6, 5.6, 0, { taper: 0.8 }); k.ball(1.1, 0xf0bd94, -0.5, 8.3, 0, { seg: L ? 4 : 5 }); if (!L) k.cyl(0.4, 1.7, 0.9, STRAW, -0.5, 9.9, 0, { seg: 6 });
  if (v === 0) {                                                               // canvas cover on hoops
    k.cyl(3.1, 3.1, 8, WHITE, X - 0.8, 3.5, 0, { rz: HALF, seg: L ? 6 : 9 }); if (!L) k.box(8, 2, 6, WHITE, X - 0.8, 5.6, 0);
    if (!L) for (const x of [-3.9, 2.3]) k.cyl(3.4, 3.4, 0.9, 0xcfb988, X + x, 7.05, 0, { rz: HALF, seg: 9 });
  } else {                                                                     // sacks, a chest and pumpkins
    k.box(3.2, 2.4, 4, WOOD, X + 2, 5.6, 0); k.cyl(1.25, 1.25, 4, WOOD_L, X + 2, 6, 0, { rx: HALF, seg: L ? 4 : 7 });
    k.ball(1.9, 0xdcc593, X - 3, 5.2, L ? 0 : 1, { seg: L ? 4 : 5 });
    if (!L) { k.ball(1.9, 0xcbb07a, X - 3, 5.2, -1.3, { seg: 5 }); k.ball(1.8, 0xe6d3a8, X - 2.9, 7.6, 0, { seg: 5 }); k.ball(1.3, 0xee8428, X - 0.6, 5.4, 1.3, { seg: 5 }); k.ball(1.3, 0xee8428, X - 0.6, 5.4, -1.2, { seg: 5 }); k.box(0.5, 2.5, 4.1, GOLD, X + 2, 5.6, 0); }
  }
}), { tints: [0xb8433c, 0x3f8a5a, 0x3d74b8, 0xd79a35] });

registerItem('mdcatapult', { r: 13, h: 17, label: 'Catapult' }, [k => {
  const L = k.lite;                                                            // it shoots along +x
  for (const z of [-4, 4]) k.box(23, 2, 1.8, WOOD, 0.2, 2.6, z);
  for (const x of [-9.4, 10.4]) k.box(1.8, 1.6, 9, WOOD_D, x, 2.8, 0);
  for (const z of [-5.5, 5.5]) for (const x of [-7.4, 7.8]) wheelB(k, x, z, 3.3);
  for (const z of [-4, 4]) { k.box(1.7, 9.6, 1.5, WOOD, 3.4, 4, z); if (!L) { bar(k, 9, 4.4, 3.6, 11.6, z, 1.2, 1, WOOD_L); } }
  k.cyl(1.4, 1.4, 10.6, RED, 3.2, 6.8, 0, { rx: HALF, seg: L ? 5 : 8 });         // padded stop
  bar(k, 3.2, 4.4, -6.6, 13.6, 0, 1.7, 2, WOOD_L);                             // arm with a spoon full of rock
  k.cyl(2.9, 1.6, 1.7, WOOD_D, -7.4, 12.2, 0, { rz: 0.5, seg: L ? 5 : 9 }); k.ball(2.2, GREY, -7.9, 12.8, 0, { seg: L ? 4 : 6 });
  if (L) return;
  k.cyl(1.6, 1.6, 4, STRAW, 3.2, 3.4, 0, { rx: HALF, seg: 8 });                  // twisted rope
  bar(k, -9.4, 4.2, -5, 12, 0, 0.5, 0.5, STRAW);
  for (const [x, y, z, r] of [[-10.4, 0, 3.2, 1.7], [-11, 0, -0.4, 1.7]]) k.ball(r, GREY_L, x, y, z, { seg: 5 });
}]);

registerItem('mdtrebuchet', { r: 16, h: 36, label: 'Trebuchet' }, [k => {
  const L = k.lite, px = 1, py = 21;                                           // it throws along +x
  for (const z of [-5, 5]) {
    k.box(27, 1.8, 1.8, WOOD_D, 0, 0, z);
    bar(k, -9, 0.8, px, py + 1.4, z, 1.6, 1.5, WOOD); bar(k, 11, 0.8, px, py + 1.4, z, 1.6, 1.5, WOOD);
    if (!L) { k.box(1.3, 20, 1.2, WOOD_L, px, 1, z); bar(k, -5.6, 8, 7.4, 8, z, 1.2, 1, WOOD_L); k.box(3, 2, 2, GOLD, px, py, z); }
  }
  for (const x of L ? [-12.4, 12.4] : [-12.4, -4, 6, 12.4]) k.box(1.8, 1.6, 12, WOOD_D, x, 0.1, 0);
  k.cyl(0.9, 0.9, 12, IRON, px, py - 5.4, 0, { rx: HALF, seg: L ? 4 : 7 });
  const a = 0.62, tip = [px - Math.sin(a) * 17.5, py + 0.6 + Math.cos(a) * 17.5], low = [px + Math.sin(a) * 9, py + 0.6 - Math.cos(a) * 9];
  bar(k, low[0], low[1], tip[0], tip[1], 0, 1.9, 1.9, WOOD_L);
  // counterweight
  k.box(7.4, 6.6, 6.6, RED, low[0], low[1] - 8, 0, { taper: 1.1, bevel: 0.4, topColor: GREY_D }); k.box(1, 3, 3, IRON, low[0], low[1] - 2, 0);
  if (L) { k.ball(1.9, GREY, -11.5, 1.6, 0, { seg: 4 }); return; }
  k.box(8, 1, 7.2, IRON, low[0], low[1] - 7.6, 0); k.box(8.4, 1, 7.6, IRON, low[0], low[1] - 3, 0); for (const [x, z] of [[-1.6, 1], [1.5, -1], [0.8, 1.8]]) k.ball(1.5, GREY_L, low[0] + x, low[1] - 2.6, z, { seg: 5 });
  for (const t of [0.35, 0.6, 0.85]) k.box(2.4, 1, 2.4, STRAW, px + (tip[0] - px) * t, py + 0.6 + (tip[1] - py - 0.6) * t - 0.5, 0, { rz: a });
  // sling and the next stone
  bar(k, tip[0], tip[1], -12.6, 4, 0.5, 0.35, 0.35, STRAW); bar(k, tip[0], tip[1], -9.6, 4, -0.5, 0.35, 0.35, STRAW); k.ball(2.2, GREY, -11.2, 1.7, 0, { seg: 7 });
  for (const [x, z] of [[9.6, 2], [9.8, -1.4], [-6.4, -2.4]]) k.ball(1.6, GREY_L, x, 1, z, { seg: 5 });
  pennant(k, px, py + 1.4, 5, 7.4, BLUE, 0.9); pennant(k, px, py + 1.4, -5, 7.4, BLUE, 0.9);
}]);

registerItem('mdstones', { r: 18, h: 17, label: 'Standing stones' }, [k => {
  const L = k.lite, st = (w, h, d, x, z, ry, c, rz) => k.box(w, h, d, c, x, 0, z, { ry, rz: rz || 0, taper: 0.78, bevel: 0.8, topColor: MOSS });
  k.cyl(16.8, 17.6, 0.7, 0x6fa843, 0, 0, 0); if (!L) k.cyl(11.4, 11.4, 0.2, 0x8cbf55, 0, 0.65, 0, { seg: 16 });
  const at = t => [Math.sin(t) * 13.4, Math.cos(t) * 13.4];
  for (const t of [PI - 0.42, -1.75]) {                                          // two gates: a pair with a stone across
    const [x, z] = at(t), ux = Math.cos(t), uz = -Math.sin(t);
    for (const s of [-1, 1]) st(3.8, 13, 3.2, x + ux * s * 3.5, z + uz * s * 3.5, t, GREY);
    k.box(12, 3.4, 4.2, GREY_L, x, 12.8, z, { ry: t, bevel: 0.8, topColor: MOSS });
  }
  [[1.05, 11, GREY_L], [1.75, 13, GREY], [0.3, 7, GREY_D], [-0.45, 9, GREY], [-1, 11.6, GREY_L], [2.05 + 0.25, 9, GREY_D]].forEach(([t, h, c], i) => { const [x, z] = at(t); if (L && i === 5) return; st(5, h, 3.6, x, z, t + 0.15, c, L ? 0 : i === 3 ? 0.1 : -0.05); });
  k.box(8.4, 2.2, 5, GREY_L, 0, 1.4, 0, { ry: 0.35, bevel: 0.5 }); k.box(2, 1.4, 4, GREY_D, -2.4, 0.5, 0.9, { ry: 0.35 }); k.box(2, 1.4, 4, GREY_D, 2.4, 0.5, -0.9, { ry: 0.35 });
  if (L) return;
  flame(k, 0, 3.5, 0, 0.9);
  for (const [x, z, c] of [[5, 8, WHITE], [6.4, 7, GOLD], [-5, 7, PINK], [-6, 5.6, WHITE], [8.4, 1.6, PINK], [0, 10.4, GOLD], [-9, -2, WHITE]]) k.box(0.9, 0.8, 0.9, c, x, 0.7, z, { ry: 0.6 });
  for (const [x, z] of [[9.4, 11.4], [-10.6, 10.4]]) k.ball(1.8, LEAF, x, 0.1, z, { seg: 5, sy: 0.8 });
}]);

})();
