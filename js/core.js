// Pure game-math core: constants, pure functions, and seeded RNG.
// Works as a classic script tag (globals) AND under Node.js via require().
// NO THREE, NO DOM, NO global state reads — all inputs are parameterized.

// ---- Constants ---------------------------------------------------------------
const SIZE_TIERS = [8, 9, 11, 12, 14, 16, 18, 21, 24, 28, 32, 37, 42, 48, 55, 63, 73, 84, 96, 110];
const GROW = 0.40;
const GROW_FALLOFF = 30;
const EAT_RATIO = 1.0;            // must be 1.0x an object's footprint to eat it
const MATCH_TIME = 150;
const PVP_RATIO = 1.75;           // this much bigger to swallow another hole
const PVP_GRACE = 15;             // grace period: no hole-vs-hole eating for first 15 seconds
const BOT_COUNT = 5;

// ---- Pure math helpers -------------------------------------------------------
const clamp = (v,a,b) => v<a?a:v>b?b:v;
const dist = (ax,az,bx,bz) => Math.hypot(ax-bx, az-bz);
const areaOf = r => Math.PI*r*r;

// ---- Level tiers -------------------------------------------------------------
function sizeLevel(r) {
  let lv = 1;
  for (let i = 1; i < SIZE_TIERS.length; i++)
    if (r >= SIZE_TIERS[i]) lv = i + 1;
  return lv;
}

// ---- Pure game formulas ------------------------------------------------------
/** Grow radius by absorbing addArea. Applied before cap in the caller. */
function growRadius(r, addArea) {
  addArea *= GROW * GROW_FALLOFF / (GROW_FALLOFF + r);
  addArea *= Math.max(0.25, 1 - r / 240);
  return Math.sqrt((areaOf(r) + addArea) / Math.PI);
}

/** Max hole radius for a given world size. */
function maxHoleRadiusFor(world) {
  if (!world) return 110;
  return Math.min(world * 0.25, SIZE_TIERS[SIZE_TIERS.length - 1]);
}

/** Physical radius target for stepped growth: tier value clamped by cap. */
function tierRadiusFor(trueR, cap) {
  const lv = sizeLevel(trueR);
  const tierTarget = SIZE_TIERS[lv - 1];
  return cap ? Math.min(tierTarget, cap) : tierTarget;
}

/** Ease current towards target; the result does not depend on the frame rate. */
function damp(current, target, rate, dt) {
  return target + (current - target) * Math.exp(-rate * dt);
}

/** Swell a hole radius towards its tier radius, landing exactly on it. */
function growStep(r, targetR, dt) {
  const next = damp(r, targetR, 14, dt);
  return Math.abs(targetR - next) <= 0.05 ? targetR : next;
}

/** Check if one hole can eat another. */
function canEatR(holeR, propR) { return holeR >= propR * EAT_RATIO; }

/** Reward gold for a match. */
function battleReward(eaten, playerR, rank) {
  if (eaten) return Math.max(3, Math.round(playerR/4));
  else return Math.max(5, Math.round(playerR/2)) +
    (rank === 1 ? 25 : rank === 2 ? 15 : rank === 3 ? 10 : 0);
}

/** Check-in date string: YYYY-M-D (not zero-padded). */
function checkinToday(dateObj) {
  return dateObj.getFullYear() + '-' + (dateObj.getMonth()+1) + '-' + dateObj.getDate();
}

// ---- Match rules -------------------------------------------------------------
/** Ids of the levels a normal match may pick. */
function playableLevelIds(levels) {
  return Object.keys(levels).filter(id => !levels[id].debugOnly);
}

/** Bot skill for a campaign level: ramps from level 1 to 15, then holds.
 *  Better bots choose and react better; none is ever faster than the player. */
