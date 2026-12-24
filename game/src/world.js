// Emberfall Reach — world data and pure geography helpers.
// One island, five biomes, eight named landmarks, one road network.
// Everything here is deterministic and DOM-free so tests can import it.

export const WORLD = { w: 3400, h: 2500 };

export const LANDMARKS = [
  { id: 'port',      name: 'Port Sable',        x: 760,  y: 1180, kind: 'town' },
  { id: 'lighthouse',name: 'Gullspire Light',   x: 430,  y: 640,  kind: 'lighthouse' },
  { id: 'market',    name: 'Amber Market',      x: 1330, y: 980,  kind: 'market' },
  { id: 'forest',    name: 'Whisperwood',       x: 1620, y: 520,  kind: 'forest' },
  { id: 'lake',      name: 'Mirror Lake',       x: 2050, y: 1450, kind: 'lake' },
  { id: 'shrine',    name: 'Tide Shrine',       x: 2050, y: 1450, kind: 'shrine' },
  { id: 'desert',    name: 'Saffron Dunes',     x: 2550, y: 1850, kind: 'desert' },
  { id: 'peak',      name: 'Emberfall Peak',    x: 2620, y: 420,  kind: 'peak' },
  { id: 'windmill',  name: 'Old Fen Windmill',  x: 1180, y: 1620, kind: 'windmill' },
  { id: 'keep',      name: 'Briar Keep',        x: 2250, y: 760,  kind: 'keep' },
];

// Lakes and sea as ellipses: [cx, cy, rx, ry]
export const WATERS = [
  [2050, 1450, 430, 300],   // Mirror Lake
  [60, 1250, 330, 1250],    // western sea
  [3300, 2100, 420, 520],   // south-east bay
  [900, 2480, 900, 260],    // southern shore water
];
export const ISLAND = { x: 2050, y: 1450, r: 120 }; // Tide Shrine island

export function makeRng(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function isWater(x, y) {
  if (Math.hypot(x - ISLAND.x, y - ISLAND.y) < ISLAND.r) return false;
  return WATERS.some(([cx, cy, rx, ry]) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 < 1);
}

export function biomeAt(x, y) {
  if (isWater(x, y)) return 'water';
  if (x < 430 || y > 2280) return 'shore';
  if (Math.hypot(x - 2620, y - 420) < 520) return 'peak';
  if (x > 2150 && y > 1500) return 'desert';
  if (x > 1250 && x < 2150 && y < 950) return 'forest';
  if (Math.hypot(x - 2050, y - 1450) < 560) return 'shore';
  return 'meadow';
}

// Road network: named junctions the route planner hops between.
export const JUNCTIONS = [
  { x: 760, y: 1180 }, { x: 1040, y: 1080 }, { x: 1330, y: 980 },
  { x: 1620, y: 800 }, { x: 1960, y: 860 }, { x: 2250, y: 760 },
  { x: 2480, y: 560 }, { x: 2620, y: 420 }, { x: 620, y: 900 },
  { x: 430, y: 640 }, { x: 1180, y: 1620 }, { x: 1560, y: 1180 },
  { x: 1620, y: 1120 }, { x: 2050, y: 1080 }, { x: 2400, y: 1250 },
  { x: 2550, y: 1850 }, { x: 2050, y: 1900 }, { x: 1500, y: 1900 },
];

// Road graph edges between junction indices (see JUNCTIONS above).
export const ROAD_EDGES = [
  [0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7],
  [0, 8], [8, 9], [1, 10], [10, 17], [17, 16], [16, 15],
  [2, 11], [11, 12], [12, 3], [11, 13], [5, 14], [14, 15],
];

// A readable route: Dijkstra over the road graph between the nearest
// junctions, so the dotted line follows real roads, never shortcuts.
export function routeTo(from, to) {
  const near = (p) => JUNCTIONS
    .map((j, i) => ({ i, d: Math.hypot(j.x - p.x, j.y - p.y) }))
    .sort((a, b) => a.d - b.d)[0].i;
  const start = near(from), goal = near(to);
  const distTo = JUNCTIONS.map(() => Infinity);
  const prev = JUNCTIONS.map(() => -1);
  distTo[start] = 0;
  const open = new Set(JUNCTIONS.map((_, i) => i));
  while (open.size) {
    let u = -1, best = Infinity;
    for (const i of open) if (distTo[i] < best) { best = distTo[i]; u = i; }
    if (u < 0 || u === goal) break;
    open.delete(u);
    for (const [a, b] of ROAD_EDGES) {
      const v = a === u ? b : b === u ? a : -1;
      if (v < 0) continue;
      const w = Math.hypot(JUNCTIONS[u].x - JUNCTIONS[v].x, JUNCTIONS[u].y - JUNCTIONS[v].y);
      if (distTo[u] + w < distTo[v]) { distTo[v] = distTo[u] + w; prev[v] = u; }
    }
  }
  const chain = [];
  for (let at = goal; at !== -1; at = prev[at]) chain.unshift(JUNCTIONS[at]);
  const pts = chain.map((j) => ({ x: j.x, y: j.y }));
  pts.push({ x: to.x, y: to.y });
  return pts.filter((p, i) => i === 0 || Math.hypot(p.x - pts[i - 1].x, p.y - pts[i - 1].y) > 40);
}

export function collides(x, y, r, solids) {
  return solids.some((s) => Math.hypot(x - s.x, y - s.y) < r + s.r);
}

export function scatter(seed, count, accept) {
  const rng = makeRng(seed);
  const out = [];
  let guard = count * 60;
  while (out.length < count && guard-- > 0) {
    const x = 80 + rng() * (WORLD.w - 160);
    const y = 80 + rng() * (WORLD.h - 160);
    if (accept(x, y)) out.push({ x, y, v: rng() });
  }
  return out;
}

export const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
