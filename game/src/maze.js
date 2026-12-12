// maze.js — procedural maze generation and pathfinding.
// Recursive-backtracker carving, a little braiding so routes can loop,
// and cracked walls that a hammer can break to change the route.
import { DIRS } from "./config.js";
import { rngInt, shuffle } from "./random.js";

export const key = (x, y) => `${x},${y}`;
export function inBounds(maze, x, y) { return x >= 0 && y >= 0 && x < maze.cols && y < maze.rows; }
export function cellAt(maze, x, y) { return maze.cells[y * maze.cols + x]; }

export function generateMaze(rng, cols, rows, braid, crackedCount) {
  const cells = [];
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++)
    cells.push({ x, y, walls: { n: true, e: true, s: true, w: true }, cracked: {} });
  const maze = { cols, rows, cells };
  const visited = new Set([key(0, 0)]);
  const stack = [{ x: 0, y: 0 }];
  while (stack.length) {
    const cur = stack[stack.length - 1];
    const options = Object.entries(DIRS).filter(([, d]) => {
      const nx = cur.x + d.dx, ny = cur.y + d.dy;
      return inBounds(maze, nx, ny) && !visited.has(key(nx, ny));
    });
    if (!options.length) { stack.pop(); continue; }
    const [, d] = options[rngInt(rng, options.length)];
    const nx = cur.x + d.dx, ny = cur.y + d.dy;
    cellAt(maze, cur.x, cur.y).walls[d.wall] = false;
    cellAt(maze, nx, ny).walls[d.opposite] = false;
    visited.add(key(nx, ny));
    stack.push({ x: nx, y: ny });
  }
  // Braid: knock through a few extra walls so a wrong turn can loop back
  // instead of always forcing a full backtrack.
  const braidWalls = [];
  for (const c of cells) for (const name of ["e", "s"]) {
    const d = DIRS[name], nx = c.x + d.dx, ny = c.y + d.dy;
    if (c.walls[name] && inBounds(maze, nx, ny)) braidWalls.push([c, name]);
  }
  shuffle(rng, braidWalls);
  const braidN = Math.floor(braidWalls.length * braid);
  for (let i = 0; i < braidN; i++) {
    const [c, name] = braidWalls[i], d = DIRS[name];
    c.walls[name] = false;
    cellAt(maze, c.x + d.dx, c.y + d.dy).walls[d.opposite] = false;
  }
  // Cracked walls: still solid, but one hammer blow opens them for good.
  const rest = braidWalls.slice(braidN);
  shuffle(rng, rest);
  for (let i = 0; i < Math.min(crackedCount, rest.length); i++) {
    const [c, name] = rest[i], d = DIRS[name];
    c.cracked[name] = true;
    cellAt(maze, c.x + d.dx, c.y + d.dy).cracked[d.opposite] = true;
  }
  return maze;
}

export function openNeighbours(maze, x, y) {
  const out = [], cell = cellAt(maze, x, y);
  for (const [name, d] of Object.entries(DIRS)) {
    const nx = x + d.dx, ny = y + d.dy;
    if (!cell.walls[name] && inBounds(maze, nx, ny)) out.push({ x: nx, y: ny, dir: name });
  }
  return out;
}

// Breadth-first distances from a cell; -1 where unreachable.
export function distanceMap(maze, sx, sy) {
  const dist = new Array(maze.cols * maze.rows).fill(-1);
  const queue = [{ x: sx, y: sy }];
  dist[sy * maze.cols + sx] = 0;
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head], d0 = dist[cur.y * maze.cols + cur.x];
    for (const n of openNeighbours(maze, cur.x, cur.y)) {
      if (dist[n.y * maze.cols + n.x] === -1) {
        dist[n.y * maze.cols + n.x] = d0 + 1;
        queue.push(n);
      }
    }
  }
  return dist;
}

// Shortest open path as a list of cells (start excluded), or null.
export function findPath(maze, sx, sy, tx, ty) {
  if (sx === tx && sy === ty) return [];
  const prev = new Map([[key(sx, sy), null]]);
  const queue = [{ x: sx, y: sy }];
  for (let head = 0; head < queue.length; head++) {
    const cur = queue[head];
    for (const n of openNeighbours(maze, cur.x, cur.y)) {
      const k = key(n.x, n.y);
      if (prev.has(k)) continue;
      prev.set(k, cur);
      if (n.x === tx && n.y === ty) {
        const path = [{ x: tx, y: ty }];
        let p = cur;
        while (p && !(p.x === sx && p.y === sy)) { path.unshift({ x: p.x, y: p.y }); p = prev.get(key(p.x, p.y)); }
        return path;
      }
      queue.push(n);
    }
  }
  return null;
}

export function breakWall(maze, x, y, dirName) {
  const d = DIRS[dirName], nx = x + d.dx, ny = y + d.dy;
  if (!inBounds(maze, nx, ny)) return false;
  const cell = cellAt(maze, x, y);
  if (!cell.walls[dirName] || !cell.cracked[dirName]) return false;
  cell.walls[dirName] = false; delete cell.cracked[dirName];
  const other = cellAt(maze, nx, ny);
  other.walls[d.opposite] = false; delete other.cracked[d.opposite];
  return true;
}

export function deadEnds(maze) {
  return maze.cells.filter((c) =>
    Object.values(c.walls).filter(Boolean).length === 3);
}
