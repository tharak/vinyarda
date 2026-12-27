// The world in depth, seen from above. Takes the place of the flat view (ui/draw.js) and answers the
// same questions: where is the finger, what is under it, where on the screen is this.
import { Color, DirectionalLight, Fog, HemisphereLight, Matrix4, PCFShadowMap, PerspectiveCamera, Scene, SRGBColorSpace, Vector3, WebGLRenderer } from '../../vendor/three.js';
import { NODES, SIZE, SQUARE, STAGE } from '../sim/data.js';
import { FOREST, GRASS, HILL, SAND, WATER } from '../sim/world.js';
import { cannotBuild, cannotPile, market as marketBy, settler, swingTime, treasure } from '../sim/sim.js';
import { onFoot } from '../sim/towers.js';
import { partsOf, risingAt, inWalls } from '../ui/castle.js';
import { drawLabels, keepUp, sky, smoothed, SPLINTERS } from '../ui/draw.js';
import { blow, fishing, tunicOf, working } from '../ui/folk.js';
import { colours, GLOW, kindOfTower, toils, TOWER_AT } from '../ui/foes.js';
import { CALM, clamp, ease, hash } from '../ui/paint.js';
import { EMBER } from '../ui/town.js';
import { GATHER, swarm } from '../ui/wave.js';
import { Bands, Motes } from './air.js';
import { DEEP, ruinOf } from './castle.js';
import { coil, dragonPuppet, dressBeast, dressDragon, dressed, dressFolk, fallen, folkPuppet, fourLegs, HUMAN, KIN, lookOf, pose, poseOf, Puppet, strikeOf, TALL3, tipOf, trot } from './figures.js';
import { makeGround, SEA } from './ground.js';
import { lampBoard, lightLamps, shared } from './light.js';
import { bridge, cobbles, fern, fish, FLOWERS, flower, herbs, kindOfTree, pebble, relic, rock, rubble, stump, tree, tuft } from './nature.js';
import { Stock, toneOf } from './stock.js';
import { bench, chimneyOf, crystal, den, hall, heapOf, HEARTH, house, market, paving, pile, sack, spireOf, styleOf, wardStone, worn, yard } from './town.js';

const BODY = 0.84, FOV = 36, TURN = Math.PI * 2, WARD = '#7ff0dc';
const BOX = { city: [1.75, 3.2, 1.4, 1.25], world: [0.95, 4.6, 0.95, 0.95], build: [1.6, 2.0, 0.8, 1.1], quests: [0.95, 1.75, 0.4, 0.45], tower: [1.3, 5.6, 1.3, 1.6], keep: [3.1, 4.2, 1.3, 1.3], barracks: [1, 1.8, 0.7, 0.7], stall: [0.8, 1.5, 0.5, 0.7] };   // half as wide, how high, how far back and front
const FIRE = { fell: ['#d8ff8a', '#7fd03c', '#2f7a2a'], gold: ['#ffe79a', '#ff9a2e', '#c3361a'], cold: ['#d9fff6', '#6fd6e0', '#2a6f9a'] };
const mixed = (a, b, t, out) => out.set(a).lerp(new Color(b), t);

