// All tuning numbers and palette for Underglow. The playfield is a fixed 1280x720 logical canvas.
export const FIELD = { width: 1280, height: 720 };

export const STEP = 1 / 60;

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

export const PALETTE = {
  bg: '#0f1418',
  wall: '#2f7a72',       // moss-teal walls, readable at thumbnail size
  wallEdge: '#7fd8c8',   // bright edge for crisp corridor definition
  floor: '#171d22',
  floorAlt: '#141a1f',
  fog: '#0a0e11',
  amber: '#f2b45c',
  amberSoft: 'rgba(242,180,92,0.18)',
  cyan: '#66f2e6',
  cyanSoft: 'rgba(102,242,230,0.25)',
  text: '#eef3f2',
  muted: '#aab7b4',
  panel: 'rgba(16, 22, 26, 0.86)',
  panelLine: '#3f5a58',
  danger: '#f06a5a',
  moss: '#6aa38a',
  gold: '#f7d27a',
  key: '#ffd36b',
  gate: '#d69a5a',
  drift: '#8aa6ff',
};

// Difficulty ramp: bigger mazes, tighter oil, more mechanics as you descend.
export const LEVELS = [
  // cols, rows, oil, parTime(s), parSteps, blinkCharges, driftDoors, gates
  { level: 1, cols: 11, rows: 9,  oil: 240, parTime: 35,  parSteps: 55,  blink: 1, drifts: 0, gates: 0 },
  { level: 2, cols: 13, rows: 9,  oil: 250, parTime: 45,  parSteps: 80,  blink: 1, drifts: 1, gates: 0 },
  { level: 3, cols: 15, rows: 11, oil: 260, parTime: 55,  parSteps: 110, blink: 1, drifts: 2, gates: 1 },
  { level: 4, cols: 17, rows: 11, oil: 265, parTime: 70,  parSteps: 145, blink: 1, drifts: 2, gates: 1 },
  { level: 5, cols: 19, rows: 13, oil: 285, parTime: 85,  parSteps: 180, blink: 2, drifts: 3, gates: 1 },
  { level: 6, cols: 21, rows: 13, oil: 300, parTime: 100, parSteps: 220, blink: 2, drifts: 3, gates: 2 },
  { level: 7, cols: 23, rows: 15, oil: 320, parTime: 115, parSteps: 265, blink: 2, drifts: 4, gates: 2 },
  { level: 8, cols: 25, rows: 15, oil: 340, parTime: 130, parSteps: 320, blink: 2, drifts: 5, gates: 2 },
  { level: 9, cols: 27, rows: 17, oil: 350, parTime: 150, parSteps: 380, blink: 3, drifts: 6, gates: 3 },
];

export const PLAYER = {
  moveDuration: 0.11, // seconds per tile step tween
  radius: 0.32, // in tiles
};

export const LANTERN = {
  radius: 3.2,       // tiles visible radius
  oilPerStep: 1.0,   // base drain per tile moved
  oilPerWrongStep: 1.9, // extra drain when stepping away from solution progress (wrong turn penalty)
  oilPerSecondIdle: 0.18,
  shardRefill: 30,
  minRadius: 1.6,
};

export const SHARDS_PER_LEVEL = 4;

export const BLINK = {
  range: 2, // tiles
};

export const MINIMAP = {
  x: 1010,
  y: 18,
  w: 252,
  h: 170,
  pad: 8,
};

export const HUD = {
  x: 18,
  y: 18,
  w: 320,
  h: 170,
};

export const VIEW = {
  // main maze viewport
  x: 18,
  y: 18,
  w: 964,
  h: 684,
};

export const STORAGE_KEY = 'underglow.best';
