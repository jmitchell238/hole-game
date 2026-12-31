// Draws every kit item (js/kit.js) in bulk: one InstancedMesh per variant, and
// one flat sun shadow per variant that shares the same positions.
//
// An item's o.mesh is a real mesh that is never in the scene. The rules move and
// tilt it as always; each frame the batch copies the matrices of the items in
// view. Nothing here changes where an item is or whether it can be eaten.

const SHADOW_SLOPE = { x: 0.62, z: 0.2 };          // how far a shadow reaches per unit of height
const SHADOW_COLOR = 0x101a3a, SHADOW_ALPHA = 0.3;
const CLUTTER_KEEP_LITE = 0.6;     // share of clutter kept in Performance mode
// Smaller than this share of the camera's height is a speck: not drawn. A small
// thing seen from far up loses its shadow a little earlier.
const SPECK = { perf: 0.015, mobile: 0.0125, desktop: 0.011 };
const SHADOW_SPECK = 1.8;
const LITE_PX = 8;                 // items under this radius on screen use the cheap shape
const CLEAR_HEIGHT = 14;           // only taller things can hide the hole
const CLEAR_STUB = 3;              // how much stays above ground when one sinks away
const CLEAR_IN = 9, CLEAR_OUT = 5; // how fast it sinks and comes back

let _batchGroup = null;
let _batches = [];                 // { item, variant, list, solid, shadow }
let _batchOf = new Map();          // 'name#variant' -> batch
let _batchDirty = false;
let _batchCount = 0;               // items added this match
let _blobs = null;                 // round shadows for Performance mode
let _batchDrawn = 0;               // items drawn last frame

const SHADOW_MAT = new THREE.ShaderMaterial({
  uniforms: {
    slope: { value: new THREE.Vector2(SHADOW_SLOPE.x, SHADOW_SLOPE.z) },
    color: { value: new THREE.Color(SHADOW_COLOR) },
    alpha: { value: SHADOW_ALPHA },
  },
  vertexShader: `
    uniform vec2 slope;
    void main() {
      vec4 p = instanceMatrix * vec4(position, 1.0);
      // Anything below ground folds up to nothing, so a sinking item's shadow shrinks
      if (p.y < -0.05) p.xz = instanceMatrix[3].xz;
      p.xz += slope * max(p.y, 0.0);
      p.y = 0.06;
      gl_Position = projectionMatrix * viewMatrix * p;
    }`,
  fragmentShader: `
    uniform vec3 color; uniform float alpha;
    void main() { gl_FragColor = vec4(color, alpha); }`,
  // Faces turned to the sun cover the whole outline once; the others add nothing
  transparent: true, depthWrite: false, side: THREE.FrontSide,
  polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4,
});
// Only on open ground, and once per pixel: the first shadow marks the pixel, so
// overlapping shadows do not add up. Hole numbers stay below 200 (hole.js).
drawAtStencil(SHADOW_MAT, 0);
SHADOW_MAT.stencilZPass = THREE.DecrementWrapStencilOp;

function sunShadowsOn() { return !GFX.lowEnd && SAVE.sunShadows !== false; }

/** Forget the last match's items. Call before a level is populated. */
function batchReset() {
  _dropBatchMeshes();
  _batches = [];
  _batchOf.clear();
  _batchCount = 0;
  _batchDirty = false;
}

function _dropBatchMeshes() {
  if (_batchGroup) scene.remove(_batchGroup);
  _batchGroup = null;
  for (const b of _batches) {
    if (b.solid) b.solid.dispose();       // positions only; the shapes are kept
    b.solid = b.shadow = null;
  }
  if (_blobs) { _blobs.dispose(); _blobs = null; }
}

/** Draw the batches again from scratch (quality or shadow setting changed). */
function batchRebuild() { if (_batches.length) _batchDirty = true; }

/** Take over the drawing of one item. o.mesh came from kitMesh(). */
function batchAdd(o, item, variant, tintHex) {
  const key = item.name + '#' + variant;
  let b = _batchOf.get(key);
  if (!b) {
    b = { item, variant, list: [], solid: null, shadow: null };
    _batchOf.set(key, b);
    _batches.push(b);
  }
  o.batched = true;
  o.tint = tintHex === undefined ? null : litColor(hexToLinear(tintHex));
  o._sink = 0;
  o._top = o.baseY + o.h;
  o._reach = Math.hypot(o.r, o.h / 2) + (GFX.lowEnd ? 0 : o.h * 0.35);
  b.list.push(o);
  _batchCount++;
  _batchDirty = true;
}

