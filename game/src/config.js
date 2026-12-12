// config.js — levels, difficulties and scoring for Emberwick.
// Each level grows the maze and adds a reason to plan: more shards to route
// between, wisps patrolling the corridors, cracked walls a hammer can open.
export const LEVELS = [
  { name: "First Hedge",        cols: 15, rows: 11, shards: 2, wisps: 0, oilFlasks: 2, hammers: 0, cracked: 0,  braid: 0.05, par: 75 },
  { name: "Lantern Lane",       cols: 17, rows: 12, shards: 2, wisps: 1, oilFlasks: 2, hammers: 1, cracked: 4,  braid: 0.06, par: 95 },
  { name: "The Wisp Garden",    cols: 19, rows: 13, shards: 3, wisps: 2, oilFlasks: 3, hammers: 1, cracked: 6,  braid: 0.07, par: 125 },
  { name: "Bramble Court",      cols: 21, rows: 14, shards: 3, wisps: 2, oilFlasks: 3, hammers: 2, cracked: 8,  braid: 0.08, par: 150 },
  { name: "Moonshard Hollow",   cols: 23, rows: 15, shards: 4, wisps: 3, oilFlasks: 4, hammers: 2, cracked: 10, braid: 0.09, par: 185 },
  { name: "The Long Dusk",      cols: 25, rows: 16, shards: 4, wisps: 4, oilFlasks: 4, hammers: 2, cracked: 12, braid: 0.10, par: 220 },
  { name: "Keeper's Trial",     cols: 27, rows: 17, shards: 5, wisps: 5, oilFlasks: 5, hammers: 3, cracked: 14, braid: 0.11, par: 265 },
  { name: "Emberwick Deep",     cols: 29, rows: 18, shards: 5, wisps: 6, oilFlasks: 5, hammers: 3, cracked: 16, braid: 0.12, par: 315 },
];
export const DIFFICULTIES = {
  story:     { label: "Story",     oilDrain: 0.30, wispStepMs: 820, scoreMul: 1,   blurb: "a gentle walk" },
  classic:   { label: "Classic",   oilDrain: 0.55, wispStepMs: 660, scoreMul: 1.5, blurb: "the intended dusk" },
  nightmare: { label: "Nightmare", oilDrain: 0.85, wispStepMs: 520, scoreMul: 2.5, blurb: "wisps are hungry" },
};
export const SCORE = { shard: 500, flask: 60, hammer: 80, exploredCell: 4, hintCostSeconds: 10, wispCostSeconds: 15 };
export const DIRS = {
  n: { dx: 0, dy: -1, wall: "n", opposite: "s" },
  e: { dx: 1, dy: 0, wall: "e", opposite: "w" },
  s: { dx: 0, dy: 1, wall: "s", opposite: "n" },
  w: { dx: -1, dy: 0, wall: "w", opposite: "e" },
};
export function levelConfig(index) {
  if (index < LEVELS.length) return { ...LEVELS[index], index };
  // Past the named levels the garden keeps growing, a little each time.
  const base = LEVELS[LEVELS.length - 1];
  const extra = index - LEVELS.length + 1;
  return { ...base, index, name: `Emberwick Deep ${extra + 1}`,
    cols: Math.min(39, base.cols + extra * 2), rows: Math.min(24, base.rows + extra),
    wisps: base.wisps + extra, par: base.par + extra * 45 };
}
export function formatTime(seconds) {
  const m = Math.floor(seconds / 60);
  const s = seconds - m * 60;
  return `${m}:${s.toFixed(1).padStart(4, "0")}`;
}
export function formatPar(seconds) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}
