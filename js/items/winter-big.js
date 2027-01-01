// The big landmarks of the Winter map: ski lodge, giant tree, ice palace and
// skating rink. The smaller things are in winter.js. Fronts face +z; the camera
// looks down from the south. See docs/superpowers/plans/2026-12-31-stage-5-four-maps.md.
(function () {
'use strict';

const PI = Math.PI, HP = Math.PI / 2;
const SNOW = 0xf4f9ff, SHADE = 0x9fc0e6, PINE = 0x1f6b4a, PINE_L = 0x2f8f60, PINE_D = 0x14503a;
const LOG = 0x8a5632, LOG_D = 0x5d3620, LOG_L = 0xb47a45, PLANK = 0xc98f55, CREAM = 0xf1dfb8, WHITE = 0xf7f3e8;
const RED = 0xd13b3b, RED_D = 0xa12a30, GOLD = 0xf2b632, WARM = 0xffd97a, GLOW = 0xffefb4, AMBER = 0xffc94a;
const ICE = 0x7fcdf2, ICE_L = 0xbfe9fb, ICE_D = 0x44a0d8, ICE_DD = 0x2a6cb8, NIGHT = 0x2c4a72, VIOLET = 0x7d57b8, PINK = 0xe86f97;
const STONE = 0x8c8f9a, STONE_D = 0x676b78, BLACK = 0x2a2c33, BLUE = 0x2f74c4, TEAL = 0x2f9c95, IRON = 0x33404a;
const BULBS = [0xff4a3d, WARM, 0x35c46a, 0x45a8f5];

function cap(k, w, h, d, x, y, z, o) {
  k.box(w, h, d, SHADE, x, y, z, Object.assign({ topColor: SNOW, bevel: Math.min(h * 0.48, 1) }, o));
}
/** Pitched roof under snow, with bare tiles left along the eaves. alongZ: gable end to the south. */
function snowRoof(k, w, h, d, over, x, y, z, roof, end, alongZ, n) {
  const Z = d / 2 + over, a = Math.atan2(h, Z), len = Math.hypot(h, Z), wide = w + over * 2 + 0.6, t = 1.8;
  k.gable(w, h, d, roof, x, y, z, { over, endColor: end, ry: alongZ ? HP : 0 });
  const c = t * Math.cos(a), rw = 2 * t * Math.sin(a) + 1.4, m = k.lite ? 1 : n || 5, wave = [0.8, 0.94, 0.74, 0.9, 0.82, 0.96, 0.76];
  k.box(alongZ ? rw : wide, 2, alongZ ? wide : rw, SHADE, x, y + h + c - 1.2, z, { topColor: SNOW, bevel: 0.7 });
  for (const s of [1, -1]) for (let i = 0; i < m; i++) {
    const l = len * (k.lite ? 0.84 : wave[(i + (s < 0 ? 3 : 0)) % 7]), u = l / 2, along = -wide / 2 + (i + 0.5) * wide / m;
    const out = s * (u * Math.cos(a) + Math.sin(a) * t / 2), up = y + h - u * Math.sin(a) + Math.cos(a) * t / 2 - t / 2;
    if (alongZ) k.box(l, t, wide / m, SHADE, x + out, up, z + along, { topColor: SNOW, rz: -s * a });
    else k.box(wide / m, t, l, SHADE, x + along, up, z + out, { topColor: SNOW, rx: s * a });
  }
}
function fir(k, x, y, z, s) {
  k.cyl(0, 3 * s, 6 * s, PINE, x, y, z, { seg: k.lite ? 5 : 7 });
  k.cyl(0, 2.2 * s, 5 * s, PINE_L, x, y + 3.2 * s, z, { seg: k.lite ? 5 : 7, ry: 0.4 });
  if (!k.lite) k.cyl(0, 1.7 * s, 3.4 * s, SNOW, x, y + 5.4 * s, z, { seg: 6 });
}
function windows(k, face, w, h, cols, rows, x, y, z, frame) {
  k.panes(face, { w, h, cols, rows, gap: 0.9, color: AMBER, litColor: 0xffe99a, lit: 0.4, frame }, x, y, z);
}
function flag(k, x, y, z, h, color) {
  k.box(0.5, h, 0.5, WHITE, x, y, z);
  k.box(5, 3, 0.4, color, x + 2.7, y + h - 3.2, z);
}

// ---- Ski lodge: a tall timber hall with its gable to the south, two wings with
// red roofs, a stone chimney and a sun deck full of red and green parasols.
registerItem('wilodge', { r: 46, h: 54, label: 'Ski lodge' }, [k => {
  const L = k.lite, roofC = 0x2f6a55;
  k.box(74, 2, 30, STONE, 0, 0, -6, { topColor: STONE_D });
  // wings
  for (const s of [-1, 1]) {
    const x = s * 24;
    k.box(23, 16, 22, LOG, x, 1, -6);
    if (!L) for (const y of [4, 8.4, 12.8]) k.box(23.8, 1.6, 22.8, LOG_L, x, y, -6);
    snowRoof(k, 22, 11, 22, 2, x, 17, -6, RED, LOG_D, false, 5);
    windows(k, 's', 18, 4.6, 4, 1, x, 3.4, 5.6, WHITE);
    windows(k, 's', 18, 4, 4, 1, x, 11, 5.6, WHITE);
    windows(k, s > 0 ? 'e' : 'w', 16, 10, 3, 2, x + s * 11.9, 3.4, -6);
    // a dormer in each roof
    k.box(7, 5, 5, LOG_L, x, 19.5, 4.2);
    k.panes('s', { w: 4.4, h: 3, cols: 2, rows: 1, gap: 0.5, color: AMBER, frame: WHITE }, x, 20.4, 6.7);
    k.gable(7, 3.4, 8, SNOW, x, 24.5, 3.2, { ry: HP, over: 0.9, endColor: RED_D });
  }
  // the great hall
  k.box(28, 22, 32, LOG_D, 0, 1, -4);
  if (!L) for (const x of [-14.4, -7, 7, 14.4]) k.box(1.6, 22, 1.4, LOG_L, x, 1, 12.2);
  snowRoof(k, 31, 24, 28, 3, 0, 22, -4, roofC, LOG, true, 6);
  // gable wall of glass, glowing
  windows(k, 's', 22, 9, 6, 2, 0, 5.4, 12.2, CREAM);
  windows(k, 's', 18, 6.4, 5, 1, 0, 23.4, 14.6, CREAM);
  windows(k, 's', 11, 5, 3, 1, 0, 31, 14.6, CREAM);
  windows(k, 's', 4, 3, 1, 1, 0, 37.2, 14.6, CREAM);
  for (const s of [-1, 1]) k.box(25, 1.5, 1.2, CREAM, s * 8, 33, 14.9, { rz: -s * 0.946 });   // barge boards
  // door under a little roof
  k.box(7, 9, 1, RED, 0, 1, 12.6); k.box(0.6, 9, 1.2, GOLD, 0, 1, 12.7);
  cap(k, 12, 1.4, 6, 0, 11.4, 14.6, { rx: 0.18 }); k.box(12, 0.8, 6, RED_D, 0, 10.6, 14.6, { rx: 0.18 });
  // stone chimney with smoke
  k.box(7, 46, 6, STONE, -11.5, 1, -14, { topColor: BLACK });
  if (!L) for (const y of [12, 25, 38]) k.box(7.5, 2, 6.5, STONE_D, -11.5, y, -14);
  cap(k, 8.4, 2, 7.4, -11.5, 45.4, -14);
  k.ball(2.4, 0xdfe6f0, -11.5, 47, -14, { seg: 6, sy: 0.8 }); k.ball(1.7, 0xeef2f8, -9, 50.4, -14, { seg: 6, sy: 0.8 });
  // cupola and flag on the ridge
  k.box(5, 5, 5, LOG_L, 0, 45, -4); k.hip(5, 3, 5, RED, 0, 50, -4, { over: 1 }); flag(k, 0, 47, -4, 7, GOLD);
  // sun deck
  k.box(60, 2, 16, LOG_L, 0, 0, 19, { topColor: PLANK });
  if (!L) for (let i = 0; i < 9; i++) k.box(0.4, 0.15, 15.6, LOG, -28 + i * 7, 2, 19);
  for (const s of [-1, 1]) { k.box(22, 2.2, 0.9, RED, s * 18.6, 2, 26.6); cap(k, 22.4, 0.9, 1.5, s * 18.6, 4.2, 26.6); }
  k.box(11, 1, 5, STONE, 0, 0, 29);
  [[-23, RED], [-12, PINE_L], [12, RED], [23, PINE_L]].forEach(([x, c]) => {
    k.box(0.6, 7, 0.6, WHITE, x, 2, 19);
    k.cyl(0, 4.4, 2.6, c, x, 8.4, 19, { seg: 8 });
    if (!L) { k.cyl(0, 1.9, 1.5, SNOW, x, 9.6, 19, { seg: 8 }); k.cyl(2, 2, 0.5, CREAM, x, 4.6, 19, { seg: 7 }); for (const s of [-1, 1]) k.box(1.8, 2.2, 1.8, c === RED ? BLUE : GOLD, x + s * 3.3, 2, 19.5); }
  });
  // skis and snowboards in a rack, firs at the ends, lights along the eaves
  [RED, GOLD, BLUE, PINE_L, PINK].forEach((c, i) => k.box(1.1, 9, 0.6, c, -8.6 + i * 1.6, 2, 13.4, { rx: -0.14 }));
  for (const s of [-1, 1]) { fir(k, s * 34, 0, 13, 1.7); fir(k, s * 39, 0, 3, 1.3); }
  if (L) return;
  for (let i = 0; i < 20; i++) { const x = -34 + i * 3.57; if (Math.abs(x) > 13) k.box(1.1, 1.1, 1, BULBS[i % 4], x, 15.6, 7); }
  for (let i = 0; i < 9; i++) for (const s of [-1, 1]) k.box(1.1, 1.1, 1, BULBS[i % 4], s * (1 + i * 1.75), 45 - i * 2.4, 15.4);
  k.cyl(2.6, 2.6, 0.8, PINE_L, 0, 17, 15, { rx: HP, seg: 9 }); k.cyl(1.2, 1.2, 1, LOG, 0, 17, 15.1, { rx: HP, seg: 7 }); k.box(2, 1.2, 0.8, RED, 0, 14.4, 15.6);
}]);

// ---- The giant tree: seven skirts of branches hung with lights and baubles,
// a gold star, and presents all round it.
const TIERS = [[29, 24, 7], [25, 23, 20], [21, 22, 33], [17, 20, 46], [13.4, 18, 58], [10, 16, 69], [6.8, 15, 79]];
registerItem('witree', { r: 36, h: 104, label: 'Great Christmas tree' }, [k => {
  const L = k.lite, seg = L ? 8 : 12;
  k.cyl(34, 35.4, 1.6, RED_D, 0, 0, 0, { seg: L ? 10 : 20, topColor: RED });
  k.cyl(25, 25, 0.4, SNOW, 0, 1.6, 0, { seg: L ? 9 : 16 });
  k.cyl(4.4, 5.4, 12, LOG_D, 0, 1.6, 0, { seg: 8 });
  TIERS.forEach(([r, h, y], i) => {
    k.cyl(0, r, h, i % 2 ? PINE_L : PINE, 0, y, 0, { seg, ry: i * 0.42 });
    k.cyl(0, r * 0.52, h * 0.5, SNOW, 0, y + h * 0.5 + 0.5, 0, { seg: L ? 6 : 9, ry: i * 0.9 });
    // tips of the lowest branches, hanging a little below the skirt
    if (!L) for (let j = 0; j < 5; j++) {
      const t = (j + i * 0.37) / 5 * PI * 2;
      k.cyl(0, r * 0.22, r * 0.32, i % 2 ? PINE : PINE_D, Math.sin(t) * r * 0.76, y - r * 0.1, Math.cos(t) * r * 0.76, { seg: 5 });
    }
  });
  // big baubles and strings of lights
  const at = (i, t, f, out) => { const [r, h, y] = TIERS[i], q = r * (1 - f) + out; return [Math.sin(t) * q, y + h * f, Math.cos(t) * q]; };
  const balls = [RED, GOLD, 0x45a8f5, PINK, WHITE];
  for (let i = 0; i < 7; i++) {
    const n = Math.max(4, Math.round(TIERS[i][0] * (L ? 0.24 : 0.32)));
    for (let j = 0; j < n; j++) {
      const t = (j + (i % 2) * 0.5) / n * PI * 2 + i * 0.2, [x, y, z] = at(i, t, 0.13, 0.4), s = i < 3 ? 2 : 1.6;
      if (L) k.box(s * 1.7, s * 1.7, s * 1.7, balls[(i + j) % 3], x, y - s, z, { ry: t });
      else k.ball(s, balls[(i * 2 + j) % 5], x, y - s, z, { seg: 6 });
    }
    if (L) continue;
    const m = Math.round(TIERS[i][0] * 0.46);
    for (let j = 0; j < m; j++) {
      const u = j / m, t = u * PI * 2 + i * 1.3, f = 0.34 - 0.1 * Math.abs(Math.sin(u * PI * 5)), [x, y, z] = at(i, t, f, 0.35);
      k.box(1.25, 1.25, 1.25, j % 3 ? GLOW : BULBS[(j / 3 | 0) % 4], x, y, z, { ry: t, rx: 0.6 });
    }
  }
  // the star
  k.cyl(0.6, 0.9, 5, GOLD, 0, 91, 0, { seg: 6 });
  const pts = [];
  for (let i = 0; i < 10; i++) { const t = i / 10 * PI * 2, q = i % 2 ? 2.8 : 6.4; pts.push([Math.sin(t) * q, Math.cos(t) * q]); }
  for (let i = 0; i < 10; i++) k.prism([[0, 0], pts[i], pts[(i + 1) % 10]], 2, i % 2 ? GOLD : 0xffd54a, 0, 96.4, 0, { rx: -HP });
  // presents
  const wraps = [RED, BLUE, GOLD, PINE_L, VIOLET, WHITE];
  const n = L ? 10 : 11;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.3) / n * PI * 2, q = 28.6 + (i % 3) - 1, s = 4 + (i * 7 % 4), c = wraps[i % 6], x = Math.sin(t) * q, z = Math.cos(t) * q, r = c === RED ? WHITE : RED;
    k.box(s, s * 0.85, s, c, x, 1.6, z, { ry: t + i });
    k.box(s * 0.26, s * 0.85 + 0.25, s + 0.25, r, x, 1.6, z, { ry: t + i });
    if (L) continue;
    k.box(s + 0.25, s * 0.85 + 0.25, s * 0.26, r, x, 1.6, z, { ry: t + i });
    k.box(s * 0.6, s * 0.22, s * 0.3, r, x, 1.8 + s * 0.85, z, { ry: t + i + 0.7 });
  }
}]);

