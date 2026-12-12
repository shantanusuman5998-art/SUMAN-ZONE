import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Award, Bell, Calendar, CheckCircle2, Heart, Play } from 'lucide-react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { authFetch } from '../../lib/firebase.ts';
import { useAuth } from '../../store/AuthContext.tsx';
import type {
  AchievementItem,
  DailyChallengeItem,
  NotificationItem,
  ProfileData,
  RecentScoreItem,
} from '../../types/arcade.ts';

interface DashboardPayload {
  profile: ProfileData;
  recentScores: RecentScoreItem[];
  achievements: AchievementItem[];
  favorites: Array<{
    id: number;
    slug: string;
    title: string;
    categoryName: string;
    playCount: number;
    thumbnailUrl: string;
  }>;
  notifications: NotificationItem[];
  dailyChallenges: {
    date: string;
    challenges: DailyChallengeItem[];
  };
}

export default function DashboardPage() {
  const { firebaseUser } = useAuth();
  const [data, setData] = useState<DashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = async () => {
    try {
      const res = await authFetch('/api/dashboard');
      if (!res.ok) throw new Error('Failed to load dashboard.');
      const json = await res.json();
      setData(json);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load dashboard.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (firebaseUser) {
      void loadDashboard();
    }
  }, [firebaseUser]);

  const markNotificationsRead = async () => {
    await authFetch('/api/notifications/read', { method: 'POST' });
    await loadDashboard();
  };

  if (loading) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 space-y-6">
        <div className="h-32 animate-pulse rounded-2xl border border-slate-800 bg-[#0B1120]" />
        <div className="h-72 animate-pulse rounded-2xl border border-slate-800 bg-[#0B1120]" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="mx-auto max-w-4xl px-4 py-14 text-center text-rose-300">
        {error ?? 'Dashboard unavailable.'}
      </div>
    );
  }

  const { profile, recentScores, achievements, favorites, notifications, dailyChallenges } = data;
  const chartData = [...recentScores]
    .slice(0, 12)
    .reverse()
    .map((s, idx) => ({
      run: `#${idx + 1}`,
      score: s.score,
      game: s.gameTitle,
    }));

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 space-y-10">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-slate-800 pb-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <img
            src={profile.avatarUrl || '/src/assets/images/avatar_arcade_champion_1797058431421.jpg'}
            alt={profile.username}
            referrerPolicy="no-referrer"
            className="h-16 w-16 rounded-2xl border border-slate-700 object-cover"
          />
          <div>
            <h1 className="font-display text-2xl font-bold text-white sm:text-3xl">{profile.username}</h1>
            <p className="mt-1 text-sm text-slate-400">{profile.bio || 'Competitive Arcade Player'}</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Link
            to="/profile"
            className="rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-sm font-medium text-slate-200 hover:bg-slate-800"
          >
            Edit Profile
          </Link>
          <Link
            to="/games"
            className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500"
          >
            Play Games
          </Link>
        </div>
      </div>

      {/* Career Metrics */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-5">
          <div className="text-xs text-slate-400">Total Games Played</div>
          <div className="font-mono mt-1 text-2xl font-bold text-white tabular-nums">
            {profile.totalGamesPlayed.toLocaleString()}
          </div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-5">
          <div className="text-xs text-slate-400">Career Total Score</div>
          <div className="font-mono mt-1 text-2xl font-bold text-indigo-400 tabular-nums">
            {profile.totalScore.toLocaleString()}
          </div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-5">
          <div className="text-xs text-slate-400">Personal Highest Score</div>
          <div className="font-mono mt-1 text-2xl font-bold text-amber-400 tabular-nums">
            {profile.highestScore.toLocaleString()}
          </div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-5">
          <div className="text-xs text-slate-400">Reward Points</div>
          <div className="font-mono mt-1 text-2xl font-bold text-emerald-400 tabular-nums">
            {profile.rewardPoints.toLocaleString()}
          </div>
        </div>
      </div>

      {/* Score Trend + Daily Progress */}
      <div className="grid gap-8 lg:grid-cols-12">
        <div className="lg:col-span-7 rounded-2xl border border-slate-800 bg-[#0B1120] p-6">
          <h2 className="font-display text-lg font-semibold text-white">Recent Score Trend</h2>
          {chartData.length === 0 ? (
            <div className="flex h-56 items-center justify-center text-sm text-slate-400">
              Complete a game run to see your score history chart.
            </div>
          ) : (
            <div className="mt-4 h-60 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData}>
                  <CartesianGrid stroke="#1E293B" strokeDasharray="3 3" />
                  <XAxis dataKey="run" stroke="#64748B" fontSize={12} />
                  <YAxis stroke="#64748B" fontSize={12} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#070B14',
                      borderColor: '#334155',
                      borderRadius: '0.75rem',
                      color: '#F1F5F9',
                    }}
                  />
                  <Area type="monotone" dataKey="score" stroke="#6366F1" fill="#6366F1" fillOpacity={0.2} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="lg:col-span-5 rounded-2xl border border-slate-800 bg-[#0B1120] p-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold text-white">Today’s Challenges</h2>
            <Calendar className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-4 space-y-3">
            {dailyChallenges.challenges.map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#070B14] p-3.5"
              >
                <div className="min-w-0">
                  <div className="truncate text-sm font-medium text-white">{c.title}</div>
                  <div className="text-xs text-slate-400 tabular-nums">
                    Target: {c.targetScore.toLocaleString()} · +{c.rewardPoints} pts
                  </div>
                </div>
                {c.userCompleted ? (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400 shrink-0">
                    <CheckCircle2 className="h-4 w-4" />
                    Done
                  </span>
                ) : (
                  <Link
                    to={`/games/${c.gameSlug}`}
                    className="rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-500 shrink-0"
                  >
                    Play
                  </Link>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Achievements */}
      <section>
        <div className="flex items-center gap-2">
          <Award className="h-5 w-5 text-amber-400" />
          <h2 className="font-display text-xl font-bold text-white">Achievements</h2>
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {achievements.map((a) => (
            <div
              key={a.id}
              className={`rounded-xl border p-4 ${
                a.unlocked
                  ? 'border-amber-500/40 bg-amber-500/5'
                  : 'border-slate-800 bg-[#0B1120] opacity-65'
              }`}
            >
              <div className="flex items-center justify-between text-xs">
                <span className={a.unlocked ? 'font-semibold text-amber-400' : 'text-slate-500'}>
                  {a.unlocked ? 'Unlocked' : 'Locked'}
                </span>
                <span className="font-mono text-slate-400 tabular-nums">+{a.points} pts</span>
              </div>
              <h3 className="font-display mt-2 text-base font-semibold text-white">{a.title}</h3>
              <p className="mt-1 text-xs text-slate-400">{a.description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Favorites & Notifications */}
      <div className="grid gap-8 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-800 bg-[#0B1120] p-6">
          <div className="flex items-center gap-2">
            <Heart className="h-4 w-4 text-rose-400" />
            <h2 className="font-display text-lg font-semibold text-white">Favourite Games</h2>
          </div>
          {favorites.length === 0 ? (
            <p className="mt-4 text-sm text-slate-400">Heart any game on its play page to pin it here.</p>
          ) : (
            <div className="mt-4 divide-y divide-slate-800/70">
              {favorites.map((f) => (
                <div key={f.id} className="flex items-center justify-between py-3">
                  <div>
                    <div className="text-sm font-medium text-white">{f.title}</div>
                    <div className="text-xs text-slate-400">{f.categoryName}</div>
                  </div>
                  <Link
                    to={`/games/${f.slug}`}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
                  >
                    <Play className="h-3 w-3" />
                    Play
                  </Link>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-slate-800 bg-[#0B1120] p-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-indigo-400" />
              <h2 className="font-display text-lg font-semibold text-white">
                Notifications {unreadCount > 0 ? `(${unreadCount})` : ''}
              </h2>
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => void markNotificationsRead()}
                className="text-xs font-medium text-indigo-400 hover:text-indigo-300"
              >
                Mark all read
              </button>
            )}
          </div>
          {notifications.length === 0 ? (
            <p className="mt-4 text-sm text-slate-400">No notifications yet.</p>
          ) : (
            <div className="mt-4 space-y-2.5 max-h-64 overflow-y-auto">
              {notifications.map((n) => (
                <div
                  key={n.id}
                  className={`rounded-xl border p-3 ${
                    n.isRead ? 'border-slate-800 bg-[#070B14]' : 'border-indigo-500/40 bg-indigo-500/5'
                  }`}
                >
                  <div className="text-xs font-semibold text-white">{n.title}</div>
                  <div className="mt-0.5 text-xs text-slate-400">{n.message}</div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Recent Gaming History */}
      <section>
        <h2 className="font-display text-xl font-bold text-white">Recent Gaming History</h2>
        {recentScores.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-slate-800 bg-[#0B1120] p-8 text-center text-sm text-slate-400">
            No completed runs recorded yet. Launch any game to start building your history.
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto rounded-2xl border border-slate-800 bg-[#0B1120]">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-800 text-xs text-slate-400">
                <tr>
                  <th className="px-4 py-3 font-medium">Game</th>
                  <th className="px-4 py-3 font-medium">Category</th>
                  <th className="px-4 py-3 font-medium">Difficulty</th>
                  <th className="px-4 py-3 text-right font-medium">Duration</th>
                  <th className="px-4 py-3 text-right font-medium">Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {recentScores.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-900/50">
                    <td className="px-4 py-3 font-medium text-white">
                      <Link to={`/games/${s.gameSlug}`} className="hover:text-indigo-300">
                        {s.gameTitle}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-slate-400">{s.categoryName}</td>
                    <td className="px-4 py-3 capitalize text-slate-300">{s.difficulty}</td>
                    <td className="px-4 py-3 text-right font-mono text-slate-400 tabular-nums">
                      {s.durationSeconds}s
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-semibold text-amber-400 tabular-nums">
                      {s.score.toLocaleString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
