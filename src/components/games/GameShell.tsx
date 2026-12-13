import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Flag,
  Heart,
  HelpCircle,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { authFetch } from '../../lib/firebase.ts';
import { saveScoreToFirebaseLeaderboard } from '../../lib/firebaseLeaderboard.ts';
import { useAuth } from '../../store/AuthContext.tsx';
import type { Difficulty, GameItem, GameProps } from '../../types/arcade.ts';
import { arcadeSfx } from '../../utils/sound.ts';

interface GameShellProps {
  game: GameItem;
  initialBest: number;
  initialFavorite: boolean;
  GameComponent: React.ComponentType<GameProps>;
  onScoreSaved?: () => void;
}

export function GameShell({
  game,
  initialBest,
  initialFavorite,
  GameComponent,
  onScoreSaved,
}: GameShellProps) {
  const { firebaseUser, profile, refreshProfile } = useAuth();
  const containerRef = useRef<HTMLDivElement | null>(null);

  const [difficulty, setDifficulty] = useState<Difficulty>(
    (game.difficultyDefault as Difficulty) || 'medium',
  );
  const [status, setStatus] = useState<'READY' | 'PLAYING' | 'PAUSED' | 'GAME_OVER'>('READY');
  const [score, setScore] = useState(0);
  const [bestScore, setBestScore] = useState(() => {
    const localBest = Number(localStorage.getItem(`az_best_${game.slug}`) || 0);
    return Math.max(initialBest, localBest);
  });
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [soundEnabled, setSoundEnabled] = useState(() => localStorage.getItem('az_sound') !== 'off');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showInstructions, setShowInstructions] = useState(false);
  const [isFavorite, setIsFavorite] = useState(initialFavorite);
  const [resetSignal, setResetSignal] = useState(0);

  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const sessionTokenRef = useRef<string | null>(null);
  const [submitStatus, setSubmitStatus] = useState<string | null>(null);
  const [unlockedToast, setUnlockedToast] = useState<string[]>([]);
  const [challengeWon, setChallengeWon] = useState(false);

  const [reportOpen, setReportOpen] = useState(false);
  const [reportText, setReportText] = useState('');
  const [reportMessage, setReportMessage] = useState<string | null>(null);

  useEffect(() => {
    setBestScore((prev) => Math.max(prev, initialBest));
  }, [initialBest]);

  useEffect(() => {
    setIsFavorite(initialFavorite);
  }, [initialFavorite]);

  useEffect(() => {
    if (status !== 'PLAYING') return;
    const id = window.setInterval(() => {
      setElapsedSeconds((s) => s + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [status]);

  useEffect(() => {
    const handler = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', handler);
    return () => document.removeEventListener('fullscreenchange', handler);
  }, []);

  const beginServerSession = useCallback(async (diff: Difficulty) => {
    if (!firebaseUser) {
      sessionTokenRef.current = null;
      setSessionToken(null);
      return;
    }
    try {
      const res = await authFetch('/api/sessions/start', {
        method: 'POST',
        body: JSON.stringify({ gameId: game.id, difficulty: diff }),
      });
      if (res.ok) {
        const data = await res.json();
        sessionTokenRef.current = data.sessionToken;
        setSessionToken(data.sessionToken);
      }
    } catch (err) {
      console.error('Could not start verified session:', err);
    }
  }, [firebaseUser, game.id]);

  const handleStartOrRestart = async (newDiff?: Difficulty) => {
    const activeDiff = newDiff ?? difficulty;
    arcadeSfx.click(soundEnabled);
    setScore(0);
    setElapsedSeconds(0);
    setSubmitStatus(null);
    setUnlockedToast([]);
    setChallengeWon(false);
    setResetSignal((n) => n + 1);
    setStatus('PLAYING');
    await beginServerSession(activeDiff);
  };

  const handleDifficultyChange = (diff: Difficulty) => {
    setDifficulty(diff);
    if (status === 'PLAYING' || status === 'GAME_OVER') {
      void handleStartOrRestart(diff);
    }
  };

  const handleGameOver = useCallback(
    async (finalScore: number, completed = true) => {
      setScore(finalScore);
      setStatus('GAME_OVER');
      arcadeSfx.gameOver(soundEnabled);

      const localKey = `az_best_${game.slug}`;
      const prevLocal = Number(localStorage.getItem(localKey) || 0);
      if (finalScore > prevLocal) {
        localStorage.setItem(localKey, String(finalScore));
      }
      setBestScore((prev) => Math.max(prev, finalScore));

      const token = sessionTokenRef.current;
      if (firebaseUser && token) {
        sessionTokenRef.current = null;
        setSessionToken(null);
        try {
          setSubmitStatus('Verifying score...');
          const res = await authFetch('/api/sessions/submit', {
            method: 'POST',
            body: JSON.stringify({ sessionToken: token, score: finalScore, completed }),
          });
          const data = await res.json();
          if (!res.ok) {
            setSubmitStatus(data.error || 'Score verification failed.');
            return;
          }
          setBestScore((prev) => Math.max(prev, data.personalBest ?? finalScore));
          if (Array.isArray(data.newlyUnlocked) && data.newlyUnlocked.length > 0) {
            setUnlockedToast(data.newlyUnlocked.map((a: { title: string; points: number }) => `${a.title} (+${a.points} pts)`));
          }
          if (data.challengeCompletedNow) {
            setChallengeWon(true);
          }

          try {
            const playerName =
              profile?.username ||
              firebaseUser.displayName ||
              firebaseUser.email?.split('@')[0] ||
              'suman_player';
            const playerAvatar = profile?.avatarUrl || firebaseUser.photoURL || '';
            await saveScoreToFirebaseLeaderboard({
              username: playerName,
              avatarUrl: playerAvatar,
              gameSlug: game.slug,
              gameTitle: game.title,
              score: finalScore,
              difficulty,
            });
            setSubmitStatus('Score verified and saved to Firebase leaderboard.');
          } catch {
            setSubmitStatus(
              'Score verified! Enable Firestore & publish rules in suman-zone to sync Firebase leaderboard.',
            );
          }

          onScoreSaved?.();
          void refreshProfile();
        } catch {
          setSubmitStatus('Network error while submitting verified score.');
        }
      } else if (!firebaseUser) {
        setSubmitStatus('Sign in to save verified scores to global leaderboards.');
      }
    },
    [difficulty, firebaseUser, game.slug, game.title, onScoreSaved, profile, refreshProfile, soundEnabled],
  );

  const toggleSound = () => {
    setSoundEnabled((prev) => {
      const next = !prev;
      localStorage.setItem('az_sound', next ? 'on' : 'off');
      return next;
    });
  };

  const toggleFullscreen = async () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      await containerRef.current.requestFullscreen().catch(() => {});
    } else {
      await document.exitFullscreen().catch(() => {});
    }
  };

  const toggleFavorite = async () => {
    if (!firebaseUser) return;
    try {
      const res = await authFetch('/api/favorites/toggle', {
        method: 'POST',
        body: JSON.stringify({ gameId: game.id }),
      });
      if (res.ok) {
        const data = await res.json();
        setIsFavorite(Boolean(data.isFavorite));
      }
    } catch (err) {
      console.error('Favorite toggle error:', err);
    }
  };

  const submitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firebaseUser || reportText.trim().length < 10) {
      setReportMessage('Please enter at least 10 characters.');
      return;
    }
    try {
      const res = await authFetch('/api/reports', {
        method: 'POST',
        body: JSON.stringify({
          gameId: game.id,
          category: 'bug',
          description: reportText.trim(),
        }),
      });
      if (res.ok) {
        setReportMessage('Issue submitted to moderators.');
        setReportText('');
        setTimeout(() => setReportOpen(false), 1200);
      } else {
        const err = await res.json().catch(() => ({}));
        setReportMessage(err.error || 'Could not submit report.');
      }
    } catch {
      setReportMessage('Network error submitting report.');
    }
  };

  const formattedTime = `${String(Math.floor(elapsedSeconds / 60)).padStart(2, '0')}:${String(
    elapsedSeconds % 60,
  ).padStart(2, '0')}`;

  return (
    <div ref={containerRef} className="rounded-2xl border border-slate-800 bg-[#0B1120] p-4 sm:p-6">
      {/* Top Game HUD */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800/80 pb-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span>{game.categoryName}</span>
            <span aria-hidden="true">·</span>
            <span>{game.playCount.toLocaleString()} plays</span>
          </div>
          <h1 className="font-display mt-1 text-2xl font-bold text-white sm:text-3xl">{game.title}</h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="rounded-lg border border-slate-800 bg-[#070B14] px-3.5 py-2 text-right">
            <div className="text-[11px] font-medium text-slate-400">Score</div>
            <div className="font-mono text-lg font-semibold text-white tabular-nums">{score.toLocaleString()}</div>
          </div>
          <div className="rounded-lg border border-slate-800 bg-[#070B14] px-3.5 py-2 text-right">
            <div className="text-[11px] font-medium text-slate-400">Best</div>
            <div className="font-mono text-lg font-semibold text-amber-400 tabular-nums">{bestScore.toLocaleString()}</div>
          </div>
          <div className="rounded-lg border border-slate-800 bg-[#070B14] px-3.5 py-2 text-right">
            <div className="text-[11px] font-medium text-slate-400">Time</div>
            <div className="font-mono text-lg font-semibold text-slate-200 tabular-nums">{formattedTime}</div>
          </div>
        </div>
      </div>

      {/* Controls Bar */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {status === 'READY' || status === 'GAME_OVER' ? (
            <button
              type="button"
              onClick={() => void handleStartOrRestart()}
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-indigo-500 whitespace-nowrap shrink-0"
            >
              <Play className="h-4 w-4" />
              {status === 'READY' ? 'Start Game' : 'Play Again'}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setStatus((s) => (s === 'PLAYING' ? 'PAUSED' : 'PLAYING'))}
              className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-700 whitespace-nowrap shrink-0"
            >
              {status === 'PAUSED' ? <Play className="h-4 w-4" /> : <Pause className="h-4 w-4" />}
              {status === 'PAUSED' ? 'Resume' : 'Pause'}
            </button>
          )}

          <button
            type="button"
            onClick={() => void handleStartOrRestart()}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-800 bg-slate-900 px-3.5 py-2 text-sm font-medium text-slate-200 transition-colors hover:border-slate-700 hover:text-white whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-4 w-4" />
            Restart
          </button>

          <div className="flex items-center rounded-lg border border-slate-800 bg-[#070B14] p-1">
            {(['easy', 'medium', 'hard'] as const).map((level) => (
              <button
                key={level}
                type="button"
                onClick={() => handleDifficultyChange(level)}
                className={`rounded-md px-3 py-1 text-xs font-medium capitalize transition-colors whitespace-nowrap shrink-0 ${
                  difficulty === level
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {level}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowInstructions((v) => !v)}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900 px-3 text-xs font-medium text-slate-300 hover:text-white whitespace-nowrap shrink-0"
          >
            <HelpCircle className="h-4 w-4" />
            Rules
          </button>

          {firebaseUser && (
            <button
              type="button"
              onClick={() => void toggleFavorite()}
              aria-label={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
              className={`inline-flex h-10 w-10 items-center justify-center rounded-lg border transition-colors ${
                isFavorite
                  ? 'border-rose-500/40 bg-rose-500/10 text-rose-400'
                  : 'border-slate-800 bg-slate-900 text-slate-400 hover:text-white'
              }`}
            >
              <Heart className={`h-4 w-4 ${isFavorite ? 'fill-current' : ''}`} />
            </button>
          )}

          <button
            type="button"
            onClick={toggleSound}
            aria-label={soundEnabled ? 'Mute sound' : 'Enable sound'}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-800 bg-slate-900 text-slate-300 hover:text-white"
          >
            {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
          </button>

          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-800 bg-slate-900 text-slate-300 hover:text-white"
          >
            {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
          </button>

          {firebaseUser && (
            <button
              type="button"
              onClick={() => setReportOpen((v) => !v)}
              aria-label="Report an issue"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-800 bg-slate-900 text-slate-400 hover:text-amber-300"
            >
              <Flag className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {showInstructions && (
        <div className="mt-4 rounded-xl border border-slate-800 bg-[#070B14] p-4 text-sm text-slate-300">
          <p className="font-medium text-white">How to play {game.title}</p>
          <p className="mt-1 leading-relaxed text-slate-400">{game.instructions}</p>
        </div>
      )}

      {reportOpen && (
        <form onSubmit={submitReport} className="mt-4 rounded-xl border border-slate-800 bg-[#070B14] p-4">
          <label className="block text-xs font-medium text-slate-300">Report a bug or scoring issue</label>
          <textarea
            value={reportText}
            onChange={(e) => setReportText(e.target.value)}
            rows={2}
            placeholder="Describe what happened..."
            className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
          />
          <div className="mt-2 flex items-center justify-between">
            <span className="text-xs text-slate-400">{reportMessage}</span>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setReportOpen(false)}
                className="rounded-lg px-3 py-1.5 text-xs font-medium text-slate-400 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500"
              >
                Submit Report
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Playfield Area */}
      <div className="relative mt-5 min-h-[420px] rounded-xl border border-slate-800 bg-[#070B14] p-3 sm:p-5 flex items-center justify-center overflow-hidden">
        {status === 'READY' ? (
          <div className="max-w-md text-center py-12">
            <h2 className="font-display text-2xl font-bold text-white">{game.title}</h2>
            <p className="mt-2 text-sm text-slate-400 leading-relaxed">{game.instructions}</p>
            <button
              type="button"
              onClick={() => void handleStartOrRestart()}
              className="mt-6 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-indigo-500"
            >
              <Play className="h-4 w-4" />
              Start Game ({difficulty})
            </button>
            {!firebaseUser && (
              <p className="mt-4 text-xs text-slate-500">
                Playing as guest.{' '}
                <Link to="/login" className="text-indigo-400 underline">
                  Sign in
                </Link>{' '}
                to submit verified scores.
              </p>
            )}
          </div>
        ) : (
          <GameComponent
            difficulty={difficulty}
            isPaused={status === 'PAUSED' || status === 'GAME_OVER'}
            soundEnabled={soundEnabled}
            onScoreChange={setScore}
            onGameOver={handleGameOver}
            resetSignal={resetSignal}
          />
        )}

        {status === 'PAUSED' && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#070B14]/85 backdrop-blur-sm">
            <div className="text-center">
              <h3 className="font-display text-2xl font-bold text-white">Game Paused</h3>
              <button
                type="button"
                onClick={() => setStatus('PLAYING')}
                className="mt-4 inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-500"
              >
                <Play className="h-4 w-4" />
                Resume
              </button>
            </div>
          </div>
        )}

        {status === 'GAME_OVER' && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-[#070B14]/90 backdrop-blur-sm p-4">
            <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-[#0B1120] p-6 text-center shadow-2xl">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-500/15 text-indigo-400">
                <Trophy className="h-6 w-6" />
              </div>
              <h3 className="font-display mt-3 text-2xl font-bold text-white">Run Complete</h3>
              <div className="mt-4 grid grid-cols-2 gap-3 text-left">
                <div className="rounded-xl border border-slate-800 bg-[#070B14] p-3">
                  <div className="text-xs text-slate-400">Final Score</div>
                  <div className="font-mono mt-1 text-xl font-bold text-white tabular-nums">
                    {score.toLocaleString()}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-800 bg-[#070B14] p-3">
                  <div className="text-xs text-slate-400">Best Score</div>
                  <div className="font-mono mt-1 text-xl font-bold text-amber-400 tabular-nums">
                    {bestScore.toLocaleString()}
                  </div>
                </div>
              </div>

              {submitStatus && (
                <p className="mt-4 text-xs text-slate-300">{submitStatus}</p>
              )}

              {challengeWon && (
                <div className="mt-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs font-medium text-emerald-300">
                  Daily Challenge Completed! Reward points added.
                </div>
              )}

              {unlockedToast.length > 0 && (
                <div className="mt-3 rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2 text-xs text-amber-200">
                  Unlocked: {unlockedToast.join(', ')}
                </div>
              )}

              <div className="mt-6 flex items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => void handleStartOrRestart()}
                  className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-500 whitespace-nowrap"
                >
                  <RotateCcw className="h-4 w-4" />
                  Play Again
                </button>
                {!firebaseUser && (
                  <Link
                    to="/login"
                    className="inline-flex items-center rounded-lg border border-slate-700 bg-slate-800 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-700 whitespace-nowrap"
                  >
                    Sign In to Save
                  </Link>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {sessionToken && status === 'PLAYING' && (
        <div className="mt-3 flex items-center justify-between text-xs text-slate-500">
          <span>Verified session active ({difficulty})</span>
          <span className="font-mono">{elapsedSeconds}s</span>
        </div>
      )}
    </div>
  );
}
