// Game state and rules for Underglow. No rendering, no DOM.
import { LEVELS, LANTERN, STEP } from './config.js';
import { createRandom } from './random.js';
import { createMaze, solvePath, neighborsOf, canMove, dirByName } from './maze.js';

export const SCREEN = {
  TITLE: 'title',
  PLAY: 'play',
  LEVEL_CLEAR: 'level_clear',
  GAME_OVER: 'game_over',
  RESULTS: 'results',
};

function cellAt(maze, x, y) {
  return maze.cells[y * maze.cols + x];
}

function bfsDistanceMap(cols, rows, cells, ex, ey) {
  // distance from each cell to exit, respecting walls but ignoring closed gates (for heuristic) / or respecting? 
  // We'll respect gates as walls unless open; but for "wrong turn" we want a stable map.
  // Use a map that treats gates as passable (they're part of intended route).
  const dist = new Array(cols * rows).fill(Infinity);
  const q = [{ x: ex, y: ey }];
  dist[ey * cols + ex] = 0;
  for (let head = 0; head < q.length; head += 1) {
    const cur = q[head];
    const base = dist[cur.y * cols + cur.x];
    const cell = cellAt({ cols, rows, cells }, cur.x, cur.y);
    const dirs = [{name:'N',dx:0,dy:-1},{name:'E',dx:1,dy:0},{name:'S',dx:0,dy:1},{name:'W',dx:-1,dy:0}];
    for (const d of dirs) {
      if (cell.walls[d.name]) continue;
      const nx = cur.x + d.dx;
      const ny = cur.y + d.dy;
      if (nx < 0 || ny < 0 || nx >= cols || ny >= rows) continue;
      const ni = ny * cols + nx;
      if (dist[ni] !== Infinity) continue;
      dist[ni] = base + 1;
      q.push({ x: nx, y: ny });
    }
  }
  return dist;
}

function keyFor(x, y) { return `${x},${y}`; }

export function createGame(seed) {
  const game = {
    seed: seed >>> 0,
    screen: SCREEN.TITLE,
    levelIndex: 0, // 0-based into LEVELS
    level: null,
    player: null,
    maze: null,
    explored: null, // Set of "x,y"
    time: 0,
    totalTime: 0,
    steps: 0,
    totalSteps: 0,
    shards: 0,
    totalShards: 0,
    keys: 0,
    blinkCharges: 0,
    oil: 0,
    maxOil: 0,
    distMap: null,
    message: '',
    messageTimer: 0,
    results: [], // per-level
    won: false,
    gameOverReason: '',
    // animation state
    move: null, // {fromX,fromY,toX,toY,t,dur}
    bob: 0,
    // for minimap peek
    peek: false,
    bigMap: false,
    // input buffer
    queuedDir: null,
    // stats
    wrongTurns: 0,
    // feedback
    pulse: 0,
    pulseColor: 'danger',
    finishFlash: 0,
  };
  return game;
}

export function currentSpec(game) {
  return LEVELS[Math.min(game.levelIndex, LEVELS.length - 1)];
}

export function startRun(game, seed) {
  game.seed = (seed >>> 0);
  game.levelIndex = 0;
  game.totalTime = 0;
  game.totalSteps = 0;
  game.totalShards = 0;
  game.results = [];
  game.won = false;
  game.gameOverReason = '';
  loadLevel(game);
  game.screen = SCREEN.PLAY;
}

export function loadLevel(game) {
  const spec = currentSpec(game);
  const rng = createRandom((game.seed ^ Math.imul(game.levelIndex + 1, 2654435761)) >>> 0);
  const maze = createMaze(rng, spec);
  game.level = spec.level;
  game.maze = maze;
  game.player = {
    x: maze.start.x,
    y: maze.start.y,
    // render position (float) for tween
    rx: maze.start.x,
    ry: maze.start.y,
    facing: 'E',
  };
  game.explored = new Set();
  revealAround(game, game.player.x, game.player.y, 2);
  game.time = 0;
  game.steps = 0;
  game.shards = 0;
  game.keys = 0;
  game.blinkCharges = spec.blink;
  game.oil = spec.oil;
  game.maxOil = spec.oil;
  game.distMap = bfsDistanceMap(maze.cols, maze.rows, maze.cells, maze.exit.x, maze.exit.y);
  game.message = `Level ${spec.level}: find the cyan beacon.`;
  game.messageTimer = 2.2;
  game.move = null;
  game.bob = 0;
  game.queuedDir = null;
  game.wrongTurns = 0;
  game.bigMap = false;
  game.pulse = 0;
  game.finishFlash = 0;
  // mark start explored
  markExplored(game, game.player.x, game.player.y);
}

