import { useCallback, useEffect, useState } from 'react';
import type { GameProps } from '../../types/arcade.ts';
import { arcadeSfx } from '../../utils/sound.ts';

type Color = 'w' | 'b';
type PieceType = 'K' | 'Q' | 'R' | 'B' | 'N' | 'P';
type Piece = { color: Color; type: PieceType } | null;
type Board = Piece[][];
type Move = { fr: number; fc: number; tr: number; tc: number };

const PIECE_GLYPH: Record<Color, Record<PieceType, string>> = {
  w: { K: '♔', Q: '♕', R: '♖', B: '♗', N: '♘', P: '♙' },
  b: { K: '♚', Q: '♛', R: '♜', B: '♝', N: '♞', P: '♟' },
};

const PIECE_VALUE: Record<PieceType, number> = {
  P: 100,
  N: 320,
  B: 330,
  R: 500,
  Q: 900,
  K: 20000,
};

function initialBoard(): Board {
  const back: PieceType[] = ['R', 'N', 'B', 'Q', 'K', 'B', 'N', 'R'];
  const board: Board = Array.from({ length: 8 }, () => Array(8).fill(null));
  for (let c = 0; c < 8; c++) {
    board[0][c] = { color: 'b', type: back[c] };
    board[1][c] = { color: 'b', type: 'P' };
    board[6][c] = { color: 'w', type: 'P' };
    board[7][c] = { color: 'w', type: back[c] };
  }
  return board;
}

function cloneBoard(b: Board): Board {
  return b.map((row) => row.map((p) => (p ? { ...p } : null)));
}

function pseudoMovesFor(board: Board, r: number, c: number): Move[] {
  const p = board[r][c];
  if (!p) return [];
  const moves: Move[] = [];
  const inBounds = (rr: number, cc: number) => rr >= 0 && rr < 8 && cc >= 0 && cc < 8;

  const addSlide = (dirs: Array<[number, number]>) => {
    for (const [dr, dc] of dirs) {
      let nr = r + dr;
      let nc = c + dc;
      while (inBounds(nr, nc)) {
        const target = board[nr][nc];
        if (!target) {
          moves.push({ fr: r, fc: c, tr: nr, tc: nc });
        } else {
          if (target.color !== p.color) moves.push({ fr: r, fc: c, tr: nr, tc: nc });
          break;
        }
        nr += dr;
        nc += dc;
      }
    }
  };

  if (p.type === 'P') {
    const dir = p.color === 'w' ? -1 : 1;
    const startRow = p.color === 'w' ? 6 : 1;
    if (inBounds(r + dir, c) && !board[r + dir][c]) {
      moves.push({ fr: r, fc: c, tr: r + dir, tc: c });
      if (r === startRow && !board[r + dir * 2][c]) {
        moves.push({ fr: r, fc: c, tr: r + dir * 2, tc: c });
      }
    }
    for (const dc of [-1, 1]) {
      if (inBounds(r + dir, c + dc) && board[r + dir][c + dc]?.color && board[r + dir][c + dc]?.color !== p.color) {
        moves.push({ fr: r, fc: c, tr: r + dir, tc: c + dc });
      }
    }
  } else if (p.type === 'N') {
    for (const [dr, dc] of [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]]) {
      const nr = r + dr;
      const nc = c + dc;
      if (inBounds(nr, nc) && board[nr][nc]?.color !== p.color) {
        moves.push({ fr: r, fc: c, tr: nr, tc: nc });
      }
    }
  } else if (p.type === 'B') {
    addSlide([[-1, -1], [-1, 1], [1, -1], [1, 1]]);
  } else if (p.type === 'R') {
    addSlide([[-1, 0], [1, 0], [0, -1], [0, 1]]);
  } else if (p.type === 'Q') {
    addSlide([[-1, -1], [-1, 1], [1, -1], [1, 1], [-1, 0], [1, 0], [0, -1], [0, 1]]);
  } else if (p.type === 'K') {
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const nr = r + dr;
        const nc = c + dc;
        if (inBounds(nr, nc) && board[nr][nc]?.color !== p.color) {
          moves.push({ fr: r, fc: c, tr: nr, tc: nc });
        }
      }
    }
  }

  return moves;
}

