// Things that move along loops: cars and people. A level that returns
// `movers` and `loops` (see js/levels/city-plan.js) gets traffic; nothing else
// needs to know about it.
//   movers: [{ name, loop, s, speed, walk, headX }]
//     loop: index into loops; s: where on it; speed: units a second, below 0 = the other way round
//     walk: strolls with a small bob and passes others; without it a car, which keeps its distance
//     headX: an animal drawn with its head along +x (people are drawn facing +z)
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

/** Put a level's movers on its loops. Call after populate(), before indexing. */
function trafficStart(level, addProp) {
  _lanes.length = _walkers.length = 0;
  if (!level.movers || !level.movers.length) return;
  const loops = level.loops.map(l => makeLoop(l.pts, l.radius)), lanes = new Map();
  for (const m of level.movers) {
    const loop = loops[m.loop];
    loopPose(loop, m.s, _pose);
    const o = addProp(m.name, _pose.x, _pose.z, 0);
    if (!o) continue;              // thinned out in Performance mode
    const mover = { o, loop, s: ((m.s % loop.length) + loop.length) % loop.length, speed: m.speed, walk: !!m.walk, headX: !!m.headX };
    poseMover(mover);
    if (m.walk) { _walkers.push(mover); continue; }
    if (!lanes.has(m.loop)) { const lane = { loop, list: [] }; lanes.set(m.loop, lane); _lanes.push(lane); }
    lanes.get(m.loop).list.push(mover);
  }
  for (const lane of _lanes) lane.list.sort((a, b) => a.s - b.s);
}

function poseMover(m) {
  const o = m.o, mesh = o.mesh, p = loopPose(m.loop, m.s, _pose);
  o.x = p.x; o.z = p.z;
  mesh.position.x = p.x; mesh.position.z = p.z;
  if (m.walk) {                    // fronts of people look along +z, cars along +x
    mesh.position.y = o.baseY + Math.abs(Math.sin(m.s * 0.55)) * 0.7;
    const dx = m.speed < 0 ? -p.dx : p.dx, dz = m.speed < 0 ? -p.dz : p.dz;
    mesh.rotation.y = m.headX ? Math.atan2(-dz, dx) : Math.atan2(dx, dz);
  } else mesh.rotation.y = Math.atan2(-p.dz, p.dx);
  mesh.updateMatrix();
}

const _held = o => o._inTipping || o._teetering;      // leaning on a rim: stand still

/** Move everything on its loop by dt. */
function trafficUpdate(dt) {
  for (let i = 0; i < _walkers.length; i++) {
    const m = _walkers[i], o = m.o;
    if (o.dead || o.falling) {
      if (o.dead) { _walkers[i] = _walkers[_walkers.length - 1]; _walkers.pop(); i--; }
      continue;
    }
    if (_held(o)) continue;
    m.s += m.speed * dt;
    poseMover(m); gridMove(o);
  }
  for (let l = 0; l < _lanes.length; l++) {
    const list = _lanes[l].list, len = _lanes[l].loop.length;
    for (let i = 0; i < list.length; i++) {
      const m = list[i], o = m.o;
      if (o.dead) { list.splice(i--, 1); continue; }
      if (o.falling || _held(o)) continue;
      let step = m.speed * dt;
      const ahead = list[(i + 1) % list.length];      // never into the back of a car that has stopped
      if (ahead !== m && !ahead.o.falling && !ahead.o.dead) {
        let gap = ahead.s - m.s; if (gap < 0) gap += len;
        step = Math.max(0, Math.min(step, gap - o.r - ahead.o.r - CAR_GAP));
      }
      if (!step) continue;
      m.s += step; if (m.s >= len) m.s -= len;
      poseMover(m); gridMove(o);
    }
  }
}

if (typeof module !== 'undefined' && module.exports) module.exports = { makeLoop, loopPose };
