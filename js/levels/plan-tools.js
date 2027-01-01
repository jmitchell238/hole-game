// Tools for rolling a map as plain data (no THREE, no DOM; runs in Node too).
// Each js/levels/<map>-plan.js makes a plan P, lays its loops, builds its zones
// and returns P.finish(). Everything goes through P.place(), which refuses a spot
// that is taken, in a lane, kept out or not allowed, so a zone can suggest more
// than fits. All scripts share one global scope: wrap a plan file in a function
// as city-plan.js does, and let out only names that start with the map's own.
//
// Axes: x east, z south. People and buildings look along +z, `vehicles` (cars,
// animals, boats, trains) along +x. Fronts are angles: const { N, E, S, W } = FACE. squarePts(x, z, h): corners for a loop.
//
// P = makePlan(rng, { world, sizes, halfWidth, trunk, vehicles })
//   sizes: { name: [radius, height] }; halfWidth: { name: half the width of a long thin thing, long side along its x }
//   trunk: { name: radius } for trees people walk under; vehicles: Set of names that look along +x
// P.rng(), P.pick(list), P.jit(a), P.shuffle(list)   random number, one of a list, -a to a, mixed in place
// P.place(name, x, z, rot, extra)   put an item down; true if its spot was free
// P.free(name, x, z, rot)           the same question without putting it down
// P.look(name, f)                   the rot that makes it look towards angle f, whichever way it is drawn
// P.addLoop(pts, radius, w)         a closed path, corners rounded, w kept clear to either side; returns its index. Before items!
// P.loopLength(i)                   how long loop i is
// P.keepOut(x, z, r)                a round spot where nothing is placed (spawns, doors, water). Before items!
// P.allow = (name, x, z, r, strip) => bool   the map's own rule, e.g. "only boats on water"; strip: see footprint()
// P.mover({ name, loop, s, speed, walk, headX })   something on a loop, see js/traffic.js; animals that walk get headX by themselves
// P.scan(x, z, half, gap)           loose grid of candidate spots [x, z, rot] in a square, in random order
// P.topUp(names, spots, enough, inside, maxR)   place small things until `enough` things up to maxR (8) are inside(x, z); returns how many are.
//                                   spots: a list of [x, z, rot], or a square { x, z, half } to scan; null = the whole map
// P.fairStarts(spawns, names, { need, radius, spots })   keep every spawn clear and topUp round it; returns the fewest found at one
// P.fillCells(names, { need, skip, spots })   topUp every cell of an 8x8 grid; skip(x, z) gets a cell's middle; returns the fewest in a cell
// P.ground.push(p => ...)           paint, js/paint.js; later covers earlier
// P.finish({ playerSpawn, botSpawns, zones })   the plan; zones are noted by P.zone() unless given
//
// b = P.zone(name, x, z, { ry, flip, half })   a builder in the zone's own coordinates: middle at 0,0, turned by ry (any
//                                   angle, as mesh.rotation.y), flip -1 = mirrored; half: how far out put() may reach, null = no limit
// b.rng, b.pick, b.jit, b.shuffle, b.look   as above; b.at(x, z) = [x, z] on the map
// b.put(name, x, z, f, extra)       an item turned by f: 0 looks south (`vehicles`: east); extra: v = variant, t = paint number
// b.stack(x, z, f, floors, { names: [lowest, middle, top], step })   a tower of floors, `step` apart
// b.each(name, [[x, z, f], ...], f, extra)   the same thing at several spots
// b.row(name, [x, z], [x, z], gap, f)   evenly spaced, at least gap apart; without f the long side follows the line (fences, rails)
// b.ringOf(names, x, z, r, n, facing, extra)   n things on a circle; facing 0 looks at its middle, N outwards
// b.scatter(names, x, z, r, n)      a natural, evenly spread bunch in a circle (woods, rocks, a herd); row, ringOf and scatter return how many fitted
// b.group(x, z, names)              people standing together, facing each other
// b.flock(x, z, n, name)            birds or animals in a loose bunch
// b.pile(name, x, z, cols, rows, gap)   loose stuff in rows
// b.loop(pts, radius, w), b.keepOut(x, z, r)   as P.addLoop and P.keepOut, in zone coordinates
// b.ringWalk(x, z, r, n, names, speed)   n things strolling round a circle
// b.rect(x, z, w, d, color, ry), b.round(x, z, w, d, radius, color, ry), b.disc(x, z, r, color), b.poly(pts, color),
// b.ring(x, z, r0, r1, color, { from, to }), b.line(pts, width, color, { dash, closed })   paint, as in js/paint.js
// b.ringArc(x, z, r, width, f, color)   half a circle, bulging towards f
// b.tiles(x, z, w, d, size, color1, color2)   paving in squares of two tones
// b.stripes(x, z, w, d, size, color1, color2, along)   mown lawn or a ploughed field; along: the stripes follow each other along x

