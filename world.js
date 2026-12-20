import {
  SHIPWRECK_POS, LIGHTHOUSE_POS, MAP_SITE_POS, SHORTCUT_GATE_POS,
  DAY_PHASES, COLORS,
} from './constants.js';
import {
  ISLAND_POLY, BEACH_POLYS, FOREST_POLYS, WESTERN_CLIFF_POLY,
  SPINE_NORTH_POLY, SPINE_SOUTH_POLY, SHORTCUT_GATE_POLY,
  getVisibleTrees, getVisibleDetails,
} from './map.js';
import { drawPlayer } from './player.js';

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const smoothstep = (a, b, x) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

export function getDayNightState(progress, dayNumber = 1) {
  const { dawnEnd, dayEnd, duskEnd } = DAY_PHASES;
  let phase = 'day', label = 'Day';
  if (progress < dawnEnd) { phase = 'dawn'; label = 'Dawn'; }
  else if (progress < dayEnd) { phase = 'day'; label = 'Day'; }
  else if (progress < duskEnd) { phase = 'dusk'; label = 'Dusk'; }
  else { phase = 'night'; label = 'Night'; }

  // Warm apricot/amber wash peaking at dawn & dusk
  const dawnWarm = (1 - smoothstep(0.01, dawnEnd + 0.03, progress)) * 0.24;
  const duskWarm = smoothstep(dayEnd - 0.04, dayEnd + 0.06, progress) *
    (1 - smoothstep(duskEnd - 0.02, duskEnd + 0.05, progress)) * 0.30;
  const warmTint = Math.max(dawnWarm, duskWarm);

  // Smooth midnight darkness during night, lifting gently across dawn
  const duskToNight = smoothstep(duskEnd - 0.05, duskEnd + 0.07, progress);
  const nightToDawn = 1 - smoothstep(0.0, dawnEnd + 0.01, progress);
  const nightFactor = Math.max(duskToNight, nightToDawn * 0.82);

  return {
    dayNumber,
    progress,
    phase,
    label,
    warmTint,
    darkness: nightFactor * 0.74,
    lanternAlpha: smoothstep(0.12, 0.55, nightFactor),
  };
}

function overlapsView(poly, camX, camY, w, h, pad = 120) {
  const b = poly.bounds;
  return !b || (b.maxX >= camX - pad && b.minX <= camX + w + pad &&
    b.maxY >= camY - pad && b.minY <= camY + h + pad);
}

function tracePolyCam(ctx, pts, camX, camY, dy = 0) {
  ctx.beginPath();
  ctx.moveTo(pts[0].x - camX, pts[0].y - camY + dy);
  for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x - camX, pts[i].y - camY + dy);
  ctx.closePath();
}

function hatchVisible(ctx, poly, camX, camY, w, h, step, angle, color, alpha, dy = 0) {
  ctx.save();
  tracePolyCam(ctx, poly, camX, camY, dy);
  ctx.clip();
  ctx.strokeStyle = color;
  ctx.globalAlpha = alpha;
  ctx.lineWidth = 1.4;
  const span = Math.hypot(w, h) + 80;
  const shift = ((camX * Math.cos(angle) + camY * Math.sin(angle)) % step + step) % step;
  ctx.translate(w * 0.5, h * 0.5);
  ctx.rotate(angle);
  ctx.beginPath();
  for (let x = -span - shift; x <= span; x += step) {
    ctx.moveTo(x, -span);
    ctx.lineTo(x, span);
  }
  ctx.stroke();
  ctx.restore();
}