export function restartLevel(game) {
  // "restart level, timer keeps total run time" - add current level elapsed to total
  game.totalTime += game.time;
  loadLevel(game);
  game.screen = SCREEN.PLAY;
  game.message = 'Lantern relit. Try again.';
  game.messageTimer = 1.8;
}

export function revealAround(game, cx, cy, radius) {
  const r2 = radius * radius;
  const { cols, rows } = game.maze;
  const minX = Math.max(0, Math.floor(cx - radius));
  const maxX = Math.min(cols - 1, Math.ceil(cx + radius));
  const minY = Math.max(0, Math.floor(cy - radius));
  const maxY = Math.min(rows - 1, Math.ceil(cy + radius));
  for (let y = minY; y <= maxY; y += 1) {
    for (let x = minX; x <= maxX; x += 1) {
      const dx = x - cx;
      const dy = y - cy;
      if (dx * dx + dy * dy <= r2 + 0.6) {
        game.explored.add(keyFor(x, y));
      }
    }
  }
}

export function markExplored(game, x, y) {
  game.explored.add(keyFor(x, y));
  revealAround(game, x, y, 1.6);
}

export function isExplored(game, x, y) {
  return game.explored.has(keyFor(x, y));
}

function distToExit(game, x, y) {
  return game.distMap[y * game.maze.cols + x];
}

function applyCellEffects(game, cell) {
  let picked = false;
  if (cell.shard) {
    cell.shard = false;
    game.shards += 1;
    game.totalShards += 1;
    game.oil = Math.min(game.maxOil, game.oil + LANTERN.shardRefill);
    game.message = 'Glow shard! Oil refilled.';
    game.messageTimer = 1.2;
    picked = 'shard';
  }
  if (cell.key) {
    cell.key = false;
    game.keys += 1;
    game.message = 'Key found. A gate will yield.';
    game.messageTimer = 1.4;
    picked = 'key';
  }
  if (cell.blink) {
    cell.blink = false;
    game.blinkCharges += 1;
    game.message = 'Blink rune charged.';
    game.messageTimer = 1.2;
    picked = 'blink';
  }
  return picked;
}

function finishLevel(game) {
  const spec = currentSpec(game);
  const timeScore = game.time;
  const stepScore = game.steps;
  const grade = gradeFor(spec, timeScore, stepScore, game.wrongTurns);
  const result = {
    level: spec.level,
    time: timeScore,
    steps: stepScore,
    shards: game.shards,
    parTime: spec.parTime,
    parSteps: spec.parSteps,
    grade,
  };
  game.results.push(result);
  game.totalTime += game.time;
  game.totalSteps += game.steps;
  game.screen = SCREEN.LEVEL_CLEAR;
  game.finishFlash = 1;
  game.message = `Level ${spec.level} clear! Grade ${grade}`;
  game.messageTimer = 2.5;
}

function gradeFor(spec, time, steps, wrongTurns) {
  const tRatio = time / spec.parTime;
  const sRatio = steps / spec.parSteps;
  const score = tRatio * 0.55 + sRatio * 0.45 + wrongTurns * 0.01;
  if (score <= 0.85) return 'S';
  if (score <= 1.05) return 'A';
  if (score <= 1.35) return 'B';
  return 'C';
}

export function advanceAfterClear(game) {
  if (game.levelIndex >= LEVELS.length - 1) {
    game.screen = SCREEN.RESULTS;
    game.won = true;
    game.message = 'You escaped the Underglow.';
    game.messageTimer = 3;
  } else {
    game.levelIndex += 1;
    loadLevel(game);
    game.screen = SCREEN.PLAY;
  }
}

function checkFail(game) {
  if (game.oil <= 0) {
    game.oil = 0;
    game.screen = SCREEN.GAME_OVER;
    game.gameOverReason = 'Your lantern ran dry.';
    game.message = 'Lantern out. Press R to relight this level.';
    game.messageTimer = 999;
    return true;
  }
  return false;
}

