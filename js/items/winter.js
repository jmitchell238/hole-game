// Winter town items. Sizes follow docs/superpowers/plans/2026-12-31-stage-5-four-maps.md.
//
// The ground is pale snow, so snow only ever sits on top of things, as thick
// caps with blue sides, and everything under it carries strong color.
// People, animals and vehicles look along +x; everything else faces +z.
(function () {
'use strict';

const PI = Math.PI, HP = Math.PI / 2;
const SNOW = 0xf4f9ff, SHADE = 0x9fc0e6, PINE = 0x1f6b4a, PINE_L = 0x2f8f60, PINE_D = 0x17543c;
const LOG = 0x8a5632, LOG_D = 0x5d3620, LOG_L = 0xb47a45, PLANK = 0xc98f55, BRICK = 0xb4483a, CREAM = 0xf1dfb8;
const WARM = 0xffd97a, GLOW = 0xffefb4, RED = 0xd13b3b, RED_D = 0xa12a30, MUST = 0xe8ae3c, ORANGE = 0xee7a26;
const ICE = 0x8fd4f2, ICE_L = 0xc4ebfa, ICE_D = 0x4fa9d8, ICE_DD = 0x2f78bd, NIGHT = 0x2c4a72, TEAL = 0x2f9c95;
const IRON = 0x33404a, STEEL = 0xa4b0ba, STONE = 0x8c8f9a, STONE_D = 0x676b78, BLACK = 0x2a2c33, WHITE = 0xf7f3e8;
const GREEN = 0x3f9d4f, BLUE = 0x2f74c4, PINK = 0xe86f97, VIOLET = 0x7d57b8, SKIN = [0xf0bd94, 0x8a5a38, 0xd99c6c, 0x6e452b];
const COATS = [0xd13b3b, 0x2f74c4, 0xe8ae3c, 0x2f9c6a, 0x7d57b8, 0xee7a26, 0x2f9c95, 0xe0608f];
const PAINTS = [0xd13b3b, 0x2f6fc4, 0xe8a42e, 0x2f8f60, 0xe8743b, 0x7a4fb5, 0x2c4a72];
const BULBS = [0xff4a3d, WARM, 0x35c46a, 0x45a8f5];

/** Turn for a part that leans back by `up` and then faces t (0 = +z, PI/2 = +x). */
function lean3(t, up) {
  const ct = Math.cos(t), st = Math.sin(t), cp = Math.cos(up), sp = -Math.sin(up);
  return { rx: Math.atan2(sp, ct * cp), ry: Math.asin(st * cp), rz: Math.atan2(-st * sp, ct) };
}

// ---- Shared parts ---------------------------------------------------------------
/** Thick cushion of snow: white on top, blue at the sides. */
function cap(k, w, h, d, x, y, z, o) {
  k.box(w, h, d, SHADE, x, y, z, Object.assign({ topColor: SNOW, taper: 0.9 }, o));
}
/** Round heap of snow. */
function heap(k, r, h, x, y, z, seg) {
  k.cyl(r * 0.62, r, h, SHADE, x, y, z, { seg: seg || 7, topColor: SNOW });
}

/** Pitched roof under thick snow that ends in a wavy edge above bare tiles.
 *  w: ridge length, d: span, as in k.gable. o: { roof, end, alongZ, n, t, f,
 *  lights, back }. f: how far down the snow reaches; lights: bulbs on the front. */
function snowRoof(k, w, h, d, over, x, y, z, o) {
  const Z = d / 2 + over, a = Math.atan2(h, Z), len = Math.hypot(h, Z), wide = w + over * 2 + 0.5;
  const t = o.t || 1.4, f = o.f || 1, n = k.lite ? 1 : Math.min(o.n || 3, 3);
  k.gable(w, h, d, o.roof, x, y, z, { over, endColor: o.end === undefined ? o.roof : o.end, ry: o.alongZ ? HP : 0 });
  const wave = [0.74, 0.88, 0.7, 0.84, 0.78, 0.9, 0.72], c = t * Math.cos(a), rw = 2 * t * Math.sin(a) + 1;
  k.box(o.alongZ ? rw : wide, 1.5, o.alongZ ? wide : rw, SHADE, x, y + h + c - 0.9, z, { topColor: SNOW });   // ridge
  for (const s of [1, -1]) {
    const m = s < 0 && !o.alongZ ? 1 : n;
    for (let i = 0; i < m; i++) {
      const l = len * (m === 1 ? 0.8 : wave[(i + (s < 0 ? 2 : 0)) % 7]) * f, u = l / 2, along = -wide / 2 + (i + 0.5) * wide / m;
      const out = s * (u * Math.cos(a) + Math.sin(a) * t / 2), up = y + h - u * Math.sin(a) + Math.cos(a) * t / 2 - t / 2;
      const q = { topColor: SNOW };
      if (o.alongZ) k.box(l, t, wide / m, SHADE, x + out, up, z + along, Object.assign(q, { rz: -s * a }));
      else k.box(wide / m, t, l, SHADE, x + along, up, z + out, Object.assign(q, { rx: s * a }));
    }
  }
  if (k.lite || !o.lights) return;
  o.lights = Math.min(o.lights, 5);
  for (let i = 0; i < o.lights; i++) {
    const c = BULBS[i % 4];
    if (o.alongZ) {
      const q = (i + 0.5) / o.lights * 2 - 1;
      k.box(1, 1, 1, c, x + q * Z, y + h * (1 - Math.abs(q)) - 1.1, z + w / 2 + over + 0.2);
    } else k.box(1, 1, 1, c, x - w / 2 + (i + 0.5) * w / o.lights, y - 0.7, z + Z - 0.1);
  }
}

/** Stone chimney with a cushion of snow on its rim. */
function chimney(k, x, y, z, h, s, color) {
  k.box(3 * s, h, 3 * s, color || STONE, x, y, z, { topColor: BLACK });
  cap(k, 4 * s, 1.1 * s, 4 * s, x, y + h - 0.9 * s, z);
  if (!k.lite) k.box(1.5 * s, 0.4, 1.5 * s, BLACK, x, y + h + 0.05 * s, z);
}
function windowLit(k, face, w, h, cols, rows, x, y, z, frame, gap) {
  k.panes(face, { w, h, cols, rows, gap: gap === undefined ? 0.7 : gap, color: 0xffc94a, litColor: 0xffe48a, lit: 0.35, frame }, x, y, z);
}
function door(k, x, y, z, w, h, color, frame) {
  if (!k.lite) k.box(w + 1.2, h + 0.6, 0.6, frame || WHITE, x, y, z);
  k.box(w, h, 0.9, color, x, y, z + 0.1);
}
/** Green ring with a red bow, flat against a south wall. */
function wreath(k, r, x, y, z) {
  if (k.lite) { k.box(r * 1.7, r * 1.7, 0.5, PINE, x, y - r * 0.85, z); return; }
  k.cyl(r, r, 0.7, PINE_L, x, y - 0.35, z, { rx: HP, seg: 8 }); k.cyl(r * 0.45, r * 0.45, 0.8, CREAM, x, y - 0.4, z + 0.05, { rx: HP, seg: 6 });
  k.box(r * 0.9, r * 0.5, 0.6, RED, x, y - r * 1.1, z + 0.5);
}
/** Log walls: dark core with round-looking rows that stick out at the corners. */
function logWalls(k, w, h, d, x, y, z, n, c) {
  k.box(w, h, d, LOG_D, x, y, z);
  if (k.lite) { k.box(w + 0.6, h * 0.5, d + 0.6, c || LOG, x, y + h * 0.25, z); return; }
  const s = h / n;
  for (let i = 0; i < n; i++)
    k.box(w + (i % 2 ? 2.2 : 0.7), s * 0.8, d + 0.9, i % 2 ? c || LOG : LOG_L, x, y + s * (i + 0.1), z);
}
/** Snowy fir: green skirts with jagged snow lying on them. */
function fir(k, tiers, x, y, z, o) {
  const q = o || {}, seg = k.lite ? 6 : q.seg || 8, a = q.a || PINE, b = q.b || PINE_L, s = q.snow === undefined ? 0.77 : q.snow;
  tiers.forEach(([r, h, up], i) => {
    k.cyl(0, r, h, i % 2 ? b : a, x, y + up, z, { seg, ry: i * 0.5 });
    if (!k.lite || i % 2 === (tiers.length - 1) % 2)     // five or six corners, so it lies in tongues
      k.cyl(0, r * s * 1.14, h * s + 0.25, SNOW, x, y + up + h * (1 - s) + 0.3, z, { seg: k.lite ? 5 : 6, ry: i * 0.7 + 0.2 });
  });
}
function smallFir(k, x, y, z, s) {
  k.cyl(0, 2.6 * s, 4.4 * s, PINE, x, y + 0.6 * s, z, { seg: 7 }); 
  k.cyl(0, 1.9 * s, 4 * s, k.lite ? SNOW : PINE_L, x, y + 3.2 * s, z, { seg: 7, ry: 0.4 });
  if (!k.lite) k.cyl(0, 1.55 * s, 3 * s, SNOW, x, y + 4.7 * s, z, { seg: 6 });
}
function gift(k, w, h, c, r, x, y, z, ry) {
  k.box(w, h, w, c, x, y, z, { ry });
  if (k.lite) return;
  k.box(w * 0.26, h + 0.2, w + 0.2, r, x, y, z, { ry }); k.box(w + 0.2, h + 0.2, w * 0.26, r, x, y, z, { ry });
  k.box(w * 0.62, w * 0.24, w * 0.34, r, x, y + h + 0.1, z, { ry: (ry || 0) + 0.7 });
}
function flag(k, x, y, z, h, color, s) {
  const q = s || 1;
  k.cyl(0.3 * q, 0.4 * q, h, WHITE, x, y, z, { seg: 5 });
  k.box(4.6 * q, 2.8 * q, 0.4, color, x + 2.5 * q, y + h - 3.1 * q, z);
}
/** A straight bar between two points in the plane facing south. */
function bar(k, x, y, x2, y2, z, t, dep, color, o) {
  k.box(Math.hypot(x2 - x, y2 - y), t, dep, color, (x + x2) / 2, (y + y2) / 2 - t / 2, z,
    Object.assign({ rz: Math.atan2(y2 - y, x2 - x) }, o));
}
/** A side outline [[x, y], ...] pulled across the width: bonnets, sleigh sides. */
function side(k, pts, width, color, z, o) {
  return k.prism(pts.map(([x, y]) => [x, -y]), width, color, 0, -width / 2, z || 0, Object.assign({ rx: HP }, o));
}
function axles(k, xs, half, r) {
  for (const x of xs) {
    if (k.lite) { k.box(r * 1.8, r * 1.9, half * 2, BLACK, x, 0.05, 0); continue; }
    k.cyl(r, r, half * 2, BLACK, x, r - half, 0, { rx: HP, seg: 9 });
    k.cyl(r * 0.5, r * 0.5, half * 2 + 0.3, 0xc9ced4, x, r - half - 0.15, 0, { rx: HP, seg: 5 });
  }
}
function headlights(k, xf, xb, z, y, s) {
  if (k.lite) return;
  for (const q of [-z, z]) { k.box(0.7, s * 0.8, s, GLOW, xf, y, q); k.box(0.7, s * 0.7, s, 0xe03a30, xb, y, q); }
}
/** Two-color awning of side-by-side stripes, low edge towards +z. tint: the
 *  first color is the item's paint. */
function awning(k, w, d, n, a, b, x, y, z, tilt, tint) {
  if (k.lite) { k.box(w, 0.6, d, a, x, y, z, { rx: tilt, tint }); return; }
  const s = w / n;
  for (let i = 0; i < n; i++)
    k.box(s, 0.6, d, i % 2 ? b : a, x - w / 2 + s * (i + 0.5), y, z, { rx: tilt, tint: tint && !(i % 2) });
}

// ---- People -----------------------------------------------------------------------
/** Somebody wrapped up warm. coat: null = the item's paint. hat: 'pom', 'fur',
 *  'muffs' or 'beret'. glide: on skates, arms out. */
function folk(k, p) {
  const s = p.s || 0.92, big = p.head || 1, coat = p.coat == null ? 0xffffff : p.coat, tint = p.coat == null;
  const box = (w, h, d, c, x, y, z, o) => k.box(w * s, h * s, d * s, c, x * s, y * s, z * s, o);
  const cyl = (a, b, h, c, x, y, z, seg) => k.cyl(a * s * big, b * s * big, h * s * big, c, x * s, y * s, z * s, { seg });
  const hair = p.hair || 0x5a3820;
  // Left leg and right arm go forward together (+z is the left side). A skater
  // glides: shorter, slower strokes
  const leg = (z, a) => ({ swing: { x: 0, y: 3.2 * s, a: z * (a || 0.52) } }), arm = z => ({ swing: { x: 0, y: 5.9 * s, a: -z * 0.38 } });
  if (k.lite) {
    for (const z of [1, -1]) box(1.6, 2.95, 1.3, p.pants, 0, 0.05, z * 0.75, leg(z, p.glide && 0.3));
    box(2.8, 3.8, 4.7, coat, 0, 2.5, 0, { taper: 0.72, tint });
    box(2.7 * big, 2.5 * big, 2.7 * big, p.skin, 0.25, 6, 0);
    box(3.3 * big, 1.9 * big, 3.3 * big, p.hatColor, -0.1, 6 + 1.9 * big, 0, { taper: 0.66 });
    return;
  }
  if (p.glide) {                                   // pushing off with the back leg
    box(1.3, 3.2, 1.35, p.pants, 0.5, 0.55, 0.6, Object.assign({ rz: -0.12 }, leg(1, 0.3)));
    box(1.3, 3.2, 1.35, p.pants, -1, 1.1, -0.6, Object.assign({ rz: -0.8 }, leg(-1, 0.3)));
    box(2.7, 0.55, 0.6, NIGHT, 0.7, 0, 0.6, leg(1, 0.3)); box(1.9, 0.55, 0.6, NIGHT, -2, 0.9, -0.6, Object.assign({ rz: -0.8 }, leg(-1, 0.3)));
    box(2.6, 3.9, 3.4, coat, 0.1, 2.8, 0, { taper: 0.82, tint, rz: -0.22 });
    box(1, 2.7, 1, coat, 0.2, 3.7, 2, { rx: -0.95, tint }); box(1, 2.7, 1, coat, 0.2, 3.7, -2, { rx: 0.95, tint });
  } else {
    for (const z of [1, -1]) box(1.35, 3.1, 1.4, p.pants, 0, 0.05, z * 0.8, leg(z));
    box(2.7, 4.1, 3.5, coat, 0, 2.3, 0, { taper: 0.82, tint });
    for (const z of [1, -1]) box(1.1, 3.1, 1.1, coat, 0, 3, z * 2.1, Object.assign({ tint }, arm(z)));
  }
  const fx = p.glide ? 0.7 : 0.15, fy = p.glide ? 0.1 : 0;
  cyl(1.6, 1.85, 1, p.scarf, fx - 0.1, 5.7 + fy, 0, 6);
  k.ball(1.6 * s * big, p.skin, (fx + 0.1) * s, (6.1 + fy) * s, 0, { seg: 5 });
  const hy = 6.1 + fy + 1.75 * big, hc = p.hatColor;
  if (p.hat === 'muffs') {
    k.ball(1.8 * s * big, hair, (fx - 0.3) * s, (6.45 + fy) * s, 0, { seg: 6, sy: 0.95 });
    box(0.9, 0.5, 2.9, hc, fx - 0.1, 9.35 + fy, 0); for (const z of [-1.75, 1.75]) box(1.6, 1.7, 0.9, hc, fx, 7 + fy, z);
  } else if (p.hat === 'fur') {
    box(3.5 * big, 1.2 * big, 3.5 * big, p.band, fx - 0.1, hy, 0, { bevel: 0.4 * s }); box(1.4, 1.7, 3.8 * big, p.band, fx - 0.5, hy - 1.3, 0);
    box(2.7 * big, 1.1 * big, 2.7 * big, hc, fx - 0.1, hy + 1.05 * big, 0, { bevel: 0.4 * s });
  } else if (p.hat === 'beret') {
    box(1.1, 2.6, 3, hair, fx - 1.2, 6.2 + fy, 0, { bevel: 0.3 });
    k.cyl(1.5 * s, 2.25 * s, 1.3 * s, hc, (fx - 0.3) * s, (hy + 0.45) * s, 0, { seg: 7, rz: 0.12 }); box(0.5, 0.6, 0.5, hc, fx - 0.3, hy + 1.6, 0);
  } else {
    cyl(2, 2, 0.75, p.band || WHITE, fx - 0.1, hy, 0, 6); cyl(0.9, 1.85, 1.3, hc, fx - 0.1, hy + 0.7 * big, 0, 6);
    box(1.15, 1.1, 1.15, p.band || WHITE, fx - 0.1, hy + 1.85 * big, 0, { ry: 0.5 });
  }
}

registerItem('wiwalker', { r: 3, h: 10, label: 'Person' }, [
  k => folk(k, { skin: SKIN[0], pants: 0x35548a, scarf: MUST, hat: 'pom', hatColor: 0x2f8f60, band: MUST }),
  k => { folk(k, { skin: SKIN[1], pants: 0x4a3a32, scarf: MUST, hat: 'fur', hatColor: RED_D, band: 0x7a4a2c }); k.box(1.9, 1.7, 0.8, LOG_D, 0, 1.2, -2.35, { swing: { x: 0, y: 5.4, a: 0.38 } }); },
  k => { folk(k, { skin: SKIN[2], pants: 0x3a3048, scarf: WHITE, hat: 'beret', hatColor: PINK, hair: 0x2c1a14 }); gift(k, 1.9, 1.8, GREEN, WARM, 0.5, 1.4, 1.9, 0.2); },
  k => { folk(k, { skin: SKIN[0], pants: 0x2f5f52, scarf: TEAL, hat: 'muffs', hatColor: WHITE, hair: 0xd08a34 }); k.box(1.5, 2.9, 2.7, NIGHT, -1.9, 3, 0, { bevel: 0.4 }); },
  k => folk(k, { skin: SKIN[3], pants: 0x5a5f6c, scarf: ORANGE, hat: 'pom', hatColor: NIGHT, band: ORANGE }),
], { tints: COATS, clutter: true });

registerItem('wikid', { r: 2.5, h: 7.5, label: 'Kid' }, [
  k => folk(k, { s: 0.66, head: 1.22, skin: SKIN[0], pants: 0x2f6fae, scarf: RED, hat: 'pom', hatColor: BLUE, band: RED }),
  k => folk(k, { s: 0.66, head: 1.22, skin: SKIN[1], pants: 0x4a4f5a, scarf: MUST, hat: 'pom', hatColor: GREEN, band: MUST }),
  k => folk(k, { s: 0.68, head: 1.18, skin: SKIN[2], pants: 0x6b3f78, scarf: PINK, hat: 'fur', hatColor: PINK, band: 0xf1dfc4 }),
], { tints: COATS, clutter: true });

registerItem('wiskater', { r: 3, h: 10, label: 'Skater' }, [
  k => folk(k, { glide: true, s: 0.86, skin: SKIN[2], pants: NIGHT, scarf: WHITE, hat: 'pom', hatColor: TEAL }),
  k => folk(k, { glide: true, s: 0.86, skin: SKIN[0], pants: 0x3f3550, scarf: MUST, hat: 'muffs', hatColor: PINK, hair: 0x7a3d1c }),
  k => folk(k, { glide: true, s: 0.86, skin: SKIN[3], pants: 0x4b3a30, scarf: RED, hat: 'pom', hatColor: NIGHT, band: MUST }),
], { tints: COATS, stride: 16 });

// ---- Animals ----------------------------------------------------------------------
registerItem('wipenguin', { r: 1.7, h: 4.6, label: 'Penguin' }, [RED, MUST].map(sc => k => {
  const L = k.lite, c = 0x26344f;
  const foot = z => ({ swing: { x: 0, y: 1.3, a: z * 0.6 } });
  for (const z of [1, -1]) k.box(L ? 1.6 : 1.9, 0.4, 0.8, ORANGE, 0.4, 0.02, z * 0.5, foot(z));
  if (L) { k.box(2, 2.7, 2.2, c, -0.1, 0.3, 0, { taper: 0.8 }); k.box(0.5, 2, 1.5, SNOW, 0.95, 0.4, 0); k.box(1.7, 1.5, 1.7, c, 0.1, 3, 0); k.box(1, 0.5, 0.7, ORANGE, 1.2, 3.3, 0); return; }
  k.ball(1.3, c, -0.15, 0.2, 0, { seg: 7, sy: 1.25 }); k.ball(1.05, SNOW, 0.35, 0.35, 0, { seg: 6, sy: 1.2 });
  k.ball(1, c, 0.1, 2.65, 0, { seg: 6 });
  k.cyl(0.95, 1.1, 0.5, sc, 0.05, 2.55, 0, { seg: 6 });
  k.cyl(0, 0.38, 0.9, ORANGE, 1.1, 2.95, 0, { seg: 4, rz: -HP });
  for (const s of [-1, 1]) k.box(0.8, 1.8, 0.35, c, -0.1, 1, s * 1.2, { rx: -s * 0.35 });
}), { clutter: true });

/** Dog-shaped animal in chunky blocks. */
function hound(k, c) {
  const L = k.lite;
  k.box(4, 1.9, 2.1, c.coat, -0.5, 1.5, 0, { bevel: 0.5 });
  k.box(1.9, 2, 2.1, c.coat, 1.5, 2.5, 0, { bevel: 0.4 });
  k.box(1, 1, 1.1, c.face, 2.4, 2.6, 0);
  const leg = (x, z) => ({ swing: { x, y: 1.8, a: (x > -0.4) === (z > 0) ? 0.55 : -0.55 } });   // diagonal legs together
  if (L) { for (const [x, z] of [[1, 0.5], [1, -0.5], [-1.9, 0.5], [-1.9, -0.5]]) k.box(0.75, 1.55, 0.6, c.leg, x, 0.05, z, leg(x, z)); k.box(1.3, 1.1, 1.1, c.tail, -1.95, 2.6, 0, { rz: -0.5 }); return; }
  k.box(0.35, 0.45, 0.5, BLACK, 2.85, 3.2, 0);
  for (const z of [-0.65, 0.65]) k.cyl(0, 0.55, 1, c.ear, 1.2, 3.6, z, { seg: 4, ry: PI / 4 });
  for (const [x, z] of [[1, 0.65], [1, -0.65], [-1.9, 0.65], [-1.9, -0.65]]) k.box(0.75, 1.7, 0.7, c.leg, x, 0, z, leg(x, z));
}
registerItem('wihusky', { r: 3, h: 5, label: 'Husky' }, [[0x56677f, RED], [0x8a5a3c, BLUE]].map(([coat, harness]) => k => {
  hound(k, { coat, face: SNOW, leg: 0xe4ecf4, ear: 0x35425a, tail: coat });
  if (k.lite) return;
  k.box(0.9, 2.1, 2.3, harness, 0.4, 1.5, 0);
  k.box(1.3, 0.5, 2.15, SNOW, 1.9, 2.5, 0);
  k.box(0.9, 1.7, 0.9, coat, -2.4, 2.8, 0, { rz: 0.35 }); k.box(1.3, 0.8, 0.9, SNOW, -2, 4.1, 0);        // tail curled over the back
}), { clutter: true });
registerItem('wifox', { r: 2.9, h: 4.6, label: 'Fox' }, [k => {
  const c = 0xe06c24;
  hound(k, { coat: c, face: SNOW, leg: 0x4a2c22, ear: 0x4a2c22, tail: c });
  if (k.lite) return;
  k.ball(0.95, c, -1.65, 2.3, 0, { seg: 6, sx: 1.15 }); k.ball(0.6, SNOW, -2.15, 3.1, 0, { seg: 4 });
  k.box(1.2, 0.9, 1.5, SNOW, 1.35, 1.5, 0);
}], { clutter: true });

registerItem('wireindeer', { r: 5.6, h: 12, label: 'Reindeer' }, [[0x9a6238, 0xe9d6b4, RED], [0x6f4a36, 0xd9c6a8, GREEN]].map(([c, pale, cloth]) => k => {
  const L = k.lite;
  k.box(6.2, 3, 3, c, -1, 3.7, 0, { bevel: 0.8 });
  k.box(1.9, 3.8, 1.9, pale, 2.5, 4.8, 0, { rz: -0.5 });
  k.box(2.9, 1.8, 2.1, c, 3.7, 7.3, 0, { bevel: 0.45, rz: -0.12 });
  k.box(2.4, 3.1, 3.3, cloth, -1, 3.8, 0);
  const leg = (x, z) => ({ swing: { x, y: 3.9, a: (x > 0) === (z > 0) ? 0.45 : -0.45 } });   // diagonal legs together
  if (L) {
    for (const x of [1.3, -3.3]) for (const z of [0.8, -0.8]) k.box(0.9, 3.75, 0.8, c, x, 0.05, z, leg(x, z));
    for (const s of [-1, 1]) k.box(0.7, 3.6, 0.6, pale, 2.6, 8.4, s * 1.5, { rx: s * 0.5 });
    return;
  }
  k.box(0.8, 0.9, 1, 0x3a2a24, 5, 7.2, 0);
  for (const [x, z] of [[1.3, 0.9], [1.3, -0.9], [-3.3, 0.9], [-3.3, -0.9]]) k.box(0.95, 3.9, 0.9, x > 0 ? c : 0x5d3b28, x, 0, z, leg(x, z));
  k.box(1.1, 1, 1, SNOW, -4.4, 5.5, 0); k.box(0.4, 3.2, 3.4, MUST, 0.35, 3.75, 0); k.box(0.4, 3.2, 3.4, MUST, -2.35, 3.75, 0);
  const h = 0xd9b98a;
  for (const s of [-1, 1]) {                       // antlers: a beam that forks forwards and back
    k.box(0.6, 1, 1.4, c, 2.6, 8, s * 1.4);
    k.box(0.65, 2.3, 0.65, h, 2.7, 8.8, s * 1.15, { rx: s * 0.5 }); k.box(0.6, 2, 0.6, h, 2.3, 10.2, s * 2, { rz: 0.45 });
    k.box(2.2, 0.55, 0.55, h, 3.5, 10.2, s * 1.9, { rz: 0.5 });
  }
}));

// ---- Little things ------------------------------------------------------------------
registerItem('wisnowball', { r: 1.7, h: 2.4, label: 'Snowballs' }, [RED, BLUE, MUST].map(c => k => {
  const L = k.lite, b = 0xe3effc;
  k.cyl(1.5, 1.65, 0.3, 0x6f9bd0, 0, 0, 0, { seg: L ? 5 : 7 });
  if (L) { k.box(1.9, 1, 1.9, SNOW, 0, 0.3, 0, { taper: 0.8 }); k.box(1.1, 1, 1.1, SNOW, 0, 1.3, 0, { taper: 0.7 }); k.box(1.1, 0.7, 0.8, c, 0.6, 0.3, 0.75); return; }
  for (const [x, z] of [[-0.75, 0.35], [0.45, -0.7]]) k.ball(0.78, b, x, 0.2, z, { seg: 5 });
  k.ball(0.75, SNOW, -0.05, 1, -0.1, { seg: 5 });
  k.box(1.3, 0.75, 0.85, c, 0.55, 0.3, 0.8, { ry: 0.5, bevel: 0.25 }); k.box(0.4, 0.85, 1, WHITE, 0, 0.28, 1.1, { ry: 0.5 });   // lost mitten
}), { clutter: true });

const WRAPS = [0xd13b3b, 0x2f8f60, 0x2f74c4, 0xe8a42e, 0x7d57b8, 0xe0608f];
registerItem('wigift', { r: 2, h: 3.6, label: 'Gift' }, [
  k => { const t = { tint: true };                 // cube
    k.box(2.7, 2.5, 2.7, 0xffffff, 0, 0, 0, t); k.box(0.75, 2.6, 2.85, SNOW, 0, 0, 0); k.box(2.85, 2.6, 0.75, SNOW, 0, 0, 0);
    if (k.lite) return;
    k.box(2.9, 0.7, 2.9, 0xdddddd, 0, 1.9, 0, t); k.box(0.8, 0.8, 3, SNOW, 0, 1.9, 0); k.box(3, 0.8, 0.8, SNOW, 0, 1.9, 0);
    for (const s of [-1, 1]) k.box(1.3, 0.75, 0.7, SNOW, s * 0.65, 2.7, 0, { rz: s * 0.45, ry: 0.5 }); },
  k => { const t = { tint: true };                 // two in a stack
    k.box(2.9, 1.7, 2.5, 0xffffff, 0, 0, 0, t); k.box(0.7, 1.8, 2.65, SNOW, 0, 0, 0);
    k.box(2, 1.3, 2, MUST, 0.1, 1.75, 0, { ry: 0.5 }); if (k.lite) return;
    k.box(3.05, 1.8, 0.7, SNOW, 0, 0, 0); k.box(0.55, 1.4, 2.15, RED, 0.1, 1.75, 0, { ry: 0.5 }); k.box(2.15, 1.4, 0.55, RED, 0.1, 1.75, 0, { ry: 0.5 });
    k.box(1.3, 0.5, 0.6, RED, 0.1, 3.1, 0, { ry: 1.2 }); },
  k => { const t = { tint: true }, L = k.lite;     // round hat box
    k.cyl(1.7, 1.7, 2, 0xffffff, 0, 0, 0, { seg: L ? 6 : 9, tint: true }); k.cyl(1.9, 1.9, 0.7, SNOW, 0, 1.9, 0, { seg: L ? 6 : 9 });
    if (L) return;
    k.box(3.9, 0.25, 0.7, 0xffffff, 0, 2.5, 0, t); k.box(0.7, 0.25, 3.9, 0xffffff, 0, 2.5, 0, t); k.ball(0.55, 0xffffff, 0, 2.4, 0, { seg: 4, tint: true }); },
], { tints: WRAPS, clutter: true });

registerItem('wicane', { r: 1.5, h: 9, label: 'Candy cane' }, [RED, GREEN].map(c => k => {
  const L = k.lite;
  if (L) {
    k.box(1.3, 5.6, 1.3, c, -0.6, 0, 0); k.box(1.4, 1.1, 1.4, SNOW, -0.6, 1.6, 0); k.box(1.4, 1.1, 1.4, SNOW, -0.6, 3.9, 0);
    k.box(2.5, 1.3, 1.3, c, 0.05, 7.2, 0, { taper: 0.9 }); k.box(1.3, 1.9, 1.35, SNOW, -0.6, 5.4, 0); return;
  }
  heap(k, 1.45, 0.7, 0, 0, 0, 5);
  for (let i = 0; i < 4; i++) k.box(1.15, 1.65, 1.15, i % 2 ? SNOW : c, -0.55, i * 1.65, 0, { ry: PI / 4 });
  k.box(1.25, 1.9, 1.3, c, -0.4, 6.3, 0, { rz: -0.35 }); k.box(1.4, 1.25, 1.2, SNOW, 0.1, 7.65, 0);
  k.box(1, 1.8, 1.2, c, 0.7, 6.5, 0, { rz: 0.25 });
  k.box(1.3, 1, 0.6, c === RED ? GREEN : RED, -0.55, 4.3, 0.65, { bevel: 0.25 });
}), { clutter: true });

registerItem('wicandle', { r: 1.6, h: 6, label: 'Candle' }, [RED, CREAM, 0x2f8f60].map(c => k => {
  const L = k.lite, seg = L ? 5 : 7, r = c === RED ? GLOW : RED;
  k.cyl(1.45, 1.6, 0.8, PINE, 0, 0, 0, { seg, topColor: PINE_L });
  k.cyl(0.92, 0.95, 3.5, c, 0, 0.6, 0, { seg, topColor: 0xfff0c8 });
  k.cyl(0, 0.62, 1.9, 0xffa42a, 0, 4.2, 0, { seg: L ? 4 : 5 });
  if (L) return;
  k.cyl(0, 0.34, 1.1, GLOW, 0, 4.3, 0.22, { seg: 4 });
  k.cyl(1.05, 1.05, 0.5, c === CREAM ? 0xfff6dc : SNOW, 0, 3.6, 0, { seg });
  for (const t of [0.4, 2.5, 4.6]) k.box(0.65, 0.6, 0.65, r, Math.sin(t) * 1.15, 0.7, Math.cos(t) * 1.15, { ry: t });
}), { clutter: true });

registerItem('wilantern', { r: 2, h: 18, label: 'Lantern' }, [PINE_D, RED_D].map(c => k => {
  if (k.lite) { k.box(1.1, 13, 1.1, c, 0, 0, 0); k.cyl(1.7, 1.2, 3, WARM, 0, 12.6, 0, { seg: 4 }); k.cyl(0.4, 2.1, 1.6, SNOW, 0, 15.6, 0, { seg: 4 }); return; }
  k.cyl(1.1, 1.7, 1.5, c, 0, 0, 0, { seg: 6 }); k.cyl(0.5, 0.65, 11.5, c, 0, 1.2, 0, { seg: 5 });
  k.cyl(1.3, 0.9, 0.5, c, 0, 12.4, 0, { seg: 6 }); k.cyl(1.6, 1.15, 2.8, WARM, 0, 12.8, 0, { seg: 6 });
  k.cyl(0.9, 2.05, 0.9, c, 0, 15.5, 0, { seg: 6 }); k.cyl(0.3, 1.65, 1.5, SNOW, 0, 16.1, 0, { seg: 6 });
  k.box(2.1, 1.1, 0.8, c === RED_D ? GREEN : RED, 0, 9.4, 0.6);
}));

registerItem('wibarrel', { r: 2.4, h: 5.4, label: 'Barrel' }, [false, true].map(apples => k => {
  const L = k.lite, seg = L ? 6 : 8;
  if (L) k.cyl(1.9, 1.9, 4.3, LOG, 0, 0, 0, { seg }); else k.lathe([[1.7, 0], [2.15, 2.15], [1.75, 4.3]], LOG, 0, 0, 0, { seg });
  if (!L) for (const y of [0.6, 2.9]) k.lathe([[y < 1 ? 1.95 : 2.13, 0], [y < 1 ? 2.05 : 2.03, 0.55]], IRON, 0, y, 0, { seg });
  if (apples) {
    if (L) { k.cyl(1, 1.5, 0.9, RED, 0, 4.3, 0, { seg: 5 }); return; }
    for (const [x, z] of [[-0.8, 0.5], [0.85, 0.35], [0, -0.8]]) k.ball(0.75, RED, x, 3.95, z, { seg: 4 });
    k.box(0.9, 0.9, 0.9, 0x7bc043, 0, 4.6, 0.2, { ry: 0.5 });
  } else k.cyl(1.3, 2.2, 1.1, SHADE, 0, 4.2, 0, { seg: L ? 5 : 8, topColor: SNOW });
}), { clutter: true });

registerItem('wisled', { r: 3.4, h: 4, label: 'Sled' }, [[RED, GREEN], [BLUE, MUST]].map(([c, g]) => k => {
  const L = k.lite;
  if (L) { k.box(5.8, 1, 2.6, c, -0.2, 0.4, 0); k.box(1.6, 0.6, 2.6, c, 2.35, 1.4, 0, { rz: 0.8 }); k.box(1.9, 1.9, 1.9, g, -1.4, 1.4, 0); return; }
  for (const z of [-1.2, 1.2]) {
    k.box(5.2, 0.5, 0.5, c, -0.55, 0, z); k.box(1.6, 0.5, 0.5, c, 2.3, 0.5, z, { rz: 0.85 });
  }
  k.box(5, 1.5, 2.6, PLANK, -0.4, 0.4, 0, { taper: 0.94 });
  k.box(0.6, 0.5, 2.9, c, 2.6, 1.6, 0);
  gift(k, 1.9, 1.6, g, SNOW, -1.5, 1.9, 0, 0.15);
}));

registerItem('wilogs', { r: 3.6, h: 4, label: 'Firewood' }, [k => {
  const L = k.lite, r = 1.02;
  if (L) { k.box(5.8, 1.9, 3.7, LOG, 0, 0, 0, { taper: 0.85 }); k.box(3.6, 1.1, 3.7, LOG_L, 0, 1.9, 0); k.box(3.6, 0.8, 3.4, SNOW, 0, 3, 0, { taper: 0.8 }); return; }
  for (const [x, y] of [[-2.05, 0], [0, 0], [2.05, 0], [-1, 1.7], [1, 1.7]])
    k.cyl(r, r, 3.8, LOG, x, y + r - 1.9, 0, { rx: HP, seg: 7, topColor: 0xe2b474 });
  cap(k, 3.9, 0.9, 3.5, 0, 3.1, -0.1);
}]);

function snowman(k, o) {
  const L = k.lite, a = 0xdcebfa;
  k.cyl(2.9, 3.2, 0.5, 0x86aede, 0, 0, 0, { seg: 6, topColor: 0xb7d2f0 });
  if (L) {
    k.cyl(1.9, 2.6, 3.2, a, 0, 0.3, 0, { seg: 5 }); k.box(2.8, 2.3, 2.8, SNOW, 0, 3.3, 0, { taper: 0.8 }); k.box(3.1, 0.8, 3.1, o.scarf, 0, 5.1, 0);
    k.box(2.1, 1.8, 2.1, SNOW, 0, 5.7, 0); k.box(2.4, 1.8, 2.4, o.hat, 0, 7.4, 0, { taper: 0.9 }); return;
  }
  k.ball(2.55, a, 0, 0.1, 0, { seg: 6, sy: 0.85 }); k.ball(1.85, SNOW, 0, 3.3, 0, { seg: 5 }); k.ball(1.4, SNOW, 0, 5.7, 0, { seg: 5 });
  k.cyl(1.35, 1.6, 0.8, o.scarf, 0, 5.5, 0, { seg: 6 }); k.box(0.9, 2, 0.5, o.scarf, 0.9, 3.9, 1.6, { rx: -0.15, rz: 0.1 });
  k.cyl(0, 0.4, 1.9, ORANGE, 0, 6.1, 2, { seg: 4, rx: HP });
  k.box(1.3, 0.4, 0.4, BLACK, 0, 7.25, 1.15);
  for (const s of [-1, 1]) k.box(2, 0.45, 0.45, LOG_D, s * 2.3, 4.9, 0, { rz: s * 0.45 });
}
registerItem('wisnowman', { r: 3.4, h: 9.5, label: 'Snowman' }, [
  k => { snowman(k, { scarf: RED, hat: BLACK });            // top hat
    if (!k.lite) { k.box(3.4, 0.4, 3.4, BLACK, 0, 7.8, 0); k.cyl(1.3, 1.2, 1.5, BLACK, 0, 8.3, 0, { seg: 6 }); k.box(2.4, 0.5, 2.4, RED, 0, 8.2, 0); } },
  k => { snowman(k, { scarf: MUST, hat: GREEN });           // woolly hat
    if (!k.lite) { k.cyl(1.55, 1.55, 0.6, MUST, 0, 7.6, 0, { seg: 7 }); k.cyl(0.5, 1.45, 1.4, GREEN, 0, 8.1, 0, { seg: 7 }); k.box(0.9, 0.9, 0.9, MUST, 0, 9.1, 0, { ry: 0.5 }); } },
  k => { snowman(k, { scarf: BLUE, hat: RED });             // bucket on the head
    if (!k.lite) { k.cyl(1, 1.5, 1.9, RED, 0, 7.9, 0, { seg: 7, rz: 0.18 }); k.box(0.5, 6.6, 0.5, LOG, -2.5, 0.3, 0.6); k.cyl(0.9, 0.5, 1.5, MUST, -2.5, 6.6, 0.6, { seg: 5 }); } },
]);

registerItem('wiskis', { r: 2.2, h: 12, label: 'Skis' }, [[RED, MUST], [BLUE, ORANGE], [0x2f9c6a, PINK]].map(([c, p]) => k => {
  const L = k.lite;
  heap(k, 2.1, 0.9, 0, 0, 0, L ? 5 : 7);
  if (L) { k.box(2.3, 11.2, 0.6, c, 0, 0.2, 0); k.box(2.4, 2, 0.7, SNOW, 0, 5, 0); return; }
  for (const s of [-1, 1]) {
    k.box(1.1, 10.2, 0.45, c, s * 0.68, 0.3, 0, { rz: s * 0.05 }); k.box(1.1, 1.7, 0.45, c, s * 0.45, 10.2, 0.35, { rx: 0.5, rz: s * 0.05 });
    k.box(1.2, 1.4, 0.6, SNOW, s * 0.66, 7, 0, { rz: s * 0.05 }); k.box(0.8, 1.6, 0.9, IRON, s * 0.7, 3.8, 0.3);
    k.box(0.35, 8.4, 0.35, IRON, s * 1.55, 0.3, 0.7, { rz: s * 0.06 }); k.box(0.65, 1.3, 0.65, p, s * 1.3, 8.3, 0.7);
  }
}));

// ---- Medium: 5 to 10 -----------------------------------------------------------------
registerItem('wifirepit', { r: 5, h: 5.5, label: 'Fire pit' }, [k => {
  const L = k.lite;
  k.cyl(4.7, 4.9, 0.3, 0x7d6a5c, 0, 0, 0, { seg: L ? 6 : 9 });
  if (L) { k.cyl(2, 2.6, 1.2, STONE, 0, 0.2, 0, { seg: 6, topColor: BLACK }); k.cyl(0, 1.5, 4.3, 0xff8a1e, 0, 1, 0, { seg: 4 }); for (const s of [-1, 1]) k.box(1.5, 1.6, 4.4, LOG, s * 3.9, 0.2, 0, { topColor: SNOW }); return; }
  for (let i = 0; i < 7; i++) { const t = i / 7 * PI * 2; k.box(1.7, 1.2, 1.1, i % 2 ? STONE : STONE_D, Math.sin(t) * 2.1, 0.2, Math.cos(t) * 2.1, { ry: t, taper: 0.8 }); }
  for (const a of [0.3, 1.9]) k.box(3.2, 0.8, 0.8, LOG_D, 0, 0.9, 0, { ry: a });
  k.cyl(0, 1.5, 3.9, 0xff7a1a, 0, 1.3, 0, { seg: 6 }); k.cyl(0, 0.9, 2.9, 0xffc43a, 0.35, 1.5, 0.6, { seg: 5 }); k.cyl(0, 0.7, 2.4, 0xffc43a, -0.8, 1.4, 0.2, { seg: 5 });
  for (const s of [-1, 1]) {                       // log seats, one with a blanket
    k.cyl(0.85, 0.85, 4.6, LOG, s * 3.6, 0.15 - 1.45, 0, { rx: HP, seg: 6, topColor: 0xe2b474 });
    k.box(1.5, 0.6, s > 0 ? 2 : 3.4, s > 0 ? RED : SNOW, s * 3.6, 1.5, s > 0 ? 0.6 : 0, { bevel: 0.25 });
  }
}]);

registerItem('wibench', { r: 5.5, h: 5.4, label: 'Bench' }, [[RED, RED_D, TEAL], [PINE_L, PINE, RED]].map(([c, d, g]) => k => {
  const L = k.lite;
  if (L) { k.box(10.2, 0.6, 3, c, 0, 2, 0.2); k.box(10.2, 2.6, 0.5, d, 0, 2.6, -1.7); k.box(8.6, 2, 1.6, IRON, 0, 0, 0); k.box(6, 1, 2.6, SNOW, -2, 2.6, 0.2); return; }
  for (const z of [-0.7, 0.5, 1.6]) k.box(10.2, 0.5, 0.95, c, 0, 2, z - 0.1);
  for (const y of [2.9, 4]) k.box(10.2, 0.9, 0.5, y > 3 ? c : d, 0, y, -1.7, { rx: -0.15 });
  for (const x of [-4, 4]) { k.box(0.8, 2, 2.9, IRON, x, 0, 0.3); k.box(0.8, 3.2, 0.6, IRON, x, 1.8, -2.1); }
  cap(k, 5.6, 0.9, 2.5, -2, 2.4, 0.2); cap(k, 9.4, 0.6, 1, 0, 4.75, -1.8);
  gift(k, 1.9, 1.5, g, GLOW, 2.9, 2.5, 0.3, 0.3);
}));

registerItem('wipinesmall', { r: 5, h: 17, label: 'Little pine' }, [
  k => { k.cyl(0.9, 1.2, 3, LOG_D, 0, 0, 0, { seg: 5 }); fir(k, [[4.8, 7, 1.8], [3.9, 6.6, 5.6], [2.8, 7, 9.8]], 0, 0, 0); },
  k => { k.cyl(0.9, 1.2, 3, LOG_D, 0, 0, 0, { seg: 5 });   // dressed up for the season
    fir(k, [[4.6, 7.6, 1.8], [3.6, 7, 6.2], [2.4, 5.4, 10.6]], 0, 0, 0, { snow: 0.55, a: PINE_L, b: 0x38a06b });
    if (k.lite) return;
    for (let i = 0; i < 7; i++) { const t = i * 0.9 - 0.7, up = i < 4; k.box(1, 1, 1, [RED, WARM, 0x45a8f5][i % 3], Math.sin(t) * (up ? 3.7 : 2.75), up ? 2.9 : 7.4, Math.cos(t) * (up ? 3.7 : 2.75), { ry: t, rx: 0.5 }); }
    k.box(1.3, 1.3, 0.5, WARM, 0, 15.6, 0, { rz: PI / 4 }); },
]);
registerItem('wipine', { r: 7.6, h: 33, label: 'Pine tree' }, [
  k => { k.cyl(1.3, 1.8, 6, LOG_D, 0, 0, 0, { seg: 5 }); fir(k, [[7.2, 11, 3.6], [6.1, 10.5, 9.4], [4.9, 10, 15.4], [3.5, 10.6, 21.6]], 0, 0, 0); },
  k => { k.cyl(1.3, 1.8, 6, LOG_D, 0, 0, 0, { seg: 5 }); fir(k, [[6.8, 14, 3.6], [5.4, 13, 11.4], [3.7, 13, 19.4]], 0, 0, 0, { a: PINE_D, b: PINE, snow: 0.72 }); },
  k => { k.cyl(1.3, 1.8, 6, LOG_D, 0, 0, 0, { seg: 5 });    // one that leans under its load
    fir(k, [[7, 12, 3.4], [5.8, 11, 10]], 0, 0, 0, { a: PINE_L, b: PINE }); fir(k, [[4.5, 10.5, 16.4], [2.9, 9, 23]], 0.5, 0, 0.3, { a: PINE_L, b: PINE }); },
]);

registerItem('wisnowmobile', { r: 5.5, h: 7, label: 'Snowmobile' }, [k => {
  const L = k.lite, t = { tint: true };
  side(k, [[-5, 0.2], [0.4, 0.2], [1, 1], [0.4, 2], [-4.6, 2], [-5.3, 1.1]], 2.4, BLACK, 0);           // track
  side(k, [[-1.4, 1.5], [3.8, 1.2], [4.7, 2.1], [3.6, 3.5], [0.9, 4.4], [-1.4, 3.2]], 3.2, 0xffffff, 0, t);
  k.box(4.4, 1.2, 2.2, 0x3a2a26, -2.9, 2.3, 0, { bevel: 0.4 });
  k.box(0.4, 2.2, 2.7, ICE_L, 1.5, 4.1, 0, { rz: 0.5 });
  if (L) { k.box(3.4, 0.5, 4.2, 0xffffff, 3.2, 0, 0, t); return; }
  for (const z of [-1.7, 1.7]) { k.box(3.8, 0.4, 0.9, RED_D, 2.4, 0, z); k.box(1.1, 0.4, 0.9, RED_D, 4.4, 0.3, z, { rz: 0.7 }); k.box(0.5, 1.7, 0.5, IRON, 2.5, 0.3, z * 0.85); }
  k.box(0.5, 0.5, 3.9, IRON, 0.4, 4.9, 0); k.box(1, 1, 0.5, 0xd0d0d0, -5, 3, 0, t);
  k.box(0.5, 0.9, 2, GLOW, 4.05, 2.3, 0); k.box(2.2, 0.25, 0.9, SNOW, 2.2, 3.85, 0, { rz: -0.33 });
  k.box(1.8, 1.5, 2.4, MUST, -4, 3.4, 0, { bevel: 0.3 });                                             // bag on the back
}], { tints: [0xd13b3b, 0x2f74c4, 0xe8a42e, 0x2f9c6a, 0x7d57b8] });

registerItem('wiicesculpt', { r: 6, h: 21, label: 'Ice sculpture' }, [
  k => { const L = k.lite;                         // swan
    k.cyl(5.2, 5.7, 1.4, NIGHT, 0, 0, 0, { seg: L ? 6 : 8 }); k.cyl(4.4, 4.6, 1.8, ICE_DD, 0, 1.4, 0, { seg: L ? 6 : 8, topColor: SNOW });
    k.ball(3.1, ICE, -0.5, 3, 0, { seg: L ? 5 : 8, sx: 1.4, sy: 0.85 });
    k.box(1.7, 5.4, 1.5, ICE, 3, 6.6, 0, { rz: -0.25 }); k.box(1.5, 5, 1.4, ICE_L, 2.5, 11.4, 0, { rz: 0.45 });
    k.box(3, 1.6, 1.6, ICE_L, 2.5, 15.6, 0, { bevel: 0.4 });
    k.cyl(0, 0.7, 2, ICE_DD, 4.7, 15.3, 0, { seg: 4, rz: -HP });
    for (const s of [-1, 1]) {                     // wings, lifted
      k.box(5, 5, 0.9, ICE_D, -1.6, 5.8, s * 2.5, { rx: s * 0.06, rz: 0.3, taper: 0.8 });
      if (!L) k.box(4, 5, 0.9, ICE_L, -2.6, 9.4, s * 2.3, { rx: -s * 0.08, rz: 0.45, taper: 0.5 });
    }
    if (!L) { k.box(1.2, 2.4, 1.2, ICE_L, 1.9, 16.9, 0, { rz: 0.3, taper: 0.3 }); k.box(2.4, 2.6, 2.4, ICE, -4.2, 5.4, 0, { rz: 0.9, taper: 0.5 }); } },
  k => { const L = k.lite, cy = 13.4;              // giant snowflake
    k.cyl(5.2, 5.7, 1.4, NIGHT, 0, 0, 0, { seg: L ? 6 : 8 }); k.cyl(3, 4.2, 3.6, ICE_DD, 0, 1.4, 0, { seg: L ? 5 : 8, topColor: SNOW });
    for (let i = 0; i < 3; i++) k.box(14.2, 1.7, 1.7, ICE, 0, cy - 0.85, 0, { rz: i * PI / 3 + PI / 6 });
    k.cyl(2.3, 2.3, 2.4, ICE_L, 0, cy - 1.2, 0, { rx: HP, seg: 6 });
    if (L) return;
    for (let i = 0; i < 6; i++) { const t = i * PI / 3 + PI / 6; for (const s of [-1, 1]) k.box(2.8, 1.1, 1.4, ICE_D, Math.cos(t + s * 0.2) * 5.2, cy + Math.sin(t + s * 0.2) * 5.2 - 0.5, 0, { rz: t + s * 0.9 }); } },
]);

registerItem('wihedge', { r: 8, h: 6.4, label: 'Snowy hedge' }, [k => {
  const L = k.lite;
  if (L) { k.box(14.6, 4, 4.2, PINE, 0, 0, 0); k.box(14.2, 1.5, 3.8, SHADE, 0, 4, 0, { topColor: SNOW }); return; }
  k.box(14.6, 4.2, 4.2, PINE, 0, 0, 0, { bevel: 0.6, topColor: PINE_L });
  [[-5.3, 4], [-1.6, 4.3], [2, 4], [5.5, 4.2]].forEach(([x, y]) => { k.cyl(1.2, 2.2, 1.9, SHADE, x, y - 0.2, 0, { seg: 7, topColor: SNOW }); });
  cap(k, 13.6, 0.9, 3.9, 0, 3.9, 0);
  for (let i = 0; i < 7; i++) k.box(0.95, 0.95, 0.8, BULBS[i % 4], -6.2 + i * 2.05, i % 2 ? 2.2 : 1.5, 2.15);
}]);

registerItem('wifort', { r: 8, h: 7, label: 'Snow fort' }, [k => {
  const L = k.lite, n = L ? 5 : 8, R = 6.3;
  k.cyl(6.9, 7.2, 0.3, 0xa9c6ea, 0, 0, 0, { seg: L ? 7 : 10 });
  for (let i = 0; i < n; i++) {                    // open to the south
    const t = 0.95 + (i + 0.5) / n * (2 * PI - 1.9), x = Math.sin(t) * R, z = Math.cos(t) * R, w = L ? 6 : 4.2;
    k.box(w, 2.1, 2.2, 0x6fa3dc, x, 0.2, z, { ry: t });
    if (L) k.box(w, 1.8, 1.9, SHADE, x, 2.3, z, { ry: t, topColor: SNOW });
    else if (i % 2) cap(k, 3.2, 2.5, 2, x, 2.3, z, { ry: t }); else cap(k, 4, 1.2, 1.9, x, 2.3, z, { ry: t });
  }
  k.box(0.5, 6.6, 0.5, LOG_D, 0, 0.2, -6.2); k.box(3.4, 2, 0.4, RED, 1.8, 4.9, -6.2);
  if (L) return;
  for (const [x, z] of [[-1.4, 0.4], [0.2, 0.9]]) k.ball(1, 0xe3effc, x, 0.2, z, { seg: 5 });
  k.ball(0.95, SNOW, -0.6, 1.7, 0.6, { seg: 5 }); k.box(0.5, 0.6, 3.4, LOG, 3.2, 0.3, 1.6, { ry: 0.5 }); k.box(1.8, 0.5, 1.9, RED, 4.2, 0.4, 3.4, { ry: 0.5 });
}]);

registerItem('wisleigh', { r: 8, h: 9, label: 'Sleigh' }, [[RED, RED_D, GREEN], [0x2f7d5a, PINE_D, RED]].map(([c, d, seat]) => k => {
  const L = k.lite;
  for (const z of L ? [0] : [-2.5, 2.5]) {          // golden runners, curling up in front
    const w = L ? 5.6 : 0.8;
    k.box(11.6, 0.7, w, MUST, -0.8, 0, z); k.box(2.4, 0.7, w, MUST, 5.9, 0.75, z, { rz: 0.8 });
    if (!L) { k.box(0.7, 1.9, 0.7, MUST, 6.9, 2.1, z); for (const x of [-3.6, 2]) k.box(0.7, 1.8, 0.7, MUST, x, 0.5, z); }
  }
  k.box(9, 0.9, 5, LOG_D, -0.8, 2, 0);
  for (const z of L ? [0] : [-2.6, 2.6]) {          // swooping sides, open in the middle
    const w = L ? 5.4 : 0.8;
    side(k, [[-5.6, 2], [-1.4, 2], [-1.4, 4.4], [-6.9, 7.6], [-6.8, 4.6]], w, c, z); side(k, [[-1.4, 2], [3.9, 2], [6, 3.9], [6.2, 6], [-1.4, 4.4]], w, c, z);
  }
  k.box(1.2, 4.9, 5.8, d, -6.1, 3.5, 0, { rz: 0.25 }); k.box(0.9, 3, 5.4, d, 5.4, 3.1, 0, { rz: -0.25 });
  k.box(3.4, 2.6, 4.4, seat, -3.6, 2.9, 0, { bevel: 0.6 });
  gift(k, 2.6, 3, MUST, RED_D, 1.6, 2.9, 0.9, 0.2);
  if (L) return;
  k.box(1.6, 0.6, 5.9, SNOW, -6.7, 8, 0, { bevel: 0.25 }); k.box(8.4, 0.5, 6.2, MUST, -0.9, 3, 0);
  gift(k, 2, 3.4, BLUE, SNOW, 3.2, 2.9, -1.1, 0.5); k.ball(0.8, MUST, 5.9, 6, 2.6, { seg: 5 });
}));

/** Wooden market stall under a tinted awning. goods(k): what it sells. */
function stall(k, sign, goods) {
  const L = k.lite;
  k.box(12.6, 3.3, 4.2, LOG, 0, 0, 2.4, { topColor: PLANK }); k.box(12.4, 10.4, 0.7, LOG_D, 0, 0, -4);
  awning(k, 14, 9.4, 5, 0xffffff, SNOW, 0, 10.6, -0.4, 0.3, true);
  if (L) { k.box(13.4, 1.1, 4.6, SNOW, 0, 12.4, -3, { rx: 0.3 }); k.box(11, 1, 2.6, sign, 0, 3.3, 2.8); return; }
  for (const x of [-6, 6]) { k.box(0.8, 9.6, 0.8, LOG_D, x, 0, 3.6); k.box(0.7, 5, 6.4, LOG, x, 0, -0.6); }
  cap(k, 7.4, 1.2, 4.6, -3.3, 11.9, -2.3, { rx: 0.3 }); cap(k, 6.8, 1.2, 3.4, 3.5, 12.15, -2.9, { rx: 0.3 });
  for (let i = 0; i < 5; i++) k.box(0.8, 0.8, 0.8, BULBS[i % 4], -5.4 + i * 2.7, 8.4, 4);
  goods(k);
}
registerItem('wistall', { r: 8.6, h: 15, label: 'Market stall' }, [
  k => stall(k, RED, q => {                        // gingerbread hearts
    for (let i = 0; i < 4; i++) { const x = -4.4 + i * 2.9; q.box(1.6, 1.6, 0.7, 0xa8612e, x, 4, 3.4, { rz: PI / 4, rx: -0.5 }); q.box(0.8, 0.8, 0.8, SNOW, x, 4.4, 3.5, { rz: PI / 4, rx: -0.5 }); }
    q.box(3.4, 1.8, 0.4, RED, 0, 0.9, 4.6); }),
  k => stall(k, MUST, q => {                       // hot drinks from a copper pot
    q.cyl(1.9, 1.5, 2.3, 0xc9703a, -3.2, 3.3, 2.4, { seg: 7, topColor: 0x6b2f22 });
    for (const [x, c] of [[0.2, RED], [2, SNOW], [3.8, GREEN]]) q.cyl(0.75, 0.65, 1.5, c, x, 3.3, 3.2, { seg: 6, topColor: 0x5a3220 });
    q.box(3.4, 1.8, 0.4, MUST, 0, 0.9, 4.6); }),
  k => stall(k, BLUE, q => {                       // glass balls for the tree
    [RED, MUST, BLUE, VIOLET].forEach((c, i) => q.ball(1, c, -4.4 + i * 2.9, 3.2, 3, { seg: 6 }));
    q.box(3.4, 1.8, 0.4, BLUE, 0, 0.9, 4.6); }),
], { tints: [0xd13b3b, 0x2f8f60, 0x2f74c4, 0xe8a42e, 0x7d57b8] });

registerItem('wiigloo', { r: 9.6, h: 9, label: 'Igloo' }, [k => {
  const L = k.lite, c = [0x5f9fd8, 0x9bd0f2, 0xcfe9fa], R = 7.3, H = 8, Z = -1.4, pt = e => [Math.cos(e) * R, Math.sin(e) * H];
  const arch = r => { const q = []; for (let i = 0; i <= (L ? 4 : 6); i++) { const t = i / (L ? 4 : 6) * PI; q.push([Math.cos(t) * r, Math.sin(t) * r * 1.1]); } return q; };
  k.cyl(8.6, 8.9, 0.3, 0x6fa3dc, 0, 0, -0.6, { seg: L ? 7 : 9 });
  k.lathe([pt(0), pt(0.45), pt(0.95), [0, H]], L ? c[1] : c[0], 0, 0.2, Z, { seg: 9 });
  if (!L) {
    // pale blocks in staggered rows, leaning back with the dome
    [[0.22, [-2.1, -1.35, -0.62, 0.62, 1.35, 2.1], 4.4, 2.8], [0.68, [-1.75, -0.88, 0, 0.88, 1.75], 4.1, 2.9], [1.12, [-1.9, -0.5, 0.9], 3.3, 2.5]].forEach(([e, list, w, h], row) => list.forEach((t, i) => {
      const [q, y] = pt(e), lean = Math.atan2(Math.sin(e) / H, Math.cos(e) / R);
      k.box(w, h, 1, c[1 + (i + row) % 2], Math.sin(t) * (q - 0.1), y + 0.2 - h / 2, Z + Math.cos(t) * (q - 0.1), lean3(t, lean));
    }));
    k.cyl(1.1, 1.7, 0.7, c[2], 0, H - 0.2, Z, { seg: 7 });
  }
  side(k, arch(3.1), 5, c[1], 5.4); side(k, arch(3.5), 1.2, c[2], 7.5); side(k, arch(2.2), 0.4, NIGHT, 8.05);
}]);

// ---- Vehicles -------------------------------------------------------------------------
registerItem('wicar', { r: 9.8, h: 9.5, label: 'Car' }, [0, 1, 2].map(load => k => {
  const L = k.lite, t = { tint: true };
  k.box(17.6, 1.5, 7.5, IRON, 0, 1, 0, { bevel: 0.4 });
  side(k, [[-8.7, 2], [8.7, 2], [8.7, 3.8], [7.8, 4.8], [3.4, 5.3], [-8, 5.3], [-8.7, 4.2]], 7.6, 0xffffff, 0, t);
  k.box(10, 2.5, 7.2, 0x22364f, -1.6, 5.1, 0, { taper: 0.8 });
  axles(k, [-5.2, 5.2], 4.1, 2.1);
  cap(k, 8.2, 1, 6, -1.6, 7.4, 0);                                                                     // snow on the roof
  if (load === 1 && !L) { k.cyl(0.2, 1.6, 9.6, PINE_L, -1.4, 3.1, 0, { rz: HP, seg: 7 }); k.cyl(0.4, 0.4, 1.6, LOG_D, 4, 7.9, 0, { rz: HP, seg: 5 }); }
  if (load === 1 && L) k.box(9, 1.6, 2.4, PINE_L, -1.4, 8, 0);
  if (load === 2) { gift(k, 2.4, 1.2, MUST, RED, -3.2, 7.9, 0.9, 0.2); if (!L) gift(k, 1.9, 1.1, GREEN, SNOW, 0.2, 7.9, -0.9, 0.5); }
  if (L) return;
  headlights(k, 8.6, -8.6, 2.6, 2.9, 1.8);
  k.box(0.7, 2.5, 6.9, 0xffffff, -1.9, 5.1, 0, { taper: 0.8, tint: true });
  if (!load) for (const z of [-1, 1]) { k.box(9.6, 0.4, 0.8, z > 0 ? RED : MUST, -1.4, 8.3, z * 1.1); }
  for (const s of [-1, 1]) k.box(1, 0.8, 1, 0xffffff, 2.9, 5, s * 4.2, t);
  for (const x of [8.8, -8.8]) k.box(0.9, 1.1, 7.2, 0xd9dde2, x, 1.3, 0);
  cap(k, 3, 0.6, 5, 5.7, 4.7, 0, { rz: -0.13 }); k.cyl(1.1, 1.1, 0.5, PINE_L, 8.8, 2.5, 0, { rz: HP, seg: 6 }); k.box(0.4, 0.8, 0.8, RED, 9.2, 2.3, 0);
}), { tints: PAINTS });

registerItem('wiplough', { r: 13, h: 14, label: 'Snow plough' }, [k => {
  const O = 0xf08a1e, L = k.lite;
  k.box(20.6, 1.7, 8, IRON, -1.6, 1.5, 0);
  side(k, [[2.6, 3], [8.8, 3], [8.8, 6.4], [7.6, 6.9], [2.6, 6.9]], 8.4, O, 0);
  k.box(6.4, 9, 8.6, O, 0.4, 3, 0, { bevel: 0.7 }); k.box(1, 3.4, 7.4, 0x22364f, 3.5, 7.6, 0); k.box(3.6, 3, 8.8, 0x22364f, 0.8, 7.6, 0);
  cap(k, 5, 0.8, 7, 0, 11.9, 0);
  // hopper heaped with grit
  side(k, [[-11.4, 7.6], [-9.6, 3.2], [-4.4, 3.2], [-3.2, 7.6]], 8.4, NIGHT, 0);
  k.box(7.2, 1.6, 7.2, 0xc98f4e, -7.3, 7.4, 0, { taper: 0.6 });
  axles(k, [-8, 5], 4.6, 2.5);
  // blade: a curled yellow and black shield, pushing a roll of snow
  for (const [x, y, rz] of [[11, 0.1, -0.25], [10.9, 2.5, 0.2]]) k.box(0.9, 2.8, 12.4, 0xf6c62c, x, y, 0, { rz });
  k.box(2.4, 1, 3, IRON, 9.6, 2, 0);
  k.box(1.8, 1, 1.8, 0xffb52a, 0.4, 12.8, 0, { bevel: 0.3 });
  if (L) return;
  for (const z of [-4.4, -1.5, 1.5, 4.4]) k.box(1, 2.8, 1.3, BLACK, 10.95, 2.5, z, { rz: 0.2 });
  for (const [z, r] of [[-3.4, 1.3], [0.4, 1.5], [3.9, 1.2]]) k.ball(r, 0xdcebfa, 12.2 - Math.abs(z) * 0.28, 0, z, { seg: 6 });
  headlights(k, 8.8, -11, 3, 4.2, 1.6);
  k.box(6.6, 1, 8.7, SNOW, 0.4, 5, 0); k.box(0.7, 3.2, 0.7, STEEL, 3.2, 8.6, 4.9); k.box(0.9, 1.6, 1, IRON, 3.2, 8, 5.1);
  k.cyl(0.5, 0.5, 4.4, STEEL, -3.2, 7, -3.4, { seg: 5 });
}]);

registerItem('wibus', { r: 17, h: 15, label: 'Winter bus' }, [[RED, WHITE], [0x2f6fae, MUST]].map(([c, trim]) => k => {
  const L = k.lite;
  k.box(31.4, 1.8, 10, IRON, 0, 1.4, 0); k.box(31.8, 4.4, 10.4, c, 0, 3, 0);
  k.box(31.2, 3.8, 10, 0x22364f, 0, 7.2, 0); k.box(31.8, 1.7, 10.4, c, 0, 10.8, 0);
  axles(k, [-10, 10.2], 5.4, 2.5);
  if (L) { cap(k, 30, 1.4, 9, 0, 12.4, 0); k.box(8, 0.8, 4, MUST, -4, 13.8, 0); return; }
  // patches of snow on a colored roof, with skis and bags strapped on
  k.box(30.6, 0.4, 9.2, c, 0, 12.3, 0); cap(k, 10.4, 1.3, 9.4, -10.4, 12.5, 0); cap(k, 9, 1.1, 8.8, 11, 12.5, 0);
  k.box(8.6, 0.4, 7.6, IRON, 0.6, 12.6, 0);
  [[RED, -2.6], [MUST, -1.2], [0x35a86a, 0.2]].forEach(([q, z]) => k.box(11.4, 0.5, 0.9, q === c ? BLUE : q, 0.4, 13, z));
  k.box(3.2, 1.7, 2.3, LOG, -1.6, 13, 2.4, { bevel: 0.3 }); k.box(2.8, 1.5, 2.3, TEAL, 2.4, 13, 2.4, { bevel: 0.3 });
  k.box(32, 1, 10.6, trim, 0, 4.8, 0);
  for (let i = 0; i < 4; i++) k.box(1, 3.8, 10.2, c, -10.2 + i * 6.7, 7.2, 0);
  for (const x of [-6.9, -0.2]) k.box(5.4, 2.6, 10.15, WARM, x, 7.8, 0);
  headlights(k, 15.9, -15.9, 3.8, 3.6, 1.9); k.box(0.4, 1.4, 6.6, WARM, 15.9, 10.9, 0); k.box(1.2, 2.2, 12, IRON, 14.8, 7.6, 0);
  k.cyl(1.5, 1.5, 0.5, PINE_L, 15.9, 5, 0, { rz: HP, seg: 7 });
}));

// ---- Woods, huts and the ski lift ---------------------------------------------------
registerItem('wibirch', { r: 10, h: 30, label: 'Birches' }, [k => {
  const L = k.lite, bark = 0xf0e4cf, twig = 0x6e3f35;
  heap(k, 9.6, 1.4, 0, 0, 0, L ? 6 : 9);
  for (const [x, z, h, lean] of [[-4.2, -1.4, 24, 0.1], [3.6, -2.6, 27.5, -0.06], [0.4, 3.4, 20, -0.02]]) {
    if (L) { k.box(1.9, h, 1.9, bark, x, 1, z, { rz: lean, taper: 0.6 }); k.box(6.4, 8, 5, twig, x - lean * 8, h - 8, z, { taper: 0.5 }); k.box(3.4, 1.4, 2.8, SNOW, x - lean * 8, h, z); continue; }
    k.cyl(0.6, 1.25, h, bark, x, 0.8, z, { seg: 5, rz: lean });
    for (const f of [0.2, 0.44]) { const w = (1.25 - 0.65 * f) * 1.68; k.box(w, 0.7, w, BLACK, x - lean * h * (f - 0.5), 0.8 + h * f, z, { ry: f * 9, rz: lean }); }
    for (const [t, f, l] of [[0.5, 0.56, 8.6], [2.6, 0.62, 8], [4.4, 0.58, 8.2], [1.5, 0.78, 6.4], [5.4, 0.82, 6.2]]) {
      const c = Math.cos(t + x), s = Math.sin(t + x), y = h * f, o = { rz: -c * 0.7, rx: s * 0.7, taper: 0.5 };     // twigs reaching up and out
      k.box(0.95, l, 0.95, twig, x - lean * h * (f - 0.5) + c * l * 0.3, y, z + s * l * 0.3, o);
      if (l > 7 && s > 0) k.box(2.1, 2.1, 2.1, c > 0 ? 0xe8a42e : 0xd9802a, x - lean * h * (f - 0.5) + c * l * 0.56, y + l * 0.62, z + s * l * 0.56, { ry: t, taper: 0.6 });
    }
  }
  if (L) return;
  for (const [x, z, r] of [[5.6, 3.6, 2]]) { k.ball(r, PINE, x, 0.9, z, { seg: 6, sy: 0.8 }); k.cyl(r * 0.5, r * 0.85, 0.9, SHADE, x, 0.8 + r * 1.2, z, { seg: 6, topColor: SNOW }); }
  for (const [x, y, z] of [[6.6, 2.6, 5], [4.6, 2.3, 5.4]]) k.box(0.9, 0.9, 0.9, RED, x, y, z, { ry: 0.6 });
  k.box(2.4, 2.8, 2.2, RED, 0.6, 10.4, 4.7); k.gable(2.6, 1.5, 2.6, SNOW, 0.6, 13.2, 4.7, { over: 0.5, ry: HP }); k.box(0.9, 0.9, 0.3, BLACK, 0.6, 11.6, 5.8);     // bird box
}]);

registerItem('wihut', { r: 11, h: 17, label: 'Ski hut' }, [[RED, MUST, PINE_L], [TEAL, RED, NIGHT]].map(([c, dr, tile]) => k => {
  const L = k.lite;
  k.box(15.4, 1, 15.6, LOG_L, 0, 0, 0.6, { topColor: PLANK });
  snowRoof(k, 12, 13.6, 13.4, 1, 0, 0.9, -0.8, { roof: tile, end: c, alongZ: true, n: 3, t: 1.5, f: 0.98, lights: 7 });
  door(k, 0, 1, 6.3, 3.6, 6.2, dr); 
  if (L) return;
  windowLit(k, 's', 2.4, 2, 1, 1, 0, 8.7, 6.3, WHITE, 0.3);
  for (const s of [-1, 1]) k.box(1.8, 2.4, 0.5, 0xffc94a, s * 3.7, 2.8, 6.3);
  for (const [x, q] of [[5.6, RED], [6.8, MUST]]) k.box(0.8, 8.4, 0.5, q === c ? BLUE : q, x, 0.9, 7.1, { rx: -0.12 });
  k.box(2.9, 1.5, 1.6, LOG, -5.6, 1, 7.2); cap(k, 3.1, 0.6, 1.8, -5.6, 2.4, 7.2);
}));

registerItem('wilift', { r: 11, h: 44, label: 'Ski lift' }, [k => {
  const L = k.lite, Y = 0xf0b62c;
  heap(k, 4.6, 1.2, 0, 0, 0, 8); k.cyl(2.6, 3, 2.4, STONE, 0, 0, 0, { seg: 8 });
  k.cyl(1.2, 2, 37, 0x2f6fae, 0, 2, 0, { seg: 8 });
  if (!L) for (const y of [12, 22]) k.cyl(1.85 - y * 0.02, 1.95 - y * 0.02, 2, WHITE, 0, y, 0, { seg: 8 });
  k.box(3.4, 2.2, 14.6, Y, 0, 38.4, 0); cap(k, 3.2, 1.1, 14, 0, 40.5, 0); k.box(1.3, 5, 1.3, Y, 0, 38.6, 0);
  for (const z of [-6, 6]) {
    k.box(16.6, 0.5, 0.5, BLACK, 0, 39.4, z);
    k.box(6.4, 1.5, 1.4, RED, 0, 37.6, z);
    const s = z > 0 ? 1 : -1, x = s * 4.3;       // a chair each way, somebody in both
    k.box(0.6, 8.4, 0.6, IRON, x, 31.2, z); k.box(3.4, 0.8, 5, RED, x, 27, z); k.box(0.8, 4.2, 5, RED, x - s * 1.6, 27.4, z, { rz: s * 0.12 });
    if (L) { k.box(2.4, 4.6, 3.4, s > 0 ? TEAL : MUST, x, 27.8, z); continue; }
    k.box(0.5, 4.4, 0.5, IRON, x - s * 0.9, 30, z + 2.2); 
    for (const q of [-1.2, 1.2]) {
      const c = q > 0 ? (s > 0 ? TEAL : MUST) : (s > 0 ? 0xe8743b : VIOLET);
      k.box(1.7, 2.9, 2, c, x - s * 0.3, 27.8, z + q); k.box(1.5, 1.6, 1.5, SKIN[q > 0 ? 0 : 2], x - s * 0.2, 30.7, z + q); k.box(1.9, 1, 1.9, q > 0 ? RED : NIGHT, x - s * 0.3, 31.9, z + q, { taper: 0.7 });
      k.box(1, 2.8, 1, NIGHT, x + s * 1.7, 25, z + q); k.box(3.8, 0.5, 0.8, q > 0 ? MUST : BLUE, x + s * 1.9, 24.6, z + q);
    }
  }
  if (!L) { k.box(2.6, 2.6, 0.5, MUST, 0, 6, 2.1, { rz: PI / 4 }); }
}]);

registerItem('wicabin', { r: 14, h: 25, label: 'Log cabin' }, [[0x35604f, RED, LOG], [RED_D, TEAL, 0x9c6238], [NIGHT, MUST, 0x7a4a2e]].map(([tile, dr, log], v) => k => {
  const L = k.lite, x0 = v === 1 ? 1 : -1;           // the second one is the other way round
  k.box(20.6, 1.2, 16, STONE, 0, 0, 0.4); logWalls(k, 18, 9.6, 12, 0, 1, -1, 4, log);
  snowRoof(k, 18, 8.6, 12, 2, 0, 10.4, -1, { roof: tile, end: log, n: 4, lights: 7 });
  chimney(k, x0 * 5.6, 12, -3.4, 12, 1.1);
  windowLit(k, 's', 4.6, 4.2, 2, 1, x0 * 4.8, 4, 5.5, dr === RED ? 0xf7f3e8 : WHITE, 0.6);
  door(k, x0 * -3.4, 1.2, 5.5, 3.8, 6.8, dr);
  windowLit(k, 'e', 4.4, 4, 2, 1, 10.1, 4, -1, WHITE, 0.6); windowLit(k, 'w', 4.4, 4, 2, 1, -10.1, 4, -1, WHITE, 0.6);
  cap(k, 6.6, 1.1, 4.4, x0 * -3.4, 8.6, 7.4, { rx: 0.22 });
  if (L) return;
  k.box(6, 0.5, 4.2, tile, x0 * -3.4, 8.2, 7.5, { rx: 0.22 });
  for (const s of [-1, 1]) k.box(0.8, 7.4, 0.8, LOG_L, x0 * -3.4 + s * 2.6, 1, 8.6);
  k.box(5.2, 1.2, 1.2, dr, x0 * 4.8, 2.4, 6.2); cap(k, 5, 0.6, 1.1, x0 * 4.8, 3.4, 6.2);
  k.box(3.2, 2.6, 2.4, LOG, x0 * 8.2, 1, 7.4, { topColor: 0xe2b474 });
}));

// ---- Shops and town houses -----------------------------------------------------------
registerItem('wishop', { r: 14, h: 25, label: 'Shop' }, [[0xc4517a, WHITE, RED], [0x2f7fa6, CREAM, MUST], [0xb4483a, CREAM, 0x2f8f60]].map(([wall, trim, sign], v) => k => {
  const L = k.lite, dx = v === 1 ? 6 : -6;
  k.box(20.4, 1, 17, STONE, 0, 0, 0); k.box(19, 14, 14, wall, 0, 0.6, -1.4);
  k.box(20.2, 1.6, 15.2, trim, 0, 14, -1.4); cap(k, 18.8, 1.5, 13.8, 0, 15.2, -1.4);
  windowLit(k, 's', 10.4, 5.8, 3, 1, -dx / 2, 2, 5.6, WHITE, 0.7); door(k, dx, 1, 5.6, 3.6, 7, sign);
  awning(k, 18.6, 4.4, 5, sign, SNOW, 0, 9.2, 7.2, 0.45);
  windowLit(k, 'e', 9, 8, 2, 1, 9.5, 3, -1.4, undefined, 1.6); windowLit(k, 'w', 9, 8, 2, 1, -9.5, 3, -1.4, undefined, 1.6);
  if (!L) {
    for (let i = 0; i < 4; i++) k.box(1.1, 1.1, 0.8, BULBS[i % 4], -7.5 + i * 5, 12.4, 5.9);
  }
  const y = 16.4, z = -1.4;
  if (v === 0) {                                   // sweets: a swirly lollipop lying on its stick, and two bonbons
    const o = { rx: HP - 0.5 }, n = L ? 4 : 6;
    k.box(1.1, 6, 1.1, WHITE, -2, y - 1, z - 1.6, { rx: -0.5 });
    k.cyl(4.5, 4.5, 1.6, SNOW, -2, y + 2.6, z, { rx: o.rx, seg: 12 });
    for (let i = 0; i < n; i++) { const p = (r, t) => [Math.sin(t) * r, Math.cos(t) * r], t = i / n * PI * 2; k.prism([[0, 0], p(2.6, t), p(4.55, t + 0.5), p(4.55, t + 1.02), p(2.6, t + 0.52)], 1.9, i % 2 ? RED : 0xf0708f, -2, y + 2.45, z, o); }
    k.ball(1.9, TEAL, 6, y, 0.6, { seg: 7 }); if (!L) for (const s of [-1, 1]) k.cyl(0.3, 1.4, 1.5, TEAL, 6 + s * 2.4, y + 1.2, 0.6, { seg: 5, rz: s * HP });
  } else if (v === 1) {                            // woollens: a giant bobble hat
    k.cyl(5.4, 5.2, 2.2, WHITE, 0, y - 0.6, z, { seg: L ? 7 : 11 }); k.lathe([[5, 0], [4.6, 2.2], [3, 4.4], [0.8, 5.4]], RED, 0, y + 1.5, z, { seg: L ? 7 : 11 });
    if (!L) k.lathe([[4.95, 0], [4.55, 1.2]], MUST, 0, y + 2.5, z, { seg: 11 }); k.ball(1.5, WHITE, 0, y + 6.2, z, { seg: 7 });
  } else {                                         // cocoa: a giant mug with marshmallows
    k.cyl(4.4, 3.7, 6.4, 0x2f8f60, 0, y - 0.4, z, { seg: L ? 7 : 11 }); k.cyl(3.7, 3.7, 0.4, 0x6b3a26, 0, y + 5.8, z, { seg: L ? 6 : 10 });
    k.cyl(4.45, 4.25, 1.5, SNOW, 0, y + 1.8, z, { seg: L ? 7 : 11 });
    if (!L) { k.box(2.4, 1, 1.5, 0x2f8f60, 5, y + 4, z); k.box(1, 3.6, 1.5, 0x2f8f60, 6.1, y + 1.2, z); k.box(2.4, 1, 1.5, 0x2f8f60, 4.8, y + 0.8, z); for (const [a, b] of [[-1.3, 0.6], [1.2, 1], [0.3, -1.4]]) k.box(1.7, 1.3, 1.7, SNOW, a, y + 5.9, z + b, { ry: a }); }
  }
}));

registerItem('witownhouse', { r: 12, h: 39, label: 'Town house' }, [
  { wall: 0xc9503f, trim: WHITE, tile: 0x4b5a6e, dr: TEAL }, { wall: 0xe0a336, trim: WHITE, tile: RED_D, dr: NIGHT },
  { wall: 0x3f7fa8, trim: CREAM, tile: 0x8a4a34, dr: MUST }, { wall: 0x4f9270, trim: CREAM, tile: 0x8a3f38, dr: RED },
].map((c, v) => k => {
  const L = k.lite, W = 15, D = 14, H = 25.6, Z = -0.6;
  k.box(W + 1.2, 1.4, D + 2.6, STONE, 0, 0, 0); k.box(W, H, D, c.wall, 0, 0.6, Z);
  windowLit(k, 's', 11, 14, 3, 2, 0, 11.2, Z + D / 2, undefined, 1.9);
  windowLit(k, 's', 5.4, 5.2, 2, 1, 2.9, 3.2, Z + D / 2, c.trim, 0.7); door(k, -4, 1.2, Z + D / 2, 3.6, 7, c.dr);
  windowLit(k, 'e', 9, 21, 2, 3, W / 2, 3, Z, undefined, 2); windowLit(k, 'w', 9, 21, 2, 3, -W / 2, 3, Z, undefined, 2);
  k.box(W + 0.8, 0.9, D + 0.8, c.trim, 0, 9.8, Z);
  if (v % 2 === 0) {                               // steep gable to the street
    snowRoof(k, D, 11, W, 0.8, 0, 26, Z, { roof: c.tile, end: c.wall, alongZ: true, n: 3, lights: v ? 0 : 7 });
    windowLit(k, 's', 2.6, 3, 1, 1, 0, 28, Z + D / 2 + 0.8, c.trim, 0.4);
  } else {                                         // stepped front before a roof along the street
    snowRoof(k, W, 9, D - 2, 0.6, 0, 26, Z - 1, { roof: c.tile, end: c.wall, n: 2 });
    [[W + 0.4, 3.4, 26], [10.6, 3.4, 29.4], [5.8, 3.2, 32.8]].forEach(([w, h, y], i) => { k.box(w, h, 2, c.wall, 0, y, Z + D / 2 - 0.9); if (!L || i === 2) cap(k, w + 0.6, 1, 2.6, 0, y + h, Z + D / 2 - 0.9, { bevel: 0 }); });
    if (!L) k.cyl(1.5, 1.5, 0.5, WARM, 0, 29.6, Z + D / 2 + 0.2, { rx: HP, seg: 8 });
  }
  chimney(k, v < 2 ? 4.6 : -4.6, 28, -4.4, 8.6, 0.9, 0x8a4a3c);
  if (L) return;
  cap(k, 5, 0.8, 2.4, -4, 9, Z + D / 2 + 1.2, { rx: 0.2 });
  for (let i = 0; i < 3; i++) k.box(1, 1, 0.8, BULBS[(i + v) % 4], -5 + i * 5, 9.5, Z + D / 2 + 0.8);
}));

registerItem('wichalet', { r: 16, h: 31, label: 'Chalet' }, [[0x9a5f38, RED, 0x4b5a6e], [0x6f452c, 0x2f8f60, RED_D]].map(([wood, ac, tile]) => k => {
  const L = k.lite;
  k.box(24, 1, 19, STONE, 0, 0, 0.4); k.box(20.6, 8.6, 14, CREAM, 0, 0.8, -1.6); k.box(21.6, 9.6, 14.6, wood, 0, 9, -1.6);
  snowRoof(k, 15, 9.6, 21.6, 1.7, 0, 18.2, -0.9, { roof: tile, end: wood, alongZ: true, n: 4, t: 1.7, lights: 9 });
  chimney(k, 6, 21, -5, 9, 1.1);
  windowLit(k, 's', 14.4, 5, 4, 1, 0, 12, 5.7, undefined, 1.6); windowLit(k, 's', 4.6, 4.4, 2, 1, 6.2, 3, 5.4, WHITE, 0.6); windowLit(k, 's', 4.6, 4.4, 2, 1, -6.2, 3, 5.4, WHITE, 0.6);
  windowLit(k, 'e', 9, 4.4, 2, 1, 10.8, 12, -1.6, undefined, 1.6); windowLit(k, 'w', 9, 4.4, 2, 1, -10.8, 12, -1.6, undefined, 1.6);
  door(k, 0, 1, 5.4, 4, 7, ac);
  k.box(22.4, 1, 3.6, LOG_L, 0, 9, 7.4); k.box(22.4, 2.4, 0.8, ac, 0, 9.9, 8.9);                   // balcony
  cap(k, 22.6, 0.8, 1.5, 0, 12.1, 8.9);
  if (L) return;
  windowLit(k, 's', 3.6, 3.4, 1, 1, 0, 20.6, 7, WHITE, 0.4);
  for (let i = 0; i < 6; i++) k.box(1.3, 1.3, 0.5, WHITE, -9 + i * 3.6, 10.4, 9.3, { rz: PI / 4 });
  for (const s of [-1, 1]) { k.box(1.1, 8.4, 1.1, LOG_L, s * 10.2, 0.8, 8.4); smallFir(k, s * 7.4, 0.8, 8.2, 1); }
}));

registerItem('wicarousel', { r: 16, h: 26, label: 'Carousel' }, [k => {
  const L = k.lite, n = 8, R = 11.6;
  k.cyl(15, 15.4, 1.4, RED_D, 0, 0, 0, { seg: L ? 9 : 12, topColor: PLANK }); k.cyl(14, 14, 0.3, 0xd9a566, 0, 1.4, 0, { seg: L ? 9 : 12 });
  k.cyl(3.4, 3.8, 13, WHITE, 0, 1.4, 0, { seg: L ? 6 : 8 }); if (!L) k.cyl(3.9, 3.9, 1.4, MUST, 0, 6, 0, { seg: 8 });
  k.cyl(11, 11, 2, MUST, 0, 13.3, 0, { seg: 8 });
  for (const [c, q] of L ? [[RED, 0]] : [[RED, 0], [WHITE, PI / n]]) k.cyl(0, 12.2, 8, c, 0, 15.4, 0, { seg: n, ry: q });
  k.cyl(0, 7.6, 5.2, SNOW, 0, 18.9, 0, { seg: L ? 6 : 7, ry: 0.2 }); k.cyl(0, 1.6, 3, MUST, 0, 23, 0, { seg: 6 });
  const coats = [0xf3ead6, 0x9a6238, 0x3f5f8f, 0xf0c9a0, 0x6f4a36, 0xf3ead6, 0xc9503f, 0x9a6238];
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n * PI * 2, x = Math.sin(t) * R, z = Math.cos(t) * R, dx = Math.cos(t), dz = -Math.sin(t), up = i % 2 ? 1.4 : 0.2;
    if (L && i % 2) continue;
    k.box(0.5, 12.4, 0.5, MUST, x, 1.4, z);
    k.box(4.4, 2.1, 1.9, coats[i], x, 4 + up, z, { ry: t }); k.box(1.6, 3.2, 1.3, coats[i], x + dx * 2.2, 5 + up, z + dz * 2.2, { ry: t });
    if (L) continue;
    k.box(1.8, 2.3, 2.1, [RED, BLUE, 0x2f8f60, VIOLET][i % 4], x, 4 + up, z, { ry: t });
    if (z > -4) k.box(1, 1, 1, BULBS[i % 4], Math.sin(t) * 12, 14.2, Math.cos(t) * 12, { ry: t });
  }
}]);

// ---- Big buildings ---------------------------------------------------------------------
/** Spire with snow on its upper half. */
function spire(k, r, h, color, x, y, z, seg) {
  const n = k.lite ? 6 : seg || 10;
  k.cyl(0, r, h, color, x, y, z, { seg: n });
  k.cyl(0, r * 0.74, h * 0.66, SNOW, x, y + h * 0.36, z, { seg: k.lite ? 5 : 7, ry: 0.3 });
}
function clockFace(k, x, y, z, r, face) {
  const at = (rad, c, out) => face === 's' ? k.cyl(rad, rad, 0.8, c, x, y - 0.4, z + out, { rx: HP, seg: 8 })
    : k.cyl(rad, rad, 0.8, c, x + (face === 'e' ? out : -out), y - 0.4, z, { rz: HP, seg: 8 });
  if (k.lite && face !== 's') return;
  at(r * 1.2, MUST, 0); at(r, SNOW, 0.3);
  if (k.lite) return;
  if (face === 's') { k.box(0.8, r * 0.85, 0.4, BLACK, x, y, z + 0.8); k.box(r * 0.7, 0.8, 0.4, BLACK, x + r * 0.3, y - 0.3, z + 0.8); }
  else { const s = face === 'e' ? 0.8 : -0.8; k.box(0.4, r * 0.85, 0.8, BLACK, x + s, y, z); k.box(0.4, 0.8, r * 0.7, BLACK, x + s, y - 0.3, z - r * 0.3); }
}

registerItem('wibakery', { r: 21, h: 36, label: 'Bakery' }, [k => {
  const L = k.lite, wall = 0xd9824a, Z = -2;
  k.box(33, 1, 25, STONE, 0, 0, 0); k.box(30, 14, 20, wall, 0, 0.8, Z); k.box(31.4, 1.8, 21.4, WHITE, 0, 14.4, Z); cap(k, 29.6, 1.6, 19.6, 0, 15.8, Z);
  windowLit(k, 's', 9, 6.4, 3, 1, -9, 2.2, Z + 10, WHITE, 0.7); windowLit(k, 's', 9, 6.4, 3, 1, 9, 2.2, Z + 10, WHITE, 0.7); door(k, 0, 1, Z + 10, 4.6, 7.8, 0x8a4a34);
  awning(k, 29.6, 5, 9, 0xe0608f, SNOW, 0, 9.6, Z + 12, 0.45);
  windowLit(k, 'e', 14, 7, 3, 1, 15, 4, Z, WHITE, 1.4); windowLit(k, 'w', 14, 7, 3, 1, -15, 4, Z, WHITE, 1.4);
  // the cupcake
  const y = 16.6, z = Z - 0.6, seg = L ? 7 : 9;
  k.cyl(7.6, 5.4, 8, RED, 0, y, z, { seg });
  if (!L) for (let i = 2; i < 12; i += 4) { const t = (i + 1) / 12 * PI * 2; k.box(1.9, 8, 1, WHITE, Math.sin(t) * 6.35, y, Math.cos(t) * 6.35 + z, lean3(t, -0.27)); }
  k.lathe([[7.6, 0], [8.6, 1.4], [7.4, 3.4]], 0xf7a8c4, 0, y + 7, z, { seg }); k.lathe([[6, 0], [6.5, 1.1], [5, 2.9]], 0xfbc4d8, 0, y + 10.2, z, { seg });
  k.cyl(0.8, 4.2, 3.6, 0xf7a8c4, 0, y + 12.9, z, { seg }); k.ball(1.9, RED, 0, y + 15.4, z, { seg: L ? 5 : 6 });
  chimney(k, -11.4, 15.6, -7, 9, 1.1, BRICK);
  if (L) return;
  for (let i = 0; i < 6; i++) { const t = i * 2.4, u = i % 3; k.box(1.5, 0.7, 0.6, [MUST, BLUE, GREEN, SNOW][i % 4], Math.sin(t) * (7.6 - u * 1.8), y + 9.6 + u * 2, z + Math.cos(t) * (7.6 - u * 1.8), { ry: t + 1, rx: 0.4 }); }
  // trays of bread, gingerbread and buns outside
  for (const s of [-1, 1]) { k.box(8, 2.2, 2.6, LOG, s * 9, 0.8, 11); [0xd18a3e, 0xe8b060, 0xa8612e].forEach((c, i) => k.box(1.9, 1.4, 1.9, c, s * 9 - 2.5 + i * 2.5, 3, 11, { taper: 0.6 })); smallFir(k, s * 15, 0.8, 9.6, 1.1); }
  for (let i = 0; i < 5; i++) k.box(1.1, 1.1, 0.9, BULBS[i % 4], -12 + i * 6, 13, Z + 10.4);
  wreath(k, 1.8, 0, 12, Z + 10.5); k.box(5, 0.6, 3, WHITE, 11, 17.3, 3);
}]);

registerItem('wiclocktower', { r: 20.5, h: 80, label: 'Clock tower' }, [k => {
  const L = k.lite, W = BRICK, T = CREAM;
  k.box(28.5, 1.4, 28.5, STONE, 0, 0, 0); k.box(25, 15, 25, W, 0, 1, 0); k.box(26.6, 1.8, 26.6, T, 0, 15, 0, { topColor: SNOW });
  cap(k, 25.4, 1.6, 25.4, 0, 16.4, 0);
  for (const [f, x, z] of [['s', 0, 12.5], ['e', 12.5, 0], ['w', -12.5, 0]]) for (const s of [-1, 1]) windowLit(k, f, 4.6, 7.4, 2, 1, x + (f === 's' ? s * 7.8 : 0), 4, z + (f === 's' ? 0 : s * 6.6), T, 0.7);
  door(k, 0, 1, 12.5, 5.6, 10, 0x2f6f5c, T); 
  k.box(15, 33, 15, W, 0, 16, 0); k.box(16, 1.6, 16, T, 0, 30, 0);
  for (const a of [-1, 1]) for (const b of [-1, 1]) if (!L || b > 0) k.box(2.2, 33, 2.2, T, a * 6.9, 17, b * 6.9);
  for (const [f, x, z] of [['s', 0, 7.5], ['e', 7.5, 0], ['w', -7.5, 0]]) windowLit(k, f, 5, 7.4, 2, 1, x, 20.4, z, T, 0.8);
  k.box(19, 2.2, 19, T, 0, 48.6, 0, { topColor: SNOW });
  for (const [f, x, z] of [['s', 0, 7.7], ['e', 7.7, 0], ['w', -7.7, 0]]) clockFace(k, x, 40.2, z, 5, f);
  // open belfry with a golden bell
  for (const a of [-1, 1]) for (const b of [-1, 1]) { k.box(2.4, 8.6, 2.4, W, a * 6, 50.6, b * 6); if (!L) k.cyl(0, 1.9, 5, 0x3f8f7a, a * 8, 50.8, b * 8, { seg: 5 }); }
  k.lathe([[3.4, 0], [2.7, 1.6], [2, 4.4], [0.6, 5.4]], MUST, 0, 52, 0, { seg: 7 });
  k.box(16.4, 1.8, 16.4, T, 0, 58.8, 0);
  k.hip(16.4, 15.4, 16.4, 0x3f8f7a, 0, 60.4, 0, { over: 0.6 });
  for (const t of L ? [0] : [0, HP, -HP]) for (const [q, l] of L ? [[0, 11]] : [[-2.4, 9.2], [1.6, 11.4]]) {      // snow sliding off the steep roof
    const a = Math.atan2(15.4, 8.8), u = 5.2 + l / 2 - 1.6, hw = L ? 5 : 3.6, o = lean3(t, HP - a);
    const out = u * Math.cos(a) + 0.5, side1 = q * (u / 17.7) * 2.2;
    k.box(hw, l, 1, SHADE, Math.sin(t) * out + Math.cos(t) * side1, 75.8 - u * Math.sin(a) - l / 2, Math.cos(t) * out - Math.sin(t) * side1, Object.assign(o, { topColor: SNOW, taper: 0.5 }));
  }
  k.cyl(0.9, 1.5, 2.2, MUST, 0, 75, 0, { seg: 6 }); k.ball(1.4, MUST, 0, 76.8, 0, { seg: 6 });
  if (L) return;
  for (let i = 0; i < 4; i++) k.box(1.2, 1.2, 1, BULBS[i % 4], -9 + i * 6, 13.4, 12.9);
  wreath(k, 2.2, 0, 14.4, 13.2); for (const s of [-1, 1]) smallFir(k, s * 11.6, 1.2, 13, 1.1);
}]);

registerItem('witoyshop', { r: 24, h: 45, label: 'Toy shop' }, [k => {
  const L = k.lite, wall = 0x2f6fae, Z = -2.5, D = 23;
  k.box(38, 1, 29, STONE, 0, 0, 0); k.box(35, 18, D, wall, 0, 0.8, Z); k.box(36.6, 2, D + 1.6, MUST, 0, 18.2, Z); cap(k, 34.4, 1.6, D - 0.6, 0, 19.8, Z);
  for (const s of [-1, 1]) {
    windowLit(k, 's', 10.4, 7.4, 3, 1, s * 10, 2.4, Z + D / 2, WHITE, 0.8);
    awning(k, 12.4, 4.4, 5, RED, SNOW, s * 10, 10.4, Z + D / 2 + 1.8, 0.45);
    windowLit(k, s > 0 ? 'e' : 'w', 16, 10, 3, 2, s * 17.5, 4, Z, undefined, 1.8);
    // tin soldiers beside the door
    const x = s * 5.2 - (s > 0 ? 1.2 : -1.2) * 0, z = Z + D / 2 + 2.6;
    k.box(2.6, 3.6, 2.2, NIGHT, x, 0.9, z); k.box(3.2, 4, 2.6, RED, x, 4.4, z); k.box(2.2, 2, 2.2, SKIN[0], x, 8.4, z); k.cyl(1.5, 1.3, 2.8, BLACK, x, 10.2, z, { seg: 7 });
    if (!L) { k.box(3.4, 0.6, 2.8, MUST, x, 5, z); k.box(0.7, 3.4, 2.8, WHITE, x, 4.9, z + 0.05, { rz: s * 0.6 }); }
  }
  door(k, 0, 1, Z + D / 2, 5, 9, MUST); k.box(8, 1, 3.4, RED, 0, 11, Z + D / 2 + 1.2, { topColor: SNOW });
  // on the roof: a teddy bear sitting among blocks, a ball and a top
  const y = 21, z = Z - 0.6, fur = 0xa8683c, pale = 0xe2b47a, g = L ? 6 : 7;
  k.ball(6.2, fur, 0, y - 0.6, z, { seg: L ? 6 : 7, sy: 0.98 }); k.ball(5, fur, 0, y + 10.2, z + 0.4, { seg: L ? 6 : 7, sy: 0.95 }); k.ball(4.4, pale, 0, y + 0.6, z + 2.7, { seg: L ? 5 : 6 });
  k.ball(2.3, pale, 0, y + 11.2, z + 4.2, { seg: 5, sy: 0.85 });
  for (const s of [-1, 1]) {
    k.ball(2, fur, s * 4, y + 17, z, { seg: 5 }); k.cyl(2.4, 2.6, 6.4, fur, s * 4.4, y - 1, z + 6.2, { rx: HP, seg: L ? 5 : 6, topColor: pale });
    k.box(2.8, 6.6, 2.8, fur, s * 6.4, y + 3.6, z + 1.4, { rz: s * 0.55, rx: -0.3 });
    if (!L) { k.box(0.9, 1.1, 0.6, BLACK, s * 1.8, y + 15, z + 4.6); k.box(3, 2.4, 1.2, RED, s * 1.8, y + 8.6, z + 5, { rz: s * 0.3, bevel: 0.4 }); }
  }
  k.box(1.3, 0.9, 0.7, BLACK, 0, y + 13.6, z + 6);
  k.cyl(4.2, 4.6, 1.4, RED, 0, y + 9.6, z + 0.2, { seg: g });
  k.box(5.4, 5.4, 5.4, RED, -12.6, y, z + 3, { ry: 0.2 }); k.box(5.4, 5.4, 5.4, 0x35a86a, -13, y, z - 5, { ry: -0.15 }); k.box(5, 5, 5, MUST, -12.6, y + 5.4, z - 1, { ry: 0.5 });
  k.ball(3.3, WHITE, 12.6, y - 0.2, z + 4, { seg: g }); k.lathe([[3.1, 0], [3.42, 1.1], [3.1, 2.2]], RED, 12.6, y + 2, z + 4, { seg: g });
  k.lathe([[0.3, 0], [3.9, 3.2], [3.4, 4.6], [0.7, 6]], VIOLET, 12.8, y, z - 4.8, { seg: g }); if (!L) { k.lathe([[3.95, 0], [3.95, 0.8]], MUST, 12.8, y + 3, z - 4.8, { seg: g }); k.cyl(0.5, 0.5, 2.6, MUST, 12.8, y + 5.6, z - 4.8, { seg: 5 }); }
  if (L) return;
  for (const [x, yy, zz, c] of [[-12.6, 5.5, 3, WHITE], [-12.6, 10.5, -1, RED]]) k.cyl(1.5, 1.5, 0.3, c, x, y + yy - 0.1, z + zz, { seg: 8 });
  for (let i = 0; i < 5; i++) k.box(1.2, 1.2, 1, BULBS[i % 4], -14 + i * 7, 16.6, Z + D / 2 + 0.5);
}]);

registerItem('wichurch', { r: 24, h: 60, label: 'Wooden church' }, [k => {
  const L = k.lite, wood = 0x8f4a2f, tile = 0x46566c, trim = 0xe8c48a;
  k.box(27, 1.4, 39, STONE, 0, 0, 0);
  // three roofs, one above the other
  k.box(23, 10, 33, wood, 0, 1.2, -2.5);
  for (const s of [-1, 1]) {                       // low roof along the sides
    k.box(8.4, 1.4, 35.6, tile, s * 9.9, 11.6, -2.5, { rz: -s * 0.62 }); k.box(6.4, 1.5, 35.8, SHADE, s * 9.2, 13.2, -2.5, { rz: -s * 0.62, topColor: SNOW });
    windowLit(k, s > 0 ? 'e' : 'w', 25, 4.6, 5, 1, s * 11.5, 4, -2.5, undefined, 2.4);
    windowLit(k, s > 0 ? 'e' : 'w', 20, 3, 5, 1, s * 6.5, 18.6, -3, undefined, 1.8);
    if (!L) for (const z of [-17, -6, 5, 13]) k.box(1.2, 10, 1.2, trim, s * 11.6, 1.2, z);
  }
  k.box(13, 21, 28, wood, 0, 1.2, -3); k.box(21, 13, 2, wood, 0, 1.2, 13);
  snowRoof(k, 28, 14, 13, 1.6, 0, 22, -3, { roof: tile, end: wood, alongZ: true, n: 4, t: 1.6 });
  // turret and spire
  k.box(8.6, 12, 8.6, wood, 0, 30, -3); k.box(10.4, 1.2, 10.4, trim, 0, 41, -3);
  for (const [f, x, z] of [['s', 0, 1.3], ['e', 4.3, -3], ['w', -4.3, -3]]) windowLit(k, f, 4.4, 2.8, 2, 1, x, 37.6, z, trim, 0.6);
  k.hip(10, 13.4, 10, tile, 0, 42, -3, { over: 0.8 }); k.cyl(0, 3.9, 8.6, SNOW, 0, 47.4, -3, { seg: 4 });
  k.box(0.9, 5.4, 0.9, MUST, 0, 54.6, -3); k.box(3.4, 0.9, 0.9, MUST, 0, 57.2, -3);
  // porch
  k.box(9, 9, 6, wood, 0, 1.2, 16); snowRoof(k, 6.6, 7, 9, 1.2, 0, 10, 16.2, { roof: tile, end: wood, alongZ: true, n: 2, t: 1.3 });
  k.box(5.8, 8, 0.8, trim, 0, 1.2, 19); k.box(4.4, 7, 1, 0x2f6f5c, 0, 1.2, 19.2);
  k.cyl(2.7, 2.7, 0.7, trim, 0, 25.2, 12.9, { rx: HP, seg: L ? 6 : 10 }); k.cyl(2, 2, 0.9, 0xffc94a, 0, 25.1, 13, { rx: HP, seg: L ? 6 : 8 });
  if (L) return;
  for (const [x, y, z] of [[0, 37.5, 12.6], [0, 17.6, 21]]) for (const s of [-1, 1]) k.box(0.9, 4.2, 0.9, trim, x + s * 0.9, y, z, { rz: -s * 0.5 });      // crossed gable beams
  for (const s of [-1, 1]) { k.cyl(2.2, 2.2, 0.5, MUST, s * 8, 5.6, 14.1, { rx: HP, seg: 4 }); smallFir(k, s * 11.4, 1.2, 17.4, 1.3); k.box(1.2, 3, 1.2, trim, s * 4.2, 1.2, 20); }
  wreath(k, 1.3, 0, 6.6, 19.9);
}]);

registerItem('wihotel', { r: 27, h: 80, label: 'Grand hotel' }, [k => {
  const L = k.lite, wall = 0xe0a24a, trim = WHITE, roof = 0x2f7f78, D = 24, Z = -2, F = 5, fh = 9.4, H = F * fh;
  k.box(45, 1.2, 30, STONE, 0, 0, 0); k.box(32, H, D, wall, 0, 1, Z); k.box(33, 9.4, D + 1, 0xc4613f, 0, 1, Z);
  for (let i = 0; i < F; i++) {
    const y = 1 + i * fh;
    windowLit(k, 's', i ? 21 : 9, 5.6, i ? 5 : 2, 1, i ? 0 : 9.6, y + 2, Z + D / 2 + (i ? 0 : 0.5), undefined, 2); if (!i) windowLit(k, 's', 9, 5.6, 2, 1, -9.6, y + 2, Z + D / 2 + 0.5, undefined, 2);
    if (i && (!L || i === 1)) k.box(33.4, 1, D + 1.4, trim, 0, y - 0.6, Z);
  }
  for (const f of ['e', 'w']) windowLit(k, f, 16, H - 6, 3, F, f === 'e' ? 16.5 : -16.5, 3, Z, undefined, 2.6);
  k.box(34.6, 1.8, D + 2.6, trim, 0, H + 0.6, Z);
  // mansard roof: steep colored skirt, snow on the flat
  const Y = H + 2.2;
  k.box(33, 9, D + 1, roof, 0, Y, Z, { taper: 0.8 }); cap(k, 27.4, 2, 20.6, 0, Y + 8.6, Z);
  for (const x of [-6.6, 0, 6.6]) { k.box(4, 5, 4, trim, x, Y + 1, Z + 10.4); k.panes('s', { w: 2.4, h: 3.2, cols: 1, rows: 1, gap: 0.2, color: 0xffc94a }, x, Y + 1.8, Z + 12.4); k.gable(5, 2.4, 4, SNOW, x, Y + 6, Z + 10.4, { ry: HP, over: 0.6 }); }
  // round corner towers
  for (const s of [-1, 1]) {
    const x = s * 16.4, z = Z + 9.4, g = L ? 7 : 8;
    k.cyl(5.4, 5.4, H + 6, wall, x, 1, z, { seg: g }); k.cyl(5.9, 5.9, 9.4, 0xc4613f, x, 1, z, { seg: g }); k.cyl(6.3, 6.3, 1.8, trim, x, H + 6.6, z, { seg: g });
    spire(k, 6.9, 18, roof, x, H + 8.2, z, g); k.ball(1.2, MUST, x, H + 25.6, z, { seg: 5 });
    if (L) k.box(7, H - 12, 1, 0xffc94a, x, 13, z + 4.7); else for (let i = 0; i < 5; i++) k.panes('s', { w: 3.4, h: 5, color: 0xffc94a, gap: 0.2 }, x, 12.4 + i * 8.2, z + 5.15);
  }
  // centre tower with a flag
  k.box(10, 9, 9, wall, 0, Y + 9, Z - 3); k.box(11, 1.2, 10, trim, 0, Y + 17.4, Z - 3); k.hip(10, 8, 9, roof, 0, Y + 18.4, Z - 3, { over: 0.8 }); k.cyl(0, 3.6, 5.4, SNOW, 0, Y + 21.6, Z - 3, { seg: 4 });
  clockFace(k, 0, Y + 14.4, Z + 1.6, 2.4, 's'); k.box(0.7, 5.6, 0.7, WHITE, 0, Y + 25.6, Z - 3); k.box(4.4, 2.6, 0.5, RED, 2.5, Y + 28.2, Z - 3);
  // way in
  k.box(13, 1.4, 7, RED, 0, 9.4, Z + D / 2 + 3); cap(k, 12.4, 1, 6.4, 0, 10.7, Z + D / 2 + 3); k.box(7, 7.4, 1, 0xffc94a, 0, 1, Z + D / 2 + 0.6); k.box(5, 0.5, 5, RED, 0, 1.1, Z + D / 2 + 3.6);
  if (L) return;
  for (const s of [-1, 1]) { k.box(1, 8.4, 1, MUST, s * 5.8, 1, Z + D / 2 + 6); smallFir(k, s * 8.4, 1, Z + D / 2 + 3, 1.2); k.box(0.6, 7.4, 1.2, RED, s * 1.8, 1, Z + D / 2 + 0.9); }
}]);

registerItem('wigingerbread', { r: 22, h: 37, label: 'Gingerbread house' }, [k => {
  const L = k.lite, G = 0xb5692f, G2 = 0x96511f, W = 25, D = 21, Z = -1.4, sweets = [RED, MUST, 0x35a86a, 0xe0608f, BLUE, VIOLET];
  k.cyl(20.6, 21.2, 1.2, 0xe79ab8, 0, 0, 0, { seg: L ? 9 : 16, topColor: 0xf6c6d8 });
  k.box(W, 14, D, G, 0, 1, Z);
  snowRoof(k, D, 15, W, 2, 0, 14.6, Z, { roof: G2, end: G, alongZ: true, n: 5, t: 2, f: 1.02 });
  chimney(k, 7, 24, -6, 10, 1.3, 0xe0608f);
  for (const s of [-1, 1]) {
    k.panes('s', { w: 4.6, h: 4.6, cols: 2, rows: 2, gap: 0.6, color: 0xffc94a, litColor: 0xffe48a, lit: 0.4, frame: SNOW }, s * 7.6, 5.4, Z + D / 2);
    k.panes(s > 0 ? 'e' : 'w', { w: 12, h: 5, cols: 2, rows: 1, gap: 2.4, color: 0xffc94a, frame: undefined }, s * W / 2, 5.4, Z);
    for (const z of [Z + D / 2, Z - D / 2]) k.cyl(1.5, 1.5, 14.6, SNOW, s * W / 2, 1, z, { seg: 6 });                 // candy sticks up the corners
    if (!L) for (let i = 0; i < 3; i++) k.cyl(1.56, 1.56, 1.8, RED, s * W / 2, 2.6 + i * 4.4, Z + D / 2, { seg: 6 });
    // big cane gate posts
    const x = s * 7, z = 15.4;
    if (L) { k.box(1.6, 9, 1.6, RED, x, 1, z); k.box(3.4, 1.6, 1.6, SNOW, x - s * 1, 10, z); }
    else { for (let i = 0; i < 4; i++) k.box(1.7, 2.3, 1.7, i % 2 ? SNOW : RED, x, 1 + i * 2.3, z); k.box(1.8, 2.4, 1.7, RED, x - s * 0.4, 9.9, z, { rz: s * 0.5 }); k.box(2.2, 1.7, 1.7, SNOW, x - s * 1.7, 11.2, z); k.box(1.7, 2.2, 1.7, RED, x - s * 3, 9.6, z, { rz: -s * 0.35 }); }
    // lollipop trees
    k.box(0.9, 8, 0.9, SNOW, s * 15.4, 1, 7.4); k.ball(3.3, s > 0 ? 0x35a86a : VIOLET, s * 15.4, 7, 7.4, { seg: 6 }); if (!L) k.cyl(3.4, 3.4, 1.2, SNOW, s * 15.4, 9.7, 7.4, { seg: 6 });
  }
  k.cyl(3.2, 3.2, 1, SNOW, 0, 7, Z + D / 2 + 0.1, { rx: HP, seg: 10 }); k.box(5.6, 7.4, 1, SNOW, 0, 1, Z + D / 2 + 0.1); k.box(4.4, 7.6, 1.4, 0x6b3a26, 0, 1, Z + D / 2 + 0.2); k.ball(0.7, MUST, 1.2, 4, Z + D / 2 + 1, { seg: 5 });
  k.cyl(2.7, 2.7, 0.8, 0xe0608f, 0, 17.8, Z + D / 2 + 2, { rx: HP, seg: 6 }); k.cyl(1.5, 1.5, 1, SNOW, 0, 17.7, Z + D / 2 + 2, { rx: HP, seg: 5 });
  const a = Math.atan2(15, W / 2 + 2);                // gumdrops: along the ridge and in rows down the roof
  for (let i = 0; i < (L ? 3 : 5); i++) k.cyl(0.8, 1.9, 2.5, sweets[i], 0, 31.3, Z - 9 + i * (L ? 9 : 4.6), { seg: L ? 5 : 7 });
  if (L) return;
  for (const s of [-1, 1]) for (let i = 0; i < 4; i++) {
    const u = 5 + (i % 2) * 5.6, z = Z - 6 + Math.floor(i / 2) * 11;
    k.cyl(0, 1.7, 1.9, sweets[(i + (s > 0 ? 2 : 4)) % 6], s * (u * Math.cos(a) + 2 * Math.sin(a) + 0.5), 29.6 - u * Math.sin(a) + 2 * Math.cos(a) - 0.5, z, { seg: 5, rz: -s * a });
  }
  for (let i = 0; i < 7; i++) { const q = (i + 0.5) / 7 * 2 - 1; k.box(1.7, 1.7, 1, sweets[i % 6], q * 14, 14 + 15 * (1 - Math.abs(q)) - 1.2, Z + D / 2 + 2.3, { rz: PI / 4 }); }
  for (const z of [11.5, 14.6, 17.6]) k.box(2.6, 0.4, 2.2, z === 14.6 ? SNOW : MUST, 0, 1.1, z);
}]);

registerItem('wiskijump', { r: 30, h: 56, label: 'Ski jump' }, [k => {
  const L = k.lite, c = 0x2f6fae, top = [-20, 44], pts = [[-22, 45], [-12.5, 31.6], [-4, 21.6], [4, 15.6], [10.6, 13.8]];
  k.box(56, 1, 20, 0x86aede, 0, 0, 0, { topColor: 0xb4d0f0 });
  // tower with a cabin on top
  k.box(9, 44, 10, c, -22, 0.8, 0, { taper: 0.9 }); k.box(12, 7.4, 14, RED, -21.4, 43.4, 0); k.box(13.4, 1.4, 15.4, WHITE, -21.4, 50.4, 0); cap(k, 12.4, 1.6, 14.4, -21.4, 51.5, 0);
  windowLit(k, 's', 9, 3.4, 3, 1, -21.4, 45.8, 7, WHITE, 0.8); windowLit(k, 'e', 3, 3.4, 1, 1, -15.4, 46, 5, WHITE, 0.4); windowLit(k, 's', 3.4, 34, 1, 5, -22, 6, 4.9, undefined, 3);
  // the run: blue trough with white track between two rails
  for (let i = 0; i < pts.length - 1; i++) {
    const [x, y] = pts[i], [x2, y2] = pts[i + 1];
    bar(k, x, y, x2, y2, 0, 2.6, 9, c); bar(k, x, y + 0.9, x2, y2 + 0.9, 0, 1.4, 6.4, SNOW);
    for (const z of L ? [4.3] : [-4.3, 4.3]) bar(k, x, y + 1.9, x2, y2 + 1.9, z, 3, 1, RED);
    if (!L) for (const z of [-1.2, 1.2]) bar(k, x, y + 1.05, x2, y2 + 1.05, z, 1.4, 0.7, 0x9fc0e6);
  }
  for (const [x, h] of [[-10, 26], [0, 17], [8, 12.4]]) for (const z of L ? [0] : [-3.4, 3.4]) { k.box(1.6, h, L ? 7 : 1.6, WHITE, x, 0.8, z); if (!L) k.box(7, 1, 1, WHITE, x - 3, h * 0.45, z, { rz: -0.9 }); }
  // landing hill, marked with fir twigs
  side(k, [[9, 0.8], [27.6, 0.8], [25, 2], [19, 5.6], [13, 9.4], [9, 10.4]], 17, SHADE, 0);
  const hill = [[9, 10.4], [13, 9.4], [19, 5.6], [25, 2], [27.6, 0.9]];
  for (let i = 0; i < 4; i++) bar(k, hill[i][0], hill[i][1] + 0.6, hill[i + 1][0], hill[i + 1][1] + 0.6, 0, 0.9, 17.2, i % 2 ? 0xe4eefb : SNOW);
  bar(k, 15, 9.1, 16, 8.4, 0, 0.9, 17.4, RED); bar(k, 20.6, 5.6, 21.6, 5, 0, 0.9, 17.4, BLUE);
  if (L) { k.box(3.4, 3.4, 2.4, MUST, -7.4, 27, 0, { rz: -0.8 }); return; }
  // a jumper crouched in the track, a judge's hut and flags
  const o = { rz: -0.86 };
  k.box(6.6, 0.5, 0.8, MUST, -7.6, 27.3, 0.9, o); k.box(6.6, 0.5, 0.8, MUST, -7.6, 27.3, -0.9, o);
  k.box(2, 2.6, 2.2, NIGHT, -7.4, 28.2, 0, o); k.box(3.8, 2, 2.6, MUST, -6.4, 30.4, 0, { rz: -0.5, bevel: 0.5 }); k.ball(1.4, RED, -4.2, 29.8, 0, { seg: 7 });
  k.box(5, 9, 4.4, RED, -6, 0.8, 7.4); k.box(3.8, 2.6, 0.4, 0xffc94a, -6, 5.8, 9.7); k.box(6.2, 1.2, 5.6, SHADE, -6, 9.8, 7.4, { topColor: SNOW });
  for (const [x, q] of [[10.5, MUST], [16.5, RED], [22.5, 0x35a86a]]) flag(k, x, 0.8, 9.2, 11, q, 0.9);
  for (const [x, s] of [[-25, 1.3], [-13, 1.1], [1.4, 1.2]]) smallFir(k, x, 0.8, 7.9, s);
}]);

})();
