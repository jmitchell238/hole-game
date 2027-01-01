// City items, part 3: big buildings and landmarks. Drawn with js/kit.js.
// Roofs carry the detail, because the camera looks down on them.
(function () {

const C = {
  brick: 0xc4573a, terra: 0xd97b45, cream: 0xf1dfb8, teal: 0x2f9c95, navy: 0x2c4a72,
  mustard: 0xe8ae3c, leaf: 0x4f9d3a, pine: 0x2c7a4b, pink: 0xf08fb0, asphalt: 0x4a4f5a,
  stone: 0xc9c2b4, lawn: 0x72b84a, glass: 0x3f8fc4, lit: 0xffd97a, white: 0xfdf5e6,
  grey: 0x8a8f98, dark: 0x33384a, red: 0xd8433a, blue: 0x2f6fc4, slate: 0x4d6480,
  copper: 0x4fae8c, gold: 0xf2c14a, water: 0x45b8dc, sand: 0xe6cf9a, plum: 0x7d4f8f,
  deck: 0x7b808a, roof: 0xb9b2a6, steel: 0xaeb6bf,
};
const HALF = Math.PI / 2, SIDES = ['s', 'e', 'w', 'n'];

// ---- Shared pieces ----------------------------------------------------------
/** The same window grid on all four walls of a w x d block. */
function windows(k, w, d, y, o, x0, z0, faces) {
  const x = x0 || 0, z = z0 || 0;
  for (const f of faces || SIDES) {
    const wide = f === 's' || f === 'n';
    k.panes(f, Object.assign({}, o, { w: (wide ? w : d) - (o.in || 4), cols: wide ? o.cols : o.side || o.cols }),
      x + (f === 'e' ? w / 2 : f === 'w' ? -w / 2 : 0), y, z + (f === 's' ? d / 2 : f === 'n' ? -d / 2 : 0));
  }
}
/** Low wall round a flat roof. */
function parapet(k, w, d, y, color, x, z, h, t) {
  if (k.lite) return;
  const H = h || 1.6, T = t || 1.2, X = x || 0, Z = z || 0;
  k.box(w, H, T, color, X, y, Z + d / 2 - T / 2); k.box(w, H, T, color, X, y, Z - d / 2 + T / 2);
  k.box(T, H, d - 2 * T, color, X + w / 2 - T / 2, y, Z); k.box(T, H, d - 2 * T, color, X - w / 2 + T / 2, y, Z);
}
/** Air conditioner with a round fan on top. */
function aircon(k, x, y, z, s) {
  const S = s || 1;
  k.box(5 * S, 2.6 * S, 4 * S, C.steel, x, y, z);
  if (!k.lite) k.cyl(1.4 * S, 1.4 * S, .3, C.dark, x, y + 2.6 * S, z, { seg: 8 });
}
function tree(k, x, y, z, s, color) {
  if (!k.lite) k.cyl(.35 * s, .5 * s, 2 * s, 0x7a5230, x, y, z, { seg: 5 });
  if (k.lite) k.box(3.2 * s, 3.6 * s, 3.2 * s, color || C.leaf, x, y, z, { taper: .7 });
  else k.ball(2 * s, color || C.leaf, x, y + 1.3 * s, z, { seg: 7 });
}
/** Tank on short legs with a pointed lid. */
function tank(k, x, y, z, r, color) {
  k.cyl(r, r, r * 1.6, color, x, y + 1, z, { seg: 10 });
  k.cyl(0, r * 1.15, r * .8, C.dark, x, y + 1 + r * 1.6, z, { seg: 10 });
}
function miniCar(k, x, y, z, color, ry) {
  k.box(6.4, 1.7, 3, color, x, y + .3, z, { ry });
  if (!k.lite) k.box(3.4, 1.3, 2.6, C.navy, x, y + 2, z, { ry, taper: .8 });
}
function flag(k, x, y, z, h, color) {
  k.cyl(.25, .35, h, C.white, x, y, z, { seg: 5 });
  k.box(5, 3, .3, color, x + 2.6, y + h - 3.4, z);
}
/** Outline [[z, height], ...] pulled along x: roofs with their ridge along x. */
function alongX(k, pts, len, color, x, y, z, o) {
  k.prism(pts.map(p => [p[1], p[0]]), len, color, x, y - len / 2, z, Object.assign({ rz: HALF }, o));
}
/** One straight bar from (x, y, z) to (x2, y2, z2) in the plane facing south. */
function bar(k, x, y, x2, y2, z, t, dep, color) {
  const l = Math.hypot(x2 - x, y2 - y);
  k.box(l, t, dep, color, (x + x2) / 2, (y + y2) / 2 - t / 2, z, { rz: Math.atan2(y2 - y, x2 - x) });
}
/** Bar in the plane facing east. */
function barZ(k, z, y, z2, y2, x, t, dep, color) {
  const l = Math.hypot(z2 - z, y2 - y);
  k.box(dep, t, l, color, x, (y + y2) / 2 - t / 2, (z + z2) / 2, { rx: -Math.atan2(y2 - y, z2 - z) });
}
function clock(k, x, y, z, r, ry) {
  if (k.lite && ry) return;
  const o = { rx: HALF, seg: 12 }, side = ry ? 1 : 0, h = .7;
  const place = (rad, col, out) => side
    ? k.cyl(rad, rad, h, col, x + ry * out, y - h / 2, z, { rz: HALF, seg: 12 })
    : k.cyl(rad, rad, h, col, x, y - h / 2, z + out, o);
  place(r * 1.2, C.gold, 0); place(r, 0xffffff, .3);
  if (k.lite) return;
  if (side) { k.box(.3, r * .8, .5, C.dark, x + ry * .8, y, z); k.box(.3, .5, r * .7, C.dark, x + ry * .8, y - .2, z - r * .3); }
  else { k.box(.5, r * .8, .3, C.dark, x, y, z + .8); k.box(r * .7, .5, .3, C.dark, x + r * .3, y - .2, z + .8); }
}

// ---- Water tower ------------------------------------------------------------
registerItem('watertower2', { r: 11, h: 40, label: 'Water tower' }, [C.teal, C.brick].map(paint => k => {
  k.cyl(10.4, 10.8, 1, C.stone, 0, 0, 0, { seg: 12 });
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]])
    k.box(1.3, 20, 1.3, C.grey, sx * 6, .8, sz * 6, { rx: -sz * .09, rz: sx * .09 });
  if (!k.lite) for (const z of [6.2, -6.2]) { bar(k, -7, 2, 6, 17, z, .7, .7, C.grey); bar(k, 7, 2, -6, 17, z, .7, .7, C.grey); }
  k.cyl(.9, .9, 20, C.steel, 0, .5, 0, { seg: 6 });
  k.cyl(10.6, 10.6, 1, C.dark, 0, 19.5, 0, { seg: 14 });
  k.cyl(9, 9, 12, C.white, 0, 20.5, 0, { seg: 16 });
  k.cyl(9.35, 9.35, 4, paint, 0, 24.4, 0, { seg: 16 });
  k.cyl(1.2, 10, 6, paint, 0, 32.5, 0, { seg: 16 });
  k.ball(1.2, C.gold, 0, 37.6, 0);
}));

