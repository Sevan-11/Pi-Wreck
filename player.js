import {
  PLAYER_SPAWN, PLAYER_SPEED, PLAYER_RADIUS, TAP_STOP_RADIUS,
  COLORS, ITEMS, HOTBAR_SLOTS, RECIPES, SURVIVAL_CONFIG,
} from './constants.js';
import { resolveCollision } from './map.js';

const clampStat = (v) => Math.max(0, Math.min(SURVIVAL_CONFIG.max, v));

export function createPlayer() {
  const start = resolveCollision(PLAYER_SPAWN.x, PLAYER_SPAWN.y, PLAYER_RADIUS);
  const inventory = {};
  for (const id of Object.keys(ITEMS)) inventory[id] = 0;
  return {
    x: start.x,
    y: start.y,
    vx: 0,
    vy: 0,
    radius: PLAYER_RADIUS,
    facing: 1,
    bobPhase: 0,
    moving: false,
    stuckTimer: 0,
    inventory,
    durability: { axe: 0, pickaxe: 0, torch: 0 },
    hotbar: [...HOTBAR_SLOTS],
    selectedSlot: 0,
    stats: { health: 100, hunger: 100, stamina: 100, sanity: 100 },
    harvestCooldown: 0,
    swingAnim: 0,
    deepCallActive: false,
    nearCampfire: false,
    torchLit: false,
  };
}

export function getEquippedId(player) {
  return player.hotbar[player.selectedSlot] || null;
}

export function hasTorchLight(player) {
  return getEquippedId(player) === 'torch' && player.inventory.torch > 0 && player.durability.torch > 0;
}

export function addItem(player, id, qty = 1) {
  if (!(id in player.inventory)) return;
  player.inventory[id] += qty;
  const spec = ITEMS[id];
  if (spec?.maxDurability && player.durability[id] <= 0 && player.inventory[id] > 0) {
    player.durability[id] = spec.maxDurability;
  }
}

export function consumeDurability(player, toolId, amount = 1) {
  const spec = ITEMS[toolId];
  if (!spec?.maxDurability || player.inventory[toolId] <= 0) return false;
  player.durability[toolId] = Math.max(0, player.durability[toolId] - amount);
  if (player.durability[toolId] <= 0) {
    player.inventory[toolId] = Math.max(0, player.inventory[toolId] - 1);
    if (player.inventory[toolId] > 0) player.durability[toolId] = spec.maxDurability;
  }
  return true;
}

export function canCraft(player, recipe) {
  for (const [mat, need] of Object.entries(recipe.cost)) {
    if ((player.inventory[mat] || 0) < need) return false;
  }
  return true;
}

export function craftItem(player, recipeId) {
  const recipe = RECIPES.find((r) => r.id === recipeId);
  if (!recipe || !canCraft(player, recipe)) return false;
  for (const [mat, need] of Object.entries(recipe.cost)) player.inventory[mat] -= need;
  addItem(player, recipe.id, 1);
  const slotIdx = player.hotbar.indexOf(recipe.id);
  if (slotIdx >= 0) player.selectedSlot = slotIdx;
  return true;
}

export function useSelectedItem(player, onPlaceCampfire) {
  const id = getEquippedId(player);
  if (!id || (player.inventory[id] || 0) <= 0) return null;
  if (id === 'berries') {
    player.inventory.berries -= 1;
    player.stats.hunger = clampStat(player.stats.hunger + SURVIVAL_CONFIG.berryHunger);
    player.stats.health = clampStat(player.stats.health + SURVIVAL_CONFIG.berryHealth);
    return '+18 Hunger';
  }
  if (id === 'campfire' && onPlaceCampfire) {
    const px = player.x + player.facing * 54;
    const py = player.y + 12;
    if (!onPlaceCampfire(px, py)) return 'Blocked';
    player.inventory.campfire -= 1;
    return 'Campfire Lit';
  }
  return null;
}

