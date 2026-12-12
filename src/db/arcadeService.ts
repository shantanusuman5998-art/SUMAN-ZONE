import crypto from 'node:crypto';
import { and, desc, eq, gte, ilike, or, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  achievements,
  categories,
  challengeSubmissions,
  dailyChallenges,
  favorites,
  gameScores,
  gameSessions,
  games,
  notifications,
  profiles,
  reports,
  userAchievements,
  userRoles,
} from './schema.ts';
import { ensureDailyChallengesForDate, ensureDatabaseSeeded, getTodayUtcDate } from './seed.ts';

function sanitizeUsernameBase(email: string, displayName?: string): string {
  const raw = (displayName && displayName.trim()) || email.split('@')[0] || 'player';
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 18);
  return cleaned.length >= 3 ? cleaned : `player${Math.floor(1000 + Math.random() * 9000)}`;
}

export async function syncUserProfile(uid: string, email: string, displayName?: string, photoUrl?: string) {
  try {
    await ensureDatabaseSeeded();
    const existing = await db.select().from(profiles).where(eq(profiles.uid, uid)).limit(1);

    let profile = existing[0];
    if (!profile) {
      const base = sanitizeUsernameBase(email, displayName);
      const uniqueSuffix = crypto.randomBytes(2).toString('hex');
      const candidateUsername = `${base}_${uniqueSuffix}`;

      const inserted = await db
        .insert(profiles)
        .values({
          uid,
          email,
          username: candidateUsername,
          avatarUrl: photoUrl || '/src/assets/images/avatar_arcade_champion_1797058431421.jpg',
        })
        .onConflictDoUpdate({
          target: profiles.uid,
          set: { email, updatedAt: new Date() },
        })
        .returning();
      profile = inserted[0];
    } else if (profile.email !== email) {
      const updated = await db
        .update(profiles)
        .set({ email, updatedAt: new Date() })
        .where(eq(profiles.id, profile.id))
        .returning();
      profile = updated[0];
    }

    const adminEmailEnv = process.env['ADMIN_EMAIL']?.trim().toLowerCase();
    const shouldBeAdminByEnv = Boolean(adminEmailEnv && email.toLowerCase() === adminEmailEnv);

    const roleRows = await db
      .select()
      .from(userRoles)
      .where(eq(userRoles.userId, profile.id))
      .limit(1);

    let role = roleRows[0]?.role ?? 'player';
    if (roleRows.length === 0) {
      role = shouldBeAdminByEnv ? 'admin' : 'player';
      await db
        .insert(userRoles)
        .values({
          userId: profile.id,
          role,
          grantedBy: shouldBeAdminByEnv ? 'env_admin_email' : 'default_signup',
        })
        .onConflictDoNothing({ target: userRoles.userId });
    } else if (shouldBeAdminByEnv && role !== 'admin') {
      await db
        .update(userRoles)
        .set({ role: 'admin', grantedBy: 'env_admin_email', updatedAt: new Date() })
        .where(eq(userRoles.userId, profile.id));
      role = 'admin';
    }

    return { profile, role };
  } catch (error) {
    console.error('Database profile sync failed:', error);
    throw new Error('Failed to sync user profile.', { cause: error });
  }
}

export async function getProfileRole(userId: number): Promise<string> {
  try {
    const rows = await db
      .select({ role: userRoles.role })
      .from(userRoles)
      .where(eq(userRoles.userId, userId))
      .limit(1);
    return rows[0]?.role ?? 'player';
  } catch (error) {
    console.error('Role lookup failed:', error);
    throw new Error('Failed to verify account permissions.', { cause: error });
  }
}

export async function hasAnyAdmin(): Promise<boolean> {
  try {
    const rows = await db
      .select({ id: userRoles.id })
      .from(userRoles)
      .where(eq(userRoles.role, 'admin'))
      .limit(1);
    return rows.length > 0;
  } catch (error) {
    console.error('Admin check failed:', error);
    throw new Error('Failed to check admin availability.', { cause: error });
  }
}

