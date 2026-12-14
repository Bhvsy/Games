import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import {
  AchievementDef,
  ArcadeSaveData,
  DailyChallenge,
  LeaderboardRecord,
} from '../types/arcade';
import { GAME_CATALOG } from '../data/catalog';

export const STORAGE_KEY = 'bhvsy_arcade_v1';

export const DEFAULT_SAVE_DATA: ArcadeSaveData = {
  version: 1,
  xp: 0,
  level: 1,
  totalPlaytimeSec: 0,
  dailyStreak: 0,
  lastDailyDate: '',
  dailyCompletedDate: '',
  highScores: {},
  playCounts: {},
  favorites: [],
  recentlyPlayed: [],
  achievements: [],
  fastestReactionMs: null,
  bestAccuracyPct: null,
  settings: {
    muted: false,
    volume: 0.55,
    haptics: true,
    performanceMode: false,
    showFps: false,
    showVirtualControls: false,
  },
  updatedAtMs: Date.now(),
};

export interface RankTier {
  name: string;
  minLevel: number;
  accent: string;
}

export const RANK_TIERS: RankTier[] = [
  { name: 'Rookie', minLevel: 1, accent: '#94A3B8' },
  { name: 'Glitch Runner', minLevel: 3, accent: '#06B6D4' },
  { name: 'Mind Hacker', minLevel: 6, accent: '#8B5CF6' },
  { name: 'Arcade Architect', minLevel: 10, accent: '#10B981' },
  { name: 'Legend', minLevel: 15, accent: '#F59E0B' },
];

export function xpForLevel(level: number): number {
  return Math.floor(150 * Math.pow(level - 1, 1.35));
}

