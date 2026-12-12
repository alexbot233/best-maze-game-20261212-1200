// Input wiring: keyboard + mouse. Produces intents for the main loop.
export function createInput(target, callbacks) {
  const keysDown = new Set();
  let lastDir = null;

  function dirFromKey(key) {
    if (key === 'ArrowUp' || key === 'w' || key === 'W') return 'N';
    if (key === 'ArrowDown' || key === 's' || key === 'S') return 'S';
    if (key === 'ArrowLeft' || key === 'a' || key === 'A') return 'W';
    if (key === 'ArrowRight' || key === 'd' || key === 'D') return 'E';
    return null;
  }

  function onKeyDown(e) {
    const dir = dirFromKey(e.key);
    if (dir) {
      e.preventDefault();
      keysDown.add(dir);
      lastDir = dir;
      callbacks.onMove && callbacks.onMove(dir);
    } else if (e.key === ' ' || e.code === 'Space') {
      e.preventDefault();
      callbacks.onBlink && callbacks.onBlink();
    } else if (e.key === 'm' || e.key === 'M') {
      e.preventDefault();
      callbacks.onToggleMap && callbacks.onToggleMap();
    } else if (e.key === 'r' || e.key === 'R') {
      e.preventDefault();
      callbacks.onRestart && callbacks.onRestart();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      callbacks.onConfirm && callbacks.onConfirm();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      callbacks.onEscape && callbacks.onEscape();
    } else {
      // Any other key can start/confirm from non-play screens (title wants "press any key").
      callbacks.onAnyKey && callbacks.onAnyKey(e.key);
    }
  }

  function onKeyUp(e) {
    const dir = dirFromKey(e.key);
    if (dir) keysDown.delete(dir);
  }

  function onPointerDown(e) {
    const rect = target.getBoundingClientRect();
    const scaleX = target.width / rect.width;
    const scaleY = target.height / rect.height;
    const x = (e.clientX - rect.left) * scaleX;
    const y = (e.clientY - rect.top) * scaleY;
    callbacks.onClick && callbacks.onClick(x, y);
  }

  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  target.addEventListener('pointerdown', onPointerDown);

  function currentDir() {
    // prefer last pressed that is still down
    if (lastDir && keysDown.has(lastDir)) return lastDir;
    // fallback to any held
    for (const d of ['N', 'E', 'S', 'W']) if (keysDown.has(d)) return d;
    return null;
  }

  function destroy() {
    window.removeEventListener('keydown', onKeyDown);
    window.removeEventListener('keyup', onKeyUp);
    target.removeEventListener('pointerdown', onPointerDown);
  }

  return { currentDir, destroy, keysDown };
}
