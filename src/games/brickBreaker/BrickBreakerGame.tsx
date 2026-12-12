import { useCallback, useEffect, useRef, useState } from 'react';
import type { GameProps } from '../../types/arcade.ts';
import { arcadeSfx } from '../../utils/sound.ts';

interface Brick {
  x: number;
  y: number;
  w: number;
  h: number;
  alive: boolean;
  color: string;
}

const W = 480;
const H = 380;

export default function BrickBreakerGame({
  difficulty,
  isPaused,
  soundEnabled,
  onScoreChange,
  onGameOver,
  resetSignal,
}: GameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const paddleXRef = useRef(W / 2 - 45);
  const paddleW = difficulty === 'hard' ? 76 : difficulty === 'medium' ? 92 : 110;
  const ballRef = useRef({ x: W / 2, y: H - 55, dx: 3.2, dy: -3.5 });
  const bricksRef = useRef<Brick[]>([]);
  const scoreRef = useRef(0);
  const livesRef = useRef(3);
  const endedRef = useRef(false);
  const keysRef = useRef({ left: false, right: false });
  const [livesDisplay, setLivesDisplay] = useState(3);

  const buildBricks = useCallback(() => {
    const colors = ['#38BDF8', '#6366F1', '#10B981', '#F59E0B'];
    const arr: Brick[] = [];
    const cols = 8;
    const rows = 4;
    const bw = 50;
    const bh = 18;
    const gap = 7;
    const offsetX = 16;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        arr.push({
          x: offsetX + c * (bw + gap),
          y: 36 + r * (bh + gap),
          w: bw,
          h: bh,
          alive: true,
          color: colors[r % colors.length],
        });
      }
    }
    return arr;
  }, []);

  useEffect(() => {
    const baseSpeed = difficulty === 'hard' ? 4.3 : difficulty === 'medium' ? 3.5 : 2.9;
    paddleXRef.current = W / 2 - paddleW / 2;
    ballRef.current = { x: W / 2, y: H - 55, dx: baseSpeed, dy: -baseSpeed };
    bricksRef.current = buildBricks();
    scoreRef.current = 0;
    livesRef.current = 3;
    endedRef.current = false;
    setLivesDisplay(3);
    onScoreChange(0);
  }, [resetSignal, difficulty, paddleW, buildBricks, onScoreChange]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a') keysRef.current.left = true;
      if (e.key === 'ArrowRight' || e.key === 'd') keysRef.current.right = true;
    };
    const up = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a') keysRef.current.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd') keysRef.current.right = false;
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

    const tick = () => {
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (canvas && ctx) {
        if (!isPaused && !endedRef.current) {
          if (keysRef.current.left) paddleXRef.current -= 6;
          if (keysRef.current.right) paddleXRef.current += 6;
          paddleXRef.current = Math.max(0, Math.min(W - paddleW, paddleXRef.current));

          const ball = ballRef.current;
          ball.x += ball.dx;
          ball.y += ball.dy;

          if (ball.x - 7 < 0 || ball.x + 7 > W) ball.dx *= -1;
          if (ball.y - 7 < 0) ball.dy *= -1;

          // Paddle hit
          if (
            ball.dy > 0 &&
            ball.y + 7 >= H - 24 &&
            ball.y - 7 <= H - 12 &&
            ball.x >= paddleXRef.current &&
            ball.x <= paddleXRef.current + paddleW
          ) {
            const hitOffset = (ball.x - (paddleXRef.current + paddleW / 2)) / (paddleW / 2);
            ball.dx = hitOffset * 4.5;
            ball.dy = -Math.abs(ball.dy);
            arcadeSfx.click(soundEnabled);
          }

          // Brick hit
          for (const b of bricksRef.current) {
            if (!b.alive) continue;
            if (
              ball.x + 7 > b.x &&
              ball.x - 7 < b.x + b.w &&
              ball.y + 7 > b.y &&
              ball.y - 7 < b.y + b.h
            ) {
              b.alive = false;
              ball.dy *= -1;
              scoreRef.current += difficulty === 'hard' ? 40 : difficulty === 'medium' ? 30 : 20;
              onScoreChange(scoreRef.current);
              arcadeSfx.score(soundEnabled);
              break;
            }
          }

          if (bricksRef.current.every((b) => !b.alive)) {
            scoreRef.current += 300;
            onScoreChange(scoreRef.current);
            bricksRef.current = buildBricks();
            ball.y = H - 60;
            ball.dy = -Math.abs(ball.dy) * 1.06;
            arcadeSfx.win(soundEnabled);
          }

          if (ball.y > H + 12) {
            livesRef.current -= 1;
            setLivesDisplay(livesRef.current);
            arcadeSfx.hit(soundEnabled);
            if (livesRef.current <= 0) {
              endedRef.current = true;
              onGameOver(scoreRef.current, true);
            } else {
              ball.x = W / 2;
              ball.y = H - 55;
              ball.dy = -Math.abs(ball.dy);
            }
          }
        }

        ctx.fillStyle = '#070B14';
        ctx.fillRect(0, 0, W, H);

        for (const b of bricksRef.current) {
          if (!b.alive) continue;
          ctx.fillStyle = b.color;
          ctx.beginPath();
          ctx.roundRect(b.x, b.y, b.w, b.h, 4);
          ctx.fill();
        }

        ctx.fillStyle = '#38BDF8';
        ctx.beginPath();
        ctx.roundRect(paddleXRef.current, H - 22, paddleW, 12, 6);
        ctx.fill();

        ctx.fillStyle = '#F8FAFC';
        ctx.beginPath();
        ctx.arc(ballRef.current.x, ballRef.current.y, 7, 0, Math.PI * 2);
        ctx.fill();
      }
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(rafId);
  }, [buildBricks, difficulty, isPaused, onGameOver, onScoreChange, paddleW, soundEnabled]);

  const movePaddlePointer = (clientX: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * W - paddleW / 2;
    paddleXRef.current = Math.max(0, Math.min(W - paddleW, x));
  };

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="text-xs font-medium text-slate-300 tabular-nums">Lives remaining: {livesDisplay}</div>
      <canvas
        ref={canvasRef}
        width={W}
        height={H}
        onMouseMove={(e) => movePaddlePointer(e.clientX)}
        onTouchMove={(e) => movePaddlePointer(e.touches[0].clientX)}
        className="max-w-full rounded-xl border border-slate-700 touch-none"
      />
    </div>
  );
}