export function calculateLevelFromXp(xp: number): {
  level: number;
  rank: RankTier;
  currentLevelXp: number;
  nextLevelXp: number;
  progressPct: number;
} {
  let level = 1;
  while (level < 99 && xp >= xpForLevel(level + 1)) {
    level++;
  }
  const currentFloor = xpForLevel(level);
  const nextFloor = xpForLevel(level + 1);
  const progressPct = Math.min(
    100,
    Math.max(0, Math.round(((xp - currentFloor) / Math.max(1, nextFloor - currentFloor)) * 100))
  );
  let rank = RANK_TIERS[0];
  for (const tier of RANK_TIERS) {
    if (level >= tier.minLevel) rank = tier;
  }
  return {
    level,
    rank,
    currentLevelXp: xp - currentFloor,
    nextLevelXp: nextFloor - currentFloor,
    progressPct,
  };
}

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'first-blood',
    title: 'First Blood',
    description: 'Complete your very first game session in BHVSY ARCADE.',
    xpReward: 75,
    category: 'milestone',
    check: (d) => Object.values(d.playCounts).reduce((a, b) => a + b, 0) >= 1,
  },
  {
    id: 'explorer-5',
    title: 'Arcade Hopper',
    description: 'Play 5 different games from the catalog.',
    xpReward: 140,
    category: 'explorer',
    check: (d) => Object.keys(d.playCounts).filter((k) => d.playCounts[k] > 0).length >= 5,
  },
  {
    id: 'explorer-all',
    title: 'Catalog Mastery',
    description: 'Try 15 different games across the 33-game arcade library.',
    xpReward: 350,
    category: 'explorer',
    check: (d) => Object.keys(d.playCounts).filter((k) => d.playCounts[k] > 0).length >= 15,
  },
  {
    id: 'metro-500',
    title: 'Subway Phantom',
    description: 'Score 500 or higher in Neon Metro Dash.',
    xpReward: 120,
    category: 'skill',
    check: (d) => (d.highScores['neon-metro-dash'] ?? 0) >= 500,
  },
  {
    id: 'flappy-15',
    title: 'Zero-G Ace',
    description: 'Clear 15 laser gates in Gravity Pulse.',
    xpReward: 120,
    category: 'skill',
    check: (d) => (d.highScores['gravity-pulse'] ?? 0) >= 15,
  },
  {
    id: 'snake-200',
    title: 'Apex Serpent',
    description: 'Reach a score of 200+ in Hyper Snake X.',
    xpReward: 120,
    category: 'skill',
    check: (d) => (d.highScores['hyper-snake-x'] ?? 0) >= 200,
  },
  {
    id: 'blaster-boss',
    title: 'Starfield Slayer',
    description: 'Score 1,000+ points in Starfield Blaster.',
    xpReward: 150,
    category: 'skill',
    check: (d) => (d.highScores['starfield-blaster'] ?? 0) >= 1000,
  },
  {
    id: 'stroop-master',
    title: 'Stroop Master',
    description: 'Score 800+ in Stroop Glitch under shifting rules.',
    xpReward: 140,
    category: 'skill',
    check: (d) => (d.highScores['stroop-glitch'] ?? 0) >= 800,
  },
  {
    id: 'fast-reflex',
    title: 'Sub-260ms Reflex',
    description: 'Clock an average reaction speed under 260ms in a psychology game.',
    xpReward: 180,
    category: 'skill',
    check: (d, ctx) =>
      (d.fastestReactionMs !== null && d.fastestReactionMs <= 260) ||
      (ctx?.reactionMs !== undefined && ctx.reactionMs > 0 && ctx.reactionMs <= 260),
  },
  {
    id: 'memory-architect',
    title: 'Spatial Mind',
    description: 'Reach 500+ points in Phantom Memory Matrix.',
    xpReward: 140,
    category: 'skill',
    check: (d) => (d.highScores['phantom-memory'] ?? 0) >= 500,
  },
  {
    id: 'chronos-precision',
    title: 'Human Atomic Clock',
    description: 'Score 850+ precision points in Time Perception Paradox.',
    xpReward: 160,
    category: 'skill',
    check: (d) => (d.highScores['time-paradox'] ?? 0) >= 850,
  },
  {
    id: 'brick-shatter',
    title: 'Dopamine Shatter',
    description: 'Rack up 1,200+ points in Neon Brick Shatter.',
    xpReward: 130,
    category: 'skill',
    check: (d) => (d.highScores['neon-brick-shatter'] ?? 0) >= 1200,
  },
  {
    id: 'merge-1024',
    title: 'Binary Alchemist',
    description: 'Score 2,500+ points in 2048 Neon Merge.',
    xpReward: 150,
    category: 'skill',
    check: (d) => (d.highScores['neon-2048'] ?? 0) >= 2500,
  },
  {
    id: 'night-owl',
    title: 'Night Owl',
    description: 'Play an arcade session late at night (between 11 PM and 5 AM).',
    xpReward: 100,
    category: 'milestone',
    check: () => {
      const h = new Date().getHours();
      return h >= 23 || h < 5;
    },
  },
  {
    id: 'daily-victor',
    title: 'Daily Challenger',
    description: 'Complete a Daily Challenge mission.',
    xpReward: 150,
    category: 'daily',
    check: (d) => d.dailyStreak >= 1,
  },
  {
    id: 'rank-hacker',
    title: 'Mind Hacker Rank',
    description: 'Reach Level 6 across BHVSY ARCADE.',
    xpReward: 250,
    category: 'milestone',
    check: (d) => calculateLevelFromXp(d.xp).level >= 6,
  },
];