function botSkill(level) {
  const t = clamp(((level || 1) - 1) / 14, 0, 1);
  const mix = (a, b) => a * (1 - t) + b * t;
  return {
    speedMul: mix(0.78, 0.79),       // never above the player's speed
    retargetMin: mix(2, 1.9),      // seconds before it plans again
    retargetMax: mix(3, 2.9),
    dawdle: mix(0.35, 0.3),          // chance that a plan is only a wander
    aim: 0.27 + 0.27 * t * (2 - t),   // 0: nearest bite; 1: biggest prizes and busy spots
    care: mix(50, 120),              // how early it runs from a hole that can swallow it
    hunt: mix(0, 0.3),               // chance to go for a hole in reach before eating on
    huntRatio: mix(2.4, 1.75),       // how much bigger before it chases a hole
  };
}

/** How much a bot wants an item of radius r at distance d. aim: see botSkill. */
function biteScore(r, d, holeR, aim) { return Math.pow(r, 2 * aim) / (d + holeR); }

/** Which of 8 directions (dx, dz) points in. */
function sectorOf(dx, dz) { return Math.floor((Math.atan2(dz, dx) / (Math.PI * 2) + 1) * 8) % 8; }

/** Whether (x, z) is at least `room` away from the rim of every hole. */
function clearOfHoles(holes, x, z, room) {
  for (let i = 0; i < holes.length; i++)
    if (dist(holes[i].x, holes[i].z, x, z) < holes[i].r + room) return false;
  return true;
}

/** Top three move up a level; a swallowed player never does. */
function advancesLevel(rank, eaten) { return !eaten && rank >= 1 && rank <= 3; }

/** Holes ordered biggest first by true size (not the stepped tier radius). */
function rankHoles(holes) { return [...holes].sort((a, b) => b.trueR - a.trueR); }

/** 0..1 towards the next size tier; 1 at the top tier. */
function sizeProgress(trueR) {
  const lv = sizeLevel(trueR);
  if (lv >= SIZE_TIERS.length) return 1;
  const from = SIZE_TIERS[lv - 1];
  return clamp((trueR - from) / (SIZE_TIERS[lv] - from), 0, 1);
}

// ---- Toppling ----------------------------------------------------------------
const TOPPLE_GAIN = 1000;         // divided by height: taller things go over slower
const TOPPLE_SEED = 0.12;         // an upright item still starts to go

/** Angular acceleration of an item going over an edge; overhang is 0..1. */
function toppleAccel(angle, overhang, height) {
  return TOPPLE_GAIN / height * (1 + overhang) * Math.sin(Math.max(angle, TOPPLE_SEED));
}

/** Move from (x, z) towards (tx, tz) by no more than max. Writes into out. */
function boundedStep(x, z, tx, tz, max, out) {
  const dx = tx - x, dz = tz - z, d = Math.hypot(dx, dz);
  const k = d > max ? max / d : 1;
  out.x = x + dx * k; out.z = z + dz * k;
  return out;
}

/** Turn a vector by rz about z, then by rx about x: the lean of a mesh with
 *  rotation order XZY, leaving out its yaw. Writes into out. */
function tiltVector(x, y, z, rx, rz, out) {
  const cz = Math.cos(rz), sz = Math.sin(rz), cx = Math.cos(rx), sx = Math.sin(rx);
  const y1 = x * sz + y * cz;
  out.x = x * cz - y * sz;
  out.y = y1 * cx - z * sx;
  out.z = y1 * sx + z * cx;
  return out;
}