function isKingInCheck(board: Board, color: Color): boolean {
  let kr = -1;
  let kc = -1;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (p?.color === color && p.type === 'K') {
        kr = r;
        kc = c;
      }
    }
  }
  if (kr === -1) return true;
  const opp: Color = color === 'w' ? 'b' : 'w';
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (board[r][c]?.color === opp) {
        const ms = pseudoMovesFor(board, r, c);
        if (ms.some((m) => m.tr === kr && m.tc === kc)) return true;
      }
    }
  }
  return false;
}

function applyMove(board: Board, move: Move): { next: Board; captured: Piece } {
  const next = cloneBoard(board);
  const moving = next[move.fr][move.fc]!;
  const captured = next[move.tr][move.tc];
  next[move.tr][move.tc] = moving;
  next[move.fr][move.fc] = null;
  if (moving.type === 'P' && (move.tr === 0 || move.tr === 7)) {
    next[move.tr][move.tc] = { color: moving.color, type: 'Q' };
  }
  return { next, captured };
}

function getAllLegalMoves(board: Board, color: Color): Move[] {
  const legal: Move[] = [];
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (board[r][c]?.color === color) {
        for (const m of pseudoMovesFor(board, r, c)) {
          const { next } = applyMove(board, m);
          if (!isKingInCheck(next, color)) legal.push(m);
        }
      }
    }
  }
  return legal;
}

function evaluateBoard(board: Board): number {
  let sum = 0;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const p = board[r][c];
      if (!p) continue;
      const val = PIECE_VALUE[p.type];
      sum += p.color === 'b' ? val : -val;
    }
  }
  return sum;
}

