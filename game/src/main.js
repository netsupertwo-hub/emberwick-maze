// main.js — Emberwick's game loop and rules.
// Move with arrows/WASD or click a corridor; collect every moon shard to
// open the gate. Oil burns as you walk, wisps send you back to your last
// shard, a hammer breaks cracked walls, and a hint costs ten seconds.
import { DIRS, SCORE, levelConfig } from "./config.js";
import { breakWall, cellAt, findPath, key, openNeighbours } from "./maze.js";
import { createLevel, exploredPercent, gateOpen, revealAround } from "./world.js";
import { drawGame, drawMinimap, mazeLayout } from "./render.js";
import { hideOverlay, showPaused, showTitle, showWon, toast, updateHud, announce } from "./hud.js";
import { attachInput } from "./input.js";
import { ensureAudio, isMuted, setMuted, sfx } from "./audio.js";
import { stageShot } from "./shots.js";

const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const minimap = document.getElementById("minimap");
const miniCtx = minimap.getContext("2d");
const params = new URLSearchParams(location.search);
const shotName = params.get("shot");
const baseSeed = Number(params.get("seed")) || 20261212;

let difficultyName = params.get("difficulty") || "classic";
let levelIndex = shotName === "deep" ? 5 : shotName === "title" ? 0 : 2;
if (params.get("level")) levelIndex = Math.max(0, Number(params.get("level")) - 1);
let totalScore = 0;
let state = newLevel(levelIndex);

function newLevel(index) {
  const s = createLevel(index, difficultyName, baseSeed + index * 7919);
  revealAround(s);
  return s;
}
function startLevel(index, { title = false } = {}) {
  levelIndex = index;
  state = newLevel(index);
  state.phase = title ? "title" : "playing";
  if (title) showTitle(state, difficultyName, () => startLevel(index), setDifficulty);
  else hideOverlay();
  updateHud(state);
}
function setDifficulty(name) {
  difficultyName = name;
  sfx.click();
  startLevel(levelIndex, { title: state.phase === "title" });
}

