// The store: every kind of thing is modelled once and set down as often as needed, all in one go for the
// graphics chip. `put` says where one stands; between `begin` and `end` the whole list is made anew.
import { Color, DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, Matrix4 } from '../../vendor/three.js';
import { material } from './light.js';

const shapes = new Map(), mats = new Map();
export const matOf = (kind) => { if (!mats.has(kind)) mats.set(kind, material(kind)); return mats.get(kind); };
export const shapeOf = (key, make) => { let g = shapes.get(key); if (!g) shapes.set(key, g = make()); return g; };
const WHITE = [1, 1, 1], tint = new Color(), DARK = new Set(['grass', 'flat']);   // what throws no shadow

export class Stock {
  constructor(scene) { this.scene = scene; this.sets = new Map(); }
  begin() { for (const s of this.sets.values()) s.n = 0; }
  // turn: round its own axis. wide and tall: its size. tone: three numbers its colours are multiplied by.
  put(key, make, kind, x, y, z, turn = 0, wide = 1, tall = wide, tone = WHITE) {
    let s = this.sets.get(key); if (!s) this.sets.set(key, s = { key, make, kind, n: 0, most: 0, mesh: null });
    if (s.n >= s.most) this.grow(s);
    const m = s.mesh.instanceMatrix.array, c = s.mesh.instanceColor.array, o = s.n * 16, q = s.n * 3, a = Math.cos(turn) * wide, b = Math.sin(turn) * wide;
    m[o] = a; m[o + 1] = 0; m[o + 2] = -b; m[o + 3] = 0; m[o + 4] = 0; m[o + 5] = tall; m[o + 6] = 0; m[o + 7] = 0; m[o + 8] = b; m[o + 9] = 0; m[o + 10] = a; m[o + 11] = 0; m[o + 12] = x; m[o + 13] = y; m[o + 14] = z; m[o + 15] = 1;
    c[q] = tone[0]; c[q + 1] = tone[1]; c[q + 2] = tone[2];
    return s.n++;
  }
  // The same with any position it can have, for what swims or lies askew.
  lay(key, make, kind, matrix, tone = WHITE) { const n = this.put(key, make, kind, 0, 0, 0, 0, 1, 1, tone); this.sets.get(key).mesh.instanceMatrix.array.set(matrix.elements, n * 16); }
  grow(s) {
    const was = s.mesh, most = Math.max(8, s.most * 2), base = shapeOf(s.key, s.make), kind = s.kind === 'flat' ? 'plain' : s.kind;
    const mesh = new InstancedMesh(base, matOf(kind), most); mesh.instanceColor = new InstancedBufferAttribute(new Float32Array(most * 3).fill(1), 3); mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    if (was) { mesh.instanceMatrix.array.set(was.instanceMatrix.array); mesh.instanceColor.array.set(was.instanceColor.array); this.scene.remove(was); was.dispose(); }
    mesh.frustumCulled = false; mesh.castShadow = !DARK.has(s.kind); mesh.receiveShadow = true; this.scene.add(mesh); s.mesh = mesh; s.most = most;
  }
  end() { for (const s of this.sets.values()) if (s.mesh) { s.mesh.count = s.n; s.mesh.visible = s.n > 0; if (s.n) { s.mesh.instanceMatrix.needsUpdate = true; s.mesh.instanceColor.needsUpdate = true; } } }
  free() { for (const s of this.sets.values()) if (s.mesh) { this.scene.remove(s.mesh); s.mesh.dispose(); } this.sets.clear(); }
}
export const toneOf = (c, k = 1) => { tint.set(c); return [tint.r * k, tint.g * k, tint.b * k]; };
export const still = new Matrix4();
