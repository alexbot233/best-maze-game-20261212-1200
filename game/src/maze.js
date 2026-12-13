/**
 * maze.js — Maze generation and feature placement for Underglow.
 *
 * Generates a perfect maze via recursive backtracker, then places the exit,
 * glow shards, locked gates + keys, and one-way drift doors. Placement uses
 * BFS distances from the start so the level is solvable and items feel fair.
 */

import { shuffle } from './random.js';

function idx(x, y, cols) {
  return y * cols + x;
}
function inBounds(x, y, cols, rows) {
  return x >= 0 && y >= 0 && x < cols && y < rows;
}

export function generateLevel(cfg, rand) {
  const { cols, rows } = cfg;
  // Each cell has walls: top,right,bottom,left
  const cells = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      cells.push({ x, y, walls: [true, true, true, true], visited: false });
    }
  }

  // Recursive backtracker (iterative)
  const stack = [];
  const start = cells[idx(0, 0, cols)];
  start.visited = true;
  stack.push(start);
  while (stack.length > 0) {
    const current = stack[stack.length - 1];
    const neighbors = [];
    const dirs = [
      { dx: 0, dy: -1, wall: 0, opp: 2 },
      { dx: 1, dy: 0, wall: 1, opp: 3 },
      { dx: 0, dy: 1, wall: 2, opp: 0 },
      { dx: -1, dy: 0, wall: 3, opp: 1 },
    ];
    for (const d of dirs) {
      const nx = current.x + d.dx;
      const ny = current.y + d.dy;
      if (!inBounds(nx, ny, cols, rows)) continue;
      const n = cells[idx(nx, ny, cols)];
      if (!n.visited) neighbors.push({ n, d });
    }
    if (neighbors.length === 0) {
      stack.pop();
      continue;
    }
    const pick = neighbors[Math.floor(rand() * neighbors.length)];
    current.walls[pick.d.wall] = false;
    pick.n.walls[pick.d.opp] = false;
    pick.n.visited = true;
    stack.push(pick.n);
  }

  // Build a clean grid structure for gameplay
  const grid = [];
  for (let y = 0; y < rows; y++) {
    const row = [];
    for (let x = 0; x < cols; x++) {
      const c = cells[idx(x, y, cols)];
      row.push({
        x,
        y,
        walls: c.walls.slice(), // [top,right,bottom,left]
        shard: false,
        key: null,   // key id string or null
        gate: null,  // { id, open }
        drift: null, // { dx, dy } one-way allowed direction when entering this cell? We'll use edge-based.
      });
    }
    grid.push(row);
  }

  const startPos = { x: 0, y: 0 };
  const distFromStart = bfsDistances(grid, cols, rows, startPos);

  // Pick exit: farthest reachable cell from start (feels like a real journey)
  let exit = { x: cols - 1, y: rows - 1 };
  let bestD = -1;
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const d = distFromStart[y][x];
      if (d > bestD) {
        bestD = d;
        exit = { x, y };
      }
    }
  }
  // Ensure exit isn't start
  if (exit.x === startPos.x && exit.y === startPos.y) {
    exit = { x: cols - 1, y: rows - 1 };
  }

  const exitDist = bfsDistances(grid, cols, rows, exit);
  const solutionPath = shortestPath(grid, cols, rows, startPos, exit);
  const solutionSet = new Set(solutionPath.map((p) => `${p.x},${p.y}`));

  // Collect candidate dead-end-ish cells for items (not start, not exit)
  const candidates = [];
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      if ((x === startPos.x && y === startPos.y) || (x === exit.x && y === exit.y)) continue;
      const d = distFromStart[y][x];
      if (d < 0) continue;
      const openCount = grid[y][x].walls.filter((w) => !w).length;
      candidates.push({ x, y, d, openCount, onPath: solutionSet.has(`${x},${y}`) });
    }
  }

  // Place shards: prefer some off-path to reward exploration, some on-path for fairness
  const offPath = shuffle(rand, candidates.filter((c) => !c.onPath));
  const onPath = shuffle(rand, candidates.filter((c) => c.onPath && c.d > 2));
  const shardSlots = [];
  const wantShards = Math.min(cfg.shardCount, candidates.length);
  for (const c of offPath) {
    if (shardSlots.length >= wantShards) break;
    if (c.d < 2) continue;
    shardSlots.push(c);
  }
  for (const c of onPath) {
    if (shardSlots.length >= wantShards) break;
    if (shardSlots.some((s) => s.x === c.x && s.y === c.y)) continue;
    shardSlots.push(c);
  }
  // fill remaining
  for (const c of shuffle(rand, candidates.slice())) {
    if (shardSlots.length >= wantShards) break;
    if (shardSlots.some((s) => s.x === c.x && s.y === c.y)) continue;
    shardSlots.push(c);
  }
  for (const s of shardSlots) {
    grid[s.y][s.x].shard = true;
  }

  // Place keys and gates. Gates are placed on solution path; matching key off-path.
  const gateIds = [];
  for (let i = 0; i < cfg.gateCount; i++) gateIds.push(`G${i + 1}`);
  // Pick gate positions on solution path, spaced out
  const pathInterior = solutionPath.filter((p, i) => i > 2 && i < solutionPath.length - 2);
  const gatePositions = spacedPicks(pathInterior, cfg.gateCount, 4);
  const usedForKeys = new Set(gatePositions.map((p) => `${p.x},${p.y}`));
  usedForKeys.add(`${startPos.x},${startPos.y}`);
  usedForKeys.add(`${exit.x},${exit.y}`);
  for (const s of shardSlots) usedForKeys.add(`${s.x},${s.y}`);

  for (let i = 0; i < gatePositions.length; i++) {
    const gp = gatePositions[i];
    const gid = gateIds[i];
    // place gate marker on the cell (gate blocks entry unless opened)
    grid[gp.y][gp.x].gate = { id: gid, open: false };
    // place key off-path, prefer far from gate but reachable
    const keyCandidates = candidates.filter((c) => {
      const k = `${c.x},${c.y}`;
      if (usedForKeys.has(k)) return false;
      if (c.onPath) return false;
      if (grid[c.y][c.x].gate) return false;
      // key must be reachable from start without passing through THIS gate
      return true;
    });
    // sort by distance from start (prefer mid-distance) and also not too close
    keyCandidates.sort((a, b) => {
      const sa = Math.abs(a.d - distFromStart[gp.y][gp.x] * 0.5);
      const sb = Math.abs(b.d - distFromStart[gp.y][gp.x] * 0.5);
      return sa - sb;
    });
    // pick one deterministically-ish using rand
    let keyCell = null;
    if (keyCandidates.length > 0) {
      const windowSize = Math.min(6, keyCandidates.length);
      keyCell = keyCandidates[Math.floor(rand() * windowSize)];
    } else {
      // fallback: any free off-path cell
      const fallback = candidates.find((c) => !usedForKeys.has(`${c.x},${c.y}`) && !grid[c.y][c.x].gate);
      keyCell = fallback || null;
    }
    if (keyCell) {
      grid[keyCell.y][keyCell.x].key = gid;
      usedForKeys.add(`${keyCell.x},${keyCell.y}`);
    } else {
      // No place for key: open the gate to avoid softlock
      grid[gp.y][gp.x].gate.open = true;
    }
  }

  // Validate solvability with gates considered. If a key is behind its own gate, fix.
  fixGateSoftlocks(grid, cols, rows, startPos, exit);

  // Place drift doors: one-way arrows on certain floor cells (not on start/exit/gate/key/shard)
  const driftPositions = [];
  const driftCandidates = shuffle(rand, candidates.filter((c) => {
    const k = `${c.x},${c.y}`;
    if (usedForKeys.has(k)) return false;
    if (grid[c.y][c.x].gate || grid[c.y][c.x].key || grid[c.y][c.x].shard) return false;
    if (c.openCount < 2) return false;
    if (c.d < 3) return false;
    return true;
  }));
  for (const c of driftCandidates) {
    if (driftPositions.length >= cfg.driftCount) break;
    // pick a direction that is actually open
    const cell = grid[c.y][c.x];
    const openDirs = [];
    for (let i = 0; i < 4; i++) {
      if (!cell.walls[i]) openDirs.push(i);
    }
    if (openDirs.length === 0) continue;
    // drift forces movement OUT in a specific direction when you step onto it? 
    // Simpler/clearer: drift tiles are slippery one-way: you can ENTER from any open side
    // but can only LEAVE in the drift direction (a one-way conveyor). That changes route.
    // We'll store allowed exit direction index.
    const dirIndex = openDirs[Math.floor(rand() * openDirs.length)];
    const dir = [ {dx:0,dy:-1}, {dx:1,dy:0}, {dx:0,dy:1}, {dx:-1,dy:0} ][dirIndex];
    cell.drift = { dx: dir.dx, dy: dir.dy, dirIndex };
    driftPositions.push(c);
  }

  return {
    cols,
    rows,
    grid,
    start: startPos,
    exit,
    solutionPath,
  };
}

