import 'dotenv/config';
import crypto from 'node:crypto';
import express from 'express';
import { z } from 'zod';
import { and, desc, eq } from 'drizzle-orm';
import { db, isDatabaseConfigured } from './db/index.ts';
import {
  categories,
  dailyChallenges,
  favorites,
  gameScores,
  games,
  notifications,
  profiles,
  reports,
  siteSettings,
} from './db/schema.ts';
import { ensureDatabaseSeeded } from './db/seed.ts';
import {
  claimInitialAdmin,
  getAdminOverviewData,
  getGameBySlug,
  getHomeSummary,
  getLeaderboard,
  getProfileRole,
  getTodayChallenges,
  getUserDashboardData,
  hasAnyAdmin,
  listGames,
  startGameSession,
  submitGameSessionScore,
  syncUserProfile,
} from './db/arcadeService.ts';
import { requireAuth, type AuthRequest } from './middleware/auth.ts';

export const app = express();
app.use(express.json({ limit: '1mb' }));

const GATE_SETTING_KEY = 'site_access_passcode_hash';
const GATE_SECRET_KEY = 'gate_signing_secret';
let cachedSigningSecret: string | null = null;

async function getGateSigningSecret(): Promise<string> {
  const envSecret = process.env['GATE_SIGNING_SECRET']?.trim();
  if (envSecret) return envSecret;

  if (cachedSigningSecret) return cachedSigningSecret;

  if (isDatabaseConfigured()) {
    try {
      const existing = await db
        .select({ settingValue: siteSettings.settingValue })
        .from(siteSettings)
        .where(eq(siteSettings.settingKey, GATE_SECRET_KEY))
        .limit(1);
      if (existing[0]?.settingValue) {
        cachedSigningSecret = existing[0].settingValue;
        return cachedSigningSecret;
      }

      const generated = crypto.randomBytes(32).toString('hex');
      await db
        .insert(siteSettings)
        .values({ settingKey: GATE_SECRET_KEY, settingValue: generated })
        .onConflictDoNothing({ target: siteSettings.settingKey });

      const confirmed = await db
        .select({ settingValue: siteSettings.settingValue })
        .from(siteSettings)
        .where(eq(siteSettings.settingKey, GATE_SECRET_KEY))
        .limit(1);

      cachedSigningSecret = confirmed[0]?.settingValue ?? generated;
      return cachedSigningSecret;
    } catch {
      // Fallback if DB is not yet migrated
    }
  }

  const envPass = process.env['SITE_ACCESS_PASSCODE']?.trim();
  if (envPass) {
    cachedSigningSecret = crypto
      .createHash('sha256')
      .update(`gate-hmac:${envPass}:${process.env['VERCEL_PROJECT_ID'] ?? ''}`)
      .digest('hex');
    return cachedSigningSecret;
  }

  cachedSigningSecret = crypto.randomBytes(32).toString('hex');
  return cachedSigningSecret;
}