// ---- Flats that lose a floor at a time (14 units each) -------------------------
const FLATS = [
  { wall: C.cream, trim: C.brick, pane: C.glass, door: C.teal, roof: C.roof, rail: C.teal },
  { wall: C.brick, trim: C.cream, pane: C.navy, door: C.mustard, roof: C.deck, rail: C.mustard },
];
const FW = 21.6;                    // same outline on every floor
function flatWalls(k, f) {
  k.box(FW, 14, FW, f.wall, 0, 0, 0, { topColor: f.roof });
  k.box(FW + .8, 1.4, FW + .8, f.trim, 0, 0, 0);
}
/** Corner posts, balconies on the front and planters on the sides: one floor of flats. */
function flatFloor(k, f) {
  flatWalls(k, f);
  windows(k, FW, FW, 3.4, { h: 8.4, cols: 3, rows: 1, gap: 2, color: f.pane, frame: C.white, lit: .25, in: 3 });
  const Z = FW / 2;
  if (k.lite) { k.box(15, 3.6, 2.2, f.rail, 0, 1.6, Z + 1); return; }
  for (const [x, z] of [[-1, 1], [1, 1], [-1, -1], [1, -1]]) k.box(1.5, 12.4, 1.5, f.trim, x * (Z - .4), 1.4, z * (Z - .4));
  for (const x of [-4.7, 4.7]) {                      // balconies
    k.box(7.6, .8, 2.4, C.white, x, 1.4, Z + 1);
    k.box(7.6, 2.6, .5, f.rail, x, 2.2, Z + 2); k.box(7.8, .5, .8, C.white, x, 4.8, Z + 2);
    for (const s of [-3.6, 3.6]) k.box(.4, 2.6, 2, f.rail, x + s, 2.2, Z + 1);
  }
  k.box(2.8, 1.4, 1, C.leaf, -6.4, 4.9, Z + 1.8); k.box(2.8, 1.4, 1, C.pink, 6, 4.9, Z + 1.8);
  for (const s of [-1, 1]) for (const z of [-6.2, 0, 6.2]) k.box(1, 1, 4.4, f.trim, s * (Z + .5), 2.2, z);
}
registerItem('towerlobby', { r: 15, h: 14, label: 'Lobby' }, FLATS.map(f => k => {
  k.box(FW, 14, FW, f.trim, 0, 0, 0, { topColor: f.roof });
  k.box(FW + 1, 1.2, FW + 1, C.stone, 0, 0, 0);
  windows(k, FW, FW, 2.4, { h: 8, cols: 3, rows: 1, gap: 1.6, color: C.navy, lit: .5, in: 3 });
  k.box(9, 1.2, 4, f.door, 0, 10.4, FW / 2 + 1.4);
  k.box(5.4, 8.4, 1, f.door, 0, 1.2, FW / 2 + .2); k.panes('s', { w: 4.4, h: 7, cols: 2, rows: 1, gap: .7, color: C.lit, lit: 1 }, 0, 1.4, FW / 2 + .7);
  if (k.lite) return;
  k.box(FW + .6, 1.2, FW + .6, f.wall, 0, 12.6, 0);
  for (const x of [-8, 8]) { k.cyl(1.3, 1, 1.8, C.terra, x, 1, FW / 2 + 1.6, { seg: 6 }); k.ball(1.6, C.leaf, x, 2.4, FW / 2 + 1.6, { seg: 6 }); }
  for (const x of [-3.8, 3.8]) k.box(.7, 9.4, .7, C.white, x, 1, FW / 2 + 2.8);
}));
registerItem('towerfloor', { r: 15, h: 14, label: 'Floor' }, FLATS.map(f => k => flatFloor(k, f)));
registerItem('towertop', { r: 15, h: 20, label: 'Rooftop' }, FLATS.map((f, i) => k => {
  flatFloor(k, f);
  k.box(FW + 1.2, 1.2, FW + 1.2, f.trim, 0, 13.4, 0, { topColor: f.trim });
  k.box(FW - 1.4, .5, FW - 1.4, i ? C.deck : C.lawn, 0, 14.4, 0);
  if (i) { tank(k, -4.6, 13.9, -4.4, 2.4, C.mustard); aircon(k, 4.8, 14.8, 4.6); aircon(k, 5, 14.8, -4.6); }
  else { k.box(7, 4.6, 6, C.cream, -5, 14.6, -5.4, { topColor: C.brick }); tree(k, 5.4, 14.6, -5.4, 1.15); tree(k, -5.6, 14.6, 5.4, 1, C.pink); k.box(6, .6, 5, C.terra, 5, 14.7, 4.6); }
}));

// ---- Tower crane ------------------------------------------------------------
registerItem('crane', { r: 21, h: 96, label: 'Crane' }, [k => {
  const Y = 0xf0b429, X = -7, n = k.lite ? 4 : 8, T = 76, s = T / n;
  k.box(15, 3, 15, C.stone, X, 0, 0, { bevel: .8 });
  k.box(4, 4, 11, C.grey, X - 4, 3, 0); k.box(4, 4, 11, C.grey, X + 4, 3, 0);
  for (const a of [-1, 1]) for (const b of [-1, 1]) k.box(1.7, T, 1.7, Y, X + a * 3, 3, b * 3);
  for (let i = 0; i < n; i++) {
    const y = 3 + i * s, f = i % 2 ? 1 : -1;
    bar(k, X - 3 * f, y, X + 3 * f, y + s, 3.1, 1.2, 1, Y);
    if (!k.lite) { barZ(k, -3 * f, y, 3 * f, y + s, X + 3.1, 1.2, 1, Y); barZ(k, 3 * f, y, -3 * f, y + s, X - 3.1, 1.2, 1, Y); }
  }
  k.box(8, 2.4, 8, C.dark, X, 78, 0);
  k.box(5.4, 5.6, 5, Y, X + 4.4, 76.4, 4.6, { bevel: .8 });
  k.panes('s', { w: 4.6, h: 3.6, cols: 1, rows: 1, gap: .6, color: C.navy }, X + 4.4, 77.6, 7.1);
  k.panes('e', { w: 4.2, h: 3.6, cols: 1, rows: 1, gap: .6, color: C.navy }, X + 7.1, 77.6, 4.6);
  // the arm: a wide deck between two rails, striped so that it shows from above
  k.box(27, .8, 6, 0xd99a1f, 6.5, 81.8, 0);
  for (const z of [-3, 3]) k.box(27, 1.8, 1.4, Y, 6.5, 81.8, z);
  k.box(27, 1.6, 1.6, Y, 6.5, 86.4, 0);
  k.box(2.6, 5.4, 7.6, C.red, 18.8, 81.4, 0);
  if (!k.lite) {
    for (let i = 0; i < 6; i++) bar(k, -4 + i * 4, i % 2 ? 87 : 82.8, i * 4, i % 2 ? 82.8 : 87, 0, .9, 3, Y);
    for (const x of [1, 9]) k.box(4, 1, 6.1, C.white, x, 81.8, 0);
  }
  k.box(13, 1.6, 6.4, Y, X - 6, 82, 0);
  k.box(5.4, 7, 8, C.red, X - 10.2, 78.2, 0, { bevel: .8 });
  k.box(5.6, 1.6, 8.2, C.white, X - 10.2, 81, 0);
  k.box(2.2, 13, 2.2, Y, X, 82, 0); k.ball(1.2, C.red, X, 93.6, 0);
  bar(k, X, 94, 14, 87.4, 0, .8, .8, C.dark); bar(k, X, 94, X - 11, 84, 0, .8, .8, C.dark);
  k.box(3, 1.6, 4.4, C.dark, 12, 80.4, 0);
  k.box(.7, 30, .7, C.dark, 12, 51, 0);
  k.box(10, 2.4, 6.4, C.terra, 12, 43.6, 0); if (!k.lite) k.box(8.6, 2, 5, C.brick, 12, 46, 0);
  if (!k.lite) { bar(k, 8, 46, 12, 51.6, 0, .4, .4, C.dark); bar(k, 16, 46, 12, 51.6, 0, .4, .4, C.dark); }
}]);

// ---- Apartments -------------------------------------------------------------
const APT = [
  { wall: C.cream, side: C.terra, rail: C.teal, roof: C.lawn },
  { wall: 0xe98f6a, side: C.cream, rail: C.navy, roof: C.roof },
  { wall: 0x5fa9a4, side: C.cream, rail: C.mustard, roof: C.deck },
];
registerItem('apartments', { r: 22, h: 62, label: 'Apartments' }, APT.map((a, v) => k => {
  const F = 5, fh = 10.4, W = 31, D = 23;
  k.box(W, 2, D + 6, C.stone, 0, 0, 1);
  const tall = v === 1 ? 4 : F;                       // the second one steps down on the right
  if (v === 1) {
    k.box(W / 2, F * fh, D, a.wall, -W / 4, 2, 0, { topColor: a.roof }); k.box(W / 2, tall * fh, D, a.wall, W / 4, 2, 0, { topColor: C.lawn });
  } else k.box(W, F * fh, D, a.wall, 0, 2, 0, { topColor: a.roof });
  k.box(5, F * fh + 2, D + 1.4, a.side, v === 1 ? -1 : 0, 2, 0);
  for (let i = 0; i < F; i++) for (const s of [-1, 1]) {
    if (s > 0 && i >= tall) continue;
    const y = 2 + i * fh, x = s * 9.3 - (v === 1 && s < 0 ? .6 : 0);
    k.panes('s', { w: 10.4, h: 7, cols: 2, rows: 1, gap: 1, color: C.glass, frame: C.white, lit: .3 }, x, y + 1.6, D / 2);
    if (k.lite) k.box(11.4, 3.4, 3.8, a.rail, x, y, D / 2 + 1.8, { topColor: C.white });
    else if (i) { k.box(11.4, .8, 4, C.white, x, y, D / 2 + 1.8); k.box(11.4, 3, .7, a.rail, x, y + .7, D / 2 + 3.5); }
    else k.box(5, 7.6, 1, a.rail, x, 2, D / 2 + .2);
  }
  k.panes('w', { w: 18, h: F * fh - 6, cols: 2, rows: F, gap: 3.4, color: C.glass, lit: .2 }, -W / 2, 5, 0);
  k.panes('e', { w: 18, h: tall * fh - 6, cols: 2, rows: tall, gap: 3.4, color: C.glass, lit: .2 }, W / 2, 5, 0);
  k.panes('n', { w: 26, h: tall * fh - 6, cols: 4, rows: tall, gap: 3.4, color: C.glass, lit: .2 }, 0, 5, -D / 2);
  const Y = 2 + F * fh, Y2 = 2 + tall * fh;
  if (v === 1) {
    parapet(k, W / 2, D, Y, a.side, -W / 4, 0); parapet(k, W / 2, D, Y2, a.side, W / 4, 0);
    tree(k, 6, Y2, -5, 1.5); tree(k, 11, Y2, 4, 1.3, C.pink); k.box(6, 1, 6, C.water, 6, Y2, 5); aircon(k, -9, Y, -5); aircon(k, -9, Y, 4);
  } else {
    parapet(k, W, D, Y, a.side);
    if (v === 0) { tree(k, -9, Y, -5, 1.6); tree(k, 9, Y, 4.6, 1.5); tree(k, 10, Y, -6, 1.2, C.pink); k.box(8, .5, 6, C.terra, -9, Y, 5); k.box(3, 1.4, 1.2, C.mustard, -9, Y + .4, 5); }
    else { tank(k, -9, Y - .4, -3, 3.4, C.brick); aircon(k, 9, Y, 5); aircon(k, 9, Y, -4); k.box(6, 2, .6, C.navy, -9, Y + .4, 6, { rx: -.6 }); }
  }
  k.box(7, 5, 7, a.side, v === 1 ? -1 : 0, Y, -5, { topColor: a.rail });
}));

