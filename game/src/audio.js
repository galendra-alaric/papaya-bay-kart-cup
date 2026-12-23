// Tiny synthesized sound kit — no audio files, everything is oscillators
// and filtered noise, so the game stays a single self-contained bundle.
// The context is only created after a user gesture (browser autoplay rules).

let ctx = null;
let master = null;
let engineOsc = null;
let engineGain = null;
let muted = false;

export function initAudio() {
  if (ctx) {
    if (ctx.state === "suspended") ctx.resume();
    return;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);

  // A soft two-stroke putter whose pitch follows the player's speed.
  engineOsc = ctx.createOscillator();
  engineOsc.type = "sawtooth";
  engineOsc.frequency.value = 55;
  const filter = ctx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 420;
  engineGain = ctx.createGain();
  engineGain.gain.value = 0;
  engineOsc.connect(filter).connect(engineGain).connect(master);
  engineOsc.start();
}

export function setMuted(value) {
  muted = value;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}
export function isMuted() { return muted; }

// speed01: 0..1.3 of top speed. Called every frame during the race.
export function engine(speed01, racing) {
  if (!ctx || !engineOsc) return;
  const t = ctx.currentTime;
  engineOsc.frequency.setTargetAtTime(52 + speed01 * 165, t, 0.06);
  engineGain.gain.setTargetAtTime(racing ? 0.028 + speed01 * 0.03 : 0, t, 0.09);
}

function tone(freq, dur, { type = "sine", vol = 0.16, slide = 0, delay = 0 } = {}) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
  gain.gain.setValueAtTime(vol, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(gain).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noise(dur, { vol = 0.14, freq = 900, delay = 0 } = {}) {
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = "bandpass";
  filter.frequency.value = freq;
  const gain = ctx.createGain();
  gain.gain.value = vol;
  src.connect(filter).connect(gain).connect(master);
  src.start(t0);
}

export const sfx = {
  countBeep() { tone(440, 0.16, { type: "square", vol: 0.10 }); },
  goBeep()    { tone(880, 0.42, { type: "square", vol: 0.12 }); },
  pickup()    { [660, 880, 1320].forEach((f, i) => tone(f, 0.14, { delay: i * 0.07, vol: 0.13 })); },
  boost()     { noise(0.55, { vol: 0.16, freq: 1400 }); tone(300, 0.5, { slide: 700, type: "sawtooth", vol: 0.06 }); },
  drift()     { noise(0.22, { vol: 0.05, freq: 2400 }); },
  shield()    { tone(520, 0.3, { type: "triangle", vol: 0.14, slide: 260 }); },
  star()      { [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.22, { delay: i * 0.09, vol: 0.12 })); },
  drop()      { tone(500, 0.18, { slide: -320, vol: 0.10 }); },
  rocket()    { noise(0.8, { vol: 0.13, freq: 700 }); tone(180, 0.7, { slide: 900, type: "sawtooth", vol: 0.05 }); },
  hit()       { noise(0.35, { vol: 0.22, freq: 300 }); tone(140, 0.35, { slide: -80, type: "square", vol: 0.12 }); },
  blocked()   { tone(980, 0.18, { type: "triangle", vol: 0.14 }); tone(1240, 0.24, { delay: 0.08, vol: 0.10 }); },
  bump()      { noise(0.12, { vol: 0.10, freq: 500 }); },
  lap()       { [880, 1175].forEach((f, i) => tone(f, 0.2, { delay: i * 0.11, vol: 0.12 })); },
  fanfare()   { [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, 0.34, { delay: i * 0.15, type: "triangle", vol: 0.15 })); },
};
