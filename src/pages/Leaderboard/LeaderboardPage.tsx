import { useEffect, useState } from 'react';
import { Trophy } from 'lucide-react';
import { authFetch } from '../../lib/firebase.ts';
import { fetchFirebaseLeaderboard } from '../../lib/firebaseLeaderboard.ts';
import type { GameItem, LeaderboardEntry } from '../../types/arcade.ts';

type Scope = 'global' | 'weekly' | 'monthly' | 'game';

export default function LeaderboardPage() {
  const [scope, setScope] = useState<Scope>('global');
  const [gameSlug, setGameSlug] = useState('snake');
  const [games, setGames] = useState<GameItem[]>([]);
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    authFetch('/api/games?sort=title')
      .then((r) => r.json())
      .then((d) => {
        const list = d.games ?? [];
        setGames(list);
        if (list.length > 0) setGameSlug(list[0].slug);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const params = new URLSearchParams({
      scope,
      page: String(page),
      pageSize: '20',
    });
    if (scope === 'game' && gameSlug) {
      params.set('gameSlug', gameSlug);
    }

    const load = async () => {
      try {
        const [firebaseResult, apiResult] = await Promise.allSettled([
          fetchFirebaseLeaderboard({ scope, gameSlug, page, pageSize: 20 }),
          authFetch(`/api/leaderboard?${params.toString()}`).then((r) => r.json()),
        ]);

        if (!active) return;

        const fbEntries =
          firebaseResult.status === 'fulfilled' ? firebaseResult.value : [];
        const apiEntries =
          apiResult.status === 'fulfilled' ? (apiResult.value?.entries ?? []) : [];

        setEntries(fbEntries.length > 0 ? fbEntries : apiEntries);
      } catch {
        if (active) setEntries([]);
      } finally {
        if (active) setLoading(false);
      }
    };

    void load();

    return () => {
      active = false;
    };
  }, [scope, gameSlug, page]);

  return (
    <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 space-y-8">
      <div className="flex flex-col gap-4 border-b border-slate-800 pb-6 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold text-white sm:text-4xl">Leaderboards</h1>
          <p className="mt-2 text-sm text-slate-400">
            Rankings synced to Firebase Firestore from verified game sessions.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {(['global', 'weekly', 'monthly', 'game'] as const).map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => {
                setScope(s);
                setPage(1);
              }}
              className={`rounded-lg px-3.5 py-2 text-xs font-medium capitalize transition-colors whitespace-nowrap shrink-0 ${
                scope === s
                  ? 'bg-indigo-600 text-white'
                  : 'border border-slate-800 bg-[#0B1120] text-slate-300 hover:text-white'
              }`}
            >
              {s === 'game' ? 'By Game' : s}
            </button>
          ))}

          {scope === 'game' && (
            <select
              value={gameSlug}
              onChange={(e) => {
                setGameSlug(e.target.value);
                setPage(1);
              }}
              className="h-9 rounded-lg border border-slate-700 bg-[#0B1120] px-3 text-xs text-white focus:border-indigo-500 focus:outline-none"
            >
              {games.map((g) => (
                <option key={g.id} value={g.slug}>
                  {g.title}
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-800 bg-[#0B1120]">
        {loading ? (
          <div className="p-8 space-y-3">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="h-10 animate-pulse rounded bg-slate-900" />
            ))}
          </div>
        ) : entries.length === 0 ? (
          <div className="p-12 text-center text-sm text-slate-400">
            <Trophy className="mx-auto h-8 w-8 text-slate-600" />
            <p className="mt-2">No verified entries for this timeframe yet.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-800 text-xs text-slate-400">
                <tr>
                  <th className="px-5 py-3.5 font-medium">Rank</th>
                  <th className="px-5 py-3.5 font-medium">Player</th>
                  <th className="px-5 py-3.5 text-right font-medium">Games Played</th>
                  <th className="px-5 py-3.5 text-right font-medium">Best Score</th>
                  <th className="px-5 py-3.5 text-right font-medium">Total Points</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {entries.map((entry) => (
                  <tr key={entry.userId} className="hover:bg-slate-900/50">
                    <td className="px-5 py-3.5 font-mono text-slate-300 tabular-nums">#{entry.rank}</td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-3">
                        <img
                          src={entry.avatarUrl || '/src/assets/images/avatar_arcade_champion_1797058431421.jpg'}
                          alt={entry.username}
                          referrerPolicy="no-referrer"
                          className="h-8 w-8 rounded-full border border-slate-700 object-cover"
                        />
                        <span className="font-medium text-white">{entry.username}</span>
                      </div>
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono text-slate-300 tabular-nums">
                      {entry.gamesPlayed.toLocaleString()}
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono text-slate-300 tabular-nums">
                      {entry.highestScore.toLocaleString()}
                    </td>
                    <td className="px-5 py-3.5 text-right font-mono font-semibold text-amber-400 tabular-nums">
                      {entry.totalPoints.toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="flex items-center justify-between">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => setPage((p) => Math.max(1, p - 1))}
          className="rounded-lg border border-slate-800 bg-[#0B1120] px-4 py-2 text-xs font-medium text-slate-300 hover:text-white disabled:opacity-40"
        >
          Previous
        </button>
        <span className="font-mono text-xs text-slate-400">Page {page}</span>
        <button
          type="button"
          disabled={entries.length < 20}
          onClick={() => setPage((p) => p + 1)}
          className="rounded-lg border border-slate-800 bg-[#0B1120] px-4 py-2 text-xs font-medium text-slate-300 hover:text-white disabled:opacity-40"
        >
          Next
        </button>
      </div>
    </div>
  );
}
