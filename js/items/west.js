// Wild West items, part 1: people, animals, plants, rocks, street things and
// everything on wheels. Buildings and landmarks are in west-b.js.
// Sizes follow docs/superpowers/plans/2026-12-31-stage-5-four-maps.md.
// People, animals and vehicles look along +x; everything else faces +z.
(function () {
'use strict';

const PI = Math.PI, HALF = Math.PI / 2;
const ROCK = 0xc4623a, ROCK_L = 0xd98a4f, ROCK_D = 0x9c4630, SAND = 0xe3b877, SAND_D = 0xc99a5c;
const WOOD = 0xb98a5a, WOOD_L = 0xd6a870, WOOD_D = 0x8e6238, TIMBER = 0x6e4a30, BARK = 0x8a6a4c;
const SAGE = 0x7f9a5a, CACTUS = 0x4f8f4a, CACTUS_L = 0x74b05a, CACTUS_D = 0x39703c;
const TURQ = 0x2f9c95, TURQ_L = 0x58c0b4, BARN = 0xb23a2e, RED = 0xd1452f, MUSTARD = 0xe8ae3c, GOLD = 0xf4c542;
const CREAM = 0xf3e2bd, WHITE = 0xfaf1de, CANVAS = 0xf0dfba, IRON = 0x3a3d47, BLACK = 0x2a2728, STEEL = 0x9aa3ab;
const WATER = 0x46b4d6, HAY = 0xe6bb4a, HAY_D = 0xc8962f, PINK = 0xe85f86, GLOW = 0xffd66b, NAVY = 0x35507e;
const LEATHER = 0x7c4526;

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
/** Turn for a part that leans by s and then faces the compass direction t. */
function facing(t, s, roll) {
  const e = new THREE.Euler().setFromQuaternion(
    new THREE.Quaternion().setFromEuler(new THREE.Euler(s || 0, t, roll || 0, 'YXZ')));
  return { rx: e.x, ry: e.y, rz: e.z };
}
/** Wheels on both sides of a vehicle, one pair for each x: dark tyre, painted
 *  wheel, and spokes on the side the camera sees. */
function wheels(k, xs, half, r, paint, tyre) {
  for (const x of xs) {
    const w = half * 2, seg = k.lite ? 6 : 10;
    k.cyl(r, r, w, tyre || TIMBER, x, r - half, 0, { rx: HALF, ry: PI / seg, seg });
    if (k.lite) continue;
    k.cyl(r * 0.74, r * 0.74, w + 0.3, paint, x, r - half - 0.15, 0, { rx: HALF, seg: 8 });
    for (const q of [0.4, 0.4 + HALF]) k.box(r * 1.5, r * 0.22, 0.3, tyre || TIMBER, x, r * 0.89, half + 0.2, { rz: q });
  }
}

// ---- People -----------------------------------------------------------------------
// top: shirt color, or nothing for the item's paint color. hat: [brim, crown, band].
function folk(k, p) {
  const L = k.lite, paint = p.top === undefined, top = paint ? 0xffffff : p.top, t = { tint: paint };
  // Left leg and right arm go forward together (+z is the left side)
  const leg = z => ({ swing: { x: 0, y: 3.3, a: z * 0.52 } });
  if (p.dress) {                                   // the feet show from under the hem
    k.cyl(1.25, 2.5, 3.8, top, 0, 0.4, 0, { seg: L ? 5 : 8, tint: paint });
    if (!L) k.box(2.6, 0.6, 3.4, p.trim || WHITE, 0, 3.9, 0);
    for (const z of [1, -1]) k.box(1.5, 0.7, 0.9, BLACK, 1.4, 0.05, z, { swing: { x: 0, y: 3.5, a: z * 0.5 } });
  } else if (L) { for (const z of [1, -1]) k.box(1.6, 3.15, 1.3, p.pants, 0, 0.05, z * 0.75, leg(z)); }
  else for (const z of [1, -1]) k.box(1.4, 3.3, 1.4, p.pants, 0, 0.06, z * 0.8, leg(z));
  const y = p.dress ? 3.6 : 3;
  k.box(2.3, 6.6 - y, L ? 4.6 : 3.3, top, 0, y, 0, L ? { tint: paint, taper: 0.8 } : { tint: paint, bevel: 0.6 });
  if (!L) {
    for (const z of [1, -1]) k.box(1.05, 3.1, 1.05, top, 0, 3.3, z * 2.05, { tint: paint, swing: { x: 0, y: 6.2, a: -z * 0.38 } });
    k.ball(1.7, p.skin, 0.25, 6.05, 0, { seg: 6, sy: p.hat ? 0.8 : 1 });
    if (p.scarf) k.box(2.1, 0.8, 2.5, p.scarf, 0.25, 5.9, 0);
  } else k.box(2.6, 2.6, 2.6, p.skin, 0.2, 6.2, 0);
  if (p.hat) {
    const [brim, crown, band] = p.hat;
    if (L) { k.box(4.4, 0.5, 4.2, brim, 0, 8.4, 0); k.box(2.5, 1.5, 2.3, crown, 0, 8.8, 0, { taper: 0.7 }); return; }
    k.cyl(2.5, 2.3, 0.4, brim, 0, 8.3, 0, { seg: 8 });
    if (band !== undefined) k.box(2.8, 0.7, 2.5, band, 0, 8.6, 0);
    k.box(2.6, 1.9, 2.3, crown, 0, 8.6, 0, { taper: 0.72 });
  } else if (L) k.box(3, 1.5, 3, p.hair, -0.3, 8.1, 0, { taper: 0.75 });
  else k.ball(1.85, p.hair, -0.4, 6.7, 0, { seg: 6, sy: 0.9 });
}
const SHIRTS = [0xd1452f, 0x2f7fb4, 0xe8ae3c, 0x2f9c95, 0xf3e2bd, 0x7f5aa8, 0xe07a34, 0x5c9440];

registerItem('wwcowboy', { r: 3, h: 10.5, label: 'Cowboy' }, [
  k => folk(k, { skin: 0xeab184, pants: NAVY, scarf: RED, hat: [WOOD_L, 0xc8945a, BARN] }),
  k => { folk(k, { skin: 0x8a5836, pants: 0x4a4038, hat: [BLACK, 0x3a3638, GOLD] });     // rope over the arm
    if (!k.lite) k.cyl(1.2, 1.2, 0.6, HAY, 0, 3, 2.3, { rx: HALF, seg: 6, swing: { x: 0, y: 6.2, a: -0.38 } }); },
  k => { folk(k, { skin: 0xd49a6a, pants: LEATHER, hat: [WHITE, WHITE, TURQ] });        // guitar on the back
    k.box(0.8, 2.6, 2.2, 0xd98a3a, -1.55, 2.7, 0.3, { rx: 0.4 });
    if (!k.lite) k.box(0.5, 3, 0.6, TIMBER, -1.55, 4.6, 1.2, { rx: 0.4 }); },
  k => { folk(k, { skin: 0xf0bd94, pants: 0x3f6aa0, hat: [HAY, HAY, TURQ] });            // farmhand with a fork
    k.box(0.4, 7.6, 0.4, WOOD_D, 1.5, 0, 2.2);
    if (!k.lite) k.box(0.35, 1.1, 0.9, STEEL, 1.5, 7.6, 2.2, { taper: 1.3 }); },
  k => { folk(k, { skin: 0xe2a478, pants: 0x6b5a46, hat: [0x8a6a44, 0x7a5a38] });  // prospector: beard and pick
    k.box(1.1, 2, 1.9, 0xe9e4da, 1.35, 5.3, 0, { taper: 1.3 });
    if (!k.lite) { k.box(0.4, 5, 0.4, WOOD_L, -1.5, 3.2, 0.3, { rx: 0.6 }); k.box(0.45, 0.6, 2.4, STEEL, -1.5, 7, 1.2, { rx: -0.3 }); } },
], { tints: SHIRTS, clutter: true });

registerItem('wwlady', { r: 3, h: 10, label: 'Townswoman' }, [
  k => { folk(k, { dress: true, skin: 0xf0bd94, hair: WHITE });                          // bonnet, apron and basket
    if (k.lite) return;
    k.box(0.5, 2.4, 2, WHITE, 1.7, 1.2, 0, { rz: 0.28 }); k.box(1.5, 1, 1.3, WOOD_L, 0.5, 2.5, 2.05, { topColor: RED, swing: { x: 0, y: 6.2, a: -0.38 } }); },
  k => { folk(k, { dress: true, skin: 0x8a5836, hair: 0x2b1c16, trim: CREAM });          // parasol
    k.cyl(0, 2.3, 1.4, CREAM, -1.1, 7.6, -0.2, { seg: k.lite ? 4 : 8, rz: 0.75 });
    if (!k.lite) k.box(0.3, 4.2, 0.3, WOOD_D, -0.5, 4.4, 1.9, { rz: 0.5 }); },
  k => { folk(k, { dress: true, skin: 0xe0a578, trim: GOLD, hat: [CREAM, CREAM, PINK] }); // flowered hat
    if (!k.lite) k.box(0.9, 0.9, 0.9, PINK, 1, 8.7, 1.2, { ry: 0.6 }); },
  k => { folk(k, { skin: 0xd49a6a, pants: LEATHER, hat: [0xc46a3a, 0xb05a30, WHITE] });  // rancher with a long braid
    if (!k.lite) k.box(0.8, 3.2, 0.9, 0xb5622c, -1.5, 5.2, 0); },
], { tints: [0xd1452f, 0x2f9c95, 0xe8ae3c, 0x7f5aa8, 0xe0708f, 0x3f74b0], clutter: true });

// ---- Animals ----------------------------------------------------------------------
/** Horse, cow, calf: s size, legs, coat (or the item's paint), and a head that
 *  sits at head[0] along, head[1] up. */
function beast(k, p) {
  const L = k.lite, s = p.s || 1, paint = p.coat === undefined, c = paint ? 0xffffff : p.coat;
  const b = (w, h, d, col, x, y, z, o) => k.box(w * s, h * s, d * s, col === null ? c : col, x * s, y * s, z * s,
    Object.assign({ tint: paint && col === null }, o));
  const [bl, bh, bw, by] = p.body, x0 = p.x || 0, hoof = p.hoof === undefined ? null : p.hoof;
  b(bl, bh, bw, null, x0, by, 0, { bevel: L ? 0 : 0.6 * s });
  const lx = bl / 2 - 0.6, lz = bw / 2 - 0.5;
  for (const x of [x0 + lx, x0 - lx]) for (const z of [lz, -lz]) {
    const o = { swing: { x: x * s, y: by * s, a: (x > x0) === (z > 0) ? 0.45 : -0.45 } };   // diagonal legs together
    if (L) b(1, by + 0.05, 0.9, hoof, x, 0.05, z, o);
    else b(0.95, by + 0.3, 0.95, hoof, x, 0, z, o);
  }
  return b;
}

const PALE = 0xf4dfae;
function horse(k, p) {
  const L = k.lite, b = beast(k, { coat: p.coat, body: [5.6, 2.9, 2.7, 3.5], x: -0.9, hoof: p.sock });
  b(1.9, 4, 1.5, null, 2.3, 5, 0, { rz: -0.5 });
  b(3, 1.5, 1.4, null, 3.75, 7.4, 0, { rz: -0.45, bevel: L ? 0 : 0.35 });
  const mt = { rz: -0.5, tint: p.mane === undefined };
  const mane = p.mane === undefined ? 0x5a5250 : p.mane;
  b(0.9, 4, 0.8, mane, 1.25, 5.7, 0, mt);
  b(1, 3.8, 0.9, mane, -4.15, 2.4, 0, { rz: -0.28, tint: mt.tint });
  if (!L) for (const z of [-0.5, 0.5]) b(0.5, 1, 0.45, null, 2.7, 8.85, z);
  if (!L && p.blaze) b(1.9, 0.25, 0.5, WHITE, 3.95, 8.72, 0, { rz: -0.45 });
  if (p.saddle) {
    k.box(2.9, 2, 3.1, p.saddle, -1, 4.7, 0);
    k.box(2, 0.7, 2, LEATHER, -1, 6.5, 0, L ? null : { bevel: 0.3 });
    if (!L) { k.box(0.5, 0.9, 0.8, LEATHER, 0.1, 6.9, 0); k.box(0.5, 0.8, 1.7, LEATHER, -1.9, 6.9, 0); }
  }
  if (!L && p.bridle) k.box(0.4, 1.7, 1.55, p.bridle, 4.1, 7.1, 0, { rz: -0.45 });
}
const COATS = [0xa8602f, 0x6e3f26, 0xc98646, 0x8a4a2c, 0xd9b27a, 0x5a4640, 0xbcae9c];
registerItem('wwhorse', { r: 5.6, h: 10, label: 'Horse' }, [
  k => horse(k, { saddle: TURQ, bridle: BARN }),
  k => horse(k, { saddle: BARN, mane: PALE, sock: WHITE, blaze: true }),
  k => { horse(k, { coat: 0xf3e6cf, mane: 0x4a3226, bridle: TURQ });                     // painted horse, no saddle
    k.box(2, 2, 2.95, 0xa8602f, -1.9, 4.5, 0); if (!k.lite) { k.box(1.1, 1.3, 2.9, 0xa8602f, 0.9, 4, 0); k.box(1.5, 1.5, 1.6, 0xa8602f, 2.2, 5.9, 0, { rz: -0.5 }); } },
], { tints: COATS });

registerItem('wwrider', { r: 5.8, h: 15, label: 'Rider' }, [
  [{ saddle: TURQ, mane: 0x3a241a }, [WOOD_L, 0xc8945a, BARN], RED, 0xeab184, NAVY], [{ saddle: BARN, mane: PALE, sock: WHITE }, [BLACK, 0x3a3638, GOLD], TURQ, 0x8a5836, 0x5a4636],
].map(([h, hat, scarf, skin, pants]) => k => {
  const L = k.lite;
  horse(k, Object.assign({}, h, { coat: scarf === RED ? 0x8a4a2c : 0xc98646 }));
  k.box(1.5, 2.6, 3.9, pants, -0.6, 4.6, 0);
  k.box(2, 3.3, L ? 4 : 2.9, 0xffffff, -0.9, 7.1, 0, { tint: true, bevel: L ? 0 : 0.5 });
  if (!L) for (const z of [-1.7, 1.7]) k.box(2.8, 0.9, 0.9, 0xffffff, 0.3, 8.3, z, { tint: true, rz: -0.35 });
  k.box(2.2, 2.3, 2.2, skin, -0.8, 10.5, 0, L ? null : { bevel: 0.5 });
  if (!L) k.box(1.9, 0.7, 2.3, scarf, -0.8, 10.1, 0);
  k.cyl(2.3, 2.1, 0.4, hat[0], -0.9, 12.6, 0, { seg: L ? 4 : 8 });
  k.box(2.4, 1.9, 2.2, hat[1], -0.9, 13, 0, { taper: 0.72, bevel: 0.3 });
}), { tints: SHIRTS });

function longhorn(k, coat, patch, horn) {
  const L = k.lite, b = beast(k, { coat, body: [7, 3.5, 3.4, 2.9], x: -1.6, hoof: patch });
  b(2.2, 2.4, 2.2, coat, 2, 4, 0);
  b(2.6, 1.9, 1.9, coat, 3.3, 3.9, 0, { rz: -0.3, bevel: L ? 0 : 0.4 });
  b(0.9, 1.2, 1.6, 0xf0c9a8, 4.5, 3.4, 0, { rz: -0.3 });
  b(2.4, 0.35, 3.1, patch, -2.6, 6.25, 0); b(3, 1.9, 3.5, patch, -1.9, 3.4, 0);
  for (const z of [-1, 1]) {
    if (L) { k.box(0.8, 0.8, 4.4, horn, 3, 6, z * 2.7, { rx: -z * 0.35 }); continue; }
    limb(k, [3, 5.6, z * 0.6], [3, 6, z * 3.2], 0.6, 0.55, horn);
    limb(k, [3, 5.8, z * 3.1], [3.3, 8, z * 4.9], 0.56, 0.12, horn);
  }
  if (!L) b(0.5, 3, 0.5, patch, -5.3, 2.6, 0, { rz: -0.15 });
}
registerItem('wwlonghorn', { r: 6, h: 8, label: 'Longhorn' }, [
  k => longhorn(k, 0xb5622c, WHITE, CREAM),
  k => longhorn(k, 0xf1e2c8, 0x8a4a2c, 0xcbb791),
  k => longhorn(k, 0x5a3b2c, 0xd9a468, CREAM),
]);

function calf(k, coat, patch) {
  const L = k.lite, b = beast(k, { coat, body: [4, 2.1, 2.1, 1.8], x: -0.9, hoof: patch });
  b(1.3, 1.7, 1.3, coat, 1.3, 2.9, 0);
  b(2, 1.7, 1.7, coat, 2.2, 3.4, 0, { bevel: L ? 0 : 0.35 });
  if (L) return;
  b(0.6, 0.9, 1.3, 0xf2b8a2, 3.3, 3.5, 0);
  b(1.5, 1.2, 2.2, patch, -1.3, 2.7, 0);
  for (const z of [-1, 1]) k.box(0.55, 0.6, 1.4, coat, 1.7, 4.6, z * 1.1, { rx: -z * 0.35 });
  k.box(0.4, 2, 0.4, patch, -3.05, 1.9, 0, { rz: -0.25 });
}
registerItem('wwcalf', { r: 3.8, h: 5.6, label: 'Calf' }, [
  k => calf(k, 0xc06a30, WHITE), k => calf(k, WHITE, 0x4a342c), k => calf(k, 0x6a4230, 0xe2b06c)]);

function coyote(k, howl) {
  const L = k.lite, C = 0xa98d6e, D = 0x655042, B = 0xf0e0c0;
  if (howl) {                                       // sitting, nose to the sky
    k.box(2.4, 1.9, 2, C, -0.9, 0, 0, L ? null : { bevel: 0.5 });
    k.box(1.5, 3.1, 1.5, C, 0.1, 0.7, 0, { rz: -0.25 });
    k.box(1.5, 1.3, 1.5, C, 0.75, 2.8, 0, { rz: 0.5 });
    k.box(1.7, 0.75, 0.8, B, 1.6, 3.6, 0, { rz: 0.95 });
    if (L) return;
    k.box(0.5, 0.5, 0.6, BLACK, 2.05, 4.5, 0, { rz: 0.95 });
    k.box(1.9, 0.8, 0.8, D, -1.9, 0, 0.8, { ry: 0.5 });
    for (const z of [-0.5, 0.5]) { k.box(1.2, 0.4, 0.5, D, -0.15, 3.5, z, { rz: 0.5 }); k.box(0.55, 2.2, 0.55, B, 1, 0, z); }
    return;
  }
  k.box(3.2, 1.6, 1.6, C, -0.1, 1.6, 0, { bevel: 0.45 });
  k.box(1.5, 1.4, 1.5, C, 1.5, 2.7, 0, { bevel: 0.35 }); k.box(1.1, 0.7, 0.8, B, 2.35, 2.7, 0);
  k.box(1.9, 0.9, 0.9, D, -2, 1.3, 0, { rz: 0.5 });
  if (L) { k.box(2.6, 1.7, 1.3, B, -0.1, 0, 0); return; }
  k.box(2.6, 0.4, 1.1, D, -0.3, 2.95, 0); k.box(0.4, 0.4, 0.5, BLACK, 2.85, 3.1, 0);
  for (const z of [-0.45, 0.45]) k.box(0.45, 1.2, 0.5, D, 1.2, 3.8, z);
  for (const [x, z] of [[1.1, 0.5], [0.8, -0.5], [-1.4, 0.5], [-1.1, -0.5]]) k.box(0.55, 1.8, 0.55, B, x, 0, z);
}
registerItem('wwcoyote', { r: 3, h: 5, label: 'Coyote' }, [k => coyote(k), k => coyote(k, true)], { clutter: true });

function hen(k, c, wing, tail) {
  const L = k.lite;
  k.ball(1.05, c, -0.1, L ? 0 : 0.45, 0, { seg: L ? 4 : 6, sx: 1.2, sy: 0.85 });
  k.box(0.7, 1.5, 0.8, c, 0.85, 1.1, 0, { rz: -0.15 });
  k.box(0.8, 1.3, 0.8, tail, -1, 1.15, 0, { rz: 0.45, taper: 1.2 });
  if (L) { k.box(0.5, 0.5, 0.3, RED, 0.9, 2.5, 0); return; }
  k.box(0.7, 0.5, 0.25, RED, 0.9, 2.5, 0); k.box(0.5, 0.25, 0.35, MUSTARD, 1.4, 2, 0); k.box(0.25, 0.5, 0.35, RED, 1.25, 1.55, 0);
  for (const z of [-1, 1]) { k.box(1.1, 0.75, 0.3, wing, -0.2, 0.9, z * 0.95); k.box(0.3, 0.6, 0.3, MUSTARD, 0, 0, z * 0.35); }
}
registerItem('wwhen', { r: 1.7, h: 3, label: 'Hen' }, [
  k => hen(k, 0xfaf1de, 0xe6d3ae, 0xe6d3ae), k => hen(k, 0xb5622c, 0x8a4422, 0x3a2a26), k => hen(k, 0xe0a23c, 0xc07a28, 0x8a4422),
], { clutter: true });

// ---- Small things -------------------------------------------------------------------
registerItem('wwtumble', { r: 1.9, h: 3.8, label: 'Tumbleweed' }, [k => {
  const A = 0xa87a3e, B = 0xe0b868, C = 0xc4934a;
  if (k.lite) { k.ball(1.9, C, 0, 0, 0, { seg: 5 }); for (const q of [0.5, 2.2]) k.box(3.6, 0.5, 1.4, q > 1 ? A : B, 0, 1.65, 0, { rz: q, rx: 0.3 }); return; }
  k.ball(1.4, 0x8c6230, 0, 0.5, 0, { seg: 6 });
  for (let i = 0; i < 10; i++) {                    // twigs wound round and round
    const up = 1 - (i + 0.5) / 5, t = i * 2.4, q = Math.sqrt(1 - up * up) * 1.42;
    k.box(2.7 - (i % 3) * 0.3, 0.26, 0.4, [B, C, 0xf0d08a][i % 3], Math.sin(t) * q, 1.77 + up * 1.42, Math.cos(t) * q, facing(t, -Math.asin(up), i * 1.9));
  }
}], { clutter: true });

registerItem('wwbottle', { r: 1.3, h: 3.4, label: 'Bottle' }, [
  k => { const seg = k.lite ? 5 : 8;
    k.lathe([[1.05, 0], [1.15, 1.7], [0.45, 2.4], [0.5, 3]], 0x3f9a5c, 0, 0, 0, { seg });
    k.cyl(1.2, 1.15, 0.9, CREAM, 0, 0.5, 0, { seg }); if (!k.lite) k.cyl(0.34, 0.3, 0.5, WOOD, 0, 2.9, 0, { seg: 5 }); },
  k => { const seg = k.lite ? 5 : 8;                                                     // stoneware jug
    k.lathe([[1.05, 0], [1.2, 1.4], [0.5, 2.3], [0.55, 2.8]], 0xe6cfa0, 0, 0, 0, { seg });
    k.cyl(0.95, 1.22, 0.8, 0x8a4f2c, 0, 1.45, 0, { seg }); if (k.lite) return;
    k.cyl(0.36, 0.32, 0.6, WOOD_D, 0, 2.75, 0, { seg: 5 }); k.box(0.8, 0.35, 0.4, 0x8a4f2c, 0.75, 2.4, 0); k.box(0.3, 0.9, 0.4, 0x8a4f2c, 1.1, 1.7, 0); },
], { clutter: true });

registerItem('wwbucket', { r: 1.5, h: 3, label: 'Bucket' }, [k => {
  const L = k.lite, seg = L ? 6 : 9;
  k.cyl(1.42, 1.1, 2.1, WOOD_L, 0, 0, 0, { seg, topColor: WATER });
  k.cyl(1.25, 1.2, 0.35, IRON, 0, 0.35, 0, { seg }); if (L) { k.box(2.7, 0.3, 0.3, IRON, 0, 2.7, 0); return; }
  k.box(0.28, 1.1, 0.3, IRON, -1.25, 1.7, 0, { rz: -0.2 }); k.box(0.28, 1.1, 0.3, IRON, 1.25, 1.7, 0, { rz: 0.2 }); k.box(2.4, 0.3, 0.36, WOOD_D, 0, 2.7, 0);
  k.box(0.9, 0.08, 0.3, 0xbfeaf4, -0.2, 2.08, 0.5); 
}]);

registerItem('wwsack', { r: 2, h: 3.4, label: 'Flour sack' }, [RED, TURQ].map(c => k => {
  const seg = k.lite ? 5 : 7;
  k.lathe([[1.5, 0], [1.95, 0.8], [1.6, 2.1], [0.5, 2.7]], 0xe2c48c, 0, 0, 0, { seg });
  k.cyl(0.95, 0.45, 0.7, CREAM, 0, 2.65, 0, { seg: k.lite ? 4 : 6 });
  if (k.lite) { k.box(1.9, 0.7, 3.2, c, 0, 0.9, 0); return; }
  k.cyl(0.62, 0.62, 0.3, c, 0, 2.5, 0, { seg: 6 });
  k.box(1.5, 0.95, 0.3, c, 0, 0.75, 1.62, { rx: 0.05 }); k.box(0.9, 0.4, 0.3, WHITE, 0, 1, 1.75);
}));

registerItem('wwskull', { r: 1.9, h: 2.4, label: 'Cattle skull' }, [k => {
  const B = 0xfaf0d8, H = 0xd0b07a;
  k.prism([[-0.85, -1], [0.85, -1], [0.95, -0.3], [0.45, 1.6], [-0.45, 1.6], [-0.95, -0.3]], 0.8, B, 0, 0.55, 0.1, { rx: 0.5 });
  for (const s of [-1, 1]) {
    if (k.lite) { k.box(1.3, 0.5, 0.5, H, s * 1.25, 1.6, -0.7, { rz: s * 0.6 }); continue; }
    limb(k, [s * 0.7, 1.4, -0.7], [s * 1.4, 1.55, -0.7], 0.34, 0.3, H); limb(k, [s * 1.35, 1.45, -0.7], [s * 1.7, 2.4, -0.55], 0.3, 0.08, H);
    k.box(0.5, 0.3, 0.55, BLACK, s * 0.5, 1.25, -0.05, { rx: 0.5 }); k.box(0.2, 0.2, 0.4, 0x8a6a4c, s * 0.18, 0.6, 1.3, { rx: 0.5 });
  }
  k.box(2.2, 0.5, 2.5, SAND_D, 0, 0, 0.1, { taper: 0.7 });
}], { clutter: true });

const ARROW = [[-1.7, -0.65], [1, -0.65], [1.85, 0], [1, 0.65], [-1.7, 0.65]];
registerItem('wwsign', { r: 2, h: 9, label: 'Signpost' }, [
  k => { const L = k.lite;                          // three arrows, three ways
    k.box(0.8, 9, 0.8, TIMBER, 0, 0, 0, { taper: 0.85 });
    const arrow = (y, c, flip, o) => plate(k, flip ? ARROW.map(([a, b]) => [-a, b]) : ARROW, 0.4, c, flip ? 0.1 : -0.1, y, 0.5, o);
    if (L) { k.box(3.4, 1.3, 0.4, WOOD_L, 0, 6.6, 0.5); k.box(3.4, 1.3, 0.4, TURQ, 0, 4.9, 0.5); return; }
    arrow(7.9, WOOD_L, false, { ry: 0.08 }); arrow(6.4, TURQ, true, { ry: 0.05 }); arrow(4.9, MUSTARD, false, { ry: -0.09 });
    k.box(1.4, 0.9, 1.2, ROCK, 0.8, 0, 0.3, { taper: 0.6, ry: 0.4 }); },
  k => { const L = k.lite;                          // notice board: a lost hat
    for (const x of L ? [0] : [-1.5, 1.5]) k.box(0.55, 7.8, 0.55, TIMBER, x, 0, 0);
    k.box(3.5, 4, 0.5, WOOD, 0, 3.8, 0.2); k.gable(3.8, 1.1, 1.4, BARN, 0, 7.9, 0.1);
    k.box(2.5, 3.2, 0.2, CREAM, 0, 4.2, 0.5); if (L) return;
    k.box(1.9, 0.3, 0.2, TIMBER, 0, 5.5, 0.62); k.box(1, 0.8, 0.2, TIMBER, 0, 5.7, 0.62); k.box(1.7, 0.3, 0.2, RED, 0, 4.6, 0.62); },
]);

registerItem('wwlantern', { r: 1.8, h: 16, label: 'Street lantern' }, [k => {
  const L = k.lite;
  k.box(1.2, 15.2, 1.2, TIMBER, -0.7, 0, 0, { taper: 0.85 });
  k.box(2.7, 0.7, 0.8, TIMBER, 0.1, 14.2, 0);
  k.cyl(0.95, 0.75, 2.4, GLOW, 0.7, 9.9, 0, { seg: L ? 4 : 6 });
  k.cyl(0.25, 1.15, 1.3, BARN, 0.7, 12.2, 0, { seg: L ? 4 : 6 });
  if (L) return;
  k.cyl(0.9, 1, 0.5, IRON, 0.7, 9.5, 0, { seg: 6 }); k.box(0.3, 0.9, 0.3, IRON, 0.7, 13.4, 0);
  k.box(1.5, 0.9, 1.5, BARN, -0.7, 15.1, 0, { taper: 0.5 });
  k.box(1.9, 0.9, 1.9, ROCK_L, -0.6, 0, 0, { taper: 0.75 });
}]);

function barrel(k, lid, x, y, z, s, hoop) {
  const S = s || 1, seg = k.lite ? 6 : 8;
  k.lathe([[1.8 * S, 0], [2.3 * S, 1.8 * S], [2.3 * S, 3.4 * S], [1.85 * S, 5.1 * S]], 0xa8703c, x, y, z, { seg });
  const o = k.lite ? [] : lid === null ? [3.4] : [0.9, 3.7];
  for (const h of o) k.cyl(2.3 * S, 2.3 * S, 0.55 * S, hoop || IRON, x, y + h * S, z, { seg, ry: PI / seg });
  if (lid === null) return;
  if (k.lite) k.box(2.3 * S, 0.2, 2.3 * S, lid, x, y + 5.02 * S, z); else k.cyl(1.55 * S, 1.55 * S, 0.15, lid, x, y + 5.05 * S, z, { seg: 7 });
}
registerItem('wwbarrel', { r: 2.4, h: 5.4, label: 'Barrel' }, [
  k => barrel(k, WOOD_L, 0, 0, 0),
  k => barrel(k, WATER, 0, 0, 0, 1, TURQ),
  k => { barrel(k, null, 0, 0, 0);                  // apples
    if (k.lite) { k.box(2.3, 0.5, 2.3, RED, 0, 4.9, 0); return; }
    for (const [x, z] of [[-0.75, 0.6], [0.8, 0.5], [0, -0.85]]) k.ball(0.85, RED, x, 4.1, z, { seg: 5, sy: 0.85 }); },
]);

registerItem('wwcrates', { r: 3.6, h: 7, label: 'Crates' }, [
  k => { const L = k.lite;
    k.box(3.3, 3.2, 3.3, WOOD, -1.5, 0, 0.1, { ry: 0.12 }); k.box(2.7, 2.7, 2.9, WOOD_L, 1.8, 0, 0.4, { ry: -0.15 });
    k.box(3, 3, 3, WOOD_L, -0.5, 3.2, -0.1, { ry: -0.2 });
    if (L) { k.box(3.1, 0.7, 3.1, BARN, -0.5, 4.3, -0.1, { ry: -0.2 }); return; }
    k.box(3.5, 0.6, 3.5, TIMBER, -1.5, 2.65, 0.1, { ry: 0.12 }); k.box(3.5, 0.6, 3.5, TIMBER, -1.5, 0, 0.1, { ry: 0.12 });
    k.box(3.15, 0.8, 3.15, BARN, -0.5, 4.3, -0.1, { ry: -0.2 }); k.box(2.1, 0.9, 2.3, HAY, 1.8, 2.5, 0.4, { ry: -0.15, bevel: 0.4 });
    k.box(0.5, 0.5, 3.1, TIMBER, -0.5, 6, -0.1, { ry: -0.2 }); k.box(3.1, 0.5, 0.5, TIMBER, -0.5, 6.02, -0.1, { ry: -0.2 }); },
  k => { const L = k.lite;                          // pumpkins and apples
    k.box(5.8, 2.6, 3.3, WOOD, 0, 0, 0); k.box(5.2, 0.8, 2.7, RED, 0, 2.4, 0, { bevel: 0.4 });
    k.box(3.1, 2.4, 2.7, WOOD_L, -0.5, 3, -0.3, { ry: 0.18 });
    k.ball(1.45, 0xe87a24, -0.4, 4.8, -0.3, { seg: L ? 4 : 7, sy: 0.68 }); if (L) return;
    k.box(6, 0.6, 3.5, TIMBER, 0, 0.5, 0); k.box(0.4, 0.5, 0.4, CACTUS, -0.4, 6.6, -0.3); k.box(3.25, 0.5, 2.85, TURQ, -0.5, 3.8, -0.3, { ry: 0.18 }); },
]);

registerItem('wwtrough', { r: 4.4, h: 4, label: 'Water trough' }, [k => {
  const L = k.lite;
  k.box(7.4, 2.3, 3.2, WOOD_D, 0, 0.5, 0, { taper: 1.1, topColor: WOOD_L }); k.box(6.9, 0.25, 2.5, WATER, 0, 2.72, 0);
  if (L) { k.box(1, 3.6, 1, BARN, -3.4, 0, 0); return; }
  for (const x of [-2.7, 2.7]) { k.box(0.8, 2.9, 3.9, TIMBER, x, 0, 0); }
  k.box(5, 0.1, 0.3, 0xc8eef6, 0.5, 2.95, 0.5); k.box(5.6, 0.12, 2.5, WATER, 0, 2.86, 0);
  k.box(0.9, 4, 0.9, BARN, -3.6, 0, -0.6); k.box(1.7, 0.5, 0.5, BARN, -2.9, 3, -0.4, { ry: -0.5 }); k.box(0.35, 0.4, 2.4, IRON, -3.6, 3.4, 0.5, { rx: 0.2 });
}]);

// ---- Plants -----------------------------------------------------------------------
registerItem('wwpricklypear', { r: 2.5, h: 6, label: 'Prickly pear' }, [PINK, GOLD].map((c, v) => k => {
  const L = k.lite, m = v ? -1 : 1;
  const pad = (r, x, y, z, roll, col, ry) => k.ball(r, col, x * m, y, z, { seg: L ? 4 : 6, sx: 0.8, sy: 1.1, sz: 0.5, rz: -roll * m, ry: (ry || 0) * m });
  pad(1.55, 0, 0, 0, 0, CACTUS); pad(1.3, -1, 1.5, 0.15, -0.75, CACTUS_L, 0.3); pad(1.25, 0.95, 2, 0, 0.5, CACTUS_L, -0.3);
  if (L) { k.box(1.1, 0.9, 1, c, 1.3 * m, 4.5, 0); return; }
  pad(0.95, 0, 3, -0.3, -0.1, CACTUS); pad(1, 1.05, 0.4, 0.7, 0.9, CACTUS);
  [[0, 5.1, -0.3], [-1.75, 3.7, 0.15], [1.5, 4.6, 0]].forEach(([x, y, z]) => k.box(0.75, 0.8, 0.75, c, x * m, y, z, { rz: 0.3 }));
}), { clutter: true });

registerItem('wwagave', { r: 3, h: 4, label: 'Agave' }, [0x5f9c86, 0x86a24e].map((c, v) => k => {
  const L = k.lite, light = v ? 0xb5c766 : 0x8fc4a8, ring = (n, len, lean, r, y, col, off) => {
    for (let i = 0; i < n; i++) {
      const t = (i + off) / n * PI * 2, d = Math.sin(lean) * len / 2;
      k.cyl(0, r, len, col, Math.sin(t) * d, y + Math.cos(lean) * len / 2 - len / 2, Math.cos(t) * d, Object.assign(facing(t, lean), { seg: 4 }));
    }
  };
  ring(L ? 5 : 8, 3.3, 1.15, 0.72, 0.4, c, 0); ring(L ? 4 : 6, 3.4, 0.68, 0.72, 0.4, light, 0.5); ring(L ? 0 : 3, 3.7, 0.22, 0.6, 0.3, c, 0.2);
}), { clutter: true });

/** Saguaro: ribbed column with a round top; arms reach out and then up. */
function saguaro(k, h, arms, bloom) {
  const L = k.lite;
  k.lathe([[1.8, 0], [2.15, h * 0.3], [2.1, h - 2], [1.1, h]], CACTUS, 0, 0, 0, { seg: L ? 5 : 8 });
  const rib = (x, y, z, len, o) => { if (!L) k.box(0.42, len, 0.5, CACTUS_L, x, y, z, o); };
  rib(0.35, 0.4, 1.9, h - 2.2); rib(-1.35, 0.4, 1.35, h - 2.6, { ry: -0.8 });
  for (const [s, y, len, out] of arms) {
    k.box(out, 1.9, 1.9, CACTUS_D, s * (out / 2 + 0.6), y, 0);
    k.lathe(L ? [[1.2, 0], [0.9, len]] : [[1.1, 0], [1.25, len - 1], [0.5, len]], CACTUS, s * (out + 0.7), y - 0.1, 0, { seg: L ? 4 : 6 });
    rib(s * (out + 0.7), y + 0.6, 1, len - 1.8);
  }
  if (!L) for (const [x, y, z] of bloom) { k.box(0.95, 0.7, 0.95, PINK, x, y, z, { ry: 0.5 }); }
}
registerItem('wwcactus', { r: 5.2, h: 21, label: 'Cactus' }, [
  k => saguaro(k, 20.6, [[-1, 6.4, 8.2, 2.9], [1, 9.4, 6.6, 3.1]], [[0, 20.3, 0.3], [-3.6, 14.3, 0], [3.8, 15.7, 0]]),
  k => saguaro(k, 20.4, [[1, 5.4, 10.4, 3.2]], [[0.3, 20.1, 0.4], [3.9, 15.5, 0.2], [-0.7, 19.6, 0.8]]),
  k => { saguaro(k, 18.4, [[-1, 8.6, 5.6, 3], [1, 5.8, 7, 2.8]], []);                     // somebody's hat
    k.cyl(3, 2.8, 0.45, 0xd09a5a, 0, 18, 0, { seg: k.lite ? 5 : 8, rz: 0.1 }); k.box(3, 2.5, 2.7, 0xc28846, 0, 18.4, 0, { taper: 0.72, rz: 0.1 });
    if (!k.lite) k.box(3.1, 0.6, 2.8, BARN, 0, 18.4, 0, { rz: 0.1 }); },
]);

registerItem('wwdeadtree', { r: 7, h: 23, label: 'Dead tree' }, [
  k => { const L = k.lite, C = BARK, D = 0x6f5440;
    limb(k, [0, 0, 0], [0.8, 9, 0], 1.9, 1.3, C, 7); limb(k, [0.7, 8.6, 0], [-1.4, 16, 0.6], 1.25, 0.8, C, 6);
    limb(k, [0.6, 8.2, 0], [5.4, 14.6, 0.8], 1, 0.5, C); limb(k, [-1.4, 15.7, 0.6], [1, 22.6, 0], 0.75, 0.25, C);
    limb(k, [0.3, 6, 0], [-4.6, 11.6, 1.6], 0.85, 0.4, D); limb(k, [-1.3, 15, 0.5], [-5, 19.4, -0.6], 0.6, 0.2, C);
    if (L) return;
    limb(k, [5.2, 14.3, 0.8], [6, 19, 0], 0.5, 0.15, C); limb(k, [-4.5, 11.3, 1.6], [-5.8, 15.4, 2], 0.42, 0.15, D); limb(k, [3, 11.4, 0.4], [3.4, 15.8, -2.6], 0.5, 0.15, D);
    k.ball(1.3, 0x3a3230, 3.9, 12.6, 0.6, { seg: 6, sy: 1.25, sx: 0.9 }); k.ball(0.62, 0xe08a72, 3.9, 15.2, 1.1, { seg: 4 }); k.box(0.35, 0.35, 0.9, MUSTARD, 3.9, 15.5, 1.9); },
  k => { const L = k.lite, C = 0xa98a68, D = 0x80664a;
    limb(k, [0, 0.1, 0], [-0.9, 7, 0.3], 2, 1.3, C, 7); limb(k, [-1.2, 6.6, 0.4], [-4.8, 13.4, 0], 1.1, 0.6, C, 6); limb(k, [-1.1, 6.4, 0.3], [2.2, 14, 0], 1.2, 0.7, C, 6);
    limb(k, [2.1, 13.6, 0], [0.8, 22.4, 0.4], 0.7, 0.2, C); limb(k, [2, 13, 0], [5.9, 17.6, 1], 0.62, 0.2, D); limb(k, [-4.7, 13, 0], [-3.8, 19.6, -0.8], 0.55, 0.15, C);
    if (L) return;
    limb(k, [-4, 11.8, 0], [-6.5, 15.6, 1], 0.45, 0.15, D); limb(k, [0.4, 10, 0.2], [0.9, 13.6, 3], 0.5, 0.18, D);
    k.box(0.25, 3.6, 0.25, HAY, 4.6, 12.4, 0.8); k.cyl(0.9, 0.8, 1.9, GLOW, 4.6, 10.3, 0.8, { seg: 5 }); k.cyl(0.2, 1.15, 0.9, BARN, 4.6, 12.1, 0.8, { seg: 5 }); },   // somebody's lantern
]);

// ---- Rocks ------------------------------------------------------------------------
/** Chunky boulder: a sloping block with a darker band and a pale, worn top. */
function boulder(k, w, h, d, x, y, z, ry, c, band) {
  k.box(w, h, d, c, x, y, z, { ry, taper: 0.66, bevel: h * 0.14, topColor: ROCK_L });
  if (band && !k.lite) k.box(w * 0.93, h * 0.16, d * 0.93, band, x, y + h * 0.36, z, { ry, taper: 0.93 });
}
function tuft(k, x, z, s, y) {
  for (const [a, b] of k.lite ? [[0, 0]] : [[0.5, 0.3], [-0.5, -0.3]])
    k.cyl(0, 0.8 * s, 2 * s, SAGE, x + a * s, y || 0, z + b * s, { seg: 4, rz: -a * 0.5 });
}
registerItem('wwrock', { r: 6, h: 7, label: 'Boulder' }, [
  k => { boulder(k, 8, 6.9, 6.6, -0.8, 0, -0.9, 0.3, ROCK, ROCK_D); boulder(k, 4.4, 3.6, 4, 3, 0, 1.9, -0.5, ROCK_L, ROCK); boulder(k, 2.6, 2.2, 2.4, -2.6, 0, 3.3, 0.8, ROCK, 0); tuft(k, 0.8, 3.9, 0.9); },
  k => { boulder(k, 9.6, 3.9, 6.6, 0, 0, 0, -0.15, ROCK_D, ROCK); boulder(k, 6.4, 3.3, 4.8, 0.7, 3.6, -0.3, 0.35, ROCK, ROCK_D); boulder(k, 2.4, 2, 2.6, -4, 0, 2.6, 0.5, ROCK_L, 0); tuft(k, 3.6, 3.4, 1); },
  k => { boulder(k, 5.4, 6.8, 5.2, -2.3, 0, -0.6, 0.7, ROCK, ROCK_D); boulder(k, 5.4, 5.2, 5, 2.4, 0, -0.6, 0.1, ROCK_L, ROCK); boulder(k, 3.2, 2.6, 2.8, 0.6, 0, 3.2, 0.5, ROCK, 0); tuft(k, -2.2, 4, 0.9); },
]);

const roughHash = (s, i) => { const v = Math.sin(s * 127.1 + i * 311.7) * 43758.5453; return v - Math.floor(v); };
/** Rough outline of n corners for a slab of rock: reaches rx by rz at most. */
function rough(rx, rz, n, seed, jag) {
  const pts = [];
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5 * roughHash(seed, i)) / n * PI * 2, f = 1 - (jag || 0.14) * roughHash(seed + 9, i);
    pts.push([Math.sin(t) * rx * f, Math.cos(t) * rz * f]);
  }
  return pts;
}
/** Layers of rock: [half width, half depth, height, color, x, z], bottom first. */
function strata(k, all, x, z, seed, n, y0) {
  let y = y0 || 0, list = all;
  if (k.lite && n < 8) {                            // small rocks: thicker layers, fewer of them
    list = [];
    for (let i = 0; i < all.length; i += 2) { const q = all[i].slice(), u = all[i + 1]; if (u) { q[2] += u[2]; if (i) q[3] = u[3]; } list.push(q); }
  }
  list.forEach(([rx, rz, h, c, dx, dz], i) => {
    k.prism(rough(rx, rz, k.lite ? Math.min(n, 5) : n, seed + (i >> 1)), h, c, x + (dx || 0), y, z + (dz || 0), i === list.length - 1 ? { topColor: ROCK_L } : null);
    y += h;
  });
  return y;
}
registerItem('wwoutcrop', { r: 9, h: 14, label: 'Rock spires' }, [
  k => { strata(k, [[4.6, 4, 3.4, ROCK_D], [3.8, 3.4, 3, ROCK], [3.3, 2.9, 1.4, SAND], [3, 2.7, 3.6, ROCK], [3.6, 3.1, 2.4, ROCK_L]], -1.8, -2, 3, 7);
    strata(k, [[3.6, 3.2, 3, ROCK_D], [2.9, 2.6, 1.2, SAND], [2.6, 2.3, 2.6, ROCK], [3, 2.6, 1.6, ROCK_L]], 4.7, 0.6, 5, 6);
    strata(k, [[2.9, 2.6, 2.4, ROCK], [2.4, 2.2, 1.8, ROCK_L]], -4, 4, 8, 6); tuft(k, 1, 4.6, 1.2); },
  k => { strata(k, [[7.2, 5.6, 2, ROCK_D], [5.8, 4.4, 1.8, ROCK], [3.4, 2.8, 1.2, SAND], [2, 1.8, 2.6, ROCK], [2.5, 2.2, 1, ROCK_D]], 0, -1, 4, 7);   // balanced rock
    boulder(k, 9, 5.2, 7, 0.4, 8.5, -1, 0.3, ROCK, SAND); boulder(k, 3, 2.4, 2.8, 5.6, 0, 3.8, 0.4, ROCK_L, 0); tuft(k, -4.6, 4.8, 1.3); },
]);
const TIER = (s, a) => [[16 * s, 15 * s, 2.6, ROCK_D], [14.6 * s, 13.6 * s, 2.4, ROCK], [13 * s, 12 * s, 2.2, ROCK_D], [10.6 * s, 9.6 * s, 6.4, ROCK, a], [10.9 * s, 9.9 * s, 1.8, SAND, a], [10 * s, 9 * s, 6.6, ROCK_L, a],
  [10.3 * s, 9.3 * s, 1.8, ROCK_D, a], [9.3 * s, 8.4 * s, 6.4, ROCK, a]];
