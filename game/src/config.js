// All tuning numbers and palette for Underglow. The playfield is a fixed 1280x720 logical canvas.
export const FIELD = { width: 1280, height: 720 };

export const STEP = 1 / 60;

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

export const PALETTE = {
  bg: '#0f1418',
  wall: '#2e6b66',
  wallEdge: '#3f8f87',
  floor: '#171d22',
  floorAlt: '#141a1f',
  fog: '#0a0e11',
  amber: '#f2b45c',
  amberSoft: 'rgba(242,180,92,0.18)',
  cyan: '#66f2e6',
  cyanSoft: 'rgba(102,242,230,0.25)',
  text: '#eef3f2',
  muted: '#9aa7a5',
  panel: 'rgba(16, 22, 26, 0.82)',
  panelLine: '#3a4a4a',
  danger: '#f06a5a',
  moss: '#6aa38a',
  gold: '#f7d27a',
  key: '#ffd36b',
  gate: '#c98b4a',
  drift: '#8aa6ff',
};

export const LEVELS = [
  // cols, rows, oil, parTime(s), parSteps, blinkCharges, driftDoors, gates
  { level: 1, cols: 11, rows: 9,  oil: 220, parTime: 35,  parSteps: 60,  blink: 1, drifts: 0, gates: 0 },
  { level: 2, cols: 13, rows: 9,  oil: 240, parTime: 45,  parSteps: 85,  blink: 1, drifts: 1, gates: 0 },
  { level: 3, cols: 15, rows: 11, oil: 260, parTime: 55,  parSteps: 110, blink: 1, drifts: 2, gates: 1 },
  { level: 4, cols: 17, rows: 11, oil: 280, parTime: 65,  parSteps: 140, blink: 1, drifts: 2, gates: 1 },
  { level: 5, cols: 19, rows: 13, oil: 300, parTime: 75,  parSteps: 170, blink: 2, drifts: 3, gates: 1 },
  { level: 6, cols: 21, rows: 13, oil: 320, parTime: 90,  parSteps: 210, blink: 2, drifts: 3, gates: 2 },
  { level: 7, cols: 23, rows: 15, oil: 340, parTime: 105, parSteps: 250, blink: 2, drifts: 4, gates: 2 },
  { level: 8, cols: 25, rows: 15, oil: 360, parTime: 120, parSteps: 300, blink: 2, drifts: 5, gates: 2 },
  { level: 9, cols: 27, rows: 17, oil: 380, parTime: 140, parSteps: 360, blink: 3, drifts: 6, gates: 3 },
];

export const PLAYER = {
  moveDuration: 0.11, // seconds per tile step tween
  radius: 0.32, // in tiles
};

export const LANTERN = {
  radius: 3.2,       // tiles visible radius
  oilPerStep: 1.0,   // base drain per tile moved
  oilPerWrongStep: 1.8, // extra drain when stepping away from solution progress (approx)
  oilPerSecondIdle: 0.15,
  shardRefill: 28,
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
