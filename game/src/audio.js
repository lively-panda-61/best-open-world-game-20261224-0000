// Procedural WebAudio: soft plucked notes, footsteps, chimes and wind.
// No audio files — every sound is synthesised, so the game stays offline.

let ctx = null, master = null, muted = false;

export function initAudio() {
  if (ctx) { ctx.resume?.(); return; }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = 0.5;
  master.connect(ctx.destination);
  startWind();
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}

function tone(freq, dur, type = 'sine', vol = 0.18, slide = 0) {
  if (!ctx || muted) return;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.value = freq;
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), ctx.currentTime + dur);
  g.gain.setValueAtTime(vol, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
  o.connect(g).connect(master);
  o.start(); o.stop(ctx.currentTime + dur);
}

export const sfx = {
  step:  () => tone(90 + Math.random() * 30, 0.07, 'triangle', 0.05),
  talk:  () => { tone(520, 0.12, 'sine', 0.14); setTimeout(() => tone(660, 0.14, 'sine', 0.12), 90); },
  shard: () => { tone(880, 0.25, 'sine', 0.16); setTimeout(() => tone(1320, 0.3, 'sine', 0.12), 80); },
  quest: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.35, 'triangle', 0.16), i * 110)),
  bell:  () => tone(392, 1.1, 'sine', 0.2),
  splash:() => tone(300, 0.2, 'sine', 0.08, -180),
  cart:  () => tone(140, 0.09, 'square', 0.035),
};

const SCALE = [262, 294, 330, 392, 440, 523, 587];
let noteTimer = 0;
export function ambientMusic(dt, night) {
  if (!ctx || muted) return;
  noteTimer -= dt;
  if (noteTimer <= 0) {
    noteTimer = 1.6 + Math.random() * 2.2;
    const base = SCALE[Math.floor(Math.random() * SCALE.length)] * (night ? 0.5 : 1);
    tone(base, 1.4, 'triangle', 0.055);
    if (Math.random() < 0.4) setTimeout(() => tone(base * 1.5, 1.1, 'sine', 0.035), 240);
  }
}

function startWind() {
  const len = ctx.sampleRate * 2;
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = (last + 0.02 * w) / 1.02; data[i] = last * 3; }
  const src = ctx.createBufferSource(); src.buffer = buf; src.loop = true;
  const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = 420;
  const g = ctx.createGain(); g.gain.value = 0.05;
  src.connect(filter).connect(g).connect(master);
  src.start();
}
