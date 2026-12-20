import {
  WORLD_WIDTH, WORLD_HEIGHT, PLAYER_RADIUS, SHIPWRECK_POS,
  LIGHTHOUSE_POS, MAP_SITE_POS, SHORTCUT_GATE_POS, TREE_CELL_SIZE, DETAIL_CELL_SIZE,
} from './constants.js';

const toWorld = (pts) =>
  pts.map(([nx, ny]) => ({ x: Math.round(nx * WORLD_WIDTH), y: Math.round(ny * WORLD_HEIGHT) }));

function hash2(ix, iy, seed = 0) {
  let h = Math.imul(ix, 374761393) ^ Math.imul(iy, 668265263) ^ Math.imul(seed, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function attachBounds(poly) {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const p of poly) {
    if (p.x < minX) minX = p.x; if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y; if (p.y > maxY) maxY = p.y;
  }
  poly.bounds = { minX, maxX, minY, maxY };
  return poly;
}

// Chaikin smoothing + subtle deterministic hand-drawn organic coastline wobble
function smoothPoly(pts, passes = 2, wobble = 0, seed = 1) {
  let cur = pts;
  for (let pass = 0; pass < passes; pass++) {
    const next = [];
    for (let i = 0; i < cur.length; i++) {
      const a = cur[i], b = cur[(i + 1) % cur.length];
      next.push({ x: a.x * 0.75 + b.x * 0.25, y: a.y * 0.75 + b.y * 0.25 });
      next.push({ x: a.x * 0.25 + b.x * 0.75, y: a.y * 0.25 + b.y * 0.75 });
    }
    cur = next;
  }
  if (wobble > 0) {
    cur = cur.map((p, i) => {
      const prev = cur[(i - 1 + cur.length) % cur.length];
      const nxt = cur[(i + 1) % cur.length];
      const tx = nxt.x - prev.x, ty = nxt.y - prev.y;
      const len = Math.hypot(tx, ty) || 1;
      const offset = (hash2(i, seed, 97) - 0.5) * 2 * wobble;
      return { x: Math.round(p.x - (ty / len) * offset), y: Math.round(p.y + (tx / len) * offset) };
    });
  }
  return attachBounds(cur);
}

// Sketch-accurate horseshoe island with NE headland, deep curved inner bay, and drooping western arm
export const ISLAND_POLY = smoothPoly(toWorld([
  [0.21, 0.29], [0.28, 0.24], [0.38, 0.21], [0.49, 0.19],
  [0.60, 0.15], [0.70, 0.11], [0.79, 0.12], [0.86, 0.18],
  [0.90, 0.28], [0.91, 0.40], [0.89, 0.51], [0.84, 0.59],
  [0.78, 0.66], [0.72, 0.74], [0.74, 0.84], [0.66, 0.90],
  [0.54, 0.91], [0.42, 0.87], [0.35, 0.80], [0.33, 0.72],
  [0.38, 0.64], [0.46, 0.57], [0.51, 0.49], [0.50, 0.41],
  [0.45, 0.36], [0.38, 0.35], [0.32, 0.39], [0.29, 0.47],
  [0.29, 0.56], [0.27, 0.64], [0.22, 0.69], [0.16, 0.69],
  [0.12, 0.64], [0.13, 0.55], [0.15, 0.46], [0.16, 0.37],
]), 2, 260, 11);

// 1) Curved inner cove beach arch holding SHIPWRECK_POS
export const INNER_BEACH_POLY = smoothPoly(toWorld([
  [0.29, 0.43], [0.34, 0.32], [0.44, 0.30], [0.54, 0.37],
  [0.54, 0.51], [0.49, 0.52], [0.49, 0.41], [0.44, 0.36],
  [0.37, 0.36], [0.32, 0.41],
]), 1, 140, 23);

// 2) Lower-west inner cove beach lining the SW bay shore next to the southern forest
export const SOUTH_COVE_BEACH_POLY = smoothPoly(toWorld([
  [0.47, 0.54], [0.50, 0.57], [0.42, 0.66], [0.38, 0.75],
  [0.41, 0.83], [0.36, 0.83], [0.32, 0.73], [0.37, 0.63],
]), 1, 140, 29);

// 3) Outer eastern & southeastern beach stretching down past MAP_SITE_POS
export const EAST_BEACH_POLY = smoothPoly(toWorld([
  [0.86, 0.29], [0.92, 0.40], [0.90, 0.52], [0.80, 0.66],
  [0.74, 0.75], [0.75, 0.84], [0.69, 0.82], [0.68, 0.72],
  [0.76, 0.60], [0.81, 0.48], [0.82, 0.36],
]), 1, 140, 31);

// Smaller northern dense forest canopy perched along the high NE upper rim
export const FOREST_NORTH_POLY = smoothPoly(toWorld([
  [0.62, 0.16], [0.70, 0.12], [0.79, 0.13], [0.85, 0.20],
  [0.81, 0.24], [0.71, 0.23], [0.63, 0.22],
]), 1, 180, 37);

// Larger southern dense forest patch filling the main southern loop between SW beach and central spine
export const FOREST_SOUTH_POLY = smoothPoly(toWorld([
  [0.44, 0.57], [0.52, 0.54], [0.55, 0.64], [0.56, 0.76],
  [0.52, 0.84], [0.43, 0.82], [0.39, 0.73], [0.41, 0.64],
]), 1, 180, 41);

// Western peninsula cliff arm continuing along the NW rim (matches sketch ^ ^ ridge)
export const WESTERN_CLIFF_POLY = smoothPoly(toWorld([
  [0.145, 0.62], [0.155, 0.50], [0.175, 0.38], [0.22, 0.30],
  [0.30, 0.25], [0.41, 0.22], [0.52, 0.205], [0.53, 0.255],
  [0.42, 0.27], [0.31, 0.30], [0.25, 0.36], [0.24, 0.48],
  [0.245, 0.59], [0.22, 0.665], [0.175, 0.675],
]), 1, 150, 43);

const gx = SHORTCUT_GATE_POS.x, gy = SHORTCUT_GATE_POS.y;

// Upper central-east mountain spine tapering cleanly into the shortcut pass
export const SPINE_NORTH_POLY = attachBounds([
  ...toWorld([[0.64, 0.27], [0.71, 0.27], [0.74, 0.34], [0.73, 0.43]]),
  { x: gx + 380, y: gy - 180 },
  { x: gx - 380, y: gy - 180 },
  ...toWorld([[0.60, 0.43], [0.60, 0.34]]),
]);

// Lower central-east mountain spine curving SSW down toward the southern loop
export const SPINE_SOUTH_POLY = attachBounds([
  { x: gx - 380, y: gy + 180 },
  { x: gx + 380, y: gy + 180 },
  ...toWorld([[0.67, 0.56], [0.65, 0.65], [0.61, 0.73], [0.55, 0.74], [0.54, 0.66], [0.57, 0.57]]),
]);

// Player-scale sealed rock/cavern blocker overlapping spine seams so nothing clips through
export const SHORTCUT_GATE_POLY = attachBounds([
  { x: gx - 440, y: gy - 230 },
  { x: gx + 440, y: gy - 230 },
  { x: gx + 440, y: gy + 230 },
  { x: gx - 440, y: gy + 230 },
]);

export const BEACH_POLYS = [INNER_BEACH_POLY, SOUTH_COVE_BEACH_POLY, EAST_BEACH_POLY];
export const FOREST_ZONES = Object.freeze({
  forest_north: FOREST_NORTH_POLY,
  forest_south: FOREST_SOUTH_POLY,
});
export const FOREST_POLYS = Object.values(FOREST_ZONES);

export const SOLID_OBSTACLES = [
  { id: 'western_cliff', kind: 'cliff', poly: WESTERN_CLIFF_POLY, active: true },
  { id: 'spine_north', kind: 'cliff', poly: SPINE_NORTH_POLY, active: true },
  { id: 'spine_south', kind: 'cliff', poly: SPINE_SOUTH_POLY, active: true },
  { id: 'shortcut_gate', kind: 'gate', poly: SHORTCUT_GATE_POLY, active: true },
];

export function inBounds(x, y, poly, pad = 0) {
  const b = poly.bounds;
  return !b || (x >= b.minX - pad && x <= b.maxX + pad && y >= b.minY - pad && y <= b.maxY + pad);
}

export function pointInPolygon(x, y, poly) {
  if (!inBounds(x, y, poly, 0)) return false;
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x, yi = poly[i].y, xj = poly[j].x, yj = poly[j].y;
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

export function closestPointOnSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, lenSq = dx * dx + dy * dy;
  let t = lenSq > 0 ? ((px - ax) * dx + (py - ay) * dy) / lenSq : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const x = ax + dx * t, y = ay + dy * t;
  return { x, y, distSq: (px - x) * (px - x) + (py - y) * (py - y) };
}

export function closestPointOnPolygon(x, y, poly) {
  let best = { x: poly[0].x, y: poly[0].y, distSq: Infinity };
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const hit = closestPointOnSegment(x, y, poly[j].x, poly[j].y, poly[i].x, poly[i].y);
    if (hit.distSq < best.distSq) best = hit;
  }
  return best;
}

