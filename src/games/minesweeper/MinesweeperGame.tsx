import React, { useEffect, useState } from 'react';
import { Flag } from 'lucide-react';
import type { GameProps } from '../../types/arcade.ts';
import { arcadeSfx } from '../../utils/sound.ts';

interface Tile {
  mine: boolean;
  revealed: boolean;
  flagged: boolean;
  adjacent: number;
}

const CONFIG = {
  easy: { size: 8, mines: 10 },
  medium: { size: 10, mines: 16 },
  hard: { size: 12, mines: 26 },
};

function createEmptyGrid(size: number): Tile[][] {
  return Array.from({ length: size }, () =>
    Array.from({ length: size }, () => ({
      mine: false,
      revealed: false,
      flagged: false,
      adjacent: 0,
    })),
  );
}

function populateMines(grid: Tile[][], mineCount: number, safeR: number, safeC: number): Tile[][] {
  const size = grid.length;
  const next = grid.map((row) => row.map((cell) => ({ ...cell })));
  let placed = 0;

  while (placed < mineCount) {
    const r = Math.floor(Math.random() * size);
    const c = Math.floor(Math.random() * size);
    if ((Math.abs(r - safeR) <= 1 && Math.abs(c - safeC) <= 1) || next[r][c].mine) continue;
    next[r][c].mine = true;
    placed++;
  }

  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (next[r][c].mine) continue;
      let count = 0;
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < size && nc >= 0 && nc < size && next[nr][nc].mine) {
            count++;
          }
        }
      }
      next[r][c].adjacent = count;
    }
  }
  return next;
}

const NUM_COLOR = [
  '',
  'text-sky-400',
  'text-emerald-400',
  'text-rose-400',
  'text-indigo-400',
  'text-amber-400',
  'text-cyan-400',
  'text-fuchsia-400',
  'text-slate-200',
];

export default function MinesweeperGame({
  difficulty,
  isPaused,
  soundEnabled,
  onScoreChange,
  onGameOver,
  resetSignal,
}: GameProps) {
  const { size, mines } = CONFIG[difficulty];
  const [grid, setGrid] = useState<Tile[][]>(() => createEmptyGrid(size));
  const [initialized, setInitialized] = useState(false);
  const [flagMode, setFlagMode] = useState(false);
  const [score, setScore] = useState(0);
  const [finished, setFinished] = useState(false);

  useEffect(() => {
    setGrid(createEmptyGrid(size));
    setInitialized(false);
    setScore(0);
    setFinished(false);
    onScoreChange(0);
  }, [resetSignal, size, onScoreChange]);

  const revealFlood = (board: Tile[][], startR: number, startC: number): number => {
    let newlyRevealed = 0;
    const queue: Array<[number, number]> = [[startR, startC]];
    while (queue.length > 0) {
      const [r, c] = queue.shift()!;
      const tile = board[r][c];
      if (tile.revealed || tile.flagged || tile.mine) continue;
      tile.revealed = true;
      newlyRevealed++;
      if (tile.adjacent === 0) {
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            const nr = r + dr;
            const nc = c + dc;
            if (nr >= 0 && nr < board.length && nc >= 0 && nc < board.length) {
              if (!board[nr][nc].revealed) queue.push([nr, nc]);
            }
          }
        }
      }
    }
    return newlyRevealed;
  };

  const toggleFlag = (e: React.MouseEvent, r: number, c: number) => {
    e.preventDefault();
    if (isPaused || finished) return;
    if (grid[r][c].revealed) return;
    const next = grid.map((row) => row.map((cell) => ({ ...cell })));
    next[r][c].flagged = !next[r][c].flagged;
    setGrid(next);
    arcadeSfx.click(soundEnabled);
  };

  const handleTileClick = (r: number, c: number) => {
    if (isPaused || finished) return;
    if (flagMode) {
      if (!grid[r][c].revealed) {
        const next = grid.map((row) => row.map((cell) => ({ ...cell })));
        next[r][c].flagged = !next[r][c].flagged;
        setGrid(next);
        arcadeSfx.click(soundEnabled);
      }
      return;
    }

    if (grid[r][c].flagged || grid[r][c].revealed) return;

    let working = grid.map((row) => row.map((cell) => ({ ...cell })));
    if (!initialized) {
      working = populateMines(working, mines, r, c);
      setInitialized(true);
    }

    if (working[r][c].mine) {
      working.forEach((row) =>
        row.forEach((cell) => {
          if (cell.mine) cell.revealed = true;
        }),
      );
      setGrid(working);
      setFinished(true);
      onGameOver(score, false);
      return;
    }

    const revealedNow = revealFlood(working, r, c);
    const ptsPerCell = difficulty === 'hard' ? 25 : difficulty === 'medium' ? 18 : 12;
    let nextScore = score + revealedNow * ptsPerCell;

    const totalSafe = size * size - mines;
    const totalRevealed = working.flat().filter((t) => t.revealed).length;

    setGrid(working);
    if (totalRevealed >= totalSafe) {
      nextScore += mines * 35;
      setScore(nextScore);
      onScoreChange(nextScore);
      setFinished(true);
      arcadeSfx.win(soundEnabled);
      onGameOver(nextScore, true);
    } else {
      setScore(nextScore);
      onScoreChange(nextScore);
      arcadeSfx.score(soundEnabled);
    }
  };

  const flagCount = grid.flat().filter((t) => t.flagged).length;

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="flex flex-wrap items-center justify-center gap-4 text-xs text-slate-300 tabular-nums">
        <span>Mines: {mines - flagCount}</span>
        <button
          type="button"
          onClick={() => setFlagMode((f) => !f)}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors ${
            flagMode
              ? 'border-amber-500/60 bg-amber-500/20 text-amber-300'
              : 'border-slate-700 bg-slate-800 text-slate-300'
          }`}
        >
          <Flag className="h-3.5 w-3.5" />
          Flag Mode: {flagMode ? 'On' : 'Off'}
        </button>
      </div>

      <div
        className="grid gap-1 rounded-xl border border-slate-800 bg-[#0B1120] p-2.5"
        style={{ gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))` }}
      >
        {grid.map((row, r) =>
          row.map((tile, c) => (
            <button
              key={`${r}-${c}`}
              type="button"
              onClick={() => handleTileClick(r, c)}
              onContextMenu={(e) => toggleFlag(e, r, c)}
              className={`flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded text-xs font-bold tabular-nums transition-colors ${
                tile.revealed
                  ? tile.mine
                    ? 'bg-rose-600 text-white'
                    : 'bg-slate-900 text-slate-200 border border-slate-800'
                  : 'bg-slate-700 hover:bg-slate-600 border border-slate-600'
              }`}
            >
              {tile.revealed
                ? tile.mine
                  ? '●'
                  : tile.adjacent > 0
                    ? <span className={NUM_COLOR[tile.adjacent]}>{tile.adjacent}</span>
                    : ''
                : tile.flagged
                  ? <Flag className="h-3.5 w-3.5 text-amber-400" />
                  : ''}
            </button>
          )),
        )}
      </div>
    </div>
  );
}