export default function ChessGame({
  difficulty,
  isPaused,
  soundEnabled,
  onScoreChange,
  onGameOver,
  resetSignal,
}: GameProps) {
  const [board, setBoard] = useState<Board>(() => initialBoard());
  const [turn, setTurn] = useState<Color>('w');
  const [selected, setSelected] = useState<[number, number] | null>(null);
  const [legalTargets, setLegalTargets] = useState<Move[]>([]);
  const [score, setScore] = useState(0);
  const [statusText, setStatusText] = useState('White to move');
  const [ended, setEnded] = useState(false);

  useEffect(() => {
    setBoard(initialBoard());
    setTurn('w');
    setSelected(null);
    setLegalTargets([]);
    setScore(0);
    setStatusText('White to move');
    setEnded(false);
    onScoreChange(0);
  }, [resetSignal, onScoreChange]);

  const executeBotTurn = useCallback(
    (currentBoard: Board, currentScore: number) => {
      const botMoves = getAllLegalMoves(currentBoard, 'b');
      if (botMoves.length === 0) {
        const inCheck = isKingInCheck(currentBoard, 'b');
        const bonus = inCheck ? 1000 : 250;
        const finalScore = currentScore + bonus;
        setScore(finalScore);
        onScoreChange(finalScore);
        setStatusText(inCheck ? 'Checkmate! You win!' : 'Stalemate!');
        setEnded(true);
        arcadeSfx.win(soundEnabled);
        setTimeout(() => onGameOver(finalScore, true), 650);
        return;
      }

      let chosen = botMoves[Math.floor(Math.random() * botMoves.length)];
      if (difficulty !== 'easy') {
        let bestEval = -Infinity;
        for (const m of botMoves) {
          const { next } = applyMove(currentBoard, m);
          let val = evaluateBoard(next) + Math.random() * 15;
          if (difficulty === 'hard') {
            const replies = getAllLegalMoves(next, 'w');
            if (replies.length === 0 && isKingInCheck(next, 'w')) {
              val += 99999;
            }
          }
          if (val > bestEval) {
            bestEval = val;
            chosen = m;
          }
        }
      }

      const { next: afterBot } = applyMove(currentBoard, chosen);
      setBoard(afterBot);
      arcadeSfx.click(soundEnabled);

      const whiteMoves = getAllLegalMoves(afterBot, 'w');
      if (whiteMoves.length === 0) {
        const inCheck = isKingInCheck(afterBot, 'w');
        setStatusText(inCheck ? 'Checkmate — Bot wins.' : 'Stalemate.');
        setEnded(true);
        setTimeout(() => onGameOver(currentScore, true), 650);
      } else {
        setTurn('w');
        setStatusText(isKingInCheck(afterBot, 'w') ? 'Check! White to move' : 'White to move');
      }
    },
    [difficulty, onGameOver, onScoreChange, soundEnabled],
  );

  const handleSquareClick = (r: number, c: number) => {
    if (isPaused || ended || turn !== 'w') return;

    const matchingMove = legalTargets.find((m) => m.tr === r && m.tc === c);
    if (matchingMove) {
      const { next, captured } = applyMove(board, matchingMove);
      const pts = captured ? Math.round(PIECE_VALUE[captured.type] * 0.4) : 15;
      const nextScore = score + pts;
      setBoard(next);
      setSelected(null);
      setLegalTargets([]);
      setScore(nextScore);
      onScoreChange(nextScore);
      setTurn('b');
      setStatusText('Bot thinking...');
      if (captured) arcadeSfx.score(soundEnabled);
      else arcadeSfx.click(soundEnabled);

      setTimeout(() => executeBotTurn(next, nextScore), 450);
      return;
    }

    const piece = board[r][c];
    if (piece?.color === 'w') {
      const allWhite = getAllLegalMoves(board, 'w');
      const forPiece = allWhite.filter((m) => m.fr === r && m.fc === c);
      setSelected([r, c]);
      setLegalTargets(forPiece);
    } else {
      setSelected(null);
      setLegalTargets([]);
    }
  };

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="flex items-center gap-4 text-sm text-slate-300">
        <span>{statusText}</span>
        {score > 0 && !ended && (
          <button
            type="button"
            onClick={() => {
              setEnded(true);
              onGameOver(score, true);
            }}
            className="rounded-lg border border-indigo-500/40 bg-indigo-500/15 px-3 py-1 text-xs font-medium text-indigo-300 hover:bg-indigo-500/25"
          >
            End & Save Match
          </button>
        )}
      </div>

      <div className="grid grid-cols-8 overflow-hidden rounded-xl border-2 border-slate-700">
        {board.map((row, r) =>
          row.map((piece, c) => {
            const isDark = (r + c) % 2 === 1;
            const isSel = selected?.[0] === r && selected?.[1] === c;
            const isTarget = legalTargets.some((m) => m.tr === r && m.tc === c);
            return (
              <button
                key={`${r}-${c}`}
                type="button"
                onClick={() => handleSquareClick(r, c)}
                className={`relative flex h-10 w-10 sm:h-12 sm:w-12 items-center justify-center text-2xl sm:text-3xl transition-colors ${
                  isSel
                    ? 'bg-indigo-600'
                    : isDark
                      ? 'bg-slate-800'
                      : 'bg-slate-600'
                }`}
              >
                {piece && (
                  <span className={piece.color === 'w' ? 'text-white drop-shadow' : 'text-slate-950'}>
                    {PIECE_GLYPH[piece.color][piece.type]}
                  </span>
                )}
                {isTarget && (
                  <span
                    className={`pointer-events-none absolute h-3.5 w-3.5 rounded-full ${
                      piece ? 'ring-2 ring-amber-400 bg-transparent h-8 w-8' : 'bg-emerald-400/75'
                    }`}
                  />
                )}
              </button>
            );
          }),
        )}
      </div>
    </div>
  );
}
