// Things that move along loops: cars and people. A level that returns
// `movers` and `loops` (see js/levels/city-plan.js) gets traffic; nothing else
// needs to know about it.
//   movers: [{ name, loop, s, speed, walk }]
//     Everything that moves is drawn looking along +x (js/items/*.js).
//     loop: index into loops; s: where on it; speed: units a second, below 0 = the other way round
//     walk: strolls and passes others; without it a car, which keeps its distance
//     Legs and arms (`swing`, js/kit.js) swing with the distance covered: o.stride
//     roll: a walker that rolls along on the ground: its radius (tumbleweeds)
//     train: cars with the same number are coupled, nose to tail; engine: true = the one that pulls.
//       A car that is swallowed leaves a gap, which the ones behind close; without
//       its engine a train rolls to a stop, and waits for the engine to come back.
//     v: which variant of the item
//   loops: [{ pts: [[x, z], ...], radius }]   closed, corners rounded
// makeLoop() and loopPose() are pure and run in Node.

/** A closed path through pts with rounded corners, measured along its length. */
function makeLoop(pts, radius) {
  const n = pts.length, segs = [];
  const dir = (a, b) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / d, (b[1] - a[1]) / d, d]; };
  const cuts = pts.map((p, i) => {                      // how much each corner takes off its two sides
    const a = dir(pts[(i + n - 1) % n], p), b = dir(p, pts[(i + 1) % n]);
    const turn = Math.atan2(a[0] * b[1] - a[1] * b[0], a[0] * b[0] + a[1] * b[1]), k = Math.tan(Math.abs(turn) / 2);
    const cut = Math.min(radius * k, a[2] / 2, b[2] / 2);
    return { a, b, turn, cut, r: k > 1e-6 ? cut / k : 0 };
  });
  let length = 0;
  const add = s => { if (s.len > 1e-6) { s.at = length; length += s.len; segs.push(s); } };
  for (let i = 0; i < n; i++) {
    const c = cuts[i], next = cuts[(i + 1) % n], p = pts[i], side = Math.sign(c.turn);
    // the corner, then the straight to the next one
    const sx = p[0] - c.a[0] * c.cut, sz = p[1] - c.a[1] * c.cut;
    add({ len: Math.abs(c.turn) * c.r, arc: true, r: c.r, side, a0: Math.atan2(c.a[1], c.a[0]),
      cx: sx - c.a[1] * c.r * side, cz: sz + c.a[0] * c.r * side });
    add({ len: c.b[2] - c.cut - next.cut, arc: false, x: p[0] + c.b[0] * c.cut, z: p[1] + c.b[1] * c.cut, dx: c.b[0], dz: c.b[1] });
  }
  return { length, segs };
}

/** Where a loop is after s units, and which way it runs there. Writes into out. */
function loopPose(loop, s, out) {
  s %= loop.length; if (s < 0) s += loop.length;
  const segs = loop.segs;
  let i = 0;
  while (i < segs.length - 1 && s >= segs[i + 1].at) i++;
  const g = segs[i], t = s - g.at;
  if (g.arc) {
    const a = g.a0 + g.side * t / g.r;
    out.dx = Math.cos(a); out.dz = Math.sin(a);
    out.x = g.cx + out.dz * g.r * g.side; out.z = g.cz - out.dx * g.r * g.side;
  } else {
    out.dx = g.dx; out.dz = g.dz; out.x = g.x + g.dx * t; out.z = g.z + g.dz * t;
  }
  return out;
}

const _lanes = [];                 // { loop, list } in driving order, cars only
const _walkers = [];
const _pose = { x: 0, z: 0, dx: 1, dz: 0 };
const CAR_GAP = 5;                 // least room between bumpers
const COUPLING = 0.6;              // the same inside a train
const coupled = (a, b) => a.train !== undefined && a.train === b.train;

// Streets do not stay empty: a swallowed mover comes back on its own loop once
// some time has passed, clear of every hole and where the player cannot see it.
const _gone = [];                  // movers waiting to come back, oldest first
let _clock = 0, _nextBack = 0;
const BACK_AFTER = 18, BACK_EVERY = 0.4;   // seconds: least wait, then one try at a time
const BACK_ROOM = 90;              // clear ground between it and any hole's rim
const _spot = typeof THREE === 'undefined' ? null : new THREE.Vector3();   // Node loads this file too

