// What has no body: smoke, sparks, flames and motes as soft dots, and bands of light on the ground.
import { AdditiveBlending, BufferAttribute, BufferGeometry, CustomBlending, DoubleSide, DynamicDrawUsage, Mesh, MeshBasicMaterial, NormalBlending, OneFactor, OneMinusSrcAlphaFactor, Points, ShaderMaterial, Vector3 } from '../../vendor/three.js';

const rgb = new Map();
const tones = (c) => { let v = rgb.get(c); if (!v) { const n = parseInt(c.slice(1), 16); rgb.set(c, v = [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]); } return v; };

// Dots that always face you. They are thrown away and made anew for every frame.
export class Motes {
  constructor(scene, most) {
    this.n = 0; this.most = most; const g = this.shape = new BufferGeometry(); for (const [k, z] of [['position', 3], ['tone', 4], ['way', 3]]) { const a = new BufferAttribute(new Float32Array(most * z), z); a.setUsage(DynamicDrawUsage); g.setAttribute(k, a); this[k] = a.array; }
    this.look = new ShaderMaterial({
      uniforms: { uScale: { value: 1 }, uHour: { value: new Vector3(1, 1, 1) } }, transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
      vertexShader: 'attribute vec4 tone; attribute vec3 way; varying vec4 vTone; varying vec2 vWay; uniform float uScale; uniform vec3 uHour; void main() { vec4 p = viewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p; gl_PointSize = max(1.0, way.x * uScale / -p.z); vTone = vec4(tone.rgb * mix(uHour, vec3(1.0), way.y), tone.a); vWay = way.yz; }',
      fragmentShader: 'varying vec4 vTone; varying vec2 vWay; void main() { float d = length(gl_PointCoord - 0.5) * 2.0, a = vTone.a * mix(pow(max(0.0, 1.0 - d), 1.4), 1.0 - smoothstep(0.75, 1.0, d), vWay.y); if (a < 0.004) discard; gl_FragColor = vec4(vTone.rgb * a, a * (1.0 - vWay.x)); }',
    });
    this.body = new Points(g, this.look); this.body.frustumCulled = false; this.body.renderOrder = 5; scene.add(this.body);
  }
  begin() { this.n = 0; }
  // glow: 0 covers what is behind it, 1 only adds light. hard: 1 for chips with an edge, 0 for soft ones.
  add(x, y, z, size, tone, a, glow = 0, hard = 0) { const { n } = this; if (n >= this.most || a <= 0) return; const [r, g, b] = tones(tone), p = this.position, t = this.tone, w = this.way; p[n * 3] = x; p[n * 3 + 1] = y; p[n * 3 + 2] = z; t[n * 4] = r; t[n * 4 + 1] = g; t[n * 4 + 2] = b; t[n * 4 + 3] = a; w[n * 3] = size; w[n * 3 + 1] = glow; w[n * 3 + 2] = hard; this.n++; }
  end() { const g = this.shape; g.setDrawRange(0, this.n); for (const [k, z] of [['position', 3], ['tone', 4], ['way', 3]]) { const a = g.getAttribute(k); a.clearUpdateRanges(); a.addUpdateRange(0, this.n * z); a.needsUpdate = true; } this.body.visible = this.n > 0; }
  free(scene) { scene.remove(this.body); this.shape.dispose(); this.look.dispose(); }
}

// Bands made of triangles, with a colour and a strength at each corner.
export class Bands {
  constructor(scene, most, glow) {
    this.n = 0; this.most = most; const g = this.shape = new BufferGeometry(); this.at = new BufferAttribute(new Float32Array(most * 3), 3); this.tone = new BufferAttribute(new Float32Array(most * 4), 4); for (const a of [this.at, this.tone]) a.setUsage(DynamicDrawUsage); g.setAttribute('position', this.at); g.setAttribute('color', this.tone);
    this.look = new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: DoubleSide, blending: glow ? AdditiveBlending : NormalBlending, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, fog: !glow });
    this.body = new Mesh(g, this.look); this.body.frustumCulled = false; this.body.renderOrder = glow ? 4 : 3; scene.add(this.body);
  }
  begin() { this.n = 0; }
  dot(p, c, a) { const { n } = this; if (n >= this.most) return; this.at.array[n * 3] = p[0]; this.at.array[n * 3 + 1] = p[1]; this.at.array[n * 3 + 2] = p[2]; const [r, g, b] = c; this.tone.array.set([r * r, g * g, b * b, a], n * 4); this.n++; }
  quad(a, b, c, d, tone, u, v = u) { const t = tones(tone); if (this.n + 6 > this.most) return; this.dot(a, t, u); this.dot(b, t, u); this.dot(c, t, v); this.dot(a, t, u); this.dot(c, t, v); this.dot(d, t, v); }   // u: strength at a and b, v: at c and d
  // A ring on the land. dash: only every other piece, moving on by `run`.
  ring(x, y, r, wide, tone, a, high, { n = 40, dash = 0, run = 0, soft = false } = {}) {
    const at = (t, q) => { const u = x + Math.cos(t) * q, v = y + Math.sin(t) * q; return [u, high(u, v), v]; };
    for (let i = 0; i < n; i++) { const s = ((i + (dash ? 0.2 : 0)) / n) * 6.28319 + run, e = ((i + (dash ? 0.72 : 1)) / n) * 6.28319 + run; if (soft) { this.quad(at(s, r - wide), at(e, r - wide), at(e, r), at(s, r), tone, 0, a); this.quad(at(s, r), at(e, r), at(e, r + wide), at(s, r + wide), tone, a, 0); } else this.quad(at(s, r - wide / 2), at(e, r - wide / 2), at(e, r + wide / 2), at(s, r + wide / 2), tone, a); }
  }
  end() { this.shape.setDrawRange(0, this.n); for (const [a, z] of [[this.at, 3], [this.tone, 4]]) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * z); a.needsUpdate = true; } this.body.visible = this.n > 0; }
  free(scene) { scene.remove(this.body); this.shape.dispose(); this.look.dispose(); }
}