// ---- movement -------------------------------------------------------------
const STEP_MS = 138;
function tryStep(dirName) {
  const p = state.player, d = DIRS[dirName];
  p.facing = dirName;
  const cell = cellAt(state.maze, p.x, p.y);
  if (cell.walls[dirName]) {
    if (p.bumpMs <= 0) { p.bumpMs = 220; state.shakeMs = Math.max(state.shakeMs, 90); sfx.bump(); }
    if (cell.cracked[dirName] && state.hammerCount > 0)
      toast("⚒ That wall is cracked — click it to break through");
    state.autoPath = [];
    return false;
  }
  p.fromX = p.x; p.fromY = p.y;
  p.x += d.dx; p.y += d.dy; p.moveT = 0;
  state.moves++;
  state.trail.push({ x: p.x, y: p.y });
  if (state.trail.length > 900) state.trail.splice(0, 200);
  const added = revealAround(state);
  state.score += added * SCORE.exploredCell * state.difficulty.scoreMul;
  state.oil = Math.max(0, state.oil - 0.16);
  sfx.step();
  onEnterCell();
  return true;
}
function onEnterCell() {
  const p = state.player;
  for (const shard of state.shards) {
    if (!shard.taken && shard.x === p.x && shard.y === p.y) {
      shard.taken = true; state.shardsGot++;
      state.checkpoint = { x: p.x, y: p.y };
      state.score += SCORE.shard * state.difficulty.scoreMul;
      burst(p.x, p.y, "#ffe27a", 26);
      floater(p.x, p.y, `◆ shard ${state.shardsGot}/${state.shards.length}`, "#ffe27a");
      sfx.shard(state.shardsGot);
      if (gateOpen(state)) { toast("✦ Every shard is lit — the gate is OPEN!"); sfx.gateOpen(); state.gateGlowMs = 3000; }
      else toast(`◆ Moon shard ${state.shardsGot} of ${state.shards.length} — checkpoint set`);
      announce(`Moon shard ${state.shardsGot} of ${state.shards.length} collected.`);
    }
  }
  for (const flask of state.flasks) {
    if (!flask.taken && flask.x === p.x && flask.y === p.y) {
      flask.taken = true;
      state.oil = Math.min(100, state.oil + 38);
      state.score += SCORE.flask * state.difficulty.scoreMul;
      burst(p.x, p.y, "#ffb84d", 14); floater(p.x, p.y, "+oil", "#ffb84d"); sfx.flask();
    }
  }
  for (const hammer of state.hammers) {
    if (!hammer.taken && hammer.x === p.x && hammer.y === p.y) {
      hammer.taken = true; state.hammerCount++;
      state.score += SCORE.hammer * state.difficulty.scoreMul;
      floater(p.x, p.y, "⚒ hammer", "#dfe9ff"); sfx.hammerPickup();
      toast("⚒ Hammer! Click a cracked (amber) wall next to you to break it");
    }
  }
  if (p.x === state.gate.x && p.y === state.gate.y) {
    if (gateOpen(state)) winLevel();
    else {
      toast(`🔒 Sealed — ${state.shards.length - state.shardsGot} shard(s) still dark`);
      sfx.locked(); state.shakeMs = Math.max(state.shakeMs, 140);
    }
  }
  checkWispTouch();
}
function burst(x, y, color, n) {
  for (let i = 0; i < n; i++) {
    const angle = Math.random() * Math.PI * 2, speed = 0.6 + Math.random() * 2.2;
    state.particles.push({ x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 0.7,
      lifeMs: 650 + Math.random() * 500, maxLifeMs: 1000, size: 2 + Math.random() * 3.4, color });
  }
}
function floater(x, y, text, color) {
  state.floaters.push({ x, y, text, color, lifeMs: 1500, maxLifeMs: 1500 });
}

// ---- wisps ------------------------------------------------------------------
function updateWisps(dtMs) {
  for (const w of state.wisps) {
    if (w.moveT < 1) {
      w.moveT = Math.min(1, w.moveT + dtMs / state.difficulty.wispStepMs);
      w.px = w.fromX + (w.x - w.fromX) * w.moveT;
      w.py = w.fromY + (w.y - w.fromY) * w.moveT;
      continue;
    }
    w.waitMs -= dtMs;
    if (w.waitMs > 0) continue;
    w.waitMs = 60;
    const p = state.player;
    const distToPlayer = Math.abs(p.x - w.x) + Math.abs(p.y - w.y);
    let next = null;
    if (distToPlayer <= 5 && state.phase === "playing") {
      const path = findPath(state.maze, w.x, w.y, p.x, p.y);
      if (path && path.length) next = path[0];
    }
    if (!next) {
      if (!w.target || (w.x === w.target.x && w.y === w.target.y)) {
        // Patrol toward a random far corner of its territory.
        const options = state.maze.cells.filter((c) =>
          Math.abs(c.x - w.home.x) + Math.abs(c.y - w.home.y) <= 9 &&
          Math.abs(c.x - w.x) + Math.abs(c.y - w.y) >= 5);
        w.target = options[Math.floor(Math.random() * options.length)] || w.home;
      }
      const path = findPath(state.maze, w.x, w.y, w.target.x, w.target.y);
      if (path && path.length) next = path[0];
    }
    if (!next) {
      const options = openNeighbours(state.maze, w.x, w.y);
      next = options[Math.floor(Math.random() * options.length)];
    }
    if (next) { w.fromX = w.x; w.fromY = w.y; w.x = next.x; w.y = next.y; w.moveT = 0; }
  }
  checkWispTouch();
}
function checkWispTouch() {
  if (state.phase !== "playing" || state.player.invulnerableMs > 0) return;
  const p = state.player;
  const hit = state.wisps.some((w) =>
    (w.x === p.x && w.y === p.y) || Math.hypot(w.px - p.px, w.py - p.py) < 0.42);
  if (!hit) return;
  state.wispHits++;
  state.time += SCORE.wispCostSeconds;
  state.oil = Math.max(0, state.oil - 18);
  state.score = Math.max(0, state.score - 150);
  burst(p.x, p.y, "#dfe9ff", 30);
  floater(p.x, p.y, `wisp! +${SCORE.wispCostSeconds}s`, "#dfe9ff");
  sfx.wisp();
  p.x = state.checkpoint.x; p.y = state.checkpoint.y;
  p.px = p.x; p.py = p.y; p.fromX = p.x; p.fromY = p.y; p.moveT = 1;
  p.invulnerableMs = 2200;
  state.autoPath = []; state.shakeMs = 260;
  revealAround(state);
  toast("👻 A wisp touched you — back to your last shard, +15s");
  announce("A wisp sent you back to your last shard.");
}

