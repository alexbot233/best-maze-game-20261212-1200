// Fog-of-war minimap rendering. Draws explored cells, walls, player, exit beacon, and compass.
import { PALETTE } from './config.js';

export function drawMinimap(ctx, game, rect, opts = {}) {
  const { x, y, w, h } = rect;
  const maze = game.maze;
  if (!maze) return;
  const pad = 6;
  const innerW = w - pad * 2;
  const innerH = h - pad * 2;
  const cellW = innerW / maze.cols;
  const cellH = innerH / maze.rows;
  const cellSize = Math.min(cellW, cellH);
  const ox = x + pad + (innerW - cellSize * maze.cols) / 2;
  const oy = y + pad + (innerH - cellSize * maze.rows) / 2;

  // background
  ctx.save();
  ctx.fillStyle = 'rgba(8,12,14,0.92)';
  ctx.fillRect(x, y, w, h);
  ctx.strokeStyle = PALETTE.panelLine;
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 0.5, y + 0.5, w - 1, h - 1);

  // clip to minimap
  ctx.beginPath();
  ctx.rect(x + 1, y + 1, w - 2, h - 2);
  ctx.clip();

  // fog base
  ctx.fillStyle = '#0a0f12';
  ctx.fillRect(ox, oy, maze.cols * cellSize, maze.rows * cellSize);

  // explored floor
  for (let cy = 0; cy < maze.rows; cy += 1) {
    for (let cx = 0; cx < maze.cols; cx += 1) {
      const key = `${cx},${cy}`;
      const seen = game.explored.has(key) || opts.revealAll;
      const px = ox + cx * cellSize;
      const py = oy + cy * cellSize;
      if (seen) {
        ctx.fillStyle = '#1d2c30';
        ctx.fillRect(px, py, cellSize + 0.5, cellSize + 0.5);
      }
    }
  }

  // walls for explored cells (draw thin)
  ctx.strokeStyle = '#8ee6d8';
  ctx.lineWidth = Math.max(0.9, cellSize * 0.2);
  ctx.beginPath();
  for (let cy = 0; cy < maze.rows; cy += 1) {
    for (let cx = 0; cx < maze.cols; cx += 1) {
      if (!game.explored.has(`${cx},${cy}`) && !opts.revealAll) continue;
      const cell = maze.cells[cy * maze.cols + cx];
      const px = ox + cx * cellSize;
      const py = oy + cy * cellSize;
      if (cell.walls.N) { ctx.moveTo(px, py); ctx.lineTo(px + cellSize, py); }
      if (cell.walls.W) { ctx.moveTo(px, py); ctx.lineTo(px, py + cellSize); }
      if (cell.walls.E) { ctx.moveTo(px + cellSize, py); ctx.lineTo(px + cellSize, py + cellSize); }
      if (cell.walls.S) { ctx.moveTo(px, py + cellSize); ctx.lineTo(px + cellSize, py + cellSize); }
    }
  }
  ctx.stroke();

  // features on explored cells
  for (let cy = 0; cy < maze.rows; cy += 1) {
    for (let cx = 0; cx < maze.cols; cx += 1) {
      const seen = game.explored.has(`${cx},${cy}`) || opts.revealAll;
      if (!seen) continue;
      const cell = maze.cells[cy * maze.cols + cx];
      const px = ox + cx * cellSize + cellSize / 2;
      const py = oy + cy * cellSize + cellSize / 2;
      if (cell.shard) {
        ctx.fillStyle = PALETTE.gold;
        ctx.fillRect(px - 1.5, py - 1.5, 3, 3);
      }
      if (cell.key) {
        ctx.fillStyle = PALETTE.key;
        ctx.beginPath(); ctx.arc(px, py, 1.8, 0, Math.PI * 2); ctx.fill();
      }
      if (cell.gate && !cell.gateOpen) {
        ctx.strokeStyle = PALETTE.gate;
        ctx.lineWidth = 1.2;
        ctx.strokeRect(px - cellSize * 0.25, py - cellSize * 0.25, cellSize * 0.5, cellSize * 0.5);
      }
      if (cell.blink) {
        ctx.fillStyle = '#b79cff';
        ctx.fillRect(px - 1.5, py - 1.5, 3, 3);
      }
    }
  }

  // exit beacon (always shown as compass marker at edge direction / and on map if explored or always as hint)
  const ex = ox + maze.exit.x * cellSize + cellSize / 2;
  const ey = oy + maze.exit.y * cellSize + cellSize / 2;
  // show exit marker always (compass-like hint)
  ctx.fillStyle = PALETTE.cyan;
  ctx.beginPath();
  ctx.arc(ex, ey, Math.max(2.5, cellSize * 0.28), 0, Math.PI * 2);
  ctx.fill();
  // glow ring
  ctx.strokeStyle = 'rgba(102,242,230,0.6)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(ex, ey, Math.max(4, cellSize * 0.45), 0, Math.PI * 2);
  ctx.stroke();

  // player
  const prx = ox + game.player.rx * cellSize + cellSize / 2;
  const pry = oy + game.player.ry * cellSize + cellSize / 2;
  ctx.fillStyle = PALETTE.amber;
  ctx.beginPath();
  ctx.arc(prx, pry, Math.max(2.5, cellSize * 0.3), 0, Math.PI * 2);
  ctx.fill();

  // compass arrow from player toward exit (edge of minimap)
  const dx = (maze.exit.x - game.player.x);
  const dy = (maze.exit.y - game.player.y);
  const len = Math.hypot(dx, dy) || 1;
  const ax = prx + (dx / len) * Math.max(10, cellSize * 0.9);
  const ay = pry + (dy / len) * Math.max(10, cellSize * 0.9);
  ctx.strokeStyle = 'rgba(102,242,230,0.9)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(prx + (dx / len) * 4, pry + (dy / len) * 4);
  ctx.lineTo(ax, ay);
  ctx.stroke();

  // label
  ctx.fillStyle = '#d7e7e4';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'top';
  ctx.fillText('MAP  (M)', x + 6, y + 4);

  ctx.restore();
}
