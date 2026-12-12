// World state and rules for Tideglass Maze. Pure logic, no drawing:
// the renderer reads this state, the playtest drives it headlessly.
import { LEVELS, TILE, PLAYER_R, PLAYER_SPEED, DASH_SPEED, WISP_R, SCORE } from './config.js';
import { generateMaze, findPath, distanceField, cellKey } from './maze.js';

export function cellCenter(cell) {
  return { x: (cell.x + 0.5) * TILE, y: (cell.y + 0.5) * TILE };
}

export function cellAt(maze, px, py) {
  const x = Math.max(0, Math.min(maze.cols - 1, Math.floor(px / TILE)));
  const y = Math.max(0, Math.min(maze.rows - 1, Math.floor(py / TILE)));
  return maze.cells[y][x];
}

function pickSpread(maze, candidates, count, rand) {
  const pool = [...candidates];
  const picked = [];
  while (picked.length < count && pool.length > 0) {
    pool.sort((a, b) => {
      const da = picked.length ? Math.min(...picked.map((p) => Math.abs(p.x - a.x) + Math.abs(p.y - a.y))) : 99;
      const db = picked.length ? Math.min(...picked.map((p) => Math.abs(p.x - b.x) + Math.abs(p.y - b.y))) : 99;
      return db - da;
    });
    const idx = Math.floor(rand() * Math.min(4, pool.length));
    picked.push(pool.splice(idx, 1)[0]);
  }
  return picked;
}

export function buildLevel(index) {
  const spec = LEVELS[index];
  const maze = generateMaze(spec.cols, spec.rows, spec.seed);
  const start = maze.cells[0][0];
  const dist = distanceField(maze, start);
  let exit = start; let best = -1;
  for (const row of maze.cells) for (const cell of row) {
    const d = dist.get(cellKey(spec.cols, cell.x, cell.y)) || 0;
    if (d > best) { best = d; exit = cell; }
  }
  const solution = findPath(maze, start, exit) || [start, exit];
  // Brass gates sit on the solution route, spread along its length.
  const gates = [];
  for (let i = 0; i < spec.keys; i += 1) {
    const at = Math.floor(((i + 1) / (spec.keys + 1)) * (solution.length - 2)) + 1;
    const cell = solution[Math.min(at, solution.length - 2)];
    if (cell !== start && cell !== exit && !gates.some((g) => g.cell === cell)) {
      gates.push({ cell, open: false });
    }
  }
  const gateCells = new Set(gates.map((g) => cellKey(spec.cols, g.cell.x, g.cell.y)));
  // Keys live in the region reachable without crossing a gate, so the
  // level is always solvable: fetch a key, then open the way onward.
  const reachable = distanceField(maze, start, (next) => gateCells.has(cellKey(spec.cols, next.x, next.y)));
  const keySpots = [];
  for (const row of maze.cells) for (const cell of row) {
    const d = reachable.get(cellKey(spec.cols, cell.x, cell.y));
    if (d !== undefined && d >= 4 && cell !== exit) keySpots.push(cell);
  }
  keySpots.sort((a, b) => (reachable.get(cellKey(spec.cols, b.x, b.y)) || 0)
    - (reachable.get(cellKey(spec.cols, a.x, a.y)) || 0));
  const keys = pickSpread(maze, keySpots.slice(0, 24), gates.length, maze.rand)
    .map((cell) => ({ cell, taken: false }));
  const used = new Set([cellKey(spec.cols, 0, 0), cellKey(spec.cols, exit.x, exit.y),
    ...gateCells, ...keys.map((k) => cellKey(spec.cols, k.cell.x, k.cell.y))]);
  const free = [];
  for (const row of maze.cells) for (const cell of row) {
    if (!used.has(cellKey(spec.cols, cell.x, cell.y))) free.push(cell);
  }
  const pearls = pickSpread(maze, free, spec.pearls, maze.rand)
    .map((cell, i) => ({ cell, taken: false, phase: i * 1.7 }));
  const farCells = free.filter((c) => (dist.get(cellKey(spec.cols, c.x, c.y)) || 0) > best * 0.55);
  const wisps = pickSpread(maze, farCells, spec.wisps, maze.rand).map((cell, i) => ({
    x: cellCenter(cell).x, y: cellCenter(cell).y, path: [], repath: i * 0.17,
    stun: 0, speed: 50 + index * 5 + i * 3, phase: i * 2.3, patrol: null, hunting: false,
  }));
  const startPx = cellCenter(start);
  return {
    index, spec, maze, start, exit, solution, gates, keys, pearls, wisps,
    player: { x: startPx.x, y: startPx.y, vx: 0, vy: 0, face: 1, moving: 0 },
    explored: new Set(), timeLeft: spec.seconds, steps: 0, lastCell: start,
    keysHeld: 0, pearlsGot: 0, pulses: 3, pulseCd: 0, pulseFx: 0,
    stamina: 1, invuln: 0, waypoint: null, message: '', messageT: 0,
  };
}

