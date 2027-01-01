// Frustum visibility helper.
//
// When there are few props (City Test ~100), parenting thrash costs MORE than
// drawing them — Three.js already frustum-culls. Only stream when N is large.

const SPATIAL = {
  period: 3,
  enterPad: 100,
  exitPad: 45,
  // Below this count, leave everything parented (City Test ~25 — no thrash)
  streamMinProps: 80,
  gridCellSize: 120,  // must match cellKey size
};

const _frustum = new THREE.Frustum();
const _mat = new THREE.Matrix4();
const _sphere = new THREE.Sphere();

let _streamTick = 0;
let _lastStreamInScene = 0;
let _spatialReady = false;
let PROP_GRID = null;  // spatial hash grid for props
let STACK_MAP = new Map();  // Map<stackId, obj[]> for fast stack lookups
let SWALLOW_PAD = 0;        // widest prop radius: how far past a hole to look
const ACTIVE_PROPS = [];    // falling or settling, advanced every frame
const TIPPING_PROPS = [];   // leaning on a rim, or easing back upright

function cellKey(x, z) {
  return Math.floor(x / 120) + ':' + Math.floor(z / 120);
}

function rebuildSpatialIndex() {
  // Rebuild spatial hash grid for props
  if (!PROP_GRID || typeof PROP_GRID.clear !== 'function') {
    PROP_GRID = makeGrid(SPATIAL.gridCellSize);
  } else {
    PROP_GRID.clear();
  }

  // The grid tests item centres, so a hole's query must reach this much further.
  // Read once per match, after the level has registered its props.
  SWALLOW_PAD = Math.max(...Object.values(STATS).map(s => s.r));

  // Rebuild stack index for fast stack lookups
  STACK_MAP.clear();
  for (let i = 0; i < objects.length; i++) {
    const o = objects[i];
    if (!o.stackId || o.dead) continue;  // skip dead objects lazily
    if (!STACK_MAP.has(o.stackId)) STACK_MAP.set(o.stackId, []);
    STACK_MAP.get(o.stackId).push(o);
  }

  // Motion lists are derived from objects, so nothing survives a new match
  ACTIVE_PROPS.length = 0;
  TIPPING_PROPS.length = 0;
  for (const o of objects) {
    if (o.dead) continue;
    if (o.falling || o.settling) ACTIVE_PROPS.push(o);
    if (o._inTipping) TIPPING_PROPS.push(o);
  }

  for (let i = 0; i < objects.length; i++) {
    const o = objects[i];
    if (o.dead || !o.mesh) continue;
    o._cell = cellKey(o.x, o.z);
    o._streamed = !!o.mesh.parent;
    // Insert ground-level props into the grid (exclude falling/settling)
    if (!o.falling && !o.settling && o.baseY <= 0.5) {
      PROP_GRID.insert(o, o.x, o.z);
    }
  }
  _spatialReady = true;
}

function gridRemove(o) {
  if (PROP_GRID && typeof PROP_GRID.remove === 'function') {
    PROP_GRID.remove(o);
  }
}

function gridInsert(o) {
  if (PROP_GRID && typeof PROP_GRID.insert === 'function' && o.mesh) {
    PROP_GRID.insert(o, o.x, o.z);
  }
}

/** Tell the grid that an item has moved (o.x, o.z are already new). */
function gridMove(o) {
  if (!PROP_GRID || !o._gridKey) return;            // not in the grid just now
  const s = SPATIAL.gridCellSize, cx = Math.floor(o.x / s), cz = Math.floor(o.z / s);
  if (cx === o._gx && cz === o._gz) return;
  o._gx = cx; o._gz = cz;
  PROP_GRID.remove(o);
  PROP_GRID.insert(o, o.x, o.z);
}

function viewRadius() {
  if (!camera) return 400;
  return Math.min(1600, camera.position.y * 1.5 + 200);
}

function frustumPlanes(pad) {
  camera.updateMatrixWorld(true);
  _mat.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  _frustum.setFromProjectionMatrix(_mat);
  const planes = new Array(6);
  for (let i = 0; i < 6; i++) {
    const p = _frustum.planes[i];
    planes[i] = { nx: p.normal.x, ny: p.normal.y, nz: p.normal.z, c: p.constant + pad };
  }
  return planes;
}

function sphereHitsPlanes(planes) {
  const c = _sphere.center, r = _sphere.radius;
  for (let i = 0; i < 6; i++) {
    const p = planes[i];
    if (p.nx * c.x + p.ny * c.y + p.nz * c.z + p.c < -r) return false;
  }
  return true;
}

function destroyProp(o) {
  if (!o) return;
  o.dead = true;
  gridRemove(o);  // remove from spatial grid
  const root = o.mesh;
  if (!root) return;
  if (root.parent) root.parent.remove(root);
  root.traverse(m => {
    if (!m.isMesh || !m.geometry) return;
    // Only dispose if geometry has no other users — shared geos (city-test) skip
    if (!m.geometry.userData) m.geometry.userData = {};
    if (m.geometry.userData.shared) return;
    m.geometry.dispose();
  });
  o.mesh = null;
  o._streamed = false;
}

function streamProps(force) {
  if (!player || !camera || !objects.length) return 0;
  if (!_spatialReady) rebuildSpatialIndex();

  // Small maps: do nothing. Native frustum culling is enough.
  if (objects.length < SPATIAL.streamMinProps) {
    _lastStreamInScene = objects.length;
    return _lastStreamInScene;
  }

  _streamTick++;
  if (!force && (_streamTick % SPATIAL.period) !== 0) return _lastStreamInScene;

  const enterPlanes = frustumPlanes(SPATIAL.enterPad);
  const exitPlanes = frustumPlanes(SPATIAL.exitPad);
  let inScene = 0;

  for (let i = 0; i < objects.length; i++) {
    const o = objects[i];
    if (o.dead || !o.mesh || o.batched) continue;   // js/batch.js draws those

    if (o.falling) {
      if (!o.mesh.parent) scene.add(o.mesh);
      o._streamed = true;
      inScene++;
      continue;
    }

    // Sub-pixel at this camera height — skip entirely (late-game de-clutter)
    const apparent = Math.max(o.r, (o.h || 4) * 0.45);
    if (apparent < camera.position.y * 0.011 && !o.falling) {
      if (o.mesh.parent) scene.remove(o.mesh);
      o._streamed = false;
      continue;
    }

    const rad = Math.max(o.r * 1.5, (o.h || 4) * 0.6, 6);
    _sphere.center.set(o.x, (o.baseY||0) + (o.h || 8) * 0.4, o.z);
    _sphere.radius = rad;

    const on = o._streamed
      ? sphereHitsPlanes(exitPlanes)
      : sphereHitsPlanes(enterPlanes);

    if (!on) {
      if (o.mesh.parent) scene.remove(o.mesh);
      o._streamed = false;
      continue;
    }
    if (!o.mesh.parent) scene.add(o.mesh);
    o._streamed = true;
    inScene++;
  }

  _lastStreamInScene = inScene;
  return inScene;
}

function countStreamedProps() {
  let n = 0;
  for (let i = 0; i < objects.length; i++) {
    if (!objects[i].dead && objects[i].mesh && objects[i].mesh.parent) n++;
  }
  return n;
}

function countFullLodProps() { return countStreamedProps(); }

function countSceneMeshes() {
  let n = 0;
  if (scene.traverseVisible) scene.traverseVisible(o => { if (o.isMesh) n++; });
  else scene.traverse(o => { if (o.isMesh && o.visible) n++; });
  return n;
}
