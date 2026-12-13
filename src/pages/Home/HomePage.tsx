import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Calendar, Play, Search, Trophy } from 'lucide-react';
import { GameThumbnail } from '../../components/common/GameThumbnail.tsx';
import { authFetch } from '../../lib/firebase.ts';
import { fetchFirebaseLeaderboard } from '../../lib/firebaseLeaderboard.ts';
import type { DailyChallengeItem, GameItem, LeaderboardEntry } from '../../types/arcade.ts';

interface HomeStats {
  totalGames: number;
  totalPlayers: number;
  verifiedScores: number;
  totalCategories: number;
}

export default function HomePage() {
  const navigate = useNavigate();
  const [searchQuery, setSearchQuery] = useState('');
  const [games, setGames] = useState<GameItem[]>([]);
  const [newestGames, setNewestGames] = useState<GameItem[]>([]);
  const [challenges, setChallenges] = useState<DailyChallengeItem[]>([]);
  const [leaders, setLeaders] = useState<LeaderboardEntry[]>([]);
  const [stats, setStats] = useState<HomeStats>({
    totalGames: 15,
    totalPlayers: 0,
    verifiedScores: 0,
    totalCategories: 6,
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [gamesRes, newestRes, challRes, leadRes, statsRes, fbLeadRes] = await Promise.all([
          authFetch('/api/games?sort=popular'),
          authFetch('/api/games?sort=newest'),
          authFetch('/api/challenges/today'),
          authFetch('/api/leaderboard?scope=global&pageSize=5'),
          authFetch('/api/stats'),
          fetchFirebaseLeaderboard({ scope: 'global', pageSize: 5 }).catch(() => []),
        ]);
        if (!active) return;

        if (gamesRes.ok) {
          const d = await gamesRes.json();
          setGames(d.games ?? []);
        }
        if (newestRes.ok) {
          const d = await newestRes.json();
          setNewestGames(d.games ?? []);
        }
        if (challRes.ok) {
          const d = await challRes.json();
          setChallenges(d.challenges ?? []);
        }
        if (fbLeadRes.length > 0) {
          setLeaders(fbLeadRes);
        } else if (leadRes.ok) {
          const d = await leadRes.json();
          setLeaders(d.entries ?? []);
        }
        if (statsRes.ok) {
          const d = await statsRes.json();
          setStats(d);
        }
      } catch (err) {
        console.error('Home load error:', err);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const featuredGames = games.filter((g) => g.isFeatured).slice(0, 6);
  const popularGames = games.slice(0, 4);
  const recentGames = newestGames.slice(0, 4);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    navigate(q ? `/games?search=${encodeURIComponent(q)}` : '/games');
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:py-14 space-y-20">
      {/* Hero Split */}
      <section className="space-y-8">
        <div className="grid gap-8 lg:grid-cols-12 lg:items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-center">
            <h1 className="font-display text-4xl font-bold tracking-tight text-white sm:text-5xl lg:text-6xl [text-wrap:balance]">
              Play. Compete. Conquer.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-300 sm:text-lg">
              Jump straight into 15 browser-native arcade, puzzle, and strategy games with server-verified sessions, daily challenges, and global leaderboards.
            </p>

            <form onSubmit={handleSearch} className="mt-8 flex flex-col gap-3 sm:flex-row">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search games (Snake, Chess, 2048...)"
                  className="h-12 w-full rounded-xl border border-slate-700 bg-[#0B1120] pl-10 pr-4 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-indigo-600 px-6 text-sm font-semibold text-white transition-colors hover:bg-indigo-500 whitespace-nowrap shrink-0"
              >
                Explore Games
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          </div>

          <div className="lg:col-span-6">
            <div className="relative h-72 sm:h-96 lg:h-full min-h-[320px] overflow-hidden rounded-2xl border border-slate-800 bg-[#0B1120]">
              <img
                src="/src/assets/images/hero_arcade_cabinet_1797058431082.jpg"
                alt="SUMAN ZONE gaming station"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#070B14]/80 via-transparent to-transparent" />
            </div>
          </div>
        </div>

        {/* 4-column Platform KPI Strip */}
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
          <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-5">
            <div className="text-xs font-medium text-slate-400">Playable Games</div>
            <div className="font-display mt-1 text-2xl font-bold text-white tabular-nums">
              {stats.totalGames}
            </div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-5">
            <div className="text-xs font-medium text-slate-400">Game Categories</div>
            <div className="font-display mt-1 text-2xl font-bold text-white tabular-nums">
              {stats.totalCategories}
            </div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-5">
            <div className="text-xs font-medium text-slate-400">Registered Players</div>
            <div className="font-display mt-1 text-2xl font-bold text-white tabular-nums">
              {stats.totalPlayers.toLocaleString()}
            </div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-5">
            <div className="text-xs font-medium text-slate-400">Verified Runs</div>
            <div className="font-display mt-1 text-2xl font-bold text-white tabular-nums">
              {stats.verifiedScores.toLocaleString()}
            </div>
          </div>
        </div>
      </section>

      {/* Featured Games */}
      <section>
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-bold text-white sm:text-3xl">Featured Games</h2>
            <p className="mt-1 text-sm text-slate-400">Instant browser play across arcade, brain, and strategy genres.</p>
          </div>
          <Link
            to="/games"
            className="text-sm font-medium text-indigo-400 hover:text-indigo-300 whitespace-nowrap"
          >
            View all 15 games
          </Link>
        </div>

        {loading ? (
          <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-72 animate-pulse rounded-2xl border border-slate-800 bg-[#0B1120]" />
            ))}
          </div>
        ) : (
          <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {featuredGames.map((game) => (
              <Link
                key={game.id}
                to={`/games/${game.slug}`}
                className="group flex flex-col overflow-hidden rounded-2xl border border-slate-800 bg-[#0B1120] transition-colors hover:border-indigo-500/50"
              >
                <GameThumbnail
                  slug={game.slug}
                  title={game.title}
                  thumbnailUrl={game.thumbnailUrl}
                  className="aspect-[4/3] w-full"
                />
                <div className="flex flex-1 flex-col justify-between p-5">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-slate-400">
                      <span>{game.categoryName}</span>
                      <span aria-hidden="true">·</span>
                      <span className="capitalize">{game.difficultyDefault}</span>
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">{game.playCount.toLocaleString()} plays</span>
                    </div>
                    <h3 className="font-display mt-2 text-lg font-semibold text-white group-hover:text-indigo-300 transition-colors">
                      {game.title}
                    </h3>
                    <p className="mt-1.5 line-clamp-2 text-sm text-slate-400">{game.description}</p>
                  </div>
                  <div className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-indigo-400">
                    <Play className="h-3.5 w-3.5" />
                    Play Now
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Popular & Recently Added Split */}
      <section className="grid gap-10 lg:grid-cols-2">
        <div>
          <h2 className="font-display text-2xl font-bold text-white">Popular Games</h2>
          <div className="mt-5 divide-y divide-slate-800/80 rounded-2xl border border-slate-800 bg-[#0B1120]">
            {popularGames.map((g) => (
              <Link
                key={g.id}
                to={`/games/${g.slug}`}
                className="flex items-center justify-between gap-4 p-4 transition-colors hover:bg-slate-900/60"
              >
                <div className="flex items-center gap-4 min-w-0">
                  <GameThumbnail
                    slug={g.slug}
                    title={g.title}
                    thumbnailUrl={g.thumbnailUrl}
                    className="h-14 w-20 shrink-0 rounded-lg"
                  />
                  <div className="min-w-0">
                    <div className="truncate font-display text-base font-semibold text-white">{g.title}</div>
                    <div className="text-xs text-slate-400">
                      {g.categoryName} · {g.playCount.toLocaleString()} plays
                    </div>
                  </div>
                </div>
                <span className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-200 whitespace-nowrap shrink-0">
                  Play
                </span>
              </Link>
            ))}
          </div>
        </div>

        <div>
          <h2 className="font-display text-2xl font-bold text-white">Recently Added</h2>
          <div className="mt-5 divide-y divide-slate-800/80 rounded-2xl border border-slate-800 bg-[#0B1120]">
            {recentGames.map((g) => (
              <Link
                key={g.id}
                to={`/games/${g.slug}`}
                className="flex items-center justify-between gap-4 p-4 transition-colors hover:bg-slate-900/60"
              >
                <div className="flex items-center gap-4 min-w-0">
                  <GameThumbnail
                    slug={g.slug}
                    title={g.title}
                    thumbnailUrl={g.thumbnailUrl}
                    className="h-14 w-20 shrink-0 rounded-lg"
                  />
                  <div className="min-w-0">
                    <div className="truncate font-display text-base font-semibold text-white">{g.title}</div>
                    <div className="text-xs text-slate-400">
                      {g.categoryName} · {g.difficultyDefault}
                    </div>
                  </div>
                </div>
                <span className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-200 whitespace-nowrap shrink-0">
                  Play
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* Daily Challenges & Top Leaderboard Preview */}
      <section className="grid gap-10 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl font-bold text-white">Daily Challenges</h2>
            <Link to="/challenges" className="text-sm font-medium text-indigo-400 hover:text-indigo-300">
              All challenges
            </Link>
          </div>
          <div className="mt-5 space-y-4">
            {challenges.map((ch) => (
              <div
                key={ch.id}
                className="flex flex-col gap-4 rounded-2xl border border-slate-800 bg-[#0B1120] p-5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <Calendar className="h-3.5 w-3.5 text-amber-400" />
                    <span>{ch.challengeDate}</span>
                    <span aria-hidden="true">·</span>
                    <span>Target {ch.targetScore.toLocaleString()} pts</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-amber-400">+{ch.rewardPoints} reward pts</span>
                  </div>
                  <h3 className="font-display mt-1.5 text-lg font-semibold text-white">{ch.title}</h3>
                  <p className="mt-1 text-sm text-slate-400">{ch.instructions}</p>
                </div>
                <Link
                  to={`/games/${ch.gameSlug}`}
                  className="inline-flex items-center justify-center rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-indigo-500 whitespace-nowrap shrink-0"
                >
                  Attempt
                </Link>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-2xl font-bold text-white">Top Players</h2>
            <Link to="/leaderboard" className="text-sm font-medium text-indigo-400 hover:text-indigo-300">
              Full rankings
            </Link>
          </div>
          <div className="mt-5 overflow-hidden rounded-2xl border border-slate-800 bg-[#0B1120]">
            {leaders.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-400">
                <Trophy className="mx-auto h-7 w-7 text-slate-600" />
                <p className="mt-2">No verified runs yet. Sign in and play any game to claim #1.</p>
              </div>
            ) : (
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-800 text-xs text-slate-400">
                  <tr>
                    <th className="px-4 py-3 font-medium">Rank</th>
                    <th className="px-4 py-3 font-medium">Player</th>
                    <th className="px-4 py-3 text-right font-medium">Points</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {leaders.map((entry) => (
                    <tr key={entry.userId} className="hover:bg-slate-900/50">
                      <td className="px-4 py-3 font-mono text-slate-300 tabular-nums">#{entry.rank}</td>
                      <td className="px-4 py-3 font-medium text-white">{entry.username}</td>
                      <td className="px-4 py-3 text-right font-mono text-amber-400 tabular-nums">
                        {entry.totalPoints.toLocaleString()}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