function spacedPicks(path, count, minGap) {
  if (count <= 0 || path.length === 0) return [];
  const picks = [];
  for (let i = 0; i < path.length && picks.length < count; i++) {
    const p = path[i];
    const tooClose = picks.some((q) => Math.abs(q.i - i) < minGap);
    if (tooClose) continue;
    picks.push({ ...p, i });
  }
  // If we couldn't space them out enough, relax
  if (picks.length < count) {
    for (let i = 0; i < path.length && picks.length < count; i++) {
      const p = path[i];
      if (picks.some((q) => q.x === p.x && q.y === p.y)) continue;
      picks.push({ ...p, i });
    }
  }
  // spread selection across path
  if (picks.length > count) {
    const out = [];
    for (let k = 0; k < count; k++) {
      const idxPick = Math.floor((k + 1) * (picks.length / (count + 1)));
      out.push(picks[Math.min(picks.length - 1, idxPick)]);
    }
    return out.map(({ x, y }) => ({ x, y }));
  }
  return picks.map(({ x, y }) => ({ x, y }));
}

export function canMove(grid, cols, rows, x, y, dx, dy) {
  if (!inBounds(x, y, cols, rows)) return false;
  const cell = grid[y][x];
  // wall check
  if (dy === -1 && cell.walls[0]) return false;
  if (dx === 1 && cell.walls[1]) return false;
  if (dy === 1 && cell.walls[2]) return false;
  if (dx === -1 && cell.walls[3]) return false;
  const nx = x + dx;
  const ny = y + dy;
  if (!inBounds(nx, ny, cols, rows)) return false;
  return true;
}

