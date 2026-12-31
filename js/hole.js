// Everything about the holes themselves: the visible pit, creating/removing a
// hole, movement, and the grow/eat math.

// The pit inside every hole: soil at the rim fading to black, with a black
// floor that falling objects sink through and out of sight.
// Only a handful of holes, so round edges cost next to nothing.
const HOLE_SEG = (typeof GFX !== 'undefined' && GFX.lowEnd) ? 20 : 48;
const PIT_GEO = new THREE.CylinderGeometry(1, 1, 1, HOLE_SEG, 1, true);
const CAP_GEO = new THREE.CircleGeometry(1, HOLE_SEG);
const PIT_MIN_DEPTH = 20;
const PIT_DEPTH_PER_R = 1.2;          // visible depth, as a share of the radius
const SHADE_LEVELS = [0.45, 0.7];     // dark sheets that dim whatever sinks below
let _stencilId = 0;                   // each live hole needs its own number
let PIT_MAT = null;

// Rebuild the pit-wall material with the active level's soil colors
// (dirt for the city, sand for a desert, snow for winter, …).
function setPitStyle(level) {
  const soil = level.soil || ['#4a4038', '#241f1a'];
  const pitTex = canvasTex(4, 128, g => {
    const gr = g.createLinearGradient(0, 0, 0, 128);
    gr.addColorStop(0, soil[0]);
    gr.addColorStop(0.35, soil[1]);
    gr.addColorStop(0.9, '#000000');
    g.fillStyle = gr; g.fillRect(0, 0, 4, 128);
  });
  if (PIT_MAT) {
    if (PIT_MAT.map) PIT_MAT.map.dispose();
    PIT_MAT.dispose();
  }
  PIT_MAT = new THREE.MeshBasicMaterial(
    { map: pitTex, side: THREE.BackSide, fog: false });
}

// A tinted pit wall for the player's equipped Store color.
function shadeHex(hex, f) {
  const n = parseInt(hex.slice(1), 16);
  const r = ((n>>16 & 255) * f)|0, g = ((n>>8 & 255) * f)|0, b = ((n & 255) * f)|0;
  return `rgb(${r},${g},${b})`;
}
function customPitMaterial(hex) {
  const tex = canvasTex(4, 128, g => {
    const gr = g.createLinearGradient(0, 0, 0, 128);
    gr.addColorStop(0, shadeHex(hex, 0.9));
    gr.addColorStop(0.35, shadeHex(hex, 0.35));
    gr.addColorStop(0.9, '#000000');
    g.fillStyle = gr; g.fillRect(0, 0, 4, 128);
  });
  return new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false });
}

/** The rim round a hole: a thin light lip inside, the hole's own color, and a
 *  dark edge outside. One flat piece, so it costs the same as a plain ring.
 *  band: width of the rim as a share of the radius; hex: the hole's color. */
