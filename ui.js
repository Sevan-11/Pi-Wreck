import {
  WORLD_WIDTH, WORLD_HEIGHT, SHIPWRECK_POS, LIGHTHOUSE_POS, MAP_SITE_POS,
  SHORTCUT_GATE_POS, DAY_PHASES, JOYSTICK_MAX_RADIUS, JOYSTICK_DEADZONE,
  TAP_DRAG_THRESHOLD, COLORS,
} from './constants.js';
import {
  ISLAND_POLY, BEACH_POLYS, FOREST_POLYS, WESTERN_CLIFF_POLY,
  SPINE_NORTH_POLY, SPINE_SOUTH_POLY, SHORTCUT_GATE_POLY,
} from './map.js';

function buildMinimapCache(size = 240) {
  const c = document.createElement('canvas');
  c.width = size; c.height = size;
  const ctx = c.getContext('2d');
  const m = 7, inner = size - m * 2, s = inner / WORLD_WIDTH;
  const trace = (pts) => {
    ctx.beginPath();
    ctx.moveTo(m + pts[0].x * s, m + pts[0].y * s);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(m + pts[i].x * s, m + pts[i].y * s);
    ctx.closePath();
  };

  ctx.fillStyle = COLORS.parchment; ctx.fillRect(0, 0, size, size);
  ctx.save();
  ctx.beginPath(); ctx.rect(m, m, inner, inner); ctx.clip();
  ctx.fillStyle = COLORS.oceanMid; ctx.fillRect(m, m, inner, inner);

  trace(ISLAND_POLY); ctx.fillStyle = COLORS.turf; ctx.fill();
  ctx.save(); ctx.clip();
  for (const b of BEACH_POLYS) { trace(b); ctx.fillStyle = COLORS.sandDry; ctx.fill(); }
  for (const f of FOREST_POLYS) { trace(f); ctx.fillStyle = COLORS.pineMid; ctx.fill(); }
  ctx.restore();

  for (const cl of [WESTERN_CLIFF_POLY, SPINE_NORTH_POLY, SPINE_SOUTH_POLY]) {
    trace(cl); ctx.fillStyle = COLORS.cliffBase; ctx.fill();
    ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 1; ctx.stroke();
  }
  trace(SHORTCUT_GATE_POLY); ctx.fillStyle = COLORS.markerGate; ctx.fill();
  trace(ISLAND_POLY); ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 1.8; ctx.stroke();

  ctx.font = 'bold 11px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  for (const [pos, color, label] of [
    [SHIPWRECK_POS, COLORS.markerShip, 'S'], [LIGHTHOUSE_POS, COLORS.markerLighthouse, 'L'],
    [MAP_SITE_POS, COLORS.markerMap, 'X'], [SHORTCUT_GATE_POS, COLORS.parchment, 'G'],
  ]) {
    const mx = m + pos.x * s, my = m + pos.y * s;
    ctx.fillStyle = color; ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 1.4;
    ctx.beginPath(); ctx.arc(mx, my, 6.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = label === 'G' ? COLORS.ink : '#fff8e7';
    ctx.fillText(label, mx, my + 0.5);
  }
  ctx.restore();
  ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 3; ctx.strokeRect(1.5, 1.5, size - 3, size - 3);
  return { canvas: c, margin: m, inner, size };
}

