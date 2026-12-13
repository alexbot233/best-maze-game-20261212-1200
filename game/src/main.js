import { CANVAS_W, CANVAS_H, GAME_TITLE, LEVELS, PARS } from './config.js';
import { createRun, makeLevelState, tryStepPlayer, tryBlink, gradeForLevel } from './world.js';
import { createPlayer, setPlayerPos, startStep, bufferInput, updatePlayer } from './player.js';
import { renderGame } from './render.js';
import { setupInput } from './input.js';
import { getShotState } from './shots.js';
import * as audio from './audio.js';

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

const elTitle = document.getElementById('screenTitle');
const elHud = document.getElementById('hud');
const elLevelEnd = document.getElementById('screenLevelEnd');
const elResults = document.getElementById('screenResults');

const hudLevel = document.getElementById('hudLevel');
const hudTime = document.getElementById('hudTime');
const hudSteps = document.getElementById('hudSteps');
const hudShards = document.getElementById('hudShards');
const hudOil = document.getElementById('hudOilFill');
const hudBlink = document.getElementById('hudBlink');

let mode = 'title'; // title | play | levelEnd | results
let run = null;
let state = null;
let player = null;
let lastTs = 0;
let bigMap = false;

function formatTime(ms) {
  const total = Math.max(0, Math.floor(ms / 100));
  const tenths = total % 10;
  const sec = Math.floor(total / 10) % 60;
  const min = Math.floor(total / 600);
  return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}.${tenths}`;
}

function showScreen(which) {
  elTitle.classList.toggle('hidden', which !== 'title');
  elHud.classList.toggle('hidden', which === 'title' || which === 'results');
  elLevelEnd.classList.toggle('hidden', which !== 'levelEnd');
  elResults.classList.toggle('hidden', which !== 'results');
}

function startGame(seed) {
  audio.unlockAudio();
  run = createRun(seed || '1');
  run.levelIndex = 0;
  loadLevel();
  mode = 'play';
  showScreen('play');
}

function loadLevel() {
  state = makeLevelState(run, run.levelIndex);
  player = createPlayer(state.level.start.x, state.level.start.y);
  lastTs = performance.now();
}

function restartLevel() {
  if (!run) return;
  audio.unlockAudio();
  state = makeLevelState(run, run.levelIndex);
  player = createPlayer(state.level.start.x, state.level.start.y);
}

function tryMove(dx, dy) {
  if (!state || !player || state.status !== 'playing') return false;
  const res = tryStepPlayer(state, player.x, player.y, dx, dy);
  if (!res.moved) {
    if (res.reason === 'unlock') audio.sfxUnlock();
    else if (res.reason === 'locked') audio.sfxBump();
    else if (res.reason === 'drift') audio.sfxBump();
    else audio.sfxBump();
    return false;
  }
  startStep(player, dx, dy);
  audio.sfxStep();
  // check pickups by comparing (simple): if shard picked up, sfx
  // We infer: oil increased a lot? easier: just play occasionally; do a quick check
  return true;
}

function doBlink() {
  if (!state || !player) return;
  const res = tryBlink(state, player.x, player.y, player.facing.x || 0, player.facing.y || 1);
  if (res && res.nx !== undefined) {
    setPlayerPos(player, res.nx, res.ny);
    audio.sfxBlink();
  }
}

setupInput({
  onDir: (dx, dy) => {
    if (mode !== 'play') return;
    bufferInput(player, { dx, dy }, performance.now());
  },
  onBlink: () => {
    if (mode !== 'play') return;
    doBlink();
  },
  onToggleMap: () => { bigMap = !bigMap; },
  onRestart: () => {
    if (mode === 'play') restartLevel();
  }
});

document.getElementById('btnStart').addEventListener('click', () => {
  const seed = (document.getElementById('seedInput').value || '1').trim();
  startGame(seed);
});

document.getElementById('btnRestartLevel').addEventListener('click', () => restartLevel());

document.getElementById('btnNextLevel').addEventListener('click', () => {
  if (!run || !state) return;
  run.totalTimeMs += state.levelTimeMs;
  run.totalSteps += state.levelSteps;
  run.totalShards += state.levelShards;
  run.results.push({
    level: run.levelIndex + 1,
    timeMs: state.levelTimeMs,
    steps: state.levelSteps,
    shards: state.levelShards,
    grade: gradeForLevel(run.levelIndex, state.levelTimeMs, state.levelSteps)
  });
  run.levelIndex++;
  if (run.levelIndex >= LEVELS) {
    mode = 'results';
    showResults();
    showScreen('results');
  } else {
    loadLevel();
    mode = 'play';
    showScreen('play');
  }
});

document.getElementById('btnPlayAgain').addEventListener('click', () => {
  mode = 'title';
  showScreen('title');
});

function showResults() {
  const el = document.getElementById('resultsList');
  el.innerHTML = '';
  let totalTime = run.totalTimeMs;
  let totalSteps = run.totalSteps;
  let totalShards = run.totalShards;
  for (const r of run.results) {
    const div = document.createElement('div');
    div.className = 'result-row';
    div.textContent = `L${r.level}: ${formatTime(r.timeMs)}  ${r.steps} steps  ${r.shards} shards  Grade ${r.grade}`;
    el.appendChild(div);
  }
  const sum = document.createElement('div');
  sum.className = 'result-sum';
  sum.textContent = `Total: ${formatTime(totalTime)}  ${totalSteps} steps  ${totalShards} shards`;
  el.appendChild(sum);
}

function updateHud() {
  if (!state) return;
  hudLevel.textContent = `Level ${run.levelIndex + 1}/${LEVELS}`;
  hudTime.textContent = formatTime(state.levelTimeMs + run.totalTimeMs * 0); // show level time
  hudSteps.textContent = `${state.levelSteps}`;
  hudShards.textContent = `${state.levelShards}`;
  const oilPct = Math.max(0, Math.min(100, (state.oil / state.oilMax) * 100));
  hudOil.style.width = oilPct + '%';
  hudBlink.textContent = `Blink: ${state.blinkCharges}`;
}

function loop(ts) {
  const dt = Math.min(0.05, (ts - lastTs) / 1000);
  lastTs = ts;

  if (mode === 'play' && state && player) {
    state.levelTimeMs += dt * 1000;
    // try to execute movement via tryMove callback logic is handled by buffer+update
    updatePlayer(player, dt, performance.now(), (dx, dy) => {
      const res = tryStepPlayer(state, player.x, player.y, dx, dy);
      if (!res.moved) {
        if (res.reason === 'unlock') audio.sfxUnlock();
        else audio.sfxBump();
        return false;
      }
      startStep(player, dx, dy);
      audio.sfxStep();
      return true;
    });

    if (state.status === 'won') {
      audio.sfxWin();
      mode = 'levelEnd';
      showLevelEnd();
      showScreen('levelEnd');
    } else if (state.status === 'dead') {
      audio.sfxDry();
      // restart level but keep total time
      restartLevel();
    }
    updateHud();
  }

  // render
  ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);
  if (state && player) {
    renderGame(ctx, state, player, performance.now(), { bigMap });
  } else {
    renderGame(ctx, null, null, performance.now(), { bigMap });
  }

  requestAnimationFrame(loop);
}

function showLevelEnd() {
  const g = gradeForLevel(run.levelIndex, state.levelTimeMs, state.levelSteps);
  document.getElementById('levelEndTitle').textContent = `Level ${run.levelIndex + 1} Clear`;
  document.getElementById('levelEndStats').textContent =
    `Time: ${formatTime(state.levelTimeMs)}  Steps: ${state.levelSteps}  Shards: ${state.levelShards}  Grade: ${g}`;
}

// Shot mode
(function init() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (shot) {
    const seed = params.get('seed') || '1';
    const shotState = getShotState(shot, seed);
    mode = shotState.mode;
    run = shotState.run;
    state = shotState.state;
    player = shotState.player;
    if (shot === 'map') bigMap = true;
    showScreen(mode === 'title' ? 'title' : (mode === 'results' ? 'results' : 'play'));
    if (mode === 'results') showResults();
    if (shot === 'end') { showLevelEnd(); showScreen('levelEnd'); mode = 'levelEnd'; }
    // render once
    renderGame(ctx, state, player, performance.now());
    updateHud();
    requestAnimationFrame(loop);
    return;
  }
  showScreen('title');
  requestAnimationFrame(loop);
})();