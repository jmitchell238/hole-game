// Match rules: the per-frame simulation — steering, bot AI, swallowing physics,
// hole-vs-hole elimination, and the win/lose checks.

const _seen = [];                          // reused grid query result
const _busy = new Float64Array(8);         // food per direction, seen from the bot

/** Something this bot can still eat where it stands. */
function edibleBy(bot, ob) {
  return !ob.falling && !ob.dead && !(ob.baseY > 0.5) && canEat(bot, ob.r);
}

/** The bite it is after is on its rim but could still stand back up. */
function stillTipping(bot, ob) {
  return ob.falling && !ob.dead && ob.hole === bot && !ob.committed && !ob.free;
}

/** Head for a point, kept on the map. */
function botGo(bot, x, z) {
  const W = currentLevel.world;
  bot.goal = null;
  bot.tx = clamp(x, -W, W); bot.tz = clamp(z, -W, W);
}

/** Plan a bot's next move. It sees what is around it, like a person: it runs
 *  from holes that can swallow it, sometimes goes after one it can swallow,
 *  and otherwise picks a bite. How well it chooses is its skill (core.js). */
function botThink(bot) {
  const s = bot.skill, aim = s.aim || 0, size = tierSize(bot), care = s.care || 100;
  // Run from a hole that could swallow it. Cornered, it slips along the edge.
  let danger = null, room = Infinity;        // the nearest such hole
  for (const o of holes) {
    if (o === bot || tierSize(o) < PVP_RATIO * 0.92 * size) continue;
    const dx = bot.x - o.x, dz = bot.z - o.z, d = Math.hypot(dx, dz) || 1;
    if (d - o.r < room) { room = d - o.r; danger = o; }
    if (d > o.r + care) continue;
    const W = currentLevel.world - bot.r;
    let ux = dx / d, uz = dz / d;
    if (Math.abs(bot.x + ux * 60) > W) { ux = 0; uz = (uz || -bot.z) < 0 ? -1 : 1; }
    if (Math.abs(bot.z + uz * 60) > W) { uz = 0; ux = (ux || -bot.x) < 0 ? -1 : 1; }
    botGo(bot, bot.x + ux * 200, bot.z + uz * 200);
    return;
  }
  // A hole it can swallow, close by, unless a bite is tipping over its rim
  const goal = bot.goal, tipping = goal && stillTipping(bot, goal);
  if (!tipping && s.hunt && Math.random() < s.hunt && botHunt(bot, bot.r + 90)) return;
  // Food beside a dangerous hole is left alone, or it would dither at the edge
  const safe = ob => !danger || dist(ob.x, ob.z, danger.x, danger.z) > danger.r + care;
  // Stay with a bite it is already going for
  if (tipping || goal && edibleBy(bot, goal) && safe(goal) && Math.random() < 0.8) {
    bot.tx = goal.x; bot.tz = goal.z;
    return;
  }
  // Dawdle: drift off somewhere near instead of eating on
  if (s.dawdle && Math.random() < s.dawdle) {
    botGo(bot, bot.x + rand(-90, 90), bot.z + rand(-90, 90));
    return;
  }

  // One look around: score every bite, and how busy each direction is
  const reach = 220 + bot.r * 2;
  _seen.length = 0;
  PROP_GRID.queryCircle(bot.x, bot.z, reach, _seen);
  _busy.fill(0);
  let most = 0;
  if (aim > 0) for (const ob of _seen) {
    if (!edibleBy(bot, ob) || !safe(ob)) continue;
    const dx = ob.x - bot.x, dz = ob.z - bot.z, k = sectorOf(dx, dz);
    _busy[k] += biteScore(ob.r, Math.hypot(dx, dz), bot.r, aim);
    if (_busy[k] > most) most = _busy[k];
  }
  let best = null, top = 0;
  for (const ob of _seen) {
    if (!edibleBy(bot, ob) || !safe(ob)) continue;
    const dx = ob.x - bot.x, dz = ob.z - bot.z;
    let v = biteScore(ob.r, Math.hypot(dx, dz), bot.r, aim);
    if (aim > 0) v *= (1 + aim * _busy[sectorOf(dx, dz)] / most) * (1 - (1 - aim) * 0.5 * Math.random());
    if (v > top) { top = v; best = ob; }
  }
  if (!best && botHunt(bot, 250)) return;
  // Nothing near: remember the closest food anywhere
  if (!best) {
    let bd = Infinity;
    for (const ob of objects) {
      if (!edibleBy(bot, ob) || !safe(ob)) continue;
      const dx = ob.x - bot.x, dz = ob.z - bot.z, d2 = dx * dx + dz * dz;
      if (d2 < bd) { bd = d2; best = ob; }
    }
  }
  if (best) { bot.goal = best; bot.tx = best.x; bot.tz = best.z; return; }
  const W = currentLevel.world;
  botGo(bot, rand(-W, W), rand(-W, W));
}

