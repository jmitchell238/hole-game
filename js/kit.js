// The item kit: every item is one geometry with its colors stored in the
// corners, drawn with one shared material. js/batch.js draws them in bulk.
//
// Units: a person is 10 tall. y is up, ground is y = 0. Building fronts face +z,
// vehicles point along +x. `y` is always the BOTTOM of a part; rx/ry/rz turn a
// part about its own middle. Colors are ordinary hex (0xrrggbb).
//
// opts for every part: { rx, ry, rz, tint, swing }
//   swing: { x, y, a }  a leg or an arm: as the item walks, the part turns about
//               the point (x, y) of the item (z axis) by up to `a` radians each
//               way. a > 0 goes forward first, a < 0 back first.
//   tint: true  the part takes the item's paint color; its own color then only
//               shades the paint, so use 0xffffff (or a grey for a darker shade).

const KIT = {};            // name -> { name, stats, variants, tints, clutter }

const _hexCache = new Map();
/** sRGB hex to linear [r, g, b], the space the lighting works in. */
function hexToLinear(hex) {
  let c = _hexCache.get(hex);
  if (!c) {
    const f = v => { v /= 255; return v < 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
    c = [f(hex >> 16 & 255), f(hex >> 8 & 255), f(hex & 255)];
    _hexCache.set(hex, c);
  }
  return c;
}

// The sun and sky together light a surface a little past full strength, so no
// color starts brighter than this: white stays just under full white.
const LIGHTEST = 0.82;
/** A linear color, dimmed as a whole if it is too bright for the lights. */
function litColor(rgb) {
  const f = LIGHTEST / Math.max(LIGHTEST, rgb[0], rgb[1], rgb[2]);
  return f < 1 ? rgb.map(v => v * f) : rgb;
}

// Legs and arms (parts with `swing`, below) turn about their pivot by the
// item's stride, in the vertex shader. aInst is per copy (batch.js): how much it
// is see-through, and how far through its step. Where an item has neither, both
// read 0.
const KIT_SWING_GLSL = `
  attribute vec3 swing;    // pivot x, pivot y, how far it turns each way
  attribute vec2 aInst;    // see-through 0..1, stride in radians
  vec2 kitTurn(vec2 v) {
    float a = swing.z * sin(aInst.y), c = cos(a), s = sin(a);
    return vec2(c * v.x - s * v.y, s * v.x + c * v.y);
  }
`;
const KIT_SWING_POINT = 'if (swing.z != 0.0) ', KIT_PIVOT = 'swing.xy';

// The see-through round window (batch.js). A pixel is left out, in a screen-door
// pattern, when the ray from the camera through it meets the ground near the
// player's hole. No sorting, and what is left still hides what is behind it.
const SEE_KEEP = 0.3;                  // share of pixels left in the window
const KIT_SEE = {
  seeEye: { value: new THREE.Vector3() },        // the camera
  seeHole: { value: new THREE.Vector3() },       // x, z, radius of the window
};
const KIT_SEE_GLSL = `
  uniform vec3 seeEye; uniform vec3 seeHole;
  varying vec3 vSeeAt; varying float vSee;
  float kitDither2(vec2 p) { p = floor(p); return fract(p.x * 0.5 + p.y * p.y * 0.75); }
  void kitSeeThrough() {
    if (vSee <= 0.0 || vSeeAt.y >= seeEye.y) return;
    vec2 ground = seeEye.xz + (vSeeAt.xz - seeEye.xz) * (seeEye.y / (seeEye.y - vSeeAt.y));
    float window = 1.0 - smoothstep(seeHole.z * 0.8, seeHole.z * 1.2, distance(ground, seeHole.xy));
    float order = kitDither2(0.5 * gl_FragCoord.xy) * 0.25 + kitDither2(gl_FragCoord.xy) + 0.03125;
    if (order < vSee * window * ${(1 - SEE_KEEP).toFixed(3)}) discard;
  }
`;

// One material for every kit item. The tint only touches corners marked tint = 1.
// `see` is the same with the window in it: a batch uses it only while one of its
// items is in the way, so that nothing else pays for the discard.
function kitMaterial(see) {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, fog: false });
  mat.onBeforeCompile = shader => {
    shader.vertexShader = 'attribute float tint;\n' + KIT_SWING_GLSL +
      (see ? 'varying vec3 vSeeAt; varying float vSee;\n' : '') + shader.vertexShader
      .replace('#include <color_vertex>',
        `vColor = color;
        #ifdef USE_INSTANCING_COLOR
          vColor *= mix(vec3(1.0), instanceColor, tint);
        #endif`)
      .replace('#include <beginnormal_vertex>',
        `#include <beginnormal_vertex>
        ${KIT_SWING_POINT}objectNormal.xy = kitTurn(objectNormal.xy);`)
      .replace('#include <begin_vertex>',
        `#include <begin_vertex>
        ${KIT_SWING_POINT}transformed.xy = ${KIT_PIVOT} + kitTurn(transformed.xy - ${KIT_PIVOT});`);
    if (!see) return;
    Object.assign(shader.uniforms, KIT_SEE);
    shader.vertexShader = shader.vertexShader.replace('#include <project_vertex>',
      `#include <project_vertex>
      vec4 seeAt = vec4(transformed, 1.0);
      #ifdef USE_INSTANCING
        seeAt = instanceMatrix * seeAt;
      #endif
      vSeeAt = (modelMatrix * seeAt).xyz;
      vSee = aInst.x;`);
    shader.fragmentShader = KIT_SEE_GLSL + shader.fragmentShader.replace('void main() {', 'void main() {\n  kitSeeThrough();');
  };
  mat.customProgramCacheKey = () => see ? 'kit-see' : 'kit';
  return mat;
}
const KIT_MAT = kitMaterial(false), KIT_SEE_MAT = kitMaterial(true);

