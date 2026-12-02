// All sound is synthesized with WebAudio: no audio files, no network.
// Engine hum follows speed, plus countdown beeps, lap chime and fanfare.
export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let muted = false;
  let started = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 60;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 900;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      engineOsc.connect(filter);
      filter.connect(engineGain);
      engineGain.connect(ctx.destination);
      engineOsc.start();
      started = true;
      return true;
    } catch (err) {
      return false;
    }
  }

  function beep(freq, dur, type, vol, when = 0) {
    if (!ctx || muted) return;
    const t = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(vol || 0.18, t + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  return {
    // Call from the first user gesture so the context is allowed to run.
    unlock() {
      if (ensure() && ctx.state === 'suspended') ctx.resume();
    },
    setMuted(m) {
      muted = m;
      if (engineGain) engineGain.gain.value = 0;
    },
    isMuted() {
      return muted;
    },
    setEngine(speedRatio, racing) {
      if (!ctx || muted || !started) return;
      if (ctx.state === 'suspended') return;
      const target = racing ? 0.05 + speedRatio * 0.075 : 0;
      engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.08);
      engineOsc.frequency.setTargetAtTime(55 + speedRatio * 165, ctx.currentTime, 0.08);
    },
    countTick(final) {
      if (final) {
        beep(880, 0.35, 'square', 0.16);
        beep(1320, 0.3, 'sine', 0.1, 0.02);
      } else {
        beep(440, 0.16, 'square', 0.14);
      }
    },
    lap() {
      beep(660, 0.12, 'sine', 0.2);
      beep(990, 0.22, 'sine', 0.2, 0.11);
    },
    finish(win) {
      const notes = win ? [523, 659, 784, 1047] : [392, 330, 262];
      notes.forEach((f, i) => beep(f, 0.28, 'triangle', 0.2, i * 0.14));
    },
    skid(on) {
      // Skid is folded into the engine gain; kept as a no-op hook so the
      // world can signal it without the audio graph changing shape.
      void on;
    },
  };
}
