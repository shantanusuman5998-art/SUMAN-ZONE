import { Link } from 'react-router-dom';
import { useAuth } from '../../store/AuthContext.tsx';
import { BrandLogo } from '../common/BrandLogo.tsx';

export function Footer() {
  const { isFullyAuthenticated } = useAuth();

  return (
    <footer className="border-t border-slate-800/80 bg-[#050810] py-12 text-sm text-slate-400">
      <div className="mx-auto flex max-w-7xl flex-col gap-8 px-4 sm:px-6 md:flex-row md:items-center md:justify-between">
        <div>
          <Link to="/" className="inline-flex">
            <BrandLogo />
          </Link>
          <p className="mt-2 max-w-md text-slate-400">
            Members-only browser arcade with 15 original games, verified scoring sessions, daily challenges, and global rankings.
          </p>
        </div>

        {isFullyAuthenticated && (
          <nav className="flex flex-wrap gap-6 text-slate-300" aria-label="Footer links">
            <Link to="/games" className="hover:text-white transition-colors whitespace-nowrap">
              Games Library
            </Link>
            <Link to="/challenges" className="hover:text-white transition-colors whitespace-nowrap">
              Daily Challenges
            </Link>
            <Link to="/leaderboard" className="hover:text-white transition-colors whitespace-nowrap">
              Leaderboard
            </Link>
            <Link to="/dashboard" className="hover:text-white transition-colors whitespace-nowrap">
              Player Dashboard
            </Link>
            <Link to="/admin" className="hover:text-white transition-colors whitespace-nowrap">
              Admin Portal
            </Link>
          </nav>
        )}
      </div>
      <div className="mx-auto mt-8 max-w-7xl border-t border-slate-900 px-4 pt-6 text-xs text-slate-500 sm:px-6">
        © {new Date().getFullYear()} SUMAN ZONE. All game implementations are original browser-native builds.
      </div>
    </footer>
  );
}