// ---- tools ------------------------------------------------------------------
function useHint() {
  if (state.phase !== "playing") return;
  ensureAudio();
  const target = state.shards.find((s) => !s.taken) || state.gate;
  const path = findPath(state.maze, state.player.x, state.player.y, target.x, target.y);
  if (!path || !path.length) { toast("You are already there."); return; }
  state.hintPath = path; state.hintMs = 4200;
  state.hintsUsed++; state.time += SCORE.hintCostSeconds;
  sfx.hint();
  toast(`✦ Hint: ${path.length} steps to the ${target === state.gate ? "gate" : "next shard"} (+10s)`);
}
function tryBreakWallAt(cellX, cellY, fracX, fracY) {
  const p = state.player;
  if (cellX !== p.x || cellY !== p.y) return false;
  // Which edge of the keeper's own cell was clicked?
  const edges = [["w", fracX], ["e", 1 - fracX], ["n", fracY], ["s", 1 - fracY]]
    .sort((a, b) => a[1] - b[1]);
  const dirName = edges[0][0];
  const cell = cellAt(state.maze, p.x, p.y);
  if (!cell.walls[dirName] || !cell.cracked[dirName]) return false;
  if (state.hammerCount <= 0) { toast("⚒ Cracked wall — you need a hammer for that"); sfx.locked(); return true; }
  if (breakWall(state.maze, p.x, p.y, dirName)) {
    state.hammerCount--; state.wallsBroken++;
    state.score += 120 * state.difficulty.scoreMul;
    const d = DIRS[dirName];
    burst(p.x + d.dx * 0.5, p.y + d.dy * 0.5, "#c99a55", 34);
    floater(p.x, p.y, "⚒ shortcut!", "#ffd97a");
    state.shakeMs = 220; sfx.breakWall();
    revealAround(state);
    toast("⚒ Through! A new route opens");
  }
  return true;
}
function clickCell(cellX, cellY, fracX, fracY) {
  ensureAudio();
  if (state.phase === "title") { startLevel(levelIndex); return; }
  if (state.phase !== "playing") return;
  if (tryBreakWallAt(cellX, cellY, fracX, fracY)) return;
  const p = state.player;
  const dx = cellX - p.x, dy = cellY - p.y;
  if (Math.abs(dx) + Math.abs(dy) === 1) {
    const dirName = dx === 1 ? "e" : dx === -1 ? "w" : dy === 1 ? "s" : "n";
    const cell = cellAt(state.maze, p.x, p.y);
    if (cell.walls[dirName] && cell.cracked[dirName]) {
      // Clicking the cracked wall from either side swings the hammer.
      if (state.hammerCount > 0 && breakWall(state.maze, p.x, p.y, dirName)) {
        state.hammerCount--; state.wallsBroken++; state.shakeMs = 220; sfx.breakWall();
        burst(p.x + dx * 0.5, p.y + dy * 0.5, "#c99a55", 34);
        toast("⚒ Through! A new route opens");
      } else { toast("⚒ Cracked wall — you need a hammer for that"); sfx.locked(); }
      return;
    }
  }
  const path = findPath(state.maze, p.x, p.y, cellX, cellY);
  if (path && path.length) {
    state.autoPath = path;
    state.queuedDir = null;
  } else if (path) {
    // clicked own cell: nothing
  } else {
    toast("No open route there — a cracked wall might change that");
  }
}