/** Go after the nearest clearly smaller hole within reach. */
function botHunt(bot, reach) {
  let prey = null, pd = reach;
  for (const o of holes) {
    if (o === bot || tierSize(bot) < bot.skill.huntRatio * tierSize(o)) continue;
    const d = dist(bot.x, bot.z, o.x, o.z);
    if (d < pd) { pd = d; prey = o; }
  }
  if (!prey) return false;
  botGo(bot, prey.x + prey.vx * 0.4, prey.z + prey.vz * 0.4);
  return true;
}

const GLIDE_ON = 45;

/** Between plans: keep up with a moving bite, and notice when it is gone. */
function botFollow(bot) {
  const goal = bot.goal;
  if (!goal) return;
  if (edibleBy(bot, goal) || stillTipping(bot, goal)) { bot.tx = goal.x; bot.tz = goal.z; }
  else {                                     // swallowed: glide on while it looks up
    const v = Math.hypot(bot.vx, bot.vz);
    if (v > 1) botGo(bot, bot.x + bot.vx / v * GLIDE_ON, bot.z + bot.vz / v * GLIDE_ON);
    bot.goal = null;
    bot.retarget = Math.min(bot.retarget, bot.skill.retargetMin * 0.6);
  }
}

// ---- Swallowing ----------------------------------------------------------------
const _nearby = [];   // reused grid query results
const _started = [];  // items that began falling this frame

/** Query around each hole once: start falls and note rim overhang. The first
 *  hole in `holes` order wins a contested item. Returns the new fallers. */
function swallowPass() {
  _started.length = 0;
  for (const ob of TIPPING_PROPS) ob._tipTarget = 0;  // _tipHole stays: lean back towards it
  if (currentLevel.noEat) return _started;

  for (const h of holes) {
    _nearby.length = 0;
    // The pad must cover the widest prop, since the grid tests item centres
    PROP_GRID.queryCircle(h.x, h.z, h.r + SWALLOW_PAD, _nearby);
    for (const ob of _nearby) {
      if (ob.falling || ob.settling || ob.baseY > 0.5 || !canEat(h, ob.r)) continue;
      const d = dist(h.x, h.z, ob.x, ob.z);
      // Non-stack props fall when their centre passes the rim; stacks need full containment
      if (ob.stackId ? d + ob.r <= h.r : d <= h.r) {
        startFalling(ob, h);
        continue;
      }
      // Teeter: non-stack props that overlap the rim tip toward the hole
      if (!ob.stackId && d > h.r && d < h.r + ob.r) {
        // Overhang amount: 0 at first touch (d=h.r+ob.r), ~1 as center approaches rim (d->h.r)
        const t = clamp((h.r + ob.r - d) / ob.r, 0, 1);
        if (t <= 0) continue;
        if (!ob._inTipping) {
          ob._inTipping = true;
          ob._tipTarget = 0;
          TIPPING_PROPS.push(ob);
        }
        if (t > ob._tipTarget) { ob._tipTarget = t; ob._tipHole = h; }
      }
    }
  }
  return _started;
}

