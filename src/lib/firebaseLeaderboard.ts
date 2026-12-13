import {
  collection,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  type Timestamp,
} from 'firebase/firestore';
import { auth, firestore, handleFirestoreError, OperationType } from './firebase.ts';
import type { Difficulty, LeaderboardEntry } from '../types/arcade.ts';

function getUtcWeekKey(date = new Date()): string {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((d.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

function getUtcMonthKey(date = new Date()): string {
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
}

function sanitizeUsername(raw?: string | null): string {
  const cleaned = (raw ?? '').trim().slice(0, 40);
  return cleaned.length > 0 ? cleaned : 'suman_player';
}

function sanitizeAvatarUrl(raw?: string | null): string {
  const val = (raw ?? '').trim().slice(0, 500);
  if (val.startsWith('https://') || val.startsWith('/src/assets/')) {
    return val;
  }
  return '';
}

export async function saveScoreToFirebaseLeaderboard(params: {
  username: string;
  avatarUrl?: string | null;
  gameSlug: string;
  gameTitle: string;
  score: number;
  difficulty: Difficulty;
}): Promise<void> {
  const user = auth.currentUser;
  if (!user) return;

  const safeScore = Math.max(0, Math.min(1_000_000, Math.floor(params.score)));
  const username = sanitizeUsername(params.username);
  const avatarUrl = sanitizeAvatarUrl(params.avatarUrl);
  const weekKey = getUtcWeekKey();
  const monthKey = getUtcMonthKey();

  const playerPath = `leaderboard_players/${user.uid}`;
  const playerRef = doc(firestore, 'leaderboard_players', user.uid);

  try {
    await runTransaction(firestore, async (tx) => {
      const snap = await tx.get(playerRef);
      if (!snap.exists()) {
        tx.set(playerRef, {
          uid: user.uid,
          username,
          avatarUrl,
          totalPoints: safeScore,
          gamesPlayed: 1,
          highestScore: safeScore,
          weeklyPoints: safeScore,
          weekKey,
          monthlyPoints: safeScore,
          monthKey,
          updatedAt: serverTimestamp(),
        });
      } else {
        const prev = snap.data();
        const prevTotal = typeof prev['totalPoints'] === 'number' ? prev['totalPoints'] : 0;
        const prevGames = typeof prev['gamesPlayed'] === 'number' ? prev['gamesPlayed'] : 0;
        const prevBest = typeof prev['highestScore'] === 'number' ? prev['highestScore'] : 0;
        const prevWeekly =
          prev['weekKey'] === weekKey && typeof prev['weeklyPoints'] === 'number'
            ? prev['weeklyPoints']
            : 0;
        const prevMonthly =
          prev['monthKey'] === monthKey && typeof prev['monthlyPoints'] === 'number'
            ? prev['monthlyPoints']
            : 0;

        tx.update(playerRef, {
          username,
          avatarUrl,
          totalPoints: prevTotal + safeScore,
          gamesPlayed: prevGames + 1,
          highestScore: Math.max(prevBest, safeScore),
          weeklyPoints: prevWeekly + safeScore,
          weekKey,
          monthlyPoints: prevMonthly + safeScore,
          monthKey,
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, playerPath);
  }

  const gameEntryPath = `leaderboard_games/${params.gameSlug}/entries/${user.uid}`;
  const gameEntryRef = doc(firestore, 'leaderboard_games', params.gameSlug, 'entries', user.uid);

  try {
    await runTransaction(firestore, async (tx) => {
      const snap = await tx.get(gameEntryRef);
      if (!snap.exists()) {
        tx.set(gameEntryRef, {
          uid: user.uid,
          username,
          avatarUrl,
          gameSlug: params.gameSlug,
          gameTitle: params.gameTitle.slice(0, 100),
          highestScore: safeScore,
          totalPoints: safeScore,
          gamesPlayed: 1,
          difficulty: params.difficulty,
          updatedAt: serverTimestamp(),
        });
      } else {
        const prev = snap.data();
        const prevTotal = typeof prev['totalPoints'] === 'number' ? prev['totalPoints'] : 0;
        const prevGames = typeof prev['gamesPlayed'] === 'number' ? prev['gamesPlayed'] : 0;
        const prevBest = typeof prev['highestScore'] === 'number' ? prev['highestScore'] : 0;

        tx.update(gameEntryRef, {
          username,
          avatarUrl,
          gameTitle: params.gameTitle.slice(0, 100),
          highestScore: Math.max(prevBest, safeScore),
          totalPoints: prevTotal + safeScore,
          gamesPlayed: prevGames + 1,
          difficulty: safeScore >= prevBest ? params.difficulty : (prev['difficulty'] ?? params.difficulty),
          updatedAt: serverTimestamp(),
        });
      }
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, gameEntryPath);
  }
}

export async function fetchFirebaseLeaderboard(options: {
  scope: 'global' | 'weekly' | 'monthly' | 'game';
  gameSlug?: string;
  page?: number;
  pageSize?: number;
}): Promise<LeaderboardEntry[]> {
  if (!auth.currentUser) return [];

  const page = Math.max(1, options.page ?? 1);
  const pageSize = Math.min(50, Math.max(5, options.pageSize ?? 20));
  const offset = (page - 1) * pageSize;

  if (options.scope === 'game' && options.gameSlug) {
    const path = `leaderboard_games/${options.gameSlug}/entries`;
    try {
      const q = query(
        collection(firestore, 'leaderboard_games', options.gameSlug, 'entries'),
        orderBy('highestScore', 'desc'),
        limit(100),
      );
      const snap = await getDocs(q);
      const all: LeaderboardEntry[] = snap.docs.map((d, idx) => {
        const data = d.data();
        return {
          rank: idx + 1,
          userId: idx + 1,
          username: String(data['username'] ?? 'Player'),
          avatarUrl: String(data['avatarUrl'] ?? ''),
          totalPoints: Number(data['totalPoints'] ?? 0),
          gamesPlayed: Number(data['gamesPlayed'] ?? 0),
          highestScore: Number(data['highestScore'] ?? 0),
        };
      });
      return all.slice(offset, offset + pageSize);
    } catch (error) {
      handleFirestoreError(error, OperationType.LIST, path);
    }
  }

  const path = 'leaderboard_players';
  const orderField =
    options.scope === 'weekly'
      ? 'weeklyPoints'
      : options.scope === 'monthly'
        ? 'monthlyPoints'
        : 'totalPoints';

  try {
    const q = query(
      collection(firestore, path),
      orderBy(orderField, 'desc'),
      limit(100),
    );
    const snap = await getDocs(q);
    const currentWeek = getUtcWeekKey();
    const currentMonth = getUtcMonthKey();

    const filtered = snap.docs
      .map((d) => d.data())
      .filter((data) => {
        if (options.scope === 'weekly') return data['weekKey'] === currentWeek;
        if (options.scope === 'monthly') return data['monthKey'] === currentMonth;
        return true;
      });

    const mapped: LeaderboardEntry[] = filtered.map((data, idx) => ({
      rank: idx + 1,
      userId: idx + 1,
      username: String(data['username'] ?? 'Player'),
      avatarUrl: String(data['avatarUrl'] ?? ''),
      totalPoints:
        options.scope === 'weekly'
          ? Number(data['weeklyPoints'] ?? 0)
          : options.scope === 'monthly'
            ? Number(data['monthlyPoints'] ?? 0)
            : Number(data['totalPoints'] ?? 0),
      gamesPlayed: Number(data['gamesPlayed'] ?? 0),
      highestScore: Number(data['highestScore'] ?? 0),
    }));

    return mapped.slice(offset, offset + pageSize);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export interface FirebaseGameTopScore {
  id: string;
  score: number;
  difficulty: string;
  createdAt: string;
  username: string;
  avatarUrl: string;
}

export async function fetchFirebaseGameTopScores(gameSlug: string): Promise<FirebaseGameTopScore[]> {
  if (!auth.currentUser) return [];
  const path = `leaderboard_games/${gameSlug}/entries`;
  try {
    const q = query(
      collection(firestore, 'leaderboard_games', gameSlug, 'entries'),
      orderBy('highestScore', 'desc'),
      limit(10),
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data();
      const ts = data['updatedAt'] as Timestamp | undefined;
      return {
        id: d.id,
        score: Number(data['highestScore'] ?? 0),
        difficulty: String(data['difficulty'] ?? 'medium'),
        createdAt: ts && typeof ts.toDate === 'function' ? ts.toDate().toISOString() : new Date().toISOString(),
        username: String(data['username'] ?? 'Player'),
        avatarUrl: String(data['avatarUrl'] ?? ''),
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