// ---- Church -----------------------------------------------------------------
registerItem('church2', { r: 24, h: 58, label: 'Church' }, [k => {
  const wall = 0xf3e6c8, roof = C.slate, band = 0x5d7794;
  k.box(24, 1.2, 44, C.stone, 0, 0, 0);
  k.box(17, 15, 32, wall, 0, 1, -4);
  k.gable(32, 12, 17, roof, 0, 16, -4, { ry: HALF, over: 1.6, endColor: wall });
  if (!k.lite) for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
    const f = .16 + i * .29, X = 10.1;
    k.box(.7, .7, 35.2, band, s * X * (1 - f), 15.9 + 12 * f, -4, { rz: 0 });
  }
  // the arms of the cross plan
  k.box(33, 14, 13, wall, 0, 1, -8); k.gable(33, 10, 13, roof, 0, 15, -8, { over: 1.2, endColor: wall });
  for (const s of [-1, 1]) {
    k.panes(s > 0 ? 'e' : 'w', { w: 5, h: 10, cols: 1, rows: 1, gap: .8, color: C.plum, frame: C.white, lit: 0 }, s * 16.5, 5, -8);
    [[2, C.red], [7, C.mustard]].forEach(([z, c]) => k.panes(s > 0 ? 'e' : 'w', { w: 3, h: 9, cols: 1, rows: 1, gap: .6, color: c, frame: C.white, lit: 0 }, s * 8.5, 5, z));
    k.panes('s', { w: 9, h: 9, cols: 2, rows: 1, gap: 1.8, color: C.teal, frame: C.white, lit: .4 }, s * 12.6, 4, -1.5);
    if (!k.lite) for (const z of [4.8, 10]) k.box(2, 11, 1.4, C.stone, s * 9, 1, z, { taper: .8 });
  }
  // steeple over the front door
  k.box(11.6, 31, 11.6, wall, 0, 1, 14, { bevel: .6 });
  k.box(12.8, 1.4, 12.8, C.stone, 0, 21, 14); k.box(13.4, 1.6, 13.4, C.stone, 0, 32, 14);
  for (const [f, x, z] of [['s', 0, 19.8], ['e', 5.8, 14], ['w', -5.8, 14]]) k.panes(f, { w: 6, h: 7, cols: 2, rows: 1, gap: 1, color: C.dark, lit: 0 }, x, 23.6, z);
  k.hip(12.4, 18, 12.4, roof, 0, 33.6, 14);
  if (!k.lite) for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) k.hip(2.6, 5, 2.6, band, a * 5.2, 33.6, 14 + b * 5.2);
  k.box(1, 7, 1, C.gold, 0, 50.6, 14); k.box(4.2, 1, 1, C.gold, 0, 54, 14);
  k.cyl(3.4, 3.4, .8, C.white, 0, 15.6, 19.8, { rx: HALF, seg: 12 }); k.cyl(2.6, 2.6, .8, C.plum, 0, 15.6, 20.1, { rx: HALF, seg: 8 });
  k.box(6, 9.6, 1, C.white, 0, 1, 19.9); k.box(4.4, 8.2, 1, C.brick, 0, 1, 20.3);
  k.box(9, .8, 3, C.white, 0, 1, 20.9);
  tree(k, -10, 1, 14, 1.5); tree(k, 10, 1, 14, 1.5);
}]);

// ---- Offices ----------------------------------------------------------------
registerItem('office', { r: 24, h: 78, label: 'Offices' }, [
  { band: C.cream, glass: 0x2f6f9f, trim: C.teal, deck: C.lawn }, { band: C.terra, glass: C.navy, trim: C.cream, deck: C.deck },
].map((a, v) => k => {
  const S = 33, n = 7, fh = 8.4;
  k.box(35, 1.2, 35, C.stone, 0, 0, 0);
  k.box(S, 8.8, S, a.trim, 0, 1, 0); windows(k, S, S, 1.6, { h: 7, cols: 4, rows: 1, gap: 1.6, color: C.navy, lit: .6 });
  k.box(11, 1.2, 4, a.band, 0, 8.4, 17.4); k.box(6, 7, 1, C.white, 0, 1, 16.5);
  const cut = v ? 4 : n;                             // the second one narrows half way up
  for (let i = 0; i < n; i++) {
    const y = 10 + i * fh, w = i < cut ? S : 24;
    const x = i < cut ? 0 : -4.2, z = i < cut ? 0 : -4.2;   // just inside the lower walls
    k.box(w - 1.6, fh - 3.4, w - 1.6, a.glass, x, y + 3.4, z);
    k.box(w, 3.4, w, a.band, x, y, z);
    if (!k.lite && i % 2 === v) k.panes('s', { w: 6, h: 5, cols: 1, rows: 1, gap: .2, color: C.lit, lit: 1 }, x - w / 4 + i * 1.6, y + 3.5, z + w / 2 - .9);
  }
  const Y = 10 + n * fh;
  const cw = v ? 24 : S, cx = v ? -4.2 : 0;
  k.box(cw, 1.6, cw, a.band, cx, Y, cx, { topColor: a.deck });
  parapet(k, cw, cw, Y + 1.6, a.trim, cx, cx, 1.4);
  if (v) {
    const y2 = 10 + cut * fh;
    k.box(S, 1, S, a.band, 0, y2, 0, { topColor: C.lawn }); parapet(k, S, S, y2 + 1, a.trim, 0, 0, 1.4);
    tree(k, 12, y2 + 1, 12, 1.6); tree(k, 4, y2 + 1, 12, 1.3, C.pink); tree(k, 12, y2 + 1, 3, 1.4); k.box(8, .6, 4, C.sand, -7, y2 + 1, 12);
    aircon(k, -10, Y + 1.6, -10); aircon(k, 1, Y + 1.6, -10); k.box(9, 2.6, 7, C.steel, -5, Y + 1.6, 0);
    k.cyl(2.4, 2.4, 1.6, C.teal, -5, Y + 2.8, 0, { seg: 10 });
  } else {
    tree(k, -11, Y + 1.6, -10, 1.6); tree(k, -11, Y + 1.6, 9, 1.4); tree(k, 11, Y + 1.6, 10, 1.6, C.pink);
    k.box(3, .4, 26, C.sand, 0, Y + 1.5, 0); k.box(22, .4, 3, C.sand, 0, Y + 1.6, 6);
    k.box(10, 3.4, 8, a.band, 8, Y + 1.6, -9, { topColor: a.trim }); aircon(k, -4.6, Y + 1.6, -11);
  }
}));

// ---- Cinema: a giant popcorn bucket on the roof ----------------------------------
registerItem('cinema', { r: 25, h: 32, label: 'Cinema' }, [k => {
  const wall = C.plum, W = 36, D = 26;
  k.box(W + 2, 1, D + 6, C.stone, 0, 0, 1);
  k.box(W, 15, D, wall, 0, 1, -2, { topColor: C.deck });
  parapet(k, W, D, 16, C.mustard, 0, -2);
  // stepped front
  k.box(W + .4, 17, 3, C.navy, 0, 1, 11.5); k.box(26, 22, 3.6, C.brick, 0, 1, 11.7); k.box(14, 26, 4.2, C.cream, 0, 1, 11.6, { topColor: C.mustard });
  for (const q of [0, .785]) k.box(4.6, 4.6, .8, C.gold, 0, 18.6, 14, { rz: q });
  k.box(3, 27, 5, C.red, -5.4, 1, 12.2); k.box(3, 27, 5, C.red, 5.4, 1, 12.2);
  // lit canopy
  k.box(30, 4, 7, C.red, 0, 9.6, 14.6); k.box(28, 2.6, .8, C.white, 0, 10.3, 18);
  if (!k.lite) {
    for (let i = 0; i < 7; i++) k.box(1.4, 1.4, 1.4, C.lit, -13.5 + i * 4.5, 13.4, 17.4);
    for (let i = 0; i < 4; i++) k.box(3 + (i % 2) * 2, 1, .4, C.dark, -10 + i * 6.4, 11.1, 18.3);
    for (const s of [-1, 1]) for (let i = 0; i < 4; i++) k.box(1.1, 1.1, .8, C.lit, s * 5.4, 16 + i * 3, 14.6);
  }
  k.panes('s', { w: 22, h: 7, cols: 4, rows: 1, gap: 1.2, color: C.lit, lit: 1 }, 0, 1.6, 13.8);
  for (const s of [-1, 1]) k.panes('s', { w: 4.6, h: 7, cols: 1, rows: 1, gap: .8, color: s < 0 ? C.teal : C.pink, frame: C.white, lit: 0 }, s * 15, 2, 13);
  // popcorn
  const bx = 8, bz = -5;
  k.cyl(6.4, 4.6, 9.5, C.white, bx, 16, bz, { seg: 14 });
  if (!k.lite) for (let i = 0; i < 7; i++) {
    const t = i / 7 * Math.PI * 2;
    k.box(2, 9.6, .5, C.red, bx + Math.sin(t) * 5.6, 16, bz + Math.cos(t) * 5.6, { ry: t });
  } else k.cyl(6, 5.4, 4, C.red, bx, 18.5, bz);
  for (const [x, y, z, r] of [[0, 0, 0, 3.4], [3.6, -.6, 1.4, 2.6], [-3.4, -.6, 1.8, 2.6], [.4, -.6, 4, 2.4], [2, -.8, -3.6, 2.6], [-2.8, -.8, -3, 2.6]].slice(0, k.lite ? 3 : 6))
    k.ball(r, x ? 0xffe7a3 : 0xfff4cf, bx + x, 24 + y, bz + z, { seg: 7 });
  aircon(k, -11, 16, -7); aircon(k, -11, 16, 1);
}]);

