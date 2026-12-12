// Player movement controller: turns input intentions into grid steps with buffering.
// Actual rules (collision, oil, pickups) live in world.js; this module owns the feel:
// when a step is in progress, one direction is buffered so movement answers instantly.
import { tryMove, tryBlink } from './world.js';

export function createPlayerController() {
  return {
    buffered: null, // dir name or 'BLINK'
  };
}

export function requestMove(game, ctrl, dirName) {
  // If already moving, buffer latest direction (feels responsive).
  if (game.move) {
    ctrl.buffered = dirName;
    return { buffered: true };
  }
  const res = tryMove(game, dirName);
  return res;
}

export function requestBlink(game, ctrl) {
  if (game.move) {
    ctrl.buffered = 'BLINK';
    return { buffered: true };
  }
  return tryBlink(game);
}

export function flushBuffered(game, ctrl) {
  if (game.move || !ctrl.buffered) return null;
  const next = ctrl.buffered;
  ctrl.buffered = null;
  if (next === 'BLINK') return tryBlink(game);
  return tryMove(game, next);
}

// Utility used by input/aiming logic to convert a pointer delta into a facing direction.
export function facingFromDelta(dx, dy) {
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 'E' : 'W';
  if (dy !== 0) return dy > 0 ? 'S' : 'N';
  return null;
}
