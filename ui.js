import {
  WORLD_WIDTH, WORLD_HEIGHT, SHIPWRECK_POS, LIGHTHOUSE_POS, MAP_SITE_POS,
  SHORTCUT_GATE_POS, JOYSTICK_MAX_RADIUS, JOYSTICK_DEADZONE, TAP_DRAG_THRESHOLD, COLORS,
} from './constants.js';
import {
  ISLAND_POLY, INNER_BEACH_POLY, EAST_BEACH_POLY, FOREST_NORTH_POLY,
  FOREST_SOUTH_POLY, WESTERN_CLIFF_POLY, SPINE_NORTH_POLY, SPINE_SOUTH_POLY, SHORTCUT_GATE_POLY,
} from './map.js';

export function createUI(canvas, toggleBtn, screenToWorld) {
  const keys = new Set();
  const input = { moveX: 0, moveY: 0, tapTarget: null };
  let minimapOpen = true;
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
      input.moveX = kx / len;
      input.moveY = ky / len;
    } else {
      input.moveX = stick.vx;
      input.moveY = stick.vy;
    }
  }

  function updateStick(x, y) {
    const dx = x - stick.ox, dy = y - stick.oy, dist = Math.hypot(dx, dy);
    const clamped = Math.min(dist, JOYSTICK_MAX_RADIUS);
    stick.cx = stick.ox + (dist > 0 ? (dx / dist) * clamped : 0);
    stick.cy = stick.oy + (dist > 0 ? (dy / dist) * clamped : 0);
    if (dist < JOYSTICK_DEADZONE) {
      stick.vx = stick.vy = 0;
    } else {
      const mag = (clamped - JOYSTICK_DEADZONE) / (JOYSTICK_MAX_RADIUS - JOYSTICK_DEADZONE);
      stick.vx = (dx / dist) * mag;
      stick.vy = (dy / dist) * mag;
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
    stick.id = e.pointerId;
    stick.ox = inZone ? rest.x : x;
    stick.oy = inZone ? rest.y : y;
    stick.cx = x; stick.cy = y;
    stick.mode = inZone ? 'stick' : 'tap';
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
    stick.id = stick.mode = null; stick.vx = stick.vy = 0;
    syncInput();
  };
  canvas.addEventListener('pointerup', releasePointer);
  canvas.addEventListener('pointercancel', releasePointer);

  function drawMinimap(ctx, viewW, player, time) {
    const mapW = Math.min(220, Math.max(150, viewW * 0.34));
    const mapH = Math.round(mapW * (WORLD_HEIGHT / WORLD_WIDTH));
    const x0 = viewW - mapW - 12, y0 = 48, sx = mapW / WORLD_WIDTH, sy = mapH / WORLD_HEIGHT;
    const trace = (pts) => {
      ctx.beginPath();
      ctx.moveTo(x0 + pts[0].x * sx, y0 + pts[0].y * sy);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(x0 + pts[i].x * sx, y0 + pts[i].y * sy);
      ctx.closePath();
    };

    ctx.save();
    ctx.fillStyle = 'rgba(20,16,12,0.38)'; ctx.fillRect(x0 + 4, y0 + 5, mapW, mapH);
    ctx.fillStyle = COLORS.parchment; ctx.fillRect(x0, y0, mapW, mapH);

    ctx.save();
    ctx.beginPath(); ctx.rect(x0 + 6, y0 + 6, mapW - 12, mapH - 12); ctx.clip();
    ctx.fillStyle = COLORS.oceanMid; ctx.fillRect(x0 + 6, y0 + 6, mapW - 12, mapH - 12);

    const layers = [
      [ISLAND_POLY, COLORS.turf], [INNER_BEACH_POLY, COLORS.sandDry], [EAST_BEACH_POLY, COLORS.sandDry],
      [FOREST_NORTH_POLY, COLORS.pineMid], [FOREST_SOUTH_POLY, COLORS.pineMid],
      [WESTERN_CLIFF_POLY, COLORS.cliffBase], [SPINE_NORTH_POLY, COLORS.cliffBase],
      [SPINE_SOUTH_POLY, COLORS.cliffBase], [SHORTCUT_GATE_POLY, COLORS.markerGate],
    ];
    for (const [poly, fill] of layers) { trace(poly); ctx.fillStyle = fill; ctx.fill(); }
    trace(ISLAND_POLY); ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 1.6; ctx.stroke();

    ctx.font = 'bold 9px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const [pos, color, label] of [
      [SHIPWRECK_POS, COLORS.markerShip, 'S'], [LIGHTHOUSE_POS, COLORS.markerLighthouse, 'L'],
      [MAP_SITE_POS, COLORS.markerMap, 'X'], [SHORTCUT_GATE_POS, COLORS.parchment, 'G'],
    ]) {
      const mx = x0 + pos.x * sx, my = y0 + pos.y * sy;
      ctx.fillStyle = color; ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.arc(mx, my, 5.2, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.fillStyle = label === 'G' ? COLORS.ink : '#fff8e7';
      ctx.fillText(label, mx, my + 0.5);
    }

    ctx.fillStyle = COLORS.markerPlayer; ctx.strokeStyle = '#fff8e7'; ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(x0 + player.x * sx, y0 + player.y * sy, 3.6 + Math.sin(time * 6) * 0.7, 0, Math.PI * 2);
    ctx.fill(); ctx.stroke();
    ctx.restore();

    ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 2.4; ctx.strokeRect(x0, y0, mapW, mapH);
    ctx.restore();
  }

  function draw(ctx, viewW, viewH, player, time) {
    const grad = ctx.createRadialGradient(
      viewW * 0.5, viewH * 0.5, Math.min(viewW, viewH) * 0.34,
      viewW * 0.5, viewH * 0.5, Math.max(viewW, viewH) * 0.72
    );
    grad.addColorStop(0, 'rgba(0,0,0,0)'); grad.addColorStop(1, 'rgba(18,15,11,0.34)');
    ctx.fillStyle = grad; ctx.fillRect(0, 0, viewW, viewH);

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

    if (minimapOpen) drawMinimap(ctx, viewW, player, time);
  }

  return { input, draw };
}
