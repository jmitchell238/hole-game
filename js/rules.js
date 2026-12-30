// Match rules: the per-frame simulation — steering, bot AI, swallowing physics,
// hole-vs-hole elimination, and the win/lose checks.

function botThink(bot) {
  // Flee from larger holes
  for (const o of holes) {
    if (o!==bot && o.r > bot.r*1.15 && dist(bot.x,bot.z,o.x,o.z) < o.r+140) {
      bot.tx = bot.x+(bot.x-o.x); bot.tz = bot.z+(bot.z-o.z); return;
    }
  }
  // Prefer props over hunting holes — use grid query for nearby props
  let best = null, bd = 1e9;
  const huntR = 220 + bot.r * 2;
  const huntR2 = huntR * huntR;

  // Query grid for props near bot, then filter and find closest
  const candidates = PROP_GRID && typeof PROP_GRID.queryCircle === 'function'
    ? PROP_GRID.queryCircle(bot.x, bot.z, huntR, [])
    : objects;  // fallback to all objects if grid not ready

  for (const ob of candidates) {
    if (ob.falling || ob.dead || ob.baseY > 0.5 || !canEat(bot, ob.r)) continue;
    const dx = ob.x - bot.x, dz = ob.z - bot.z;
    const d2 = dx * dx + dz * dz;
    if (d2 > huntR2 || d2 >= bd * bd) continue;
    const dd = Math.sqrt(d2);
    if (dd < bd) { bd = dd; best = ob; }
  }
  if (best) { bot.tx = best.x; bot.tz = best.z; return; }
  // Hunt smaller holes only if clearly bigger (by skill) AND within 250 units
  let prey = null, pd = 250;
  for (const o of holes) {
    if (o!==bot && bot.r >= bot.skill.huntRatio * o.r) {
      const dd = dist(bot.x,bot.z,o.x,o.z);
      if (dd < pd) { pd = dd; prey = o; }
    }
  }
  if (prey) { bot.tx = prey.x; bot.tz = prey.z; return; }
  // Random movement
  const W = currentLevel.world;
  bot.tx = rand(-W, W); bot.tz = rand(-W, W);
}

// ---- Swallowing ----------------------------------------------------------------
const _nearby = [];   // reused grid query results
const _started = [];  // items that began falling this frame

/** Query around each hole once: start falls and note rim overhang. The first
 *  hole in `holes` order wins a contested item. Returns the new fallers. */
function swallowPass() {
  _started.length = 0;
  for (const ob of TIPPING_PROPS) { ob._tipTarget = 0; ob._tipHX = 0; ob._tipHZ = 0; }
  if (currentLevel.noEat) return _started;

  for (const h of holes) {
    _nearby.length = 0;
    // The pad must cover the widest prop, since the grid tests item centres
    PROP_GRID.queryCircle(h.x, h.z, h.r + 40, _nearby);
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
        if (t > ob._tipTarget) { ob._tipTarget = t; ob._tipHX = h.x; ob._tipHZ = h.z; }
      }
    }
  }
  return _started;
}