export async function claimInitialAdmin(userId: number): Promise<boolean> {
  try {
    return await db.transaction(async (tx) => {
      const existingAdmins = await tx
        .select({ id: userRoles.id })
        .from(userRoles)
        .where(eq(userRoles.role, 'admin'))
        .limit(1);

      if (existingAdmins.length > 0) {
        return false;
      }

      await tx
        .insert(userRoles)
        .values({
          userId,
          role: 'admin',
          grantedBy: 'first_run_claim',
        })
        .onConflictDoUpdate({
          target: userRoles.userId,
          set: {
            role: 'admin',
            grantedBy: 'first_run_claim',
            updatedAt: new Date(),
          },
        });
      return true;
    });
  } catch (error) {
    console.error('Claim initial admin failed:', error);
    throw new Error('Failed to claim admin role.', { cause: error });
  }
}

export async function listGames(options: {
  search?: string;
  category?: string;
  sort?: 'popular' | 'newest' | 'title';
  includeInactive?: boolean;
}) {
  try {
    await ensureDatabaseSeeded();
    const conditions = [];

    if (!options.includeInactive) {
      conditions.push(eq(games.isActive, true));
    }
    if (options.search && options.search.trim()) {
      const pattern = `%${options.search.trim()}%`;
      conditions.push(or(ilike(games.title, pattern), ilike(games.description, pattern)));
    }
    if (options.category && options.category !== 'all') {
      conditions.push(eq(categories.slug, options.category));
    }

    const orderBy =
      options.sort === 'newest'
        ? desc(games.createdAt)
        : options.sort === 'title'
          ? games.title
          : desc(games.playCount);

    const rows = await db
      .select({
        id: games.id,
        slug: games.slug,
        title: games.title,
        description: games.description,
        instructions: games.instructions,
        difficultyDefault: games.difficultyDefault,
        maxValidScore: games.maxValidScore,
        maxPointsPerSecond: games.maxPointsPerSecond,
        thumbnailUrl: games.thumbnailUrl,
        isFeatured: games.isFeatured,
        isActive: games.isActive,
        playCount: games.playCount,
        createdAt: games.createdAt,
        categoryId: categories.id,
        categorySlug: categories.slug,
        categoryName: categories.name,
      })
      .from(games)
      .innerJoin(categories, eq(games.categoryId, categories.id))
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(orderBy, games.id);

    return rows;
  } catch (error) {
    console.error('Failed to list games:', error);
    throw new Error('Failed to load games catalog.', { cause: error });
  }
}

export async function getGameBySlug(slug: string, userId?: number) {
  try {
    await ensureDatabaseSeeded();
    const rows = await db
      .select({
        id: games.id,
        slug: games.slug,
        title: games.title,
        description: games.description,
        instructions: games.instructions,
        difficultyDefault: games.difficultyDefault,
        maxValidScore: games.maxValidScore,
        maxPointsPerSecond: games.maxPointsPerSecond,
        thumbnailUrl: games.thumbnailUrl,
        isFeatured: games.isFeatured,
        isActive: games.isActive,
        playCount: games.playCount,
        createdAt: games.createdAt,
        categoryId: categories.id,
        categorySlug: categories.slug,
        categoryName: categories.name,
      })
      .from(games)
      .innerJoin(categories, eq(games.categoryId, categories.id))
      .where(eq(games.slug, slug))
      .limit(1);

    const game = rows[0];
    if (!game) return null;

    const topScores = await db
      .select({
        id: gameScores.id,
        score: gameScores.score,
        difficulty: gameScores.difficulty,
        durationSeconds: gameScores.durationSeconds,
        createdAt: gameScores.createdAt,
        username: profiles.username,
        avatarUrl: profiles.avatarUrl,
      })
      .from(gameScores)
      .innerJoin(profiles, eq(gameScores.userId, profiles.id))
      .where(and(eq(gameScores.gameId, game.id), eq(gameScores.isFlagged, false)))
      .orderBy(desc(gameScores.score), gameScores.createdAt)
      .limit(10);

    let personalBest = 0;
    let isFavorite = false;
    if (userId) {
      const [bestRow] = await db
        .select({ best: sql<number>`coalesce(max(${gameScores.score}), 0)::int` })
        .from(gameScores)
        .where(and(eq(gameScores.gameId, game.id), eq(gameScores.userId, userId), eq(gameScores.isFlagged, false)));
      personalBest = bestRow?.best ?? 0;

      const [favRow] = await db
        .select({ id: favorites.id })
        .from(favorites)
        .where(and(eq(favorites.gameId, game.id), eq(favorites.userId, userId)))
        .limit(1);
      isFavorite = Boolean(favRow);
    }

    return { game, topScores, personalBest, isFavorite };
  } catch (error) {
    console.error('Failed to get game details:', error);
    throw new Error('Failed to load game details.', { cause: error });
  }
}