/** Put a level's movers on its loops. Call after populate(), before indexing. */
function trafficStart(level, addProp) {
  _lanes.length = _walkers.length = _gone.length = 0;
  _clock = _nextBack = 0;
  if (!level.movers || !level.movers.length) return;
  const loops = level.loops.map(l => makeLoop(l.pts, l.radius)), lanes = new Map();
  for (const m of level.movers) {
    const loop = loops[m.loop];
    loopPose(loop, m.s, _pose);
    const o = addProp(m.name, _pose.x, _pose.z, 0, m.v === undefined ? undefined : { variant: m.v });
    if (!o) continue;              // thinned out in Performance mode
    const mover = { o, loop, s: ((m.s % loop.length) + loop.length) % loop.length, speed: m.speed, walk: !!m.walk,
      roll: m.roll, train: m.train, engine: !!m.engine, pace: 1 };
    // Distance per whole step; 0 = no legs. Nobody starts in step with the next one
    const legs = o.mesh.geometry && o.mesh.geometry.userData.stride;
    mover.cycle = legs ? (KIT[m.name].stride || legs) : 0;
    o.stride = mover.cycle ? (mover.s / mover.cycle % 1) * Math.PI * 2 : 0;
    poseMover(mover);
    if (o.batched) {                // what it takes to put the same item back
      mover.mesh = o.mesh;
      mover.batch = _batches.find(b => b.list[b.list.length - 1] === o);
    }
    if (m.walk) { _walkers.push(mover); continue; }
    if (!lanes.has(m.loop)) { const lane = { loop, list: [] }; lanes.set(m.loop, lane); _lanes.push(lane); }
    lanes.get(m.loop).list.push(mover);
  }
  for (const lane of _lanes) {
    lane.list.sort((a, b) => a.s - b.s);
    for (const m of lane.list) m.lane = lane;
  }
}

function moverGone(m) {
  if (!m.batch) return;            // only kit items can be put back
  m.back = _clock + BACK_AFTER;
  _gone.push(m);
}

/** Whether the player can see this spot, with some room at the edges. */
function inPlayerView(x, z) {
  _spot.set(x, 5, z).project(camera);
  return _spot.z < 1 && Math.abs(_spot.x) < 1.15 && Math.abs(_spot.y) < 1.15;
}

/** Where a swallowed car joins its train again: an engine in front, a coach at the
 *  end, and not before there is an engine. A whole new train starts anywhere. */
function trainSpot(m) {
  const list = m.lane.list, len = m.loop.length, mates = list.filter(c => c.train === m.train);
  if (!mates.length) return m.engine ? Math.random() * len : null;
  if (!m.engine && !mates.some(c => c.engine)) return null;
  const end = m.engine ? 1 : list.length - 1;      // the next one along, or the one before
  for (const c of mates) {
    const next = list[(list.indexOf(c) + end) % list.length];
    if (next !== c && next.train === m.train) continue;
    const s = c.s + (m.engine ? 1 : -1) * (c.o.r + m.o.r + COUPLING);
    return ((s % len) + len) % len;
  }
  return null;
}

/** Try one random place on the mover's loop; put it back if nobody would notice. */
function bringBack(m) {
  const s = m.train === undefined ? Math.random() * m.loop.length : trainSpot(m);
  if (s === null) return false;
  const p = loopPose(m.loop, s, _pose);
  if (!clearOfHoles(holes, p.x, p.z, BACK_ROOM) || inPlayerView(p.x, p.z)) return false;
  if (m.lane) {                    // a car needs a gap in its lane
    const list = m.lane.list, len = m.loop.length;
    for (const c of list) {
      const d = Math.abs(c.s - s), gap = Math.min(d, len - d);
      if (gap < c.o.r + m.o.r + (coupled(c, m) ? 0 : CAR_GAP * 2)) return false;
    }
    m.s = s; m.pace = 1;
    list.push(m);
    list.sort((a, b) => a.s - b.s);
  } else { m.s = s; _walkers.push(m); }
  const o = m.o, b = m.batch;
  o.dead = o.falling = o.swallowed = o.free = o.committed = o.settling = false;
  o._inTipping = o._teetering = false;
  o.hole = o._tipHole = null;
  o._lx = o._lz = o._tipTarget = o._fade = o.vy = o.age = o.spin = 0;
  o.mesh = m.mesh;
  o.mesh.rotation.x = o.mesh.rotation.z = 0;
  o.mesh.position.y = o.baseY;
  o.mesh.matrixAutoUpdate = false;
  poseMover(m);
  objects.push(o);
  gridInsert(o);
  if (!b.list.includes(o)) b.list.push(o);
  // Never more than were there at the start, unless the batch was rebuilt since
  if (b.solid && b.list.length > b.solid.instanceMatrix.count) batchRebuild();
  return true;
}

