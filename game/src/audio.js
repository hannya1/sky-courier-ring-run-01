// Engine and event sounds, synthesised with WebAudio — no audio files, no network.
// The engine note tracks throttle and airspeed; rings chime, the stall horn complains.
export function createAudio() {
  let ctx = null;
  let engine = null;
  let engineGain = null;
  let windGain = null;
  let muted = false;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    engine = ctx.createOscillator();
    engine.type = 'sawtooth';
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engine.connect(filter).connect(engineGain).connect(ctx.destination);
    engine.start();
    // Wind: filtered noise that rises with airspeed.
    const noise = ctx.createBufferSource();
    const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
    noise.buffer = buffer;
    noise.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'bandpass';
    windFilter.frequency.value = 900;
    windGain = ctx.createGain();
    windGain.gain.value = 0;
    noise.connect(windFilter).connect(windGain).connect(ctx.destination);
    noise.start();
    return true;
  }

  function tone(freq, seconds, type = 'sine', volume = 0.16, slideTo = null) {
    if (muted || !ensure()) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + seconds);
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + seconds);
    osc.connect(gain).connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + seconds);
  }

  return {
    unlock() { if (!muted) ensure(); },
    toggleMute() {
      muted = !muted;
      if (muted && engineGain) engineGain.gain.value = 0;
      if (muted && windGain) windGain.gain.value = 0;
      return muted;
    },
    update(state, flying) {
      if (!ctx || muted) return;
      const target = flying ? 0.028 + state.throttle * 0.075 : 0;
      engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.12);
      engine.frequency.setTargetAtTime(52 + state.throttle * 96 + state.speedKt * 0.22, ctx.currentTime, 0.1);
      windGain.gain.setTargetAtTime(flying ? Math.min(0.05, state.speedKt / 3200) : 0, ctx.currentTime, 0.2);
    },
    event(name) {
      if (name === 'ring') { tone(880, 0.22, 'sine', 0.18); setTimeout(() => tone(1318, 0.3, 'sine', 0.16), 90); }
      else if (name === 'liftoff') tone(392, 0.35, 'triangle', 0.14, 587);
      else if (name === 'landed') { tone(523, 0.3, 'triangle', 0.16); setTimeout(() => tone(784, 0.45, 'triangle', 0.16), 140); }
      else if (name === 'touch-go') tone(659, 0.2, 'triangle', 0.13);
      else if (name === 'crashed') tone(140, 0.8, 'sawtooth', 0.2, 46);
      else if (name === 'stall') tone(1174, 0.16, 'square', 0.05);
      else if (name === 'fuel-empty') tone(330, 0.7, 'triangle', 0.15, 165);
      else if (name === 'sack') tone(740, 0.4, 'sine', 0.14, 370);
    },
  };
}