// ---- Glass towers -------------------------------------------------------------
registerItem('glasstower', { r: 26, h: 120, label: 'Skyscraper' }, [
  k => {                                             // three steps and a lit crown
    const oct = (s, c) => [[-s, -s + c], [-s + c, -s], [s - c, -s], [s, -s + c], [s, s - c], [s - c, s], [-s + c, s], [-s, s - c]];
    const glass = 0x2f7fb8, rib = C.cream;
    k.box(38, 1.4, 38, C.stone, 0, 0, 0);
    k.prism(oct(18, 4), 9, C.navy, 0, 1, 0); k.box(12, 6, 38.4, rib, 0, 1, 0); k.panes('s', { w: 9, h: 5, cols: 2, rows: 1, gap: .8, color: C.lit, lit: 1 }, 0, 1.2, 19.2);
    let y = 10;
    for (const [s, h, n] of [[17.4, 44, 4], [13.4, 32, 3], [9.4, 18, 2]]) {
      k.prism(oct(s, 4), h, glass, 0, y, 0);
      for (let i = k.lite ? n : 1; i <= n; i++) k.prism(oct(s + .45, 4), 1.4, i === n ? rib : 0x8cc6e6, 0, y + h * i / n - (i === n ? 1 : 1.4), 0, i === n ? { topColor: C.lawn } : null);
      for (const t of k.lite ? [0] : [-.36, .36]) {
        k.box(1.4, h, .9, rib, s * t, y, s + .1); if (!k.lite) k.box(1.4, h, .9, rib, s * t, y, -s - .1);
        if (!k.lite) { k.box(.9, h, 1.4, rib, s + .1, y, s * t); k.box(.9, h, 1.4, rib, -s - .1, y, s * t); }
      }
      if (s < 17 && !k.lite) for (const a of [-1, 1]) tree(k, a * (s - 1), y + .4, s + 1.9, 1, C.leaf);
      y += h;
      if (!k.lite && s > 12) k.panes('s', { w: s * .5, h: 8, cols: 1, rows: 1, gap: 1, color: C.lit, lit: 1 }, -s * .28, y - h * .62, s);
    }
    if (k.lite) k.box(12, 6, 12, C.gold, 0, y, 0, { taper: .7 });
    else { k.prism(oct(6.4, 2), 4, C.gold, 0, y, 0); k.prism(oct(4.2, 1.4), 4, C.white, 0, y + 4, 0); }
    k.cyl(.3, 1, 8, C.red, 0, y + 8, 0, { seg: 6 });
  },
  k => {                                             // turns as it climbs
    const n = 10, fh = 10.2, glass = [0x2a9d96, 0x3fb3ab];
    k.box(37, 1.4, 37, C.stone, 0, 0, 0);
    k.cyl(16, 17, 8, C.navy, 0, 1, 0, { seg: 16 }); k.box(11, 6, 5, C.gold, 0, 1, 16.2);
    let y = 9;
    for (let i = 0; i < n; i++) {
      const s = 32 - i * 1.25, ry = i * .115;
      k.box(s - 2, fh - 1.5, s - 2, glass[i % 2], 0, y + 1.5, 0, { ry });
      k.box(s, 1.5, s, C.white, 0, y, 0, { ry });
      if (!k.lite) for (let f = 0; f < 4; f++) {
        const a = ry + f * HALF, q = i % 2 ? .2 : -.2;
        k.box(.9, fh - 1.5, .7, C.white, Math.sin(a) * (s / 2 - 1) + Math.cos(a) * s * q, y + 1.5, Math.cos(a) * (s / 2 - 1) - Math.sin(a) * s * q, { ry: a });
      }
      y += fh;
    }
    const ry = n * .115, s = 32 - n * 1.25;
    k.box(s, 1.6, s, C.white, 0, y, 0, { ry, topColor: C.deck });
    k.cyl(6.4, 6.4, 1.4, C.mustard, 0, y + 1.6, 0, { seg: 14 }); k.cyl(5.2, 5.2, .5, C.navy, 0, y + 3, 0, { seg: 14 });
    k.cyl(.3, .8, 5, C.red, 0, y + 3, 0, { seg: 6 });
  },
]);

// ---- Supermarket ----------------------------------------------------------------
registerItem('supermarket', { r: 27, h: 22, label: 'Supermarket' }, [
  { main: C.leaf, alt: C.white, wall: C.cream }, { main: C.brick, alt: C.white, wall: 0xf6e7c6 },
].map((a, v) => k => {
  const W = 41, D = 27;
  k.box(W + 1, .8, 33.6, C.asphalt, 0, 0, .7);
  k.box(W, 13, D, a.wall, 0, .6, -2, { topColor: 0xd8d2c6 });
  k.box(W + .8, 2.6, D + .8, a.main, 0, 11.3, -2); k.box(W - 2.4, .5, D - 2.4, 0xd8d2c6, 0, 13.6, -2);
  // skylights
  for (const x of [-13, 0, 13]) { k.box(8, 1, 13, a.alt, x, 13.8, -7); k.gable(12, 3, 6, C.water, x, 14.8, -7, { ry: HALF }); }
  aircon(k, -17, 13.9, 5, 1.1); aircon(k, 17, 13.9, 5, 1.1);
  // striped canopy
  const n = k.lite ? 5 : 11, w = 33 / n;
  for (let i = 0; i < n; i++) k.box(w, .9, 6.6, i % 2 ? a.alt : a.main, -16.5 + w * (i + .5), 9, 14, { rx: .3 });
  k.panes('s', { w: 32, h: 7.4, cols: 6, rows: 1, gap: 1, color: C.glass, frame: C.white, lit: .5 }, 0, .9, 11.5);
  k.panes('e', { w: 18, h: 5, cols: 3, rows: 1, gap: 1.4, color: C.glass }, W / 2, 4, -2); k.panes('w', { w: 18, h: 5, cols: 3, rows: 1, gap: 1.4, color: C.glass }, -W / 2, 4, -2);
  // the sign: an apple or a carrot, no words
  k.box(15, 6, 2, a.main, 0, 13, 11, { bevel: .6 }); k.box(13, 4.4, .6, a.alt, 0, 13.8, 12);
  if (v) {
    k.cyl(3, .3, 9, 0xf08a2c, 0, 13.8, 13.2, { rz: -1.2, seg: 9 });
    for (const q of [-.4, .1, .6]) k.box(1, 4.6, 1, C.leaf, 5.6, 16.2, 13.2, { rz: -1.2 + q });
  } else {
    k.ball(3.4, C.red, -1.5, 13.4, 13, { sy: .92 }); k.ball(3.4, C.red, 1.5, 13.4, 13, { sy: .92 });
    k.box(.8, 2.6, .8, 0x7a5230, 0, 18.8, 13); k.ball(1.4, 0x7fc256, 2, 19, 13, { sy: .5, sx: 1.4 });
  }
  if (!k.lite) for (let i = 0; i < 4; i++) k.box(1.7, 2.4, 2.6, C.steel, 12 + i * 1.9, .9, 15.4, { taper: 1.25 });
}));