export function tryMove(game, dirName) {
  if (game.screen !== SCREEN.PLAY) return { moved: false };
  if (game.move) {
    // buffer one input
    game.queuedDir = dirName;
    return { moved: false, buffered: true };
  }
  const dir = dirByName(dirName);
  if (!dir) return { moved: false };
  const p = game.player;
  const res = canMove(game.maze.cells, game.maze.cols, game.maze.rows, p.x, p.y, dirName, game.keys);
  if (!res.ok) {
    if (res.locked) {
      game.message = 'Locked gate. Find a key.';
      game.messageTimer = 1.0;
      return { moved: false, locked: true };
    }
    // bump into wall feedback
    return { moved: false, wall: true };
  }

  const fromDist = distToExit(game, p.x, p.y);
  const toX = res.nx;
  const toY = res.ny;
  const toDist = distToExit(game, toX, toY);
  const wrong = toDist > fromDist;

  // commit move
  p.facing = dirName;
  if (res.useKey) {
    const ncell = cellAt(game.maze, toX, toY);
    if (ncell.gate && !ncell.gateOpen) {
      ncell.gateOpen = true;
      game.keys -= 1;
      game.message = 'Gate unlocked.';
      game.messageTimer = 1.0;
    }
  }

  // start tween
  game.move = { fromX: p.x, fromY: p.y, toX, toY, t: 0, dur: 0.11, wrong, dir: dirName };
  p.x = toX;
  p.y = toY;
  game.steps += 1;

  // oil drain
  let drain = LANTERN.oilPerStep;
  if (wrong) {
    drain += LANTERN.oilPerWrongStep;
    game.wrongTurns += 1;
    game.pulse = 1;
    game.pulseColor = 'danger';
    game.message = 'Wrong turn. Your lantern sputters.';
    game.messageTimer = 0.7;
  }
  game.oil -= drain;

  markExplored(game, toX, toY);
  return { moved: true, wrong };
}

export function tryBlink(game) {
  if (game.screen !== SCREEN.PLAY) return { ok: false };
  if (game.move) return { ok: false };
  if (game.blinkCharges <= 0) {
    game.message = 'No blink charges.';
    game.messageTimer = 0.8;
    game.pulse = 0.35;
    game.pulseColor = 'danger';
    return { ok: false };
  }
  const p = game.player;
  const dir = dirByName(p.facing) || dirByName('E');
  // blink up to range tiles in facing direction, landing on first open tile at max distance that is passable
  let landed = null;
  for (let d = 2; d >= 1; d -= 1) {
    const nx = p.x + dir.dx * d;
    const ny = p.y + dir.dy * d;
    if (nx < 0 || ny < 0 || nx >= game.maze.cols || ny >= game.maze.rows) continue;
    // check intermediate tile for wall blocking at each step
    let ok = true;
    let cx = p.x;
    let cy = p.y;
    for (let step = 0; step < d; step += 1) {
      const cell = cellAt(game.maze, cx, cy);
      if (cell.walls[dir.name]) { ok = false; break; }
      cx += dir.dx;
      cy += dir.dy;
      if (cx < 0 || cy < 0 || cx >= game.maze.cols || cy >= game.maze.rows) { ok = false; break; }
      const nc = cellAt(game.maze, cx, cy);
      if (nc.gate && !nc.gateOpen) { ok = false; break; }
    }
    if (ok) { landed = { x: nx, y: ny }; break; }
  }
  if (!landed) {
    game.message = 'Blink blocked.';
    game.messageTimer = 0.8;
    game.pulse = 0.35;
    game.pulseColor = 'danger';
    return { ok: false };
  }
  game.blinkCharges -= 1;
  const fromX = p.x, fromY = p.y;
  p.x = landed.x;
  p.y = landed.y;
  game.move = { fromX, fromY, toX: landed.x, toY: landed.y, t: 0, dur: 0.12, blink: true, wrong: false, dir: p.facing };
  game.steps += 1;
  game.oil -= 2; // blink cost
  markExplored(game, p.x, p.y);
  game.message = 'Blink!';
  game.messageTimer = 0.5;
  return { ok: true };
}

