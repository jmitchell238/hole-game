// City items, part 1: the street, the park and the people in it.
// Sizes follow docs/superpowers/plans/2026-12-31-stage-3-4-look-and-city.md.
//
// People, animals and two-wheelers look along +x, like vehicles, so anything
// that moves can be turned the same way. Everything else faces +z.
// Each builder keeps to a triangle budget (full / lite): under radius 5 about
// 160 / 60, up to 10 about 260 / 110, the fountain and bandstand 500 / 200.
(function () {

const PI = Math.PI;
const WOOD = 0xb9824a, WOOD_L = 0xd3a062, WOOD_D = 0x7f5230, IRON = 0x33404a, STEEL = 0x9aa7ae;
const WHITE = 0xf6f1e4, CREAM = 0xf1dfb8, STONE = 0xbfb6a4, STONE_D = 0x8f8778, RED = 0xd8432f;
const TEAL = 0x2f9c95, NAVY = 0x2c4a72, MUSTARD = 0xe8ae3c, ORANGE = 0xee7a26, SKY = 0x4fa9d8;
const WATER = 0x3fa7dc, WATER_L = 0x8ad6f2, SOIL = 0x6b4a30, BLACK = 0x2a2c33;
const LEAF = 0x4f9d3a, LEAF_D = 0x3a8033, LEAF_L = 0x79be45, TRUNK = 0x80522f;
const PINK = 0xf08fb0, PINK_L = 0xfbb9cd, PINK_D = 0xdc6793, VIOLET = 0x9460c8;
const SHIRTS = [0xd8432f, 0x2f7fc4, 0xe8ae3c, 0x2f9c95, 0x9460c8, 0xf6f1e4, 0xee7a26, 0xe0608f, 0x5aa83c];

/** Pointed canopy in two alternating colors: two cones, half a step apart. */
function stripedCone(k, r, h, a, b, x, y, z, seg) {
  k.cyl(0, r, h, a, x, y, z, { seg });
  k.cyl(0, r, h, b, x, y, z, { seg, ry: PI / seg });
}

/** Sloping awning of side-by-side stripes, low edge towards +z. */
function awning(k, w, d, n, a, b, x, y, z, tilt) {
  if (k.lite) { k.box(w, 0.5, d, a, x, y, z, { rx: tilt }); k.box(w / 3, 0.6, d, b, x, y + 0.1, z, { rx: tilt }); return; }
  const s = w / n;
  for (let i = 0; i < n; i++)
    k.box(s, 0.5, d, i % 2 ? b : a, x - w / 2 + s * (i + 0.5), y, z, { rx: tilt });
}

// ---- People -------------------------------------------------------------------
// s: size (1 = grown-up). top: shirt color, or null for the item's paint color.
const LEG = 0.52, ARM = 0.38;          // how far a leg and an arm swing, radians
function person(k, p) {
  const s = p.s || 1, L = k.lite;
  const box = (w, h, d, c, x, y, z, o) => k.box(w * s, h * s, d * s, c, x * s, y * s, z * s, o);
  const ball = (r, c, x, y, z, o) => k.ball(r * s, c, x * s, y * s, z * s, o);
  const shirt = p.top == null ? { c: 0xffffff, t: true } : { c: p.top, t: false };
  const hr = p.head || 1.75;
  // Left leg and right arm go forward together (+z is the left side)
  const leg = z => ({ swing: { x: 0, y: 3.3 * s, a: z * LEG } }), arm = z => ({ swing: { x: 0, y: 6.1 * s, a: -z * ARM } });
  if (L) {
    for (const z of [1, -1]) box(1.5, 3.15, 1.2, p.pants, 0, 0.05, z * 0.75, leg(z));
    box(2.4, 3.4, 4.6, shirt.c, 0, 3, 0, { tint: shirt.t, taper: 0.8 });
    box(hr * 1.6, hr * 1.7, hr * 1.6, p.skin, 0.2, 6.3, 0);
    box(hr * 1.9, hr * 0.9, hr * 1.9, p.hat || p.hair, -0.25, 6.2 + hr * 1.25, 0, { taper: 0.75 });
    return;
  }
  if (p.skirt) {
    k.cyl(1.25 * s, 2.4 * s, 2.6 * s, p.skirt, 0, 1.5 * s, 0, { seg: 7 });
    for (const z of [1, -1]) box(1.1, 2.6, 0.9, p.skin, 0.1, 0.05, z * 0.75, leg(z));
  } else for (const z of [1, -1]) box(1.3, 3.3, 1.35, p.pants, 0, 0.05, z * 0.8, leg(z));
  box(2.2, 3.5, 3.3, shirt.c, 0, 3, 0, { bevel: 0.7 * s, tint: shirt.t });
  for (const z of [1, -1]) box(1, 3.1, 1, p.sleeve || shirt.c, 0, 3.2, z * 2.05, Object.assign({ tint: shirt.t && !p.sleeve }, arm(z)));
  ball(hr, p.skin, 0.25, 6.2, 0, { seg: 7 });
  if (p.hat) return;
  ball(hr * 1.13, p.hair, -0.38, 6.7, 0, { seg: 6, sy: 0.9 });
}

registerItem('walker', { r: 3, h: 10, label: 'Person' }, [
  // backpack
  k => { person(k, { skin: 0xf0bd94, hair: 0x5a3820, pants: 0x35548a });
    k.box(1.5, 2.7, 2.5, MUSTARD, -1.7, 3.5, 0, k.lite ? null : { bevel: 0.4 }); },
  // baseball cap
  k => { person(k, { skin: 0x8a5a38, hair: 0x2a1c14, pants: 0x3a3f4c, hat: k.lite ? RED : 1 });
    if (!k.lite) { k.ball(1.9, RED, 0, 7.6, 0, { seg: 7, sy: 0.62 }); k.box(1.8, 0.35, 2.4, 0xb23222, 1.9, 8.1, 0); } },
  // sun hat and dress
  k => { person(k, { skin: 0xe0a578, hair: 0x7a3d1c, pants: 0xf3c64b, skirt: k.lite ? 0 : 0xf3c64b, top: 0xf3c64b, sleeve: 0xe0a578, hat: k.lite ? CREAM : 1 });
    if (k.lite) return;
    k.cyl(2.75, 2.75, 0.4, CREAM, 0.1, 8.3, 0, { seg: 8 }); k.cyl(1.92, 2, 0.5, RED, 0.1, 8.65, 0, { seg: 6 });
    k.cyl(1.35, 1.8, 1, CREAM, 0.1, 9.1, 0, { seg: 6 }); },
  // bun and shopping bag
  k => { person(k, { skin: 0xc98a5c, hair: 0x231a18, pants: 0x6b4fa0 });
    if (!k.lite) k.ball(0.9, 0x231a18, -1.6, 8.3, 0, { seg: 5 });
    k.box(1.7, 2, 0.9, 0xee7a26, 0.6, 1.2, -2.35, { swing: { x: 0, y: 6.1, a: 0.38 } }); },
  // headphones
  k => { person(k, { skin: 0xf2c7a2, hair: 0xe0a83a, pants: 0x4b5a45 });
    if (k.lite) return;
    k.box(0.7, 0.5, 4.1, 0xf6f1e4, -0.3, 9.8, 0); k.box(1.2, 2.6, 0.6, TEAL, -0.2, 7.3, 1.95); k.box(1.2, 2.6, 0.6, TEAL, -0.2, 7.3, -1.95); },
  // long hair
  k => { person(k, { skin: 0x6e452b, hair: 0x35201a, pants: 0xf1ede0 });
    k.box(1.1, 3.4, 3, 0x35201a, -1.5, 5.4, 0, k.lite ? null : { bevel: 0.35 }); },
  // grey hair, cardigan and stick
  k => { person(k, { skin: 0xeab890, hair: 0xe4e2dc, pants: 0x6d5a48 });
    k.box(0.4, 4.4, 0.4, WOOD_D, 1.2, 0.5, -2.3, { swing: { x: 0, y: 6.1, a: 0.3 } }); },
], { tints: SHIRTS, clutter: true });

registerItem('kid', { r: 2.4, h: 7, label: 'Kid' }, [
  // backpack
  k => { person(k, { s: 0.68, head: 2.05, skin: 0xf0bd94, hair: 0x8a4a22, pants: 0x2f6fae });
    k.box(1.3, 2, 2, ORANGE, -1.45, 2.2, 0, k.lite ? null : { bevel: 0.3 }); },
  // propeller cap
  k => { person(k, { s: 0.66, head: 2.05, skin: 0x7d5033, hair: 0x241813, pants: 0x4a4f5a, hat: k.lite ? SKY : 1 });
    if (k.lite) return;
    k.ball(1.45, SKY, 0, 5.3, 0, { seg: 7, sy: 0.65 }); k.box(1.1, 0.25, 1.6, RED, 1.4, 5.5, 0); k.box(0.5, 0.25, 2.4, MUSTARD, 0, 7, 0, { ry: 0.7 }); },
  // pigtails and dress
  k => { person(k, { s: 0.68, head: 2.05, skin: 0xd99c6c, hair: 0x2c1a14, pants: PINK_D, skirt: k.lite ? 0 : PINK_D, top: PINK_D, sleeve: 0xd99c6c });
    if (k.lite) return;
    k.box(0.9, 1.2, 0.8, 0x2c1a14, -0.5, 4.2, 1.75, { rx: -0.4 }); k.box(0.9, 1.2, 0.8, 0x2c1a14, -0.5, 4.2, -1.75, { rx: 0.4 }); },
], { tints: SHIRTS, clutter: true });

// ---- Animals ------------------------------------------------------------------
function pup(k, c, ear, belly, long) {
  const L = k.lite, l = long ? 4 : 3.2;
  k.box(l, 1.7, 1.9, c, -0.4, long ? 1 : 1.4, 0, { bevel: 0.45 });
  k.box(1.8, 1.8, 2, c, 1.35, 2.5, 0, { bevel: 0.4 });
  k.box(0.8, 0.9, 1.1, belly, 2.25, 2.6, 0);
  const leg = (x, z) => ({ swing: { x, y: 1.7, a: (x > -0.4) === (z > 0) ? 0.55 : -0.55 } });
  if (L) { for (const [x, z] of [[1, 0.5], [1, -0.5], [-1.6, 0.5], [-1.6, -0.5]]) k.box(0.7, 1.55, 0.6, c, x, 0.05, z, leg(x, z)); return; }
  k.box(0.3, 0.4, 0.5, BLACK, 2.6, 3.2, 0);
  k.box(0.8, 1.2, 0.5, ear, 1.15, 3.1, 1.15, { rx: -0.25 }); k.box(0.8, 1.2, 0.5, ear, 1.15, 3.1, -1.15, { rx: 0.25 });
  for (const [x, z] of [[1, 0.6], [1, -0.6], [-1.6, 0.6], [-1.6, -0.6]]) k.box(0.7, 1.6, 0.6, belly, x, 0, z, leg(x, z));
  k.box(0.5, 1.7, 0.5, ear, -2.3, 2.3, 0, { rz: 0.6 });
}
registerItem('pup', { r: 2.8, h: 5, label: 'Dog' }, [
  k => { pup(k, 0xcf8a45, 0x8d5427, 0xf6e6cb); if (!k.lite) k.box(0.4, 0.5, 2.2, RED, 0.5, 2.6, 0); },
  k => { pup(k, 0xf4f0e6, 0x34333a, 0xf4f0e6); k.box(1.3, 0.25, 2, 0x34333a, -0.7, 3, 0); },
  k => { pup(k, 0x7a4326, 0x4d2817, 0xc98a52, true); if (!k.lite) k.box(0.4, 0.5, 2.2, SKY, 0.5, 2.6, 0); },
], { clutter: true });

function bird(k, body, head, wing, beak, s) {
  const seg = k.lite ? 4 : 6;
  k.ball(0.95 * s, body, 0, 0, 0, { seg, sx: 1.3, sy: 0.95, sz: 1.1 });
  k.box(1.1 * s, 0.4 * s, 0.9 * s, wing, -1.1 * s, 0.75 * s, 0, { rz: -0.25 });
  k.ball(0.62 * s, head, 0.85 * s, 1.3 * s, 0, { seg: k.lite ? 4 : 6 });
  if (k.lite) return;
  k.box(0.5 * s, 0.22 * s, 0.4 * s, beak, 1.45 * s, 1.75 * s, 0);
  k.box(1.3 * s, 0.7 * s, 0.25 * s, wing, -0.2 * s, 0.7 * s, 0.85 * s); k.box(1.3 * s, 0.7 * s, 0.25 * s, wing, -0.2 * s, 0.7 * s, -0.85 * s);
}
registerItem('pigeon', { r: 1.6, h: 2.6, label: 'Pigeon' }, [
  k => bird(k, 0xa9b7c9, 0x35988c, 0x66758c, ORANGE, 0.9),
  k => bird(k, 0xf6f3ea, 0xf6f3ea, 0xcdd6dd, ORANGE, 0.9),
], { clutter: true });
registerItem('duck', { r: 1.8, h: 3, label: 'Duck' }, [
  k => bird(k, 0xe6ddc8, 0x1f8a55, 0x8a6a4a, 0xf2b52c, 0.98),
  k => bird(k, 0xfad23c, 0xfad23c, 0xf0ba22, 0xee6a1f, 0.98),
]);

// ---- Small street things --------------------------------------------------------
registerItem('ball', { r: 1.5, h: 3, label: 'Ball' }, [
  k => { k.ball(1.5, WHITE, 0, 0, 0, { seg: 8 });
    if (k.lite) return;
    const P = (rx, rz, x, y, z) => k.cyl(0.55, 0.55, 0.12, BLACK, x, y, z, { seg: 5, rx, rz });
    P(0, 0, 0, 2.9, 0); P(1.1, 0, 0, 2, 1.25); P(-1.1, 0, 0, 2, -1.25); P(0, -1.1, 1.25, 2, 0); P(0, 1.1, -1.25, 2, 0); },
  k => { if (k.lite) { k.cyl(1.3, 0.7, 1.5, SKY, 0, 0, 0, { seg: 5 }); k.cyl(0.4, 1.4, 1.5, RED, 0, 1.5, 0, { seg: 5 }); return; }
    k.lathe([[0.1, 0], [0.95, 0.35], [1.42, 1]], SKY, 0, 0, 0, { seg: 9 });
    k.lathe([[1.42, 0], [1.5, 0.5], [1.42, 1]], WHITE, 0, 1, 0, { seg: 9 });
    k.lathe([[1.42, 0], [0.95, 0.65], [0.02, 1]], RED, 0, 2, 0, { seg: 9 }); },
]);

registerItem('cone2', { r: 1.7, h: 4, label: 'Traffic cone' }, [k => {
  k.box(2.45, 0.5, 2.45, 0xd9621a, 0, 0, 0);
  if (k.lite) { k.cyl(0.35, 1.15, 3.5, ORANGE, 0, 0.5, 0, { seg: 5 }); k.cyl(0.72, 0.98, 1, WHITE, 0, 1.6, 0, { seg: 5 }); return; }
  k.cyl(0.8, 1.15, 1.2, ORANGE, 0, 0.5, 0, { seg: 9 });
  k.cyl(0.55, 0.85, 1, WHITE, 0, 1.7, 0, { seg: 9 });
  k.cyl(0.3, 0.6, 1.2, ORANGE, 0, 2.7, 0, { seg: 9 });
}]);

registerItem('meter', { r: 1.4, h: 7, label: 'Parking meter' }, [k => {
  k.cyl(0.85, 1.1, 0.5, STONE_D, 0, 0, 0, { seg: 7 });
  k.cyl(0.42, 0.42, 4, IRON, 0, 0.4, 0, { seg: 5 });
  k.box(2.1, 1.8, 1.5, NAVY, 0, 4.2, 0);
  k.cyl(1.05, 1.05, 1.5, NAVY, 0, 5.2, 0, { rx: PI / 2, seg: k.lite ? 5 : 10 });
  if (!k.lite) { k.box(1.3, 0.8, 0.2, 0xcfe9f2, 0, 5.5, 0.75); k.box(0.9, 0.5, 0.2, MUSTARD, 0, 4.5, 0.75); }
}]);

function signPost(k, h) {
  k.cyl(0.32, 0.32, h, STEEL, 0, 0, 0, { seg: 5 });
  if (!k.lite) k.cyl(0.7, 0.9, 0.5, STONE_D, 0, 0, 0, { seg: 6 });
}
registerItem('streetsign', { r: 1.6, h: 13, label: 'Street sign' }, [
  k => { signPost(k, 11.5);                       // yellow diamond
    k.box(2.25, 2.25, 0.35, 0xf4c430, 0, 10.3, 0.4, { rz: PI / 4, rx: -0.2 });
    if (!k.lite) { k.box(0.45, 1.3, 0.2, BLACK, 0, 11.1, 0.62, { rx: -0.2 }); k.box(1.2, 0.4, 0.2, BLACK, 0, 11.6, 0.6, { rx: -0.2 }); } },
  k => { signPost(k, 11.5);                       // blue circle, white arrow
    k.cyl(1.55, 1.55, 0.35, 0x2f74c4, 0, 11, 0.4, { rx: PI / 2 - 0.2, seg: k.lite ? 6 : 12 });
    if (!k.lite) { k.box(0.45, 1.7, 0.2, WHITE, 0, 10.4, 0.65, { rx: -0.2 }); k.box(1, 1, 0.2, WHITE, 0, 11.4, 0.6, { rx: -0.2, rz: PI / 4 }); } },
  k => { signPost(k, 11.8);                       // green street names, crossed
    k.box(3.1, 1.1, 0.3, 0x2c8a4e, 0, 11.8, 0); k.box(0.3, 1.1, 3.1, 0x2c8a4e, 0, 10.6, 0);
    if (!k.lite) { k.box(2.3, 0.35, 0.4, WHITE, 0, 12.2, 0); k.box(0.4, 0.35, 2.3, WHITE, 0, 11, 0); } },
]);

function drum(k, c, c2, top) {
  const seg = k.lite ? 6 : 9;
  k.cyl(1.8, 1.8, 4.7, c, 0, 0, 0, { seg, topColor: top });
  k.cyl(1.98, 1.98, 0.6, c2, 0, 1.2, 0, { seg }); if (!k.lite) k.cyl(1.98, 1.98, 0.6, c2, 0, 3, 0, { seg });
  if (!k.lite) { k.cyl(0.35, 0.35, 0.25, WHITE, 0.8, 4.7, 0.6, { seg: 5 }); }
}
registerItem('drum', { r: 2, h: 5, label: 'Drum' }, [
  k => drum(k, 0x2f74c4, 0x24599a, 0x5599dd),
  k => drum(k, ORANGE, WHITE, 0xf59a4e),
  k => drum(k, 0xc93a2c, 0x9c2a20, 0xe06652),
]);

function hydrant(k, c, cap) {
  const L = k.lite, seg = L ? 5 : 8;
  k.cyl(1.7, 1.9, 0.7, cap, 0, 0, 0, { seg });
  k.cyl(1.2, 1.35, 3.6, c, 0, 0.6, 0, { seg });
  k.ball(1.45, c, 0, 3.4, 0, { seg: L ? 4 : 7, sy: 0.72 });
  if (L) { k.box(4, 1.2, 1.2, cap, 0, 2.2, 0); return; }
  k.cyl(0.4, 0.5, 0.6, cap, 0, 5.4, 0, { seg: 5 });
  k.cyl(0.75, 0.75, 4.1, cap, 0, 0.9, 0, { rz: PI / 2, seg: 6 }); k.cyl(0.8, 0.8, 0.7, cap, 0, 2.4, 1.5, { rx: PI / 2, seg: 6 });
}
registerItem('hydrant2', { r: 2.2, h: 6, label: 'Hydrant' }, [k => hydrant(k, RED, MUSTARD), k => hydrant(k, 0xf2c02e, 0x2f74c4)]);

registerItem('bin', { r: 2.3, h: 7, label: 'Trash can' }, [
  k => { const L = k.lite;                        // park bin with slats and dome
    k.cyl(1.95, 1.7, 4.6, 0x3f8a4a, 0, 0.2, 0, { seg: L ? 6 : 9 });
    k.cyl(2.2, 2.2, 0.6, 0x2b6236, 0, 4.7, 0, { seg: L ? 6 : 9 });
    k.ball(2, 0x4fa35a, 0, 4.6, 0, { seg: L ? 4 : 8, sy: 0.58 });
    if (!L) k.box(1.8, 0.9, 0.5, BLACK, 0, 5.4, 1.55, { rx: -0.35 }); },
  k => { const L = k.lite;                        // blue wheelie bin
    k.box(2.9, 5, 2.9, 0x2f74c4, 0, 0.4, 0, { taper: 1.12 });
    k.box(3.6, 0.7, 3.4, 0x245a9c, 0, 5.4, 0.1, { rx: 0.1, bevel: 0.3 });
    if (L) return;
    k.box(1.2, 1.2, 0.2, WHITE, 0, 2.6, 1.58); k.cyl(0.6, 0.6, 3.2, BLACK, 0, -1, -1.4, { rz: PI / 2, seg: 6 }); k.box(3, 0.35, 0.4, BLACK, 0, 5.7, -1.8); },
  k => { const L = k.lite;                        // overflowing
    k.cyl(1.9, 1.6, 4.8, 0x6b7480, 0, 0, 0, { seg: L ? 6 : 9, topColor: BLACK }); k.cyl(2.1, 2.1, 0.5, STEEL, 0, 4.4, 0, { seg: L ? 6 : 9, topColor: BLACK });
    k.ball(1.25, 0x3b414c, -0.5, 4.3, 0.2, { seg: L ? 4 : 6 });
    if (!L) { k.box(1.2, 1.2, 1.2, RED, 0.9, 4.7, -0.5, { ry: 0.6, rx: 0.4 }); k.box(0.9, 1.3, 0.9, WHITE, 0.6, 4.8, 0.9, { rz: 0.5 }); } },
]);

registerItem('postbox', { r: 2.3, h: 8, label: 'Mailbox' }, [
  k => { const L = k.lite, c = 0x2c62b8;          // barrel-topped box on legs
    k.box(3, 4.2, 2.8, c, 0, 1.4, 0);
    k.cyl(1.4, 1.4, 3.1, c, 0, 4.1, 0, { rz: PI / 2, seg: L ? 6 : 12 });
    if (L) { k.box(2.4, 1.4, 2.2, IRON, 0, 0, 0); return; }
    for (const x of [-1.2, 1.2]) k.box(0.6, 1.5, 2.4, IRON, x, 0, 0);
    k.box(2.2, 0.8, 0.35, WHITE, 0, 5, 1.35, { rx: -0.5 }); k.box(1.4, 1.2, 0.2, MUSTARD, 0, 2.7, 1.42); },
  k => { const seg = 9;                           // round pillar box
    if (k.lite) { k.cyl(1.7, 1.75, 6.4, 0xd0321f, 0, 0, 0, { seg: 6 }); k.cyl(1.1, 2, 1.5, 0xe0503a, 0, 6.2, 0, { seg: 6 }); return; }
    k.cyl(1.75, 1.75, 0.8, BLACK, 0, 0, 0, { seg }); k.cyl(1.55, 1.55, 5.4, 0xd0321f, 0, 0.8, 0, { seg });
    k.cyl(1.95, 1.95, 0.6, 0xe0503a, 0, 6.1, 0, { seg }); k.ball(1.8, 0xd0321f, 0, 6.2, 0, { seg: 8, sy: 0.45 });
    k.box(1.7, 0.4, 0.4, BLACK, 0, 5, 1.4); },
]);

registerItem('newsbox', { r: 2.2, h: 6, label: 'News box' }, [k => {
  const L = k.lite;
  k.box(2.4, 1.6, 2, IRON, 0, 0, 0);
  k.box(3, 3.6, 2.6, 0xffffff, 0, 1.5, 0, { tint: true });
  k.box(3.1, 0.7, 2.9, 0xffffff, 0, 5, 0, { tint: true, rx: 0.16, bevel: L ? 0 : 0.25 });
  if (L) return;
  k.box(2.3, 1.7, 0.2, 0xdff0f4, 0, 3, 1.3); k.box(1.7, 1.2, 0.2, WHITE, 0, 3.1, 1.4); k.box(1.7, 0.35, 0.25, BLACK, 0, 3.9, 1.42);
}], { tints: [0xe8432f, 0xf0b429, 0x2f7fc4, 0x2f9c6a] });

registerItem('lamp', { r: 2.2, h: 26, label: 'Street lamp' }, [
  k => { const L = k.lite, c = 0x27504a;          // lantern
    if (L) { k.box(1.3, 21, 1.3, c, 0, 0, 0); k.cyl(1.9, 1.2, 3.2, 0xffe08a, 0, 20.6, 0, { seg: 4 }); k.cyl(0, 2.6, 2, c, 0, 23.7, 0, { seg: 4 }); return; }
    k.cyl(1.2, 1.7, 1.6, c, 0, 0, 0, { seg: 6 }); k.cyl(0.5, 0.75, 19, c, 0, 1.4, 0, { seg: 5 });
    k.cyl(1.7, 1, 3.2, 0xffe08a, 0, 20.6, 0, { seg: 6 });
    k.cyl(0.3, 2.15, 1.7, c, 0, 23.7, 0, { seg: 6 });
    k.cyl(1.2, 1.2, 0.5, c, 0, 20.1, 0, { seg: 6 }); k.ball(0.45, MUSTARD, 0, 25.2, 0, { seg: 4 }); },
  k => { const L = k.lite, c = 0x3a4552;          // two globes
    if (L) { k.box(1.2, 22.4, 1.2, c, 0, 0, 0); k.ball(1.8, 0xffeeb0, 0, 22, 0, { seg: 4 }); return; }
    k.cyl(1.1, 1.6, 1.4, c, 0, 0, 0, { seg: 6 }); k.cyl(0.45, 0.7, 22, c, 0, 1.2, 0, { seg: 5 });
    k.box(2.6, 0.5, 0.5, c, 0, 20.4, 0);
    for (const x of [-1.1, 1.1]) { k.ball(1.1, 0xffeeb0, x, 20.8, 0, { seg: 6 }); }
    k.ball(1.25, 0xffeeb0, 0, 23, 0, { seg: 6 }); },
]);

registerItem('trafficlight', { r: 2.6, h: 22, label: 'Traffic light' }, [k => {
  const L = k.lite;
  if (L) k.box(1.1, 19, 1.1, IRON, 0, 0, 0);
  else { k.cyl(0.9, 1.3, 1.2, IRON, 0, 0, 0, { seg: 6 }); k.cyl(0.5, 0.6, 18, IRON, 0, 1, 0, { seg: 5 }); }
  k.box(2.5, 6.8, 2, 0xf0b62c, 0, 14.4, 0.9, L ? null : { bevel: 0.4 });
  if (L) { k.box(1.4, 1.6, 0.3, 0xff3b2a, 0, 18.8, 1.9); return; }
  k.box(3.2, 0.5, 2.8, 0x2b333c, 0, 21.2, 0.9);
  const on = [[0xff3b2a, 18.9], [0xffc32a, 16.9], [0x35d06a, 14.9]];
  for (const [c, y] of on) k.cyl(0.78, 0.78, 0.5, c, 0, y + 0.55, 1.95, { rx: PI / 2, seg: 6 });
  k.box(1.8, 2.3, 0.8, 0x2b333c, 0, 8, 0.7); k.box(1, 0.9, 0.3, WHITE, 0, 8.8, 1.1);
}]);

function fruitCrate(k, y, a, b) {
  k.box(4.4, 2.1, 3.4, WOOD_L, 0, y, 0, { topColor: WOOD_D });
  if (k.lite) { k.box(3.6, 0.8, 2.6, a, 0, y + 1.9, 0); return; }
  k.box(4.7, 0.5, 3.7, WOOD, 0, y + 0.5, 0);
  for (const [x, z, c] of [[-1.2, 0.7, a], [0.2, 0.8, b], [1.4, 0.5, a], [-0.8, -0.7, b], [0.7, -0.6, a]])
    k.ball(0.85, c, x, y + 1.5, z, { seg: 4 });
}
registerItem('crate', { r: 2.8, h: 5, label: 'Crate' }, [
  k => { k.box(3.9, 4.6, 3.9, WOOD_L, 0, 0, 0);   // wooden box, banded
    if (k.lite) { k.box(4.05, 0.9, 4.05, WOOD_D, 0, 3.8, 0); return; }
    k.box(4.2, 0.8, 4.2, WOOD, 0, 0, 0); k.box(4.2, 0.8, 4.2, WOOD, 0, 3.6, 0); k.box(4, 0.3, 0.8, WOOD_D, 0, 4.5, 0, { ry: PI / 4 }); k.box(4, 0.3, 0.8, WOOD_D, 0, 4.5, 0, { ry: -PI / 4 }); },
  k => { fruitCrate(k, 0, 0xe23b2c, 0xf08a24); if (!k.lite) k.box(1.4, 1.3, 0.2, CREAM, 0, 1.1, 1.95, { rx: 0.2 }); k.box(0.4, 4, 0.4, WOOD_D, -1.9, 0, -1.6); },
  k => { k.box(3.8, 2.4, 3.2, WOOD, 0, 0, 0, { ry: 0.25 }); if (!k.lite) k.box(3.9, 0.5, 3.3, WOOD_D, 0, 0.9, 0, { ry: 0.25 });
    k.box(3.4, 2.3, 3, WOOD_L, 0.1, 2.4, 0, { ry: -0.15 }); if (!k.lite) { k.box(3.5, 0.5, 3.1, WOOD_D, 0.1, 3.3, 0, { ry: -0.15 }); k.box(1.2, 0.2, 3.1, 0x4a7fc0, 0.1, 4.7, 0, { ry: -0.15 }); } },
]);

registerItem('planter', { r: 3, h: 5, label: 'Flower pot' }, [
  k => { const L = k.lite;                        // terracotta, red and yellow
    k.cyl(2.5, 1.7, 2.3, 0xc9643a, 0, 0, 0, { seg: L ? 6 : 9, topColor: SOIL });
    if (L) { k.ball(2, LEAF, 0, 1.5, 0, { seg: 4 }); k.box(1.6, 0.8, 1.6, RED, 0, 4, 0); return; }
    k.ball(2.2, LEAF, 0, 1.4, 0, { seg: 6, sy: 0.75 });
    [[0, 3.6, 0, RED], [1.4, 3, 0.7, MUSTARD], [-1.2, 3, 1, RED], [-0.9, 3, -1.2, MUSTARD], [1, 3, -1.2, RED]].forEach(([x, y, z, c]) => k.ball(0.75, c, x, y, z, { seg: 4 })); },
  k => { const L = k.lite;                        // stone box, purple
    k.box(4.3, 2, 3.9, 0xd9d0bd, 0, 0, 0, { topColor: SOIL, bevel: 0.3 });
    if (L) { k.box(1.9, 1.8, 3.2, VIOLET, -0.95, 2, 0, { taper: 0.7 }); k.box(1.9, 1.5, 3.2, LEAF_L, 0.95, 2, 0, { taper: 0.7 }); return; }
    [[-1.1, 1.8, 0.8, LEAF, 1.2], [1.1, 1.7, 0.7, VIOLET, 1.15], [-0.9, 1.7, -0.9, VIOLET, 1.1], [1, 1.8, -0.9, LEAF_L, 1.2], [0, 2.7, 0, 0xc79be8, 1.1]].forEach(([x, y, z, c, r]) => k.ball(r, c, x, y, z, { seg: 5 })); },
]);

registerItem('scooter', { r: 3.2, h: 7, label: 'Scooter' }, [k => {
  const L = k.lite, wh = (x) => L ? k.box(1.9, 1.9, 0.9, BLACK, x, 0, 0) : k.cyl(1.15, 1.15, 0.9, BLACK, x, 0.7, 0, { rx: PI / 2, seg: 8 });
  wh(2); wh(-1.9);
  if (L) {
    k.box(4.6, 1.7, 1.8, 0xffffff, -0.6, 1.1, 0, { tint: true }); k.box(2.5, 1.4, 1.8, 0x5a3626, -1.6, 2.7, 0);
    k.box(0.9, 4.4, 2, 0xffffff, 1.7, 1.4, 0, { tint: true, rz: 0.22 }); return;
  }
  k.box(3.9, 0.7, 1.7, 0xffffff, 0, 1.1, 0, { tint: true });
  k.box(2.7, 1.9, 2, 0xffffff, -1.6, 1.7, 0, { tint: true, bevel: 0.5 });
  k.box(0.8, 4, 2, 0xffffff, 1.75, 1.5, 0, { tint: true, rz: 0.22 });
  k.box(2.5, 0.7, 1.7, 0x5a3626, -1.6, 3.5, 0, { bevel: 0.25 });
  k.box(0.6, 0.5, 4, BLACK, 1.3, 5.5, 0); k.box(0.3, 1.5, 1.6, 0xbfe4f0, 1.6, 5.4, 0, { rz: 0.3 }); k.box(0.5, 0.9, 0.9, 0xfff0b8, 2, 4.3, 0);
}], { tints: [0x3fb0a4, 0xe8553c, 0xf4d35e, 0xf6f1e4, 0x74b3e0] });

registerItem('bicycle', { r: 4.2, h: 6, label: 'Bicycle' }, [k => {
  const L = k.lite;
  for (const x of [-2.2, 2.2]) {
    k.cyl(1.9, 1.9, 0.5, BLACK, x, 1.65, 0, { rx: PI / 2, seg: L ? 6 : 9 });
    if (!L) k.cyl(1.35, 1.35, 0.62, 0xc9d2d6, x, 1.6, 0, { rx: PI / 2, seg: 6 });
  }
  const f = (w, x, y, rz) => k.box(w, 0.55, 0.65, 0xffffff, x, y, 0, { rz, tint: true });
  f(3.4, 0.1, 3.9, 0); if (!L) { f(3, 0.6, 2.6, 0.75); f(2.6, 1.95, 3.3, 1.95); }
  k.box(1.7, 0.5, 1.2, 0x5a3626, -1.4, 5, 0); k.box(0.5, 0.45, 3.6, IRON, 1.6, 5.2, 0);
  if (!L) k.box(1.3, 1.1, 1.8, WOOD_L, 2.7, 4, 0, { topColor: WOOD_D });
}], { tints: [0xe8432f, 0x2f9c95, 0xf0b429, 0x3a7fd0, 0xe0608f] });

function cafe(k, a, b) {
  const L = k.lite;
  k.cyl(0.3, 0.3, 9, WHITE, 0, 0, 0, { seg: 4 });
  k.cyl(2.1, 2.1, 0.45, WHITE, 0, 3.9, 0, { seg: L ? 5 : 8 });
  if (!L) { k.cyl(1.1, 1.3, 0.4, IRON, 0, 0, 0, { seg: 5 });
    for (const s of [-1, 1]) {                    // chairs stick out past the shade
      k.box(1.6, 0.4, 1.8, a, s * 3.5, 2.3, 0.7 * s); k.box(0.35, 2.4, 1.8, a, s * 4.2, 2.5, 0.7 * s); k.box(1.2, 2.3, 1.3, IRON, s * 3.5, 0, 0.7 * s, { taper: 1.1 });
    } }
  else k.box(8.4, 2.6, 1.6, a, 0, 0, 0);
  stripedCone(k, 4.3, 2.6, a, b, 0, 7.9, 0, L ? 4 : 5);
  if (!L) k.ball(0.45, b, 0, 10.2, 0, { seg: 4 });
}
registerItem('cafetable', { r: 4.6, h: 11, label: 'Cafe table' },
  [k => cafe(k, RED, WHITE), k => cafe(k, TEAL, CREAM), k => cafe(k, 0xf0a52c, WHITE)]);

// ---- Park furniture -------------------------------------------------------------
function bench(k, c, d) {
  const L = k.lite;
  if (L) { k.box(10.4, 0.6, 3.2, c, 0, 2, 0.2); k.box(10.4, 2.6, 0.5, c, 0, 2.6, -1.7, { rx: -0.18 }); k.box(9, 2, 1.6, IRON, 0, 0, 0); return; }
  for (const z of [-0.8, 0.25, 1.3]) k.box(10.4, 0.5, 0.85, z === 0.25 ? d : c, 0, 2.1, z);
  k.box(10.4, 0.95, 0.45, c, 0, 2.9, -1.6, { rx: -0.2 }); k.box(10.4, 0.95, 0.45, d, 0, 4.05, -1.85, { rx: -0.2 });
  for (const x of [-4, 4]) { k.box(0.7, 2.1, 3, IRON, x, 0, 0.2); k.box(0.7, 3, 0.5, IRON, x, 2, -2, { rx: -0.2 }); k.box(0.8, 0.45, 2.8, IRON, x, 3.4, 0.1); }
}
registerItem('bench2', { r: 5.5, h: 5, label: 'Bench' }, [k => bench(k, 0xc98a4b, 0xb0733a), k => bench(k, 0x3f9d80, 0x34866c)]);

registerItem('picnic', { r: 5.6, h: 5, label: 'Picnic table' }, [k => {
  const L = k.lite;
  k.box(8.6, 0.6, 4, WOOD_L, 0, 3.4, 0);
  for (const z of [-3.3, 3.3]) k.box(8.6, 0.6, 1.6, WOOD, 0, 1.9, z);
  if (L) { k.box(5, 0.2, 4.1, RED, 0, 4, 0); k.box(1.4, 3.4, 6.4, WOOD_D, -2.8, 0, 0, { taper: 0.5 }); k.box(1.4, 3.4, 6.4, WOOD_D, 2.8, 0, 0, { taper: 0.5 }); return; }
  for (const x of [-3, 3]) { k.box(0.6, 3.4, 0.7, WOOD_D, x, 0, 1.7, { rx: -0.35 }); k.box(0.6, 3.4, 0.7, WOOD_D, x, 0, -1.7, { rx: 0.35 }); k.box(0.6, 0.6, 6.8, WOOD_D, x, 1.4, 0); }
  k.box(6, 0.2, 4.2, RED, 0, 4, 0);               // checked cloth
  for (const x of [-2.2, -0.7, 0.8, 2.3]) k.box(0.55, 0.24, 4.25, WHITE, x, 4, 0);
  for (const z of [-1.2, 0.2, 1.5]) k.box(6.05, 0.26, 0.5, WHITE, 0, 4, z);
  k.box(1.7, 0.9, 1.2, 0xb5702f, 1.5, 4.2, -0.5, { ry: 0.3, topColor: 0xe0a55a });
  k.cyl(0.8, 0.8, 0.2, SKY, -1.5, 4.25, 0.7, { seg: 7 }); k.ball(0.4, ORANGE, -1.5, 4.3, 0.7, { seg: 4 });
}]);

/** Heap of leaf balls: [r, color, x, y, z, squash, extra]. Lite has fewer
 *  sides and leaves out the extra ones. */
function crown(k, list, seg) {
  for (const [r, c, x, y, z, sy] of k.lite ? list.filter(l => !l[6]) : list)
    k.ball(k.lite ? r * 1.1 : r, c, x, y, z, { seg: k.lite ? (r > 5.5 ? 5 : 4) : seg, sy: sy || 1 });
}
function trunk(k, rTop, rBottom, h, color) {
  if (k.lite) k.box(rBottom * 1.7, h, rBottom * 1.7, color, 0, 0, 0);
  else k.cyl(rTop, rBottom, h, color, 0, 0, 0, { seg: 6 });
}
registerItem('shrub', { r: 5, h: 7, label: 'Bush' }, [
  k => { crown(k, [[3.5, LEAF_D, -1, 0, -0.6, 0.92], [2.8, LEAF, 2, -0.1, 0.9], [2.3, LEAF, -1.8, 0, 2.4], [2.2, LEAF_L, 0.2, 3, 0.2, 0.9]], 7);
    if (!k.lite) for (const [x, y, z] of [[2.2, 5, 1.7], [-1.9, 3.8, 3.2], [-0.4, 6.6, 0.8], [3.7, 3.2, 2.2]]) k.box(0.8, 0.8, 0.8, RED, x, y, z, { ry: 0.6, rx: 0.5 }); },
  k => { crown(k, [[3.2, 0x3f8f57, 1.2, 0, -1], [3, 0x4fa564, -1.6, 0, 0.6], [2.2, 0x4fa564, 1.6, -0.1, 2.3], [2.1, 0x7cc77f, 0, 3.1, 0, 0.9]], 7);
    if (!k.lite) for (const [x, y, z] of [[-2, 5.4, 1.6], [2.4, 3.5, 3.2], [1.9, 5.5, -0.6], [-3.6, 3.6, 1.6]]) k.box(0.95, 0.7, 0.95, PINK_L, x, y, z, { ry: 0.5 }); },
]);

function flowerbed(k, cols, heart) {
  const L = k.lite;
  k.cyl(5.5, 5.8, 0.9, 0xe2d8c3, 0, 0, 0, { seg: L ? 6 : 12, topColor: SOIL });
  if (L) {
    for (const s of [-1, 1]) { k.box(3.4, 1.6, 3.4, cols[0], s * 2.7, 0.8, -1.4, { taper: 0.6 }); k.box(3.4, 1.6, 3.4, cols[1], s * 1.9, 0.8, 2.7, { taper: 0.6 }); }
    k.box(2.4, 2, 2.4, heart, 0, 0.8, 0.2, { taper: 0.6 });
    return;
  }
  const n = 8;
  for (let i = 0; i < n; i++) {
    const t = i / n * PI * 2;
    k.ball(1.45, cols[i % cols.length], Math.sin(t) * 3.75, 0.45, Math.cos(t) * 3.75, { seg: 5, sy: 0.75 });
  }
  k.ball(2.3, LEAF, 0, 0.1, 0, { seg: 5, sy: 0.7 });
  k.ball(1.4, heart, 0, 1.5, 0, { seg: 5, sy: 0.6 });
}
registerItem('flowerbed', { r: 6, h: 3, label: 'Flower bed' }, [
  k => flowerbed(k, [0xe8433a, 0xf6c933], WHITE), k => flowerbed(k, [0x8d5bd0, PINK], 0xf6c933), k => flowerbed(k, [0xf28a2c, 0xf7e9c8], RED)]);

registerItem('statue', { r: 6, h: 18, label: 'Statue' }, [k => {
  const L = k.lite, B = 0x4fa08c, B2 = 0x67b8a2;
  k.cyl(5.6, 5.8, 1.1, 0xd8cfbc, 0, 0, 0, { seg: L ? 6 : 8 });
  if (!L) k.cyl(4.5, 4.7, 1, 0xc6bca7, 0, 1.1, 0, { seg: 8 });
  k.box(5, 5, 5, 0xe4dbc8, 0, L ? 1 : 2, 0, { taper: 0.9 });
  if (!L) k.box(5.6, 0.8, 5.6, 0xc6bca7, 0, 6.6, 0);
  const y = L ? 6 : 7.4;
  if (L) { k.box(2.4, 7, 3, B, 0, y, 0, { taper: 1.1 }); k.ball(1.4, B2, 0, y + 6.8, 0, { seg: 4 }); k.box(0.9, 4.2, 0.9, B, 2, y + 6, 0, { rz: -0.4 }); return; }
  k.box(1.2, 3.4, 1.4, B, -0.8, y, 0); k.box(1.2, 3.4, 1.4, B, 0.8, y, 0.4);
  k.box(3.1, 3.6, 2, B, 0, y + 3.1, 0, { bevel: 0.5 });
  k.box(3.6, 5.2, 0.6, B2, -0.2, y + 0.7, -1.4, { rx: 0.18 });          // cape
  k.ball(1.25, B2, 0, y + 6.4, 0, { seg: 7 });
  k.box(0.9, 3.4, 0.9, B, 2.1, y + 5, 0.3, { rz: -0.5 }); k.box(0.9, 2.8, 0.9, B, -2, y + 3.6, 0.4, { rz: -0.35 });
  k.cyl(0, 1, 1.7, MUSTARD, 3, y + 8.2, 0.3, { seg: 5 });                // torch
  k.box(2.4, 1.2, 0.25, MUSTARD, 0, 4, 2.5);
}]);

registerItem('trampoline', { r: 6.5, h: 5, label: 'Trampoline' }, [k => {
  const L = k.lite, seg = L ? 8 : 12;
  k.cyl(6.1, 6.1, 0.7, 0x2f7fd0, 0, 3.4, 0, { seg }); k.cyl(4.9, 4.9, 0.25, BLACK, 0, 4, 0, { seg });
  if (L) { k.cyl(5, 5, 3.3, 0x5d666e, 0, 0, 0, { seg: 5 }); return; }
  k.cyl(1.7, 1.7, 0.2, MUSTARD, 0, 4.1, 0, { seg: 5 });
  for (let i = 0; i < 6; i++) { const t = (i + 0.5) / 6 * PI * 2, x = Math.sin(t) * 5.6, z = Math.cos(t) * 5.6;
    k.box(0.6, 3.5, 0.6, STEEL, x, 0, z); k.box(1.9, 0.75, 1.5, i % 2 ? RED : MUSTARD, x, 3.42, z, { ry: t }); }
}]);

registerItem('foodcart', { r: 7, h: 13, label: 'Food cart' }, [
  k => { const L = k.lite;                        // hot dogs
    k.box(9, 4.6, 5, 0xd8432f, 0, 2, -0.4, L ? null : { bevel: 0.4 });
    k.box(9.8, 0.5, 5.8, WHITE, 0, 6.5, -0.2);
    awning(k, 11, 7.4, 6, RED, WHITE, 0, 10, 0.1, 0.14);
    // giant hot dog on the roof
    k.cyl(0.95, 0.95, 5.2, 0xe2a45a, -0.4, 8.7, 0, { rz: PI / 2, seg: 6 }); k.cyl(0.75, 0.75, 6.6, 0xb5432a, -0.4, 9, 0.35, { rz: PI / 2, seg: 6 });
    if (L) { k.box(7, 2, 3.4, BLACK, 0, 0, 0); return; }
    k.box(5.2, 0.3, 0.3, 0xf6cc3c, -0.4, 13, 0.4);
    for (const x of [-4.4, 4.4]) k.box(0.5, 3.1, 0.5, STEEL, x, 6.8, 2.2); for (const x of [-4.4, 4.4]) k.box(0.5, 3.7, 0.5, STEEL, x, 6.8, -2.4);
    for (const x of [-2.8, 2.8]) k.cyl(1.7, 1.7, 0.7, BLACK, x, 1.35, 2.3, { rx: PI / 2, seg: 8 });
    k.box(6, 1.5, 0.3, MUSTARD, 0, 4, 2.15); },
  k => { const L = k.lite;                        // ice cream
    k.box(9, 4.6, 5, 0x3fb5ac, 0, 2, -0.4, L ? null : { bevel: 0.4 });
    k.box(9.8, 0.5, 5.8, WHITE, 0, 6.5, -0.2);
    awning(k, 11, 7.4, 6, 0xf58fb2, WHITE, 0, 9.6, 0.1, 0.14);
    k.cyl(1.35, 0.7, 1.2, 0xd99a4e, -0.2, 10, 0, { seg: 6 }); k.ball(1.45, 0xfff0d0, -0.2, 10.6, 0, { seg: 6, sy: 0.8 });
    if (L) { k.box(7, 2, 3.4, BLACK, 0, 0, 0); return; }
    k.box(0.7, 0.7, 0.7, RED, -0.2, 12.4, 0, { ry: 0.6 });
    for (const x of [-4.4, 4.4]) k.box(0.5, 2.7, 0.5, WHITE, x, 6.8, 2.2); for (const x of [-4.4, 4.4]) k.box(0.5, 3.3, 0.5, WHITE, x, 6.8, -2.4);
    for (const x of [-2.8, 2.8]) k.cyl(1.7, 1.7, 0.7, 0xf58fb2, x, 1.35, 2.3, { rx: PI / 2, seg: 8 });
    k.box(6, 1.5, 0.3, WHITE, 0, 4, 2.15); },
]);

registerItem('slide', { r: 7.5, h: 11, label: 'Slide' }, [k => {
  const L = k.lite;
  k.box(5, 0.7, 5, WOOD_L, -3, 4.8, 0);
  k.hip(5.4, 2.6, 5.4, RED, -3, 8.4, 0, { over: 0.4 });
  if (L) k.box(4, 8.4, 4, MUSTARD, -3, 0, 0);
  else {
    for (const x of [-5.1, -0.9]) for (const z of [-2.1, 2.1]) k.box(0.7, 8.6, 0.7, MUSTARD, x, 0, z);
    k.box(5, 1.5, 0.4, TEAL, -3, 5.6, -2.3); k.box(5, 1.5, 0.4, TEAL, -3, 5.6, 2.3); k.ball(0.55, MUSTARD, -3, 10.2, 0, { seg: 4 });
    for (const y of [1, 2.4, 3.8]) k.box(0.4, 0.45, 2.6, RED, -5.9, y, 0);                       // ladder
    for (const z of [-1.4, 1.4]) k.box(0.4, 6.6, 0.4, RED, -5.9, 0, z);
  }
  const s = -0.62;                                // chute, with raised sides and a flat end
  k.box(7, 0.5, 3, 0x2f8fe0, 2.1, 2.6, 0, { rz: s }); k.box(2.3, 0.5, 3, 0x2f8fe0, 5.9, 0.35, 0);
  if (!L) for (const z of [-1.6, 1.6]) k.box(7, 1.2, 0.4, 0x5db4f5, 2.1, 2.6, z, { rz: s });
}]);

function pool(k, w, d, ring) {
  const L = k.lite, out = (W, D, c) => [[-W + c, -D], [W - c, -D], [W, -D + c], [W, D - c], [W - c, D], [-W + c, D], [-W, D - c], [-W, -D + c]];
  k.prism(out(w, d, 2.6), 0.9, 0xeee3cc, 0, 0, 0);
  k.prism(out(w - 1.2, d - 1.2, 2.2), 0.2, 0x2f93d2, 0, 0.8, 0); k.prism(out(w - 2.1, d - 2.1, 2), 0.2, 0x4fb9ea, 0, 0.88, 0);
  if (L) { k.cyl(1.5, 1.5, 0.7, ring, 2.4, 1, 0.6, { seg: 6 }); return; }
  k.cyl(1.7, 1.7, 0.7, ring, 2.4, 1, 0.9, { seg: 10 }); k.cyl(0.8, 0.8, 0.12, 0x4fb9ea, 2.4, 1.66, 0.9, { seg: 7 });   // swim ring
  k.box(3.6, 0.45, 1.7, MUSTARD, -2.6, 1.05, -0.9, { ry: 0.35 }); k.box(0.8, 0.35, 1.5, WHITE, -4, 1.45, -0.4, { ry: 0.35 });  // air bed
  for (const z of [-0.8, 0.8]) { k.box(0.35, 2.4, 0.35, STEEL, -w + 1.1, 0.3, z); k.box(1.7, 0.35, 0.35, STEEL, -w + 1.7, 2.5, z); k.box(0.35, 1.8, 0.35, STEEL, -w + 2.4, 0.9, z); }
  k.box(2.4, 0.4, 1.5, WHITE, w - 1.2, 1.5, -1.6); k.box(1, 0.9, 1.2, STONE, w - 0.7, 0.8, -1.6);   // diving board
}
registerItem('pool', { r: 9.5, h: 3, label: 'Pool' }, [k => pool(k, 8.4, 5.4, PINK), k => pool(k, 7.6, 6.2, 0xff8a3c)]);

registerItem('stall2', { r: 8, h: 13, label: 'Market stall' }, [
  k => stall(k, 0x3f9d4f, WHITE, [0xe23b2c, 0xf5a623, 0x7bc043, 0xf3d13c]),
  k => stall(k, 0xe8553c, CREAM, [0xf0c98a, 0xd99a50, 0xf6e3b6, 0xc7803c]),
  k => stall(k, 0x2f7fc4, WHITE, [0xe0608f, 0xf6c933, 0x9460c8, 0xf6f1e4]),
]);
function stall(k, a, b, goods) {
  const L = k.lite;
  awning(k, 13, 7, 5, a, b, 0, 10.6, -0.8, 0.3);
  k.box(12, 2.8, 4.2, WOOD, 0, 0, 2.3, L ? null : { topColor: WOOD_D });
  k.box(11.8, 9, 0.5, WOOD_D, 0, 0, -3.4);
  if (L) { k.box(11, 1, 3, goods[0], 0, 2.8, 2.6); return; }
  for (const x of [-5.8, 5.8]) k.box(0.6, 9.6, 0.6, WOOD_D, x, 0, 2.3);
  goods.forEach((c, i) => {                       // a crate of each, tipped to the front
    const x = -4.35 + i * 2.9;
    k.box(2.6, 1.3, 4.3, WOOD_L, x, 2.6, 2.6, { rx: 0.24, topColor: WOOD_D });
    for (const [dx, z, y] of [[-0.6, 3.6, 3.1], [0.6, 3.1, 3.2], [-0.3, 1.8, 3.55]])
      k.cyl(0.55, 0.9, 1.1, c, x + dx, y, z, { seg: 5, rx: 0.24 });
  });
  k.box(3.4, 1.8, 0.3, WHITE, 0, 0.6, 4.5);                          // price board
}

registerItem('hedge', { r: 8, h: 6, label: 'Hedge' }, [k => {
  const L = k.lite;
  if (L) { k.box(14.6, 5, 4.2, LEAF_D, 0, 0, 0, { topColor: LEAF }); return; }
  k.box(14.8, 0.8, 4.8, SOIL, 0, 0, 0);
  k.box(14.2, 4.2, 4.2, LEAF_D, 0, 0.3, 0, { bevel: 0.8, topColor: LEAF });
  [[-5.4, 3.1, LEAF], [-1.9, 3.4, 0x5fae43], [1.8, 3.1, LEAF], [5.4, 3.4, 0x5fae43]].forEach(([x, y, c]) =>
    k.ball(2.2, c, x, y - 0.6, 0, { seg: 7, sy: 0.8 }));
  for (const [x, y, z, c] of [[-6.1, 3.2, 2.1, PINK], [-3.6, 2.2, 2.2, WHITE], [-0.6, 3.3, 2.1, PINK], [2.4, 2.3, 2.2, WHITE], [5.3, 3.4, 2.1, PINK], [-4.6, 5.6, 0.9, WHITE], [1.4, 5.6, 0.8, PINK], [4.6, 5.9, 0.5, WHITE]])
    k.box(0.85, 0.85, 0.7, c, x, y, z, { rz: 0.6 });
}]);

registerItem('busstop', { r: 8.5, h: 12, label: 'Bus stop' }, [k => {
  const L = k.lite, c = 0x2f7fc4;
  k.box(14, 0.6, 5.6, 0xd6cdb9, 0, 0, 0);
  k.box(14.4, 0.9, 6.6, c, 0, 9.6, 0, { bevel: 0.35 });
  k.box(12, 6.6, 0.4, 0x9fd8ee, 0, 2, -2.3);
  k.box(8, 0.6, 1.7, WOOD_L, -1, 2.6, -1);
  k.box(0.6, 11.6, 0.6, IRON, 7.5, 0, 1.6);
  k.box(0.5, 2.6, 2.6, MUSTARD, 7.5, 9.4, 1.6);
  if (L) { k.box(12, 9, 0.3, IRON, 0, 0.6, -2.7, { taper: 1 }); return; }
  k.box(10.6, 0.25, 3.6, 0x9fd8ee, 0, 10.45, 0); for (const x of [-3.5, 0, 3.5]) k.box(0.45, 0.35, 3.8, WHITE, x, 10.45, 0);   // skylight
  for (const x of [-6.4, 6.4]) { k.box(0.6, 9.2, 0.6, IRON, x, 0.5, -2.4); k.box(0.5, 9.2, 0.5, IRON, x, 0.5, 2.2); }
  k.box(0.35, 6, 3.4, 0xf0683c, -6.4, 2.4, -0.2); k.box(0.45, 2.6, 2.4, 0xfbe3a8, -6.4, 4.6, -0.2);              // poster
  for (const x of [-4, 2]) k.box(0.6, 2.1, 1.2, IRON, x, 0.5, -1);
  k.box(0.6, 1, 1.6, NAVY, 7.5, 10.3, 1.6);
}]);

registerItem('billboard', { r: 9, h: 24, label: 'Billboard' }, [
  k => billboard(k, 0x59c2e8, 0xffd23f, 0x2f9c6a, 0x7cc85a), k => billboard(k, 0xf58a4b, 0xffe9a8, 0x6a3f8f, 0xb8487f),
]);
function billboard(k, sky, sun, back, front) {
  const L = k.lite, t = { rx: -0.16 };
  for (const x of L ? [0] : [-4.5, 4.5]) { k.box(1.2, 12.5, 1.2, IRON, x, 0, -0.6); if (!L) k.box(2.2, 0.8, 2.2, STONE_D, x, 0, -0.6); }
  k.box(17, 11, 1, 0x3c4754, 0, 12, -0.4, t); k.box(15.8, 9.8, 0.3, sky, 0, 12.6, 0.2, t);
  if (!L) k.box(13, 0.5, 2, STEEL, 0, 11.4, 1.2);
  k.cyl(2.2, 2.2, 0.3, sun, 3.6, 18.4, 0.35, { rx: PI / 2 - 0.16, seg: L ? 6 : 12 });
  const hill = (w, h, c, x, z) => k.gable(0.3, h, w, c, x, 12.8, z, { ry: PI / 2, endColor: c });
  if (L) { k.box(15.6, 3, 0.3, front, 0, 12.8, 0.8); return; }
  hill(10, 6, back, -2.7, 0.75); hill(8, 4.4, back, 3.6, 0.8); hill(7.5, 3.6, front, -4, 1.05); hill(8.6, 3, front, 1.8, 1.05);
  k.box(15.8, 0.8, 0.3, front, 0, 12.7, 1, t);
  for (const x of [-4, 0, 4]) k.box(1, 0.5, 1, MUSTARD, x, 11.9, 1.8);
}

// ---- Trees -------------------------------------------------------------------------
registerItem('treeround', { r: 8.5, h: 30, label: 'Tree' }, [
  k => { trunk(k, 1.4, 2.1, 11, TRUNK);
    crown(k, [[7.2, LEAF_D, -0.6, 7.4, -0.4, 0.92], [4.8, LEAF, 2.7, 9.6, 2.2, 1, true], [5.4, LEAF, -1.8, 14.6, 1.4], [4.7, LEAF_L, 1.4, 20, -0.4]], 7); },
  k => { trunk(k, 1.3, 2, 10, 0x8d6038);
    crown(k, [[6.4, 0x5b9c2c, -1.8, 8, 1, 0.9], [6, 0x6bb034, 2.2, 10.4, -1.2, 0.95, true], [5, 0x6bb034, -1, 15.8, 0.6], [3.9, 0x97cc4c, 0.8, 21.6, 0.4]], 7); },
  k => { trunk(k, 1.5, 2.2, 12, 0x74492c);     // autumn-gold
    crown(k, [[6.8, 0xd98324, 0.4, 8.2, 0.4, 0.9], [4.8, 0xe89c2c, -3, 12, 1.8, 1, true], [5.2, 0xe89c2c, 1.8, 15, -1], [4.5, 0xf6c044, -0.4, 20.4, 0.8]], 7); },
]);

function pine(k, tiers, a, b, tw) {
  const L = k.lite, seg = L ? 6 : 8;
  k.cyl(1.2, 1.7, 6, TRUNK, 0, 0, 0, { seg: 5 });
  tiers.forEach(([r, h, y], i) => {
    const o = { seg, ry: i * tw }, lean = L ? 0 : (i % 2 ? 0.35 : -0.35);
    k.cyl(0, r, h, i % 2 ? b : a, lean, y, -lean, o);
    if (!L && i < tiers.length - 1) k.cyl(0, r * 0.78, h * 0.6, i % 2 ? a : b, lean, y + h * 0.42, -lean, { seg: 7, ry: i * tw + 0.3 });
  });
}
registerItem('treepine', { r: 7.5, h: 34, label: 'Pine tree' }, [
  k => pine(k, [[7, 12, 4], [6, 11, 10.5], [4.8, 10, 17], [3.4, 10, 23.5]], 0x24704a, 0x3a9160, 0.45),
  k => pine(k, [[6.6, 14, 4], [5.2, 13, 12], [3.7, 13, 20.5]], 0x2f7f5c, 0x54a877, 0.6),
]);

registerItem('treeblossom', { r: 8, h: 26, label: 'Blossom tree' }, [
  k => { trunk(k, 1.2, 1.9, 9, 0x6e4636);
    crown(k, [[6, PINK_D, -1.4, 7, 0.4, 0.88], [5, 0xec7ba3, 2.8, 8.6, 1.6, 0.92, true], [4.8, 0xf08db0, -1.6, 13, -1], [4, 0xf7a3c0, 1, 17.4, 0.8]], 7); },
  k => { trunk(k, 1.2, 1.9, 9, 0x5f4034);
    crown(k, [[5.8, 0xcf6f9e, 1.4, 7.2, -0.6, 0.88], [5, 0xe58db4, -2.8, 8.4, 1.6, 0.92, true], [4.6, 0xeb9abd, 1.6, 12.8, 1], [4.1, 0xf5b2ce, -0.8, 17.4, -0.6]], 7); },
]);

// ---- Park centrepieces ---------------------------------------------------------------
registerItem('fountain2', { r: 14, h: 14, label: 'Fountain' }, [k => {
  const L = k.lite, W = 0xf1e7d3, D = 0xcdbf9f, seg = L ? 8 : 14;
  k.cyl(13.4, 13.8, 0.8, D, 0, 0, 0, { seg });
  k.lathe([[12.1, 0], [12.7, 2.6]], W, 0, 0.8, 0, { seg });
  k.cyl(11.3, 11.3, 0.25, WATER, 0, 3.3, 0, { seg });
  if (!L) { k.cyl(8, 8, 0.2, 0x79cdf0, 0, 3.45, 0, { seg: 10 }); k.cyl(6.6, 6.6, 0.2, 0xd6f3fd, 0, 3.55, 0, { seg: 10 }); }
  k.cyl(1.8, 3, 4.2, W, 0, 3.3, 0, { seg: L ? 5 : 7 });
  k.lathe([[2, 0], [5.6, 1.6], [6, 2.2]], W, 0, 6.8, 0, { seg: L ? 7 : 10 }); k.cyl(5.2, 5.2, 0.2, WATER_L, 0, 8.95, 0, { seg: L ? 7 : 10 });
  k.cyl(0.9, 1.5, 2.6, W, 0, 8.8, 0, { seg: 5 });
  k.lathe([[0.9, 0], [2.9, 1.3]], TEAL, 0, 10.9, 0, { seg: L ? 6 : 8 });
  k.ball(1.75, 0xd6f3fd, 0, 11.5, 0, { seg: L ? 4 : 6, sy: 0.7 });
  if (L) return;
  for (let i = 0; i < 8; i++) {                   // streams off the rim
    const t = i / 8 * PI * 2;
    k.box(0.7, 5.3, 0.4, 0xe6f8ff, Math.sin(t) * 6.15, 3.6, Math.cos(t) * 6.15, { ry: t });
  }
}]);

registerItem('bandstand', { r: 13, h: 20, label: 'Bandstand' }, [k => {
  const L = k.lite, n = L ? 6 : 8;
  k.cyl(12.3, 12.7, 1.2, 0xd6cab2, 0, 0, 0, { seg: n }); k.cyl(11.2, 11.4, 1.6, WHITE, 0, 1.1, 0, { seg: n, topColor: WOOD_L });
  if (!L) k.box(6, 1.3, 3, 0xe5dac4, 0, 0, 11, null);
  k.cyl(11.6, 11.6, 0.9, WHITE, 0, 10.6, 0, { seg: n });
  stripedCone(k, 12.6, 6.4, 0xd8432f, WHITE, 0, 11.4, 0, L ? 4 : 8);
  k.cyl(1.6, 1.9, 1.6, WHITE, 0, 16.2, 0, { seg: L ? 5 : 8 }); k.cyl(0, 2.5, 2, 0xd8432f, 0, 17.6, 0, { seg: L ? 5 : 8 });
  if (L) { for (let i = 0; i < 6; i++) { const t = (i + 0.5) / 6 * PI * 2; k.box(0.9, 8, 0.9, WHITE, Math.sin(t) * 10, 2.6, Math.cos(t) * 10); } return; }
  k.ball(0.55, MUSTARD, 0, 19.1, 0, { seg: 4 });
  for (let i = 0; i < 8; i++) {
    const t = i / 8 * PI * 2 + PI / 8, m = t + PI / 8;
    k.box(0.8, 8, 0.8, WHITE, Math.sin(t) * 10.3, 2.6, Math.cos(t) * 10.3, { ry: t });
    if (i !== 7) k.box(7.4, 0.5, 0.45, TEAL, Math.sin(m) * 9.6, 5, Math.cos(m) * 9.6, { ry: m });
    if (i !== 7) k.box(7.4, 1.3, 0.3, TEAL, Math.sin(m) * 9.6, 2.9, Math.cos(m) * 9.6, { ry: m });
  }
}]);

})();