// ---- Hotel ------------------------------------------------------------------
registerItem('hotel', { r: 27, h: 88, label: 'Hotel' }, [
  { wall: 0xf3b6a0, trim: C.white, sign: C.teal, para: C.mustard }, { wall: 0x8fcdc6, trim: C.white, sign: C.red, para: C.pink },
].map((a, v) => k => {
  const W = 36, n = 6, fh = 10.6, Y0 = 13;
  k.box(41, 1, 35, C.stone, 0, 0, 0);
  k.box(40, 12, 34, a.trim, 0, 1, 0, { topColor: C.sand });
  windows(k, 40, 34, 3, { h: 7, cols: 5, side: 4, rows: 1, gap: 2, color: C.navy, lit: .4 });
  k.box(13, 1.4, 5, a.sign, 0, 9.6, 17.6); k.box(8, 8, 1, C.lit, 0, 1, 17); 
  // rooms
  k.box(W, n * fh, 13, a.wall, 0, Y0, -9.5, { topColor: C.deck });
  for (let i = 0; i < n; i++) {
    k.box(W + 1, 1.2, 15.4, a.trim, 0, Y0 + i * fh + fh - 1.2, -9);
    k.panes('s', { w: 32, h: 6.4, cols: 5, rows: 1, gap: 2.4, color: C.glass, frame: undefined, lit: .3 }, 0, Y0 + i * fh + 1.6, -3);
    k.panes('n', { w: 32, h: 6.4, cols: 5, rows: 1, gap: 2.4, color: C.glass, lit: .3 }, 0, Y0 + i * fh + 1.6, -16);
  }
  for (const x of [-W / 2 + .8, 0, W / 2 - .8]) k.box(1.8, n * fh + .3, 14.6, a.trim, x, Y0, -9);
  const Y = Y0 + n * fh;
  k.box(14, 5, 9, a.wall, -9, Y, -9.5, { topColor: a.sign });
  k.box(W - 1, .5, 13, C.deck, 0, Y, -9);
  aircon(k, 3, Y + .4, -12); aircon(k, 3, Y + .4, -6.5);
  // blade sign with a star
  k.box(3, 22, 6, a.sign, 13, Y - 18, -3, { bevel: .8 });
  if (!k.lite) for (let i = 0; i < 5; i++) k.box(1.4, 1.4, .8, C.lit, 13, Y - 16.4 + i * 3.8, .2);
  for (const q of [0, .785]) k.box(6.4, 6.4, 2.4, C.gold, 13, Y + 3.6, -3, { rz: q });
  // pool deck
  k.box(22, .6, 11, C.white, -4, 13, 8.6); k.box(20, .7, 9, C.water, -4, 13.1, 8.6);
  if (!k.lite) { k.box(6, .75, 2, 0x8fdcf0, -8, 13.1, 7); k.box(5, .75, 1.6, 0x8fdcf0, 0, 13.1, 11); }
  for (const [x, z] of [[12, 4], [16.4, 9], [12, 13.4], [-17.4, 2]]) {
    if (!k.lite) k.cyl(.25, .25, 4, C.white, x, 13, z, { seg: 4 });
    k.cyl(.2, 2.8, 1.6, a.para, x, 16.6, z, { seg: 8 });
  }
  if (!k.lite) for (const z of [6.6, 11.2]) k.box(1.6, 1, 4, C.white, 13.2, 13, z);
}));

// ---- Warehouse: a saw-tooth roof --------------------------------------------------
registerItem('warehouse', { r: 28, h: 26, label: 'Warehouse' }, [k => {
  const W = 46, D = 30, wall = 0xc9683f, n = 4, t = D / n;
  k.box(W + 1, .8, D + 3, C.asphalt, 0, 0, .8);
  k.box(W, 15, D, wall, 0, .6, 0); k.box(W + .6, 1.4, D + .6, C.cream, 0, 14.4, 0);
  if (!k.lite) for (let i = 0; i < 9; i++) if (i !== 4) k.box(.8, 14, .8, 0xa9532f, -22 + i * 5.5, .6, D / 2 + .1);
  for (let i = 0; i < n; i++) {
    const z = D / 2 - t * i;                           // front of this tooth: glass, slope behind
    alongX(k, [[0, 0], [0, 7.6], [-t, .6], [-t, 0]], W, C.slate, 0, 15.8, z);
    k.panes('s', { w: W - 3, h: 5.6, cols: 6, rows: 1, gap: 1, color: i % 2 ? C.water : 0x7fc9e2, frame: C.white, lit: 0 }, 0, 16.6, z);
  }
  for (const x of [-13, 2]) { k.box(11, 10.4, .8, C.cream, x, .6, D / 2 + .3); k.box(9.4, 9, .8, C.mustard, x, .6, D / 2 + .8); if (!k.lite) for (let i = 1; i < 4; i++) k.box(9.4, .5, .3, 0xb9842a, x, .6 + i * 2.2, D / 2 + 1.2); }
  k.box(4, 7, .8, C.teal, 13, .6, D / 2 + .5);
  k.panes('e', { w: 22, h: 4, cols: 4, rows: 1, gap: 1.6, color: C.glass }, W / 2, 8, 0); k.panes('w', { w: 22, h: 4, cols: 4, rows: 1, gap: 1.6, color: C.glass }, -W / 2, 8, 0);
  k.cyl(1.5, 1.8, 9, C.steel, -18, 16, -11.5, { seg: 8 }); k.cyl(1.6, 1.6, 1.4, C.red, -18, 24, -11.5, { seg: 8 });
  k.cyl(1.5, 1.8, 7, C.steel, -13.6, 16, -11.5, { seg: 8 });
  k.box(3.4, 3.4, 3, 0xc99a5b, 19, .6, 16); if (!k.lite) k.box(2.6, 2.6, 2.6, 0xb98647, 19.2, 4, 16);
}]);

// ---- Car park ---------------------------------------------------------------
registerItem('carpark', { r: 29, h: 34, label: 'Car park' }, [k => {
  const W = 46, D = 34, con = 0xd3ccbd;
  k.box(W, 1, D, C.asphalt, 0, 0, 0);
  k.box(W - 6, 17, D - 6, C.dark, 0, 1, 0);
  for (let i = 0; i < 2; i++) {
    const y = 9 + i * 10;
    k.box(W, 1.4, D, con, 0, y - 1, 0, { topColor: C.deck });
    k.box(W, 3.6, 1.2, i ? C.mustard : C.teal, 0, y - 1.4, D / 2 - .4); k.box(W, 3.6, 1.2, i ? C.mustard : C.teal, 0, y - 1.4, -D / 2 + .4);
    k.box(1.2, 3.6, D, i ? C.mustard : C.teal, W / 2 - .4, y - 1.4, 0); k.box(1.2, 3.6, D, i ? C.mustard : C.teal, -W / 2 + .4, y - 1.4, 0);
  }
  for (const x of [-21, -10.5, 0, 10.5, 21]) for (const z of [-15.6, 15.6]) k.box(1.6, 18, 1.6, con, x, 1, z);
  const cars = [C.red, C.white, C.blue, C.teal];
  if (!k.lite) for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) k.box(5, 3, 2, cars[(i + j * 2) % 4], -15.8 + i * 10.5, 1 + j * 9.2, 14.6);
  // roof deck: bays, arrows and cars
  const Y = 19.4;
  k.box(W - 1.6, .3, D - 1.6, 0x656b78, 0, Y, 0);
  if (!k.lite) for (let i = 0; i < 7; i++) for (const z of [-11.6, 11.6]) { if (i > 4 && z < 0) continue; k.box(.6, .4, 8, C.white, -21 + i * 6, Y, z); }
  k.box(16, .4, 1.2, C.lit, -8, Y, 0); if (!k.lite) { k.box(4, .4, 1.2, C.lit, -.8, Y, -1.1, { ry: -.7 }); k.box(4, .4, 1.2, C.lit, -.8, Y, 1.1, { ry: .7 }); }
  [[-18, 11.6, C.red], [-12, 11.6, C.white], [0, 11.6, C.blue], [12, 11.6, C.mustard], [-18, -11.6, C.teal], [-6, -11.6, C.red], [0, -11.6, C.white]]
    .forEach(([x, z, c]) => miniCar(k, x, Y + .3, z, c, HALF));
  // stair tower with a plain P
  k.box(11, 32, 11, C.blue, 16.4, 1, -10.4, { topColor: C.white });
  k.box(1.6, 9, .8, C.white, 14.2, 21.4, -4.8); k.box(5, 1.6, .8, C.white, 16.4, 28.8, -4.8); k.box(5, 1.6, .8, C.white, 16.4, 25, -4.8); k.box(1.6, 5.2, .8, C.white, 18.4, 25, -4.8);
  k.panes('e', { w: 7, h: 24, cols: 1, rows: 3, gap: 2, color: C.water, lit: 0 }, 21.9, 5, -10.4);
  // ramp up to the roof
  k.box(17, .8, 7, con, 12.4, Y - .1, 1.6, { rz: -.13, topColor: C.asphalt });
}]);