const FACE = { N: Math.PI, E: Math.PI / 2, S: 0, W: -Math.PI / 2 };   // which way a front looks

/** The strip an item stands on: { x, z, dx, dz, half, w }, half along (dx, dz), w to either side. */
function footprint(sizes, halfWidth, name, x, z, rot, out) {
  const r = sizes[name][0], w = halfWidth[name] || r, o = out || {};
  o.x = x; o.z = z; o.w = w; o.half = r - w;
  o.dx = Math.cos(rot || 0); o.dz = -Math.sin(rot || 0);
  return o;
}

/** Shortest distance between two strips' centre lines. */
function footprintDistance(a, b) {
  const ends = f => [f.x - f.dx * f.half, f.z - f.dz * f.half, f.x + f.dx * f.half, f.z + f.dz * f.half];
  if (!a.half && !b.half) return Math.hypot(a.x - b.x, a.z - b.z);
  const p = ends(a), q = ends(b);
  const toSeg = (x, z, s) => {
    const ux = s[2] - s[0], uz = s[3] - s[1], l = ux * ux + uz * uz;
    const t = l ? Math.max(0, Math.min(1, ((x - s[0]) * ux + (z - s[1]) * uz) / l)) : 0;
    return Math.hypot(x - s[0] - ux * t, z - s[1] - uz * t);
  };
  const side = (s, x, z) => (s[2] - s[0]) * (z - s[1]) - (s[3] - s[1]) * (x - s[0]);
  if (a.half && b.half && side(p, q[0], q[1]) * side(p, q[2], q[3]) < 0 && side(q, p[0], p[1]) * side(q, p[2], p[3]) < 0) return 0;
  return Math.min(toSeg(p[0], p[1], q), toSeg(p[2], p[3], q), toSeg(q[0], q[1], p), toSeg(q[2], q[3], p));
}

/** Points along a loop with rounded corners, about `gap` apart. */
function sampleLoop(loop, gap) {
  const l = makeLoop(loop.pts, loop.radius), out = [], n = Math.ceil(l.length / gap), pose = {};
  for (let i = 0; i < n; i++) { loopPose(l, l.length * i / n, pose); out.push([pose.x, pose.z]); }
  return out;
}

/** Corners of a square, clockwise from above; with a radius of h its loop is a circle. */
function squarePts(x, z, h) { return [[x - h, z - h], [x + h, z - h], [x + h, z + h], [x - h, z + h]]; }

