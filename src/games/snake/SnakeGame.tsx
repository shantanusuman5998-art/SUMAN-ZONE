import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from 'lucide-react';
import type { GameProps } from '../../types/arcade.ts';
import { arcadeSfx } from '../../utils/sound.ts';

type Point = { x: number; y: number };

const GRID = 20;
const CELL = 20;

export default function SnakeGame({
  difficulty,
  isPaused,
  soundEnabled,
  onScoreChange,
  onGameOver,
  resetSignal,
}: GameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const dirRef = useRef<Point>({ x: 1, y: 0 });
  const nextDirRef = useRef<Point>({ x: 1, y: 0 });
  const snakeRef = useRef<Point[]>([
    { x: 10, y: 10 },
    { x: 9, y: 10 },
    { x: 8, y: 10 },
  ]);
  const foodRef = useRef<Point>({ x: 15, y: 10 });
  const scoreRef = useRef(0);
  const endedRef = useRef(false);
  const [touchStart, setTouchStart] = useState<Point | null>(null);

  const spawnFood = useCallback((snake: Point[]): Point => {
    let pt: Point;
    do {
      pt = {
        x: Math.floor(Math.random() * GRID),
        y: Math.floor(Math.random() * GRID),
      };
    } while (snake.some((s) => s.x === pt.x && s.y === pt.y));
    return pt;
  }, []);

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#070B14';
    ctx.fillRect(0, 0, GRID * CELL, GRID * CELL);

    ctx.strokeStyle = '#11192B';
    ctx.lineWidth = 1;
    for (let i = 0; i <= GRID; i++) {
      ctx.beginPath();
      ctx.moveTo(i * CELL, 0);
      ctx.lineTo(i * CELL, GRID * CELL);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i * CELL);
      ctx.lineTo(GRID * CELL, i * CELL);
      ctx.stroke();
    }

    // Food
    const food = foodRef.current;
    ctx.fillStyle = '#F59E0B';
    ctx.beginPath();
    ctx.arc(food.x * CELL + CELL / 2, food.y * CELL + CELL / 2, CELL * 0.36, 0, Math.PI * 2);
    ctx.fill();

    // Snake
    snakeRef.current.forEach((seg, idx) => {
      ctx.fillStyle = idx === 0 ? '#34D399' : '#10B981';
      const pad = idx === 0 ? 1.5 : 2.5;
      ctx.beginPath();
      ctx.roundRect(seg.x * CELL + pad, seg.y * CELL + pad, CELL - pad * 2, CELL - pad * 2, 4);
      ctx.fill();
    });
  }, []);

  useEffect(() => {
    snakeRef.current = [
      { x: 10, y: 10 },
      { x: 9, y: 10 },
      { x: 8, y: 10 },
    ];
    dirRef.current = { x: 1, y: 0 };
    nextDirRef.current = { x: 1, y: 0 };
    foodRef.current = spawnFood(snakeRef.current);
    scoreRef.current = 0;
    endedRef.current = false;
    onScoreChange(0);
    draw();
  }, [resetSignal, spawnFood, onScoreChange, draw]);

  const setDirection = useCallback((nx: number, ny: number) => {
    const cur = dirRef.current;
    if (cur.x + nx === 0 && cur.y + ny === 0) return;
    nextDirRef.current = { x: nx, y: ny };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isPaused) return;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
        e.preventDefault();
      }
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') setDirection(0, -1);
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') setDirection(0, 1);
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') setDirection(-1, 0);
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') setDirection(1, 0);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isPaused, setDirection]);

  useEffect(() => {
    if (isPaused || endedRef.current) return;
    const speedMs = difficulty === 'hard' ? 85 : difficulty === 'medium' ? 115 : 150;
    const ptsPerFood = difficulty === 'hard' ? 35 : difficulty === 'medium' ? 25 : 15;

    const timer = window.setInterval(() => {
      if (endedRef.current) return;
      dirRef.current = nextDirRef.current;
      const head = snakeRef.current[0];
      const next: Point = {
        x: head.x + dirRef.current.x,
        y: head.y + dirRef.current.y,
      };

      if (
        next.x < 0 ||
        next.x >= GRID ||
        next.y < 0 ||
        next.y >= GRID ||
        snakeRef.current.some((s) => s.x === next.x && s.y === next.y)
      ) {
        endedRef.current = true;
        onGameOver(scoreRef.current, true);
        return;
      }

      const nextSnake = [next, ...snakeRef.current];
      if (next.x === foodRef.current.x && next.y === foodRef.current.y) {
        scoreRef.current += ptsPerFood;
        onScoreChange(scoreRef.current);
        arcadeSfx.score(soundEnabled);
        foodRef.current = spawnFood(nextSnake);
      } else {
        nextSnake.pop();
      }

      snakeRef.current = nextSnake;
      draw();
    }, speedMs);

    return () => window.clearInterval(timer);
  }, [difficulty, isPaused, soundEnabled, onScoreChange, onGameOver, spawnFood, draw]);

  return (
    <div className="flex flex-col items-center gap-4">
      <canvas
        ref={canvasRef}
        width={GRID * CELL}
        height={GRID * CELL}
        onTouchStart={(e) => {
          const t = e.touches[0];
          setTouchStart({ x: t.clientX, y: t.clientY });
        }}
        onTouchEnd={(e) => {
          if (!touchStart) return;
          const t = e.changedTouches[0];
          const dx = t.clientX - touchStart.x;
          const dy = t.clientY - touchStart.y;
          if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 20) {
            setDirection(dx > 0 ? 1 : -1, 0);
          } else if (Math.abs(dy) > 20) {
            setDirection(0, dy > 0 ? 1 : -1);
          }
          setTouchStart(null);
        }}
        className="max-w-full rounded-xl border border-slate-700 shadow-lg touch-none"
      />
      <div className="grid grid-cols-3 gap-2 sm:hidden">
        <div />
        <button
          type="button"
          onClick={() => setDirection(0, -1)}
          aria-label="Move Up"
          className="flex h-11 w-11 items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-white"
        >
          <ArrowUp className="h-5 w-5" />
        </button>
        <div />
        <button
          type="button"
          onClick={() => setDirection(-1, 0)}
          aria-label="Move Left"
          className="flex h-11 w-11 items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-white"
        >
          <ArrowLeft className="h-5 w-5" />
        </button>
        <button
          type="button"
          onClick={() => setDirection(0, 1)}
          aria-label="Move Down"
          className="flex h-11 w-11 items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-white"
        >
          <ArrowDown className="h-5 w-5" />
        </button>
        <button
          type="button"
          onClick={() => setDirection(1, 0)}
          aria-label="Move Right"
          className="flex h-11 w-11 items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-white"
        >
          <ArrowRight className="h-5 w-5" />
        </button>
      </div>
    </div>
  );
}
