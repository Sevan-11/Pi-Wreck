import {
  WORLD_WIDTH, WORLD_HEIGHT, SHIPWRECK_POS, LIGHTHOUSE_POS, MAP_SITE_POS,
  SHORTCUT_GATE_POS, DAY_PHASES, JOYSTICK_MAX_RADIUS, JOYSTICK_DEADZONE,
  TAP_DRAG_THRESHOLD, HARVEST_COOLDOWN, COLORS, ITEMS, RECIPES,
} from './constants.js';
import {
  ISLAND_POLY, BEACH_POLYS, FOREST_POLYS, WESTERN_CLIFF_POLY,
  SPINE_NORTH_POLY, SPINE_SOUTH_POLY, SHORTCUT_GATE_POLY,
} from './map.js';
import { canCraft, getEquippedId } from './player.js';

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
  const cx = 48, cy = 48, r = 30;
  const { dawnEnd, dayEnd, duskEnd } = DAY_PHASES;
  const startAng = -Math.PI * 0.5;
  const wedge = (f0, f1, fill) => {
    ctx.beginPath(); ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, r, startAng + f0 * Math.PI * 2, startAng + f1 * Math.PI * 2);
    ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
  };
  ctx.save();
  ctx.fillStyle = 'rgba(20,16,12,0.4)'; ctx.beginPath(); ctx.arc(cx + 2, cy + 3, r + 4, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = COLORS.parchment; ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.arc(cx, cy, r + 4, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  wedge(0, dawnEnd, '#dfa166'); wedge(dawnEnd, dayEnd, COLORS.clockDay);
  wedge(dayEnd, duskEnd, COLORS.clockDusk); wedge(duskEnd, 1, COLORS.clockNight);
  ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
  const handAng = startAng + dayState.progress * Math.PI * 2;
  ctx.lineWidth = 2.4; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(handAng) * (r - 4), cy + Math.sin(handAng) * (r - 4)); ctx.stroke();
  ctx.fillStyle = COLORS.parchment; ctx.lineWidth = 1.7;
  ctx.beginPath(); ctx.arc(cx, cy, 16, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = COLORS.ink; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = 'bold 9px Georgia, serif'; ctx.fillText(`DAY ${dayState.dayNumber}`, cx, cy - 4);
  ctx.font = '8px Georgia, serif'; ctx.fillText(dayState.label, cx, cy + 6);
  ctx.restore();
}

function drawSurvivalMeters(ctx, player, time) {
  const x0 = 92, y0 = 14, barW = 86, barH = 11, gap = 16;
  const rows = [
    ['HP', player.stats.health, COLORS.statHealth],
    ['HNG', player.stats.hunger, COLORS.statHunger],
    ['STM', player.stats.stamina, COLORS.statStamina],
    ['SAN', player.stats.sanity, player.deepCallActive ? COLORS.deepCall : COLORS.statSanity],
  ];
  ctx.save();
  ctx.fillStyle = 'rgba(231,217,182,0.92)'; ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 2;
  ctx.fillRect(x0 - 6, y0 - 4, barW + 46, rows.length * gap + 6);
  ctx.strokeRect(x0 - 6, y0 - 4, barW + 46, rows.length * gap + 6);
  ctx.font = 'bold 9px Georgia, serif'; ctx.textBaseline = 'middle';
  rows.forEach(([lbl, val, fill], i) => {
    const y = y0 + i * gap;
    ctx.fillStyle = COLORS.ink; ctx.textAlign = 'left'; ctx.fillText(lbl, x0, y + barH * 0.5);
    ctx.fillStyle = '#332c24'; ctx.fillRect(x0 + 28, y, barW, barH);
    ctx.fillStyle = fill; ctx.fillRect(x0 + 29, y + 1, Math.max(0, (barW - 2) * (val / 100)), barH - 2);
    ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 1.2; ctx.strokeRect(x0 + 28, y, barW, barH);
  });
  if (player.deepCallActive || player.nearCampfire) {
    const badgeY = y0 + rows.length * gap + 8;
    const isDeep = player.deepCallActive;
    ctx.globalAlpha = isDeep ? 0.78 + Math.sin(time * 7) * 0.2 : 0.92;
    ctx.fillStyle = isDeep ? COLORS.deepCall : '#c96f2d';
    ctx.fillRect(x0 - 6, badgeY, barW + 46, 16);
    ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 1.6; ctx.strokeRect(x0 - 6, badgeY, barW + 46, 16);
    ctx.fillStyle = '#fff8e7'; ctx.textAlign = 'center'; ctx.font = 'bold 9px Georgia, serif';
    ctx.fillText(isDeep ? 'THE DEEP CALL' : 'WARMTH +SAN', x0 + barW * 0.5 + 17, badgeY + 8);
  }
  ctx.restore();
}

export function createUI(canvas, toggleBtn, screenToWorld, actions = {}) {
  const keys = new Set();
  const input = { moveX: 0, moveY: 0, tapTarget: null };
  let minimapOpen = true, craftOpen = false;
  let hudHits = [];
  const minimapCache = buildMinimapCache(240);
  const stick = { id: null, mode: null, ox: 0, oy: 0, cx: 0, cy: 0, vx: 0, vy: 0 };

  const restAnchor = (w, h) => ({ x: Math.min(82, w * 0.16), y: h - Math.min(118, h * 0.18) });
  const pointerPos = (e) => {
    const r = canvas.getBoundingClientRect();
    return { x: e.clientX - r.left, y: e.clientY - r.top, w: r.width, h: r.height };
  };

  function syncInput() {
    const kx = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0);
    const ky = (keys.has('KeyS') || keys.has('ArrowDown') ? 1 : 0) - (keys.has('KeyW') || keys.has('ArrowUp') ? 1 : 0);
    if (kx || ky) {
      const len = Math.hypot(kx, ky); input.moveX = kx / len; input.moveY = ky / len;
    } else { input.moveX = stick.vx; input.moveY = stick.vy; }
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

  const toggleMinimap = () => { minimapOpen = !minimapOpen; toggleBtn.setAttribute('aria-pressed', String(minimapOpen)); };
  toggleBtn.addEventListener('click', (e) => { e.stopPropagation(); toggleMinimap(); });
  toggleBtn.addEventListener('pointerdown', (e) => e.stopPropagation());

  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (!e.repeat) {
      if (e.code === 'KeyM') toggleMinimap();
      if (e.code === 'KeyC') craftOpen = !craftOpen;
      if (e.code === 'KeyE' || e.code === 'Space') actions.onInteract?.();
      if (e.code.startsWith('Digit')) {
        const idx = Number(e.code.slice(5)) - 1;
        if (idx >= 0 && idx < 6) actions.onSelectSlot?.(idx);
      }
    }
    keys.add(e.code); syncInput();
  });
  window.addEventListener('keyup', (e) => { keys.delete(e.code); syncInput(); });
  window.addEventListener('blur', () => { keys.clear(); stick.id = null; stick.vx = stick.vy = 0; syncInput(); });

  canvas.addEventListener('pointerdown', (e) => {
    const { x, y, w, h } = pointerPos(e);
    for (let i = hudHits.length - 1; i >= 0; i--) {
      const b = hudHits[i];
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) { b.fn(); return; }
    }
    if (stick.id !== null) return;
    canvas.setPointerCapture(e.pointerId);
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

  function drawHotbarAndCraft(ctx, viewW, viewH, player) {
    const slot = Math.min(48, Math.max(38, Math.floor((viewW - 96) / 7)));
    const gap = 5, count = player.hotbar.length;
    const totalW = count * (slot + gap) + slot + 6;
    const x0 = Math.round((viewW - totalW) * 0.5);
    const y0 = viewH - slot - 12;

    ctx.save();
    // Hotbar slots
    player.hotbar.forEach((id, i) => {
      const sx = x0 + i * (slot + gap), spec = ITEMS[id], qty = player.inventory[id] || 0;
      const sel = player.selectedSlot === i;
      ctx.fillStyle = sel ? '#f4e6c2' : 'rgba(222,206,168,0.92)';
      ctx.strokeStyle = sel ? COLORS.markerPlayer : COLORS.ink;
      ctx.lineWidth = sel ? 2.6 : 1.8;
      ctx.fillRect(sx, y0, slot, slot); ctx.strokeRect(sx, y0, slot, slot);

      ctx.fillStyle = qty > 0 ? spec.color : 'rgba(90,82,70,0.35)';
      ctx.beginPath(); ctx.arc(sx + slot * 0.5, y0 + slot * 0.42, slot * 0.22, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = COLORS.ink; ctx.font = 'bold 9px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(spec.short, sx + slot * 0.5, y0 + slot * 0.74);
      if (qty > 0) {
        ctx.textAlign = 'right'; ctx.font = 'bold 10px Georgia, serif';
        ctx.fillText(String(qty), sx + slot - 3, y0 + 9);
      }
      if (spec.maxDurability && qty > 0) {
        const pct = Math.max(0, player.durability[id] / spec.maxDurability);
        ctx.fillStyle = COLORS.ink; ctx.fillRect(sx + 3, y0 + slot - 6, slot - 6, 4);
        ctx.fillStyle = pct > 0.35 ? COLORS.statStamina : COLORS.statHealth;
        ctx.fillRect(sx + 4, y0 + slot - 5, (slot - 8) * pct, 2);
      }
      hudHits.push({ x: sx, y: y0, w: slot, h: slot, fn: () => actions.onSelectSlot?.(i) });
    });

    // Craft drawer toggle button
    const cx = x0 + count * (slot + gap) + 4;
    ctx.fillStyle = craftOpen ? '#d6b778' : COLORS.parchment;
    ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 2.2;
    ctx.fillRect(cx, y0, slot + 2, slot); ctx.strokeRect(cx, y0, slot + 2, slot);
    ctx.fillStyle = COLORS.ink; ctx.font = 'bold 10px Georgia, serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('CRAFT', cx + (slot + 2) * 0.5, y0 + slot * 0.5);
    hudHits.push({ x: cx, y: y0, w: slot + 2, h: slot, fn: () => { craftOpen = !craftOpen; } });

    // Collapsible Quick-Craft Drawer with missing-material indicators
    if (craftOpen) {
      const panelW = Math.min(310, viewW - 24), rowH = 32, headerH = 26;
      const panelH = headerH + RECIPES.length * rowH + 10;
      const px = Math.round((viewW - panelW) * 0.5), py = y0 - panelH - 8;
      ctx.fillStyle = 'rgba(231,217,182,0.96)'; ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 2.4;
      ctx.fillRect(px, py, panelW, panelH); ctx.strokeRect(px, py, panelW, panelH);
      hudHits.push({ x: px, y: py, w: panelW, h: panelH, fn: () => {} });

      // Compact raw resource pouch strip
      ctx.fillStyle = COLORS.ink; ctx.font = 'bold 9px Georgia, serif'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      const mats = ['driftwood', 'hardwood', 'vines', 'flint', 'tar', 'iron'];
      ctx.fillText(mats.map((m) => `${ITEMS[m].short}:${player.inventory[m] || 0}`).join('  '), px + 8, py + 13);

      RECIPES.forEach((rec, idx) => {
        const ry = py + headerH + idx * rowH, ok = canCraft(player, rec);
        ctx.fillStyle = ok ? '#f3e5c0' : '#d5c7a3';
        ctx.fillRect(px + 6, ry, panelW - 12, rowH - 4);
        ctx.strokeStyle = ok ? COLORS.ink : 'rgba(29,25,22,0.45)'; ctx.lineWidth = 1.4;
        ctx.strokeRect(px + 6, ry, panelW - 12, rowH - 4);

        ctx.fillStyle = COLORS.ink; ctx.font = 'bold 11px Georgia, serif'; ctx.textAlign = 'left';
        ctx.fillText(ITEMS[rec.id].name, px + 12, ry + 13);

        let mx = px + 84;
        ctx.font = 'bold 9.5px Georgia, serif';
        for (const [mat, need] of Object.entries(rec.cost)) {
          const have = player.inventory[mat] || 0;
          const label = `${ITEMS[mat].short} ${have}/${need}`;
          ctx.fillStyle = have >= need ? '#2e592d' : '#a32924';
          ctx.fillText(label, mx, ry + 13);
          mx += ctx.measureText(label).width + 8;
        }
        ctx.fillStyle = ok ? '#2e592d' : '#7a6c57'; ctx.textAlign = 'right';
        ctx.fillText(ok ? 'MAKE' : 'NEED', px + panelW - 12, ry + 13);
        hudHits.push({ x: px + 6, y: ry, w: panelW - 12, h: rowH - 4, fn: () => { if (ok) actions.onCraft?.(rec.id); } });
      });
    }
    ctx.restore();
  }

  function drawInteractBtn(ctx, viewW, viewH, player, nearestNode) {
    const r = 34, bx = viewW - 54, by = viewH - Math.min(118, viewH * 0.18);
    const eq = getEquippedId(player), hasEq = eq && (player.inventory[eq] || 0) > 0;
    const canUse = !nearestNode && hasEq && (eq === 'berries' || eq === 'campfire');
    const active = Boolean(nearestNode || canUse);
    const label = nearestNode ? 'GATHER' : canUse ? (eq === 'berries' ? 'EAT' : 'PLACE') : 'ACTION';
    const sub = nearestNode ? nearestNode.spec.label : canUse ? ITEMS[eq].short : '';

    ctx.save();
    ctx.globalAlpha = active ? 0.95 : 0.45;
    ctx.fillStyle = active ? COLORS.parchment : '#bfb08d';
    ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 2.6;
    ctx.beginPath(); ctx.arc(bx, by, r, 0, Math.PI * 2); ctx.fill(); ctx.stroke();

    if (player.harvestCooldown > 0) {
      const frac = player.harvestCooldown / HARVEST_COOLDOWN;
      ctx.fillStyle = 'rgba(29,25,22,0.35)';
      ctx.beginPath(); ctx.moveTo(bx, by);
      ctx.arc(bx, by, r - 2, -Math.PI * 0.5, -Math.PI * 0.5 + frac * Math.PI * 2); ctx.closePath(); ctx.fill();
    }
    ctx.fillStyle = COLORS.ink; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.font = 'bold 10px Georgia, serif'; ctx.fillText(label, bx, sub ? by - 5 : by);
    if (sub) { ctx.font = '8.5px Georgia, serif'; ctx.fillText(sub.slice(0, 11), bx, by + 8); }
    ctx.restore();
    hudHits.push({ x: bx - r, y: by - r, w: r * 2, h: r * 2, fn: () => actions.onInteract?.() });
  }

  function draw(ctx, viewW, viewH, player, time, dayState, nearestNode) {
    hudHits = [];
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
    ctx.save(); ctx.globalAlpha = active ? 0.88 : 0.42;
    ctx.fillStyle = 'rgba(231,217,182,0.28)'; ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(cx, cy, JOYSTICK_MAX_RADIUS, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = COLORS.parchment;
    ctx.beginPath(); ctx.arc(kx, ky, 21, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    ctx.restore();

    drawDayClock(ctx, dayState);
    drawSurvivalMeters(ctx, player, time);
    drawInteractBtn(ctx, viewW, viewH, player, nearestNode);
    drawHotbarAndCraft(ctx, viewW, viewH, player);

    if (minimapOpen) {
      const mapSize = Math.min(185, Math.max(135, Math.round(viewW * 0.32)));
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
