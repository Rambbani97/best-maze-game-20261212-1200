// INKBOUND ATLAS — synthesized sound.
// One job: every sound is built from oscillators and noise at play
// time. No audio files, no network, nothing to load.

export function createSoundBank() {
  let context = null;
  let master = null;
  let muted = false;
  let lastStepAt = 0;
  let lastPulseAt = 0;

  function ensureContext() {
    if (context) {
      if (context.state === 'suspended') context.resume();
      return true;
    }
    try {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtor) return false;
      context = new AudioCtor();
      master = context.createGain();
      master.gain.value = muted ? 0 : 0.5;
      master.connect(context.destination);
      return true;
    } catch (error) {
      return false;
    }
  }

  function tone(frequency, seconds, type, volume, slideTo) {
    if (!ensureContext() || muted) return;
    const now = context.currentTime;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, now);
    if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, now + seconds);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
    oscillator.connect(gain);
    gain.connect(master);
    oscillator.start(now);
    oscillator.stop(now + seconds + 0.02);
  }

  function noiseBurst(seconds, volume, filterFrequency) {
    if (!ensureContext() || muted) return;
    const now = context.currentTime;
    const length = Math.max(1, Math.floor(context.sampleRate * seconds));
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    }
    const source = context.createBufferSource();
    source.buffer = buffer;
    const filter = context.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFrequency;
    const gain = context.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start(now);
  }

  return {
    unlock() {
      ensureContext();
    },
    setMuted(value) {
      muted = value;
      if (master) master.gain.value = muted ? 0 : 0.5;
    },
    isMuted() {
      return muted;
    },
    playStep(sprinting) {
      const now = performance.now();
      if (now - lastStepAt < 110) return;
      lastStepAt = now;
      noiseBurst(0.05, sprinting ? 0.1 : 0.06, 900);
    },
    playKey() {
      tone(880, 0.12, 'triangle', 0.25);
      setTimeout(() => tone(1318, 0.16, 'triangle', 0.22), 70);
    },
    playStar() {
      tone(1568, 0.1, 'sine', 0.2);
      setTimeout(() => tone(2093, 0.14, 'sine', 0.16), 60);
    },
    playGateOpen() {
      tone(196, 0.35, 'sawtooth', 0.12, 392);
      noiseBurst(0.25, 0.08, 600);
    },
    playGateLocked() {
      tone(140, 0.15, 'square', 0.12, 110);
    },
    playCollapse() {
      noiseBurst(0.3, 0.22, 400);
      tone(90, 0.25, 'sine', 0.18, 55);
    },
    playWell() {
      tone(523, 0.12, 'sine', 0.16, 784);
    },
    playCompass() {
      tone(1046, 0.14, 'triangle', 0.2);
      setTimeout(() => tone(1568, 0.2, 'triangle', 0.18), 90);
    },
    playChalk() {
      noiseBurst(0.07, 0.1, 2400);
    },
    playCaught() {
      tone(330, 0.3, 'sawtooth', 0.2, 82);
      noiseBurst(0.2, 0.14, 700);
    },
    playWraithPulse(closeness) {
      const now = performance.now();
      const gap = 700 - closeness * 450;
      if (now - lastPulseAt < gap) return;
      lastPulseAt = now;
      tone(58, 0.14, 'sine', 0.1 + closeness * 0.16);
    },
    playClick() {
      tone(660, 0.06, 'triangle', 0.14);
    },
    playWin() {
      const notes = [523, 659, 784, 1046, 1318];
      notes.forEach((frequency, index) => {
        setTimeout(() => tone(frequency, 0.22, 'triangle', 0.2), index * 110);
      });
    },
  };
}
