// Bootstrapping and screen flow for Underglow.
// Runs the game loop, wires input/audio, and supports deterministic ?shot= scenes.
import { FIELD, STEP } from './config.js';
import { createRandom } from './random.js';
import { createGame, startRun, update, restartLevel, advanceAfterClear, SCREEN } from './world.js';
import { createRenderer } from './render.js';
import { createInput } from './input.js';
import { createPlayerController, requestMove, requestBlink } from './player.js';
import { ensureAudio, sfxStep, sfxBump, sfxShard, sfxKey, sfxUnlock, sfxBlink, sfxWin, sfxDrain, sfxDrift, sfxWrongTurn } from './audio.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createRenderer(canvas);

function setStatus(text) {
  if (status) status.textContent = text;
}

function isUiClick(game, x, y) {
  // title start button area
  if (game.screen === SCREEN.TITLE) {
    const bx = FIELD.width / 2 - 140;
    const by = 440;
    const bw = 280;
    const bh = 56;
    return x >= bx && x <= bx + bw && y >= by && y <= by + bh;
  }
  return false;
}

function runShotMode(name) {
  const game = stageShot(name, seed);
  let painted = 0;
  function paint() {
    // size canvas for screenshot
    canvas.width = FIELD.width;
    canvas.height = FIELD.height;
    renderer.draw(game);
    painted += 1;
    if (painted < 2) {
      requestAnimationFrame(paint);
    } else {
      window.__shotReady = true;
      window.__shotName = name;
    }
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const game = createGame(seed);
  const ctrl = createPlayerController();
  let accumulator = 0;
  let last = performance.now();
  let audioReady = false;
  let started = false;

  function unlockAudio() {
    if (!audioReady) {
      ensureAudio();
      audioReady = true;
    }
  }

  function handleMove(dir) {
    unlockAudio();
    if (game.screen === SCREEN.TITLE) {
      startRun(game, seed);
      setStatus('Playing Underglow. Find the cyan beacon.');
      return;
    }
    if (game.screen !== SCREEN.PLAY) return;
    const beforeX = game.player.x;
    const beforeY = game.player.y;
    const res = requestMove(game, ctrl, dir);
    if (res.moved) {
      sfxStep();
      // queued move will sfx when it executes; we detect via events in update
    } else if (res.wall) {
      sfxBump();
    } else if (res.locked) {
      sfxBump();
    }
  }

  function handleBlink() {
    unlockAudio();
    if (game.screen === SCREEN.TITLE) {
      startRun(game, seed);
      setStatus('Playing Underglow. Find the cyan beacon.');
      return;
    }
    if (game.screen === SCREEN.PLAY) {
      const res = requestBlink(game, ctrl);
      if (res.ok) sfxBlink();
      else if (!res.buffered) sfxBump();
      return;
    }
    // On non-play screens, Space acts as confirm.
    handleConfirm();
  }

  function handleConfirm() {
    unlockAudio();
    if (game.screen === SCREEN.TITLE) {
      startRun(game, seed);
      started = true;
      setStatus('Playing Underglow. Find the cyan beacon.');
    } else if (game.screen === SCREEN.LEVEL_CLEAR) {
      advanceAfterClear(game);
      if (game.screen === SCREEN.RESULTS) {
        sfxWin();
        setStatus('Descent complete.');
      } else {
        setStatus(`Level ${game.level}.`);
      }
    } else if (game.screen === SCREEN.RESULTS) {
      startRun(game, seed);
      setStatus('New run started.');
    } else if (game.screen === SCREEN.GAME_OVER) {
      startRun(game, seed);
      setStatus('New run started.');
    }
  }

  function handleRestart() {
    unlockAudio();
    if (game.screen === SCREEN.PLAY || game.screen === SCREEN.GAME_OVER) {
      restartLevel(game);
      setStatus('Level restarted.');
    } else if (game.screen === SCREEN.RESULTS || game.screen === SCREEN.LEVEL_CLEAR) {
      startRun(game, seed);
      setStatus('Run restarted.');
    }
  }

  function handleToggleMap() {
    if (game.screen === SCREEN.PLAY) {
      game.bigMap = !game.bigMap;
    }
  }

  function handleEscape() {
    if (game.bigMap) { game.bigMap = false; return; }
    if (game.screen === SCREEN.PLAY) {
      // no pause screen; just toggle map off / noop
      game.bigMap = false;
    }
  }

  function handleClick(x, y) {
    unlockAudio();
    if (game.screen === SCREEN.TITLE) {
      // click anywhere on title starts (button is nice but be generous)
      startRun(game, seed);
      started = true;
      setStatus('Playing Underglow. Find the cyan beacon.');
      return;
    }
    if (game.screen === SCREEN.LEVEL_CLEAR) {
      advanceAfterClear(game);
      if (game.screen === SCREEN.RESULTS) sfxWin();
      return;
    }
    if (game.screen === SCREEN.RESULTS) {
      startRun(game, seed);
      return;
    }
    if (game.screen === SCREEN.GAME_OVER) {
      // click does nothing special; R restarts
    }
    // click minimap to toggle big map
    const mm = { x: 1010, y: 18, w: 252, h: 170 };
    if (x >= mm.x && x <= mm.x + mm.w && y >= mm.y && y <= mm.y + mm.h) {
      handleToggleMap();
    }
  }

  // Track held directions for smooth hold-to-move.
  const held = new Set();
  let holdTimer = 0;
  function getHeldDir() {
    let last = null;
    for (const v of held) last = v;
    return last;
  }

  createInput(canvas, {
    onMove: (dir) => {
      held.add(dir);
      handleMove(dir);
      holdTimer = 0.08; // short delay before auto-repeat, feels instant
    },
    onBlink: handleBlink,
    onConfirm: handleConfirm,
    onRestart: handleRestart,
    onToggleMap: handleToggleMap,
    onEscape: handleEscape,
    onClick: handleClick,
    onAnyKey: () => {
      unlockAudio();
      if (game.screen === SCREEN.TITLE) {
        startRun(game, seed);
        setStatus('Playing Underglow. Find the cyan beacon.');
      } else if (game.screen === SCREEN.RESULTS) {
        startRun(game, seed);
        setStatus('New run started.');
      } else if (game.screen === SCREEN.GAME_OVER) {
        // allow any key to relight from game over for convenience
        restartLevel(game);
        setStatus('Level restarted.');
      }
    },
  });

  window.addEventListener('keyup', (e) => {
    const map = { ArrowUp:'N', ArrowDown:'S', ArrowLeft:'W', ArrowRight:'E', w:'N', a:'W', s:'S', d:'E', W:'N', A:'W', S:'S', D:'E' };
    if (map[e.key]) held.delete(map[e.key]);
  });

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    accumulator += dt;

    // hold-to-move: when not moving, if a direction is held, step (auto-repeat)
    if (game.screen === SCREEN.PLAY && !game.move) {
      const dir = getHeldDir();
      if (dir) {
        holdTimer -= dt;
        if (holdTimer <= 0) {
          const res = requestMove(game, ctrl, dir);
          if (res.moved) sfxStep();
          holdTimer = 0.11; // repeat rate (snappy but grid-aligned)
        }
      } else {
        holdTimer = 0;
      }
    } else {
      holdTimer = 0.04;
    }

    while (accumulator >= STEP) {
      const beforeScreen = game.screen;
      const beforeWrong = game.wrongTurns;
      const beforeOil = game.oil;
      const result = update(game, STEP);
      accumulator -= STEP;
      // sfx based on events
      if (result && result.events) {
        for (const ev of result.events) {
          if (ev.type === 'shard') sfxShard();
          else if (ev.type === 'key') sfxKey();
          else if (ev.type === 'blink') sfxBlink();
          else if (ev.type === 'drift') sfxDrift();
          else if (ev.type === 'win') sfxWin();
          else if (ev.type === 'gameover') sfxDrain();
          else if (ev.type === 'step') sfxStep();
        }
      }
      // Wrong-turn feedback: subtle pulse already set in world; add sound.
      if (game.wrongTurns > beforeWrong && game.screen === SCREEN.PLAY) {
        sfxWrongTurn();
      }
      // detect gate unlock by message
      if (game.message === 'Gate unlocked.' && game.messageTimer > 0.95) sfxUnlock();
      if (beforeScreen !== game.screen) {
        if (game.screen === SCREEN.LEVEL_CLEAR) { /* win sfx already */ }
      }
    }

    renderer.draw(game);
  }

  setStatus('Underglow. Press Enter or click to start.');
  requestAnimationFrame(frame);
}

if (shot) {
  runShotMode(shot);
} else {
  runGame();
}