registerItem('wwbutte', { r: 18.5, h: 36, label: 'Butte' }, [
  k => { k.cyl(13, 18, 4.4, SAND, 0, 0, 0, { seg: 12, topColor: SAND_D });
    strata(k, TIER(0.98, 0).concat([[9.6, 8.6, 1.4, SAND], [8.9, 7.9, 4.2, ROCK]]), 0, 0, 2, 9);
    boulder(k, 5, 4.6, 4.6, 10.6, 0, 10.4, 0.5, ROCK, ROCK_D); boulder(k, 3.6, 3, 3.4, -11.4, 0, 11, 0.2, ROCK_L, 0); tuft(k, 3.4, 15, 1.7, 1.8); tuft(k, -7, 13.6, 1.4, 1.8);
    if (!k.lite) { k.box(3.4, 1, 2.4, SAGE, 3, 35.4, 2, { taper: 0.6 }); k.box(2.2, 0.9, 2, SAGE, -3.6, 35.4, -2.4, { taper: 0.6 }); } },
  k => { k.cyl(13, 18, 4, SAND, 0, 0, 0, { seg: 12, topColor: SAND_D });                 // a tall tower and its little brother
    strata(k, [[11, 11, 5, ROCK_D], [8.6, 8.4, 6, ROCK], [8.9, 8.6, 1.6, SAND], [7.8, 7.6, 7, ROCK_L], [8.1, 7.9, 1.6, ROCK_D], [7.1, 6.9, 7, ROCK], [7.4, 7.2, 1.6, SAND], [6.5, 6.3, 5.8, ROCK]], -4.4, -3.4, 6, 8);
    strata(k, [[7.6, 7.4, 4.8, ROCK_D], [5.6, 5.6, 4.6, ROCK], [5.9, 5.8, 1.4, SAND], [5, 4.9, 5.2, ROCK_L], [5.3, 5.2, 1.2, ROCK_D], [4.4, 4.4, 3.6, ROCK]], 8.4, 3.4, 11, 7);
    boulder(k, 4.4, 4, 4.2, -7, 0, 11.8, 0.4, ROCK, ROCK_D); tuft(k, 0.4, 14.4, 1.7, 1.9); },
]);

