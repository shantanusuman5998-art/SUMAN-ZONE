import { eq, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  achievements,
  categories,
  dailyChallenges,
  games,
} from './schema.ts';

const SEED_CATEGORIES = [
  { slug: 'arcade', name: 'Arcade', description: 'Fast-paced reflexes, scoring combos, and endless runners.', sortOrder: 1 },
  { slug: 'puzzle', name: 'Puzzle', description: 'Spatial logic, tile merging, and deduction grids.', sortOrder: 2 },
  { slug: 'strategy', name: 'Strategy', description: 'Turn-based tactics, board mastery, and planning.', sortOrder: 3 },
  { slug: 'action', name: 'Action', description: 'High-tempo shooters, timing challenges, and dodge mechanics.', sortOrder: 4 },
  { slug: 'brain-games', name: 'Brain Games', description: 'Memory, pattern recognition, and cognitive speed drills.', sortOrder: 5 },
  { slug: 'classic-games', name: 'Classic Games', description: 'Timeless tabletop and parlor rulesets reimagined.', sortOrder: 6 },
];

export const SEED_GAMES = [
  {
    slug: 'snake',
    title: 'Snake',
    categorySlug: 'arcade',
    description: 'Navigate the grid, collect energy nodes, and extend your tail without colliding with walls or yourself.',
    instructions: 'Use Arrow keys or WASD (or on-screen D-pad on mobile) to steer. Collect glowing food cells to grow and earn bonus streak points.',
    difficultyDefault: 'medium',
    maxValidScore: 50000,
    maxPointsPerSecond: 120,
    thumbnailUrl: '',
    isFeatured: true,
  },
  {
    slug: 'puzzle-2048',
    title: '2048 Puzzle',
    categorySlug: 'puzzle',
    description: 'Slide numbered tiles on a 4×4 matrix to combine matching powers of two and reach the 2048 tile.',
    instructions: 'Use Arrow keys, WASD, or swipe gestures to shift all tiles. Equal adjacent numbers merge into their sum.',
    difficultyDefault: 'medium',
    maxValidScore: 150000,
    maxPointsPerSecond: 400,
    thumbnailUrl: '',
    isFeatured: true,
  },
  {
    slug: 'tic-tac-toe',
    title: 'Tic-Tac-Toe',
    categorySlug: 'classic-games',
    description: 'Challenge an adaptive tactical opponent across classic 3×3 or expanded tournament rounds.',
    instructions: 'Click or tap any empty square to place your mark. Align three in a row horizontally, vertically, or diagonally to win rounds.',
    difficultyDefault: 'medium',
    maxValidScore: 10000,
    maxPointsPerSecond: 150,
    thumbnailUrl: '',
    isFeatured: false,
  },
  {
    slug: 'minesweeper',
    title: 'Minesweeper',
    categorySlug: 'puzzle',
    description: 'Uncover safe sectors using numerical proximity clues while flagging hidden mines under time pressure.',
    instructions: 'Left-click to reveal a tile. Right-click (or toggle Flag Mode on touch devices) to mark suspected mines.',
    difficultyDefault: 'medium',
    maxValidScore: 25000,
    maxPointsPerSecond: 250,
    thumbnailUrl: '',
    isFeatured: false,
  },
  {
    slug: 'memory-match',
    title: 'Memory Card Matching',
    categorySlug: 'brain-games',
    description: 'Test visual recall by flipping symbol cards and clearing pairs in as few moves as possible.',
    instructions: 'Click two cards to reveal their glyphs. Matched pairs stay face-up; consecutive matches multiply your combo score.',
    difficultyDefault: 'medium',
    maxValidScore: 20000,
    maxPointsPerSecond: 200,
    thumbnailUrl: '',
    isFeatured: false,
  },
  {
    slug: 'sudoku',
    title: 'Sudoku',
    categorySlug: 'brain-games',
    description: 'Fill the 9×9 logic grid so every row, column, and 3×3 sub-box contains digits 1 through 9.',
    instructions: 'Select any editable cell and enter a digit 1–9 via keyboard or the number pad. Toggle Notes mode to pencil in candidates.',
    difficultyDefault: 'medium',
    maxValidScore: 30000,
    maxPointsPerSecond: 200,
    thumbnailUrl: '/src/assets/images/thumb_sudoku_puzzle_1797058431180.jpg',
    isFeatured: true,
  },
  {
    slug: 'flappy-sky',
    title: 'Flappy Sky',
    categorySlug: 'action',
    description: 'Thread your glider through shifting vertical barriers with crisp gravity physics and precision timing.',
    instructions: 'Press Space, Up Arrow, or tap anywhere on the canvas to thrust upward. Clear each gate to score points.',
    difficultyDefault: 'medium',
    maxValidScore: 25000,
    maxPointsPerSecond: 80,
    thumbnailUrl: '',
    isFeatured: false,
  },
  {
    slug: 'brick-breaker',
    title: 'Brick Breaker',
    categorySlug: 'arcade',
    description: 'Ricochet an energy orb off your paddle to shatter multi-tiered prism walls across escalating waves.',
    instructions: 'Move the paddle with Mouse, Left/Right arrows, or touch drag. Keep the ball in play and clear every brick.',
    difficultyDefault: 'medium',
    maxValidScore: 80000,
    maxPointsPerSecond: 250,
    thumbnailUrl: '/src/assets/images/thumb_brick_breaker_1797058431467.jpg',
    isFeatured: true,
  },
  {
    slug: 'space-shooter',
    title: 'Space Shooter',
    categorySlug: 'action',
    description: 'Pilot an interceptor through waves of alien drones and meteor storms with rapid plasma cannons.',
    instructions: 'Move with Arrow keys, WASD, or touch/mouse drag. Press Space or hold auto-fire to destroy incoming enemy squadrons.',
    difficultyDefault: 'medium',
    maxValidScore: 120000,
    maxPointsPerSecond: 350,
    thumbnailUrl: '/src/assets/images/thumb_space_shooter_1797058430113.jpg',
    isFeatured: true,
  },
  {
    slug: 'rock-paper-scissors',
    title: 'Rock Paper Scissors',
    categorySlug: 'classic-games',
    description: 'Outsmart the predictive arena bot in rapid-fire multi-round duels with streak multipliers.',
    instructions: 'Choose Rock, Paper, or Scissors before the round resolves. Build win streaks across 10-round matches to maximize your score.',
    difficultyDefault: 'medium',
    maxValidScore: 15000,
    maxPointsPerSecond: 300,
    thumbnailUrl: '',
    isFeatured: false,
  },
  {
    slug: 'chess',
    title: 'Chess Arena',
    categorySlug: 'strategy',
    description: 'Play full legal chess with castling, en passant, promotion, and a tactical AI evaluator.',
    instructions: 'Click a piece to inspect legal moves, then click a highlighted destination square. Capture opponent material and deliver checkmate.',
    difficultyDefault: 'medium',
    maxValidScore: 40000,
    maxPointsPerSecond: 300,
    thumbnailUrl: '/src/assets/images/thumb_chess_arena_1797058430585.jpg',
    isFeatured: true,
  },
  {
    slug: 'bubble-shooter',
    title: 'Bubble Shooter',
    categorySlug: 'arcade',
    description: 'Aim angled shots off side walls to cluster three or more matching orbs and clear the ceiling.',
    instructions: 'Aim with mouse or touch and click/tap to fire. Match 3+ same-colored bubbles to pop clusters and drop hanging orbs.',
    difficultyDefault: 'medium',
    maxValidScore: 90000,
    maxPointsPerSecond: 300,
    thumbnailUrl: '',
    isFeatured: false,
  },
  {
    slug: 'whack-a-mole',
    title: 'Whack-a-Mole',
    categorySlug: 'action',
    description: 'React fast to pop-up targets across a 3×3 kinetic grid before the 45-second clock expires.',
    instructions: 'Click or tap targets as soon as they appear. Golden targets award bonus points; avoid hitting decoy hazards.',
    difficultyDefault: 'medium',
    maxValidScore: 25000,
    maxPointsPerSecond: 250,
    thumbnailUrl: '',
    isFeatured: false,
  },
  {
    slug: 'pong',
    title: 'Neon Pong',
    categorySlug: 'classic-games',
    description: 'Defend your goal line in high-speed paddle rallies against an adaptive opponent.',
    instructions: 'Move your paddle vertically with W/S, Up/Down arrows, mouse, or touch. First to 7 points wins the match bonus.',
    difficultyDefault: 'medium',
    maxValidScore: 20000,
    maxPointsPerSecond: 200,
    thumbnailUrl: '',
    isFeatured: false,
  },
  {
    slug: 'typing-speed',
    title: 'Typing Speed Test',
    categorySlug: 'brain-games',
    description: 'Measure words-per-minute velocity and keystroke accuracy across curated technical and gaming passages.',
    instructions: 'Start typing the displayed passage immediately. Accuracy and raw WPM combine into your final verified score.',
    difficultyDefault: 'medium',
    maxValidScore: 30000,
    maxPointsPerSecond: 400,
    thumbnailUrl: '',
    isFeatured: false,
  },
];

