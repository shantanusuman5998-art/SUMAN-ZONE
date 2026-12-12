import { useCallback, useEffect, useState } from 'react';
import { Lightbulb, Pencil } from 'lucide-react';
import type { GameProps } from '../../types/arcade.ts';
import { arcadeSfx } from '../../utils/sound.ts';

const BASE_SOLUTION = [
  [5, 3, 4, 6, 7, 8, 9, 1, 2],
  [6, 7, 2, 1, 9, 5, 3, 4, 8],
  [1, 9, 8, 3, 4, 2, 5, 6, 7],
  [8, 5, 9, 7, 6, 1, 4, 2, 3],
  [4, 2, 6, 8, 5, 3, 7, 9, 1],
  [7, 1, 3, 9, 2, 4, 8, 5, 6],
  [9, 6, 1, 5, 3, 7, 2, 8, 4],
  [2, 8, 7, 4, 1, 9, 6, 3, 5],
  [3, 4, 5, 2, 8, 6, 1, 7, 9],
];

function generateSudoku(difficulty: 'easy' | 'medium' | 'hard') {
  const digits = [1, 2, 3, 4, 5, 6, 7, 8, 9];
  for (let i = digits.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [digits[i], digits[j]] = [digits[j], digits[i]];
  }

  const solution = BASE_SOLUTION.map((row) => row.map((v) => digits[v - 1]));
  const removeCount = difficulty === 'hard' ? 48 : difficulty === 'medium' ? 38 : 28;
  const puzzle = solution.map((row) => [...row]);

  let removed = 0;
  while (removed < removeCount) {
    const r = Math.floor(Math.random() * 9);
    const c = Math.floor(Math.random() * 9);
    if (puzzle[r][c] !== 0) {
      puzzle[r][c] = 0;
      removed++;
    }
  }
  return { puzzle, solution };
}

