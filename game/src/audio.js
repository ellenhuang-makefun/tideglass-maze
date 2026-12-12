// Tiny WebAudio synth for Tideglass Maze: no audio files, every sound
// is an oscillator shaped to feel like water, brass and glass.
let ctx = null;

export function ensureAudio() {
  if (!ctx && typeof window !== 'undefined' && window.AudioContext) {
    ctx = new window.AudioContext();
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type, gain, slideTo) {
  if (!ctx) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  amp.gain.setValueAtTime(gain, t);
  amp.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(amp).connect(ctx.destination);
  osc.start(t);
  osc.stop(t + dur + 0.02);
}

export function playEvent(event, muted) {
  if (!event || muted || !ensureAudio()) return;
  if (event === 'pearl') { tone(880, 0.18, 'sine', 0.12, 1320); }
  else if (event === 'key') { tone(660, 0.14, 'triangle', 0.14); tone(990, 0.22, 'triangle', 0.1); }
  else if (event === 'gate') { tone(180, 0.5, 'sawtooth', 0.06, 90); tone(523, 0.3, 'triangle', 0.1); }
  else if (event === 'locked') { tone(220, 0.16, 'square', 0.05, 196); }
  else if (event === 'pulse') { tone(320, 0.55, 'sine', 0.16, 80); }
  else if (event === 'hit') { tone(160, 0.4, 'sawtooth', 0.14, 70); }
  else if (event === 'clear') {
    [523, 659, 784, 1046].forEach((f, i) => setTimeout(() => tone(f, 0.32, 'triangle', 0.12), i * 110));
  }
}
