// Tiny WebAudio synth: stone rumble, brush swish, clack and chime.
export class RinkAudio {
  constructor() { this.ctx = null; this.muted = false; }
  ensure() {
    if (!this.ctx) { try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { this.ctx = null; } }
    if (this.ctx && this.ctx.state === "suspended") this.ctx.resume();
  }
  tone(freq, dur, type, gain) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(this.ctx.destination); o.start(t); o.stop(t + dur);
  }
  clack() { this.tone(190, 0.09, "square", 0.12); this.tone(90, 0.14, "sine", 0.16); }
  release() { this.tone(140, 0.25, "sine", 0.08); }
  sweep() { this.tone(900 + Math.random() * 500, 0.06, "triangle", 0.025); }
  score() { [523, 659, 784].forEach((f, i) => setTimeout(() => this.tone(f, 0.22, "sine", 0.09), i * 110)); }
}