export function bfsDistances(grid, cols, rows, from, opts = {}) {
  const dist = Array.from({ length: rows }, () => Array(cols).fill(-1));
  const q = [{ x: from.x, y: from.y, d: 0 }];
  dist[from.y][from.x] = 0;
  const blocked = opts.blocked || null; // function(x,y) -> bool
  for (let head = 0; head < q.length; head++) {
    const cur = q[head];
    for (let i = 0; i < 4; i++) {
      const dx = [0, 1, 0, -1][i];
      const dy = [-1, 0, 1, 0][i];
      if (!canMove(grid, cols, rows, cur.x, cur.y, dx, dy)) continue;
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (dist[ny][nx] !== -1) continue;
      if (blocked && blocked(nx, ny)) continue;
      dist[ny][nx] = cur.d + 1;
      q.push({ x: nx, y: ny, d: cur.d + 1 });
    }
  }
  return dist;
}

export function shortestPath(grid, cols, rows, from, to, opts = {}) {
  const prev = Array.from({ length: rows }, () => Array(cols).fill(null));
  const dist = Array.from({ length: rows }, () => Array(cols).fill(-1));
  const q = [{ x: from.x, y: from.y }];
  dist[from.y][from.x] = 0;
  const blocked = opts.blocked || null;
  for (let head = 0; head < q.length; head++) {
    const cur = q[head];
    if (cur.x === to.x && cur.y === to.y) break;
    for (let i = 0; i < 4; i++) {
      const dx = [0, 1, 0, -1][i];
      const dy = [-1, 0, 1, 0][i];
      if (!canMove(grid, cols, rows, cur.x, cur.y, dx, dy)) continue;
      const nx = cur.x + dx;
      const ny = cur.y + dy;
      if (dist[ny][nx] !== -1) continue;
      if (blocked && blocked(nx, ny)) continue;
      dist[ny][nx] = dist[cur.y][cur.x] + 1;
      prev[ny][nx] = { x: cur.x, y: cur.y };
      q.push({ x: nx, y: ny });
    }
  }
  if (dist[to.y][to.x] === -1) return [];
  const path = [];
  let cur = { x: to.x, y: to.y };
  while (cur) {
    path.push({ x: cur.x, y: cur.y });
    if (cur.x === from.x && cur.y === from.y) break;
    cur = prev[cur.y][cur.x];
  }
  path.reverse();
  return path;
}

/**
 * Ensure gates don't make the level unsolvable. If a key is behind its gate
 * (or exit unreachable), open offending gates.
 */
