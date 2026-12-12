import { useEffect, useRef, useState } from 'react';
import type { GameProps } from '../../types/arcade.ts';
import { arcadeSfx } from '../../utils/sound.ts';

interface Bullet {
  x: number;
  y: number;
}

interface Enemy {
  x: number;
  y: number;
  hp: number;
  speed: number;
  r: number;
}

const W = 460;
const H = 400;

export default function SpaceShooterGame({
  difficulty,
  isPaused,
  soundEnabled,
  onScoreChange,
  onGameOver,
  resetSignal,
}: GameProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const shipXRef = useRef(W / 2);
  const bulletsRef = useRef<Bullet[]>([]);
  const enemiesRef = useRef<Enemy[]>([]);
  const scoreRef = useRef(0);
  const livesRef = useRef(3);
  const frameRef = useRef(0);
  const endedRef = useRef(false);
  const keysRef = useRef({ left: false, right: false, fire: false });
  const [lives, setLives] = useState(3);

  useEffect(() => {
    shipXRef.current = W / 2;
    bulletsRef.current = [];
    enemiesRef.current = [];
    scoreRef.current = 0;
    livesRef.current = 3;
    frameRef.current = 0;
    endedRef.current = false;
    setLives(3);
    onScoreChange(0);
  }, [resetSignal, onScoreChange]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a') keysRef.current.left = true;
      if (e.key === 'ArrowRight' || e.key === 'd') keysRef.current.right = true;
      if (e.code === 'Space') {
        e.preventDefault();
        keysRef.current.fire = true;
      }
    };
    const up = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft' || e.key === 'a') keysRef.current.left = false;
      if (e.key === 'ArrowRight' || e.key === 'd') keysRef.current.right = false;
      if (e.code === 'Space') keysRef.current.fire = false;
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
    const spawnEvery = difficulty === 'hard' ? 28 : difficulty === 'medium' ? 38 : 48;

    const loop = () => {
      const canvas = canvasRef.current;
      const ctx = canvas?.getContext('2d');
      if (canvas && ctx) {
        if (!isPaused && !endedRef.current) {
          frameRef.current += 1;
          if (keysRef.current.left) shipXRef.current -= 5.5;
          if (keysRef.current.right) shipXRef.current += 5.5;
          shipXRef.current = Math.max(22, Math.min(W - 22, shipXRef.current));

          if ((keysRef.current.fire || frameRef.current % 14 === 0) && frameRef.current % 8 === 0) {
            bulletsRef.current.push({ x: shipXRef.current, y: H - 46 });
            arcadeSfx.click(soundEnabled);
          }

          if (frameRef.current % spawnEvery === 0) {
            const tough = Math.random() < 0.25;
            enemiesRef.current.push({
              x: 24 + Math.random() * (W - 48),
              y: -20,
              hp: tough ? 2 : 1,
              speed: (difficulty === 'hard' ? 2.6 : difficulty === 'medium' ? 2.0 : 1.5) + Math.random() * 0.9,
              r: tough ? 17 : 13,
            });
          }

          bulletsRef.current = bulletsRef.current
            .map((b) => ({ ...b, y: b.y - 7.5 }))
            .filter((b) => b.y > -10);

          const remainingEnemies: Enemy[] = [];
          for (const enemy of enemiesRef.current) {
            enemy.y += enemy.speed;
            let destroyed = false;

            for (let bi = bulletsRef.current.length - 1; bi >= 0; bi--) {
              const b = bulletsRef.current[bi];
              const dist = Math.hypot(b.x - enemy.x, b.y - enemy.y);
              if (dist < enemy.r + 5) {
                bulletsRef.current.splice(bi, 1);
                enemy.hp -= 1;
                if (enemy.hp <= 0) {
                  destroyed = true;
                  scoreRef.current += difficulty === 'hard' ? 60 : difficulty === 'medium' ? 45 : 30;
                  onScoreChange(scoreRef.current);
                  arcadeSfx.score(soundEnabled);
                }
                break;
              }
            }

            if (destroyed) continue;

            const hitShip = Math.hypot(enemy.x - shipXRef.current, enemy.y - (H - 28)) < enemy.r + 14;
            if (hitShip || enemy.y > H + 15) {
              if (hitShip || enemy.y > H + 15) {
                livesRef.current -= 1;
                setLives(livesRef.current);
                arcadeSfx.hit(soundEnabled);
                if (livesRef.current <= 0) {
                  endedRef.current = true;
                  onGameOver(scoreRef.current, true);
                  break;
                }
              }
              continue;
            }
            remainingEnemies.push(enemy);
          }
          enemiesRef.current = remainingEnemies;
        }

        ctx.fillStyle = '#050914';
        ctx.fillRect(0, 0, W, H);

        // Bullets
        ctx.fillStyle = '#38BDF8';
        for (const b of bulletsRef.current) {
          ctx.fillRect(b.x - 2, b.y - 8, 4, 12);
        }

        // Enemies
        for (const e of enemiesRef.current) {
          ctx.fillStyle = e.hp > 1 ? '#F59E0B' : '#F43F5E';
          ctx.beginPath();
          ctx.arc(e.x, e.y, e.r, 0, Math.PI * 2);
          ctx.fill();
        }

        // Ship
        const sx = shipXRef.current;
        ctx.fillStyle = '#E2E8F0';
        ctx.beginPath();
        ctx.moveTo(sx, H - 44);
        ctx.lineTo(sx - 16, H - 18);
        ctx.lineTo(sx + 16, H - 18);
        ctx.closePath();
        ctx.fill();
        ctx.fillStyle = '#6366F1';
        ctx.fillRect(sx - 4, H - 24, 8, 8);
      }
      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, [difficulty, isPaused, onGameOver, onScoreChange, soundEnabled]);

  const movePointer = (clientX: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((clientX - rect.left) / rect.width) * W;
    shipXRef.current = Math.max(22, Math.min(W - 22, x));
  };

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="text-xs font-medium text-slate-300 tabular-nums">Hull Integrity: {lives} / 3</div>
      <canvas
        ref={canvasRef}
        width={W}
        height={H}
        onMouseMove={(e) => movePointer(e.clientX)}
        onTouchMove={(e) => movePointer(e.touches[0].clientX)}
        className="max-w-full rounded-xl border border-slate-700 touch-none"
      />
      <p className="text-xs text-slate-400">Move with Arrow keys, mouse, or touch. Auto-cannons engaged.</p>
    </div>
  );
}
