// Clay: shapes in space, put together in code. Everything in the 3D world is made of it. A thing is
// many small pieces, each with its colour, joined into one mesh, darker towards its foot.
import { BufferGeometry, Color, Float32BufferAttribute, Matrix4, ShapeUtils, Uint16BufferAttribute, Vector2, Vector3 } from '../../vendor/three.js';
import { dice, mix } from '../ui/paint.js';

const seen = new Map();
export const rgb = (c) => { let v = seen.get(c); if (!v) { const k = new Color(c); seen.set(c, v = [k.r, k.g, k.b]); } return v; };
const TAU = Math.PI * 2, A = new Vector3(), B = new Vector3(), C = new Vector3(), N = new Vector3(), U = new Vector3(), M = new Matrix4();

// Six times what a hull holds. Below nothing when it is inside out.
function bulk(rings) {
  const n = rings[0].length, last = rings.length - 1, [x, y, z] = rings[0][0]; let v = 0;
  const add = (a, b, c) => { const p = a[0] - x, q = a[1] - y, r = a[2] - z, s = b[0] - x, t = b[1] - y, u = b[2] - z, e = c[0] - x, g = c[1] - y, h = c[2] - z; v += p * (t * h - u * g) + q * (u * e - s * h) + r * (s * g - t * e); };
  for (let j = 0; j < last; j++) for (let i = 0; i < n; i++) { const k = (i + 1) % n; add(rings[j][i], rings[j][k], rings[j + 1][k]); add(rings[j][i], rings[j + 1][k], rings[j + 1][i]); }
  for (let i = 2; i < n; i++) { add(rings[0][0], rings[0][i], rings[0][i - 1]); add(rings[last][0], rings[last][i - 1], rings[last][i]); }
  return v;
}

export class Clay {
  // low: how dark the foot of each piece is. rough: how much the colour varies from facet to facet.
  constructor(seed = 1, { low = 0.72, rough = 0.07 } = {}) { this.at = []; this.way = []; this.tone = []; this.lit = []; this.bones = []; this.m = new Matrix4(); this.kept = []; this.bone = 0; this.glow = 0; this.low = low; this.rough = rough; this.r = dice(seed); this.dye = null; }
  push() { this.kept.push(this.m.clone()); return this; }
  pop() { this.m = this.kept.pop(); return this; }
  move(x, y, z) { this.m.multiply(M.makeTranslation(x, y, z)); return this; }
  turn(x = 0, y = 0, z = 0) { if (y) this.m.multiply(M.makeRotationY(y)); if (x) this.m.multiply(M.makeRotationX(x)); if (z) this.m.multiply(M.makeRotationZ(z)); return this; }
  size(x, y = x, z = x) { this.m.multiply(M.makeScale(x, y, z)); return this; }
  // Something made apart, set down here.
  with(x, y, z, turn, draw) { this.push().move(x, y, z).turn(0, turn, 0); draw(this); return this.pop(); }
  // Light: 0 none, up to 1 only at night, above 1 always.
  shine(g, draw) { const was = this.glow; this.glow = g; draw(this); this.glow = was; return this; }

