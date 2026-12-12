import { useEffect, useState } from 'react';
import type { GameProps } from '../../types/arcade.ts';
import { arcadeSfx } from '../../utils/sound.ts';

type Cell = 'X' | 'O' | null;

const LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

function checkWinner(board: Cell[]): { winner: Cell | 'DRAW'; line: number[] | null } {
  for (const line of LINES) {
    const [a, b, c] = line;
    if (board[a] && board[a] === board[b] && board[a] === board[c]) {
      return { winner: board[a], line };
    }
  }
  if (board.every((c) => c !== null)) return { winner: 'DRAW', line: null };
  return { winner: null, line: null };
}

function minimax(board: Cell[], isMax: boolean, depth: number): number {
  const { winner } = checkWinner(board);
  if (winner === 'O') return 10 - depth;
  if (winner === 'X') return depth - 10;
  if (winner === 'DRAW') return 0;

  let best = isMax ? -Infinity : Infinity;
  for (let i = 0; i < 9; i++) {
    if (!board[i]) {
      board[i] = isMax ? 'O' : 'X';
      const val = minimax(board, !isMax, depth + 1);
      board[i] = null;
      best = isMax ? Math.max(best, val) : Math.min(best, val);
    }
  }
  return best;
}

function pickBotMove(board: Cell[], difficulty: 'easy' | 'medium' | 'hard'): number {
  const empty = board.map((v, i) => (v === null ? i : -1)).filter((i) => i !== -1);
  if (empty.length === 0) return -1;

  if (difficulty === 'easy') {
    return empty[Math.floor(Math.random() * empty.length)];
  }
  if (difficulty === 'medium' && Math.random() < 0.45) {
    return empty[Math.floor(Math.random() * empty.length)];
  }

  let bestScore = -Infinity;
  let move = empty[0];
  for (const idx of empty) {
    board[idx] = 'O';
    const score = minimax(board, false, 0);
    board[idx] = null;
    if (score > bestScore) {
      bestScore = score;
      move = idx;
    }
  }
  return move;
}

export default function TicTacToeGame({
  difficulty,
  isPaused,
  soundEnabled,
  onScoreChange,
  onGameOver,
  resetSignal,
}: GameProps) {
  const [board, setBoard] = useState<Cell[]>(Array(9).fill(null));
  const [round, setRound] = useState(1);
  const [score, setScore] = useState(0);
  const [wins, setWins] = useState(0);
  const [draws, setDraws] = useState(0);
  const [statusMsg, setStatusMsg] = useState('Your turn (X)');
  const [winLine, setWinLine] = useState<number[] | null>(null);
  const [thinking, setThinking] = useState(false);

  const MAX_ROUNDS = 5;

  useEffect(() => {
    setBoard(Array(9).fill(null));
    setRound(1);
    setScore(0);
    setWins(0);
    setDraws(0);
    setStatusMsg('Your turn (X)');
    setWinLine(null);
    setThinking(false);
    onScoreChange(0);
  }, [resetSignal, onScoreChange]);

  const concludeRound = (result: 'X' | 'O' | 'DRAW', line: number[] | null) => {
    setWinLine(line);
    const mult = difficulty === 'hard' ? 200 : difficulty === 'medium' ? 140 : 100;
    let delta = 0;
    if (result === 'X') {
      delta = mult;
      setWins((w) => w + 1);
      setStatusMsg('You won the round!');
      arcadeSfx.score(soundEnabled);
    } else if (result === 'DRAW') {
      delta = Math.round(mult * 0.35);
      setDraws((d) => d + 1);
      setStatusMsg('Round Draw.');
      arcadeSfx.click(soundEnabled);
    } else {
      setStatusMsg('Bot won this round.');
      arcadeSfx.hit(soundEnabled);
    }

    const updatedScore = score + delta;
    setScore(updatedScore);
    onScoreChange(updatedScore);

    setTimeout(() => {
      if (round >= MAX_ROUNDS) {
        onGameOver(updatedScore, true);
      } else {
        setRound((r) => r + 1);
        setBoard(Array(9).fill(null));
        setWinLine(null);
        setStatusMsg('Your turn (X)');
      }
    }, 950);
  };

  const handleCellClick = (idx: number) => {
    if (isPaused || thinking || board[idx] !== null || winLine !== null) return;
    const next = [...board];
    next[idx] = 'X';
    setBoard(next);
    arcadeSfx.click(soundEnabled);

    const res = checkWinner(next);
    if (res.winner) {
      concludeRound(res.winner, res.line);
      return;
    }

    setThinking(true);
    setStatusMsg('Bot thinking...');
    setTimeout(() => {
      const botIdx = pickBotMove([...next], difficulty);
      if (botIdx !== -1) {
        next[botIdx] = 'O';
        setBoard([...next]);
      }
      const afterBot = checkWinner(next);
      setThinking(false);
      if (afterBot.winner) {
        concludeRound(afterBot.winner, afterBot.line);
      } else {
        setStatusMsg('Your turn (X)');
      }
    }, 350);
  };

  return (
    <div className="flex flex-col items-center gap-5">
      <div className="flex items-center gap-6 text-sm text-slate-300 tabular-nums">
        <span>Round {round} of {MAX_ROUNDS}</span>
        <span>Wins: {wins}</span>
        <span>Draws: {draws}</span>
      </div>

      <div className="grid grid-cols-3 gap-3 rounded-2xl border border-slate-800 bg-[#0B1120] p-4">
        {board.map((cell, idx) => {
          const isHighlighted = winLine?.includes(idx);
          return (
            <button
              key={idx}
              type="button"
              onClick={() => handleCellClick(idx)}
              className={`flex h-20 w-20 sm:h-24 sm:w-24 items-center justify-center rounded-xl border font-display text-4xl font-bold transition-colors ${
                isHighlighted
                  ? 'border-emerald-400 bg-emerald-500/20'
                  : 'border-slate-700 bg-slate-900 hover:border-indigo-500/60'
              } ${cell === 'X' ? 'text-sky-400' : 'text-rose-400'}`}
            >
              {cell}
            </button>
          );
        })}
      </div>

      <p className="text-sm font-medium text-slate-300">{statusMsg}</p>
    </div>
  );
}
