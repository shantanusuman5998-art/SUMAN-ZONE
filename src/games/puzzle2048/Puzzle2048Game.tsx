import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from 'lucide-react';
import type { GameProps } from '../../types/arcade.ts';
import { arcadeSfx } from '../../utils/sound.ts';

type Board = number[][];

function emptyBoard(): Board {
  return Array.from({ length: 4 }, () => [0, 0, 0, 0]);
}

function addRandomTile(board: Board): Board {
  const next = board.map((r) => [...r]);
  const empty: Array<[number, number]> = [];
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      if (next[r][c] === 0) empty.push([r, c]);
    }
  }
  if (empty.length === 0) return next;
  const [r, c] = empty[Math.floor(Math.random() * empty.length)];
  next[r][c] = Math.random() < 0.9 ? 2 : 4;
  return next;
}

function slideRowLeft(row: number[]): { row: number[]; gained: number } {
  const filtered = row.filter((v) => v !== 0);
  let gained = 0;
  const merged: number[] = [];
  for (let i = 0; i < filtered.length; i++) {
    if (filtered[i] === filtered[i + 1]) {
      const val = filtered[i] * 2;
      merged.push(val);
      gained += val;
      i++;
    } else {
      merged.push(filtered[i]);
    }
  }
  while (merged.length < 4) merged.push(0);
  return { row: merged, gained };
}

function rotateCW(board: Board): Board {
  const res = emptyBoard();
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      res[c][3 - r] = board[r][c];
    }
  }
  return res;
}

function hasMoves(board: Board): boolean {
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      if (board[r][c] === 0) return true;
      if (r < 3 && board[r][c] === board[r + 1][c]) return true;
      if (c < 3 && board[r][c] === board[r][c + 1]) return true;
    }
  }
  return false;
}

const TILE_COLORS: Record<number, string> = {
  0: 'bg-slate-900/90 text-transparent border-slate-800',
  2: 'bg-slate-800 text-slate-100 border-slate-700',
  4: 'bg-slate-700 text-white border-slate-600',
  8: 'bg-indigo-900 text-indigo-100 border-indigo-700',
  16: 'bg-indigo-700 text-white border-indigo-500',
  32: 'bg-blue-600 text-white border-blue-400',
  64: 'bg-cyan-600 text-white border-cyan-400',
  128: 'bg-emerald-600 text-white border-emerald-400',
  256: 'bg-amber-600 text-white border-amber-400',
  512: 'bg-orange-500 text-white border-orange-300',
  1024: 'bg-rose-600 text-white border-rose-400',
  2048: 'bg-amber-400 text-slate-950 border-amber-200',
};

export default function Puzzle2048Game({
  difficulty,
  isPaused,
  soundEnabled,
  onScoreChange,
  onGameOver,
  resetSignal,
}: GameProps) {
  const [board, setBoard] = useState<Board>(() => addRandomTile(addRandomTile(emptyBoard())));
  const [score, setScore] = useState(0);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const finishedRef = useRef(false);

  useEffect(() => {
    let b = addRandomTile(addRandomTile(emptyBoard()));
    if (difficulty === 'hard') {
      b = addRandomTile(b);
    }
    setBoard(b);
    setScore(0);
    finishedRef.current = false;
    onScoreChange(0);
  }, [resetSignal, difficulty, onScoreChange]);

  const move = useCallback(
    (dir: 'left' | 'right' | 'up' | 'down') => {
      if (isPaused || finishedRef.current) return;

      const rotations = dir === 'left' ? 0 : dir === 'down' ? 1 : dir === 'right' ? 2 : 3;
      let working = board.map((r) => [...r]);
      for (let i = 0; i < rotations; i++) working = rotateCW(working);

      let gainedTotal = 0;
      let changed = false;
      const nextRows = working.map((row) => {
        const { row: slid, gained } = slideRowLeft(row);
        if (slid.some((v, idx) => v !== row[idx])) changed = true;
        gainedTotal += gained;
        return slid;
      });

      if (!changed) return;

      let restored = nextRows;
      for (let i = 0; i < (4 - rotations) % 4; i++) restored = rotateCW(restored);
      const afterSpawn = addRandomTile(restored);

      const newScore = score + gainedTotal;
      setBoard(afterSpawn);
      setScore(newScore);
      onScoreChange(newScore);

      if (gainedTotal > 0) arcadeSfx.score(soundEnabled);
      else arcadeSfx.click(soundEnabled);

      if (!hasMoves(afterSpawn)) {
        finishedRef.current = true;
        onGameOver(newScore, true);
      }
    },
    [board, isPaused, onGameOver, onScoreChange, score, soundEnabled],
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isPaused) return;
      if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) {
        e.preventDefault();
      }
      if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') move('left');
      if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') move('right');
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') move('up');
      if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') move('down');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isPaused, move]);

  return (
    <div className="flex flex-col items-center gap-4">
      <div
        onTouchStart={(e) => {
          const t = e.touches[0];
          touchStartRef.current = { x: t.clientX, y: t.clientY };
        }}
        onTouchEnd={(e) => {
          const start = touchStartRef.current;
          if (!start) return;
          const t = e.changedTouches[0];
          const dx = t.clientX - start.x;
          const dy = t.clientY - start.y;
          if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 24) {
            move(dx > 0 ? 'right' : 'left');
          } else if (Math.abs(dy) > 24) {
            move(dy > 0 ? 'down' : 'up');
          }
          touchStartRef.current = null;
        }}
        className="grid grid-cols-4 gap-2.5 rounded-2xl border border-slate-700 bg-[#0B1120] p-3 touch-none"
      >
        {board.flat().map((val, idx) => (
          <div
            key={idx}
            className={`flex h-16 w-16 sm:h-20 sm:w-20 items-center justify-center rounded-xl border font-display text-xl sm:text-2xl font-bold tabular-nums transition-transform duration-150 ${
              TILE_COLORS[val] ?? 'bg-amber-300 text-slate-950 border-amber-100'
            }`}
          >
            {val > 0 ? val : ''}
          </div>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-center gap-2">
        <button
          type="button"
          onClick={() => move('left')}
          aria-label="Slide Left"
          className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-white hover:bg-slate-700"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => move('up')}
          aria-label="Slide Up"
          className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-white hover:bg-slate-700"
        >
          <ArrowUp className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => move('down')}
          aria-label="Slide Down"
          className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-white hover:bg-slate-700"
        >
          <ArrowDown className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={() => move('right')}
          aria-label="Slide Right"
          className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700 bg-slate-800 text-white hover:bg-slate-700"
        >
          <ArrowRight className="h-4 w-4" />
        </button>
        {score > 0 && (
          <button
            type="button"
            onClick={() => {
              finishedRef.current = true;
              onGameOver(score, true);
            }}
            className="ml-2 rounded-lg border border-indigo-500/40 bg-indigo-500/15 px-3.5 py-2 text-xs font-medium text-indigo-300 hover:bg-indigo-500/25"
          >
            Submit Run
          </button>
        )}
      </div>
    </div>
  );
}
