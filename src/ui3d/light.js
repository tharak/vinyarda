// The materials everything is made of, and the light on them. Lamps, windows and fires are many, so they
// are not lights of their own: they are drawn from above into one small picture, which every material reads.
import { CanvasTexture, Color, DoubleSide, MeshLambertMaterial, Vector2, Vector3, Vector4 } from '../../vendor/three.js';
import { sheet } from '../ui/paint.js';

const SPAN = 72, N = 192;   // tiles the picture covers, and how many dots across
export const shared = { uTime: { value: 0 }, uLamps: { value: null }, uLampAt: { value: new Vector4(0, 0, 1 / SPAN, 0) }, uNight: { value: 0 }, uFolk: { value: Array.from({ length: 6 }, () => new Vector3(0, 0, 0)) }, uFade: { value: new Vector2(60, 1) }, uRim: { value: new Color(0) } };

const HEAD = 'varying vec3 vEarth; varying float vDeep;';
// kind: `solid` hides nobody but you, `plant` hides no one and bends in the wind, `figure` has a bright edge, `plain` is none of these.
export function material(kind = 'plain', more = {}) {
  const m = new MeshLambertMaterial({ vertexColors: true, ...(kind === 'grass' ? { side: DoubleSide } : {}), ...more });
  const folk = { solid: 1, plant: 6 }[kind] ?? 0, sway = { plant: 0.013, grass: 0.32 }[kind] ?? 0;
  m.customProgramCacheKey = () => `earth ${kind} ${more.map ? 1 : 0}`;
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, shared);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${HEAD}\nattribute float shine; varying float vShine; uniform float uTime;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvShine = shine;`)
      .replace('#include <project_vertex>', `vec4 earth = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          earth = instanceMatrix * earth;
        #endif
        earth = modelMatrix * earth;
        ${sway ? `{ vec4 foot = modelMatrix * ${'instanceMatrix'} * vec4(0.0, 0.0, 0.0, 1.0); float up = max(0.0, earth.y - foot.y), gust = 0.55 + 0.45 * sin(foot.x * 0.16 + foot.z * 0.09 - uTime * 0.55); earth.xz += vec2(sin(uTime * 2.1 + foot.x * 0.9 + foot.z * 0.5), cos(uTime * 1.7 + foot.x * 0.4) * 0.5) * up * up * ${sway.toFixed(3)} * gust; }` : ''}
        vEarth = earth.xyz;
        vec4 mvPosition = viewMatrix * earth; vDeep = -mvPosition.z;
        gl_Position = projectionMatrix * mvPosition;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\n${HEAD}\nvarying float vShine; uniform sampler2D uLamps; uniform vec4 uLampAt; uniform float uNight; uniform vec3 uFolk[6]; uniform vec2 uFade; uniform vec3 uRim;
        float dots(vec2 p) { return fract(52.9829189 * fract(dot(floor(p), vec2(0.06711056, 0.00583715)))); }`)
      .replace('#include <clipping_planes_fragment>', `#include <clipping_planes_fragment>
        ${folk ? `{ float gone = 0.0; for (int i = 0; i < ${folk}; i++) { vec3 f = uFolk[i]; if (f.z > 0.0 && vDeep < f.z - uFade.y) gone = max(gone, 1.0 - smoothstep(0.55, 1.0, distance(gl_FragCoord.xy, f.xy) / (uFade.x * (i == 0 ? 1.0 : 0.6)))); } if (gone > 0.0 && dots(gl_FragCoord.xy) < gone * 0.8) discard; }` : ''}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance += diffuseColor.rgb * texture2D(uLamps, (vEarth.xz - uLampAt.xy) * uLampAt.z).rgb * uLampAt.w;
        totalEmissiveRadiance += diffuseColor.rgb * (vShine > 1.0 ? vShine - 1.0 : vShine * uNight) * 1.6;
        ${kind === 'figure' ? 'totalEmissiveRadiance += uRim * pow(1.0 - max(0.0, dot(normalize(vNormal), normalize(vViewPosition))), 2.6);' : ''}`);
  };
  return m;
}

// ---- the lamps
const GLOW = { gold: ['255,196,110', '255,140,60'], ward: ['120,255,225', '50,190,190'], fell: ['190,255,110', '90,190,60'], cold: ['140,225,235', '50,120,170'] }, glows = {};
const glowOf = (kind) => { if (!glows[kind]) { const c = glows[kind] = sheet(64, 64), g = c.getContext('2d'), f = g.createRadialGradient(32, 32, 0, 32, 32, 32), [a, b] = GLOW[kind]; f.addColorStop(0, `rgba(${a},1)`); f.addColorStop(0.3, `rgba(${a},.62)`); f.addColorStop(0.65, `rgba(${b},.2)`); f.addColorStop(1, `rgba(${b},0)`); g.fillStyle = f; g.fillRect(0, 0, 64, 64); } return glows[kind]; };
let board = null;
export function lampBoard() { if (!board) { board = sheet(N, N); board.g = board.getContext('2d'); shared.uLamps.value = new CanvasTexture(board); shared.uLamps.value.flipY = false; } return board; }
// Lamps as [x, y, how far, how bright, kind], around the point where the view is.
export function lightLamps(lamps, x, y, on) {
  const c = lampBoard(), { g } = c, k = N / SPAN, x0 = Math.round((x - SPAN / 2) * k) / k, y0 = Math.round((y - SPAN / 2) * k) / k;
  shared.uLampAt.value.set(x0, y0, 1 / SPAN, on); if (on < 0.01) return;
  g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.fillStyle = '#000'; g.fillRect(0, 0, N, N); g.globalCompositeOperation = 'lighter';
  for (const [u, v, r, a, kind] of lamps) { g.globalAlpha = Math.min(1, a); g.drawImage(glowOf(kind ?? 'gold'), (u - r - x0) * k, (v - r - y0) * k, r * 2 * k, r * 2 * k); }
  shared.uLamps.value.needsUpdate = true;
}