// ---- School -----------------------------------------------------------------
registerItem('school', { r: 32, h: 30, label: 'School' }, [k => {
  const wall = C.brick, roof = 0x3d6f8f, z0 = -11;
  k.box(52, .8, 38, C.stone, 0, 0, 0);
  k.box(50, 13, 15, wall, 0, .8, z0); k.box(50.8, 1.4, 15.8, C.cream, 0, 12.8, z0);
  k.hip(50, 7, 15, roof, 0, 14, z0, { ridge: 38, over: 1.4 });
  k.box(15, 13, 25, wall, -17.4, .8, 5.4); k.box(15.8, 1.4, 25.6, C.cream, -17.4, 12.8, 5.4);
  k.gable(25, 7, 15, roof, -17.4, 14, 5.6, { ry: HALF, over: 1.2, endColor: C.cream });
  k.panes('s', { w: 25, h: 7, cols: 4, rows: 1, gap: 1.6, color: C.glass, frame: C.white, lit: .4 }, 11.6, 3.6, z0 + 7.5);
  k.panes('e', { w: 18, h: 7, cols: 3, rows: 1, gap: 1.6, color: C.glass, frame: C.white, lit: .4 }, -9.9, 3.6, 7);
  k.panes('s', { w: 11, h: 7, cols: 2, rows: 1, gap: 1.6, color: C.glass, frame: C.white, lit: .4 }, -17.4, 3.6, 17.9);
  k.panes('w', { w: 30, h: 7, cols: 5, rows: 1, gap: 1.8, color: C.glass, frame: C.white }, -25, 3.6, 2);
  k.panes('e', { w: 10, h: 7, cols: 2, rows: 1, gap: 1.6, color: C.glass, frame: C.white }, 25, 3.6, z0);
  k.panes('n', { w: 46, h: 7, cols: 7, rows: 1, gap: 2, color: C.glass, frame: C.white }, 0, 3.6, z0 - 7.5);
  // clock tower with the bell
  k.box(9.4, 21, 9.4, wall, -3, .8, -4.2); k.box(10.6, 1.2, 10.6, C.cream, -3, 21.4, -4.2);
  clock(k, -3, 17.4, .5, 2.8);
  k.box(5, 8, .8, C.mustard, -3, .8, .6); k.box(7, 1, 3, C.cream, -3, 9, 1.6);
  for (const a of [-1, 1]) for (const b of [-1, 1]) if (!k.lite || b > 0) k.box(1, 3.6, 1, C.cream, -3 + a * 3.4, 22.4, -4.2 + b * 3.4);
  k.lathe([[2, 0], [1.6, 1.4], [.8, 2.4]], C.gold, -3, 23, -4.2, { seg: 8 });
  k.hip(9.4, 4.4, 9.4, roof, -3, 26, -4.2, { over: .4 });
  // playground in the corner of the L
  k.box(30, .3, 20, 0x3d8f6a, 8.6, .8, 8); k.box(13, .35, 17, 0xe07a4a, 15.6, .8, 8);
  if (!k.lite) {
    k.cyl(4, 4, .42, C.white, 15.6, .8, 8, { seg: 14 }); k.cyl(3.4, 3.4, .5, 0xe07a4a, 15.6, .8, 8, { seg: 14 });
    k.box(13, .45, .6, C.white, 15.6, .8, 8); k.box(13, .45, .6, C.white, 15.6, .8, 16.2); k.box(13, .45, .6, C.white, 15.6, .8, -.2);
    [C.red, C.mustard, C.water, C.pink, C.white].forEach((c, i) => k.box(i % 2 ? 4.4 : 2.2, .4, 2.2, c, -2.6, .8, 16.6 - i * 2.5));
  }
  k.box(.7, 8, .7, C.steel, 22.8, .8, 8); k.box(.6, 3.4, 5, C.white, 22.4, 7, 8); k.box(1.8, .5, 2, C.red, 21.2, 7.2, 8);
  k.box(3, 1.4, 3, C.mustard, 4, .8, 4); k.box(8, .8, 2.2, C.mustard, 4.6, 3.2, 10.4, { rz: -.5 }); k.box(.8, 5.4, 2.2, C.red, 1.2, .8, 10.4);
}]);

// ---- Hospital ---------------------------------------------------------------
registerItem('hospital', { r: 34, h: 54, label: 'Hospital' }, [k => {
  const w = C.white, b = C.teal;
  const few = k.lite;
  k.box(56, 1, 42, C.stone, 0, 0, 0);
  for (const s of [-1, 1]) {                         // two wings
    const x = s * 19;
    k.box(16, 24, 38, w, x, 1, 0, { topColor: 0xd9d5cb });
    for (const y of few ? [12, 23.6] : [8, 16, 23.6]) k.box(16.8, 1.6, 38.8, b, x, y, 0, { topColor: few ? 0xd9d5cb : b });
    if (!few) k.box(14.4, .5, 36.4, 0xd9d5cb, x, 25, 0);
    for (let i = 0; i < 3; i++) {
      k.panes('s', { w: 12, h: 4.4, cols: 2, rows: 1, gap: 1.4, color: C.glass, lit: .3 }, x, 2.6 + i * 7.8, 19);
      k.panes(s > 0 ? 'e' : 'w', { w: 32, h: 4.4, cols: 5, rows: 1, gap: 1.8, color: C.glass, lit: .3 }, x + s * 8, 2.6 + i * 7.8, 0);
      k.panes(s > 0 ? 'w' : 'e', { w: 10, h: 4.4, cols: 2, rows: 1, gap: 1.8, color: C.glass, lit: .3 }, x - s * 8, 2.6 + i * 7.8, 12);
    }
    if (!few) { aircon(k, x - 3, 25.5, 10, 1.1); aircon(k, x + 3, 25.5, 2, 1.1); }
    k.box(6, 2, 9, C.water, x, 25.2, -10, { taper: .8 });
  }
  // middle block with the helipad
  k.box(24, 42, 22, w, 0, 1, -6, { topColor: 0xd9d5cb });
  for (const y of few ? [32, 41] : [8, 16, 24, 32, 41]) k.box(24.8, 1.6, 22.8, b, 0, y, -6);
  for (let i = 0; i < 5; i++) if (i !== 3 || k.lite) k.panes('s', { w: 20, h: 4.4, cols: 4, rows: 1, gap: 1.4, color: C.glass, lit: .3 }, 0, 2.8 + i * 7.9, 5);
  for (const f of ['e', 'w']) k.panes(f, { w: 18, h: 13, cols: 3, rows: 2, gap: 2.4, color: C.glass, lit: .3 }, f === 'e' ? 12 : -12, 27, -6);
  k.panes('n', { w: 20, h: 36, cols: 3, rows: 5, gap: 2.6, color: C.glass, lit: .3 }, 0, 3, -17);
  k.cyl(13.4, 12, 1.8, C.grey, 0, 43, -6, { seg: 20, topColor: few ? 0x3f9a6a : C.white });
  if (!few) k.cyl(12.2, 12.2, .4, 0x3f9a6a, 0, 44.7, -6, { seg: 20 });
  if (!k.lite) { k.cyl(9.8, 9.8, .45, C.white, 0, 44.75, -6, { seg: 20 }); k.cyl(8.9, 8.9, .5, 0x3f9a6a, 0, 44.8, -6, { seg: 20 }); }
  k.box(2, .5, 9, C.white, -3.4, 44.95, -6); k.box(2, .5, 9, C.white, 3.4, 44.95, -6); k.box(5, .5, 2, C.white, 0, 44.95, -6);
  k.box(5, 6, 4, w, -9, 43, -15, { topColor: b });
  if (!few) { k.box(.6, 10, .6, C.steel, 9.6, 43, -15); k.cyl(.6, 1.3, 4, C.terra, 11.4, 50.4, -15, { rz: HALF, seg: 7 }); }
  // heart sign, white on green
  k.box(13, 11, 1.6, 0x2f9a5f, 0, 26.6, 5.8, { bevel: .4 });
  k.box(4.6, 4.6, .8, C.white, 0, 29, 6.8, { rz: .785 });
  k.cyl(2.3, 2.3, .8, C.white, -1.65, 32.6, 6.8, { rx: HALF, seg: 12 }); k.cyl(2.3, 2.3, .8, C.white, 1.65, 32.6, 6.8, { rx: HALF, seg: 12 });
  // way in for ambulances
  k.box(20, 1.6, 13, b, 0, 10, 11.4, { topColor: C.white });
  if (!few) for (const z of [7.4, 15.4]) k.box(17, .3, 1.4, b, 0, 11.5, z);
  for (const x of [-8.6, 8.6]) k.box(1.4, 9, 1.4, w, x, 1, 16.6);
  k.box(10, 4.6, 5, C.white, 0, 1.8, 14, { bevel: .5 });
  if (!few) { k.box(10.2, 1.2, 5.2, 0x2f9a5f, 0, 3.4, 14); k.box(2, 1, 2, C.blue, 2, 6.4, 14); }
}]);

