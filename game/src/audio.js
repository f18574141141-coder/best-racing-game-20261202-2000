// Synthesised sound: a WebAudio engine hum that follows the player's speed, a
// skid hiss, countdown beeps and a finish fanfare — all generated in code, no audio
// files, nothing fetched. The context only starts after a real user gesture.
export function createAudio() {
  const audio = {
    ctx: null,
    engine: null,
    engineGain: null,
    skid: null,
    skidGain: null,
    muted: false,
    /** Call from a user gesture (click / key) to unlock sound. */
    unlock() {
      if (audio.ctx) {
        if (audio.ctx.state === 'suspended') audio.ctx.resume();
        return;
      }
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      audio.ctx = ctx;
      const engine = ctx.createOscillator();
      engine.type = 'sawtooth';
      engine.frequency.value = 55;
      const engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      const low = ctx.createBiquadFilter();
      low.type = 'lowpass';
      low.frequency.value = 900;
      engine.connect(low);
      low.connect(engineGain);
      engineGain.connect(ctx.destination);
      engine.start();
      audio.engine = engine;
      audio.engineGain = engineGain;
      // Skid: looped filtered noise, gain driven by drift.
      const len = ctx.sampleRate * 0.5;
      const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
      const skid = ctx.createBufferSource();
      skid.buffer = buffer;
      skid.loop = true;
      const band = ctx.createBiquadFilter();
      band.type = 'bandpass';
      band.frequency.value = 1100;
      band.Q.value = 0.8;
      const skidGain = ctx.createGain();
      skidGain.gain.value = 0;
      skid.connect(band);
      band.connect(skidGain);
      skidGain.connect(ctx.destination);
      skid.start();
      audio.skid = skid;
      audio.skidGain = skidGain;
    },
    /** Per-frame: engine pitch from speed, skid gain from drift. */
    update(speed, drifting, racing) {
      if (!audio.ctx || audio.muted) return;
      const t = audio.ctx.currentTime;
      const target = racing ? 0.045 + Math.min(0.075, Math.abs(speed) / 720 * 0.075) : 0;
      audio.engineGain.gain.setTargetAtTime(target, t, 0.08);
      audio.engine.frequency.setTargetAtTime(52 + Math.abs(speed) * 0.22, t, 0.08);
      audio.skidGain.gain.setTargetAtTime(drifting ? 0.05 : 0, t, 0.06);
    },
    beep(freq, dur, when = 0) {
      if (!audio.ctx || audio.muted) return;
      const t = audio.ctx.currentTime + when;
      const osc = audio.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const gain = audio.ctx.createGain();
      gain.gain.setValueAtTime(0.16, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
      osc.connect(gain);
      gain.connect(audio.ctx.destination);
      osc.start(t);
      osc.stop(t + dur + 0.02);
    },
    countdownTick(final) {
      audio.beep(final ? 880 : 440, final ? 0.5 : 0.18);
    },
    finishFanfare() {
      [523, 659, 784, 1047].forEach((f, i) => audio.beep(f, 0.35, i * 0.14));
    },
    toggleMute() {
      audio.muted = !audio.muted;
      if (audio.ctx) {
        const t = audio.ctx.currentTime;
        audio.engineGain.gain.setTargetAtTime(0, t, 0.05);
        audio.skidGain.gain.setTargetAtTime(0, t, 0.05);
      }
      return audio.muted;
    },
  };
  return audio;
}
