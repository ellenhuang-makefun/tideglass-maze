// Procedural maze generation and pathfinding for Tideglass Maze.
// A seeded recursive-backtracker carves a perfect maze, then a few
// extra walls are knocked down so routes loop and wrong turns cost
// time instead of ending the run.

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const DIRS = [
  { dx: 0, dy: -1, wall: 'n', opposite: 's' },
  { dx: 1, dy: 0, wall: 'e', opposite: 'w' },
  { dx: 0, dy: 1, wall: 's', opposite: 'n' },
  { dx: -1, dy: 0, wall: 'w', opposite: 'e' },
];

export function generateMaze(cols, rows, seed) {
  const rand = mulberry32(seed);
  const cells = [];
  for (let y = 0; y < rows; y += 1) {
    const row = [];
    for (let x = 0; x < cols; x += 1) {
      row.push({ x, y, walls: { n: true, e: true, s: true, w: true }, seen: false });
    }
    cells.push(row);
  }
  const stack = [cells[0][0]];
  cells[0][0].seen = true;
  while (stack.length > 0) {
    const cell = stack[stack.length - 1];
    const options = DIRS.filter((d) => {
      const nx = cell.x + d.dx; const ny = cell.y + d.dy;
      return nx >= 0 && ny >= 0 && nx < cols && ny < rows && !cells[ny][nx].seen;
    });
    if (options.length === 0) { stack.pop(); continue; }
    const dir = options[Math.floor(rand() * options.length)];
    const next = cells[cell.y + dir.dy][cell.x + dir.dx];
    cell.walls[dir.wall] = false;
    next.walls[dir.opposite] = false;
    next.seen = true;
    stack.push(next);
  }
  // Knock down a few interior walls to create loops and shortcuts.
  const loops = Math.floor((cols * rows) / 14);
  for (let i = 0; i < loops; i += 1) {
    const x = 1 + Math.floor(rand() * (cols - 2));
    const y = 1 + Math.floor(rand() * (rows - 2));
    const dir = DIRS[Math.floor(rand() * DIRS.length)];
    const next = cells[y + dir.dy][x + dir.dx];
    cells[y][x].walls[dir.wall] = false;
    next.walls[dir.opposite] = false;
  }
  return { cols, rows, cells, rand };
}

export function neighbours(maze, cell, blocked) {
  const out = [];
  for (const dir of DIRS) {
    if (cell.walls[dir.wall]) continue;
    const nx = cell.x + dir.dx; const ny = cell.y + dir.dy;
    if (nx < 0 || ny < 0 || nx >= maze.cols || ny >= maze.rows) continue;
    const next = maze.cells[ny][nx];
    if (blocked && blocked(next, cell)) continue;
    out.push(next);
  }
  return out;
}

// Breadth-first shortest path between two cells. Returns an array of
// cells including both ends, or null when no route exists.
export function findPath(maze, from, to, blocked) {
  if (from.x === to.x && from.y === to.y) return [from];
  const key = (c) => c.y * maze.cols + c.x;
  const prev = new Map();
  const queue = [from];
  prev.set(key(from), null);
  while (queue.length > 0) {
    const cell = queue.shift();
    for (const next of neighbours(maze, cell, blocked)) {
      if (prev.has(key(next))) continue;
      prev.set(key(next), cell);
      if (next.x === to.x && next.y === to.y) {
        const path = [next];
        let cursor = cell;
        while (cursor) { path.unshift(cursor); cursor = prev.get(key(cursor)); }
        return path;
      }
      queue.push(next);
    }
  }
  return null;
}

// Distance (in cells) from one cell to every reachable cell.
export function distanceField(maze, from, blocked) {
  const dist = new Map();
  const key = (c) => c.y * maze.cols + c.x;
  dist.set(key(from), 0);
  const queue = [from];
  while (queue.length > 0) {
    const cell = queue.shift();
    for (const next of neighbours(maze, cell, blocked)) {
      if (dist.has(key(next))) continue;
      dist.set(key(next), dist.get(key(cell)) + 1);
      queue.push(next);
    }
  }
  return dist;
}

export function cellKey(cols, x, y) {
  return y * cols + x;
}
