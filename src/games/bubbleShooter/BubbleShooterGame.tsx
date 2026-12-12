import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { GameProps } from '../../types/arcade.ts';
import { arcadeSfx } from '../../utils/sound.ts';

interface Bubble {
  r: number;
  c: number;
  color: string;
}

const COLORS = ['#38BDF8', '#A855F7', '#10B981', '#F59E0B', '#F43F5E'];
const W = 420;
const H = 420;
const R = 17;
const COLS = 11;

export default function BubbleShooterGame({
  difficulty,
  isPaused,
  soundEnabled,
  onScoreChange,
  onGameOver,
  resetSignal,
}: GameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const gridRef = useRef<Map<string, Bubble>>(new Map());
  const aimAngleRef = useRef(-Math.PI / 2);
  const activeColorRef = useRef(COLORS[0]);
  const shotRef = useRef<{ x: number; y: number; dx: number; dy: number; color: string } | null>(null);
  const scoreRef = useRef(0);
  const shotsLeftRef = useRef(24);
  const endedRef = useRef(false);
  const [shotsLeft, setShotsLeft] = useState(24);

  const keyFor = (r: number, c: number) => `${r},${c}`;

  const populateGrid = useCallback(() => {
    const map = new Map<string, Bubble>();
    const rows = difficulty === 'hard' ? 5 : difficulty === 'medium' ? 4 : 3;
    const palette = COLORS.slice(0, difficulty === 'hard' ? 5 : 4);
    for (let r = 0; r < rows; r++) {
      const colsInRow = r % 2 === 1 ? COLS - 1 : COLS;
      for (let c = 0; c < colsInRow; c++) {
        map.set(keyFor(r, c), {
          r,
          c,
          color: palette[Math.floor(Math.random() * palette.length)],
        });
      }
    }
    return map;
  }, [difficulty]);

  const bubbleXY = (r: number, c: number) => ({
    x: 28 + c * (R * 2 + 2) + (r % 2 === 1 ? R + 1 : 0),
    y: 28 + r * (R * 1.75),
  });

  useEffect(() => {
    const shots = difficulty === 'hard' ? 22 : difficulty === 'medium' ? 26 : 30;
    gridRef.current = populateGrid();
    activeColorRef.current = COLORS[Math.floor(Math.random() * 4)];
    shotRef.current = null;
    scoreRef.current = 0;
    shotsLeftRef.current = shots;
    endedRef.current = false;
    setShotsLeft(shots);
    onScoreChange(0);
  }, [resetSignal, difficulty, populateGrid, onScoreChange]);

  const popMatches = useCallback(
    (startKey: string, color: string) => {
      const visited = new Set<string>();
      const queue = [startKey];
      while (queue.length > 0) {
        const k = queue.shift()!;
        if (visited.has(k)) continue;
        const b = gridRef.current.get(k);
        if (!b || b.color !== color) continue;
        visited.add(k);

        const pos = bubbleXY(b.r, b.c);
        for (const [nk, nb] of gridRef.current.entries()) {
          if (!visited.has(nk)) {
            const np = bubbleXY(nb.r, nb.c);
            if (Math.hypot(np.x - pos.x, np.y - pos.y) <= R * 2.45) {
              queue.push(nk);
            }
          }
        }
      }

      if (visited.size >= 3) {
        for (const k of visited) gridRef.current.delete(k);
        const gained = visited.size * 60;
        scoreRef.current += gained;
        onScoreChange(scoreRef.current);
        arcadeSfx.score(soundEnabled);
      } else {
        arcadeSfx.click(soundEnabled);
      }

      if (gridRef.current.size === 0) {
        scoreRef.current += shotsLeftRef.current * 50;
        onScoreChange(scoreRef.current);
        endedRef.current = true;
        arcadeSfx.win(soundEnabled);
        onGameOver(scoreRef.current, true);
      } else if (shotsLeftRef.current <= 0) {
        endedRef.current = true;
        onGameOver(scoreRef.current, true);
      }
    },
    [onGameOver, onScoreChange, soundEnabled],
  );

  const fireShot = () => {
    if (isPaused || endedRef.current || shotRef.current || shotsLeftRef.current <= 0) return;
    const speed = 8.5;
    shotRef.current = {
      x: W / 2,
      y: H - 30,
      dx: Math.cos(aimAngleRef.current) * speed,
      dy: Math.sin(aimAngleRef.current) * speed,
      color: activeColorRef.current,
    };
    shotsLeftRef.current -= 1;
    setShotsLeft(shotsLeftRef.current);
    activeColorRef.current = COLORS[Math.floor(Math.random() * (difficulty === 'hard' ? 5 : 4))];
  };

  useEffect(() => {
    let rafId = 0;

    const loop = () => {
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (canvas && ctx) {
        if (!isPaused && !endedRef.current && shotRef.current) {
          const s = shotRef.current;
          s.x += s.dx;
          s.y += s.dy;

          if (s.x - R < 6 || s.x + R > W - 6) s.dx *= -1;

          let collided = s.y - R <= 14;
          if (!collided) {
            for (const b of gridRef.current.values()) {
              const p = bubbleXY(b.r, b.c);
              if (Math.hypot(p.x - s.x, p.y - s.y) <= R * 1.9) {
                collided = true;
                break;
              }
            }
          }

          if (collided) {
            const estR = Math.max(0, Math.round((s.y - 28) / (R * 1.75)));
            const estC = Math.max(
              0,
              Math.min(
                (estR % 2 === 1 ? COLS - 2 : COLS - 1),
                Math.round((s.x - 28 - (estR % 2 === 1 ? R + 1 : 0)) / (R * 2 + 2)),
              ),
            );
            const k = keyFor(estR, estC);
            gridRef.current.set(k, { r: estR, c: estC, color: s.color });
            shotRef.current = null;
            popMatches(k, s.color);
          }
        }

        ctx.fillStyle = '#070B14';
        ctx.fillRect(0, 0, W, H);

        for (const b of gridRef.current.values()) {
          const p = bubbleXY(b.r, b.c);
          ctx.fillStyle = b.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, R - 1, 0, Math.PI * 2);
          ctx.fill();
        }

        // Aim guide
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.moveTo(W / 2, H - 30);
        ctx.lineTo(
          W / 2 + Math.cos(aimAngleRef.current) * 140,
          H - 30 + Math.sin(aimAngleRef.current) * 140,
        );
        ctx.stroke();
        ctx.setLineDash([]);

        // Launcher bubble
        ctx.fillStyle = activeColorRef.current;
        ctx.beginPath();
        ctx.arc(W / 2, H - 30, R - 1, 0, Math.PI * 2);
        ctx.fill();

        if (shotRef.current) {
          ctx.fillStyle = shotRef.current.color;
          ctx.beginPath();
          ctx.arc(shotRef.current.x, shotRef.current.y, R - 1, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, [isPaused, popMatches]);

  const updateAim = (clientX: number, clientY: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * W;
    const y = ((clientY - rect.top) / rect.height) * H;
    const angle = Math.atan2(y - (H - 30), x - W / 2);
    aimAngleRef.current = Math.max(-Math.PI + 0.2, Math.min(-0.2, angle));
  };

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="text-xs font-medium text-slate-300 tabular-nums">Shots remaining: {shotsLeft}</div>
      <canvas
        ref={canvasRef}
        width={W}
        height={H}
        onMouseMove={(e) => updateAim(e.clientX, e.clientY)}
        onClick={fireShot}
        onTouchStart={(e: React.TouchEvent) => {
          updateAim(e.touches[0].clientX, e.touches[0].clientY);
        }}
        onTouchEnd={fireShot}
        className="max-w-full cursor-crosshair rounded-xl border border-slate-700 touch-none"
      />
    </div>
  );
}
