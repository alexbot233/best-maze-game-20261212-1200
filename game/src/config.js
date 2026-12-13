export const GAME_TITLE = 'Underglow';

export const CANVAS_W = 1280;
export const CANVAS_H = 720;

export const TILE = 28;
export const VIEW_TILES_X = 28;
export const VIEW_TILES_Y = 20;

export const LEVELS = 9;

export const PLAYER_TWEEN = 0.18;
export const PLAYER_SPEED = 10;
export const INPUT_BUFFER_MS = 140;

export const OIL_START = 100;
export const OIL_DRAIN_PER_STEP = 0.55;
export const OIL_DRAIN_WRONG_TURN = 1.2;
export const OIL_SHARD_REFILL = 22;

export const LANTERN_RADIUS_BASE = 3.2;
export const LANTERN_RADIUS_MAX = 5.8;

export const BLINK_CHARGES_PER_LEVEL = 1;
export const BLINK_RANGE = 4;

export const BEACON_REVEAL_RADIUS = 6;

export const PARS = [
  { time: 35, steps: 40 },
  { time: 45, steps: 55 },
  { time: 55, steps: 70 },
  { time: 70, steps: 90 },
  { time: 85, steps: 110 },
  { time: 100, steps: 135 },
  { time: 120, steps: 160 },
  { time: 140, steps: 185 },
  { time: 170, steps: 220 },
];

export const PALETTE = {
  bg: '#0b1118',
  wall: '#2a4b42',
  wallTop: '#3d6a5d',
  floor: '#121a22',
  floorAlt: '#151f2a',
  player: '#f5c76a',
  playerGlow: 'rgba(245, 199, 106, 0.35)',
  beacon: '#4de6d8',
  beaconGlow: 'rgba(77, 230, 216, 0.45)',
  shard: '#ffd86b',
  key: '#f0b34a',
  gate: '#5b6b7a',
  oneWay: '#7a9fb5',
  fog: 'rgba(8, 12, 18, 0.72)',
  hudBg: 'rgba(8, 12, 18, 0.65)',
  text: '#dbe7ee',
  accent: '#7fd4c7',
  danger: '#ff7b6b',
};