// An item's lean is the vector (_lx, _lz): its length is the angle, its
// direction the way the top goes. While on the ground the item turns about the
// rim, `_pe` along that direction from its centre.
const LEAN_MAX = 0.25;        // radians, while the rim still supports it
const LEAN_RATE = 8;
const COMMIT_ANGLE = 0.5;     // past this it goes in, even if the hole backs off
const RELEASE_ANGLE = 1.3;    // lets go of the rim
const TIP_CAP = 2.0;          // most it ever turns
const MAX_SPIN = 8.5;         // radians per second
const EDGE_SPEED = 60;        // keeps a turning item's far end from whipping round
const DROP_SPIN = 1.1;        // least turn of anything in free fall
const RIM_SPIN = 2.8;         // least turn once the rim has caught it, so it goes in sideways
const AIM_RATE = 10;          // how fast a topple follows a moving hole
const SLIDE_SPEED = 20;       // drift towards the middle of the pit
const WALL_RATE = 8;          // how firmly the pit wall pushes back
const CARRY_SPEED = 50;       // over the hole's speed, when it drags an item along
const SIDE_SPEED = 60;        // nothing moves sideways faster than the hole plus this
const SWALLOW_LATEST = 1.2;   // seconds after starting to go
const BLOB_HIDE_ANGLE = 0.08;
const SUBSTEP = 1 / 120;      // the same motion at any frame rate
const _v = { x: 0, y: 0, z: 0 }, _to = { x: 0, z: 0 };  // reused scratch

function startFalling(ob, h) {
  ob.falling = true; ob.hole = h; ob.vy = ob.vx = ob.vz = 0;
  ob.age = ob.spin = 0;
  ob.free = ob.committed = false;
  ob._lx = ob._lx || 0; ob._lz = ob._lz || 0;
  ob.ax = ob.x; ob.az = ob.z;          // where it stands; the hole may drag this
  const dx = h.x - ob.x, dz = h.z - ob.z, d = Math.hypot(dx, dz);
  const lean = Math.hypot(ob._lx, ob._lz);
  if (lean > 0.01) { ob.ux = ob._lx / lean; ob.uz = ob._lz / lean; }
  else if (d > 0.5) { ob.ux = dx / d; ob.uz = dz / d; }
  else {                                // dead centre: tip along the hole's motion
    const speed = Math.hypot(h.vx, h.vz);
    ob.ux = speed > 1 ? h.vx / speed : 1; ob.uz = speed > 1 ? h.vz / speed : 0;
  }
  _started.push(ob);
  gridRemove(ob);  // remove from grid when falling starts
  if (typeof thawProp === 'function') thawProp(ob.mesh);
  showBlob(ob.mesh, false);
  // Already wholly inside the mouth (stacks always are): straight to free fall
  if (d + ob.r <= h.r) release(ob, -ob.r, d);
  // When a slice starts falling, drop other slices in the same stack
  if (ob.stackId && STACK_MAP.has(ob.stackId)) {
    for (const o of STACK_MAP.get(ob.stackId)) {
      if (!o.dead && !o.falling) {  // skip dead objects lazily
        o.targetY = (o.targetY !== undefined ? o.targetY : o.baseY) - ob.h;
        if (!o.settling) ACTIVE_PROPS.push(o);
        o.settling = true;
        if (typeof thawProp === 'function') thawProp(o.mesh);
      }
    }
  }
}

/** Set the mesh's lean from (_lx, _lz); yaw is left alone. */
function setTilt(ob) {
  ob.mesh.rotation.x = ob._lz;
  ob.mesh.rotation.z = -ob._lx;
}

/** Stand the item's lean on the point `e` from its base centre towards (ux, uz). */
function poseOnRim(ob, x, z, ux, uz, e) {
  setTilt(ob);
  tiltVector(ux * e, 0, uz * e, ob.mesh.rotation.x, ob.mesh.rotation.z, _v);
  ob.mesh.position.set(x + ux * e - _v.x, ob.baseY - _v.y, z + uz * e - _v.z);
}

/** Tall items stop short of flat, so they do not reach past the far rim. */
function maxTilt(ob) {
  const across = 2 * ob.hole.r;
  return ob.h > across ? Math.asin(across / ob.h) : TIP_CAP;
}

/** Let go of the rim: fall freely, still turning, and drift on into the pit. */
function release(ob, e, d) {
  const angle = Math.hypot(ob._lx, ob._lz), half = ob.h / 2;
  // A little different from item to item, but the same every time
  const vary = 0.7 + 0.6 * (Math.abs(ob.x * 0.137 + ob.z * 0.291) % 1);
  const vin = clamp(ob.spin * half * Math.cos(angle), Math.min(SLIDE_SPEED, d * 1.5), SIDE_SPEED);
  ob.vy = (e * Math.cos(angle) - half * Math.sin(angle)) * ob.spin;
  ob.vx = ob.ux * vin; ob.vz = ob.uz * vin;
  // age is 0 only when the hole was wholly under it from the start
  ob.spin = Math.max(ob.spin, (ob.age > 0 ? RIM_SPIN : DROP_SPIN) * vary);
  ob.free = true;
}

