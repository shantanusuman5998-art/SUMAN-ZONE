let audioCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  if (!audioCtx) {
    const AudioContextCtor =
      window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (AudioContextCtor) {
      audioCtx = new AudioContextCtor();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

export function playTone(
  freq: number,
  duration = 0.08,
  type: OscillatorType = 'sine',
  volume = 0.07,
  enabled = true,
) {
  if (!enabled) return;
  const ctx = getCtx();
  if (!ctx) return;

  try {
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + duration);
  } catch {
    // Ignore audio context errors when autoplay restricted
  }
}

export const arcadeSfx = {
  click: (enabled = true) => playTone(520, 0.05, 'triangle', 0.05, enabled),
  score: (enabled = true) => {
    playTone(660, 0.07, 'triangle', 0.06, enabled);
    setTimeout(() => playTone(880, 0.09, 'triangle', 0.05, enabled), 50);
  },
  hit: (enabled = true) => playTone(220, 0.09, 'square', 0.05, enabled),
  win: (enabled = true) => {
    [523, 659, 784, 1046].forEach((f, idx) => {
      setTimeout(() => playTone(f, 0.14, 'triangle', 0.06, enabled), idx * 75);
    });
  },
  gameOver: (enabled = true) => {
    [340, 260, 180].forEach((f, idx) => {
      setTimeout(() => playTone(f, 0.15, 'sawtooth', 0.05, enabled), idx * 90);
    });
  },
};
