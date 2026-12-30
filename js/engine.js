// Renderer / scene / static ground.
// Tablet goal: match “Minecraft can run here” expectation as closely as Safari allows.
// Native Metal (Minecraft) ≠ WebGL in a browser tab — we still have zero excuse to
// thrash the GPU with rebuilds, fog, shadows, or 2× resolution.

const renderer = new THREE.WebGLRenderer({
  antialias: false,
  powerPreference: 'high-performance',
  alpha: false,
  stencil: true,        // hole mouths cut the ground open (see holeLayer)
  depth: true,
  // lowp is enough for our unlit materials on A9X
  precision: GFX.lowEnd ? 'mediump' : 'highp',
});
renderer.setPixelRatio(GFX.pixelRatio);
renderer.outputEncoding = THREE.sRGBEncoding;
renderer.shadowMap.enabled = false;
renderer.sortObjects = false; // skip transparent sort — big win with many meshes
if (renderer.debug) renderer.debug.checkShaderErrors = false;

const frameEl = document.getElementById('frame');
frameEl.appendChild(renderer.domElement);
renderer.domElement.style.width = '100%';
renderer.domElement.style.height = '100%';
renderer.domElement.style.display = 'block';

renderer.domElement.addEventListener('webglcontextlost', e => {
  e.preventDefault(); location.reload();
});

const scene = new THREE.Scene();
// A hole's mouth writes its own stencil number; its pit draws only on that
// number, and everything lying flat on the ground only where there is none.
// sortObjects is off, so renderOrder does nothing: draw order is scene order,
// and this group is added first so every mouth is down before anything else.
const holeLayer = new THREE.Group();
scene.add(holeLayer);
/** Draw this material only where stencil holds `ref` (0 = no hole there). */
function drawAtStencil(mat, ref) {
  mat.stencilWrite = true;   // turns the test on; the default ops keep the value
  mat.stencilFunc = THREE.EqualStencilFunc;
  mat.stencilRef = ref;
  return mat;
}
const camera = new THREE.PerspectiveCamera(55, 16 / 9, 1, 5000);

const FRAME = { w: 0, h: 0, x: 0, y: 0 };
function layoutFrame() {
  const r = frameEl.getBoundingClientRect();
  FRAME.w = Math.round(r.width);
  FRAME.h = Math.round(r.height);
  FRAME.x = Math.round(r.left);
  FRAME.y = Math.round(r.top);
  const s = GFX.renderScale || 1;
  renderer.setSize(
    Math.max(1, Math.round(FRAME.w * s)),
    Math.max(1, Math.round(FRAME.h * s)),
    false);
  camera.aspect = FRAME.w / Math.max(1, FRAME.h);
  camera.fov = FRAME.w >= FRAME.h ? 55 : 70;
  camera.updateProjectionMatrix();
}
layoutFrame();

// One cheap light. MeshBasic materials ignore lights; Lambert still uses this.
// Dual lights (hemi+sun) roughly double Lambert cost — keep a single hemi on tablet.
const hemi = new THREE.HemisphereLight(0xcfe8ff, 0x7a9a6a, 1.05);
scene.add(hemi);
const sun = new THREE.DirectionalLight(0xfff2d8, GFX.lowEnd ? 0 : 1.0);
sun.castShadow = false;
if (!GFX.lowEnd) {
  scene.add(sun);
  scene.add(sun.target);
}

function applyEnvironment(level) {
  scene.background = new THREE.Color(level.sky);
  // No fog on tablet — per-pixel fog is free lag
  scene.fog = null;   // fog rejected: late game must stay clear on every device
  hemi.color.set(level.hemi[0]);
  hemi.groundColor.set(level.hemi[1]);
  hemi.intensity = level.hemi[2] * (GFX.lowEnd ? 1.15 : 1);
  if (!GFX.lowEnd) sun.color.set(level.sunColor);

  // Apply sky gradient class for CSS background gradient
  frameEl.classList.remove('sky-city', 'sky-island', 'sky-winter', 'sky-desert', 'sky-medieval');
  frameEl.classList.add('sky-' + level.id);

  // Rebuild palette material cache for this level (called ONCE per level, not per building)
  if (typeof rebuildPaletteCache === 'function') rebuildPaletteCache();
}