// ---- Ranch and camp things ------------------------------------------------------------
function bale(k, w, h, d, x, y, z, ry, c) {
  k.box(w, h, d, c || HAY, x, y, z, { ry, bevel: 0.35 });
  if (!k.lite) for (const s of [-1, 1]) k.box(w * 0.07, h + 0.16, d + 0.16, BARN, x + s * w * 0.26 * Math.cos(ry || 0), y - 0.05, z - s * w * 0.26 * Math.sin(ry || 0), { ry });
}
registerItem('wwhay', { r: 5.4, h: 6, label: 'Hay' }, [
  k => { bale(k, 5, 3, 3.6, -2.3, 0.05, 0.9, 0.1); bale(k, 4.6, 3, 3.4, 2.6, 0.05, 0.1, -0.2, 0xf0cc62); bale(k, 5.2, 2.9, 3.6, 0, 3.05, 0.1, 0.35);
    if (!k.lite) k.box(4, 2.8, 2.6, HAY_D, 0, 0, -2.4); },
  k => { const L = k.lite;                          // haystack and pitchfork
    k.lathe([[4.7, 0], [4.9, 1.2], [3.6, 3.4], [1.8, 4.9], [0.3, 5.5]], HAY, 0, 0, 0, { seg: L ? 6 : 9 });
    if (L) { k.cyl(3.6, 4.4, 0.7, HAY_D, 0, 2.3, 0, { seg: 6 }); return; }
    k.cyl(4.2, 4.95, 0.6, HAY_D, 0, 1.8, 0, { seg: 9, ry: 0.35 }); k.cyl(2.5, 3.1, 0.5, 0xf4d878, 0, 3.7, 0, { seg: 9, ry: 0.35 });
    limb(k, [4.6, 0.3, 2.4], [2.2, 5.9, 0.8], 0.22, 0.22, WOOD_D, 4); k.box(1.5, 0.3, 0.4, IRON, 2.9, 4, 1.3, { rz: -0.4 }); },
]);