// ---- Seeded RNG and rand/pick wiring -----------------------------------------
/** Mulberry32 seeded RNG: returns a () => [0,1) function. */
function mulberry32(seed) {
  return function() {
    seed |= 0; seed = seed + 0x6d2b79f5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

// Current RNG source (default Math.random for unchanged behavior)
let currentRandSource = Math.random;

/** Set the RNG source (e.g., mulberry32(seed)). */
function setRandSource(fn) { currentRandSource = fn; }

/** Random float in [a, b). */
function rand(a,b) { return a + currentRandSource()*(b-a); }

/** Pick random element from array. */
function pick(arr) { return arr[(currentRandSource()*arr.length)|0]; }

// ---- Spatial hash grid -------------------------------------------------------
/** Uniform spatial hash grid for broad-phase collision queries. */
function makeGrid(cellSize) {
  const grid = new Map();  // Map<string, array of objects>
  const _cellSize = cellSize;

  function getCellKey(x, z) {
    const cx = Math.floor(x / _cellSize);
    const cz = Math.floor(z / _cellSize);
    return `${cx}:${cz}`;
  }

  function insert(obj, x, z) {
    const key = getCellKey(x, z);
    if (!grid.has(key)) grid.set(key, []);
    grid.get(key).push(obj);
    obj._gridKey = key;
  }

  function remove(obj) {
    const key = obj._gridKey;
    if (!key) return;
    const cell = grid.get(key);
    if (cell) {
      const idx = cell.indexOf(obj);
      if (idx !== -1) cell.splice(idx, 1);
      if (cell.length === 0) grid.delete(key);
    }
    obj._gridKey = undefined;
  }

  function queryCircle(cx, cz, r, out) {
    if (!out) out = [];
    const cellMin = Math.floor((cx - r) / _cellSize);
    const cellMax = Math.floor((cx + r) / _cellSize);
    const cellMinZ = Math.floor((cz - r) / _cellSize);
    const cellMaxZ = Math.floor((cz + r) / _cellSize);
    const r2 = r * r;

    for (let gx = cellMin; gx <= cellMax; gx++) {
      for (let gz = cellMinZ; gz <= cellMaxZ; gz++) {
        const key = `${gx}:${gz}`;
        const cell = grid.get(key);
        if (!cell) continue;
        for (const obj of cell) {
          const dx = obj.x - cx, dz = obj.z - cz;
          if (dx * dx + dz * dz <= r2) out.push(obj);
        }
      }
    }
    return out;
  }

  function queryRect(minX, maxX, minZ, maxZ, out) {
    if (!out) out = [];
    const cellMinX = Math.floor(minX / _cellSize);
    const cellMaxX = Math.floor(maxX / _cellSize);
    const cellMinZ = Math.floor(minZ / _cellSize);
    const cellMaxZ = Math.floor(maxZ / _cellSize);

    for (let gx = cellMinX; gx <= cellMaxX; gx++) {
      for (let gz = cellMinZ; gz <= cellMaxZ; gz++) {
        const key = `${gx}:${gz}`;
        const cell = grid.get(key);
        if (!cell) continue;
        for (const obj of cell) {
          if (obj.x >= minX && obj.x <= maxX && obj.z >= minZ && obj.z <= maxZ) {
            out.push(obj);
          }
        }
      }
    }
    return out;
  }

  function clear() {
    grid.clear();
  }

  function cellCount() {
    return grid.size;
  }

  function totalObjects() {
    let count = 0;
    for (const cell of grid.values()) count += cell.length;
    return count;
  }

  return {
    insert, remove, queryCircle, queryRect, clear,
    cellCount, totalObjects, _grid: grid  // expose grid for testing
  };
}

// ---- Node.js export guard ---------------------------------------------------
if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    SIZE_TIERS, GROW, GROW_FALLOFF, EAT_RATIO, MATCH_TIME, PVP_RATIO, PVP_GRACE, BOT_COUNT,
    clamp, dist, areaOf, sizeLevel,
    growRadius, maxHoleRadiusFor, tierRadiusFor, damp, growStep, canEatR, battleReward, checkinToday,
    playableLevelIds, botSkill, biteScore, sectorOf, clearOfHoles, advancesLevel, rankHoles, sizeProgress,
    toppleAccel, boundedStep, tiltVector,
    mulberry32, setRandSource, currentRandSource, rand, pick,
    makeGrid
  };
}
