import React, { useCallback, useEffect, useState } from 'react';
import { ShieldAlert, ShieldCheck } from 'lucide-react';
import { authFetch } from '../../lib/firebase.ts';
import { useAuth } from '../../store/AuthContext.tsx';
import type { CategoryItem, GameItem } from '../../types/arcade.ts';

interface AdminOverview {
  metrics: {
    totalUsers: number;
    activeUsers: number;
    totalGames: number;
    flaggedScores: number;
  };
  recentActivity: Array<{
    id: number;
    score: number;
    durationSeconds: number;
    difficulty: string;
    isFlagged: boolean;
    flagReason: string;
    createdAt: string;
    username: string;
    gameTitle: string;
  }>;
  anomalies: Array<{
    id: number;
    score: number;
    durationSeconds: number;
    flagReason: string;
    createdAt: string;
    username: string;
    gameTitle: string;
  }>;
  reports: Array<{
    id: number;
    category: string;
    description: string;
    status: string;
    adminNote: string;
    createdAt: string;
    username: string;
    gameTitle: string | null;
  }>;
  categories: CategoryItem[];
  challenges: Array<{
    id: number;
    challengeDate: string;
    gameId: number;
    gameTitle: string;
    title: string;
    instructions: string;
    targetScore: number;
    rewardPoints: number;
    difficulty: string;
    isActive: boolean;
  }>;
}

