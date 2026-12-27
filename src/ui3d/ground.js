// The lie of the land. The rules know a flat world; here it gets hills, shores and a sea floor. Its large
// colours come from the painted map, the small ones from a cloth of grass, leaves, stone and sand.
import { BufferAttribute, BufferGeometry, CanvasTexture, Color, DataTexture, LinearFilter, LinearMipmapLinearFilter, Mesh, RepeatWrapping, RGBAFormat, ShaderMaterial, SRGBColorSpace, UnsignedByteType, Vector2, Vector3 } from '../../vendor/three.js';
import { SIZE } from '../sim/data.js';
import { FOREST, GRASS, HILL, SAND, WATER } from '../sim/world.js';
import { noise, PAD, probe, WIDE } from '../ui/land.js';
import { CALM, clamp, dice, ease, sheet } from '../ui/paint.js';
import { material, shared } from './light.js';

export const SEA = -0.16;   // how high the water stands
const FINE = 2, W = WIDE * FINE + 1, CHUNK = 18, ROWS = WIDE / CHUNK;   // heights are kept twice a tile

// How far each tile lies from the nearest one of a kind.
function away(w, is) {
  const d = new Float32Array(SIZE * SIZE); for (let i = 0; i < d.length; i++) d[i] = is(w.ground[i]) ? 0 : 99;
  const pull = (x, y, a, b, c) => { if (a >= 0 && b >= 0 && a < SIZE && b < SIZE) d[y * SIZE + x] = Math.min(d[y * SIZE + x], d[b * SIZE + a] + c); };
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) { pull(x, y, x - 1, y, 1); pull(x, y, x, y - 1, 1); pull(x, y, x - 1, y - 1, 1.41); pull(x, y, x + 1, y - 1, 1.41); }
  for (let y = SIZE - 1; y >= 0; y--) for (let x = SIZE - 1; x >= 0; x--) { pull(x, y, x + 1, y, 1); pull(x, y, x, y + 1, 1); pull(x, y, x + 1, y + 1, 1.41); pull(x, y, x - 1, y + 1, 1.41); }
  return (x, y) => { const u = clamp(x - 0.5, 0, SIZE - 1.001), v = clamp(y - 0.5, 0, SIZE - 1.001), a = Math.floor(u), b = Math.floor(v), p = u - a, q = v - b, i = b * SIZE + a; return (d[i] * (1 - p) + d[i + 1] * p) * (1 - q) + (d[i + SIZE] * (1 - p) + d[i + SIZE + 1] * p) * q; };
}

