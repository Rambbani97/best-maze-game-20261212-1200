// Fully synthesised WebAudio: footsteps, pickups, gates, collapses, a
// proximity pulse for shadows, a win fanfare and a quiet ambient pad loop.
// No audio files, no network — every sound is built from oscillators.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.ambientNodes = null;
    this.pulseGain = null;
  }

  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    this.master.connect(this.ctx.destination);
    this.startAmbient();
    this.startPulse();
    return true;
  }

  tone(freq, dur, type, vol, slideTo) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    gain.gain.setValueAtTime(vol || 0.2, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain); gain.connect(this.master);
    osc.start(t); osc.stop(t + dur + 0.02);
  }

  noise(dur, vol, filterFreq) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = filterFreq || 800;
    const gain = this.ctx.createGain();
    gain.gain.value = vol || 0.25;
    src.connect(filter); filter.connect(gain); gain.connect(this.master);
    src.start(t);
  }

  step(sprinting) { this.noise(0.05, sprinting ? 0.10 : 0.06, 500); }
  bump() { this.tone(90, 0.08, 'square', 0.08); }
  key() { this.tone(880, 0.12, 'triangle', 0.22); setTimeout(() => this.tone(1318, 0.18, 'triangle', 0.2), 70); }
  star() { [1046, 1318, 1568].forEach((f, i) => setTimeout(() => this.tone(f, 0.14, 'sine', 0.18), i * 55)); }
  gate() { this.noise(0.28, 0.2, 1200); this.tone(220, 0.25, 'sawtooth', 0.06, 440); }
  collapse() { this.noise(0.4, 0.3, 300); this.tone(70, 0.35, 'sine', 0.25, 40); }
  chalk() { this.noise(0.09, 0.12, 2400); }
  well() { this.tone(523, 0.3, 'sine', 0.15, 784); }
  caught() { this.tone(196, 0.4, 'sawtooth', 0.22, 98); this.noise(0.3, 0.2, 600); }
  unlock() { [659, 880, 1108].forEach((f, i) => setTimeout(() => this.tone(f, 0.2, 'triangle', 0.2), i * 80)); }
  fanfare() { [523, 659, 784, 1046, 784, 1046].forEach((f, i) => setTimeout(() => this.tone(f, 0.3, 'triangle', 0.22), i * 130)); }

  startPulse() {
    const osc = this.ctx.createOscillator();
    osc.type = 'sine'; osc.frequency.value = 55;
    this.pulseGain = this.ctx.createGain();
    this.pulseGain.gain.value = 0;
    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 1.6;
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = 0.5;
    const depth = this.ctx.createGain();
    depth.gain.value = 0;
    lfo.connect(lfoGain); lfoGain.connect(depth.gain);
    osc.connect(this.pulseGain); this.pulseGain.connect(this.master);
    osc.start(); lfo.start();
    this.pulseDepth = depth;
  }

  setDanger(level) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    this.pulseGain.gain.setTargetAtTime(this.muted ? 0 : level * 0.22, t, 0.1);
  }

  startAmbient() {
    const chord = [110, 164.8, 220, 277.2];
    const gain = this.ctx.createGain();
    gain.gain.value = this.muted ? 0 : 0.045;
    gain.connect(this.master);
    const lfo = this.ctx.createOscillator();
    lfo.frequency.value = 0.07;
    const lfoGain = this.ctx.createGain();
    lfoGain.gain.value = 0.018;
    lfo.connect(lfoGain); lfoGain.connect(gain.gain);
    lfo.start();
    const nodes = chord.map((f) => {
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle'; osc.frequency.value = f;
      osc.connect(gain); osc.start();
      return osc;
    });
    this.ambientNodes = { gain, nodes, lfo };
  }

  setMuted(muted) {
    this.muted = muted;
    if (this.ambientNodes) this.ambientNodes.gain.gain.value = muted ? 0 : 0.045;
    if (muted && this.pulseGain) this.pulseGain.gain.value = 0;
  }
}