function _instanced(geo, mat, n, matrices) {
  const im = new THREE.InstancedMesh(geo, mat, matrices ? 0 : n);
  if (matrices) im.instanceMatrix = matrices;
  else im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  im.frustumCulled = false;               // culled item by item instead
  im.matrixAutoUpdate = false;
  im.count = 0;
  return im;
}

function _buildBatches() {
  _dropBatchMeshes();
  _batchDirty = false;
  _batchGroup = new THREE.Group();
  _batchGroup.matrixAutoUpdate = false;
  const kind = GFX.lowEnd ? 'lite' : 'full', sun = sunShadowsOn();
  const tops = new Map();                 // stack -> height of its highest slice
  for (const b of _batches) for (const o of b.list)
    if (o.stackId) tops.set(o.stackId, Math.max(tops.get(o.stackId) || 0, o.baseY + o.h));
  for (const b of _batches) {
    const n = b.list.length;
    b.far = false;
    b.solid = _instanced(kitGeometry(b.item, b.variant, kind), KIT_MAT, n);
    const colors = new Float32Array(n * 3).fill(1);
    b.solid.instanceColor = new THREE.InstancedBufferAttribute(colors, 3);
    b.tinted = b.list.some(o => o.tint);
    if (b.tinted) b.solid.instanceColor.setUsage(THREE.DynamicDrawUsage);
    _batchGroup.add(b.solid);
    if (sun) {
      b.shadow = _instanced(kitGeometry(b.item, b.variant, 'shadow'), SHADOW_MAT, n, b.solid.instanceMatrix);
      _batchGroup.add(b.shadow);
    }
    for (const o of b.list) if (o.stackId) o._top = tops.get(o.stackId);
  }
  if (!sun && SAVE.sunShadows !== false) {
    const geo = new THREE.PlaneGeometry(2.6, 2.6);
    geo.rotateX(-Math.PI / 2);
    _blobs = _instanced(geo, drawAtStencil(new THREE.MeshBasicMaterial({
      map: createBlobShadowTexture(), transparent: true, depthWrite: false, fog: false,
    }), 0), _batchCount);
    _batchGroup.add(_blobs);
  }
  scene.add(_batchGroup);
}

const _bFrustum = new THREE.Frustum();
const _bView = new THREE.Matrix4();
const _bPlanes = new Float32Array(24);
const _sight = { on: false, x: 0, z: 0, ux: 0, uz: 0, d: 1, y: 0, r: 0 };

/** Does this item stand between the camera and the player's hole? */
function _hidesHole(o) {
  if (o.r <= _sight.r) return false;               // food stays in sight
  const dx = o.x - _sight.x, dz = o.z - _sight.z;
  const along = dx * _sight.ux + dz * _sight.uz;   // from the hole towards the camera
  if (along <= 0 || along > _sight.d + o.r) return false;
  if (Math.abs(dx * _sight.uz - dz * _sight.ux) > o.r + _sight.r * 0.9) return false;
  return o._top > _sight.y * along / _sight.d;     // taller than the line of sight there
}