// ---- Ferris wheel -------------------------------------------------------------
registerItem('ferriswheel', { r: 37, h: 84, label: 'Ferris wheel' }, [k => {
  const cy = 49, R = 33, n = k.lite ? 10 : 24, m = 12, zs = [3.2, -3.2];
  const paints = [C.red, C.mustard, C.teal, C.blue, C.pink, 0x8a5bc4];
  k.cyl(35.6, 36.4, 1.6, C.sand, 0, 0, 0, { seg: k.lite ? 14 : 28 });
  k.cyl(31, 31, 1.8, C.stone, 0, 0, 0, { seg: k.lite ? 14 : 28 });
  k.box(40, 2.4, 15, C.navy, 0, 1.4, 0, { topColor: 0x8a5f3c });
  // rims and spokes
  for (const z of zs) {
    if (k.lite && z < 0) continue;
    const L = 2 * R * Math.tan(Math.PI / n) + .5;
    for (let i = 0; i < n; i++) {
      const t = i / n * Math.PI * 2;
      k.box(L, 1.8, i % 2 ? 1.4 : 1.6, i % 2 ? C.white : C.red, Math.sin(t) * R, cy + Math.cos(t) * R - .9, z, { rz: -t });
    }
    for (let i = 0; i < 6; i++) k.box(R * 2, .8, .8, C.white, 0, cy - .4, z, { rz: i * Math.PI / 6 });
    k.cyl(4.6, 4.6, 1.2, C.gold, 0, cy - .6, z * 1.25, { rx: HALF, seg: 12 });
    k.cyl(3, 3, 1.2, C.red, 0, cy - .6, z * 1.42, { rx: HALF, seg: 10 });
  }
  if (!k.lite) for (let i = 0; i < m; i++) { const t = i / m * Math.PI * 2; k.box(.9, .9, 6.4, C.white, Math.sin(t) * R, cy + Math.cos(t) * R - .45, 0); }
  k.cyl(1.8, 1.8, 20, C.navy, 0, cy - 10, 0, { rx: HALF, seg: 8 });
  // cabins hang straight down from the rim
  for (let i = 0; i < m; i++) {
    const t = i / m * Math.PI * 2, x = Math.sin(t) * R, y = cy + Math.cos(t) * R, c = paints[i % 6];
    k.box(6.2, 3.4, 5.4, c, x, y - 7, 0, { bevel: 0, taper: 1.06 });
    if (!k.lite) { k.box(5.6, 2.4, 4.8, C.navy, x, y - 3.8, 0); }
    k.box(6.8, 1.4, 6, c, x, y - 1.6, 0, { taper: .5, topColor: C.white });
  }
  // legs
  for (const z of [8.6, -8.6]) for (const s of [-1, 1]) {
    if (k.lite && z < 0) continue;
    bar(k, s * 17, 2, 0, cy + 1, z, 2.2, 2, C.navy);
  }
  if (!k.lite) for (const z of [8.6, -8.6]) k.box(20, 1.4, 1.4, C.navy, 0, 20, z);
  // ticket booths, lights and trees on the deck
  for (const [x, c] of [[-24, C.red], [24, C.teal]]) {
    k.box(7, 6, 6, C.cream, x, 1.6, 14); k.hip(7, 3.6, 6, c, x, 7.6, 14, { over: .9 });
    k.panes('s', { w: 5, h: 3.2, cols: 1, rows: 1, gap: .6, color: C.lit, lit: 1 }, x, 3.6, 17);
  }
  for (const [x, z] of [[-27, -12], [27, -12], [-13, -27], [13, -27], [0, -30]]) tree(k, x, 1.6, z, 2, z < -20 ? C.pink : C.leaf);
  k.box(14, .5, 9, C.red, 0, 1.6, 22); if (!k.lite) for (const x of [-7.4, 7.4]) for (const z of [18, 22, 26]) { k.cyl(.35, .35, 3, C.gold, x, 1.6, z, { seg: 5 }); }
}]);

// ---- City hall ----------------------------------------------------------------
registerItem('cityhall', { r: 42, h: 62, label: 'City hall' }, [k => {
  const w = 0xf3e7cb, trim = C.white, roof = 0x5f7f9c;
  k.box(74, .8, 38.6, C.stone, 0, 0, 0);
  k.box(70, 2, 32, trim, 0, .6, -3);
  k.box(68, 17, 24, w, 0, 2.6, -5);
  k.box(70, 1.8, 26, trim, 0, 19.4, -5);
  k.hip(68, 8, 24, roof, 0, 21.2, -5, { ridge: 48, over: .4 });
  if (!k.lite) for (let i = 1; i < 3; i++) for (const s of [-1, 1]) k.box(66 - i * 7, .6, .8, 0x7393b0, 0, 21 + i * 2.7, -5 + s * (12.6 - i * 4.2));
  for (const s of [-1, 1]) {                         // end pavilions with small domes
    const x = s * 28;
    k.box(15, 20, 29, w, x, 2.6, -5); k.box(16.4, 1.8, 30.4, trim, x, 22, -5, { topColor: roof });
    k.cyl(5, 5, 3, trim, x, 23.8, -5, { seg: 12 });
    k.lathe([[5.4, 0], [5, 2], [3.6, 4], [1.6, 5.2], [.5, 5.8]], C.copper, x, 26.8, -5, { seg: 12 }); k.ball(.9, C.gold, x, 32.2, -5);
    for (const y of [4.4, 12.4]) { k.panes('s', { w: 11, h: 6, cols: 2, rows: 1, gap: 2, color: C.glass, frame: C.white, lit: .4 }, x, y, 9.5); k.panes(s > 0 ? 'e' : 'w', { w: 24, h: 6, cols: 4, rows: 1, gap: 2.4, color: C.glass, lit: .3 }, x + s * 7.5, y, -5); }
    for (const y of [4.4, 12.4]) k.panes('s', { w: 9, h: 6, cols: 2, rows: 1, gap: 1.8, color: C.glass, frame: C.white, lit: .4 }, s * 15.8, y, 7);
  }
  k.panes('n', { w: 62, h: 14, cols: 9, rows: 2, gap: 2.6, color: C.glass, lit: .3 }, 0, 4.4, -19.5);
  // porch
  k.box(24, 2, 13, trim, 0, .8, 11);
  const cols = k.lite ? 4 : 6;
  for (let i = 0; i < cols; i++) {
    const x = -10 + 20 * i / (cols - 1);
    k.cyl(1.1, 1.3, 14, trim, x, 2.8, 14.8, { seg: 8 }); if (!k.lite) k.box(3, .9, 3, trim, x, 16.6, 14.8);
  }
  k.box(22, 14, 2, 0xcdb98c, 0, 2.6, 7.2); k.box(5, 9.6, 1, C.brick, 0, 2.8, 8.4);
  k.box(25, 2.4, 11, trim, 0, 17.2, 12); k.gable(11, 5.4, 25, roof, 0, 19.6, 12, { ry: HALF, endColor: w });
  k.cyl(1.6, 1.6, .6, C.gold, 0, 21.4, 17.7, { rx: HALF, seg: 10 });
  for (let i = 0; i < 4; i++) k.box(26 - i * .6, .7, 2, i % 2 ? C.stone : trim, 0, .4 + i * .6, 20.6 - i * 1.4);
  // clock tower
  k.box(15, 20, 15, w, 0, 20, -4); k.box(16.6, 1.6, 16.6, trim, 0, 39.4, -4);
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) if (!k.lite) { k.box(1.8, 11, 1.8, trim, a * 7, 28.6, -4 + b * 7); k.ball(1.3, C.gold, a * 7.2, 41, -4 + b * 7.2, { seg: 6 }); }
  clock(k, 0, 34, 3.6, 4); clock(k, 7.6, 34, -4, 4, 1); clock(k, -7.6, 34, -4, 4, -1);
  k.cyl(6.2, 6.6, 5, trim, 0, 41, -4, { seg: 14 });
  if (!k.lite) for (let i = 0; i < 8; i++) { const t = i / 8 * Math.PI * 2; k.box(1.6, 3.4, .5, C.navy, Math.sin(t) * 6.3, 41.8, -4 + Math.cos(t) * 6.3, { ry: t }); }
  k.lathe([[7.4, 0], [7.2, 2.4], [6, 5.2], [3.8, 7.6], [1.6, 8.8]], C.copper, 0, 46, -4, { seg: 16 });
  k.cyl(1.5, 1.6, 2.6, trim, 0, 54.6, -4, { seg: 8 }); k.cyl(.1, 1.9, 2.8, C.gold, 0, 57.2, -4, { seg: 8 }); k.ball(.8, C.gold, 0, 59.6, -4);
  for (const [x, c] of [[-22, C.red], [-16, C.mustard], [17, C.blue], [23, C.teal]]) flag(k, x, .8, 15.6, 15, c);
  for (const x of [-33, 33]) tree(k, x, .8, 14, 1.8); 
  for (const x of [-30, 30]) k.box(12, .6, 5, C.lawn, x * .92, .8, 14);
}]);

