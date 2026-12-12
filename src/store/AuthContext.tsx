import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  auth,
  authFetch,
  logOut,
  registerWithEmail,
  resetPasswordEmail,
  setInMemoryGateToken,
  signInWithEmail,
  signInWithGoogle,
} from '../lib/firebase.ts';
import type { ProfileData } from '../types/arcade.ts';

interface AuthContextValue {
  firebaseUser: User | null;
  profile: ProfileData | null;
  role: 'player' | 'admin';
  adminBootstrapAvailable: boolean;
  gateToken: string | null;
  gateEmail: string | null;
  gateConfigured: boolean | null;
  gateStatusLoading: boolean;
  gateStatusError: string | null;
  isFullyAuthenticated: boolean;
  loading: boolean;
  syncError: string | null;
  checkGateStatus: () => Promise<boolean>;
  setupSiteGate: (password: string) => Promise<void>;
  verifySiteGate: (email: string, password: string) => Promise<string>;
  loginWithGoogle: () => Promise<void>;
  loginWithEmail: (email: string, password: string) => Promise<void>;
  registerAccount: (email: string, password: string, username: string) => Promise<void>;
  sendResetEmail: (email: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
  claimBootstrapAdmin: () => Promise<boolean>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<ProfileData | null>(null);
  const [role, setRole] = useState<'player' | 'admin'>('player');
  const [adminBootstrapAvailable, setAdminBootstrapAvailable] = useState(false);
  const [gateToken, setGateToken] = useState<string | null>(null);
  const [gateEmail, setGateEmail] = useState<string | null>(null);
  const [gateConfigured, setGateConfigured] = useState<boolean | null>(null);
  const [gateStatusLoading, setGateStatusLoading] = useState(true);
  const [gateStatusError, setGateStatusError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [syncError, setSyncError] = useState<string | null>(null);

  const checkGateStatus = useCallback(async () => {
    setGateStatusLoading(true);
    try {
      const res = await fetch('/api/gate/status');
      const contentType = res.headers.get('content-type') ?? '';
      if (!contentType.includes('application/json')) {
        setGateStatusError(
          'Backend API (/api) is unreachable on this deployment. Check Vercel serverless configuration and database environment variables.',
        );
        return false;
      }
      const d = await res.json();
      if (!res.ok || d.error) {
        setGateStatusError(d.error || 'Failed to verify portal configuration.');
        setGateConfigured(Boolean(d.configured));
        return false;
      }
      const configured = Boolean(d.configured);
      setGateConfigured(configured);
      setGateStatusError(null);
      return configured;
    } catch {
      setGateStatusError('Unable to reach the SUMAN ZONE server. Please check your connection and retry.');
      return false;
    } finally {
      setGateStatusLoading(false);
    }
  }, []);

  const syncWithBackend = useCallback(async (user: User | null) => {
    if (!user) {
      setProfile(null);
      setRole('player');
      setAdminBootstrapAvailable(false);
      setSyncError(null);
      return;
    }

    try {
      const res = await authFetch('/api/auth/sync', { method: 'POST' });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Failed to sync account.');
      }
      const data = await res.json();
      setProfile(data.profile);
      setRole(data.role === 'admin' ? 'admin' : 'player');
      setAdminBootstrapAvailable(Boolean(data.adminBootstrapAvailable));
      setSyncError(null);
    } catch (err) {
      console.error('Sync error:', err);
      setSyncError(err instanceof Error ? err.message : 'Account sync failed.');
    }
  }, []);

  useEffect(() => {
    void checkGateStatus();

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      if (!user) {
        setInMemoryGateToken(null);
        setGateToken(null);
        setGateEmail(null);
      }
      await syncWithBackend(user);
      setLoading(false);
    });
    return () => {
      unsubscribe();
    };
  }, [checkGateStatus, syncWithBackend]);

  const setupSiteGate = async (password: string) => {
    const res = await fetch('/api/gate/setup', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || 'Could not initialize access password.');
    }
    setGateConfigured(true);
    setGateStatusError(null);
  };

  const verifySiteGate = async (email: string, password: string): Promise<string> => {
    const res = await fetch('/api/gate/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const contentType = res.headers.get('content-type') ?? '';
    if (!contentType.includes('application/json')) {
      throw new Error('Backend API (/api/gate/verify) is unavailable on this deployment.');
    }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || 'Invalid credentials.');
    }
    setInMemoryGateToken(data.gateToken);
    setGateToken(data.gateToken);
    setGateEmail(data.gateEmail);
    return data.gateToken;
  };

  const loginWithGoogle = async () => {
    await signInWithGoogle();
  };

  const loginWithEmail = async (email: string, password: string) => {
    await signInWithEmail(email, password);
  };

  const registerAccount = async (email: string, password: string, username: string) => {
    await registerWithEmail(email, password, username);
  };

  const sendResetEmail = async (email: string) => {
    await resetPasswordEmail(email);
  };

  const logout = async () => {
    await logOut();
    setGateToken(null);
    setGateEmail(null);
    setProfile(null);
    setRole('player');
  };

  const refreshProfile = async () => {
    await syncWithBackend(auth.currentUser);
  };

  const claimBootstrapAdmin = async (): Promise<boolean> => {
    const res = await authFetch('/api/admin/claim-bootstrap', { method: 'POST' });
    if (!res.ok) return false;
    await refreshProfile();
    return true;
  };

  const isFullyAuthenticated = Boolean(firebaseUser && gateToken);

  return (
    <AuthContext.Provider
      value={{
        firebaseUser,
        profile,
        role,
        adminBootstrapAvailable,
        gateToken,
        gateEmail,
        gateConfigured,
        gateStatusLoading,
        gateStatusError,
        isFullyAuthenticated,
        loading,
        syncError,
        checkGateStatus,
        setupSiteGate,
        verifySiteGate,
        loginWithGoogle,
        loginWithEmail,
        registerAccount,
        sendResetEmail,
        logout,
        refreshProfile,
        claimBootstrapAdmin,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
