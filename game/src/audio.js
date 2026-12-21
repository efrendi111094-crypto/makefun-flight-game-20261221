// Procedural WebAudio: a puttering mail-plane engine, wind, ring chimes,
// parcel whistle and landing thumps. Nothing loads; everything is synthesised.
export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let windGain = null;
  let muted = false;
  function ensure() {
    if (ctx) { if (ctx.state === "suspended") ctx.resume(); return true; }
    const Factory = window.AudioContext || window.webkitAudioContext;
    if (!Factory) return false;
    ctx = new Factory();
    engineOsc = ctx.createOscillator();
    engineOsc.type = "sawtooth";
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = "lowpass";
    engineFilter.frequency.value = 420;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(engineFilter).connect(engineGain).connect(ctx.destination);
    engineOsc.start();
    const noiseLength = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, noiseLength, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < noiseLength; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    noise.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = "bandpass";
    windFilter.frequency.value = 900;
    windGain = ctx.createGain();
    windGain.gain.value = 0;
    noise.connect(windFilter).connect(windGain).connect(ctx.destination);
    noise.start();
    return true;
  }
  function tone(freq, seconds, type = "sine", volume = 0.16, slideTo = null) {
    if (!ctx || muted) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    const now = ctx.currentTime;
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + seconds);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + seconds);
    osc.connect(gain).connect(ctx.destination);
    osc.start(now);
    osc.stop(now + seconds + 0.02);
  }
  return {
    unlock() { ensure(); },
    get muted() { return muted; },
    toggleMute() {
      muted = !muted;
      if (engineGain) engineGain.gain.value = 0;
      if (windGain) windGain.gain.value = 0;
      return muted;
    },
    engine(throttle, speed, flying) {
      if (!ctx || muted) return;
      const target = flying ? 0.028 + throttle * 0.075 : 0;
      engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.12);
      engineOsc.frequency.setTargetAtTime(52 + throttle * 88 + speed * 0.12, ctx.currentTime, 0.1);
      windGain.gain.setTargetAtTime(flying ? Math.min(0.07, speed / 3400) : 0, ctx.currentTime, 0.2);
    },
    ring(combo) { tone(660 + combo * 90, 0.32, "triangle", 0.2); tone(990 + combo * 90, 0.42, "sine", 0.14); },
    drop() { tone(1150, 0.85, "sine", 0.12, 320); },
    thump() { tone(86, 0.4, "sine", 0.34, 42); },
    crash() { tone(150, 0.9, "sawtooth", 0.3, 38); tone(70, 1.1, "square", 0.2, 30); },
    click() { tone(520, 0.07, "triangle", 0.12); },
    fanfare() { [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.5, "triangle", 0.18), i * 130)); },
    warning() { tone(880, 0.16, "square", 0.07); },
  };
}
