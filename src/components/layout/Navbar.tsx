import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { Menu, X } from 'lucide-react';
import { useAuth } from '../../store/AuthContext.tsx';
import { BrandLogo } from '../common/BrandLogo.tsx';

export function Navbar() {
  const { isFullyAuthenticated, profile, role } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const linkClass = ({ isActive }: { isActive: boolean }) =>
    `whitespace-nowrap shrink-0 text-sm font-medium transition-colors ${
      isActive ? 'text-white underline underline-offset-8 decoration-indigo-400' : 'text-slate-300 hover:text-white'
    }`;

  return (
    <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-[#070B14]/90 backdrop-blur-md">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-4 py-3.5 sm:px-6">
        {/* Zone 1: Brand Logo & Wordmark */}
        <Link to="/" className="whitespace-nowrap shrink-0">
          <BrandLogo />
        </Link>

        {/* Zone 2: 4-5 concise single-line text links (only shown after full sign-in) */}
        {isFullyAuthenticated && (
          <nav className="hidden md:flex items-center gap-7" aria-label="Primary navigation">
            <NavLink to="/games" className={linkClass}>
              Games
            </NavLink>
            <NavLink to="/challenges" className={linkClass}>
              Challenges
            </NavLink>
            <NavLink to="/leaderboard" className={linkClass}>
              Leaderboard
            </NavLink>
            <NavLink to="/dashboard" className={linkClass}>
              Dashboard
            </NavLink>
            {role === 'admin' && (
              <NavLink to="/admin" className={linkClass}>
                Admin
              </NavLink>
            )}
          </nav>
        )}

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center gap-3 shrink-0">
          {isFullyAuthenticated ? (
            <Link
              to="/profile"
              className="hidden md:inline-flex items-center rounded-lg border border-slate-700 bg-slate-900 px-4 py-2 text-sm font-medium text-slate-100 transition-colors hover:border-indigo-500/60 hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              {profile?.username ?? 'Account'}
            </Link>
          ) : (
            <Link
              to="/login"
              className="inline-flex items-center rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-indigo-500 whitespace-nowrap shrink-0"
            >
              Sign In
            </Link>
          )}

          {isFullyAuthenticated && (
            <button
              type="button"
              onClick={() => setMobileOpen((prev) => !prev)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-800 bg-slate-900 text-slate-200 md:hidden"
              aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            >
              {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
            </button>
          )}
        </div>
      </div>

      {isFullyAuthenticated && mobileOpen && (
        <div className="border-t border-slate-800 bg-[#0B1120] px-4 py-4 md:hidden">
          <nav className="flex flex-col gap-3">
            <NavLink to="/games" onClick={() => setMobileOpen(false)} className="py-1.5 text-sm font-medium text-slate-200">
              Games
            </NavLink>
            <NavLink to="/challenges" onClick={() => setMobileOpen(false)} className="py-1.5 text-sm font-medium text-slate-200">
              Challenges
            </NavLink>
            <NavLink to="/leaderboard" onClick={() => setMobileOpen(false)} className="py-1.5 text-sm font-medium text-slate-200">
              Leaderboard
            </NavLink>
            <NavLink to="/dashboard" onClick={() => setMobileOpen(false)} className="py-1.5 text-sm font-medium text-slate-200">
              Dashboard
            </NavLink>
            {role === 'admin' && (
              <NavLink to="/admin" onClick={() => setMobileOpen(false)} className="py-1.5 text-sm font-medium text-slate-200">
                Admin
              </NavLink>
            )}
            <div className="pt-2 border-t border-slate-800">
              <Link
                to="/profile"
                onClick={() => setMobileOpen(false)}
                className="inline-flex w-full justify-center rounded-lg border border-slate-700 bg-slate-900 px-4 py-2.5 text-sm font-medium text-white"
              >
                {profile?.username ?? 'Account'}
              </Link>
            </div>
          </nav>
        </div>
      )}
    </header>
  );
}