registerItem('wwfence', { r: 7, h: 5, label: 'Ranch fence' }, [
  k => { const L = k.lite, xs = L ? [-4.6, 4.6] : [-6.2, 0, 6.2];
    for (const x of xs) k.box(1.1, 5, 1.1, TIMBER, x, 0, 0, { topColor: WOOD_L });
    k.box(13.9, 0.9, 0.6, WOOD_L, 0, 3.3, 0.5, { rz: 0.025 }); k.box(13.9, 0.9, 0.6, WOOD, 0, 1.4, 0.5, { rz: -0.03 });
    if (!L) tuft(k, 3, 1, 0.8); },
  k => { const L = k.lite, xs = L ? [-4.6, 4.6] : [-6.2, 0, 6.2];                         // a wagon wheel leans on it
    for (const x of xs) k.box(1.1, 5, 1.1, TIMBER, x, 0, 0, { topColor: WOOD_L });
    k.box(13.9, 0.9, 0.6, WOOD, 0, 3.3, 0.5, { rz: -0.025 }); k.box(13.9, 0.9, 0.6, WOOD_L, 0, 1.4, 0.5, { rz: 0.03 });
    k.cyl(2.2, 2.2, 0.5, TIMBER, -3, 1.9, 1.5, { rx: 1.25, seg: L ? 6 : 10 }); if (L) return;
    k.cyl(1.65, 1.65, 0.6, WOOD_L, -3, 1.87, 1.52, { rx: 1.25, seg: 8 }); for (const q of [0.3, 0.3 + HALF]) k.box(3.4, 0.3, 0.4, BARN, -3, 2.06, 1.76, { rx: 1.25, ry: q }); },
]);