function drawCliff(ctx, poly, camX, camY, w, h, height = 34) {
  if (!overlapsView(poly, camX, camY, w, h, height + 60)) return;
  ctx.save();
  tracePolyCam(ctx, poly, camX, camY, 6);
  ctx.fillStyle = 'rgba(20,17,14,0.34)'; ctx.fill();

  tracePolyCam(ctx, poly, camX, camY);
  ctx.fillStyle = COLORS.cliffBase; ctx.fill();
  hatchVisible(ctx, poly, camX, camY, w, h, 11, -0.55, COLORS.cliffShadow, 0.55);

  tracePolyCam(ctx, poly, camX, camY, -height);
  ctx.fillStyle = COLORS.cliffFace; ctx.fill();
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

function drawShortcutGate(ctx, camX, camY) {
  const x = SHORTCUT_GATE_POS.x - camX, y = SHORTCUT_GATE_POS.y - camY;
  ctx.save();
  tracePolyCam(ctx, SHORTCUT_GATE_POLY, camX, camY);
  ctx.fillStyle = COLORS.cliffBase; ctx.fill();
  ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 2.6; ctx.stroke();
  ctx.translate(x, y);
  ctx.fillStyle = COLORS.gateArch; ctx.lineWidth = 3.2;
  ctx.beginPath(); ctx.arc(0, 14, 72, Math.PI, 0); ctx.lineTo(72, 56); ctx.lineTo(-72, 56); ctx.closePath();
  ctx.fill(); ctx.stroke();
  for (const [rx, ry, rr] of [[-36, 26, 30], [30, 30, 34], [0, 8, 36], [-6, 40, 26]]) {
    ctx.fillStyle = COLORS.gateRock;
    ctx.beginPath(); ctx.ellipse(rx, ry, rr, rr * 0.78, rx * 0.02, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  ctx.beginPath(); ctx.moveTo(-60, -4); ctx.lineTo(60, 42); ctx.moveTo(60, -4); ctx.lineTo(-60, 42);
  ctx.strokeStyle = COLORS.woodMid; ctx.lineWidth = 9; ctx.stroke();
  ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 2.4; ctx.stroke();
  ctx.restore();
}

function drawShipwreck(ctx, camX, camY) {
  ctx.save();
  ctx.translate(SHIPWRECK_POS.x - camX, SHIPWRECK_POS.y - camY);
  ctx.rotate(-0.2); ctx.scale(1.35, 1.35);
  ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 2.6;
  ctx.fillStyle = 'rgba(20,17,14,0.32)';
  ctx.beginPath(); ctx.ellipse(2, 16, 76, 26, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = COLORS.woodDark;
  ctx.beginPath();
  ctx.moveTo(-72, -4); ctx.quadraticCurveTo(-8, 30, 72, -8); ctx.lineTo(56, -28);
  ctx.lineTo(10, -14); ctx.lineTo(-16, -28); ctx.lineTo(-58, -24); ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.strokeStyle = COLORS.woodMid; ctx.lineWidth = 4;
  for (let rx = -38; rx <= 34; rx += 16) {
    ctx.beginPath(); ctx.moveTo(rx, -14); ctx.lineTo(rx - 3, -32); ctx.stroke();
  }
  ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 4.5;
  ctx.beginPath(); ctx.moveTo(-10, -12); ctx.lineTo(-22, -74); ctx.stroke();
  ctx.fillStyle = COLORS.sail; ctx.lineWidth = 2.2;
  ctx.beginPath(); ctx.moveTo(-20, -68); ctx.quadraticCurveTo(20, -54, 32, -30);
  ctx.lineTo(6, -36); ctx.lineTo(-10, -25); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.restore();
}

function drawLighthouse(ctx, camX, camY, dayState, time) {
  ctx.save();
  ctx.translate(LIGHTHOUSE_POS.x - camX, LIGHTHOUSE_POS.y - camY - 26);
  ctx.scale(1.35, 1.35);
  ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 2.5;
  ctx.fillStyle = COLORS.stoneLight;
  ctx.beginPath(); ctx.moveTo(-24, 8); ctx.lineTo(-15, -76); ctx.lineTo(14, -78); ctx.lineTo(25, 8); ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = COLORS.stoneDark;
  ctx.beginPath(); ctx.moveTo(-20, -24); ctx.lineTo(20, -26); ctx.lineTo(17, -50); ctx.lineTo(-17, -48); ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.fillStyle = '#332e29';
  ctx.fillRect(-17, -90, 34, 14); ctx.strokeRect(-17, -90, 34, 14);
  if (dayState.lanternAlpha > 0.05) {
    ctx.fillStyle = `rgba(255,214,120,${(0.35 + Math.sin(time * 3) * 0.15) * dayState.lanternAlpha})`;
    ctx.fillRect(-13, -88, 26, 10);
  }
  ctx.fillStyle = '#332e29';
  ctx.beginPath(); ctx.moveTo(-14, -90); ctx.lineTo(2, -110); ctx.lineTo(16, -90); ctx.closePath();
  ctx.fill(); ctx.stroke();
  ctx.restore();
}

function drawMapSite(ctx, camX, camY) {
  ctx.save();
  ctx.translate(MAP_SITE_POS.x - camX, MAP_SITE_POS.y - camY);
  ctx.strokeStyle = COLORS.markerMap; ctx.lineWidth = 5.5; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-24, -15); ctx.lineTo(24, 15); ctx.moveTo(23, -16); ctx.lineTo(-23, 16); ctx.stroke();
  ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 2.4;
  ctx.fillStyle = COLORS.woodMid; ctx.fillRect(-30, -48, 8, 40); ctx.strokeRect(-30, -48, 8, 40);
  ctx.fillStyle = COLORS.parchment;
  ctx.beginPath(); ctx.roundRect(12, -22, 28, 18, 3); ctx.fill(); ctx.stroke();
  ctx.restore();
}

function drawTree(ctx, t, camX, camY, player, time) {
  const behind = player.y < t.y - 4 && player.y > t.y - 82 * t.scale && Math.abs(player.x - t.x) < 38 * t.scale;
  ctx.save();
  ctx.translate(t.x - camX, t.y - camY);
  ctx.globalAlpha = behind ? 0.5 : 1;
  ctx.fillStyle = 'rgba(20,18,14,0.28)';
  ctx.beginPath(); ctx.ellipse(2, 3, 21 * t.scale, 8 * t.scale, 0, 0, Math.PI * 2); ctx.fill();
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

export function drawWorld(ctx, camera, viewW, viewH, player, tapTarget, time, dayState) {
  const camX = Math.round(camera.x), camY = Math.round(camera.y);
  ctx.fillStyle = COLORS.oceanDeep;
  ctx.fillRect(0, 0, viewW, viewH);

  // Visible ocean & ground micro-details
  const details = getVisibleDetails(camX - 60, camY - 60, camX + viewW + 60, camY + viewH + 60);
  ctx.strokeStyle = COLORS.oceanMid; ctx.lineWidth = 2.2;
  for (const d of details) {
    if (d.kind !== 'wave') continue;
    const wx = d.x - camX + Math.sin(time * 1.1 + d.v * 6) * 8, wy = d.y - camY;
    ctx.beginPath(); ctx.moveTo(wx, wy); ctx.quadraticCurveTo(wx + 24, wy - 6, wx + 48, wy); ctx.stroke();
  }

  // Coastline shallow shelf, foam & animated foam ripple
  ctx.lineJoin = 'round';
  tracePolyCam(ctx, ISLAND_POLY, camX, camY);
  for (const [style, w] of [[COLORS.oceanShallow, 92], ['rgba(212,221,210,0.28)', 30], [COLORS.foam, 11]]) {
    ctx.strokeStyle = style; ctx.lineWidth = w; ctx.stroke();
  }

  // Island interior clipped to coastline
  ctx.save();
  tracePolyCam(ctx, ISLAND_POLY, camX, camY);
  ctx.fillStyle = COLORS.turf; ctx.fill();
  ctx.clip();
  ctx.strokeStyle = COLORS.sandWet; ctx.lineWidth = 44; ctx.stroke();

  for (const beach of BEACH_POLYS) {
    if (!overlapsView(beach, camX, camY, viewW, viewH, 40)) continue;
    tracePolyCam(ctx, beach, camX, camY);
    ctx.fillStyle = COLORS.sandDry; ctx.fill();
    ctx.strokeStyle = COLORS.sandWet; ctx.lineWidth = 12; ctx.stroke();
  }
  for (const forest of FOREST_POLYS) {
    if (!overlapsView(forest, camX, camY, viewW, viewH, 40)) continue;
    tracePolyCam(ctx, forest, camX, camY);
    ctx.fillStyle = COLORS.forestFloor; ctx.fill();
    hatchVisible(ctx, forest, camX, camY, viewW, viewH, 20, 0.65, COLORS.ink, 0.14);
  }
  ctx.strokeStyle = 'rgba(29,25,22,0.28)'; ctx.lineWidth = 1.5;
  for (const d of details) {
    if (d.kind === 'wave') continue;
    const dx = d.x - camX, dy = d.y - camY;
    ctx.beginPath();
    if (d.kind === 'shell') { ctx.arc(dx, dy, 2.5 + d.v * 2, 0, Math.PI * 1.4); }
    else { ctx.moveTo(dx, dy); ctx.lineTo(dx - 3, dy - 8); ctx.moveTo(dx + 3, dy); ctx.lineTo(dx + 6, dy - 7); }
    ctx.stroke();
  }
  ctx.restore();

  // Hand-drawn ink coastline + animated shore shimmer
  ctx.save();
  tracePolyCam(ctx, ISLAND_POLY, camX, camY);
  ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 3.2; ctx.stroke();
  ctx.strokeStyle = 'rgba(218,228,218,0.36)'; ctx.lineWidth = 2.2;
  ctx.setLineDash([14, 18]); ctx.lineDashOffset = -time * 16; ctx.stroke();
  ctx.restore();

  // Solid 2.5D cliff massifs
  drawCliff(ctx, WESTERN_CLIFF_POLY, camX, camY, viewW, viewH, 32);
  drawCliff(ctx, SPINE_NORTH_POLY, camX, camY, viewW, viewH, 36);
  drawCliff(ctx, SPINE_SOUTH_POLY, camX, camY, viewW, viewH, 36);

  if (tapTarget) {
    const r = 10 + Math.sin(time * 7) * 3;
    ctx.save(); ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 2; ctx.setLineDash([5, 4]);
    ctx.beginPath(); ctx.ellipse(tapTarget.x - camX, tapTarget.y - camY, r, r * 0.65, 0, 0, Math.PI * 2); ctx.stroke();
    ctx.restore();
  }

  // Y-sorted visible landmarks, trees, and player
  const items = [];
  const inView = (p, pad = 260) =>
    p.x >= camX - pad && p.x <= camX + viewW + pad && p.y >= camY - pad && p.y <= camY + viewH + pad;

  if (inView(SHORTCUT_GATE_POS, 500)) items.push({ y: SHORTCUT_GATE_POS.y + 44, draw: () => drawShortcutGate(ctx, camX, camY) });
  if (inView(SHIPWRECK_POS, 260)) items.push({ y: SHIPWRECK_POS.y + 22, draw: () => drawShipwreck(ctx, camX, camY) });
  if (inView(LIGHTHOUSE_POS, 260)) items.push({ y: LIGHTHOUSE_POS.y + 12, draw: () => drawLighthouse(ctx, camX, camY, dayState, time) });
  if (inView(MAP_SITE_POS, 160)) items.push({ y: MAP_SITE_POS.y + 8, draw: () => drawMapSite(ctx, camX, camY) });

  const trees = getVisibleTrees(camX - 120, camY - 140, camX + viewW + 120, camY + viewH + 140);
  for (const t of trees) items.push({ y: t.y, draw: () => drawTree(ctx, t, camX, camY, player, time) });
  items.push({ y: player.y, draw: () => drawPlayer(ctx, { ...player, x: player.x - camX, y: player.y - camY }, time) });
  items.sort((a, b) => a.y - b.y);
  for (const it of items) it.draw();

  // Day / Night atmospheric lighting pass
  if (dayState.warmTint > 0.005) {
    ctx.fillStyle = `rgba(198, 92, 42, ${dayState.warmTint.toFixed(3)})`;
    ctx.fillRect(0, 0, viewW, viewH);
  }
  if (dayState.darkness > 0.005) {
    const px = player.x - camX, py = player.y - camY - 18;
    const rad = Math.max(260, Math.min(viewW, viewH) * 0.44);
    const nightGrad = ctx.createRadialGradient(px, py, 28, px, py, rad);
    nightGrad.addColorStop(0, `rgba(255, 224, 162, ${(0.12 * dayState.lanternAlpha).toFixed(3)})`);
    nightGrad.addColorStop(0.38, `rgba(14, 22, 40, ${(dayState.darkness * 0.24).toFixed(3)})`);
    nightGrad.addColorStop(1, `rgba(10, 16, 30, ${dayState.darkness.toFixed(3)})`);
    ctx.fillStyle = nightGrad;
    ctx.fillRect(0, 0, viewW, viewH);
  }
}
