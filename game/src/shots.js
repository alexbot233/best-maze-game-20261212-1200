import { CANVAS_W, CANVAS_H } from './config.js';
import { createRun, makeLevelState, tryStepPlayer } from './world.js';
import { createPlayer, setPlayerPos, startStep } from './player.js';
import { shortestPath } from './maze.js';

function applySteps(state, player, path, maxSteps) {
  let steps = 0;
  for (let i = 1; i < path.length && steps < maxSteps; i++) {
    const a = path[i - 1];
    const b = path[i];
    const dx = Math.sign(b.x - a.x);
    const dy = Math.sign(b.y - a.y);
    let res = tryStepPlayer(state, player.x, player.y, dx, dy);
    // If gate was just unlocked, step again into the now-open gate tile.
    if (!res.moved && res.reason === 'unlock') {
      res = tryStepPlayer(state, player.x, player.y, dx, dy);
    }
    if (!res.moved) {
      // Try to recover by skipping (should be rare on a valid path)
      continue;
    }
    startStep(player, dx, dy);
    player.x = res.nx;
    player.y = res.ny;
    player.px = res.nx;
    player.py = res.ny;
    player.moving = false;
    steps++;
    if (state.status === 'won' || state.status === 'dead') break;
  }
  // Ensure explored around final position
  return steps;
}

export function getShotState(shotName, seed) {
  const run = createRun(seed || '1');
  run.levelIndex = 0;
  const state = makeLevelState(run, 0);
  const player = createPlayer(state.level.start.x, state.level.start.y);

  if (shotName === 'start') {
    // show title-like start scene: keep player at start, explored near start
    return { mode: 'title', run, state, player, shot: 'start' };
  }

  if (shotName === 'play') {
    const path = shortestPath(state.level.grid, state.level.cols, state.level.rows, state.level.start, state.level.exit);
    applySteps(state, player, path, Math.min(18, Math.max(8, Math.floor(path.length * 0.45))));
    return { mode: 'play', run, state, player, shot: 'play' };
  }

  if (shotName === 'map') {
    const path = shortestPath(state.level.grid, state.level.cols, state.level.rows, state.level.start, state.level.exit);
    applySteps(state, player, path, Math.min(30, Math.max(12, Math.floor(path.length * 0.7))));
    return { mode: 'map', run, state, player, shot: 'map' };
  }

  if (shotName === 'end') {
    const path = shortestPath(state.level.grid, state.level.cols, state.level.rows, state.level.start, state.level.exit);
    applySteps(state, player, path, path.length);
    state.status = 'won';
    state.levelTimeMs = 42000;
    state.levelSteps = Math.max(state.levelSteps, path.length - 1);
    run.totalTimeMs = state.levelTimeMs;
    run.totalSteps = state.levelSteps;
    run.results = [{ level: 1, timeMs: state.levelTimeMs, steps: state.levelSteps, shards: state.levelShards, grade: 'A' }];
    return { mode: 'results', run, state, player, shot: 'end' };
  }

  return { mode: 'title', run, state, player, shot: 'start' };
}