export function updateSurvival(player, dt, dayState, nearWater, nearCampfire) {
  const s = player.stats;
  const cfg = SURVIVAL_CONFIG;
  const isNight = dayState.phase === 'night' || dayState.darkness > 0.35;

  player.torchLit = hasTorchLight(player);
  if (player.torchLit) consumeDurability(player, 'torch', dt);
  player.nearCampfire = nearCampfire;

  // Hunger & starvation
  s.hunger = clampStat(s.hunger - cfg.hungerDrain * dt);
  if (s.hunger <= 0) s.health = clampStat(s.health - cfg.starveHealthDrain * dt);

  // Stamina regen
  const stamGain = player.moving ? cfg.staminaRegenMove : cfg.staminaRegenIdle;
  s.stamina = clampStat(s.stamina + stamGain * dt);

  // Sanity, warmth & "The Deep Call" waterline night drain
  const hasLight = player.torchLit || nearCampfire;
  player.deepCallActive = isNight && nearWater && !hasLight;
  if (nearCampfire) {
    s.sanity = clampStat(s.sanity + cfg.campfireSanityGain * dt);
    if (s.hunger > 0) s.health = clampStat(s.health + cfg.campfireHealthGain * dt);
  } else if (player.deepCallActive) {
    s.sanity = clampStat(s.sanity - cfg.deepCallSanityDrain * dt);
  } else if (isNight && !hasLight) {
    s.sanity = clampStat(s.sanity - cfg.nightSanityDrain * dt);
  } else if (!isNight) {
    s.sanity = clampStat(s.sanity + cfg.daySanityRegen * dt);
  }
}

export function updatePlayer(player, dt, input) {
  player.harvestCooldown = Math.max(0, player.harvestCooldown - dt);
  player.swingAnim = Math.max(0, player.swingAnim - dt);

  let dirX = input.moveX;
  let dirY = input.moveY;
  const manualMag = Math.hypot(dirX, dirY);
  let speedScale = 1;

  if (manualMag > 0.01) {
    input.tapTarget = null;
    player.stuckTimer = 0;
    const clamped = Math.min(1, manualMag);
    dirX = (dirX / manualMag) * clamped;
    dirY = (dirY / manualMag) * clamped;
  } else if (input.tapTarget) {
    const dx = input.tapTarget.x - player.x;
    const dy = input.tapTarget.y - player.y;
    const dist = Math.hypot(dx, dy);
    if (dist <= TAP_STOP_RADIUS) {
      input.tapTarget = null;
      player.stuckTimer = 0;
      dirX = 0; dirY = 0;
    } else {
      dirX = dx / dist; dirY = dy / dist;
      speedScale = Math.min(1, dist / Math.max(PLAYER_SPEED * dt, 1));
    }
  }

  const stepX = dirX * PLAYER_SPEED * speedScale * dt;
  const stepY = dirY * PLAYER_SPEED * speedScale * dt;
  const moveDist = Math.hypot(stepX, stepY);
  const prevX = player.x, prevY = player.y;

  if (moveDist > 1e-4) {
    const steps = Math.max(1, Math.ceil(moveDist / (player.radius * 0.45)));
    const sx = stepX / steps, sy = stepY / steps;
    for (let i = 0; i < steps; i++) {
      const next = resolveCollision(player.x + sx, player.y + sy, player.radius);
      player.x = next.x; player.y = next.y;
    }
  }

  const actualDx = player.x - prevX, actualDy = player.y - prevY;
  player.vx = dt > 0 ? actualDx / dt : 0;
  player.vy = dt > 0 ? actualDy / dt : 0;
  player.moving = Math.hypot(actualDx, actualDy) > 0.35;
  if (Math.abs(dirX) > 0.08) player.facing = dirX < 0 ? -1 : 1;

  if (player.moving) {
    player.bobPhase += dt * 13;
    player.stuckTimer = 0;
  } else {
    player.bobPhase *= 0.85;
    if (input.tapTarget) {
      player.stuckTimer += dt;
      if (player.stuckTimer > 0.28) { input.tapTarget = null; player.stuckTimer = 0; }
    }
  }
}

