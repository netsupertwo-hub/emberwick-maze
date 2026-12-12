// input.js — keyboard, mouse and touch, translated into game intents.
// Arrow keys / WASD held down keep the keeper walking; a click on a corridor
// pathfinds there; a click on an adjacent cracked wall swings the hammer.
const KEY_DIRS = {
  ArrowUp: "n", KeyW: "n", ArrowRight: "e", KeyD: "e",
  ArrowDown: "s", KeyS: "s", ArrowLeft: "w", KeyA: "w",
};
export function attachInput({ canvas, onDirDown, onDirUp, onAction, onCellClick, cellFromEvent }) {
  const held = [];
  window.addEventListener("keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const dir = KEY_DIRS[e.code];
    if (dir) {
      e.preventDefault();
      if (!held.includes(dir)) { held.push(dir); onDirDown(dir, [...held]); }
      return;
    }
    const actions = { KeyH: "hint", Space: "hint", KeyR: "restart", KeyP: "pause",
                      Escape: "pause", KeyM: "mute", Enter: "confirm" };
    if (actions[e.code]) { e.preventDefault(); if (!e.repeat) onAction(actions[e.code]); }
  });
  window.addEventListener("keyup", (e) => {
    const dir = KEY_DIRS[e.code];
    if (!dir) return;
    const i = held.indexOf(dir);
    if (i >= 0) held.splice(i, 1);
    onDirUp(dir, [...held]);
  });
  window.addEventListener("blur", () => { held.length = 0; onDirUp(null, []); });

  canvas.addEventListener("pointerdown", (e) => {
    canvas.setPointerCapture?.(e.pointerId);
    canvas._swipe = { x: e.clientX, y: e.clientY, moved: false };
  });
  canvas.addEventListener("pointermove", (e) => {
    const s = canvas._swipe;
    if (!s || s.moved) return;
    const dx = e.clientX - s.x, dy = e.clientY - s.y;
    if (Math.hypot(dx, dy) > 26) {
      s.moved = true;
      const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "e" : "w") : (dy > 0 ? "s" : "n");
      onDirDown(dir, [dir]);
      setTimeout(() => onDirUp(dir, []), 240);
    }
  });
  canvas.addEventListener("pointerup", (e) => {
    const s = canvas._swipe; canvas._swipe = null;
    if (s && !s.moved) {
      const cell = cellFromEvent(e);
      if (cell) onCellClick(cell.x, cell.y, cell.fracX, cell.fracY);
    }
  });
  return { heldDirs: () => [...held] };
}