export function getTodayDateKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getYesterdayDateKey(): string {
  const dt = new Date(Date.now() - 86400000);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, '0');
  const d = String(dt.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

const DAILY_MISSION_POOL: { gameId: string; targetScore: number; label: string }[] = [
  { gameId: 'neon-tetris', targetScore: 1000, label: 'Score 1,000+ in Neon Tetris' },
  { gameId: 'neon-metro-dash', targetScore: 350, label: 'Score 350+ in Neon Metro Dash' },
  { gameId: 'cyber-pacman', targetScore: 800, label: 'Eat 800+ points in Pac-Maze Neon' },
  { gameId: 'hyper-snake-x', targetScore: 150, label: 'Reach 150+ points in Hyper Snake X' },
  { gameId: 'neon-2048', targetScore: 1500, label: 'Reach 1,500+ score in 2048 Neon Merge' },
  { gameId: 'dino-sprint', targetScore: 500, label: 'Run 500+ distance in Cyber Dino Sprint' },
  { gameId: 'gravity-pulse', targetScore: 10, label: 'Pass 10+ laser gates in Gravity Pulse' },
  { gameId: 'fruit-slicer', targetScore: 700, label: 'Slice 700+ points in Cyber Blade Slicer' },
  { gameId: 'stack-tower', targetScore: 800, label: 'Stack 800+ points in Hyper Stack Tower' },
  { gameId: 'neon-brick-shatter', targetScore: 800, label: 'Smash 800+ points in Neon Brick Shatter' },
  { gameId: 'starfield-blaster', targetScore: 600, label: 'Score 600+ in Starfield Blaster' },
  { gameId: 'stroop-glitch', targetScore: 500, label: 'Hit 500+ points in Stroop Glitch' },
];

export function getDailyChallenge(dateKey = getTodayDateKey()): DailyChallenge {
  let hash = 0;
  for (let i = 0; i < dateKey.length; i++) {
    hash = (hash * 31 + dateKey.charCodeAt(i)) >>> 0;
  }
  const mission = DAILY_MISSION_POOL[hash % DAILY_MISSION_POOL.length];
  const meta = GAME_CATALOG.find((g) => g.id === mission.gameId);
  return {
    dateKey,
    gameId: mission.gameId,
    gameTitle: meta?.title ?? mission.gameId,
    targetScore: mission.targetScore,
    description: mission.label,
    xpReward: 200,
  };
}

export function loadLocalSave(): ArcadeSaveData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SAVE_DATA };
    const parsed = JSON.parse(raw) as Partial<ArcadeSaveData>;
    return {
      ...DEFAULT_SAVE_DATA,
      ...parsed,
      settings: {
        ...DEFAULT_SAVE_DATA.settings,
        ...(parsed.settings || {}),
      },
      highScores: parsed.highScores && typeof parsed.highScores === 'object' ? parsed.highScores : {},
      playCounts: parsed.playCounts && typeof parsed.playCounts === 'object' ? parsed.playCounts : {},
      favorites: Array.isArray(parsed.favorites) ? parsed.favorites.slice(0, 40) : [],
      recentlyPlayed: Array.isArray(parsed.recentlyPlayed) ? parsed.recentlyPlayed.slice(0, 40) : [],
      achievements: Array.isArray(parsed.achievements) ? parsed.achievements.slice(0, 50) : [],
    };
  } catch {
    return { ...DEFAULT_SAVE_DATA };
  }
}

export function persistLocalSave(data: ArcadeSaveData): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors in restricted webviews
  }
}

export function exportSaveJson(data: ArcadeSaveData): string {
  return JSON.stringify(data, null, 2);
}

export function importSaveJson(raw: string): ArcadeSaveData {
  const parsed = JSON.parse(raw) as Partial<ArcadeSaveData>;
  if (!parsed || typeof parsed !== 'object' || parsed.version !== 1) {
    throw new Error('Invalid BHVSY ARCADE save file format (expected version 1).');
  }
  const merged: ArcadeSaveData = {
    ...DEFAULT_SAVE_DATA,
    ...parsed,
    settings: {
      ...DEFAULT_SAVE_DATA.settings,
      ...(parsed.settings || {}),
    },
    favorites: Array.isArray(parsed.favorites) ? parsed.favorites.filter((x) => typeof x === 'string').slice(0, 40) : [],
    recentlyPlayed: Array.isArray(parsed.recentlyPlayed) ? parsed.recentlyPlayed.filter((x) => typeof x === 'string').slice(0, 40) : [],
    achievements: Array.isArray(parsed.achievements) ? parsed.achievements.filter((x) => typeof x === 'string').slice(0, 50) : [],
    updatedAtMs: Date.now(),
  };
  merged.level = calculateLevelFromXp(merged.xp).level;
  persistLocalSave(merged);
  return merged;
}

