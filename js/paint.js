// The ground as shapes instead of a picture. makePaint() only records them (pure,
// also runs under Node); paintMesh() and paintTexture() draw the same list, as
// crisp geometry where edges are smoothed and as one texture elsewhere.
// Later shapes cover earlier ones. Colors are ordinary hex (0xrrggbb).

function makePaint() {
  const shapes = [];
  const turn = (pts, x, z, ry) => {
    const c = Math.cos(ry || 0), s = Math.sin(ry || 0);   // same sense as mesh.rotation.y
    return pts.map(p => [x + p[0] * c + p[1] * s, z - p[0] * s + p[1] * c]);
  };
  const arc = (x, z, r, from, to, n, out) => {
    for (let i = 0; i <= n; i++) {
      const t = from + (to - from) * i / n;
      out.push([x + Math.cos(t) * r, z + Math.sin(t) * r]);
    }
    return out;
  };
  const steps = (r, span) => Math.max(3, Math.min(48, Math.ceil(Math.abs(span) * Math.sqrt(Math.max(r, 1)) * 1.6)));
  const add = s => { shapes.push(s); return p; };

  const p = {
    shapes,
    rect(x, z, w, d, color, o) {
      const X = w / 2, Z = d / 2;
      return add({ color, pts: turn([[-X, -Z], [X, -Z], [X, Z], [-X, Z]], x, z, o && o.ry) });
    },
    round(x, z, w, d, radius, color, o) {
      const r = Math.min(radius, w / 2, d / 2), X = w / 2 - r, Z = d / 2 - r, q = Math.PI / 2, n = steps(r, q), l = [];
      arc(X, Z, r, 0, q, n, l); arc(-X, Z, r, q, 2 * q, n, l);
      arc(-X, -Z, r, 2 * q, 3 * q, n, l); arc(X, -Z, r, 3 * q, 4 * q, n, l);
      return add({ color, pts: turn(l, x, z, o && o.ry) });
    },
    disc(x, z, r, color) {
      return add({ color, pts: arc(x, z, r, 0, Math.PI * 2, steps(r, Math.PI * 2), []).slice(0, -1) });
    },
    /** from, to: angles in radians, 0 = +x, a quarter turn = +z. */
    ring(x, z, r0, r1, color, o) {
      const from = o && o.from !== undefined ? o.from : 0, to = o && o.to !== undefined ? o.to : from + Math.PI * 2;
      const n = steps(r1, to - from), closed = Math.abs(to - from) >= Math.PI * 2 - 1e-6;
      const a = arc(x, z, r1, from, to, n, []), b = arc(x, z, r0, from, to, n, []);
      if (closed) { a.pop(); b.pop(); }
      return add({ color, a, b, closed });
    },
    poly(pts, color) { return add({ color, pts, simple: true }); },
    line(pts, width, color, o) {
      const closed = !!(o && o.closed);
      if (o && o.dash) {
        for (const piece of dashPieces(closed ? pts.concat([pts[0]]) : pts, o.dash[0], o.dash[1]))
          p.line(piece, width, color);
        return p;
      }
      const [a, b] = offsetLine(pts, width / 2, closed);
      return add({ color, a, b, closed });
    },
  };
  return p;
}

/** Cut a line into dashes, following its corners. */
function dashPieces(pts, on, off) {
  const out = [];
  let cur = [pts[0]], left = on, drawing = true;
  for (let i = 0; i < pts.length - 1; i++) {
    let [x, z] = pts[i];
    const [x1, z1] = pts[i + 1];
    let d = Math.hypot(x1 - x, z1 - z);
    while (d > 1e-6) {
      const s = Math.min(left, d);
      x += (x1 - x) / d * s; z += (z1 - z) / d * s; d -= s; left -= s;
      if (drawing) cur.push([x, z]);
      if (left <= 1e-6) {
        if (drawing) out.push(cur);
        drawing = !drawing; left = drawing ? on : off; cur = [[x, z]];
      }
    }
  }
  if (drawing && cur.length > 1) out.push(cur);
  return out;
}

/** The two edges of a line of half-width h, mitred at its corners. */
function offsetLine(pts, h, closed) {
  const a = [], b = [], n = pts.length;
  const dir = (p, q) => { const d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(q[0] - p[0]) / d, (q[1] - p[1]) / d]; };
  for (let i = 0; i < n; i++) {
    const before = i > 0 ? dir(pts[i - 1], pts[i]) : closed ? dir(pts[n - 1], pts[0]) : null;
    const after = i < n - 1 ? dir(pts[i], pts[i + 1]) : closed ? dir(pts[n - 1], pts[0]) : null;
    const u = before || after, v = after || before;
    let nx = -(u[1] + v[1]), nz = u[0] + v[0];
    const l = Math.hypot(nx, nz) || 1;
    nx /= l; nz /= l;
    const cos = Math.max(0.35, nx * -u[1] + nz * u[0]);   // sharp corners are blunted
    a.push([pts[i][0] + nx * h / cos, pts[i][1] + nz * h / cos]);
    b.push([pts[i][0] - nx * h / cos, pts[i][1] - nz * h / cos]);
  }
  return [a, b];
}