const SEED_ACHIEVEMENTS = [
  {
    slug: 'first-game',
    title: 'First Game',
    description: 'Complete your first verified game session on SUMAN ZONE.',
    points: 50,
    ruleType: 'games_played',
    ruleTarget: 1,
  },
  {
    slug: 'ten-games',
    title: 'Arcade Regular',
    description: 'Complete 10 verified game sessions across any category.',
    points: 150,
    ruleType: 'games_played',
    ruleTarget: 10,
  },
  {
    slug: 'hundred-games',
    title: '100 Games Played',
    description: 'Log 100 completed games on your career record.',
    points: 500,
    ruleType: 'games_played',
    ruleTarget: 100,
  },
  {
    slug: 'high-scorer',
    title: 'High Scorer',
    description: 'Achieve a single-session verified score of 1,500 points or higher.',
    points: 200,
    ruleType: 'high_score',
    ruleTarget: 1500,
  },
  {
    slug: 'puzzle-master',
    title: 'Puzzle Master',
    description: 'Score 1,000+ points in any Puzzle or Brain Games title.',
    points: 250,
    ruleType: 'category_master',
    ruleTarget: 1000,
  },
  {
    slug: 'daily-champion',
    title: 'Daily Champion',
    description: 'Meet the target score on any Daily Challenge.',
    points: 300,
    ruleType: 'daily_challenge',
    ruleTarget: 1,
  },
  {
    slug: 'arcade-legend',
    title: 'Arcade Legend',
    description: 'Accumulate 10,000 total career points across all games.',
    points: 600,
    ruleType: 'total_score',
    ruleTarget: 10000,
  },
];