export function isWalkable(x, y, radius = 0) {
  if (!pointInPolygon(x, y, ISLAND_POLY)) return false;
  if (radius > 0 && closestPointOnPolygon(x, y, ISLAND_POLY).distSq < radius * radius) return false;
  for (const obs of SOLID_OBSTACLES) {
    if (!obs.active || !inBounds(x, y, obs.poly, radius)) continue;
    if (pointInPolygon(x, y, obs.poly)) return false;
    if (radius > 0 && closestPointOnPolygon(x, y, obs.poly).distSq < radius * radius) return false;
  }
  return true;
}

function pushRelativeToPolygon(x, y, radius, poly, keepInside) {
  if (!keepInside && !inBounds(x, y, poly, radius)) return { x, y };
  const inside = pointInPolygon(x, y, poly);
  const hit = closestPointOnPolygon(x, y, poly);
  const dist = Math.sqrt(hit.distSq);
  if (keepInside ? !inside : inside) {
    const nx = dist > 1e-5 ? (hit.x - x) / dist : 0;
    const ny = dist > 1e-5 ? (hit.y - y) / dist : -1;
    return { x: hit.x + nx * radius, y: hit.y + ny * radius };
  }
  if (dist < radius) {
    const nx = dist > 1e-5 ? (x - hit.x) / dist : 0;
    const ny = dist > 1e-5 ? (y - hit.y) / dist : -1;
    return { x: hit.x + nx * radius, y: hit.y + ny * radius };
  }
  return { x, y };
}

