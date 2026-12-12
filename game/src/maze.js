// Maze generation and feature placement for Underglow.
// Grid uses recursive backtracker. Features: exit, shards, keys, gates, drift doors, blink pickups.
// The generator places tools so routes can change (keys/gates, drift doors, blink rune pickup).
import { randInt, choice, shuffle } from './random.js';
import { SHARDS_PER_LEVEL, BLINK } from './config.js';

export const DIRS = [
  { name: 'N', dx: 0, dy: -1, opp: 'S' },
  { name: 'E', dx: 1, dy: 0,  opp: 'W' },
  { name: 'S', dx: 0, dy: 1,  opp: 'N' },
  { name: 'W', dx: -1, dy: 0, opp: 'E' },
];

export function dirByName(name) {
  return DIRS.find((d) => d.name === name);
}

function idx(cols, x, y) { return y * cols + x; }
function inBounds(cols, rows, x, y) { return x >= 0 && y >= 0 && x < cols && y < rows; }

export function createMaze(random, spec) {
  const { cols, rows } = spec;
  const cells = [];
  for (let y = 0; y < rows; y += 1) {
    for (let x = 0; x < cols; x += 1) {
      cells.push({
        x, y,
        walls: { N: true, E: true, S: true, W: true },
        visited: false,
        // features
        shard: false,
        key: false,
        gate: false,
        gateOpen: false,
        drift: null, // 'N'|'E'|'S'|'W' or null
        blink: false,
        exit: false,
        start: false,
      });
    }
  }
  const at = (x, y) => cells[idx(cols, x, y)];

  // Recursive backtracker
  const stack = [];
  const start = at(0, 0);
  start.visited = true;
  stack.push(start);
  while (stack.length > 0) {
    const cur = stack[stack.length - 1];
    const neighbors = [];
    for (const d of DIRS) {
      const nx = cur.x + d.dx;
      const ny = cur.y + d.dy;
      if (inBounds(cols, rows, nx, ny) && !at(nx, ny).visited) {
        neighbors.push({ cell: at(nx, ny), dir: d });
      }
    }
    if (neighbors.length === 0) {
      stack.pop();
    } else {
      const pick = neighbors[Math.floor(random() * neighbors.length)];
      cur.walls[pick.dir.name] = false;
      pick.cell.walls[pick.dir.opp] = false;
      pick.cell.visited = true;
      stack.push(pick.cell);
    }
  }

  // reset visited flags for gameplay use
  for (const c of cells) c.visited = false;

  start.start = true;
  const exit = at(cols - 1, rows - 1);
  exit.exit = true;

  // Solution path from start to exit (BFS on carved maze)
  const sol = solvePath(cols, rows, cells, 0, 0, cols - 1, rows - 1);
  const solSet = new Set(sol.map((p) => `${p.x},${p.y}`));

  // Place gates on solution path (not start/exit, spaced out)
  const gateCells = [];
  if (spec.gates > 0 && sol.length > 10) {
    const spacing = Math.floor(sol.length / (spec.gates + 1));
    for (let g = 1; g <= spec.gates; g += 1) {
      const i = Math.min(sol.length - 3, Math.max(4, g * spacing + randInt(random, -1, 1)));
      const p = sol[i];
      const cell = at(p.x, p.y);
      if (!cell.start && !cell.exit && !cell.gate) {
        cell.gate = true;
        cell.gateOpen = false;
        gateCells.push({ x: p.x, y: p.y, pathIndex: i });
      }
    }
  }

  // Place keys in reachable areas before each gate (off-solution preferred)
  for (const gate of gateCells) {
    // find cells reachable from start without passing this gate, excluding solution after gate
    const allowed = new Set();
    // allow solution up to gate
    for (let i = 0; i < gate.pathIndex; i += 1) {
      const p = sol[i];
      allowed.add(`${p.x},${p.y}`);
    }
    // also allow off-path cells reachable from allowed region without crossing gate
    const reachable = floodReachable(cols, rows, cells, 0, 0, new Set([`${gate.x},${gate.y}`]));
    // prefer off-solution reachable cells
    const candidates = [];
    for (const key of reachable) {
      const [cx, cy] = key.split(',').map(Number);
      const cell = at(cx, cy);
      if (!cell.start && !cell.exit && !cell.key && !cell.gate && !cell.shard && !solSet.has(key)) {
        candidates.push(cell);
      }
    }
    // fallback to any reachable non-special cell (including early solution)
    const fallback = [];
    if (candidates.length === 0) {
      for (const key of reachable) {
        const [cx, cy] = key.split(',').map(Number);
        const cell = at(cx, cy);
        if (!cell.start && !cell.exit && !cell.key && !cell.gate) fallback.push(cell);
      }
    }
    const pool = candidates.length > 0 ? candidates : fallback;
    if (pool.length > 0) {
      const pick = pool[Math.floor(random() * pool.length)];
      pick.key = true;
    } else {
      // if somehow no place, just open the gate
      at(gate.x, gate.y).gate = false;
    }
  }

  // Place drift doors on off-solution corridors
  let driftsPlaced = 0;
  const driftCandidates = [];
  for (const c of cells) {
    if (c.start || c.exit || c.gate || c.key) continue;
    if (solSet.has(`${c.x},${c.y}`)) continue;
    // corridor-ish: has exactly 2 openings
    const openings = DIRS.filter((d) => !c.walls[d.name]);
    if (openings.length === 2) driftCandidates.push(c);
  }
  shuffle(random, driftCandidates);
  for (const c of driftCandidates) {
    if (driftsPlaced >= spec.drifts) break;
    const openings = DIRS.filter((d) => !c.walls[d.name]);
    // drift pushes along one of the open directions
    const d = choice(random, openings);
    c.drift = d.name;
    driftsPlaced += 1;
  }

  // Place shards on dead ends / off-path
  const shardCandidates = [];
  for (const c of cells) {
    if (c.start || c.exit || c.key || c.gate || c.shard) continue;
    const openings = DIRS.filter((d) => !c.walls[d.name]).length;
    const offPath = !solSet.has(`${c.x},${c.y}`);
    // prefer dead ends off path
    const score = (openings === 1 ? 2 : 0) + (offPath ? 1 : 0);
    if (score > 0) shardCandidates.push({ cell: c, score });
  }
  shardCandidates.sort((a, b) => b.score - a.score || (a.cell.y * cols + a.cell.x) - (b.cell.y * cols + b.cell.x));
  // pick from top candidates with some randomness
  const top = shardCandidates.slice(0, Math.max(SHARDS_PER_LEVEL * 3, shardCandidates.length));
  shuffle(random, top);
  let shardsPlaced = 0;
  for (const item of top) {
    if (shardsPlaced >= SHARDS_PER_LEVEL) break;
    if (item.cell.shard || item.cell.key || item.cell.blink) continue;
    item.cell.shard = true;
    shardsPlaced += 1;
  }
  // fallback: place anywhere
  if (shardsPlaced < SHARDS_PER_LEVEL) {
    for (const c of cells) {
      if (shardsPlaced >= SHARDS_PER_LEVEL) break;
      if (c.start || c.exit || c.key || c.gate || c.shard || c.blink) continue;
      c.shard = true;
      shardsPlaced += 1;
    }
  }

  // Place a blink rune pickup (one per level as a pickup) near mid-map off solution
  const blinkCandidates = cells.filter((c) => !c.start && !c.exit && !c.key && !c.gate && !c.shard && !c.blink && !solSet.has(`${c.x},${c.y}`));
  if (blinkCandidates.length > 0) {
    // pick one somewhat central
    blinkCandidates.sort((a, b) => {
      const da = Math.abs(a.x - cols / 2) + Math.abs(a.y - rows / 2);
      const db = Math.abs(b.x - cols / 2) + Math.abs(b.y - rows / 2);
      return da - db;
    });
    const pick = blinkCandidates[Math.floor(random() * Math.min(5, blinkCandidates.length))];
    pick.blink = true;
  }

  return { cols, rows, cells, start: { x: 0, y: 0 }, exit: { x: cols - 1, y: rows - 1 }, solution: sol };
}

