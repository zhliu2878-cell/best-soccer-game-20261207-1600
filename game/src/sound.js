// Golden Boot Derby — synthesized sound. Every sound is built with the Web
// Audio API; there are no audio files. The context starts on the first user
// gesture, and the crowd murmurs under everything.

export function createSound() {
  let ctx = null;
  let muted = false;
  let murmurGain = null;

  function ensure() {
    if (ctx) return ctx;
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
    // Crowd murmur: looped noise through a low filter, always on once unlocked.
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    murmurGain = ctx.createGain();
    murmurGain.gain.value = 0.012;
    src.connect(filter).connect(murmurGain).connect(ctx.destination);
    src.start();
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ctx || muted) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur);
  }

  function noise(dur, vol, filterFreq) {
    if (!ctx || muted) return;
    const t = ctx.currentTime;
    const len = Math.floor(ctx.sampleRate * dur);
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter).connect(g).connect(ctx.destination);
    src.start(t);
  }

  function whistleBlast(dur, when) {
    if (!ctx || muted) return;
    const t = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(2350, t);
    osc.frequency.setValueAtTime(2150, t + dur / 2);
    osc.frequency.setValueAtTime(2350, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(0.12, t + 0.02);
    g.gain.setValueAtTime(0.12, t + dur - 0.03);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur + 0.05);
    osc.connect(g).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.06);
  }

  return {
    unlock() {
      const c = ensure();
      if (c && c.state === 'suspended') c.resume();
    },
    setMuted(m) {
      muted = m;
      if (murmurGain) murmurGain.gain.value = m ? 0 : 0.012;
    },
    setExcitement(e) {
      if (murmurGain && !muted) murmurGain.gain.value = 0.012 + e * 0.05;
    },
    kick(power) {
      tone(170, 0.12, 'triangle', 0.25 * (power || 1), 55);
      noise(0.08, 0.12, 900);
    },
    pass() {
      tone(620, 0.06, 'sine', 0.1, 440);
    },
    cheer() {
      noise(1.4, 0.5, 1100);
      noise(1.0, 0.3, 2400);
    },
    groan() {
      noise(0.9, 0.25, 500);
    },
    whistle(kind) {
      if (kind === 'kickoff') whistleBlast(0.35, 0);
      else if (kind === 'goal') {
        whistleBlast(0.3, 0);
        whistleBlast(0.3, 0.4);
      } else if (kind === 'fulltime') {
        whistleBlast(0.3, 0);
        whistleBlast(0.3, 0.4);
        whistleBlast(0.7, 0.8);
      }
    },
  };
}
