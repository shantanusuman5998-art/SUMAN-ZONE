import React from 'react';
import type { GameProps } from '../types/arcade.ts';

export const GAME_REGISTRY: Record<string, React.LazyExoticComponent<React.ComponentType<GameProps>>> = {
  snake: React.lazy(() => import('./snake/SnakeGame.tsx')),
  'puzzle-2048': React.lazy(() => import('./puzzle2048/Puzzle2048Game.tsx')),
  'tic-tac-toe': React.lazy(() => import('./ticTacToe/TicTacToeGame.tsx')),
  minesweeper: React.lazy(() => import('./minesweeper/MinesweeperGame.tsx')),
  'memory-match': React.lazy(() => import('./memory/MemoryMatchGame.tsx')),
  sudoku: React.lazy(() => import('./sudoku/SudokuGame.tsx')),
  'flappy-sky': React.lazy(() => import('./flappy/FlappySkyGame.tsx')),
  'brick-breaker': React.lazy(() => import('./brickBreaker/BrickBreakerGame.tsx')),
  'space-shooter': React.lazy(() => import('./spaceShooter/SpaceShooterGame.tsx')),
  'rock-paper-scissors': React.lazy(() => import('./rockPaperScissors/RockPaperScissorsGame.tsx')),
  chess: React.lazy(() => import('./chess/ChessGame.tsx')),
  'bubble-shooter': React.lazy(() => import('./bubbleShooter/BubbleShooterGame.tsx')),
  'whack-a-mole': React.lazy(() => import('./whackAMole/WhackAMoleGame.tsx')),
  pong: React.lazy(() => import('./pong/PongGame.tsx')),
  'typing-speed': React.lazy(() => import('./typingTest/TypingSpeedTestGame.tsx')),
};
