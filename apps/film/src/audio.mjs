// Soft paper sounds synthesized from seeded noise, so every render sounds the same.

export function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// RBJ biquad band-pass (constant peak gain) or low-pass.
function biquad(kind, freq, q, sr) {
  const w = (2 * Math.PI * freq) / sr;
  const alpha = Math.sin(w) / (2 * q);
  const cos = Math.cos(w);
  const [b0, b1, b2] = kind === 'band' ? [alpha, 0, -alpha] : [(1 - cos) / 2, 1 - cos, (1 - cos) / 2];
  const a0 = 1 + alpha;
  const a1 = -2 * cos;
  const a2 = 1 - alpha;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  return (x) => {
    const y = (b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2) / a0;
    x2 = x1; x1 = x; y2 = y1; y1 = y;
    return y;
  };
}

const envelope = (t, attack, decay) => (t < attack ? t / attack : Math.exp(-(t - attack) / decay));

// Each voice returns mono samples; the mixer pans and places them.
const voices = {
  // Slow airy breath under the moon.
  air: (sr, r) => {
    const f = biquad('low', 700, 0.7, sr);
    return Array.from({ length: sr * 1.8 }, (_, i) => f(r() * 2 - 1) * envelope(i / sr, 0.5, 0.45));
  },
  // Paper sliding across paper.
  slide: (sr, r) => {
    const f = biquad('band', 1700, 0.8, sr);
    return Array.from({ length: sr * 0.6 }, (_, i) => f(r() * 2 - 1) * envelope(i / sr, 0.07, 0.14));
  },
  // A dry fingertip tap on card stock.
  tap: (sr, r) => {
    const f = biquad('band', 2600, 1.4, sr);
    return Array.from({ length: sr * 0.12 }, (_, i) => f(r() * 2 - 1) * envelope(i / sr, 0.002, 0.018));
  },
  // A soft landing with a little body.
  thump: (sr, r) => {
    const f = biquad('low', 420, 0.9, sr);
    return Array.from({ length: sr * 0.3 }, (_, i) => {
      const t = i / sr;
      return (f(r() * 2 - 1) * 0.8 + Math.sin(2 * Math.PI * 150 * t) * 0.35) * envelope(t, 0.004, 0.06);
    });
  },
  // Folding paper: a swish with sparse crackles on top.
  crinkle: (sr, r) => {
    const swish = biquad('band', 1200, 0.7, sr);
    const crack = biquad('band', 3800, 1.2, sr);
    const length = sr * 0.5;
    const hits = Array.from({ length: 14 }, () => [Math.floor(r() * length * 0.75), 0.3 + r() * 0.7]);
    const impulses = new Float32Array(length);
    for (const [at, gain] of hits) for (let k = 0; k < sr * 0.006 && at + k < length; k++) impulses[at + k] += (r() * 2 - 1) * gain * Math.exp(-k / (sr * 0.0015));
    return Array.from({ length }, (_, i) => swish(r() * 2 - 1) * 0.5 * envelope(i / sr, 0.06, 0.12) + crack(impulses[i]) * 1.6);
  },
  // One small inharmonic bell for the final mark.
  chime: (sr) => {
    const partials = [[880, 1], [1320, 0.45], [2215, 0.2], [3010, 0.08]];
    return Array.from({ length: sr * 2.2 }, (_, i) => {
      const t = i / sr;
      return partials.reduce((sum, [hz, g], n) => sum + Math.sin(2 * Math.PI * hz * t) * g * Math.exp(-t / (0.9 / (n + 1))), 0) * Math.min(1, t / 0.006);
    });
  },
};

/** events: [{ at: seconds, voice, gain, pan: -1..1 }] → 16-bit stereo WAV buffer. */
export function renderAudio(events, seconds, sr = 48000) {
  const r = rng(7);
  const left = new Float32Array(Math.round(seconds * sr));
  const right = new Float32Array(left.length);
  for (const { at, voice, gain, pan = 0 } of events) {
    const samples = voices[voice](sr, r);
    const start = Math.round(at * sr);
    const [gl, gr] = [Math.cos(((pan + 1) * Math.PI) / 4), Math.sin(((pan + 1) * Math.PI) / 4)];
    for (let i = 0; i < samples.length && start + i < left.length; i++) {
      left[start + i] += samples[i] * gain * gl;
      right[start + i] += samples[i] * gain * gr;
    }
  }
  // Peak at -6 dBFS: sparse effects, so plenty of headroom. Fade the last 50 ms.
  let peak = 1e-9;
  for (let i = 0; i < left.length; i++) peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]));
  const scale = 0.5 / peak;
  const fade = sr * 0.05;
  const wav = Buffer.alloc(44 + left.length * 4);
  wav.write('RIFF', 0); wav.writeUInt32LE(36 + left.length * 4, 4); wav.write('WAVEfmt ', 8);
  wav.writeUInt32LE(16, 16); wav.writeUInt16LE(1, 20); wav.writeUInt16LE(2, 22); wav.writeUInt32LE(sr, 24);
  wav.writeUInt32LE(sr * 4, 28); wav.writeUInt16LE(4, 32); wav.writeUInt16LE(16, 34);
  wav.write('data', 36); wav.writeUInt32LE(left.length * 4, 40);
  for (let i = 0; i < left.length; i++) {
    const tail = Math.min(1, (left.length - i) / fade);
    wav.writeInt16LE(Math.round(Math.max(-1, Math.min(1, left[i] * scale * tail)) * 32767), 44 + i * 4);
    wav.writeInt16LE(Math.round(Math.max(-1, Math.min(1, right[i] * scale * tail)) * 32767), 46 + i * 4);
  }
  return wav;
}
