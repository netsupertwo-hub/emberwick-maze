// shots.js — deterministic staging for the entry screenshots (?shot=cover
// etc.). Each scene is the real game mid-run: the keeper has genuinely
// walked these corridors, so the explored map, trail and counters agree.
import { findPath } from "./maze.js";
import { revealAround } from "./world.js";

function walkRoute(state, targets) {
  const walked = [];
  let from = { x: state.player.x, y: state.player.y };
  for (const target of targets) {
    const path = findPath(state.maze, from.x, from.y, target.x, target.y) || [];
    walked.push(...path);
    if (path.length) from = path[path.length - 1];
  }
  return walked;
}
function placeAlong(state, walked, fraction) {
  const upto = Math.max(1, Math.floor(walked.length * fraction));
  state.trail = [];
  for (let i = 0; i < upto; i++) {
    state.player.x = walked[i].x; state.player.y = walked[i].y;
    state.trail.push({ ...walked[i] });
    revealAround(state);
  }
  const p = state.player;
  p.px = p.x; p.py = p.y; p.fromX = p.x; p.fromY = p.y; p.moveT = 1; p.facing = "e";
  return upto;
}
function collect(state, shard) { shard.taken = true; state.shardsGot++; state.checkpoint = { x: shard.x, y: shard.y }; }

export function stageShot(state, name) {
  if (name === "title") {
    const walked = walkRoute(state, [state.shards[0]]);
    placeAlong(state, walked, 0.22);
    state.time = 0; state.moves = 0; state.phase = "title";
    return;
  }
  if (name === "win") {
    const walked = walkRoute(state, [...state.shards, state.gate]);
    placeAlong(state, walked, 1);
    state.shards.forEach((s) => { if (!s.taken) collect(state, s); });
    state.player.x = state.gate.x; state.player.y = state.gate.y;
    state.player.px = state.gate.x; state.player.py = state.gate.y;
    revealAround(state, 3.4);
    Object.assign(state, { time: 104.6, moves: 132, score: 2890, oil: 54, hammerCount: 1, hintsUsed: 1, phase: "won" });
    return;
  }
  if (name === "deep") {
    const order = [...state.shards].slice(0, 3);
    const walked = walkRoute(state, [...order, state.shards[3] || state.gate]);
    const steps = placeAlong(state, walked, 0.78);
    order.forEach((s) => collect(state, s));
    const target = state.shards.find((s) => !s.taken) || state.gate;
    state.hintPath = findPath(state.maze, state.player.x, state.player.y, target.x, target.y);
    state.hintMs = 60000;
    Object.assign(state, { time: 168.2, moves: steps + 41, score: 3410, oil: 33, hammerCount: 2, hintsUsed: 2, phase: "playing" });
    return;
  }
  // cover: mid-run on level 3 — two shards lit, hint sparkling to the third,
  // a wisp two corridors away, oil burning down. The whole game at a glance.
  const [first, second, third] = state.shards;
  const walked = walkRoute(state, [first, second, third || state.gate]);
  const steps = placeAlong(state, walked, 0.72);
  collect(state, first); if (second) collect(state, second);
  const target = third && !third.taken ? third : state.gate;
  state.hintPath = findPath(state.maze, state.player.x, state.player.y, target.x, target.y);
  state.hintMs = 60000;
  if (state.wisps[0] && state.hintPath && state.hintPath.length > 5) {
    const near = state.hintPath[Math.min(5, state.hintPath.length - 1)];
    Object.assign(state.wisps[0], { x: near.x, y: near.y, px: near.x, py: near.y, fromX: near.x, fromY: near.y, moveT: 1 });
  }
  Object.assign(state, { time: 83.4, moves: steps + 18, score: 1640, oil: 68, hammerCount: 1, hintsUsed: 1, phase: "playing" });
}
