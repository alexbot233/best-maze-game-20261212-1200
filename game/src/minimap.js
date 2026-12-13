import { PALETTE } from './config.js';

export function renderMinimap(ctx, state, w, h, offsetX, offsetY) {
  const { level, explored } = state;
  const { grid, cols, rows, exit } = level;
  const pad = 6;
  const areaW = w - pad * 2;
  const areaH = h - pad * 2;
  const cellSize = Math.floor(Math.min(areaW / cols, areaH / rows));
  const mapW = cellSize * cols;
  const mapH = cellSize * rows;
  const mx = offsetX + Math.floor((w - mapW) / 2);
  const my = offsetY + Math.floor((h - mapH) / 2);

  ctx.save();
  ctx.fillStyle = 'rgba(8, 12, 18, 0.7)';
  ctx.fillRect(offsetX, offsetY, w, h);
  ctx.strokeStyle = 'rgba(127, 212, 199, 0.35)';
  ctx.strokeRect(offsetX + 0.5, offsetY + 0.5, w - 1, h - 1);

  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      const rx = mx + x * cellSize;
      const ry = my + y * cellSize;
      if (!explored[y][x]) {
        ctx.fillStyle = 'rgba(10, 16, 22, 0.9)';
        ctx.fillRect(rx, ry, cellSize, cellSize);
        continue;
      }
      ctx.fillStyle = '#1b2a32';
      ctx.fillRect(rx, ry, cellSize, cellSize);
      const cell = grid[y][x];
      // walls
      ctx.strokeStyle = '#5f8f82';
      ctx.lineWidth = Math.max(1, Math.floor(cellSize * 0.18));
      ctx.beginPath();
      if (cell.walls[0]) { ctx.moveTo(rx, ry); ctx.lineTo(rx + cellSize, ry); }
      if (cell.walls[1]) { ctx.moveTo(rx + cellSize, ry); ctx.lineTo(rx + cellSize, ry + cellSize); }
      if (cell.walls[2]) { ctx.moveTo(rx, ry + cellSize); ctx.lineTo(rx + cellSize, ry + cellSize); }
      if (cell.walls[3]) { ctx.moveTo(rx, ry); ctx.lineTo(rx, ry + cellSize); }
      ctx.stroke();
      // markers
      if (cell.shard) {
        ctx.fillStyle = PALETTE.shard;
        ctx.beginPath();
        ctx.arc(rx + cellSize / 2, ry + cellSize / 2, Math.max(2, cellSize * 0.22), 0, Math.PI * 2);
        ctx.fill();
      }
      if (cell.key) {
        ctx.fillStyle = PALETTE.key;
        ctx.fillRect(rx + cellSize * 0.3, ry + cellSize * 0.3, cellSize * 0.4, cellSize * 0.4);
      }
      if (cell.gate && !cell.gate.open) {
        ctx.fillStyle = PALETTE.gate;
        ctx.fillRect(rx + 2, ry + 2, cellSize - 4, cellSize - 4);
      }
    }
  }
  // exit marker
  if (explored[exit.y][exit.x]) {
    const ex = mx + exit.x * cellSize + cellSize / 2;
    const ey = my + exit.y * cellSize + cellSize / 2;
    ctx.fillStyle = PALETTE.beacon;
    ctx.beginPath();
    ctx.arc(ex, ey, Math.max(3, cellSize * 0.35), 0, Math.PI * 2);
    ctx.fill();
  } else {
    // compass arrow to exit
    const ex = mx + exit.x * cellSize + cellSize / 2;
    const ey = my + exit.y * cellSize + cellSize / 2;
    ctx.strokeStyle = 'rgba(77, 230, 216, 0.8)';
    ctx.beginPath();
    ctx.arc(mx + mapW / 2, my + mapH / 2, Math.min(mapW, mapH) * 0.42, 0, Math.PI * 2);
    ctx.stroke();
    const angle = Math.atan2(ey - (my + mapH / 2), ex - (mx + mapW / 2));
    const ax = mx + mapW / 2 + Math.cos(angle) * Math.min(mapW, mapH) * 0.42;
    const ay = my + mapH / 2 + Math.sin(angle) * Math.min(mapW, mapH) * 0.42;
    ctx.fillStyle = PALETTE.beacon;
    ctx.beginPath();
    ctx.moveTo(ax, ay);
    ctx.lineTo(ax - Math.cos(angle - 2.6) * 6, ay - Math.sin(angle - 2.6) * 6);
    ctx.lineTo(ax - Math.cos(angle + 2.6) * 6, ay - Math.sin(angle + 2.6) * 6);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
}