export function update(game, dt) {
  if (game.screen !== SCREEN.PLAY) {
    if (game.messageTimer > 0) game.messageTimer -= dt;
    if (game.pulse > 0) game.pulse = Math.max(0, game.pulse - dt * 2.2);
    if (game.finishFlash > 0) game.finishFlash = Math.max(0, game.finishFlash - dt * 1.5);
    game.bob += dt;
    return { events: [] };
  }
  const events = [];
  game.time += dt;
  game.bob += dt;
  if (game.messageTimer > 0) game.messageTimer -= dt;
  if (game.pulse > 0) game.pulse = Math.max(0, game.pulse - dt * 2.8);
  if (game.finishFlash > 0) game.finishFlash = Math.max(0, game.finishFlash - dt * 1.8);

  // idle oil drain
  game.oil -= LANTERN.oilPerSecondIdle * dt;

  // tween movement
  if (game.move) {
    game.move.t += dt;
    const m = game.move;
    const p = Math.min(1, m.t / m.dur);
    // ease out
    const e = 1 - (1 - p) * (1 - p);
    game.player.rx = m.fromX + (m.toX - m.fromX) * e;
    game.player.ry = m.fromY + (m.toY - m.fromY) * e;
    if (p >= 1) {
      game.player.rx = m.toX;
      game.player.ry = m.toY;
      const landed = cellAt(game.maze, m.toX, m.toY);
      const picked = applyCellEffects(game, landed);
      if (picked) events.push({ type: picked });

      // drift door effect: pushes player one tile in drift direction after landing
      if (landed.drift) {
        const d = dirByName(landed.drift);
        const nx = m.toX + d.dx;
        const ny = m.toY + d.dy;
        if (nx >= 0 && ny >= 0 && nx < game.maze.cols && ny < game.maze.rows) {
          const ncell = cellAt(game.maze, nx, ny);
          const fromCell = landed;
          // Prevent infinite drift loops by not drifting if we just drifted into this same tile.
          if (!fromCell.walls[d.name] && !(ncell.gate && !ncell.gateOpen) && !m.drift) {
            // auto-slide
            game.move = { fromX: m.toX, fromY: m.toY, toX: nx, toY: ny, t: 0, dur: 0.09, drift: true, wrong: false, dir: d.name };
            game.player.x = nx;
            game.player.y = ny;
            game.player.facing = d.name;
            game.steps += 1;
            game.oil -= 0.8;
            markExplored(game, nx, ny);
            game.message = 'Drift floor!';
            game.messageTimer = 0.6;
            events.push({ type: 'drift' });
          } else {
            game.move = null;
          }
        } else {
          game.move = null;
        }
      } else {
        game.move = null;
      }

      // check exit (also after drift landing)
      if (game.player.x === game.maze.exit.x && game.player.y === game.maze.exit.y) {
        game.move = null;
        events.push({ type: 'win' });
        finishLevel(game);
        return { events };
      }

      // apply buffered input
      if (!game.move && game.queuedDir) {
        const q = game.queuedDir;
        game.queuedDir = null;
        const r = tryMove(game, q);
        if (r.moved) events.push({ type: 'step' });
      }
    }
  } else {
    // keep render pos snapped
    game.player.rx = game.player.x;
    game.player.ry = game.player.y;
    // consume queued dir if any
    if (game.queuedDir) {
      const q = game.queuedDir;
      game.queuedDir = null;
      const r = tryMove(game, q);
      if (r.moved) events.push({ type: 'step' });
    }
  }

  // reveal around current render position
  revealAround(game, game.player.rx, game.player.ry, 2.2);

  if (checkFail(game)) {
    game.pulse = 1;
    game.pulseColor = 'danger';
    events.push({ type: 'gameover' });
  }

  // also check exit when standing still (shouldn't happen but safe)
  if (game.screen === SCREEN.PLAY && !game.move && game.player.x === game.maze.exit.x && game.player.y === game.maze.exit.y) {
    events.push({ type: 'win' });
    finishLevel(game);
  }

  return { events };
}

// Helper for autopilot: is there an open gate or can use key
export function canTraverse(game, x, y, dirName) {
  const res = canMove(game.maze.cells, game.maze.cols, game.maze.rows, x, y, dirName, 99);
  return res.ok;
}