// ---- winning ------------------------------------------------------------------
function winLevel() {
  state.phase = "won";
  const timeBonus = Math.max(0, Math.round((state.cfg.par * 1.6 - state.time) * 6)) ;
  state.score += (1000 + timeBonus) * state.difficulty.scoreMul;
  totalScore += Math.round(state.score);
  burst(state.gate.x, state.gate.y, "#7fe0c3", 60);
  burst(state.gate.x, state.gate.y, "#ffe27a", 40);
  sfx.win();
  const ratio = state.time / state.cfg.par;
  const stars = ratio <= 1 && state.wispHits === 0 ? 3 : ratio <= 1.6 ? 2 : 1;
  const headline = stars === 3 ? "A flawless dusk walk, keeper."
    : stars === 2 ? "Out before the garden went fully dark."
    : "Out is out — the lantern held.";
  announce(`Level complete in ${state.moves} moves.`);
  showWon(state, { stars, headline, timeBonus: Math.round(timeBonus * state.difficulty.scoreMul),
                   nextName: levelConfig(levelIndex + 1).name },
    () => startLevel(levelIndex + 1), () => startLevel(levelIndex));
}

// ---- main loop ------------------------------------------------------------------
let lastMs = performance.now();
function frame(now) {
  const dtMs = Math.min(80, now - lastMs);
  lastMs = now;
  const p = state.player;
  if (state.phase === "playing") {
    state.time += dtMs / 1000;
    state.oil = Math.max(0, state.oil - state.difficulty.oilDrain * dtMs / 1000);
    if (state.hintMs > 0) state.hintMs -= dtMs;
    updateWisps(dtMs);
    if (p.moveT < 1) {
      const speed = state.oil <= 0 ? 0.55 : 1; // a dark lantern is slow
      p.moveT = Math.min(1, p.moveT + (dtMs * speed) / STEP_MS);
      const t = p.moveT, ease = t * t * (3 - 2 * t);
      p.px = p.fromX + (p.x - p.fromX) * ease;
      p.py = p.fromY + (p.y - p.fromY) * ease;
    }
    if (p.moveT >= 1 && state.phase === "playing") {
      let dir = state.heldDirs[state.heldDirs.length - 1] || state.queuedDir;
      state.queuedDir = null;
      if (!dir && state.autoPath.length) {
        const next = state.autoPath[0];
        dir = next.x > p.x ? "e" : next.x < p.x ? "w" : next.y > p.y ? "s" : "n";
        if (tryStep(dir)) state.autoPath.shift();
        else state.autoPath = [];
      } else if (dir) {
        state.autoPath = [];
        tryStep(dir);
      }
    }
  }
  if (p.bumpMs > 0) p.bumpMs -= dtMs;
  if (p.invulnerableMs > 0) p.invulnerableMs -= dtMs;
  if (state.shakeMs > 0) state.shakeMs -= dtMs;
  for (const part of state.particles) {
    part.lifeMs -= dtMs; part.x += part.vx * dtMs / 1000; part.y += part.vy * dtMs / 1000;
    part.vy += 2.4 * dtMs / 1000;
  }
  state.particles = state.particles.filter((part) => part.lifeMs > 0);
  for (const f of state.floaters) f.lifeMs -= dtMs;
  state.floaters = state.floaters.filter((f) => f.lifeMs > 0);

  drawGame(ctx, canvas, state, now);
  drawMinimap(miniCtx, minimap, state, now);
  updateHud(state);
  requestAnimationFrame(frame);
}

