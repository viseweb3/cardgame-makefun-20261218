// Emberfall Duels — tiny synthesized sound effects (WebAudio, no files).
// Everything is oscillators and filtered noise, created on first user input.

let ctx = null;
let muted = false;

export function setMuted(value) { muted = value; }
export function isMuted() { return muted; }

function ensureContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const osc = ac.createOscillator();
  const amp = ac.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  amp.gain.setValueAtTime(gain, t0);
  amp.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(amp).connect(ac.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

function noiseBurst(dur = 0.15, gain = 0.1, delay = 0) {
  if (muted) return;
  const ac = ensureContext();
  if (!ac) return;
  const t0 = ac.currentTime + delay;
  const buffer = ac.createBuffer(1, Math.floor(ac.sampleRate * dur), ac.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = ac.createBufferSource();
  src.buffer = buffer;
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 900;
  const amp = ac.createGain();
  amp.gain.value = gain;
  src.connect(filter).connect(amp).connect(ac.destination);
  src.start(t0);
}

export const sfx = {
  select: () => tone(660, 0.06, 'triangle', 0.06),
  play:   () => { noiseBurst(0.12, 0.14); tone(220, 0.14, 'triangle', 0.1, 330); },
  draw:   () => tone(520, 0.08, 'sine', 0.05, 760),
  hit:    () => { noiseBurst(0.1, 0.16); tone(140, 0.12, 'square', 0.07, 70); },
  hero:   () => { tone(196, 0.25, 'sawtooth', 0.1, 98); noiseBurst(0.2, 0.12); },
  death:  () => { tone(420, 0.3, 'triangle', 0.1, 60); noiseBurst(0.25, 0.1, 0.03); },
  surge:  () => { tone(784, 0.1, 'sine', 0.07); tone(1046, 0.14, 'sine', 0.07, null, 0.08); },
  turn:   () => tone(392, 0.1, 'triangle', 0.07, 523),
  win:    () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.35, 'triangle', 0.11, null, i * 0.13)),
  lose:   () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.4, 'triangle', 0.1, null, i * 0.16)),
};
