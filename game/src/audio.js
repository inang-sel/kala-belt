// KALA BELT — all sound is procedural WebAudio: no audio files, no
// network. A tiny synth for bleeps and sweeps, a looped noise buffer for
// the engine, and a low detuned drone that hums under everything once
// the pilot first touches the controls.

export function createAudio() {
  const audio = {
    ctx: null,
    master: null,
    muted: false,
    thrustGain: null,
    thrustSrc: null,
    ambientOn: false,
  };

  function ensure() {
    if (audio.ctx) {
      if (audio.ctx.state === 'suspended') audio.ctx.resume();
      return true;
    }
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return false;
      audio.ctx = new Ctx();
      audio.master = audio.ctx.createGain();
      audio.master.gain.value = 0.4;
      audio.master.connect(audio.ctx.destination);
      // Engine: looped white noise through a low-pass filter.
      const len = audio.ctx.sampleRate;
      const buffer = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
      const filter = audio.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 320;
      audio.thrustGain = audio.ctx.createGain();
      audio.thrustGain.gain.value = 0;
      audio.thrustSrc = audio.ctx.createBufferSource();
      audio.thrustSrc.buffer = buffer;
      audio.thrustSrc.loop = true;
      audio.thrustSrc.connect(filter);
      filter.connect(audio.thrustGain);
      audio.thrustGain.connect(audio.master);
      audio.thrustSrc.start();
      return true;
    } catch {
      return false;
    }
  }

  // Two slow, detuned sines a fifth apart, barely audible: the ship's hum.
  function startAmbient() {
    if (audio.ambientOn || !audio.ctx) return;
    audio.ambientOn = true;
    const pad = audio.ctx.createGain();
    pad.gain.value = 0;
    pad.gain.setTargetAtTime(0.035, audio.ctx.currentTime, 1.5);
    pad.connect(audio.master);
    for (const freq of [55, 82.5]) {
      const osc = audio.ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.value = freq;
      osc.connect(pad);
      osc.start();
    }
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ensure() || audio.muted) return;
    const t0 = audio.ctx.currentTime;
    const osc = audio.ctx.createOscillator();
    const gain = audio.ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
    gain.gain.setValueAtTime(0, t0);
    gain.gain.linearRampToValueAtTime(vol || 0.25, t0 + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain);
    gain.connect(audio.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  audio.unlock = function unlock() {
    if (ensure()) startAmbient();
  };
  audio.setMuted = function setMuted(m) {
    audio.muted = m;
    if (audio.master) audio.master.gain.value = m ? 0 : 0.4;
  };
  audio.setThrust = function setThrust(on) {
    if (!ensure()) return;
    const target = on && !audio.muted ? 0.16 : 0;
    audio.thrustGain.gain.setTargetAtTime(target, audio.ctx.currentTime, 0.08);
  };
  audio.scan = function scan() { tone(520, 0.5, 'sine', 0.2, 1180); };
  audio.scanDone = function scanDone() {
    tone(660, 0.12, 'triangle', 0.22);
    setTimeout(() => tone(880, 0.16, 'triangle', 0.22), 110);
  };
  audio.discovery = function discovery() {
    const notes = [523, 659, 784, 1046];
    notes.forEach((f, i) => setTimeout(() => tone(f, 0.22, 'triangle', 0.24), i * 95));
  };
  audio.dock = function dock() { tone(180, 0.25, 'sine', 0.3, 70); };
  audio.undock = function undock() { tone(240, 0.14, 'sine', 0.2, 420); };
  audio.bump = function bump() { tone(110, 0.18, 'square', 0.18, 55); };
  audio.alarm = function alarm() { tone(980, 0.1, 'square', 0.1); tone(740, 0.1, 'square', 0.1); };
  audio.victory = function victory() {
    const notes = [523, 659, 784, 1046, 1318];
    notes.forEach((f, i) => setTimeout(() => tone(f, 0.35, 'triangle', 0.24), i * 130));
  };
  audio.stranded = function stranded() {
    const notes = [392, 330, 262, 196];
    notes.forEach((f, i) => setTimeout(() => tone(f, 0.4, 'sawtooth', 0.1), i * 170));
  };
  return audio;
}