// ---- wiring ---------------------------------------------------------------------
attachInput({
  canvas,
  onDirDown(dir, held) {
    ensureAudio();
    if (state.phase === "title") { startLevel(levelIndex); return; }
    if (state.phase !== "playing") return;
    state.heldDirs = held;
    state.queuedDir = dir;
    state.autoPath = [];
  },
  onDirUp(dir, held) { state.heldDirs = held; },
  onAction(action) {
    ensureAudio();
    if (action === "hint") useHint();
    else if (action === "restart") startLevel(levelIndex);
    else if (action === "mute") toggleMute();
    else if (action === "confirm") {
      if (state.phase === "title") startLevel(levelIndex);
      else if (state.phase === "won") startLevel(levelIndex + 1);
    } else if (action === "pause") togglePause();
  },
  onCellClick: clickCell,
  cellFromEvent(e) {
    const rect = canvas.getBoundingClientRect();
    const L = mazeLayout(state, canvas);
    const gx = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const gy = ((e.clientY - rect.top) / rect.height) * canvas.height;
    const fx = (gx - L.ox) / L.cell, fy = (gy - L.oy) / L.cell;
    const x = Math.floor(fx), y = Math.floor(fy);
    if (x < 0 || y < 0 || x >= state.maze.cols || y >= state.maze.rows) return null;
    return { x, y, fracX: fx - x, fracY: fy - y };
  },
});
function togglePause() {
  if (state.phase === "playing") {
    state.phase = "paused";
    showPaused(() => { state.phase = "playing"; hideOverlay(); },
               () => startLevel(levelIndex));
  } else if (state.phase === "paused") {
    state.phase = "playing"; hideOverlay();
  }
}
function toggleMute() {
  ensureAudio();
  const muted = setMuted(!isMuted());
  document.getElementById("btn-sound").textContent = muted ? "♪ Muted" : "♪ Sound";
  if (!muted) sfx.click();
}
document.getElementById("btn-hint").addEventListener("click", useHint);
document.getElementById("btn-hammer").addEventListener("click", () => {
  toast(state.hammerCount > 0
    ? "⚒ Stand beside a cracked amber wall and click it"
    : "⚒ No hammer yet — they hide in the corridors");
});
document.getElementById("btn-pause").addEventListener("click", () => { ensureAudio(); togglePause(); });
document.getElementById("btn-restart").addEventListener("click", () => { ensureAudio(); sfx.click(); startLevel(levelIndex); });
document.getElementById("btn-sound").addEventListener("click", toggleMute);
document.querySelectorAll("#dpad button").forEach((b) => {
  b.addEventListener("pointerdown", (e) => {
    e.preventDefault(); ensureAudio();
    if (state.phase === "title") { startLevel(levelIndex); return; }
    state.heldDirs = [b.dataset.dir]; state.queuedDir = b.dataset.dir; state.autoPath = [];
  });
  const release = () => { state.heldDirs = state.heldDirs.filter((d) => d !== b.dataset.dir); };
  b.addEventListener("pointerup", release);
  b.addEventListener("pointerleave", release);
});

// ---- boot ---------------------------------------------------------------------
if (shotName) {
  stageShot(state, shotName);
  if (shotName === "title") showTitle(state, difficultyName, () => startLevel(levelIndex), setDifficulty);
  else if (shotName === "win") {
    const stars = 3;
    showWon(state, { stars, headline: "A flawless dusk walk, keeper.", timeBonus: 420,
                     nextName: levelConfig(levelIndex + 1).name },
      () => startLevel(levelIndex + 1), () => startLevel(levelIndex));
  } else hideOverlay();
  // Freeze the staged run so screenshots are exact renders of this state.
  state.phase = shotName === "title" ? "title" : state.phase;
  if (shotName === "cover" || shotName === "deep") state.phase = "paused";
  updateHud(state);
} else {
  startLevel(0, { title: true });
}
requestAnimationFrame(frame);
export { exploredPercent, key };