  corner(p, n, c, f) { this.at.push(p.x, p.y, p.z); this.way.push(n.x, n.y, n.z); this.tone.push(c[0] * f, c[1] * f, c[2] * f); this.lit.push(this.glow); this.bones.push(this.bone); }
  // One facet. f0, f1, f2: how light each corner is. n: normals of its corners if it is to look round.
  tri(c, a, b, d, f0 = 1, f1 = f0, f2 = f0, n = null) {
    A.set(...a).applyMatrix4(this.m); B.set(...b).applyMatrix4(this.m); C.set(...d).applyMatrix4(this.m);
    N.copy(B).sub(A).cross(U.copy(C).sub(A)); if (N.lengthSq() < 1e-14) return this; N.normalize();
    const k = rgb(this.dye ? this.dye(c) : c), v = 1 + this.r(this.rough, -this.rough), flip = this.m.determinant() < 0; if (flip) N.negate();
    const way = (q) => (n ? U.set(...q).transformDirection(this.m) : N);
    this.corner(A, way(n?.[0]), k, f0 * v);
    if (flip) { this.corner(C, way(n?.[2]), k, f2 * v); this.corner(B, way(n?.[1]), k, f1 * v); } else { this.corner(B, way(n?.[1]), k, f1 * v); this.corner(C, way(n?.[2]), k, f2 * v); }
    return this;
  }
  quad(c, a, b, d, e, f0 = 1, f1 = 1) { this.tri(c, a, b, d, f0, f0, f1); return this.tri(c, a, d, e, f0, f1, f1); }
  // Rings of points on top of each other, with a skin over them. All the others are made with this.
  loft(c, rings, { round = false, ends = [true, true], low = this.low, tones = null } = {}) {
    if (bulk(rings) < 0) rings = rings.map((o) => [...o].reverse());   // rings may run either way round
    const n = rings[0].length, last = rings.length - 1, f = (j) => low + (1 - low) * (j / (last || 1)), way = round && rings.map((ring, j) => ring.map((p, i) => {
      const r = ring[(i + 1) % n], l = ring[(i + n - 1) % n], u = rings[Math.min(last, j + 1)][i], d = rings[Math.max(0, j - 1)][i], a = [r[0] - l[0], r[1] - l[1], r[2] - l[2]], b = [u[0] - d[0], u[1] - d[1], u[2] - d[2]];
      const q = [b[1] * a[2] - b[2] * a[1], b[2] * a[0] - b[0] * a[2], b[0] * a[1] - b[1] * a[0]], s = -Math.hypot(...q); if (s < -1e-7) return q.map((v) => v / s);
      const m = (o) => [0, 1, 2].map((v) => o.reduce((t, w) => t + w[v], 0) / n), [x, y, z] = m(ring), [e, g, h] = m(rings[j ? j - 1 : 1]), t = Math.hypot(x - e, y - g, z - h) || 1; return [(x - e) / t, (y - g) / t, (z - h) / t];   // the very tip
    }));
    for (let j = 0; j < last; j++) for (let i = 0; i < n; i++) {
      const k = (i + 1) % n, a = rings[j][i], b = rings[j][k], d = rings[j + 1][k], e = rings[j + 1][i], q = tones?.[j] ?? c;
      this.tri(q, a, b, d, f(j), f(j), f(j + 1), way && [way[j][i], way[j][k], way[j + 1][k]]); this.tri(q, a, d, e, f(j), f(j + 1), f(j + 1), way && [way[j][i], way[j + 1][k], way[j + 1][i]]);
    }
    const lid = (ring, q, t, up) => { const m = [0, 1, 2].map((v) => ring.reduce((s, p) => s + p[v], 0) / n); for (let i = 0; i < n; i++) { const a = ring[i], b = ring[(i + 1) % n]; if (up) this.tri(q, m, a, b, t); else this.tri(q, m, b, a, t); } };
    if (ends[0]) lid(rings[0], tones?.[0] ?? c, f(0), false); if (ends[1]) lid(rings[last], tones?.at(-1) ?? c, f(last), true);
    return this;
  }
  // A block that stands on x, y, z. top: how wide and deep it is above.
  box(c, x, y, z, w, h, d, { top = [1, 1], low, lean = 0 } = {}) {
    const ring = (v, a, b, q) => [[x - a, v, z + b + q], [x + a, v, z + b + q], [x + a, v, z - b + q], [x - a, v, z - b + q]];
    return this.loft(c, [ring(y, w / 2, d / 2, 0), ring(y + h, (w / 2) * top[0], (d / 2) * top[1], lean)], { low });
  }
  // A round tower, a post, a cone. From x, y, z upwards.
  tube(c, x, y, z, r0, r1, h, n = 7, { round = false, low, turn = 0, ends, flat = 1 } = {}) {
    const ring = (r, v) => Array.from({ length: n }, (_, i) => { const a = turn + (i / n) * TAU; return [x + Math.cos(a) * r, v, z - Math.sin(a) * r * flat]; });
    return this.loft(c, [ring(r0, y), ring(Math.max(r1, 0.0005), y + h)], { round, low, ends });
  }
  // A profile turned round an upright line: pairs of radius and height.
  lathe(c, x, z, list, n = 9, { round = true, low, tones } = {}) {
    return this.loft(c, list.map(([r, y]) => Array.from({ length: n }, (_, i) => { const a = (i / n) * TAU; return [x + Math.cos(a) * Math.max(r, 0.0005), y, z - Math.sin(a) * Math.max(r, 0.0005)]; })), { round, low, tones });
  }
  // A ball, or with `lump` something like a leaf crown or a rock.
  ball(c, x, y, z, a, b = a, d = a, { n = 7, m = 5, lump = 0, round = lump === 0, low, flat = -1 } = {}) {
    const rings = [];
    for (let j = 0; j <= m; j++) { const t = (j / m) * Math.PI, s = Math.sin(t), v = Math.max(flat, -Math.cos(t)), one = 1 + this.r(lump, -lump); rings.push(Array.from({ length: n }, (_, i) => { const u = (i / n) * TAU + (j % 2) * (lump ? TAU / n / 2 : 0), k = j && j < m ? 1 + this.r(lump, -lump) : one; return [x + Math.cos(u) * s * a * k, y + v * b * k, z - Math.sin(u) * s * d * k]; })); }
    return this.loft(c, rings, { round, low, ends: [false, false] });
  }
  // From one point to another, round at both ends: arms, legs, branches, poles.
  limb(c, a, b, r0, r1 = r0, n = 6, { round = true, low = 0.86, flat = 1, blunt = false } = {}) {
    A.set(...a); B.set(...b); const l = B.distanceTo(A) || 1e-6, z = B.clone().sub(A).divideScalar(l), x = (Math.abs(z.y) > 0.92 ? new Vector3(1, 0, 0) : new Vector3(0, 1, 0)).cross(z).normalize(), y = z.clone().cross(x), from = A.clone();
    const ring = (r, t) => Array.from({ length: n }, (_, i) => { const u = (i / n) * TAU, p = from.clone().addScaledVector(z, t).addScaledVector(x, Math.cos(u) * r).addScaledVector(y, Math.sin(u) * r * flat); return [p.x, p.y, p.z]; });
    return this.loft(c, blunt ? [ring(r0, 0), ring(r1, l)] : [ring(r0 * 0.55, -r0 * 0.6), ring(r0, 0), ring(r1, l), ring(r1 * 0.55, l + r1 * 0.6)], { round, low });
  }
  // A flat outline in the plane of x and y, given some thickness.
  slice(c, pts, depth, z = 0, { low = 0.8, back } = {}) {
    const p = []; for (let i = 0; i < pts.length; i += 2) p.push([pts[i], pts[i + 1]]);
    const v = p.map(([a, b]) => new Vector2(a, b)), ys = p.map((q) => q[1]), lo = Math.min(...ys), hi = Math.max(...ys), f = (q) => low + (1 - low) * ((q[1] - lo) / (hi - lo || 1)); if (ShapeUtils.area(v) < 0) { v.reverse(); p.reverse(); }
    for (const [i, j, k] of ShapeUtils.triangulateShape(v, [])) { const [a, b, d] = [p[i], p[j], p[k]], t = [f(a), f(b), f(d)]; this.tri(c, [...a, z + depth / 2], [...b, z + depth / 2], [...d, z + depth / 2], ...t); this.tri(back ?? c, [...a, z - depth / 2], [...d, z - depth / 2], [...b, z - depth / 2], t[0], t[2], t[1]); }
    for (let i = 0; i < p.length; i++) { const a = p[i], b = p[(i + 1) % p.length]; this.quad(mix(c, '#1a1228', 0.18), [...a, z - depth / 2], [...b, z - depth / 2], [...b, z + depth / 2], [...a, z + depth / 2], f(a), f(b)); }
    return this;
  }
  // A thin cloth or a leaf, seen from both sides.
  sheet(c, a, b, d, e, f0 = 0.8, f1 = 1) { this.quad(c, a, b, d, e, f0, f1); return this.quad(c, b, a, e, d, f0 * 0.82, f1 * 0.82); }

  build(bones = false) {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(this.at, 3)); g.setAttribute('normal', new Float32BufferAttribute(this.way, 3)); g.setAttribute('color', new Float32BufferAttribute(this.tone, 3)); g.setAttribute('shine', new Float32BufferAttribute(this.lit, 1));
    if (bones) { g.setAttribute('skinIndex', new Uint16BufferAttribute(this.bones.flatMap((b) => [b, 0, 0, 0]), 4)); g.setAttribute('skinWeight', new Float32BufferAttribute(this.bones.flatMap(() => [1, 0, 0, 0]), 4)); }
    return g;
  }
}