// Performance mode has the sky light only, and that depends on nothing but how
// far up a face looks. So its shapes carry that share beside the color (the
// fourth number) instead of a normal, and the corners do all of the work.
function kitFlatMaterial(see, uniforms) {
  return new THREE.ShaderMaterial({
    uniforms: see ? Object.assign({}, uniforms, KIT_SEE) : uniforms,
    vertexShader: `
      attribute vec4 color; attribute float tint;
      uniform vec3 sky; uniform vec3 ground;
      varying vec3 vShown;
      ${KIT_SWING_GLSL}
      ${see ? 'varying vec3 vSeeAt; varying float vSee;' : ''}
      void main() {
        vec3 c = color.rgb * mix(ground, sky, color.a);
        #ifdef USE_INSTANCING_COLOR
          c *= mix(vec3(1.0), instanceColor, tint);
        #endif
        c = min(c, 1.0);
        vShown = mix(1.055 * pow(c, vec3(0.41666)) - 0.055, c * 12.92, vec3(lessThan(c, vec3(0.0031308))));
        vec4 p = vec4(position, 1.0);
        ${KIT_SWING_POINT}p.xy = ${KIT_PIVOT} + kitTurn(p.xy - ${KIT_PIVOT});
        #ifdef USE_INSTANCING
          p = instanceMatrix * p;
        #endif
        ${see ? 'vSeeAt = (modelMatrix * p).xyz; vSee = aInst.x;' : ''}
        gl_Position = projectionMatrix * (modelViewMatrix * p);
      }`,
    fragmentShader: `
      varying vec3 vShown;
      ${see ? KIT_SEE_GLSL : ''}
      void main() {
        ${see ? 'kitSeeThrough();' : ''}
        gl_FragColor = vec4(vShown, 1.0);
      }`,
  });
}
const _skyLight = { sky: { value: new THREE.Color() }, ground: { value: new THREE.Color() } };
const KIT_FLAT_MAT = kitFlatMaterial(false, _skyLight), KIT_FLAT_SEE_MAT = kitFlatMaterial(true, _skyLight);
/** Take the level's sky light over (setLights in engine.js). */
function kitFlatLight() {
  KIT_FLAT_MAT.uniforms.sky.value.copy(hemi.color).multiplyScalar(hemi.intensity);
  KIT_FLAT_MAT.uniforms.ground.value.copy(hemi.groundColor).multiplyScalar(hemi.intensity);
}

