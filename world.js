import {
  WORLD_WIDTH, WORLD_HEIGHT, SHIPWRECK_POS, LIGHTHOUSE_POS,
  MAP_SITE_POS, SHORTCUT_GATE_POS, COLORS,
} from './constants.js';
import {
  ISLAND_POLY, INNER_BEACH_POLY, EAST_BEACH_POLY, FOREST_NORTH_POLY,
  FOREST_SOUTH_POLY, WESTERN_CLIFF_POLY, SPINE_NORTH_POLY, SPINE_SOUTH_POLY,
  SHORTCUT_GATE_POLY, TREE_CLUSTERS,
} from './map.js';
import { drawPlayer } from './player.js';

function tracePoly(ctx, pts, dy = 0) {
  ctx.beginPath();
  ctx.moveTo(pts[0].x, pts[0].y + dy);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y + dy);
  ctx.closePath();
}

function sketchStroke(ctx, pts, width = 2.6, wobble = 2, dy = 0) {
  ctx.lineWidth = width;
  ctx.lineJoin = ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i <= pts.length; i++) {
    const p = pts[i % pts.length];
    const x = p.x + Math.sin(i * 12.7 + 1.3) * wobble;
    const y = p.y + dy + Math.cos(i * 9.1 + 0.7) * wobble;
    i === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
  }
  ctx.stroke();
}

function hatchPoly(ctx, pts, step, angle, color, alpha = 0.28, dy = 0) {
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const p of pts) {
    if (p.x < minX) minX = p.x; if (p.x > maxX) maxX = p.x;
    if (p.y + dy < minY) minY = p.y + dy; if (p.y + dy > maxY) maxY = p.y + dy;
  }
  ctx.save();
  tracePoly(ctx, pts, dy);
  ctx.clip();
  ctx.strokeStyle = color;
  ctx.globalAlpha = alpha;
  ctx.lineWidth = 1.4;
  const span = Math.hypot(maxX - minX, maxY - minY) + 40;
  ctx.translate((minX + maxX) * 0.5, (minY + maxY) * 0.5);
  ctx.rotate(angle);
  ctx.beginPath();
  for (let x = -span; x <= span; x += step) {
    ctx.moveTo(x, -span);
    ctx.lineTo(x + Math.sin(x * 0.1) * 3, span);
  }
  ctx.stroke();
  ctx.restore();
}

export function createTerrainCache() {
  const canvas = document.createElement('canvas');
  canvas.width = WORLD_WIDTH;
  canvas.height = WORLD_HEIGHT;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = COLORS.oceanDeep;
  ctx.fillRect(0, 0, WORLD_WIDTH, WORLD_HEIGHT);
  ctx.strokeStyle = COLORS.oceanMid;
  ctx.lineWidth = 2;
  for (let y = 36; y < WORLD_HEIGHT; y += 54) {
    for (let x = 30; x < WORLD_WIDTH; x += 130) {
      const ox = x + ((y * 17) % 60);
      ctx.beginPath();
      ctx.moveTo(ox, y);
      ctx.quadraticCurveTo(ox + 22, y - 5, ox + 44, y);
      ctx.stroke();
    }
  }

  ctx.lineJoin = 'round';
  tracePoly(ctx, ISLAND_POLY);
  for (const [style, w] of [[COLORS.oceanShallow, 68], ['rgba(212,221,210,0.28)', 24], [COLORS.foam, 9]]) {
    ctx.strokeStyle = style; ctx.lineWidth = w; ctx.stroke();
  }

  ctx.save();
  tracePoly(ctx, ISLAND_POLY);
  ctx.fillStyle = COLORS.turf;
  ctx.fill();
  ctx.clip();
  ctx.strokeStyle = COLORS.sandWet; ctx.lineWidth = 36; ctx.stroke();

  for (const beach of [INNER_BEACH_POLY, EAST_BEACH_POLY]) {
    tracePoly(ctx, beach);
    ctx.fillStyle = COLORS.sandDry; ctx.fill();
    ctx.strokeStyle = COLORS.sandWet; ctx.lineWidth = 10; ctx.stroke();
  }
  for (const forest of [FOREST_NORTH_POLY, FOREST_SOUTH_POLY]) {
    tracePoly(ctx, forest);
    ctx.fillStyle = COLORS.forestFloor; ctx.fill();
    hatchPoly(ctx, forest, 18, 0.65, COLORS.ink, 0.14);
  }
  ctx.strokeStyle = 'rgba(30,26,20,0.24)'; ctx.lineWidth = 1.4;
  for (let i = 0; i < 320; i++) {
    const x = ((i * 521) % (WORLD_WIDTH - 240)) + 120;
    const y = ((i * 389) % (WORLD_HEIGHT - 220)) + 110;
    ctx.beginPath();
    ctx.moveTo(x, y); ctx.lineTo(x - 3, y - 7);
    ctx.moveTo(x + 2, y); ctx.lineTo(x + 5, y - 6);
    ctx.stroke();
  }
  ctx.restore();

  ctx.strokeStyle = COLORS.ink; sketchStroke(ctx, ISLAND_POLY, 3.2, 1.6);
  ctx.strokeStyle = 'rgba(29,25,22,0.45)'; sketchStroke(ctx, ISLAND_POLY, 1.5, 3.2);
  return canvas;
}