export async function startGameSession(userId: number, gameId: number, difficulty: string) {
  try {
    const [game] = await db
      .select()
      .from(games)
      .where(and(eq(games.id, gameId), eq(games.isActive, true)))
      .limit(1);

    if (!game) {
      return null;
    }

    const sessionToken = crypto.randomBytes(24).toString('hex');
    const startedAt = new Date();
    const expiresAt = new Date(startedAt.getTime() + 2 * 60 * 60 * 1000);

    const [session] = await db
      .insert(gameSessions)
      .values({
        sessionToken,
        userId,
        gameId,
        difficulty,
        status: 'active',
        startedAt,
        expiresAt,
      })
      .returning();

    return session;
  } catch (error) {
    console.error('Failed to start game session:', error);
    throw new Error('Failed to start game session.', { cause: error });
  }
}

export async function submitGameSessionScore(params: {
  userId: number;
  sessionToken: string;
  score: number;
  completed: boolean;
}) {
  try {
    const { userId, sessionToken, score, completed } = params;

    return await db.transaction(async (tx) => {
      const [session] = await tx
        .select()
        .from(gameSessions)
        .where(and(eq(gameSessions.sessionToken, sessionToken), eq(gameSessions.userId, userId)))
        .limit(1);

      if (!session) {
        return { ok: false as const, status: 404, error: 'Invalid or unknown game session.' };
      }

      if (session.status !== 'active') {
        return { ok: false as const, status: 409, error: 'This game session has already been finalized.' };
      }

      const now = new Date();
      if (now > session.expiresAt) {
        await tx
          .update(gameSessions)
          .set({ status: 'expired', completedAt: now })
          .where(eq(gameSessions.id, session.id));
        return { ok: false as const, status: 410, error: 'Game session expired. Start a new session.' };
      }

      const [gameRow] = await tx
        .select({
          id: games.id,
          title: games.title,
          slug: games.slug,
          maxValidScore: games.maxValidScore,
          maxPointsPerSecond: games.maxPointsPerSecond,
          categorySlug: categories.slug,
        })
        .from(games)
        .innerJoin(categories, eq(games.categoryId, categories.id))
        .where(eq(games.id, session.gameId))
        .limit(1);

      if (!gameRow) {
        return { ok: false as const, status: 404, error: 'Game not found.' };
      }

      const durationSeconds = Math.max(1, Math.floor((now.getTime() - session.startedAt.getTime()) / 1000));
      const cleanScore = Math.floor(score);
      const maxPlausibleByTime = Math.max(600, durationSeconds * gameRow.maxPointsPerSecond + 600);

      let flagReason = '';
      if (cleanScore < 0) {
        flagReason = 'Negative score rejected.';
      } else if (cleanScore > gameRow.maxValidScore) {
        flagReason = `Score ${cleanScore} exceeds game ceiling (${gameRow.maxValidScore}).`;
      } else if (cleanScore > maxPlausibleByTime) {
        flagReason = `Score ${cleanScore} exceeds plausible rate for ${durationSeconds}s duration.`;
      }

      if (flagReason) {
        await tx
          .update(gameSessions)
          .set({ status: 'flagged', completedAt: now })
          .where(eq(gameSessions.id, session.id));

        await tx.insert(gameScores).values({
          sessionId: session.id,
          userId,
          gameId: gameRow.id,
          score: cleanScore,
          durationSeconds,
          difficulty: session.difficulty,
          completed,
          isFlagged: true,
          flagReason,
        });

        return { ok: false as const, status: 422, error: 'Score flagged by validation checks for review.' };
      }

      await tx
        .update(gameSessions)
        .set({ status: 'completed', completedAt: now })
        .where(eq(gameSessions.id, session.id));

      const [savedScore] = await tx
        .insert(gameScores)
        .values({
          sessionId: session.id,
          userId,
          gameId: gameRow.id,
          score: cleanScore,
          durationSeconds,
          difficulty: session.difficulty,
          completed,
          isFlagged: false,
        })
        .returning();

      await tx
        .update(games)
        .set({
          playCount: sql`${games.playCount} + 1`,
          updatedAt: now,
        })
        .where(eq(games.id, gameRow.id));

      const [updatedProfile] = await tx
        .update(profiles)
        .set({
          totalScore: sql`${profiles.totalScore} + ${cleanScore}`,
          totalGamesPlayed: sql`${profiles.totalGamesPlayed} + 1`,
          highestScore: sql`GREATEST(${profiles.highestScore}, ${cleanScore})`,
          updatedAt: now,
        })
        .where(eq(profiles.id, userId))
        .returning();

      // Check today's Daily Challenge for this game
      const todayStr = getTodayUtcDate();
      await ensureDailyChallengesForDate(todayStr);

      const [todayChallenge] = await tx
        .select()
        .from(dailyChallenges)
        .where(
          and(
            eq(dailyChallenges.challengeDate, todayStr),
            eq(dailyChallenges.gameId, gameRow.id),
            eq(dailyChallenges.isActive, true),
          ),
        )
        .limit(1);

      let challengeCompletedNow = false;
      if (todayChallenge && cleanScore >= todayChallenge.targetScore) {
        const [existingSub] = await tx
          .select()
          .from(challengeSubmissions)
          .where(
            and(
              eq(challengeSubmissions.challengeId, todayChallenge.id),
              eq(challengeSubmissions.userId, userId),
            ),
          )
          .limit(1);

        if (!existingSub) {
          await tx.insert(challengeSubmissions).values({
            challengeId: todayChallenge.id,
            userId,
            sessionId: session.id,
            scoreAchieved: cleanScore,
            completed: true,
            rewardClaimed: true,
          });
          await tx
            .update(profiles)
            .set({
              rewardPoints: sql`${profiles.rewardPoints} + ${todayChallenge.rewardPoints}`,
            })
            .where(eq(profiles.id, userId));
          await tx.insert(notifications).values({
            userId,
            title: 'Daily Challenge Complete',
            message: `Completed "${todayChallenge.title}" and earned +${todayChallenge.rewardPoints} reward points.`,
          });
          challengeCompletedNow = true;
        } else if (!existingSub.completed) {
          await tx
            .update(challengeSubmissions)
            .set({
              sessionId: session.id,
              scoreAchieved: Math.max(existingSub.scoreAchieved, cleanScore),
              completed: true,
              rewardClaimed: true,
              submittedAt: now,
            })
            .where(eq(challengeSubmissions.id, existingSub.id));
          await tx
            .update(profiles)
            .set({
              rewardPoints: sql`${profiles.rewardPoints} + ${todayChallenge.rewardPoints}`,
            })
            .where(eq(profiles.id, userId));
          challengeCompletedNow = true;
        }
      }

      // Evaluate Achievements
      const allAchievements = await tx.select().from(achievements);
      const unlockedRows = await tx
        .select({ achievementId: userAchievements.achievementId })
        .from(userAchievements)
        .where(eq(userAchievements.userId, userId));
      const unlockedSet = new Set(unlockedRows.map((r) => r.achievementId));

      const [dailyWinCountRow] = await tx
        .select({ count: sql<number>`count(*)::int` })
        .from(challengeSubmissions)
        .where(and(eq(challengeSubmissions.userId, userId), eq(challengeSubmissions.completed, true)));
      const dailyWinsCount = dailyWinCountRow?.count ?? 0;

      const newlyUnlocked: Array<{ id: number; title: string; points: number }> = [];

      for (const ach of allAchievements) {
        if (unlockedSet.has(ach.id)) continue;
        let qualifies = false;

        if (ach.ruleType === 'games_played') {
          qualifies = updatedProfile.totalGamesPlayed >= ach.ruleTarget;
        } else if (ach.ruleType === 'high_score') {
          qualifies = cleanScore >= ach.ruleTarget;
        } else if (ach.ruleType === 'total_score') {
          qualifies = updatedProfile.totalScore >= ach.ruleTarget;
        } else if (ach.ruleType === 'daily_challenge') {
          qualifies = dailyWinsCount >= ach.ruleTarget;
        } else if (ach.ruleType === 'category_master') {
          qualifies =
            (gameRow.categorySlug === 'puzzle' || gameRow.categorySlug === 'brain-games') &&
            cleanScore >= ach.ruleTarget;
        }

        if (qualifies) {
          await tx
            .insert(userAchievements)
            .values({ userId, achievementId: ach.id })
            .onConflictDoNothing();
          await tx
            .update(profiles)
            .set({
              rewardPoints: sql`${profiles.rewardPoints} + ${ach.points}`,
            })
            .where(eq(profiles.id, userId));
          await tx.insert(notifications).values({
            userId,
            title: `Achievement Unlocked: ${ach.title}`,
            message: `${ach.description} (+${ach.points} pts)`,
          });
          newlyUnlocked.push({ id: ach.id, title: ach.title, points: ach.points });
        }
      }

      const [personalBestRow] = await tx
        .select({ best: sql<number>`coalesce(max(${gameScores.score}), 0)::int` })
        .from(gameScores)
        .where(and(eq(gameScores.userId, userId), eq(gameScores.gameId, gameRow.id), eq(gameScores.isFlagged, false)));

      return {
        ok: true as const,
        savedScore,
        durationSeconds,
        personalBest: personalBestRow?.best ?? cleanScore,
        newlyUnlocked,
        challengeCompletedNow,
      };
    });
  } catch (error) {
    console.error('Submit score failed:', error);
    throw new Error('Failed to record verified game score.', { cause: error });
  }
}

