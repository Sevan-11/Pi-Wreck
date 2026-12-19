import {
  PLAYER_SPAWN,
  PLAYER_SPEED,
  PLAYER_RADIUS,
  TAP_STOP_RADIUS,
  COLORS,
} from './constants.js';
import { resolveCollision } from './map.js';

export function createPlayer() {
  const start = resolveCollision(PLAYER_SPAWN.x, PLAYER_SPAWN.y, PLAYER_RADIUS);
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
  };
}

export function updatePlayer(player, dt, input) {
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
      dirX = 0;
      dirY = 0;
    } else {
      dirX = dx / dist;
      dirY = dy / dist;
      speedScale = Math.min(1, dist / Math.max(PLAYER_SPEED * dt, 1));
    }
  }

  const stepX = dirX * PLAYER_SPEED * speedScale * dt;
  const stepY = dirY * PLAYER_SPEED * speedScale * dt;
  const moveDist = Math.hypot(stepX, stepY);

  const prevX = player.x;
  const prevY = player.y;

  if (moveDist > 1e-4) {
    const steps = Math.max(1, Math.ceil(moveDist / (player.radius * 0.45)));
    const sx = stepX / steps;
    const sy = stepY / steps;
    for (let i = 0; i < steps; i++) {
      const next = resolveCollision(player.x + sx, player.y + sy, player.radius);
      player.x = next.x;
      player.y = next.y;
    }
  }

  const actualDx = player.x - prevX;
  const actualDy = player.y - prevY;
  const actualDist = Math.hypot(actualDx, actualDy);

  player.vx = dt > 0 ? actualDx / dt : 0;
  player.vy = dt > 0 ? actualDy / dt : 0;
  player.moving = actualDist > 0.35;

  if (Math.abs(dirX) > 0.08) player.facing = dirX < 0 ? -1 : 1;

  if (player.moving) {
    player.bobPhase += dt * 13;
    player.stuckTimer = 0;
  } else {
    player.bobPhase *= 0.85;
    if (input.tapTarget) {
      player.stuckTimer += dt;
      if (player.stuckTimer > 0.28) {
        input.tapTarget = null;
        player.stuckTimer = 0;
      }
    }
  }
}

export function drawPlayer(ctx, player, time) {
  const hop = player.moving ? Math.abs(Math.sin(player.bobPhase)) * 5 : Math.sin(time * 2.4) * 0.8;
  const tilt = player.moving ? Math.sin(player.bobPhase) * 0.09 : 0;

  ctx.save();
  ctx.translate(player.x, player.y);

  // Soft ink ground shadow
  ctx.fillStyle = 'rgba(22, 18, 14, 0.34)';
  ctx.beginPath();
  ctx.ellipse(0, 3, 15, 7.5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.translate(0, -hop);
  ctx.rotate(tilt);
  ctx.scale(player.facing, 1);

  ctx.strokeStyle = COLORS.ink;
  ctx.lineWidth = 2.4;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Boots
  const stride = player.moving ? Math.sin(player.bobPhase) * 3.5 : 0;
  ctx.fillStyle = '#2b241f';
  ctx.beginPath();
  ctx.ellipse(-5 + stride, -2, 4.2, 2.8, 0, 0, Math.PI * 2);
  ctx.ellipse(5 - stride, -2, 4.2, 2.8, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Tattered parchment tunic & dark pirate coat
  ctx.fillStyle = COLORS.parchment;
  ctx.beginPath();
  ctx.moveTo(-9, -6);
  ctx.lineTo(-11, -24);
  ctx.lineTo(10, -25);
  ctx.lineTo(9, -6);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#4e392d';
  ctx.beginPath();
  ctx.moveTo(-10, -24);
  ctx.lineTo(-3, -24);
  ctx.lineTo(-4, -8);
  ctx.lineTo(-10, -9);
  ctx.closePath();
  ctx.moveTo(4, -24);
  ctx.lineTo(10, -24);
  ctx.lineTo(9, -8);
  ctx.lineTo(4, -9);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Head
  ctx.fillStyle = '#e4cfa8';
  ctx.beginPath();
  ctx.arc(0, -33, 9.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Expressive dark eyes
  ctx.fillStyle = COLORS.ink;
  ctx.beginPath();
  ctx.arc(2.5, -33, 1.7, 0, Math.PI * 2);
  ctx.arc(6.5, -33.5, 1.5, 0, Math.PI * 2);
  ctx.fill();

  // Crooked Don't Starve pirate tricorn hat
  ctx.fillStyle = '#2d2825';
  ctx.beginPath();
  ctx.moveTo(-15, -38);
  ctx.quadraticCurveTo(-5, -51, 3, -48);
  ctx.quadraticCurveTo(10, -49, 15, -39);
  ctx.quadraticCurveTo(1, -36, -15, -38);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Red bandana ribbon
  ctx.strokeStyle = '#9e3326';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-10, -38.5);
  ctx.quadraticCurveTo(0, -37.2, 10, -39);
  ctx.stroke();

  ctx.restore();
}
