// The big landmarks of one map: island. See docs/superpowers/plans/2026-12-31-stage-5-four-maps.md.
// Each has its own outline from the game camera (above, from the south): the
// round double thatch of the beach bar, the white villa with its blue pool, the
// striped lighthouse, the ferry's orange funnel, the stepped hotel wing, the
// stone step temple, the broken wreck, the smoking volcano, the white liner,
// the grand resort and the old sailing ship. Fronts face +z, ships point +x and
// their water line is y = 0. Helpers come from js/items/island.js.
(function () {
'use strict';

const { rod, stick, side, palmlet, thatchRound, board, ringBuoy, lounger, sunshade, keg, boat } = globalThis.ISLAND_PARTS;
const PI = Math.PI, HALF = PI / 2;
const WHITE = 0xf6f1e4, CREAM = 0xf3e2b8, CORAL = 0xf0715a, RED = 0xd9432f, ORANGE = 0xf08a2c, YELLOW = 0xf4c542;
const PINK = 0xe0508a, TEAL = 0x22a7b8, BLUE = 0x2f7fd0, NAVY = 0x2b4a78, SKY = 0x58bde0, FOAM = 0xe4f7fb;
const WOOD = 0xa8693a, WOOD_L = 0xc98d52, WOOD_D = 0x74452a, BAMBOO = 0xc99a50, TERRA = 0xd0653c, TERRA_D = 0xa94a2a;
const SAND = 0xf0d08a, SAND_D = 0xd9b064, LEAF = 0x3f9a46, LEAF_L = 0x6fbf4a, LEAF_D = 0x2c7a3c, DARK = 0x33303a;
const STONE = 0xb5ad8f, STONE_D = 0x948c72, STONE_L = 0xcfc7a6, MOSS = 0x6c9a48, ROCK = 0x5a4a48, ROCK_L = 0x7d6862;
const POOL = 0x36c3e0, POOL_L = 0x9ae7f2, LAVA = 0xff6a1f, LAVA_Y = 0xffc232, PANE = 0x2f5878, GOLD = 0xe8ae3c;

// ---- Shared parts ----------------------------------------------------------------
/** Round pool with a pale rim. */
function pool(k, x, y, z, r, seg) {
  k.cyl(r, r, 0.7, WHITE, x, y, z, { seg, topColor: WHITE });
  k.cyl(r - 1, r - 1, 0.5, POOL, x, y + 0.35, z, { seg });
  if (!k.lite) k.cyl(r * 0.4, r * 0.4, 0.2, POOL_L, x - r * 0.2, y + 0.8, z - r * 0.15, { seg: 6 });
}
function bush(k, x, y, z, r, c) { k.ball(r, c || LEAF, x, y - r * 0.2, z, { seg: k.lite ? 4 : 5, sy: 0.8 }); }
function flag(k, x, y, z, h, color) {
  k.box(0.5, h, 0.5, WHITE, x, y, z);
  k.prism([[0, -0.3], [0, 0.3], [5, 0]], 2.6, color, x + 0.2, y + h - 2.8, z, null);
}
/** Window strips along the south and north of a block. */
function bands(k, w, h, d, x, y, z, floors, color) {
  for (let i = 0; i < floors; i++) {
    const at = y + (i + 0.35) * h / floors;
    k.box(w * 0.88, h / floors * 0.42, d + 0.4, color || PANE, x, at, z);
    if (!k.lite) k.box(w + 0.4, h / floors * 0.42, d * 0.8, color || PANE, x, at, z);
  }
}

// ---- The beach bar: two round thatches, a deck of parasols, giant boards ------------
registerItem('isbeachbar', { r: 22, h: 27, label: 'Beach bar' }, [k => {
  const L = k.lite;
  k.cyl(21.4, 21.8, 1.4, WOOD_L, 0, 0, 0, { seg: L ? 8 : 12, topColor: 0xe0ad6c });
  // the round bar and its back shelf
  k.cyl(8, 8, 4.4, BAMBOO, 0, 1.2, -3, { seg: L ? 6 : 12 }); k.cyl(9.2, 9.2, 0.8, WOOD, 0, 5.4, -3, { seg: L ? 6 : 12 });
  for (let i = 0; i < (L ? 3 : 6); i++) { const t = i / (L ? 3 : 6) * PI * 2 + 0.5; k.box(0.9, 9.4, 0.9, WOOD_D, Math.sin(t) * 8.4, 1.2, -3 + Math.cos(t) * 8.4); }
  thatchRound(k, 13.4, 7.4, 0, 10.6, -3, 2, L ? 6 : 10);
  k.cyl(4.6, 5, 2.4, BAMBOO, 0, 17.6, -3, { seg: L ? 5 : 8 });
  thatchRound(k, 7.4, 5.4, 0, 19.6, -3, L ? 2 : 2, L ? 5 : 10);
  flag(k, 0, 23.6, -3, 3.4, CORAL);
  // parasol tables round the front
  [[-14, 7, CORAL], [0, 15, YELLOW], [14, 7, TEAL]].forEach(([x, z, c]) => {
    if (!L) k.cyl(2.2, 2.2, 0.5, WHITE, x, 4, z, { seg: 7 });
    k.box(0.5, 9, 0.5, WHITE, x, 1.4, z);
    k.cyl(0, 5.4, 2.8, c, x, 9, z, { seg: L ? 5 : 8 });
    if (!L) { k.cyl(0, 2.4, 1.6, WHITE, x, 10.4, z, { seg: 6 }); for (const q of [-3, 3]) k.box(1.7, 2, 1.7, c, x + q, 1.4, z + 1); }
  });
  // two giant surfboards for a sign
  for (const s of [-1, 1]) board(k, s * 15.4, 1.2, -8, 1.1, bar => { bar(0.8, 0.6, 12.4, WHITE); }, { color: s < 0 ? PINK : BLUE, lean: 0.06 });
  if (L) return;
  for (let i = 0; i < 3; i++) { const x = -5 + i * 5; k.cyl(0.7, 0.5, 1.6, [ORANGE, PINK, LEAF_L, YELLOW, CORAL][i], x, 6.2, 5.6 - Math.abs(x) * 0.2, { seg: 5 }); }
  for (let i = 1; i < 6; i += 2) { const t = -1.2 + i * 0.4; k.box(0.9, 0.9, 0.9, [RED, YELLOW, TEAL, PINK][i % 4], Math.sin(t) * 13, 10, -3 + Math.cos(t) * 13); }
  k.cyl(1.5, 1.5, 3.4, WOOD_D, 18, 1.4, -3, { seg: 6 });
}]);

// ---- The villa: white walls, terracotta roofs, blue shutters and a pool -------------
registerItem('isvilla', { r: 24, h: 32, label: 'Villa' }, [0, 1].map(v => k => {
  const L = k.lite, trim = v ? TEAL : BLUE, roofC = v ? 0xc4553a : TERRA;
  k.box(33, 1.2, 30, STONE_L, 0, 0, -1.5, { topColor: 0xe2cfa4 });
  // two wings and a taller middle with a tower
  k.box(28, 11, 11, WHITE, 0, 1, -9);
  k.hip(28, 6, 11, roofC, 0, 12, -9, { over: 1.4, ridge: 18 });
  k.box(11, 20, 12, CREAM, v ? 8 : -8, 1, -8);
  k.hip(11, 7.4, 12, roofC, v ? 8 : -8, 21, -8, { over: 1.3, ridge: 2 });
  k.box(1.6, 4, 1.6, roofC, v ? 8 : -8, 27.4, -8, { taper: 0.3 });
  const tx = v ? 8 : -8;
  k.panes('s', { w: 7, h: 4, cols: 2, rows: 1, gap: 0.6, frame: trim, color: PANE, lit: 0.3 }, tx, 14, -1.9);
  k.panes('s', { w: 7, h: 4.4, cols: 2, rows: 1, gap: 0.6, frame: trim, color: PANE, lit: 0.3 }, tx, 5, -1.9);
  // arched veranda with its own little roof
  const ax = -tx * 0.65;
  k.box(15, 0.9, 5.4, roofC, ax, 9.4, -1.4, { rx: 0.22 });
  for (let i = 0; i < (L ? 3 : 5); i++) k.box(0.9, 8.2, 0.9, WHITE, ax - 7 + i * 14 / (L ? 2 : 4), 1.2, 0.8);
  k.panes('s', { w: 11, h: 5.6, cols: 3, rows: 1, gap: 1.2, color: PANE, lit: 0.35 }, ax, 2.4, -3.4);
  if (!L) {
    for (const x of [-4.4, 4.4]) k.box(1.4, 5.6, 0.5, trim, ax + x * 1.45, 2.4, -3.2);
    for (let i = 0; i < 4; i++) bush(k, tx - 5 + i * 3.2, 10.4 + (i % 2) * 1.2, -1.8, 1.5, i % 2 ? PINK : 0xc93f8f);   // bougainvillea
    k.box(13, 0.4, 3, trim, ax, 10.5, -5);
  }
  // the pool and the garden
  pool(k, v ? -6 : 6, 1.2, 9, 8.6, L ? 7 : 14);
  palmlet(k, v ? 11 : -13, 1.2, 10, 15, 6);
  if (L) return;
  bush(k, v ? 15 : -15, 1.2, 0, 3.4, LEAF_D);
  for (const [x, z, c] of [[v ? 6 : -6, 13, CORAL], [v ? 7.6 : -7.6, 8, YELLOW]]) { lounger(k, x, 1.2, z, c, 0.2); }
  sunshade(k, v ? 3.4 : -3.4, 1.2, 15, 3, trim);
  for (let i = 0; i < 3; i++) bush(k, -12 + i * 12, 1.2, -15.8, 2.2, i % 2 ? LEAF_L : LEAF);
}));

// ---- The lighthouse: red bands, a glass lantern and the keeper's cottage -------------
registerItem('islighthouse', { r: 20, h: 86, label: 'Lighthouse' }, [k => {
  const L = k.lite, seg = L ? 8 : 12;
  k.cyl(16, 19.4, 4.4, ROCK_L, 0, 0, 0, { seg: L ? 7 : 9, topColor: 0x93807a });
  k.cyl(12, 14, 2.6, STONE_L, 0, 4, 0, { seg });
  // white tower in five bands
  const y0 = 6.4, step = 11.4, rad = i => 10.4 - i * 0.95;
  for (let i = 0; i < 5; i++) k.cyl(rad(i + 1), rad(i), step, i % 2 ? WHITE : RED, 0, y0 + i * step, 0, { seg });
  const top = y0 + 5 * step;                     // 63.4
  k.cyl(8.8, 7, 2, STONE_L, 0, top, 0, { seg });
  k.cyl(8.8, 8.8, 0.5, DARK, 0, top + 2, 0, { seg });
  if (!L) {
    for (let i = 0; i < 8; i++) { const t = i / 8 * PI * 2; k.box(0.5, 2.8, 0.5, DARK, Math.sin(t) * 8.3, top + 2.4, Math.cos(t) * 8.3); }
    k.cyl(8.5, 8.5, 0.4, DARK, 0, top + 5.1, 0, { seg: 10 });
    for (const [y, i] of [[16, 0], [30, 1], [46, 2]]) k.box(2, 3.4, 1, i % 2 ? RED : PANE, 0, y, rad((y - y0) / step) - 0.2);
  }
  k.cyl(5.2, 5.2, 7.4, 0xffe27a, 0, top + 2.4, 0, { seg: L ? 6 : 10 });
  if (!L) for (let i = 0; i < 6; i++) { const t = i / 6 * PI * 2; k.box(0.45, 7.4, 0.45, DARK, Math.sin(t) * 5.25, top + 2.4, Math.cos(t) * 5.25); }
  k.cyl(0.4, 7, 7, RED, 0, top + 9.8, 0, { seg: L ? 7 : 12 });
  k.ball(1.5, GOLD, 0, top + 16.4, 0, { seg: L ? 4 : 6 });
  k.box(0.4, 3, 0.4, DARK, 0, top + 19, 0);
  // keeper's cottage and its things
  k.box(11, 7.4, 8, WHITE, 8.4, 4, 9.4);
  k.gable(11, 5, 8, BLUE, 8.4, 11.4, 9.4, { over: 0.8, endColor: WHITE });
  k.box(2.4, 4.6, 0.5, RED, 8.4, 4, 13.6);
  if (L) return;
  for (const s of [-1, 1]) k.box(2, 2, 0.5, PANE, 8.4 + s * 3.4, 6.6, 13.5);
  k.box(1.6, 4, 1.6, RED, 11.6, 13.4, 9.4);
  k.box(4, 8, 0.6, DARK, 0, 5.6, 13.2, { rx: -0.16 });
  for (let i = 0; i < 3; i++) k.box(4.6, 1, 1.4, STONE, 0, 4 - i * 0.9, 13.6 + i * 1.25);
  bush(k, -13, 4, 6, 3);
  ringBuoy(k, -6, 7.4, 12.4, 1.5, { rx: HALF, seg: 6 });
}]);

// ---- The ferry: two white decks, orange funnel, ramp at the bow ----------------------
registerItem('isferry', { r: 30, h: 34, label: 'Ferry' }, [k => {
  const L = k.lite;
  k.prism(boat(54, 18, 0.22, 0.9, L), 2, RED, -0.5, 0, 0);
  k.prism(boat(55, 19.4, 0.22, 0.92, L), 4.6, NAVY, -0.5, 1.9, 0);
  k.prism(boat(55.6, 20, 0.22, 0.92, L), 1, WHITE, -0.5, 6.4, 0);
  k.prism(boat(52, 18, 0.22, 0.9, L), 0.4, WOOD_L, -0.8, 7.4, 0);
  // passenger decks
  k.box(36, 6.4, 15, WHITE, -5, 7.6, 0);
  bands(k, 36, 6, 15, -5, 7.8, 0, 1);
  k.box(39, 0.8, 17, TEAL, -5, 14, 0);
  k.box(24, 5.4, 12.6, WHITE, -6, 14.6, 0);
  bands(k, 24, 5, 12.6, -6, 14.8, 0, 1);
  k.box(27, 0.8, 14, TEAL, -6, 20, 0);
  // bridge at the front of the top deck
  k.box(7, 4.6, 14, WHITE, 8, 14.6, 0);
  k.box(7.4, 1.8, 14.4, PANE, 8.2, 16.6, 0);
  // the funnel
  k.cyl(3.7, 4.2, 9, ORANGE, -10, 20.6, 0, { seg: L ? 7 : 12 });
  k.cyl(3.9, 3.95, 2, BLUE, -10, 24.2, 0, { seg: L ? 7 : 12 });
  k.cyl(3.75, 3.75, 1.6, DARK, -10, 29.4, 0, { seg: L ? 7 : 12 });
  // mast and flag, bow ramp
  k.box(0.7, 13, 0.7, WHITE, 5, 20.6, 0);
  k.box(4, 2.2, 0.3, RED, 7.2, 31.4, 0);
  k.box(8, 0.8, 12, STONE_D, 25, 8.4, 0, { rz: 0.22 });
  k.box(4, 0.4, 8, FOAM, -27, 0, 0);
  if (L) return;
  for (const s of [-1, 1]) {
    for (const x of [-16, -2]) { k.box(7, 2.4, 2.6, ORANGE, x, 15.2, s * 8.4, { bevel: 0.9 }); k.box(0.4, 3.4, 0.4, WHITE, x - 3.8, 14.6, s * 8.4); }
    for (let i = 0; i < 6; i++) k.box(1.5, 1.5, 0.4, WHITE, -22 + i * 8, 3.2, s * 9.7);
    k.box(44, 0.35, 0.35, WHITE, -5, 9.6, s * 9.4);
    ringBuoy(k, 14, 8, s * 8, 1.4, { seg: 6 });
  }
  for (const [x, c] of [[15, YELLOW], [19, CORAL]]) { k.box(4.6, 2.2, 3.6, c, x, 7.8, x === 15 ? -3 : 3, { bevel: 0.7 }); k.box(2.4, 1.5, 3.2, PANE, x - 0.4, 10, x === 15 ? -3 : 3, { bevel: 0.4 }); }
}]);

// ---- A hotel wing: stepped coral floors with white balconies and a roof pool ---------
registerItem('iswing', { r: 27, h: 54, label: 'Hotel wing' }, [[0xf49a7a, TEAL], [0xf6d58a, CORAL]].map(([wall, trim]) => k => {
  const L = k.lite;
  k.box(45, 2, 27, STONE_L, 0, 0, 0, { topColor: 0xe2cfa4 });
  // three stepped blocks: the left one tallest
  const blocks = [[-13, 16, 44], [1.5, 13, 36], [14.5, 13, 27]];
  for (const [x, w, h] of blocks) {
    const floors = L ? Math.round(h / 14) : Math.round(h / 8.8);
    k.box(w, h, 14, wall, x, 2, -3);
    k.box(w + 0.8, 1.6, 15, trim, x, 2 + h, -3);
    for (let i = 0; i < floors; i++) {
      const y = 2 + i * h / floors;
      k.box(w * 0.86, h / floors * 0.56, 0.5, PANE, x, y + h / floors * 0.22, 4.1);
      k.box(w * 0.98, 1.1, 2.4, WHITE, x, y + h / floors * 0.12, 5);
      if (!L) k.box(w * 0.98, 0.4, 0.35, WHITE, x, y + 3.4, 6);
    }
    if (!L) k.box(w + 0.5, h * 0.8, 4, PANE, x, 5, -3);
  }
  // rooftops
  k.hip(13, 6, 11, trim, -13, 47.6, -3, { ridge: 3 });
  if (!L) flag(k, -13, 52, -3, 2, CORAL);
  pool(k, 1.5, 39.4, -3, 5.4, L ? 6 : 10);
  if (!L) sunshade(k, 16, 30.4, -5, 3.6, YELLOW);
  // entrance canopy and palms
  k.box(12, 1, 6, trim, 1.5, 9.4, 8.4);
  for (const x of [-3.4, 6.4]) k.box(0.9, 7.6, 0.9, WHITE, x, 2, 10.6);
  palmlet(k, -18, 2, 10, 18, 6);
  if (L) return;
  bush(k, 18, 2, 9, 3.6, LEAF_D);
  k.box(6, 6, 0.5, PANE, 1.5, 2, 4.5);
  bush(k, -11, 2, 10, 2, PINK);
}));

// ---- The temple: mossy step pyramid with a shrine house on top ------------------------
registerItem('istemple', { r: 27, h: 46, label: 'Jungle temple' }, [k => {
  const L = k.lite;
  k.box(38, 1.6, 36, STONE_D, 0, 0, 0, { topColor: STONE });
  const tiers = [[33, 31, 1.5], [27, 25, 8], [21, 19, 14.5], [15, 13, 21]];
  tiers.forEach(([w, d, y], i) => {
    k.box(w, 6.5, d, i % 2 ? STONE_L : STONE, 0, y, -1, { taper: 0.93, topColor: i % 2 ? STONE : MOSS });
    if (!L) {
      k.box(w + 0.4, 1, d + 0.4, STONE_D, 0, y + 4.6, -1);
      for (const s of [-1, 1]) k.box(w * 0.22, 2.2, 0.5, STONE_D, s * w * 0.31, y + 1.6, -1 + d / 2 - 0.1);
    }
  });
  // the long stair up the front
  const n = L ? 5 : 10;
  for (let i = 0; i < n; i++) {
    const t = i / n;
    k.box(8.4, 26.4 / n + 0.2, 2.6, i % 2 ? STONE_L : 0xddd5b4, 0, 1.5 + t * 26, 17 - t * 11.4);
  }
  if (!L) for (const s of [-1, 1]) rod(k, [s * 5, 3, 17], [s * 5, 28.6, 5.6], 0.9, 0.9, STONE_D, { box: true });
  // shrine house: pillars, dark door, a carved frieze and a stepped crest
  k.box(12, 8.4, 9, STONE_L, 0, 27.5, -2);
  k.box(4, 6.4, 0.6, DARK, 0, 27.5, 2.6);
  for (const s of [-1, 1]) k.box(1.6, 7.6, 1.6, STONE, s * 4, 27.5, 2.8);
  k.box(14, 2, 11, STONE_D, 0, 35.9, -2);
  k.box(11, 2.6, 7, STONE, 0, 37.9, -2);
  k.box(7, 2.8, 4, STONE_L, 0, 40.5, -2);
  k.box(3, 2.4, 2, GOLD, 0, 43.4, -2, { taper: 0.5 });
  if (!L) for (let i = 0; i < 5; i++) k.box(1.4, 1.4, 0.4, i % 2 ? TEAL : TERRA, -4.4 + i * 2.2, 36.3, 3.6, { rz: PI / 4 });
  // braziers, vines and jungle crowding in
  for (const s of [-1, 1]) {
    k.cyl(1.5, 1, 3.4, STONE_D, s * 7.4, 1.5, 17, { seg: L ? 5 : 7 });
    k.cyl(0, 1.2, 3, LAVA_Y, s * 7.4, 4.9, 17, { seg: 5 });
    bush(k, s * 17.4, 1.5, 12, 4.6, LEAF_D);
  }
  palmlet(k, -18.6, 1.6, -8, 20, 6.4);
  if (L) return;
  bush(k, 18, 1.5, -8, 4.6, LEAF_D);
  bush(k, -13, 8, 10, 2.4, LEAF); bush(k, 11, 14.5, 7, 2.2, LEAF_L);
  for (const [x, y, z, h] of [[-10, 8, 11.8, 7], [7.6, 1.6, 14.6, 6], [12, 14, 8.6, 6.4], [-6.4, 21, 5.6, 5]]) { k.box(0.6, h, 0.4, LEAF_D, x, y, z); k.box(1.4, 1.2, 0.6, LEAF_L, x + 0.4, y + h * 0.5, z + 0.1); }
  bush(k, 16, 1.5, 2, 3.4); bush(k, -14, 1.5, -15.4, 3.6);
}]);

// ---- The wreck: a broken wooden ship heeled over on the reef -----------------------
registerItem('iswreck', { r: 28, h: 36, label: 'Shipwreck' }, [k => {
  const L = k.lite, DK = 0x5f3a26, MID = 0x86552f, LT = 0xa9743f;
  k.prism([[-24, -6], [-12, -16], [10, -15], [24, -4], [20, 11], [4, 17], [-18, 12]], 0.4, 0x4fc7c3, 0, 0, 0);
  k.prism([[-17, -3], [-6, -10], [12, -8], [16, 5], [2, 11], [-13, 7]], 0.3, SAND_D, 0, 0.3, 0);
  // stern half, heeled towards the camera, and the bow torn away at an angle
  const half = (x, z, ry, rx, rz, len, bow) => {
    const hull = (w, up, h, c) => k.prism(bow ? [[-len / 2, -w / 2], [len * 0.1, -w / 2], [len / 2, 0], [len * 0.1, w / 2], [-len / 2, w / 2]] : [[-len / 2, -w * 0.34], [len / 2, -w / 2], [len / 2, w / 2], [-len / 2, w * 0.34]], h, c, x, up + 1.9, z, { ry, rx, rz });
    hull(8, 0.4, 3, DK); hull(11.6, 3, 4.4, MID); hull(12.4, 7, 1, LT); hull(10, 7.8, 0.4, 0x6d4628);
  };
  half(-9, -2, 0.18, 0.2, 0.04, 21, false);
  half(12, 1, -0.32, -0.14, 0.24, 19, true);
  // stern cabin with its windows
  k.box(7, 7, 9, MID, -15.4, 7.4, -1, { ry: 0.18, rx: 0.2 });
  k.box(8.4, 1.2, 10.4, LT, -15.7, 14, 0.4, { ry: 0.18, rx: 0.2 });
  if (!L) for (let i = 0; i < 3; i++) k.box(1.5, 2.2, 0.5, LAVA_Y, -17.4 + i * 2.2, 10, 4.8 - i * 0.4, { ry: 0.18, rx: 0.2 });
  // ribs sticking out of the gap
  for (let i = 0; i < (L ? 2 : 4); i++) for (const s of L ? [1] : [-1, 1]) rod(k, [0.4 + i * 1.6, 1, s * 3], [0.4 + i * 1.6 - 0.5, 9.4 - i, s * 6.4], 0.6, 0.35, LT, { seg: 4 });
  // a leaning mast with a torn sail, and a broken stump
  rod(k, [-6, 7, -2], [-12.4, 33.6, 3], 0.95, 0.5, WOOD_D, { seg: L ? 4 : 6 });
  rod(k, [-16.8, 25, 1], [-3.4, 28.6, 2.4], 0.5, 0.5, WOOD_D, { seg: 4 });
  side(k, [[-15.6, 25], [-4.6, 27.8], [-5.4, 20], [-7.4, 22], [-9, 16.4], [-11, 21], [-13.4, 17], [-14.4, 20]], 0.5, CREAM, 2.4);
  rod(k, [9, 7, 0], [13, 19, -2], 0.8, 0.55, WOOD_D, { seg: L ? 4 : 5 });
  k.box(3.4, 2.4, 0.4, RED, -10.6, 33.4, 3, { rz: -0.2 });
  // treasure and flotsam
  k.box(4.6, 2.6, 3.2, WOOD, 4, 0.5, 10); k.box(4.9, 0.6, 3.4, GOLD, 4, 2.9, 10);
  k.box(3.2, 0.8, 2, LAVA_Y, 4, 3.4, 10, { taper: 0.5 });
  keg(k, -7, 0.2, 12.4, 0.75, WOOD_D);
  if (L) return;
  keg(k, 19, 0, 8, 0.6, WOOD_D);
  for (const [x, z, a] of [[-19, 8, 0.5], [13, 13, -0.7], [-2, -13, 0.2], [20, -10, 1]]) k.box(7, 0.6, 1.4, LT, x, 0.2, z, { ry: a });
  for (const [x, z, c] of [[-22, -2, CORAL], [18, -6, PINK], [-12, 14, ORANGE]]) for (const [a, h] of [[0, 4], [-1.4, 2.8], [1.4, 3]]) rod(k, [x, 0, z], [x + a, h, z], 0.6, 0.3, c, { seg: 4 });
  for (const s of [1]) for (let i = 0; i < 3; i++) k.box(1.4, 1.4, 0.5, DARK, -12 + i * 4, 4.4, -2 + s * 6.1, { ry: 0.18, rx: 0.2 });
}]);

// ---- The volcano: jungle skirt, dark cone, glowing crater and smoke --------------------
registerItem('isvolcano', { r: 58, h: 86, label: 'Volcano' }, [k => {
  const L = k.lite, seg = L ? 12 : 22;
  // [radius, height] of the cone, bottom to top
  const P = [[56, 0], [45, 8], [36, 18], [27, 31], [20, 43], [15, 54], [12.4, 62]];
  const COL = [0x4f9440, 0x3e8440, 0x6f7a46, 0x7a6256, 0x6a5350, 0x584544];
  for (let i = 0; i < P.length - 1; i++) k.cyl(P[i + 1][0], P[i][0], P[i + 1][1] - P[i][1], COL[i], 0, P[i][1], 0, { seg, topColor: COL[i] });
  // crater rim and the lava in it
  k.lathe([[12.4, 0], [13.6, 3], [11, 4], [9.6, 1.6]], ROCK, 0, 61.6, 0, { seg: L ? 8 : 16 });
  k.cyl(10.4, 10.4, 1, LAVA, 0, 62.6, 0, { seg: L ? 8 : 16 });
  k.cyl(5.4, 5.4, 0.6, LAVA_Y, 1.4, 63.4, 0.6, { seg: L ? 6 : 10 });
  // lava running down the slopes; a is the bearing from south
  const at = (i, a, out) => { const r = i ? P[i][0] + out : P[0][0] - 2.4; return [Math.sin(a) * r, i ? P[i][1] + 0.4 : 2.6, Math.cos(a) * r]; };
  const flow = (a, wig, from, w) => {
    for (let i = 6; i > from; i--) {
      const a0 = a + (i % 2 ? wig : -wig), a1 = a + (i % 2 ? -wig : wig);
      const p = at(i, i === 6 ? a : a0, 0.7), q = at(i - 1, a1, 0.7);
      rod(k, p, q, w * (0.5 + (6 - i) * 0.1), w * (0.5 + (7 - i) * 0.1), i % 2 ? LAVA : 0xff8a24, { box: true });
    }
  };
  flow(0.05, 0.09, 0, 2.6); flow(-0.85, 0.08, 2, 2); flow(1.05, 0.07, 1, 2.2);
  if (!L) flow(2.6, 0.06, 3, 2);
  // pools at the foot
  k.cyl(5.4, 6.4, 1.4, LAVA, Math.sin(0.1) * 52, 0, Math.cos(0.1) * 50, { seg: L ? 6 : 10, topColor: LAVA_Y });
  // smoke
  const puffs = [[2, 68, 0, 5.4, 0xcfc8c6], [6, 72.6, -1, 6, 0xbdb6b8], [1, 74, 2, 4.4, 0xe0dad6], [10, 75, 0, 5.6, 0xd4cecc]];
  for (const [x, y, z, r, c] of L ? puffs.slice(0, 3) : puffs) k.ball(r, c, x, y, z, { seg: L ? 5 : 8 });
  // jungle round the foot, boulders and palms
  for (let i = 0; i < (L ? 9 : 20); i++) {
    const t = i / (L ? 9 : 20) * PI * 2 + 0.34, r = 46.5 + (i % 3) * 2.4;
    k.ball(5 + (i % 3), i % 2 ? LEAF_D : LEAF, Math.sin(t) * r, 1.4, Math.cos(t) * r, { seg: L ? 4 : 6, sy: 0.8 });
  }
  for (let i = 0; i < (L ? 5 : 12); i++) { const t = i / (L ? 5 : 12) * PI * 2 + 0.7; k.ball(3.4 + (i % 2), i % 3 ? LEAF_L : LEAF_D, Math.sin(t) * 35, 17, Math.cos(t) * 35, { seg: L ? 4 : 5, sy: 0.7 }); }
  palmlet(k, -44, 0, 24, 20, 7);
  if (L) return;
  palmlet(k, 40, 0, 30, 17, 6.4); palmlet(k, 30, 0, 43, 12, 5); palmlet(k, -30, 0, 43, 13, 5); palmlet(k, -50, 0, -8, 15, 6);
  for (const [x, z, r] of [[-18, 53, 3], [21, 52, 3.6], [50, 14, 3]]) k.ball(r, ROCK_L, x, 0, z, { seg: 5, sy: 0.8 });
  for (const [a, i] of [[-0.35, 2], [0.5, 3], [-1.6, 2], [1.9, 3], [3.6, 2], [-2.6, 3]]) { const p = at(i, a, 0); k.ball(3.6, ROCK, p[0], p[1] - 3, p[2], { seg: 5, sy: 0.9 }); }
}]);

// ---- The liner: a long white ship, tier on tier, with two red funnels ------------------
registerItem('isliner', { r: 58, h: 62, label: 'Cruise liner' }, [k => {
  const L = k.lite;
  k.prism(boat(106, 23, 0.24, 0.82, L), 2.6, RED, -1, 0, 0);
  k.prism(boat(109, 26, 0.24, 0.84, L), 8, NAVY, -0.6, 2.4, 0);
  k.prism(boat(110.6, 27, 0.24, 0.84, L), 4.6, WHITE, -0.4, 10.2, 0);
  k.prism(boat(107, 25, 0.24, 0.82, L), 0.5, WOOD_L, -0.8, 14.8, 0);
  k.box(90, 1.4, 27.4, PANE, -8, 11.8, 0);
  // passenger decks, each shorter than the one below
  const decks = [[84, 23, -8, 15.2], [76, 21, -10, 21.2], [64, 19, -12, 27.2], [46, 17, -15, 33.2]];
  decks.forEach(([w, d, x, y], i) => {
    k.box(w, 5.2, d, WHITE, x, y, 0);
    bands(k, w, 5, d, x, y + 0.2, 0, 1);
    k.box(w + 3, 0.8, d + 1.6, i % 2 ? WHITE : 0xcfe6ee, x, y + 5.2, 0);
    if (!L) for (let j = 0; j < 9 - i; j++) k.box(0.8, 5.2, d + 0.8, WHITE, x - w * 0.4 + j * w * 0.8 / (8 - i), y, 0);
  });
  // the bridge, wide as the ship
  k.box(9, 5, 27, WHITE, 29, 27.2, 0, { taper: 0.9 });
  k.box(9.2, 1.8, 27.2, PANE, 29.4, 29.4, 0);
  // two funnels raked back
  for (const x of [-27, -7]) {
    k.cyl(4.4, 5, 14, RED, x, 39, 0, { seg: L ? 8 : 14, rz: 0.14 });
    k.cyl(4.75, 4.8, 2.6, WHITE, x - 0.6, 46, 0, { seg: L ? 8 : 14, rz: 0.14 });
    k.cyl(4.4, 4.5, 2.4, DARK, x - 1.5, 52.6, 0, { seg: L ? 8 : 14, rz: 0.14 });
  }
  // masts and flags
  k.box(1, 24, 1, WHITE, 24, 33, 0); k.box(0.5, 0.5, 12, WHITE, 24, 49, 0); flag(k, 24, 55, 0, 6, YELLOW);
  k.box(0.6, 9, 0.6, WHITE, 49, 14.8, 0); flag(k, -51, 15, 0, 9, RED);
  // top deck: pool, slide and sunshades
  k.box(14, 0.6, 12, WHITE, 11, 33.4, 0); k.box(12, 0.5, 10, POOL, 11, 33.9, 0);
  sunshade(k, 2, 33.4, 6, 3, CORAL); sunshade(k, 18, 33.4, -5, 3, TEAL);
  k.box(5, 0.6, 10, FOAM, -55, 0, 0); 
  if (L) return;
  sunshade(k, 22, 27.6, 7.4, 2.6, YELLOW); sunshade(k, 38, 15.2, 5, 2.6, PINK); sunshade(k, 38, 15.2, -5, 2.6, YELLOW);
  rod(k, [4, 39.5, -4], [13, 34.5, -2], 1.3, 1.3, YELLOW, { seg: 6 }); k.box(1.4, 6, 1.4, BLUE, 4, 33.8, -4);
  for (const s of [-1, 1]) {
    for (let i = 0; i < 5; i++) { k.box(8, 2.6, 2.8, ORANGE, -36 + i * 12.5, 17, s * 12.4, { bevel: 1 }); k.box(6.4, 0.5, 2.4, WHITE, -36 + i * 12.5, 19.6, s * 12.4); }
    for (let i = 0; i < 16; i++) k.cyl(0.85, 0.85, 0.4, 0xffe27a, -47 + i * 5.8, 6.4, s * 13.1, { rx: HALF, seg: 6 });
    k.box(26, 1, 0.4, WHITE, 35, 15.4, s * 10.6, { ry: s * 0.12 });
    k.box(9, 1, 3, FOAM, 47, 0, s * 9, { ry: s * 0.48, taper: 0.5 });
  }
}]);

// ---- The resort: a tall pink tower, two curved arms, and the lagoon pool ------------
registerItem('isresort', { r: 43, h: 72, label: 'Grand resort' }, [k => {
  const L = k.lite, WALL = 0xf28f7c, ROOF = 0x1f9e9a, ROOF_D = 0x17807e;
  k.cyl(42, 42.6, 1.8, STONE_L, 0, 0, 0, { seg: L ? 10 : 18, topColor: 0xe6d4a8 });
  // balconied block, turned to face the pool
  const block = (x, z, w, d, h, ry, floors) => {
    const c = Math.cos(ry), s = Math.sin(ry), at = (u, v) => [x + u * c + v * s, z - u * s + v * c];
    k.box(w, h, d, CREAM, x, 1.6, z, { ry });
    for (let i = 0; i < floors; i++) {
      const y = 1.6 + i * h / floors, [px, pz] = at(0, d / 2 + 0.2), [bx, bz] = at(0, d / 2 + 1);
      k.box(w * 0.86, h / floors * 0.5, 0.4, PANE, px, y + h / floors * 0.34, pz, { ry });
      k.box(w * 0.96, 1.2, 2, WALL, bx, y + h / floors * 0.12, bz, { ry });
    }
    k.box(w + 1, 1.2, d + 1, WHITE, x, 1.6 + h, z, { ry });
    k.hip(w, h * 0.2 + 2, d, ROOF, x, 2.8 + h, z, { ry, ridge: w * 0.6, over: 0.9 });
  };
  // arms stepping forward on both sides
  for (const s of [-1, 1]) {
    block(s * 20, -14, 15, 12, 31, -s * 0.22, L ? 3 : 5);
    block(s * 30.5, -2, 13, 11, 22, -s * 0.8, L ? 2 : 4);
  }
  // the middle tower in three tiers with a golden crown
  block(0, -19, 22, 15, 42, 0, L ? 4 : 7);
  k.box(13, 10, 10, WALL, 0, 47, -19);
  if (!L) bands(k, 13, 10, 10, 0, 47, -19, 2);
  k.box(14.4, 1.2, 11.4, WHITE, 0, 57, -19);
  k.hip(13, 8, 10, ROOF_D, 0, 58, -19, { over: 1.2, ridge: 2 });
  k.cyl(2.4, 2.4, 2.6, WHITE, 0, 64.8, -19, { seg: L ? 6 : 10 });
  k.cyl(0.2, 2.8, 3.4, GOLD, 0, 67.2, -19, { seg: L ? 6 : 10 });
  if (!L) flag(k, 0, 70.2, -19, 1.8, CORAL);
  // entrance
  k.box(13, 1.2, 7, ROOF, 0, 10.4, -8.4);
  for (const x of [-5.4, 5.4]) k.box(1.2, 9, 1.2, WHITE, x, 1.6, -5.8);
  // the pool, its island bar and the water slide
  pool(k, -6, 1.6, 11, 13, L ? 8 : 18);
  pool(k, 8, 1.7, 15, 10, L ? 7 : 14);
  k.cyl(3.4, 3.8, 1.8, SAND, -8, 1.8, 11, { seg: L ? 6 : 10 });
  thatchRound(k, 4.8, 3.6, -8, 5.6, 11, 2, L ? 5 : 8); k.box(0.7, 3, 0.7, WOOD_D, -8, 3, 11);
  // slide tower
  k.box(3.6, 16, 3.6, WHITE, 24, 1.6, 10);
  k.hip(5.4, 3.4, 5.4, CORAL, 24, 20.4, 10);
  k.box(0.6, 3, 0.6, WHITE, 24, 17.6, 10);
  const slide = [[23, 16.4, 11], [29, 13, 16], [24, 9.6, 22], [16, 6, 21], [12, 3, 17]];
  for (let i = 0; i < slide.length - 1; i++) rod(k, slide[i], slide[i + 1], 1.5, 1.5, i % 2 ? YELLOW : ORANGE, { seg: L ? 4 : 7 });
  palmlet(k, -28, 1.6, 20, 19, 7); palmlet(k, 31, 1.6, 19, 15, 5.4);
  if (L) return;
  palmlet(k, -36, 1.6, 10, 13, 4.6); palmlet(k, 13, 1.6, 33, 12, 4.6); palmlet(k, -14, 1.6, 33, 15, 5.4);
  for (const [x, z, c] of [[-24, 8, CORAL], [-19, 27, YELLOW], [-4, 30, TEAL], [3, 33, PINK], [35, 6, BLUE]]) { sunshade(k, x, 1.6, z, 3, c); lounger(k, x + 3, 1.6, z + 1, c, 0.4); }
  for (let i = 0; i < 6; i++) bush(k, -34 + i * 2.6, 1.6, -21 - i * 1.5, 2.2, i % 2 ? PINK : LEAF);
  for (let i = 0; i < 6; i++) bush(k, 34 - i * 2.6, 1.6, -21 - i * 1.5, 2.2, i % 2 ? LEAF_L : LEAF);
}]);

// ---- The old sailing ship: high stern castle and three masts of cream sails ------------
registerItem('isgalleon', { r: 40, h: 68, label: 'Sailing ship' }, [k => {
  const L = k.lite, DK = 0x6a3f26, MID = 0x955a2f, LT = 0xc28a4c, SAIL = 0xf7ecd0;
  k.prism(boat(60, 18, 0.34, 0.6, L), 3, DK, -2, 0, 0);
  k.prism(boat(64, 23, 0.34, 0.66, L), 5, MID, -2, 2.8, 0);
  k.prism(boat(65, 24, 0.34, 0.66, L), 1.2, GOLD, -2, 7.6, 0);
  k.prism(boat(64, 23, 0.34, 0.66, L), 2.2, DK, -2, 8.6, 0);
  k.prism(boat(61, 21, 0.34, 0.64, L), 0.4, LT, -2, 10.8, 0);
  // stern castle, two steps high, and the forecastle
  k.box(17, 7, 19, MID, -24, 10.8, 0); k.box(18, 1.2, 20, LT, -24, 17.6, 0);
  k.box(10, 5.4, 17, DK, -28, 18.6, 0); k.box(11, 1, 18, GOLD, -28, 23.8, 0);
  k.box(12, 4, 16, MID, 19, 10.8, 0); k.box(13, 1, 17, LT, 19, 14.6, 0);
  // stern windows lit, gun ports
  if (!L) for (const z of [-6, -2, 2, 6]) { k.box(0.5, 3, 2.4, LAVA_Y, -32.7, 13, z); k.box(0.5, 2.6, 2, LAVA_Y, -33.1, 19.6, z); }
  for (const s of [-1, 1]) {
    for (let i = 0; i < (L ? 3 : 6); i++) k.box(2.2, 2.2, 0.6, DARK, -20 + i * (L ? 14 : 7), 4.6, s * 11.5);
    if (!L) for (const x of [-28, -24, -20]) k.box(2, 2.4, 0.5, LAVA_Y, x, 13, s * 9.6);
  }
  // bowsprit and jib
  rod(k, [24, 12, 0], [39, 23, 0], 0.8, 0.4, WOOD_D, { seg: L ? 4 : 5 });
  side(k, [[17, 19], [37, 22], [16, 42]], 0.5, SAIL, 0);
  // three masts, yards braced so the sails show from the south
  const yaw = 0.62, c = Math.cos(yaw), s = Math.sin(yaw);
  const sail = (x, y, w, h) => {
    const T = { ry: yaw };
    k.box(0.9, 0.9, w + 2, WOOD_D, x, y + h, 0, T);
    // in three strips that belly forward
    for (const [q, out] of [[-1, 0], [0, 1.3], [1, 0]]) {
      const px = x + s * q * w / 3 + c * (out + 0.5), pz = c * q * w / 3 - s * (out + 0.5);
      k.box(0.8, h, w / 3 + 0.3, q ? SAIL : 0xfff7e0, px, y, pz, { ry: yaw + q * 0.16 });
    }
    if (!L) k.box(0.95, 1.4, w * 0.34, RED, x + c * 1.9, y + h * 0.42, -s * 1.9, T);
  };
  for (const [x, h, sails] of [[15, 54, [[19, 19, 12], [35, 14, 10]]], [-3, 62, [[17, 23, 15], [36, 18, 12], [51, 12, 7.4]]], [-21, 48, [[28, 15, 10], [40, 10, 6]]]]) {
    k.cyl(0.6, 1.1, h - 10, WOOD_D, x, 10.8, 0, { seg: L ? 4 : 6 });
    for (const [y, w, sh] of sails) sail(x, y, w, sh);
    if (!L) k.cyl(2.2, 1.7, 2, LT, x, h - 5, 0, { seg: 6 });
    k.box(6, 2.4, 0.3, RED, x - 3.2, h + 2, 0); k.box(0.35, 3.4, 0.35, WOOD_D, x, h + 0.8, 0);
  }
  // wake
  k.box(5, 0.5, 9, FOAM, -36, 0, 0);
  if (L) return;
  for (const q of [-1, 1]) {
    k.box(9, 0.8, 2.6, FOAM, 25, 0, q * 8.6, { ry: q * 0.5, taper: 0.5 });
    k.box(40, 0.6, 0.6, LT, -1, 13, q * 11, null);
    for (const x of [15, -3, -21]) rod(k, [x, 36, 0], [x - 4, 11.6, q * 10.4], 0.18, 0.18, WOOD_D, { box: true });
    ringBuoy(k, 6, 11, q * 8, 1.4);
  }
  keg(k, 5, 10.8, 5, 0.55, DK); keg(k, -12, 10.8, -5, 0.55, DK);
}]);

})();