export function createGame() {
  return {
    mode: 'title', levelIndex: 0, level: buildLevel(0),
    score: 0, hearts: 5, totalTime: 0, totalSteps: 0, bannerT: 0,
    lastBonus: 0, shake: 0, muted: false,
  };
}

export function startRun(game) {
  game.mode = 'playing';
  game.levelIndex = 0;
  game.level = buildLevel(0);
  game.score = 0; game.hearts = 5; game.totalTime = 0; game.totalSteps = 0;
  say(game.level, 'Find the glowing tide-gate. Follow the pearls.');
}

export function say(level, text) {
  level.message = text;
  level.messageT = 3.2;
}

function gateAt(level, cell) {
  return level.gates.find((g) => !g.open && g.cell === cell) || null;
}

// Wall rectangles around a cell, used for circle collision.
function wallRects(level, cell) {
  const rects = [];
  const x0 = cell.x * TILE; const y0 = cell.y * TILE; const t = 7;
  if (cell.walls.n) rects.push({ x: x0 - t, y: y0 - t, w: TILE + 2 * t, h: 2 * t });
  if (cell.walls.s) rects.push({ x: x0 - t, y: y0 + TILE - t, w: TILE + 2 * t, h: 2 * t });
  if (cell.walls.w) rects.push({ x: x0 - t, y: y0 - t, w: 2 * t, h: TILE + 2 * t });
  if (cell.walls.e) rects.push({ x: x0 + TILE - t, y: y0 - t, w: 2 * t, h: TILE + 2 * t });
  return rects;
}

function collides(level, px, py, radius, fromX, fromY) {
  const cell = cellAt(level.maze, px, py);
  // A shut brass gate blocks entry to its cell, never exit from it.
  const gateHere = gateAt(level, cell);
  if (gateHere && cellAt(level.maze, fromX, fromY) !== cell) return true;
  for (let dy = -1; dy <= 1; dy += 1) for (let dx = -1; dx <= 1; dx += 1) {
    const nx = cell.x + dx; const ny = cell.y + dy;
    if (nx < 0 || ny < 0 || nx >= level.maze.cols || ny >= level.maze.rows) continue;
    const near = level.maze.cells[ny][nx];
    for (const r of wallRects(level, near)) {
      const cx = Math.max(r.x, Math.min(px, r.x + r.w));
      const cy = Math.max(r.y, Math.min(py, r.y + r.h));
      if ((px - cx) ** 2 + (py - cy) ** 2 < radius * radius) return true;
    }
  }
  return false;
}

function tryOpenGate(game, level) {
  const cell = cellAt(level.maze, level.player.x, level.player.y);
  for (const gate of level.gates) {
    if (gate.open) continue;
    const near = Math.abs(gate.cell.x - cell.x) + Math.abs(gate.cell.y - cell.y) <= 1;
    if (!near) continue;
    if (level.keysHeld > 0) {
      level.keysHeld -= 1;
      gate.open = true;
      game.score += SCORE.gate;
      say(level, 'The brass gate swings open. +200');
      return 'gate';
    }
    say(level, 'A brass gate. It needs a key from a dead end.');
    return 'locked';
  }
  return null;
}

function explore(level, radiusCells) {
  const cell = cellAt(level.maze, level.player.x, level.player.y);
  const r = Math.ceil(radiusCells);
  for (let dy = -r; dy <= r; dy += 1) for (let dx = -r; dx <= r; dx += 1) {
    if (dx * dx + dy * dy > radiusCells * radiusCells) continue;
    const nx = cell.x + dx; const ny = cell.y + dy;
    if (nx < 0 || ny < 0 || nx >= level.maze.cols || ny >= level.maze.rows) continue;
    level.explored.add(cellKey(level.maze.cols, nx, ny));
  }
}

