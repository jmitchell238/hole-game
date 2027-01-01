// Island items: beach, jungle, village, boats and landmarks. Drawn with js/kit.js.
// Sizes follow docs/superpowers/plans/2026-12-31-stage-5-four-maps.md.
//
// People, animals and boats look along +x; everything else faces +z. (The crab
// faces +z too, since a crab walks sideways.) What swims or floats is drawn as
// if the water line is y = 0, so only the part above the water is there.
(function () {
'use strict';

const PI = Math.PI, HALF = PI / 2;
const PALM = 0x3f9a46, PALM_L = 0x6fbf4a, PALM_D = 0x2c7a3c, SAND = 0xf0d08a, SAND_D = 0xd9b064;
const BAMBOO = 0xc99a50, THATCH = 0xcf9d45, WHITE = 0xf6f1e4, CREAM = 0xf3e2b8, CORAL = 0xf0715a;
const PINK = 0xe0508a, YELLOW = 0xf4c542, LAGOON = 0x22a7b8, ROCK = 0x5a4a48, LAVA = 0xff7a2a;
const WOOD = 0xa8693a, WOOD_L = 0xc98d52, WOOD_D = 0x74452a, BARK = 0xb07f4c, BARK_D = 0x8f6238;
const BLACK = 0x2b2c34, NAVY = 0x2b4a78, ORANGE = 0xf08a2c, RED = 0xd9432f, GREY = 0x9fb0bb, SKY = 0x58bde0;
const FOAM = 0xe4f7fb, VIOLET = 0x8d5fc4, CHROME = 0xd3dade;
const BRIGHT = [CORAL, LAGOON, YELLOW, PINK, 0x3f7fd0, 0x7cc04a, VIOLET, ORANGE];

// ---- Shared pieces -----------------------------------------------------------
/** Round bar from a to b ([x, y, z]), r0 thick at a and r1 at b. */
function rod(k, a, b, r0, r1, color, o) {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dy, dz);
  const t = Object.assign({ rz: -Math.asin(dx / l), rx: Math.atan2(dz, dy) }, o);
  const x = (a[0] + b[0]) / 2, y = (a[1] + b[1]) / 2 - l / 2, z = (a[2] + b[2]) / 2;
  if (t.box) k.box(r0 * 2, l, r0 * 2, color, x, y, z, t); else k.cyl(r1, r0, l, color, x, y, z, t);
}
/** The same bar with four flat sides. */
function stick(k, a, b, w, color, o) { rod(k, a, b, w / 2, w / 2, color, Object.assign({ box: true }, o)); }

/** A side outline [[x, y], ...] pulled across the width: hulls, sails, fins. */
function side(k, pts, width, color, z, o) {
  return k.prism(pts.map(([x, y]) => [x, -y]), width, color, 0, -width / 2, z || 0, Object.assign({ rx: HALF }, o));
}
/** Front outline [[x, y], ...] standing at z, leaning back by `lean`, turned by ry about its middle. */
function front(k, pts, thick, color, x, y, z, o) {
  const ys = pts.map(p => p[1]), lo = Math.min(...ys), hi = Math.max(...ys), mid = (lo + hi) / 2, q = o || {};
  return k.prism(pts.map(([a, b]) => [a, mid - b]), thick, color, x, y + mid - thick / 2, z,
    { rx: HALF - (q.lean || 0), tint: q.tint });
}

/** Leaf that rises out of a crown and hangs down at the tip. t: which way it points. */
function leaf(k, x, y, z, t, len, w, color, o) {
  const q = o || {}, c = Math.cos(t), s = -Math.sin(t), up = q.up === undefined ? 0.3 : q.up, d = q.down === undefined ? 0.75 : q.down;
  if (k.lite || q.simple) {
    const a = (up - d) * 0.55, L = len * 0.96, h = w * 0.16;
    k.prism([[-L / 2, 0], [-L * 0.05, -w / 2], [L / 2, 0], [-L * 0.05, w / 2]], h, color,
      x + c * Math.cos(a) * L / 2, y + Math.sin(a) * L / 2 + len * 0.05, z + s * Math.cos(a) * L / 2, { ry: t, rz: a });
    return;
  }
  const a = len * 0.46, b = len * 0.62, h = w * 0.3, x1 = Math.cos(up) * a, y1 = Math.sin(up) * a, x2 = Math.cos(d) * b;
  k.gable(a, h, w * 0.94, color, x + c * x1 / 2, y + y1 / 2 - h / 2, z + s * x1 / 2, { ry: t, rz: up });
  k.prism([[-b / 2, -w / 2], [-b / 2, w / 2], [b / 2, 0]], h * 0.55, q.tip || color,
    x + c * (x1 + x2 / 2 - 0.1), y + y1 - Math.sin(d) * b / 2 - h * 0.2, z + s * (x1 + x2 / 2 - 0.1), { ry: t, rz: -d });
}

/** Palm on a bent trunk. o: bx, bz how far the top leans; n, m leaves below and on top. */
function palm(k, x, y, z, H, R, o) {
  const q = o || {}, bx = q.bx || 0, bz = q.bz || 0, n = k.lite ? 2 : q.parts || 3, r = q.r || H * 0.04;
  const at = u => [x + bx * u * u, y + H * u, z + bz * u * u];
  for (let i = 0; i < n; i++) {
    const a = at(i / n), b = at(Math.min(1, (i + 1.06) / n)), w = r * (1.35 - 0.55 * i / n);
    if (k.lite) stick(k, a, b, w * 1.8, BARK); else rod(k, a, b, w, w * 0.82, i % 2 ? BARK_D : BARK, { seg: 5 });
  }
  const [X, Y, Z] = at(1), lo = k.lite ? 5 : q.n || 6, hi = k.lite ? 3 : q.m === undefined ? 4 : q.m, t0 = q.turn || 0;
  for (let i = 0; i < lo; i++) leaf(k, X, Y - H * 0.01, Z, t0 + i / lo * PI * 2, R * (i % 2 ? 0.98 : 1.06), R * 0.42, i % 2 ? PALM : PALM_D, { down: 0.62, up: 0.16, tip: i % 2 ? 0x55ad48 : PALM });
  for (let i = 0; i < hi; i++) leaf(k, X, Y + R * 0.06, Z, t0 + 0.45 + i / hi * PI * 2, R * 0.8, R * 0.36, PALM_L, { up: 0.5, down: 0.3, tip: 0x8bd257 });
  // one solid crown in the cheap shapes: the smallest ones drop the single leaves
  if (k.lite) k.cyl(0, R * 0.88, R * 0.36, PALM, X, Y - R * 0.12, Z, { seg: 6 });
  if (!k.lite && !q.bare) for (const [a, b] of [[0.11, 0.1], [-0.08, 0.14]]) k.ball(R * 0.13, 0x7a4a26, X + a * R * 1.4, Y - R * 0.2, Z + b * R * 1.3, { seg: 4 });
}

/** Lump of rock: a squashed ball with few sides. */
function rock(k, r, color, x, y, z, sy, sx) { k.ball(r, color, x, y, z, { seg: k.lite ? 4 : 6, sy: sy || 0.8, sx: sx || 1 }); }

/** Five-petal hibiscus seen from above or from the front (rx). */
function flower(k, x, y, z, s, color, rx) {
  k.cyl(s, s * 0.55, s * 0.5, color, x, y, z, { seg: 5, rx: rx || 0 });
  if (!k.lite) k.box(s * 0.55, s * 0.55, s * 0.55, YELLOW, x, y + s * 0.35, z + (rx ? s * 0.3 : 0), { ry: 0.7 });
}

// Boat outlines seen from above, bow towards +x
function boat(L, W, bow, stern, lite) {
  const b = L * bow, s = W / 2 * stern, h = W / 2, e = L / 2;
  return lite ? [[-e, -s], [e - b, -h], [e, 0], [e - b, h], [-e, s]]
    : [[-e, -s], [-e * 0.4, -h], [e - b, -h], [e - b * 0.42, -h * 0.64], [e, 0], [e - b * 0.42, h * 0.64], [e - b, h], [-e * 0.4, h], [-e, s]];
}

// ---- People --------------------------------------------------------------------
// top: shirt color, or null for the item's paint color. shorts or skirt: color.
function person(k, p) {
  const L = k.lite, shirt = p.top == null ? 0xffffff : p.top, t = { tint: p.top == null };
  const low = p.skirt || p.shorts;
  // Left leg and right arm go forward together (+z is the left side)
  const leg = z => ({ swing: { x: 0, y: 2.9, a: z * 0.52 } });
  if (L) {
    for (const z of [1, -1]) k.box(1.5, 1.95, 1.1, p.skin, 0, 0.05, z * 0.7, leg(z));
    k.box(2.3, 1.7, 3.2, low, 0, 1.7, 0);
    k.box(2.4, 3.2, 4.4, shirt, 0, 3.2, 0, { tint: t.tint, taper: 0.8 });
    k.box(2.8, 3, 2.8, p.skin, 0.2, 6.3, 0);
    k.box(p.brim ? 4.6 : 3.3, 1.5, p.brim ? 4.6 : 3.3, p.hat || p.hair, -0.2, 8.4, 0, { taper: 0.65 });
    return;
  }
  for (const z of [1, -1]) k.box(1.1, 2.9, 1.15, p.skin, 0, 0.05, z * 0.75, leg(z));
  if (p.skirt) k.cyl(1.3, 2.3, 2.2, p.skirt, 0, 1.6, 0, { seg: 7 }); else k.box(2, 1.8, 3, p.shorts, 0, 1.6, 0);
  k.box(2.2, 3.3, 3.3, shirt, 0, 3.2, 0, { bevel: 0.7, tint: t.tint });
  for (const z of [1, -1]) k.box(1, 3, 1, p.skin, 0, 3.2, z * 2.05, { swing: { x: 0, y: 6.1, a: -z * 0.38 } });
  k.ball(1.75, p.skin, 0.25, 6.2, 0, { seg: 6 });
  if (!p.hat) k.ball(1.95, p.hair, -0.38, 6.7, 0, { seg: 6, sy: 0.9 });
}
function sunhat(k, straw, band) {
  if (k.lite) return;
  k.cyl(2.7, 2.8, 0.4, straw, 0.1, 8.1, 0, { seg: 8 }); k.cyl(1.5, 1.95, 1.6, band, 0.1, 8.4, 0, { seg: 6, topColor: straw });
}

registerItem('istourist', { r: 3, h: 10, label: 'Tourist' }, [
  k => { person(k, { skin: 0xf0bd94, hair: 0x5a3820, shorts: CREAM, hat: CREAM, brim: 1 }); sunhat(k, CREAM, NAVY);      // camera and sun hat
    k.box(0.9, 1.2, 1.5, BLACK, 1.5, 4.4, 0); },
  k => { person(k, { skin: 0x9a6540, hair: 0x2a1c14, skirt: YELLOW, hat: CREAM, brim: 1 }); sunhat(k, 0xe8c878, PINK); },
  k => { person(k, { skin: 0xe8b088, hair: 0xe0a83a, shorts: NAVY });                                                    // snorkel set
    if (!k.lite) { k.box(0.7, 1.2, 2.5, SKY, 1.75, 7.5, 0); k.box(0.45, 3, 0.45, YELLOW, 0.9, 7.2, 1.75); } },
  k => { person(k, { skin: 0x6e452b, hair: 0x2a1a16, shorts: CORAL });                                                   // towel round the neck
    if (!k.lite) k.ball(0.95, 0x2a1a16, -1.1, 8.1, 0, { seg: 4 }); k.box(2.5, 0.7, 3.6, WHITE, 0, 5.9, 0); },
  k => { person(k, { skin: 0xd99c6c, hair: 0x3a2318, skirt: WHITE });                                                    // flower in long hair
    k.box(1.1, 3.4, 3, 0x3a2318, -1.5, 5.2, 0); if (!k.lite) k.box(0.9, 0.9, 0.6, PINK, 0.5, 8.3, 1.5, { rz: 0.7 }); },
], { tints: [CORAL, LAGOON, YELLOW, PINK, 0x3f7fd0, 0x5aa83c, ORANGE, WHITE], clutter: true });

/** Swim ring round (0, 0), lying on the water. */
function ring(k, r, color, stripe, o) {
  k.lathe(k.lite ? [[r, 0], [r * 0.95, 1.1], [r * 0.5, 1.3]] : [[r * 0.92, 0], [r, 0.8], [r * 0.78, 1.45], [r * 0.5, 1.2]], color, 0, 0, 0, Object.assign({ seg: k.lite ? 6 : 7 }, o));
  if (!k.lite) for (let i = 0; i < 2; i++) { const t = -0.55 + i * 2.4; k.box(0.9, 1.5, r * 0.5, stripe, Math.sin(t) * r * 0.79, 0.1, Math.cos(t) * r * 0.79, { ry: t }); }
}
function bather(k, skin, hair, top) {
  const L = k.lite;
  k.box(1.5, 1.5, 2.2, top, -0.1, 0.6, 0);
  if (L) { k.box(1.9, 1.7, 1.9, skin, 0.1, 2, 0); k.box(2.1, 1, 2.2, hair, -0.2, 3, 0, { taper: 0.7 }); return; }
  k.ball(1.15, skin, 0.15, 1.7, 0, { seg: 5 }); k.ball(1.27, hair, -0.28, 1.95, 0, { seg: 5, sy: 0.82 });
  k.box(1.9, 0.55, 0.6, skin, 0.9, 1.35, 1.35, { ry: 0.35 }); k.box(1.9, 0.55, 0.6, skin, 0.9, 1.35, -1.35, { ry: -0.35 });
}
registerItem('isswimmer', { r: 3, h: 4, label: 'Swimmer' }, [
  k => { ring(k, 2.85, 0xffffff, WHITE, { tint: true }); bather(k, 0xf0bd94, 0x6a3c20, NAVY); },
  k => { ring(k, 2.85, 0xffffff, YELLOW, { tint: true }); bather(k, 0x8a5a38, 0x231a18, CORAL); if (!k.lite) k.box(0.3, 0.5, 1.9, BLACK, 1.25, 2.9, 0); },
  k => { ring(k, 2.55, YELLOW, WHITE); bather(k, 0xd99c6c, 0x2c1a14, PINK);      // duck ring
    k.ball(0.85, YELLOW, 2, 1.3, 0, { seg: k.lite ? 4 : 5 }); if (!k.lite) k.box(0.7, 0.3, 0.7, ORANGE, 2.75, 1.9, 0); },
], { tints: [CORAL, PINK, LAGOON, 0x7cc04a, ORANGE, VIOLET], clutter: true });

// ---- On the sand ------------------------------------------------------------------
registerItem('isshell', { r: 1.3, h: 1.4, label: 'Shell' }, [
  k => {                                          // scallop, its ribs fanned out
    if (k.lite) k.prism([[-0.3, 0.9], [0.3, 0.9], [1.15, -0.3], [0, -1], [-1.15, -0.3]], 0.5, CORAL, 0, 0.3, 0, { rx: 0.35 });
    else for (let i = -2; i <= 2; i++) rod(k, [i * 0.1, 0.2, 0.75], [Math.sin(i * 0.42) * 1.15, 0.85, 0.7 - Math.cos(i * 0.42) * 1.45], 0.16, 0.38, i % 2 ? 0xffb29c : CORAL, { seg: 5 });
    k.box(1.1, 0.4, 0.5, CREAM, 0, 0, 0.85); },
  k => {                                          // conch: whorls getting smaller towards the tip
    const L = k.lite; let x = 0.72;
    for (const [r, w, c] of L ? [[0.72, 0.9, 0xf7d6a4], [0.5, 1, CORAL]] : [[0.72, 0.62, 0xf7d6a4], [0.6, 0.5, CORAL], [0.44, 0.45, 0xf7d6a4], [0.28, 0.45, CORAL]]) { k.cyl(r * 0.72, r, w, c, x - w / 2, r * 1 - w / 2, 0, { rz: HALF, seg: L ? 5 : 6 }); x -= w * 0.92; }
    k.cyl(0.2, 0.72, 0.5, 0xf7d6a4, 0.92, 0.45, 0, { rz: -HALF, seg: L ? 5 : 6 }); k.box(0.95, 0.4, 0.6, PINK, 0.5, 0.25, 0.55, { rx: -0.5 }); },
], { clutter: true });

registerItem('isstarfish', { r: 1.5, h: 1, label: 'Starfish' }, [[CORAL, 0xffc79a], [ORANGE, 0xffe08a], [VIOLET, 0xf0b0e0]].map(([a, b]) => k => {
  for (let i = 0; i < 5; i++) {
    const t = i / 5 * PI * 2 + 0.25, s = Math.sin(t), c = Math.cos(t);
    rod(k, [s * 0.1, 0.36, c * 0.1], [s * 1.46, 0.16, c * 1.46], 0.46, k.lite ? 0 : 0.13, a, { seg: k.lite ? 3 : 4 });
    if (!k.lite) k.box(0.3, 0.2, 0.3, b, s * 0.76, 0.58, c * 0.76, { ry: t });
  }
  k.box(0.5, 0.25, 0.5, b, 0, 0.74, 0, { ry: 0.6 });
}), { clutter: true });

registerItem('iscoconut', { r: 1.4, h: 2.6, label: 'Coconut' }, [
  k => { k.ball(1.25, 0x8a5730, 0, 0, 0, { seg: 8 }); k.box(0.8, 0.7, 0.8, 0xc99a5c, -0.1, 2.1, -0.2, { taper: 0.4 });       // whole, three eyes
    if (!k.lite) for (const [x, y] of [[-0.38, 1.75], [0.38, 1.75], [0, 1.15]]) k.ball(0.24, 0x3d2413, x, y, 0.92 + (y < 1.5 ? 0.14 : 0), { seg: 4 }); },
  k => { const L = k.lite;                        // cut open as a drink
    k.lathe([[0.5, 0], [1.15, 0.45], [1.28, 1.1], [1.15, 1.5]], 0x7cb84a, 0, 0, 0, { seg: L ? 6 : 8 }); k.cyl(0.95, 0.95, 0.2, 0xfff8ea, 0, 1.42, 0, { seg: L ? 5 : 8 });
    k.box(0.25, 1.7, 0.25, RED, 0.5, 1.1, -0.2, { rz: -0.35 });
    if (!L) { k.cyl(0.02, 0.75, 0.45, PINK, -0.5, 2, -0.1, { seg: 6, rz: 0.3 }); k.box(0.5, 0.5, 0.25, YELLOW, 0.1, 1.5, 0.85, { rz: 0.5 }); } },
], { clutter: true });

registerItem('iscrab', { r: 1.8, h: 2.2, label: 'Crab' }, [[RED, 0xff9a78], [0x3f7fd0, 0x9ed0f5]].map(([a, b]) => k => {
  const L = k.lite;
  k.ball(1, a, 0, 0.35, 0, { seg: L ? 4 : 7, sx: 1.15, sy: 0.62, sz: 0.85 });
  for (const s of [-1, 1]) {
    k.box(0.68, 0.85, 0.55, b, s * 1.12, 0.8, 0.7, { rz: -s * 0.35 });              // claws up
    if (L) continue;
    k.box(0.5, 0.55, 0.45, WHITE, s * 0.38, 1.45, 0.35); k.box(0.26, 0.32, 0.2, BLACK, s * 0.34, 1.6, 0.56);
    for (const z of [0.15, -0.45]) k.box(0.85, 0.25, 0.28, a, s * 1.15, 0.2, z, { rz: -s * 0.5 });
  }
  if (L) k.box(2.7, 0.4, 0.9, a, 0, 0, -0.1);
}), { clutter: true });

registerItem('ispail', { r: 1.5, h: 3, label: 'Bucket and spade' }, [[RED, YELLOW], [0x2f8fe0, ORANGE], [PINK, 0x7cc04a]].map(([a, b]) => k => {
  const L = k.lite, seg = L ? 6 : 9;
  k.cyl(1.15, 0.85, 1.9, a, -0.15, 0, 0, { seg }); if (!L) k.cyl(1.25, 1.25, 0.3, b, -0.15, 1.7, 0, { seg });
  k.ball(1, SAND, -0.15, 1.3, 0, { seg: L ? 4 : 6, sy: 0.65 });
  stick(k, [0.45, 1.5, 0], [0.75, 2.9, -0.3], 0.3, b);
  if (!L) k.box(0.9, 0.3, 0.3, b, 0.75, 2.7, -0.3); k.box(0.7, 0.85, 0.2, b, 0.8, 0, 0.85, { rx: -0.35 });
}), { clutter: true });

function gull(k, x, y, z, s, spread) {
  const B = (w, h, d, c, a, b, e, o) => k.box(w * s, h * s, d * s, c, x + a * s, y + b * s, z + e * s, o);
  k.ball(0.85 * s, 0xffffff, x - 0.1 * s, y + 0.7 * s, z, { seg: k.lite ? 4 : 6, sx: 1.35, sy: 0.9 });
  k.ball(0.55 * s, 0xffffff, x + 0.85 * s, y + 1.9 * s, z, { seg: k.lite ? 4 : 5 });
  B(0.75, 0.28, 0.3, ORANGE, 1.55, 2.3, 0);
  if (k.lite) { B(1.5, 0.3, spread ? 3.2 : 1.9, GREY, -0.5, 1.55, 0); return; }
  B(0.5, 1, 0.5, 0xffffff, 0.65, 1.2, 0);
  if (spread) for (const q of [-1, 1]) { B(1.2, 0.25, 1, GREY, -0.15, 1.8, q * 0.9, { rx: -q * 0.5 }); B(0.5, 0.26, 0.5, BLACK, -0.35, 2.15, q * 1.45, { rx: -q * 0.5 }); }
  else for (const q of [-1, 1]) B(1.7, 0.8, 0.25, GREY, -0.35, 1.1, q * 0.72, { rx: q * 0.2, rz: -0.12 });
  B(0.8, 0.25, 0.7, BLACK, -1.3, 1.2, 0);
  for (const q of [-0.3, 0.3]) B(0.2, 0.9, 0.2, ORANGE, 0.05, 0, q);
}
registerItem('isgull', { r: 1.7, h: 3.2, label: 'Seagull' }, [k => gull(k, -0.05, 0, 0, 0.92), k => gull(k, 0, 0, 0, 0.9, true)], { clutter: true });

registerItem('isflipflops', { r: 1.5, h: 0.8, label: 'Flip-flops' }, [[PINK, YELLOW], [LAGOON, WHITE], [ORANGE, NAVY]].map(([a, b]) => k => {
  for (const s of [-1, 1]) {
    const o = { ry: s * 0.16 + 0.1 }, x = s * 0.64, z = s * 0.12;
    k.prism(k.lite ? [[-0.5, -1.1], [0.5, -1.1], [0.4, 1.05], [-0.4, 1.05]] : [[-0.34, -1.18], [0.34, -1.18], [0.55, -0.75], [0.4, 0.85], [0.2, 1.1], [-0.2, 1.1], [-0.4, 0.85], [-0.55, -0.75]], 0.35, a, x, 0, z, o);
    if (k.lite) { k.box(1, 0.35, 0.3, b, x, 0.3, z - 0.3, o); continue; }
    k.box(0.22, 0.3, 0.95, b, x - 0.25, 0.38, z - 0.15, { ry: 0.5 + o.ry, rx: -0.2 }); k.box(0.22, 0.3, 0.95, b, x + 0.25, 0.38, z - 0.15, { ry: -0.5 + o.ry, rx: -0.2 });
  }
}), { clutter: true });

registerItem('isbuoy', { r: 2.4, h: 7.5, label: 'Buoy' }, [[RED, WHITE], [0x2f9c5a, WHITE], [YELLOW, NAVY]].map(([a, b], i) => k => {
  const L = k.lite, seg = L ? 5 : 8;
  if (L) { k.cyl(2.35, 2.1, 1.2, a, 0, 0, 0, { seg }); k.cyl(1.2, 2.1, 2, b, 0, 1.2, 0, { seg }); k.cyl(0.6, 1.2, 2.2, a, 0, 3.2, 0, { seg }); k.box(1.4, 1.5, 1.4, 0xffe27a, 0, 5.4, 0); return; }
  k.cyl(2.35, 2.1, 1.2, a, 0, 0, 0, { seg }); k.cyl(1.5, 2.1, 1.3, b, 0, 1.2, 0, { seg }); k.cyl(1, 1.5, 1.3, a, 0, 2.5, 0, { seg });
  k.cyl(0.55, 1, 1.5, b, 0, 3.8, 0, { seg }); k.ball(0.95, i === 2 ? RED : 0xffe27a, 0, 5.1, 0, { seg: 5 }); k.cyl(0, 0.9, 0.7, a, 0, 6.8, 0, { seg: 5 });
}));

registerItem('istorch', { r: 1.7, h: 12, label: 'Torch' }, [k => {
  const L = k.lite;
  if (!L) k.cyl(0.8, 1.5, 0.7, SAND_D, 0, 0, 0, { seg: 7 });
  k.cyl(0.38, 0.45, 7.4, BAMBOO, 0, 0, 0, { seg: L ? 4 : 6 });
  if (!L) for (const y of [2.4, 4.8]) k.cyl(0.6, 0.6, 0.35, WOOD, 0, y, 0, { seg: 5 });
  k.cyl(1.35, 0.5, 2.1, WOOD, 0, 6.9, 0, { seg: L ? 4 : 7, topColor: 0xffc23a }); if (!L) k.cyl(1.5, 1.5, 0.4, BAMBOO, 0, 8.5, 0, { seg: 7, topColor: 0xffc23a });
  k.cyl(0, 1.15, 3.2, LAVA, 0, 8.8, 0, { seg: L ? 4 : 6 }); if (!L) { k.cyl(0, 0.75, 2, 0xffd84a, 0.45, 8.9, 0.5, { seg: 4, rz: -0.2 }); k.cyl(0, 0.6, 1.7, 0xffd84a, -0.55, 8.9, 0.45, { seg: 4, rz: 0.2 }); }
}]);

/** Surfboard standing on its tail, deck towards +z. */
const BOARD = [[-0.9, 0], [0.9, 0], [1.9, 2.2], [2.25, 5.2], [1.8, 9], [0.95, 11.9], [0, 13.2], [-0.95, 11.9], [-1.8, 9], [-2.25, 5.2], [-1.9, 2.2]];
function board(k, x, y, z, s, deco, o) {
  const pts = (k.lite ? [0, 1, 3, 4, 6, 8, 9] : BOARD.map((_, i) => i)).map(i => [BOARD[i][0] * s, BOARD[i][1] * s]), lean = (o && o.lean) || 0.14, t = { lean, tint: !(o && o.color) };
  front(k, pts, 0.55 * s, (o && o.color) || 0xffffff, x, y, z, t);
  const at = h => z + 0.42 * s - Math.tan(lean) * (h - 6.6 * s);                     // just in front of the deck at height h
  const bar = (w, h0, h1, c, dx) => k.box(w * s, (h1 - h0) * s, 0.25 * s, c, x + (dx || 0) * s, y + h0 * s, at((h0 + h1) / 2 * s), { rx: -lean });
  deco(bar, h => at(h * s));
}
registerItem('issurfboard', { r: 2.6, h: 14, label: 'Surfboard' }, [
  (k, bar) => { bar(0.5, 0.4, 12.4, WHITE); if (!k.lite) { bar(3.9, 3.6, 4.3, WHITE); bar(4.1, 4.9, 5.6, WHITE); } },
  (k, bar) => { bar(3.6, 7.4, 9, WHITE); bar(3.8, 2.8, 4.4, WHITE); if (!k.lite) { bar(3.8, 3.3, 3.9, NAVY); bar(3.6, 7.9, 8.5, NAVY); } },
  (k, bar, at) => { bar(3.9, 1.8, 2.6, WHITE); flower(k, 0, 6.2, at(6.9) + 0.1, 1.5, WHITE, HALF - 0.14); if (!k.lite) { flower(k, 0.5, 9.5, at(10) + 0.1, 0.85, YELLOW, HALF - 0.14); } },
].map(deco => k => {
  board(k, 0, 0.3, 0.2, 1.02, (bar, at) => deco(k, bar, at));
  k.cyl(1.2, 2.1, 1, SAND_D, 0, 0, 0.45, { seg: k.lite ? 5 : 8 });
}), { tints: BRIGHT });

registerItem('isturtle', { r: 3, h: 3, label: 'Turtle' }, [[0x3f8f4e, 0x8fcf5c, 0x9ab85a], [0x8a6a3a, 0xe0b050, 0x6fae6a]].map(([shell, spot, skin]) => k => {
  const L = k.lite;
  k.box(2.9, 0.6, 2.9, 0xe9d9a0, -0.35, 0.2, 0);
  k.ball(1.9, shell, -0.35, L ? 0.4 : 0.6, 0, { seg: L ? 4 : 7, sy: 0.62, sx: 1.05 });
  k.ball(0.75, skin, 2.1, 0.7, 0, { seg: L ? 4 : 5 });
  for (const s of [-1, 1]) {
    k.box(1.1, 0.35, 1.9, skin, 1, 0.15, s * 1.75, { ry: s * 0.5, rx: s * 0.1 });
    if (L) continue;
    k.box(0.8, 0.3, 1.1, skin, -1.75, 0.1, s * 1.35, { ry: -s * 0.6 }); k.box(0.25, 0.3, 0.25, BLACK, 2.5, 1.35, s * 0.45);
  }
  k.box(1.1, 0.35, 1.1, spot, -0.35, 2.68, 0, { ry: 0.6 });
  if (!L) for (const t of [0.8, 2.3]) k.box(0.8, 0.35, 0.8, spot, -0.35 + Math.cos(t) * 1.45, 1.9, Math.sin(t) * 1.4, { rx: Math.sin(t) * 0.6, rz: -Math.cos(t) * 0.6 });
}));

registerItem('issandcastle', { r: 4, h: 6, label: 'Sandcastle' }, [k => {
  const L = k.lite, S = 0xe0b25e, D = 0xc8923f;
  k.cyl(3.2, 3.9, 0.7, D, 0, 0, 0, { seg: L ? 4 : 7 }); k.box(3.9, 1.7, 3.9, S, 0, 0.6, 0, { topColor: D });
  for (const [x, z, c] of [[-1.9, 1.9, CORAL], [1.9, 1.9, LAGOON], [-1.9, -1.9, LAGOON], [1.9, -1.9, CORAL]].slice(0, L ? 2 : 4)) { if (L) k.box(1.6, 2.4, 1.6, S, x, 0.5, z); else { k.cyl(0.75, 1, 2.3, S, x, 0.5, z, { seg: 5 }); k.cyl(0, 1, 1.2, c, x, 2.8, z, { seg: 4 }); } }
  k.cyl(0.95, 1.35, 3, S, 0, 1.6, -0.2, { seg: L ? 4 : 6, topColor: D });
  if (!L) { k.box(1.1, 1.2, 0.3, 0x8a5a2c, 0, 0.6, 1.95); k.box(0.2, 1.6, 0.2, WOOD_D, 0, 4.5, -0.2); } k.box(1.3, 0.8, 0.2, CORAL, 0.7, 5.2, -0.2);
}]);

registerItem('isfern', { r: 4, h: 6, label: 'Fern' }, [
  k => { const n = k.lite ? 5 : 7;                // fern
    for (let i = 0; i < n; i++) leaf(k, 0, 0.3, 0, i / n * PI * 2, 4.2, 1.7, i % 2 ? PALM : PALM_D, { simple: true, up: 1.1, down: 0.5 });
    for (let i = 0; i < 3; i++) leaf(k, 0, 0.7, 0, i / 3 * PI * 2 + 0.5, 4.6, 1.8, PALM_L, { simple: true, up: 2, down: 0.1 }); if (!k.lite) k.cyl(0.6, 1, 1, PALM_D, 0, 0, 0, { seg: 5 }); },
  k => { const L = k.lite;                        // leafy clump with hibiscus
    for (const [r, c, x, y, z] of [[2.4, PALM_D, -0.9, 0, -0.7], [1.9, PALM, 1.4, 0, 0.4], [1.7, PALM_L, -0.6, 1.6, 0.4]]) k.ball(r, c, x, y, z, { seg: L ? 4 : 5 });
    for (const [x, y, z, c] of [[-0.6, 4.3, 1.3, PINK], [1.9, 2.9, 1.7, PINK], [-2.3, 2.5, 1.5, CORAL]].slice(0, L ? 1 : 3)) flower(k, x, y, z, 1, c, 0.8); },
  k => { const n = k.lite ? 4 : 6;                // big paddles, pink edged
    for (let i = 0; i < n; i++) { const t = i / n * PI * 2 + 0.3; leaf(k, 0, 0, 0, t, 4.5, 2.4, i % 2 ? 0x4fae5c : PALM, { simple: true, up: 1.4 + (i % 2) * 0.5, down: 0.4 }); }
    k.cyl(0, 0.85, 4.6, CORAL, 0, 1, 0.3, { seg: 5 }); k.cyl(0, 0.65, 3.4, PINK, 0.8, 0.8, 0.9, { seg: 5, rz: -0.25 }); },
], { clutter: true });

function keg(k, x, y, z, s, top) {
  const L = k.lite, seg = L ? 6 : 8;
  if (L) { k.cyl(1.9 * s, 1.9 * s, 4.9 * s, WOOD_L, x, y, z, { seg, topColor: top }); k.cyl(2.1 * s, 2.1 * s, 0.7 * s, 0x55606a, x, y + 2 * s, z, { seg }); return; }
  k.lathe([[1.65 * s, 0], [2.1 * s, 2.3 * s], [1.65 * s, 4.7 * s]], WOOD_L, x, y, z, { seg });
  for (const h of [0.8, 3.3]) k.cyl(2.08 * s, 2.08 * s, 0.5 * s, 0x55606a, x, y + h * s, z, { seg });
  k.cyl(1.4 * s, 1.4 * s, 0.2, top, x, y + 4.62 * s, z, { seg });
}
registerItem('isbarrel', { r: 2.4, h: 5.4, label: 'Barrel' }, [
  k => { keg(k, 0, 0, 0, 1.08, WOOD_D); },
  k => { keg(k, 0, 0, 0, 1, SKY);                 // full of fish
    for (const [x, z, c] of [[-0.5, 0.2, CORAL], [0.6, -0.3, LAGOON]]) { k.box(0.6, 1.3, 0.35, c, x, 4.2, z, { rz: x * 0.4 }); if (!k.lite) k.box(1.2, 0.5, 0.35, c, x * 1.3, 5, z, { rz: x * 0.4 }); } },
]);

registerItem('iscooler', { r: 2.4, h: 4, label: 'Cool box' }, [
  k => { const L = k.lite;                        // open, full of bottles
    k.box(3.7, 2.2, 2.4, 0x2f8fe0, 0, 0, 0.3); k.box(3.9, 0.5, 2.6, WHITE, 0, 1.9, 0.3, { topColor: 0xcdeef8 });
    k.box(3.9, 2, 0.5, WHITE, 0, 2, -1.1, { rx: -0.2 });
    for (const [x, z, c] of [[-1.1, 0.3, 0x3f9a46], [1.1, 0.4, CORAL], [0, -0.2, ORANGE]].slice(0, L ? 1 : 3)) { k.cyl(0.42, 0.42, 1.1, c, x, 2.3, z, { seg: L ? 4 : 6 }); if (!L) k.cyl(0.2, 0.2, 0.5, WHITE, x, 3.3, z, { seg: 4 }); } },
  k => { k.box(3.9, 2.3, 2.7, CORAL, 0, 0, 0, k.lite ? null : { bevel: 0 }); k.box(3.9, 0.9, 2.8, WHITE, 0, 2.2, 0, { bevel: 0.35 });   // shut, towel on top
    k.box(1.6, 0.4, 2.2, LAGOON, -0.6, 3.05, 0); if (!k.lite) { k.box(1.6, 0.42, 0.4, WHITE, -0.6, 3.06, 0.5); k.box(4, 0.4, 0.5, WHITE, 0, 1.5, 0); k.ball(0.55, ORANGE, 1.1, 3, 0.2, { seg: 5 }); } },
]);

// ---- Beach furniture -------------------------------------------------------------
registerItem('islounger', { r: 5, h: 5, label: 'Lounger' }, [0, 1].map(v => k => {
  const L = k.lite, T = { tint: true };
  k.box(3.9, 0.5, 6.4, WOOD_L, 0, 1.1, 1.4); k.box(3.3, 0.6, 6.2, 0xffffff, 0, 1.55, 1.3, T);
  k.box(3.9, 0.5, 4.4, WOOD_L, 0, 2.4, -3, { rx: 0.75 }); k.box(3.3, 0.6, 4.2, 0xffffff, 0, 2.7, -2.75, { rx: 0.75, tint: true });
  if (L) { k.box(3, 1.2, 5.6, WOOD_D, 0, 0, 0.6); k.box(2.6, 0.8, 1, WHITE, 0, 3.9, -3.4, { rx: 0.75 }); if (v) k.box(1.9, 1, 5, 0xe0a578, 0, 2, 0.8); return; }
  for (const x of [-1.6, 1.6]) for (const z of [-1.6, 4]) k.box(0.5, 1.2, 0.5, WOOD_D, x, 0, z);
  k.box(2.6, 0.7, 1.1, WHITE, 0, 3.8, -3.3, { rx: 0.75 });
  if (v) {                                        // someone asleep under a hat
    k.box(2, 0.9, 1.5, NAVY, 0, 2.1, -0.4); k.box(2.1, 0.9, 2.4, WHITE, 0, 2.55, -1.8, { rx: 0.6, bevel: 0.3 });
    for (const x of [-0.55, 0.55]) k.box(0.75, 0.7, 3.4, 0xe0a578, x, 2.1, 1.9);
    k.cyl(1.7, 1.7, 0.3, CREAM, 0, 4, -2.9, { seg: 7, rx: 0.6 }); k.cyl(0.9, 1.1, 0.6, CORAL, 0, 4.15, -2.7, { seg: 6, rx: 0.6 });
  } else {                                        // a towel and a book left behind
    k.box(3.5, 0.15, 1.7, WHITE, 0, 2.15, 2.9); k.box(3.5, 0.17, 0.45, YELLOW, 0, 2.15, 2.9);
    k.box(1.3, 0.3, 0.9, CORAL, 0.4, 2.15, 0.6, { ry: 0.4 }); k.box(1.2, 0.3, 0.8, WHITE, 0.4, 2.25, 0.6, { ry: 0.4 });
  }
}), { tints: BRIGHT });

/** Striped sunshade: paint color and white. */
function shade(k, r, h, x, y, z, color, seg, rz) {
  const o = { seg, rz: rz || 0 }, paint = color === undefined;
  k.cyl(0, r, h, paint ? 0xffffff : color, x, y, z, Object.assign({ tint: paint }, o));
  k.cyl(0, r * 1.01, h * 1.01, WHITE, x, y, z, { seg, ry: PI / seg, rz: rz || 0 });
}
function beachBall(k, x, z, r) {
  const q = k.lite ? 5 : 7;
  k.lathe([[r * 0.35, 0], [r * 0.95, r * 0.65]], CORAL, x, 0, z, { seg: q }); k.lathe([[r * 0.95, 0], [r * 0.95, r * 0.7]], WHITE, x, r * 0.65, z, { seg: q }); k.lathe([[r * 0.95, 0], [r * 0.35, r * 0.65]], YELLOW, x, r * 1.35, z, { seg: q });
}
registerItem('isparasol', { r: 5.6, h: 12, label: 'Parasol' }, [0, 1].map(v => k => {
  const L = k.lite, s = v ? -1 : 1;
  stick(k, [-0.5 * s, 0, -1.2], [-0.1 * s, 11.6, -1.2], 0.5, WHITE);
  shade(k, 4.6, 2.9, -0.15 * s, 8.3, -0.9, undefined, L ? 5 : 7, 0.1 * s);
  if (!L) k.ball(0.5, YELLOW, -0.05 * s, 11.1, -1.2, { seg: 4 });
  k.box(3, 0.25, 5.6, 0xffffff, 1.1 * s, 0, 1.7, { ry: 0.14 * s, tint: true });                        // towel
  if (L) return;
  for (const z of [0.2, 3.4]) k.box(3.05, 0.3, 0.6, WHITE, 1.1 * s + (z - 1.7) * 0.14 * s, 0, z, { ry: 0.14 * s });
  if (v) { k.box(2, 1.5, 1.3, WOOD_L, 3.3, 0, 1, { topColor: CREAM }); k.box(0.3, 1.1, 1.2, WOOD, 3.3, 1.3, 1); k.ball(0.5, ORANGE, 2.8, 1.1, 1.1, { seg: 4 }); }
  else { beachBall(k, -2.8, 2.4, 1.2); }
}), { tints: [CORAL, LAGOON, YELLOW, PINK, 0x3f7fd0, 0x5fae3e] });

// ---- Plants and rocks --------------------------------------------------------------
registerItem('ispalm', { r: 7.2, h: 34, label: 'Palm tree' }, [
  k => palm(k, -0.6, 0, 0, 30.5, 6.7, { bx: 1, bz: 0.6 }),
  k => palm(k, 1.1, 0, 0, 29, 6.25, { bx: -1.9, bz: 0.8, turn: 0.4 }),
  k => palm(k, 0, 0, 0.7, 32, 6.6, { bx: 0.4, bz: -1.2, turn: 0.9, n: 7, m: 3 }),
]);
registerItem('ispalmyoung', { r: 5.4, h: 20, label: 'Young palm' }, [
  k => palm(k, -0.3, 0, 0, 17, 5.1, { bx: 0.6, r: 0.9, turn: 0.3 }),
  k => { const L = k.lite;                        // two stems
    palm(k, -0.3, 0, 0, 17, 3.45, { bx: -0.5, r: 0.65, parts: 2, n: 5, m: 2, bare: true });
    if (!L) palm(k, 0.4, 0, 0.3, 10.5, 3.2, { bx: 1, bz: 0.4, r: 0.55, parts: 1, n: 5, m: 0, bare: true, turn: 0.5 }); },
]);

registerItem('isbanana', { r: 5.4, h: 8, label: 'Banana plant' }, [k => {
  const L = k.lite, n = L ? 4 : 6;                // the south side stays open, so the bananas show
  k.cyl(0.6, 1, 4, 0x8ab04a, 0, 0, 0, { seg: L ? 4 : 6 });
  for (let i = 0; i < n; i++) leaf(k, 0, 3.6, -0.3, -0.75 + i / (n - 1) * 4.65, 5.1, 2.3, i % 2 ? PALM : 0x58b04c, { up: 0.55, down: 0.5, tip: PALM_L });
  leaf(k, 0, 3.6, -0.3, 1.6, 4.6, 2.2, PALM_L, { simple: true, up: 1.9, down: 0.2 });
  for (const [x, y, z] of L ? [[0, 1.8, 2.2]] : [[-0.9, 2, 2.1], [0.1, 1.8, 2.7], [1.1, 2, 2.1], [0.1, 3.1, 2]]) k.box(L ? 2.6 : 1.1, 2, L ? 1.5 : 1.1, YELLOW, x, y, z, { taper: 0.55, rz: x * 0.25 });
  if (!L) k.ball(0.5, 0x8d2f5a, 0.1, 1.1, 2.7, { seg: 4 });
}], { clutter: true });

registerItem('isrock', { r: 7, h: 9, label: 'Rocks' }, [
  k => { const L = k.lite;
    rock(k, 4.2, ROCK, -1.6, -0.1, -1.2, 1.03); rock(k, 3.3, 0x75625c, 2.9, -0.1, 0.4, 0.95); rock(k, 2, 0x8a756c, -0.8, -0.1, 3.6, 0.8);
    k.ball(3, PALM, -1.7, 6, -1.4, { seg: L ? 4 : 6, sy: 0.45 });
    if (L) return;
    rock(k, 1.3, 0x75625c, 4.6, -0.1, 3.4, 0.8); k.ball(1.7, PALM_L, 2.9, 5, 0.2, { seg: 5, sy: 0.45 });
    k.box(1.5, 0.7, 1.5, CORAL, 1, 0, 5, { ry: 0.5, taper: 0.5 }); k.box(1, 0.6, 1, YELLOW, -3.4, 0, 4.2, { ry: 0.3, taper: 0.5 }); },
  k => { const L = k.lite;                        // basalt columns
    [[-2.4, -2, 8.8, ROCK], [0.9, -2.5, 7.2, 0x6c5a56], [-4.4, 0.6, 5.2, 0x7d6862], [-1.2, 1, 6, 0x7d6862], [2.4, 0.6, 4.6, ROCK], [4.6, -1.4, 3.4, 0x7d6862], [0.8, 3.4, 2.8, ROCK], [-2.6, 3.8, 1.8, 0x6c5a56]]
      .slice(0, L ? 5 : 8).forEach(([x, z, h, c], i) => k.cyl(1.9, 2, h, c, x, 0, z, { seg: L ? 5 : 6, topColor: i % 3 ? 0x94807a : PALM_L }));
    if (!L) k.cyl(1.2, 1.2, 0.3, SKY, 4.6, 3.3, -1.4, { seg: 6 }); },
]);

/** Carved face in a block of wood: round eyes, broad nose, a toothy smile. */
function tikiFace(k, w, y, z, s, skin, glow) {
  const L = k.lite, W = w / 2;
  for (const q of [-1, 1]) {
    k.box(W * 0.74, 1.9 * s, 0.7, WHITE, q * W * 0.5, y + 4 * s, z); k.box(W * 0.34, 1.1 * s, 0.9, BLACK, q * W * 0.44, y + 4.3 * s, z + 0.15);
    if (L) continue;
    k.box(W * 0.9, 0.7 * s, 1.1, glow, q * W * 0.52, y + 6.5 * s, z + 0.1, { rz: q * -0.2 });
    k.box(w * 0.3, 1 * s, 0.9, 0x6e2a22, q * w * 0.33, y + 1.5 * s, z, { rz: q * 0.6 });                // the corners of the smile
  }
  k.box(W * 0.46, 2 * s, 1.4, skin, 0, y + 3 * s, z + 0.4, { taper: 0.7 });
  k.box(w * 0.56, 1.5 * s, 0.9, 0x6e2a22, 0, y + 0.8 * s, z); k.box(w * 0.5, 0.65 * s, 1.1, WHITE, 0, y + 1.6 * s, z + 0.1);
}
registerItem('istiki', { r: 5, h: 17, label: 'Tiki statue' }, [[WOOD_L, CORAL, YELLOW], [0x8f6a4c, LAGOON, 0x8fd24f]].map(([wood, c1, c2], v) => k => {
  const L = k.lite;
  k.cyl(4.2, 4.7, 1.2, 0x8a7a72, 0, 0, 0, { seg: L ? 5 : 7 });
  k.box(6.4, 12.2, 5.4, wood, 0, 1.1, 0); if (!L) k.box(6.8, 0.9, 5.8, c1, 0, 3.6, 0);
  tikiFace(k, 6.4, 5.3, 2.75, 1, L ? wood : WOOD, c2);
  if (v) { k.box(7.2, 1, 6, c2, 0, 13, 0); for (const [x, h] of [[0, 3.2], [-2.2, 2.2], [2.2, 2.2]].slice(0, L ? 1 : 3)) k.box(1.9, h, 4, x ? c1 : CORAL, x, 13.8, 0, { taper: 0.5 }); }
  else { const n = L ? 2 : 4; for (let i = 0; i < n; i++) { const a = -0.8 + 1.6 * i / (n - 1); k.box(1.9, 4.4, 1, i % 2 ? PALM_L : PALM, Math.sin(a) * 3, 12.4 + Math.cos(a) * 0.5, 0.4, { rz: -a, taper: 0.45 }); } k.box(7, 0.9, 5.8, c1, 0, 12.6, 0); }
  if (!L) for (const q of [-1, 1]) k.box(0.9, 3, 2, wood, q * 3.5, 8, 0);
}));

// ---- Beach games and village things ---------------------------------------------------
registerItem('isvolley', { r: 9.5, h: 9, label: 'Volleyball net' }, [k => {
  const L = k.lite;
  for (const s of [-1, 1]) { k.cyl(0.45, 0.5, 9, BAMBOO, s * 8.7, 0, 0, { seg: L ? 4 : 5 }); if (!L) k.box(1.1, 2.6, 1.1, CORAL, s * 8.7, 1.4, 0); }
  k.box(17, 0.8, 0.4, YELLOW, 0, 7.8, 0); k.box(17, 0.5, 0.35, WHITE, 0, 4, 0);
  if (L) { k.box(17, 3.4, 0.15, 0xe9efe6, 0, 4.4, 0); k.ball(1.2, CORAL, 3, 0, 2.6, { seg: 4 }); return; }
  for (let i = 0; i < 6; i++) k.box(0.25, 3.6, 0.22, WHITE, -6.75 + i * 2.7, 4.3, 0);
  k.box(17, 0.25, 0.22, WHITE, 0, 5.9, 0); beachBall(k, 3, 2.6, 1.25);
}]);

registerItem('ishammock', { r: 8, h: 11, label: 'Hammock' }, [[CORAL, WHITE], [LAGOON, YELLOW]].map(([a, b]) => k => {
  const L = k.lite, n = L ? 3 : 5;
  for (const s of [-1, 1]) {
    stick(k, [s * 5.1, 0, 0], [s * 5.6, 9.8, 0], 0.95, s < 0 ? BARK : BARK_D);
    for (let i = 0; i < (L ? 3 : 5); i++) leaf(k, s * 5.6, 9.5, 0, i / (L ? 3 : 5) * PI * 2 + 0.3, 2.7, 1.3, i % 2 ? PALM_L : PALM, { simple: true, up: 0.9, down: 0.7 });
  }
  const at = u => [-4 + 8 * u, 5.4 - 4 * (1 - (2 * u - 1) ** 2) * 0.8];
  for (let i = 0; i < n; i++) {
    const p = at(i / n), q = at((i + 1) / n), l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    k.box(l * 1.04, 0.45, 3.6, i % 2 ? b : a, (p[0] + q[0]) / 2, (p[1] + q[1]) / 2 - 0.2, 0, { rz: Math.atan2(q[1] - p[1], q[0] - p[0]) });
  }
  if (L) return;
  for (const s of [-1, 1]) stick(k, [s * 3.9, 5.4, 0], [s * 5.5, 6.8, 0], 0.3, CREAM);
  k.box(1.4, 0.7, 2.4, YELLOW, -2.6, 3.9, 0, { rz: -0.6, bevel: 0 });
}));

function fish(k, x, y, z, s, c, c2, o) {          // hangs by its tail, nose down
  if (k.lite) { k.box(1.2 * s, 2.4 * s, 0.6 * s, c, x, y, z, { taper: 0.5 }); return; }
  k.cyl(0.65 * s, 0.1 * s, 1.7 * s, c, x, y, z, { seg: 5 }); k.cyl(0.2 * s, 0.65 * s, 0.8 * s, c, x, y + 1.7 * s, z, { seg: 5 });
  k.box(1.1 * s, 0.6 * s, 0.3 * s, c2, x, y + 2.3 * s, z, { taper: 1.3 });
}
registerItem('isfishrack', { r: 5.6, h: 8, label: 'Fish rack' }, [k => {
  const L = k.lite;
  for (const s of [-1, 1]) { stick(k, [s * 4.6, 0, 1.9], [s * 4.3, 7.8, -0.3], 0.6, BAMBOO); if (!L) stick(k, [s * 4.6, 0, -1.9], [s * 4.3, 7.8, 0.3], 0.6, WOOD_L); }
  k.box(10, 0.6, 0.6, BAMBOO, 0, 6.8, 0);
  const cs = [CORAL, SKY, YELLOW, 0x5f93ab];
  for (let i = 0; i < 4; i++) fish(k, -3.1 + i * 2.05, 2.5 + (i % 2) * 0.4, 0.2, 1.5, cs[i], i % 2 ? NAVY : WHITE);
}]);

// ---- On the water ---------------------------------------------------------------------
registerItem('isdolphin', { r: 5, h: 7, label: 'Dolphin' }, [k => {
  const L = k.lite, B = 0x5b7fae, W = 0xe6eff4, seg = 6;
  // the back is an arc out of the water, nose going down ahead
  const at = t => [-0.2 - Math.cos(t) * 3.6, 0.6 + Math.sin(t) * 4.2], ts = [0.35, 0.95, 1.55, 2.2, 2.75], rs = [0.6, 1.15, 1.45, 1.25, 0.8];
  for (let i = 0; i < 4; i++) { const p = at(ts[i]), q = at(ts[i + 1]); if (L) stick(k, [p[0], p[1], 0], [q[0], q[1], 0], rs[i] + rs[i + 1], B); else rod(k, [p[0], p[1], 0], [q[0], q[1], 0], rs[i], rs[i + 1], B, { seg }); }
  const h = at(2.75);
  rod(k, [h[0] - 0.1, h[1] + 0.1, 0], [h[0] + 1.25, h[1] - 1, 0], 0.45, 0.2, B, { seg: 4 });
  side(k, [[-0.9, 5.8], [0.9, 5.7], [-0.9, 7]], 0.5, 0x46658f, 0);                    // back fin
  const t = at(0.35); for (const s of [-1, 1]) k.box(0.9, 0.35, 1.9, 0x46658f, t[0] - 0.3, t[1] - 0.1, s * 0.8, { ry: s * 0.45, rz: 0.9 });
  for (const s of [-1, 1]) if (!L) { k.box(0.6, 1.9, 0.3, 0x46658f, 1.5, 2.6, s * 1.3, { rx: -s * 0.5, rz: 0.4 }); k.box(0.4, 0.4, 0.3, BLACK, 2.75, 3, s * 0.95); }
  if (!L) rod(k, [0, 3.25, 0.25], [2.6, 2.2, 0.25], 1.2, 0.75, W, { seg: 5 });
  // splashes
  for (const [x, r] of [[-3.5, 1.35], [3.4, 1.35]]) { k.cyl(r * 0.8, r, 0.4, FOAM, x, 0, 0, { seg: L ? 4 : 6 }); if (!L) for (const a of [5]) k.box(0.45, 0.9, 0.45, FOAM, x + Math.cos(a) * r * 0.8, 0.5, Math.sin(a) * r * 0.9, { ry: a, taper: 0.4 }); }
}]);

registerItem('iskayak', { r: 6, h: 3.4, label: 'Kayak' }, [k => {
  const L = k.lite, T = { tint: true };
  const hull = (l, w) => L ? [[-l, 0], [0, -w], [l, 0], [0, w]] : [[-l, 0], [-l * 0.45, -w * 0.82], [l * 0.3, -w], [l, 0], [l * 0.3, w], [-l * 0.45, w * 0.82]];
  k.prism(hull(5.9, 1.55), 1.2, 0xffffff, 0, 0, 0, T); k.prism(hull(5, 1.1), 0.5, 0xffffff, 0, 1.1, 0, T);
  for (const x of [1, -1.9]) { k.cyl(0.95, 0.95, 0.25, BLACK, x, 1.55, 0, { seg: L ? 5 : 8 }); if (!L) k.box(0.4, 1.3, 1.4, YELLOW, x - 0.85, 1.5, 0, { rz: 0.25 }); }
  k.box(0.35, 0.35, 6.4, WHITE, 0.1, 2.1, 0, { rx: 0.16, ry: 0.35 });
  for (const s of [-1, 1]) k.box(0.7, 0.3, 1.8, YELLOW, 0.1 + s * 1.2, 2.1 - s * 0.52, s * 3.3, { rx: 0.16, ry: 0.35 });
  if (L) return;
  k.box(2, 0.3, 0.6, WHITE, 3.4, 1.45, 0); k.box(0.5, 0.5, 0.5, WHITE, 5.2, 1, 0, { ry: 0.78 });
  for (const s of [-1, 1]) k.box(7.4, 0.45, 0.25, WHITE, -0.4, 0.55, s * 1.42, { ry: -s * 0.05 });
}], { tints: [CORAL, YELLOW, LAGOON, 0x7cc04a, ORANGE, PINK] });

registerItem('isjetski', { r: 5, h: 6, label: 'Jet ski' }, [k => {
  const L = k.lite, T = { tint: true };
  k.prism(boat(8.6, 3.4, 0.45, 0.85, L), 1.5, WHITE, 0.4, 0, 0);
  side(k, [[-3.6, 1.4], [4, 1.4], [3.1, 2.6], [1.7, 3.8], [0.7, 3.9], [-0.4, 2.7], [-3.6, 2.4]], 2.3, 0xffffff, 0, T);
  k.box(3.3, 0.8, 1.5, BLACK, -1.9, 2.6, 0, { bevel: 0.3 });
  k.box(0.5, 2, 2.1, 0xbfeef8, 1.35, 3.6, 0, { rz: 0.55 }); k.box(0.6, 0.5, 4, BLACK, 0.3, 4.3, 0);
  k.prism([[-4.7, -1.7], [-3.4, -1.1], [-3.4, 1.1], [-4.7, 1.7]], 0.5, FOAM, 0, 0, 0);
  if (L) return;
  for (const s of [-1, 1]) { k.box(5, 0.5, 0.35, 0xffffff, -0.4, 0.8, s * 1.65, T); k.box(2, 0.8, 0.8, FOAM, 3.6, 0, s * 1.5, { ry: -s * 0.5, taper: 0.5 }); k.box(0.8, 0.6, 1, WHITE, 0.3, 4.27, s * 1.75); }
  k.box(0.8, 1.6, 0.8, FOAM, -4.2, 0.2, 0, { taper: 0.3, rz: 0.4 }); k.box(1.9, 0.25, 0.6, WHITE, 2.9, 2.75, 0, { rz: -0.8 });
}], { tints: [CORAL, LAGOON, YELLOW, PINK, 0x3f7fd0, 0x7cc04a] });

/** Open wooden boat with benches; a and b: paint and rim. */
function dinghy(k, L, W, h, a, b) {
  const lite = k.lite;
  k.prism(boat(L * 0.95, W * 0.9, 0.42, 0.7, lite), h * 0.5, a, 0, 0, 0); k.prism(boat(L, W, 0.42, 0.72, lite), h * 0.5, a, 0, h * 0.45, 0);
  k.prism(boat(L * 1.01, W * 1.04, 0.42, 0.72, lite), 0.35, b, 0, h * 0.95, 0);
  k.prism(boat(L * 0.88, W * 0.78, 0.42, 0.7, lite), 0.15, WOOD_D, 0, h * 0.95 + 0.28, 0);
}
registerItem('isrowboat', { r: 7, h: 5, label: 'Rowing boat' }, [[WHITE, LAGOON], [CORAL, CREAM], [0x3f9a7a, YELLOW]].map(([a, b], v) => k => {
  const L = k.lite;
  dinghy(k, 13.4, 5.4, 2.2, a, b);
  for (const x of [-4.4, -1, 2.4]) k.box(1.1, 0.4, 4.3, WOOD_L, x, 2.5, 0);
  for (const s of [-1, 1]) { stick(k, [-0.5, 3, s * 1], [1.2, 1.3, s * 5.5], 0.35, WOOD_L); k.box(0.9, 0.3, 1.8, b, 1.35, 0.9, s * 5.4, { ry: -s * 0.3, rx: s * 0.35 }); }
  if (v === 1) { k.cyl(1.1, 0.9, 1.7, 0xb9c4cc, -2.8, 2.5, 0.7, { seg: L ? 5 : 7, topColor: SKY }); stick(k, [-4.6, 2.4, -0.5], [-1.2, 5, -1.6], 0.25, BAMBOO); }
  else if (v) { k.box(2, 1.7, 2.4, BAMBOO, -2.8, 2.5, 0.3, { topColor: YELLOW }); if (!L) { k.ball(0.8, ORANGE, -3, 3.6, 0.6, { seg: 5 }); k.ball(0.8, 0x7cc04a, -2.5, 3.6, -0.3, { seg: 5 }); } }
  else { ringBuoy(k, 4.1, 2.5, 0, 1.3); k.box(1.8, 1.4, 1.8, CORAL, -2.8, 2.5, 0.2, { bevel: 0.3 }); }
  if (!L) k.box(0.6, 1.5, 0.6, b, 6, 2.2, 0);
}));
/** Life ring lying flat. */
function ringBuoy(k, x, y, z, r, o) {
  k.cyl(r, r, 0.45, RED, x, y, z, Object.assign({ seg: k.lite ? 5 : 8 }, o)); if (!k.lite) k.cyl(r * 0.5, r * 0.5, 0.6, WOOD_D, x, y - 0.03, z, Object.assign({ seg: 6 }, o));
}

// ---- Pieces for the bigger things --------------------------------------------------------
const STRAW = [0xb07c2e, 0xdcab4c, 0xc79238, 0xe3b75a], LEAVES = [0x6d8a34, 0xa3b94c, 0x86a040, 0xb4c85c];
/** Thatched hip roof in overlapping layers. ridge: its length along x. */
function thatch(k, w, d, h, x, y, z, ridge, n, cols) {
  const m = k.lite ? 2 : n || 3;
  k.box(w + 0.6, 0.8, d + 0.6, 0x94672a, x, y - 0.5, z);
  for (let i = 0; i < m; i++) { const f = 1 - i / m; k.hip(ridge + (w - ridge) * f, h * f, d * f, (cols || STRAW)[i % 4], x, y + h * (1 - f) + i * 0.4, z, { ridge, over: i ? 0.7 : 0.3 }); }
  k.box(ridge + 1.8, 1, 1.1, WOOD, x, y + h + (m - 1) * 0.4 - 0.4, z);
}
/** The same, round. */
function thatchRound(k, r, h, x, y, z, n, seg) {
  const m = k.lite ? 2 : n || 3, o = { seg: seg || 10 };
  for (let i = 0; i < m; i++) { const a = 1 - i / m, b = 1 - (i + 1) / m; k.cyl(b * r, a * r + (i ? 0.9 : 0), h / m + (i ? 0.5 : 0), STRAW[i % 4], x, y + i * h / m - (i ? 0.5 : 0), z, o); }
  k.cyl(0.5, r * 0.13 + 0.5, 1.3, WOOD, x, y + h - 1, z, { seg: 6 });
}
/** Turn that leans a part by `tilt` (top towards its back) and then points its front at heading a. */
const _m = new THREE.Matrix4(), _n = new THREE.Matrix4(), _e = new THREE.Euler();
function lay(a, tilt, twist) {
  _m.makeRotationY(a).multiply(_n.makeRotationX(-tilt)); if (twist) _m.multiply(_n.makeRotationY(twist));
  _e.setFromRotationMatrix(_m); return { rx: _e.x, ry: _e.y, rz: _e.z };
}
/** Striped awning, paint and white, its low edge towards +z. */
function awning(k, w, d, n, x, y, z, tilt, color) {
  const m = k.lite ? 3 : n, t = color === undefined;
  for (let i = 0; i < m; i++) k.box(w / m, 0.5, d, i % 2 ? WHITE : t ? 0xffffff : color, x - w / 2 + w / m * (i + 0.5), y, z, { rx: tilt, tint: t && !(i % 2) });
}
function posts(k, xs, zs, y, h, w, color) { for (const x of xs) for (const z of zs) k.box(w, h, w, color, x, y, z); }
/** Small cheap palm for decks and gardens. */
function palmlet(k, x, y, z, H, R) { palm(k, x, y, z, H, R, { parts: 1, n: 5, m: 3, bare: true, bx: H * 0.06, turn: x }); }
function lounger(k, x, y, z, color, ry) { k.box(1.9, 0.8, 4.4, WHITE, x, y, z, { ry }); k.box(1.6, 0.5, 3.2, color, x, y + 0.6, z, { ry }); }
function sunshade(k, x, y, z, r, color) {
  if (!k.lite) k.box(0.4, r * 1.3, 0.4, WHITE, x, y, z);
  k.cyl(0, r, r * 0.55, color, x, y + r * 1.2, z, { seg: 7 });
}
/** Triangle of cloth in the plane facing south: [[x, y], ...]. */
function sail(k, pts, color, z, o) { side(k, pts, 0.5, color, z, o); }

registerItem('ispier', { r: 14, h: 5, label: 'Pier' }, [k => {
  const L = k.lite, n = L ? 4 : 9;
  k.box(27, 1, 1, WOOD_D, 0, 1.8, -2.2); k.box(27, 1, 1, WOOD_D, 0, 1.8, 2.2);
  for (let i = 0; i < n; i++) k.box(27.2 / n - (L ? 0 : 0.35), 0.7, 6.2, i % 2 ? WOOD_L : 0xdba76a, -13.6 + 27.2 / n * (i + 0.5), 2.7, 0);
  for (const x of [-11.5, 0, 11.5]) for (const z of [-2.9, 2.9]) { k.box(1.1, 4.8, 1.1, WOOD, x, 0, z); if (!L) k.box(1.3, 0.4, 1.3, CORAL, x, 4.6, z); }
  if (L) return;
  for (const z of [-2.9, 2.9]) for (const s of [-1, 1]) k.box(10.6, 0.35, 0.35, CREAM, s * 5.75, 3.9, z);
  keg(k, 7.2, 3.3, -1.5, 0.34, WOOD_D); k.box(1.8, 1.2, 1.5, LAGOON, -6, 3.3, -1.4, { ry: 0.3 });
}]);

// ---- Village ----------------------------------------------------------------------------------
registerItem('ishut', { r: 12, h: 21, label: 'Beach hut' }, [
  k => { const L = k.lite;                        // round
    k.cyl(10.2, 10.6, 1.2, WOOD_L, 0, 0, 0, { seg: L ? 6 : 10 }); k.cyl(7.6, 7.6, 8.4, 0xe0b76a, 0, 1, 0, { seg: L ? 6 : 10 });
    thatchRound(k, 11.3, 11, 0, 8.4, 0, 3, L ? 6 : 10);
    k.box(4, 6.4, 1.2, LAGOON, 0, 1.2, 7.1); k.box(4.6, 0.8, 3.4, WOOD, 0, 0.4, 10);
    if (L) return;
    k.cyl(7.9, 7.9, 0.7, WOOD, 0, 2.6, 0, { seg: 10 }); k.cyl(7.9, 7.9, 0.7, WOOD, 0, 6, 0, { seg: 10 });
    for (const s of [-1, 1]) { k.box(2.8, 2.8, 0.8, WHITE, s * 5.3, 3.6, 5.6, { ry: s * 0.75 }); k.box(2, 2, 1, NAVY, s * 5.35, 4, 5.65, { ry: s * 0.75 }); k.ball(1.5, PALM_L, s * 5, 1, 8, { seg: 5 }); k.box(0.9, 0.9, 0.9, PINK, s * 4.8, 3.2, 8.9, { ry: 0.6 }); } },
  ...[[0x3fb0b0, CORAL], [CORAL, YELLOW]].map(([wall, door], v) => k => {      // four walls and a porch
    const L = k.lite, D = v ? -4 : 4;
    k.box(18.2, 1.2, 14, WOOD_L, 0, 0, 0); k.box(14.6, 8.6, 9, wall, 0, 1, -1.5); if (!L) k.box(15, 1, 9.4, WHITE, 0, 1, -1.5);
    thatch(k, 18.6, 14, 9.6, 0, 9.2, 0, 8, 3, v ? LEAVES : STRAW);
    posts(k, [-8, 8], [5.8], 1, 8.2, 0.9, BAMBOO);
    k.box(3.6, 6.4, 0.8, door, D, 1.2, 3.1); k.panes('s', { w: 5.2, h: 3.6, cols: 2, rows: 1, gap: 0.5, frame: WHITE, color: NAVY, lit: 0.3 }, -D * 0.75, 3.6, 3);
    if (L) return;
    k.box(6, 1, 1.3, WOOD, -D * 0.75, 2.2, 3.7); for (const q of [-2, 0, 2]) k.box(1.2, 1, 1.2, q ? PINK : YELLOW, -D * 0.75 + q, 3, 3.8, { ry: 0.6 });
    for (const s of [-1, 1]) k.box(0.45, 0.45, 13, CREAM, s * 8.3, 4, 0);
    board(k, D > 0 ? 7.6 : -7.6, 1, 4.6, 0.62, bar => bar(0.6, 0.6, 12, WHITE), { color: YELLOW, lean: 0.25 });
    k.box(4.4, 0.6, 2, WOOD, D, 0.3, 8); }),
]);

registerItem('istikibar', { r: 14, h: 23, label: 'Tiki bar' }, [k => {
  const L = k.lite, straw = [CORAL, YELLOW, LAGOON, PINK];
  k.box(21, 0.9, 17, WOOD_L, 0, 0, 0);
  k.box(17, 4.6, 2.6, BAMBOO, 0, 0.8, 4); k.box(18.4, 0.8, 3.8, 0xe3ae6c, 0, 5.3, 4.2); if (!L) for (const x of [-4, 0, 4]) k.box(0.5, 4.5, 0.3, WOOD, x, 0.8, 5.4);
  k.box(17, 8, 1.2, WOOD_D, 0, 0.8, -5.6);
  thatch(k, 21.6, 14.6, 7.4, 0, 10.4, -0.6, 9, 3);
  for (const s of [-1, 1]) {                      // carved posts
    k.box(2.4, 9.6, 2.4, WOOD_L, s * 9.4, 0.8, 4); if (!L) k.box(1.7, 8.8, 1.7, WOOD, s * 9.4, 0.8, -5);
    if (!L) { k.box(1.9, 0.9, 0.4, WHITE, s * 9.4, 8, 5.3); k.box(1.9, 0.7, 0.4, RED, s * 9.4, 6.2, 5.3); k.box(2.7, 0.8, 2.7, LAGOON, s * 9.4, 9, 4); k.box(0.6, 1.2, 0.6, ORANGE, s * 9.4, 6.9, 5.4); }
  }
  // a giant coconut drink on the roof
  k.lathe([[1.4, 0], [3, 1.4], [3.2, 2.8], [2.8, 3.8]], 0x7cb84a, 0, 16.2, 0.6, { seg: L ? 5 : 7 }); k.cyl(2.4, 2.4, 0.4, 0xfff6e0, 0, 19.8, 0.6, { seg: L ? 4 : 7 });
  k.box(0.6, 4.2, 0.6, RED, 1.3, 18.6, 0.4, { rz: -0.3 }); k.cyl(0.05, 2, 1.1, PINK, -1.5, 21.4, 0.6, { seg: 7, rz: 0.3 });
  if (L) return;
  k.box(0.25, 2.4, 0.25, WOOD, -1.3, 19.6, 0.6, { rz: 0.3 });
  for (let i = 0; i < 4; i++) { k.box(0.9, 2.6, 0.9, WOOD_D, -6.6 + i * 4.4, 0.8, 7.6); k.cyl(1.35, 1.35, 0.7, straw[i], -6.6 + i * 4.4, 3.3, 7.6, { seg: 6 }); }
  for (const [x, c] of [[-4, 0xff9f4a], [3, PINK]]) k.cyl(0.7, 0.45, 1.4, c, x, 6, 5, { seg: 5 });
}]);

registerItem('isstall', { r: 10.5, h: 15, label: 'Market stall' }, [0, 1, 2].map(v => k => {
  const L = k.lite;
  k.box(14.6, 4.2, 5.6, WOOD_L, 0, 0, 2); k.box(15.2, 0.7, 6.4, WOOD, 0, 4.1, 2);
  for (const s of [-1, 1]) { k.box(0.9, 13.9, 0.9, BAMBOO, s * 7.4, 0, -4.2); if (!L) k.box(0.9, 11.8, 0.9, BAMBOO, s * 7.4, 0, 4.2); }
  awning(k, 17, 10.6, 7, 0, 12.6, -0.3, 0.24);
  if (!L) k.box(14.8, 2.2, 0.3, 0xffffff, 0, 1, 4.9, { tint: true }); else k.box(14, 9, 0.6, WOOD_D, 0, 0, -4.2);
  if (v === 0) {                                  // fruit
    [[-5, ORANGE], [-1.7, YELLOW], [1.7, 0x7cc04a], [5, RED]].forEach(([x, c]) => {
      k.box(3, 1, 3.6, BAMBOO, x, 4.8, 3, { rx: 0.2 }); if (L) { k.box(2.6, 1, 3, c, x, 5.5, 3, { rx: 0.2 }); return; }
      for (const [a, b] of [[-0.65, 0.9], [0.65, 0.9], [0, -0.3]]) k.ball(0.85, c, x + a, 5.5 - b * 0.2, 3 + b, { seg: 4 }); });
  } else if (v === 1) {                           // shells, hats and rings
    for (const [x, c] of [[-5, CREAM], [0, 0xe8c070]]) { k.cyl(1.9, 2, 0.35, c, x, 5.2, 3.2, { seg: L ? 5 : 8, rx: 0.3 }); k.cyl(0.9, 1.1, 1, x ? CORAL : LAGOON, x, 5.4, 3, { seg: L ? 4 : 7, rx: 0.3 }); }
    k.cyl(1.7, 1.7, 0.8, PINK, 4.8, 5.1, 3, { seg: L ? 5 : 9, rx: 0.4 }); if (!L) { k.cyl(0.75, 0.75, 0.9, WHITE, 4.8, 5.15, 3.05, { seg: 6, rx: 0.4 }); for (const x of [-2.6, 2.5]) for (const z of [2.2, 4.2]) rod(k, [x, 4.9, z + 0.8], [x, 5.7, z - 0.5], 0.3, 0.85, z > 3 ? CORAL : 0xffc2a8, { seg: 5 }); }
  } else {                                        // fish on ice
    k.box(13.6, 0.9, 4.6, 0xdff3f8, 0, 4.6, 3, { rx: 0.15 });
    for (const [x, c] of [[-4.8, CORAL], [-1.6, SKY], [1.6, YELLOW], [4.8, 0x5f93ab]]) { k.box(1.5, 0.9, 2.5, c, x, 5.3, 2.9, { rx: 0.2, bevel: 0.4 }); k.box(1.6, 0.5, 0.8, c, x, 5, 4.8, { rx: 0.2, taper: 0.6 }); }
  }
}), { tints: [CORAL, LAGOON, YELLOW, PINK, 0x5fae3e, 0x3f7fd0] });

registerItem('islifeguard', { r: 10.5, h: 23, label: 'Lifeguard tower' }, [k => {
  const L = k.lite;
  for (const s of [-1, 1]) { stick(k, [s * 5.4, 0, 1.2], [s * 4.2, 8, 0.4], 1, WHITE); stick(k, [s * 5.4, 0, -7], [s * 4.2, 8, -5.6], 1, WHITE); if (!L) stick(k, [-s * 4.8, 1.2, 1.3], [s * 4.2, 7.4, 0.6], 0.5, WOOD_L); }
  k.box(12, 0.9, 10.4, WOOD_L, 0, 8, -1.8);
  k.box(8.4, 6.6, 6, RED, 0, 8.8, -3.2); k.box(8.6, 1.5, 6.2, YELLOW, 0, 8.8, -3.2);
  k.panes('s', { w: 5.6, h: 3, cols: 2, rows: 1, gap: 0.5, frame: WHITE, color: NAVY, lit: 0 }, -0.6, 11, -0.2); k.panes('e', { w: 4, h: 3, cols: 1, rows: 1, gap: 0.5, frame: WHITE, color: NAVY, lit: 0 }, 4.2, 11, -3.2);
  k.hip(11, 3.4, 9, WHITE, 0, 15.8, -2.8, { ridge: 4 }); k.box(11.4, 0.8, 9.4, RED, 0, 15.2, -2.8);
  k.box(0.4, 5.2, 0.4, WHITE, 0, 17.8, -2.8); k.box(3.4, 1.1, 0.3, RED, 1.8, 21.8, -2.8); k.box(3.4, 1.1, 0.3, YELLOW, 1.8, 20.7, -2.8);
  k.box(4, 0.6, 8.6, 0xdba76a, 0, 3.9, 6.2, { rx: 0.88 });                                                // ramp
  if (L) return;
  for (let i = 0; i < 4; i++) k.box(4, 0.35, 0.4, WOOD_D, 0, 7.4 - i * 1.95, 4.1 + i * 1.6, { rx: 0.88 });
  for (const s of [-1, 1]) { k.box(0.5, 3, 0.5, WHITE, s * 5.6, 8.8, 3); k.box(3.4, 0.5, 0.5, WHITE, s * 4, 11.3, 3); k.box(0.5, 0.5, 9.6, WHITE, s * 5.6, 11.3, -1.8); }
  ringBuoy(k, -4.1, 9.7, 3.4, 1.2, { rx: HALF }); k.box(1.1, 6, 0.5, ORANGE, 4.3, 8.9, 0.4, { rx: 0.15 });
}]);

registerItem('isstilthut', { r: 14, h: 23, label: 'Stilt hut' }, [[0xe0b76a, CORAL], [WHITE, LAGOON]].map(([wall, door]) => k => {
  const L = k.lite;
  for (const x of [-9, 0, 9]) for (const z of [-7, 7]) { if (L && !x) continue; k.box(1.2, 5.2, 1.2, WOOD_D, x, 0, z); if (!L && z > 0) k.cyl(1.5, 1.7, 0.25, FOAM, x, 0, z, { seg: 7 }); }
  k.box(20, 1, 16, WOOD_L, 0, 5, 0); k.box(12.6, 7.4, 9.4, wall, -2, 6, -2.4);
  thatch(k, 17, 14, 8.6, -1.7, 13.2, -1.4, 7, 3, door === LAGOON ? LEAVES : STRAW);
  k.box(3.2, 5.8, 0.8, door, -5, 6, 2.5); k.panes('s', { w: 5.6, h: 3.4, cols: 2, rows: 1, gap: 0.5, frame: WHITE, color: NAVY, lit: 0.5 }, 0.8, 8, 2.3); k.panes('e', { w: 5, h: 3.4, cols: 2, rows: 1, gap: 0.5, frame: WHITE, color: NAVY }, 4.3, 8, -2.4);
  lounger(k, 7.6, 6, 1.4, door, 0);
  for (const x of [5.4, 8.4]) k.box(0.5, 6.4, 0.5, WOOD, x, 0, 8.4, { rx: -0.1 }); if (L) return;
  for (const y of [1, 2.6, 4.2]) k.box(3, 0.45, 0.5, BAMBOO, 6.9, y, 8.5);                                       // ladder
  for (const x of [-9.6, -3.2, 3.4, 9.6]) k.box(0.6, 3, 0.6, WOOD, x, 6, 7.6); k.box(13, 0.4, 0.4, CREAM, -3.1, 8.4, 7.6); k.box(0.4, 0.4, 15.4, CREAM, -9.6, 8.4, 0); k.box(0.4, 0.4, 15.4, CREAM, 9.6, 8.4, 0);
  sunshade(k, 8, 6, -4, 2.3, YELLOW); k.cyl(1, 0.7, 1.4, CORAL, -8.4, 6, 6, { seg: 6 }); k.ball(1.4, PALM_L, -8.4, 7, 6, { seg: 5 });
}));

registerItem('isbungalow', { r: 15, h: 22, label: 'Bungalow' }, [
  k => { bungalow(k, 0x3fb0b0, CORAL, YELLOW); thatch(k, 22.6, 15, 9.6, 0, 11, -1, 12, 4); },
  k => { const L = k.lite; bungalow(k, 0xf4c98a, LAGOON, CORAL);               // painted boards, blue roof
    k.gable(20, 9, 13.6, 0x2f8fa8, 0, 11, -1.2, { over: 1.3, endColor: 0xf4c98a }); k.box(23, 1, 1.4, WHITE, 0, 19.4, -1.2);
    if (!L) for (const x of [-9.4, -5.6, -1.9, 1.9, 5.6, 9.4]) for (const s of [-1, 1]) k.box(0.7, 0.4, 11.6, 0x237389, x, 15.4, -1.2 + s * 4.1, { rx: s * 0.84 });
    k.box(6, 4, 6, WHITE, 0, 12, 3.6); k.gable(6.4, 3.2, 6, 0x237389, 0, 16, 3.6, { over: 0.6, endColor: WHITE, ry: HALF }); k.box(3, 2.4, 0.4, NAVY, 0, 12.9, 6.8); },
]);
function bungalow(k, wall, door, accent) {
  const L = k.lite;
  k.box(24, 1.6, 15.8, WOOD_L, 0, 0, 0); k.box(19, 9.8, 10, wall, 0, 1.5, -2.4); if (!L) k.box(19.4, 1, 10.4, WHITE, 0, 1.5, -2.4);
  posts(k, L ? [-10, 10] : [-10, -3.6, 3.6, 10], [7], 1.5, 9.4, 0.9, WHITE);
  k.box(3.8, 7, 0.8, door, 0, 1.6, 2.7);
  for (const s of [-1, 1]) { k.panes('s', { w: 4.6, h: 4.2, cols: 2, rows: 1, gap: 0.5, frame: WHITE, color: NAVY, lit: 0.4 }, s * 6, 4.4, 2.6); k.panes(s > 0 ? 'e' : 'w', { w: 6, h: 4, cols: 2, rows: 1, gap: 0.6, frame: WHITE, color: NAVY }, s * 9.5, 4.4, -2.4); }
  k.box(6, 0.8, 2, WOOD, 0, 0.4, 9);
  if (L) return;
  for (const s of [-1, 1]) { k.box(6.2, 0.5, 0.5, WHITE, s * 6.8, 4.2, 7); k.box(6.2, 1.1, 0.4, accent, s * 6.8, 2.4, 7); k.ball(1.7, PALM_L, s * 9.6, 0, 9.2, { seg: 5 }); k.box(1, 0.9, 1, PINK, s * 9.6, 2.8, 9.8, { ry: 0.6 }); }
  board(k, -8.4, 1.5, 4.2, 0.6, bar => bar(0.6, 0.6, 12, WHITE), { color: accent, lean: 0.25 }); k.box(2.6, 1.6, 2.2, accent, 7.4, 1.5, 4.6, { bevel: 0.4 });
}

// ---- Boats --------------------------------------------------------------------------------------
registerItem('isspeedboat', { r: 11, h: 9, label: 'Speedboat' }, [k => {
  const L = k.lite, T = { tint: true };
  k.prism(boat(20, 7, 0.5, 0.9, L), 2, WHITE, 0.6, 0, 0); k.prism(boat(21, 8, 0.5, 0.9, L), 1.8, 0xffffff, 0.3, 1.9, 0, T); k.prism(boat(20, 7.2, 0.5, 0.9, L), 0.4, WHITE, 0.3, 3.6, 0);
  k.box(8.4, 0.4, 5.2, WOOD_L, -4, 3.85, 0); k.box(2.2, 2, 5.2, CORAL, -7, 4, 0, { bevel: 0.5 }); k.box(1.8, 2.6, 5, CORAL, -2, 4, 0, { bevel: 0.5 });
  k.box(3.4, 1.4, 5.4, 0xffffff, 1.6, 3.8, 0, T); k.box(0.6, 2.8, 5.6, 0xbfeef8, 1.4, 4.8, 0, { rz: 0.6 });
  k.box(1.9, 3.6, 2.2, BLACK, -10, 1.6, 0, { bevel: 0.5 });
  k.prism([[-10.9, -2.2], [-9.4, -1], [-9.4, 1], [-10.9, 2.2]], 0.7, FOAM, 0, 0, 0);
  if (L) return;
  for (const s of [-1, 1]) { k.box(9, 0.25, 0.8, 0xffffff, 5, 3.95, s * 1.5, { ry: s * 0.16, tint: true }); k.box(12, 0.5, 0.3, WHITE, -3, 2.5, s * 3.95); k.box(4.4, 1, 1, FOAM, 7.2, 0, s * 2.9, { ry: s * 0.42, taper: 0.6 }); k.box(0.4, 4.4, 0.4, CHROME, -5.2, 4, s * 2.8); }
  k.box(1.6, 0.5, 6, 0xffffff, -5.2, 8.3, 0, T); k.cyl(0.9, 0.9, 0.4, BLACK, 0, 5.4, 1.3, { rz: 1, seg: 8 }); k.box(1.9, 0.3, 1.6, NAVY, 9, 3.9, 0);
}], { tints: [CORAL, LAGOON, YELLOW, 0x3f7fd0, PINK, 0x7cc04a] });

registerItem('isfishboat', { r: 15, h: 25, label: 'Fishing boat' }, [[0x2f7fc0, CORAL], [0xd9533f, LAGOON], [0x3f9a6a, YELLOW]].map(([hull, trim]) => k => {
  const L = k.lite;
  k.prism(boat(27, 9, 0.45, 0.75, L), 1.3, RED, 0, 0, 0); k.prism(boat(28.4, 10, 0.45, 0.78, L), 3.2, hull, 0, 1.2, 0); k.prism(boat(29.2, 10.6, 0.45, 0.78, L), 0.9, WHITE, 0, 4.3, 0); k.prism(boat(26.6, 8.6, 0.45, 0.75, L), 0.3, WOOD_L, 0, 5.05, 0);
  k.box(7.4, 6.4, 6.4, WHITE, 4, 5, 0); k.box(8.6, 1, 7.6, trim, 3.8, 11.4, 0, { bevel: 0.3 });
  k.panes('s', { w: 5.8, h: 2.6, cols: 2, rows: 1, gap: 0.5, color: NAVY, lit: 0 }, 4, 8, 3.2); k.panes('e', { w: 5, h: 2.6, cols: 2, rows: 1, gap: 0.5, color: NAVY, lit: 0 }, 7.7, 8, 0);
  stick(k, [-1.6, 5, 0], [-1.6, 23.6, 0], 0.8, WOOD_L); stick(k, [-1.6, 9, 0], [-11, 17, 0], 0.7, YELLOW);          // mast and boom
  k.box(2.4, 1.3, 0.3, trim, -0.2, 22.6, 0);
  k.cyl(1.1, 1.3, 2.8, trim, 1.6, 12.2, -1.6, { seg: L ? 5 : 8 });
  // the catch hanging in its net, crates of fish
  k.ball(2.1, 0x4f8f8a, -10.6, 9.6, 0, { seg: L ? 4 : 6, sy: 1.15 });
  k.box(3.2, 1.5, 3, BAMBOO, -5.6, 5.2, 1.6, { topColor: 0x9fc4d4 }); if (L) return;
  k.box(3.2, 1.5, 2.6, BAMBOO, -5.6, 5.2, -2, { topColor: CORAL }); k.box(0.25, 3.6, 0.25, CREAM, -10.6, 13.6, 0);
  k.box(1, 1, 0.6, CORAL, -10.3, 11.6, 1.8, { rz: 0.6 });
  for (const x of [-7, 1]) k.cyl(0.95, 0.95, 0.6, BLACK, x, 2.3, 5.2, { rx: HALF, seg: 6 });
  stick(k, [-1.6, 23, 0], [13.6, 5.6, 0], 0.2, CREAM); k.box(1, 2.2, 1, WOOD, 11.6, 5, 0);
}));

registerItem('issailboat', { r: 13, h: 42, label: 'Sailing boat' }, [0, 1].map(v => k => {
  const L = k.lite, T = { tint: true };
  k.prism(boat(23, 6, 0.55, 0.7, L), 1.6, v ? NAVY : 0xffffff, 0.3, 0, 0, v ? null : T); k.prism(boat(25, 7, 0.55, 0.7, L), 1.8, WHITE, 0.3, 1.5, 0); k.prism(boat(23.4, 6, 0.55, 0.7, L), 0.3, WOOD_L, 0.3, 3.2, 0);
  k.box(8, 1.9, 3.8, WHITE, 0.6, 3.4, 0, { taper: 0.85 }); k.box(3.6, 0.6, 2.6, WOOD_D, -7, 3.4, 0);
  if (L) k.box(0.7, 38, 0.7, WOOD, 1.4, 3, 0); else k.cyl(0.3, 0.5, 38, WOOD, 1.4, 3, 0, { seg: 6 });
  stick(k, [1.4, 7, 0], [-10.6, 6.8, 0.8], 0.6, WOOD);
  const c = { tint: true };
  sail(k, [[0.9, 7.8], [-10.4, 7.6], [-7.6, 16], [0.9, 16]], 0xffffff, 0.3, v ? null : c); sail(k, [[0.9, 16], [-7.6, 16], [-4, 27], [0.9, 27]], 0xffffff, 0.3, c); sail(k, [[0.9, 27], [-4, 27], [0.9, 40]], 0xffffff, 0.3, v ? null : c);
  sail(k, [[2.2, 7], [11.6, 5.4], [6.2, 20], [2.2, 33]], v ? CORAL : WHITE, -0.3);
  k.box(2.8, 1.2, 0.3, v ? YELLOW : CORAL, 2.9, 40.6, 0);
  if (L) return;
  if (!v) { k.cyl(2, 2, 0.8, YELLOW, -2.8, 15.6, 0.3, { rx: HALF, seg: 9 }); }
  for (const x of [-1.2, 1.8]) k.cyl(0.6, 0.6, 4, NAVY, x, 2.2, 0, { rx: HALF, seg: 6 });
  k.box(1.6, 1.8, 1.6, CORAL, -5.4, 3.5, 1.1, { bevel: 0.3 }); k.box(0.4, 2.6, 0.4, CHROME, 11.4, 3.2, 0); k.cyl(1.1, 1.1, 0.3, WOOD, -8.4, 4.6, 0, { rz: 1.2, seg: 8 });
}), { tints: [CORAL, LAGOON, YELLOW, PINK, 0x3f7fd0, 0x7cc04a] });

registerItem('iscatamaran', { r: 15.5, h: 38, label: 'Catamaran' }, [[CORAL, YELLOW, ORANGE], [LAGOON, 0x7cc04a, 0x3f7fd0]].map(([a, b, c]) => k => {
  const L = k.lite;
  for (const s of [-1, 1]) { k.prism(boat(28, 3.4, 0.4, 0.5, L).map(([x, z]) => [x, z + s * 5.4]), 2.8, WHITE, 0, 0, 0); k.prism(boat(28.4, 3.7, 0.4, 0.5, L).map(([x, z]) => [x, z + s * 5.4]), 0.7, a, 0, 1.6, 0); }
  k.box(12, 0.9, 11.4, WOOD_L, -3.4, 2.6, 0); k.box(7, 0.35, 9.4, 0xd8e6e4, 6.2, 2.7, 0);              // deck and net
  k.box(8, 2.9, 7, WHITE, -3.4, 3.4, 0, { taper: 0.86 }); k.panes('s', { w: 5.6, h: 1.6, cols: 2, rows: 1, gap: 0.5, color: NAVY, lit: 0 }, -3.4, 4, 3.4);
  k.box(6.6, 0.3, 2.4, a, -3.4, 6.2, 0);
  if (L) k.box(0.8, 34, 0.8, WHITE, 2, 3, 0); else k.cyl(0.35, 0.5, 34, WHITE, 2, 3, 0, { seg: 6 });
  const S = [[7.4, -11.6, a], [13.6, -10.4, b], [20, -8.2, c], [26.4, -5.2, a]];                         // sail in bold stripes
  S.forEach(([y, x, col], i) => { const n = S[i + 1] || [36.6, 0.4]; sail(k, [[1.5, y], [x, y], [n[1], n[0]], [1.5, n[0]]], i === 1 ? WHITE : col, 0.3); });
  sail(k, [[2.8, 6.4], [13.4, 4.4], [7.6, 16], [2.8, 28]], b, -0.3); stick(k, [2, 6.8, 0], [-11.8, 6.8, 0.4], 0.6, WHITE);
  if (L) return;
  k.box(2.4, 1, 0.3, CORAL, 3.4, 36.8, 0); for (const s of [-1, 1]) k.box(0.4, 0.4, 11, CHROME, s > 0 ? 9.8 : -9.4, 3.6, 0);
  lounger(k, -8, 3.4, 2.4, YELLOW, HALF); k.box(1.6, 1.2, 1.6, b, 1.4, 3.4, 3.6);
}));

registerItem('isreef', { r: 16, h: 10, label: 'Coral reef' }, [k => {
  const L = k.lite, blob = (r, n, a) => Array.from({ length: n }, (_, i) => { const t = i / n * PI * 2; return [Math.sin(t) * r * (1 + a * Math.sin(t * 3)), Math.cos(t) * r * (1 - a * Math.cos(t * 2))]; });
  k.prism(blob(14.8, L ? 6 : 10, 0.03), 0.25, 0x66d3cf, 0, 0, 0); k.prism(blob(11, L ? 5 : 8, 0.04), 0.3, 0xa5e8d6, 0.5, 0.05, 0);
  const q = { seg: L ? 5 : 7 };
  for (const [R, c, x, z, sy] of [[5.2, 0x8a6f72, -4.6, -3.6, 0.72], [4, 0x7a6064, 5, -4, 0.72], [3, 0x8a6f72, 2, 4.4, 0.55]]) k.ball(R, c, x, 0, z, { seg: q.seg, sy });
  k.ball(3.1, PINK, -7.8, 0, 2.2, { seg: q.seg, sy: 0.75 }); k.ball(2.5, YELLOW, 7.6, 0, 2, { seg: q.seg, sy: 0.75 });      // brain corals
  for (const [x, y, z, h, c] of [[-4, 6.4, -3.4, 3.6, ORANGE], [5, 4.8, -4, 4.4, VIOLET], [-6.2, 5.6, -2.8, 2.6, YELLOW], [-3, 5.4, -1.6, 2.4, ORANGE], [6.8, 4.2, -3, 2.8, PINK]].slice(0, L ? 2 : 3))
    k.cyl(1.15, 0.7, h, c, x, y, z, { seg: L ? 4 : 5, topColor: 0x5a2f4a });                              // tubes
  for (const [x, y, z, c] of [[2.2, 2.4, 4.4, CORAL], [-1.8, 0, 9.4, 0xff8a5a], [-11, 0, -2.4, LAGOON], [11, 0, -2, CORAL]].slice(0, L ? 2 : 3))      // branching
    for (const [a, b, h] of L ? [[0, 0.3, 4]] : [[0, 0.1, 4.4], [-2.2, 0.6, 3.2], [2.1, 0.5, 3.4]]) rod(k, [x, y, z], [x + a, y + h, z + b], 0.8, 0.45, c, { seg: 3 });
  if (L) return;
  k.ball(1.1, ORANGE, 6.8, 0, 8, { seg: 5, sx: 1.5, sy: 0.9, sz: 0.6 }); k.box(0.9, 1.4, 0.3, WHITE, 5, 0.2, 8, { rz: 0.5 }); k.cyl(0.4, 1.4, 1, RED, -7.4, 0.2, 8, { seg: 5 });
}]);

// What js/items/island-big.js draws with too
globalThis.ISLAND_PARTS = { rod, stick, side, leaf, palm, palmlet, thatchRound, thatch, board, ringBuoy, lounger, sunshade, keg, boat, posts, flower };

})();
