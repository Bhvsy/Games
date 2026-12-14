import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import {
  Award,
  Flame,
  LogIn,
  LogOut,
  Play,
  Search,
  Settings,
  Shuffle,
  Sparkles,
  Star,
  Trophy,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { auth, signInWithGoogle, signOutUser } from './firebase';
import { GAME_CATALOG, getGameById } from './data/catalog';
import { soundEngine } from './engine/audio';
import {
  ACHIEVEMENTS,
  calculateLevelFromXp,
  DEFAULT_SAVE_DATA,
  getDailyChallenge,
  getTodayDateKey,
  getYesterdayDateKey,
  loadCloudProfile,
  loadLocalSave,
  mergeSaveData,
  persistLocalSave,
  submitLeaderboardScore,
  syncCloudProfile,
} from './engine/storage';
import {
  ArcadeSaveData,
  ArcadeSettings,
  FilterCategory,
  GameMeta,
  GameOverPayload,
  PlayerViewMode,
  SortOption,
} from './types/arcade';
import { ErrorBoundary } from './components/ErrorBoundary';
import { GameThumbnailSvg } from './components/GameThumbnailSvg';
import { GameStagePlayer } from './components/GameStagePlayer';
import { CreatorSpotlight } from './components/CreatorSpotlight';
import {
  AchievementsModal,
  AiCoachModal,
  LeaderboardModal,
  SettingsModal,
} from './components/ArcadeModals';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';

interface ToastItem {
  id: number;
  text: string;
}

const CATEGORY_TABS: { id: FilterCategory; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'arcade', label: 'Arcade' },
  { id: 'psychological', label: 'Psychological' },
  { id: 'satisfying', label: 'Satisfying' },
  { id: 'strategy', label: 'Strategy' },
  { id: 'favorites', label: 'Favorites' },
  { id: 'recent', label: 'Recent' },
];

