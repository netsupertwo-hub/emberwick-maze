// render.js — draws the garden maze, its keeper and wisps, and the minimap.
// Explored corridors glow warm from the lantern; the rest stays in dusk blue,
// so the map visibly fills as the run goes on.
import { cellAt, key } from "./maze.js";
import { gateOpen } from "./world.js";

export function mazeLayout(state, canvas) {
  const pad = 26;
  const cell = Math.min((canvas.width - pad * 2) / state.maze.cols,
                        (canvas.height - pad * 2) / state.maze.rows);
  return { cell, ox: (canvas.width - cell * state.maze.cols) / 2,
           oy: (canvas.height - cell * state.maze.rows) / 2 };
}
const cx = (L, x) => L.ox + (x + 0.5) * L.cell;
const cy = (L, y) => L.oy + (y + 0.5) * L.cell;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}

export function drawGame(ctx, canvas, state, now) {
  const L = mazeLayout(state, canvas), { maze, player } = state;
  const shake = state.shakeMs > 0 ? (Math.random() - 0.5) * 7 : 0;
  ctx.save(); ctx.translate(shake, shake * 0.6);
  const bg = ctx.createLinearGradient(0, 0, 0, canvas.height);
  bg.addColorStop(0, "#24335e"); bg.addColorStop(1, "#141f3d");
  ctx.fillStyle = bg; ctx.fillRect(-10, -10, canvas.width + 20, canvas.height + 20);
  drawFireflies(ctx, canvas, now);

  // Floor: warm where explored, cold dusk where not.
  for (const c of maze.cells) {
    const seen = state.explored.has(key(c.x, c.y));
    const checker = (c.x + c.y) % 2 === 0;
    ctx.fillStyle = seen ? (checker ? "#8a7a52" : "#7d6e49") : (checker ? "#2a3860" : "#26335a");
    ctx.fillRect(L.ox + c.x * L.cell, L.oy + c.y * L.cell, L.cell + 0.5, L.cell + 0.5);
    if (seen) { // mossy speckles, fixed per cell so they never shimmer
      ctx.fillStyle = "#00000018";
      const s = ((c.x * 73856093) ^ (c.y * 19349663)) >>> 0;
      ctx.beginPath();
      ctx.arc(L.ox + (c.x + 0.25 + (s % 50) / 100) * L.cell,
              L.oy + (c.y + 0.25 + ((s >> 6) % 50) / 100) * L.cell, L.cell * 0.07, 0, 7);
      ctx.fill();
    }
  }
  // Walked trail.
  ctx.fillStyle = "#ffd97a55";
  for (const t of state.trail) {
    ctx.beginPath(); ctx.arc(cx(L, t.x), cy(L, t.y), L.cell * 0.11, 0, 7); ctx.fill();
  }
  // Hint path sparkles.
  if (state.hintPath && state.hintMs > 0) {
    state.hintPath.forEach((p, i) => {
      const pulse = 0.5 + 0.5 * Math.sin(now / 160 - i * 0.55);
      ctx.fillStyle = `rgba(127,224,195,${0.35 + pulse * 0.6})`;
      ctx.beginPath(); ctx.arc(cx(L, p.x), cy(L, p.y), L.cell * (0.13 + pulse * 0.07), 0, 7); ctx.fill();
    });
  }
  drawWalls(ctx, L, state);
  drawGate(ctx, L, state, now);
  for (const f of state.flasks) if (!f.taken) drawFlask(ctx, L, f, now);
  for (const h of state.hammers) if (!h.taken) drawHammer(ctx, L, h, now);
  for (const s of state.shards) if (!s.taken) drawShard(ctx, L, s, now, state.explored.has(key(s.x, s.y)));
  for (const w of state.wisps) drawWisp(ctx, L, w, now);
  drawKeeper(ctx, L, state, now);
  drawParticles(ctx, L, state);
  drawLanternLight(ctx, canvas, L, state, now);
  drawFloaters(ctx, L, state);
  ctx.restore();
}

