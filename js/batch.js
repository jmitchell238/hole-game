// Draws every kit item (js/kit.js) in bulk: one InstancedMesh per variant, and
// one flat sun shadow per variant that shares the same positions.
//
// An item's o.mesh is a real mesh that is never in the scene. The rules move and
// tilt it as always; each frame the batch copies the matrices of the items in
// view. Nothing here changes where an item is or whether it can be eaten.
//
// An item in the way of the view of the player's hole does not move: the part
// over the hole is drawn see-through (KIT_SEE_MAT, kit.js). Its shadow stays.

const SHADOW_SLOPE = { x: 0.62, z: 0.2 };          // how far a shadow reaches per unit of height
const SHADOW_COLOR = 0x101a3a, SHADOW_ALPHA = 0.3;
const CLUTTER_KEEP_LITE = 0.6;     // share of clutter kept in Performance mode
// Smaller than this share of the camera's height is a speck: not drawn. A small
// thing seen from far up loses its shadow a little earlier.
const SPECK = { perf: 0.015, mobile: 0.0125, desktop: 0.011 };
const SHADOW_SPECK = 1.8;
// An item's shapes from near to far (KIT_KINDS in kit.js), and the radius on
// screen, in page pixels, under which it changes to the next one. Performance
// mode draws less than one dot for every two page pixels, so it changes early:
// what a shape leaves out is never more than about five dots wide.
const SHAPES = {
  perf: { solid: ['flat', 'flat1', 'flat2', 'flat3'], under: [75, 42, 24] },
  high: { solid: ['full', 'lite', 'tiny'], shadow: ['shadow', 'shadow', 'tinyShadow'], under: [12, 6] },
};
const NEW_SHAPES = 2;              // most shapes made in one frame, so that nothing stalls
const SEE_HEIGHT = 14;             // only taller things can hide the hole
const SEE_WINDOW = 1.25;           // radius of the see-through window, in hole radii
const SEE_IN = 9, SEE_OUT = 5;     // how fast it turns see-through and solid again

let _batchGroup = null;
let _batches = [];                 // { item, variant, list, solid, shadow, level }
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
    ${KIT_SWING_GLSL}
    void main() {
      vec4 p = vec4(position, 1.0);
      ${KIT_SWING_POINT}p.xy = ${KIT_PIVOT} + kitTurn(p.xy - ${KIT_PIVOT});
      p = instanceMatrix * p;
      // Anything below ground folds up to nothing, so a falling item's shadow shrinks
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
    b.solid = b.shadow = b.inst = null;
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
    b = { item, variant, list: [], solid: null, shadow: null, inst: null };
    _batchOf.set(key, b);
    _batches.push(b);
  }
  o.batched = true;
  o.tint = tintHex === undefined ? null : litColor(hexToLinear(tintHex));
  o._fade = 0;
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

/** Hand the batch's per-copy numbers (aInst, kit.js) to the shapes it draws now.
 *  Made only for things that walk or have been see-through. Shapes are kept from
 *  match to match, so one left over from before is taken off. */
function _dress(b) {
  if (!b.inst && b.solid.geometry.getAttribute('swing')) _makeInst(b);
  for (const mesh of [b.solid, b.shadow]) {
    if (!mesh) continue;
    if (b.inst) mesh.geometry.setAttribute('aInst', b.inst);
    else if (mesh.geometry.getAttribute('aInst')) mesh.geometry.deleteAttribute('aInst');
  }
}
function _makeInst(b) {
  b.inst = new THREE.InstancedBufferAttribute(new Float32Array(b.solid.instanceMatrix.count * 2), 2);
  b.inst.setUsage(THREE.DynamicDrawUsage);
}

/** Make the see-through shader ready with the rest, not in the middle of a match. */
function _warmSeeThrough() {
  const im = _batches[0].solid, plain = im.material;
  im.material = GFX.lowEnd ? KIT_FLAT_SEE_MAT : KIT_SEE_MAT;
  renderer.compile(scene, camera);
  im.material = plain;
}