export async function getLeaderboard(options: {
  scope: 'global' | 'weekly' | 'monthly' | 'game';
  gameSlug?: string;
  page?: number;
  pageSize?: number;
}) {
  try {
    await ensureDatabaseSeeded();
    const page = Math.max(1, options.page ?? 1);
    const pageSize = Math.min(50, Math.max(5, options.pageSize ?? 20));
    const offset = (page - 1) * pageSize;

    if (options.scope === 'global') {
      const rows = await db
        .select({
          userId: profiles.id,
          username: profiles.username,
          avatarUrl: profiles.avatarUrl,
          totalPoints: profiles.totalScore,
          gamesPlayed: profiles.totalGamesPlayed,
          highestScore: profiles.highestScore,
        })
        .from(profiles)
        .orderBy(desc(profiles.totalScore), desc(profiles.highestScore))
        .limit(pageSize)
        .offset(offset);

      const [countRow] = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(profiles);

      return {
        entries: rows.map((r, idx) => ({ ...r, rank: offset + idx + 1 })),
        total: countRow?.count ?? 0,
        page,
        pageSize,
      };
    }

    if (options.scope === 'game' && options.gameSlug) {
      const [game] = await db
        .select({ id: games.id })
        .from(games)
        .where(eq(games.slug, options.gameSlug))
        .limit(1);

      if (!game) {
        return { entries: [], total: 0, page, pageSize };
      }

      const rows = await db
        .select({
          userId: profiles.id,
          username: profiles.username,
          avatarUrl: profiles.avatarUrl,
          totalPoints: sql<number>`max(${gameScores.score})::int`,
          gamesPlayed: sql<number>`count(${gameScores.id})::int`,
          highestScore: sql<number>`max(${gameScores.score})::int`,
        })
        .from(gameScores)
        .innerJoin(profiles, eq(gameScores.userId, profiles.id))
        .where(and(eq(gameScores.gameId, game.id), eq(gameScores.isFlagged, false)))
        .groupBy(profiles.id, profiles.username, profiles.avatarUrl)
        .orderBy(desc(sql`max(${gameScores.score})`))
        .limit(pageSize)
        .offset(offset);

      return {
        entries: rows.map((r, idx) => ({ ...r, rank: offset + idx + 1 })),
        total: rows.length + offset,
        page,
        pageSize,
      };
    }

    const daysBack = options.scope === 'weekly' ? 7 : 30;
    const sinceDate = new Date(Date.now() - daysBack * 24 * 60 * 60 * 1000);

    const rows = await db
      .select({
        userId: profiles.id,
        username: profiles.username,
        avatarUrl: profiles.avatarUrl,
        totalPoints: sql<number>`sum(${gameScores.score})::int`,
        gamesPlayed: sql<number>`count(${gameScores.id})::int`,
        highestScore: sql<number>`max(${gameScores.score})::int`,
      })
      .from(gameScores)
      .innerJoin(profiles, eq(gameScores.userId, profiles.id))
      .where(and(eq(gameScores.isFlagged, false), gte(gameScores.createdAt, sinceDate)))
      .groupBy(profiles.id, profiles.username, profiles.avatarUrl)
      .orderBy(desc(sql`sum(${gameScores.score})`))
      .limit(pageSize)
      .offset(offset);

    return {
      entries: rows.map((r, idx) => ({ ...r, rank: offset + idx + 1 })),
      total: rows.length + offset,
      page,
      pageSize,
    };
  } catch (error) {
    console.error('Failed to query leaderboard:', error);
    throw new Error('Failed to load leaderboard.', { cause: error });
  }
}