function movePlayer(game, level, input, dt) {
  const p = level.player;
  let mx = input.x; let my = input.y;
  if (mx !== 0 || my !== 0) level.waypoint = null;
  if ((mx === 0 && my === 0) && level.waypoint) {
    const target = level.waypoint[0];
    if (!target) level.waypoint = null;
    else {
      const c = cellCenter(target);
      const dx = c.x - p.x; const dy = c.y - p.y;
      if (Math.hypot(dx, dy) < 6) level.waypoint.shift();
      else { mx = dx / Math.hypot(dx, dy); my = dy / Math.hypot(dx, dy); }
    }
  }
  const len = Math.hypot(mx, my);
  const dashing = input.dash && len > 0 && level.stamina > 0.05;
  if (dashing) level.stamina = Math.max(0, level.stamina - dt * 0.55);
  else level.stamina = Math.min(1, level.stamina + dt * 0.3);
  const speed = dashing ? DASH_SPEED : PLAYER_SPEED;
  if (len > 0) {
    const vx = (mx / len) * speed; const vy = (my / len) * speed;
    if (!collides(level, p.x + vx * dt, p.y, PLAYER_R, p.x, p.y)) p.x += vx * dt;
    if (!collides(level, p.x, p.y + vy * dt, PLAYER_R, p.x, p.y)) p.y += vy * dt;
    if (mx !== 0) p.face = mx > 0 ? 1 : -1;
    p.moving = Math.min(1, p.moving + dt * 8);
  } else {
    p.moving = Math.max(0, p.moving - dt * 8);
  }
  const cell = cellAt(level.maze, p.x, p.y);
  if (cell !== level.lastCell) {
    level.lastCell = cell;
    level.steps += 1;
    game.totalSteps += 1;
  }
}

function moveWisps(game, level, dt) {
  const p = level.player;
  const playerCell = cellAt(level.maze, p.x, p.y);
  for (const wisp of level.wisps) {
    if (wisp.stun > 0) { wisp.stun -= dt; continue; }
    wisp.repath -= dt;
    if (wisp.repath <= 0) {
      wisp.repath = 0.45;
      const from = cellAt(level.maze, wisp.x, wisp.y);
      const blocked = (next) => Boolean(gateAt(level, next));
      const hunt = findPath(level.maze, from, playerCell, blocked);
      // Wisps hunt only when the lantern is near; otherwise they drift
      // on patrol, so a careful keeper can slip past in the dark.
      wisp.hunting = Boolean(hunt && hunt.length <= 7);
      if (wisp.hunting) {
        wisp.path = hunt.slice(1);
      } else {
        if (!wisp.patrol || (wisp.patrol.x === from.x && wisp.patrol.y === from.y)) {
          const rx = Math.floor(level.maze.rand() * level.maze.cols);
          const ry = Math.floor(level.maze.rand() * level.maze.rows);
          wisp.patrol = level.maze.cells[ry][rx];
        }
        const patrolPath = findPath(level.maze, from, wisp.patrol, blocked);
        wisp.path = patrolPath ? patrolPath.slice(1) : [];
        if (!patrolPath) wisp.patrol = null;
      }
    }
    const target = wisp.path[0];
    if (target) {
      const c = cellCenter(target);
      const dx = c.x - wisp.x; const dy = c.y - wisp.y;
      const d = Math.hypot(dx, dy);
      if (d < 5) wisp.path.shift();
      else {
        wisp.x += (dx / d) * wisp.speed * dt;
        wisp.y += (dy / d) * wisp.speed * dt;
      }
    }
    const touch = Math.hypot(wisp.x - p.x, wisp.y - p.y);
    if (touch < WISP_R + PLAYER_R - 3 && level.invuln <= 0) {
      // A wisp steals time and score, not a heart: hearts are lost
      // only when the tide timer itself runs out.
      level.timeLeft = Math.max(1, level.timeLeft - 15);
      game.score = Math.max(0, game.score - 150);
      level.invuln = 2.8;
      // The wisp dissolves on contact and reforms far away, so one
      // corridor ambush can never chain into a second hit.
      const farX = Math.floor(level.maze.rand() * level.maze.cols);
      const farY = Math.floor(level.maze.rand() * level.maze.rows);
      const home = cellCenter(level.maze.cells[farY][farX]);
      wisp.x = home.x; wisp.y = home.y;
      wisp.path = []; wisp.patrol = null; wisp.stun = 1.2;
      game.shake = 0.45;
      say(level, 'A gloom wisp steals 15 seconds and 150 points!');
      return 'hit';
    }
  }
  return null;
}

