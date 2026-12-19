import {
  WORLD_WIDTH,
  WORLD_HEIGHT,
  FIXED_DT_MAX,
  CAMERA_LERP,
  CAMERA_MARGIN,
  MAX_DPR,
} from './constants.js';
import { createPlayer, updatePlayer } from './player.js';
import { createTerrainCache, drawWorld } from './world.js';
import { createUI } from './ui.js';

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const toggleBtn = document.getElementById('minimap-toggle');

let viewW = window.innerWidth;
let viewH = window.innerHeight;

const terrainCache = createTerrainCache();
const player = createPlayer();
const camera = { x: 0, y: 0 };

function clampCamera(targetX, targetY) {
  const minX = -CAMERA_MARGIN;
  const maxX = WORLD_WIDTH - viewW + CAMERA_MARGIN;
  const minY = -CAMERA_MARGIN;
  const maxY = WORLD_HEIGHT - viewH + CAMERA_MARGIN;
  return {
    x: minX > maxX ? (WORLD_WIDTH - viewW) * 0.5 : Math.max(minX, Math.min(maxX, targetX)),
    y: minY > maxY ? (WORLD_HEIGHT - viewH) * 0.5 : Math.max(minY, Math.min(maxY, targetY)),
  };
}

function resize() {
  const dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
  viewW = window.innerWidth;
  viewH = window.innerHeight;
  canvas.width = Math.round(viewW * dpr);
  canvas.height = Math.round(viewH * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const clamped = clampCamera(camera.x, camera.y);
  camera.x = clamped.x;
  camera.y = clamped.y;
}

const ui = createUI(canvas, toggleBtn, (sx, sy) => ({
  x: sx + camera.x,
  y: sy + camera.y,
}));

resize();
const initialCam = clampCamera(player.x - viewW * 0.5, player.y - viewH * 0.5);
camera.x = initialCam.x;
camera.y = initialCam.y;

window.addEventListener('resize', resize);

let lastTime = performance.now();
let elapsed = 0;

function frame(now) {
  const dt = Math.min((now - lastTime) / 1000, FIXED_DT_MAX);
  lastTime = now;
  elapsed += dt;

  updatePlayer(player, dt, ui.input);

  const desired = clampCamera(player.x - viewW * 0.5, player.y - viewH * 0.5);
  const blend = 1 - Math.exp(-CAMERA_LERP * dt);
  camera.x += (desired.x - camera.x) * blend;
  camera.y += (desired.y - camera.y) * blend;

  drawWorld(ctx, terrainCache, camera, viewW, viewH, player, ui.input.tapTarget, elapsed);
  ui.draw(ctx, viewW, viewH, player, elapsed);

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
