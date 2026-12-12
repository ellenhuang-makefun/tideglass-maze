// Canvas renderer for Tideglass Maze: drowned stone corridors lit by
// a lantern, a chalk minimap that fills as you explore, and a panel
// that always shows the timed, counted run.
import { VIEW_W, VIEW_H, TILE, PALETTE, LEVELS } from './config.js';
import { cellKey } from './maze.js';

const PANEL_X = 892;
const PANEL_W = VIEW_W - PANEL_X;

function fmtTime(seconds) {
  const s = Math.max(0, Math.ceil(seconds));
  return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function cameraFor(level) {
  const worldW = level.maze.cols * TILE;
  const worldH = level.maze.rows * TILE;
  const viewW = PANEL_X;
  let camX = level.player.x - viewW / 2;
  let camY = level.player.y - VIEW_H / 2;
  camX = worldW <= viewW ? (worldW - viewW) / 2 : Math.max(0, Math.min(worldW - viewW, camX));
  camY = worldH <= VIEW_H ? (worldH - VIEW_H) / 2 : Math.max(0, Math.min(worldH - VIEW_H, camY));
  return { camX, camY };
}

export function screenToCell(game, sx, sy) {
  const { camX, camY } = cameraFor(game.level);
  const x = Math.floor((sx + camX) / TILE);
  const y = Math.floor((sy + camY) / TILE);
  if (x < 0 || y < 0 || x >= game.level.maze.cols || y >= game.level.maze.rows) return null;
  return game.level.maze.cells[y][x];
}

function drawFloor(ctx, level, camX, camY, now) {
  ctx.fillStyle = PALETTE.water;
  ctx.fillRect(0, 0, PANEL_X, VIEW_H);
  const x0 = Math.max(0, Math.floor(camX / TILE));
  const y0 = Math.max(0, Math.floor(camY / TILE));
  const x1 = Math.min(level.maze.cols - 1, Math.ceil((camX + PANEL_X) / TILE));
  const y1 = Math.min(level.maze.rows - 1, Math.ceil((camY + VIEW_H) / TILE));
  for (let y = y0; y <= y1; y += 1) {
    for (let x = x0; x <= x1; x += 1) {
      const px = x * TILE - camX; const py = y * TILE - camY;
      ctx.fillStyle = (x + y) % 2 === 0 ? PALETTE.floorA : PALETTE.floorB;
      ctx.fillRect(px, py, TILE, TILE);
      // Deterministic shell flecks and water glints on the stone.
      const h = (x * 73856093) ^ (y * 19349663);
      ctx.fillStyle = 'rgba(217,192,138,0.20)';
      ctx.fillRect(px + 6 + (Math.abs(h) % 26), py + 8 + (Math.abs(h >> 4) % 24), 3, 2);
      const glint = 0.10 + 0.08 * Math.sin(now * 1.6 + x * 1.3 + y * 2.1);
      ctx.fillStyle = 'rgba(127,255,196,' + glint.toFixed(3) + ')';
      ctx.fillRect(px + 4 + (Math.abs(h >> 8) % 30), py + TILE - 9, 9, 2);
    }
  }
  return { x0, y0, x1, y1 };
}

function drawWalls(ctx, level, camX, camY, range) {
  ctx.lineCap = 'round';
  for (let y = range.y0; y <= range.y1; y += 1) {
    for (let x = range.x0; x <= range.x1; x += 1) {
      const cell = level.maze.cells[y][x];
      const px = x * TILE - camX; const py = y * TILE - camY;
      const segs = [];
      if (cell.walls.n) segs.push([px, py, px + TILE, py]);
      if (cell.walls.w) segs.push([px, py, px, py + TILE]);
      if (y === level.maze.rows - 1 && cell.walls.s) segs.push([px, py + TILE, px + TILE, py + TILE]);
      if (x === level.maze.cols - 1 && cell.walls.e) segs.push([px + TILE, py, px + TILE, py + TILE]);
      for (const [ax, ay, bx, by] of segs) {
        ctx.strokeStyle = PALETTE.wallFace;
        ctx.lineWidth = 15;
        ctx.beginPath(); ctx.moveTo(ax, ay + 3); ctx.lineTo(bx, by + 3); ctx.stroke();
        ctx.strokeStyle = PALETTE.wallTop;
        ctx.lineWidth = 11;
        ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
        ctx.strokeStyle = PALETTE.wallEdge;
        ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(ax, ay - 3); ctx.lineTo(bx, by - 3); ctx.stroke();
      }
    }
  }
}

function drawExit(ctx, level, camX, camY, now) {
  const cx = (level.exit.x + 0.5) * TILE - camX;
  const cy = (level.exit.y + 0.5) * TILE - camY;
  const pulse = 1 + 0.10 * Math.sin(now * 3.2);
  const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, 58 * pulse);
  glow.addColorStop(0, 'rgba(127,255,196,0.75)');
  glow.addColorStop(1, 'rgba(127,255,196,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(cx - 62, cy - 62, 124, 124);
  ctx.strokeStyle = PALETTE.exit;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(cx - 15, cy + 17);
  ctx.lineTo(cx - 15, cy - 4);
  ctx.arc(cx, cy - 4, 15, Math.PI, 0);
  ctx.lineTo(cx + 15, cy + 17);
  ctx.stroke();
  ctx.fillStyle = 'rgba(127,255,196,0.30)';
  ctx.fillRect(cx - 12, cy - 16, 24, 33);
  ctx.fillStyle = PALETTE.exit;
  ctx.font = 'bold 13px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('WAY OUT', cx, cy - 26);
}

function drawPickups(ctx, level, camX, camY, now) {
  for (const pearl of level.pearls) {
    if (pearl.taken) continue;
    const cx = (pearl.cell.x + 0.5) * TILE - camX;
    const cy = (pearl.cell.y + 0.5) * TILE - camY + Math.sin(now * 2.4 + pearl.phase) * 3;
    const glow = ctx.createRadialGradient(cx, cy, 1, cx, cy, 20);
    glow.addColorStop(0, 'rgba(255,233,184,0.85)');
    glow.addColorStop(1, 'rgba(255,233,184,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(cx - 20, cy - 20, 40, 40);
    ctx.fillStyle = PALETTE.pearl;
    ctx.beginPath(); ctx.arc(cx, cy, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#fffdf4';
    ctx.beginPath(); ctx.arc(cx - 2, cy - 2, 2.6, 0, Math.PI * 2); ctx.fill();
  }
  for (const key of level.keys) {
    if (key.taken) continue;
    const cx = (key.cell.x + 0.5) * TILE - camX;
    const cy = (key.cell.y + 0.5) * TILE - camY + Math.sin(now * 2 + 1) * 2;
    ctx.strokeStyle = PALETTE.brass;
    ctx.lineWidth = 4;
    ctx.beginPath(); ctx.arc(cx - 7, cy, 7, 0, Math.PI * 2); ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx, cy); ctx.lineTo(cx + 15, cy);
    ctx.moveTo(cx + 10, cy); ctx.lineTo(cx + 10, cy + 7);
    ctx.moveTo(cx + 15, cy); ctx.lineTo(cx + 15, cy + 9);
    ctx.stroke();
  }
  for (const gate of level.gates) {
    if (gate.open) continue;
    const px = gate.cell.x * TILE - camX;
    const py = gate.cell.y * TILE - camY;
    ctx.fillStyle = 'rgba(120,62,20,0.92)';
    roundRect(ctx, px + 5, py + 5, TILE - 10, TILE - 10, 6); ctx.fill();
    ctx.strokeStyle = PALETTE.gate;
    ctx.lineWidth = 3;
    for (let i = 0; i < 4; i += 1) {
      ctx.beginPath();
      ctx.moveTo(px + 11 + i * 8, py + 7);
      ctx.lineTo(px + 11 + i * 8, py + TILE - 7);
      ctx.stroke();
    }
    ctx.fillStyle = PALETTE.brass;
    ctx.beginPath(); ctx.arc(px + TILE / 2, py + TILE / 2, 7, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#5a3a08';
    ctx.beginPath(); ctx.arc(px + TILE / 2, py + TILE / 2 - 1, 2.6, 0, Math.PI * 2); ctx.fill();
    ctx.fillRect(px + TILE / 2 - 1.4, py + TILE / 2, 2.8, 5);
  }
}

function drawWisps(ctx, level, camX, camY, now) {
  for (const wisp of level.wisps) {
    const cx = wisp.x - camX;
    const cy = wisp.y - camY + Math.sin(now * 3.4 + wisp.phase) * 3;
    const glow = ctx.createRadialGradient(cx, cy, 2, cx, cy, 34);
    glow.addColorStop(0, wisp.stun > 0 ? 'rgba(180,140,255,0.25)' : 'rgba(180,140,255,0.55)');
    glow.addColorStop(1, 'rgba(180,140,255,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(cx - 34, cy - 34, 68, 68);
    ctx.fillStyle = wisp.stun > 0 ? 'rgba(140,120,190,0.75)' : PALETTE.wisp;
    ctx.beginPath();
    ctx.arc(cx, cy - 2, 13, Math.PI, 0);
    ctx.lineTo(cx + 13, cy + 12);
    for (let i = 0; i < 4; i += 1) {
      ctx.lineTo(cx + 13 - (i + 0.5) * 6.5, cy + 6 + Math.sin(now * 7 + i + wisp.phase) * 2);
      ctx.lineTo(cx + 13 - (i + 1) * 6.5, cy + 12);
    }
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#1c1033';
    ctx.beginPath(); ctx.arc(cx - 5, cy - 3, 2.8, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(cx + 5, cy - 3, 2.8, 0, Math.PI * 2); ctx.fill();
    if (wisp.stun > 0) {
      ctx.fillStyle = PALETTE.pearl;
      ctx.font = 'bold 15px Georgia, serif';
      ctx.textAlign = 'center';
      ctx.fillText('* * *', cx, cy - 20);
    }
  }
}

function drawKeeper(ctx, level, camX, camY, now) {
  const p = level.player;
  const cx = p.x - camX;
  const bob = Math.sin(now * 11) * 2.2 * p.moving;
  const cy = p.y - camY + bob;
  if (level.invuln > 0 && Math.floor(now * 10) % 2 === 0) ctx.globalAlpha = 0.45;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath(); ctx.ellipse(cx, p.y - camY + 15, 13, 5, 0, 0, Math.PI * 2); ctx.fill();
  // Oilskin coat
  ctx.fillStyle = '#e0a83c';
  ctx.beginPath();
  ctx.moveTo(cx - 10, cy + 15);
  ctx.quadraticCurveTo(cx - 12, cy - 6, cx, cy - 9);
  ctx.quadraticCurveTo(cx + 12, cy - 6, cx + 10, cy + 15);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#b97e22';
  ctx.fillRect(cx - 10, cy + 10, 20, 4);
  // Head and sou'wester hat
  ctx.fillStyle = '#f2c49b';
  ctx.beginPath(); ctx.arc(cx, cy - 13, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#8a5a1d';
  ctx.beginPath(); ctx.ellipse(cx, cy - 18, 13, 4.5, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(cx, cy - 18, 8, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#26313a';
  ctx.beginPath(); ctx.arc(cx + p.face * 3, cy - 12, 1.7, 0, Math.PI * 2); ctx.fill();
  // Lantern in the leading hand
  const lx = cx + p.face * 16;
  const ly = cy + 3 + Math.sin(now * 5) * 1.6;
  const glow = ctx.createRadialGradient(lx, ly, 2, lx, ly, 46);
  glow.addColorStop(0, 'rgba(255,209,102,0.9)');
  glow.addColorStop(1, 'rgba(255,209,102,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(lx - 46, ly - 46, 92, 92);
  ctx.strokeStyle = '#5a3a08';
  ctx.lineWidth = 2.4;
  ctx.strokeRect(lx - 5, ly - 7, 10, 14);
  ctx.fillStyle = PALETTE.keeper;
  ctx.fillRect(lx - 3.4, ly - 4.6, 6.8, 9.2);
  ctx.globalAlpha = 1;
}

function drawFog(ctx, level, camX, camY, now) {
  const cx = level.player.x - camX;
  const cy = level.player.y - camY;
  const radius = level.spec.lantern * TILE * (1 + 0.03 * Math.sin(now * 2.2));
  const fog = ctx.createRadialGradient(cx, cy, radius * 0.42, cx, cy, radius);
  fog.addColorStop(0, 'rgba(4,14,22,0)');
  fog.addColorStop(0.72, 'rgba(4,14,22,0.16)');
  fog.addColorStop(1, 'rgba(4,14,22,0.60)');
  ctx.fillStyle = fog;
  ctx.fillRect(0, 0, PANEL_X, VIEW_H);
  if (level.pulseFx > 0) {
    const t = 1 - level.pulseFx / 0.7;
    ctx.strokeStyle = 'rgba(127,255,196,' + (0.85 * (1 - t)).toFixed(3) + ')';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(cx, cy, 20 + t * TILE * 4.2, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawWaypoint(ctx, level, camX, camY) {
  if (!level.waypoint || level.waypoint.length === 0) return;
  ctx.fillStyle = 'rgba(234,246,242,0.85)';
  for (const cell of level.waypoint) {
    const cx = (cell.x + 0.5) * TILE - camX;
    const cy = (cell.y + 0.5) * TILE - camY;
    ctx.beginPath(); ctx.arc(cx, cy, 3.4, 0, Math.PI * 2); ctx.fill();
  }
}

function drawMinimap(ctx, game, x, y, w, h) {
  const level = game.level;
  const cellW = w / level.maze.cols;
  const cellH = h / level.maze.rows;
  const s = Math.min(cellW, cellH);
  const ox = x + (w - s * level.maze.cols) / 2;
  const oy = y + (h - s * level.maze.rows) / 2;
  ctx.fillStyle = '#081c29';
  roundRect(ctx, x - 8, y - 8, w + 16, h + 16, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(87,167,160,0.55)';
  ctx.lineWidth = 2;
  roundRect(ctx, x - 8, y - 8, w + 16, h + 16, 10); ctx.stroke();
  for (let cy = 0; cy < level.maze.rows; cy += 1) {
    for (let cx = 0; cx < level.maze.cols; cx += 1) {
      const px = ox + cx * s; const py = oy + cy * s;
      const explored = level.explored.has(cellKey(level.maze.cols, cx, cy));
      ctx.fillStyle = explored ? '#17506b' : '#0b2436';
      ctx.fillRect(px, py, s, s);
      if (!explored) continue;
      const cell = level.maze.cells[cy][cx];
      ctx.strokeStyle = 'rgba(120,210,200,0.75)';
      ctx.lineWidth = Math.max(1.2, s * 0.16);
      ctx.beginPath();
      if (cell.walls.n) { ctx.moveTo(px, py); ctx.lineTo(px + s, py); }
      if (cell.walls.w) { ctx.moveTo(px, py); ctx.lineTo(px, py + s); }
      if (cy === level.maze.rows - 1 && cell.walls.s) { ctx.moveTo(px, py + s); ctx.lineTo(px + s, py + s); }
      if (cx === level.maze.cols - 1 && cell.walls.e) { ctx.moveTo(px + s, py); ctx.lineTo(px + s, py + s); }
      ctx.stroke();
    }
  }
  const dot = (cell, color, r) => {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(ox + (cell.x + 0.5) * s, oy + (cell.y + 0.5) * s, r, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const pearl of level.pearls) {
    if (!pearl.taken && level.explored.has(cellKey(level.maze.cols, pearl.cell.x, pearl.cell.y))) {
      dot(pearl.cell, PALETTE.pearl, Math.max(2, s * 0.20));
    }
  }
  for (const key of level.keys) if (!key.taken) dot(key.cell, PALETTE.brass, Math.max(2.6, s * 0.28));
  for (const gate of level.gates) if (!gate.open) dot(gate.cell, PALETTE.gate, Math.max(3, s * 0.32));
  dot(level.exit, PALETTE.exit, Math.max(4, s * 0.42));
  ctx.strokeStyle = PALETTE.exit;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(ox + (level.exit.x + 0.5) * s, oy + (level.exit.y + 0.5) * s, Math.max(6, s * 0.62), 0, Math.PI * 2);
  ctx.stroke();
  for (const wisp of level.wisps) {
    const wx = Math.floor(wisp.x / TILE); const wy = Math.floor(wisp.y / TILE);
    if (level.explored.has(cellKey(level.maze.cols, wx, wy))) {
      dot({ x: wx, y: wy }, PALETTE.wisp, Math.max(2.6, s * 0.28));
    }
  }
  const pcx = ox + (level.player.x / TILE) * s;
  const pcy = oy + (level.player.y / TILE) * s;
  ctx.fillStyle = PALETTE.keeper;
  ctx.beginPath(); ctx.arc(pcx, pcy, Math.max(4, s * 0.40), 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#fff3cf';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(pcx, pcy, Math.max(6.5, s * 0.64), 0, Math.PI * 2); ctx.stroke();
  const pct = Math.round((level.explored.size / (level.maze.cols * level.maze.rows)) * 100);
  ctx.fillStyle = PALETTE.dim;
  ctx.font = '15px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.fillText('Chalk map: ' + pct + '% explored', x + w / 2, y + h + 30);
}

function statLine(ctx, x, y, label, value, color) {
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.dim;
  ctx.font = '16px Georgia, serif';
  ctx.fillText(label, x, y);
  ctx.textAlign = 'right';
  ctx.fillStyle = color || PALETTE.ink;
  ctx.font = 'bold 20px Georgia, serif';
  ctx.fillText(value, x + PANEL_W - 44, y);
}

function drawPanel(ctx, game, now) {
  const level = game.level;
  ctx.fillStyle = PALETTE.panel;
  ctx.fillRect(PANEL_X, 0, PANEL_W, VIEW_H);
  ctx.strokeStyle = 'rgba(87,167,160,0.6)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(PANEL_X + 1, 0); ctx.lineTo(PANEL_X + 1, VIEW_H); ctx.stroke();
  const x = PANEL_X + 22;
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.pearl;
  ctx.font = 'bold 30px Georgia, serif';
  ctx.fillText('TIDEGLASS MAZE', x, 42);
  ctx.fillStyle = PALETTE.dim;
  ctx.font = 'italic 16px Georgia, serif';
  ctx.fillText('Level ' + (game.levelIndex + 1) + ' of ' + LEVELS.length + ' - ' + level.spec.name, x, 68);
  drawMinimap(ctx, game, x, 92, PANEL_W - 44, 238);
  let y = 392;
  const urgent = level.timeLeft < 30;
  statLine(ctx, x, y, 'Time left', fmtTime(level.timeLeft), urgent && Math.floor(now * 2) % 2 === 0 ? PALETTE.danger : PALETTE.ink); y += 32;
  statLine(ctx, x, y, 'Steps counted', String(level.steps)); y += 32;
  statLine(ctx, x, y, 'Score', String(game.score), PALETTE.pearl); y += 32;
  statLine(ctx, x, y, 'Pearls', level.pearlsGot + ' / ' + level.pearls.length); y += 32;
  statLine(ctx, x, y, 'Brass keys held', String(level.keysHeld), PALETTE.brass); y += 32;
  statLine(ctx, x, y, 'Tide pulses (Space)', String(level.pulses), PALETTE.exit); y += 34;
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.dim;
  ctx.font = '16px Georgia, serif';
  ctx.fillText('Lantern hearts', x, y);
  for (let i = 0; i < 5; i += 1) {
    ctx.fillStyle = i < game.hearts ? PALETTE.danger : 'rgba(255,122,107,0.22)';
    const hx = x + PANEL_W - 168 + i * 30;
    ctx.beginPath();
    ctx.moveTo(hx, y + 4);
    ctx.bezierCurveTo(hx - 14, y - 6, hx - 7, y - 16, hx, y - 8);
    ctx.bezierCurveTo(hx + 7, y - 16, hx + 14, y - 6, hx, y + 4);
    ctx.fill();
  }
  y += 26;
  ctx.fillStyle = PALETTE.dim;
  ctx.font = '15px Georgia, serif';
  ctx.fillText('Dash stamina (Shift)', x, y);
  ctx.fillStyle = 'rgba(234,246,242,0.18)';
  roundRect(ctx, x + 150, y - 12, PANEL_W - 194, 11, 5); ctx.fill();
  ctx.fillStyle = PALETTE.keeper;
  roundRect(ctx, x + 150, y - 12, Math.max(0, (PANEL_W - 194) * level.stamina), 11, 5); ctx.fill();
  y += 34;
  ctx.fillStyle = PALETTE.dim;
  ctx.font = '15.5px Georgia, serif';
  ctx.fillText('WASD / arrows walk - click: chalk route', x, y); y += 22;
  ctx.fillText('Space: tide pulse stuns wisps, maps dark', x, y); y += 22;
  ctx.fillText('Keys open brass gates. Reach WAY OUT.', x, y);
}

function drawHud(ctx, game) {
  const level = game.level;
  ctx.fillStyle = 'rgba(6,24,34,0.78)';
  roundRect(ctx, 16, 14, 470, 58, 12); ctx.fill();
  ctx.strokeStyle = 'rgba(87,167,160,0.5)';
  ctx.lineWidth = 2;
  roundRect(ctx, 16, 14, 470, 58, 12); ctx.stroke();
  ctx.textAlign = 'left';
  ctx.fillStyle = PALETTE.ink;
  ctx.font = 'bold 24px Georgia, serif';
  ctx.fillText('Time ' + fmtTime(level.timeLeft), 34, 52);
  ctx.fillStyle = PALETTE.pearl;
  ctx.fillText('Score ' + game.score, 196, 52);
  ctx.fillStyle = PALETTE.dim;
  ctx.font = 'bold 20px Georgia, serif';
  ctx.fillText('Steps ' + level.steps, 356, 52);
  if (level.messageT > 0 && level.message) {
    ctx.font = 'italic 19px Georgia, serif';
    const w = Math.min(760, ctx.measureText(level.message).width + 44);
    ctx.fillStyle = 'rgba(6,24,34,0.82)';
    roundRect(ctx, 16, VIEW_H - 62, w, 44, 10); ctx.fill();
    ctx.fillStyle = PALETTE.ink;
    ctx.fillText(level.message, 36, VIEW_H - 34);
  }
}

function drawOverlay(ctx, game) {
  const level = game.level;
  let title = null; let lines = [];
  if (game.mode === 'title') {
    title = 'TIDEGLASS MAZE';
    lines = [
      'Five drowned gardens. One lantern. The tide is coming in.',
      '',
      'Walk with WASD or arrow keys, or click a corridor',
      'to chalk a route. Shift dashes. Space fires a tide',
      'pulse that stuns gloom wisps and maps the dark.',
      '',
      'Gather tide pearls, fetch brass keys from dead ends,',
      'open the gates, and reach the glowing WAY OUT',
      'before the timer drowns your hearts.',
      '',
      'Press ENTER or click to begin',
    ];
  } else if (game.mode === 'levelclear') {
    title = level.spec.name + ' cleared!';
    lines = ['Bonus +' + game.lastBonus, 'Score ' + game.score, '', 'The next garden is darker...'];
  } else if (game.mode === 'gameover') {
    title = 'The lantern goes out';
    lines = ['You reached level ' + (game.levelIndex + 1) + ' of ' + LEVELS.length + '.',
      'Score ' + game.score + ' - Steps ' + game.totalSteps,
      '', 'Press ENTER to try the tide again'];
  } else if (game.mode === 'victory') {
    title = 'The Tideglass Heart is yours!';
    lines = ['All five gardens crossed.',
      'Final score ' + game.score,
      'Total time ' + fmtTime(game.totalTime) + ' - Total steps ' + game.totalSteps,
      '', 'Press ENTER to play again'];
  }
  if (!title) return;
  ctx.fillStyle = 'rgba(4,14,22,0.72)';
  ctx.fillRect(0, 0, PANEL_X, VIEW_H);
  const w = 640; const h = 92 + lines.length * 30;
  const x = (PANEL_X - w) / 2; const y = (VIEW_H - h) / 2;
  ctx.fillStyle = 'rgba(8,30,44,0.96)';
  roundRect(ctx, x, y, w, h, 18); ctx.fill();
  ctx.strokeStyle = PALETTE.wallEdge;
  ctx.lineWidth = 3;
  roundRect(ctx, x, y, w, h, 18); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = PALETTE.pearl;
  ctx.font = 'bold 40px Georgia, serif';
  ctx.fillText(title, PANEL_X / 2, y + 58);
  ctx.fillStyle = PALETTE.ink;
  ctx.font = '20px Georgia, serif';
  lines.forEach((line, i) => ctx.fillText(line, PANEL_X / 2, y + 104 + i * 30));
}

export function drawGame(ctx, game, now) {
  const level = game.level;
  ctx.save();
  if (game.shake > 0) {
    const s = game.shake * 14;
    ctx.translate((Math.random() - 0.5) * s, (Math.random() - 0.5) * s);
  }
  const { camX, camY } = cameraFor(level);
  const range = drawFloor(ctx, level, camX, camY, now);
  drawWaypoint(ctx, level, camX, camY);
  drawExit(ctx, level, camX, camY, now);
  drawPickups(ctx, level, camX, camY, now);
  drawWalls(ctx, level, camX, camY, range);
  drawWisps(ctx, level, camX, camY, now);
  drawKeeper(ctx, level, camX, camY, now);
  drawFog(ctx, level, camX, camY, now);
  ctx.restore();
  drawPanel(ctx, game, now);
  drawHud(ctx, game);
  drawOverlay(ctx, game);
}