function collect(game, level) {
  const p = level.player;
  const cell = cellAt(level.maze, p.x, p.y);
  for (const pearl of level.pearls) {
    if (!pearl.taken && pearl.cell === cell) {
      pearl.taken = true;
      level.pearlsGot += 1;
      game.score += SCORE.pearl;
      say(level, 'Tide pearl ' + level.pearlsGot + ' of ' + level.pearls.length + '. +100');
      return 'pearl';
    }
  }
  for (const key of level.keys) {
    if (!key.taken && key.cell === cell) {
      key.taken = true;
      level.keysHeld += 1;
      game.score += SCORE.key;
      say(level, 'Brass key in hand. Find its gate. +150');
      return 'key';
    }
  }
  return null;
}

function firePulse(game, level) {
  if (level.pulses <= 0 || level.pulseCd > 0) return null;
  level.pulses -= 1;
  level.pulseCd = 1.2;
  level.pulseFx = 0.7;
  explore(level, 7.5);
  let stunned = 0;
  for (const wisp of level.wisps) {
    const d = Math.hypot(wisp.x - level.player.x, wisp.y - level.player.y);
    if (d < TILE * 4.2) { wisp.stun = Math.max(wisp.stun, 3.2); stunned += 1; }
  }
  if (stunned > 0) game.score += SCORE.pulseStun * stunned;
  say(level, stunned > 0 ? 'Tide pulse! Wisps scatter. +' + SCORE.pulseStun * stunned
    : 'Tide pulse ripples through the dark.');
  return 'pulse';
}

function clearLevel(game, level) {
  const bonus = SCORE.levelClear + Math.floor(level.timeLeft) * SCORE.secondLeft
    + level.pearlsGot * 25;
  game.lastBonus = bonus;
  game.score += bonus;
  if (game.levelIndex >= LEVELS.length - 1) {
    game.score += game.hearts * SCORE.heartLeft;
    game.mode = 'victory';
  } else {
    game.mode = 'levelclear';
    game.bannerT = 2.6;
    game.hearts = Math.min(5, game.hearts + 1); // relight one heart
  }
  return 'clear';
}

// Advance the game. input: {x, y, dash, pulse}. Returns an event name
// for sound effects, or null.
export function updateGame(game, input, dt) {
  const level = game.level;
  if (game.shake > 0) game.shake -= dt;
  if (game.mode === 'levelclear') {
    game.bannerT -= dt;
    if (game.bannerT <= 0) {
      game.levelIndex += 1;
      game.level = buildLevel(game.levelIndex);
      game.mode = 'playing';
      say(game.level, game.level.spec.name + '. The water is darker here.');
    }
    return null;
  }
  if (game.mode !== 'playing') return null;
  game.totalTime += dt;
  level.timeLeft -= dt;
  level.messageT = Math.max(0, level.messageT - dt);
  level.pulseCd = Math.max(0, level.pulseCd - dt);
  level.pulseFx = Math.max(0, level.pulseFx - dt);
  level.invuln = Math.max(0, level.invuln - dt);
  if (level.timeLeft <= 0) {
    game.hearts -= 1;
    game.shake = 0.45;
    if (game.hearts <= 0) { game.mode = 'gameover'; return 'hit'; }
    level.timeLeft = Math.floor(level.spec.seconds / 2);
    say(level, 'The tide turns and takes a heart. Hurry!');
    return 'hit';
  }
  let event = null;
  if (input.pulse) event = firePulse(game, level) || event;
  movePlayer(game, level, input, dt);
  explore(level, level.spec.lantern);
  event = tryOpenGate(game, level) || event;
  event = collect(game, level) || event;
  event = moveWisps(game, level, dt) || event;
  const cell = cellAt(level.maze, level.player.x, level.player.y);
  if (cell === level.exit && game.mode === 'playing') event = clearLevel(game, level);
  return event;
}

// Mouse waypoint: pathfind to a clicked cell and walk there.
export function setWaypoint(game, cell) {
  const level = game.level;
  if (game.mode !== 'playing') return false;
  const from = cellAt(level.maze, level.player.x, level.player.y);
  const path = findPath(level.maze, from, cell,
    (next) => level.keysHeld === 0 && Boolean(gateAt(level, next)));
  if (!path || path.length < 2) return false;
  level.waypoint = path.slice(1);
  say(level, 'Lantern marked. Walking the chalk line.');
  return true;
}