// BFS shortest path respecting walls. Optionally treat gates as blocked unless open.
export function solvePath(cols, rows, cells, sx, sy, ex, ey, opts = {}) {
  const allowClosedGates = !!opts.allowClosedGates;
  const keyCount = opts.keyCount || 0;
  // Simple BFS without key-state for basic path; for gating we do a stateful BFS.
  if (!allowClosedGates && keyCount === 0) {
    return bfsSimple(cols, rows, cells, sx, sy, ex, ey, false);
  }
  return bfsWithKeys(cols, rows, cells, sx, sy, ex, ey, keyCount);
}

function cellAt(cells, cols, x, y) { return cells[y * cols + x]; }

function bfsSimple(cols, rows, cells, sx, sy, ex, ey, passGates) {
  const q = [{ x: sx, y: sy }];
  const prev = new Map();
  prev.set(`${sx},${sy}`, null);
  while (q.length > 0) {
    const cur = q.shift();
    if (cur.x === ex && cur.y === ey) {
      const path = [];
      let k = `${cur.x},${cur.y}`;
      while (k) {
        const [px, py] = k.split(',').map(Number);
        path.push({ x: px, y: py });
        k = prev.get(k);
      }
      path.reverse();
      return path;
    }
    const cell = cellAt(cells, cols, cur.x, cur.y);
    for (const d of DIRS) {
      if (cell.walls[d.name]) continue;
      const nx = cur.x + d.dx;
      const ny = cur.y + d.dy;
      if (!inBounds(cols, rows, nx, ny)) continue;
      const nk = `${nx},${ny}`;
      if (prev.has(nk)) continue;
      const ncell = cellAt(cells, cols, nx, ny);
      if (ncell.gate && !ncell.gateOpen && !passGates) continue;
      prev.set(nk, `${cur.x},${cur.y}`);
      q.push({ x: nx, y: ny });
    }
  }
  // fallback ignoring gates
  if (!passGates) return bfsSimple(cols, rows, cells, sx, sy, ex, ey, true);
  return [{ x: sx, y: sy }];
}

