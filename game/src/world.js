import { generateLevel, canMove } from './maze.js';
import {
  OIL_START, OIL_DRAIN_PER_STEP, OIL_DRAIN_WRONG_TURN, OIL_SHARD_REFILL,
  LANTERN_RADIUS_BASE, LANTERN_RADIUS_MAX, BLINK_CHARGES_PER_LEVEL, BLINK_RANGE, LEVELS, PARS
} from './config.js';
import { makeRng } from './random.js';

export function createRun(seed) {
  return {
    seed: String(seed || 'underglow'),
    levelIndex: 0,
    totalTimeMs: 0,
    totalSteps: 0,
    totalShards: 0,
    results: [],
  };
}

export function makeLevelState(run, levelIndex) {
  const seedStr = `${run.seed}-L${levelIndex + 1}`;
  const rand = makeRng(seedStr);
  const cols = Math.min(14 + Math.floor(levelIndex * 1.6), 26);
  const rows = Math.min(10 + Math.floor(levelIndex * 1.2), 20);
  const cfg = {
    cols, rows,
    shardCount: 2 + Math.floor(levelIndex / 2) + (levelIndex >= 3 ? 1 : 0),
    gateCount: levelIndex >= 2 ? Math.min(1 + Math.floor((levelIndex - 2) / 2), 3) : 0,
    driftCount: levelIndex >= 4 ? Math.min(levelIndex - 3, 3) : 0,
    blinkCharges: levelIndex >= 2 ? BLINK_CHARGES_PER_LEVEL : 0,
    levelIndex,
  };
  const level = generateLevel(cfg, rand);
  const explored = Array.from({ length: rows }, () => Array(cols).fill(false));
  const oilMax = OIL_START + levelIndex * 4;
  const oil = oilMax;
  const keysCollected = new Set();
  const state = {
    seedStr,
    cfg,
    level,
    explored,
    oil,
    oilMax,
    keysCollected,
    blinkCharges: cfg.blinkCharges,
    levelSteps: 0,
    levelShards: 0,
    levelTimeMs: 0,
    status: 'playing', // 'playing' | 'won' | 'dead'
    lastDir: { x: 0, y: 1 },
  };
  revealAround(state, level.start.x, level.start.y);
  return state;
}

export function revealAround(state, x, y) {
  const { grid, cols, rows } = state.level;
  const r = getLanternRadius(state);
  const r2 = r * r;
  for (let yy = Math.max(0, y - Math.ceil(r)); yy <= Math.min(rows - 1, y + Math.ceil(r)); yy++) {
    for (let xx = Math.max(0, x - Math.ceil(r)); xx <= Math.min(cols - 1, x + Math.ceil(r)); xx++) {
      const dx = xx - x;
      const dy = yy - y;
      if (dx * dx + dy * dy <= r2 + 0.2) {
        state.explored[yy][xx] = true;
      }
    }
  }
}

export function getLanternRadius(state) {
  const t = Math.max(0, Math.min(1, state.oil / state.oilMax));
  return LANTERN_RADIUS_BASE + (LANTERN_RADIUS_MAX - LANTERN_RADIUS_BASE) * t;
}

export function tryStepPlayer(state, px, py, dx, dy) {
  if (state.status !== 'playing') return { moved: false, reason: 'blocked' };
  const { grid, cols, rows } = state.level;
  if (!canMove(grid, cols, rows, px, py, dx, dy)) return { moved: false, reason: 'wall' };
  const nx = px + dx;
  const ny = py + dy;
  const cell = grid[ny][nx];

  // gate
  if (cell.gate && !cell.gate.open) {
    if (state.keysCollected.has(cell.gate.id)) {
      cell.gate.open = true;
      return { moved: false, reason: 'unlock', gatePos: { x: nx, y: ny } };
    }
    return { moved: false, reason: 'locked' };
  }

  // drift: if current tile has drift, force move in drift direction? handle after move
  const prevCell = grid[py][px];
  if (prevCell.drift) {
    const forced = prevCell.drift;
    // allow moving only in forced direction? "one-way drift doors"
    if (forced.dx !== dx || forced.dy !== dy) {
      // push happens after step? Simplify: cannot leave in other directions
      return { moved: false, reason: 'drift' };
    }
  }

  // move
  const enteredCell = grid[ny][nx];
  let wrongTurn = false;
  if (prevCell.drift) wrongTurn = false;
  else {
    // penalize if moved into a dead-end-like cell that is not exit? small penalty
    const openCount = enteredCell.walls.filter(w => !w).length;
    if (openCount <= 1 && !(nx === state.level.exit.x && ny === state.level.exit.y)) {
      wrongTurn = true;
    }
  }

  state.oil = Math.max(0, state.oil - OIL_DRAIN_PER_STEP - (wrongTurn ? OIL_DRAIN_WRONG_TURN : 0));
  state.levelSteps += 1;

  // pickup key
  if (enteredCell.key) {
    state.keysCollected.add(enteredCell.key);
    enteredCell.key = null;
  }
  // pickup shard
  if (enteredCell.shard) {
    enteredCell.shard = false;
    state.levelShards += 1;
    state.oil = Math.min(state.oilMax, state.oil + OIL_SHARD_REFILL);
  }

  revealAround(state, nx, ny);
  state.lastDir = { x: dx, y: dy };

  if (state.oil <= 0) {
    state.status = 'dead';
  }

  // check exit
  if (nx === state.level.exit.x && ny === state.level.exit.y) {
    state.status = 'won';
  }

  const result = { moved: true, nx, ny, wrongTurn };
  return result;
}

export function tryBlink(state, px, py, dx, dy) {
  if (state.status !== 'playing') return false;
  if (state.blinkCharges <= 0) return false;
  if (dx === 0 && dy === 0) return false;
  const { grid, cols, rows } = state.level;
  let cx = px;
  let cy = py;
  for (let i = 0; i < BLINK_RANGE; i++) {
    const nx = cx + dx;
    const ny = cy + dy;
    if (!canMove(grid, cols, rows, cx, cy, dx, dy)) break;
    // cannot blink through closed gate
    if (grid[ny][nx].gate && !grid[ny][nx].gate.open) break;
    cx = nx;
    cy = ny;
    // stop before hitting exit is fine
  }
  if (cx === px && cy === py) return false;
  state.blinkCharges -= 1;
  revealAround(state, cx, cy);
  // small oil cost
  state.oil = Math.max(0, state.oil - 2);
  if (state.oil <= 0) state.status = 'dead';
  if (cx === state.level.exit.x && cy === state.level.exit.y) state.status = 'won';
  return { nx: cx, ny: cy };
}

export function gradeForLevel(levelIndex, timeMs, steps) {
  const par = PARS[levelIndex] || PARS[PARS.length - 1];
  const t = timeMs / 1000;
  const s = steps;
  let score = 0;
  if (t <= par.time) score += 2;
  else if (t <= par.time * 1.4) score += 1;
  if (s <= par.steps) score += 2;
  else if (s <= par.steps * 1.4) score += 1;
  if (score >= 4) return 'S';
  if (score >= 3) return 'A';
  if (score >= 2) return 'B';
  return 'C';
}