// ---- Ice palace: dark ice terrace, crenellated walls, four round towers with
// violet and blue spires and a tall keep, warm light in the gate.
registerItem('wiicepalace', { r: 48, h: 82, label: 'Ice palace' }, [k => {
  const L = k.lite, g = L ? 7 : 10, E = 27;
  k.box(64, 2.4, 64, ICE_DD, 0, 0, 0, { topColor: ICE_D });
  k.box(52, 0.5, 52, ICE_L, 0, 2.4, 0);
  const spire = (x, y, z, r, h, c) => {
    k.cyl(0, r, h, c, x, y, z, { seg: g });
    k.cyl(0, r * 0.5, h * 0.48, SNOW, x, y + h * 0.53, z, { seg: L ? 5 : 7 });
    k.ball(r * 0.14 + 0.3, GOLD, x, y + h - 2 * (r * 0.14 + 0.3), z, { seg: 5 });
  };
  // walls with teeth
  const wall = (x, z, w, d, h) => {
    k.box(w, h, d, ICE, x, 2.4, z, { topColor: ICE_L });
    if (!L) k.box(w + 0.5, 1.2, d + 0.5, ICE_L, x, 2.4 + h * 0.62, z);
    const long = Math.max(w, d), n = Math.floor(long / (L ? 9 : 5.4));
    for (let i = 0; i < n; i++) {
      const u = -long / 2 + (i + 0.5) * long / n;
      k.box(2.8, 3, 2.8, SNOW, x + (w > d ? u : 0), 2.4 + h, z + (w > d ? 0 : u), { taper: 0.75 });
    }
  };
  wall(0, -E, 48, 5, 16); wall(-E, 0, 5, 48, 14); wall(E, 0, 5, 48, 14);
  for (const s of [-1, 1]) wall(s * 17, E, 17, 5, 12);
  // corner towers
  for (const a of [-1, 1]) for (const b of [-1, 1]) {
    const x = a * E, z = b * E, h = b < 0 ? 34 : 25;
    k.cyl(6.4, 7.2, h, ICE_L, x, 2.4, z, { seg: g });
    k.cyl(7.8, 6.8, 3, ICE_D, x, 2.4 + h, z, { seg: g });
    spire(x, 5.4 + h, z, 8, b < 0 ? 22 : 17, b < 0 ? ICE_DD : VIOLET);
    for (const y of b < 0 ? [12, 24] : [12]) { k.box(2.4, 4.6, 0.8, AMBER, x, y, z + 6.9); if (!L) k.cyl(0, 1.7, 2, AMBER, x, y + 4.6, z + 6.9, { seg: 4 }); }
  }
  // the keep
  k.box(26, 30, 22, ICE, 0, 2.4, -10, { taper: 0.94, topColor: ICE_L });
  k.box(27, 2.4, 23, SNOW, 0, 31.6, -10);
  windows(k, 's', 18, 9, 4, 1, 0, 19, 0.9, ICE_DD);
  for (const a of [-1, 1]) for (const b of [-1, 1]) {           // turrets on the keep
    k.cyl(3, 3.4, 12, ICE_L, a * 11.4, 32, -10 + b * 9.4, { seg: g });
    spire(a * 11.4, 44, -10 + b * 9.4, 4.4, 13, b > 0 ? VIOLET : ICE_DD);
  }
  k.cyl(7.6, 8.6, 20, ICE_L, 0, 34, -11, { seg: g });
  k.cyl(9.4, 8, 3, ICE_D, 0, 54, -11, { seg: g });
  for (const t of [-0.75, 0, 0.75]) k.box(2.4, 6, 0.8, AMBER, Math.sin(t) * 8, 42, -11 + Math.cos(t) * 8, { ry: t });
  spire(0, 57, -11, 9.6, 25, ICE_DD);
  // gatehouse with a glowing arch
  for (const s of [-1, 1]) {
    k.cyl(3.8, 4.2, 20, ICE_L, s * 9, 2.4, E + 1, { seg: g });
    spire(s * 9, 22.4, E + 1, 5, 12, VIOLET);
    flag(k, s * 9, 31, E + 1, 6, RED);
  }
  k.box(14, 6, 5, ICE_D, 0, 14.4, E, { topColor: SNOW });
  k.box(13, 11, 1, AMBER, 0, 2.4, E - 2);
  if (!L) { k.box(7, 8, 1.2, GLOW, 0, 2.4, E - 1.8); for (let i = 0; i < 5; i++) k.cyl(0.8, 0, 3.4 - Math.abs(i - 2) * 0.7, ICE_L, -5 + i * 2.5, 11 + Math.abs(i - 2) * 0.7, E + 2.2, { seg: 4 }); }
  k.cyl(3.2, 3.2, 1, SNOW, 0, 16.2, E + 2.4, { rx: HP, seg: 6 });
  // steps and a carpet to the door
  k.box(16, 1.6, 5, ICE_L, 0, 0, 34.4); k.box(6, 0.6, 12, RED, 0, 2.4, 24); k.box(6, 0.2, 5, RED, 0, 1.6, 34.4);
  for (const s of [-1, 1]) {
    k.cyl(0.5, 0.8, 6, NIGHT, s * 11, 0, 35, { seg: 5 }); k.ball(1.6, PINK, s * 11, 6, 35, { seg: 5 });
    // ice crystals at the sides of the terrace
    for (const b of [-1, 1]) {
      const x = s * 31.6, z = b * 16;
      k.cyl(0, 2, 9, ICE_D, x, 2.4, z, { seg: 5 });
      if (!L) { k.cyl(0, 1.3, 6, ICE_L, x + s * 1.2, 2.4, z + 2.6, { seg: 4, rz: -s * 0.3 }); k.cyl(0, 1.2, 5, VIOLET, x - s * 0.6, 2.4, z - 2.4, { seg: 4, rx: -0.3 }); }
    }
  }
}]);