export async function getTodayChallenges(userId?: number) {
  try {
    await ensureDatabaseSeeded();
    const todayStr = getTodayUtcDate();
    await ensureDailyChallengesForDate(todayStr);

    const challenges = await db
      .select({
        id: dailyChallenges.id,
        challengeDate: dailyChallenges.challengeDate,
        gameId: dailyChallenges.gameId,
        gameSlug: games.slug,
        gameTitle: games.title,
        categoryName: categories.name,
        title: dailyChallenges.title,
        instructions: dailyChallenges.instructions,
        targetScore: dailyChallenges.targetScore,
        rewardPoints: dailyChallenges.rewardPoints,
        difficulty: dailyChallenges.difficulty,
      })
      .from(dailyChallenges)
      .innerJoin(games, eq(dailyChallenges.gameId, games.id))
      .innerJoin(categories, eq(games.categoryId, categories.id))
      .where(and(eq(dailyChallenges.challengeDate, todayStr), eq(dailyChallenges.isActive, true)))
      .orderBy(dailyChallenges.id);

    let submissionsMap = new Map<number, { completed: boolean; scoreAchieved: number; submittedAt: Date }>();
    let history: Array<{
      id: number;
      title: string;
      challengeDate: string;
      gameTitle: string;
      scoreAchieved: number;
      targetScore: number;
      rewardPoints: number;
      completed: boolean;
      submittedAt: Date;
    }> = [];

    if (userId) {
      const subs = await db
        .select({
          challengeId: challengeSubmissions.challengeId,
          completed: challengeSubmissions.completed,
          scoreAchieved: challengeSubmissions.scoreAchieved,
          submittedAt: challengeSubmissions.submittedAt,
          title: dailyChallenges.title,
          challengeDate: dailyChallenges.challengeDate,
          targetScore: dailyChallenges.targetScore,
          rewardPoints: dailyChallenges.rewardPoints,
          gameTitle: games.title,
        })
        .from(challengeSubmissions)
        .innerJoin(dailyChallenges, eq(challengeSubmissions.challengeId, dailyChallenges.id))
        .innerJoin(games, eq(dailyChallenges.gameId, games.id))
        .where(eq(challengeSubmissions.userId, userId))
        .orderBy(desc(challengeSubmissions.submittedAt))
        .limit(20);

      for (const s of subs) {
        submissionsMap.set(s.challengeId, {
          completed: s.completed,
          scoreAchieved: s.scoreAchieved,
          submittedAt: s.submittedAt,
        });
      }
      history = subs.map((s) => ({
        id: s.challengeId,
        title: s.title,
        challengeDate: s.challengeDate,
        gameTitle: s.gameTitle,
        scoreAchieved: s.scoreAchieved,
        targetScore: s.targetScore,
        rewardPoints: s.rewardPoints,
        completed: s.completed,
        submittedAt: s.submittedAt,
      }));
    }

    return {
      date: todayStr,
      challenges: challenges.map((c) => ({
        ...c,
        userCompleted: submissionsMap.get(c.id)?.completed ?? false,
        userScore: submissionsMap.get(c.id)?.scoreAchieved ?? 0,
      })),
      history,
    };
  } catch (error) {
    console.error('Failed to load daily challenges:', error);
    throw new Error('Failed to load daily challenges.', { cause: error });
  }
}