export function getTodayUtcDate(): string {
  return new Date().toISOString().slice(0, 10);
}

let seedPromise: Promise<void> | null = null;

export async function ensureDatabaseSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = runSeed().catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  await seedPromise;
}

async function runSeed(): Promise<void> {
  for (const cat of SEED_CATEGORIES) {
    await db
      .insert(categories)
      .values(cat)
      .onConflictDoNothing({ target: categories.slug });
  }

  const allCategories = await db.select().from(categories);
  const categoryMap = new Map(allCategories.map((c) => [c.slug, c.id]));

  for (const g of SEED_GAMES) {
    const categoryId = categoryMap.get(g.categorySlug);
    if (!categoryId) continue;

    await db
      .insert(games)
      .values({
        slug: g.slug,
        title: g.title,
        categoryId,
        description: g.description,
        instructions: g.instructions,
        difficultyDefault: g.difficultyDefault,
        maxValidScore: g.maxValidScore,
        maxPointsPerSecond: g.maxPointsPerSecond,
        thumbnailUrl: g.thumbnailUrl,
        isFeatured: g.isFeatured,
        isActive: true,
      })
      .onConflictDoNothing({ target: games.slug });
  }

  for (const ach of SEED_ACHIEVEMENTS) {
    await db
      .insert(achievements)
      .values(ach)
      .onConflictDoNothing({ target: achievements.slug });
  }

  await ensureDailyChallengesForDate(getTodayUtcDate());
}