// Four small cloths in one, each a shade of grey: grass, the floor of a wood, rock, sand. They repeat every 4 tiles.
function grains() {
  const n = 256, r = dice(71), all = [0, 1, 2, 3].map((k) => {
    const c = sheet(n, n), g = c.getContext('2d'); g.fillStyle = '#808080'; g.fillRect(0, 0, n, n); g.lineCap = 'round';
    const each = (count, draw) => { for (let i = 0; i < count; i++) { const x = r(n), y = r(n), a = r(6.28), z = r(), tone = r(); for (const dx of [-n, 0, n]) for (const dy of [-n, 0, n]) { if (x + dx < -30 || x + dx > n + 30 || y + dy < -30 || y + dy > n + 30) continue; g.save(); g.translate(x + dx, y + dy); g.rotate(a); draw(z, tone); g.restore(); } } };
    const soft = (v, a) => `rgba(${v},${v},${v},${a})`;
    each(70, (z, t) => { const f = g.createRadialGradient(0, 0, 0, 0, 0, 14 + z * 26); f.addColorStop(0, soft(t > 0.5 ? 190 : 70, 0.22)); f.addColorStop(1, soft(t > 0.5 ? 190 : 70, 0)); g.fillStyle = f; g.fillRect(-40, -40, 80, 80); });
    if (k === 0) each(2600, (z, t) => { g.strokeStyle = soft(t > 0.55 ? 205 : 52, 0.35 + z * 0.3); g.lineWidth = 1.1; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(3, 1.5, 4 + z * 6, 0); g.stroke(); });
    if (k === 1) { each(900, (z, t) => { g.fillStyle = soft(40 + t * 190, 0.5); g.beginPath(); g.ellipse(0, 0, 2 + z * 3, 1.2 + z, 0, 0, 7); g.fill(); }); each(60, (z, t) => { g.strokeStyle = soft(t > 0.5 ? 40 : 170, 0.6); g.lineWidth = 1.4; g.beginPath(); g.moveTo(-8 - z * 8, 0); g.lineTo(0, 1.5); g.lineTo(9 + z * 6, -1); g.stroke(); }); }
    if (k === 2) { each(260, (z, t) => { const a = 2 + z * z * 9; g.fillStyle = soft(35, 0.55); g.beginPath(); g.ellipse(1, 1.4, a * 1.08, a * 0.8, 0, 0, 7); g.fill(); g.fillStyle = soft(110 + t * 90, 0.9); g.beginPath(); g.ellipse(0, 0, a, a * 0.72, 0, 0, 7); g.fill(); g.fillStyle = soft(225, 0.35); g.beginPath(); g.ellipse(-a * 0.25, -a * 0.2, a * 0.5, a * 0.28, 0, 0, 7); g.fill(); }); each(46, (z) => { g.strokeStyle = soft(25, 0.7); g.lineWidth = 1.2; g.beginPath(); g.moveTo(-16 * z - 6, 0); g.lineTo(-4, 3); g.lineTo(5, -3); g.lineTo(18 * z + 6, 2); g.stroke(); }); }
    if (k === 3) { each(1800, (z, t) => { g.fillStyle = soft(t > 0.5 ? 215 : 60, 0.3); g.fillRect(0, 0, 1.4, 1.4); }); each(120, (z, t) => { g.strokeStyle = soft(t > 0.5 ? 190 : 80, 0.24); g.lineWidth = 2.4; g.beginPath(); g.moveTo(-14, 0); g.quadraticCurveTo(0, -5 * z, 14, 0); g.stroke(); }); }
    return g.getImageData(0, 0, n, n).data;
  });
  const out = new Uint8Array(n * n * 4); for (let i = 0; i < n * n; i++) for (let k = 0; k < 4; k++) out[i * 4 + k] = all[k][i * 4];
  const t = new DataTexture(out, n, n, RGBAFormat, UnsignedByteType); t.wrapS = t.wrapT = RepeatWrapping; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
}
// Soft bumps that repeat, for the waves.
function bumps() {
  const n = 128, r = dice(9), h = new Float32Array(n * n), out = new Uint8Array(n * n * 4);
  for (const [cells, a] of [[6, 1], [13, 0.5], [27, 0.22]]) { const g = Float32Array.from({ length: cells * cells }, () => r()), q = (x, y) => g[((y + cells) % cells) * cells + ((x + cells) % cells)]; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = (x / n) * cells, v = (y / n) * cells, i = Math.floor(u), j = Math.floor(v), p = ease(0, 1, u - i), s = ease(0, 1, v - j); h[y * n + x] += a * ((q(i, j) * (1 - p) + q(i + 1, j) * p) * (1 - s) + (q(i, j + 1) * (1 - p) + q(i + 1, j + 1) * p) * s); } }
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const v = h[y * n + x], i = (y * n + x) * 4; out[i] = 128 + 420 * (h[y * n + ((x + 1) % n)] - v); out[i + 1] = 128 + 420 * (h[((y + 1) % n) * n + x] - v); out[i + 2] = v * 145; out[i + 3] = 255; }
  const t = new DataTexture(out, n, n); t.wrapS = t.wrapT = RepeatWrapping; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
const smooth = (t) => { t.magFilter = t.minFilter = LinearFilter; t.needsUpdate = true; return t; };
let grain = null, bump = null;