export async function getUserDashboardData(userId: number) {
  try {
    await ensureDatabaseSeeded();
    const [profile] = await db.select().from(profiles).where(eq(profiles.id, userId)).limit(1);
    if (!profile) return null;

    const recentScores = await db
      .select({
        id: gameScores.id,
        score: gameScores.score,
        durationSeconds: gameScores.durationSeconds,
        difficulty: gameScores.difficulty,
        completed: gameScores.completed,
        createdAt: gameScores.createdAt,
        gameId: games.id,
        gameSlug: games.slug,
        gameTitle: games.title,
        categoryName: categories.name,
      })
      .from(gameScores)
      .innerJoin(games, eq(gameScores.gameId, games.id))
      .innerJoin(categories, eq(games.categoryId, categories.id))
      .where(and(eq(gameScores.userId, userId), eq(gameScores.isFlagged, false)))
      .orderBy(desc(gameScores.createdAt))
      .limit(25);

    const allAchievements = await db.select().from(achievements).orderBy(achievements.id);
    const unlocked = await db
      .select({
        achievementId: userAchievements.achievementId,
        unlockedAt: userAchievements.unlockedAt,
      })
      .from(userAchievements)
      .where(eq(userAchievements.userId, userId));
    const unlockedMap = new Map(unlocked.map((u) => [u.achievementId, u.unlockedAt]));

    const favoriteGames = await db
      .select({
        id: games.id,
        slug: games.slug,
        title: games.title,
        categoryName: categories.name,
        playCount: games.playCount,
        thumbnailUrl: games.thumbnailUrl,
      })
      .from(favorites)
      .innerJoin(games, eq(favorites.gameId, games.id))
      .innerJoin(categories, eq(games.categoryId, categories.id))
      .where(eq(favorites.userId, userId))
      .orderBy(desc(favorites.createdAt));

    const userNotifications = await db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, userId))
      .orderBy(desc(notifications.createdAt))
      .limit(15);

    const dailyData = await getTodayChallenges(userId);

    return {
      profile,
      recentScores,
      achievements: allAchievements.map((a) => ({
        ...a,
        unlocked: unlockedMap.has(a.id),
        unlockedAt: unlockedMap.get(a.id) ?? null,
      })),
      favorites: favoriteGames,
      notifications: userNotifications,
      dailyChallenges: dailyData,
    };
  } catch (error) {
    console.error('Failed to load dashboard data:', error);
    throw new Error('Failed to load user dashboard.', { cause: error });
  }
}