/** The hole backed off in time: hand the item back to the rim lean. */
function standBackUp(ob) {
  const h = ob.hole;
  ob.falling = false; ob.hole = null;
  ob._tipHole = h; ob._tipTarget = 0; ob._teetering = true;
  ob._pe = clamp(dist(h.x, h.z, ob.x, ob.z) - h.r, -ob.r, ob.r);
  if (!ob._inTipping) { ob._inTipping = true; TIPPING_PROPS.push(ob); }
  gridInsert(ob);
}

/** Going over the rim: turn about the rim point, ever faster. */
function stepTopple(ob, dt, holeSpeed, gone) {
  const h = ob.hole;
  let dx = h.x - ob.ax, dz = h.z - ob.az, d = Math.hypot(dx, dz);
  if (gone || d > h.r) {                       // no longer past the rim
    if (!ob.committed) { standBackUp(ob); return; }
    if (!gone) {                               // too far gone: the hole drags it
      const step = Math.min(d - h.r, (holeSpeed + CARRY_SPEED) * dt);
      ob.ax += dx / d * step; ob.az += dz / d * step;
      d -= step;
    }
  }
  if (!gone && d > 0.5) {                      // the rim moves with the hole
    const ux = damp(ob.ux, (h.x - ob.ax) / d, AIM_RATE, dt);
    const uz = damp(ob.uz, (h.z - ob.az) / d, AIM_RATE, dt);
    const len = Math.hypot(ux, uz);
    if (len > 0.01) { ob.ux = ux / len; ob.uz = uz / len; }
  }
  const e = clamp(d - h.r, -ob.r, 0);
  const cap = maxTilt(ob);
  let angle = Math.hypot(ob._lx, ob._lz);
  ob.spin = Math.min(ob.spin + toppleAccel(angle, -e / ob.r, ob.h) * dt,
    MAX_SPIN, EDGE_SPEED / Math.max(ob.r, ob.h / 2));
  angle = Math.min(angle + ob.spin * dt, cap);
  if (angle >= COMMIT_ANGLE) ob.committed = true;
  ob._lx = ob.ux * angle; ob._lz = ob.uz * angle;
  poseOnRim(ob, ob.ax, ob.az, ob.ux, ob.uz, e);
  if (gone || angle >= Math.min(RELEASE_ANGLE, cap) || d + ob.r <= h.r) release(ob, e, d);
}

/** Falling: gravity, turning about the body's middle, held in by the pit wall. */
function stepFree(ob, dt, holeSpeed, gone) {
  const h = ob.hole, pos = ob.mesh.position, half = ob.h / 2;
  tiltVector(0, half, 0, ob.mesh.rotation.x, ob.mesh.rotation.z, _v);
  ob.vy -= GRAVITY * dt;
  let x = pos.x + _v.x + ob.vx * dt, z = pos.z + _v.z + ob.vz * dt;
  const y = pos.y + _v.y + ob.vy * dt;
  ob.vx = damp(ob.vx, 0, 2, dt); ob.vz = damp(ob.vz, 0, 2, dt);
  if (!gone) {
    const dx = h.x - x, dz = h.z - z, d = Math.hypot(dx, dz);
    const out = d - Math.max(0, h.r - ob.r);
    if (out > 0 && d > 0) {                    // a push, never a jump
      const step = Math.min(out, (holeSpeed + Math.min(out * WALL_RATE, SIDE_SPEED)) * dt);
      x += dx / d * step; z += dz / d * step;
    }
  }
  const angle = Math.hypot(ob._lx, ob._lz);
  const next = Math.min(angle + ob.spin * dt, Math.max(angle, maxTilt(ob)));
  ob._lx = ob.ux * next; ob._lz = ob.uz * next;
  setTilt(ob);
  tiltVector(0, half, 0, ob.mesh.rotation.x, ob.mesh.rotation.z, _v);
  pos.set(x - _v.x, y - _v.y, z - _v.z);
}

