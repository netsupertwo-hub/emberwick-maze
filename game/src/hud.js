// hud.js — the side panels and overlays: run stats, shards, oil, tools,
// title / pause / level-complete cards. The canvas shows the maze; this
// shows that the run is timed, counted and scored.
import { DIFFICULTIES, formatPar, formatTime } from "./config.js";
import { exploredPercent, gateOpen } from "./world.js";

const $ = (id) => document.getElementById(id);
let toastTimer = null;
export function toast(text, ms = 2400) {
  const el = $("toast");
  el.textContent = text;
  el.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("show"), ms);
}
export function announce(text) { $("status").textContent = text; }

export function updateHud(state) {
  $("level-name").textContent = `Level ${state.cfg.index + 1} · ${state.cfg.name}`;
  const left = state.shards.length - state.shardsGot;
  $("level-goal").textContent = gateOpen(state)
    ? "The gate is open — reach the EXIT!"
    : `Collect ${left} more moon shard${left === 1 ? "" : "s"}, then reach the gate`;
  $("stat-time").textContent = formatTime(state.time);
  $("stat-moves").textContent = String(state.moves);
  $("stat-score").textContent = String(Math.round(state.score));
  $("stat-par").textContent = formatPar(state.cfg.par);
  const pct = exploredPercent(state);
  $("stat-explored").textContent = `${pct}%`;
  $("bar-explored").style.width = `${pct}%`;
  $("shards").innerHTML = state.shards.map((s) =>
    `<span class="${s.taken ? "got" : "missing"}">◆</span>`).join("");
  $("objective-text").textContent = gateOpen(state)
    ? "Every shard is lit. The gate stands open — go!"
    : "The gate stays sealed until every shard is lit. Shards hide in far dead ends.";
  const oil = Math.max(0, Math.round(state.oil));
  $("stat-oil").textContent = String(oil);
  $("bar-oil").style.width = `${oil}%`;
  $("bar-oil").parentElement.classList.toggle("low", oil < 28);
  $("hammer-count").textContent = `×${state.hammerCount} · click a cracked wall`;
  $("btn-hammer").disabled = state.hammerCount <= 0;
}

export function showTitle(state, difficultyName, onStart, onDifficulty) {
  const overlay = $("overlay");
  overlay.className = "show";
  overlay.innerHTML = `
    <div class="card">
      <div class="big-mark">◆</div>
      <h2>Emberwick</h2>
      <p>You are the lantern keeper. The garden maze has swallowed the
      <b>moon shards</b> — find every one, keep your oil burning,
      dodge the pale wisps, and slip out through the gate.</p>
      <p class="controls-line">←↑↓→ / WASD move · click a corridor to walk there<br>
      H hint (+10s) · ⚒ hammer breaks cracked walls · R restart · P pause</p>
      <div class="diff-row">${Object.entries(DIFFICULTIES).map(([name, d]) =>
        `<button type="button" data-diff="${name}" class="${name === difficultyName ? "selected" : ""}"
          title="${d.blurb}">${d.label}</button>`).join("")}</div>
      <button type="button" class="primary" id="overlay-start">🪔 Light the lantern — Level ${state.cfg.index + 1}</button>
    </div>`;
  overlay.querySelectorAll("[data-diff]").forEach((b) =>
    b.addEventListener("click", () => onDifficulty(b.dataset.diff)));
  $("overlay-start").addEventListener("click", onStart);
}
export function showPaused(onResume, onRestart) {
  const overlay = $("overlay");
  overlay.className = "show";
  overlay.innerHTML = `
    <div class="card"><div class="big-mark">❚❚</div><h2>Paused</h2>
      <p>The lantern waits. The wisps, politely, also wait.</p>
      <button type="button" class="primary" id="overlay-resume">Keep walking</button>
      <p><button type="button" id="overlay-restart">↺ Restart this level</button></p>
    </div>`;
  $("overlay-resume").addEventListener("click", onResume);
  $("overlay-restart").addEventListener("click", onRestart);
}
export function showWon(state, result, onNext, onReplay) {
  const overlay = $("overlay");
  overlay.className = "show";
  const stars = [1, 2, 3].map((i) =>
    `<span class="${i <= result.stars ? "" : "off"}">★</span>`).join("");
  overlay.innerHTML = `
    <div class="card">
      <div class="stars">${stars}</div>
      <h2>Through the gate!</h2>
      <p>${result.headline}</p>
      <div class="result-grid">
        <span>Time <b>${formatTime(state.time)}</b></span>
        <span>Par <b>${formatPar(state.cfg.par)}</b></span>
        <span>Moves <b>${state.moves}</b></span>
        <span>Map explored <b>${exploredPercent(state)}%</b></span>
        <span>Hints used <b>${state.hintsUsed}</b></span>
        <span>Wisp touches <b>${state.wispHits}</b></span>
        <span>Time bonus <b>+${result.timeBonus}</b></span>
        <span>Final score <b>${Math.round(state.score)}</b></span>
      </div>
      <button type="button" class="primary" id="overlay-next">Next level → ${result.nextName}</button>
      <p><button type="button" id="overlay-replay">↺ Replay for a better score</button></p>
    </div>`;
  $("overlay-next").addEventListener("click", onNext);
  $("overlay-replay").addEventListener("click", onReplay);
}
export function hideOverlay() {
  const overlay = $("overlay");
  overlay.className = "";
  overlay.innerHTML = "";
}
