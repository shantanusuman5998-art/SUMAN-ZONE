import { relations } from 'drizzle-orm';
import {
  boolean,
  index,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const profiles = pgTable(
  'profiles',
  {
    id: serial('id').primaryKey(),
    uid: text('uid').notNull().unique(),
    email: text('email').notNull(),
    username: text('username').notNull().unique(),
    avatarUrl: text('avatar_url').default('').notNull(),
    bio: text('bio').default('').notNull(),
    totalScore: integer('total_score').default(0).notNull(),
    totalGamesPlayed: integer('total_games_played').default(0).notNull(),
    highestScore: integer('highest_score').default(0).notNull(),
    rewardPoints: integer('reward_points').default(0).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('profiles_total_score_idx').on(table.totalScore),
    index('profiles_uid_idx').on(table.uid),
  ],
);

export const categories = pgTable('categories', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  name: text('name').notNull(),
  description: text('description').default('').notNull(),
  sortOrder: integer('sort_order').default(0).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const games = pgTable(
  'games',
  {
    id: serial('id').primaryKey(),
    slug: text('slug').notNull().unique(),
    title: text('title').notNull(),
    categoryId: integer('category_id')
      .references(() => categories.id, { onDelete: 'restrict' })
      .notNull(),
    description: text('description').notNull(),
    instructions: text('instructions').notNull(),
    difficultyDefault: text('difficulty_default').default('medium').notNull(),
    maxValidScore: integer('max_valid_score').default(100000).notNull(),
    maxPointsPerSecond: integer('max_points_per_second').default(500).notNull(),
    thumbnailUrl: text('thumbnail_url').default('').notNull(),
    isFeatured: boolean('is_featured').default(false).notNull(),
    isActive: boolean('is_active').default(true).notNull(),
    playCount: integer('play_count').default(0).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('games_category_idx').on(table.categoryId),
    index('games_play_count_idx').on(table.playCount),
  ],
);

export const gameSessions = pgTable(
  'game_sessions',
  {
    id: serial('id').primaryKey(),
    sessionToken: text('session_token').notNull().unique(),
    userId: integer('user_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    gameId: integer('game_id')
      .references(() => games.id, { onDelete: 'cascade' })
      .notNull(),
    difficulty: text('difficulty').default('medium').notNull(),
    status: text('status').default('active').notNull(), // active | completed | expired | flagged
    startedAt: timestamp('started_at').defaultNow().notNull(),
    expiresAt: timestamp('expires_at').notNull(),
    completedAt: timestamp('completed_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('game_sessions_user_idx').on(table.userId),
    index('game_sessions_game_idx').on(table.gameId),
  ],
);

export const gameScores = pgTable(
  'game_scores',
  {
    id: serial('id').primaryKey(),
    sessionId: integer('session_id')
      .references(() => gameSessions.id, { onDelete: 'cascade' })
      .notNull()
      .unique(),
    userId: integer('user_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    gameId: integer('game_id')
      .references(() => games.id, { onDelete: 'cascade' })
      .notNull(),
    score: integer('score').notNull(),
    durationSeconds: integer('duration_seconds').notNull(),
    difficulty: text('difficulty').default('medium').notNull(),
    completed: boolean('completed').default(true).notNull(),
    isFlagged: boolean('is_flagged').default(false).notNull(),
    flagReason: text('flag_reason').default('').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('game_scores_game_score_idx').on(table.gameId, table.score),
    index('game_scores_user_idx').on(table.userId),
    index('game_scores_created_idx').on(table.createdAt),
  ],
);

export const achievements = pgTable('achievements', {
  id: serial('id').primaryKey(),
  slug: text('slug').notNull().unique(),
  title: text('title').notNull(),
  description: text('description').notNull(),
  points: integer('points').default(50).notNull(),
  ruleType: text('rule_type').notNull(), // games_played | high_score | category_master | daily_challenge | total_score
  ruleTarget: integer('rule_target').default(1).notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const userAchievements = pgTable(
  'user_achievements',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    achievementId: integer('achievement_id')
      .references(() => achievements.id, { onDelete: 'cascade' })
      .notNull(),
    unlockedAt: timestamp('unlocked_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('user_achievements_unique_idx').on(table.userId, table.achievementId),
  ],
);

export const dailyChallenges = pgTable(
  'daily_challenges',
  {
    id: serial('id').primaryKey(),
    challengeDate: text('challenge_date').notNull(), // YYYY-MM-DD
    gameId: integer('game_id')
      .references(() => games.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull(),
    instructions: text('instructions').notNull(),
    targetScore: integer('target_score').notNull(),
    rewardPoints: integer('reward_points').default(150).notNull(),
    difficulty: text('difficulty').default('medium').notNull(),
    isActive: boolean('is_active').default(true).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('daily_challenges_date_game_idx').on(table.challengeDate, table.gameId),
  ],
);

export const challengeSubmissions = pgTable(
  'challenge_submissions',
  {
    id: serial('id').primaryKey(),
    challengeId: integer('challenge_id')
      .references(() => dailyChallenges.id, { onDelete: 'cascade' })
      .notNull(),
    userId: integer('user_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    sessionId: integer('session_id')
      .references(() => gameSessions.id, { onDelete: 'set null' }),
    scoreAchieved: integer('score_achieved').default(0).notNull(),
    completed: boolean('completed').default(false).notNull(),
    rewardClaimed: boolean('reward_claimed').default(false).notNull(),
    submittedAt: timestamp('submitted_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('challenge_submissions_unique_idx').on(table.challengeId, table.userId),
  ],
);

export const favorites = pgTable(
  'favorites',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    gameId: integer('game_id')
      .references(() => games.id, { onDelete: 'cascade' })
      .notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('favorites_unique_idx').on(table.userId, table.gameId),
  ],
);

export const notifications = pgTable(
  'notifications',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull(),
    message: text('message').notNull(),
    isRead: boolean('is_read').default(false).notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [
    index('notifications_user_idx').on(table.userId),
  ],
);

export const userRoles = pgTable('user_roles', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => profiles.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  role: text('role').default('player').notNull(), // player | admin
  grantedBy: text('granted_by').default('system').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const reports = pgTable(
  'reports',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => profiles.id, { onDelete: 'cascade' })
      .notNull(),
    gameId: integer('game_id').references(() => games.id, { onDelete: 'set null' }),
    category: text('category').default('bug').notNull(),
    description: text('description').notNull(),
    status: text('status').default('open').notNull(), // open | investigating | resolved | dismissed
    adminNote: text('admin_note').default('').notNull(),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('reports_status_idx').on(table.status),
  ],
);

export const siteSettings = pgTable('site_settings', {
  id: serial('id').primaryKey(),
  settingKey: text('setting_key').notNull().unique(),
  settingValue: text('setting_value').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const profilesRelations = relations(profiles, ({ many, one }) => ({
  scores: many(gameScores),
  sessions: many(gameSessions),
  achievements: many(userAchievements),
  favorites: many(favorites),
  notifications: many(notifications),
  roleRecord: one(userRoles, {
    fields: [profiles.id],
    references: [userRoles.userId],
  }),
}));

export const categoriesRelations = relations(categories, ({ many }) => ({
  games: many(games),
}));

export const gamesRelations = relations(games, ({ one, many }) => ({
  category: one(categories, {
    fields: [games.categoryId],
    references: [categories.id],
  }),
  scores: many(gameScores),
  challenges: many(dailyChallenges),
}));