function advanceFalling(ob, dt) {
  const h = ob.hole, pos = ob.mesh.position;
  const gone = !holes.includes(h);             // eaten or removed mid-fall
  const holeSpeed = gone ? 0 : Math.hypot(h.vx, h.vz);
  const steps = Math.max(1, Math.ceil(dt / SUBSTEP - 1e-6)), step = dt / steps;
  for (let i = 0; i < steps && ob.falling; i++) {
    const px = pos.x, pz = pos.z;
    ob.age += step;
    if (ob.free) stepFree(ob, step, holeSpeed, gone);
    else stepTopple(ob, step, holeSpeed, gone);
    boundedStep(px, pz, pos.x, pos.z, (holeSpeed + SIDE_SPEED) * step, _to);
    pos.x = _to.x; pos.z = _to.z;
  }
  if (!ob.falling) return;                     // stood back up

  // Growth counts once it's fully below the surface (or has taken long enough)…
  tiltVector(0, 1, 0, ob.mesh.rotation.x, ob.mesh.rotation.z, _v);
  const top = pos.y + ob.h * Math.max(0, _v.y) + ob.r * Math.sqrt(Math.max(0, 1 - _v.y * _v.y));
  if (!ob.swallowed && (top < -1 || ob.age >= SWALLOW_LATEST)) {
    if (!ob.free) release(ob, 0, 0);
    grow(h, areaOf(ob.r)); ob.swallowed = true;
    // Spawn popup for player only
    if (h.isPlayer) {
      const pts = Math.max(1, Math.round(ob.r));
      spawnPopup(h, pts, ob);
    }
  }
  // …but the object keeps tumbling down the pit, and is only removed
  // once it has sunk completely out of sight below the pit floor.
  if (pos.y + ob.h + ob.r < -HOLE_DEPTH) {
    // Destroyed for good — strip from scene + free GPU resources
    if (typeof destroyProp === 'function') destroyProp(ob);
    else { scene.remove(ob.mesh); ob.dead = true; }
  }
}

// Settling slices drop smoothly to their target when a slice below is eaten
function advanceSettling(ob, dt) {
  ob.mesh.position.y = Math.max(ob.targetY, ob.mesh.position.y - 90*dt);
  if (ob.mesh.position.y <= ob.targetY) {
    ob.baseY = ob.targetY;
    ob.settling = false;
    ob.mesh.matrixAutoUpdate = false;
    ob.mesh.updateMatrix();
    // Insert into grid if slice reaches ground level
    if (ob.baseY <= 0.5 && typeof gridInsert === 'function') {
      gridInsert(ob);
    }
  } else {
    ob.mesh.updateMatrix();
  }
}

/** Ease rim leans toward this frame's overhang; drop the ones back upright. */
function easeTipping(dt) {
  let kept = 0;
  for (const ob of TIPPING_PROPS) {
    if (ob.falling || ob.dead) { ob._inTipping = false; continue; }  // keeps its lean
    let tx = 0, tz = 0;
    if (ob._tipTarget > 0) {
      const h = ob._tipHole, dx = h.x - ob.x, dz = h.z - ob.z, d = Math.hypot(dx, dz);
      if (d > 0.001) {
        tx = dx / d * LEAN_MAX * ob._tipTarget; tz = dz / d * LEAN_MAX * ob._tipTarget;
        ob._pe = clamp(d - h.r, -ob.r, ob.r);
      }
    }
    ob._lx = damp(ob._lx || 0, tx, LEAN_RATE, dt);
    ob._lz = damp(ob._lz || 0, tz, LEAN_RATE, dt);
    const angle = Math.hypot(ob._lx, ob._lz);

    if (angle > 0.001) {
      if (typeof thawProp === 'function') thawProp(ob.mesh);
      poseOnRim(ob, ob.x, ob.z, ob._lx / angle, ob._lz / angle, ob._pe);
      showBlob(ob.mesh, angle < BLOB_HIDE_ANGLE);
      ob.mesh.updateMatrix();
      ob._teetering = true;
    } else {
      if (ob._teetering) {
        ob.mesh.rotation.x = 0;
        ob.mesh.rotation.z = 0;
        ob.mesh.position.set(ob.x, ob.baseY, ob.z);
        showBlob(ob.mesh, true);
        ob.mesh.updateMatrix();
        ob.mesh.matrixAutoUpdate = false;
        ob._teetering = false;
      }
      // Stay listed until the leftover lean has decayed away, not just frozen
      if (ob._tipTarget === 0 && angle < 1e-6) { ob._lx = ob._lz = 0; ob._inTipping = false; continue; }
    }
    TIPPING_PROPS[kept++] = ob;
  }
  TIPPING_PROPS.length = kept;
}