function drawFireflies(ctx, canvas, now) {
  ctx.fillStyle = "#ffe9a8";
  for (let i = 0; i < 42; i++) {
    const seed = i * 2654435761 >>> 0;
    const x = (seed % canvas.width) + Math.sin(now / 2400 + i) * 14;
    const y = ((seed >> 8) % canvas.height) + Math.cos(now / 3000 + i * 1.7) * 10;
    ctx.globalAlpha = 0.12 + 0.2 * (0.5 + 0.5 * Math.sin(now / 700 + i * 2.3));
    ctx.beginPath(); ctx.arc(x, y, 1.8, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawWalls(ctx, L, state) {
  const { maze } = state;
  ctx.lineCap = "round";
  const segment = (x1, y1, x2, y2, seen, cracked) => {
    ctx.strokeStyle = cracked ? "#8a6a3a" : seen ? "#2e6b4f" : "#1d2c50";
    ctx.lineWidth = L.cell * 0.34;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.strokeStyle = cracked ? "#c99a55" : seen ? "#4c9a6d" : "#2b3f6e";
    ctx.lineWidth = L.cell * 0.20;
    ctx.beginPath(); ctx.moveTo(x1, y1 - L.cell * 0.045); ctx.lineTo(x2, y2 - L.cell * 0.045); ctx.stroke();
    if (cracked) { // pale fracture lines: this wall can be broken
      ctx.strokeStyle = "#ffe9b0"; ctx.lineWidth = Math.max(1.4, L.cell * 0.045);
      const mx = (x1 + x2) / 2, my = (y1 + y2) / 2, d = L.cell * 0.16;
      ctx.beginPath();
      ctx.moveTo(mx - d, my - d * 0.4); ctx.lineTo(mx - d * 0.2, my + d * 0.2);
      ctx.lineTo(mx + d * 0.35, my - d * 0.25); ctx.lineTo(mx + d, my + d * 0.45);
      ctx.stroke();
    }
  };
  for (const c of maze.cells) {
    const seen = state.explored.has(key(c.x, c.y));
    const x0 = L.ox + c.x * L.cell, y0 = L.oy + c.y * L.cell, x1 = x0 + L.cell, y1 = y0 + L.cell;
    if (c.walls.n) segment(x0, y0, x1, y0, seen, c.cracked.n);
    if (c.walls.w) segment(x0, y0, x0, y1, seen, c.cracked.w);
    if (c.y === maze.rows - 1 && c.walls.s) segment(x0, y1, x1, y1, seen, c.cracked.s);
    if (c.x === maze.cols - 1 && c.walls.e) segment(x1, y0, x1, y1, seen, c.cracked.e);
  }
}

function drawGate(ctx, L, state, now) {
  const g = state.gate, x = cx(L, g.x), y = cy(L, g.y), r = L.cell * 0.46;
  const open = gateOpen(state);
  const pulse = 0.5 + 0.5 * Math.sin(now / 420);
  const glow = ctx.createRadialGradient(x, y, 2, x, y, r * (2.1 + pulse * 0.5));
  glow.addColorStop(0, open ? "rgba(127,224,195,.85)" : "rgba(127,160,224,.5)");
  glow.addColorStop(1, "rgba(127,224,195,0)");
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y, r * 2.6, 0, 7); ctx.fill();
  ctx.strokeStyle = open ? "#a8f2d8" : "#8fa8d8"; ctx.lineWidth = Math.max(2.5, L.cell * 0.09);
  ctx.beginPath(); ctx.arc(x, y + r * 0.55, r, Math.PI, 0); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - r, y + r * 0.55); ctx.lineTo(x - r, y + r * 1.05);
  ctx.moveTo(x + r, y + r * 0.55); ctx.lineTo(x + r, y + r * 1.05); ctx.stroke();
  ctx.fillStyle = open ? "#eafff6" : "#c7d6f5";
  ctx.font = `bold ${Math.max(12, L.cell * 0.46)}px Georgia, serif`;
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  ctx.fillText(open ? "EXIT" : "🔒", x, y + r * 0.42);
  // A labelled pill so the way out reads at a glance, even shrunk.
  const label = open ? "EXIT →" : `GATE ${state.shardsGot}/${state.shards.length} ◆`;
  ctx.font = `bold ${Math.max(12, L.cell * 0.44)}px Georgia, serif`;
  const w = ctx.measureText(label).width + 16, ly = y - r * 1.55;
  ctx.fillStyle = open ? "#0d3a2eee" : "#10182eee";
  ctx.strokeStyle = open ? "#7fe0c3" : "#ffd97a"; ctx.lineWidth = 1.6;
  roundRect(ctx, x - w / 2, ly - 12, w, 24, 12); ctx.fill(); ctx.stroke();
  ctx.fillStyle = open ? "#a8f2d8" : "#ffe27a";
  ctx.fillText(label, x, ly + 1);
}

function drawShard(ctx, L, s, now, seen) {
  const x = cx(L, s.x), y = cy(L, s.y) + Math.sin(now / 380 + s.x) * L.cell * 0.06, r = L.cell * 0.30;
  const glow = ctx.createRadialGradient(x, y, 1, x, y, r * 2.4);
  glow.addColorStop(0, "rgba(255,226,122,.9)"); glow.addColorStop(1, "rgba(255,226,122,0)");
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y, r * 2.4, 0, 7); ctx.fill();
  ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(now / 600 + s.y) * 0.18);
  ctx.fillStyle = seen ? "#ffe27a" : "#e8cf7e";
  ctx.strokeStyle = "#a8741a"; ctx.lineWidth = 1.6;
  ctx.beginPath(); ctx.moveTo(0, -r); ctx.lineTo(r * 0.68, 0); ctx.lineTo(0, r); ctx.lineTo(-r * 0.68, 0);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#fff6da";
  ctx.beginPath(); ctx.moveTo(0, -r); ctx.lineTo(r * 0.34, 0); ctx.lineTo(0, r * 0.2); ctx.lineTo(-r * 0.34, 0);
  ctx.closePath(); ctx.fill();
  ctx.restore();
}
function drawFlask(ctx, L, f, now) {
  const x = cx(L, f.x), y = cy(L, f.y) + Math.sin(now / 500 + f.x * 2) * 2, r = L.cell * 0.24;
  ctx.fillStyle = "#e8913a"; ctx.strokeStyle = "#7a4a14"; ctx.lineWidth = 1.5;
  roundRect(ctx, x - r * 0.75, y - r * 0.35, r * 1.5, r * 1.35, r * 0.45); ctx.fill(); ctx.stroke();
  ctx.fillStyle = "#5a3a1a"; ctx.fillRect(x - r * 0.32, y - r * 0.95, r * 0.64, r * 0.65);
  ctx.fillStyle = "#ffe9b0"; ctx.beginPath(); ctx.arc(x, y + r * 0.3, r * 0.34, 0, 7); ctx.fill();
}
function drawHammer(ctx, L, h, now) {
  const x = cx(L, h.x), y = cy(L, h.y), r = L.cell * 0.3;
  ctx.save(); ctx.translate(x, y); ctx.rotate(-0.6 + Math.sin(now / 700) * 0.06);
  ctx.strokeStyle = "#8a5f2b"; ctx.lineWidth = Math.max(3, L.cell * 0.11); ctx.lineCap = "round";
  ctx.beginPath(); ctx.moveTo(0, r); ctx.lineTo(0, -r * 0.55); ctx.stroke();
  ctx.fillStyle = "#b9c4de"; ctx.strokeStyle = "#5a6a8c"; ctx.lineWidth = 1.4;
  roundRect(ctx, -r * 0.85, -r * 1.05, r * 1.7, r * 0.62, 3); ctx.fill(); ctx.stroke();
  ctx.restore();
}
function drawWisp(ctx, L, w, now) {
  const x = cx(L, w.px), y = cy(L, w.py) + Math.sin(now / 300 + w.home.x) * L.cell * 0.07, r = L.cell * 0.34;
  const glow = ctx.createRadialGradient(x, y, 1, x, y, r * 2.3);
  glow.addColorStop(0, "rgba(200,220,255,.75)"); glow.addColorStop(1, "rgba(200,220,255,0)");
  ctx.fillStyle = glow; ctx.beginPath(); ctx.arc(x, y, r * 2.3, 0, 7); ctx.fill();
  ctx.fillStyle = "#e8f0ff";
  ctx.beginPath();
  ctx.arc(x, y - r * 0.15, r * 0.78, Math.PI * 0.95, Math.PI * 2.05);
  for (let i = 0; i <= 4; i++) {
    const fx = x + r * 0.78 - (i / 4) * r * 1.56;
    ctx.lineTo(fx, y + r * (i % 2 ? 0.95 : 0.55));
  }
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = "#22335e";
  ctx.beginPath(); ctx.arc(x - r * 0.3, y - r * 0.22, r * 0.13, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(x + r * 0.3, y - r * 0.22, r * 0.13, 0, 7); ctx.fill();
}
function drawKeeper(ctx, L, state, now) {
  const p = state.player;
  if (p.invulnerableMs > 0 && Math.floor(now / 110) % 2 === 0) ctx.globalAlpha = 0.45;
  const bob = p.moveT < 1 ? Math.abs(Math.sin(p.moveT * Math.PI)) * L.cell * 0.07 : Math.sin(now / 600) * 1.2;
  const x = cx(L, p.px), y = cy(L, p.py) - bob, r = L.cell * 0.42;
  ctx.fillStyle = "#00000044";
  ctx.beginPath(); ctx.ellipse(x, cy(L, p.py) + r * 0.95, r * 0.8, r * 0.28, 0, 0, 7); ctx.fill();
  // Cloak
  ctx.fillStyle = "#b3543a"; ctx.strokeStyle = "#6e2f1e"; ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(x, y - r * 1.05);
  ctx.quadraticCurveTo(x + r * 0.95, y - r * 0.2, x + r * 0.78, y + r * 0.95);
  ctx.quadraticCurveTo(x, y + r * 0.65, x - r * 0.78, y + r * 0.95);
  ctx.quadraticCurveTo(x - r * 0.95, y - r * 0.2, x, y - r * 1.05);
  ctx.fill(); ctx.stroke();
  // Hood and face
  ctx.fillStyle = "#8a3d28"; ctx.beginPath(); ctx.arc(x, y - r * 0.55, r * 0.58, 0, 7); ctx.fill();
  ctx.fillStyle = "#f2c99a"; ctx.beginPath(); ctx.arc(x, y - r * 0.48, r * 0.4, 0, 7); ctx.fill();
  ctx.fillStyle = "#33241a";
  const look = { e: [0.14, 0], w: [-0.14, 0], n: [0, -0.1], s: [0, 0.1] }[p.facing] || [0, 0];
  ctx.beginPath(); ctx.arc(x + (look[0] - 0.14) * r, y - r * 0.5 + look[1] * r, r * 0.07, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(x + (look[0] + 0.14) * r, y - r * 0.5 + look[1] * r, r * 0.07, 0, 7); ctx.fill();
  // Lantern, held toward the facing side
  const side = p.facing === "w" ? -1 : 1;
  const lx = x + side * r * 0.95, ly = y + r * 0.35 + Math.sin(now / 340) * 1.6;
  ctx.strokeStyle = "#4a3418"; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x + side * r * 0.5, y + r * 0.1); ctx.lineTo(lx, ly - r * 0.42); ctx.stroke();
  const flame = ctx.createRadialGradient(lx, ly, 1, lx, ly, r * 1.15);
  flame.addColorStop(0, "rgba(255,240,190,.95)"); flame.addColorStop(0.4, "rgba(255,184,77,.55)");
  flame.addColorStop(1, "rgba(255,184,77,0)");
  ctx.fillStyle = flame; ctx.beginPath(); ctx.arc(lx, ly, r * 1.15, 0, 7); ctx.fill();
  ctx.strokeStyle = "#3a2a12"; ctx.lineWidth = 1.8;
  roundRect(ctx, lx - r * 0.3, ly - r * 0.42, r * 0.6, r * 0.84, 3); ctx.stroke();
  ctx.fillStyle = "#ffd97a"; roundRect(ctx, lx - r * 0.2, ly - r * 0.3, r * 0.4, r * 0.6, 2); ctx.fill();
  ctx.globalAlpha = 1;
}
function drawLanternLight(ctx, canvas, L, state, now) {
  const p = state.player, x = cx(L, p.px), y = cy(L, p.py);
  const oilFrac = Math.max(0, state.oil) / 100;
  const radius = L.cell * (3.2 + oilFrac * 4.6) * (1 + Math.sin(now / 480) * 0.02);
  const warm = ctx.createRadialGradient(x, y, 4, x, y, radius);
  warm.addColorStop(0, "rgba(255,205,110,.34)"); warm.addColorStop(1, "rgba(255,205,110,0)");
  ctx.globalCompositeOperation = "lighter";
  ctx.fillStyle = warm; ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.globalCompositeOperation = "source-over";
  // Dusk closes in as the oil runs low.
  if (oilFrac < 0.55) {
    const dark = ctx.createRadialGradient(x, y, radius * 0.45, x, y, radius * 1.7);
    dark.addColorStop(0, "rgba(5,8,20,0)");
    dark.addColorStop(1, `rgba(5,8,20,${0.62 - oilFrac})`);
    ctx.fillStyle = dark; ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
}
function drawParticles(ctx, L, state) {
  for (const p of state.particles) {
    ctx.globalAlpha = Math.max(0, p.lifeMs / p.maxLifeMs);
    ctx.fillStyle = p.color;
    ctx.beginPath(); ctx.arc(cx(L, p.x), cy(L, p.y), p.size, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
}
function drawFloaters(ctx, L, state) {
  ctx.textAlign = "center"; ctx.textBaseline = "middle";
  for (const f of state.floaters) {
    ctx.globalAlpha = Math.max(0, Math.min(1, f.lifeMs / 500));
    ctx.font = `bold ${Math.max(14, L.cell * 0.5)}px Georgia, serif`;
    ctx.strokeStyle = "#10182e"; ctx.lineWidth = 4;
    const x = cx(L, f.x), y = cy(L, f.y) - (1 - f.lifeMs / f.maxLifeMs) * L.cell * 1.1;
    ctx.strokeText(f.text, x, y);
    ctx.fillStyle = f.color; ctx.fillText(f.text, x, y);
  }
  ctx.globalAlpha = 1;
}

export function drawMinimap(ctx, canvas, state, now) {
  const { maze } = state;
  ctx.fillStyle = "#0e1730"; ctx.fillRect(0, 0, canvas.width, canvas.height);
  const cell = Math.min(canvas.width / maze.cols, canvas.height / maze.rows);
  const ox = (canvas.width - cell * maze.cols) / 2, oy = (canvas.height - cell * maze.rows) / 2;
  for (const c of maze.cells) {
    if (!state.explored.has(key(c.x, c.y))) continue;
    ctx.fillStyle = "#c9b078";
    ctx.fillRect(ox + c.x * cell, oy + c.y * cell, cell - 0.6, cell - 0.6);
  }
  ctx.strokeStyle = "#2e6b4f"; ctx.lineWidth = Math.max(1.2, cell * 0.22); ctx.lineCap = "round";
  for (const c of maze.cells) {
    if (!state.explored.has(key(c.x, c.y))) continue;
    const x0 = ox + c.x * cell, y0 = oy + c.y * cell;
    ctx.beginPath();
    if (c.walls.n) { ctx.moveTo(x0, y0); ctx.lineTo(x0 + cell, y0); }
    if (c.walls.w) { ctx.moveTo(x0, y0); ctx.lineTo(x0, y0 + cell); }
    if (c.walls.s) { ctx.moveTo(x0, y0 + cell); ctx.lineTo(x0 + cell, y0 + cell); }
    if (c.walls.e) { ctx.moveTo(x0 + cell, y0); ctx.lineTo(x0 + cell, y0 + cell); }
    ctx.stroke();
  }
  const dot = (x, y, color, r = cell * 0.42) => {
    ctx.fillStyle = color; ctx.beginPath();
    ctx.arc(ox + (x + 0.5) * cell, oy + (y + 0.5) * cell, Math.max(2.6, r), 0, 7); ctx.fill();
  };
  for (const s of state.shards) if (!s.taken && state.explored.has(key(s.x, s.y))) dot(s.x, s.y, "#ffe27a");
  dot(state.gate.x, state.gate.y, gateOpen(state) ? "#7fe0c3" : "#5f7fb8", cell * 0.5);
  for (const w of state.wisps) if (state.explored.has(key(w.x, w.y))) dot(w.px, w.py, "#dfe9ff", cell * 0.36);
  const pulse = 1 + Math.sin(now / 300) * 0.18;
  dot(state.player.px, state.player.py, "#ffb84d", cell * 0.46 * pulse);
  ctx.strokeStyle = "#fff3cf"; ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(ox + (state.player.px + 0.5) * cell, oy + (state.player.py + 0.5) * cell,
          Math.max(3.4, cell * 0.52 * pulse), 0, 7);
  ctx.stroke();
}
export { cellAt };