registerItem('wwhitch', { r: 6.4, h: 5, label: 'Hitching rail' }, [
  k => { const L = k.lite;
    for (const x of [-4.7, 4.7]) { k.box(1.2, 4.6, 1.2, TIMBER, x, 0, 0); if (!L) k.box(1.5, 0.5, 1.5, BARN, x, 4.5, 0); }
    k.cyl(0.55, 0.55, 12.6, WOOD_L, 0, 3.5 - 6.3, 0, { rz: HALF, seg: 6 });
    k.box(2.9, 1.5, 2.3, LEATHER, 0.2, 3.3, 0, { taper: 0.6 }); if (L) return;               // a saddle over the rail
    k.box(0.6, 1.1, 1.1, LEATHER, 1.4, 3.9, 0); k.box(0.6, 1, 1.8, LEATHER, -1, 3.9, 0); k.box(3.3, 0.4, 2.7, TURQ, 0.2, 3.1, 0); k.box(0.7, 1.9, 0.3, 0x5a3220, 0.3, 1.6, 1.25);
    k.box(0.3, 2.4, 0.3, HAY, -3.2, 1.5, 0.6); k.box(0.3, 2, 0.3, HAY, -2.9, 1.8, -0.6); },
  k => { const L = k.lite;                          // ropes and a feed bag
    for (const x of L ? [-4.7, 4.7] : [-5, 0, 5]) k.box(1.2, 4.9, 1.2, TIMBER, x, 0, 0, { topColor: WOOD_L });
    k.cyl(0.55, 0.55, 12.6, WOOD, 0, 3.4 - 6.3, 0, { rz: HALF, seg: 6 }); k.box(1.6, 2, 1.5, CREAM, 2.5, 1.6, 0.3, { taper: 0.8 }); if (L) return;
    k.box(1.7, 0.5, 1.6, BARN, 2.5, 2.2, 0.3); k.cyl(1, 1, 0.5, HAY, -2.4, 2.2, 0.7, { rx: HALF, seg: 7 }); k.cyl(0.5, 0.5, 0.6, TIMBER, -2.4, 2.2, 0.72, { rx: HALF, seg: 5 }); },
]);

