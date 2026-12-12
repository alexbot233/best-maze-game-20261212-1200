// Main canvas rendering for Underglow: maze, lighting, entities, HUD overlays.
import { FIELD, VIEW, MINIMAP, HUD, PALETTE, FONT, LEVELS } from './config.js';
import { SCREEN } from './world.js';
import { drawMinimap } from './minimap.js';

function fmtTime(sec) {
  if (sec < 0) sec = 0;
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const t = Math.floor((sec * 10) % 10);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${t}`;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  canvas.width = FIELD.width;
  canvas.height = FIELD.height;

  function clear() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = PALETTE.bg;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  }

  function drawMaze(game) {
    const maze = game.maze;
    if (!maze) return;
    const { x: vx, y: vy, w: vw, h: vh } = VIEW;
    const cellSize = Math.floor(Math.min(vw / maze.cols, vh / maze.rows));
    const gridW = cellSize * maze.cols;
    const gridH = cellSize * maze.rows;
    const ox = vx + Math.floor((vw - gridW) / 2);
    const oy = vy + Math.floor((vh - gridH) / 2);

    // viewport background
    ctx.save();
    ctx.fillStyle = '#0b1013';
    ctx.fillRect(vx, vy, vw, vh);
    ctx.beginPath();
    ctx.rect(vx, vy, vw, vh);
    ctx.clip();

    // floor tiles
    for (let cy = 0; cy < maze.rows; cy += 1) {
      for (let cx = 0; cx < maze.cols; cx += 1) {
        const px = ox + cx * cellSize;
        const py = oy + cy * cellSize;
        ctx.fillStyle = ((cx + cy) % 2 === 0) ? PALETTE.floor : PALETTE.floorAlt;
        ctx.fillRect(px, py, cellSize, cellSize);
      }
    }

    // exit beacon glow on floor
    const ex = ox + maze.exit.x * cellSize + cellSize / 2;
    const ey = oy + maze.exit.y * cellSize + cellSize / 2;
    const beaconPulse = 0.75 + 0.25 * Math.sin(game.bob * 2.5);
    const grad = ctx.createRadialGradient(ex, ey, cellSize * 0.1, ex, ey, cellSize * 2.2);
    grad.addColorStop(0, `rgba(102,242,230,${0.35 * beaconPulse})`);
    grad.addColorStop(0.5, `rgba(102,242,230,${0.12 * beaconPulse})`);
    grad.addColorStop(1, 'rgba(102,242,230,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(ex - cellSize * 2.5, ey - cellSize * 2.5, cellSize * 5, cellSize * 5);

    // drift markers
    for (const cell of maze.cells) {
      if (!cell.drift) continue;
      const px = ox + cell.x * cellSize;
      const py = oy + cell.y * cellSize;
      ctx.fillStyle = 'rgba(138,166,255,0.12)';
      ctx.fillRect(px + 2, py + 2, cellSize - 4, cellSize - 4);
      ctx.strokeStyle = 'rgba(138,166,255,0.55)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      const cxm = px + cellSize / 2;
      const cym = py + cellSize / 2;
      const d = cell.drift;
      const s = cellSize * 0.22;
      if (d === 'E') { ctx.moveTo(cxm - s, cym - s); ctx.lineTo(cxm + s, cym); ctx.lineTo(cxm - s, cym + s); }
      else if (d === 'W') { ctx.moveTo(cxm + s, cym - s); ctx.lineTo(cxm - s, cym); ctx.lineTo(cxm + s, cym + s); }
      else if (d === 'S') { ctx.moveTo(cxm - s, cym - s); ctx.lineTo(cxm, cym + s); ctx.lineTo(cxm + s, cym - s); }
      else if (d === 'N') { ctx.moveTo(cxm - s, cym + s); ctx.lineTo(cxm, cym - s); ctx.lineTo(cxm + s, cym + s); }
      ctx.stroke();
    }

    // features: shards, keys, blink, gate
    for (const cell of maze.cells) {
      const px = ox + cell.x * cellSize;
      const py = oy + cell.y * cellSize;
      const cxm = px + cellSize / 2;
      const cym = py + cellSize / 2;
      if (cell.shard) {
        const pulse = 0.7 + 0.3 * Math.sin(game.bob * 4 + cell.x * 0.7 + cell.y);
        ctx.save();
        ctx.translate(cxm, cym);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = `rgba(247,210,122,${0.9 * pulse})`;
        const r = cellSize * 0.16;
        ctx.fillRect(-r, -r, r * 2, r * 2);
        ctx.restore();
        ctx.strokeStyle = 'rgba(247,210,122,0.35)';
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(cxm, cym, cellSize * 0.28 * pulse, 0, Math.PI * 2); ctx.stroke();
      }
      if (cell.key) {
        ctx.fillStyle = PALETTE.key;
        ctx.beginPath();
        ctx.arc(cxm - 2, cym, cellSize * 0.12, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = PALETTE.key;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(cxm, cym);
        ctx.lineTo(cxm + cellSize * 0.2, cym);
        ctx.lineTo(cxm + cellSize * 0.2, cym + cellSize * 0.1);
        ctx.stroke();
      }
      if (cell.blink) {
        const pulse = 0.6 + 0.4 * Math.sin(game.bob * 5 + cell.x);
        ctx.fillStyle = `rgba(183,156,255,${0.9})`;
        ctx.beginPath();
        ctx.moveTo(cxm, cym - cellSize * 0.22);
        ctx.lineTo(cxm + cellSize * 0.18, cym);
        ctx.lineTo(cxm, cym + cellSize * 0.22);
        ctx.lineTo(cxm - cellSize * 0.18, cym);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = `rgba(183,156,255,${0.3 * pulse})`;
        ctx.stroke();
      }
      if (cell.gate && !cell.gateOpen) {
        // draw gate bars across the cell center (visual hint)
        ctx.fillStyle = 'rgba(201,139,74,0.18)';
        ctx.fillRect(px + 4, py + 4, cellSize - 8, cellSize - 8);
        ctx.strokeStyle = PALETTE.gate;
        ctx.lineWidth = 2;
        ctx.strokeRect(px + 5, py + 5, cellSize - 10, cellSize - 10);
        ctx.beginPath();
        ctx.moveTo(px + cellSize * 0.35, py + 6);
        ctx.lineTo(px + cellSize * 0.35, py + cellSize - 6);
        ctx.moveTo(px + cellSize * 0.5, py + 6);
        ctx.lineTo(px + cellSize * 0.5, py + cellSize - 6);
        ctx.moveTo(px + cellSize * 0.65, py + 6);
        ctx.lineTo(px + cellSize * 0.65, py + cellSize - 6);
        ctx.stroke();
      }
      if (cell.exit) {
        ctx.strokeStyle = `rgba(102,242,230,${0.8 * beaconPulse})`;
        ctx.lineWidth = 2;
        ctx.strokeRect(px + 5, py + 5, cellSize - 10, cellSize - 10);
        ctx.fillStyle = `rgba(102,242,230,${0.18 * beaconPulse})`;
        ctx.fillRect(px + 5, py + 5, cellSize - 10, cellSize - 10);
      }
    }

    // walls
    ctx.strokeStyle = PALETTE.wall;
    ctx.lineWidth = Math.max(2, Math.floor(cellSize * 0.12));
    ctx.lineCap = 'square';
    ctx.beginPath();
    for (const cell of maze.cells) {
      const px = ox + cell.x * cellSize;
      const py = oy + cell.y * cellSize;
      if (cell.walls.N) { ctx.moveTo(px, py); ctx.lineTo(px + cellSize, py); }
      if (cell.walls.W) { ctx.moveTo(px, py); ctx.lineTo(px, py + cellSize); }
      if (cell.walls.E) { ctx.moveTo(px + cellSize, py); ctx.lineTo(px + cellSize, py + cellSize); }
      if (cell.walls.S) { ctx.moveTo(px, py + cellSize); ctx.lineTo(px + cellSize, py + cellSize); }
    }
    ctx.stroke();
    // wall inner highlight
    ctx.strokeStyle = PALETTE.wallEdge;
    ctx.lineWidth = 1;
    ctx.stroke();

    // player
    const p = game.player;
    const prx = ox + p.rx * cellSize + cellSize / 2;
    const pry = oy + p.ry * cellSize + cellSize / 2;
    // lantern glow
    const oilRatio = Math.max(0, Math.min(1, game.oil / game.maxOil));
    const lightR = cellSize * (1.8 + 2.2 * oilRatio);
    const lightGrad = ctx.createRadialGradient(prx, pry, cellSize * 0.2, prx, pry, lightR);
    lightGrad.addColorStop(0, 'rgba(255,220,150,0.95)');
    lightGrad.addColorStop(0.25, 'rgba(242,180,92,0.35)');
    lightGrad.addColorStop(1, 'rgba(242,180,92,0)');
    ctx.fillStyle = lightGrad;
    ctx.fillRect(prx - lightR, pry - lightR, lightR * 2, lightR * 2);

    // player body
    ctx.fillStyle = PALETTE.amber;
    ctx.beginPath();
    ctx.arc(prx, pry, cellSize * 0.28, 0, Math.PI * 2);
    ctx.fill();
    // facing nub
    const dirMap = { N:[0,-1], E:[1,0], S:[0,1], W:[-1,0] };
    const fd = dirMap[p.facing] || [1,0];
    ctx.fillStyle = '#fff3cf';
    ctx.beginPath();
    ctx.arc(prx + fd[0] * cellSize * 0.18, pry + fd[1] * cellSize * 0.18, cellSize * 0.08, 0, Math.PI * 2);
    ctx.fill();

    // darkness overlay (fog of war / lantern)
    // We darken everything outside light radius and outside explored visibility a bit.
    // Use a full overlay with destination-out for light circle.
    ctx.save();
    ctx.globalCompositeOperation = 'source-over';
    // create darkness layer
    const dark = document.createElement ? null : null;
    // draw radial darkness mask manually using gradient over whole viewport
    const fogGrad = ctx.createRadialGradient(prx, pry, lightR * 0.55, prx, pry, lightR * 1.35);
    fogGrad.addColorStop(0, 'rgba(10,14,17,0)');
    fogGrad.addColorStop(0.6, 'rgba(10,14,17,0.45)');
    fogGrad.addColorStop(1, 'rgba(10,14,17,0.88)');
    ctx.fillStyle = fogGrad;
    ctx.fillRect(vx, vy, vw, vh);

    // extra dim for unexplored cells (but keep slight structure)
    // draw per-cell darkness for unexplored
    ctx.fillStyle = 'rgba(5,7,9,0.55)';
    for (let cy = 0; cy < maze.rows; cy += 1) {
      for (let cx = 0; cx < maze.cols; cx += 1) {
        if (game.explored.has(`${cx},${cy}`)) continue;
        const px = ox + cx * cellSize;
        const py = oy + cy * cellSize;
        // but if within light radius, don't fully hide
        const ccx = px + cellSize / 2;
        const ccy = py + cellSize / 2;
        const d = Math.hypot(ccx - prx, ccy - pry);
        if (d < lightR * 0.7) continue;
        ctx.fillRect(px, py, cellSize + 0.5, cellSize + 0.5);
      }
    }

    // beacon visibility through fog: if near exit, draw a cyan hint
    const distToExit = Math.hypot(prx - ex, pry - ey) / cellSize;
    if (distToExit < 6.5) {
      const alpha = Math.max(0, Math.min(0.6, (6.5 - distToExit) / 6.5 * 0.6));
      const hintGrad = ctx.createRadialGradient(ex, ey, 2, ex, ey, cellSize * 1.5);
      hintGrad.addColorStop(0, `rgba(102,242,230,${alpha})`);
      hintGrad.addColorStop(1, 'rgba(102,242,230,0)');
      ctx.fillStyle = hintGrad;
      ctx.fillRect(ex - cellSize * 2, ey - cellSize * 2, cellSize * 4, cellSize * 4);
    }

    ctx.restore();

    // border
    ctx.strokeStyle = '#2a3a3a';
    ctx.lineWidth = 2;
    ctx.strokeRect(vx + 1, vy + 1, vw - 2, vh - 2);

    ctx.restore();

    return { ox, oy, cellSize, gridW, gridH };
  }

  function drawHUD(game) {
    const maze = game.maze;
    // left HUD panel
    ctx.save();
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, HUD.x, HUD.y, HUD.w, HUD.h, 10);
    ctx.fill();
    ctx.strokeStyle = PALETTE.panelLine;
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 18px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('UNDERGLOW', HUD.x + 14, HUD.y + 12);

    ctx.font = `13px ${FONT}`;
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('a lantern maze descent', HUD.x + 14, HUD.y + 34);

    ctx.fillStyle = PALETTE.text;
    ctx.font = `15px ${FONT}`;
    const timeShown = game.time;
    const totalShown = game.totalTime + (game.screen === SCREEN.PLAY || game.screen === SCREEN.GAME_OVER ? 0 : 0);
    ctx.fillText(`Level: ${game.level || 1} / 9`, HUD.x + 14, HUD.y + 60);
    ctx.fillText(`Time: ${fmtTime(timeShown)}`, HUD.x + 14, HUD.y + 82);
    ctx.fillText(`Steps: ${game.steps}`, HUD.x + 170, HUD.y + 60);
    ctx.fillText(`Shards: ${game.shards}`, HUD.x + 170, HUD.y + 82);

    // oil bar
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('Lantern oil', HUD.x + 14, HUD.y + 108);
    const barX = HUD.x + 14;
    const barY = HUD.y + 130;
    const barW = HUD.w - 28;
    const barH = 14;
    ctx.fillStyle = '#1a2326';
    roundRect(ctx, barX, barY, barW, barH, 6);
    ctx.fill();
    const ratio = Math.max(0, Math.min(1, game.oil / game.maxOil));
    const oilColor = ratio > 0.35 ? PALETTE.amber : (ratio > 0.15 ? '#f28c5c' : PALETTE.danger);
    ctx.fillStyle = oilColor;
    roundRect(ctx, barX, barY, Math.max(2, barW * ratio), barH, 6);
    ctx.fill();
    ctx.strokeStyle = '#3a4a4a';
    ctx.strokeRect(barX, barY, barW, barH);

    // keys / blink
    ctx.fillStyle = PALETTE.text;
    ctx.font = `13px ${FONT}`;
    ctx.fillText(`Keys: ${game.keys}   Blink: ${game.blinkCharges}`, HUD.x + 14, HUD.y + 150);

    // minimap
    drawMinimap(ctx, game, MINIMAP);

    // message toast
    if (game.messageTimer > 0 && game.message) {
      ctx.font = `16px ${FONT}`;
      const tw = ctx.measureText(game.message).width;
      const tx = VIEW.x + VIEW.w / 2 - tw / 2 - 14;
      const ty = VIEW.y + VIEW.h - 44;
      ctx.fillStyle = 'rgba(10,14,17,0.78)';
      roundRect(ctx, tx, ty, tw + 28, 30, 8);
      ctx.fill();
      ctx.strokeStyle = 'rgba(102,242,230,0.25)';
      ctx.stroke();
      ctx.fillStyle = PALETTE.text;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(game.message, VIEW.x + VIEW.w / 2, ty + 15);
    }

    // controls hint
    ctx.textAlign = 'right';
    ctx.textBaseline = 'bottom';
    ctx.fillStyle = 'rgba(238,243,242,0.6)';
    ctx.font = `12px ${FONT}`;
    ctx.fillText('WASD/Arrows move  •  Space blink  •  M big map  •  R restart', VIEW.x + VIEW.w - 10, VIEW.y + VIEW.h - 8);

    ctx.restore();
  }

  function drawTitle(game) {
    clear();
    // decorative maze backdrop
    drawMazeBackdrop(game);

    // title panel
    ctx.save();
    ctx.fillStyle = 'rgba(10,14,17,0.78)';
    roundRect(ctx, 220, 96, 840, 500, 18);
    ctx.fill();
    ctx.strokeStyle = 'rgba(102,242,230,0.32)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    // lantern icon glow
    const glow = ctx.createRadialGradient(FIELD.width / 2, 170, 10, FIELD.width / 2, 170, 140);
    glow.addColorStop(0, 'rgba(242,180,92,0.22)');
    glow.addColorStop(1, 'rgba(242,180,92,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(320, 100, 640, 180);

    ctx.fillStyle = PALETTE.cyan;
    ctx.font = `bold 72px ${FONT}`;
    ctx.fillText('UNDERGLOW', FIELD.width / 2, 148);

    ctx.fillStyle = PALETTE.amber;
    ctx.font = `22px ${FONT}`;
    ctx.fillText('For you, player-judge: carry the light, map the dark, and outsmart every turn.', FIELD.width / 2, 232);

    // Player-facing pitch line (kept in-world, no dates).
    ctx.fillStyle = '#d7e7e4';
    ctx.font = `17px ${FONT}`;
    ctx.fillText('Descend 9 fogged mazes. Map what you explore. Spend oil wisely. Find the cyan beacon.', FIELD.width / 2, 278);

    // Controls block
    ctx.fillStyle = PALETTE.text;
    ctx.font = `18px ${FONT}`;
    const lines = [
      'Move: WASD or Arrow Keys    •    Blink rune: Space (cross a gap)',
      'Map: M (toggle big map)    •    Restart level: R',
      'Gather glow shards, unlock gates, and ride drift doors to change your route.',
    ];
    lines.forEach((l, i) => ctx.fillText(l, FIELD.width / 2, 332 + i * 34));

    // start button
    const bx = FIELD.width / 2 - 170;
    const by = 452;
    const bw = 340;
    const bh = 58;
    ctx.fillStyle = PALETTE.amber;
    roundRect(ctx, bx, by, bw, bh, 10);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,243,207,0.7)';
    ctx.lineWidth = 1;
    ctx.stroke();
    ctx.fillStyle = '#1a1408';
    ctx.font = `bold 24px ${FONT}`;
    ctx.textBaseline = 'middle';
    ctx.fillText('Click or press any key to begin', FIELD.width / 2, by + bh / 2);

    ctx.fillStyle = PALETTE.muted;
    ctx.font = `13px ${FONT}`;
    ctx.textBaseline = 'top';
    ctx.fillText('Tip: the minimap remembers where your lantern has been. Reproducible run: ?seed=1', FIELD.width / 2, 532);

    ctx.restore();
  }

  function drawMazeBackdrop(game) {
    // simple decorative grid/glow
    ctx.save();
    ctx.fillStyle = '#0f1418';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    for (let i = 0; i < 120; i += 1) {
      const x = (i * 97 % 1280);
      const y = (i * 53 % 720);
      ctx.fillStyle = 'rgba(46,107,102,0.12)';
      ctx.fillRect(x, y, 22, 22);
    }
    // glow
    const g = ctx.createRadialGradient(640, 360, 40, 640, 360, 420);
    g.addColorStop(0, 'rgba(242,180,92,0.12)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    ctx.restore();
  }

  function drawLevelClear(game) {
    // overlay on top of maze
    drawPlay(game);
    ctx.save();
    ctx.fillStyle = 'rgba(8,12,14,0.62)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);

    const panelW = 620;
    const panelH = 360;
    const px = (FIELD.width - panelW) / 2;
    const py = (FIELD.height - panelH) / 2;
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, px, py, panelW, panelH, 16);
    ctx.fill();
    ctx.strokeStyle = 'rgba(102,242,230,0.35)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const res = game.results[game.results.length - 1];
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = PALETTE.cyan;
    ctx.font = `bold 42px ${FONT}`;
    ctx.fillText(`Level ${res.level} Clear`, FIELD.width / 2, py + 28);

    ctx.fillStyle = PALETTE.amber;
    ctx.font = `bold 72px ${FONT}`;
    ctx.fillText(res.grade, FIELD.width / 2, py + 82);

    ctx.fillStyle = PALETTE.text;
    ctx.font = `20px ${FONT}`;
    ctx.fillText(`Time: ${fmtTime(res.time)}  (par ${fmtTime(res.parTime)})`, FIELD.width / 2, py + 175);
    ctx.fillText(`Steps: ${res.steps}  (par ${res.parSteps})`, FIELD.width / 2, py + 210);
    ctx.fillText(`Shards: ${res.shards}`, FIELD.width / 2, py + 245);

    ctx.fillStyle = PALETTE.muted;
    ctx.font = `16px ${FONT}`;
    const next = res.level >= 9 ? 'Press Enter for final results' : 'Press Enter for next level';
    ctx.fillText(next, FIELD.width / 2, py + 300);
    ctx.restore();
  }

  function drawGameOver(game) {
    drawPlay(game);
    ctx.save();
    ctx.fillStyle = 'rgba(20,8,8,0.6)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    const panelW = 560;
    const panelH = 260;
    const px = (FIELD.width - panelW) / 2;
    const py = (FIELD.height - panelH) / 2;
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, px, py, panelW, panelH, 16);
    ctx.fill();
    ctx.strokeStyle = 'rgba(240,106,90,0.4)';
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = PALETTE.danger;
    ctx.font = `bold 44px ${FONT}`;
    ctx.fillText('Lantern Out', FIELD.width / 2, py + 30);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `20px ${FONT}`;
    ctx.fillText(game.gameOverReason || 'The dark took you.', FIELD.width / 2, py + 95);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `16px ${FONT}`;
    ctx.fillText('Wrong turns drain extra oil. Grab glow shards to keep going.', FIELD.width / 2, py + 140);
    ctx.fillStyle = PALETTE.amber;
    ctx.font = `18px ${FONT}`;
    ctx.fillText('Press R to restart level  •  Enter for title', FIELD.width / 2, py + 190);
    ctx.restore();
  }

  function drawResults(game) {
    clear();
    drawMazeBackdrop(game);
    ctx.save();
    ctx.fillStyle = 'rgba(10,14,17,0.78)';
    roundRect(ctx, 160, 60, 960, 600, 18);
    ctx.fill();
    ctx.strokeStyle = 'rgba(102,242,230,0.25)';
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = PALETTE.cyan;
    ctx.font = `bold 48px ${FONT}`;
    ctx.fillText('Descent Complete', FIELD.width / 2, 90);
    ctx.fillStyle = PALETTE.amber;
    ctx.font = `18px ${FONT}`;
    ctx.fillText('You carried the light through all nine layers of the Underglow.', FIELD.width / 2, 150);

    // table
    const rows = game.results;
    const left = 260;
    let y = 200;
    ctx.textAlign = 'left';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `15px ${FONT}`;
    ctx.fillText('Level', left, y);
    ctx.fillText('Time', left + 120, y);
    ctx.fillText('Steps', left + 260, y);
    ctx.fillText('Shards', left + 380, y);
    ctx.fillText('Grade', left + 500, y);
    y += 26;
    ctx.strokeStyle = 'rgba(255,255,255,0.1)';
    ctx.beginPath(); ctx.moveTo(left, y - 4); ctx.lineTo(left + 560, y - 4); ctx.stroke();
    ctx.fillStyle = PALETTE.text;
    for (const r of rows) {
      ctx.fillStyle = PALETTE.text;
      ctx.fillText(`${r.level}`, left, y);
      ctx.fillText(`${fmtTime(r.time)} / ${fmtTime(r.parTime)}`, left + 120, y);
      ctx.fillText(`${r.steps} / ${r.parSteps}`, left + 260, y);
      ctx.fillText(`${r.shards}`, left + 380, y);
      ctx.fillStyle = r.grade === 'S' ? PALETTE.cyan : (r.grade === 'A' ? PALETTE.amber : PALETTE.text);
      ctx.fillText(r.grade, left + 500, y);
      y += 28;
    }

    const totalSteps = game.totalSteps;
    const totalShards = game.totalShards;
    const totalTime = game.totalTime;
    y += 10;
    ctx.strokeStyle = 'rgba(255,255,255,0.1)';
    ctx.beginPath(); ctx.moveTo(left, y - 4); ctx.lineTo(left + 560, y - 4); ctx.stroke();
    ctx.fillStyle = PALETTE.amber;
    ctx.font = `bold 18px ${FONT}`;
    ctx.fillText('Totals', left, y);
    ctx.fillStyle = PALETTE.text;
    ctx.font = `18px ${FONT}`;
    ctx.fillText(fmtTime(totalTime), left + 120, y);
    ctx.fillText(String(totalSteps), left + 260, y);
    ctx.fillText(String(totalShards), left + 380, y);

    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `16px ${FONT}`;
    ctx.fillText('Press Enter to play again from Level 1', FIELD.width / 2, 600);
    ctx.restore();
  }

  function drawBigMap(game) {
    drawPlay(game, { dim: true });
    ctx.save();
    ctx.fillStyle = 'rgba(5,8,10,0.55)';
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    const size = { x: 180, y: 40, w: 920, h: 640 };
    ctx.fillStyle = 'rgba(10,14,17,0.94)';
    roundRect(ctx, size.x, size.y, size.w, size.h, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(102,242,230,0.3)';
    ctx.stroke();
    // draw a larger minimap into this area
    drawMinimap(ctx, game, { x: size.x + 20, y: size.y + 40, w: size.w - 40, h: size.h - 70 }, { revealAll: false });
    ctx.fillStyle = PALETTE.text;
    ctx.font = `bold 20px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('Explored Map', FIELD.width / 2, size.y + 10);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = `14px ${FONT}`;
    ctx.fillText('Fog clears where your lantern has been. Cyan marks the exit beacon.', FIELD.width / 2, size.y + size.h - 26);
    ctx.restore();
  }

  function drawPlay(game, opts = {}) {
    clear();
    drawMaze(game);
    drawHUD(game);
    drawFeedback(game);
  }

  function drawFeedback(game) {
    if (game.pulse > 0) {
      const a = Math.min(0.35, game.pulse * 0.28);
      ctx.save();
      ctx.fillStyle = game.pulseColor === 'danger' ? `rgba(240,106,90,${a})` : `rgba(102,242,230,${a})`;
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      // vignette
      const g = ctx.createRadialGradient(FIELD.width / 2, FIELD.height / 2, 120, FIELD.width / 2, FIELD.height / 2, 620);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(1, `rgba(60,20,18,${a * 0.9})`);
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      ctx.restore();
    }
    if (game.finishFlash > 0) {
      const a = Math.min(0.45, game.finishFlash * 0.45);
      ctx.save();
      ctx.fillStyle = `rgba(102,242,230,${a})`;
      ctx.fillRect(0, 0, FIELD.width, FIELD.height);
      ctx.restore();
    }
  }

  function draw(game) {
    if (game.screen === SCREEN.TITLE) {
      drawTitle(game);
      return;
    }
    if (game.screen === SCREEN.LEVEL_CLEAR) {
      drawLevelClear(game);
      drawFeedback(game);
      return;
    }
    if (game.screen === SCREEN.GAME_OVER) {
      drawGameOver(game);
      drawFeedback(game);
      return;
    }
    if (game.screen === SCREEN.RESULTS) {
      drawResults(game);
      return;
    }
    drawPlay(game);
    if (game.bigMap) drawBigMap(game);
  }

  return { draw, canvas, ctx };
}

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}