function drawDayClock(ctx, dayState) {
  const cx = 50, cy = 50, r = 32;
  const { dawnEnd, dayEnd, duskEnd } = DAY_PHASES;
  const startAng = -Math.PI * 0.5;
  const wedge = (f0, f1, fill) => {
    ctx.beginPath(); ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, r, startAng + f0 * Math.PI * 2, startAng + f1 * Math.PI * 2);
    ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
  };

  ctx.save();
  ctx.fillStyle = 'rgba(20,16,12,0.4)';
  ctx.beginPath(); ctx.arc(cx + 2, cy + 3, r + 4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = COLORS.parchment; ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.arc(cx, cy, r + 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

  wedge(0, dawnEnd, '#dfa166');
  wedge(dawnEnd, dayEnd, COLORS.clockDay);
  wedge(dayEnd, duskEnd, COLORS.clockDusk);
  wedge(duskEnd, 1, COLORS.clockNight);

  ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();

  // Rotating clock hand
  const handAng = startAng + dayState.progress * Math.PI * 2;
  ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 2.6; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(cx, cy);
  ctx.lineTo(cx + Math.cos(handAng) * (r - 4), cy + Math.sin(handAng) * (r - 4));
  ctx.stroke();

  // Center parchment badge
  ctx.fillStyle = COLORS.parchment; ctx.lineWidth = 1.8;
  ctx.beginPath(); ctx.arc(cx, cy, 17, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = COLORS.ink; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = 'bold 9px Georgia, serif'; ctx.fillText(`DAY ${dayState.dayNumber}`, cx, cy - 4);
  ctx.font = '8px Georgia, serif'; ctx.fillText(dayState.label, cx, cy + 6);
  ctx.restore();
}

export function createUI(canvas, toggleBtn, screenToWorld) {
  const keys = new Set();
  const input = { moveX: 0, moveY: 0, tapTarget: null };
  let minimapOpen = true;
  const minimapCache = buildMinimapCache(240);
  const stick = { id: null, mode: null, ox: 0, oy: 0, cx: 0, cy: 0, vx: 0, vy: 0 };

  const restAnchor = (w, h) => ({ x: Math.min(86, w * 0.18), y: h - Math.min(88, h * 0.16) });
  const pointerPos = (e) => {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top, w: r.width, h: r.height };
  };

  function syncInput() {
    const kx = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
    const ky = (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0);
    if (kx || ky) {
      const len = Math.hypot(kx, ky);
      input.moveX = kx / len; input.moveY = ky / len;
    } else {
      input.moveX = stick.vx; input.moveY = stick.vy;
    }
  }

  function updateStick(x, y) {
    const dx = x - stick.ox, dy = y - stick.oy, dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, JOYSTICK_MAX_RADIUS);
    stick.cx = stick.ox + (dist > 0 ? (dx / dist) * clamped : 0);
    stick.cy = stick.oy + (dist > 0 ? (dy / dist) * clamped : 0);
    if (dist < JOYSTICK_DEADZONE) { stick.vx = stick.vy = 0; }
    else {
      const mag = (clamped - JOYSTICK_DEADZONE) / (JOYSTICK_MAX_RADIUS - JOYSTICK_DEADZONE);
      stick.vx = (dx / dist) * mag; stick.vy = (dy / dist) * mag;
    }
    syncInput();
  }

  const toggleMinimap = () => {
    minimapOpen = !minimapOpen;
    toggleBtn.setAttribute('aria-pressed', String(minimapOpen));
  };
  toggleBtn.addEventListener('click', (e) => { e.stopPropagation(); toggleMinimap(); });
  toggleBtn.addEventListener('pointerdown', (e) => e.stopPropagation());

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (e.code === 'KeyM' && !e.repeat) toggleMinimap();
    keys.add(e.code); syncInput();
  });
  window.addEventListener('keyup', (e) => { keys.delete(e.code); syncInput(); });
  window.addEventListener('blur', () => { keys.clear(); stick.id = null; stick.vx = stick.vy = 0; syncInput(); });

  canvas.addEventListener('pointerdown', (e) => {
    if (stick.id !== null) return;
    canvas.setPointerCapture(e.pointerId);
    const { x, y, w, h } = pointerPos(e);
    const rest = restAnchor(w, h);
    const inZone = Math.hypot(x - rest.x, y - rest.y) <= JOYSTICK_MAX_RADIUS * 1.75;
    stick.id = e.pointerId; stick.ox = inZone ? rest.x : x; stick.oy = inZone ? rest.y : y;
    stick.cx = x; stick.cy = y; stick.mode = inZone ? 'stick' : 'tap';
    if (inZone) updateStick(x, y);
  });

  canvas.addEventListener('pointermove', (e) => {
    if (e.pointerId !== stick.id) return;
    const { x, y } = pointerPos(e);
    if (stick.mode === 'tap' && Math.hypot(x - stick.ox, y - stick.oy) > TAP_DRAG_THRESHOLD) stick.mode = 'stick';
    if (stick.mode === 'stick') updateStick(x, y);
  });

  const releasePointer = (e) => {
    if (e.pointerId !== stick.id) return;
    const { x, y } = pointerPos(e);
    if (stick.mode === 'tap') input.tapTarget = screenToWorld(x, y);
    stick.id = stick.mode = null; stick.vx = stick.vy = 0; syncInput();
  };
  canvas.addEventListener('pointerup', releasePointer);
  canvas.addEventListener('pointercancel', releasePointer);

  function draw(ctx, viewW, viewH, player, time, dayState) {
    const grad = ctx.createRadialGradient(
      viewW * 0.5, viewH * 0.5, Math.min(viewW, viewH) * 0.34,
      viewW * 0.5, viewH * 0.5, Math.max(viewW, viewH) * 0.72
    );
    grad.addColorStop(0, 'rgba(0,0,0,0)'); grad.addColorStop(1, 'rgba(18,15,11,0.34)');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, viewW, viewH);

    // Bottom-left virtual thumbstick
    const active = stick.id !== null && stick.mode === 'stick';
    const rest = restAnchor(viewW, viewH);
    const cx = active ? stick.ox : rest.x, cy = active ? stick.oy : rest.y;
    const kx = active ? stick.cx : rest.x, ky = active ? stick.cy : rest.y;
    ctx.save();
    ctx.globalAlpha = active ? 0.88 : 0.42;
    ctx.fillStyle = 'rgba(231,217,182,0.28)'; ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(cx, cy, JOYSTICK_MAX_RADIUS, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = COLORS.parchment;
    ctx.beginPath(); ctx.arc(kx, ky, 21, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();

    drawDayClock(ctx, dayState);

    if (minimapOpen) {
      const mapSize = Math.min(200, Math.max(145, Math.round(viewW * 0.34)));
      const x0 = viewW - mapSize - 12, y0 = 48;
      ctx.fillStyle = 'rgba(20,16,12,0.38)'; ctx.fillRect(x0 + 4, y0 + 5, mapSize, mapSize);
      ctx.drawImage(minimapCache.canvas, x0, y0, mapSize, mapSize);
      const scale = mapSize / minimapCache.size;
      const px = x0 + (minimapCache.margin + (player.x / WORLD_WIDTH) * minimapCache.inner) * scale;
      const py = y0 + (minimapCache.margin + (player.y / WORLD_HEIGHT) * minimapCache.inner) * scale;
      ctx.fillStyle = COLORS.markerPlayer; ctx.strokeStyle = '#fff8e7'; ctx.lineWidth = 1.6;
      ctx.beginPath(); ctx.arc(px, py, 3.6 + Math.sin(time * 6) * 0.7, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
  }

  return { input, draw };
}
