import React, { Suspense, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Trophy } from 'lucide-react';
import { GameShell } from '../../components/games/GameShell.tsx';
import { GAME_REGISTRY } from '../../games/registry.ts';
import { authFetch } from '../../lib/firebase.ts';
import { fetchFirebaseGameTopScores } from '../../lib/firebaseLeaderboard.ts';
import { useAuth } from '../../store/AuthContext.tsx';
import type { GameItem } from '../../types/arcade.ts';

interface TopScoreRow {
  id: number | string;
  score: number;
  difficulty: string;
  createdAt: string;
  username: string;
  avatarUrl: string;
}

export default function GameDetailsPage() {
  const { slug } = useParams<{ slug: string }>();
  const { firebaseUser } = useAuth();
  const [game, setGame] = useState<GameItem | null>(null);
  const [topScores, setTopScores] = useState<TopScoreRow[]>([]);
  const [personalBest, setPersonalBest] = useState(0);
  const [isFavorite, setIsFavorite] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refreshTopScores = async (targetSlug: string) => {
    const fbTop = await fetchFirebaseGameTopScores(targetSlug).catch(() => []);
    if (fbTop.length > 0) {
      setTopScores(fbTop);
    }
  };

  useEffect(() => {
    if (!slug) return;
    let active = true;
    setLoading(true);

    const fetchDetail = async () => {
      try {
        const [res, fbTop] = await Promise.all([
          authFetch(`/api/games/${slug}`),
          fetchFirebaseGameTopScores(slug).catch(() => []),
        ]);
        if (!res.ok) {
          throw new Error(res.status === 404 ? 'Game not found.' : 'Failed to load game.');
        }
        const data = await res.json();
        if (!active) return;
        setGame(data.game);
        setTopScores(fbTop.length > 0 ? fbTop : (data.topScores ?? []));
        setPersonalBest(data.personalBest ?? 0);
        setIsFavorite(Boolean(data.isFavorite));
        setError(null);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load game.');
      } finally {
        if (active) setLoading(false);
      }
    };

    void fetchDetail();
    return () => {
      active = false;
    };
  }, [slug, firebaseUser]);

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
        <div className="h-[540px] animate-pulse rounded-2xl border border-slate-800 bg-[#0B1120]" />
      </div>
    );
  }

  if (error || !game) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <h1 className="font-display text-2xl font-bold text-white">{error ?? 'Game unavailable'}</h1>
        <Link
          to="/games"
          className="mt-5 inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to Games
        </Link>
      </div>
    );
  }

  const GameComponent = GAME_REGISTRY[game.slug];

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <Link
        to="/games"
        className="mb-5 inline-flex items-center gap-2 text-sm font-medium text-slate-400 hover:text-white"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to Games Library
      </Link>

      <div className="grid gap-8 lg:grid-cols-12">
        <div className="lg:col-span-8">
          {GameComponent ? (
            <Suspense
              fallback={
                <div className="flex h-[460px] items-center justify-center rounded-2xl border border-slate-800 bg-[#0B1120] text-sm text-slate-400">
                  Loading game module...
                </div>
              }
            >
              <GameShell
                game={game}
                initialBest={personalBest}
                initialFavorite={isFavorite}
                GameComponent={GameComponent}
                onScoreSaved={() => {
                  if (slug) void refreshTopScores(slug);
                }}
              />
            </Suspense>
          ) : (
            <div className="rounded-2xl border border-slate-800 bg-[#0B1120] p-8 text-center text-slate-300">
              This custom game does not have an active playable module registered yet.
            </div>
          )}
        </div>

        <aside className="lg:col-span-4 space-y-6">
          <div className="rounded-2xl border border-slate-800 bg-[#0B1120] p-5">
            <h2 className="font-display text-lg font-semibold text-white">About {game.title}</h2>
            <p className="mt-2 text-sm leading-relaxed text-slate-400">{game.description}</p>
            <div className="mt-4 border-t border-slate-800 pt-4">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Instructions</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-300">{game.instructions}</p>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-[#0B1120] p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold text-white">Top Scores</h2>
              <Trophy className="h-4 w-4 text-amber-400" />
            </div>

            {topScores.length === 0 ? (
              <p className="mt-4 text-sm text-slate-400">No verified scores recorded yet. Set the first record!</p>
            ) : (
              <div className="mt-4 divide-y divide-slate-800/70">
                {topScores.map((row, idx) => (
                  <div key={row.id} className="flex items-center justify-between py-2.5 text-sm">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="font-mono text-xs text-slate-500 tabular-nums w-5">#{idx + 1}</span>
                      <span className="truncate font-medium text-slate-200">{row.username}</span>
                    </div>
                    <div className="text-right font-mono text-amber-400 tabular-nums">
                      {row.score.toLocaleString()}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