export function raise(V) {
  const canvas = document.createElement('canvas'); canvas.id = 'deep'; canvas.setAttribute('aria-hidden', 'true');
  const phone = matchMedia('(pointer: coarse)').matches, renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });   // throws where there is no such thing
  V.canvas.before(canvas);
  renderer.outputColorSpace = SRGBColorSpace; renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFShadowMap; renderer.shadowMap.autoUpdate = false;
  const scene = new Scene(), camera = new PerspectiveCamera(FOV, 1, 1, 200), sun = new DirectionalLight('#fff', 1), air = new HemisphereLight('#fff', '#888', 1);
  scene.fog = new Fog('#a9c4cf', 40, 90); scene.add(sun, sun.target, air); sun.castShadow = true; sun.shadow.mapSize.set(phone ? 1024 : 2048, phone ? 1024 : 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.035;
  const D = { canvas, renderer, scene, camera, G: null, w: null, folk: new Map(), stock: new Stock(scene), live: new Stock(scene), motes: new Motes(scene, 2600), glow: new Bands(scene, 24000, true), mark: new Bands(scene, 6000, false), border: new Bands(scene, 60000, true), sharp: phone ? 1.75 : 2, eye: new Vector3(), at: new Vector3(), pitch: 0.9, far: 20, stamp: null, beat: 0, wants: [] };
  lampBoard();
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); D.lost = true; });

  // ---- where things are on the screen, and the other way round
  const ray = new Vector3(), v = new Vector3(), clip = new Matrix4();
  const through = (px, py) => ray.set((px / V.w) * 2 - 1, 1 - (py / V.h) * 2, 0.5).unproject(camera).sub(camera.position).normalize();
  const land = (x, y) => Math.max(D.G.heightAt(x, y), SEA);
  const march = (px, py, up, stop) => {   // along the line of sight, from above the highest hill down to the ground
    const r = through(px, py), c = camera.position, down = Math.min(-0.05, r.y); let s = (c.y - 6 - up) / -down;
    for (let n = 0; n < 220; n++, s += 0.16) { const x = c.x + r.x * s, y = c.y + r.y * s, z = c.z + r.z * s, g = land(x, z) + up; if (stop?.(x, y - g + up, z)) return null; if (y <= g) { const back = (g - y) / -down; return { x: x - r.x * back, y: z - r.z * back }; } }
    return { x: c.x + r.x * s, y: c.z + r.z * s };
  };
  const flat = (x, y, up) => { v.set(x, up, y).applyMatrix4(clip); return v; };
  Object.assign(V, {
    draw: frame, tall: Object.fromEntries(Object.entries(TALL3).map(([k, h]) => [k, h * (k === 'dragon' || KIN[k] ? 0.96 : BODY)])), foot: 1.42, seat: 2.05,
    toWorld: (px, py, up = 0) => march(px, py, up),
    at: (x, y, up = 0) => { const q = flat(x, y, (D.G ? land(x, y) : 0) + up); return [(q.x + 1) * V.w / 2, (1 - q.y) * V.h / 2]; },
    miss: (px, py, x, y, up) => { const [a, b] = V.at(x, y, Math.min(1.4, up * 1.75)), deep = -v.set(x, land(x, y), y).applyMatrix4(camera.matrixWorldInverse).z; return deep < camera.near ? 99 : (Math.hypot(a - px, b - py) * deep) / ((camera.projectionMatrix.elements[5] * V.h) / 2); },
    onto: (px, py, k, x, y) => { const [w, h, b, f] = BOX[k], r = through(px, py), c = camera.position, g = land(x, y); let s = 0, e = 1e9; for (const [o, d, lo, hi] of [[c.x, r.x, x - w, x + w], [c.y, r.y, g, g + h], [c.z, r.z, y - b, y + f]]) { const i = (lo - o) / d, j = (hi - o) / d; s = Math.max(s, Math.min(i, j)); e = Math.min(e, Math.max(i, j)); } return s < e ? s : null; },
    node: (px, py, w) => { let hit = -1; const end = march(px, py, 0, (x, up, y) => { if (x < 0 || y < 0 || x >= SIZE || y >= SIZE || up > 3.9) return false; const i = Math.floor(y) * SIZE + Math.floor(x), k = w.kind[i]; if (!k || !w.left[i] || NODES[k].water) return false; const d = Math.hypot(x - Math.floor(x) - 0.5, y - Math.floor(y) - 0.5); if (k === 1 ? (up > 0.9 ? d < 0.9 - up * 0.17 : d < 0.4) : k === 5 ? up < 0.45 && d < 0.5 : up < 0.8 && d < 0.55) hit = i; return hit >= 0; }); if (hit < 0 && end && end.x >= 0 && end.y >= 0 && end.x < SIZE && end.y < SIZE) { const i = Math.floor(end.y) * SIZE + Math.floor(end.x); if (w.kind[i] && w.left[i]) hit = i; } return hit; },
    portrait: (c, w, me, whole) => { D.wants = D.wants.filter((o) => o.c !== c); D.wants.push({ c, w, me, whole }); },
  });

  // ---- a frame
  function frame(V, w, me, ui, t, dt) {
    if (D.lost) throw new Error('the graphics chip gave up');
    const gaze = keepUp(V, w, me, ui, t), first = D.w !== w;
    if (first) { D.G?.free(); D.w = w; D.G = makeGround(w, V.land, scene); for (const p of D.folk.values()) p.leave(); D.folk.clear(); D.stamp = null; V.away = false; }
    const { G } = D; G.keep(V); D.beat++;
    if (D.wants.length) paintWants(t);
    keepPace(dt);
    const eye = follow(me, dt, atWork(w, me)); aim(V, ui, eye, gaze, dt, first); shared.uTime.value = CALM ? 0 : t % 1000;
    const S = sky(w); daylight(S);
    const corners = [[0, 0], [V.w, 0], [V.w, V.h], [0, V.h]].map(([x, y]) => march(x, y, 0)), xs = corners.map((c) => c.x), ys = corners.map((c) => c.y), box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
    G.show(box[0] - 3, box[1] - 3, box[2] + 3, box[3] + 3); shade(S, corners);
    clip.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    const seen = (o, pad = 2) => { const q = flat(o.x, o.y, land(o.x, o.y)), z = (pad * V.tile * 2 * 1.3); return q.z > -1 && q.z < 1 && Math.abs(q.x) < 1 + z / V.w && q.y > -1 - (z + V.tile * 2) / V.h && q.y < 1 + z / V.h; };
    const lamps = [], { motes, glow, mark, live } = D; motes.begin(); glow.begin(); mark.begin(); live.begin();
    const hits = new Map(); for (const o of w.settlers) if (o.task?.k === 'gather' && working(w, o) && seen(o)) hits.set(o.task.i, o);
    for (const a of w.animals) if (toils(a) && seen(a)) hits.set(a.node, a);

    // Whatever stands still is counted anew only when the view has moved on, or now and then.
    const now = `${Math.round(D.at.x / 1.5)} ${Math.round(D.at.z / 1.5)} ${Math.round(V.yaw * 12)} ${Math.round(V.tile / 3)} ${G.changed} ${[...hits.keys()].join()} ${V.wave ? 'w' : ''} ${w.towers.map((c) => Math.round((risingAt(w, c)?.f ?? 0) * 60)).join('')}`;
    if (now !== D.stamp || t - D.count > 0.4 || t < D.count) { D.stamp = now; D.count = t; setDown(V, w, me, ui, t, seen, box, hits); }
    if (V.wave || D.lines !== V.edges || D.count === t) { D.lines = V.edges; ward(V, w); }
    D.border.look.opacity = CALM ? 0.75 : 0.72 + Math.sin(t * 1.3) * 0.2;

    alive(V, w, me, ui, t, dt, S, seen, lamps, eye, hits);
    inTheAir(V, w, t, S, seen);
    if (V.wave) blaze(V, t, lamps);
    if (ui.placing) ghost(V, w, me, ui);
    motes.look.uniforms.uScale.value = renderer.domElement.height / 2 / Math.tan((FOV * Math.PI) / 360); motes.end(); glow.end(); mark.end(); live.end();
    if (S.night < 0.02) shared.uLampAt.value.w = 0; else if (D.beat % 3 === 0 || first) lightLamps(lamps.concat(D.lamps), D.at.x, D.at.z, clamp(S.night * 1.2) * 1.9); else shared.uLampAt.value.w = clamp(S.night * 1.2) * 1.9;
    renderer.shadowMap.needsUpdate = D.beat % (V.plain ? 3 : 2) === 0 || first;
    renderer.render(scene, camera);

    const { g } = V; g.setTransform(V.dpr, 0, 0, V.dpr, 0, 0); g.clearRect(0, 0, V.w, V.h);
    if (V.wave && !CALM) for (const o of V.wave.grows) swarm(g, t - V.wave.t, ...V.at(o.m.x, o.m.y, 1.6), V.tile);
    drawLabels(V, w, me, ui, t, seen, D.piles, dt);
  }

  // A device that cannot keep up gets less in the air and on the ground, then a coarser picture.
  function keepPace(dt) {
    V.slow = (V.slow ?? 0) + (clamp(dt, 0, 0.1) - (V.slow ?? 0)) * 0.02; if (V.slow > 0.028) V.plain = true; else if (V.slow < 0.0185) V.plain = false;
    V.lag = V.slow > 0.03 ? (V.lag ?? 0) + Math.min(dt, 0.1) : 0; if (V.lag > 2 && D.sharp > 0.9) { D.sharp = D.sharp > 1.5 ? 1.4 : D.sharp > 1.2 ? 1.1 : 0.85; if (D.sharp < 1.2 && sun.shadow.mapSize.x > 1024) { sun.shadow.mapSize.set(1024, 1024); sun.shadow.map?.dispose(); sun.shadow.map = null; } V.lag = 0; V.slow = 0.02; D.size = ''; }
    if (V.lag > 6 && D.sharp < 0.9) V.tired = true;
    const size = `${V.w} ${V.h} ${D.sharp}`; if (size !== D.size) { D.size = size; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, D.sharp)); renderer.setSize(V.w, V.h, false); camera.aspect = V.w / V.h; }
  }

  // The camera looks down on you from the south, or from wherever it was turned to.
  function aim(V, ui, eye, G, dt, first) {
    const whole = (V.w < 520 ? 41 : 54) * V.zoom, far = G ? Math.min(1, Math.max(0.4, (Math.min(V.w, V.h * 0.8) / 2 / (G.reach + 1.6)) / whole)) : 1; V.show = !!G?.busy; V.pull = G ? 1 + (far - 1) * G.on : 1; V.tile = whole * V.pull;
    if (V.turnTo !== undefined && V.turnTo !== null) { const k = 1 - Math.exp(-dt * 10); V.yaw += (V.turnTo - V.yaw) * k; if (Math.abs(V.turnTo - V.yaw) < 0.002) { V.yaw = Math.abs(V.turnTo % TURN) < 0.01 ? 0 : V.turnTo; V.turnTo = null; } }
    const spot = ui.placing, on = G?.on ?? 0; let x = eye.x, y = eye.y;
    if (spot) { const r = Math.min(V.w, V.h) / V.tile * 0.3, d = Math.hypot(spot.x - V.x, spot.y - V.y); x = d > r ? spot.x + ((V.x - spot.x) / d) * r : V.x; y = d > r ? spot.y + ((V.y - spot.y) / d) * r : V.y; V.away = true; }
    x += (G ? G.m.x - x : 0) * on; y += (G ? G.m.y - y : 0) * on;
    if (V.away && !first) { const k = 1 - Math.exp(-dt * 7); V.x += (x - V.x) * k; V.y += (y - V.y) * k; if (!spot && Math.hypot(V.x - x, V.y - y) < 0.03) V.away = false; } else { V.x = x; V.y = y; }
    const cover = V.show ? 0 : ui.cover; V.lift = first ? cover : (V.lift ?? 0) + (cover - (V.lift ?? 0)) * (1 - Math.exp(-dt * 9));
    const steep = V.zoom > 1 ? 0.89 - (V.zoom - 1) * 0.3 : 0.89 + (1 - V.zoom) * 0.28, dist = V.h / 2 / Math.tan((FOV * Math.PI) / 360) / V.tile, high = land(V.x, V.y); D.pitch = steep; D.high = first ? high : D.high + (high - D.high) * (1 - Math.exp(-dt * 5)); D.far = dist;
    D.at.set(V.x, D.high + 0.55, V.y); camera.position.set(V.x + Math.sin(V.yaw) * Math.cos(steep) * dist, D.at.y + Math.sin(steep) * dist, V.y + Math.cos(V.yaw) * Math.cos(steep) * dist); camera.lookAt(D.at);
    camera.near = Math.max(0.5, dist * 0.25); camera.far = dist * 5; if (V.lift > 0.5) camera.setViewOffset(V.w, V.h, 0, V.lift / 2, V.w, V.h); else camera.clearViewOffset(); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    D.G.water.position.set(V.x, SEA, V.y);
  }

  // The light of the hour.
  const c1 = new Color(), c2 = new Color(), way = new Vector3();
  function daylight(S) {
    const { night, gold } = S, lean = night > 0.5 ? 0.62 : S.lean; way.set(-lean * 1.05, 1.25 - Math.abs(lean) * 0.22 - gold * 0.2, 0.38 - gold * 0.12).normalize();
    sun.color.copy(mixed('#fff1d6', '#ff9c52', gold * 0.85, c1)).lerp(c2.set('#8ea6f0'), night); sun.intensity = 3.5 - gold * 0.2 - night * 2.2;
    air.color.copy(mixed('#cfe4ff', '#f2b7a0', gold * 0.75, c1)).lerp(c2.set('#4c5fae'), night); air.groundColor.copy(mixed('#7d6f52', '#7a5548', gold * 0.7, c1)).lerp(c2.set('#2a2a4c'), night); air.intensity = 2.0 + gold * 0.15 - night * 0.8;
    scene.fog.color.copy(mixed('#b9d2da', '#e2ac86', gold * 0.8, c1)).lerp(c2.set('#141b3a'), night); scene.fog.near = D.far * 1.15; scene.fog.far = D.far * 3.4; renderer.setClearColor(scene.fog.color, 1);
    shared.uNight.value = clamp(night * 1.1 + gold * 0.35); shared.uRim.value.set(night > 0.5 ? '#5f78c8' : '#ffe2b0').multiplyScalar(night > 0.5 ? 0.35 : 0.22 + gold * 0.25);
    const u = D.G.water.material.uniforms; u.uSun.value.copy(way); u.uTone.value.copy(sun.color).multiplyScalar(0.72 - night * 0.42).add(c2.copy(air.color).multiplyScalar(0.3 - night * 0.1)); u.uSky.value.copy(scene.fog.color); u.uMist.value.copy(scene.fog.color); u.uFar.value.set(scene.fog.near, scene.fog.far);
    const h = 1 - night * 0.62; D.motes.look.uniforms.uHour.value.set(h * (1 - night * 0.1), h * (1 - gold * 0.1), h * (1 - gold * 0.2) + night * 0.12);
  }
  const u1 = new Vector3(), u2 = new Vector3(), mid = new Vector3(), UP = new Vector3(0, 1, 0);
  function shade(S, corners) {   // the shadow camera covers what is in view, and moves in whole dots so that edges never crawl
    let r = 0; mid.set(0, 0, 0); for (const c of corners) mid.add(v.set(c.x, 0, c.y)); mid.multiplyScalar(0.25); for (const c of corners) r = Math.max(r, Math.hypot(c.x - mid.x, c.y - mid.z)); r = Math.min(30, Math.ceil((r + 2) / 2) * 2);
    const cam = sun.shadow.camera, dot = (r * 2) / sun.shadow.mapSize.x; if (cam.right !== r) { cam.left = cam.bottom = -r; cam.right = cam.top = r; cam.near = 1; cam.far = 120; cam.updateProjectionMatrix(); }
    u1.crossVectors(UP, way).normalize(); u2.crossVectors(way, u1); for (const u of [u1, u2]) { const a = mid.dot(u); mid.addScaledVector(u, Math.round(a / dot) * dot - a); }
    sun.position.copy(mid).addScaledVector(way, 60); sun.target.position.copy(mid);
  }

  // ---- everything that stands still
  const MILD = { [GRASS]: ['#86a04a', '#9aad52', '#77964a'], [FOREST]: ['#5c7a3c', '#6b8642', '#54703c'], [HILL]: ['#97965c', '#87905c', '#a39c66'], [SAND]: ['#b9a868', '#a8a060', '#c2b27a'] };
  function setDown(V, w, me, ui, t, seen, box, hits) {
    const { stock: s, G } = D, x0 = Math.max(0, Math.floor(box[0] - 3)), y0 = Math.max(0, Math.floor(box[1] - 3)), x1 = Math.min(SIZE - 1, Math.ceil(box[2] + 3)), y1 = Math.min(SIZE - 1, Math.ceil(box[3] + 4)), lush = V.plain ? 1 : V.zoom < 0.75 ? 2 : 3;
    s.begin(); D.lamps = []; D.glints = []; D.smokes = []; D.shoals = []; D.woods = []; D.herbs = [];
    const taken = new Set(w.buildings.map((b) => Math.floor(b.y) * SIZE + Math.floor(b.x))), close = w.markets.filter((m) => !m.tower && seen(m, 9)), yards = w.towers.filter((c) => seen(c, 9)), o = { x: 0, y: 0 };
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
      o.x = x + 0.5; o.y = y + 0.5; if (!seen(o, 1.6)) continue;
      const i = y * SIZE + x, k = w.kind[i], on = w.ground[i], h = hash(i + 5), h2 = hash(i * 3 + 77), u = o.x + ((h & 31) - 15.5) / 110, q = o.y + ((h >> 5 & 31) - 15.5) / 110;
      if (w.road[i]) { if (on === WATER) { const along = (x > 0 && w.road[i - 1]) || (x < SIZE - 1 && w.road[i + 1]); s.put('bridge', bridge, 'plain', o.x, SEA + 0.33, o.y, along ? 0 : Math.PI / 2); } else s.put('cobbles', cobbles, 'plain', o.x, G.heightAt(o.x, o.y) + 0.005, o.y, ((h >> 3) % 4) * Math.PI / 2); }
      else if (k && NODES[k].water) { if (w.left[i]) D.shoals.push(i); }
      else if (k && !hits.has(i)) standing(s, w, i, k, u, q, h);
      if (on === FOREST && k === 1 && w.left[i]) D.woods.push(i);
      if (on === WATER || w.road[i] || taken.has(i)) continue;
      const square = close.some((m) => Math.hypot(m.x + 0.5 - o.x, m.y - 0.7 - o.y) < 5.6 && m.look > 0.2) || yards.some((c) => onFoot(c, o.x, o.y, -0.2)); if (square) continue;
      const tame = w.zone[i] ? 1 : 0, many = Math.max(0, (on === GRASS ? [1, 2, 4][lush - 1] : on === FOREST ? lush : lush - 1) - tame), tones = MILD[on] ?? MILD[GRASS];
      for (let n = 0; n < many; n++) { const r = hash(i * 13 + n * 101), a = x + (r % 97) / 97, b = y + ((r >> 8) % 89) / 89; if (G.heightAt(a, b) > SEA + 0.1) s.put(`tuft ${r % 3}`, tuft(r % 3), 'grass', a, G.heightAt(a, b), b, r % 7, 0.85 + ((r >> 4) % 9) / 12, 0.8 + ((r >> 6) % 9) / 10, toneOf(tones[(r >> 5) % 3], 0.8 + ((r >> 9) % 5) * 0.07)); }
      if (h2 % 11 === 0 && (on === GRASS || on === FOREST) && !k) { const n = (h2 >> 5) % FLOWERS.length; s.put(`flower ${n}`, flower(n), 'grass', u, G.heightAt(u, q), q, h2 % 6, 1.15); }
      if (on === FOREST && h2 % 5 === 1) { const a = x + 0.15, b = y + 0.8; s.put('fern', fern, 'grass', a, G.heightAt(a, b), b, h2 % 6, 0.8 + (h2 % 7) / 14, undefined, toneOf('#ffffff', 0.8 + (h2 % 5) / 12)); }
      if ((on === HILL && h2 % 4 === 2) || (on === SAND && h2 % 9 === 2) || h2 % 41 === 3) { const a = x + 0.75, b = y + 0.25; s.put('pebble', pebble, 'flat', a, G.heightAt(a, b), b, h2 % 6, 0.8 + (h2 % 8) / 8, undefined, toneOf(on === SAND ? '#b8a27c' : '#8b857d')); }
    }
    for (const m of w.markets) if (!m.tower && seen(m, 7)) {
      const old = worn(m.look), g = G.heightAt(m.x, m.y) + 0.012, lit = m.look > 0.5; s.put(`paving ${old}`, paving(old), 'plain', m.x, g, m.y); s.put(`market ${old}`, market(old), 'solid', m.x, g, m.y);
      if (lit) D.lamps.push([m.x, m.y, 5.4, 1, 'ward'], [m.x - 1.9, m.y + 0.5, 2.2, 0.6], [m.x + 1.9, m.y + 0.5, 2.2, 0.6]);
      for (const [k, p] of Object.entries(SQUARE)) if (k !== 'market') { const x = m.x + p.x, y = m.y + p.y; s.put(`${k} ${old}`, hall(k, old), 'solid', x, g, y); if (lit) D.lamps.push([x, y + 1.0, 3.2, 0.9], ...(k === 'world' ? [[x, y, 4.2, 0.5]] : [])); }
    }
    for (const b of w.buildings) if (seen(b)) { const { kind, tone, side } = styleOf(b), old = worn(b.look), g = G.heightAt(b.x, b.y); s.put(`house ${kind} ${tone} ${side} ${old}`, house(kind, tone, side, old), 'solid', b.x, g + 0.05, b.y); if (b.look > 0.6) { const c = chimneyOf(b); D.smokes.push([b.x + c[0], g + c[1] + 0.15, b.y + c[2], b.id]); } if (b.look > 0.45) D.lamps.push([b.x, b.y + 0.95, 3.1, 0.9]); }
    D.piles = []; for (const o of w.settlers) for (const id in o.piles) if (seen(o.piles[id])) { const m = marketBy(w, +id), p = o.piles[id], value = treasure(o, m), n = Math.round(heapOf(value) * 12), rich = value >= 20000 ? 2 : value >= 5000 ? 1 : 0, cloth = tunicOf(o, o === me); D.piles.push({ s: o, m, p, value }); s.put(`pile ${n} ${rich} ${cloth}`, pile(n, rich, cloth), 'plain', p.x, G.heightAt(p.x, p.y) + 0.05, p.y, 0.2); if (value > 40) D.glints.push([p.x, G.heightAt(p.x, p.y) + 0.2 + heapOf(value), p.y, o.id * 31 + m.id, 1.6]); }
    for (const d of w.drops) if (seen(d)) { s.put('sack', sack, 'plain', d.x, G.standAt(d.x, d.y), d.y, d.x * 7); D.glints.push([d.x, G.standAt(d.x, d.y) + 0.4, d.y, Math.round(d.x * 9), 2]); }
    for (const c of w.towers) if (seen(c, 9)) {
      const full = Object.keys(c.hoard).length > 0 || c.coins > 0, lord = c.master && settler(w, c.master), fire = c.race ? GLOW[c.race] : lord && c.level ? 'gold' : null, cloth = lord ? tunicOf(lord, lord === me) : colours[c.race] ?? null, kind = kindOfTower(c), y = c.y + TOWER_AT, rise = risingAt(w, c);
      const main = (lit, tall) => s.put(`tower ${kind} ${lit} ${cloth}`, spireOf(kind, lit, cloth), 'solid', c.x, G.heightAt(c.x, y), y, 0, 1, tall), part = (o, lit, tall, grand) => s.put(`${o.k} ${kind} ${lit} ${cloth} ${o.long} ${grand}`, DEEP[o.k](kind, lit, cloth, o, grand), 'solid', c.x + o.x, G.heightAt(c.x + o.x, c.y + o.y), c.y + o.y, (o.side ?? 0) * Math.PI / 2, 1, tall);
      if (c.level) main(fire); else s.put(`ruin ${kind} ${cloth}`, ruinOf(kind, cloth), 'solid', c.x, G.heightAt(c.x, y), y); for (const o of partsOf(c.level)) { part(o, fire, 1, c.level >= STAGE.castle); if (fire && o.k !== 'rampart') D.lamps.push([c.x + o.x, c.y + o.y + 0.9, o.k === 'keep' ? 5 : 2.4, 0.7, fire]); }
      if (rise && !c.level) main(null, rise.f); else if (rise) for (const o of rise.parts) part(o, null, rise.f, false);   // out of the ground, as it is built
      s.put(`yard ${c.race} ${full}`, c.race ? den(c.race, full) : yard(full), 'solid', c.x, G.heightAt(c.x, c.y + 0.6), c.y);
      if (fire) D.lamps.push([c.x, y + 1.6, 3.6, 0.9, fire], [c.x, y, 7, 0.45, fire]); if (fire) D.lamps.push([c.x + HEARTH[0], c.y + HEARTH[1], 4.6, 1, fire], [c.x, c.y - 0.4, 2.6, 0.7, fire]);
    }
    for (const o of V.relics) if (seen(o, 3) && !o.round.some((i) => w.zone[i] || w.road[i])) { s.put(`relic ${o.k}`, relic(o.k), 'solid', o.x, G.heightAt(o.x, o.y), o.y, hash(o.round[0]) % 7 / 6 - 0.5); if (o.k === 'shrooms') D.lamps.push([o.x, o.y, 2.4, 0.8, 'ward']); }
    if (!V.wave) posts(s, V, seen); s.end();
  }
  const FORMS = 2;
  function standing(s, w, i, k, x, y, h, lean = 0) {   // a tree, a rock, a vein or herbs
    if (!NODES[k] || NODES[k].water) return;   // struck a moment ago, and cleared or paved over since
    const { G } = D, left = w.left[i], g = G.heightAt(x, y), wide = 0.88 + ((h >> 10) % 9) / 30, tone = 0.9 + ((h >> 12) % 8) / 36;
    if (k === 1) { if (left) { const kind = kindOfTree(w, i), n = (h >> 7) % FORMS; s.put(`tree ${kind} ${n}`, tree(kind, n), 'plant', x + lean, g, y, h % 7, wide, wide * (0.95 + ((h >> 14) % 7) / 24), [tone, tone, tone]); } else if (!w.zone[i] || h % 3 === 0) s.put('stump', stump, 'plain', x, g, y, h % 7); }
    else if (k === 5) { if (left) { s.put('herbs', herbs, 'grass', x, g, y, h % 7, 0.7 + left / 12); D.herbs.push(i); } }
    else if (left) { const f = 0.72 + 0.32 * (left / NODES[k].amount), n = (h >> 7) % FORMS; s.put(`rock ${k} ${n}`, rock(k, n), 'plain', x + lean, g, y, h % 7, f, f, [tone, tone, tone]); if (k > 2) D.glints.push([x, g + 0.35, y, i, 1]); } else if (!w.zone[i] || h % 3 === 0) s.put('rubble', rubble, 'plain', x, g, y, h % 7);
  }
  function posts(s, V, seen) { for (const e of V.edges) for (let n = 0; n < e.posts.length; n++) { const a = e.posts[n]; if (seen(a, 2) && !(e.wild && inWalls(D.w, a)) && (n || e.posts.length < 2 || Math.hypot(a.x - e.posts.at(-1).x, a.y - e.posts.at(-1).y) > 1)) { s.put(`ward ${n % 4} ${e.wild}`, wardStone(n % 4, e.wild), 'plain', a.x, land(a.x, a.y), a.y, n * 1.3, 0.95); D.lamps.push([a.x, a.y, 1.9, 0.9, e.wild ? 'gold' : 'ward']); } } }

  // The border of a zone: a band of light on the ground, and a veil that rises from it.
  function ward(V, w) {
    const b = D.border, r = D.far * 1.7; b.begin();
    for (const e of V.edges) { const p = e.now, [glow, core] = e.wild ? EMBER : [WARD, '#e4fff8']; for (let i = 1; i < p.length; i++) {
      const a = p[i - 1], c = p[i]; if (Math.abs(a.x - V.x) > r || Math.abs(a.y - V.y) > r || (e.wild && inWalls(w, a) && inWalls(w, c))) continue; const l = Math.hypot(c.x - a.x, c.y - a.y) || 1, nx = -(c.y - a.y) / l, ny = (c.x - a.x) / l;
      const at = (o, k, up = 0.05) => [o.x + nx * k, land(o.x + nx * k, o.y + ny * k) + up, o.y + ny * k];
      b.quad(at(a, -0.3), at(c, -0.3), at(c, 0), at(a, 0), glow, 0, 0.34); b.quad(at(a, 0), at(c, 0), at(c, 0.3), at(a, 0.3), glow, 0.34, 0); b.quad(at(a, -0.035), at(c, -0.035), at(c, 0.035), at(a, 0.035), core, 0.7); b.quad(at(a, 0), at(c, 0), at(c, 0, 0.75), at(a, 0, 0.75), glow, 0.26, 0);
    } } b.end();
  }

  // ---- everything that moves
  const spin = (p, want, dt, k = 11) => { let d = (want - p.head) % TURN; if (d > Math.PI) d -= TURN; if (d < -Math.PI) d += TURN; p.head += d * (1 - Math.exp(-dt * k)); };
  const puppet = (id, k, make) => { let p = D.folk.get(id); if (p && p.k !== k) { p.leave(); p = null; } if (!p) { p = make(); p.k = k; D.folk.set(id, p); } p.beat = D.beat; return p; };
  function stand(p, o, head, y, size) { const m = p.mesh; if (!m.parent) scene.add(m); m.visible = true; m.position.set(o.x, y, o.y); m.rotation.y = head; m.scale.setScalar(size); }
  // Follows someone smoothly, and turns them the way they go or towards what they are at.
  function follow(o, dt, at) { const was = V.seen.get(o.id), dx = was ? o.x - was.x : 0, dy = was ? o.y - was.y : 0, p = smoothed(V, o, dt), far = Math.hypot(dx, dy); p.head ??= V.yaw + (o.dir < 0 ? -0.7 : 0.7); p.on = far > 0.02 && far < 3; const h = D.G.standAt(o.x, o.y); p.h = p.h === undefined || far > 3 ? h : p.h + (h - p.h) * (1 - Math.exp(-dt * 14)); if (p.on) spin(p, Math.atan2(dx, dy), dt); else if (at) spin(p, Math.atan2(at.x - p.x, at.y - p.y), dt); return p; }
  // What someone is busy with, so that they face it.
  const atWork = (w, s) => { const T = s.task; return !T || s.moving ? null : T.k === 'gather' ? { x: (T.i % SIZE) + 0.5, y: Math.floor(T.i / SIZE) + 0.5 } : T.k === 'fight' || T.k === 'skin' ? w.animals.find((a) => a.id === T.id) ?? w.settlers.find((o) => o.id === T.id) : T.k === 'build' ? T : T.k === 'raise' ? { x: T.x, y: T.y - 3.9 } : null; };
  function alive(V, w, me, ui, t, dt, S, seen, lamps, eye, hits) {
    const { motes, mark, live, G } = D, who = [], fold = shared.uFolk.value, k = renderer.getPixelRatio();
    for (const [i, o] of hits) { const { since } = blow(o.id, t), kind = w.kind[i], h = hash(i + 5), x = (i % SIZE) + 0.5 + ((h & 31) - 15.5) / 110, y = Math.floor(i / SIZE) + 0.5 + ((h >> 5 & 31) - 15.5) / 110; standing(live, w, i, kind, x, y, h, since < 0.35 && !CALM ? Math.sin(since * 40) * 0.035 * (1 - since / 0.35) : 0); chips(x, G.heightAt(x, y) + (kind === 1 ? 0.6 : 0.4), y, since, SPLINTERS[kind] ?? SPLINTERS[4], i, Math.atan2(o.x - x, o.y - y)); }
    for (const s of w.settlers) {
      const T = s.task; if (!seen(s) && s !== me) continue;
      const spot = atWork(w, s), p = s === me ? eye : follow(s, dt, spot), i = Math.floor(clamp(s.y, 0, SIZE - 1)) * SIZE + Math.floor(clamp(s.x, 0, SIZE - 1)), wet = w.ground[i] === WATER && !w.road[i];
      const L = lookOf(w, s, s === me), f = puppet(`s${s.id}`, 'human', () => new Puppet(HUMAN)); dressed(f, L); let how = poseOf(w, s); if (wet) how = 'swim'; const { turn, since } = blow(s.id, t), casts = fishing(w, s), near = casts ? T.t / swingTime(s, NODES[w.kind[T.i]].gives) : 0;
      let up = 0; if (how === 'ride') { const h = puppet(`h${s.id}`, 'horse', () => fourLegs('horse')); dressBeast(h, { k: 'horse', kind: s.mount }); trot(h, t, s.id, { fast: true, moving: true }); stand(h, p, p.head, p.h, BODY * 1.02); up = 0.5; if (!CALM) for (let n = 0; n < 5; n++) { const a = (t * 1.6 + n / 5) % 1; motes.add(p.x - Math.sin(p.head) * (0.4 + a), p.h + 0.05 + a * 0.3, p.y - Math.cos(p.head) * (0.4 + a), 0.25 + a * 0.5, '#b8a27c', 0.35 * (1 - a)); } }
      pose(f, how, t, s.id, { pace: 1, turn, reach: near }); stand(f, p, p.head, p.h + up, BODY); who.push([p, p.h + 0.7, s === me]);
      if (how === 'hit' && T.k === 'craft') { const hot = /bar|sword|axe|pick|knife|mail|copper|iron|_ring|_crown/.test(T.id), x = p.x + Math.sin(p.head) * 0.62, y = p.y + Math.cos(p.head) * 0.62; live.put(`bench ${hot}`, bench(hot), 'plain', x, G.heightAt(x, y), y, p.head + 1.57); chips(x, G.heightAt(x, y) + 0.55, y, since, hot ? ['#ffe27a', '#ff8a2c', '#fff3c4'] : ['#d6ae78', '#a87545', '#ecd3a2'], 3, p.head + 3.14, hot); }
      if (how === 'hit' && T.k === 'fight' && spot) chips(spot.x, G.standAt(spot.x, spot.y) + 0.6, spot.y, since, ['#ffe9b8', '#ffffff', '#d6402f'], s.id, p.head + 3.14, true);
      if (how === 'walk' && s.eq && !CALM && !wet) { const a = (t * 3.3 + s.id) % 1; motes.add(p.x - Math.sin(p.head) * a * 0.3, p.h + 0.04 + a * 0.12, p.y - Math.cos(p.head) * a * 0.3, 0.14 + a * 0.2, '#a8987a', 0.22 * (1 - a)); }
      if (casts) cast(f, s, p, T.i, near, t, w);
      if (wet && !CALM) for (let n = 0; n < 2; n++) { const a = (t * 0.9 + n / 2) % 1; mark.ring(p.x, p.y, 0.25 + a * 0.5, 0.03, '#dff1ea', 0.4 * (1 - a), () => SEA + 0.02, { n: 20 }); }
      if (S.night > 0.02) lamps.push([p.x, p.y, s === me ? 4 : 2.2, s === me ? 0.75 : 0.5]);
    }
    for (const a of w.animals) if (seen(a, 3)) {
      const foe = a.foe && w.settlers.find((s) => s.id === a.foe), aim = foe ?? (toils(a) ? { x: (a.node % SIZE) + 0.5, y: Math.floor(a.node / SIZE) + 0.5 } : null), p = follow(a, a.dead ? 0 : dt, aim), camp = !!a.camp, z = a.k === 'dragon' || KIN[a.k] ? 0.96 : BODY * (a.k === 'goblin' && a.id % 3 === 0 ? 1.1 : 1), fast = !!(a.foe || a.run || (camp && a.job !== 'guard' && a.job !== 'farm')), strike = aim && !p.on && Math.hypot(aim.x - a.x, aim.y - a.y) < 1.8, turn = strike ? strikeOf(a.id, t) : null;
      if (a.k === 'dragon') { const f = puppet(a.id, a.k, dragonPuppet); dressDragon(f, a); coil(f, t, a.id, { moving: p.on, foe: !!a.foe, dead: a.dead, turn }); stand(f, p, p.head, p.h, z); if (a.foe && !a.dead && !CALM) breath(p, z, t, a.id, turn); }
      else if (camp && a.k !== 'warg') { const f = puppet(a.id, a.k, () => folkPuppet(a.k)); dressFolk(f, a); if (a.dead) fallen(f); else if (strike) pose(f, 'hit', t, a.id, { turn }); else pose(f, p.on ? 'walk' : 'stand', t, a.id, { pace: (fast ? 1.15 : 0.55) * (a.k === 'troll' ? 0.6 : 1), heavy: a.k === 'troll' ? 2 : 1 }); stand(f, p, p.head, p.h, z); }
      else { const f = puppet(a.id, a.k, () => fourLegs(a.k)); dressBeast(f, a); trot(f, t, a.id, { fast, moving: p.on, dead: a.dead, foe: !!a.foe }); stand(f, p, p.head, p.h, z); }
      if (!a.dead) who.push([p, p.h + 0.5, false]);
    }
    for (const [id, p] of D.folk) if (p.beat !== D.beat) { if (p.mesh) p.mesh.visible = false; if (D.beat - p.beat > 1200) { p.leave(); D.folk.delete(id); } }
    // Trees in front of anyone open up, and houses in front of you.
    who.sort((a, b) => b[2] - a[2] || Math.hypot(a[0].x - V.x, a[0].y - V.y) - Math.hypot(b[0].x - V.x, b[0].y - V.y));
    for (let n = 0; n < fold.length; n++) { const o = who[n]; if (!o) { fold[n].set(0, 0, 0); continue; } v.set(o[0].x, o[1], o[0].y).applyMatrix4(camera.matrixWorldInverse); const z = -v.z; v.applyMatrix4(camera.projectionMatrix); fold[n].set((v.x + 1) / 2 * V.w * k, (v.y + 1) / 2 * V.h * k, z); }
    shared.uFade.value.set(V.tile * k * 1.35, 0.7);
    // Under you, and under what the action button would go for.
    const g = (x, y) => Math.max(G.standAt(x, y, false), SEA) + 0.045, e = V.seen.get(me.id); mark.ring(e.x, e.y, 0.5, 0.11, '#1b1418', 0.42, g); mark.ring(e.x, e.y, 0.5, 0.05, '#ffd97a', 0.95, g);
    if (ui.aim) { const o = ui.aim.mark ?? V.seen.get(ui.aim.at.id) ?? ui.aim.at, y = o.y, r = (ui.aim.wide ?? 0.56) * 1.15 + (CALM ? 0 : Math.sin(t * 4) * 0.03), more = { n: 16, dash: 1, run: CALM ? 0 : t * 0.4 }; mark.ring(o.x, y, r, 0.13, '#1b1418', 0.5, g, more); mark.ring(o.x, y, r, 0.07, '#ffb27a', 1, g, more); }
    for (const m of w.markets) if (!m.tower && seen(m, 3)) { const lit = m.look > 0.5, y = G.heightAt(m.x, m.y) + (lit ? 1.75 + (CALM ? 0 : Math.sin(t * 1.2 + m.id) * 0.07) : 1.45); live.put('crystal', crystal, 'plain', m.x, y, m.y, CALM ? 0 : lit ? t * 0.5 : 0.4, lit ? 1 : 0.9, undefined, lit ? undefined : [0.3, 0.32, 0.36]); if (lit) motes.add(m.x, y, m.y, 2.6, '#6fe8d4', 0.34 + (CALM ? 0 : Math.sin(t * 1.4 + m.id) * 0.1), 1); if (lit && !CALM) for (let n = 0; n < 8; n++) { const a = (t * 0.2 + n / 8) % 1, q = n * 2.4 + a * 4; motes.add(m.x + Math.sin(q) * (0.7 - a * 0.3), y - 1.2 + a * 2.8, m.y + Math.cos(q) * (0.7 - a * 0.3), 0.09, '#d8fff4', Math.sin(a * 3.14) * 0.9, 1); } }
    for (const i of D.shoals) shoal(live, w, i, t);
    if (V.wave) { D.lamps = D.lamps.filter((l) => l[2] !== 1.9); posts(live, V, seen); }
  }
  function chips(x, y, z, since, tones, seed, way = 0, glow = false) { if (since > 0.5 || CALM) return; for (let n = 0; n < 10; n++) { const q = hash(seed * 31 + n), a = way + ((q % 100) / 100 - 0.5) * 2.4, f = 0.8 + ((q >> 7) % 50) / 50, u = 1.4 + ((q >> 4) % 60) / 50; D.motes.add(x + Math.sin(a) * f * since, y + u * since - 4.2 * since * since, z + Math.cos(a) * f * since, 0.1 * (1 - since), tones[n % tones.length], 1, glow ? 0.6 : 0, 1); } }
  function shoal(s, w, i, t) {
    const k = w.kind[i], pike = k === 7, r = hash(i), n = Math.min(pike ? 3 : 4, Math.ceil(w.left[i] / 2)), dir = r & 1 ? 1 : -1, x = (i % SIZE) + 0.5, y = Math.floor(i / SIZE) + 0.5;
    for (let j = 0; j < n; j++) { const a = dir * (CALM ? 1 : t) * (pike ? 0.5 : 0.9) + (j * TURN) / n + r, d = 0.42; s.put(`fish ${pike}`, fish(pike), 'flat', x + Math.cos(a) * d, SEA - 0.015, y + Math.sin(a) * d, -a - (dir > 0 ? 1 : -1) * Math.PI / 2 + (CALM ? 0 : Math.sin(t * (pike ? 5 : 9) + j * 2) * 0.2), 1.25); }
    if (!CALM) for (let j = 0; j < 2; j++) { const a = (t * 0.4 + (r % 100) / 100 + j * 0.5) % 1; D.mark.ring(x, y, 0.12 + a * 0.55, 0.035, '#e4f4ee', 0.5 * (1 - a) * Math.min(1, a * 6), () => SEA + 0.02, { n: 22 }); }
  }
  const tip = new Vector3();
  function cast(f, s, p, i, near, t, w) {   // a line from the tip of the rod to the float
    f.mesh.updateMatrixWorld(true); tipOf(f, tip); const x = (i % SIZE) + 0.5, y = Math.floor(i / SIZE) + 0.5, got = s.got && w.t - s.got.t < 0.5, bob = CALM ? 0 : Math.sin(t * 3 + s.id) * 0.02 - (near > 0.88 ? 0.09 : 0), end = [x, SEA + 0.05 + bob, y], n = 10, r = u1.setFromMatrixColumn(camera.matrixWorld, 0), q = 0.012; let was = null;
    for (let j = 0; j <= n; j++) { const a = j / n, o = [tip.x + (end[0] - tip.x) * a, tip.y + (end[1] - tip.y) * a - Math.sin(a * Math.PI) * 0.22, tip.z + (end[2] - tip.z) * a]; if (was) D.mark.quad([was[0] - r.x * q, was[1], was[2] - r.z * q], [was[0] + r.x * q, was[1], was[2] + r.z * q], [o[0] + r.x * q, o[1], o[2] + r.z * q], [o[0] - r.x * q, o[1], o[2] - r.z * q], '#f3ead0', 0.8); was = o; }
    D.motes.add(...end, 0.15, '#efe3c4', 1, 0, 1); D.motes.add(end[0], end[1] + 0.05, end[2], 0.12, '#c3281b', 1, 0, 1); if (!CALM) D.mark.ring(x, y, 0.16 + Math.sin(t * 3 + s.id) * 0.03, 0.025, '#dff1ea', 0.6, () => SEA + 0.02, { n: 18 });
    if (got) for (let n = 0; n < 9; n++) { const a = (w.t - s.got.t) * 2, u = n * 0.7; D.motes.add(x + Math.cos(u) * a * 0.3, SEA + 0.4 * Math.sin(a * 3.1), y + Math.sin(u) * a * 0.3, 0.08, '#eaf6f0', 0.9, 0, 1); }
  }
  function breath(p, z, t, id, turn) { const on = turn !== null && turn > -0.6; for (let n = 0; n < (on ? 26 : 5); n++) { const a = (t * (on ? 1.7 : 0.8) + n / (on ? 26 : 5)) % 1, h = hash(id + n), d = 2.0 * z + a * (on ? 2.1 : 0.25), s = (((h % 100) / 100) - 0.5) * a * (on ? 1.0 : 0.3), x = p.x + Math.sin(p.head) * d + Math.cos(p.head) * s, y = p.y + Math.cos(p.head) * d - Math.sin(p.head) * s; if (on) D.motes.add(x, p.h + 1.7 - a * 1.1, y, 0.3 + a * 0.7, a < 0.25 ? '#fff0a8' : a < 0.6 ? '#ff9a2e' : '#d8421c', (1 - a) * 0.8, 1); else D.motes.add(x, p.h + 1.9 + a * 0.6, y, 0.15 + a * 0.3, '#8a8088', 0.3 * (1 - a)); } }

  // ---- smoke, fires, sparks and small lives
  function inTheAir(V, w, t, S, seen) {
    const { motes: m, G } = D, k = CALM ? 0 : 1;
    if (k) for (const [x, y, z, id] of D.smokes) for (let n = 0; n < 6; n++) { const a = (t * 0.16 + n / 6 + (id % 10) / 10) % 1; m.add(x + Math.sin(t * 0.5 + id + a * 3) * 0.12 * a + a * 0.55, y + a * 1.5, z + a * 0.1, 0.2 + a * 0.62, '#cdc6c4', 0.36 * Math.min(1, a * 6) * (1 - a)); }
    for (const c of w.towers) if ((c.race || (c.master && c.level)) && seen(c, 4)) {
      const x = c.x + HEARTH[0], z = c.y + HEARTH[1], y = G.heightAt(c.x, c.y + 0.6) + 0.08, f = FIRE[GLOW[c.race]] ?? FIRE.gold;
      for (let n = 0; n < 15; n++) { const h = hash(c.id * 7 + n), a = k ? (t * (0.9 + (h % 5) / 10) + n / 15) % 1 : n / 15, r = 0.2 * (1 - a), q = h % 7; m.add(x + Math.cos(q) * r + Math.sin(t * 5 + n) * 0.03 * k, y + a * 0.85, z + Math.sin(q) * r, 0.42 * (1 - a * 0.75), f[a < 0.25 ? 0 : a < 0.6 ? 1 : 2], 0.75 * (1 - a), 1); }
      m.add(x, y + 0.3, z, 2.8, f[1], 0.16 + S.night * 0.14 + Math.sin(t * 9) * 0.02 * k, 1);
      if (k) for (let n = 0; n < 5; n++) { const a = (t * 0.2 + n / 5) % 1; m.add(x + Math.sin(t * 0.6 + n) * 0.1 + a * 0.5, y + 0.8 + a * 1.7, z, 0.25 + a * 0.6, '#7d7680', 0.3 * (1 - a)); const b = (t * 0.7 + n / 5) % 1; m.add(x + Math.sin(n * 9 + b * 5) * 0.22, y + 0.4 + b * 1.5, z + Math.cos(n * 7) * 0.2, 0.05, f[0], 1 - b, 1, 1); }
    }
    for (const [x, y, z, id, pace] of D.glints) { const a = (t * 0.35 * pace + (hash(id + 3) % 1000) / 1000) % 1; if (!k || a > 0.12) continue; const s = Math.sin((a / 0.12) * Math.PI); m.add(x + ((hash(id) % 40) - 20) / 90, y + ((hash(id + 9) % 20) - 5) / 70, z + 0.15, 0.4 * s, '#fffbe6', 0.95 * s, 1); m.add(x + ((hash(id) % 40) - 20) / 90, y + ((hash(id + 9) % 20) - 5) / 70, z + 0.15, 0.1 * s, '#ffffff', 1, 1, 1); }
    if (S.night > 0.25) for (const [x, y, r, a, kind] of D.lamps) if (kind !== 'ward' && r < 3.3) m.add(x, land(x, y) + 0.6, y, 1.5, '#ffb75a', 0.2 * a * S.night, 1);
    if (!k) return;
    if (S.night < 0.4) for (const i of D.herbs) { if (hash(i) % 2) continue; const a = t * 0.7 + i, x = (i % SIZE) + 0.5 + Math.sin(a) * 0.7 + Math.sin(a * 2.7) * 0.2, y = Math.floor(i / SIZE) + 0.5 + Math.cos(a * 1.3) * 0.5, f = Math.abs(Math.sin(t * 13 + i)), c = ['#efe8d2', '#e8bf4c', '#d9708f', '#8fb4f0'][i % 4]; for (const q of [-1, 1]) m.add(x + q * 0.035 * f, land(x, y) + 0.6 + Math.sin(a * 2) * 0.15, y, 0.085, c, 1, 0, 1); }
    if (!V.plain) for (const i of D.woods) { const h = hash(i + 41); if (S.night > 0.3 ? h % 3 : h % 4) continue; const x = (i % SIZE) + 0.5 + Math.sin(t * 0.4 + h) * 0.8, y = Math.floor(i / SIZE) + 0.5 + Math.cos(t * 0.5 + h) * 0.7, up = land(x, y) + 0.7 + Math.sin(t * 0.6 + h) * 0.4; if (S.night > 0.3) { const a = Math.max(0, Math.sin(t * 1.4 + (h % 60))) ** 3 * S.night; m.add(x, up, y, 0.32, '#d8f07a', a * 0.7, 1); m.add(x, up, y, 0.06, '#fbffd0', a, 1, 1); } else m.add(x, up + 0.5, y, 0.05, '#ffe9b0', 0.45 + Math.sin(t + h) * 0.3, 0.8); }
  }

  // A city that grows: a wave of light, a shaft from the stone at its heart, sparks on the new land.
  function blaze(V, t, lamps) {
    const W = V.wave, { glow, motes } = D; if (CALM) return; const T = t - W.t, g = (x, y) => land(x, y) + 0.08;
    for (const o of W.grows) {
      const { x, y } = o.m, y0 = land(x, y), on = ease(GATHER - 0.1, GATHER + 0.12, T) * (1 - ease(2.2, 3.3, T)), rise = ease(GATHER - 0.05, GATHER + 0.4, T), warm = ease(0, GATHER, T) * (1 - ease(2.4, 3.8, T)), r = u1.setFromMatrixColumn(camera.matrixWorld, 0);
      lamps.push([x, y, o.to * 1.3, clamp(T * 0.8)]);
      for (const lag of [0, 0.16, 0.34]) { const f = (T - GATHER - lag) / 1.35; if (f <= 0 || f >= 1) continue; const q = Math.max(0.1, (o.to + 1.5) * (1 - (1 - f) ** 2)); glow.ring(x, y, q, 0.7, '#e0a83a', 0.4 * (1 - f) * (1 - lag), g, { n: 72, soft: true }); glow.ring(x, y, q, 0.16, '#fff0b8', 0.8 * (1 - f) * (1 - lag), g, { n: 72 }); }
      motes.add(x, y0 + 1.6, y, 5 + warm * 4 + on * 5, '#ffcf6a', warm * 0.6, 1);
      if (on > 0) for (const [w, a, c] of [[1.1, 0.4, '#ffd678'], [0.4, 0.9, '#fffae0']]) { const h = 13 * rise, u = r.x * w, q = r.z * w, z = [x, y0 + 0.8, y]; for (const s of [-1, 1]) { const e = [x + u * s, y0 + 0.8, y + q * s], n = this3(c); glow.dot(z, n, on * a); glow.dot(e, n, 0); glow.dot([x, y0 + 0.8 + h, y], n, 0); } }
      for (let n = 0; n < 90; n++) { const h = hash(n * 31 + W.seed), a = (h % 628) / 100, q = o.from + (o.to - o.from) * (((h >> 9) % 100) / 100), f = (T - 1.8 - ((h >> 4) % 100) / 100) / 1.5; if (f <= 0 || f >= 1) continue; const u = x + Math.cos(a) * q, z = y + Math.sin(a) * q; motes.add(u + Math.sin(f * 6 + n) * 0.15, land(u, z) + f * 2, z, 0.15, n % 3 ? '#ffe9a0' : '#a8ffe6', Math.sin(f * 3.1416), 1); }
    }
  }
  const this3 = (c) => { const n = parseInt(c.slice(1), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };

  // The spot you are choosing for a building or your treasure.
  function ghost(V, w, me, ui) {
    const p = ui.placing, own = p.k === 'pile' && marketBy(w, p.m), why = own ? cannotPile(w, me, own, p.x, p.y) : cannotBuild(w, me, p.k, p.x, p.y), tone = why ? [1.5, 0.45, 0.4] : [1.05, 1.15, 0.95], y = land(p.x, p.y) + 0.05, s = D.live, c = why ? '#e8432c' : '#ffe9b8';
    if (own) { const n = Math.round(heapOf(treasure(me, own)) * 12); s.put(`pile ${n} 0 ${tunicOf(me, true)}`, pile(n, 0, tunicOf(me, true)), 'plain', p.x, y, p.y, 0.2, 1, 1, tone); } else if (p.k === 'market') s.put('market 0', market(0), 'solid', p.x, y, p.y, 0, 1, 1, tone); else { const { kind, tone: roof, side } = styleOf({ id: 0 }); s.put(`house ${kind} ${roof} ${side} 0`, house(kind, roof, side, 0), 'solid', p.x, y, p.y, 0, 1, 1, tone); }
    const at = (u, q) => [p.x + u, land(p.x + u, p.y + q) + 0.06, p.y + q], e = 0.05; for (const k of [-1, 1]) for (let n = -4; n < 4; n++) { const a = n / 4, b = a + 0.25; D.mark.quad(at(a, k - e), at(b, k - e), at(b, k + e), at(a, k + e), c, 1); D.mark.quad(at(k - e, a), at(k - e, b), at(k + e, b), at(k + e, a), c, 1); }
  }

  // ---- your own picture, for the page about you and the corner of the screen
  const room = new Scene(), lens = new PerspectiveCamera(22, 1, 0.5, 20), doll = new Puppet(HUMAN), key = new DirectionalLight('#fff0d8', 3.6), back = new DirectionalLight('#8fb0ff', 2.2); key.position.set(-2.2, 3, 3.4); back.position.set(2.6, 2.2, -3); room.add(key, back, new HemisphereLight('#e6eeff', '#6b5a48', 1.7));
  function paintWants() {
    const all = D.wants; D.wants = []; const night = shared.uNight.value, lamp = shared.uLampAt.value.w; shared.uNight.value = 0.3; shared.uLampAt.value.w = 0; shared.uFolk.value.forEach((f) => f.set(0, 0, 0));
    for (const { c, w, me, whole } of all) {
      const L = lookOf(w, { ...me, moving: false, task: null }, true); dressed(doll, L); if (!doll.mesh.parent) room.add(doll.mesh); pose(doll, 'stand', 0, 0); doll.mesh.rotation.y = whole ? -0.42 : -0.5;
      const width = c.width, height = c.height, mid = whole ? 0.8 : 1.3, d = whole ? 5.1 : 1.95; if (width > renderer.domElement.width || height > renderer.domElement.height) continue;
      lens.aspect = width / height; lens.position.set(0, mid + d * 0.13, d); lens.lookAt(0, mid + (L.hat && !whole ? 0.06 : 0), 0); lens.updateProjectionMatrix();
      const k = renderer.getPixelRatio(); renderer.setClearColor(0, 0); renderer.setViewport(0, 0, width / k, height / k); renderer.setScissor(0, 0, width / k, height / k); renderer.setScissorTest(true); renderer.clear(); renderer.shadowMap.needsUpdate = false; renderer.render(room, lens);
      const g = c.getContext('2d'); g.clearRect(0, 0, width, height); g.drawImage(renderer.domElement, 0, renderer.domElement.height - height, width, height, 0, 0, width, height);
    }
    renderer.setScissorTest(false); renderer.setViewport(0, 0, V.w, V.h); shared.uNight.value = night; shared.uLampAt.value.w = lamp;
  }

  D.lower = () => { for (const p of D.folk.values()) p.leave(); doll.leave(); canvas.remove(); D.stock.free(); D.live.free(); for (const o of [D.motes, D.glow, D.mark, D.border]) o.free(scene); D.G?.free(); renderer.dispose(); };
  return D;
}
