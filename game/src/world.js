// world.js — builds one playable level: maze, gate, shards, tools, wisps.
// Placement is by walking distance, so shards sit in far dead ends worth
// the detour and the gate is the farthest reachable corner of the garden.
import { DIFFICULTIES, levelConfig } from "./config.js";
import { deadEnds, distanceMap, generateMaze, key } from "./maze.js";
import { makeRng, shuffle } from "./random.js";

export function createLevel(levelIndex, difficultyName, seed) {
  const cfg = levelConfig(levelIndex);
  const rng = makeRng(seed);
  const maze = generateMaze(rng, cfg.cols, cfg.rows, cfg.braid, cfg.cracked);
  const start = { x: 0, y: cfg.rows - 1 };
  const dist = distanceMap(maze, start.x, start.y);
  const distAt = (c) => dist[c.y * cfg.cols + c.x];
  const taken = new Set([key(start.x, start.y)]);
  const claim = (c) => { taken.add(key(c.x, c.y)); return { x: c.x, y: c.y }; };

  // Gate: the farthest cell from the start, preferring a dead end.
  const byFar = [...maze.cells].sort((a, b) => distAt(b) - distAt(a));
  const gate = claim(byFar.find((c) => !taken.has(key(c.x, c.y))));

  // Shards: far dead ends, spread apart so routing between them is the game.
  const ends = shuffle(rng, deadEnds(maze).filter((c) => !taken.has(key(c.x, c.y)) && distAt(c) > 6))
    .sort((a, b) => distAt(b) - distAt(a));
  const shards = [];
  for (const c of ends) {
    if (shards.length >= cfg.shards) break;
    if (shards.every((s) => Math.abs(s.x - c.x) + Math.abs(s.y - c.y) >= 6))
      shards.push({ ...claim(c), taken: false });
  }
  for (const c of byFar) { // top up if dead ends ran short
    if (shards.length >= cfg.shards) break;
    if (!taken.has(key(c.x, c.y)) && distAt(c) > 8) shards.push({ ...claim(c), taken: false });
  }

  const freeCells = shuffle(rng, maze.cells.filter((c) => !taken.has(key(c.x, c.y)) && distAt(c) > 4));
  const takeFree = (n) => {
    const out = [];
    for (const c of freeCells) {
      if (out.length >= n) break;
      if (!taken.has(key(c.x, c.y))) out.push(claim(c));
    }
    return out;
  };
  const flasks = takeFree(cfg.oilFlasks).map((c) => ({ ...c, taken: false }));
  const hammers = takeFree(cfg.hammers).map((c) => ({ ...c, taken: false }));

  // Wisps start far from the keeper and patrol; each gets a home corner.
  const wispHomes = byFar.filter((c) => !taken.has(key(c.x, c.y)) && distAt(c) > cfg.cols * 0.7);
  const wisps = [];
  for (const c of wispHomes) {
    if (wisps.length >= cfg.wisps) break;
    if (wisps.every((w) => Math.abs(w.x - c.x) + Math.abs(w.y - c.y) >= 7))
      wisps.push({ x: c.x, y: c.y, px: c.x, py: c.y, fromX: c.x, fromY: c.y, moveT: 1,
                   home: { x: c.x, y: c.y }, target: null, waitMs: rng() * 500 });
  }

  return {
    cfg, difficulty: DIFFICULTIES[difficultyName], difficultyName, seed, maze,
    start, gate, shards, flasks, hammers, wisps,
    player: { x: start.x, y: start.y, px: start.x, py: start.y, fromX: start.x, fromY: start.y,
              moveT: 1, facing: "e", bumpMs: 0, invulnerableMs: 0 },
    checkpoint: { ...start },
    explored: new Set(), trail: [],
    time: 0, moves: 0, score: 0, oil: 100, hammerCount: 0,
    shardsGot: 0, hintsUsed: 0, wispHits: 0, wallsBroken: 0,
    hintPath: null, hintMs: 0, autoPath: [], queuedDir: null, heldDirs: [],
    phase: "title", // title | playing | paused | won
    particles: [], floaters: [], shakeMs: 0, gateGlowMs: 0,
  };
}

export function revealAround(state, radius = 2.6) {
  const { maze, player } = state;
  let added = 0;
  const r = Math.ceil(radius);
  for (let y = player.y - r; y <= player.y + r; y++)
    for (let x = player.x - r; x <= player.x + r; x++) {
      if (x < 0 || y < 0 || x >= maze.cols || y >= maze.rows) continue;
      if (Math.hypot(x - player.x, y - player.y) <= radius && !state.explored.has(key(x, y))) {
        state.explored.add(key(x, y)); added++;
      }
    }
  return added;
}
export function exploredPercent(state) {
  return Math.round((state.explored.size / (state.maze.cols * state.maze.rows)) * 100);
}
export function gateOpen(state) { return state.shardsGot >= state.shards.length; }