function _buildBatches() {
  _dropBatchMeshes();
  _batchDirty = false;
  _batchGroup = new THREE.Group();
  _batchGroup.matrixAutoUpdate = false;
  const shapes = GFX.lowEnd ? SHAPES.perf : SHAPES.high, sun = sunShadowsOn();
  if (GFX.lowEnd) kitFlatLight();
  const tops = new Map();                 // stack -> height of its highest slice
  for (const b of _batches) for (const o of b.list)
    if (o.stackId) tops.set(o.stackId, Math.max(tops.get(o.stackId) || 0, o.baseY + o.h));
  for (const b of _batches) {
    const n = b.list.length;
    b.level = 0;
    b.solid = _instanced(kitGeometry(b.item, b.variant, shapes.solid[0]), GFX.lowEnd ? KIT_FLAT_MAT : KIT_MAT, n);
    const colors = new Float32Array(n * 3).fill(1);
    b.solid.instanceColor = new THREE.InstancedBufferAttribute(colors, 3);
    b.tinted = b.list.some(o => o.tint);
    if (b.tinted) b.solid.instanceColor.setUsage(THREE.DynamicDrawUsage);
    _batchGroup.add(b.solid);
    if (sun) {
      b.shadow = _instanced(kitGeometry(b.item, b.variant, shapes.shadow[0]), SHADOW_MAT, n, b.solid.instanceMatrix);
      _batchGroup.add(b.shadow);
    }
    _dress(b);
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
  _warmSeeThrough();
}

const _bFrustum = new THREE.Frustum();
const _bView = new THREE.Matrix4();
const _bPlanes = new Float32Array(24);
const _sight = { on: false, x: 0, z: 0, ux: 0, uz: 0, d: 1, y: 0, r: 0 };

/** Does this item stand between the camera and the player's hole? */
function _hidesHole(o) {
  if (o.r <= _sight.r || canEatR(_sight.r, o.r)) return false;     // food stays solid
  const dx = o.x - _sight.x, dz = o.z - _sight.z;
  const along = dx * _sight.ux + dz * _sight.uz;   // from the hole towards the camera
  if (along <= 0 || along > _sight.d + o.r) return false;
  const window = _sight.r * SEE_WINDOW;
  if (Math.abs(dx * _sight.uz - dz * _sight.ux) > o.r + window) return false;
  // Taller than the line of sight where its nearest side comes to the window.
  // Only a rough test: the shader decides pixel by pixel.
  return o._top > _sight.y * Math.max(0, along - o.r - window) / _sight.d;
}

/** Send numbers from..to of a buffer, and whatever is still waiting, to the
 *  graphics chip. three.js sets the count back to -1 once it has done so. */
function _upload(attr, from, to) {
  const u = attr.updateRange;
  if (u.count > 0) { from = Math.min(from, u.offset); to = Math.max(to, u.offset + u.count); }
  u.offset = from; u.count = to - from;
  attr.needsUpdate = true;
}

const _slot = new Float32Array(16);       // rounds like the buffers, to compare with them
/** Put _slot[0..size] into a buffer at `at`. Returns whether that changed it. */
function _write(out, at, size) {
  let changed = false;
  for (let j = 0; j < size; j++)
    if (out[at + j] !== _slot[j]) { out[at + j] = _slot[j]; changed = true; }
  return changed;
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
    KIT_SEE.seeEye.value.copy(camera.position);
    KIT_SEE.seeHole.value.set(player.x, player.z, player.r * SEE_WINDOW);
  }
  const shapes = GFX.lowEnd ? SHAPES.perf : SHAPES.high, under = shapes.under;
  const lean = GFX.lowEnd ? 0 : 0.5;               // the middle of item and shadow together
  const shx = SHADOW_SLOPE.x * lean, shz = SHADOW_SLOPE.z * lean;
  const kIn = 1 - Math.exp(-SEE_IN * dt), kOut = 1 - Math.exp(-SEE_OUT * dt);
  const blobM = _blobs ? _blobs.instanceMatrix.array : null;
  let blobN = 0, drawn = 0, toMake = NEW_SHAPES;
  let blobFrom = Infinity, blobTo = 0;

  for (let bi = 0; bi < _batches.length; bi++) {
    const b = _batches[bi], list = b.list;
    const out = b.solid.instanceMatrix.array, col = b.solid.instanceColor.array;
    // Every copy has the same size, so size is judged once
    const seenSize = Math.max(b.item.stats.r, b.item.stats.h * 0.45);
    const speck = seenSize < smallest, shaded = seenSize >= smallest * SHADOW_SPECK;
    const px = seenSize * pxPerUnit;
    let level = b.level;                           // with some slack, so it never flickers
    while (level < under.length && px < under[level]) level++;
    while (level > 0 && px > under[level - 1] * 1.1) level--;
    if (level !== b.level && (b.item.variants[b.variant][shapes.solid[level]] || toMake-- > 0)) {
      b.level = level;
      b.solid.geometry = kitGeometry(b.item, b.variant, shapes.solid[level]);
      if (b.shadow) b.shadow.geometry = kitGeometry(b.item, b.variant, shapes.shadow[level]);
      _dress(b);
    }
    // Most things stand still, so only the slots that changed are sent
    let n = 0, from = Infinity, to = 0, colFrom = Infinity, colTo = 0;
    let instFrom = Infinity, instTo = 0, seeing = false;
    for (let i = 0; i < list.length; i++) {
      const o = list[i];
      if (o.dead) {                                // eaten for good: close the gap
        list[i] = list[list.length - 1]; list.pop(); i--;
        continue;
      }
      const mesh = o.mesh, moving = o.falling || o._teetering || o.settling;

      // See-through while in the way of the view. Food, and anything going over
      // a rim, is solid at once
      if (o._fade > 0 || (_sight.on && o._top > SEE_HEIGHT)) {
        if (!_sight.on || moving || canEatR(_sight.r, o.r) || o.r <= _sight.r) o._fade = 0;
        else {
          const want = _hidesHole(o) ? 1 : 0;
          if (o._fade !== want) {
            o._fade += (want - o._fade) * (want ? kIn : kOut);
            if (Math.abs(want - o._fade) < 0.004) o._fade = want;
          }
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
      const e = mesh.matrix.elements;
      _slot.set(e);
      if (_write(out, n * 16, 16)) { if (n < from) from = n; to = n + 1; }
      if (b.tinted) {
        const t = o.tint;
        _slot[0] = t ? t[0] : 1; _slot[1] = t ? t[1] : 1; _slot[2] = t ? t[2] : 1;
        if (_write(col, n * 3, 3)) { if (n < colFrom) colFrom = n; colTo = n + 1; }
      }
      if (o._fade > 0) {
        seeing = true;
        if (!b.inst) { _makeInst(b); _dress(b); }
      }
      if (b.inst) {                                // slots change hands, so every one is looked at
        _slot[0] = o._fade; _slot[1] = o.stride || 0;
        if (_write(b.inst.array, n * 2, 2)) { if (n < instFrom) instFrom = n; instTo = n + 1; }
      }
      n++;
      if (blobM && shaded && !moving && o.baseY < 0.5) {
        _slot.fill(0);
        _slot[0] = _slot[5] = _slot[10] = o.r;
        _slot[12] = e[12]; _slot[13] = 0.08; _slot[14] = e[14]; _slot[15] = 1;
        if (_write(blobM, blobN * 16, 16)) { if (blobN < blobFrom) blobFrom = blobN; blobTo = blobN + 1; }
        blobN++;
      }
    }
    b.solid.count = n;
    b.solid.visible = n > 0;
    if (b.shadow) { b.shadow.count = n; b.shadow.visible = n > 0 && shaded; }
    if (to) _upload(b.solid.instanceMatrix, from * 16, to * 16);
    if (colTo) _upload(b.solid.instanceColor, colFrom * 3, colTo * 3);
    if (instTo) _upload(b.inst, instFrom * 2, instTo * 2);
    b.solid.material = GFX.lowEnd ? (seeing ? KIT_FLAT_SEE_MAT : KIT_FLAT_MAT) : (seeing ? KIT_SEE_MAT : KIT_MAT);
    drawn += n;
  }
  if (_blobs) {
    _blobs.count = blobN;
    _blobs.visible = blobN > 0;
    if (blobTo) _upload(_blobs.instanceMatrix, blobFrom * 16, blobTo * 16);
  }
  _batchDrawn = drawn;
}