// ---- Skating rink: open ice ringed by red boards, snowy stands with people on
// three sides, floodlights and a garlanded way in from the south. The floor is
// thin so that skaters go round on it.
registerItem('wirink', { r: 50, h: 14, label: 'Skating rink' }, [k => {
  const L = k.lite, R = 37;
  k.cyl(R + 1, R + 1, 0.2, 0xeef9ff, 0, 0, 0, { seg: L ? 14 : 28 });
  k.cyl(R - 2, R - 2, 0.1, 0xa9ddf6, 0, 0.2, 0, { seg: L ? 14 : 28 });
  // markings
  k.box(68, 0.06, 1.3, RED, 0, 0.3, 0);
  for (const s of [-1, 1]) k.box(1.1, 0.06, 56, BLUE, s * 16, 0.31, 0);
  k.cyl(8.4, 8.4, 0.08, RED, 0, 0.32, 0, { seg: L ? 10 : 20 });
  k.cyl(7.2, 7.2, 0.08, 0xa9ddf6, 0, 0.36, 0, { seg: L ? 10 : 20 });
  for (let i = 0; i < 3; i++) k.box(11, 0.06, 1.2, ICE_DD, 0, 0.42, 0, { ry: i * PI / 3 });
  if (!L) for (const [x, z] of [[-24, -11], [-24, 11], [24, -11], [24, 11]]) k.box(3.4, 0.06, 3.4, RED, x, 0.34, z, { ry: PI / 4 });
  // boards, open to the south
  const n = L ? 14 : 20;
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n * PI * 2;
    if (Math.cos(t) > 0.96) continue;
    const x = Math.sin(t) * R, z = Math.cos(t) * R, w = 2 * PI * R / n + 0.2;
    k.box(w, 2.6, 1.1, i % 2 ? WHITE : RED, x, 0, z, { ry: t });
    if (!L) k.box(w, 0.5, 1.5, NIGHT, x, 2.6, z, { ry: t });
  }
  // stands round the north half: three rows that climb, with snow on the back rail
  const coats = [RED, BLUE, GOLD, PINE_L, VIOLET, TEAL, PINK, WHITE];
  const m = L ? 9 : 13, from = 0.34 * PI, to = 1.66 * PI;
  for (let i = 0; i < m; i++) {
    const t = from + (i + 0.5) / m * (to - from), w = (to - from) / m;
    [[40, 3], [43.4, 5.6], [46.8, 8.2]].forEach(([q, h], row) => {
      const x = Math.sin(t) * q, z = Math.cos(t) * q;
      k.box(w * q + 0.3, h, 3.4, row % 2 ? LOG_L : LOG, x, 0, z, { ry: t, topColor: PLANK });
      if (L ? row !== 1 || i % 2 : (i + row) % 3 === 2) return;      // somebody watching
      const u = t + ((i * 7 + row * 3) % 5 - 2) * w * 0.12, px = Math.sin(u) * q, pz = Math.cos(u) * q;
      k.box(2.6, 2.6, 2, coats[(i * 5 + row * 3) % 8], px, h, pz, { ry: u });
      if (!L) k.box(1.6, 1.8, 1.6, (i + row) % 2 ? 0xf0bd94 : coats[(i + row) % 7], px, h + 2.6, pz, { ry: u });
    });
    const q = L ? 48.3 : 48.6;
    k.box(w * q, 1.4, 2, SHADE, Math.sin(t) * q, 9.4, Math.cos(t) * q, { ry: t, topColor: SNOW });
    k.box(w * q, 9.4, 0.7, i % 2 ? RED_D : PINE, Math.sin(t) * (q + 0.3), 0, Math.cos(t) * (q + 0.3), { ry: t });
  }
  // floodlights
  for (const t of [0.29 * PI, 1.71 * PI, 0.75 * PI, 1.25 * PI]) {
    const x = Math.sin(t) * 47, z = Math.cos(t) * 47;
    k.box(0.9, 12.4, 0.9, IRON, x, 0, z);
    k.box(4.6, 1.8, 1.4, GLOW, x, 12, z, { ry: t });
  }
  // way in: two red and white posts, a green garland and two little huts
  for (const s of [-1, 1]) {
    for (let i = 0; i < 4; i++) k.box(1.6, 2.4, 1.6, i % 2 ? WHITE : RED, s * 9, i * 2.4, 43);
    k.box(2.2, 1.4, 2.2, GOLD, s * 9, 9.6, 43);
    k.box(0.9, 2.4, 10, RED, s * 9, 0, 37);
    fir(k, s * 15, 0, 41, 1.2);
    if (!L) fir(k, s * 22, 0, 38, 0.9);
  }
  k.box(18, 1.6, 1.4, PINE_L, 0, 9.8, 43);
  for (let i = 0; i < 7; i++) k.box(1.1, 1.1, 1, BULBS[i % 4], -7.2 + i * 2.4, 8.8, 43.4);
  k.box(10, 5, 6, PINE, -29, 0, 31, { ry: -0.7 }); k.gable(11, 3.4, 7, RED, -29, 5, 31, { ry: -0.7, over: 0.8, endColor: CREAM });
  k.box(8, 5, 6, RED_D, 29, 0, 31, { ry: 0.7 }); k.gable(9, 3.4, 7, SNOW, 29, 5, 31, { ry: 0.7, over: 0.8, endColor: CREAM });
}]);

})();
