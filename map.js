import {
  WORLD_WIDTH,
  WORLD_HEIGHT,
  PLAYER_RADIUS,
  SHIPWRECK_POS,
  MAP_SITE_POS,
} from './constants.js';

const toWorld = (pts) =>
  pts.map(([nx, ny]) => ({ x: Math.round(nx * WORLD_WIDTH), y: Math.round(ny * WORLD_HEIGHT) }));

// Horseshoe island opening south-southwest with inner bay, western arm, and broad east/south coast
export const ISLAND_POLY = toWorld([
  [0.23, 0.25], [0.29, 0.18], [0.38, 0.14], [0.49, 0.12],
  [0.61, 0.13], [0.72, 0.17], [0.80, 0.24], [0.85, 0.34],
  [0.88, 0.45], [0.88, 0.57], [0.85, 0.68], [0.79, 0.78],
  [0.70, 0.85], [0.59, 0.88], [0.48, 0.87], [0.41, 0.83],
  [0.38, 0.77], [0.41, 0.70], [0.43, 0.61], [0.43, 0.51],
  [0.41, 0.44], [0.36, 0.39], [0.30, 0.39], [0.26, 0.44],
  [0.24, 0.52], [0.23, 0.61], [0.24, 0.69], [0.23, 0.75],
  [0.19, 0.78], [0.15, 0.73], [0.15, 0.63], [0.15, 0.51],
  [0.16, 0.40], [0.19, 0.32],
]);

// Curved inner cove beach sand hugging the sheltered bay
export const INNER_BEACH_POLY = toWorld([
  [0.25, 0.31], [0.35, 0.28], [0.46, 0.31], [0.51, 0.40],
  [0.51, 0.57], [0.50, 0.71], [0.45, 0.79], [0.41, 0.82],
  [0.38, 0.77], [0.41, 0.70], [0.43, 0.61], [0.43, 0.51],
  [0.41, 0.44], [0.36, 0.39], [0.30, 0.39], [0.26, 0.44],
]);

// Outer eastern beach sand holding MAP_SITE_POS
export const EAST_BEACH_POLY = toWorld([
  [0.76, 0.25], [0.84, 0.34], [0.87, 0.46], [0.87, 0.57],
  [0.84, 0.68], [0.78, 0.76], [0.73, 0.72], [0.74, 0.58],
  [0.74, 0.43], [0.72, 0.31],
]);

// Smaller northern forest canopy along the upper rim
export const FOREST_NORTH_POLY = toWorld([
  [0.41, 0.17], [0.50, 0.14], [0.61, 0.15], [0.69, 0.19],
  [0.66, 0.25], [0.55, 0.25], [0.44, 0.24],
]);

// Larger southern dense forest patch on the main coastal loop
export const FOREST_SOUTH_POLY = toWorld([
  [0.46, 0.75], [0.56, 0.72], [0.68, 0.72], [0.77, 0.75],
  [0.76, 0.81], [0.68, 0.85], [0.56, 0.86], [0.47, 0.82],
]);

// Solid cliff peninsula arm curving down the left side to LIGHTHOUSE_POS
export const WESTERN_CLIFF_POLY = toWorld([
  [0.22, 0.30], [0.24, 0.36], [0.23, 0.47], [0.22, 0.59],
  [0.23, 0.70], [0.21, 0.75], [0.17, 0.74], [0.16, 0.64],
  [0.16, 0.51], [0.17, 0.39],
]);

// Central vertical mountain/cliff spine split around the sealed shortcut pass
export const SPINE_NORTH_POLY = toWorld([
  [0.55, 0.28], [0.62, 0.29], [0.65, 0.36], [0.64, 0.46],
  [0.62, 0.49], [0.54, 0.49], [0.52, 0.41], [0.53, 0.33],
]);

export const SPINE_SOUTH_POLY = toWorld([
  [0.54, 0.54], [0.62, 0.54], [0.65, 0.61], [0.63, 0.69],
  [0.57, 0.71], [0.52, 0.66], [0.53, 0.58],
]);