export function drawPlayer(ctx, player, time) {
  const hop = player.moving ? Math.abs(Math.sin(player.bobPhase)) * 5 : Math.sin(time * 2.4) * 0.8;
  const tilt = player.moving ? Math.sin(player.bobPhase) * 0.09 : 0;
  const eq = getEquippedId(player);

  ctx.save();
  ctx.translate(player.x, player.y);
  ctx.fillStyle = 'rgba(22, 18, 14, 0.34)';
  ctx.beginPath(); ctx.ellipse(0, 3, 15, 7.5, 0, 0, Math.PI * 2); ctx.fill();

  ctx.translate(0, -hop);
  ctx.rotate(tilt);
  ctx.scale(player.facing, 1);
  ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 2.4; ctx.lineJoin = ctx.lineCap = 'round';

  const stride = player.moving ? Math.sin(player.bobPhase) * 3.5 : 0;
  ctx.fillStyle = '#2b241f';
  ctx.beginPath();
  ctx.ellipse(-5 + stride, -2, 4.2, 2.8, 0, 0, Math.PI * 2);
  ctx.ellipse(5 - stride, -2, 4.2, 2.8, 0, 0, Math.PI * 2);
  ctx.fill(); ctx.stroke();

  ctx.fillStyle = COLORS.parchment;
  ctx.beginPath(); ctx.moveTo(-9, -6); ctx.lineTo(-11, -24); ctx.lineTo(10, -25); ctx.lineTo(9, -6); ctx.closePath();
  ctx.fill(); ctx.stroke();

  ctx.fillStyle = '#4e392d';
  ctx.beginPath();
  ctx.moveTo(-10, -24); ctx.lineTo(-3, -24); ctx.lineTo(-4, -8); ctx.lineTo(-10, -9); ctx.closePath();
  ctx.moveTo(4, -24); ctx.lineTo(10, -24); ctx.lineTo(9, -8); ctx.lineTo(4, -9); ctx.closePath();
  ctx.fill(); ctx.stroke();

  // Held tool / lit torch visual
  if (eq && player.inventory[eq] > 0 && (eq === 'torch' || eq === 'axe' || eq === 'pickaxe')) {
    ctx.save();
    ctx.translate(10, -17);
    ctx.rotate(player.swingAnim > 0 ? Math.sin(player.swingAnim * 24) * 0.9 + 0.35 : -0.35);
    ctx.strokeStyle = COLORS.woodMid; ctx.lineWidth = 3.2;
    ctx.beginPath(); ctx.moveTo(0, 4); ctx.lineTo(0, -14); ctx.stroke();
    ctx.strokeStyle = COLORS.ink; ctx.lineWidth = 1.6;
    if (eq === 'torch' && player.durability.torch > 0) {
      const fl = 4 + Math.sin(time * 18) * 1.4;
      ctx.fillStyle = '#f2a43b';
      ctx.beginPath(); ctx.arc(0, -17, fl, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else if (eq === 'axe') {
      ctx.fillStyle = '#9aa3ab';
      ctx.beginPath(); ctx.moveTo(0, -14); ctx.lineTo(9, -18); ctx.lineTo(8, -9); ctx.closePath(); ctx.fill(); ctx.stroke();
    } else if (eq === 'pickaxe') {
      ctx.beginPath(); ctx.moveTo(-8, -12); ctx.quadraticCurveTo(0, -18, 9, -11); ctx.lineWidth = 3; ctx.stroke();
    }
    ctx.restore();
  }

  ctx.fillStyle = '#e4cfa8';
  ctx.beginPath(); ctx.arc(0, -33, 9.5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  ctx.fillStyle = COLORS.ink;
  ctx.beginPath(); ctx.arc(2.5, -33, 1.7, 0, Math.PI * 2); ctx.arc(6.5, -33.5, 1.5, 0, Math.PI * 2); ctx.fill();

  ctx.fillStyle = '#2d2825';
  ctx.beginPath();
  ctx.moveTo(-15, -38); ctx.quadraticCurveTo(-5, -51, 3, -48);
  ctx.quadraticCurveTo(10, -49, 15, -39); ctx.quadraticCurveTo(1, -36, -15, -38);
  ctx.closePath(); ctx.fill(); ctx.stroke();

  ctx.strokeStyle = '#9e3326'; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.moveTo(-10, -38.5); ctx.quadraticCurveTo(0, -37.2, 10, -39); ctx.stroke();
  ctx.restore();
}
