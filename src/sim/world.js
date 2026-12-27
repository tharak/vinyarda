// The land: terrain from a seed, what grows on it, and which market holds which tile.
import { SIZE, REACH_BASE, RING, RING_COST, RING_KEEP, RUIN_BELOW, REVIVE_AT, ROAD_SPEED, WATER_SPEED, CAST, NODES, VEINS, LEAST_IRON } from './data.js';

export const WATER = 0, SAND = 1, GRASS = 2, FOREST = 3, HILL = 4;

// Random numbers live in the world's own state, so a saved game continues exactly.
export function rand(w) {
  w.rng = (w.rng + 0x6d2b79f5) >>> 0;
  let t = w.rng;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
export const pick = (w, list) => list[Math.floor(rand(w) * list.length)];
export const between = (w, a, b) => a + (b - a) * rand(w);

const hash = (x, y, s) => {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};
const smooth = (t) => t * t * (3 - 2 * t);
function noise(x, y, s) {
  const x0 = Math.floor(x), y0 = Math.floor(y), u = smooth(x - x0), v = smooth(y - y0);
  const a = hash(x0, y0, s), b = hash(x0 + 1, y0, s), c = hash(x0, y0 + 1, s), d = hash(x0 + 1, y0 + 1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
const fbm = (x, y, s) => (noise(x, y, s) * 4 + noise(x * 2, y * 2, s + 1) * 2 + noise(x * 4, y * 4, s + 2)) / 7;

export const at = (x, y) => Math.floor(y) * SIZE + Math.floor(x);
export const inside = (x, y) => x >= 0 && y >= 0 && x < SIZE && y < SIZE;
export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

// Terrain and nodes depend on the seed alone. Returns the start too. The world was once 120 tiles across. That land
// is still there, SHIFT tiles in from every side, with more around it where the sea used to be.
export const WAS = 120, SHIFT = (SIZE - WAS) / 2;
export function makeLand(seed) {
  const ground = new Uint8Array(SIZE * SIZE), kind = new Uint8Array(SIZE * SIZE);
  for (let y = -SHIFT; y < SIZE - SHIFT; y++) for (let x = -SHIFT; x < SIZE - SHIFT; x++) {
    const i = (y + SHIFT) * SIZE + x + SHIFT;
    const edge = Math.max(0, (Math.hypot(x - WAS / 2, y - WAS / 2) / SIZE) * 2 - 0.86) * 1.1;
    const high = fbm(x / 21, y / 21, seed) - edge, wet = fbm(x / 17, y / 17, seed + 50);
    const g = high < 0.27 ? WATER : high < 0.3 ? SAND : high > 0.57 ? HILL : wet > 0.52 ? FOREST : GRASS;
    ground[i] = g;
    // Ores keep to their own regions, so different cities have different things to sell.
    const r = hash(x, y, seed + 7), copper = noise(x / 19, y / 19, seed + 90), iron = noise(x / 23, y / 23, seed + 130);
    if (g === FOREST) kind[i] = r < 0.36 ? 1 : r < 0.385 ? 5 : r < 0.395 ? 2 : 0;
    else if (g === GRASS) kind[i] = r < 0.035 ? 1 : r < 0.065 ? 5 : r < 0.075 ? 2 : 0;
    else if (g === HILL) kind[i] = r < 0.16 ? 2 : r < 0.27 ? (copper > 0.45 ? 3 : 0) : r < 0.36 ? (iron > 0.56 ? 4 : 0) : r < 0.385 ? 1 : 0;
  }
  // Fish keep to where someone on dry land can reach them, the big ones a little further out.
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) if (ground[y * SIZE + x] === WATER) {
    const r = hash(x - SHIFT, y - SHIFT, seed + 11);
    if (r > 0.16) continue;
    let shore = 9;
    for (let dy = -3; dy <= 3; dy++) for (let dx = -3; dx <= 3; dx++) if (inside(x + dx, y + dy) && ground[(y + dy) * SIZE + x + dx] !== WATER) shore = Math.min(shore, Math.hypot(dx, dy));
    if (r < 0.1 ? shore <= 2.9 : shore >= 2 && shore < CAST - 0.2) kind[y * SIZE + x] = r < 0.1 ? 6 : 7;
  }
  const start = findStart(ground, kind);
  // The rarer ores lie together on bare hillside, the best of them far from where everyone starts.
  const iron = kind.reduce((n, k, i) => n + (k === 4 && Math.hypot((i % SIZE) - start.x, Math.floor(i / SIZE) - start.y) < 40), 0);
  for (const [k, { count, far }] of [['4', { count: Math.max(0, LEAST_IRON - iron), far: -1.5 }], ...Object.entries(VEINS)]) {
    const spots = [];
    kind.forEach((n, i) => {
      const x = i % SIZE, y = Math.floor(i / SIZE);
      if (ground[i] === HILL && !n && hash(x, y, seed + 200 + +k) < 0.25) spots.push([noise(x / 13, y / 13, seed + 300 + 40 * k) + far * Math.min(1, Math.hypot(x - start.x, y - start.y) / 85), i]);
    });
    for (const [, i] of spots.sort((a, b) => b[0] - a[0] || a[1] - b[1]).slice(0, count)) kind[i] = +k;
  }
  return { ground, kind, start };
}

// The first settlers land on open grass near the middle, with timber, stone and copper in reach.
function findStart(ground, kind) {
  let best = null, top = -1;
  const edge = SHIFT + 16;
  for (let y = edge; y < SIZE - edge; y += 2) for (let x = edge; x < SIZE - edge; x += 2) {
    if (ground[y * SIZE + x] !== GRASS) continue;
    const n = Array(NODES.length).fill(0);
    let open = 0, wet = false;
    for (let dy = -15; dy <= 15; dy++) for (let dx = -15; dx <= 15; dx++) {
      const i = (y + dy) * SIZE + x + dx;
      n[kind[i]]++;
      if (Math.abs(dx) < 5 && Math.abs(dy) < 5 && ground[i] === GRASS) open++;
      if (Math.abs(dx) < 6 && dy > -6 && dy < 4 && ground[i] === WATER) wet = true;   // the square has to stand on something
    }
    if (wet) continue;
    const score = Math.min(n[1], 90) / 90 + Math.min(n[2], 25) / 25 + Math.min(n[3], 12) / 8 + Math.min(n[5], 14) / 28 + open / 60 - Math.hypot(x - SIZE / 2, y - SIZE / 2) / 40;
    if (score > top) { top = score; best = { x: x + 0.5, y: y + 0.5 }; }
  }
  return best;
}

// How far a market reaches: from how far it reached so far and what its people have given it. It
// takes all four supplies to grow, while any of them will do to hold on. Without supplies it is a
// ruin: the cross still stands and still trades, but it protects nobody.
const costOf = (ring) => RING_COST * ring * ring, ringOf = (m) => Math.max(0, Math.floor((m.reach - REACH_BASE) / RING));
// How much of each supply the city needs to grow once more.
export const goalOf = (m) => (ruined(m) ? REVIVE_AT / 4 : costOf(ringOf(m) + 1));
export function reachOf(m) {
  const all = Object.values(m.supplies), sum = all.reduce((a, b) => a + b, 0), least = Math.min(...all);
  if (sum < (ruined(m) ? REVIVE_AT : RUIN_BELOW)) return 0;
  let ring = ringOf(m);
  while (ring && sum < 4 * costOf(ring) * RING_KEEP) ring--;
  while (least >= costOf(ring + 1)) ring++;
  return REACH_BASE + ring * RING;
}
export const ruined = (m) => m.reach === 0;

// Weighted Voronoi: picture a cone over each market, as tall as its reach. Each tile
// belongs to the cone that stands highest there, and to nobody where every cone has
// come down to the ground. A strong city therefore pushes a weak neighbour's border
// back, and can swallow it whole.
export function heightAt(m, x, y) { return m.reach - Math.hypot(m.x - x, m.y - y); }

export function drawZones(w) {
  const zone = w.zone;
  zone.fill(0);
  const height = new Float32Array(SIZE * SIZE);
  w.markets.forEach((m, n) => {
    m.tiles = 0;
    const r = Math.ceil(m.reach), cx = Math.floor(m.x), cy = Math.floor(m.y);
    for (let y = Math.max(0, cy - r); y <= Math.min(SIZE - 1, cy + r); y++) for (let x = Math.max(0, cx - r); x <= Math.min(SIZE - 1, cx + r); x++) {
      const h = heightAt(m, x + 0.5, y + 0.5), i = y * SIZE + x;
      if (h > 0 && h > height[i]) { height[i] = h; zone[i] = n + 1; }
    }
  });
  for (const z of zone) if (z) w.markets[z - 1].tiles++;
}

export const zoneAt = (w, x, y) => (inside(x, y) ? w.zone[at(x, y)] : 0);   // 0 is the wild
export const marketOf = (w, x, y) => w.markets[zoneAt(w, x, y) - 1] ?? null;

// Nearest living node of a kind, searched in growing squares.
export function findNode(w, x, y, k, max = 45, skip = null) {
  const cx = Math.floor(x), cy = Math.floor(y);
  let best = -1, top = Infinity;
  const look = (tx, ty) => {
    if (!inside(tx, ty)) return;
    const i = ty * SIZE + tx;
    if (w.kind[i] !== k || !w.left[i] || skip?.has(i)) return;
    const d = Math.hypot(tx + 0.5 - x, ty + 0.5 - y);
    if (d < top) { top = d; best = i; }
  };
  for (let r = 0; r <= max && r <= top + 1; r++) {
    for (let d = -r; d <= r; d++) { look(cx + d, cy - r); if (r) look(cx + d, cy + r); }
    for (let d = -r + 1; d < r; d++) { look(cx - r, cy + d); look(cx + r, cy + d); }
  }
  return best < 0 ? null : { i: best, x: (best % SIZE) + 0.5, y: Math.floor(best / SIZE) + 0.5, d: top };
}

// Where to stand to cast at a shoal: where you are, if that will do, or the nearest dry spot.
const dry = (w, i) => w.ground[i] !== WATER || w.road[i];
export function castFrom(w, s, i) {
  const fx = (i % SIZE) + 0.5, fy = Math.floor(i / SIZE) + 0.5, R = Math.ceil(CAST);
  if (Math.hypot(s.x - fx, s.y - fy) <= CAST && dry(w, at(s.x, s.y))) return { x: s.x, y: s.y };
  let best = null, top = Infinity;
  for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) {
    const x = fx + dx, y = fy + dy, d = Math.hypot(s.x - x, s.y - y);
    if (Math.hypot(dx, dy) <= CAST - 0.2 && inside(x, y) && dry(w, at(x, y)) && d < top) { top = d; best = { x, y }; }
  }
  return best;
}

// ---------------------------------------------------------------- finding the way

// How fast the ground lets you go, before load and mounts.
export const groundSpeed = (w, i) => (w.road[i] ? ROAD_SPEED : w.ground[i] === WATER ? WATER_SPEED : 1);

// Seconds, at a pace of one tile a second, to go straight from a to b.
function straight(w, ax, ay, bx, by) {
  const l = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.ceil(l * 2));
  let sum = 0;
  for (let k = 0; k < n; k++) { const t = (k + 0.5) / n; sum += l / n / groundSpeed(w, at(ax + (bx - ax) * t, ay + (by - ay) * t)); }
  return sum;
}

