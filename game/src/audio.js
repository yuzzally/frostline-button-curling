// Every sound is synthesised with WebAudio: stone rumble, brush swish, the
// granite clack of a takeout, and a soft chime when an end is scored.
// Nothing is loaded, so the game stays silent-file and offline.

let ctx = null;
let master = null;
let rumble = null;
let muted = false;

export function ensureAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = muted ? 0 : 0.5;
  master.connect(ctx.destination);
  return ctx;
}

export function setMuted(value) {
  muted = value;
  if (master) master.gain.value = muted ? 0 : 0.5;
}

export function isMuted() {
  return muted;
}

function noiseBuffer(seconds) {
  const len = Math.max(1, Math.floor(ctx.sampleRate * seconds));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}

function tone(freq, dur, type, gain, slideTo) {
  if (!ensureAudio()) return;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
  g.gain.setValueAtTime(gain, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
  osc.connect(g).connect(master);
  osc.start();
  osc.stop(ctx.currentTime + dur + 0.02);
}

// The low rolling rumble follows the sliding stone's speed.
export function startRumble() {
  if (!ensureAudio() || rumble) return;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(2);
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 240;
  const g = ctx.createGain();
  g.gain.value = 0.0;
  src.connect(filter).connect(g).connect(master);
  src.start();
  rumble = { src, filter, g };
}

export function updateRumble(speed, sweeping) {
  if (!rumble) return;
  const level = Math.min(0.22, speed / 2400) * (sweeping ? 1.35 : 1);
  rumble.g.gain.setTargetAtTime(level, ctx.currentTime, 0.06);
  rumble.filter.frequency.setTargetAtTime(180 + speed * 0.9, ctx.currentTime, 0.06);
}

export function stopRumble() {
  if (!rumble) return;
  const { src, g } = rumble;
  g.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
  setTimeout(() => { try { src.stop(); } catch { /* already stopped */ } }, 220);
  rumble = null;
}

export function brushSwish(strength) {
  if (!ensureAudio()) return;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(0.16);
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = 2600;
  filter.Q.value = 0.8;
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.05 + strength * 0.1, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.16);
  src.connect(filter).connect(g).connect(master);
  src.start();
}

export function graniteClack(force) {
  if (!ensureAudio()) return;
  const level = Math.min(0.5, 0.08 + force / 900);
  tone(1900 + Math.random() * 500, 0.07, 'triangle', level, 900);
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(0.05);
  const filter = ctx.createBiquadFilter();
  filter.type = 'highpass';
  filter.frequency.value = 3200;
  const g = ctx.createGain();
  g.gain.setValueAtTime(level * 0.7, ctx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.05);
  src.connect(filter).connect(g).connect(master);
  src.start();
}

export function releaseWhoosh() {
  tone(320, 0.28, 'sine', 0.12, 90);
}

export function scoreChime(points) {
  if (!ensureAudio()) return;
  const base = [523.25, 659.25, 783.99, 1046.5];
  for (let i = 0; i < Math.min(4, 1 + points); i++) {
    setTimeout(() => tone(base[i], 0.34, 'sine', 0.16), i * 110);
  }
}

export function uiClick() {
  tone(740, 0.06, 'square', 0.05, 520);
}

export function hammerBell() {
  tone(1174.7, 0.5, 'sine', 0.14, 1170);
  setTimeout(() => tone(880, 0.45, 'sine', 0.1), 140);
}