registerItem('wwcampfire', { r: 5, h: 5, label: 'Campfire' }, [k => {
  const L = k.lite, n = L ? 4 : 8;
  for (let i = 0; i < n; i++) { const t = i / n * PI * 2; k.box(1.4, 1, 1.2, i % 2 ? 0x8f8478 : 0xb0a494, Math.sin(t) * 2.2, 0, Math.cos(t) * 2.2, { ry: t + 0.2, taper: 0.7 }); }
  if (!L) k.cyl(1.9, 1.9, 0.3, 0x4a3a34, 0, 0, 0, { seg: 7 });
  k.cyl(0, 1.5, 4.4, 0xf07a1e, 0, 0.5, 0, { seg: 5 }); k.cyl(0, 0.95, 2.8, 0xffcf3a, 0.1, 0.9, 0.75, { seg: 5 });
  k.box(1.2, 1.1, 4.8, WOOD_D, -3.7, 0, 0.3); if (L) return;
  k.cyl(0, 0.9, 3, 0xe2502a, -0.9, 0.5, -0.3, { seg: 4 });
  k.cyl(0.45, 0.45, 3.9, TIMBER, 0, -1.2, 0, { rz: HALF, ry: 0, seg: 5 }); k.cyl(0.45, 0.45, 3.9, TIMBER, 0, -0.9, 0, { rx: HALF, seg: 5 });
  k.box(4.6, 1.1, 1.2, WOOD_D, 0.6, 0, -3.7, { ry: -0.1 });
  k.cyl(0.55, 0.75, 1.3, 0x3f74b0, 2.4, 0.9, 1, { seg: 6 }); k.box(1.8, 0.5, 3, BARN, 2.2, 0, 2.9, { ry: 1.1 }); k.box(1.85, 0.52, 0.7, CREAM, 2.2, 0, 2.9, { ry: 1.1 });
}]);

registerItem('wwtent', { r: 11.5, h: 14, label: 'Canvas tent' }, [
  [CANVAS, 0xdcc592, RED], [0x9db070, 0x86995c, MUSTARD], [0xe8a05a, 0xd2853f, TURQ],
].map(([c, c2, accent]) => k => {
  const L = k.lite, W = 13.6, D = 13, z = -1.8;
  k.box(W + 0.4, 0.5, D + 2, WOOD, 0, 0, z + 0.9);
  k.box(W - 1, 4, D - 0.6, c2, 0, 0.4, z);
  k.gable(D, 8.2, W - 1, c, 0, 4.2, z, { ry: HALF, over: 1, endColor: c2 });
  const zf = z + D / 2;                             // open flaps, dark inside
  plate(k, [[-3.4, -4.4], [3.4, -4.4], [0, 5.6]], 0.3, 0x5a4232, 0, 5, zf + 1.1);
  for (const s of [-1, 1]) k.box(2, 8, 0.4, c, s * 3.2, 0.5, zf + 1.5, { rz: s * 0.27, ry: s * 0.4 });
  k.cyl(0.45, 0.45, 13.6, TIMBER, 0, 0, zf + 1.3, { seg: 5 });
  k.box(3.4, 2, 0.3, accent, 1.9, 11.6, zf + 1.3);
  k.box(4.4, 1.1, 2.4, accent, -5.6, 0, 7, { ry: 0.5 });             // bedroll
  if (L) return;
  for (const s of [-1, 1]) for (const q of [-4.5, 0, 4.5]) { limb(k, [s * 7, 4.3, z + q], [s * 8.9, 0.1, z + q], 0.16, 0.16, HAY, 3); k.box(0.5, 1, 0.5, TIMBER, s * 8.9, 0, z + q); }
  for (const t of [0.3, 0.66]) for (const s of [-1, 1])                              // stitched bands along the roof
    k.box(0.9, 0.35, D + 2.2, accent, s * 7.3 * (1 - t) + s * 0.15, 4.2 + 8.2 * t, z, { rz: -s * 0.85 });
  k.box(3, 2.6, 2.8, WOOD_L, 5.4, 0, 6.9, { ry: -0.3 }); k.box(3.2, 0.5, 3, TIMBER, 5.4, 2.3, 6.9, { ry: -0.3 });
  k.cyl(0.8, 0.7, 1.5, GLOW, 5.4, 2.8, 6.9, { seg: 6 }); k.cyl(0.1, 1, 0.8, IRON, 5.4, 4.2, 6.9, { seg: 6 });
}));