/** Stand a mover at its place on the loop. step: how far it has just come. */
function poseMover(m, step) {
  const o = m.o, mesh = o.mesh, p = loopPose(m.loop, m.s, _pose);
  o.x = p.x; o.z = p.z;
  if (step && m.cycle) o.stride = (o.stride + Math.abs(step) / m.cycle * Math.PI * 2) % (Math.PI * 2);
  mesh.position.x = p.x; mesh.position.z = p.z;
  if (m.walk) {
    // With legs: a little lower at full stretch, twice a step. Without: it bounces along
    mesh.position.y = o.baseY + (m.cycle ? (1 - Math.abs(Math.sin(o.stride))) * 0.22 : Math.abs(Math.sin(m.s * 0.55)) * 0.7);
    const dx = m.speed < 0 ? -p.dx : p.dx, dz = m.speed < 0 ? -p.dz : p.dz;
    mesh.rotation.y = Math.atan2(-dz, dx);
    if (m.roll) {                  // turned about its middle, with a hop now and then
      const a = Math.abs(m.s) / m.roll, c = m.roll;
      mesh.rotation.order = 'YXZ'; mesh.rotation.z = -a % (Math.PI * 2);
      mesh.position.x = p.x - dx * c * Math.sin(a); mesh.position.z = p.z - dz * c * Math.sin(a);
      mesh.position.y = o.baseY + c - c * Math.cos(a) + Math.abs(Math.sin(m.s * 0.07)) * 2.5;
    }
  } else mesh.rotation.y = Math.atan2(-p.dz, p.dx);
  mesh.updateMatrix();
}

const _held = o => o._inTipping || o._teetering;      // leaning on a rim: stand still

/** Move everything on its loop by dt. */
function trafficUpdate(dt) {
  _clock += dt;
  if (_gone.length && _clock >= _nextBack) {
    _nextBack = _clock + BACK_EVERY;
    if (_gone[0].back <= _clock) {
      const m = _gone.shift();
      if (!bringBack(m)) _gone.push(m);          // bad spot: the next one's turn
    }
  }
  for (let i = 0; i < _walkers.length; i++) {
    const m = _walkers[i], o = m.o;
    if (o.dead || o.falling) {
      if (o.dead) { moverGone(m); _walkers[i] = _walkers[_walkers.length - 1]; _walkers.pop(); i--; }
      continue;
    }
    if (_held(o)) continue;
    m.s += m.speed * dt;
    poseMover(m, m.speed * dt); gridMove(o);
  }
  for (let l = 0; l < _lanes.length; l++) {
    const list = _lanes[l].list, len = _lanes[l].loop.length;
    for (let i = 0; i < list.length; i++) {
      const m = list[i], o = m.o;
      if (o.dead) { moverGone(m); list.splice(i--, 1); continue; }
      if (o.falling || _held(o)) continue;
      let step = m.speed * dt;
      const ahead = list[(i + 1) % list.length];      // never into the back of a car that has stopped
      const pulled = m.train !== undefined && !m.engine, behind = pulled && ahead !== m && coupled(m, ahead);
      if (pulled) {                                   // catch up with its train; roll out when it leads without an engine
        if (behind) { m.pace = 1; step *= 1.35; }
        else step *= m.pace = Math.max(0, m.pace - dt * 0.2);
      }
      if (ahead !== m && !ahead.o.falling && !ahead.o.dead) {
        let gap = ahead.s - m.s; if (gap < 0) gap += len;
        step = Math.max(0, Math.min(step, gap - o.r - ahead.o.r - (behind ? COUPLING : CAR_GAP)));
      }
      if (!step) continue;
      m.s += step; if (m.s >= len) m.s -= len;
      poseMover(m, step); gridMove(o);
    }
  }
}

if (typeof module !== 'undefined' && module.exports) module.exports = { makeLoop, loopPose };