// BFS that models picking up keys and opening gates. State = (x,y,gateMask). Good enough for small mazes.
function bfsWithKeys(cols, rows, cells, sx, sy, ex, ey, initialKeys) {
  // collect gate ids
  const gateIds = new Map();
  let gid = 0;
  for (const c of cells) {
    if (c.gate) { gateIds.set(`${c.x},${c.y}`, gid++); }
  }
  const maxMask = 1 << Math.min(gid, 10); // cap
  const startState = { x: sx, y: sy, keys: initialKeys, mask: 0 };
  const q = [startState];
  const prev = new Map();
  const keyOf = (s) => `${s.x},${s.y}|${s.keys}|${s.mask}`;
  prev.set(keyOf(startState), null);
  const dirs = DIRS;
  while (q.length > 0) {
    const cur = q.shift();
    if (cur.x === ex && cur.y === ey) {
      // reconstruct positions only
      const path = [];
      let k = keyOf(cur);
      while (k) {
        const [pos] = k.split('|');
        const [px, py] = pos.split(',').map(Number);
        path.push({ x: px, y: py });
        const p = prev.get(k);
        k = p;
      }
      path.reverse();
      // dedupe consecutive duplicates
      const out = [];
      for (const p of path) {
        if (out.length === 0 || out[out.length - 1].x !== p.x || out[out.length - 1].y !== p.y) out.push(p);
      }
      return out;
    }
    const cell = cellAt(cells, cols, cur.x, cur.y);
    for (const d of dirs) {
      if (cell.walls[d.name]) continue;
      const nx = cur.x + d.dx;
      const ny = cur.y + d.dy;
      if (!inBounds(cols, rows, nx, ny)) continue;
      const ncell = cellAt(cells, cols, nx, ny);
      let nkeys = cur.keys;
      let nmask = cur.mask;
      if (ncell.gate) {
        const id = gateIds.get(`${nx},${ny}`);
        const open = (nmask & (1 << id)) !== 0;
        if (!open) {
          if (nkeys <= 0) continue;
          nkeys -= 1;
          nmask |= (1 << id);
        }
      }
      // picking key (modeled as available on cell; for pathing we assume key can be grabbed once)
      if (ncell.key) {
        // allow picking key opportunistically - but to avoid state explosion, treat as +1 key when entering key cell
        // encoded by a special mask bitfield? simpler: give +1 key but mark via visited-state key using separate key mask
      }
      const ns = { x: nx, y: ny, keys: nkeys, mask: nmask };
      const nk = keyOf(ns);
      if (prev.has(nk)) continue;
      // cap state space
      if (prev.size > 20000) continue;
      prev.set(nk, keyOf(cur));
      q.push(ns);
    }
  }
  return bfsSimple(cols, rows, cells, sx, sy, ex, ey, true);
}

// Flood reachable from (sx,sy) without crossing blocked gates set.
export function floodReachable(cols, rows, cells, sx, sy, blockedSet) {
  const seen = new Set();
  const q = [{ x: sx, y: sy }];
  seen.add(`${sx},${sy}`);
  while (q.length > 0) {
    const cur = q.shift();
    const cell = cellAt(cells, cols, cur.x, cur.y);
    for (const d of DIRS) {
      if (cell.walls[d.name]) continue;
      const nx = cur.x + d.dx;
      const ny = cur.y + d.dy;
      if (!inBounds(cols, rows, nx, ny)) continue;
      const nk = `${nx},${ny}`;
      if (seen.has(nk)) continue;
      if (blockedSet && blockedSet.has(nk)) continue;
      const ncell = cellAt(cells, cols, nx, ny);
      if (ncell.gate && blockedSet && !blockedSet.has(nk)) {
        // a gate blocks unless in blockedSet context? we treat gates as blocked for "before gate" region
        // but only if it's the specific gate we're routing around; blockedSet contains it.
      }
      seen.add(nk);
      q.push({ x: nx, y: ny });
    }
  }
  return seen;
}

// For gameplay/autopilot: can move from cell to neighbor?
export function canMove(cells, cols, rows, x, y, dirName, keysHeld) {
  const cell = cellAt(cells, cols, x, y);
  const dir = dirByName(dirName);
  if (!dir) return { ok: false };
  if (cell.walls[dir.name]) return { ok: false };
  const nx = x + dir.dx;
  const ny = y + dir.dy;
  if (!inBounds(cols, rows, nx, ny)) return { ok: false };
  const ncell = cellAt(cells, cols, nx, ny);
  if (ncell.gate && !ncell.gateOpen) {
    if (keysHeld > 0) return { ok: true, nx, ny, useKey: true };
    return { ok: false, locked: true };
  }
  return { ok: true, nx, ny, useKey: false };
}

export function neighborsOf(cols, rows, cells, x, y, keysHeld) {
  const out = [];
  for (const d of DIRS) {
    const res = canMove(cells, cols, rows, x, y, d.name, keysHeld);
    if (res.ok) out.push({ dir: d.name, nx: res.nx, ny: res.ny, useKey: !!res.useKey });
  }
  return out;
}
