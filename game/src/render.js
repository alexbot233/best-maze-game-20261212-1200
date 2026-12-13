import {
  CANVAS_W, CANVAS_H, TILE, PALETTE, BEACON_REVEAL_RADIUS, VIEW_TILES_X, VIEW_TILES_Y
} from './config.js';
import { getLanternRadius } from './world.js';
import { renderMinimap } from './minimap.js';

export function renderGame(ctx, state, player, timeMs, opts = {}) {
  ctx.fillStyle = PALETTE.bg;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

  if (!state || !state.level) {
    drawCenteredText(ctx, 'Underglow', CANVAS_W / 2, CANVAS_H / 2 - 20, '#dbe7ee', 42);
    return;
  }

  const { level, explored } = state;
  const { grid, cols, rows, exit } = level;
  const camX = clamp(player.px - VIEW_TILES_X / 2, 0, Math.max(0, cols - VIEW_TILES_X));
  const camY = clamp(player.py - VIEW_TILES_Y / 2, 0, Math.max(0, rows - VIEW_TILES_Y));

  // compute visible tile range
  const x0 = Math.floor(camX);
  const y0 = Math.floor(camY);
  const x1 = Math.min(cols, x0 + VIEW_TILES_X + 2);
  const y1 = Math.min(rows, y0 + VIEW_TILES_Y + 2);

  // draw floor + walls
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      const sx = (x - camX) * TILE;
      const sy = (y - camY) * TILE;
      const vis = explored[y][x];
      // floor
      ctx.fillStyle = ((x + y) % 2 === 0) ? PALETTE.floor : PALETTE.floorAlt;
      ctx.fillRect(sx, sy, TILE, TILE);
      if (!vis) continue;
      const cell = grid[y][x];
      // draw walls
      ctx.strokeStyle = PALETTE.wallTop;
      ctx.lineWidth = 2;
      ctx.beginPath();
      if (cell.walls[0]) { ctx.moveTo(sx, sy); ctx.lineTo(sx + TILE, sy); }
      if (cell.walls[1]) { ctx.moveTo(sx + TILE, sy); ctx.lineTo(sx + TILE, sy + TILE); }
      if (cell.walls[2]) { ctx.moveTo(sx, sy + TILE); ctx.lineTo(sx + TILE, sy + TILE); }
      if (cell.walls[3]) { ctx.moveTo(sx, sy); ctx.lineTo(sx, sy + TILE); }
      ctx.stroke();

      // items
      if (cell.shard) {
        const t = (timeMs / 500 + x * 0.7 + y * 0.3) % 1;
        const r = 4 + Math.sin(t * Math.PI * 2) * 1.5;
        ctx.fillStyle = PALETTE.shard;
        ctx.beginPath();
        ctx.arc(sx + TILE / 2, sy + TILE / 2, r, 0, Math.PI * 2);
        ctx.fill();
      }
      if (cell.key) {
        ctx.fillStyle = PALETTE.key;
        ctx.fillRect(sx + TILE * 0.3, sy + TILE * 0.35, TILE * 0.4, TILE * 0.3);
        ctx.fillRect(sx + TILE * 0.42, sy + TILE * 0.2, TILE * 0.16, TILE * 0.25);
      }
      if (cell.gate && !cell.gate.open) {
        ctx.fillStyle = PALETTE.gate;
        ctx.fillRect(sx + 4, sy + 4, TILE - 8, TILE - 8);
        ctx.strokeStyle = '#8fa3b3';
        ctx.strokeRect(sx + 6, sy + 6, TILE - 12, TILE - 12);
      }
      if (cell.drift) {
        ctx.strokeStyle = PALETTE.oneWay;
        ctx.lineWidth = 2;
        const cx = sx + TILE / 2;
        const cy = sy + TILE / 2;
        const d = cell.drift;
        ctx.beginPath();
        ctx.moveTo(cx - d.dx * 6, cy - d.dy * 6);
        ctx.lineTo(cx + d.dx * 6, cy + d.dy * 6);
        ctx.stroke();
      }
    }
  }

  // exit beacon
  const ex = (exit.x - camX) * TILE + TILE / 2;
  const ey = (exit.y - camY) * TILE + TILE / 2;
  const distToExit = Math.hypot(player.px - exit.x, player.py - exit.y);
  if (distToExit <= BEACON_REVEAL_RADIUS || explored[exit.y][exit.x]) {
    const pulse = 0.6 + Math.sin(timeMs / 300) * 0.4;
    ctx.fillStyle = PALETTE.beaconGlow;
    ctx.beginPath();
    ctx.arc(ex, ey, 14 * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = PALETTE.beacon;
    ctx.beginPath();
    ctx.arc(ex, ey, 6, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // draw subtle compass hint in corner
  }

  // player
  const px = (player.px - camX) * TILE + TILE / 2;
  const py = (player.py - camY) * TILE + TILE / 2;
  ctx.fillStyle = PALETTE.playerGlow;
  ctx.beginPath();
  ctx.arc(px, py, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = PALETTE.player;
  ctx.beginPath();
  ctx.arc(px, py, 6, 0, Math.PI * 2);
  ctx.fill();

  // lantern fog overlay (darken outside radius)
  const radius = getLanternRadius(state) * TILE;
  ctx.save();
  ctx.fillStyle = PALETTE.fog;
  ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);
  ctx.globalCompositeOperation = 'destination-out';
  const grad = ctx.createRadialGradient(px, py, Math.max(6, radius * 0.2), px, py, radius);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(px, py, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // dim unexplored tiles visually
  for (let y = y0; y < y1; y++) {
    for (let x = x0; x < x1; x++) {
      if (explored[y][x]) continue;
      const sx = (x - camX) * TILE;
      const sy = (y - camY) * TILE;
      ctx.fillStyle = 'rgba(6, 10, 14, 0.75)';
      ctx.fillRect(sx, sy, TILE, TILE);
    }
  }

  // minimap
  const miniW = opts.bigMap ? 420 : 220;
  const miniH = opts.bigMap ? 320 : 180;
  const miniX = opts.bigMap ? CANVAS_W - miniW - 20 : CANVAS_W - miniW - 10;
  const miniY = 10;
  renderMinimap(ctx, state, miniW, miniH, miniX, miniY);

  // HUD text is DOM; but draw some canvas hints? not necessary
}

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

function drawCenteredText(ctx, text, x, y, color, size) {
  ctx.fillStyle = color;
  ctx.font = `bold ${size}px sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, x, y);
}