/** Corner indexes of the triangles that fill a simple outline (ear clipping). */
function fillOutline(pts) {
  const idx = pts.map((_, i) => i), out = [];
  let area = 0;
  for (let i = 0; i < pts.length; i++) {
    const p = pts[i], q = pts[(i + 1) % pts.length];
    area += p[0] * q[1] - q[0] * p[1];
  }
  if (area < 0) idx.reverse();
  const cross = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
  while (idx.length > 3) {
    let cut = -1;
    for (let i = 0; i < idx.length && cut < 0; i++) {
      const ia = idx[(i + idx.length - 1) % idx.length], ib = idx[i], ic = idx[(i + 1) % idx.length];
      const p = pts[ia], q = pts[ib], r = pts[ic];
      if (cross(p, q, r) <= 0) continue;
      let clear = true;
      for (const j of idx) {
        if (j === ia || j === ib || j === ic) continue;
        const t = pts[j];
        if (cross(p, q, t) >= 0 && cross(q, r, t) >= 0 && cross(r, p, t) >= 0) { clear = false; break; }
      }
      if (clear) cut = i;
    }
    if (cut < 0) cut = 0;                       // degenerate outline: carry on regardless
    out.push(idx[(cut + idx.length - 1) % idx.length], idx[cut], idx[(cut + 1) % idx.length]);
    idx.splice(cut, 1);
  }
  out.push(...idx);
  return out;
}

/** Every shape as triangles: { xz: [x, z, ...], colors: [hex a corner, ...] }. */
function paintTriangles(shapes) {
  const xz = [], colors = [];
  const tri = (p, q, r, c) => { xz.push(p[0], p[1], q[0], q[1], r[0], r[1]); colors.push(c, c, c); };
  for (const s of shapes) {
    if (s.a) {
      const n = s.a.length, m = s.closed ? n : n - 1;
      for (let i = 0; i < m; i++) {
        const j = (i + 1) % n;
        tri(s.a[i], s.a[j], s.b[j], s.color); tri(s.a[i], s.b[j], s.b[i], s.color);
      }
    } else if (s.simple) {
      const f = fillOutline(s.pts);
      for (let i = 0; i < f.length; i += 3) tri(s.pts[f[i]], s.pts[f[i + 1]], s.pts[f[i + 2]], s.color);
    } else {
      for (let i = 1; i < s.pts.length - 1; i++) tri(s.pts[0], s.pts[i], s.pts[i + 1], s.color);
    }
  }
  return { xz, colors };
}

/** The shapes as one flat mesh. Goes in the scene right after the plain ground. */
function paintMesh(paint) {
  const { xz, colors } = paintTriangles(paint.shapes);
  // Corners that triangles of one color share are stored and worked out once
  const pos = [], col = [], index = [], seen = new Map();
  for (let i = 0; i < colors.length; i++) {
    const x = xz[i * 2], z = xz[i * 2 + 1], key = x.toFixed(3) + ',' + z.toFixed(3) + ',' + colors[i];
    let at = seen.get(key);
    if (at === undefined) {
      seen.set(key, at = pos.length / 3);
      pos.push(x, 0, z);
      for (const v of hexToLinear(colors[i])) col.push(Math.round(v * 65535));
    }
    index.push(at);
  }
  const g = new THREE.BufferGeometry();
  g.setIndex(index);
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Uint16Array(col), 3, true));
  // Flat on flat: drawn in order without depth, and never over a hole
  const mesh = new THREE.Mesh(g, drawAtStencil(new THREE.MeshBasicMaterial({
    vertexColors: true, side: THREE.DoubleSide, depthTest: false, depthWrite: false, fog: false,
  }), 0));
  mesh.frustumCulled = false;
  mesh.matrixAutoUpdate = false;
  return mesh;
}

/** The shapes as a texture of the square from -half to half. */
function paintTexture(paint, half, base) {
  const S = Math.max(1024, GFX.maxTexSize || 2048);
  return canvasTex(S, S, g => {
    const css = c => '#' + c.toString(16).padStart(6, '0');
    const k = S / (2 * half), path = (pts, back) => {
      const l = back ? pts.slice().reverse() : pts;
      l.forEach((p, i) => g[i ? 'lineTo' : 'moveTo']((p[0] + half) * k, (p[1] + half) * k));
    };
    g.fillStyle = css(base); g.fillRect(0, 0, S, S);
    for (const s of paint.shapes) {
      g.fillStyle = css(s.color);
      g.beginPath();
      if (!s.a) path(s.pts);
      else if (s.closed) { path(s.a); g.closePath(); path(s.b, true); }
      else { path(s.a); s.b.slice().reverse().forEach(p => g.lineTo((p[0] + half) * k, (p[1] + half) * k)); }
      g.closePath();
      g.fill();                                 // the inner edge runs the other way, so it stays open
    }
  }, S);
}

if (typeof module !== 'undefined' && module.exports)
  module.exports = { makePaint, paintTriangles, dashPieces, offsetLine, fillOutline };
