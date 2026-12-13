/**
 * player.js — Player movement with smooth tweened grid steps and input buffering.
 *
 * Movement is grid-based (one tile at a time) but visually interpolated so it
 * feels responsive. Input is buffered briefly so quick taps don't get lost.
 */

import { PLAYER_SPEED, INPUT_BUFFER_MS } from './config.js';

export function createPlayer(x, y) {
  return {
    // logical grid position (the tile the player occupies / is committed to)
    x,
    y,
    // visual position in tile units (can be fractional during tween)
    px: x,
    py: y,
    // movement state
    moving: false,
    fromX: x,
    fromY: y,
    toX: x,
    toY: y,
    progress: 0,
    // buffered input
    bufferedDir: null,
    bufferTime: 0,
    // facing for blink direction
    facing: { dx: 0, dy: 1 },
  };
}

export function setPlayerPos(player, x, y) {
  player.x = x;
  player.y = y;
  player.px = x;
  player.py = y;
  player.moving = false;
  player.fromX = x;
  player.fromY = y;
  player.toX = x;
  player.toY = y;
  player.progress = 0;
  player.bufferedDir = null;
  player.bufferTime = 0;
}

export function bufferInput(player, dir, nowMs) {
  player.bufferedDir = { dx: dir.dx, dy: dir.dy };
  player.bufferTime = nowMs;
}

export function clearBuffer(player) {
  player.bufferedDir = null;
  player.bufferTime = 0;
}

export function updatePlayer(player, dt, nowMs, tryMove) {
  // dt in seconds
  if (!player.moving) {
    // try buffered input first
    if (player.bufferedDir && (nowMs - player.bufferTime) <= INPUT_BUFFER_MS) {
      const dir = player.bufferedDir;
      const moved = tryMove(dir.dx, dir.dy);
      if (moved) {
        player.bufferedDir = null;
      } else {
        // keep buffer alive briefly; it will expire naturally
      }
    }
  }

  if (player.moving) {
    player.progress += PLAYER_SPEED * dt;
    if (player.progress >= 1) {
      player.progress = 1;
      player.px = player.toX;
      player.py = player.toY;
      player.x = player.toX;
      player.y = player.toY;
      player.moving = false;
      // After finishing a step, immediately try buffered input for responsiveness
      if (player.bufferedDir && (nowMs - player.bufferTime) <= INPUT_BUFFER_MS + 60) {
        const dir = player.bufferedDir;
        const moved = tryMove(dir.dx, dir.dy);
        if (moved) player.bufferedDir = null;
      }
    } else {
      // ease-out for a snappy feel
      const t = easeOutQuad(player.progress);
      player.px = player.fromX + (player.toX - player.fromX) * t;
      player.py = player.fromY + (player.toY - player.fromY) * t;
    }
  }
}

export function startStep(player, dx, dy) {
  player.moving = true;
  player.fromX = player.x;
  player.fromY = player.y;
  player.toX = player.x + dx;
  player.toY = player.y + dy;
  player.progress = 0;
  player.facing = { dx, dy };
}

function easeOutQuad(t) {
  return 1 - (1 - t) * (1 - t);
}
