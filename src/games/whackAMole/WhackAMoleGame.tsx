import { useEffect, useState } from 'react';
import type { GameProps } from '../../types/arcade.ts';
import { arcadeSfx } from '../../utils/sound.ts';

type MoleKind = 'none' | 'normal' | 'golden' | 'hazard';

export default function WhackAMoleGame({
  difficulty,
  isPaused,
  soundEnabled,
  onScoreChange,
  onGameOver,
  resetSignal,
}: GameProps) {
  const DURATION = 45;
  const [holes, setHoles] = useState<MoleKind[]>(Array(9).fill('none'));
  const [timeLeft, setTimeLeft] = useState(DURATION);
  const [score, setScore] = useState(0);

  useEffect(() => {
    setHoles(Array(9).fill('none'));
    setTimeLeft(DURATION);
    setScore(0);
    onScoreChange(0);
  }, [resetSignal, onScoreChange]);

  useEffect(() => {
    if (isPaused || timeLeft <= 0) return;
    const countdown = window.setInterval(() => {
      setTimeLeft((t) => {
        if (t <= 1) {
          onGameOver(score, true);
          return 0;
        }
        return t - 1;
      });
    }, 1000);
    return () => window.clearInterval(countdown);
  }, [isPaused, timeLeft, score, onGameOver]);

  useEffect(() => {
    if (isPaused || timeLeft <= 0) return;
    const intervalMs = difficulty === 'hard' ? 520 : difficulty === 'medium' ? 720 : 920;

    const spawner = window.setInterval(() => {
      const next: MoleKind[] = Array(9).fill('none');
      const count = difficulty === 'hard' ? 2 : 1;
      for (let i = 0; i < count; i++) {
        const idx = Math.floor(Math.random() * 9);
        const roll = Math.random();
        next[idx] = roll < 0.18 ? 'golden' : roll < 0.3 ? 'hazard' : 'normal';
      }
      setHoles(next);
    }, intervalMs);

    return () => window.clearInterval(spawner);
  }, [difficulty, isPaused, timeLeft]);

  const whack = (idx: number) => {
    if (isPaused || timeLeft <= 0) return;
    const kind = holes[idx];
    if (kind === 'none') return;

    const next = [...holes];
    next[idx] = 'none';
    setHoles(next);

    let delta = 0;
    if (kind === 'normal') {
      delta = 50;
      arcadeSfx.score(soundEnabled);
    } else if (kind === 'golden') {
      delta = 120;
      arcadeSfx.win(soundEnabled);
    } else {
      delta = -40;
      arcadeSfx.hit(soundEnabled);
    }

    const updated = Math.max(0, score + delta);
    setScore(updated);
    onScoreChange(updated);
  };

  return (
    <div className="flex flex-col items-center gap-5">
      <div className="text-sm font-medium text-slate-300 tabular-nums">
        Time remaining: <span className="font-mono text-white">{timeLeft}s</span>
      </div>

      <div className="grid grid-cols-3 gap-4 rounded-2xl border border-slate-800 bg-[#0B1120] p-5">
        {holes.map((kind, idx) => (
          <button
            key={idx}
            type="button"
            onClick={() => whack(idx)}
            className={`flex h-24 w-24 items-center justify-center rounded-2xl border transition-transform active:scale-95 ${
              kind === 'golden'
                ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                : kind === 'hazard'
                  ? 'border-rose-500 bg-rose-500/20 text-rose-300'
                  : kind === 'normal'
                    ? 'border-emerald-400 bg-emerald-500/20 text-emerald-300'
                    : 'border-slate-800 bg-slate-900 text-slate-700'
            }`}
          >
            {kind === 'golden' ? (
              <span className="font-display text-lg font-bold">+120</span>
            ) : kind === 'normal' ? (
              <span className="font-display text-lg font-bold">+50</span>
            ) : kind === 'hazard' ? (
              <span className="font-display text-lg font-bold">TRAP</span>
            ) : (
              <span className="h-3 w-8 rounded-full bg-slate-800" />
            )}
          </button>
        ))}
      </div>
    </div>
  );
}