export default function App() {
  const [saveData, setSaveData] = useState<ArcadeSaveData>(() => loadLocalSave());
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [activeGameId, setActiveGameId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<PlayerViewMode>('standard');

  // Discovery controls
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<FilterCategory>('all');
  const [sortBy, setSortBy] = useState<SortOption>('featured');

  // Modals
  const [showAchievements, setShowAchievements] = useState(false);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [showAiCoach, setShowAiCoach] = useState(false);
  const [showSettings, setShowSettings] = useState(false);

  // Toasts
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const toastCounter = useRef(0);
  const cloudSyncTimer = useRef<number | null>(null);

  const pushToast = useCallback((text: string) => {
    const id = ++toastCounter.current;
    setToasts((prev) => [...prev.slice(-3), { id, text }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3800);
  }, []);

  // Configure audio engine whenever settings change
  useEffect(() => {
    soundEngine.configure({
      muted: saveData.settings.muted,
      volume: saveData.settings.volume,
      haptics: saveData.settings.haptics,
    });
  }, [saveData.settings]);

  // Auto-detect coarse touch devices to enable virtual controls gently on first visit
  useEffect(() => {
    const hasTouch = window.matchMedia?.('(pointer: coarse)').matches;
    if (hasTouch && !localStorage.getItem('bhvsy_touch_checked')) {
      localStorage.setItem('bhvsy_touch_checked', '1');
      setSaveData((prev) => {
        const next = { ...prev, settings: { ...prev.settings, showVirtualControls: true } };
        persistLocalSave(next);
        return next;
      });
    }
  }, []);

  // Persist saveData locally + debounced Firestore cloud sync when signed in
  const commitSave = useCallback(
    (updater: (prev: ArcadeSaveData) => ArcadeSaveData) => {
      setSaveData((prev) => {
        const next = updater(prev);
        persistLocalSave(next);
        if (auth.currentUser?.emailVerified) {
          if (cloudSyncTimer.current) window.clearTimeout(cloudSyncTimer.current);
          cloudSyncTimer.current = window.setTimeout(() => {
            syncCloudProfile(next).catch((err) => {
              console.error('Cloud sync failed:', err);
            });
          }, 1200);
        }
        return next;
      });
    },
    []
  );

  // Subscribe to Firebase Auth & merge cloud profile on sign-in
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      setUser(fbUser);
      setAuthReady(true);
      if (fbUser) {
        try {
          const cloud = await loadCloudProfile(fbUser.uid);
          if (cloud) {
            setSaveData((local) => {
              const merged = mergeSaveData(local, cloud);
              persistLocalSave(merged);
              return merged;
            });
          } else if (fbUser.emailVerified) {
            await syncCloudProfile(loadLocalSave());
          }
        } catch (err) {
          console.error('Failed loading cloud profile:', err);
        }
      }
    });
    return () => {
      unsub();
      if (cloudSyncTimer.current) window.clearTimeout(cloudSyncTimer.current);
    };
  }, []);

  const handleSignIn = async () => {
    try {
      const cred = await signInWithGoogle();
      pushToast(`Signed in as ${cred.user.displayName || 'Player'} — Cloud saves active.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign-in cancelled.';
      if (!msg.includes('popup-closed-by-user')) {
        pushToast('Google Sign-In could not complete.');
      }
    }
  };

  const handleSignOut = async () => {
    await signOutUser();
    pushToast('Signed out. Progress continues saving locally.');
  };

  const dailyChallenge = useMemo(() => getDailyChallenge(), []);
  const isDailyComplete = saveData.dailyCompletedDate === dailyChallenge.dateKey;
  const levelInfo = useMemo(() => calculateLevelFromXp(saveData.xp), [saveData.xp]);

  const activeGame = useMemo(
    () => (activeGameId ? getGameById(activeGameId) ?? null : null),
    [activeGameId]
  );

  const launchGame = useCallback(
    (gameId: string) => {
      soundEngine.click();
      setActiveGameId(gameId);
      setViewMode('standard');
      commitSave((prev) => ({
        ...prev,
        recentlyPlayed: [gameId, ...prev.recentlyPlayed.filter((id) => id !== gameId)].slice(0, 15),
        updatedAtMs: Date.now(),
      }));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },
    [commitSave]
  );

  const launchRandomGame = () => {
    const pool = GAME_CATALOG.filter((g) => g.id !== activeGameId);
    const chosen = pool[Math.floor(Math.random() * pool.length)] || GAME_CATALOG[0];
    launchGame(chosen.id);
    pushToast(`Random pick: ${chosen.title}`);
  };

  const toggleFavorite = useCallback(
    (gameId: string) => {
      soundEngine.click();
      commitSave((prev) => {
        const exists = prev.favorites.includes(gameId);
        const favorites = exists
          ? prev.favorites.filter((id) => id !== gameId)
          : [gameId, ...prev.favorites].slice(0, 20);
        return { ...prev, favorites, updatedAtMs: Date.now() };
      });
    },
    [commitSave]
  );

  const updateSettings = useCallback(
    (patch: Partial<ArcadeSettings>) => {
      commitSave((prev) => ({
        ...prev,
        settings: { ...prev.settings, ...patch },
        updatedAtMs: Date.now(),
      }));
    },
    [commitSave]
  );

  const handleSessionComplete = useCallback(
    (payload: GameOverPayload, durationSec: number) => {
      if (!activeGameId) {
        return { xpEarned: 0, isNewBest: false, dailyCompletedNow: false };
      }

      const prevBest = saveData.highScores[activeGameId] ?? 0;
      const isNewBest = payload.score > prevBest && payload.score > 0;
      const baseXp = Math.min(220, Math.max(20, Math.round(25 + payload.score * 0.08 + durationSec * 0.4)));
      const todayKey = getTodayDateKey();
      const dailyCompletedNow =
        activeGameId === dailyChallenge.gameId &&
        payload.score >= dailyChallenge.targetScore &&
        saveData.dailyCompletedDate !== todayKey;

      let totalXpGain = baseXp + (isNewBest ? 35 : 0) + (dailyCompletedNow ? dailyChallenge.xpReward : 0);
      const newlyUnlockedTitles: string[] = [];

      commitSave((prev) => {
        const nextHighScores = {
          ...prev.highScores,
          [activeGameId]: Math.max(prev.highScores[activeGameId] ?? 0, Math.round(payload.score)),
        };
        const nextPlayCounts = {
          ...prev.playCounts,
          [activeGameId]: (prev.playCounts[activeGameId] ?? 0) + 1,
        };

        let nextDailyStreak = prev.dailyStreak;
        let nextDailyCompleted = prev.dailyCompletedDate;
        if (dailyCompletedNow) {
          nextDailyCompleted = todayKey;
          nextDailyStreak =
            prev.lastDailyDate === getYesterdayDateKey() ? prev.dailyStreak + 1 : Math.max(1, prev.dailyStreak + (prev.lastDailyDate === todayKey ? 0 : 1));
        }

        const fastestReactionMs =
          payload.reactionMs && payload.reactionMs > 0
            ? prev.fastestReactionMs === null
              ? payload.reactionMs
              : Math.min(prev.fastestReactionMs, payload.reactionMs)
            : prev.fastestReactionMs;

        const bestAccuracyPct =
          payload.accuracyPct !== undefined
            ? prev.bestAccuracyPct === null
              ? payload.accuracyPct
              : Math.max(prev.bestAccuracyPct, payload.accuracyPct)
            : prev.bestAccuracyPct;

        const draft: ArcadeSaveData = {
          ...prev,
          xp: prev.xp + totalXpGain,
          totalPlaytimeSec: prev.totalPlaytimeSec + durationSec,
          dailyStreak: nextDailyStreak,
          lastDailyDate: dailyCompletedNow ? todayKey : prev.lastDailyDate,
          dailyCompletedDate: nextDailyCompleted,
          highScores: nextHighScores,
          playCounts: nextPlayCounts,
          fastestReactionMs,
          bestAccuracyPct,
          updatedAtMs: Date.now(),
        };

        // Evaluate achievements
        const unlocked = new Set(draft.achievements);
        for (const ach of ACHIEVEMENTS) {
          if (!unlocked.has(ach.id) && ach.check(draft, {
            lastGameId: activeGameId,
            lastScore: payload.score,
            reactionMs: payload.reactionMs,
            accuracyPct: payload.accuracyPct,
          })) {
            unlocked.add(ach.id);
            draft.xp += ach.xpReward;
            totalXpGain += ach.xpReward;
            newlyUnlockedTitles.push(ach.title);
          }
        }

        const oldLvl = calculateLevelFromXp(prev.xp).level;
        const newLvl = calculateLevelFromXp(draft.xp).level;
        draft.level = newLvl;
        draft.achievements = Array.from(unlocked).slice(0, 40);

        if (newLvl > oldLvl) {
          soundEngine.levelUp();
          pushToast(`Level Up! You reached Level ${newLvl} (${calculateLevelFromXp(draft.xp).rank.name}).`);
        }

        return draft;
      });

      newlyUnlockedTitles.forEach((title) => {
        pushToast(`Achievement Unlocked: ${title}`);
      });

      if (dailyCompletedNow) {
        soundEngine.levelUp();
        pushToast(`Daily Challenge Complete! +${dailyChallenge.xpReward} XP`);
      }

      // Publish high score to Firestore Leaderboard if signed in
      if (auth.currentUser?.emailVerified && payload.score > 0) {
        const nextLevel = calculateLevelFromXp(saveData.xp + totalXpGain).level;
        submitLeaderboardScore(activeGameId, payload.score, nextLevel).catch((err) => {
          console.error('Leaderboard submission skipped:', err);
        });
      }

      return { xpEarned: totalXpGain, isNewBest, dailyCompletedNow };
    },
    [activeGameId, commitSave, dailyChallenge, pushToast, saveData]
  );

  // Filtered & sorted catalog
  const filteredGames = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    let list = GAME_CATALOG.filter((g) => {
      if (filter === 'favorites' && !saveData.favorites.includes(g.id)) return false;
      if (filter === 'recent' && !saveData.recentlyPlayed.includes(g.id)) return false;
      if (['arcade', 'psychological', 'satisfying', 'strategy'].includes(filter) && g.category !== filter) {
        return false;
      }
      if (q) {
        const haystack = `${g.title} ${g.subtitle} ${g.categoryLabel} ${g.tags.join(' ')}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    if (sortBy === 'most-played') {
      list = [...list].sort((a, b) => (saveData.playCounts[b.id] ?? 0) - (saveData.playCounts[a.id] ?? 0));
    } else if (sortBy === 'highest-score') {
      list = [...list].sort((a, b) => (saveData.highScores[b.id] ?? 0) - (saveData.highScores[a.id] ?? 0));
    } else if (sortBy === 'shortest') {
      list = [...list].sort((a, b) => a.avgSessionMin - b.avgSessionMin);
    } else if (filter === 'recent') {
      list = [...list].sort(
        (a, b) => saveData.recentlyPlayed.indexOf(a.id) - saveData.recentlyPlayed.indexOf(b.id)
      );
    }
    return list;
  }, [filter, saveData, searchQuery, sortBy]);

  const upNextGames: GameMeta[] = useMemo(() => {
    return GAME_CATALOG.filter((g) => g.id !== activeGameId);
  }, [activeGameId]);

  return (
    <ErrorBoundary title="BHVSY ARCADE Recovery">
      <div className="min-h-dvh-safe flex flex-col bg-[#070A12] text-slate-100">
        {/* Top Bar Contract: Single Row, 3 Zones */}
        <header className="sticky top-0 z-30 border-b border-white/8 bg-[#070A12]/90 backdrop-blur-md">
          <div className="mx-auto flex max-w-[1360px] items-center justify-between gap-6 px-4 py-3 sm:px-6">
            {/* Zone 1: Single-line Brand Wordmark */}
            <button
              type="button"
              onClick={() => {
                setActiveGameId(null);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="font-display text-lg font-extrabold tracking-tight text-white hover:text-cyan-300 transition-colors whitespace-nowrap shrink-0"
            >
              BHVSY ARCADE
            </button>

            {/* Zone 2: Clean Single-Line Nav Links */}
            <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-400">
              <button
                type="button"
                onClick={() => {
                  setActiveGameId(null);
                  setFilter('all');
                }}
                className="transition-colors hover:text-white whitespace-nowrap shrink-0"
              >
                Games
              </button>
              <button
                type="button"
                onClick={() => launchGame(dailyChallenge.gameId)}
                className="transition-colors hover:text-white whitespace-nowrap shrink-0"
              >
                Daily
              </button>
              <button
                type="button"
                onClick={() => setShowAchievements(true)}
                className="transition-colors hover:text-white whitespace-nowrap shrink-0"
              >
                Achievements
              </button>
              <button
                type="button"
                onClick={() => setShowLeaderboard(true)}
                className="transition-colors hover:text-white whitespace-nowrap shrink-0"
              >
                Leaderboard
              </button>
              <a
                href="#creator"
                onClick={() => {
                  if (activeGameId) setActiveGameId(null);
                }}
                className="transition-colors hover:text-cyan-300 text-slate-200 whitespace-nowrap shrink-0"
              >
                Bhavishya Parjapati
              </a>
            </nav>

            {/* Zone 3: Single Primary Action */}
            <div className="flex items-center gap-2 shrink-0">
              {authReady && user ? (
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  className="inline-flex items-center gap-2 rounded-lg border border-white/12 bg-white/5 px-3 py-1.5 text-xs font-semibold text-slate-100 transition-colors hover:bg-white/10 whitespace-nowrap shrink-0"
                  title="Sign out of Google Cloud Sync"
                >
                  <span className="max-w-[110px] truncate">{user.displayName || 'Player'}</span>
                  <LogOut className="h-3.5 w-3.5 text-slate-400" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleSignIn()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3.5 py-1.5 text-xs font-bold text-slate-950 transition-colors hover:bg-cyan-400 whitespace-nowrap shrink-0"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  Sign In
                </button>
              )}
            </div>
          </div>
        </header>

        {/* Main Workspace Container */}
        <main className="mx-auto w-full max-w-[1360px] flex-1 px-4 py-5 sm:px-6 sm:py-6">
          {/* Compact Workspace Utility Bar (Search, Audio, AI Coach, Settings, PWA Install) */}
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <div className="relative flex-1 min-w-[200px] max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  if (activeGameId && e.target.value.trim()) setActiveGameId(null);
                }}
                placeholder="Search 13 games by title, genre, or mood..."
                className="w-full rounded-xl border border-white/10 bg-[#0C1222] py-2 pl-9 pr-3 text-sm text-slate-100 placeholder-slate-500 outline-none transition-colors focus:border-cyan-500/60"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={launchRandomGame}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-[#0C1222] px-3 py-1.5 text-xs font-semibold text-slate-200 transition-colors hover:border-cyan-500/40 hover:text-cyan-200 whitespace-nowrap"
              >
                <Shuffle className="h-3.5 w-3.5 text-cyan-400" />
                Surprise Me
              </button>

              <button
                type="button"
                onClick={() => setShowAiCoach(true)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-violet-500/30 bg-violet-500/12 px-3 py-1.5 text-xs font-semibold text-violet-200 transition-colors hover:bg-violet-500/20 whitespace-nowrap"
              >
                <Sparkles className="h-3.5 w-3.5" />
                AI Coach
              </button>

              <button
                type="button"
                onClick={() => updateSettings({ muted: !saveData.settings.muted })}
                aria-label={saveData.settings.muted ? 'Unmute audio' : 'Mute audio'}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-[#0C1222] text-slate-300 hover:bg-white/10 hover:text-white"
              >
                {saveData.settings.muted ? <VolumeX className="h-4 w-4 text-rose-400" /> : <Volume2 className="h-4 w-4 text-cyan-400" />}
              </button>

              <button
                type="button"
                onClick={() => setShowSettings(true)}
                aria-label="Open settings and save backup"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-[#0C1222] text-slate-300 hover:bg-white/10 hover:text-white"
              >
                <Settings className="h-4 w-4" />
              </button>

              <PWAInstallButton />
            </div>
          </div>

          {/* ACTIVE GAME STAGE (YOUTUBE-STYLE STANDARD / THEATER / FULLSCREEN VIEW) */}
          {activeGame ? (
            <div
              className={
                viewMode === 'theater'
                  ? 'space-y-8'
                  : 'grid gap-6 lg:grid-cols-12 lg:items-start'
              }
            >
              <div className={viewMode === 'theater' ? 'w-full' : 'lg:col-span-8 xl:col-span-9'}>
                <GameStagePlayer
                  game={activeGame}
                  bestScore={saveData.highScores[activeGame.id] ?? 0}
                  isFavorite={saveData.favorites.includes(activeGame.id)}
                  viewMode={viewMode}
                  performanceMode={saveData.settings.performanceMode}
                  showFps={saveData.settings.showFps}
                  showVirtualControls={saveData.settings.showVirtualControls}
                  onChangeViewMode={setViewMode}
                  onTogglePerformance={() =>
                    updateSettings({ performanceMode: !saveData.settings.performanceMode })
                  }
                  onToggleFps={() => updateSettings({ showFps: !saveData.settings.showFps })}
                  onToggleVirtualControls={() =>
                    updateSettings({ showVirtualControls: !saveData.settings.showVirtualControls })
                  }
                  onToggleFavorite={() => toggleFavorite(activeGame.id)}
                  onBackToHub={() => setActiveGameId(null)}
                  onSessionComplete={handleSessionComplete}
                  onToast={pushToast}
                />

                {/* Game Info Strip below Stage */}
                <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-b border-white/8 pb-4">
                  <div>
                    <p className="text-xs text-slate-400">
                      {activeGame.categoryLabel} · Avg {activeGame.avgSessionMin} min · Played{' '}
                      {saveData.playCounts[activeGame.id] ?? 0} times · Crafted by{' '}
                      <a
                        href="https://bhvsy.github.io/"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-cyan-300 hover:underline"
                      >
                        Bhavishya Parjapati
                      </a>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowLeaderboard(true)}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-300 hover:text-amber-200"
                  >
                    <Trophy className="h-3.5 w-3.5" />
                    View Leaderboard
                  </button>
                </div>
              </div>

              {/* Up Next / Recommended Games Rail */}
              <aside className={viewMode === 'theater' ? 'w-full' : 'lg:col-span-4 xl:col-span-3'}>
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="font-display text-sm font-bold text-slate-200">Up Next</h3>
                  <button
                    type="button"
                    onClick={() => setActiveGameId(null)}
                    className="text-xs text-cyan-400 hover:text-cyan-300"
                  >
                    Full Catalog
                  </button>
                </div>
                <div
                  className={
                    viewMode === 'theater'
                      ? 'grid gap-3 sm:grid-cols-2 lg:grid-cols-4'
                      : 'grid gap-2.5 sm:grid-cols-2 lg:grid-cols-1'
                  }
                >
                  {upNextGames.slice(0, viewMode === 'theater' ? 8 : 7).map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => launchGame(g.id)}
                      className="group flex items-center gap-3 rounded-xl border border-white/8 bg-[#0C1222] p-2 text-left transition-colors hover:border-cyan-500/40 hover:bg-[#111A30]"
                    >
                      <div className="h-14 w-24 overflow-hidden rounded-lg border border-white/6 shrink-0">
                        <GameThumbnailSvg
                          gameId={g.id}
                          accent={g.accentHex}
                          secondary={g.secondaryHex}
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="truncate font-display text-sm font-bold text-white group-hover:text-cyan-300">
                          {g.title}
                        </div>
                        <div className="mt-0.5 truncate text-xs text-slate-400">
                          {g.categoryLabel} · Best {(saveData.highScores[g.id] ?? 0).toLocaleString()}
                        </div>
                      </div>
                    </button>
                  ))}
                </div>
              </aside>
            </div>
          ) : (
            /* HUB HOME VIEW */
            <>
              {/* Hero & Player Progression Split */}
              <section className="grid gap-6 lg:grid-cols-12 lg:items-stretch">
                {/* Primary Hero Anchor with Highest Priority for Bhavishya Parjapati */}
                <div className="flex flex-col justify-between rounded-2xl border border-white/10 bg-[#0C1222] p-6 sm:p-8 lg:col-span-8">
                  <div>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold text-cyan-400">
                      <span>By Bhavishya Parjapati</span>
                      <span aria-hidden="true">·</span>
                      <a
                        href="https://bhvsy.github.io/"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-slate-300 hover:text-white underline-offset-4 hover:underline"
                      >
                        Bhvsy OS (bhvsy.github.io)
                      </a>
                    </div>
                    <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-white sm:text-5xl">
                      BHVSY ARCADE
                    </h1>
                    <p className="mt-3 max-w-xl text-sm leading-relaxed text-slate-300 sm:text-base">
                      Built by <strong className="text-white">Bhavishya Parjapati</strong> — 13
                      zero-download native browser games spanning high-octane runners, psychological
                      reflex labs, satisfying physics toys, and strategy classics.
                    </p>
                  </div>

                  <div className="mt-6 flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => launchGame(saveData.recentlyPlayed[0] || 'neon-metro-dash')}
                      className="inline-flex items-center gap-2 rounded-xl bg-cyan-500 px-5 py-2.5 text-sm font-bold text-slate-950 transition-colors hover:bg-cyan-400 whitespace-nowrap"
                    >
                      <Play className="h-4 w-4 fill-current" />
                      {saveData.recentlyPlayed[0] ? 'Resume Last Game' : 'Play Neon Metro Dash'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowAchievements(true)}
                      className="inline-flex items-center gap-2 rounded-xl border border-white/12 bg-white/5 px-4 py-2.5 text-sm font-semibold text-slate-200 transition-colors hover:bg-white/10 whitespace-nowrap"
                    >
                      <Award className="h-4 w-4 text-emerald-400" />
                      {saveData.achievements.length}/{ACHIEVEMENTS.length} Badges
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowLeaderboard(true)}
                      className="inline-flex items-center gap-2 rounded-xl border border-white/12 bg-white/5 px-4 py-2.5 text-sm font-semibold text-slate-200 transition-colors hover:bg-white/10 whitespace-nowrap"
                    >
                      <Trophy className="h-4 w-4 text-amber-400" />
                      Leaderboards
                    </button>
                  </div>
                </div>

                {/* Right Column: Rank Progression + Daily Challenge */}
                <div className="flex flex-col justify-between gap-4 rounded-2xl border border-white/10 bg-[#0C1222] p-6 lg:col-span-4">
                  {/* Rank & XP */}
                  <div>
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="text-xs text-slate-400">Player Rank</p>
                        <h2
                          className="font-display text-xl font-bold"
                          style={{ color: levelInfo.rank.accent }}
                        >
                          {levelInfo.rank.name}
                        </h2>
                      </div>
                      <div className="text-right">
                        <span className="font-mono text-lg font-bold text-white tabular-nums">
                          Lv.{levelInfo.level}
                        </span>
                        <p className="font-mono text-xs text-slate-400 tabular-nums">
                          {saveData.xp.toLocaleString()} XP
                        </p>
                      </div>
                    </div>
                    <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className="h-full rounded-full bg-cyan-400 transition-all duration-300"
                        style={{ width: `${levelInfo.progressPct}%` }}
                      />
                    </div>
                    <div className="mt-1.5 flex items-center justify-between text-[11px] text-slate-500 font-mono tabular-nums">
                      <span>{levelInfo.progressPct}% to Lv.{levelInfo.level + 1}</span>
                      <span>{Math.floor(saveData.totalPlaytimeSec / 60)}m played</span>
                    </div>
                  </div>

                  {/* Daily Challenge Divider */}
                  <div className="border-t border-white/8 pt-4">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-amber-400">Daily Challenge</span>
                      <span className="inline-flex items-center gap-1 font-mono text-slate-300 tabular-nums">
                        <Flame className="h-3.5 w-3.5 text-amber-400" />
                        {saveData.dailyStreak}d streak
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm font-medium text-white">
                      {dailyChallenge.description}
                    </p>
                    <div className="mt-3 flex items-center justify-between">
                      <span className="font-mono text-xs text-emerald-400">
                        {isDailyComplete ? 'Completed Today' : `+${dailyChallenge.xpReward} XP Reward`}
                      </span>
                      <button
                        type="button"
                        onClick={() => launchGame(dailyChallenge.gameId)}
                        className="rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3 py-1 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25"
                      >
                        {isDailyComplete ? 'Replay' : 'Play Mission'}
                      </button>
                    </div>
                  </div>
                </div>
              </section>

              {/* Category Filter Segmented Control + Sort */}
              <section className="mt-8">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div
                    role="tablist"
                    aria-label="Game categories"
                    className="flex items-center gap-1 overflow-x-auto rounded-xl border border-white/8 bg-[#0C1222] p-1"
                  >
                    {CATEGORY_TABS.map((tab) => {
                      const active = filter === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          role="tab"
                          aria-selected={active}
                          onClick={() => {
                            soundEngine.click();
                            setFilter(tab.id);
                          }}
                          className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                            active
                              ? 'bg-cyan-500 text-slate-950'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          {tab.label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <label htmlFor="sort-select" className="whitespace-nowrap">
                      Sort:
                    </label>
                    <select
                      id="sort-select"
                      value={sortBy}
                      onChange={(e) => setSortBy(e.target.value as SortOption)}
                      className="rounded-lg border border-white/10 bg-[#0C1222] px-2.5 py-1.5 text-xs font-medium text-slate-200 outline-none focus:border-cyan-500"
                    >
                      <option value="featured">Featured</option>
                      <option value="most-played">Most Played</option>
                      <option value="highest-score">Highest Score</option>
                      <option value="shortest">Shortest Session</option>
                    </select>
                  </div>
                </div>

                {/* 13-Game Grid */}
                {filteredGames.length === 0 ? (
                  <div className="mt-6 rounded-2xl border border-white/8 bg-[#0C1222] p-10 text-center">
                    <p className="text-sm text-slate-300">No games match your current filter.</p>
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setFilter('all');
                      }}
                      className="mt-3 text-xs font-semibold text-cyan-400 hover:text-cyan-300"
                    >
                      Show all 13 games
                    </button>
                  </div>
                ) : (
                  <div className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                    {filteredGames.map((g) => {
                      const best = saveData.highScores[g.id] ?? 0;
                      const plays = saveData.playCounts[g.id] ?? 0;
                      const fav = saveData.favorites.includes(g.id);

                      return (
                        <article
                          key={g.id}
                          className="group flex flex-col overflow-hidden rounded-2xl border border-white/8 bg-[#0C1222] transition-colors hover:border-cyan-500/40"
                        >
                          <div className="relative aspect-[16/9] w-full overflow-hidden border-b border-white/6 bg-[#070A12]">
                            <button
                              type="button"
                              onClick={() => launchGame(g.id)}
                              className="block h-full w-full text-left"
                              aria-label={`Play ${g.title}`}
                            >
                              <GameThumbnailSvg
                                gameId={g.id}
                                accent={g.accentHex}
                                secondary={g.secondaryHex}
                              />
                              <div className="absolute inset-0 flex items-center justify-center bg-[#070A12]/0 opacity-0 transition-opacity group-hover:bg-[#070A12]/45 group-hover:opacity-100">
                                <span className="inline-flex items-center gap-1.5 rounded-xl bg-cyan-500 px-4 py-2 font-display text-xs font-bold text-slate-950 shadow-lg">
                                  <Play className="h-3.5 w-3.5 fill-current" />
                                  Play Now
                                </span>
                              </div>
                            </button>

                            <button
                              type="button"
                              onClick={() => toggleFavorite(g.id)}
                              aria-label={fav ? `Remove ${g.title} from favorites` : `Favorite ${g.title}`}
                              className="absolute right-2.5 top-2.5 flex h-8 w-8 items-center justify-center rounded-lg bg-[#070A12]/75 text-slate-300 backdrop-blur hover:text-amber-300"
                            >
                              <Star className={`h-4 w-4 ${fav ? 'fill-amber-400 text-amber-400' : ''}`} />
                            </button>
                          </div>

                          <div className="flex flex-1 flex-col p-4">
                            {/* Clean Unboxed Metadata — Zero Static Pills */}
                            <div className="flex items-center gap-1.5 text-xs text-slate-400">
                              <span>{g.categoryLabel}</span>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono tabular-nums">{g.avgSessionMin}m</span>
                              {best > 0 && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="font-mono text-cyan-300 tabular-nums">
                                    Best {best.toLocaleString()}
                                  </span>
                                </>
                              )}
                            </div>

                            <h3 className="mt-1.5 font-display text-base font-bold text-white">
                              <button
                                type="button"
                                onClick={() => launchGame(g.id)}
                                className="text-left hover:text-cyan-300 transition-colors"
                              >
                                {g.title}
                              </button>
                            </h3>

                            <p className="mt-1.5 flex-1 text-xs leading-relaxed text-slate-400">
                              {g.subtitle}
                            </p>

                            <div className="mt-4 flex items-center justify-between border-t border-white/6 pt-3 text-xs">
                              <span className="text-slate-500 font-mono tabular-nums">
                                {plays} {plays === 1 ? 'play' : 'plays'}
                              </span>
                              <button
                                type="button"
                                onClick={() => launchGame(g.id)}
                                className="font-semibold text-cyan-400 hover:text-cyan-300"
                              >
                                Launch →
                              </button>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>

              {/* Prominent Creator Section for Bhavishya Parjapati */}
              <CreatorSpotlight />
            </>
          )}
        </main>

        {/* Quiet Editorial Footer */}
        <footer className="mt-10 border-t border-white/8 bg-[#060910] py-6">
          <div className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-4 px-4 text-xs text-slate-400 sm:px-6">
            <div>
              <strong className="font-display text-sm text-white">Bhavishya Parjapati</strong> ·
              BHVSY ARCADE · Built for instant play at{' '}
              <a
                href="https://bhvsy.github.io/Games"
                target="_blank"
                rel="noopener noreferrer"
                className="text-cyan-400 hover:underline"
              >
                bhvsy.github.io/Games
              </a>
            </div>
            <div className="flex items-center gap-4">
              <a
                href="https://bhvsy.github.io/"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-white"
              >
                Bhvsy OS
              </a>
              <button type="button" onClick={() => setShowAchievements(true)} className="hover:text-white">
                Achievements
              </button>
              <button type="button" onClick={() => setShowSettings(true)} className="hover:text-white">
                Backup Save
              </button>
            </div>
          </div>
        </footer>

        {/* Live Achievement / Status Toasts */}
        {toasts.length > 0 && (
          <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2">
            {toasts.map((t) => (
              <div
                key={t.id}
                className="rounded-xl border border-cyan-500/35 bg-[#0E1526]/95 px-4 py-2.5 text-xs font-semibold text-cyan-100 shadow-2xl backdrop-blur"
              >
                {t.text}
              </div>
            ))}
          </div>
        )}

        <OfflineIndicator />

        {/* Modals */}
        <AchievementsModal
          open={showAchievements}
          onClose={() => setShowAchievements(false)}
          saveData={saveData}
        />

        <LeaderboardModal
          open={showLeaderboard}
          onClose={() => setShowLeaderboard(false)}
          initialGameId={activeGameId || GAME_CATALOG[0].id}
          currentUid={user?.uid ?? null}
          onSignIn={() => void handleSignIn()}
        />

        <AiCoachModal
          open={showAiCoach}
          onClose={() => setShowAiCoach(false)}
          saveData={saveData}
          activeGameTitle={activeGame?.title}
        />

        <SettingsModal
          open={showSettings}
          onClose={() => setShowSettings(false)}
          saveData={saveData}
          onUpdateSettings={updateSettings}
          onImportSave={(imported) => {
            setSaveData(imported);
            persistLocalSave(imported);
          }}
          onResetSave={() => {
            const fresh = { ...DEFAULT_SAVE_DATA, updatedAtMs: Date.now() };
            setSaveData(fresh);
            persistLocalSave(fresh);
          }}
          onToast={pushToast}
        />
      </div>
    </ErrorBoundary>
  );
}