export function resolveCollision(x, y, radius = PLAYER_RADIUS) {
  let cx = x, cy = y;
  for (let iter = 0; iter < 4; iter++) {
    ({ x: cx, y: cy } = pushRelativeToPolygon(cx, cy, radius, ISLAND_POLY, true));
    for (const obs of SOLID_OBSTACLES) {
      if (!obs.active) continue;
      ({ x: cx, y: cy } = pushRelativeToPolygon(cx, cy, radius, obs.poly, false));
    }
  }
  return { x: cx, y: cy };
}

// Deterministic O(1)-per-cell procedural trees for huge 132k world without RAM overhead
export function getVisibleTrees(minX, minY, maxX, maxY) {
  const trees = [];
  const x0 = Math.floor(minX / TREE_CELL_SIZE), x1 = Math.floor(maxX / TREE_CELL_SIZE);
  const y0 = Math.floor(minY / TREE_CELL_SIZE), y1 = Math.floor(maxY / TREE_CELL_SIZE);
  for (let cy = y0; cy <= y1; cy++) {
    for (let cx = x0; cx <= x1; cx++) {
      const r0 = hash2(cx, cy, 101);
      if (r0 > 0.80) continue;
      const x = (cx + 0.16 + hash2(cx, cy, 103) * 0.68) * TREE_CELL_SIZE;
      const y = (cy + 0.16 + hash2(cx, cy, 107) * 0.68) * TREE_CELL_SIZE;
      const inNorth = pointInPolygon(x, y, FOREST_NORTH_POLY);
      const inSouth = !inNorth && pointInPolygon(x, y, FOREST_SOUTH_POLY);
      const dense = inNorth || inSouth;
      if (!dense && r0 > 0.045) continue;
      if (!isWalkable(x, y, 42)) continue;
      if (Math.hypot(x - SHIPWRECK_POS.x, y - SHIPWRECK_POS.y) < 260) continue;
      if (Math.hypot(x - MAP_SITE_POS.x, y - MAP_SITE_POS.y) < 200) continue;
      if (Math.hypot(x - LIGHTHOUSE_POS.x, y - LIGHTHOUSE_POS.y) < 200) continue;
      const onBeach = !dense && BEACH_POLYS.some((b) => pointInPolygon(x, y, b));
      const palmChance = onBeach ? 0.88 : inNorth ? 0.22 : 0.34;
      trees.push({
        x, y,
        kind: hash2(cx, cy, 109) < palmChance ? 'palm' : 'pine',
        scale: (dense ? 0.88 : 0.78) + hash2(cx, cy, 113) * 0.42,
        lean: (hash2(cx, cy, 127) - 0.5) * 0.24,
        phase: hash2(cx, cy, 131) * Math.PI * 2,
      });
    }
  }
  return trees;
}

// Deterministic visible-viewport ground & ocean ink details (tufts, shells, pebbles, waves)
export function getVisibleDetails(minX, minY, maxX, maxY) {
  const list = [];
  const x0 = Math.floor(minX / DETAIL_CELL_SIZE), x1 = Math.floor(maxX / DETAIL_CELL_SIZE);
  const y0 = Math.floor(minY / DETAIL_CELL_SIZE), y1 = Math.floor(maxY / DETAIL_CELL_SIZE);
  for (let cy = y0; cy <= y1; cy++) {
    for (let cx = x0; cx <= x1; cx++) {
      const x = (cx + 0.15 + hash2(cx, cy, 211) * 0.7) * DETAIL_CELL_SIZE;
      const y = (cy + 0.15 + hash2(cx, cy, 223) * 0.7) * DETAIL_CELL_SIZE;
      const kind = !pointInPolygon(x, y, ISLAND_POLY)
        ? 'wave'
        : BEACH_POLYS.some((b) => pointInPolygon(x, y, b))
          ? 'shell'
          : 'tuft';
      list.push({ x, y, kind, v: hash2(cx, cy, 227) });
    }
  }
  return list;
}
