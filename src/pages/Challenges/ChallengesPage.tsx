import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Calendar, CheckCircle2, Play, Trophy } from 'lucide-react';
import { authFetch } from '../../lib/firebase.ts';
import { useAuth } from '../../store/AuthContext.tsx';
import type { DailyChallengeItem } from '../../types/arcade.ts';

interface ChallengeHistoryItem {
  id: number;
  title: string;
  challengeDate: string;
  gameTitle: string;
  scoreAchieved: number;
  targetScore: number;
  rewardPoints: number;
  completed: boolean;
  submittedAt: string;
}

export default function ChallengesPage() {
  const { firebaseUser } = useAuth();
  const [dateStr, setDateStr] = useState('');
  const [challenges, setChallenges] = useState<DailyChallengeItem[]>([]);
  const [history, setHistory] = useState<ChallengeHistoryItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const res = await authFetch('/api/challenges/today');
        if (!res.ok) return;
        const data = await res.json();
        if (!active) return;
        setDateStr(data.date ?? '');
        setChallenges(data.challenges ?? []);
        setHistory(data.history ?? []);
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [firebaseUser]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 space-y-12">
      <div className="border-b border-slate-800 pb-6">
        <div className="flex items-center gap-2 text-xs text-amber-400">
          <Calendar className="h-4 w-4" />
          <span>Daily Rotation · {dateStr || 'Today'}</span>
        </div>
        <h1 className="font-display mt-2 text-3xl font-bold text-white sm:text-4xl">Daily Challenges</h1>
        <p className="mt-2 text-sm text-slate-400">
          Beat the verified target score on today’s featured arcade challenges to earn bonus reward points.
        </p>
      </div>

      {loading ? (
        <div className="grid gap-6 md:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-56 animate-pulse rounded-2xl border border-slate-800 bg-[#0B1120]" />
          ))}
        </div>
      ) : (
        <div className="grid gap-6 md:grid-cols-3">
          {challenges.map((c) => (
            <div
              key={c.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-[#0B1120] p-6"
            >
              <div>
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>{c.categoryName}</span>
                  <span className="font-mono text-amber-400">+{c.rewardPoints} pts</span>
                </div>
                <h2 className="font-display mt-2 text-xl font-bold text-white">{c.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-slate-400">{c.instructions}</p>

                <div className="mt-5 grid grid-cols-2 gap-3 rounded-xl border border-slate-800 bg-[#070B14] p-3">
                  <div>
                    <div className="text-[11px] text-slate-400">Target Score</div>
                    <div className="font-mono text-base font-bold text-white tabular-nums">
                      {c.targetScore.toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-400">Status</div>
                    <div className="mt-0.5 text-xs font-semibold">
                      {c.userCompleted ? (
                        <span className="inline-flex items-center gap-1 text-emerald-400">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Completed
                        </span>
                      ) : (
                        <span className="text-slate-300">Open</span>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              <Link
                to={`/games/${c.gameSlug}`}
                className="mt-5 inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500"
              >
                <Play className="h-4 w-4" />
                {c.userCompleted ? 'Play Again' : 'Start Challenge'}
              </Link>
            </div>
          ))}
        </div>
      )}

      <section>
        <h2 className="font-display text-2xl font-bold text-white">Your Challenge History</h2>
        {history.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-slate-800 bg-[#0B1120] p-8 text-center text-sm text-slate-400">
            <Trophy className="mx-auto h-7 w-7 text-slate-600" />
            <p className="mt-2">You haven’t completed a daily challenge yet. Beat any target above!</p>
          </div>
        ) : (
          <div className="mt-4 overflow-x-auto rounded-2xl border border-slate-800 bg-[#0B1120]">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-800 text-xs text-slate-400">
                <tr>
                  <th className="px-4 py-3 font-medium">Date</th>
                  <th className="px-4 py-3 font-medium">Challenge</th>
                  <th className="px-4 py-3 font-medium">Game</th>
                  <th className="px-4 py-3 text-right font-medium">Score</th>
                  <th className="px-4 py-3 text-right font-medium">Reward</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {history.map((h) => (
                  <tr key={`${h.id}-${h.challengeDate}`}>
                    <td className="px-4 py-3 font-mono text-xs text-slate-400">{h.challengeDate}</td>
                    <td className="px-4 py-3 font-medium text-white">{h.title}</td>
                    <td className="px-4 py-3 text-slate-300">{h.gameTitle}</td>
                    <td className="px-4 py-3 text-right font-mono text-slate-200 tabular-nums">
                      {h.scoreAchieved.toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-amber-400 tabular-nums">
                      +{h.rewardPoints}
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