function rimGeometry(band, hex) {
  const base = hexToLinear(hex);
  const lip = base.map(v => v + (1 - v) * 0.6), edge = base.map(v => v * 0.34);
  const strips = [[1 - band, 1 - band * 0.74, lip], [1 - band * 0.74, 1 + band * 0.1, base],
    [1 + band * 0.1, 1 + band * 0.38, edge]];
  const pos = [], col = [], index = [];
  for (const [r0, r1, c] of strips) {
    const at = pos.length / 3;
    for (let i = 0; i <= HOLE_SEG; i++) {
      const t = i / HOLE_SEG * Math.PI * 2, x = Math.cos(t), y = Math.sin(t);
      pos.push(x * r0, y * r0, 0, x * r1, y * r1, 0);
      col.push(...c, ...c);
      if (i < HOLE_SEG) {
        const k = at + i * 2;
        index.push(k, k + 1, k + 3, k, k + 3, k + 2);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setIndex(index);
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  return g;
}
/** Rim width for a hole: thinner as it grows, so it keeps its width on screen. */
function rimBand(radius) { return 0.13 * clamp(30 / Math.max(radius, 1), 0.3, 1); }

function makeHole(x, z, name, isPlayer) {
  // The player's hole wears the equipped Store cosmetics.
  let ringColor = 0xc0392b, tagColor = '#fff', pitMat = PIT_MAT, deco = null;
  if (isPlayer) {
    const col = equippedColor();
    ringColor = parseInt(col.hex.slice(1), 16);
    tagColor = col.hex;
    if (col.id !== 'emerald') pitMat = customPitMaterial(col.hex);
    const design = equippedDesign();
    if (design) { deco = design.build(); scene.add(deco); }
  } else {
    // Bot holes: pick random color and 55% chance for a design
    const col = HOLE_COLORS[Math.floor(Math.random() * HOLE_COLORS.length)];
    ringColor = parseInt(col.hex.slice(1), 16);
    tagColor = col.hex;
    if (col.id !== 'emerald') pitMat = customPitMaterial(col.hex);
    // Skip fancy bot cosmetics on tablet — extra meshes for free
    if (!GFX.lowEnd && Math.random() < 0.55) {
      const designEntry = HOLE_DESIGNS[Math.floor(Math.random() * HOLE_DESIGNS.length)];
      deco = designEntry.build();
      scene.add(deco);
    }
  }
  // Pit walls, floor and shade (shared unit geos, scaled in syncHole). The
  // materials are per hole so that each pit shows only through its own mouth.
  const stencil = _stencilId = _stencilId % 199 + 1;   // 255 marks shadows (batch.js)
  const wall = new THREE.Mesh(PIT_GEO,
    drawAtStencil(pitMat === PIT_MAT ? PIT_MAT.clone() : pitMat, stencil));
  wall.position.set(x, 0, z);
  const cap = new THREE.Mesh(CAP_GEO, drawAtStencil(
    new THREE.MeshBasicMaterial({ color: 0x000000, fog: false }), stencil));
  cap.rotation.x = -Math.PI / 2; cap.position.set(x, 0, z);
  const shadeMat = drawAtStencil(new THREE.MeshBasicMaterial({
    color: 0x000000, transparent: true, opacity: 0.45, depthWrite: false, fog: false,
  }), stencil);
  const shades = SHADE_LEVELS.map(() => {
    const shade = new THREE.Mesh(CAP_GEO, shadeMat);
    shade.rotation.x = -Math.PI / 2; shade.position.set(x, 0, z);
    holeLayer.add(shade);
    return shade;
  });

  // The mouth is invisible: it only marks where the ground must not be drawn.
  // It sits exactly at ground level, flush with the top of the pit walls.
  const mouth = new THREE.Mesh(CAP_GEO, new THREE.MeshBasicMaterial({
    colorWrite: false, depthWrite: false, fog: false,
    stencilWrite: true, stencilRef: stencil, stencilZPass: THREE.ReplaceStencilOp,
  }));
  mouth.rotation.x = -Math.PI / 2;
  mouth.position.set(x, 0, z);
  mouth.renderOrder = -10;

  const ring = new THREE.Mesh(
    rimGeometry(rimBand(1), ringColor),
    new THREE.MeshBasicMaterial({ vertexColors: true, fog: false }));
  ring.rotation.x = -Math.PI / 2;
  ring.position.set(x, 0.22, z);
  holeLayer.add(mouth); scene.add(wall); scene.add(cap); scene.add(ring);

  // Ghost ring (desktop only — depthTest:false is costly on A9X)
  let ghost = null;
  if (isPlayer && !GFX.lowEnd) {
    ghost = new THREE.Mesh(
      ring.geometry,
      new THREE.MeshBasicMaterial({
        vertexColors: true, transparent: true, opacity: 0.3,
        depthTest: false, depthWrite: false, fog: false,
      }));
    ghost.rotation.x = -Math.PI / 2;
    ghost.position.set(x, 0.28, z);
    ghost.renderOrder = 999;
    scene.add(ghost);
  }

  const tag = document.createElement('div');
  tag.className = 'tag'; tag.textContent = name;
  tag.style.color = tagColor;
  document.getElementById('tags').appendChild(tag);
  const startR = (typeof currentLevel !== 'undefined' && currentLevel && currentLevel.startR) || SIZE_TIERS[0];
  return { wall, cap, shades, mouth, ring, ringColor, ghost, tag, deco, x, z, r: startR, trueR: startR, name, isPlayer,
    tx: x, tz: z, vx: 0, vz: 0, retarget: 0, _ringLv: 1, _ringJitter: Math.random() * 0.06,
    pulseT: 0, _pulseLv: sizeLevel(startR),
    customPit: pitMat === PIT_MAT ? null : pitMat };
}

function removeHole(h) {
  scene.remove(h.wall); scene.remove(h.cap); scene.remove(h.ring);
  h.ring.geometry.dispose(); h.ring.material.dispose();
  holeLayer.remove(h.mouth);
  h.mouth.material.dispose();
  for (const shade of h.shades) holeLayer.remove(shade);
  h.shades[0].material.dispose();   // shared by this hole's shades
  h.cap.material.dispose();
  if (h.ghost) {
    scene.remove(h.ghost);
    if (h.ghost.material) h.ghost.material.dispose();
  }
  if (h.deco) {
    scene.remove(h.deco);
    h.deco.traverse(mesh => {
      if (mesh.geometry) mesh.geometry.dispose();
      if (mesh.material && mesh.material.map) {
        mesh.material.map.dispose();
        mesh.material.dispose();
      }
    });
  }
  // A clone of the level's pit material shares its texture, so keep that
  if (h.customPit && h.customPit.map) h.customPit.map.dispose();
  h.wall.material.dispose();
  h.tag.remove();
}

function canEat(hole, r) { return canEatR(hole.r, r); }

/** The radius a hole has earned. h.r swells towards it over a few frames. */
function tierSize(h) { return tierRadiusFor(h.trueR, maxHoleRadius()); }

/** Stop steering: with no target the hole glides to a stop where it is heading. */
function releaseHole(h) { h.tx = h.tz = null; }

/** Max hole radius for the current map — prevents crashes when r > world. */
function maxHoleRadius() {
  const world = (currentLevel && currentLevel.world) || null;
  return maxHoleRadiusFor(world);
}

function grow(h, addArea) {
  h.trueR = growRadius(h.trueR, addArea);
  const cap = maxHoleRadius();
  if (h.trueR > cap) h.trueR = cap;
}

// Push the pit/shade/ring/mouth meshes to the hole's current position and size.
function syncHole(h) {
  const cap = maxHoleRadius();
  if (h.trueR > cap) h.trueR = cap;
  const s = h.r;
  const depth = clamp(s * PIT_DEPTH_PER_R, PIT_MIN_DEPTH, HOLE_DEPTH);
  h.wall.scale.set(s, depth, s);
  h.cap.scale.set(s, s, s);
  // Each size gain sends a short pulse through the ring (looks only)
  const currentLv = sizeLevel(h.trueR);
  if (currentLv > h._pulseLv) h.pulseT = RING_PULSE_TIME;
  h._pulseLv = currentLv;
  const ringS = h.pulseT > 0
    ? s * (1 + 0.08 * Math.sin(Math.PI * (1 - h.pulseT / RING_PULSE_TIME))) : s;
  h.ring.scale.set(ringS, ringS, ringS);
  h.wall.position.set(h.x, -depth / 2, h.z);
  h.cap.position.set(h.x, -depth, h.z);
  for (let i = 0; i < h.shades.length; i++) {
    h.shades[i].scale.set(s, s, s);
    h.shades[i].position.set(h.x, -depth * SHADE_LEVELS[i], h.z);
  }
  h.ring.position.x = h.x; h.ring.position.z = h.z;
  h.mouth.scale.set(s, s, s);
  h.mouth.position.x = h.x; h.mouth.position.z = h.z;

  if (h.ghost) {
    h.ghost.scale.set(ringS, ringS, ringS);
    h.ghost.position.x = h.x; h.ghost.position.z = h.z;
  }

  // Scale y-offsets with radius to prevent z-fighting at large sizes
  h.ring.position.y = 0.22 + (h._ringJitter || 0) + s * 0.014;
  if (h.ghost) h.ghost.position.y = 0.30 + s * 0.018;

  // Rebuild ring geometry when sizeLevel changes (not every frame)
  if (currentLv !== h._ringLv) {
    h._ringLv = currentLv;
    h.ring.geometry.dispose();
    h.ring.geometry = rimGeometry(rimBand(tierSize(h)), h.ringColor);
    if (h.ghost) h.ghost.geometry = h.ring.geometry;    // one shape for both
  }

  if (h.deco) {
    // Cap cosmetic scale — huge deco meshes at late game can OOM mobile GPUs
    // But flat image skins are single quads: no memory cost to scale, use full radius
    const flat = h.deco.userData.flat;
    const decoS = flat ? s : Math.min(s, GFX.lowEnd ? 48 : 90);
    h.deco.scale.set(decoS, decoS, decoS);
    const decoY = h.deco.userData.flat ? 0.35 : 0;
    h.deco.position.set(h.x, decoY, h.z);
  }
}

const STEER_RATE = 20;       // how fast velocity follows steering (about 0.15s)
const ARRIVE_TIME = 0.1;     // slow down inside the last speed * this units
const RING_PULSE_TIME = 0.25;

function moveHole(h, dt) {
  const W = currentLevel.world;
  const cap = maxHoleRadius();
  if (h.trueR > cap) h.trueR = cap;
  // Stepped growth: the size only changes at tier thresholds, and the radius
  // swells to the new tier over about a quarter of a second.
  h.r = growStep(h.r, tierRadiusFor(h.trueR, cap), dt);
  h.pulseT = Math.max(0, h.pulseT - dt);
  const speed = (58 + sizeLevel(h.trueR) * 1.75) * (h.skill ? h.skill.speedMul : 1);
  // Wanted velocity: towards the target, easing off just before it
  const steering = h.tx !== null;
  const ex = steering ? h.tx - h.x : 0, ez = steering ? h.tz - h.z : 0;
  const d = Math.hypot(ex, ez);
  const wanted = d > 0 ? Math.min(speed, d / ARRIVE_TIME) / d : 0;
  const wx = ex * wanted, wz = ez * wanted;
  // Exact integral of the eased velocity over dt, so frame rate does not matter
  const lag = (1 - Math.exp(-STEER_RATE * dt)) / STEER_RATE;
  h.x += wx * dt + (h.vx - wx) * lag;
  h.z += wz * dt + (h.vz - wz) * lag;
  h.vx = damp(h.vx, wx, STEER_RATE, dt);
  h.vz = damp(h.vz, wz, STEER_RATE, dt);
  // Passed over the target in this step: stop on it instead of swinging back
  if (steering && ex * (h.tx - h.x) + ez * (h.tz - h.z) <= 0) {
    h.x = h.tx; h.z = h.tz; h.vx = h.vz = 0;
  }
  // When r is large, W-r can be small — never invert min/max (that crashed late game)
  const EDGE_OVERHANG = 30; // let the rim slide slightly past the map edge so boundary/corner props are reachable
  const lim = Math.max(4, W - Math.max(0, h.r - EDGE_OVERHANG));
  if (h.x < -lim || h.x > lim) { h.x = clamp(h.x, -lim, lim); h.vx = 0; }
  if (h.z < -lim || h.z > lim) { h.z = clamp(h.z, -lim, lim); h.vz = 0; }
  syncHole(h);
}