export async function ensureDailyChallengesForDate(dateStr: string): Promise<void> {
  const existing = await db
    .select({ id: dailyChallenges.id })
    .from(dailyChallenges)
    .where(eq(dailyChallenges.challengeDate, dateStr))
    .limit(1);

  if (existing.length > 0) {
    return;
  }

  const activeGames = await db
    .select()
    .from(games)
    .where(eq(games.isActive, true))
    .orderBy(games.id);

  if (activeGames.length === 0) return;

  // Deterministic server selection based on date string
  let hash = 0;
  for (let i = 0; i < dateStr.length; i++) {
    hash = (hash * 31 + dateStr.charCodeAt(i)) >>> 0;
  }

  const selectedIndices = new Set<number>();
  let offset = 0;
  while (selectedIndices.size < Math.min(3, activeGames.length)) {
    selectedIndices.add((hash + offset * 5) % activeGames.length);
    offset++;
  }

  const challengeTemplates: Record<string, { target: number; reward: number; tip: string }> = {
    snake: { target: 350, reward: 150, tip: 'Reach 350 points without hitting a wall on Medium or Hard.' },
    'puzzle-2048': { target: 1500, reward: 180, tip: 'Merge tiles to surpass 1,500 points in a single board run.' },
    'tic-tac-toe': { target: 400, reward: 120, tip: 'Outscore the tactical bot across tournament rounds for 400+ pts.' },
    minesweeper: { target: 600, reward: 175, tip: 'Clear a minefield efficiently to achieve 600+ points.' },
    'memory-match': { target: 700, reward: 150, tip: 'Match pairs with minimal misses to score 700+ points.' },
    sudoku: { target: 900, reward: 220, tip: 'Complete a Sudoku grid cleanly to earn 900+ points.' },
    'flappy-sky': { target: 250, reward: 160, tip: 'Clear gates steadily to hit 250 points in Flappy Sky.' },
    'brick-breaker': { target: 900, reward: 180, tip: 'Shatter brick rows to reach 900 points before losing lives.' },
    'space-shooter': { target: 1200, reward: 200, tip: 'Eliminate incoming enemy waves to score 1,200+ points.' },
    'rock-paper-scissors': { target: 500, reward: 130, tip: 'Win streaks in a 10-round duel for 500+ points.' },
    chess: { target: 800, reward: 240, tip: 'Gain material advantage or checkmate the AI for 800+ points.' },
    'bubble-shooter': { target: 800, reward: 170, tip: 'Pop multi-bubble clusters to surpass 800 points.' },
    'whack-a-mole': { target: 650, reward: 150, tip: 'Hit targets swiftly to score 650+ points in 45 seconds.' },
    pong: { target: 600, reward: 140, tip: 'Win rallies against the AI to reach 600+ points.' },
    'typing-speed': { target: 850, reward: 175, tip: 'Type with high accuracy and speed to earn 850+ points.' },
  };

  for (const idx of selectedIndices) {
    const g = activeGames[idx];
    const tpl = challengeTemplates[g.slug] ?? {
      target: 500,
      reward: 150,
      tip: `Achieve at least 500 verified points in ${g.title}.`,
    };

    await db
      .insert(dailyChallenges)
      .values({
        challengeDate: dateStr,
        gameId: g.id,
        title: `${g.title} Daily Sprint`,
        instructions: tpl.tip,
        targetScore: tpl.target,
        rewardPoints: tpl.reward,
        difficulty: 'medium',
        isActive: true,
      })
      .onConflictDoNothing();
  }
}

export async function getPlatformStats() {
  const [gamesCount] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(games)
    .where(eq(games.isActive, true));

  const [playersCount] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(games); // placeholder replaced below

  void playersCount;
  return gamesCount?.count ?? 0;
}