registerItem('wwtipi', { r: 11, h: 25, label: 'Tipi' }, [
  [BARN, MUSTARD], [TURQ, BARN], [0xc4623a, NAVY],
].map(([a, b]) => k => {
  const L = k.lite, R = 9.4, H = 21, at = y => R * (1 - y / H) + 0.7 * y / H, seg = L ? 8 : 12;
  const band = (y, h, c) => k.cyl(at(y + h) + 0.12, at(y) + 0.12, h, c, 0, y, 0, { seg });
  k.cyl(0.7, R, H, CANVAS, 0, 0, 0, { seg });
  band(0, 2.2, a); band(15, 4, a); if (!L) { band(2.2, 0.7, b); band(14, 0.6, b); }
  for (let i = 0; i < (L ? 3 : 5); i++) {             // poles cross and fan out at the top
    const t = (i + 0.3) / (L ? 3 : 5) * PI * 2;
    limb(k, [-Math.sin(t) * 0.6, 19.5, -Math.cos(t) * 0.6], [Math.sin(t) * 2.3, 25, Math.cos(t) * 2.3], 0.34, 0.26, TIMBER, 4);
  }
  const slope = Math.atan2(R - 0.7, H), on = (t, y, out) => [Math.sin(t) * (at(y) + out), y, Math.cos(t) * (at(y) + out)];
  const face = (t, y, w, h, c, out, roll) => { const p = on(t, y, out); k.box(w, h, 0.4, c, p[0], p[1] - h / 2, p[2], facing(t, -slope, roll)); };
  face(0, 3.9, 4.4, 7.6, TIMBER, 0.15); face(-0.33, 4.2, 1.7, 8, b, 0.45, 0.22);      // doorway and its flap
  k.box(6.4, 0.3, 3.4, a, 0, 0, 10 - 1.2); if (L) return;
  k.box(0.9, 0.34, 3.45, CREAM, -1.6, 0, 8.8); k.box(0.9, 0.34, 3.45, CREAM, 1.6, 0, 8.8);
  for (const i of [1, 2, 8, 9]) { const t = i / 10 * PI * 2; face(t, 6.2, 2.5, 2.5, i % 2 ? a : b, 0.1, PI / 4); }   // painted diamonds
  face(0, 11.6, 2.1, 2.1, b, 0.1, PI / 4);
  for (const s of [-1, 1]) face(s * 0.5, 18.4, 1.5, 4, CANVAS, 0.5, s * -0.25);      // smoke flaps
  for (const s of [-1, 1]) { const p = [s * 8.4, 0, 5.6]; k.cyl(1.2, 0.9, 1.6, s < 0 ? 0xc9743c : WOOD_L, p[0], 0, p[2], { seg: 6, topColor: TIMBER }); }
}));

registerItem('wwwindpump', { r: 7.8, h: 40, label: 'Windpump' }, [k => {
  const L = k.lite, cy = 33.2, top = 31.6;
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    if (L) { limb(k, [a * 4.2, 0, b * 4.2], [a * 0.6, top, b * 0.6], 0.6, 0.5, WOOD_D, 3); continue; }
    limb(k, [a * 4.6, 0, b * 4.6], [a * 0.7, top, b * 0.7], 0.62, 0.5, WOOD_D, 4);
  }
  const ring = (y, t) => { const q = 4.6 - 3.9 * y / top; for (const s of [-1, 1]) k.box(q * 2 + 0.6, t, t, WOOD_L, 0, y, s * q); };
  if (!L) { ring(8, 0.8); ring(17, 0.7); } 
  const n = L ? 4 : 8;
  for (let i = 0; i < n; i++) { const t = i / n * PI * 2;      // the big wheel, tipped up a little
    k.box(L ? 2.6 : 2.3, 5.2, 0.35, i % 2 ? WHITE : RED, Math.sin(t) * 3.9, cy + Math.cos(t) * 3.9 - 2.6, 1.9 - Math.cos(t) * 0.9, { rz: -t, rx: -0.22, taper: 2 }); }
  k.ball(1.2, IRON, 0, cy - 1.2, 1.9, { seg: 4 });
  k.box(0.8, 0.8, 5, WOOD_D, 0, cy - 0.4, -1.6); k.box(0.6, 4.8, 3.8, TURQ, 0, cy - 2.3, -5.5);
  if (L) return;
  k.cyl(2.3, 2.3, 2.2, WOOD_D, 3.8, 0, 3.8, { seg: 6, topColor: WATER });
}]);

// ---- On rails --------------------------------------------------------------------------
registerItem('wwminecart', { r: 6.2, h: 7, label: 'Mine cart' }, [[GOLD, 0xffe07a, ROCK_D], [TURQ, 0x7ad6c8, ROCK]].map(([a, b, c]) => k => {
  const L = k.lite;
  k.box(9, 1, 5.4, TIMBER, 0, 1.3, 0); wheels(k, [-2.9, 2.9], 3, 1.3, STEEL, IRON);
  k.box(8.6, 3.2, 5.6, WOOD, 0, 2.2, 0, { taper: 1.2, topColor: 0x4a3a34 });
  if (L) { k.box(8.2, 1.7, 5, a, 0, 5, 0, { taper: 0.5 }); return; }
  k.box(10.5, 0.7, 6.9, IRON, 0, 4.8, 0, { topColor: 0x4a3a34 });
  for (const x of [-2.6, 2.6]) k.box(0.8, 3.3, 6.7, IRON, x, 2.1, 0);
  for (const s of [-1, 1]) k.box(1.3, 0.8, 0.8, IRON, s * 5.1, 1.4, 0);
  k.box(9.2, 1, 5.8, c, 0, 5.3, 0, { taper: 0.72 });
  [[-2.4, 0.9, 1.5, a, 5.1], [0.1, -1.1, 1.6, b, 5.2], [2.2, 0.8, 1.6, a, 5], [0.2, 1.7, 1.2, a, 4.9], [3.6, -1.5, 1.1, b, 4.8]].forEach(([x, z, s, col, y], i) =>
    k.box(s * 1.5, s * 1.1, s * 1.4, col, x, y, z, { ry: i * 0.7, rx: 0.2, taper: 0.7 }));
}));

registerItem('wwhandcar', { r: 7.2, h: 8, label: 'Handcar' }, [k => {
  const L = k.lite;
  k.box(12.4, 1.1, 6.4, WOOD_L, 0, 2.2, 0); wheels(k, [-4, 4], 3.1, 1.5, RED, IRON);
  k.box(12.7, 0.9, 1, BARN, 0, 2, 3.1); k.box(1.5, 4.4, 1.5, TIMBER, 0, 3.2, 0, { taper: 0.6 });
  k.box(8.4, 0.8, 0.9, IRON, 0, 6.6, 0, { rz: 0.14 }); if (L) { k.box(0.8, 0.8, 5, RED, -4, 6, 0); k.box(0.8, 0.8, 5, RED, 4, 7.1, 0); return; }
  k.cyl(0.42, 0.42, 5.2, RED, -4, 3.9, 0, { rx: HALF, seg: 5 }); k.cyl(0.42, 0.42, 5.2, RED, 4, 5, 0, { rx: HALF, seg: 5 });
  k.box(12.7, 0.9, 1, BARN, 0, 2, -3.1);
  for (const x of [-2.6, 2.6]) k.box(0.25, 0.1, 5.2, WOOD_D, x, 3.3, 0);
  for (const s of [-1, 1]) k.box(0.7, 3.8, 0.7, TIMBER, s * 1.5, 3, 0, { rz: s * 0.5 });
  k.cyl(0.8, 0.7, 1.4, GLOW, 5.1, 3.3, 2, { seg: 6 }); k.cyl(0.1, 1, 0.8, IRON, 5.1, 4.6, 2, { seg: 6 }); k.box(2.6, 1.5, 1.8, TURQ, -4.6, 3.3, -1.8);
}]);

// ---- Drawn by animals -------------------------------------------------------------------
/** Spoked wagon wheels, one on each side of every axle. */
function roadWheels(k, xs, half, r, paint) {
  const o = seg => ({ rx: HALF, ry: PI / seg, seg });
  for (const x of xs) {
    if (k.lite) { k.box(r * 1.7, r * 1.9, half * 2, TIMBER, x, 0, 0); continue; }
    k.cyl(r, r, 0.8, TIMBER, x, r - 0.4, -half + 0.4, o(6)); k.cyl(r, r, 0.8, TIMBER, x, r - 0.4, half - 0.4, o(10));
    for (const q of [0, HALF]) k.box(r * 1.55, r * 0.3, 0.3, paint, x, r * 0.85, half + 0.05, { rz: q + 0.4 });
    k.box(r * 0.6, r * 0.6, 0.5, paint, x, r * 0.7, half + 0.15, { rz: 0.4 });
  }
}
/** Small cheap horse or ox for in front of a wagon. */
function puller(k, x, z, c, mane, ox) {
  const L = k.lite;
  k.box(4.6, ox ? 2.7 : 2.4, 2.2, c, x, 2.7, z);
  if (ox) { k.box(2, 1.7, 1.7, c, x + 3, 3.9, z, { rz: -0.2 }); k.box(0.5, 0.5, 3.1, CREAM, x + 2.8, 5.4, z); }
  else { k.box(1.5, 3.2, 1.2, c, x + 2.3, 4, z, { rz: -0.55 }); k.box(2.1, 1.1, 1.1, c, x + 3.5, 6, z, { rz: -0.5 }); if (!L && z > 0) k.box(0.7, 3.2, 0.7, mane, x + 1.4, 4.5, z, { rz: -0.55 }); }
  for (const end of [1, -1]) {                       // the pair across the team steps opposite
    const o = { swing: { x: x + end * 1.7, y: 2.8, a: (end > 0) === (z > 0) ? 0.45 : -0.45 } };
    k.box(0.8, L ? 2.75 : 2.9, L ? 1.6 : 1.9, mane, x + end * 1.7, L ? 0.05 : 0, z, o);
  }
}

registerItem('wwwagon', { r: 11, h: 14, label: 'Covered wagon' }, [[TURQ, CANVAS], [BARN, 0xf5ead0]].map(([c, cloth], v) => k => {
  const L = k.lite, X = -3.9;
  roadWheels(k, [X - 3.5, X + 3.3], 3.9, 2.5, c === BARN ? GOLD : 0xe86a3c);
  k.box(11.6, 3.6, 6.6, c, X, 2.8, 0, { taper: 1.07, topColor: TIMBER });
  const seg = L ? 6 : 10, canvas = (r0, r1, len, x, col) => k.cyl(r1, r0, len, col, x, 8.6 - len / 2, 0, { rz: -HALF, seg });
  canvas(4.9, 4.2, 5.8, X - 2.9, cloth); canvas(4.2, 4.9, 5.8, X + 2.9, cloth);                    // the cover flares at both ends
  if (!L) { canvas(5.1, 5.1, 0.6, X + 5.8, WOOD_L); canvas(4.1, 4.1, 0.5, X + 6, 0x6a5038); }
  k.box(7, 0.5, 0.5, TIMBER, 5, 2.9, 0);
  const coat = v ? [0x8a4a2c, 0xc98646] : [0xe9d9b8, 0xa8602f];
  puller(k, 5.9, 1.5, coat[0], v ? 0x4a2c20 : 0xb9a27c, true); puller(k, 5.9, -1.5, coat[1], 0x6a3c22, true);
}));