function canvasTex(w, h, draw) {
  const max = GFX.maxTexSize || 2048;
  const tw = Math.min(w, max), th = Math.min(h, max);
  const c = document.createElement('canvas');
  c.width = tw; c.height = th;
  const ctx = c.getContext('2d');
  if (tw !== w || th !== h) ctx.scale(tw / w, th / h);
  draw(ctx, w, h);
  const t = new THREE.CanvasTexture(c);
  t.encoding = THREE.sRGBEncoding;
  t.anisotropy = 1;
  // Mipmaps = extra GPU mem + gen cost; linear is fine for our look
  if (GFX.lowEnd) {
    t.generateMipmaps = false;
    t.minFilter = THREE.LinearFilter;
  } else {
    t.generateMipmaps = true;
    t.minFilter = THREE.LinearMipmapLinearFilter;
  }
  t.magFilter = THREE.LinearFilter;
  return t;
}

// ---- Blob shadow texture (baked radial gradient, shared across all props) ----
let blobShadowTexture = null;
function createBlobShadowTexture() {
  if (blobShadowTexture) return blobShadowTexture;
  const size = 256;
  blobShadowTexture = canvasTex(size, size, (g) => {
    // Clear to transparent
    g.fillStyle = 'rgba(0,0,0,0)';
    g.fillRect(0, 0, size, size);
    // Radial gradient: dark in center, fades to transparent at edges
    const grad = g.createRadialGradient(128, 128, 0, 128, 128, 120);
    grad.addColorStop(0, 'rgba(0,0,0,0.35)');
    grad.addColorStop(0.6, 'rgba(0,0,0,0.15)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
  });
  return blobShadowTexture;
}

// ---- Static ground (never rebuilt) ------------------------------------------
let ground = null;
let groundUnderlay = null;
let skirt = null;

function buildSkirt(level) {
  if (skirt) {
    scene.remove(skirt);
    skirt.children.forEach(m => m.geometry.dispose());
    if (skirt.children[0]) skirt.children[0].material.dispose();
  }
  // Skip skirt on tablet — 4 extra full-width planes for little gain
  if (GFX.lowEnd) { skirt = null; return; }
  const W = level.world, D = HOLE_DEPTH + 12;
  const mat = drawAtStencil(new THREE.MeshBasicMaterial({
    color: level.skirtColor || 0x5a4a3a, side: THREE.DoubleSide, fog: false,
  }), 0);
  skirt = new THREE.Group();
  for (const [x, z, ry] of [[0, -W, 0], [0, W, 0], [-W, 0, Math.PI / 2], [W, 0, Math.PI / 2]]) {
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(2 * W, D), mat);
    wall.position.set(x, -D / 2, z);
    wall.rotation.y = ry;
    skirt.add(wall);
  }
  scene.add(skirt);
}

function buildGround(level) {
  buildSkirt(level);
  if (ground) {
    scene.remove(ground);
    if (ground.material.map) ground.material.map.dispose();
    ground.material.dispose();
    if (ground.geometry) ground.geometry.dispose();
  }
  if (groundUnderlay) {
    scene.remove(groundUnderlay);
    groundUnderlay.material.dispose();
    groundUnderlay.geometry.dispose();
    groundUnderlay = null;
  }

  const gtex = level.createGroundTexture();
  gtex.repeat.set(1, 1);
  gtex.offset.set(0, 0);
  gtex.wrapS = THREE.ClampToEdgeWrapping;
  gtex.wrapT = THREE.ClampToEdgeWrapping;

  const W = level.world;
  // Underlay (huge soil-colored plane) handles the edge look — fog off for late-game clarity.
  ground = new THREE.Mesh(
    new THREE.PlaneGeometry(2 * W, 2 * W, 1, 1),
    drawAtStencil(new THREE.MeshBasicMaterial({ map: gtex, fog: false }), 0));
  ground.rotation.x = -Math.PI / 2;
  ground.matrixAutoUpdate = false;
  ground.updateMatrix();
  ground.frustumCulled = false;
  scene.add(ground);

  // Huge plain underlay past the map edge — kills the "island in void" look
  // when the camera is high. Same hue as skirt / soil, fogs into sky.
  const underColor = level.skirtColor != null ? level.skirtColor
    : (level.soil && level.soil[1] ? parseInt(String(level.soil[1]).replace('#', ''), 16) : 0x3a4450);
  const UW = Math.max(W * 6, 4000);
  groundUnderlay = new THREE.Mesh(
    new THREE.PlaneGeometry(UW, UW, 1, 1),
    drawAtStencil(new THREE.MeshBasicMaterial({ color: underColor, fog: false }), 0));
  groundUnderlay.rotation.x = -Math.PI / 2;
  groundUnderlay.position.y = -0.4;
  groundUnderlay.matrixAutoUpdate = false;
  groundUnderlay.updateMatrix();
  groundUnderlay.frustumCulled = false;
  scene.add(groundUnderlay);

  refreshGround(true);
}

// API no-op — hole mouths cut the opening with the stencil (hole.js)
function refreshGround() {}