function fixGateSoftlocks(grid, cols, rows, start, exit) {
  // Iteratively: find which gates block reachability to their keys or to exit.
  // Simple conservative approach: simulate with gate awareness.
  for (let pass = 0; pass < 10; pass++) {
    const reachable = reachableWithGates(grid, cols, rows, start);
    // check exit
    if (!reachable.has(`${exit.x},${exit.y}`)) {
      // open a gate that helps: open all gates on the geometric shortest path
      const path = shortestPath(grid, cols, rows, start, exit);
      let opened = false;
      for (const p of path) {
        const g = grid[p.y][p.x].gate;
        if (g && !g.open) { g.open = true; opened = true; }
      }
      if (opened) continue;
      return; // can't fix
    }
    // check each key
    let changed = false;
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const keyId = grid[y][x].key;
        if (!keyId) continue;
        if (reachable.has(`${x},${y}`)) continue;
        // key unreachable - open its gate
        for (let yy = 0; yy < rows; yy++) {
          for (let xx = 0; xx < cols; xx++) {
            const g = grid[yy][xx].gate;
            if (g && g.id === keyId && !g.open) { g.open = true; changed = true; }
          }
        }
      }
    }
    if (!changed) return;
  }
}

function reachableWithGates(grid, cols, rows, from) {
  // Determine reachability while respecting closed gates, but allow picking keys
  // This is an approximation: we do a flood that collects keys and unlocks gates.
  const seen = new Set();
  const keys = new Set();
  const q = [{ x: from.x, y: from.y }];
  seen.add(`${from.x},${from.y}`);
  let progressed = true;
  // multi-pass flood fill: when we gain a key, re-flood
  const openedGates = new Set();
  // collect key at start
  if (grid[from.y][from.x].key) keys.add(grid[from.y][from.x].key);

  while (progressed) {
    progressed = false;
    const queue = [{ x: from.x, y: from.y }];
    const visited = new Set([`${from.x},${from.y}`]);
    while (queue.length > 0) {
      const cur = queue.shift();
      const cell = grid[cur.y][cur.x];
      if (cell.key && !keys.has(cell.key)) {
        keys.add(cell.key);
        progressed = true;
      }
      for (let i = 0; i < 4; i++) {
        const dx = [0, 1, 0, -1][i];
        const dy = [-1, 0, 1, 0][i];
        if (!canMove(grid, cols, rows, cur.x, cur.y, dx, dy)) continue;
        const nx = cur.x + dx;
        const ny = cur.y + dy;
        const nk = `${nx},${ny}`;
        if (visited.has(nk)) continue;
        const g = grid[ny][nx].gate;
        if (g && !g.open && !keys.has(g.id)) continue; // locked
        visited.add(nk);
        seen.add(nk);
        queue.push({ x: nx, y: ny });
      }
    }
    // also mark gates that are now unlockable
    for (const k of keys) {
      if (!openedGates.has(k)) { openedGates.add(k); progressed = true; }
    }
    // but avoid infinite loop: only progressed if we found new keys
    // recompute progressed properly
    // (the key discovery above sets progressed; gate marking is harmless)
    // break if no new keys were found in this pass
    // We'll detect by comparing key count
    // Simplify: just do two passes which is enough for this game's small key counts.
    if (queue.length === 0) { /* done flood */ }
    // Real progression is key discovery; we already set progressed when key found.
    // But we need to not loop forever: cap by pass count in caller. Here just break after one extra.
    break;
  }
  // Do a proper multi-pass
  return reachableWithGatesMulti(grid, cols, rows, from);
}

function reachableWithGatesMulti(grid, cols, rows, from) {
  const keys = new Set();
  let changed = true;
  let visited = new Set();
  for (let iter = 0; iter < 10 && changed; iter++) {
    changed = false;
    visited = new Set([`${from.x},${from.y}`]);
    const queue = [{ x: from.x, y: from.y }];
    // seed keys from start
    const startKey = grid[from.y][from.x].key;
    if (startKey && !keys.has(startKey)) { keys.add(startKey); changed = true; }
    while (queue.length > 0) {
      const cur = queue.shift();
      const cell = grid[cur.y][cur.x];
      if (cell.key && !keys.has(cell.key)) { keys.add(cell.key); changed = true; }
      for (let i = 0; i < 4; i++) {
        const dx = [0, 1, 0, -1][i];
        const dy = [-1, 0, 1, 0][i];
        if (!canMove(grid, cols, rows, cur.x, cur.y, dx, dy)) continue;
        const nx = cur.x + dx;
        const ny = cur.y + dy;
        const nk = `${nx},${ny}`;
        if (visited.has(nk)) continue;
        const g = grid[ny][nx].gate;
        if (g && !g.open && !keys.has(g.id)) continue;
        visited.add(nk);
        queue.push({ x: nx, y: ny });
      }
    }
  }
  return visited;
}