registerItem('wwstagecoach', { r: 12.5, h: 14, label: 'Stagecoach' }, [[BARN, GOLD], [0x2c7a72, GOLD]].map(([c, trim]) => k => {
  const L = k.lite, X = -5.4;
  roadWheels(k, [X - 4, X + 4], 3.9, 2.4, trim);
  plate(k, [[-3.4, -2.8], [3.4, -2.8], [4.9, 0.2], [4.9, 2.9], [-4.9, 2.9], [-4.9, 0.2]], 6.2, c, X - 0.6, 6.4, 0);   // curved belly
  k.box(10.6, 0.9, 7, trim, X - 0.6, 9.2, 0);
  if (!L) k.panes('s', { w: 8, h: 2.3, cols: 3, rows: 1, gap: 0.9, color: 0x3a2a30, lit: 0.3 }, X - 0.6, 6.6, 3.1);
  k.box(3, 2.6, 5, LEATHER, X - 3.6, 10, 0); k.box(3, 1.9, 3.4, TURQ, X - 0.3, 10, 0.5); // trunks
  k.box(2.4, 1, 5.4, TIMBER, X + 5.3, 6.4, 0);
  k.box(1.8, 3, 2.7, NAVY, X + 5.1, 7.4, 0); k.box(1.9, 1.8, 1.9, 0xe2a478, X + 5.2, 10.4, 0); // the driver
  k.box(3.4, 0.4, 3.4, WOOD_L, X + 5.1, 12.1, 0); k.box(1.9, 1.3, 1.8, WOOD_L, X + 5.1, 12.4, 0, { taper: 0.75 });
  puller(k, 7.2, 1.7, 0x8a4a2c, 0x4a2c20); puller(k, 7.2, -1.7, L ? 0xc98646 : 0xd9b27a, 0x8a5a34);
  if (L) return;
  k.box(8.4, 0.5, 6.4, trim, X - 0.6, 5.9, 0);
  k.box(0.5, 0.35, 5.1, MUSTARD, X - 3.6, 12.6, 0); k.box(6.6, 0.3, 0.3, LEATHER, 3.6, 5.6, 0.9, { rz: 0.1 });
}));

// ---- The railroad ---------------------------------------------------------------------
/** Underframe and two wheel trucks of a railroad car. */
function trucks(k, len, half, r) {
  k.box(len, 1, half * 1.7, IRON, 0, 2.4, 0);
  const q = len / 2 - 5.4;
  if (k.lite) { for (const s of [-1, 1]) k.box(6.6, 2.6, half * 1.8, IRON, s * q, 0, 0); return; }
  for (const s of [-1, 1]) for (const d of [-2, 2]) {
    k.cyl(r, r, half * 1.8, IRON, s * q + d, r - half * 0.9, 0, { rx: HALF, ry: PI / 8, seg: 8 }); k.box(1, 1, 0.3, MUSTARD, s * q + d, r - 0.5, half * 0.95);
  }
}
const passenger = (c, trim, roof) => k => {
  const L = k.lite, W = 31.6;
  trucks(k, W, 4.3, 1.4);
  k.box(W, 0.8, 8.2, TIMBER, 0, 3.2, 0);
  k.box(26.4, 3.8, 8, c, 0, 3.8, 0); k.box(26.4, 3.8, 7.7, L ? 0x3f6f86 : trim, 0, 7.5, 0);
  if (!L) { k.panes('s', { w: 25, h: 3.1, cols: 7, rows: 1, gap: 0.9, color: 0x3f7f9c, lit: 0.45 }, 0, 7.8, 3.85); k.box(26.8, 0.6, 8.4, GOLD, 0, 7, 0); }
  k.box(32, 1.1, 9, roof, 0, 11.2, 0, { bevel: 0.5 }); k.box(26, 1.6, 4.4, trim, 0, 12.2, 0); k.box(27, 0.9, 5.4, roof, 0, 13.7, 0, { bevel: 0.35 });
  if (L) return;
  for (const s of [-1, 1]) {
    k.box(0.5, 2.8, 7.6, IRON, s * 15.6, 4, 0); k.box(0.5, 7.4, 0.5, IRON, s * 15.3, 4, 3.6);
    k.cyl(0.6, 0.6, 1.4, IRON, s * 8, 14, 0, { seg: 5 });
  }
};
registerItem('wwcoach', { r: 16.5, h: 15, label: 'Train car' }, [
  passenger(BARN, CREAM, 0x5a4a48), passenger(0x2c7a72, CREAM, 0x9c4630),
  k => { const L = k.lite;                          // open car of logs and ore
    trucks(k, 31.6, 4.3, 1.4); k.box(31.6, 1, 8.4, TIMBER, 0, 3.2, 0);
    for (const z of [-4, 4]) k.box(31, 3.6, 0.8, MUSTARD, 0, 4, z); for (const s of [-1, 1]) k.box(0.8, 3.6, 8.4, MUSTARD, s * 15.3, 4, 0);
    const log = (y, z, c, len) => k.cyl(2.05, 2.05, len, c, -6.4, y + 2.05 - len / 2, z, { rz: HALF, seg: L ? 5 : 7, topColor: WOOD_L });
    log(4.2, 1.9, 0x9a6238, 16.4); log(4.2, -1.9, 0x8a5630, 15.6); log(7.7, 0, 0xa86c40, 16);
    k.box(12, 4.6, 6.6, ROCK_D, 8.6, 4.1, 0, { taper: 0.6, topColor: ROCK }); k.box(5, 3.8, 4.4, GOLD, 8.2, 7.9, 0, { taper: 0.5, ry: 0.4 });
    if (L) return;
    for (const x of [-12, -4.6, 2.6]) k.box(0.9, 4.2, 9.2, TIMBER, x, 3.6, 0); k.box(0.7, 7, 0.7, IRON, -10.6, 4, 4.4); k.box(0.7, 7, 0.7, IRON, -2.4, 4, 4.4);
    k.box(2.6, 2.4, 2.6, ROCK, 11.4, 7, 1.2, { ry: 0.6, taper: 0.7 }); k.cyl(0.9, 0.9, 1.9, TURQ, 5.2, 7.3, -1.4, { seg: 6 }); },
]);

registerItem('wwengine', { r: 20.5, h: 19, label: 'Steam engine' }, [k => {
  const L = k.lite, B = 0x3c4250, B2 = 0x4d5668, X = 0;
  const pipe = (r, len, c, x, y, o) => k.cyl(r, r, len, c, x, y - len / 2, 0, Object.assign({ rz: -HALF, seg: L ? 6 : 12 }, o));
  // boiler, bands, smokebox
  pipe(3.3, 15, B2, 5.4, 7.2); pipe(3.55, 4, B, 13, 7.2); k.box(29, 1.4, 5.6, BARN, 3.4, 2.9, 0);
  k.cyl(2, 2.4, 0.5, GOLD, 15.1, 6.95, 0, { rz: -HALF, seg: L ? 6 : 8 });
  // stack, domes, lamp
  k.cyl(1.1, 1.3, 3.8, B, 12.8, 10.2, 0, { seg: 8 }); k.cyl(2.9, 1.2, 2.6, BARN, 12.8, 13.8, 0, { seg: L ? 6 : 9 }); k.cyl(1.7, 2.9, 1.6, B, 12.8, 16.4, 0, { seg: L ? 6 : 9, topColor: BLACK });
  k.cyl(1.3, 1.6, 2, GOLD, 7.6, 10, 0, { seg: L ? 5 : 8 }); k.ball(1.3, GOLD, 7.6, 11.1, 0, { seg: L ? 4 : 6 });
  k.box(2, 2.2, 2.2, GOLD, 14.6, 10.6, 0); k.box(0.3, 1.5, 1.5, 0xfff3b0, 15.7, 10.95, 0);
  // cab
  k.box(7.4, 5, 7.6, BARN, -5.4, 4.2, 0); k.box(6.8, 3.6, 7, 0x2f3a4a, -5.4, 9.2, 0); k.box(9, 1.1, 9, B, -5.4, 12.8, 0, L ? null : { bevel: 0.45 });
  k.box(7, 0.5, 5.4, BARN, -5.4, 13.7, 0);
  // tender full of wood
  k.box(10, 1.2, 6.6, IRON, -15, 2.4, 0); k.box(9.6, 5, 7.4, BARN, -15, 3.4, 0, { topColor: TIMBER }); k.box(8, 1.8, 5.4, WOOD_D, -15, 8.2, 0, { topColor: WOOD_L });
  // cowcatcher
  k.prism([[0, -3.9], [0, 3.9], [4.6, 0]], 2.2, RED, 15.4, 0.4, 0);
  if (L) { k.box(23, 3, 7.2, IRON, 1.5, 0, 0); k.box(8.6, 2.6, 6.8, IRON, -15, 0, 0); return; }
  for (const x of [-2.6, 3.4]) { k.cyl(2.5, 2.5, 7.4, IRON, x, 2.5 - 3.7, 0, { rx: HALF, ry: PI / 9, seg: 9 }); k.cyl(1.8, 1.8, 7.7, RED, x, 2.5 - 3.85, 0, { rx: HALF, seg: 7 }); }
  for (const x of [9.4, 13]) k.cyl(1.4, 1.4, 6.6, IRON, x, 1.4 - 3.3, 0, { rx: HALF, ry: PI / 6, seg: 6 });
  for (const x of [-17.8, -12.4]) k.cyl(1.5, 1.5, 7, IRON, x, 1.5 - 3.5, 0, { rx: HALF, ry: PI / 7, seg: 7 });
  k.box(9, 0.7, 0.5, STEEL, 1.4, 2.1, 4.2); k.box(4, 2, 1.6, GOLD, 9, 3, 3.3);
  for (const x of [1.4, 10.4]) pipe(3.45, 0.6, GOLD, x, 7.2, { seg: 8 });
  for (const x of [-6.9, -3.9]) k.box(0.6, 3.6, 7.3, BARN, x, 9.2, 0);
}]);

})();
