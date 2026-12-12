import { useEffect, useRef, useState } from 'react';
import type { GameProps } from '../../types/arcade.ts';
import { arcadeSfx } from '../../utils/sound.ts';

const PASSAGES = {
  easy: [
    'arcade players sharpen reflexes by focusing on clean rhythm and steady timing across every level.',
    'fast fingers and calm eyes turn tricky puzzle boards into smooth high score runs.',
  ],
  medium: [
    'precision keyboard mechanics reward consistent cadence over reckless speed when chasing global leaderboard ranks.',
    'verified game sessions measure true duration and keystroke accuracy across competitive arcade tournaments.',
  ],
  hard: [
    'asynchronous state synchronization guarantees deterministic physics frames while keeping browser rendering smooth at sixty hertz.',
    'cryptographic session tokens paired with server-side plausibility checks protect competitive leaderboards against artificial score inflation.',
  ],
};

export default function TypingSpeedTestGame({
  difficulty,
  isPaused,
  soundEnabled,
  onScoreChange,
  onGameOver,
  resetSignal,
}: GameProps) {
  const [prompt, setPrompt] = useState('');
  const [typed, setTyped] = useState('');
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [wpm, setWpm] = useState(0);
  const [accuracy, setAccuracy] = useState(100);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const endedRef = useRef(false);

  useEffect(() => {
    const pool = PASSAGES[difficulty];
    const picked = pool[Math.floor(Math.random() * pool.length)];
    setPrompt(picked);
    setTyped('');
    setStartedAt(null);
    setWpm(0);
    setAccuracy(100);
    endedRef.current = false;
    onScoreChange(0);
    setTimeout(() => inputRef.current?.focus(), 80);
  }, [resetSignal, difficulty, onScoreChange]);

  const handleChange = (val: string) => {
    if (isPaused || endedRef.current) return;
    const now = Date.now();
    const start = startedAt ?? now;
    if (!startedAt) setStartedAt(now);

    const clipped = val.slice(0, prompt.length);
    setTyped(clipped);

    let correct = 0;
    for (let i = 0; i < clipped.length; i++) {
      if (clipped[i] === prompt[i]) correct++;
    }

    const acc = clipped.length > 0 ? Math.round((correct / clipped.length) * 100) : 100;
    const elapsedMin = Math.max(0.05, (now - start) / 60000);
    const liveWpm = Math.round((correct / 5) / elapsedMin);
    const liveScore = Math.round(liveWpm * (acc / 100) * 14);

    setAccuracy(acc);
    setWpm(liveWpm);
    onScoreChange(liveScore);

    if (clipped.length > 0 && clipped[clipped.length - 1] === prompt[clipped.length - 1]) {
      arcadeSfx.click(soundEnabled);
    }

    if (clipped.length === prompt.length) {
      endedRef.current = true;
      arcadeSfx.win(soundEnabled);
      onGameOver(liveScore, true);
    }
  };

  return (
    <div className="flex w-full max-w-2xl flex-col gap-5 py-4">
      <div className="flex items-center justify-between text-sm text-slate-300 tabular-nums">
        <span>Speed: <strong className="font-mono text-sky-400">{wpm} WPM</strong></span>
        <span>Accuracy: <strong className="font-mono text-emerald-400">{accuracy}%</strong></span>
        <span>{typed.length} / {prompt.length} chars</span>
      </div>

      <div
        onClick={() => inputRef.current?.focus()}
        className="cursor-text rounded-xl border border-slate-800 bg-[#0B1120] p-5 font-mono text-base sm:text-lg leading-relaxed tracking-wide"
      >
        {prompt.split('').map((ch, idx) => {
          let cls = 'text-slate-500';
          if (idx < typed.length) {
            cls = typed[idx] === ch ? 'text-emerald-400' : 'bg-rose-500/25 text-rose-300';
          } else if (idx === typed.length) {
            cls = 'border-b-2 border-indigo-400 text-white';
          }
          return (
            <span key={idx} className={cls}>
              {ch}
            </span>
          );
        })}
      </div>

      <input
        ref={inputRef}
        type="text"
        value={typed}
        onChange={(e) => handleChange(e.target.value)}
        placeholder="Click here and start typing the passage above..."
        className="w-full rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 font-mono text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
      />
    </div>
  );
}