export function makeGround(w, land, scene) {
  const raw = new Float32Array(W * W), high = new Float32Array(W * W), mask = new Uint8Array(W * W * 4), deep = new Uint8Array(W * W);
  const wetAway = away(w, (g) => g === WATER), rock = away(w, (g) => g !== HILL);
  for (let j = 0; j < W; j++) for (let i = 0; i < W; i++) {
    const x = i / FINE - PAD, y = j / FINE - PAD, k = j * W + i, p = probe(land, x, y), dry = clamp(x, 0, SIZE) === x && clamp(y, 0, SIZE) === y, shore = dry ? wetAway(x, y) : 0;
    let h = 0.05;
    if (p.wet < 0.98) {
      const roll = noise(x * 0.075 + 7, y * 0.075) * 0.7 + noise(x * 0.21, y * 0.21 + 30) * 0.3, up = dry ? ease(0.2, 4.6, rock(x, y)) : 0;
      h += ease(0.6, 7, shore) * roll * 0.95 + up * (1.15 + noise(x * 0.13 + 60, y * 0.13) * 1.25) + p.hill * (noise(x * 0.85, y * 0.85 + 11) - 0.35) * 0.5;
    }
    const sunk = ease(0.3, 0.68, p.wet); raw[k] = h + (-0.62 - Math.min(p.deep, 5) * 0.3 - h) * sunk;
    const s = p.share, all = s[SAND] + s[GRASS] + s[FOREST] + s[HILL] || 1; mask[k * 4] = (s[GRASS] / all) * 255; mask[k * 4 + 1] = (s[FOREST] / all) * 255; mask[k * 4 + 2] = (s[HILL] / all) * 255; mask[k * 4 + 3] = ((s[SAND] || (p.wet > 0.98 ? 1 : 0)) / all) * 255;
  }
  const G = { w, high, chunks: [], cities: '', state: new Uint8Array(SIZE * SIZE * 4), seen: '' };
  // The square of a city lies level.
  const level = () => {
    high.set(raw);
    for (const m of [...w.markets.filter((o) => !o.tower), ...w.towers.map((c) => ({ x: c.x, y: c.y - 1.4, r: 9 }))]) {   // and so does the ground a tower stands on
      let sum = 0; for (let n = 0; n < 12; n++) sum += Math.max(0.05, raw[Math.round((m.y + Math.sin(n) * 3 + PAD) * FINE) * W + Math.round((m.x + Math.cos(n) * 3 + PAD) * FINE)]);
      m.flat = sum / 12; const r = m.r ?? 10; for (let j = Math.floor((m.y - r + PAD) * FINE); j <= (m.y + r + PAD) * FINE; j++) for (let i = Math.floor((m.x - r + PAD) * FINE); i <= (m.x + r + PAD) * FINE; i++) if (i >= 0 && j >= 0 && i < W && j < W) { const d = Math.hypot(i / FINE - PAD - m.x + 0.4, j / FINE - PAD - m.y + 0.6), t = 1 - ease(m.r ? 6.2 : 5.7, r - 0.5, d), k = j * W + i; if (t > 0 && raw[k] > SEA - 0.2) high[k] = high[k] + (m.flat - high[k]) * t; }
      delete m.flat;
    }
    for (let k = 0; k < high.length; k++) deep[k] = clamp((SEA - high[k]) / 2.4 + 0.25) * 255;
  };
  G.heightAt = (x, y) => { const u = clamp((x + PAD) * FINE, 0, W - 1.001), v = clamp((y + PAD) * FINE, 0, W - 1.001), a = Math.floor(u), b = Math.floor(v), p = u - a, q = v - b, i = b * W + a; return p + q < 1 ? high[i] + (high[i + 1] - high[i]) * p + (high[i + W] - high[i]) * q : high[i + W + 1] + (high[i + W] - high[i + W + 1]) * (1 - p) + (high[i + 1] - high[i + W + 1]) * (1 - q); };
  // Where feet stand: on the ground, on a bridge, or deep in the water.
  G.standAt = (x, y, swims = true) => { const i = Math.floor(clamp(y, 0, SIZE - 1)) * SIZE + Math.floor(clamp(x, 0, SIZE - 1)); return w.ground[i] !== WATER ? Math.max(G.heightAt(x, y), SEA - 0.06) + (w.road[i] ? 0.035 : 0) : w.road[i] ? SEA + 0.33 : swims ? SEA - 0.62 : SEA; };

  const cover = new CanvasTexture(land.map); cover.flipY = false; cover.colorSpace = SRGBColorSpace; cover.anisotropy = 4;
  const kinds = smooth(new DataTexture(mask, W, W)), floor = smooth(new DataTexture(Uint8Array.from({ length: W * W * 4 }, () => 255), W, W)), state = smooth(new DataTexture(G.state, SIZE, SIZE));
  grain ??= grains(); bump ??= bumps();
  const mat = material('ground'), was = mat.onBeforeCompile; mat.vertexColors = false;
  mat.onBeforeCompile = (s) => {
    was(s); Object.assign(s.uniforms, { uCover: { value: cover }, uKinds: { value: kinds }, uGrain: { value: grain }, uState: { value: state }, uEarth: { value: new Color('#5d4c3a') }, uRock: { value: new Color('#7d776f') }, uSand: { value: new Color('#a58f66') } });
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform sampler2D uCover, uKinds, uGrain, uState; uniform vec3 uEarth, uRock, uSand; uniform float uTime;').replace('#include <map_fragment>', `
      vec2 at = vEarth.xz, uv0 = (at + ${PAD.toFixed(1)}) / ${WIDE.toFixed(1)};
      vec4 kind = texture2D(uKinds, (at + ${PAD.toFixed(1)}) * ${FINE.toFixed(1)} / ${W.toFixed(1)} + ${(0.5 / W).toFixed(6)}), near = texture2D(uGrain, at * 0.25), wide = texture2D(uGrain, vec2(at.y * 0.071 + 0.3, 0.6 - at.x * 0.071)), now = texture2D(uState, at / ${SIZE.toFixed(1)});
      float up = normalize(vNormal).y, wet = 1.0 - smoothstep(${(SEA - 0.02).toFixed(3)}, ${(SEA + 0.16).toFixed(3)}, vEarth.y), steep = smoothstep(0.24, 0.6, length(fwidth(vEarth.y) / max(vec2(1e-5), fwidth(at)))) * (0.35 + kind.b);
      vec3 base = texture2D(uCover, uv0).rgb;
      base = mix(base, uRock, clamp(steep, 0.0, 0.75) * 0.6);
      base = mix(base, uSand, smoothstep(0.35, 1.0, wet));
      float fine = mix(dot(near, kind), near.a, wet), far = dot(wide, kind);
      base *= (0.42 + 1.16 * fine) * (0.72 + 0.56 * far);
      base = mix(base, uEarth * (0.5 + near.b), now.b * 0.85);
      base = mix(base, base * vec3(1.32, 1.22, 0.92) + vec3(0.022, 0.017, 0.004), now.r);
      base += vec3(1.0, 0.8, 0.36) * now.g * 0.55;
      base *= 1.0 - 0.42 * wet;
      diffuseColor.rgb = base;`);
  };
  mat.customProgramCacheKey = () => 'ground';

  const list = [];
  const shape = (g, cx, cy) => {   // one square of land, its hills smooth to the eye
    const n = CHUNK * FINE, at = g.getAttribute('position').array, way = g.getAttribute('normal').array;
    for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) {
      const a = cx * n + i, b = cy * n + j, k = b * W + a, o = (j * (n + 1) + i) * 3, l = high[a ? k - 1 : k], r = high[a < W - 1 ? k + 1 : k], u = high[b ? k - W : k], d = high[b < W - 1 ? k + W : k], y = 2 / FINE, m = Math.hypot(l - r, y, u - d);
      at[o] = a / FINE - PAD; at[o + 1] = high[k]; at[o + 2] = b / FINE - PAD; way[o] = (l - r) / m; way[o + 1] = y / m; way[o + 2] = (u - d) / m;
    }
    g.getAttribute('position').needsUpdate = g.getAttribute('normal').needsUpdate = true; g.computeBoundingSphere();
  };
  const index = (() => { const n = CHUNK * FINE, v = []; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1; v.push(a, c, b, b, c, d); } return new BufferAttribute(new Uint16Array(v), 1); })();
  const chunk = (cx, cy) => {
    const n = (CHUNK * FINE + 1) ** 2, g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('shine', new BufferAttribute(new Float32Array(n), 1)); g.setIndex(index); shape(g, cx, cy);
    const m = new Mesh(g, mat); m.receiveShadow = true; m.castShadow = true; m.matrixAutoUpdate = false; m.cx = cx; m.cy = cy; scene.add(m); list.push(m); return m;
  };
  G.show = (x0, y0, x1, y1) => {   // squares of land are made when they are first seen
    const [a, b, c, d] = [x0, y0, x1, y1].map((v) => Math.floor((v + PAD) / CHUNK));
    for (let cy = Math.max(0, b); cy <= Math.min(ROWS - 1, d); cy++) for (let cx = Math.max(0, a); cx <= Math.min(ROWS - 1, c); cx++) (G.chunks[cy * ROWS + cx] ??= chunk(cx, cy)).visible = true;
    for (const m of list) m.visible = m.cx >= a && m.cx <= c && m.cy >= b && m.cy <= d;
  };

  // ---- the water
  const sea = new BufferGeometry(); sea.setAttribute('position', new BufferAttribute(new Float32Array([-1, 0, -1, -1, 0, 1, 1, 0, -1, 1, 0, 1].map((v) => v * 90)), 3)); sea.setIndex([0, 1, 2, 2, 1, 3]);
  const water = new Mesh(sea, new ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...shared, uFloor: { value: floor }, uBump: { value: bump }, uSun: { value: new Vector3(0, 1, 0) }, uTone: { value: new Color(1, 1, 1) }, uSky: { value: new Color(1, 1, 1) }, uMist: { value: new Color(0, 0, 0) }, uFar: { value: new Vector2(60, 120) }, uShallow: { value: new Color('#5fb3a2') }, uMiddle: { value: new Color('#1f6f7d') }, uAbyss: { value: new Color('#0f3350') } },
    vertexShader: 'varying vec3 vAt; varying float vDeep; void main() { vec4 p = modelMatrix * vec4(position, 1.0); vAt = p.xyz; vec4 v = viewMatrix * p; vDeep = -v.z; gl_Position = projectionMatrix * v; }',
    fragmentShader: `varying vec3 vAt; varying float vDeep; uniform sampler2D uFloor, uBump, uLamps; uniform vec4 uLampAt; uniform float uTime; uniform vec3 uSun, uTone, uSky, uMist, uShallow, uMiddle, uAbyss; uniform vec2 uFar;
      void main() {
        vec2 g = vAt.xz; vec3 a = texture2D(uBump, g * 0.11 + vec2(uTime * 0.012, uTime * 0.02)).rgb, b = texture2D(uBump, g * 0.23 + vec2(-uTime * 0.021, uTime * 0.011)).rgb;
        float deep = (texture2D(uFloor, (g + (a.xy - 0.5) * 0.35 + ${PAD.toFixed(1)}) * ${FINE.toFixed(1)} / ${W.toFixed(1)} + ${(0.5 / W).toFixed(6)}).r - 0.25) * 2.4;
        vec3 n = normalize(vec3((a.x + b.x - 1.0) * 1.1, 1.0, (a.y + b.y - 1.0) * 1.1)), eye = normalize(cameraPosition - vAt);
        vec3 c = mix(uShallow, uMiddle, smoothstep(0.05, 0.75, deep)); c = mix(c, uAbyss, smoothstep(0.7, 1.9, deep));
        float swell = a.b + b.b - 0.95; c *= 0.86 + swell * 0.55;
        float glance = pow(1.0 - max(0.0, dot(n, eye)), 3.0), spark = pow(max(0.0, dot(reflect(-uSun, n), eye)), 90.0);
        float line1 = 1.0 - smoothstep(0.02, 0.13 + (a.b - 0.5) * 0.16, deep), beat = fract(uTime * 0.11 + a.b * 0.5), line2 = (1.0 - smoothstep(0.0, 0.07, abs(deep - 0.62 * (1.0 - beat)))) * beat * smoothstep(0.42, 0.62, b.b) * step(0.04, deep);
        float foam = clamp(line1 * 0.75 + line2 * 0.7, 0.0, 1.0);
        c = mix(c, uSky, glance * 0.55 + 0.05) * uTone; c = mix(c, vec3(0.86, 0.93, 0.88) * uTone, foam); c += uTone * spark * 0.8;
        c += c * texture2D(uLamps, (g - uLampAt.xy) * uLampAt.z).rgb * uLampAt.w * 1.6;
        float over = max(mix(0.5, 0.97, smoothstep(0.0, 1.15, deep)), foam); if (deep < 0.0) over *= 0.0;
        gl_FragColor = vec4(mix(c, uMist, smoothstep(uFar.x, uFar.y, vDeep)), over);
        #include <colorspace_fragment>
      }` }));
  water.renderOrder = 1; water.frustumCulled = false; scene.add(water); G.water = water;

  // Once in a while: has a city been founded, a road laid, a zone moved?
  G.keep = (V) => {
    const cities = w.markets.filter((m) => !m.tower).map((m) => `${m.x},${m.y}`).join(); if (cities !== G.cities) { const first = !G.cities; G.cities = cities; level(); for (let k = 0; k < deep.length; k++) floor.image.data[k * 4] = deep[k]; floor.needsUpdate = true; if (!first) for (const m of list) shape(m.geometry, m.cx, m.cy); G.changed = (G.changed ?? 0) + 1; }
    const look = `${V.tinted} ${w.roads.length} ${w.buildings.length}`; if (look === G.seen || !V.dots) return; G.seen = look;
    const { state: s } = G, d = V.dots.data; for (let i = 0; i < SIZE * SIZE; i++) { s[i * 4] = Math.min(255, d[i * 4 + 3] * 2.6); s[i * 4 + 1] = Math.max(0, d[i * 4 + 3] - 84); s[i * 4 + 2] = w.road[i] && w.ground[i] !== WATER ? 255 : 0; }
    for (const b of w.buildings) s[(Math.floor(b.y) * SIZE + Math.floor(b.x)) * 4 + 2] = 190;
    state.needsUpdate = true;
  };
  G.free = () => { for (const m of list) { scene.remove(m); m.geometry.dispose(); } scene.remove(water); sea.dispose(); water.material.dispose(); mat.dispose(); for (const t of [cover, kinds, floor, state]) t.dispose(); };
  G.still = CALM;
  return G;
}