const STEP = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]];

// The quickest way there: round lakes and along roads (A*). Returns corner points,
// or an empty list when a straight line is as good.
export function findRoute(w, ax, ay, bx, by) {
  const far = Math.hypot(bx - ax, by - ay), line = straight(w, ax, ay, bx, by);
  if (far < 5 || (line <= far * 1.001 && !w.roads.length)) return [];
  const from = at(ax, ay), to = at(bx, by), cost = new Float32Array(SIZE * SIZE).fill(Infinity), back = new Int32Array(SIZE * SIZE).fill(-1), done = new Uint8Array(SIZE * SIZE);
  const tx = to % SIZE, ty = Math.floor(to / SIZE), best = w.roads.length ? ROAD_SPEED : 1;
  const heap = [], keys = [];
  const push = (i, k) => { let c = heap.length; heap.push(i); keys.push(k); while (c) { const p = (c - 1) >> 1; if (keys[p] <= k) break; heap[c] = heap[p]; keys[c] = keys[p]; c = p; } heap[c] = i; keys[c] = k; };
  const pop = () => { const top = heap[0], i = heap.pop(), k = keys.pop(), n = heap.length; if (n) { let c = 0; for (;;) { let d = 2 * c + 1; if (d >= n) break; if (d + 1 < n && keys[d + 1] < keys[d]) d++; if (keys[d] >= k) break; heap[c] = heap[d]; keys[c] = keys[d]; c = d; } heap[c] = i; keys[c] = k; } return top; };
  cost[from] = 0; push(from, 0);
  while (heap.length) {
    const i = pop();
    if (done[i]) continue;
    done[i] = 1;
    if (i === to) break;
    const x = i % SIZE, y = Math.floor(i / SIZE), pace = groundSpeed(w, i);
    for (const [dx, dy, l] of STEP) {
      const nx = x + dx, ny = y + dy;
      if (!inside(nx, ny)) continue;
      const j = ny * SIZE + nx, c = cost[i] + (l / 2) * (1 / pace + 1 / groundSpeed(w, j));
      // Nothing worse than the straight line is worth looking at.
      if (c < cost[j] - 1e-6 && c + Math.hypot(nx - tx, ny - ty) / best < line + 1) { cost[j] = c; back[j] = i; push(j, c + Math.hypot(nx - tx, ny - ty) / best); }
    }
  }
  if (cost[to] > line * 0.97) return [];
  const path = [];
  for (let i = to; i !== -1; i = back[i]) path.push(i);
  path.reverse();
  // Cut the corners that the grid put in, wherever a straight walk is no slower.
  const pt = (i) => ({ x: (i % SIZE) + 0.5, y: Math.floor(i / SIZE) + 0.5 }), out = [];
  for (let a = 0, b = 2; b < path.length; b++) {
    const p = pt(path[a]), q = pt(path[b]);
    if (straight(w, p.x, p.y, q.x, q.y) > (cost[path[b]] - cost[path[a]]) * 1.02 + 0.05) { a = b - 1; out.push(pt(path[a])); }
  }
  return out;
}
