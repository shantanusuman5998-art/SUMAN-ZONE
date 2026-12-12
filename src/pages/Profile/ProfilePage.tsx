import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { LogOut, Save } from 'lucide-react';
import { authFetch } from '../../lib/firebase.ts';
import { useAuth } from '../../store/AuthContext.tsx';

export default function ProfilePage() {
  const navigate = useNavigate();
  const { profile, role, refreshProfile, logout } = useAuth();
  const [username, setUsername] = useState('');
  const [bio, setBio] = useState('');
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (profile) {
      setUsername(profile.username);
      setBio(profile.bio);
    }
  }, [profile]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatus(null);
    setError(null);
    try {
      const res = await authFetch('/api/profile', {
        method: 'PATCH',
        body: JSON.stringify({ username: username.trim(), bio: bio.trim() }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Failed to update profile.');
      } else {
        setStatus('Profile updated.');
        await refreshProfile();
      }
    } catch {
      setError('Network error saving profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  if (!profile) return null;

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 sm:px-6 space-y-6">
      <div className="flex items-center justify-between border-b border-slate-800 pb-6">
        <div className="flex items-center gap-4">
          <img
            src={profile.avatarUrl || '/src/assets/images/avatar_arcade_champion_1797058431421.jpg'}
            alt={profile.username}
            referrerPolicy="no-referrer"
            className="h-16 w-16 rounded-2xl border border-slate-700 object-cover"
          />
          <div>
            <h1 className="font-display text-2xl font-bold text-white">{profile.username}</h1>
            <p className="text-xs text-slate-400">
              {profile.email} · Role: <span className="capitalize text-slate-200">{role}</span>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void handleLogout()}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800"
        >
          <LogOut className="h-4 w-4" />
          Sign Out
        </button>
      </div>

      <form onSubmit={handleSave} className="rounded-2xl border border-slate-800 bg-[#0B1120] p-6 space-y-5">
        <h2 className="font-display text-lg font-semibold text-white">Profile Settings</h2>

        {error && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
            {error}
          </div>
        )}
        {status && (
          <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs text-emerald-200">
            {status}
          </div>
        )}

        <div>
          <label className="block text-xs font-medium text-slate-300">Username</label>
          <input
            type="text"
            required
            minLength={3}
            maxLength={24}
            pattern="^[a-zA-Z0-9_-]+$"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className="mt-1.5 h-11 w-full rounded-xl border border-slate-700 bg-[#070B14] px-3.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
          />
          <p className="mt-1 text-[11px] text-slate-500">Letters, numbers, underscores, and hyphens only.</p>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-300">Player Bio</label>
          <textarea
            rows={3}
            maxLength={240}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            placeholder="Share your favorite arcade genres or target records..."
            className="mt-1.5 w-full rounded-xl border border-slate-700 bg-[#070B14] p-3.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-indigo-500 disabled:opacity-50"
        >
          <Save className="h-4 w-4" />
          {saving ? 'Saving...' : 'Save Changes'}
        </button>
      </form>
    </div>
  );
}
