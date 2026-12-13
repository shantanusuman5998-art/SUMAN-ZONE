import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Lock, RefreshCw, ShieldCheck } from 'lucide-react';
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
    return 'Sign-in popup was closed before completing authentication. Please try again.';
  }
  if (code === 'auth/popup-blocked') {
    return 'Sign-in popup was blocked by your browser. Please allow popups and try again.';
  }
  if (code === 'auth/operation-not-allowed') {
    return 'Email/Password sign-in is disabled in your suman-zone Firebase project. Enable Email/Password (or Google) under Firebase Console → Authentication → Sign-in method.';
  }
  if (code === 'auth/weak-password') {
    return 'Firebase requires passwords to be at least 6 characters long.';
  }
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password') {
    return 'Email password did not match your Firebase account. Try resetting your password or signing in with Google.';
  }
  if (err instanceof Error) return err.message;
  return 'Authentication failed.';
}

export default function LoginPage() {
  const navigate = useNavigate();
  const {
    firebaseUser,
    isFullyAuthenticated,
    gateConfigured,
    gateStatusLoading,
    gateStatusError,
    checkGateStatus,
    setupSiteGate,
    verifySiteGate,
    loginWithGoogle,
    loginWithEmail,
    registerAccount,
    sendResetEmail,
  } = useAuth();

  const [mode, setMode] = useState<'login' | 'reset'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [setupPassword, setSetupPassword] = useState('');
  const [setupConfirm, setSetupConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (isFullyAuthenticated) {
      navigate('/', { replace: true });
    }
  }, [isFullyAuthenticated, navigate]);

  const handleFirstRunSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (setupPassword.length < 4) {
      setError('Access password must be at least 4 characters.');
      return;
    }
    if (setupPassword !== setupConfirm) {
      setError('Passwords do not match.');
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await setupSiteGate(setupPassword);
      setNotice('Access password saved. You can now verify your sumanzone email ID and enter.');
      setSetupPassword('');
      setSetupConfirm('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to initialize access password.');
    } finally {
      setBusy(false);
    }
  };

  const ensureFirebaseSession = async (trimmedEmail: string, accessPass: string, preferGoogle: boolean) => {
    if (firebaseUser) return;

    if (preferGoogle) {
      await loginWithGoogle();
      return;
    }

    // Try Firebase Email/Password sign-in first; auto-create if new member; fall back to Google if disabled
    try {
      await loginWithEmail(trimmedEmail, accessPass);
    } catch (signInErr) {
      const code = getErrorCode(signInErr);
      if (code === 'auth/user-not-found' || code === 'auth/invalid-credential') {
        try {
          const defaultUsername = trimmedEmail
            .split('@')[0]
            .replace(/[^a-zA-Z0-9_-]/g, '_')
            .slice(0, 20);
          await registerAccount(trimmedEmail, accessPass, defaultUsername || 'suman_player');
          return;
        } catch (regErr) {
          const regCode = getErrorCode(regErr);
          if (regCode === 'auth/operation-not-allowed') {
            await loginWithGoogle();
            return;
          }
          if (regCode === 'auth/email-already-in-use') {
            await loginWithGoogle();
            return;
          }
          throw regErr;
        }
      }

      if (code === 'auth/operation-not-allowed') {
        await loginWithGoogle();
        return;
      }

      throw signInErr;
    }
  };

  const handleGateLogin = async (e: React.SyntheticEvent, preferGoogle = false) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.toLowerCase().includes('sumanzone')) {
      setError('Email ID must include "sumanzone" (for example: player@sumanzone.com).');
      return;
    }

    setBusy(true);
    try {
      if (mode === 'reset') {
        await sendResetEmail(trimmedEmail);
        setNotice('Password reset instructions sent to your email.');
        setBusy(false);
        return;
      }

      if (!password) {
        setError('Please enter your access password.');
        setBusy(false);
        return;
      }

      // 1. Verify sumanzone email + shared access password on server
      await verifySiteGate(trimmedEmail, password);

      // 2. Establish Firebase Authentication session
      await ensureFirebaseSession(trimmedEmail, password, preferGoogle);

      navigate('/', { replace: true });
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setBusy(false);
    }
  };

  const showSetupForm = !gateStatusError && gateConfigured === false;

  return (
    <div className="mx-auto max-w-md px-4 py-14">
      <div className="rounded-2xl border border-slate-800 bg-[#0B1120] p-6 sm:p-8">
        <div className="flex items-center gap-2.5 text-indigo-400">
          <Lock className="h-5 w-5" />
          <span className="text-xs font-semibold uppercase tracking-wider">Members-Only Portal</span>
        </div>

        <h1 className="font-display mt-2 text-2xl font-bold text-white">
          {showSetupForm
            ? 'Configure Access Password'
            : mode === 'login'
              ? 'Sign In to SUMAN ZONE'
              : 'Reset Password'}
        </h1>
        <p className="mt-1.5 text-sm text-slate-400">
          {showSetupForm
            ? 'Set the shared member access password once to lock the arcade portal.'
            : mode === 'login'
              ? 'Enter your email ID containing sumanzone and access password to verify and enter SUMAN ZONE.'
              : 'Enter your account email to receive a password reset link.'}
        </p>

        {gateStatusError && (
          <div className="mt-4 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-200">
            <p>{gateStatusError}</p>
            <button
              type="button"
              onClick={() => void checkGateStatus()}
              disabled={gateStatusLoading}
              className="mt-2 inline-flex items-center gap-1.5 font-semibold text-amber-300 underline hover:text-white"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${gateStatusLoading ? 'animate-spin' : ''}`} />
              Retry connection
            </button>
          </div>
        )}

        {error && (
          <div className="mt-4 rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
            {error}
          </div>
        )}
        {notice && (
          <div className="mt-4 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs text-emerald-200">
            {notice}
          </div>
        )}

        {showSetupForm ? (
          <form onSubmit={handleFirstRunSetup} className="mt-6 space-y-4">
            <div>
              <label className="block text-xs font-medium text-slate-300">Access Password</label>
              <input
                type="password"
                required
                minLength={4}
                value={setupPassword}
                onChange={(e) => setSetupPassword(e.target.value)}
                placeholder="Choose member access password"
                className="mt-1.5 h-11 w-full rounded-xl border border-slate-700 bg-[#070B14] px-3.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300">Confirm Access Password</label>
              <input
                type="password"
                required
                minLength={4}
                value={setupConfirm}
                onChange={(e) => setSetupConfirm(e.target.value)}
                placeholder="Re-enter access password"
                className="mt-1.5 h-11 w-full rounded-xl border border-slate-700 bg-[#070B14] px-3.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 text-sm font-semibold text-white transition-colors hover:bg-indigo-500 disabled:opacity-50"
            >
              <ShieldCheck className="h-4 w-4" />
              Save Access Password
            </button>
          </form>
        ) : (
          <form onSubmit={(e) => void handleGateLogin(e, false)} className="mt-6 space-y-4">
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

            {mode === 'login' && (
              <div>
                <label className="block text-xs font-medium text-slate-300">Password</label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Enter access password"
                  className="mt-1.5 h-11 w-full rounded-xl border border-slate-700 bg-[#070B14] px-3.5 text-sm text-white focus:border-indigo-500 focus:outline-none"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={busy}
              className="h-11 w-full cursor-pointer rounded-xl bg-indigo-600 text-sm font-semibold text-white transition-colors hover:bg-indigo-500 disabled:opacity-50"
            >
              {busy
                ? 'Verifying...'
                : mode === 'reset'
                  ? 'Send Reset Link'
                  : firebaseUser
                    ? 'Verify Email & Enter SUMAN ZONE'
                    : 'Verify Email & Sign In'}
            </button>

            {mode === 'login' && !firebaseUser && (
              <button
                type="button"
                disabled={busy}
                onClick={(e) => void handleGateLogin(e, true)}
                className="h-10 w-full cursor-pointer rounded-xl border border-slate-700 bg-[#070B14] text-xs font-semibold text-slate-200 transition-colors hover:border-indigo-500/60 hover:text-white disabled:opacity-50"
              >
                Verify Email & Continue with Google
              </button>
            )}
          </form>
        )}

        <div className="mt-5 flex items-center justify-between text-xs text-slate-400">
          <button
            type="button"
            onClick={() => {
              setMode(mode === 'login' ? 'reset' : 'login');
              setError(null);
              setNotice(null);
            }}
            className="hover:text-white"
          >
            {mode === 'login' ? 'Forgot password?' : 'Back to sign in'}
          </button>
          <Link to="/register" className="text-indigo-400 hover:text-indigo-300">
            Create account
          </Link>
        </div>
      </div>
    </div>
  );
}