function hashPasscode(passcode: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(passcode, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPasscodeHash(passcode: string, stored: string): boolean {
  const parts = stored.split(':');
  if (parts.length !== 2) return false;
  const [salt, hashHex] = parts;
  const derived = crypto.scryptSync(passcode, salt, 64);
  const storedBuf = Buffer.from(hashHex, 'hex');
  if (derived.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(derived, storedBuf);
}

function constantTimeCompareStrings(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

async function getStoredPasscodeHash(): Promise<string | null> {
  if (!isDatabaseConfigured()) return null;
  const rows = await db
    .select({ settingValue: siteSettings.settingValue })
    .from(siteSettings)
    .where(eq(siteSettings.settingKey, GATE_SETTING_KEY))
    .limit(1);
  return rows[0]?.settingValue ?? null;
}

async function isGateConfigured(): Promise<boolean> {
  const envPass = process.env['SITE_ACCESS_PASSCODE']?.trim();
  if (envPass) return true;
  if (!isDatabaseConfigured()) return false;
  const dbHash = await getStoredPasscodeHash();
  return Boolean(dbHash);
}

async function verifySitePasscode(passcode: string): Promise<boolean> {
  const envPass = process.env['SITE_ACCESS_PASSCODE']?.trim();
  if (envPass) {
    return constantTimeCompareStrings(passcode, envPass);
  }
  const dbHash = await getStoredPasscodeHash();
  if (!dbHash) return false;
  return verifyPasscodeHash(passcode, dbHash);
}

async function signGateToken(email: string): Promise<string> {
  const secret = await getGateSigningSecret();
  const payload = Buffer.from(
    JSON.stringify({
      email,
      exp: Date.now() + 12 * 60 * 60 * 1000,
    }),
  ).toString('base64url');
  const sig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

async function verifyGateToken(token: string): Promise<{ email: string; exp: number } | null> {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const secret = await getGateSigningSecret();
  const expectedSig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
  if (!constantTimeCompareStrings(sig, expectedSig)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
      email?: string;
      exp?: number;
    };
    if (!parsed.email || !parsed.exp || Date.now() > parsed.exp) return null;
    if (!parsed.email.toLowerCase().includes('sumanzone')) return null;
    return { email: parsed.email, exp: parsed.exp };
  } catch {
    return null;
  }
}

const requireSiteGate = async (req: AuthRequest, res: express.Response, next: express.NextFunction) => {
  const gateHeader = req.headers['x-gate-token'];
  const token = typeof gateHeader === 'string' ? gateHeader.trim() : '';
  if (!token) {
    res.status(401).json({ error: 'SUMAN ZONE member access verification required.' });
    return;
  }
  const verified = await verifyGateToken(token);
  if (!verified) {
    res.status(401).json({ error: 'Member access session expired or invalid. Please sign in again.' });
    return;
  }
  next();
};

// Simple per-user sliding-window rate limiter for score submissions
const scoreRateMap = new Map<string, number[]>();
function isScoreSubmissionRateLimited(uid: string): boolean {
  const now = Date.now();
  const windowMs = 60_000;
  const maxPerMinute = 15;
  const timestamps = (scoreRateMap.get(uid) ?? []).filter((t) => now - t < windowMs);
  if (timestamps.length >= maxPerMinute) {
    scoreRateMap.set(uid, timestamps);
    return true;
  }
  timestamps.push(now);
  scoreRateMap.set(uid, timestamps);
  return false;
}

const requireAdmin = async (req: AuthRequest, res: express.Response, next: express.NextFunction) => {
  if (!req.user) {
    res.status(401).json({ error: 'Unauthorized' });
    return;
  }
  try {
    const { profile, role } = await syncUserProfile(
      req.user.uid,
      req.user.email ?? '',
      req.user.name,
      req.user.picture,
    );
    if (role !== 'admin') {
      res.status(403).json({ error: 'Forbidden: Admin privileges required.' });
      return;
    }
    (req as AuthRequest & { profileId?: number }).profileId = profile.id;
    next();
  } catch (error) {
    console.error('Admin check error:', error);
    res.status(500).json({ error: 'Failed to verify administrator permissions.' });
  }
};

// Public Gate Status & Verification (strictly no secrets leaked)
app.get('/api/gate/status', async (_req, res) => {
  try {
    const dbReady = isDatabaseConfigured();
    const envPassSet = Boolean(process.env['SITE_ACCESS_PASSCODE']?.trim());
    if (!dbReady && !envPassSet) {
      res.json({
        configured: false,
        dbConfigured: false,
        error: 'Database environment variables (DATABASE_URL or SQL_HOST) are not configured on this deployment.',
      });
      return;
    }
    const configured = await isGateConfigured();
    res.json({ configured, dbConfigured: dbReady });
  } catch (error) {
    console.error('Gate status check failed:', error);
    res.status(500).json({
      configured: false,
      dbConfigured: isDatabaseConfigured(),
      error: 'Database connection failed. Check your database credentials and network access.',
    });
  }
});

// One-time first-run passcode setup (only succeeds when env var & DB hash are both unset)
app.post('/api/gate/setup', async (req, res) => {
  try {
    const envPass = process.env['SITE_ACCESS_PASSCODE']?.trim();
    if (envPass) {
      res.status(409).json({ error: 'Access password is already configured via environment secrets.' });
      return;
    }
    if (!isDatabaseConfigured()) {
      res.status(503).json({
        error: 'Database is not configured. Add DATABASE_URL (or SQL_HOST/SQL_USER/SQL_PASSWORD/SQL_DB_NAME) and SITE_ACCESS_PASSCODE in environment variables.',
      });
      return;
    }

    const schema = z.object({
      password: z.string().min(4).max(128),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Password must be between 4 and 128 characters.' });
      return;
    }

    const existing = await getStoredPasscodeHash();
    if (existing) {
      res.status(409).json({ error: 'Access password has already been initialized.' });
      return;
    }

    const hashed = hashPasscode(parsed.data.password);
    const inserted = await db
      .insert(siteSettings)
      .values({ settingKey: GATE_SETTING_KEY, settingValue: hashed })
      .onConflictDoNothing({ target: siteSettings.settingKey })
      .returning();

    if (inserted.length === 0) {
      res.status(409).json({ error: 'Access password has already been initialized.' });
      return;
    }

    res.status(201).json({ ok: true });
  } catch (error) {
    console.error('Gate setup failed:', error);
    res.status(500).json({ error: 'Failed to initialize access password.' });
  }
});

// Verify sumanzone email ID + shared access password
app.post('/api/gate/verify', async (req, res) => {
  try {
    const schema = z.object({
      email: z.string().trim().email('Please enter a valid email address.'),
      password: z.string().min(1, 'Password is required.'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid credentials format.' });
      return;
    }

    const emailLower = parsed.data.email.toLowerCase();
    if (!emailLower.includes('sumanzone')) {
      res.status(400).json({ error: 'Email ID must include "sumanzone" to enter SUMAN ZONE.' });
      return;
    }

    const configured = await isGateConfigured();
    if (!configured) {
      res.status(428).json({ error: 'Access password has not been configured yet.' });
      return;
    }

    const valid = await verifySitePasscode(parsed.data.password);
    if (!valid) {
      res.status(401).json({ error: 'Invalid access password.' });
      return;
    }

    const gateToken = await signGateToken(parsed.data.email);
    res.json({ gateToken, gateEmail: parsed.data.email });
  } catch (error) {
    console.error('Gate verify failed:', error);
    res.status(500).json({ error: 'Failed to verify credentials.' });
  }
});

// Protected platform summary
app.get('/api/stats', requireAuth, requireSiteGate, async (_req, res) => {
  try {
    const summary = await getHomeSummary();
    res.json(summary);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to load summary';
    res.status(500).json({ error: message });
  }
});

// Categories list
app.get('/api/categories', requireAuth, requireSiteGate, async (_req, res) => {
  try {
    await ensureDatabaseSeeded();
    const rows = await db.select().from(categories).orderBy(categories.sortOrder, categories.id);
    res.json({ categories: rows });
  } catch (error) {
    console.error('Categories error:', error);
    res.status(500).json({ error: 'Failed to load categories.' });
  }
});

// Games catalog
app.get('/api/games', requireAuth, requireSiteGate, async (req: AuthRequest, res) => {
  try {
    const search = typeof req.query['search'] === 'string' ? req.query['search'] : undefined;
    const category = typeof req.query['category'] === 'string' ? req.query['category'] : undefined;
    const sortParam = typeof req.query['sort'] === 'string' ? req.query['sort'] : 'popular';
    const sort = sortParam === 'newest' || sortParam === 'title' ? sortParam : 'popular';
    const wantAll = req.query['includeInactive'] === 'true';

    let includeInactive = false;
    if (wantAll && req.user) {
      const { role } = await syncUserProfile(req.user.uid, req.user.email ?? '');
      includeInactive = role === 'admin';
    }

    const rows = await listGames({ search, category, sort, includeInactive });
    res.json({ games: rows });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to fetch games';
    res.status(500).json({ error: message });
  }
});

// Single game detail + top scores
app.get('/api/games/:slug', requireAuth, requireSiteGate, async (req: AuthRequest, res) => {
  try {
    const { profile } = await syncUserProfile(
      req.user!.uid,
      req.user!.email ?? '',
      req.user!.name,
      req.user!.picture,
    );

    const detail = await getGameBySlug(req.params['slug'], profile.id);
    if (!detail) {
      res.status(404).json({ error: 'Game not found.' });
      return;
    }
    res.json(detail);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to load game';
    res.status(500).json({ error: message });
  }
});

// Leaderboard
app.get('/api/leaderboard', requireAuth, requireSiteGate, async (req, res) => {
  try {
    const scopeParam = typeof req.query['scope'] === 'string' ? req.query['scope'] : 'global';
    const scope =
      scopeParam === 'weekly' || scopeParam === 'monthly' || scopeParam === 'game'
        ? scopeParam
        : 'global';
    const gameSlug = typeof req.query['gameSlug'] === 'string' ? req.query['gameSlug'] : undefined;
    const page = Number(req.query['page'] ?? 1) || 1;
    const pageSize = Number(req.query['pageSize'] ?? 20) || 20;

    const data = await getLeaderboard({ scope, gameSlug, page, pageSize });
    res.json(data);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to load leaderboard';
    res.status(500).json({ error: message });
  }
});

// Daily Challenges
app.get('/api/challenges/today', requireAuth, requireSiteGate, async (req: AuthRequest, res) => {
  try {
    const { profile } = await syncUserProfile(
      req.user!.uid,
      req.user!.email ?? '',
      req.user!.name,
      req.user!.picture,
    );
    const data = await getTodayChallenges(profile.id);
    res.json(data);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to load daily challenges';
    res.status(500).json({ error: message });
  }
});

// Auth Sync
app.post('/api/auth/sync', requireAuth, async (req: AuthRequest, res) => {
  try {
    const uid = req.user!.uid;
    const email = req.user!.email ?? '';
    const { profile, role } = await syncUserProfile(
      uid,
      email,
      req.user!.name,
      req.user!.picture,
    );
    const adminExists = await hasAnyAdmin();
    res.json({ profile, role, adminBootstrapAvailable: !adminExists });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Auth sync failed';
    res.status(500).json({ error: message });
  }
});

// Profile Update
const profileUpdateSchema = z.object({
  username: z.string().trim().min(3).max(24).regex(/^[a-zA-Z0-9_-]+$/),
  bio: z.string().trim().max(240).optional().default(''),
  avatarUrl: z
    .string()
    .trim()
    .max(500)
    .refine((val) => val === '' || val.startsWith('/src/assets/') || val.startsWith('https://'), {
      message: 'Invalid avatar URL',
    })
    .optional(),
});

app.patch('/api/profile', requireAuth, requireSiteGate, async (req: AuthRequest, res) => {
  try {
    const parsed = profileUpdateSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid profile input' });
      return;
    }

    const { profile } = await syncUserProfile(req.user!.uid, req.user!.email ?? '');
    const conflict = await db
      .select({ id: profiles.id })
      .from(profiles)
      .where(eq(profiles.username, parsed.data.username))
      .limit(1);

    if (conflict.length > 0 && conflict[0].id !== profile.id) {
      res.status(409).json({ error: 'Username is already taken.' });
      return;
    }

    const [updated] = await db
      .update(profiles)
      .set({
        username: parsed.data.username,
        bio: parsed.data.bio,
        ...(parsed.data.avatarUrl !== undefined ? { avatarUrl: parsed.data.avatarUrl } : {}),
        updatedAt: new Date(),
      })
      .where(eq(profiles.id, profile.id))
      .returning();

    res.json({ profile: updated });
  } catch (error) {
    console.error('Profile update failed:', error);
    res.status(500).json({ error: 'Failed to update profile.' });
  }
});

// User Dashboard
app.get('/api/dashboard', requireAuth, requireSiteGate, async (req: AuthRequest, res) => {
  try {
    const { profile, role } = await syncUserProfile(
      req.user!.uid,
      req.user!.email ?? '',
      req.user!.name,
      req.user!.picture,
    );
    const data = await getUserDashboardData(profile.id);
    res.json({ ...data, role });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to load dashboard';
    res.status(500).json({ error: message });
  }
});

// Toggle Favorite
app.post('/api/favorites/toggle', requireAuth, requireSiteGate, async (req: AuthRequest, res) => {
  try {
    const bodySchema = z.object({ gameId: z.number().int().positive() });
    const parsed = bodySchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid gameId' });
      return;
    }

    const { profile } = await syncUserProfile(req.user!.uid, req.user!.email ?? '');
    const existing = await db
      .select({ id: favorites.id })
      .from(favorites)
      .where(and(eq(favorites.userId, profile.id), eq(favorites.gameId, parsed.data.gameId)))
      .limit(1);

    if (existing.length > 0) {
      await db.delete(favorites).where(eq(favorites.id, existing[0].id));
      res.json({ isFavorite: false });
      return;
    }

    await db.insert(favorites).values({ userId: profile.id, gameId: parsed.data.gameId });
    res.json({ isFavorite: true });
  } catch (error) {
    console.error('Favorite toggle error:', error);
    res.status(500).json({ error: 'Failed to update favorite.' });
  }
});

// Mark notifications read
app.post('/api/notifications/read', requireAuth, requireSiteGate, async (req: AuthRequest, res) => {
  try {
    const { profile } = await syncUserProfile(req.user!.uid, req.user!.email ?? '');
    await db
      .update(notifications)
      .set({ isRead: true })
      .where(eq(notifications.userId, profile.id));
    res.json({ ok: true });
  } catch (error) {
    console.error('Notifications read error:', error);
    res.status(500).json({ error: 'Failed to mark notifications read.' });
  }
});

// Start Game Session
app.post('/api/sessions/start', requireAuth, requireSiteGate, async (req: AuthRequest, res) => {
  try {
    const schema = z.object({
      gameId: z.number().int().positive(),
      difficulty: z.enum(['easy', 'medium', 'hard']).default('medium'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid session start parameters.' });
      return;
    }

    const { profile } = await syncUserProfile(req.user!.uid, req.user!.email ?? '');
    const session = await startGameSession(profile.id, parsed.data.gameId, parsed.data.difficulty);
    if (!session) {
      res.status(404).json({ error: 'Game unavailable or disabled.' });
      return;
    }
    res.json({
      sessionToken: session.sessionToken,
      startedAt: session.startedAt,
      expiresAt: session.expiresAt,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to start session';
    res.status(500).json({ error: message });
  }
});

// Submit Verified Score
app.post('/api/sessions/submit', requireAuth, requireSiteGate, async (req: AuthRequest, res) => {
  try {
    if (isScoreSubmissionRateLimited(req.user!.uid)) {
      res.status(429).json({ error: 'Rate limit exceeded. Please wait before submitting another score.' });
      return;
    }

    const schema = z.object({
      sessionToken: z.string().min(16).max(128),
      score: z.number().int().min(0).max(1_000_000),
      completed: z.boolean().default(true),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid score submission payload.' });
      return;
    }

    const { profile } = await syncUserProfile(req.user!.uid, req.user!.email ?? '');
    const result = await submitGameSessionScore({
      userId: profile.id,
      sessionToken: parsed.data.sessionToken,
      score: parsed.data.score,
      completed: parsed.data.completed,
    });

    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }

    res.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to submit score';
    res.status(500).json({ error: message });
  }
});

// Submit Game Issue Report
app.post('/api/reports', requireAuth, requireSiteGate, async (req: AuthRequest, res) => {
  try {
    const schema = z.object({
      gameId: z.number().int().positive().nullable().optional(),
      category: z.enum(['bug', 'score_issue', 'ui_feedback', 'other']).default('bug'),
      description: z.string().trim().min(10).max(1000),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Please provide at least 10 characters describing the issue.' });
      return;
    }

    const { profile } = await syncUserProfile(req.user!.uid, req.user!.email ?? '');
    const [report] = await db
      .insert(reports)
      .values({
        userId: profile.id,
        gameId: parsed.data.gameId ?? null,
        category: parsed.data.category,
        description: parsed.data.description,
      })
      .returning();

    res.status(201).json({ report });
  } catch (error) {
    console.error('Report creation error:', error);
    res.status(500).json({ error: 'Failed to submit report.' });
  }
});

// First-run atomic admin claim (locks permanently once any admin exists)
app.post('/api/admin/claim-bootstrap', requireAuth, requireSiteGate, async (req: AuthRequest, res) => {
  try {
    const { profile } = await syncUserProfile(req.user!.uid, req.user!.email ?? '');
    const claimed = await claimInitialAdmin(profile.id);
    if (!claimed) {
      res.status(409).json({ error: 'An administrator account has already been claimed.' });
      return;
    }
    const role = await getProfileRole(profile.id);
    res.json({ ok: true, role });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Claim failed';
    res.status(500).json({ error: message });
  }
});

// Admin Overview
app.get('/api/admin/overview', requireAuth, requireSiteGate, requireAdmin, async (_req, res) => {
  try {
    const data = await getAdminOverviewData();
    res.json(data);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Failed to load admin overview';
    res.status(500).json({ error: message });
  }
});

// Admin Add Game
app.post('/api/admin/games', requireAuth, requireSiteGate, requireAdmin, async (req, res) => {
  try {
    const schema = z.object({
      slug: z.string().trim().min(2).max(50).regex(/^[a-z0-9-]+$/),
      title: z.string().trim().min(2).max(80),
      categoryId: z.number().int().positive(),
      description: z.string().trim().min(10).max(500),
      instructions: z.string().trim().min(10).max(500),
      difficultyDefault: z.enum(['easy', 'medium', 'hard']).default('medium'),
      maxValidScore: z.number().int().min(100).max(1_000_000).default(50000),
      maxPointsPerSecond: z.number().int().min(10).max(5000).default(300),
      isFeatured: z.boolean().default(false),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid game data' });
      return;
    }

    const [created] = await db.insert(games).values(parsed.data).returning();
    res.status(201).json({ game: created });
  } catch (error) {
    console.error('Admin create game error:', error);
    res.status(500).json({ error: 'Failed to create game.' });
  }
});

// Admin Edit / Toggle Game
app.patch('/api/admin/games/:id', requireAuth, requireSiteGate, requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params['id']);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid game ID' });
      return;
    }
    const schema = z.object({
      title: z.string().trim().min(2).max(80).optional(),
      description: z.string().trim().min(10).max(500).optional(),
      instructions: z.string().trim().min(10).max(500).optional(),
      difficultyDefault: z.enum(['easy', 'medium', 'hard']).optional(),
      maxValidScore: z.number().int().min(100).max(1_000_000).optional(),
      isFeatured: z.boolean().optional(),
      isActive: z.boolean().optional(),
      categoryId: z.number().int().positive().optional(),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid game update payload' });
      return;
    }

    const [updated] = await db
      .update(games)
      .set({ ...parsed.data, updatedAt: new Date() })
      .where(eq(games.id, id))
      .returning();

    if (!updated) {
      res.status(404).json({ error: 'Game not found' });
      return;
    }
    res.json({ game: updated });
  } catch (error) {
    console.error('Admin update game error:', error);
    res.status(500).json({ error: 'Failed to update game.' });
  }
});

// Admin Manage Categories
app.post('/api/admin/categories', requireAuth, requireSiteGate, requireAdmin, async (req, res) => {
  try {
    const schema = z.object({
      slug: z.string().trim().min(2).max(40).regex(/^[a-z0-9-]+$/),
      name: z.string().trim().min(2).max(50),
      description: z.string().trim().max(250).default(''),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid category payload' });
      return;
    }
    const [created] = await db.insert(categories).values(parsed.data).returning();
    res.status(201).json({ category: created });
  } catch (error) {
    console.error('Admin category error:', error);
    res.status(500).json({ error: 'Failed to create category.' });
  }
});

// Admin Manage Daily Challenges
app.post('/api/admin/challenges', requireAuth, requireSiteGate, requireAdmin, async (req, res) => {
  try {
    const schema = z.object({
      challengeDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
      gameId: z.number().int().positive(),
      title: z.string().trim().min(3).max(80),
      instructions: z.string().trim().min(10).max(300),
      targetScore: z.number().int().min(50).max(500_000),
      rewardPoints: z.number().int().min(25).max(5000),
      difficulty: z.enum(['easy', 'medium', 'hard']).default('medium'),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: parsed.error.issues[0]?.message ?? 'Invalid challenge payload' });
      return;
    }
    const [created] = await db
      .insert(dailyChallenges)
      .values(parsed.data)
      .onConflictDoUpdate({
        target: [dailyChallenges.challengeDate, dailyChallenges.gameId],
        set: {
          title: parsed.data.title,
          instructions: parsed.data.instructions,
          targetScore: parsed.data.targetScore,
          rewardPoints: parsed.data.rewardPoints,
          difficulty: parsed.data.difficulty,
          isActive: true,
        },
      })
      .returning();
    res.status(201).json({ challenge: created });
  } catch (error) {
    console.error('Admin challenge error:', error);
    res.status(500).json({ error: 'Failed to save challenge.' });
  }
});

// Admin Update Report
app.patch('/api/admin/reports/:id', requireAuth, requireSiteGate, requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params['id']);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid report ID' });
      return;
    }
    const schema = z.object({
      status: z.enum(['open', 'investigating', 'resolved', 'dismissed']),
      adminNote: z.string().trim().max(500).default(''),
    });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid report update' });
      return;
    }
    const [updated] = await db
      .update(reports)
      .set({ ...parsed.data, updatedAt: new Date() })
      .where(eq(reports.id, id))
      .returning();
    res.json({ report: updated });
  } catch (error) {
    console.error('Admin report update error:', error);
    res.status(500).json({ error: 'Failed to update report.' });
  }
});

// Admin Review Flagged Anomaly
app.patch('/api/admin/anomalies/:id', requireAuth, requireSiteGate, requireAdmin, async (req, res) => {
  try {
    const id = Number(req.params['id']);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'Invalid score ID' });
      return;
    }
    const schema = z.object({ action: z.enum(['dismiss_flag', 'remove_score']) });
    const parsed = schema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'Invalid action' });
      return;
    }

    if (parsed.data.action === 'remove_score') {
      await db.delete(gameScores).where(eq(gameScores.id, id));
      res.json({ ok: true, removed: true });
      return;
    }

    await db
      .update(gameScores)
      .set({ isFlagged: false, flagReason: 'Cleared by admin' })
      .where(eq(gameScores.id, id));
    res.json({ ok: true, removed: false });
  } catch (error) {
    console.error('Admin anomaly review error:', error);
    res.status(500).json({ error: 'Failed to process anomaly.' });
  }
});

void desc;
