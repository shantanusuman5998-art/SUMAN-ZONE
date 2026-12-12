import { useEffect, useState } from 'react';
import type { GameProps } from '../../types/arcade.ts';
import { arcadeSfx } from '../../utils/sound.ts';

type Choice = 'rock' | 'paper' | 'scissors';

const CHOICES: Array<{ id: Choice; label: string; glyph: string }> = [
  { id: 'rock', label: 'Rock', glyph: '●' },
  { id: 'paper', label: 'Paper', glyph: '■' },
  { id: 'scissors', label: 'Scissors', glyph: '▲' },
];

const BEATS: Record<Choice, Choice> = {
  rock: 'scissors',
  paper: 'rock',
  scissors: 'paper',
};

export default function RockPaperScissorsGame({
  difficulty,
  isPaused,
  soundEnabled,
  onScoreChange,
  onGameOver,
  resetSignal,
}: GameProps) {
  const MAX_ROUNDS = 10;
  const [round, setRound] = useState(1);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [lastPlayer, setLastPlayer] = useState<Choice | null>(null);
  const [lastBot, setLastBot] = useState<Choice | null>(null);
  const [outcome, setOutcome] = useState('Choose your opening move');
  const [history, setHistory] = useState<Choice[]>([]);
  const [done, setDone] = useState(false);

  useEffect(() => {
    setRound(1);
    setScore(0);
    setStreak(0);
    setLastPlayer(null);
    setLastBot(null);
    setOutcome('Choose your opening move');
    setHistory([]);
    setDone(false);
    onScoreChange(0);
  }, [resetSignal, onScoreChange]);

  const pickBotChoice = (playerHistory: Choice[]): Choice => {
    const options: Choice[] = ['rock', 'paper', 'scissors'];
    if (difficulty === 'hard' && playerHistory.length > 0 && Math.random() < 0.45) {
      const last = playerHistory[playerHistory.length - 1];
      const counter = options.find((c) => BEATS[c] === last);
      if (counter) return counter;
    }
    return options[Math.floor(Math.random() * 3)];
  };

  const playRound = (choice: Choice) => {
    if (isPaused || done) return;
    const bot = pickBotChoice(history);
    setLastPlayer(choice);
    setLastBot(bot);
    setHistory((prev) => [...prev, choice]);

    let nextStreak = streak;
    let delta = 0;
    if (choice === bot) {
      nextStreak = 0;
      delta = 25;
      setOutcome('Draw — +25 pts');
      arcadeSfx.click(soundEnabled);
    } else if (BEATS[choice] === bot) {
      nextStreak = streak + 1;
      delta = 100 + nextStreak * 30;
      setOutcome(`You win! Streak ${nextStreak}x (+${delta} pts)`);
      arcadeSfx.score(soundEnabled);
    } else {
      nextStreak = 0;
      setOutcome('Bot wins this round.');
      arcadeSfx.hit(soundEnabled);
    }

    const nextScore = score + delta;
    setStreak(nextStreak);
    setScore(nextScore);
    onScoreChange(nextScore);

    if (round >= MAX_ROUNDS) {
      setDone(true);
      setTimeout(() => onGameOver(nextScore, true), 650);
    } else {
      setRound((r) => r + 1);
    }
  };

  return (
    <div className="flex w-full max-w-md flex-col items-center gap-6 py-4">
      <div className="flex items-center gap-6 text-sm text-slate-300 tabular-nums">
        <span>Round {round} / {MAX_ROUNDS}</span>
        <span>Streak: {streak}x</span>
      </div>

      <div className="grid w-full grid-cols-2 gap-4">
        <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-4 text-center">
          <div className="text-xs text-slate-400">You</div>
          <div className="mt-2 font-display text-2xl font-bold capitalize text-sky-400">
            {lastPlayer ?? '—'}
          </div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-4 text-center">
          <div className="text-xs text-slate-400">Arena Bot</div>
          <div className="mt-2 font-display text-2xl font-bold capitalize text-rose-400">
            {lastBot ?? '—'}
          </div>
        </div>
      </div>

      <p className="text-sm font-medium text-slate-200">{outcome}</p>

      <div className="grid w-full grid-cols-3 gap-3">
        {CHOICES.map((c) => (
          <button
            key={c.id}
            type="button"
            disabled={done || isPaused}
            onClick={() => playRound(c.id)}
            className="flex flex-col items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 py-4 text-white transition-colors hover:border-indigo-400 hover:bg-slate-800 disabled:opacity-50"
          >
            <span className="text-2xl text-indigo-400">{c.glyph}</span>
            <span className="text-sm font-medium">{c.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}