export async function getHomeSummary() {
  try {
    await ensureDatabaseSeeded();
    const [gamesCountRow] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(games)
      .where(eq(games.isActive, true));

    const [playersCountRow] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(profiles);

    const [sessionsCountRow] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(gameScores)
      .where(eq(gameScores.isFlagged, false));

    const [categoriesCountRow] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(categories);

    return {
      totalGames: gamesCountRow?.count ?? 15,
      totalPlayers: playersCountRow?.count ?? 0,
      verifiedScores: sessionsCountRow?.count ?? 0,
      totalCategories: categoriesCountRow?.count ?? 6,
    };
  } catch (error) {
    console.error('Failed to load home summary:', error);
    throw new Error('Failed to load platform summary.', { cause: error });
  }
}

export async function getAdminOverviewData() {
  try {
    await ensureDatabaseSeeded();
    const [totalUsersRow] = await db.select({ count: sql<number>`count(*)::int` }).from(profiles);
    const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const [activeUsersRow] = await db
      .select({ count: sql<number>`count(distinct ${gameScores.userId})::int` })
      .from(gameScores)
      .where(gte(gameScores.createdAt, weekAgo));

    const [totalGamesRow] = await db.select({ count: sql<number>`count(*)::int` }).from(games);
    const [flaggedRow] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(gameScores)
      .where(eq(gameScores.isFlagged, true));

    const recentActivity = await db
      .select({
        id: gameScores.id,
        score: gameScores.score,
        durationSeconds: gameScores.durationSeconds,
        difficulty: gameScores.difficulty,
        isFlagged: gameScores.isFlagged,
        flagReason: gameScores.flagReason,
        createdAt: gameScores.createdAt,
        username: profiles.username,
        gameTitle: games.title,
      })
      .from(gameScores)
      .innerJoin(profiles, eq(gameScores.userId, profiles.id))
      .innerJoin(games, eq(gameScores.gameId, games.id))
      .orderBy(desc(gameScores.createdAt))
      .limit(30);

    const anomalies = await db
      .select({
        id: gameScores.id,
        score: gameScores.score,
        durationSeconds: gameScores.durationSeconds,
        flagReason: gameScores.flagReason,
        createdAt: gameScores.createdAt,
        username: profiles.username,
        gameTitle: games.title,
      })
      .from(gameScores)
      .innerJoin(profiles, eq(gameScores.userId, profiles.id))
      .innerJoin(games, eq(gameScores.gameId, games.id))
      .where(eq(gameScores.isFlagged, true))
      .orderBy(desc(gameScores.createdAt))
      .limit(25);

    const allReports = await db
      .select({
        id: reports.id,
        category: reports.category,
        description: reports.description,
        status: reports.status,
        adminNote: reports.adminNote,
        createdAt: reports.createdAt,
        username: profiles.username,
        gameTitle: games.title,
      })
      .from(reports)
      .innerJoin(profiles, eq(reports.userId, profiles.id))
      .leftJoin(games, eq(reports.gameId, games.id))
      .orderBy(desc(reports.createdAt))
      .limit(30);

    const allCategories = await db.select().from(categories).orderBy(categories.sortOrder, categories.id);

    const allChallenges = await db
      .select({
        id: dailyChallenges.id,
        challengeDate: dailyChallenges.challengeDate,
        gameId: dailyChallenges.gameId,
        gameTitle: games.title,
        title: dailyChallenges.title,
        instructions: dailyChallenges.instructions,
        targetScore: dailyChallenges.targetScore,
        rewardPoints: dailyChallenges.rewardPoints,
        difficulty: dailyChallenges.difficulty,
        isActive: dailyChallenges.isActive,
      })
      .from(dailyChallenges)
      .innerJoin(games, eq(dailyChallenges.gameId, games.id))
      .orderBy(desc(dailyChallenges.challengeDate), dailyChallenges.id)
      .limit(20);

    return {
      metrics: {
        totalUsers: totalUsersRow?.count ?? 0,
        activeUsers: activeUsersRow?.count ?? 0,
        totalGames: totalGamesRow?.count ?? 0,
        flaggedScores: flaggedRow?.count ?? 0,
      },
      recentActivity,
      anomalies,
      reports: allReports,
      categories: allCategories,
      challenges: allChallenges,
    };
  } catch (error) {
    console.error('Failed to load admin overview:', error);
    throw new Error('Failed to load admin overview.', { cause: error });
  }
}
