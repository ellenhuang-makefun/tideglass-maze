// Tideglass Maze entry point: fixed-step game loop, screen flow, and
// staged screenshot scenes (?shot=cover|title|deep|victory) that pose
// the real game mid-run so its screenshots show a run in progress.
import { createGame, startRun, updateGame, setWaypoint, buildLevel, cellCenter } from './world.js';
import { drawGame, screenToCell } from './render.js';
import { createInput, consumePulse } from './input.js';
import { playEvent, ensureAudio } from './audio.js';
import { cellKey } from './maze.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const game = createGame();
window.__tideglass = game;

function exploreAround(level, cell, radius) {
  for (let dy = -radius; dy <= radius; dy += 1) {
    for (let dx = -radius; dx <= radius; dx += 1) {
      const nx = cell.x + dx; const ny = cell.y + dy;
      if (nx < 0 || ny < 0 || nx >= level.maze.cols || ny >= level.maze.rows) continue;
      if (dx * dx + dy * dy <= radius * radius) {
        level.explored.add(cellKey(level.maze.cols, nx, ny));
      }
    }
  }
}

// Pose a believable mid-run state: keeper partway along the solution,
// chalk map filled behind them, pearls gathered, wisps closing in.
function stageRun(levelIndex, fraction) {
  game.levelIndex = levelIndex;
  game.level = buildLevel(levelIndex);
  game.mode = 'playing';
  const level = game.level;
  const at = Math.floor(level.solution.length * fraction);
  for (let i = 0; i <= at; i += 1) exploreAround(level, level.solution[i], 3);
  const cell = level.solution[at];
  const pos = cellCenter(cell);
  level.player.x = pos.x; level.player.y = pos.y;
  level.lastCell = cell;
  level.steps = at + 14;
  level.timeLeft = Math.floor(level.spec.seconds * 0.58);
  level.keysHeld = 1;
  level.pulses = 2;
  level.pulseFx = 0.35;
  let taken = 0;
  for (const pearl of level.pearls) {
    if (taken < Math.floor(level.pearls.length / 2)
      && level.explored.has(cellKey(level.maze.cols, pearl.cell.x, pearl.cell.y))) {
      pearl.taken = true; taken += 1;
    }
  }
  level.pearlsGot = taken;
  game.score = 850 + levelIndex * 640 + taken * 100;
  game.hearts = 5;
  game.totalSteps = level.steps + levelIndex * 90;
  game.totalTime = 96 + levelIndex * 130;
  const ahead = level.solution[Math.min(level.solution.length - 1, at + 7)];
  if (level.wisps[0]) {
    const wp = cellCenter(ahead);
    level.wisps[0].x = wp.x; level.wisps[0].y = wp.y;
    exploreAround(level, ahead, 2);
  }
  level.message = 'Pearl gathered. The WAY OUT glows beyond the gate.';
  level.messageT = 99;
}

function stageShot(name) {
  if (name === 'cover') stageRun(1, 0.52);
  else if (name === 'deep') stageRun(3, 0.62);
  else if (name === 'title') { stageRun(0, 0.3); game.mode = 'title'; }
  else if (name === 'victory') {
    stageRun(4, 0.97);
    game.mode = 'victory';
    game.score = 6840;
    game.totalTime = 612;
    game.totalSteps = 431;
  }
}

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
if (shot) stageShot(shot);

const input = createInput(canvas, (x, y) => {
  ensureAudio();
  if (game.mode === 'title' || game.mode === 'gameover' || game.mode === 'victory') {
    if (!shot) startRun(game);
    return;
  }
  const cell = screenToCell(game, x, y);
  if (cell) setWaypoint(game, cell);
}, (key) => {
  ensureAudio();
  if (key === 'enter' && game.mode !== 'playing' && game.mode !== 'levelclear' && !shot) {
    startRun(game);
  }
  if (key === 'm') game.muted = !game.muted;
  if (key === 'r' && game.mode === 'playing') startRun(game);
});

let last = performance.now();
let accumulator = 0;
const STEP = 1 / 60;

function frame(nowMs) {
  const now = nowMs / 1000;
  let dt = Math.min(0.1, (nowMs - last) / 1000);
  last = nowMs;
  if (!shot) {
    accumulator += dt;
    while (accumulator >= STEP) {
      const stepInput = { x: input.x, y: input.y, dash: input.dash, pulse: consumePulse(input) };
      const event = updateGame(game, stepInput, STEP);
      if (event) playEvent(event, game.muted);
      accumulator -= STEP;
    }
  }
  drawGame(ctx, game, shot ? 12.5 : now);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