function makePlan(rng, opts) {
  const { world, sizes } = opts, halfWidth = opts.halfWidth || {}, trunks = opts.trunk || {}, vehicles = opts.vehicles || new Set();
  const items = [], loops = [], movers = [], ground = [], zones = [], kept = [], cells = new Map(), lanes = new Map();
  const biggest = Math.max(...Object.values(sizes).map(s => s[0]));
  let laneReach = 8;                             // no lane is wider to one side than this

  const pick = l => l[rng() * l.length | 0];
  const jit = a => (rng() - 0.5) * 2 * a;
  const shuffle = l => { for (let i = l.length - 1; i > 0; i--) { const j = rng() * (i + 1) | 0; [l[i], l[j]] = [l[j], l[i]]; } return l; };
  const oneOf = names => typeof names === 'string' ? names : pick(names);
  const look = (name, f) => vehicles.has(name) ? f - Math.PI / 2 : f;
  const radius = name => { if (!sizes[name]) throw new Error('not in the size list: ' + name); return sizes[name][0]; };

  // Items and lanes are filed by place, so that only neighbours are compared
  const CELL = 60;
  const near = (map, x, z, reach, test) => {
    for (let i = Math.floor((x - reach) / CELL); i <= Math.floor((x + reach) / CELL); i++)
      for (let j = Math.floor((z - reach) / CELL); j <= Math.floor((z + reach) / CELL); j++) {
        const l = map.get(i * 1000 + j);
        if (l) for (const q of l) if (test(q)) return true;
      }
    return false;
  };
  const file = (map, x, z, v) => {
    const k = Math.floor(x / CELL) * 1000 + Math.floor(z / CELL);
    if (!map.has(k)) map.set(k, []);
    map.get(k).push(v);
  };

  /** The item's strip if it may stand there, else null. */
  function fit(name, x, z, rot) {
    const r = radius(name), f = footprint(sizes, halfWidth, name, x, z, rot);
    if (Math.abs(x) + Math.abs(f.dx) * f.half + f.w > world || Math.abs(z) + Math.abs(f.dz) * f.half + f.w > world) return null;
    if (near(cells, x, z, r + biggest + 0.5, q => footprintDistance(f, q) < f.w + q.w + 0.5)) return null;
    const trunk = trunks[name], s = trunk ? { x, z, dx: 1, dz: 0, half: 0, w: trunk } : f;
    if (near(lanes, x, z, r + laneReach, q => footprintDistance(s, q) < s.w + q.w)) return null;
    for (const q of kept) if (footprintDistance(f, q) < f.w + q.w) return null;
    if (P.allow && !P.allow(name, x, z, r, f)) return null;
    return f;
  }

  const free = (name, x, z, rot) => !!fit(name, x, z, rot);
  function place(name, x, z, rot, extra) {
    rot = rot || 0;
    const f = fit(name, x, z, rot);
    if (!f) return false;
    file(cells, x, z, f);
    items.push(Object.assign({ name, x, z, rot }, extra));
    return true;
  }
  function addLoop(pts, r, w) {
    const i = loops.push({ pts, radius: r }) - 1;
    laneReach = Math.max(laneReach, w);
    for (const [x, z] of sampleLoop(loops[i], 5)) file(lanes, x, z, { x, z, dx: 1, dz: 0, half: 0, w });
    return i;
  }
  const loopLength = i => makeLoop(loops[i].pts, loops[i].radius).length;
  function keepOut(x, z, r) { kept.push({ x, z, dx: 1, dz: 0, half: 0, w: r }); }
  function mover(m) {
    radius(m.name);
    if (m.walk && m.headX === undefined && vehicles.has(m.name)) m.headX = true;
    movers.push(m);
  }

  // ---- Filling up where food is thin ----
  function scan(x, z, half, gap) {
    const l = [], n = Math.max(1, Math.round(2 * half / gap)), s = 2 * half / n;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++)
      l.push([x - half + (i + 0.5) * s + jit(s * 0.35), z - half + (j + 0.5) * s + jit(s * 0.35), rng() * 6.28]);
    return shuffle(l);
  }
  function topUp(names, spots, enough, inside, maxR) {
    const most = maxR || 8;
    let n = items.filter(o => !o.y && sizes[o.name][0] <= most && inside(o.x, o.z)).length;
    const run = list => {
      for (const [x, z, rot] of list) {
        if (n >= enough) return;
        if (inside(x, z) && place(oneOf(names), x, z, rot)) n++;
      }
    };
    if (Array.isArray(spots)) run(spots);
    else {                                       // wide apart first, closer only where that is not enough
      const q = spots || { x: 0, z: 0, half: world };
      for (const gap of [20, 10, 5]) if (n < enough) run(scan(q.x, q.z, q.half, gap));
    }
    return n;
  }
  function fairStarts(spawns, names, o) {
    const need = o && o.need || 26, r = o && o.radius || 122;
    for (const [x, z] of spawns) keepOut(x, z, 12);
    return Math.min(...spawns.map(([x, z]) =>
      topUp(names, o && o.spots || { x, z, half: r }, need, (a, b) => Math.hypot(a - x, b - z) < r)));
  }
  function fillCells(names, o) {
    const need = o && o.need || 9, skip = o && o.skip, s = world / 4;
    let least = Infinity;
    for (let i = 0; i < 64; i++) {
      const x = -world + (i % 8) * s, z = -world + (i / 8 | 0) * s, mx = x + s / 2, mz = z + s / 2;
      if (skip && skip(mx, mz)) continue;
      least = Math.min(least, topUp(names, o && o.spots || { x: mx, z: mz, half: s / 2 }, need, (a, b) => a > x && a < x + s && b > z && b < z + s));
    }
    return least;
  }

  // ---- A zone ----
  function zone(name, zx, zz, o) {
    const ry = o && o.ry || 0, flip = o && o.flip < 0 ? -1 : 1, half = o && o.half || null;
    const snap = v => Math.abs(v - Math.round(v)) < 1e-9 ? Math.round(v) : v;            // quarter turns come out exact
    const c = snap(Math.cos(ry)), s = snap(Math.sin(ry)), turn = { ry };
    const at = (x, z) => { x *= flip; return [zx + x * c + z * s, zz - x * s + z * c]; };
    const rotOf = (name, f) => (flip < 0 ? (vehicles.has(name) ? Math.PI - f : -f) : f) + ry;
    const turned = a => a ? { ry: ry + flip * a } : turn;
    const reaches = (name, x, z) => !half || Math.max(Math.abs(x), Math.abs(z)) + (halfWidth[name] || radius(name)) <= half;
    zones.push({ zone: name, x: zx, z: zz, ry, flip });

    const b = {
      name, rng, pick, jit, shuffle, look, at,
      put(name, x, z, f, extra) {
        if (!reaches(name, x, z)) return false;
        const [wx, wz] = at(x, z);
        return place(name, wx, wz, rotOf(name, f || 0), extra);
      },
      stack(x, z, f, floors, o) {
        const [low, mid, top] = o && o.names || ['towerlobby', 'towerfloor', 'towertop'], step = o && o.step || 14;
        const id = 'tower' + items.length, [wx, wz] = at(x, z), rot = rotOf(low, f || 0), v = rng() * 8 | 0;
        if (!reaches(low, x, z) || !place(low, wx, wz, rot, { y: 0, stackId: id, v, t: v })) return false;
        for (let i = 1; i < floors; i++) items.push({ name: i === floors - 1 ? top : mid, x: wx, z: wz, rot, y: i * step, stackId: id, v, t: v });
        return true;
      },

      each(name, spots, f, extra) { for (const [x, z, g] of spots) b.put(name, x, z, g !== undefined ? g : f || 0, extra); },
      row(name, from, to, gap, f) {
        const dx = to[0] - from[0], dz = to[1] - from[1], n = Math.max(1, Math.floor(Math.hypot(dx, dz) / (gap || 2 * radius(name) + 1) + 1e-6));
        const along = f !== undefined ? f : Math.atan2(-dz, dx);
        let put = 0;
        for (let i = 0; i < n; i++) put += b.put(name, from[0] + dx * (i + 0.5) / n, from[1] + dz * (i + 0.5) / n, along);
        return put;
      },
      ringOf(names, x, z, r, n, facing, extra) {
        let put = 0;
        for (let i = 0; i < n; i++) {
          const t = (i + 0.5) / n * Math.PI * 2, name = oneOf(names);
          put += b.put(name, x + Math.sin(t) * r, z + Math.cos(t) * r, look(name, t + Math.PI + (facing || 0)), extra);
        }
        return put;
      },
      scatter(names, x, z, r, n) {
        const done = [];
        for (let i = 0; i < n; i++) {            // of some random spots, the free one furthest from the others
          const name = oneOf(names), tries = [];
          for (let j = 0; j < 16; j++) {
            const t = rng() * 6.28, d = Math.sqrt(rng()) * r, px = x + Math.cos(t) * d, pz = z + Math.sin(t) * d;
            tries.push([Math.min(r, ...done.map(q => Math.hypot(q[0] - px, q[1] - pz))), px, pz]);
          }
          tries.sort((p, q) => q[0] - p[0]);
          const f = rng() * 6.28, spot = tries.find(q => b.put(name, q[1], q[2], f));
          if (spot) done.push([spot[1], spot[2]]);
        }
        return done.length;
      },
      group(x, z, names) {
        const n = names.length, room = n > 1 ? (Math.max(...names.map(radius)) + 0.3) / Math.sin(Math.PI / n) : 0;
        const r = Math.max(n < 3 ? 3.4 : 4.6, room), t0 = rng() * 6.28;
        names.forEach((name, i) => {
          const t = t0 + i / n * Math.PI * 2, px = Math.sin(t) * r, pz = Math.cos(t) * r;
          b.put(name, x + px, z + pz, look(name, Math.atan2(-px, -pz)));
        });
      },
      flock(x, z, n, name) {
        name = name || 'pigeon';
        const gap = Math.max(3.2, radius(name) * 1.35 + 0.3);
        for (let i = 0; i < n; i++) {
          const t = i * 2.4 + rng() * 0.3, r = gap * Math.sqrt(i + 0.35);
          b.put(name, x + Math.cos(t) * r, z + Math.sin(t) * r, rng() * 6.28);
        }
      },
      pile(name, x, z, cols, rows, gap) {
        gap = gap || 2 * radius(name) + 0.8;
        for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++)
          if (rng() < 0.9) b.put(name, x + (i - (cols - 1) / 2) * gap, z + (j - (rows - 1) / 2) * gap, jit(0.3));
      },

      loop: (pts, r, w) => addLoop(pts.map(q => at(q[0], q[1])), r, w),
      keepOut(x, z, r) { const [wx, wz] = at(x, z); keepOut(wx, wz, r); },
      ringWalk(x, z, r, n, names, speed) {
        names = names || ['walker', 'walker', 'walker', 'kid'];
        const [wx, wz] = at(x, z), len = 2 * Math.PI * r, w = Math.max(...names.map(q => halfWidth[q] || radius(q)));
        const i = addLoop(squarePts(wx, wz, r), r, w - 0.4);
        for (let j = 0; j < n; j++) mover({ name: names[j % names.length], loop: i, s: (j + rng() * 0.6) * len / n, speed: speed || 7, walk: true });
      },

      rect(x, z, w, d, col, a) { const [px, pz] = at(x, z), o = turned(a); ground.push(p => p.rect(px, pz, w, d, col, o)); },
      round(x, z, w, d, r, col, a) { const [px, pz] = at(x, z), o = turned(a); ground.push(p => p.round(px, pz, w, d, r, col, o)); },
      disc(x, z, r, col) { const [px, pz] = at(x, z); ground.push(p => p.disc(px, pz, r, col)); },
      poly(pts, col) { const l = pts.map(q => at(q[0], q[1])); ground.push(p => p.poly(l, col)); },
      ring(x, z, r0, r1, col, o) {
        const [px, pz] = at(x, z);
        let arc;
        if (o) {                                 // its angles run from +x towards +z
          const from = o.from || 0, to = o.to !== undefined ? o.to : from + Math.PI * 2;
          arc = flip < 0 ? { from: Math.PI - to - ry, to: Math.PI - from - ry } : { from: from - ry, to: to - ry };
        }
        ground.push(p => p.ring(px, pz, r0, r1, col, arc));
      },
      line(pts, w, col, o) { const l = pts.map(q => at(q[0], q[1])); ground.push(p => p.line(l, w, col, o)); },
      ringArc(x, z, r, w, f, col) {
        const l = [];
        for (let i = 0; i <= 14; i++) { const t = f - Math.PI / 2 + i / 14 * Math.PI; l.push([x + Math.sin(t) * r, z + Math.cos(t) * r]); }
        b.line(l, w, col);
      },
      tiles(x, z, w, d, size, c1, c2) {
        b.rect(x, z, w, d, c1);
        const nx = Math.max(1, Math.round(w / size)), nz = Math.max(1, Math.round(d / size)), tw = w / nx, td = d / nz;
        for (let i = 0; i < nx; i++) for (let j = i % 2; j < nz; j += 2)
          b.rect(x - w / 2 + (i + 0.5) * tw, z - d / 2 + (j + 0.5) * td, tw, td, c2);
      },
      stripes(x, z, w, d, size, c1, c2, along) {
        b.rect(x, z, w, d, c1);
        const n = Math.max(2, Math.round((along ? w : d) / size)), s = (along ? w : d) / n;
        for (let i = 1; i < n; i += 2) {
          if (along) b.rect(x - w / 2 + (i + 0.5) * s, z, s, d, c2);
          else b.rect(x, z - d / 2 + (i + 0.5) * s, w, s, c2);
        }
      },
    };
    return b;
  }

  function finish(o) {
    return {
      world, playerSpawn: o.playerSpawn, botSpawns: o.botSpawns, zones: o.zones || zones,
      items, movers, loops, paint(p) { for (const f of ground) f(p); },
    };
  }

  const P = { rng, pick, jit, shuffle, look, place, free, addLoop, loopLength, keepOut, allow: null, mover, zone, scan, topUp, fairStarts, fillCells, finish,
    world, sizes, items, movers, loops, zones, ground };
  return P;
}

if (typeof module !== 'undefined' && module.exports) {
  Object.assign(globalThis, require('../traffic.js'));      // makeLoop, loopPose
  module.exports = { FACE, footprint, footprintDistance, sampleLoop, squarePts, makePlan };
}