// Sealed rock/cavern blocker overlapping spine seams so nothing clips through
export const SHORTCUT_GATE_POLY = toWorld([
  [0.535, 0.475], [0.63, 0.475], [0.63, 0.555], [0.535, 0.555],
]);

export const SOLID_OBSTACLES = [
  { id: 'western_cliff', kind: 'cliff', poly: WESTERN_CLIFF_POLY, active: true },
  { id: 'spine_north', kind: 'cliff', poly: SPINE_NORTH_POLY, active: true },
  { id: 'spine_south', kind: 'cliff', poly: SPINE_SOUTH_POLY, active: true },
  { id: 'shortcut_gate', kind: 'gate', poly: SHORTCUT_GATE_POLY, active: true },
];

export function pointInPolygon(x, y, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i].x, yi = poly[i].y;
    const xj = poly[j].x, yj = poly[j].y;
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

export function closestPointOnSegment(px, py, ax, ay, bx, by) {
  const dx = bx - ax;
  const dy = by - ay;
  const lenSq = dx * dx + dy * dy;
  let t = lenSq > 0 ? ((px - ax) * dx + (py - ay) * dy) / lenSq : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const x = ax + dx * t;
  const y = ay + dy * t;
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
    if (!obs.active) continue;
    if (pointInPolygon(x, y, obs.poly)) return false;
    if (radius > 0 && closestPointOnPolygon(x, y, obs.poly).distSq < radius * radius) return false;
  }
  return true;
}

function pushRelativeToPolygon(x, y, radius, poly, keepInside) {
  const inside = pointInPolygon(x, y, poly);
  const hit = closestPointOnPolygon(x, y, poly);
  const dist = Math.sqrt(hit.distSq);
  const wrongSide = keepInside ? !inside : inside;

  if (wrongSide) {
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
  let cx = x;
  let cy = y;
  for (let iter = 0; iter < 4; iter++) {
    ({ x: cx, y: cy } = pushRelativeToPolygon(cx, cy, radius, ISLAND_POLY, true));
    for (const obs of SOLID_OBSTACLES) {
      if (!obs.active) continue;
      ({ x: cx, y: cy } = pushRelativeToPolygon(cx, cy, radius, obs.poly, false));
    }
  }
  return { x: cx, y: cy };
}

function createRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function populateTrees(poly, count, minDist, palmRatio, seed) {
  const rand = createRng(seed);
  const xs = poly.map((p) => p.x);
  const ys = poly.map((p) => p.y);
  const minX = Math.min(...xs), maxX = Math.max(...xs);
  const minY = Math.min(...ys), maxY = Math.max(...ys);
  const list = [];
  for (let tries = 0; tries < count * 18 && list.length < count; tries++) {
    const x = minX + rand() * (maxX - minX);
    const y = minY + rand() * (maxY - minY);
    if (!pointInPolygon(x, y, poly) || !isWalkable(x, y, 22)) continue;
    if (Math.hypot(x - SHIPWRECK_POS.x, y - SHIPWRECK_POS.y) < 110) continue;
    if (Math.hypot(x - MAP_SITE_POS.x, y - MAP_SITE_POS.y) < 110) continue;
    if (list.some((t) => Math.hypot(t.x - x, t.y - y) < minDist)) continue;
    list.push({
      x: Math.round(x),
      y: Math.round(y),
      kind: rand() < palmRatio ? 'palm' : 'pine',
      scale: 0.85 + rand() * 0.38,
      lean: (rand() - 0.5) * 0.24,
      phase: rand() * Math.PI * 2,
    });
  }
  return list;
}

export const TREE_CLUSTERS = [
  ...populateTrees(FOREST_NORTH_POLY, 26, 46, 0.28, 104729),
  ...populateTrees(FOREST_SOUTH_POLY, 54, 48, 0.36, 224737),
];
