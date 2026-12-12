export type Difficulty = 'easy' | 'medium' | 'hard';

export interface CategoryItem {
  id: number;
  slug: string;
  name: string;
  description: string;
  sortOrder: number;
}

export interface GameItem {
  id: number;
  slug: string;
  title: string;
  description: string;
  instructions: string;
  difficultyDefault: string;
  maxValidScore: number;
  maxPointsPerSecond: number;
  thumbnailUrl: string;
  isFeatured: boolean;
  isActive: boolean;
  playCount: number;
  createdAt: string;
  categoryId: number;
  categorySlug: string;
  categoryName: string;
}

export interface ProfileData {
  id: number;
  uid: string;
  email: string;
  username: string;
  avatarUrl: string;
  bio: string;
  totalScore: number;
  totalGamesPlayed: number;
  highestScore: number;
  rewardPoints: number;
  createdAt: string;
}

export interface LeaderboardEntry {
  rank: number;
  userId: number;
  username: string;
  avatarUrl: string;
  totalPoints: number;
  gamesPlayed: number;
  highestScore: number;
}

export interface DailyChallengeItem {
  id: number;
  challengeDate: string;
  gameId: number;
  gameSlug: string;
  gameTitle: string;
  categoryName: string;
  title: string;
  instructions: string;
  targetScore: number;
  rewardPoints: number;
  difficulty: string;
  userCompleted: boolean;
  userScore: number;
}

export interface AchievementItem {
  id: number;
  slug: string;
  title: string;
  description: string;
  points: number;
  ruleType: string;
  ruleTarget: number;
  unlocked: boolean;
  unlockedAt: string | null;
}

export interface RecentScoreItem {
  id: number;
  score: number;
  durationSeconds: number;
  difficulty: string;
  completed: boolean;
  createdAt: string;
  gameId: number;
  gameSlug: string;
  gameTitle: string;
  categoryName: string;
}

export interface NotificationItem {
  id: number;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export interface GameProps {
  difficulty: Difficulty;
  isPaused: boolean;
  soundEnabled: boolean;
  onScoreChange: (score: number) => void;
  onGameOver: (finalScore: number, completed?: boolean) => void;
  resetSignal: number;
}