function startFalling(ob, h) {
  ob.falling = true; ob.hole = h; ob.vy = 0;
  _started.push(ob);
  gridRemove(ob);  // remove from grid when falling starts
  if (typeof thawProp === 'function') thawProp(ob.mesh);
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

function advanceFalling(ob, dt) {
  const h = ob.hole;
  ob.vy -= GRAVITY * dt;
  ob.mesh.position.y += ob.vy * dt;
  ob.mesh.position.x += (h.x - ob.mesh.position.x) * Math.min(1, dt*1.5);
  ob.mesh.position.z += (h.z - ob.mesh.position.z) * Math.min(1, dt*1.5);
  const dx = ob.mesh.position.x - h.x, dz = ob.mesh.position.z - h.z;
  const dd = Math.hypot(dx, dz), maxD = Math.max(0, h.r - ob.r);
  if (dd > maxD && dd > 0) {                       // hard stop at the rim
    ob.mesh.position.x = h.x + dx/dd*maxD;
    ob.mesh.position.z = h.z + dz/dd*maxD;
  }
  // Tilt/topple toward the hole as it falls
  const dirToHoleX = h.x - ob.mesh.position.x;
  const dirToHoleZ = h.z - ob.mesh.position.z;
  const dirDist = Math.hypot(dirToHoleX, dirToHoleZ);
  // Lean factor increases as object falls deeper (from y=0 to y<-(ob.h+3))
  const fallProgress = Math.max(0, -ob.mesh.position.y / (ob.h + 3));
  const leanStrength = Math.min(1, fallProgress); // Clamp to [0, 1]
  if (dirDist > 0.001) {
    const dirXNorm = dirToHoleX / dirDist;
    const dirZNorm = dirToHoleZ / dirDist;
    const tiltAmount = leanStrength * 2.2;
    ob.mesh.rotation.z += dirXNorm * tiltAmount * dt;
    ob.mesh.rotation.x += dirZNorm * tiltAmount * dt;
  }
  // Residual tumble for physics feel
  ob.mesh.rotation.x += dt * 0.3;
  ob.mesh.rotation.z += dt * 0.2;
  // Growth counts once it's fully below the surface…
  if (!ob.swallowed && ob.mesh.position.y < -(ob.h + 3)) {
    grow(h, areaOf(ob.r)); ob.swallowed = true;
    // Spawn popup for player only
    if (h.isPlayer) {
      const pts = Math.max(1, Math.round(ob.r));
      spawnPopup(h, pts);
    }
  }
  // …but the object keeps tumbling down the pit, and is only removed
  // once it has sunk completely out of sight below the pit floor.
  if (ob.mesh.position.y + ob.h < -HOLE_DEPTH) {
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

/** Ease tipping props toward this frame's overhang; drop the ones back upright. */
function easeTipping(dt) {
  let kept = 0;
  for (const ob of TIPPING_PROPS) {
    if (ob.falling || ob.dead) { ob._inTipping = false; continue; }  // keeps its lean
    ob._teeter = ob._teeter || 0;
    ob._teeter += (ob._tipTarget - ob._teeter) * Math.min(1, dt * 8);

    if (ob._teeter > 0.003) {
      if (typeof thawProp === 'function') thawProp(ob.mesh);
      const dx = ob._tipHX - ob.x;
      const dz = ob._tipHZ - ob.z;
      const len = Math.hypot(dx, dz);
      if (len > 0.001) {
        const ang = ob._teeter * 0.55;
        ob.mesh.rotation.x = dz / len * ang;
        ob.mesh.rotation.z = -(dx / len) * ang;
      }
      ob.mesh.updateMatrix();
      ob._teetering = true;
    } else {
      if (ob._teetering) {
        ob.mesh.rotation.x = 0;
        ob.mesh.rotation.z = 0;
        ob.mesh.updateMatrix();
        ob.mesh.matrixAutoUpdate = false;
        ob._teetering = false;
      }
      // Stay listed until the leftover lean has decayed away, not just frozen
      if (ob._tipTarget === 0 && ob._teeter < 1e-6) { ob._inTipping = false; continue; }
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
      if (h.retarget <= 0) {
        botThink(h);
        const wait = rand(h.skill.retargetMin, h.skill.retargetMax);
        h.retarget = GFX.mobile ? Math.max(0.55, wait) : wait;
      }
    }
    moveHole(h, dt);
  }

  // Ground update API seam (implementation in engine.js).
  refreshGround(false);

  // Swallowing. An object only starts falling once its whole footprint is
  // inside the hole's mouth, then drops under gravity. The rim is a hard
  // wall — nothing clips through the edge — and it only counts (and grows
  // the hole) once it is fully below the surface.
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
      else ACTIVE_PROPS[kept++] = ob;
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
      if (!inGrace && tierSize(a) >= 1.75 * tierSize(b) && dist(a.x, a.z, b.x, b.z) < a.r) {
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
