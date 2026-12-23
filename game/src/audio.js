// Tiny procedural sound: engine hum, pickups, boosts and spins.
// Everything is synthesized, so the game ships no audio files.
let ctx = null, engine = null, engineGain = null;

export function unlockAudio() {
  if (ctx) { ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    engine = ctx.createOscillator();
    engineGain = ctx.createGain();
    engine.type = 'sawtooth';
    engine.frequency.value = 60;
    engineGain.gain.value = 0;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 700;
    engine.connect(filter).connect(engineGain).connect(ctx.destination);
    engine.start();
  } catch { /* silent is fine */ }
}

export function engineSound(speedRatio, boosting) {
  if (!ctx) return;
  engine.frequency.value = 55 + speedRatio * 165 + (boosting ? 40 : 0);
  engineGain.gain.value = 0.015 + speedRatio * 0.03;
}

function blip(freq, dur, type = 'square', vol = 0.08, slide = 0) {
  if (!ctx) return;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.value = freq;
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), ctx.currentTime + dur);
  g.gain.setValueAtTime(vol, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
  o.connect(g).connect(ctx.destination);
  o.start(); o.stop(ctx.currentTime + dur);
}

export const sfx = {
  pickup: () => { blip(880, 0.09); setTimeout(() => blip(1320, 0.12), 70); },
  boost: () => blip(300, 0.45, 'sawtooth', 0.07, 700),
  spin: () => blip(700, 0.5, 'triangle', 0.1, -550),
  shield: () => blip(520, 0.25, 'sine', 0.1, 300),
  rocket: () => blip(200, 0.6, 'sawtooth', 0.06, 900),
  count: final => blip(final ? 1046 : 523, final ? 0.5 : 0.18, 'square', 0.09),
  lap: () => { blip(784, 0.12); setTimeout(() => blip(1046, 0.2), 110); },
  finish: () => [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => blip(f, 0.35, 'triangle', 0.1), i * 160)),
};