// The shapes an item can have:
//   full    everything
//   lite    the cheap version
//   tiny    for an item a few pixels wide: the lite parts with fewer sides,
//           without the parts too small to make out
//   shadow, tinyShadow   outlines only
//   flat    lite for KIT_FLAT_MAT; flat1 to flat3 leave out more and more
// least: parts under this share of the item's size are left out. sides: most
// sides of anything round.
const KIT_KINDS = {
  full: {}, lite: { lite: true }, tiny: { lite: true, least: 0.3, sides: 4 },
  shadow: { lite: true, shadow: true }, tinyShadow: { lite: true, shadow: true, least: 0.3, sides: 4 },
  flat: { lite: true, flat: true }, flat1: { lite: true, flat: true, least: 0.08, sides: 8 },
  flat2: { lite: true, flat: true, least: 0.18, sides: 5 }, flat3: { lite: true, flat: true, least: 0.35, sides: 4 },
};

const KIT_FACES = {        // window walls: which way they look and run
  s: { n: [0, 0, 1], u: [1, 0, 0] }, n: { n: [0, 0, -1], u: [-1, 0, 0] },
  e: { n: [1, 0, 0], u: [0, 0, -1] }, w: { n: [-1, 0, 0], u: [0, 0, 1] },
};

/** Start an item. cfg: one of KIT_KINDS. */
function makeKit(cfg) {
  const { lite = false, shadow = false, flat = false, least = 0, sides = 99 } = cfg || {};
  let pos = [], nrm = [], col = [], tnt = [], swg = [];
  const ends = [];                      // where each part's corners stop
  const m = new THREE.Matrix4(), e = new THREE.Euler();
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3();

  // A part is collected as local triangles about its middle, then placed.
  let P = [], N = [], C = [];
  const begin = () => { P = []; N = []; C = []; };
  /** Flat triangle, corners anticlockwise seen from outside. */
  const tri = (p, q, r, color) => {
    a.set(...q).sub(b.set(...p)); c.set(...r).sub(b); n.crossVectors(a, c).normalize();
    P.push(...p, ...q, ...r);
    for (let i = 0; i < 3; i++) { N.push(n.x, n.y, n.z); C.push(color); }
  };
  const quad = (p, q, r, s, color) => { tri(p, q, r, color); tri(p, r, s, color); };
  /** Smooth triangle with its own corner normals. */
  const triN = (p, q, r, np, nq, nr, color) => {
    P.push(...p, ...q, ...r); N.push(...np, ...nq, ...nr); C.push(color, color, color);
  };
  /** Place the collected part: turn about its middle, stand its bottom on y. */
  const put = (x, midY, z, o) => {
    e.set((o && o.rx) || 0, (o && o.ry) || 0, (o && o.rz) || 0);
    m.makeRotationFromEuler(e);
    const t = o && o.tint ? 1 : 0;
    for (let i = 0; i < P.length; i += 3) {
      a.set(P[i], P[i + 1], P[i + 2]).applyMatrix4(m);
      pos.push(a.x + x, a.y + midY, a.z + z);
      a.set(N[i], N[i + 1], N[i + 2]).applyMatrix4(m);
      nrm.push(a.x, a.y, a.z);
      const rgb = t ? hexToLinear(C[i / 3]) : litColor(hexToLinear(C[i / 3]));
      col.push(rgb[0], rgb[1], rgb[2]); tnt.push(t);
      const w = o && o.swing;
      swg.push(w ? w.x : 0, w ? w.y : 0, w ? w.a : 0);
    }
    ends.push(tnt.length);
    return k;
  };
  /** Leave out the parts that are too small to make out at a few pixels. */
  const dropSmallParts = () => {
    const parts = ends.map((end, i) => ({ from: i ? ends[i - 1] : 0, end, lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9] }));
    const all = { lo: [1e9, 1e9, 1e9], hi: [-1e9, -1e9, -1e9] };
    const widest = p => {                       // size of a part's widest side
      const d = p.hi.map((v, j) => v - p.lo[j]).sort((q, r) => r - q);
      return Math.sqrt(d[0] * d[1]);
    };
    for (const p of parts) {
      for (let v = p.from * 3; v < p.end * 3; v++) {
        p.lo[v % 3] = Math.min(p.lo[v % 3], pos[v]); p.hi[v % 3] = Math.max(p.hi[v % 3], pos[v]);
      }
      p.size = widest(p);
      for (let j = 0; j < 3; j++) { all.lo[j] = Math.min(all.lo[j], p.lo[j]); all.hi[j] = Math.max(all.hi[j], p.hi[j]); }
    }
    parts.sort((p, q) => q.size - p.size);      // the biggest part always stays
    const limit = least * widest(all), keep = parts.filter((p, i) => !i || p.size >= limit);
    // Nothing floats: a tree keeps its trunk
    const height = all.hi[1] - all.lo[1], stands = p => p.lo[1] - all.lo[1] < height * 0.25;
    if (!keep.some(stands)) keep.push(parts.find(stands));
    const at = [];
    for (const p of keep) for (let v = p.from; v < p.end; v++) at.push(v);
    const of3 = list => at.flatMap(v => [list[v * 3], list[v * 3 + 1], list[v * 3 + 2]]);
    pos = of3(pos); nrm = of3(nrm); col = of3(col); swg = of3(swg); tnt = at.map(v => tnt[v]);
  };
  const wantBottom = y => !lite || y <= 0.01;   // undersides show when an item tips

  const k = {
    lite,

    box(w, h, d, color, x, y, z, o) {
      begin();
      const tp = o && o.taper !== undefined ? o.taper : 1;
      const bv = lite ? 0 : Math.min((o && o.bevel) || 0, h * 0.49, w * tp * 0.24, d * tp * 0.24);
      const top = o && o.topColor !== undefined ? o.topColor : color;
      const X = w / 2, Z = d / 2, H = h / 2, tX = X * tp, tZ = Z * tp;
      // sides run up to the bevel, the bevel leans in to the smaller top face
      const f = (h - bv) / h, sX = X + (tX - X) * f, sZ = Z + (tZ - Z) * f, sY = H - bv;
      const A = [-X, -H, Z], B = [X, -H, Z], Cc = [X, -H, -Z], D = [-X, -H, -Z];
      const a1 = [-sX, sY, sZ], b1 = [sX, sY, sZ], c1 = [sX, sY, -sZ], d1 = [-sX, sY, -sZ];
      quad(A, B, b1, a1, color); quad(B, Cc, c1, b1, color);
      quad(Cc, D, d1, c1, color); quad(D, A, a1, d1, color);
      const u = [-tX + bv, H, tZ - bv], v = [tX - bv, H, tZ - bv], s = [tX - bv, H, -tZ + bv], t = [-tX + bv, H, -tZ + bv];
      if (bv > 0) {
        quad(a1, b1, v, u, top); quad(b1, c1, s, v, top); quad(c1, d1, t, s, top); quad(d1, a1, u, t, top);
      }
      quad(u, v, s, t, top);
      if (wantBottom(y)) quad(D, Cc, B, A, color);
      return put(x, y + H, z, o);
    },

    cyl(rTop, rBottom, h, color, x, y, z, o) {
      begin();
      const big = Math.max(rTop, rBottom);
      const seg = Math.max(3, (o && o.seg) ? (lite ? Math.min(o.seg, 6, sides) : o.seg)
        : lite ? Math.min(big > 12 ? 10 : 6, sides) : big > 12 ? 20 : big > 4 ? 14 : big > 1.2 ? 10 : 6);
      const top = o && o.topColor !== undefined ? o.topColor : color;
      const H = h / 2, ny = (rBottom - rTop) / h, nl = Math.hypot(1, ny);
      const at = i => { const t = (i + 0.5) / seg * Math.PI * 2; return [Math.sin(t), Math.cos(t)]; };
      for (let i = 0; i < seg; i++) {
        const [s0, c0] = at(i), [s1, c1] = at(i + 1);
        const n0 = [s0 / nl, ny / nl, c0 / nl], n1 = [s1 / nl, ny / nl, c1 / nl];
        const p0 = [s0 * rBottom, -H, c0 * rBottom], p1 = [s1 * rBottom, -H, c1 * rBottom];
        const q0 = [s0 * rTop, H, c0 * rTop], q1 = [s1 * rTop, H, c1 * rTop];
        if (rBottom > 0) triN(p0, p1, rTop > 0 ? q1 : q0, n0, n1, n1, color);
        if (rTop > 0) triN(p0, q1, q0, n0, n1, n0, color);
        if (i === 0 || i === seg - 1) continue;    // the ends fan out from the first corner
        const [sf, cf] = at(0);
        if (rTop > 0) tri([sf * rTop, H, cf * rTop], q0, q1, top);
        if (rBottom > 0 && wantBottom(y)) tri([sf * rBottom, -H, cf * rBottom], p1, p0, color);
      }
      return put(x, y + H, z, o);
    },

    ball(r, color, x, y, z, o) {
      begin();
      const sx = (o && o.sx) || 1, sy = (o && o.sy) || 1, sz = (o && o.sz) || 1;
      const seg = Math.max(4, lite ? Math.min((o && o.seg) || 6, 6, sides) : (o && o.seg) || (r > 5 ? 12 : r > 2 ? 10 : 8));
      const rows = Math.max(3, Math.round(seg * 0.55));
      const pt = (i, j) => {
        const v = j / rows * Math.PI, t = i / seg * Math.PI * 2, s = Math.sin(v);
        const q = [Math.sin(t) * s, -Math.cos(v), Math.cos(t) * s];
        const nn = [q[0] / sx, q[1] / sy, q[2] / sz], l = Math.hypot(...nn) || 1;
        return [[q[0] * r * sx, q[1] * r * sy, q[2] * r * sz], [nn[0] / l, nn[1] / l, nn[2] / l]];
      };
      for (let j = least >= 0.15 ? 1 : 0; j < rows; j++) for (let i = 0; i < seg; i++) {   // small: open below
        const p = pt(i, j), q = pt(i + 1, j), s = pt(i + 1, j + 1), t = pt(i, j + 1);
        if (j > 0) triN(p[0], q[0], s[0], p[1], q[1], s[1], color);
        if (j < rows - 1) triN(p[0], s[0], t[0], p[1], s[1], t[1], color);
      }
      return put(x, y + r * sy, z, o);
    },

    gable(w, h, d, color, x, y, z, o) {
      begin();
      const over = (o && o.over) || 0, end = o && o.endColor !== undefined ? o.endColor : color;
      const X = w / 2 + over, Z = d / 2 + over, H = h / 2;
      const a0 = [-X, -H, Z], b0 = [X, -H, Z], c0 = [X, -H, -Z], d0 = [-X, -H, -Z], r0 = [-X, H, 0], r1 = [X, H, 0];
      quad(a0, b0, r1, r0, color); quad(c0, d0, r0, r1, color);
      tri(b0, c0, r1, end); tri(d0, a0, r0, end);
      if (wantBottom(y)) quad(d0, c0, b0, a0, end);
      return put(x, y + H, z, o);
    },

    hip(w, h, d, color, x, y, z, o) {
      begin();
      const over = (o && o.over) || 0, R = ((o && o.ridge) || 0) / 2;
      const X = w / 2 + over, Z = d / 2 + over, H = h / 2;
      const a0 = [-X, -H, Z], b0 = [X, -H, Z], c0 = [X, -H, -Z], d0 = [-X, -H, -Z], r0 = [-R, H, 0], r1 = [R, H, 0];
      if (R > 0) { quad(a0, b0, r1, r0, color); quad(c0, d0, r0, r1, color); }
      else { tri(a0, b0, r0, color); tri(c0, d0, r0, color); }
      tri(b0, c0, r1, color); tri(d0, a0, r0, color);
      if (wantBottom(y)) quad(d0, c0, b0, a0, color);
      return put(x, y + H, z, o);
    },

    prism(pts, h, color, x, y, z, o) {
      begin();
      let area = 0;
      for (let i = 0; i < pts.length; i++) {
        const p = pts[i], q = pts[(i + 1) % pts.length];
        area += p[1] * q[0] - p[0] * q[1];
      }
      const l = area < 0 ? pts.slice().reverse() : pts, H = h / 2;
      const top = o && o.topColor !== undefined ? o.topColor : color;
      for (let i = 0; i < l.length; i++) {
        const p = l[i], q = l[(i + 1) % l.length];
        quad([p[0], -H, p[1]], [q[0], -H, q[1]], [q[0], H, q[1]], [p[0], H, p[1]], color);
        if (i > 0 && i < l.length - 1) {
          tri([l[0][0], H, l[0][1]], [p[0], H, p[1]], [q[0], H, q[1]], top);
          if (wantBottom(y)) tri([l[0][0], -H, l[0][1]], [q[0], -H, q[1]], [p[0], -H, p[1]], color);
        }
      }
      return put(x, y + H, z, o);
    },

    /** Turned shape: [radius, height] points from bottom to top, heights from y. */
    lathe(prof, color, x, y, z, o) {
      begin();
      const big = Math.max(...prof.map(p => p[0]));
      const seg = Math.max(3, lite ? Math.min((o && o.seg) || 8, 8, sides) : (o && o.seg) || (big > 12 ? 20 : big > 3 ? 14 : 10));
      const H = prof[prof.length - 1][1] / 2;
      for (let j = 0; j < prof.length - 1; j++) {
        const [ra, ya] = prof[j], [rb, yb] = prof[j + 1], dr = rb - ra, dy = yb - ya, l = Math.hypot(dr, dy) || 1;
        for (let i = 0; i < seg; i++) {
          const t0 = i / seg * Math.PI * 2, t1 = (i + 1) / seg * Math.PI * 2;
          const s0 = Math.sin(t0), c0 = Math.cos(t0), s1 = Math.sin(t1), c1 = Math.cos(t1);
          const n0 = [s0 * dy / l, -dr / l, c0 * dy / l], n1 = [s1 * dy / l, -dr / l, c1 * dy / l];
          const p0 = [s0 * ra, ya - H, c0 * ra], p1 = [s1 * ra, ya - H, c1 * ra];
          const q0 = [s0 * rb, yb - H, c0 * rb], q1 = [s1 * rb, yb - H, c1 * rb];
          if (ra > 0) triN(p0, p1, rb > 0 ? q1 : q0, n0, n1, n1, color);
          if (rb > 0) triN(p0, q1, q0, n0, n1, n0, color);
        }
      }
      const cap = (r, h, up) => {
        if (r <= 0) return;
        for (let i = 1; i < seg - 1; i++) {
          const t0 = i / seg * Math.PI * 2, t1 = (i + 1) / seg * Math.PI * 2;
          const p = [Math.sin(t0) * r, h, Math.cos(t0) * r], q = [Math.sin(t1) * r, h, Math.cos(t1) * r];
          if (up) tri([0, h, r], p, q, color); else tri([0, h, r], q, p, color);
        }
      };
      cap(prof[prof.length - 1][0], H, true);
      if (wantBottom(y)) cap(prof[0][0], prof[0][1] - H, false);
      return put(x, y + H, z, o);
    },

    /** Window grid just proud of a wall. x, z: a point on the wall under the
     *  middle of the grid; y: bottom of the grid; w, h: size of the whole grid.
     *  lit: share of panes with the light on (0..1); litColor; frame: color of
     *  the panel behind the panes. In lite, one strip a row; in smaller shapes, fewer rows. */
    panes(face, opt, x, y, z) {
      if (shadow) return k;
      const F = KIT_FACES[face], { w, h, cols = 1, color = 0x3f8fc4 } = opt;
      const asked = opt.rows || 1, rows = least ? Math.min(asked, Math.round(1 / least)) : asked;
      const gap = (opt.gap !== undefined ? opt.gap : Math.min(w / cols, h / asked) * 0.25) * asked / rows;
      const lit = opt.lit !== undefined ? opt.lit : 0.12, litColor = opt.litColor || 0xffd97a;
      const plate = (u0, u1, v0, v1, out, c2) => {
        const pt = (u, v) => [F.u[0] * u + F.n[0] * out, v, F.u[2] * u + F.n[2] * out];
        quad(pt(u0, v0), pt(u1, v0), pt(u1, v1), pt(u0, v1), c2);
      };
      begin();
      if (opt.frame !== undefined && !lite)
        plate(-w / 2 - gap / 2, w / 2 + gap / 2, -gap / 2, h + gap / 2, 0.12, opt.frame);
      const n2 = lite ? 1 : cols, cw = w / n2, ch = h / rows, g = lite ? 0 : gap;
      for (let r = 0; r < rows; r++) for (let i = 0; i < n2; i++) {
        // the same panes are lit every time the item is built
        const s = Math.sin((r * 37.7 + i * 91.3 + x * 5.1 + z * 3.7 + w) * 12.9898) * 43758.5453;
        const on = !lite && s - Math.floor(s) < lit;
        plate(-w / 2 + i * cw + g / 2, -w / 2 + (i + 1) * cw - g / 2,
          r * ch + gap / 2, (r + 1) * ch - gap / 2, 0.25, on ? litColor : color);
      }
      return put(x, y, z, null);
    },

    /** How many triangles so far (for checking against the budget). */
    get tris() { return pos.length / 9; },

    build() {
      if (least) dropSmallParts();
      const count = pos.length / 3;
      let top = 0;
      for (let i = 1; i < pos.length; i += 3) top = Math.max(top, pos[i]);
      const reach = Math.max(1, Math.min(top * 0.45, 16));
      const colors = new Uint16Array(count * 3);
      for (let i = 0; i < count; i++) {
        // Darker where it meets the ground, a touch lighter on top faces
        const y = Math.max(0, pos[i * 3 + 1]), ny = nrm[i * 3 + 1];
        const f = (0.72 + 0.28 * Math.min(1, y / reach)) * (ny > 0.6 ? 1.05 : ny < -0.5 ? 0.75 : 1);
        for (let j = 0; j < 3; j++)
          colors[i * 3 + j] = Math.min(65535, Math.round(col[i * 3 + j] * f * 65535));
      }
      // Corners that are alike in every way are stored and worked out once. A
      // shadow only has a shape, and faces that look down never add to it.
      const seen = new Map(), index = [], keep = [];
      const code = (list, j) => list.slice(j, j + 3).map(v => Math.round(v * 1e3)).join();
      const swings = swg.some((v, j) => j % 3 === 2 && v !== 0);
      for (let i = 0; i < count; i++) {
        const j = i * 3;
        const t = (i - i % 3) * 3;             // where its triangle starts
        if (shadow && Math.max(nrm[t + 1], nrm[t + 4], nrm[t + 7]) < -0.55) continue;
        const key = (shadow ? code(pos, j) :
          [code(pos, j), flat ? Math.round(nrm[j + 1] * 1e3) : code(nrm, j), colors[j], colors[j + 1], colors[j + 2], tnt[i]].join()) +
          (swings ? ':' + code(swg, j) : '');
        let at = seen.get(key);
        if (at === undefined) { seen.set(key, at = keep.length); keep.push(i); }
        index.push(at);
      }
      const pick = (from, size, Type) => {
        const out = new Type(keep.length * size);
        keep.forEach((i, n) => { for (let j = 0; j < size; j++) out[n * size + j] = from[i * size + j]; });
        return out;
      };
      const g = new THREE.BufferGeometry();
      g.setIndex(new THREE.BufferAttribute(new Uint16Array(index), 1));
      g.setAttribute('position', new THREE.BufferAttribute(pick(pos, 3, Float32Array), 3));
      g.userData.shared = true;             // never disposed when one item is eaten
      if (swings) {
        g.setAttribute('swing', new THREE.BufferAttribute(pick(swg, 3, Float32Array), 3));
        // How far it goes in one whole step, so that feet do not slide: four
        // times as far as the foot reaches. Never so short that they blur.
        let reach = 0;
        for (let i = 0; i < count; i++)
          if (pos[i * 3 + 1] < 1) reach = Math.max(reach, (swg[i * 3 + 1] - pos[i * 3 + 1]) * Math.sin(Math.abs(swg[i * 3 + 2])));
        g.userData.stride = Math.max(4.5, 4 * reach);
      }
      if (shadow) return g;
      g.setAttribute('tint', new THREE.BufferAttribute(pick(tnt, 1, Float32Array), 1));
      if (flat) {
        const look = new Uint16Array(keep.length * 4);
        keep.forEach((i, n) => {
          for (let j = 0; j < 3; j++) look[n * 4 + j] = colors[i * 3 + j];
          look[n * 4 + 3] = Math.round((0.5 + 0.5 * nrm[i * 3 + 1]) * 65535);
        });
        g.setAttribute('color', new THREE.BufferAttribute(look, 4, true));
        return g;
      }
      g.setAttribute('normal', new THREE.BufferAttribute(pick(nrm, 3, Float32Array), 3));
      g.setAttribute('color', new THREE.BufferAttribute(pick(colors, 3, Uint16Array), 3, true));
      return g;
    },
  };
  return k;
}

/** Geometry of one variant, built the first time it is needed.
 *  kind: one of KIT_KINDS. */
function kitGeometry(item, variant, kind) {
  const v = item.variants[variant];
  if (!v[kind]) {
    const k = makeKit(KIT_KINDS[kind]);
    v.build(k);
    v[kind] = k.build();
  }
  return v[kind];
}

/** Add an item to the library. variants: functions that draw it with a kit. */
function registerItem(name, stats, variants, opts) {
  const o = opts || {};
  const item = KIT[name] = {
    name, stats, clutter: !!o.clutter,
    stride: o.stride || 0,             // distance per whole step, where the legs do not tell
    variants: variants.map(build => ({ build })),       // and its shapes, by kind
    tints: o.tints || null,
  };
  STATS[name] = stats;
  BUILDERS[name] = () => kitMesh(item, (Math.random() * item.variants.length) | 0);
  return item;
}

/** A mesh of one variant, sharing its geometry with every other copy. */
function kitMesh(item, variant) {
  return GFX.lowEnd ? new THREE.Mesh(kitGeometry(item, variant, 'flat'), KIT_FLAT_MAT)
    : new THREE.Mesh(kitGeometry(item, variant, 'full'), KIT_MAT);
}
