import { useEffect, useState } from 'react';
import type { GameProps } from '../../types/arcade.ts';
import { arcadeSfx } from '../../utils/sound.ts';

interface Card {
  id: number;
  symbol: string;
  color: string;
  flipped: boolean;
  matched: boolean;
}

const SYMBOLS = [
  { symbol: '◆', color: 'text-sky-400' },
  { symbol: '▲', color: 'text-amber-400' },
  { symbol: '●', color: 'text-emerald-400' },
  { symbol: '★', color: 'text-indigo-400' },
  { symbol: '■', color: 'text-rose-400' },
  { symbol: '✦', color: 'text-cyan-400' },
  { symbol: '⬢', color: 'text-violet-400' },
  { symbol: '✚', color: 'text-lime-400' },
  { symbol: '❖', color: 'text-orange-400' },
  { symbol: '⬟', color: 'text-pink-400' },
];

function buildDeck(pairs: number): Card[] {
  const chosen = SYMBOLS.slice(0, pairs);
  const doubled = [...chosen, ...chosen].map((item, idx) => ({
    id: idx,
    symbol: item.symbol,
    color: item.color,
    flipped: false,
    matched: false,
  }));
  for (let i = doubled.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [doubled[i], doubled[j]] = [doubled[j], doubled[i]];
  }
  return doubled;
}

export default function MemoryMatchGame({
  difficulty,
  isPaused,
  soundEnabled,
  onScoreChange,
  onGameOver,
  resetSignal,
}: GameProps) {
  const pairsCount = difficulty === 'hard' ? 10 : difficulty === 'medium' ? 8 : 6;
  const [cards, setCards] = useState<Card[]>(() => buildDeck(pairsCount));
  const [selected, setSelected] = useState<number[]>([]);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [moves, setMoves] = useState(0);
  const [locked, setLocked] = useState(false);

  useEffect(() => {
    setCards(buildDeck(pairsCount));
    setSelected([]);
    setScore(0);
    setStreak(0);
    setMoves(0);
    setLocked(false);
    onScoreChange(0);
  }, [resetSignal, pairsCount, onScoreChange]);

  const handleFlip = (index: number) => {
    if (isPaused || locked) return;
    if (cards[index].flipped || cards[index].matched) return;

    const nextCards = cards.map((c, i) => (i === index ? { ...c, flipped: true } : c));
    setCards(nextCards);
    arcadeSfx.click(soundEnabled);

    const nextSelected = [...selected, index];
    setSelected(nextSelected);

    if (nextSelected.length === 2) {
      setLocked(true);
      setMoves((m) => m + 1);
      const [firstIdx, secondIdx] = nextSelected;
      const first = nextCards[firstIdx];
      const second = nextCards[secondIdx];

      if (first.symbol === second.symbol) {
        const nextStreak = streak + 1;
        const gained = 120 + nextStreak * 40;
        const nextScore = score + gained;
        const updated = nextCards.map((c, i) =>
          i === firstIdx || i === secondIdx ? { ...c, matched: true } : c,
        );
        setCards(updated);
        setSelected([]);
        setStreak(nextStreak);
        setScore(nextScore);
        onScoreChange(nextScore);
        setLocked(false);
        arcadeSfx.score(soundEnabled);

        if (updated.every((c) => c.matched)) {
          const efficiencyBonus = Math.max(0, (pairsCount * 3 - (moves + 1)) * 25);
          const finalScore = nextScore + efficiencyBonus;
          setScore(finalScore);
          onScoreChange(finalScore);
          arcadeSfx.win(soundEnabled);
          setTimeout(() => onGameOver(finalScore, true), 450);
        }
      } else {
        setStreak(0);
        setTimeout(() => {
          setCards((prev) =>
            prev.map((c, i) => (i === firstIdx || i === secondIdx ? { ...c, flipped: false } : c)),
          );
          setSelected([]);
          setLocked(false);
        }, 650);
      }
    }
  };

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="flex items-center gap-6 text-xs text-slate-300 tabular-nums">
        <span>Moves: {moves}</span>
        <span>Streak: {streak}x</span>
      </div>
      <div className="grid grid-cols-4 gap-3 sm:grid-cols-5">
        {cards.map((card, idx) => (
          <button
            key={card.id}
            type="button"
            onClick={() => handleFlip(idx)}
            className={`flex h-20 w-16 sm:h-24 sm:w-20 items-center justify-center rounded-xl border text-3xl font-bold transition-all duration-150 ${
              card.matched
                ? 'border-emerald-500/50 bg-emerald-500/15'
                : card.flipped
                  ? 'border-indigo-400 bg-slate-800'
                  : 'border-slate-700 bg-[#0F172A] hover:border-indigo-500/60'
            }`}
          >
            {card.flipped || card.matched ? (
              <span className={card.color}>{card.symbol}</span>
            ) : (
              <span className="text-sm text-slate-600">?</span>
            )}
          </button>
        ))}
      </div>
    </div>
  );
}
