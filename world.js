import {
  SHIPWRECK_POS, LIGHTHOUSE_POS, MAP_SITE_POS, SHORTCUT_GATE_POS, DAY_PHASES,
  COLORS, NODE_CELL_SIZE, INTERACT_RADIUS, HARVEST_COOLDOWN, NODE_RESPAWN_SEC,
  CLIFF_EDGE_NODE_DIST, CAMPFIRE_RADIUS, CAMPFIRE_DURATION_SEC, ITEMS, SURVIVAL_CONFIG,
} from './constants.js';
import {
  ISLAND_POLY, INNER_BEACH_POLY, EAST_BEACH_POLY, BEACH_POLYS, FOREST_POLYS,
  FOREST_ZONES, WESTERN_CLIFF_POLY, SPINE_NORTH_POLY, SPINE_SOUTH_POLY,
  SHORTCUT_GATE_POLY, getVisibleTrees, getVisibleDetails,
  pointInPolygon, closestPointOnPolygon, isWalkable,
} from './map.js';
import { drawPlayer, addItem, consumeDurability, getEquippedId } from './player.js';

const CLIFF_POLYS = [WESTERN_CLIFF_POLY, SPINE_NORTH_POLY, SPINE_SOUTH_POLY];
const NODE_SPECS = Object.freeze({
  driftwood: { label: 'Driftwood', maxHits: 2, tool: 'axe', drops: { driftwood: 1 }, color: '#8a6642' },
  crate: { label: 'Salvage Crate', maxHits: 3, tool: 'axe', drops: { driftwood: 2, tar: 1 }, color: '#7a5230' },
  hardwood: { label: 'Hardwood', maxHits: 4, tool: 'axe', drops: { hardwood: 1 }, color: '#563922' },
  vines: { label: 'Vines', maxHits: 2, tool: 'axe', drops: { vines: 2 }, color: '#456f3a' },
  berries: { label: 'Berry Bush', maxHits: 1, tool: null, drops: { berries: 2 }, color: '#9c2d44' },
  flint: { label: 'Flint Outcrop', maxHits: 2, tool: 'pickaxe', drops: { flint: 1 }, color: '#6b7075' },
  tar: { label: 'Tar Seep', maxHits: 2, tool: 'pickaxe', drops: { tar: 1 }, color: '#242120' },
  iron: { label: 'Iron Vein', maxHits: 4, tool: 'pickaxe', drops: { iron: 1 }, color: '#7b8a97' },
});

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smoothstep = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
function hash2(ix, iy, seed = 0) {
  let h = Math.imul(ix, 374761393) ^ Math.imul(iy, 668265263) ^ Math.imul(seed, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function getDayNightState(progress, dayNumber = 1) {
  const { dawnEnd, dayEnd, duskEnd } = DAY_PHASES;
  let phase = 'day', label = 'Day';
  if (progress < dawnEnd) { phase = 'dawn'; label = 'Dawn'; }
  else if (progress < dayEnd) { phase = 'day'; label = 'Day'; }
  else if (progress < duskEnd) { phase = 'dusk'; label = 'Dusk'; }
  else { phase = 'night'; label = 'Night'; }
  const dawnWarm = (1 - smoothstep(0.01, dawnEnd + 0.03, progress)) * 0.24;
  const duskWarm = smoothstep(dayEnd - 0.04, dayEnd + 0.06, progress) *
    (1 - smoothstep(duskEnd - 0.02, duskEnd + 0.05, progress)) * 0.30;
  const duskToNight = smoothstep(duskEnd - 0.05, duskEnd + 0.07, progress);
  const nightToDawn = 1 - smoothstep(0.0, dawnEnd + 0.01, progress);
  const nightFactor = Math.max(duskToNight, nightToDawn * 0.82);
  return {
    dayNumber, progress, phase, label,
    warmTint: Math.max(dawnWarm, duskWarm),
    darkness: nightFactor * 0.74,
    lanternAlpha: smoothstep(0.12, 0.55, nightFactor),
  };
}

export function createWorldState() {
  return { nodes: new Map(), campfires: [], popups: [] };
}

export function spawnPopup(worldState, x, y, text, color = COLORS.parchment) {
  worldState.popups.push({ x, y, text, color, age: 0, ttl: 1.05 });
}

function getNodeAtCell(cx, cy) {
  if (hash2(cx, cy, 503) > 0.42) return null;
  const x = (cx + 0.18 + hash2(cx, cy, 509) * 0.64) * NODE_CELL_SIZE;
  const y = (cy + 0.18 + hash2(cx, cy, 521) * 0.64) * NODE_CELL_SIZE;
  if (!isWalkable(x, y, 28)) return null;
  if (Math.hypot(x - SHIPWRECK_POS.x, y - SHIPWRECK_POS.y) < 140) return null;
  if (Math.hypot(x - MAP_SITE_POS.x, y - MAP_SITE_POS.y) < 110) return null;

  const rKind = hash2(cx, cy, 523);
  const nearCliff = CLIFF_POLYS.some((cl) => closestPointOnPolygon(x, y, cl).distSq <= CLIFF_EDGE_NODE_DIST * CLIFF_EDGE_NODE_DIST);
  let kind = null;
  if (nearCliff) {
    kind = rKind < 0.45 ? 'flint' : rKind < 0.75 ? 'tar' : 'iron';
  } else if (pointInPolygon(x, y, INNER_BEACH_POLY) || pointInPolygon(x, y, EAST_BEACH_POLY)) {
    kind = rKind < 0.62 ? 'driftwood' : 'crate';
  } else if (pointInPolygon(x, y, FOREST_ZONES.forest_north) || pointInPolygon(x, y, FOREST_ZONES.forest_south)) {
    kind = rKind < 0.45 ? 'hardwood' : rKind < 0.75 ? 'vines' : 'berries';
  }
  if (!kind) return null;
  return { key: `${cx},${cy}`, x, y, kind, spec: NODE_SPECS[kind] };
}

function getVisibleNodes(worldState, minX, minY, maxX, maxY, worldTime) {
  const list = [];
  const x0 = Math.floor(minX / NODE_CELL_SIZE), x1 = Math.floor(maxX / NODE_CELL_SIZE);
  const y0 = Math.floor(minY / NODE_CELL_SIZE), y1 = Math.floor(maxY / NODE_CELL_SIZE);
  for (let cy = y0; cy <= y1; cy++) {
    for (let cx = x0; cx <= x1; cx++) {
      const node = getNodeAtCell(cx, cy);
      if (!node) continue;
      const st = worldState.nodes.get(node.key);
      if (st && st.respawnAt > 0) {
        if (worldTime >= st.respawnAt) worldState.nodes.delete(node.key);
        else continue;
      }
      node.state = worldState.nodes.get(node.key) || null;
      list.push(node);
    }
  }
  return list;
}

export function findNearestNode(worldState, x, y, worldTime, maxDist = INTERACT_RADIUS) {
  const nodes = getVisibleNodes(worldState, x - maxDist, y - maxDist, x + maxDist, y + maxDist, worldTime);
  let best = null, bestSq = maxDist * maxDist;
  for (const n of nodes) {
    const dSq = (n.x - x) * (n.x - x) + (n.y - y) * (n.y - y);
    if (dSq < bestSq) { bestSq = dSq; best = n; }
  }
  return best;
}

export function harvestNode(worldState, node, player, worldTime, elapsed) {
  if (!node || player.harvestCooldown > 0) return false;
  if (player.stats.stamina < SURVIVAL_CONFIG.staminaHarvestCost) {
    spawnPopup(worldState, player.x, player.y - 44, 'Low Stamina!', COLORS.statHunger);
    return false;
  }
  player.harvestCooldown = HARVEST_COOLDOWN;
  player.swingAnim = 0.24;
  player.stats.stamina = Math.max(0, player.stats.stamina - SURVIVAL_CONFIG.staminaHarvestCost);

  const st = worldState.nodes.get(node.key) || { hitsLeft: node.spec.maxHits, respawnAt: 0, shakeUntil: 0 };
  const eq = getEquippedId(player);
  const hasTool = node.spec.tool && eq === node.spec.tool && player.inventory[eq] > 0 && player.durability[eq] > 0;
  const dmg = hasTool ? 2 : 1;
  if (hasTool) consumeDurability(player, eq, 1);

  st.hitsLeft = Math.max(0, st.hitsLeft - dmg);
  st.shakeUntil = elapsed + 0.22;
  if (st.hitsLeft <= 0) {
    st.respawnAt = worldTime + NODE_RESPAWN_SEC;
    const parts = [];
    for (const [id, qty] of Object.entries(node.spec.drops)) {
      addItem(player, id, qty);
      parts.push(`+${qty} ${ITEMS[id].short}`);
    }
    spawnPopup(worldState, node.x, node.y - 28, parts.join(' '), '#f5e6be');
  } else {
    spawnPopup(worldState, node.x, node.y - 22, hasTool ? `-${dmg} (${ITEMS[eq].short})` : `-${dmg}`, '#e0c996');
  }
  worldState.nodes.set(node.key, st);
  return true;
}

export function placeCampfire(worldState, x, y, worldTime) {
  if (!isWalkable(x, y, 26)) return false;
  worldState.campfires.push({ x, y, expiresAt: worldTime + CAMPFIRE_DURATION_SEC });
  spawnPopup(worldState, x, y - 34, 'Campfire Lit', '#f7b267');
  return true;
}

export function isNearLitCampfire(worldState, x, y, worldTime) {
  const rSq = CAMPFIRE_RADIUS * CAMPFIRE_RADIUS;
  return worldState.campfires.some((cf) => cf.expiresAt > worldTime && (cf.x - x) ** 2 + (cf.y - y) ** 2 <= rSq);
}

export function updateWorldState(worldState, dt, worldTime) {
  worldState.campfires = worldState.campfires.filter((cf) => cf.expiresAt > worldTime);
  for (let i = worldState.popups.length - 1; i >= 0; i--) {
    const p = worldState.popups[i];
    p.age += dt;
    p.y -= 28 * dt;
    if (p.age >= p.ttl) worldState.popups.splice(i, 1);
  }
}

function overlapsView(poly, camX, camY, w, h, pad = 120) {
  const b = poly.bounds;
  return !b || (b.maxX >= camX - pad && b.minX <= camX + w + pad && b.maxY >= camY - pad && b.minY <= camY + h + pad);
}
function tracePolyCam(ctx, pts, camX, camY, dy = 0) {
  ctx.beginPath();
  ctx.moveTo(pts[0].x - camX, pts[0].y - camY + dy);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x - camX, pts[i].y - camY + dy);
  ctx.closePath();
}
function hatchVisible(ctx, poly, camX, camY, w, h, step, angle, color, alpha, dy = 0) {
  ctx.save(); tracePolyCam(ctx, poly, camX, camY, dy); ctx.clip();
  ctx.strokeStyle = color; ctx.globalAlpha = alpha; ctx.lineWidth = 1.4;
  const span = Math.hypot(w, h) + 80;
  const shift = ((camX * Math.cos(angle) + camY * Math.sin(angle)) % step + step) % step;
  ctx.translate(w * 0.5, h * 0.5); ctx.rotate(angle); ctx.beginPath();
  for (let x = -span - shift; x <= span; x += step) { ctx.moveTo(x, -span); ctx.lineTo(x, span); }
  ctx.stroke(); ctx.restore();
}

function drawCliff(ctx, poly, camX, camY, w, h, height = 34) {
  if (!overlapsView(poly, camX, camY, w, h, height + 60)) return;
  ctx.save();
  tracePolyCam(ctx, poly, camX, camY, 6); ctx.fillStyle = 'rgba(20,17,14,0.34)'; ctx.fill();
  tracePolyCam(ctx, poly, camX, camY); ctx.fillStyle = COLORS.cliffBase; ctx.fill();
  hatchVisible(ctx, poly, camX, camY, w, h, 11, -0.55, COLORS.cliffShadow, 0.55);
  tracePolyCam(ctx, poly, camX, camY, -height); ctx.fillStyle = COLORS.cliffFace; ctx.fill();
  hatchVisible(ctx, poly, camX, camY, w, h, 15, 0.52, COLORS.ink, 0.24, -height);
  ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 2.4; ctx.lineJoin = 'round';
  ctx.beginPath();
  for (const p of poly) {
    const sx = p.x - camX, sy = p.y - camY;
    if (sx < -60 || sx > w + 60 || sy < -60 || sy > h + height + 60) continue;
    ctx.moveTo(sx, sy); ctx.lineTo(sx, sy - height);
  }
  ctx.stroke();
  tracePolyCam(ctx, poly, camX, camY); ctx.stroke();
  tracePolyCam(ctx, poly, camX, camY, -height); ctx.stroke();
  ctx.restore();
}

function drawNode(ctx, n, camX, camY, time, isTarget) {
  const shake = n.state && n.state.shakeUntil > time ? Math.sin(time * 75) * 4.5 : 0;
  const x = n.x - camX + shake, y = n.y - camY;
  ctx.save();
  ctx.translate(x, y);
  if (isTarget) {
    ctx.strokeStyle = COLORS.parchment; ctx.lineWidth = 2; ctx.setLineDash([4, 3]);
    ctx.beginPath(); ctx.ellipse(0, 4, 24, 13, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
  }
  ctx.fillStyle = 'rgba(20,17,14,0.28)';
  ctx.beginPath(); ctx.ellipse(0, 4, 17, 7, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 2.2; ctx.lineJoin = 'round';

  if (n.kind === 'driftwood') {
    ctx.fillStyle = n.spec.color; ctx.rotate(-0.18);
    ctx.beginPath(); ctx.roundRect(-18, -7, 36, 10, 4); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-10, -2); ctx.lineTo(12, -2); ctx.stroke();
  } else if (n.kind === 'crate') {
    ctx.fillStyle = n.spec.color;
    ctx.fillRect(-14, -22, 28, 24); ctx.strokeRect(-14, -22, 28, 24);
    ctx.beginPath(); ctx.moveTo(-14, -22); ctx.lineTo(14, 2); ctx.moveTo(14, -22); ctx.lineTo(-14, 2); ctx.stroke();
  } else if (n.kind === 'hardwood') {
    ctx.fillStyle = n.spec.color;
    ctx.beginPath(); ctx.moveTo(-13, 2); ctx.lineTo(-10, -18); ctx.lineTo(10, -18); ctx.lineTo(13, 2); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#c4a678'; ctx.beginPath(); ctx.ellipse(0, -18, 10, 4.5, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  } else if (n.kind === 'vines') {
    ctx.strokeStyle = n.spec.color; ctx.lineWidth = 4;
    for (const dx of [-8, 0, 8]) {
      ctx.beginPath(); ctx.moveTo(dx, 2); ctx.quadraticCurveTo(dx + 5, -10, dx - 3, -20); ctx.stroke();
    }
    ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.arc(0, -8, 12, 0.2, Math.PI * 1.4); ctx.stroke();
  } else if (n.kind === 'berries') {
    ctx.fillStyle = COLORS.pineMid;
    ctx.beginPath(); ctx.arc(-7, -9, 10, 0, Math.PI * 2); ctx.arc(7, -8, 9, 0, Math.PI * 2); ctx.arc(0, -16, 10, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = n.spec.color;
    for (const [bx, by] of [[-6, -12], [5, -11], [0, -19], [-2, -6], [8, -5]]) {
      ctx.beginPath(); ctx.arc(bx, by, 2.7, 0, Math.PI * 2); ctx.fill();
    }
  } else if (n.kind === 'tar') {
    ctx.fillStyle = n.spec.color;
    ctx.beginPath(); ctx.ellipse(0, -2, 18, 9, 0.1, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#474240';
    ctx.beginPath(); ctx.arc(-4 + Math.sin(time * 2) * 2, -4, 3.5, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.fillStyle = n.spec.color;
    ctx.beginPath(); ctx.moveTo(-15, 2); ctx.lineTo(-9, -17); ctx.lineTo(4, -20); ctx.lineTo(15, -6); ctx.lineTo(12, 2); ctx.closePath();
    ctx.fill(); ctx.stroke();
    if (n.kind === 'iron') {
      ctx.fillStyle = '#c9884f'; ctx.fillRect(-5, -13, 6, 5); ctx.fillRect(3, -8, 5, 4);
    }
  }
  if (n.state && n.state.hitsLeft < n.spec.maxHits) {
    const pct = n.state.hitsLeft / n.spec.maxHits;
    ctx.fillStyle = COLORS.ink; ctx.fillRect(-14, -30, 28, 5);
    ctx.fillStyle = COLORS.parchment; ctx.fillRect(-13, -29, 26 * pct, 3);
  }
  ctx.restore();
}

function drawCampfire(ctx, cf, camX, camY, time) {
  const x = cf.x - camX, y = cf.y - camY;
  ctx.save(); ctx.translate(x, y);
  ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 2;
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    ctx.fillStyle = COLORS.stoneDark;
    ctx.beginPath(); ctx.ellipse(Math.cos(a) * 16, Math.sin(a) * 9, 6, 4, 0, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  const fl = Math.sin(time * 14 + cf.x) * 3;
  ctx.fillStyle = '#e06324';
  ctx.beginPath(); ctx.moveTo(-11, 2); ctx.quadraticCurveTo(-8, -22, 0, -28 + fl); ctx.quadraticCurveTo(10, -20, 11, 2); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#f7c95c';
  ctx.beginPath(); ctx.moveTo(-6, 1); ctx.quadraticCurveTo(0, -16 + fl * 0.6, 6, 1); ctx.closePath(); ctx.fill();
  ctx.restore();
}

function drawLandmark(ctx, kind, camX, camY, dayState, time) {
  ctx.save(); ctx.strokeStyle = COLORS.ink;
  if (kind === 'gate') {
    tracePolyCam(ctx, SHORTCUT_GATE_POLY, camX, camY);
    ctx.fillStyle = COLORS.cliffBase; ctx.fill(); ctx.lineWidth = 2.6; ctx.stroke();
    ctx.translate(SHORTCUT_GATE_POS.x - camX, SHORTCUT_GATE_POS.y - camY);
    ctx.fillStyle = COLORS.gateArch; ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.arc(0, 14, 72, Math.PI, 0); ctx.lineTo(72, 56); ctx.lineTo(-72, 56); ctx.closePath(); ctx.fill(); ctx.stroke();
    for (const [rx, ry, rr] of [[-36, 26, 30], [30, 30, 34], [0, 8, 36], [-6, 40, 26]]) {
      ctx.fillStyle = COLORS.gateRock; ctx.beginPath(); ctx.ellipse(rx, ry, rr, rr * 0.78, rx * 0.02, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
    ctx.beginPath(); ctx.moveTo(-60, -4); ctx.lineTo(60, 42); ctx.moveTo(60, -4); ctx.lineTo(-60, 42);
    ctx.strokeStyle = COLORS.woodMid; ctx.lineWidth = 9; ctx.stroke(); ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 2.4; ctx.stroke();
  } else if (kind === 'ship') {
    ctx.translate(SHIPWRECK_POS.x - camX, SHIPWRECK_POS.y - camY); ctx.rotate(-0.2); ctx.scale(1.35, 1.35); ctx.lineWidth = 2.6;
    ctx.fillStyle = 'rgba(20,17,14,0.32)'; ctx.beginPath(); ctx.ellipse(2, 16, 76, 26, 0, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = COLORS.woodDark;
    ctx.beginPath(); ctx.moveTo(-72, -4); ctx.quadraticCurveTo(-8, 30, 72, -8); ctx.lineTo(56, -28); ctx.lineTo(10, -14); ctx.lineTo(-16, -28); ctx.lineTo(-58, -24); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.strokeStyle = COLORS.woodMid; ctx.lineWidth = 4;
    for (let rx = -38; rx <= 34; rx += 16) { ctx.beginPath(); ctx.moveTo(rx, -14); ctx.lineTo(rx - 3, -32); ctx.stroke(); }
    ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 4.5; ctx.beginPath(); ctx.moveTo(-10, -12); ctx.lineTo(-22, -74); ctx.stroke();
    ctx.fillStyle = COLORS.sail; ctx.lineWidth = 2.2;
    ctx.beginPath(); ctx.moveTo(-20, -68); ctx.quadraticCurveTo(20, -54, 32, -30); ctx.lineTo(6, -36); ctx.lineTo(-10, -25); ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (kind === 'lighthouse') {
    ctx.translate(LIGHTHOUSE_POS.x - camX, LIGHTHOUSE_POS.y - camY - 26); ctx.scale(1.35, 1.35); ctx.lineWidth = 2.5;
    ctx.fillStyle = COLORS.stoneLight; ctx.beginPath(); ctx.moveTo(-24, 8); ctx.lineTo(-15, -76); ctx.lineTo(14, -78); ctx.lineTo(25, 8); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = COLORS.stoneDark; ctx.beginPath(); ctx.moveTo(-20, -24); ctx.lineTo(20, -26); ctx.lineTo(17, -50); ctx.lineTo(-17, -48); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#332e29'; ctx.fillRect(-17, -90, 34, 14); ctx.strokeRect(-17, -90, 34, 14);
    if (dayState.lanternAlpha > 0.05) {
      ctx.fillStyle = `rgba(255,214,120,${(0.35 + Math.sin(time * 3) * 0.15) * dayState.lanternAlpha})`;
      ctx.fillRect(-13, -88, 26, 10);
    }
    ctx.fillStyle = '#332e29'; ctx.beginPath(); ctx.moveTo(-14, -90); ctx.lineTo(2, -110); ctx.lineTo(16, -90); ctx.closePath(); ctx.fill(); ctx.stroke();
  } else {
    ctx.translate(MAP_SITE_POS.x - camX, MAP_SITE_POS.y - camY);
    ctx.strokeStyle = COLORS.markerMap; ctx.lineWidth = 5.5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-24, -15); ctx.lineTo(24, 15); ctx.moveTo(23, -16); ctx.lineTo(-23, 16); ctx.stroke();
    ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 2.4; ctx.fillStyle = COLORS.woodMid;
    ctx.fillRect(-30, -48, 8, 40); ctx.strokeRect(-30, -48, 8, 40);
    ctx.fillStyle = COLORS.parchment; ctx.beginPath(); ctx.roundRect(12, -22, 28, 18, 3); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}

function drawTree(ctx, t, camX, camY, player, time) {
  const behind = player.y < t.y - 4 && player.y > t.y - 82 * t.scale && Math.abs(player.x - t.x) < 38 * t.scale;
  ctx.save(); ctx.translate(t.x - camX, t.y - camY); ctx.globalAlpha = behind ? 0.5 : 1;
  ctx.fillStyle = 'rgba(20,18,14,0.28)'; ctx.beginPath(); ctx.ellipse(2, 3, 21 * t.scale, 8 * t.scale, 0, 0, Math.PI * 2); ctx.fill();
  ctx.rotate(t.lean + Math.sin(time * 1.4 + t.phase) * 0.035); ctx.scale(t.scale, t.scale);
  ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 2.4; ctx.lineJoin = 'round';
  if (t.kind === 'pine') {
    ctx.fillStyle = COLORS.woodDark; ctx.fillRect(-4, -18, 8, 20); ctx.strokeRect(-4, -18, 8, 20);
    for (const [w, y0, y1, fill] of [[26, -16, -48, COLORS.pineDark], [22, -32, -64, COLORS.pineMid], [15, -48, -78, COLORS.pineLight]]) {
      ctx.fillStyle = fill; ctx.beginPath(); ctx.moveTo(-w, y0); ctx.lineTo(0, y1); ctx.lineTo(w, y0); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
  } else {
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(9, -30, 5, -62);
    ctx.strokeStyle = COLORS.woodMid; ctx.lineWidth = 7; ctx.stroke(); ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 2.2; ctx.stroke();
    for (const ang of [-2.5, -1.6, -0.7, 0.25, 1.1]) {
      ctx.save(); ctx.translate(5, -62); ctx.rotate(ang);
      ctx.fillStyle = ang < -0.8 ? COLORS.palmDark : COLORS.palmLight;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(18, -10, 34, 4); ctx.quadraticCurveTo(16, 2, 0, 0); ctx.fill(); ctx.stroke(); ctx.restore();
    }
  }
  ctx.restore();
}

export function drawWorld(ctx, camera, viewW, viewH, player, tapTarget, time, dayState, worldState, worldTime, nearestNode) {
  const camX = Math.round(camera.x), camY = Math.round(camera.y);
  ctx.fillStyle = COLORS.oceanDeep; ctx.fillRect(0, 0, viewW, viewH);

  const details = getVisibleDetails(camX - 60, camY - 60, camX + viewW + 60, camY + viewH + 60);
  ctx.strokeStyle = COLORS.oceanMid; ctx.lineWidth = 2.2;
  for (const d of details) {
    if (d.kind !== 'wave') continue;
    const wx = d.x - camX + Math.sin(time * 1.1 + d.v * 6) * 8, wy = d.y - camY;
    ctx.beginPath(); ctx.moveTo(wx, wy); ctx.quadraticCurveTo(wx + 24, wy - 6, wx + 48, wy); ctx.stroke();
  }

  ctx.lineJoin = 'round'; tracePolyCam(ctx, ISLAND_POLY, camX, camY);
  for (const [style, w] of [[COLORS.oceanShallow, 92], ['rgba(212,221,210,0.28)', 30], [COLORS.foam, 11]]) {
    ctx.strokeStyle = style; ctx.lineWidth = w; ctx.stroke();
  }

  ctx.save(); tracePolyCam(ctx, ISLAND_POLY, camX, camY); ctx.fillStyle = COLORS.turf; ctx.fill(); ctx.clip();
  ctx.strokeStyle = COLORS.sandWet; ctx.lineWidth = 44; ctx.stroke();
  for (const beach of BEACH_POLYS) {
    if (!overlapsView(beach, camX, camY, viewW, viewH, 40)) continue;
    tracePolyCam(ctx, beach, camX, camY); ctx.fillStyle = COLORS.sandDry; ctx.fill();
    ctx.strokeStyle = COLORS.sandWet; ctx.lineWidth = 12; ctx.stroke();
  }
  for (const forest of FOREST_POLYS) {
    if (!overlapsView(forest, camX, camY, viewW, viewH, 40)) continue;
    tracePolyCam(ctx, forest, camX, camY); ctx.fillStyle = COLORS.forestFloor; ctx.fill();
    hatchVisible(ctx, forest, camX, camY, viewW, viewH, 20, 0.65, COLORS.ink, 0.14);
  }
  ctx.strokeStyle = 'rgba(29,25,22,0.28)'; ctx.lineWidth = 1.5;
  for (const d of details) {
    if (d.kind === 'wave') continue;
    const dx = d.x - camX, dy = d.y - camY; ctx.beginPath();
    if (d.kind === 'shell') ctx.arc(dx, dy, 2.5 + d.v * 2, 0, Math.PI * 1.4);
    else { ctx.moveTo(dx, dy); ctx.lineTo(dx - 3, dy - 8); ctx.moveTo(dx + 3, dy); ctx.lineTo(dx + 6, dy - 7); }
    ctx.stroke();
  }
  ctx.restore();

  ctx.save(); tracePolyCam(ctx, ISLAND_POLY, camX, camY);
  ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 3.2; ctx.stroke();
  ctx.strokeStyle = 'rgba(218,228,218,0.36)'; ctx.lineWidth = 2.2;
  ctx.setLineDash([14, 18]); ctx.lineDashOffset = -time * 16; ctx.stroke(); ctx.restore();

  drawCliff(ctx, WESTERN_CLIFF_POLY, camX, camY, viewW, viewH, 32);
  drawCliff(ctx, SPINE_NORTH_POLY, camX, camY, viewW, viewH, 36);
  drawCliff(ctx, SPINE_SOUTH_POLY, camX, camY, viewW, viewH, 36);

  if (tapTarget) {
    const r = 10 + Math.sin(time * 7) * 3;
    ctx.save(); ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 2; ctx.setLineDash([5, 4]);
    ctx.beginPath(); ctx.ellipse(tapTarget.x - camX, tapTarget.y - camY, r, r * 0.65, 0, 0, Math.PI * 2); ctx.stroke(); ctx.restore();
  }

  const items = [];
  const inView = (p, pad = 260) => p.x >= camX - pad && p.x <= camX + viewW + pad && p.y >= camY - pad && p.y <= camY + viewH + pad;
  if (inView(SHORTCUT_GATE_POS, 500)) items.push({ y: SHORTCUT_GATE_POS.y + 44, draw: () => drawLandmark(ctx, 'gate', camX, camY, dayState, time) });
  if (inView(SHIPWRECK_POS, 260)) items.push({ y: SHIPWRECK_POS.y + 22, draw: () => drawLandmark(ctx, 'ship', camX, camY, dayState, time) });
  if (inView(LIGHTHOUSE_POS, 260)) items.push({ y: LIGHTHOUSE_POS.y + 12, draw: () => drawLandmark(ctx, 'lighthouse', camX, camY, dayState, time) });
  if (inView(MAP_SITE_POS, 160)) items.push({ y: MAP_SITE_POS.y + 8, draw: () => drawLandmark(ctx, 'map', camX, camY, dayState, time) });

  for (const cf of worldState.campfires) {
    if (inView(cf, 120)) items.push({ y: cf.y, draw: () => drawCampfire(ctx, cf, camX, camY, time) });
  }
  for (const n of getVisibleNodes(worldState, camX - 90, camY - 90, camX + viewW + 90, camY + viewH + 90, worldTime)) {
    items.push({ y: n.y, draw: () => drawNode(ctx, n, camX, camY, time, nearestNode?.key === n.key) });
  }
  for (const t of getVisibleTrees(camX - 120, camY - 140, camX + viewW + 120, camY + viewH + 140)) {
    items.push({ y: t.y, draw: () => drawTree(ctx, t, camX, camY, player, time) });
  }
  items.push({ y: player.y, draw: () => drawPlayer(ctx, { ...player, x: player.x - camX, y: player.y - camY }, time) });
  items.sort((a, b) => a.y - b.y);
  for (const it of items) it.draw();

  // Floating harvest / craft popups
  ctx.save(); ctx.font = 'bold 13px Georgia, serif'; ctx.textAlign = 'center';
  for (const p of worldState.popups) {
    ctx.globalAlpha = Math.max(0, 1 - p.age / p.ttl);
    ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 3;
    ctx.strokeText(p.text, p.x - camX, p.y - camY);
    ctx.fillStyle = p.color;
    ctx.fillText(p.text, p.x - camX, p.y - camY);
  }
  ctx.restore();

  // Day/night + torch/campfire light + "The Deep Call" waterline edge pulse
  if (dayState.warmTint > 0.005) {
    ctx.fillStyle = `rgba(198,92,42,${dayState.warmTint.toFixed(3)})`;
    ctx.fillRect(0, 0, viewW, viewH);
  }
  if (dayState.darkness > 0.005) {
    const px = player.x - camX, py = player.y - camY - 18;
    const boost = player.nearCampfire ? 1.55 : player.torchLit ? 1.35 : 0.85;
    const flicker = (player.torchLit || player.nearCampfire) ? Math.sin(time * 15) * 10 : 0;
    const rad = Math.max(240, Math.min(viewW, viewH) * 0.42) * boost + flicker;
    const nightGrad = ctx.createRadialGradient(px, py, 26, px, py, rad);
    const warmGlow = (player.torchLit || player.nearCampfire) ? 0.24 : 0.08 * dayState.lanternAlpha;
    nightGrad.addColorStop(0, `rgba(255,216,145,${warmGlow.toFixed(3)})`);
    nightGrad.addColorStop(0.42, `rgba(14,22,40,${(dayState.darkness * (player.torchLit || player.nearCampfire ? 0.14 : 0.34)).toFixed(3)})`);
    nightGrad.addColorStop(1, `rgba(10,16,30,${dayState.darkness.toFixed(3)})`);
    ctx.fillStyle = nightGrad; ctx.fillRect(0, 0, viewW, viewH);
  }
  if (player.deepCallActive) {
    const pulse = 0.24 + Math.sin(time * 4.5) * 0.09;
    const dg = ctx.createRadialGradient(viewW * 0.5, viewH * 0.5, Math.min(viewW, viewH) * 0.26, viewW * 0.5, viewH * 0.5, Math.max(viewW, viewH) * 0.68);
    dg.addColorStop(0, 'rgba(0,0,0,0)');
    dg.addColorStop(1, `rgba(28, 92, 94, ${pulse.toFixed(3)})`);
    ctx.fillStyle = dg; ctx.fillRect(0, 0, viewW, viewH);
  }
}