// ---- Museum: a glass pyramid between columned halls --------------------------------
registerItem('museum', { r: 44, h: 40, label: 'Museum' }, [k => {
  const w = 0xe9c98f, trim = 0xf7ead0, roof = 0xc98a52;
  k.box(78, .8, 42, C.stone, 0, 0, 0);
  k.box(76, 3, 36, trim, 0, .6, -2.4);
  k.box(72, 17, 28, w, 0, 3.6, -5, { topColor: roof }); k.box(74, 2.2, 30, trim, 0, 19.4, -5, { topColor: trim }); k.box(70, .5, 26, roof, 0, 21.2, -5);
  parapet(k, 74, 30, 21.6, trim, 0, -5, 1.4, 1.6);
  // glass pyramid
  k.box(27, 2.4, 24, trim, 0, 21.6, -5); k.hip(24, 15, 21, 0x58bfe0, 0, 24, -5);
  const flat = Math.hypot(12, 10.5), slope = Math.hypot(flat, 15);
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]])
    k.box(slope, 1, 1, C.white, a * 6, 31, -5 + b * 5.25, { rz: Math.atan2(15, flat), ry: Math.atan2(b * 10.5, -a * 12) });
  if (!k.lite) for (const f of [.33, .66]) { const y = 24 + 15 * f, x = 12 * (1 - f), z = 10.5 * (1 - f); k.box(2 * x, .6, .5, C.white, 0, y, -5 + z + .15); k.box(.5, .6, 2 * z, C.white, x + .15, y, -5); k.box(.5, .6, 2 * z, C.white, -x - .15, y, -5); }
  k.ball(1.1, C.gold, 0, 38.2, -5);
  // skylit halls
  for (const s of [-1, 1]) { k.box(17, 1.6, 15, trim, s * 25, 21.6, -5); k.gable(15, 4, 6, 0x8fd3ea, s * 25, 23.2, -9, {}); k.gable(15, 4, 6, 0x8fd3ea, s * 25, 23.2, -1.6, {}); }
  // colonnade and pediment
  const n = k.lite ? 6 : 10;
  k.box(67.4, 14, 1, 0x9c6a3f, 0, 3.6, 9.2);
  for (let i = 0; i < n; i++) k.cyl(1.4, 1.6, 14, trim, -31.5 + 63 * i / (n - 1), 3.6, 13.4, { seg: 8 });
  k.box(68, 2.8, 7.4, trim, 0, 17.4, 11.8, { topColor: roof });
  k.box(30, 1.6, 9, trim, 0, 20, 12); k.gable(9, 6.6, 30, roof, 0, 21.6, 12, { ry: HALF, endColor: trim });
  if (!k.lite) { k.cyl(1.9, 1.9, .5, C.teal, 0, 23.4, 16.7, { rx: HALF, seg: 12 }); k.box(6, 1.4, .5, C.teal, -6.2, 22.6, 16.6); k.box(6, 1.4, .5, C.teal, 6.2, 22.6, 16.6); }
  // cloth banners
  [[-24.5, C.red], [-10.5, C.teal], [10.5, C.plum], [24.5, C.blue]].forEach(([x, c]) => { k.box(4.6, 11, .5, c, x, 5.6, 15.1); if (!k.lite) k.box(2.4, 2.4, .4, C.lit, x, 10.4, 15.4, { rz: .785 }); });
  k.box(6, 10, .8, C.dark, 0, 3.6, 9.8);
  for (let i = 0; i < 4; i++) k.box(34 - i * .8, .8, 1.8, i % 2 ? C.stone : trim, 0, .6 + i * .82, 20 - i * 1.4);
  windows(k, 72, 28, 7, { h: 8, cols: 8, side: 4, rows: 1, gap: 3, color: C.navy, lit: .2, in: 6 }, 0, -5, ['e', 'w', 'n']);
  // a long-necked dinosaur on the lawn
  k.box(17, .7, 6, C.lawn, 26.5, .8, 18); k.box(17, .7, 6, C.lawn, -26.5, .8, 18);
  const g = 0x4f9d6a, dx = 26, dz = 18;
  k.ball(3, g, dx, 3.2, dz, { sx: 1.5, seg: 8 });
  for (const [a, b] of [[-2.2, 1], [2.2, 1], [-2.2, -1], [2.2, -1]]) if (!k.lite || b > 0) k.box(1.2, 4, 1.2, g, dx + a, 1.4, dz + b * 1.3);
  bar(k, dx - 3, 6.6, dx - 6.4, 13.4, dz, 1.5, 1.5, g); k.box(3, 1.6, 1.8, g, dx - 7, 13, dz); bar(k, dx + 3, 6, dx + 8, 3, dz, 1.2, 1.2, g);
  tree(k, -31, 1.4, 18, 1.4); tree(k, -21, 1.4, 18, 1.4, C.pink);
}]);

// ---- Stadium ----------------------------------------------------------------
registerItem('stadium', { r: 57, h: 36, label: 'Stadium' }, [k => {
  const n = k.lite ? 12 : 24, AX = 55.6, AZ = 45;
  const at = (i, f, g) => { const t = (i + .5) / n * Math.PI * 2; return [Math.sin(t) * AX * f, Math.cos(t) * AZ * (g || f)]; };
  /** One ring step of the bowl from size f0 (inside) to f1, h tall, colored by section. */
  const ring = (f0, f1, y, h, color, only) => {
    for (let i = 0; i < n; i++) {
      if (only && !only(i)) continue;
      const c = typeof color === 'function' ? color(i) : color;
      k.prism([at(i, f0), at(i + 1, f0), at(i + 1, f1), at(i, f1)], h, c, 0, y, 0);
    }
  };
  const wall = 0xe9dcc0, sec = k.lite ? 2 : 4;
  const seat = (a, b) => i => Math.floor(i / sec) % 2 ? a : b;
  // stands: each step out is higher
  if (k.lite) ring(.60, .76, 0, 8, seat(C.red, C.white));
  else { ring(.60, .69, 0, 6, seat(C.red, C.white)); ring(.69, .78, 0, 11, seat(C.white, C.red)); }
  ring(k.lite ? .76 : .78, .89, 0, 18, seat(C.blue, C.mustard));
  ring(.89, 1, 0, 24, wall);
  if (!k.lite) for (let i = 0; i < n; i++) {          // dark arches round the outside
// flat on their stretch of wall
    const p = at(i, 1), q = at(i + 1, 1), t = Math.atan2(p[1] - q[1], q[0] - p[0]);
    const x = (p[0] + q[0]) / 2, z = (p[1] + q[1]) / 2;
    k.box(7.4, 8, .9, C.dark, x, .6, z, { ry: t }); if (i % 2 === 0) k.box(9, 3, .9, C.blue, x, 14, z, { ry: t });
    if (i % 2) k.box(1.8, 24.6, 1.8, C.white, p[0], 0, p[1], { ry: t });
  }
  // a deep roof over the far side, only a narrow one in front, so the seats show
  const south = i => Math.cos((i + 1) / n * Math.PI * 2);
  ring(.80, 1.01, 27, 1.4, i => i % 2 ? C.white : 0xd5e4ea, i => south(i) < -.42);
  ring(.94, 1.01, 27, 1.4, i => i % 2 ? C.white : 0xd5e4ea, i => south(i) > .42);
  if (!k.lite) { ring(.79, .81, 26.4, 2.6, C.red, i => south(i) < -.42); ring(.93, .945, 26.4, 2.6, C.red, i => south(i) > .42); }
  // pitch
  const pts = []; for (let i = 0; i < n; i++) pts.push(at(i, .605)); k.prism(pts, .8, 0xc8694a, 0, 0, 0);
  const stripes = k.lite ? 3 : 9, L = 53, B = 33, sw = L / stripes;
  for (let i = 0; i < stripes; i++) k.box(sw, 1.1, B, i % 2 ? 0x5aa83e : 0x74c052, -L / 2 + sw * (i + .5), 0, 0);
  const line = (w, d, x, z) => k.box(w, .3, d, 0xffffff, x, 1, z);
  line(L - 3, .7, 0, B / 2 - 1.6); line(L - 3, .7, 0, -B / 2 + 1.6); line(.7, B - 3, L / 2 - 1.6, 0); line(.7, B - 3, -L / 2 + 1.6, 0); line(.7, B - 3, 0, 0);
  if (!k.lite) {
    for (let i = 0; i < 12; i++) { const t = i / 12 * Math.PI * 2; k.box(3, .3, .7, 0xffffff, Math.sin(t) * 5.4, 1, Math.cos(t) * 5.4, { ry: t }); }
    for (const s of [-1, 1]) { line(.7, 15, s * 18.4, 0); line(6.6, .7, s * 21.6, 7.4); line(6.6, .7, s * 21.6, -7.4); }
  }
  for (const s of [-1, 1]) { k.box(.8, 3.6, .8, C.white, s * 25, 1, 3.4); k.box(.8, 3.6, .8, C.white, s * 25, 1, -3.4); k.box(.8, .8, 7.6, C.white, s * 25, 4.2, 0); }
  // light masts and a big screen
  for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const x = a * AX * .68, z = b * AZ * .68, ry = Math.atan2(-x, -z);
    k.cyl(.8, 1.1, 31, C.steel, x, 0, z, { seg: 6 });
    k.box(9, 5, 1.2, C.dark, x, 30.6, z, { ry, rx: 0 }); k.box(8, 4, 1.4, 0xfff3c4, x + Math.sin(ry) * .3, 31.1, z + Math.cos(ry) * .3, { ry });
  }
  k.box(1.6, 9, 15, C.dark, -AX * .9, 23, 0); k.box(1.6, 7, 13, C.water, -AX * .9 + .4, 24, 0);
  // main gate, south
  k.box(18, 15, 4, C.red, 0, 0, AZ * .985, { bevel: .8 }); k.box(12, 8.6, 1, C.lit, 0, 0, AZ * .985 + 1.9); k.box(1, 8.6, 1.4, C.red, 0, 0, AZ * .985 + 2);
  for (const x of [-8, 8]) flag(k, x, 15, AZ * .96, 11, x < 0 ? C.mustard : C.blue);
}]);

})();
