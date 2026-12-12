import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Play, Search } from 'lucide-react';
import { GameThumbnail } from '../../components/common/GameThumbnail.tsx';
import { authFetch } from '../../lib/firebase.ts';
import type { CategoryItem, GameItem } from '../../types/arcade.ts';

export default function GamesPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch] = useState(searchParams.get('search') ?? '');
  const [category, setCategory] = useState(searchParams.get('category') ?? 'all');
  const [sort, setSort] = useState<'popular' | 'newest' | 'title'>('popular');
  const [games, setGames] = useState<GameItem[]>([]);
  const [categories, setCategories] = useState<CategoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    authFetch('/api/categories')
      .then((r) => r.json())
      .then((d) => setCategories(d.categories ?? []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    const params = new URLSearchParams();
    if (search.trim()) params.set('search', search.trim());
    if (category !== 'all') params.set('category', category);
    params.set('sort', sort);

    authFetch(`/api/games?${params.toString()}`)
      .then(async (r) => {
        if (!r.ok) throw new Error('Failed to load games.');
        return r.json();
      })
      .then((d) => {
        if (active) {
          setGames(d.games ?? []);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load games');
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [search, category, sort]);

  const selectCategory = (slug: string) => {
    setCategory(slug);
    const next = new URLSearchParams(searchParams);
    if (slug === 'all') next.delete('category');
    else next.set('category', slug);
    setSearchParams(next, { replace: true });
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6">
      <div className="flex flex-col gap-6 border-b border-slate-800 pb-8 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="font-display text-3xl font-bold text-white sm:text-4xl">Games Library</h1>
          <p className="mt-2 text-sm text-slate-400">
            All 15 browser-native games ready to play with keyboard, mouse, or touch controls.
          </p>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by game name..."
              className="h-10 w-full sm:w-64 rounded-lg border border-slate-700 bg-[#0B1120] pl-9 pr-3 text-sm text-white placeholder-slate-500 focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as 'popular' | 'newest' | 'title')}
            aria-label="Sort games"
            className="h-10 rounded-lg border border-slate-700 bg-[#0B1120] px-3 text-sm text-white focus:border-indigo-500 focus:outline-none"
          >
            <option value="popular">Sort: Most Popular</option>
            <option value="newest">Sort: Newest</option>
            <option value="title">Sort: A–Z</option>
          </select>
        </div>
      </div>

      {/* Category Filter Buttons */}
      <div className="mt-6 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => selectCategory('all')}
          className={`rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
            category === 'all'
              ? 'bg-indigo-600 text-white'
              : 'border border-slate-800 bg-[#0B1120] text-slate-300 hover:border-slate-700 hover:text-white'
          }`}
        >
          All Categories
        </button>
        {categories.map((cat) => (
          <button
            key={cat.id}
            type="button"
            onClick={() => selectCategory(cat.slug)}
            className={`rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              category === cat.slug
                ? 'bg-indigo-600 text-white'
                : 'border border-slate-800 bg-[#0B1120] text-slate-300 hover:border-slate-700 hover:text-white'
            }`}
          >
            {cat.name}
          </button>
        ))}
      </div>

      {error && (
        <div className="mt-6 rounded-xl border border-rose-500/40 bg-rose-500/10 p-4 text-sm text-rose-200">
          {error}
        </div>
      )}

      {loading ? (
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((i) => (
            <div key={i} className="h-80 animate-pulse rounded-2xl border border-slate-800 bg-[#0B1120]" />
          ))}
        </div>
      ) : games.length === 0 ? (
        <div className="mt-10 rounded-2xl border border-slate-800 bg-[#0B1120] p-12 text-center">
          <p className="text-base font-medium text-white">No matching games found</p>
          <p className="mt-1 text-sm text-slate-400">Try clearing your search filter or choosing another category.</p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              selectCategory('all');
            }}
            className="mt-4 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500"
          >
            Reset Filters
          </button>
        </div>
      ) : (
        <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {games.map((game) => (
            <div
              key={game.id}
              className="group flex flex-col overflow-hidden rounded-2xl border border-slate-800 bg-[#0B1120] transition-colors hover:border-indigo-500/50"
            >
              <GameThumbnail
                slug={game.slug}
                title={game.title}
                thumbnailUrl={game.thumbnailUrl}
                className="aspect-[4/3] w-full"
              />
              <div className="flex flex-1 flex-col justify-between p-5">
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <span>{game.categoryName}</span>
                    <span aria-hidden="true">·</span>
                    <span className="capitalize">{game.difficultyDefault}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{game.playCount.toLocaleString()} plays</span>
                  </div>
                  <h2 className="font-display mt-2 text-xl font-semibold text-white">{game.title}</h2>
                  <p className="mt-1.5 text-sm text-slate-400 line-clamp-2">{game.description}</p>
                  <p className="mt-2.5 text-xs text-slate-500 line-clamp-2">{game.instructions}</p>
                </div>

                <Link
                  to={`/games/${game.slug}`}
                  className="mt-5 inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-indigo-500"
                >
                  <Play className="h-4 w-4" />
                  Play {game.title}
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
