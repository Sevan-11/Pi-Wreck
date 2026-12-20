export const PLAYER_SPEED = 245;
export const PLAYER_RADIUS = 18;

// 1 in-game day = 18 real-time minutes (1080s); crossing edge-to-edge takes 0.5 day (540s)
export const DAY_DURATION_SEC = 18 * 60;
export const HALF_DAY_SEC = DAY_DURATION_SEC / 2;
export const DAY_START_FRACTION = 0.10;

export const DAY_PHASES = Object.freeze({
  dawnEnd: 0.08,
  dayEnd: 0.56,
  duskEnd: 0.72,
});

export const WORLD_WIDTH = PLAYER_SPEED * HALF_DAY_SEC; // 132300 px
export const WORLD_HEIGHT = WORLD_WIDTH;                // 132300 px (matches sketch aspect)

// Act 1 POIs aligned to smoothed updated island polygons
export const SHIPWRECK_POS = Object.freeze({ x: 54200, y: 46740 });
export const PLAYER_SPAWN = Object.freeze({ x: 54400, y: 46600 });
export const LIGHTHOUSE_POS = Object.freeze({ x: 24750, y: 87400 });
export const MAP_SITE_POS = Object.freeze({ x: 112000, y: 64200 });
export const SHORTCUT_GATE_POS = Object.freeze({ x: 84000, y: 65500 });

export const TREE_CELL_SIZE = 155;
export const DETAIL_CELL_SIZE = 210;

export const FIXED_DT_MAX = 0.05;
export const CAMERA_LERP = 8.5;
export const CAMERA_MARGIN = 360;
export const MAX_DPR = 2;

export const JOYSTICK_MAX_RADIUS = 52;
export const JOYSTICK_DEADZONE = 8;
export const TAP_DRAG_THRESHOLD = 14;
export const TAP_STOP_RADIUS = 10;

export const COLORS = Object.freeze({
  oceanDeep: '#1b3b44',
  oceanMid: '#234a54',
  oceanShallow: '#31626a',
  foam: '#d4ddd2',
  sandDry: '#d8c395',
  sandWet: '#bfa779',
  turf: '#8f9468',
  turfDark: '#7a8057',
  forestFloor: '#566445',
  cliffBase: '#33302d',
  cliffFace: '#48443f',
  cliffTop: '#5e5952',
  cliffShadow: '#1f1d1a',
  gateRock: '#51463a',
  gateArch: '#231e19',
  pineDark: '#2c3d2d',
  pineMid: '#3d533c',
  pineLight: '#4e6649',
  palmDark: '#3f5734',
  palmLight: '#647d4b',
  woodDark: '#4d3625',
  woodMid: '#6e4e35',
  sail: '#dfd2b5',
  stoneLight: '#b9b09c',
  stoneDark: '#867e6d',
  ink: '#1d1916',
  parchment: '#e7d9b6',
  parchmentEdge: '#cbb88d',
  clockDay: '#d9b55c',
  clockDusk: '#b85c38',
  clockNight: '#2c3d57',
  markerShip: '#26a69a',
  markerLighthouse: '#c98e2b',
  markerMap: '#9e2a2b',
  markerGate: '#5e4b3c',
  markerPlayer: '#d93829',
  statHealth: '#b3392b',
  statHunger: '#c98b32',
  statStamina: '#5b8546',
  statSanity: '#6b5b95',
  deepCall: '#2d7a78',
});

export const NODE_CELL_SIZE = 270;
export const INTERACT_RADIUS = 118;
export const HARVEST_COOLDOWN = 0.45;
export const NODE_RESPAWN_SEC = 120;
export const CLIFF_EDGE_NODE_DIST = 430;
export const CAMPFIRE_RADIUS = 290;
export const CAMPFIRE_DURATION_SEC = 210;
export const WATERLINE_SANITY_DIST = 480;

export const ITEMS = Object.freeze({
  driftwood: { id: 'driftwood', name: 'Driftwood', short: 'Wood', color: '#8a6642' },
  hardwood: { id: 'hardwood', name: 'Hardwood', short: 'H.Wood', color: '#5c3c24' },
  vines: { id: 'vines', name: 'Vines', short: 'Vines', color: '#4d7a40' },
  berries: { id: 'berries', name: 'Berries', short: 'Berry', color: '#a8324a', edible: true },
  tar: { id: 'tar', name: 'Tar', short: 'Tar', color: '#2b2726' },
  flint: { id: 'flint', name: 'Flint', short: 'Flint', color: '#6e7378' },
  iron: { id: 'iron', name: 'Iron Ore', short: 'Iron', color: '#7d8a96' },
  rope: { id: 'rope', name: 'Rope', short: 'Rope', color: '#c4a468' },
  axe: { id: 'axe', name: 'Axe', short: 'Axe', color: '#8f9aa3', tool: 'axe', maxDurability: 30 },
  pickaxe: { id: 'pickaxe', name: 'Pickaxe', short: 'Pick', color: '#707b85', tool: 'pickaxe', maxDurability: 28 },
  torch: { id: 'torch', name: 'Torch', short: 'Torch', color: '#d97a2b', tool: 'torch', maxDurability: 140 },
  campfire: { id: 'campfire', name: 'Campfire', short: 'Fire', color: '#d9532b', placeable: true },
});

export const HOTBAR_SLOTS = Object.freeze(['axe', 'pickaxe', 'torch', 'campfire', 'berries', 'rope']);

export const RECIPES = Object.freeze([
  { id: 'rope', cost: { vines: 3 } },
  { id: 'axe', cost: { driftwood: 2, flint: 2 } },
  { id: 'pickaxe', cost: { hardwood: 2, flint: 2, rope: 1 } },
  { id: 'torch', cost: { driftwood: 2, vines: 2, tar: 1 } },
  { id: 'campfire', cost: { driftwood: 3, flint: 2 } },
]);

export const SURVIVAL_CONFIG = Object.freeze({
  max: 100,
  hungerDrain: 0.14,
  starveHealthDrain: 1.5,
  staminaHarvestCost: 6,
  staminaRegenIdle: 14,
  staminaRegenMove: 6,
  daySanityRegen: 0.25,
  nightSanityDrain: 0.45,
  deepCallSanityDrain: 2.4,
  campfireSanityGain: 3.2,
  campfireHealthGain: 0.4,
  berryHunger: 18,
  berryHealth: 4,
});
