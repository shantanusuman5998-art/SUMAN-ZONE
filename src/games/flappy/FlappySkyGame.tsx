import { useCallback, useEffect, useRef } from 'react';
import type { GameProps } from '../../types/arcade.ts';
import { arcadeSfx } from '../../utils/sound.ts';

interface Pipe {
  x: number;
  gapTop: number;
  passed: boolean;
}

export default function FlappySkyGame({
  difficulty,
  isPaused,
  soundEnabled,
  onScoreChange,
  onGameOver,
  resetSignal,
}: GameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const birdYRef = useRef(200);
  const velocityRef = useRef(0);
  const pipesRef = useRef<Pipe[]>([]);
  const scoreRef = useRef(0);
  const endedRef = useRef(false);

  const W = 420;
  const H = 400;
  const gapSize = difficulty === 'hard' ? 105 : difficulty === 'medium' ? 125 : 145;
  const speed = difficulty === 'hard' ? 2.7 : difficulty === 'medium' ? 2.2 : 1.8;

  const resetState = useCallback(() => {
    birdYRef.current = 190;
    velocityRef.current = 0;
    pipesRef.current = [{ x: W + 60, gapTop: 120, passed: false }];
    scoreRef.current = 0;
    endedRef.current = false;
    onScoreChange(0);
  }, [onScoreChange]);

  useEffect(() => {
    resetState();
  }, [resetSignal, resetState]);

  const flap = useCallback(() => {
    if (isPaused || endedRef.current) return;
    velocityRef.current = -5.4;
    arcadeSfx.click(soundEnabled);
  }, [isPaused, soundEnabled]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Space' || e.key === 'ArrowUp' || e.key === 'w') {
        e.preventDefault();
        flap();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [flap]);

  useEffect(() => {
    let rafId = 0;

    const loop = () => {
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (canvas && ctx) {
        if (!isPaused && !endedRef.current) {
          velocityRef.current += 0.28;
          birdYRef.current += velocityRef.current;

          if (pipesRef.current.length === 0 || pipesRef.current[pipesRef.current.length - 1].x < W - 190) {
            pipesRef.current.push({
              x: W + 30,
              gapTop: 55 + Math.random() * (H - gapSize - 110),
              passed: false,
            });
          }

          for (const pipe of pipesRef.current) {
            pipe.x -= speed;
            if (!pipe.passed && pipe.x + 48 < 90) {
              pipe.passed = true;
              scoreRef.current += difficulty === 'hard' ? 30 : difficulty === 'medium' ? 20 : 15;
              onScoreChange(scoreRef.current);
              arcadeSfx.score(soundEnabled);
            }
          }
          pipesRef.current = pipesRef.current.filter((p) => p.x > -70);

          const by = birdYRef.current;
          const bx = 90;
          const r = 13;

          if (by - r < 0 || by + r > H) {
            endedRef.current = true;
            onGameOver(scoreRef.current, true);
          } else {
            for (const pipe of pipesRef.current) {
              if (bx + r > pipe.x && bx - r < pipe.x + 48) {
                if (by - r < pipe.gapTop || by + r > pipe.gapTop + gapSize) {
                  endedRef.current = true;
                  onGameOver(scoreRef.current, true);
                  break;
                }
              }
            }
          }
        }

        // Render
        ctx.fillStyle = '#070E1C';
        ctx.fillRect(0, 0, W, H);

        for (const pipe of pipesRef.current) {
          ctx.fillStyle = '#10B981';
          ctx.fillRect(pipe.x, 0, 48, pipe.gapTop);
          ctx.fillRect(pipe.x, pipe.gapTop + gapSize, 48, H - (pipe.gapTop + gapSize));
          ctx.fillStyle = '#34D399';
          ctx.fillRect(pipe.x - 3, pipe.gapTop - 12, 54, 12);
          ctx.fillRect(pipe.x - 3, pipe.gapTop + gapSize, 54, 12);
        }

        // Glider
        ctx.fillStyle = '#F59E0B';
        ctx.beginPath();
        ctx.arc(90, birdYRef.current, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(95, birdYRef.current - 4, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, [difficulty, gapSize, isPaused, onGameOver, onScoreChange, soundEnabled, speed]);

  return (
    <div className="flex flex-col items-center gap-3">
      <canvas
        ref={canvasRef}
        width={W}
        height={H}
        onClick={flap}
        onTouchStart={(e) => {
          e.preventDefault();
          flap();
        }}
        className="max-w-full cursor-pointer rounded-xl border border-slate-700 touch-none"
      />
      <p className="text-xs text-slate-400">Press Space, Up Arrow, or tap canvas to thrust.</p>
    </div>
  );
}