export default function AdminPage() {
  const { role, adminBootstrapAvailable, claimBootstrapAdmin } = useAuth();
  const [tab, setTab] = useState<'games' | 'categories' | 'challenges' | 'anomalies' | 'reports' | 'activity'>('games');
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [games, setGames] = useState<GameItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Add Game Form
  const [newGame, setNewGame] = useState({
    slug: '',
    title: '',
    categoryId: 1,
    description: '',
    instructions: '',
    difficultyDefault: 'medium',
    maxValidScore: 50000,
    isFeatured: false,
  });

  // Add Category Form
  const [newCat, setNewCat] = useState({ slug: '', name: '', description: '' });

  // Add Challenge Form
  const [newChallenge, setNewChallenge] = useState({
    challengeDate: new Date().toISOString().slice(0, 10),
    gameId: 1,
    title: '',
    instructions: '',
    targetScore: 500,
    rewardPoints: 200,
    difficulty: 'medium',
  });

  const loadAdminData = useCallback(async () => {
    if (role !== 'admin') return;
    setLoading(true);
    try {
      const [ovRes, gRes] = await Promise.all([
        authFetch('/api/admin/overview'),
        authFetch('/api/games?includeInactive=true&sort=title'),
      ]);
      if (!ovRes.ok || !gRes.ok) throw new Error('Failed to load admin console.');
      const ov = await ovRes.json();
      const gd = await gRes.json();
      setOverview(ov);
      setGames(gd.games ?? []);
      if (ov.categories?.length > 0) {
        setNewGame((p) => ({ ...p, categoryId: ov.categories[0].id }));
      }
      if (gd.games?.length > 0) {
        setNewChallenge((p) => ({ ...p, gameId: gd.games[0].id }));
      }
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Admin load failed.');
    } finally {
      setLoading(false);
    }
  }, [role]);

  useEffect(() => {
    void loadAdminData();
  }, [loadAdminData]);

  if (role !== 'admin') {
    return (
      <div className="mx-auto max-w-xl px-4 py-16">
        <div className="rounded-2xl border border-slate-800 bg-[#0B1120] p-8 text-center">
          <ShieldAlert className="mx-auto h-10 w-10 text-amber-400" />
          <h1 className="font-display mt-3 text-2xl font-bold text-white">Administrator Access Required</h1>
          <p className="mt-2 text-sm text-slate-400">
            This portal is restricted to verified platform administrators.
          </p>

          {adminBootstrapAvailable && (
            <div className="mt-6 rounded-xl border border-indigo-500/30 bg-indigo-500/10 p-4 text-left">
              <p className="text-xs font-medium text-indigo-200">
                No administrator has been assigned yet. Claim initial administrator access for your signed-in account:
              </p>
              <button
                type="button"
                onClick={async () => {
                  const ok = await claimBootstrapAdmin();
                  if (!ok) setError('Admin role was already claimed.');
                }}
                className="mt-3 inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500"
              >
                <ShieldCheck className="h-4 w-4" />
                Claim Initial Admin Role
              </button>
            </div>
          )}
          {error && <p className="mt-3 text-xs text-rose-300">{error}</p>}
        </div>
      </div>
    );
  }

  const toggleGameActive = async (g: GameItem) => {
    await authFetch(`/api/admin/games/${g.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isActive: !g.isActive }),
    });
    setNotice(`Updated ${g.title} availability.`);
    await loadAdminData();
  };

  const toggleGameFeatured = async (g: GameItem) => {
    await authFetch(`/api/admin/games/${g.id}`, {
      method: 'PATCH',
      body: JSON.stringify({ isFeatured: !g.isFeatured }),
    });
    setNotice(`Updated featured status for ${g.title}.`);
    await loadAdminData();
  };

  const handleCreateGame = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await authFetch('/api/admin/games', {
      method: 'POST',
      body: JSON.stringify(newGame),
    });
    const d = await res.json();
    if (!res.ok) {
      setError(d.error || 'Could not create game.');
    } else {
      setNotice(`Added game "${d.game.title}".`);
      setNewGame((p) => ({ ...p, slug: '', title: '', description: '', instructions: '' }));
      await loadAdminData();
    }
  };

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await authFetch('/api/admin/categories', {
      method: 'POST',
      body: JSON.stringify(newCat),
    });
    if (res.ok) {
      setNotice('Category added.');
      setNewCat({ slug: '', name: '', description: '' });
      await loadAdminData();
    } else {
      const d = await res.json();
      setError(d.error || 'Failed to add category.');
    }
  };

  const handleCreateChallenge = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await authFetch('/api/admin/challenges', {
      method: 'POST',
      body: JSON.stringify(newChallenge),
    });
    if (res.ok) {
      setNotice('Daily challenge saved.');
      setNewChallenge((p) => ({ ...p, title: '', instructions: '' }));
      await loadAdminData();
    } else {
      const d = await res.json();
      setError(d.error || 'Failed to save challenge.');
    }
  };

  const resolveAnomaly = async (id: number, action: 'dismiss_flag' | 'remove_score') => {
    await authFetch(`/api/admin/anomalies/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ action }),
    });
    setNotice('Anomaly processed.');
    await loadAdminData();
  };

  const updateReportStatus = async (id: number, status: string) => {
    await authFetch(`/api/admin/reports/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
    setNotice('Report status updated.');
    await loadAdminData();
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 space-y-8">
      <div className="border-b border-slate-800 pb-6">
        <h1 className="font-display text-3xl font-bold text-white">Admin Console</h1>
        <p className="mt-1 text-sm text-slate-400">
          Manage games, categories, daily challenges, anomaly reviews, and user reports.
        </p>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
          {error}
        </div>
      )}
      {notice && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs text-emerald-200">
          {notice}
        </div>
      )}

      {overview && (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-5">
            <div className="text-xs text-slate-400">Total Users</div>
            <div className="font-mono mt-1 text-2xl font-bold text-white tabular-nums">
              {overview.metrics.totalUsers}
            </div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-5">
            <div className="text-xs text-slate-400">Active Users (7d)</div>
            <div className="font-mono mt-1 text-2xl font-bold text-emerald-400 tabular-nums">
              {overview.metrics.activeUsers}
            </div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-5">
            <div className="text-xs text-slate-400">Total Games</div>
            <div className="font-mono mt-1 text-2xl font-bold text-white tabular-nums">
              {overview.metrics.totalGames}
            </div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#0B1120] p-5">
            <div className="text-xs text-slate-400">Flagged Anomalies</div>
            <div className="font-mono mt-1 text-2xl font-bold text-amber-400 tabular-nums">
              {overview.metrics.flaggedScores}
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        {([
          { id: 'games', label: 'Games' },
          { id: 'categories', label: 'Categories' },
          { id: 'challenges', label: 'Daily Challenges' },
          { id: 'anomalies', label: 'Anomalies' },
          { id: 'reports', label: 'Reports' },
          { id: 'activity', label: 'Activity Log' },
        ] as const).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-lg px-4 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
              tab === t.id
                ? 'bg-indigo-600 text-white'
                : 'border border-slate-800 bg-[#0B1120] text-slate-300 hover:text-white'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {loading && !overview ? (
        <div className="h-64 animate-pulse rounded-2xl border border-slate-800 bg-[#0B1120]" />
      ) : (
        <>
          {tab === 'games' && (
            <div className="grid gap-8 lg:grid-cols-12">
              <div className="lg:col-span-8 overflow-x-auto rounded-2xl border border-slate-800 bg-[#0B1120]">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-800 text-xs text-slate-400">
                    <tr>
                      <th className="px-4 py-3 font-medium">Game</th>
                      <th className="px-4 py-3 font-medium">Category</th>
                      <th className="px-4 py-3 text-right font-medium">Plays</th>
                      <th className="px-4 py-3 text-right font-medium">Controls</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {games.map((g) => (
                      <tr key={g.id}>
                        <td className="px-4 py-3 font-medium text-white">{g.title}</td>
                        <td className="px-4 py-3 text-slate-400">{g.categoryName}</td>
                        <td className="px-4 py-3 text-right font-mono text-slate-300 tabular-nums">
                          {g.playCount}
                        </td>
                        <td className="px-4 py-3 text-right space-x-2">
                          <button
                            type="button"
                            onClick={() => void toggleGameFeatured(g)}
                            className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                              g.isFeatured
                                ? 'bg-amber-500/20 text-amber-300'
                                : 'bg-slate-800 text-slate-400'
                            }`}
                          >
                            {g.isFeatured ? 'Featured' : 'Standard'}
                          </button>
                          <button
                            type="button"
                            onClick={() => void toggleGameActive(g)}
                            className={`rounded-md px-2.5 py-1 text-xs font-medium ${
                              g.isActive
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : 'bg-rose-500/20 text-rose-300'
                            }`}
                          >
                            {g.isActive ? 'Enabled' : 'Disabled'}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <form onSubmit={handleCreateGame} className="lg:col-span-4 rounded-2xl border border-slate-800 bg-[#0B1120] p-5 space-y-3">
                <h2 className="font-display text-lg font-semibold text-white">Add Game Entry</h2>
                <input
                  type="text"
                  required
                  placeholder="Slug (e.g. asteroid-dash)"
                  value={newGame.slug}
                  onChange={(e) => setNewGame({ ...newGame, slug: e.target.value })}
                  className="h-10 w-full rounded-lg border border-slate-700 bg-[#070B14] px-3 text-sm text-white"
                />
                <input
                  type="text"
                  required
                  placeholder="Title"
                  value={newGame.title}
                  onChange={(e) => setNewGame({ ...newGame, title: e.target.value })}
                  className="h-10 w-full rounded-lg border border-slate-700 bg-[#070B14] px-3 text-sm text-white"
                />
                <select
                  value={newGame.categoryId}
                  onChange={(e) => setNewGame({ ...newGame, categoryId: Number(e.target.value) })}
                  className="h-10 w-full rounded-lg border border-slate-700 bg-[#070B14] px-3 text-sm text-white"
                >
                  {overview?.categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
                <textarea
                  required
                  rows={2}
                  placeholder="Short description"
                  value={newGame.description}
                  onChange={(e) => setNewGame({ ...newGame, description: e.target.value })}
                  className="w-full rounded-lg border border-slate-700 bg-[#070B14] p-3 text-sm text-white"
                />
                <textarea
                  required
                  rows={2}
                  placeholder="Instructions"
                  value={newGame.instructions}
                  onChange={(e) => setNewGame({ ...newGame, instructions: e.target.value })}
                  className="w-full rounded-lg border border-slate-700 bg-[#070B14] p-3 text-sm text-white"
                />
                <button
                  type="submit"
                  className="w-full rounded-lg bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500"
                >
                  Create Game
                </button>
              </form>
            </div>
          )}

          {tab === 'categories' && overview && (
            <div className="grid gap-8 lg:grid-cols-12">
              <div className="lg:col-span-7 divide-y divide-slate-800 rounded-2xl border border-slate-800 bg-[#0B1120]">
                {overview.categories.map((c) => (
                  <div key={c.id} className="p-4">
                    <div className="font-medium text-white">
                      {c.name} <span className="font-mono text-xs text-slate-500">({c.slug})</span>
                    </div>
                    <div className="mt-1 text-xs text-slate-400">{c.description}</div>
                  </div>
                ))}
              </div>
              <form onSubmit={handleCreateCategory} className="lg:col-span-5 rounded-2xl border border-slate-800 bg-[#0B1120] p-5 space-y-3">
                <h2 className="font-display text-lg font-semibold text-white">Add Category</h2>
                <input
                  type="text"
                  required
                  placeholder="Slug (e.g. racing)"
                  value={newCat.slug}
                  onChange={(e) => setNewCat({ ...newCat, slug: e.target.value })}
                  className="h-10 w-full rounded-lg border border-slate-700 bg-[#070B14] px-3 text-sm text-white"
                />
                <input
                  type="text"
                  required
                  placeholder="Name (e.g. Racing)"
                  value={newCat.name}
                  onChange={(e) => setNewCat({ ...newCat, name: e.target.value })}
                  className="h-10 w-full rounded-lg border border-slate-700 bg-[#070B14] px-3 text-sm text-white"
                />
                <input
                  type="text"
                  placeholder="Description"
                  value={newCat.description}
                  onChange={(e) => setNewCat({ ...newCat, description: e.target.value })}
                  className="h-10 w-full rounded-lg border border-slate-700 bg-[#070B14] px-3 text-sm text-white"
                />
                <button
                  type="submit"
                  className="w-full rounded-lg bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500"
                >
                  Save Category
                </button>
              </form>
            </div>
          )}

          {tab === 'challenges' && overview && (
            <div className="grid gap-8 lg:grid-cols-12">
              <div className="lg:col-span-7 divide-y divide-slate-800 rounded-2xl border border-slate-800 bg-[#0B1120]">
                {overview.challenges.map((ch) => (
                  <div key={ch.id} className="p-4 flex items-center justify-between gap-4">
                    <div>
                      <div className="text-xs text-slate-400">
                        {ch.challengeDate} · {ch.gameTitle}
                      </div>
                      <div className="font-medium text-white">{ch.title}</div>
                      <div className="text-xs text-slate-400">
                        Target {ch.targetScore} · Reward +{ch.rewardPoints}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
              <form onSubmit={handleCreateChallenge} className="lg:col-span-5 rounded-2xl border border-slate-800 bg-[#0B1120] p-5 space-y-3">
                <h2 className="font-display text-lg font-semibold text-white">Schedule Daily Challenge</h2>
                <input
                  type="date"
                  required
                  value={newChallenge.challengeDate}
                  onChange={(e) => setNewChallenge({ ...newChallenge, challengeDate: e.target.value })}
                  className="h-10 w-full rounded-lg border border-slate-700 bg-[#070B14] px-3 text-sm text-white"
                />
                <select
                  value={newChallenge.gameId}
                  onChange={(e) => setNewChallenge({ ...newChallenge, gameId: Number(e.target.value) })}
                  className="h-10 w-full rounded-lg border border-slate-700 bg-[#070B14] px-3 text-sm text-white"
                >
                  {games.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.title}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  required
                  placeholder="Challenge Title"
                  value={newChallenge.title}
                  onChange={(e) => setNewChallenge({ ...newChallenge, title: e.target.value })}
                  className="h-10 w-full rounded-lg border border-slate-700 bg-[#070B14] px-3 text-sm text-white"
                />
                <textarea
                  required
                  rows={2}
                  placeholder="Instructions"
                  value={newChallenge.instructions}
                  onChange={(e) => setNewChallenge({ ...newChallenge, instructions: e.target.value })}
                  className="w-full rounded-lg border border-slate-700 bg-[#070B14] p-3 text-sm text-white"
                />
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="number"
                    min={50}
                    value={newChallenge.targetScore}
                    onChange={(e) => setNewChallenge({ ...newChallenge, targetScore: Number(e.target.value) })}
                    className="h-10 rounded-lg border border-slate-700 bg-[#070B14] px-3 text-sm text-white"
                  />
                  <input
                    type="number"
                    min={25}
                    value={newChallenge.rewardPoints}
                    onChange={(e) => setNewChallenge({ ...newChallenge, rewardPoints: Number(e.target.value) })}
                    className="h-10 rounded-lg border border-slate-700 bg-[#070B14] px-3 text-sm text-white"
                  />
                </div>
                <button
                  type="submit"
                  className="w-full rounded-lg bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500"
                >
                  Publish Challenge
                </button>
              </form>
            </div>
          )}

          {tab === 'anomalies' && overview && (
            <div className="rounded-2xl border border-slate-800 bg-[#0B1120] overflow-hidden">
              {overview.anomalies.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-400">No flagged score anomalies detected.</div>
              ) : (
                <div className="divide-y divide-slate-800">
                  {overview.anomalies.map((a) => (
                    <div key={a.id} className="flex flex-wrap items-center justify-between gap-4 p-4">
                      <div>
                        <div className="font-medium text-white">
                          {a.username} · {a.gameTitle} ·{' '}
                          <span className="font-mono text-amber-400">{a.score.toLocaleString()}</span> ({a.durationSeconds}s)
                        </div>
                        <div className="text-xs text-rose-300">{a.flagReason}</div>
                      </div>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => void resolveAnomaly(a.id, 'dismiss_flag')}
                          className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-200 hover:bg-slate-800"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => void resolveAnomaly(a.id, 'remove_score')}
                          className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-rose-500"
                        >
                          Remove
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'reports' && overview && (
            <div className="rounded-2xl border border-slate-800 bg-[#0B1120] overflow-hidden">
              {overview.reports.length === 0 ? (
                <div className="p-8 text-center text-sm text-slate-400">No issue reports filed yet.</div>
              ) : (
                <div className="divide-y divide-slate-800">
                  {overview.reports.map((r) => (
                    <div key={r.id} className="flex flex-wrap items-center justify-between gap-4 p-4">
                      <div className="max-w-2xl">
                        <div className="text-xs text-slate-400">
                          {r.username} · {r.gameTitle ?? 'Platform'} · {r.category}
                        </div>
                        <p className="mt-1 text-sm text-white">{r.description}</p>
                      </div>
                      <select
                        value={r.status}
                        onChange={(e) => void updateReportStatus(r.id, e.target.value)}
                        className="h-9 rounded-lg border border-slate-700 bg-[#070B14] px-3 text-xs text-white"
                      >
                        <option value="open">Open</option>
                        <option value="investigating">Investigating</option>
                        <option value="resolved">Resolved</option>
                        <option value="dismissed">Dismissed</option>
                      </select>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'activity' && overview && (
            <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-[#0B1120]">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-800 text-xs text-slate-400">
                  <tr>
                    <th className="px-4 py-3 font-medium">Player</th>
                    <th className="px-4 py-3 font-medium">Game</th>
                    <th className="px-4 py-3 font-medium">Difficulty</th>
                    <th className="px-4 py-3 text-right font-medium">Duration</th>
                    <th className="px-4 py-3 text-right font-medium">Score</th>
                    <th className="px-4 py-3 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {overview.recentActivity.map((act) => (
                    <tr key={act.id}>
                      <td className="px-4 py-3 font-medium text-white">{act.username}</td>
                      <td className="px-4 py-3 text-slate-300">{act.gameTitle}</td>
                      <td className="px-4 py-3 capitalize text-slate-400">{act.difficulty}</td>
                      <td className="px-4 py-3 text-right font-mono text-slate-400 tabular-nums">
                        {act.durationSeconds}s
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-amber-400 tabular-nums">
                        {act.score.toLocaleString()}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {act.isFlagged ? (
                          <span className="text-rose-400">Flagged</span>
                        ) : (
                          <span className="text-emerald-400">Verified</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}
