const keysDown = new Set();

export function setupInput({ onDir, onBlink, onToggleMap, onRestart }) {
  window.addEventListener('keydown', (e) => {
    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'Space', 'KeyM', 'KeyR'].includes(code)) {
      e.preventDefault();
    }
    if (code === 'Space') { onBlink && onBlink(); return; }
    if (code === 'KeyM') { onToggleMap && onToggleMap(); return; }
    if (code === 'KeyR') { onRestart && onRestart(); return; }

    let dx = 0, dy = 0;
    if (code === 'ArrowUp' || code === 'KeyW') dy = -1;
    else if (code === 'ArrowDown' || code === 'KeyS') dy = 1;
    else if (code === 'ArrowLeft' || code === 'KeyA') dx = -1;
    else if (code === 'ArrowRight' || code === 'KeyD') dx = 1;
    else return;
    if (dx !== 0 || dy !== 0) onDir && onDir(dx, dy);
  }, { passive: false });
}