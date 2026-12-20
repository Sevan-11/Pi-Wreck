import {
  WORLD_WIDTH,
  WORLD_HEIGHT,
  DAY_DURATION_SEC,
  DAY_START_FRACTION,
  FIXED_DT_MAX,
  CAMERA_LERP,
  CAMERA_MARGIN,
  MAX_DPR,
  WATERLINE_SANITY_DIST,
  ITEMS,
} from './constants.js';
import { ISLAND_POLY, closestPointOnPolygon } from './map.js';
import {
  createPlayer,
  updatePlayer,
  updateSurvival,
  craftItem,
  useSelectedItem,
} from './player.js';
import {
  createWorldState,
  updateWorldState,
  findNearestNode,
  harvestNode,
  placeCampfire,
  isNearLitCampfire,
  spawnPopup,
  drawWorld,
  getDayNightState,
} from './world.js';
import { createUI } from './ui.js';

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const toggleBtn = document.getElementById('minimap-toggle');

let viewW = window.innerWidth;
let viewH = window.innerHeight;

const worldState = createWorldState();
const player = createPlayer();
const camera = { x: 0, y: 0 };

let lastTime = performance.now();
let elapsed = 0;
let worldTime = DAY_START_FRACTION * DAY_DURATION_SEC;
let nearestNode = null;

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

function handleInteract() {
  if (nearestNode) {
    harvestNode(worldState, nearestNode, player, worldTime, elapsed);
    return;
  }
  const msg = useSelectedItem(player, (x, y) => placeCampfire(worldState, x, y, worldTime));
  if (msg) spawnPopup(worldState, player.x, player.y - 44, msg, '#f5e6be');
}

function handleCraft(recipeId) {
  if (craftItem(player, recipeId)) {
    spawnPopup(worldState, player.x, player.y - 48, `Crafted ${ITEMS[recipeId].name}`, '#f5e6be');
  }
}

function handleSelectSlot(index) {
  const prev = player.selectedSlot;
  player.selectedSlot = index;
  const id = player.hotbar[index];
  if (prev === index && (id === 'berries' || id === 'campfire')) {
    const msg = useSelectedItem(player, (x, y) => placeCampfire(worldState, x, y, worldTime));
    if (msg) spawnPopup(worldState, player.x, player.y - 44, msg, '#f5e6be');
  }
}

const ui = createUI(
  canvas,
  toggleBtn,
  (sx, sy) => ({ x: sx + camera.x, y: sy + camera.y }),
  { onInteract: handleInteract, onCraft: handleCraft, onSelectSlot: handleSelectSlot }
);

resize();
const initialCam = clampCamera(player.x - viewW * 0.5, player.y - viewH * 0.5);
camera.x = initialCam.x;
camera.y = initialCam.y;
window.addEventListener('resize', resize);

function frame(now) {
  const dt = Math.min((now - lastTime) / 1000, FIXED_DT_MAX);
  lastTime = now;
  elapsed += dt;
  worldTime += dt;

  const dayNumber = Math.floor(worldTime / DAY_DURATION_SEC) + 1;
  const dayProgress = (worldTime % DAY_DURATION_SEC) / DAY_DURATION_SEC;
  const dayState = getDayNightState(dayProgress, dayNumber);

  updateWorldState(worldState, dt, worldTime);
  updatePlayer(player, dt, ui.input);

  nearestNode = findNearestNode(worldState, player.x, player.y, worldTime);
  const nearWater = closestPointOnPolygon(player.x, player.y, ISLAND_POLY).distSq <= WATERLINE_SANITY_DIST ** 2;
  const nearCampfire = isNearLitCampfire(worldState, player.x, player.y, worldTime);
  updateSurvival(player, dt, dayState, nearWater, nearCampfire);

  const desired = clampCamera(player.x - viewW * 0.5, player.y - viewH * 0.5);
  const blend = 1 - Math.exp(-CAMERA_LERP * dt);
  camera.x += (desired.x - camera.x) * blend;
  camera.y += (desired.y - camera.y) * blend;

  drawWorld(ctx, camera, viewW, viewH, player, ui.input.tapTarget, elapsed, dayState, worldState, worldTime, nearestNode);
  ui.draw(ctx, viewW, viewH, player, elapsed, dayState, nearestNode);

  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