export default function SudokuGame({
  difficulty,
  isPaused,
  soundEnabled,
  onScoreChange,
  onGameOver,
  resetSignal,
}: GameProps) {
  const [solution, setSolution] = useState<number[][]>([]);
  const [fixed, setFixed] = useState<boolean[][]>([]);
  const [board, setBoard] = useState<number[][]>([]);
  const [notes, setNotes] = useState<Set<number>[][]>([]);
  const [selected, setSelected] = useState<[number, number] | null>(null);
  const [noteMode, setNoteMode] = useState(false);
  const [mistakes, setMistakes] = useState(0);
  const [score, setScore] = useState(0);

  const initGame = useCallback(() => {
    const { puzzle, solution: sol } = generateSudoku(difficulty);
    setSolution(sol);
    setBoard(puzzle.map((r) => [...r]));
    setFixed(puzzle.map((r) => r.map((v) => v !== 0)));
    setNotes(
      Array.from({ length: 9 }, () => Array.from({ length: 9 }, () => new Set<number>())),
    );
    setSelected(null);
    setMistakes(0);
    setScore(0);
    onScoreChange(0);
  }, [difficulty, onScoreChange]);

  useEffect(() => {
    initGame();
  }, [resetSignal, initGame]);

  const enterNumber = useCallback(
    (num: number) => {
      if (isPaused || !selected || board.length === 0) return;
      const [r, c] = selected;
      if (fixed[r][c]) return;

      if (noteMode) {
        setNotes((prev) =>
          prev.map((row, ri) =>
            row.map((cellNotes, ci) => {
              if (ri !== r || ci !== c) return cellNotes;
              const next = new Set(cellNotes);
              if (next.has(num)) next.delete(num);
              else next.add(num);
              return next;
            }),
          ),
        );
        arcadeSfx.click(soundEnabled);
        return;
      }

      const nextBoard = board.map((row) => [...row]);
      nextBoard[r][c] = num;
      setBoard(nextBoard);

      if (num === solution[r][c]) {
        const pts = difficulty === 'hard' ? 45 : difficulty === 'medium' ? 35 : 25;
        const nextScore = score + pts;
        setScore(nextScore);
        onScoreChange(nextScore);
        arcadeSfx.score(soundEnabled);

        const isSolved = nextBoard.every((row, ri) =>
          row.every((val, ci) => val === solution[ri][ci]),
        );
        if (isSolved) {
          const completionBonus = Math.max(200, 600 - mistakes * 50);
          const finalScore = nextScore + completionBonus;
          setScore(finalScore);
          onScoreChange(finalScore);
          arcadeSfx.win(soundEnabled);
          setTimeout(() => onGameOver(finalScore, true), 400);
        }
      } else {
        setMistakes((m) => {
          const nm = m + 1;
          if (nm >= 5) {
            onGameOver(score, false);
          }
          return nm;
        });
        arcadeSfx.hit(soundEnabled);
      }
    },
    [board, difficulty, fixed, isPaused, mistakes, noteMode, onGameOver, onScoreChange, score, selected, solution, soundEnabled],
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isPaused) return;
      if (e.key >= '1' && e.key <= '9') {
        enterNumber(Number(e.key));
      } else if (e.key === 'Backspace' || e.key === 'Delete') {
        if (selected && !fixed[selected[0]][selected[1]]) {
          const next = board.map((r) => [...r]);
          next[selected[0]][selected[1]] = 0;
          setBoard(next);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [board, enterNumber, fixed, isPaused, selected]);

  const giveHint = () => {
    if (isPaused || board.length === 0) return;
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        if (board[r][c] === 0) {
          const next = board.map((row) => [...row]);
          next[r][c] = solution[r][c];
          setBoard(next);
          setSelected([r, c]);
          arcadeSfx.click(soundEnabled);
          return;
        }
      }
    }
  };

  if (board.length === 0) return null;

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="flex flex-wrap items-center justify-center gap-4 text-xs text-slate-300 tabular-nums">
        <span>Mistakes: {mistakes} / 5</span>
        <button
          type="button"
          onClick={() => setNoteMode((n) => !n)}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 font-medium ${
            noteMode
              ? 'border-indigo-400 bg-indigo-500/20 text-indigo-300'
              : 'border-slate-700 bg-slate-800 text-slate-300'
          }`}
        >
          <Pencil className="h-3.5 w-3.5" />
          Notes: {noteMode ? 'On' : 'Off'}
        </button>
        <button
          type="button"
          onClick={giveHint}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 font-medium text-amber-300 hover:bg-slate-700"
        >
          <Lightbulb className="h-3.5 w-3.5" />
          Hint
        </button>
      </div>

      <div className="grid grid-cols-9 rounded-xl border-2 border-slate-600 bg-[#0B1120] p-1">
        {board.map((row, r) =>
          row.map((val, c) => {
            const isSel = selected?.[0] === r && selected?.[1] === c;
            const isWrong = val !== 0 && val !== solution[r][c];
            const borderRight = (c + 1) % 3 === 0 && c !== 8 ? 'border-r-2 border-r-slate-500' : 'border-r border-r-slate-800';
            const borderBottom = (r + 1) % 3 === 0 && r !== 8 ? 'border-b-2 border-b-slate-500' : 'border-b border-b-slate-800';
            return (
              <button
                key={`${r}-${c}`}
                type="button"
                onClick={() => setSelected([r, c])}
                className={`flex h-9 w-9 sm:h-10 sm:w-10 items-center justify-center text-sm sm:text-base font-semibold tabular-nums transition-colors ${borderRight} ${borderBottom} ${
                  isSel
                    ? 'bg-indigo-600/35'
                    : fixed[r][c]
                      ? 'bg-slate-900/90 text-slate-200'
                      : 'bg-[#070B14] hover:bg-slate-800'
                } ${isWrong ? 'text-rose-400' : fixed[r][c] ? 'text-slate-100' : 'text-sky-400'}`}
              >
                {val !== 0 ? (
                  val
                ) : notes[r]?.[c]?.size > 0 ? (
                  <span className="text-[9px] leading-none text-slate-400">
                    {Array.from(notes[r][c]).sort().join('')}
                  </span>
                ) : (
                  ''
                )}
              </button>
            );
          }),
        )}
      </div>

      <div className="flex flex-wrap justify-center gap-1.5">
        {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => (
          <button
            key={n}
            type="button"
            onClick={() => enterNumber(n)}
            className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-700 bg-slate-800 font-mono text-sm font-bold text-white hover:border-indigo-400 hover:bg-slate-700"
          >
            {n}
          </button>
        ))}
      </div>
    </div>
  );
}
