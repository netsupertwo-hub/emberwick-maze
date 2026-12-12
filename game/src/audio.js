// audio.js — every sound is synthesized with WebAudio; no audio files.
// A soft step, a shard chime, a gate unlocking, a wisp's cold sigh.
let ctx = null, master = null, muted = false;
export function ensureAudio() {
  if (ctx) { if (ctx.state === "suspended") ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
}
export function setMuted(value) {
  muted = value;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}
export function isMuted() { return muted; }
function tone(freq, dur, { type = "sine", gain = 0.18, slideTo = null, delay = 0 } = {}) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator(), g = ctx.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(master);
  osc.start(t0); osc.stop(t0 + dur + 0.05);
}
function noise(dur, { gain = 0.1, freq = 800, delay = 0 } = {}) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buffer;
  const filter = ctx.createBiquadFilter(); filter.type = "bandpass"; filter.frequency.value = freq;
  const g = ctx.createGain(); g.gain.value = gain;
  src.connect(filter).connect(g).connect(master);
  src.start(t0);
}
export const sfx = {
  step() { noise(0.07, { gain: 0.05, freq: 420 + Math.random() * 160 }); },
  bump() { tone(110, 0.12, { type: "triangle", gain: 0.14, slideTo: 70 }); noise(0.06, { gain: 0.06, freq: 240 }); },
  shard(n) { const base = 660 * Math.pow(1.122, n); tone(base, 0.35, { gain: 0.2 }); tone(base * 1.5, 0.45, { gain: 0.14, delay: 0.07 }); },
  flask() { tone(420, 0.18, { type: "triangle", gain: 0.14, slideTo: 760 }); },
  hammerPickup() { tone(300, 0.12, { type: "square", gain: 0.07 }); tone(450, 0.14, { type: "square", gain: 0.07, delay: 0.08 }); },
  breakWall() { noise(0.35, { gain: 0.28, freq: 300 }); tone(90, 0.3, { type: "triangle", gain: 0.2, slideTo: 50 }); },
  hint() { tone(990, 0.25, { gain: 0.1 }); tone(1320, 0.3, { gain: 0.08, delay: 0.09 }); },
  wisp() { tone(880, 0.5, { gain: 0.13, slideTo: 330 }); noise(0.4, { gain: 0.07, freq: 1400 }); },
  locked() { tone(196, 0.2, { type: "triangle", gain: 0.16 }); tone(185, 0.28, { type: "triangle", gain: 0.16, delay: 0.14 }); },
  gateOpen() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.5, { gain: 0.15, delay: i * 0.11 })); },
  win() { [523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.65, { gain: 0.16, delay: i * 0.13 })); noise(0.6, { gain: 0.04, freq: 3200, delay: 0.2 }); },
  click() { tone(740, 0.07, { type: "triangle", gain: 0.08 }); },
};