function drawCliff(ctx, poly, h = 30) {
  ctx.save();
  tracePoly(ctx, poly, 5); ctx.fillStyle = 'rgba(20,17,14,0.38)'; ctx.fill();
  tracePoly(ctx, poly); ctx.fillStyle = COLORS.cliffBase; ctx.fill();
  hatchPoly(ctx, poly, 9, -0.55, COLORS.cliffShadow, 0.55);
  tracePoly(ctx, poly, -h); ctx.fillStyle = COLORS.cliffFace; ctx.fill();
  hatchPoly(ctx, poly, 12, 0.52, COLORS.ink, 0.26, -h);
  ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 2.2;
  ctx.beginPath();
  for (const p of poly) { ctx.moveTo(p.x, p.y); ctx.lineTo(p.x, p.y - h); }
  ctx.stroke();
  sketchStroke(ctx, poly, 2.8, 1.5);
  sketchStroke(ctx, poly, 2.8, 1.5, -h);
  ctx.restore();
}

function drawShortcutGate(ctx) {
  ctx.save();
  tracePoly(ctx, SHORTCUT_GATE_POLY); ctx.fillStyle = COLORS.cliffBase; ctx.fill();
  hatchPoly(ctx, SHORTCUT_GATE_POLY, 10, 0.7, COLORS.ink, 0.45);
  ctx.translate(SHORTCUT_GATE_POS.x, SHORTCUT_GATE_POS.y);
  ctx.fillStyle = COLORS.gateArch; ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.arc(0, 8, 44, Math.PI, 0); ctx.lineTo(44, 34); ctx.lineTo(-44, 34); ctx.closePath();
  ctx.fill(); ctx.stroke();
  for (const [rx, ry, rr] of [[-22, 16, 20], [18, 18, 22], [0, 4, 24], [-4, 24, 17]]) {
    ctx.fillStyle = COLORS.gateRock;
    ctx.beginPath(); ctx.ellipse(rx, ry, rr, rr * 0.78, rx * 0.03, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  ctx.beginPath(); ctx.moveTo(-36, -4); ctx.lineTo(36, 26); ctx.moveTo(36, -4); ctx.lineTo(-36, 26);
  ctx.strokeStyle = COLORS.woodMid; ctx.lineWidth = 7; ctx.stroke();
  ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 2; ctx.stroke();
  ctx.restore();
}

function drawShipwreck(ctx) {
  ctx.save();
  ctx.translate(SHIPWRECK_POS.x, SHIPWRECK_POS.y); ctx.rotate(-0.24);
  ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 2.8;
  ctx.fillStyle = 'rgba(20,17,14,0.32)';
  ctx.beginPath(); ctx.ellipse(2, 14, 68, 24, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = COLORS.woodDark;
  ctx.beginPath();
  ctx.moveTo(-66, -4); ctx.quadraticCurveTo(-8, 28, 66, -8); ctx.lineTo(52, -26);
  ctx.lineTo(8, -14); ctx.lineTo(-14, -26); ctx.lineTo(-54, -22); ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.strokeStyle = COLORS.woodMid; ctx.lineWidth = 4;
  for (let rx = -34; rx <= 30; rx += 16) {
    ctx.beginPath(); ctx.moveTo(rx, -14); ctx.lineTo(rx - 3, -30); ctx.stroke();
  }
  ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 4.5;
  ctx.beginPath(); ctx.moveTo(-8, -12); ctx.lineTo(-20, -68); ctx.stroke();
  ctx.fillStyle = COLORS.sail; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(-18, -62); ctx.quadraticCurveTo(18, -50, 28, -28);
  ctx.lineTo(4, -34); ctx.lineTo(-10, -24); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
}

function drawLighthouse(ctx) {
  ctx.save();
  ctx.translate(LIGHTHOUSE_POS.x, LIGHTHOUSE_POS.y - 24);
  ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 2.6;
  ctx.fillStyle = COLORS.stoneLight;
  ctx.beginPath(); ctx.moveTo(-24, 8); ctx.lineTo(-15, -72); ctx.lineTo(14, -74); ctx.lineTo(25, 8); ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = COLORS.stoneDark;
  ctx.beginPath(); ctx.moveTo(-20, -24); ctx.lineTo(20, -26); ctx.lineTo(17, -48); ctx.lineTo(-17, -46); ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#332e29';
  ctx.fillRect(-17, -86, 34, 13); ctx.strokeRect(-17, -86, 34, 13);
  ctx.beginPath(); ctx.moveTo(-14, -86); ctx.lineTo(2, -104); ctx.lineTo(16, -86); ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.restore();
}

function drawMapSite(ctx) {
  ctx.save();
  ctx.translate(MAP_SITE_POS.x, MAP_SITE_POS.y);
  ctx.strokeStyle = COLORS.markerMap; ctx.lineWidth = 5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-20, -13); ctx.lineTo(20, 13); ctx.moveTo(19, -14); ctx.lineTo(-19, 14); ctx.stroke();
  ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 2.4;
  ctx.fillStyle = COLORS.woodMid; ctx.fillRect(-26, -42, 7, 36); ctx.strokeRect(-26, -42, 7, 36);
  ctx.fillStyle = COLORS.parchment;
  ctx.beginPath(); ctx.roundRect(10, -18, 24, 15, 3); ctx.fill(); ctx.stroke();
  ctx.restore();
}

function drawTree(ctx, t, player, time) {
  const behind = player.y < t.y - 4 && player.y > t.y - 78 * t.scale && Math.abs(player.x - t.x) < 36 * t.scale;
  ctx.save();
  ctx.translate(t.x, t.y);
  ctx.globalAlpha = behind ? 0.52 : 1;
  ctx.fillStyle = 'rgba(20,18,14,0.28)';
  ctx.beginPath(); ctx.ellipse(2, 3, 20 * t.scale, 8 * t.scale, 0, 0, Math.PI * 2); ctx.fill();
  ctx.rotate(t.lean + Math.sin(time * 1.4 + t.phase) * 0.035);
  ctx.scale(t.scale, t.scale);
  ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 2.4; ctx.lineJoin = 'round';
  if (t.kind === 'pine') {
    ctx.fillStyle = COLORS.woodDark; ctx.fillRect(-4, -18, 8, 20); ctx.strokeRect(-4, -18, 8, 20);
    for (const [w, y0, y1, fill] of [[26, -16, -48, COLORS.pineDark], [22, -32, -64, COLORS.pineMid], [15, -48, -78, COLORS.pineLight]]) {
      ctx.fillStyle = fill;
      ctx.beginPath(); ctx.moveTo(-w, y0); ctx.lineTo(0, y1); ctx.lineTo(w, y0); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
  } else {
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(9, -30, 5, -62);
    ctx.strokeStyle = COLORS.woodMid; ctx.lineWidth = 7; ctx.stroke();
    ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 2.2; ctx.stroke();
    for (const ang of [-2.5, -1.6, -0.7, 0.25, 1.1]) {
      ctx.save(); ctx.translate(5, -62); ctx.rotate(ang);
      ctx.fillStyle = ang < -0.8 ? COLORS.palmDark : COLORS.palmLight;
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.quadraticCurveTo(18, -10, 34, 4); ctx.quadraticCurveTo(16, 2, 0, 0);
      ctx.fill(); ctx.stroke(); ctx.restore();
    }
  }
  ctx.restore();
}

const STATIC_DRAWABLES = [
  { sortY: Math.max(...WESTERN_CLIFF_POLY.map((p) => p.y)), draw: (ctx) => drawCliff(ctx, WESTERN_CLIFF_POLY, 30) },
  { sortY: Math.max(...SPINE_NORTH_POLY.map((p) => p.y)), draw: (ctx) => drawCliff(ctx, SPINE_NORTH_POLY, 34) },
  { sortY: Math.max(...SPINE_SOUTH_POLY.map((p) => p.y)), draw: (ctx) => drawCliff(ctx, SPINE_SOUTH_POLY, 34) },
  { sortY: SHORTCUT_GATE_POS.y + 30, draw: drawShortcutGate },
  { sortY: SHIPWRECK_POS.y + 16, draw: drawShipwreck },
  { sortY: LIGHTHOUSE_POS.y + 8, draw: drawLighthouse },
  { sortY: MAP_SITE_POS.y + 6, draw: drawMapSite },
  ...TREE_CLUSTERS.map((tree) => ({ sortY: tree.y, tree })),
].sort((a, b) => a.sortY - b.sortY);

export function drawWorld(ctx, terrainCache, camera, viewW, viewH, player, tapTarget, time) {
  ctx.fillStyle = COLORS.oceanDeep;
  ctx.fillRect(0, 0, viewW, viewH);
  ctx.save();
  ctx.translate(-Math.round(camera.x), -Math.round(camera.y));

  const sx = Math.max(0, Math.floor(camera.x)), sy = Math.max(0, Math.floor(camera.y));
  const sw = Math.min(WORLD_WIDTH - sx, Math.ceil(viewW + 2)), sh = Math.min(WORLD_HEIGHT - sy, Math.ceil(viewH + 2));
  if (sw > 0 && sh > 0) ctx.drawImage(terrainCache, sx, sy, sw, sh, sx, sy, sw, sh);

  ctx.save();
  ctx.strokeStyle = 'rgba(218,228,218,0.35)'; ctx.lineWidth = 2.2;
  ctx.setLineDash([12, 16]); ctx.lineDashOffset = -time * 14;
  tracePoly(ctx, ISLAND_POLY); ctx.stroke();
  ctx.restore();

  if (tapTarget) {
    const r = 10 + Math.sin(time * 7) * 3;
    ctx.save(); ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 2; ctx.setLineDash([5, 4]);
    ctx.beginPath(); ctx.ellipse(tapTarget.x, tapTarget.y, r, r * 0.65, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  let drewPlayer = false;
  const minX = camera.x - 140, maxX = camera.x + viewW + 140, minY = camera.y - 160, maxY = camera.y + viewH + 160;
  for (const item of STATIC_DRAWABLES) {
    if (!drewPlayer && player.y <= item.sortY) { drawPlayer(ctx, player, time); drewPlayer = true; }
    if (item.tree) {
      const t = item.tree;
      if (t.x >= minX && t.x <= maxX && t.y >= minY && t.y <= maxY) drawTree(ctx, t, player, time);
    } else item.draw(ctx);
  }
  if (!drewPlayer) drawPlayer(ctx, player, time);
  ctx.restore();
}
