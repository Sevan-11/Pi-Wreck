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

// Act 1 POIs aligned to sketch proportions
export const SHIPWRECK_POS = Object.freeze({
  x: Math.round(0.41 * WORLD_WIDTH),
  y: Math.round(0.3515 * WORLD_HEIGHT),
});
export const PLAYER_SPAWN = Object.freeze({
  x: SHIPWRECK_POS.x + 170,
  y: SHIPWRECK_POS.y - 60,
});
export const LIGHTHOUSE_POS = Object.freeze({
  x: Math.round(0.185 * WORLD_WIDTH),
  y: Math.round(0.635 * WORLD_HEIGHT),
});
export const MAP_SITE_POS = Object.freeze({
  x: Math.round(0.76 * WORLD_WIDTH),
  y: Math.round(0.485 * WORLD_HEIGHT),
});
export const SHORTCUT_GATE_POS = Object.freeze({
  x: Math.round(0.635 * WORLD_WIDTH),
  y: Math.round(0.495 * WORLD_HEIGHT),
});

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
});