/** Copy what is in view into the batches. Call after the camera has moved. */
function batchDraw(dt) {
  if (!_batches.length) { _batchDrawn = 0; return; }
  if (_batchDirty) _buildBatches();

  camera.updateMatrixWorld();
  _bView.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  _bFrustum.setFromProjectionMatrix(_bView);
  for (let i = 0; i < 6; i++) {
    const p = _bFrustum.planes[i];
    _bPlanes[i * 4] = p.normal.x; _bPlanes[i * 4 + 1] = p.normal.y;
    _bPlanes[i * 4 + 2] = p.normal.z; _bPlanes[i * 4 + 3] = p.constant;
  }
  const free = !player || (currentLevel && currentLevel.freeCam);
  const smallest = free ? 0 : camera.position.y *
    (GFX.lowEnd ? SPECK.perf : GFX.mobile ? SPECK.mobile : SPECK.desktop);
  const pxPerUnit = free ? Infinity : FRAME.h / (2 * Math.tan(camera.fov * Math.PI / 360) *
    camera.position.distanceTo(player.wall.position));
  _sight.on = !free;
  if (_sight.on) {
    const cx = camera.position.x - player.x, cz = camera.position.z - player.z;
    const d = Math.max(1, Math.hypot(cx, cz));
    _sight.x = player.x; _sight.z = player.z; _sight.ux = cx / d; _sight.uz = cz / d;
    _sight.d = d; _sight.y = camera.position.y; _sight.r = player.r;
  }
  const lean = GFX.lowEnd ? 0 : 0.5;               // the middle of item and shadow together
  const shx = SHADOW_SLOPE.x * lean, shz = SHADOW_SLOPE.z * lean;
  const kIn = 1 - Math.exp(-CLEAR_IN * dt), kOut = 1 - Math.exp(-CLEAR_OUT * dt);
  const blobM = _blobs ? _blobs.instanceMatrix.array : null;
  let blobN = 0, drawn = 0;

  for (let bi = 0; bi < _batches.length; bi++) {
    const b = _batches[bi], list = b.list;
    const out = b.solid.instanceMatrix.array, col = b.solid.instanceColor.array;
    // Every copy has the same size, so size is judged once
    const seenSize = Math.max(b.item.stats.r, b.item.stats.h * 0.45);
    const speck = seenSize < smallest, shaded = seenSize >= smallest * SHADOW_SPECK;
    if (!GFX.lowEnd) {                             // with some slack, so it never flickers
      const px = seenSize * pxPerUnit;
      if (b.far ? px > LITE_PX * 1.1 : px < LITE_PX) {
        b.far = !b.far;
        b.solid.geometry = kitGeometry(b.item, b.variant, b.far ? 'lite' : 'full');
      }
    }
    let n = 0;
    for (let i = 0; i < list.length; i++) {
      const o = list[i];
      if (o.dead) {                                // eaten for good: close the gap
        list[i] = list[list.length - 1]; list.pop(); i--;
        continue;
      }
      const mesh = o.mesh, moving = o.falling || o._teetering || o.settling;

      // Sink out of the way of the view, and come back
      if (_sight.on && o._top > CLEAR_HEIGHT) {
        const want = !moving && _hidesHole(o) ? 1 : 0;
        if (o._sink !== want) {
          o._sink += (want - o._sink) * (want ? kIn : kOut);
          if (Math.abs(want - o._sink) < 0.004) o._sink = want;
        }
      }

      if (!moving) {
        if (speck) continue;
        const x = mesh.position.x + o.h * shx, y = mesh.position.y + o.h * 0.5, z = mesh.position.z + o.h * shz;
        const reach = -o._reach;
        let seen = true;
        for (let p = 0; p < 24; p += 4)
          if (_bPlanes[p] * x + _bPlanes[p + 1] * y + _bPlanes[p + 2] * z + _bPlanes[p + 3] < reach) { seen = false; break; }
        if (!seen) continue;
      }

      if (mesh.matrixAutoUpdate) mesh.updateMatrix();
      const e = mesh.matrix.elements, at = n * 16;
      for (let j = 0; j < 16; j++) out[at + j] = e[j];
      if (o._sink > 0) out[at + 13] -= o._sink * (o._top - CLEAR_STUB);
      if (b.tinted) {
        const t = o.tint, c = n * 3;
        if (t) { col[c] = t[0]; col[c + 1] = t[1]; col[c + 2] = t[2]; }
        else col[c] = col[c + 1] = col[c + 2] = 1;
      }
      n++;
      if (blobM && shaded && !moving && o.baseY < 0.5) {
        const q = blobN * 16;
        blobM.fill(0, q, q + 16);
        blobM[q] = blobM[q + 5] = blobM[q + 10] = o.r;
        blobM[q + 12] = e[12]; blobM[q + 13] = 0.08; blobM[q + 14] = e[14]; blobM[q + 15] = 1;
        blobN++;
      }
    }
    b.solid.count = n;
    b.solid.visible = n > 0;
    if (b.shadow) { b.shadow.count = n; b.shadow.visible = n > 0 && shaded; }
    if (n) {
      const im = b.solid.instanceMatrix;
      im.updateRange.count = n * 16; im.needsUpdate = true;
      if (b.tinted) { b.solid.instanceColor.updateRange.count = n * 3; b.solid.instanceColor.needsUpdate = true; }
    }
    drawn += n;
  }
  if (_blobs) {
    _blobs.count = blobN;
    _blobs.visible = blobN > 0;
    _blobs.instanceMatrix.updateRange.count = blobN * 16;
    _blobs.instanceMatrix.needsUpdate = true;
  }
  _batchDrawn = drawn;
}
