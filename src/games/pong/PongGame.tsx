import { useEffect, useRef, useState } from 'react';
import type { GameProps } from '../../types/arcade.ts';
import { arcadeSfx } from '../../utils/sound.ts';

const W = 500;
const H = 340;
const PADDLE_H = 72;

export default function PongGame({
  difficulty,
  isPaused,
  soundEnabled,
  onScoreChange,
  onGameOver,
  resetSignal,
}: GameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const playerYRef = useRef(H / 2 - PADDLE_H / 2);
  const aiYRef = useRef(H / 2 - PADDLE_H / 2);
  const ballRef = useRef({ x: W / 2, y: H / 2, dx: 4, dy: 2.5 });
  const playerGoalsRef = useRef(0);
  const aiGoalsRef = useRef(0);
  const totalScoreRef = useRef(0);
  const endedRef = useRef(false);
  const keysRef = useRef({ up: false, down: false });
  const [scoreboard, setScoreboard] = useState({ player: 0, ai: 0 });

  useEffect(() => {
    playerYRef.current = H / 2 - PADDLE_H / 2;
    aiYRef.current = H / 2 - PADDLE_H / 2;
    const speed = difficulty === 'hard' ? 4.8 : difficulty === 'medium' ? 4.0 : 3.3;
    ballRef.current = { x: W / 2, y: H / 2, dx: speed, dy: 2.5 };
    playerGoalsRef.current = 0;
    aiGoalsRef.current = 0;
    totalScoreRef.current = 0;
    endedRef.current = false;
    setScoreboard({ player: 0, ai: 0 });
    onScoreChange(0);
  }, [resetSignal, difficulty, onScoreChange]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === 'ArrowUp' || e.key === 'w') {
        e.preventDefault();
        keysRef.current.up = true;
      }
      if (e.key === 'ArrowDown' || e.key === 's') {
        e.preventDefault();
        keysRef.current.down = true;
      }
    };
    const up = (e: KeyboardEvent) => {
      if (e.key === 'ArrowUp' || e.key === 'w') keysRef.current.up = false;
      if (e.key === 'ArrowDown' || e.key === 's') keysRef.current.down = false;
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
    };
  }, []);

  useEffect(() => {
    let rafId = 0;
    const aiSpeed = difficulty === 'hard' ? 4.4 : difficulty === 'medium' ? 3.3 : 2.4;

    const loop = () => {
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (canvas && ctx) {
        if (!isPaused && !endedRef.current) {
          if (keysRef.current.up) playerYRef.current -= 6;
          if (keysRef.current.down) playerYRef.current += 6;
          playerYRef.current = Math.max(0, Math.min(H - PADDLE_H, playerYRef.current));

          const ball = ballRef.current;
          const aiCenter = aiYRef.current + PADDLE_H / 2;
          if (aiCenter < ball.y - 8) aiYRef.current += aiSpeed;
          else if (aiCenter > ball.y + 8) aiYRef.current -= aiSpeed;
          aiYRef.current = Math.max(0, Math.min(H - PADDLE_H, aiYRef.current));

          ball.x += ball.dx;
          ball.y += ball.dy;

          if (ball.y - 7 < 0 || ball.y + 7 > H) ball.dy *= -1;

          // Left paddle (player)
          if (
            ball.dx < 0 &&
            ball.x - 7 <= 28 &&
            ball.x >= 12 &&
            ball.y >= playerYRef.current &&
            ball.y <= playerYRef.current + PADDLE_H
          ) {
            ball.dx = Math.abs(ball.dx) * 1.03;
            ball.dy += ((ball.y - (playerYRef.current + PADDLE_H / 2)) / (PADDLE_H / 2)) * 1.5;
            totalScoreRef.current += 20;
            onScoreChange(totalScoreRef.current);
            arcadeSfx.click(soundEnabled);
          }

          // Right paddle (AI)
          if (
            ball.dx > 0 &&
            ball.x + 7 >= W - 28 &&
            ball.x <= W - 12 &&
            ball.y >= aiYRef.current &&
            ball.y <= aiYRef.current + PADDLE_H
          ) {
            ball.dx = -Math.abs(ball.dx) * 1.02;
            arcadeSfx.click(soundEnabled);
          }

          if (ball.x < 0) {
            aiGoalsRef.current += 1;
            setScoreboard({ player: playerGoalsRef.current, ai: aiGoalsRef.current });
            arcadeSfx.hit(soundEnabled);
            ball.x = W / 2;
            ball.y = H / 2;
            ball.dx = difficulty === 'hard' ? 4.8 : 4.0;
          } else if (ball.x > W) {
            playerGoalsRef.current += 1;
            totalScoreRef.current += 150;
            onScoreChange(totalScoreRef.current);
            setScoreboard({ player: playerGoalsRef.current, ai: aiGoalsRef.current });
            arcadeSfx.score(soundEnabled);
            ball.x = W / 2;
            ball.y = H / 2;
            ball.dx = -(difficulty === 'hard' ? 4.8 : 4.0);
          }

          if (playerGoalsRef.current >= 7 || aiGoalsRef.current >= 7) {
            if (playerGoalsRef.current >= 7) {
              totalScoreRef.current += 400;
              onScoreChange(totalScoreRef.current);
              arcadeSfx.win(soundEnabled);
            }
            endedRef.current = true;
            onGameOver(totalScoreRef.current, true);
          }
        }

        ctx.fillStyle = '#070B14';
        ctx.fillRect(0, 0, W, H);

        ctx.strokeStyle = '#1E293B';
        ctx.setLineDash([6, 6]);
        ctx.beginPath();
        ctx.moveTo(W / 2, 10);
        ctx.lineTo(W / 2, H - 10);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = '#38BDF8';
        ctx.beginPath();
        ctx.roundRect(16, playerYRef.current, 12, PADDLE_H, 5);
        ctx.fill();

        ctx.fillStyle = '#818CF8';
        ctx.beginPath();
        ctx.roundRect(W - 28, aiYRef.current, 12, PADDLE_H, 5);
        ctx.fill();

        ctx.fillStyle = '#F8FAFC';
        ctx.beginPath();
        ctx.arc(ballRef.current.x, ballRef.current.y, 7, 0, Math.PI * 2);
        ctx.fill();
      }
      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, [difficulty, isPaused, onGameOver, onScoreChange, soundEnabled]);

  const moveY = (clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const y = ((clientY - rect.top) / rect.height) * H - PADDLE_H / 2;
    playerYRef.current = Math.max(0, Math.min(H - PADDLE_H, y));
  };

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="flex items-center gap-8 font-mono text-sm font-bold tabular-nums">
        <span className="text-sky-400">You: {scoreboard.player}</span>
        <span className="text-slate-500">First to 7</span>
        <span className="text-indigo-400">Bot: {scoreboard.ai}</span>
      </div>
      <canvas
        ref={canvasRef}
        width={W}
        height={H}
        onMouseMove={(e) => moveY(e.clientY)}
        onTouchMove={(e) => moveY(e.touches[0].clientY)}
        className="max-w-full rounded-xl border border-slate-700 touch-none"
      />
    </div>
  );
}
