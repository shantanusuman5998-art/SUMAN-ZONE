import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../store/AuthContext.tsx';

function getErrorCode(err: unknown): string {
  if (typeof err === 'object' && err !== null && 'code' in err) {
    return String((err as { code?: unknown }).code);
  }
  return '';
}

function formatAuthError(err: unknown): string {
  const code = getErrorCode(err);
  const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';

  if (code === 'auth/unauthorized-domain') {
    return `Domain "${host}" is not authorized in your suman-zone Firebase project. Add "${host}" under Firebase Console → Authentication → Settings → Authorized domains.`;
  }
  if (code === 'auth/popup-closed-by-user') {
    return 'Google sign-in popup was closed before completing registration. Please try again.';
  }
  if (code === 'auth/operation-not-allowed') {
    return 'Email/Password sign-up is disabled in your suman-zone Firebase project. Enable Email/Password (or Google) under Firebase Console → Authentication → Sign-in method.';
  }
  if (code === 'auth/weak-password') {
    return 'Firebase requires passwords to be at least 6 characters long.';
  }
  if (err instanceof Error) return err.message;
  return 'Registration failed.';
}

export default function RegisterPage() {
  const navigate = useNavigate();
  const { isFullyAuthenticated, verifySiteGate, loginWithGoogle, loginWithEmail, registerAccount, firebaseUser } =
    useAuth();
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (isFullyAuthenticated) {
      navigate('/', { replace: true });
    }
  }, [isFullyAuthenticated, navigate]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedEmail = email.trim();
    if (!trimmedEmail.toLowerCase().includes('sumanzone')) {
      setError('Email ID must include "sumanzone" (for example: player@sumanzone.com).');
      return;
    }
    if (password.length < 4) {
      setError('Please enter your member access password.');
      return;
    }

    setBusy(true);
    setError(null);
    try {
      await verifySiteGate(trimmedEmail, password);
      if (!firebaseUser) {
        try {
          await registerAccount(trimmedEmail, password, username.trim());
        } catch (regErr) {
          const code = getErrorCode(regErr);
          if (code === 'auth/email-already-in-use') {
            await loginWithEmail(trimmedEmail, password);
          } else if (code === 'auth/operation-not-allowed') {
            await loginWithGoogle();
          } else {
            throw regErr;
          }
        }
      }
      navigate('/', { replace: true });
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <div className="rounded-2xl border border-slate-800 bg-[#0B1120] p-6 sm:p-8">
        <h1 className="font-display text-2xl font-bold text-white">Create Your Player Account</h1>
        <p className="mt-1.5 text-sm text-slate-400">
          Join SUMAN ZONE using an email ID containing sumanzone and the member access password.
        </p>

        {error && (
          <div className="mt-4 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-300">Username</label>
            <input
              type="text"
              required
              minLength={3}
              maxLength={24}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="suman_player"
              className="mt-1.5 h-11 w-full rounded-xl border border-slate-700 bg-[#070B14] px-3.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-300">
              Email ID <span className="text-slate-500">(must contain sumanzone)</span>
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="player@sumanzone.com"
              className="mt-1.5 h-11 w-full rounded-xl border border-slate-700 bg-[#070B14] px-3.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-300">Access Password</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter access password"
              className="mt-1.5 h-11 w-full rounded-xl border border-slate-700 bg-[#070B14] px-3.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={busy}
            className="h-11 w-full cursor-pointer rounded-xl bg-indigo-600 text-sm font-semibold text-white transition-colors hover:bg-indigo-500 disabled:opacity-50"
          >
            {busy ? 'Verifying...' : 'Verify Email & Create Account'}
          </button>
        </form>

        <p className="mt-5 text-center text-xs text-slate-400">
          Already registered?{' '}
          <Link to="/login" className="text-indigo-400 hover:text-indigo-300">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