// Sanitize & bound maps for Firestore blueprint constraints
function clampNumberMap(input: Record<string, number>, maxEntries: number): Record<string, number> {
  const out: Record<string, number> = {};
  const entries = Object.entries(input).slice(0, maxEntries);
  for (const [k, v] of entries) {
    if (/^[a-z0-9-]+$/.test(k) && typeof v === 'number' && Number.isFinite(v) && v >= 0) {
      out[k] = Math.round(v);
    }
  }
  return out;
}

export async function loadCloudProfile(uid: string): Promise<Partial<ArcadeSaveData> | null> {
  const path = `users/${uid}`;
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    if (!snap.exists()) return null;
    const d = snap.data();
    return {
      xp: typeof d.xp === 'number' ? d.xp : 0,
      level: typeof d.level === 'number' ? d.level : 1,
      totalPlaytimeSec: typeof d.totalPlaytimeSec === 'number' ? d.totalPlaytimeSec : 0,
      dailyStreak: typeof d.dailyStreak === 'number' ? d.dailyStreak : 0,
      lastDailyDate: typeof d.lastDailyDate === 'string' ? d.lastDailyDate : '',
      dailyCompletedDate: typeof d.dailyCompletedDate === 'string' ? d.dailyCompletedDate : '',
      highScores: (d.highScores as Record<string, number>) || {},
      playCounts: (d.playCounts as Record<string, number>) || {},
      favorites: Array.isArray(d.favorites) ? d.favorites : [],
      recentlyPlayed: Array.isArray(d.recentlyPlayed) ? d.recentlyPlayed : [],
      achievements: Array.isArray(d.achievements) ? d.achievements : [],
      settings: {
        ...DEFAULT_SAVE_DATA.settings,
        ...(d.settings || {}),
      },
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function syncCloudProfile(data: ArcadeSaveData): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;

  const path = `users/${user.uid}`;
  const docRef = doc(db, 'users', user.uid);
  const safeName = (user.displayName || 'Arcade Player').trim().slice(0, 60) || 'Arcade Player';
  const level = calculateLevelFromXp(data.xp).level;

  const basePayload: Record<string, unknown> = {
    uid: user.uid,
    displayName: safeName,
    xp: Math.min(100000000, Math.max(0, Math.round(data.xp))),
    level: Math.min(999, Math.max(1, level)),
    totalPlaytimeSec: Math.min(100000000, Math.max(0, Math.round(data.totalPlaytimeSec))),
    dailyStreak: Math.min(10000, Math.max(0, Math.round(data.dailyStreak))),
    lastDailyDate: (data.lastDailyDate || '').slice(0, 20),
    dailyCompletedDate: (data.dailyCompletedDate || '').slice(0, 20),
    highScores: clampNumberMap(data.highScores, 60),
    playCounts: clampNumberMap(data.playCounts, 60),
    favorites: data.favorites.slice(0, 40),
    recentlyPlayed: data.recentlyPlayed.slice(0, 40),
    achievements: data.achievements.slice(0, 50),
    settings: {
      muted: Boolean(data.settings.muted),
      volume: Number(data.settings.volume) || 0.55,
      haptics: Boolean(data.settings.haptics),
      performanceMode: Boolean(data.settings.performanceMode),
      showFps: Boolean(data.settings.showFps),
      showVirtualControls: Boolean(data.settings.showVirtualControls),
    },
    updatedAt: serverTimestamp(),
  };

  if (user.photoURL && user.photoURL.length <= 500) {
    basePayload.photoURL = user.photoURL;
  }

  try {
    const existing = await getDoc(docRef);
    if (!existing.exists()) {
      await setDoc(docRef, {
        ...basePayload,
        createdAt: serverTimestamp(),
      });
    } else {
      const existingData = existing.data();
      await setDoc(docRef, {
        ...basePayload,
        createdAt: existingData.createdAt,
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function submitLeaderboardScore(gameId: string, score: number, level: number): Promise<void> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return;
  if (!/^[a-z0-9-]+$/.test(gameId) || score <= 0) return;

  const entryId = `${gameId}_${user.uid}`;
  const path = `leaderboards/${entryId}`;
  const docRef = doc(db, 'leaderboards', entryId);
  const safeName = (user.displayName || 'Arcade Player').trim().slice(0, 60) || 'Arcade Player';
  const cleanScore = Math.min(1000000000, Math.max(0, Math.round(score)));
  const cleanLevel = Math.min(999, Math.max(1, Math.round(level)));

  try {
    const existing = await getDoc(docRef);
    if (!existing.exists()) {
      await setDoc(docRef, {
        uid: user.uid,
        displayName: safeName,
        gameId,
        score: cleanScore,
        level: cleanLevel,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const prev = existing.data();
      if (cleanScore > (typeof prev.score === 'number' ? prev.score : 0)) {
        await setDoc(docRef, {
          uid: user.uid,
          displayName: safeName,
          gameId,
          score: cleanScore,
          level: cleanLevel,
          createdAt: prev.createdAt,
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchGameLeaderboard(gameId: string): Promise<LeaderboardRecord[]> {
  const path = 'leaderboards';
  try {
    const q = query(
      collection(db, 'leaderboards'),
      where('gameId', '==', gameId),
      limit(30)
    );
    const snap = await getDocs(q);
    const rows: LeaderboardRecord[] = snap.docs.map((d) => {
      const data = d.data();
      return {
        id: d.id,
        uid: String(data.uid || ''),
        displayName: String(data.displayName || 'Player'),
        gameId: String(data.gameId || gameId),
        score: typeof data.score === 'number' ? data.score : 0,
        level: typeof data.level === 'number' ? data.level : 1,
      };
    });
    return rows.sort((a, b) => b.score - a.score).slice(0, 15);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export function mergeSaveData(local: ArcadeSaveData, cloud: Partial<ArcadeSaveData>): ArcadeSaveData {
  const highScores: Record<string, number> = { ...local.highScores };
  if (cloud.highScores) {
    for (const [k, v] of Object.entries(cloud.highScores)) {
      highScores[k] = Math.max(highScores[k] ?? 0, v);
    }
  }
  const playCounts: Record<string, number> = { ...local.playCounts };
  if (cloud.playCounts) {
    for (const [k, v] of Object.entries(cloud.playCounts)) {
      playCounts[k] = Math.max(playCounts[k] ?? 0, v);
    }
  }
  const xp = Math.max(local.xp, cloud.xp ?? 0);
  const favorites = Array.from(new Set([...(cloud.favorites ?? []), ...local.favorites])).slice(0, 40);
  const recentlyPlayed = Array.from(new Set([...local.recentlyPlayed, ...(cloud.recentlyPlayed ?? [])])).slice(0, 40);
  const achievements = Array.from(new Set([...(cloud.achievements ?? []), ...local.achievements])).slice(0, 50);

  return {
    ...local,
    xp,
    level: calculateLevelFromXp(xp).level,
    totalPlaytimeSec: Math.max(local.totalPlaytimeSec, cloud.totalPlaytimeSec ?? 0),
    dailyStreak: Math.max(local.dailyStreak, cloud.dailyStreak ?? 0),
    lastDailyDate: local.lastDailyDate || cloud.lastDailyDate || '',
    dailyCompletedDate: local.dailyCompletedDate || cloud.dailyCompletedDate || '',
    highScores,
    playCounts,
    favorites,
    recentlyPlayed,
    achievements,
    updatedAtMs: Date.now(),
  };
}
