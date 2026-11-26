// Procedural sound, no audio files: a WebAudio engine drone that follows
// the throttle, a two-note chime for a ring, a soft thud for a hit and a
// low boom for a crash. Everything is synthesised at run time, and the
// context only starts after the player's first gesture.
export function createAudio() {
  let context = null;
  let engineOsc = null;
  let engineGain = null;
  let windGain = null;
  let enabled = true;

  function ensure() {
    if (context) return true;
    try {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return false;
      context = new AudioContextClass();
      engineOsc = context.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 70;
      const engineFilter = context.createBiquadFilter();
      engineFilter.type = 'lowpass';
      engineFilter.frequency.value = 420;
      engineGain = context.createGain();
      engineGain.gain.value = 0;
      engineOsc.connect(engineFilter);
      engineFilter.connect(engineGain);
      engineGain.connect(context.destination);
      engineOsc.start();

      const windBuffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
      const data = windBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
      const wind = context.createBufferSource();
      wind.buffer = windBuffer;
      wind.loop = true;
      const windFilter = context.createBiquadFilter();
      windFilter.type = 'bandpass';
      windFilter.frequency.value = 700;
      windGain = context.createGain();
      windGain.gain.value = 0;
      wind.connect(windFilter);
      windFilter.connect(windGain);
      windGain.connect(context.destination);
      wind.start();
      return true;
    } catch {
      return false;
    }
  }

  function note(frequency, at, duration, type, volume) {
    const osc = context.createOscillator();
    osc.type = type;
    osc.frequency.value = frequency;
    const gain = context.createGain();
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(volume, at + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, at + duration);
    osc.connect(gain);
    gain.connect(context.destination);
    osc.start(at);
    osc.stop(at + duration + 0.05);
  }

  return {
    unlock() {
      if (ensure() && context.state === 'suspended') context.resume();
    },
    setMuted(muted) {
      enabled = !muted;
      if (engineGain) engineGain.gain.value = 0;
      if (windGain) windGain.gain.value = 0;
    },
    /** Called every frame while flying: drone pitch follows the engine. */
    engine(throttle, speed, flying) {
      if (!context || !enabled || !flying) {
        if (engineGain) engineGain.gain.value = 0;
        if (windGain) windGain.gain.value = 0;
        return;
      }
      const t = context.currentTime;
      engineOsc.frequency.setTargetAtTime(55 + throttle * 75 + speed * 0.35, t, 0.08);
      engineGain.gain.setTargetAtTime(0.05 + throttle * 0.05, t, 0.1);
      windGain.gain.setTargetAtTime(Math.min(0.06, speed * 0.0006), t, 0.15);
    },
    ring() {
      if (!context || !enabled) return;
      const t = context.currentTime;
      note(880, t, 0.35, 'sine', 0.16);
      note(1318, t + 0.09, 0.45, 'sine', 0.14);
    },
    hit() {
      if (!context || !enabled) return;
      const t = context.currentTime;
      note(110, t, 0.25, 'triangle', 0.25);
    },
    crash() {
      if (!context || !enabled) return;
      const t = context.currentTime;
      note(55, t, 0.7, 'sine', 0.3);
      note(38, t + 0.05, 0.8, 'triangle', 0.22);
    },
    land() {
      if (!context || !enabled) return;
      const t = context.currentTime;
      note(523, t, 0.3, 'sine', 0.14);
      note(659, t + 0.1, 0.3, 'sine', 0.14);
      note(784, t + 0.2, 0.5, 'sine', 0.16);
    },
  };
}