const _groundHit = new THREE.Vector3();  // reused by mouse steering
let _keySteering = false;                // the arrow keys set the current target

function update(dt) {
  // In noEat levels (debug labs), timer doesn't count down or auto-end
  if (!currentLevel.noEat) {
    timeLeft -= dt;
    if (timeLeft <= 0) { timeLeft = 0; endMatch(); return; }
  }

  const kx = (keys['d']?1:0)-(keys['a']?1:0), kz = (keys['s']?1:0)-(keys['w']?1:0);
  // Letting go of the keys stops the hole, like lifting a finger or the mouse
  if (_keySteering && !(kx || kz)) releaseHole(player);
  _keySteering = !!(kx || kz);
  if (kx || kz) { player.tx = player.x + kx*300; player.tz = player.z + kz*300; }
  else if (joyActive && (joyX*joyX + joyY*joyY) > 0.02) {
    player.tx = player.x + joyX*300;
    player.tz = player.z + joyY*300;
  }
  else if (dragging) {
    raycaster.setFromCamera(ndc, camera);
    if (raycaster.ray.intersectPlane(GROUND_PLANE, _groundHit)) {
      player.tx = _groundHit.x; player.tz = _groundHit.z;
    }
  }

  for (const h of holes) {
    if (!h.isPlayer) {
      h.retarget -= dt;
      // Bots re-plan less often on tablets (AI is O(objects))
      botFollow(h);
      if (h.retarget <= 0) {
        botThink(h);
        const wait = rand(h.skill.retargetMin, h.skill.retargetMax);
        h.retarget = GFX.mobile ? Math.max(0.55, wait) : wait;
      }
    }
    moveHole(h, dt);
  }
  trafficUpdate(dt);

  // Ground update API seam (implementation in engine.js).
  refreshGround(false);

  // Swallowing. An item starts to go once its centre passes the rim (stack
  // slices need their whole footprint inside), topples over the edge, falls,
  // and counts (and grows the hole) once it is fully below the surface.
  //
  // Broad-phase: one grid query per hole; only items already in motion
  // (ACTIVE_PROPS, TIPPING_PROPS) are touched besides what it returns.
  const started = swallowPass();
  let needsCompact = false;  // only rebuild objects array if something died
  let kept = 0;
  for (const ob of ACTIVE_PROPS) {
    if (ob.falling) {
      advanceFalling(ob, dt);
      if (ob.dead) needsCompact = true;
      else if (ob.falling) ACTIVE_PROPS[kept++] = ob;
    } else if (ob.settling) {
      advanceSettling(ob, dt);
      if (ob.settling) ACTIVE_PROPS[kept++] = ob;
    }
  }
  ACTIVE_PROPS.length = kept;
  for (const ob of started) ACTIVE_PROPS.push(ob);  // first move next frame
  easeTipping(dt);
  if (needsCompact) objects = objects.filter(o => !o.dead);

  // Holes eat smaller holes — eliminated for good.
  // Grace period: no hole-vs-hole eating during first 15 seconds of match
  const elapsedTime = (matchTime || MATCH_TIME) - timeLeft;
  const inGrace = elapsedTime < PVP_GRACE;
  for (const a of holes) {
    if (a.eaten) continue;  // eaten hole doesn't eat in its death frame
    for (const b of holes) {
      if (a === b || b.eaten) continue;
      // Compare earned sizes, so a radius still swelling cannot flip the result
      if (!inGrace && tierSize(a) >= PVP_RATIO * tierSize(b) && dist(a.x, a.z, b.x, b.z) < a.r) {
        grow(a, areaOf(tierSize(b)));
        b.eaten = true;
      }
    }
  }
  const eaten = holes.filter(h => h.eaten);
  if (eaten.length) {
    for (const h of eaten) removeHole(h);
    holes = holes.filter(h => !h.eaten);
    refreshGround(true);   // hole removed → force new cutouts
    if (player.eaten) { endMatch(); return; }
  }

  // Labs have no rivals and never end on their own
  if (!currentLevel.noEat && (objects.length === 0 || holes.length === 1)) endMatch();
}
