import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Lock, RefreshCw, ShieldCheck } from 'lucide-react';
import { useAuth } from '../../store/AuthContext.tsx';

function formatAuthError(err: unknown): string {
  const code = typeof err === 'object' && err !== null && 'code' in err ? String((err as { code?: unknown }).code) : '';
  const host = typeof window !== 'undefined' ? window.location.hostname : 'this domain';

  if (code === 'auth/unauthorized-domain') {
    return `Domain "${host}" is not authorized in Firebase Authentication. Add "${host}" in Firebase Console → Authentication → Settings → Authorized domains.`;
  }
  if (code === 'auth/popup-closed-by-user') {
    return 'Google sign-in popup was closed before completing sign-in. Please try again.';
  }
  if (code === 'auth/popup-blocked') {
    return 'Sign-in popup was blocked by your browser. Please allow popups for this site and try again.';
  }
  if (code === 'auth/operation-not-allowed') {
    return 'Email/Password sign-in is not enabled in Firebase Authentication. Complete sign-in via the Google popup.';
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
      setNotice('Access password saved. You can now sign in with a sumanzone email ID.');
      setSetupPassword('');
      setSetupConfirm('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to initialize access password.');
    } finally {
      setBusy(false);
    }
  };

  const handleGateLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    const trimmedEmail = email.trim();
    if (!trimmedEmail.toLowerCase().includes('sumanzone')) {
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

      // 1. Verify sumanzone email + shared access password on server
      await verifySiteGate(trimmedEmail, password);

      // 2. Ensure Firebase Authentication session is active
      if (!firebaseUser) {
        try {
          await loginWithGoogle();
        } catch (googleErr) {
          const code =
            typeof googleErr === 'object' && googleErr !== null && 'code' in googleErr
              ? String((googleErr as { code?: unknown }).code)
              : '';
          if (code === 'auth/unauthorized-domain') {
            throw googleErr;
          }
          try {
            await loginWithEmail(trimmedEmail, password);
          } catch {
            throw googleErr;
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
              ? 'Login is required to enter SUMAN ZONE and play games. Use an email ID containing sumanzone.'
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
          <form onSubmit={handleGateLogin} className="mt-6 space-y-4">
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
              disabled={busy || gateStatusLoading}
              className="h-11 w-full rounded-xl bg-indigo-600 text-sm font-semibold text-white transition-colors hover:bg-indigo-500 disabled:opacity-50"
            >
              {busy
                ? 'Verifying...'
                : gateStatusLoading
                  ? 'Checking portal...'
                  : mode === 'reset'
                    ? 'Send Reset Link'
                    : firebaseUser
                      ? 'Enter SUMAN ZONE'
                      : 'Sign In to SUMAN ZONE'}
            </button>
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
