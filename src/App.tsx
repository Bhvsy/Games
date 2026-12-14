import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { AnimatePresence, motion, useScroll, useSpring } from 'motion/react';
import {
  ArrowUpRight,
  Award,
  Copy,
  Flame,
  Globe,
  LogIn,
  LogOut,
  Menu,
  Play,
  Search,
  Settings,
  Shuffle,
  Sparkles,
  Star,
  Trophy,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import {
  auth,
  completeRedirectSignIn,
  FIREBASE_PROJECT_ID,
  signInWithGoogle,
  signOutUser,
} from './firebase';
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
import { GameInfoSection } from './components/GameInfoSection';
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
  { id: 'arcade', label: 'Arcade & Runners' },
  { id: 'strategy', label: 'Classic & Strategy' },
  { id: 'satisfying', label: 'Satisfying & Reflex' },
  { id: 'psychological', label: 'Psychological' },
  { id: 'favorites', label: 'Favorites' },
  { id: 'recent', label: 'Recent' },
];

export default function App() {
  const [saveData, setSaveData] = useState<ArcadeSaveData>(() => loadLocalSave());
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [activeGameId, setActiveGameId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<PlayerViewMode>('standard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Discovery controls — default sorted by Popularity (#1 to #33)
  const [searchQuery, setSearchQuery] = useState('');
  const [filter, setFilter] = useState<FilterCategory>('all');
  const [sortBy, setSortBy] = useState<SortOption>('popular');

  // Modals
  const [showAchievements, setShowAchievements] = useState(false);
  const [showLeaderboard, setShowLeaderboard] = useState(false);
  const [showAiCoach, setShowAiCoach] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [signingIn, setSigningIn] = useState(false);
  const [unauthorizedHost, setUnauthorizedHost] = useState<string | null>(null);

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

  // Global satisfying UI click sound for every interactive button, link, tab, switch, and menu item
  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (target.closest('.game-stage-surface')) return;
      if (target.closest('button, a, select, summary, [role="tab"], [role="switch"]')) {
        soundEngine.uiClick();
      }
    };
    document.addEventListener('pointerdown', onPointerDown, { passive: true });
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, []);

  // Smooth desktop ambient cursor refraction spotlight (compositor-safe, zero React re-renders)
  useEffect(() => {
    if (window.matchMedia?.('(pointer: coarse)').matches || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      return;
    }
    let rafId = 0;
    let targetX = window.innerWidth * 0.5;
    let targetY = window.innerHeight * 0.24;
    let curX = targetX;
    let curY = targetY;

    const onMove = (e: PointerEvent) => {
      targetX = e.clientX;
      targetY = e.clientY;
      if (!rafId) {
        const tick = () => {
          curX += (targetX - curX) * 0.14;
          curY += (targetY - curY) * 0.14;
          document.documentElement.style.setProperty('--mx', `${curX.toFixed(1)}px`);
          document.documentElement.style.setProperty('--my', `${curY.toFixed(1)}px`);
          if (Math.abs(targetX - curX) > 0.5 || Math.abs(targetY - curY) > 0.5) {
            rafId = window.requestAnimationFrame(tick);
          } else {
            rafId = 0;
          }
        };
        rafId = window.requestAnimationFrame(tick);
      }
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onMove);
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, []);

  const { scrollYProgress } = useScroll();
  const scrollScaleX = useSpring(scrollYProgress, {
    stiffness: 240,
    damping: 32,
    restDelta: 0.001,
  });

  // Auto-detect coarse touch devices to enable virtual controls gently on first visit
  useEffect(() => {
    try {
      const hasTouch = window.matchMedia?.('(pointer: coarse)').matches;
      if (hasTouch && !localStorage.getItem('bhvsy_touch_checked')) {
        localStorage.setItem('bhvsy_touch_checked', '1');
        setSaveData((prev) => {
          const next = { ...prev, settings: { ...prev.settings, showVirtualControls: true } };
          persistLocalSave(next);
          return next;
        });
      }
    } catch {
      // Ignore storage access errors in private webviews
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

  // Subscribe to Firebase Auth, finalize any mobile redirect sign-in, & merge cloud profile
  useEffect(() => {
    void completeRedirectSignIn().then((cred) => {
      if (cred?.user) {
        pushToast(`Signed in as ${cred.user.displayName || 'Player'} — Cloud saves active.`);
      }
    });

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
  }, [pushToast]);

  const handleSignIn = async () => {
    if (signingIn) return;
    setSigningIn(true);
    try {
      const result = await signInWithGoogle();
      if (result.credential?.user) {
        setUnauthorizedHost(null);
        pushToast(`Signed in as ${result.credential.user.displayName || 'Player'} — Cloud saves active.`);
      } else if (result.redirected || result.cancelled) {
        // Redirecting to Google or user closed popup cleanly
      } else if (result.errorCode === 'auth/unauthorized-domain') {
        const host = window.location.hostname || 'bhvsy.github.io';
        setUnauthorizedHost(host);
      } else if (result.errorCode === 'auth/popup-blocked') {
        pushToast('Popup was blocked by your browser. Please allow popups for this site and try again.');
      } else if (result.errorCode === 'auth/network-request-failed') {
        pushToast('Network error during Google Sign-In. Check your internet connection.');
      } else {
        pushToast(`Google Sign-In failed (${result.errorCode || 'unknown error'}).`);
      }
    } finally {
      setSigningIn(false);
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
      setActiveGameId(gameId);
      setViewMode('standard');
      setMobileMenuOpen(false);
      commitSave((prev) => ({
        ...prev,
        recentlyPlayed: [gameId, ...prev.recentlyPlayed.filter((id) => id !== gameId)].slice(0, 40),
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
      commitSave((prev) => {
        const exists = prev.favorites.includes(gameId);
        const favorites = exists
          ? prev.favorites.filter((id) => id !== gameId)
          : [gameId, ...prev.favorites].slice(0, 40);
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
            prev.lastDailyDate === getYesterdayDateKey()
              ? prev.dailyStreak + 1
              : Math.max(1, prev.dailyStreak + (prev.lastDailyDate === todayKey ? 0 : 1));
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

        const unlocked = new Set(draft.achievements);
        for (const ach of ACHIEVEMENTS) {
          if (
            !unlocked.has(ach.id) &&
            ach.check(draft, {
              lastGameId: activeGameId,
              lastScore: payload.score,
              reactionMs: payload.reactionMs,
              accuracyPct: payload.accuracyPct,
            })
          ) {
            unlocked.add(ach.id);
            draft.xp += ach.xpReward;
            totalXpGain += ach.xpReward;
            newlyUnlockedTitles.push(ach.title);
          }
        }

        const oldLvl = calculateLevelFromXp(prev.xp).level;
        const newLvl = calculateLevelFromXp(draft.xp).level;
        draft.level = newLvl;
        draft.achievements = Array.from(unlocked).slice(0, 50);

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

  // Category counts for clean tab labels
  const categoryCounts = useMemo(() => {
    const counts: Record<FilterCategory, number> = {
      all: GAME_CATALOG.length,
      arcade: 0,
      strategy: 0,
      satisfying: 0,
      psychological: 0,
      favorites: saveData.favorites.length,
      recent: saveData.recentlyPlayed.length,
    };
    for (const g of GAME_CATALOG) {
      counts[g.category]++;
    }
    return counts;
  }, [saveData.favorites.length, saveData.recentlyPlayed.length]);

  // Filtered & sorted catalog (default popularityRank ascending #1..#33)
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

    if (sortBy === 'popular') {
      list = [...list].sort((a, b) => a.popularityRank - b.popularityRank);
    } else if (sortBy === 'most-played') {
      list = [...list].sort(
        (a, b) =>
          (saveData.playCounts[b.id] ?? 0) - (saveData.playCounts[a.id] ?? 0) ||
          a.popularityRank - b.popularityRank
      );
    } else if (sortBy === 'highest-score') {
      list = [...list].sort(
        (a, b) =>
          (saveData.highScores[b.id] ?? 0) - (saveData.highScores[a.id] ?? 0) ||
          a.popularityRank - b.popularityRank
      );
    } else if (sortBy === 'shortest') {
      list = [...list].sort(
        (a, b) => a.avgSessionMin - b.avgSessionMin || a.popularityRank - b.popularityRank
      );
    }

    if (filter === 'recent' && sortBy === 'popular') {
      list = [...list].sort(
        (a, b) => saveData.recentlyPlayed.indexOf(a.id) - saveData.recentlyPlayed.indexOf(b.id)
      );
    }
    return list;
  }, [filter, saveData, searchQuery, sortBy]);

  const showSpotlightSplit = filter === 'all' && sortBy === 'popular' && searchQuery.trim() === '';
  const spotlightGames = useMemo(
    () => (showSpotlightSplit ? filteredGames.slice(0, 4) : []),
    [filteredGames, showSpotlightSplit]
  );
  const catalogGridGames = useMemo(
    () => (showSpotlightSplit ? filteredGames.slice(4) : filteredGames),
    [filteredGames, showSpotlightSplit]
  );

  const upNextGames: GameMeta[] = useMemo(() => {
    return GAME_CATALOG.filter((g) => g.id !== activeGameId);
  }, [activeGameId]);

  const renderGameCard = (g: GameMeta, index: number, featured = false) => {
    const best = saveData.highScores[g.id] ?? 0;
    const plays = saveData.playCounts[g.id] ?? 0;
    const fav = saveData.favorites.includes(g.id);

    return (
      <motion.article
        key={g.id}
        layout="position"
        initial={{ opacity: 0, y: 18, scale: 0.985 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        transition={{
          duration: 0.34,
          delay: Math.min(index * 0.028, 0.26),
          ease: [0.16, 1, 0.3, 1],
          layout: { type: 'spring', stiffness: 360, damping: 32 },
        }}
        className="group flex flex-col overflow-hidden rounded-2xl liquid-glass-card"
      >
        <div className="relative aspect-[16/9] w-full overflow-hidden border-b border-white/10 bg-[#050814]">
          <button
            type="button"
            onClick={() => launchGame(g.id)}
            className="block h-full w-full text-left"
            aria-label={`Play ${g.title}`}
          >
            <div className="h-full w-full transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:scale-[1.06]">
              <GameThumbnailSvg
                gameId={g.id}
                accent={g.accentHex}
                secondary={g.secondaryHex}
              />
            </div>
            <div className="absolute inset-0 flex items-center justify-center bg-[#040711]/0 opacity-0 transition-all duration-300 group-hover:bg-[#040711]/48 group-hover:opacity-100">
              <span className="inline-flex translate-y-2 scale-95 items-center gap-1.5 rounded-xl btn-liquid-primary px-4 py-2 font-display text-xs font-bold transition-all duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] group-hover:translate-y-0 group-hover:scale-100">
                <Play className="h-3.5 w-3.5 fill-current" />
                Play Now
              </span>
            </div>
          </button>

          <motion.button
            type="button"
            whileTap={{ scale: 0.84 }}
            whileHover={{ scale: 1.08 }}
            transition={{ type: 'spring', stiffness: 520, damping: 24 }}
            onClick={() => toggleFavorite(g.id)}
            aria-label={fav ? `Remove ${g.title} from favorites` : `Favorite ${g.title}`}
            className="absolute right-2.5 top-2.5 flex h-8 w-8 items-center justify-center rounded-lg border border-white/12 bg-[#040711]/72 text-slate-300 backdrop-blur-md transition-colors hover:border-amber-300/40 hover:bg-[#040711]/90 hover:text-amber-300"
          >
            <Star className={`h-4 w-4 transition-transform duration-200 ${fav ? 'scale-110 fill-amber-400 text-amber-400' : ''}`} />
          </motion.button>
        </div>

        <div className={`flex flex-1 flex-col ${featured ? 'p-4 sm:p-5' : 'p-4'}`}>
          {/* Clean Unboxed Metadata — Zero Static Pills */}
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-slate-400">
            <span className="font-mono font-semibold text-cyan-300 tabular-nums">
              #{g.popularityRank}
            </span>
            <span aria-hidden="true">·</span>
            <span>{g.categoryLabel}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{g.avgSessionMin}m</span>
            {best > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono text-emerald-300 tabular-nums">
                  Best {best.toLocaleString()}
                </span>
              </>
            )}
          </div>

          <h3 className={`mt-1.5 font-display font-bold tracking-tight text-white ${featured ? 'text-lg' : 'text-base'}`}>
            <button
              type="button"
              onClick={() => launchGame(g.id)}
              className="text-left transition-colors duration-200 group-hover:text-cyan-200"
            >
              {g.title}
            </button>
          </h3>

          <p className="mt-1.5 flex-1 text-xs leading-relaxed text-slate-400 line-clamp-2">
            {g.subtitle}
          </p>

          <div className="mt-4 flex items-center justify-between border-t border-white/8 pt-3 text-xs">
            <span className="font-mono text-slate-500 tabular-nums">
              {plays} {plays === 1 ? 'play' : 'plays'}
            </span>
            <button
              type="button"
              onClick={() => launchGame(g.id)}
              className="inline-flex items-center gap-1 font-semibold text-cyan-300 transition-all duration-200 hover:text-cyan-200 group-hover:translate-x-0.5"
            >
              Launch <span aria-hidden="true">→</span>
            </button>
          </div>
        </div>
      </motion.article>
    );
  };

  return (
    <ErrorBoundary title="BHVSY ARCADE Recovery">
      <div className="relative min-h-dvh-safe flex flex-col bg-[#040711] text-slate-100">
        {/* Living Refractive Obsidian & Liquid Glass Ambient Canvas */}
        <div className="liquid-ambient" aria-hidden="true">
          <div className="liquid-mesh" />
          <div className="liquid-orb liquid-orb-1" />
          <div className="liquid-orb liquid-orb-2" />
          <div className="liquid-orb liquid-orb-3" />
          <div className="liquid-cursor-glow" />
        </div>

        {/* Polished Liquid Glass Navigation Header */}
        <header className="sticky top-0 z-30 liquid-glass-nav">
          <div className="mx-auto flex max-w-[1360px] items-center justify-between gap-6 px-4 py-3 sm:px-6">
            {/* Zone 1: Expressive Brand Wordmark */}
            <motion.button
              type="button"
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              transition={{ type: 'spring', stiffness: 480, damping: 28 }}
              onClick={() => {
                setActiveGameId(null);
                setMobileMenuOpen(false);
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
              className="font-display text-lg font-extrabold tracking-tight text-signature-gradient sm:text-xl whitespace-nowrap shrink-0"
            >
              BHVSY ARCADE
            </motion.button>

            {/* Zone 2: Clean Single-Line Nav Links + Main Website Option */}
            <nav className="hidden lg:flex items-center gap-7 text-sm font-medium text-slate-300">
              <button
                type="button"
                data-active={!activeGameId && filter === 'all'}
                onClick={() => {
                  setActiveGameId(null);
                  setFilter('all');
                  setSortBy('popular');
                }}
                className="nav-link-editorial transition-colors hover:text-white whitespace-nowrap shrink-0"
              >
                Games
              </button>
              <button
                type="button"
                onClick={() => launchGame(dailyChallenge.gameId)}
                className="nav-link-editorial transition-colors hover:text-white whitespace-nowrap shrink-0"
              >
                Daily
              </button>
              <button
                type="button"
                onClick={() => setShowAchievements(true)}
                className="nav-link-editorial transition-colors hover:text-white whitespace-nowrap shrink-0"
              >
                Achievements
              </button>
              <button
                type="button"
                onClick={() => setShowLeaderboard(true)}
                className="nav-link-editorial transition-colors hover:text-white whitespace-nowrap shrink-0"
              >
                Leaderboard
              </button>
              <a
                href="#creator"
                onClick={() => {
                  if (activeGameId) setActiveGameId(null);
                }}
                className="nav-link-editorial font-display font-bold text-white transition-colors hover:text-cyan-300 whitespace-nowrap shrink-0"
              >
                Bhavishya Parjapati
              </a>
              <a
                href="https://bhvsy.github.io/"
                target="_blank"
                rel="noopener noreferrer"
                className="nav-link-editorial inline-flex items-center gap-1 font-semibold text-cyan-300 transition-colors hover:text-cyan-200 whitespace-nowrap shrink-0"
              >
                <Globe className="h-3.5 w-3.5" />
                Main Website
                <ArrowUpRight className="h-3.5 w-3.5" />
              </a>
            </nav>

            {/* Zone 3: Auth Action + Mobile Menu Trigger */}
            <div className="flex items-center gap-2 shrink-0">
              {authReady && user ? (
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  onClick={() => void handleSignOut()}
                  className="inline-flex items-center gap-2 rounded-xl btn-liquid-glass px-3.5 py-1.5 text-xs font-semibold text-slate-100 whitespace-nowrap shrink-0"
                  title="Sign out of Google Cloud Sync"
                >
                  <span className="max-w-[110px] truncate">{user.displayName || 'Player'}</span>
                  <LogOut className="h-3.5 w-3.5 text-slate-400" />
                </motion.button>
              ) : (
                <motion.button
                  type="button"
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.96 }}
                  onClick={() => void handleSignIn()}
                  disabled={signingIn}
                  className="inline-flex items-center gap-1.5 rounded-xl btn-liquid-primary px-4 py-1.5 text-xs font-bold disabled:opacity-60 whitespace-nowrap shrink-0"
                >
                  <LogIn className="h-3.5 w-3.5" />
                  {signingIn ? 'Signing In...' : 'Sign In'}
                </motion.button>
              )}

              <motion.button
                type="button"
                whileTap={{ scale: 0.92 }}
                onClick={() => setMobileMenuOpen((v) => !v)}
                aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
                aria-expanded={mobileMenuOpen}
                className="inline-flex h-8 w-8 items-center justify-center rounded-xl btn-liquid-glass text-slate-200 lg:hidden"
              >
                {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
              </motion.button>
            </div>
          </div>

          {/* Scroll Progress Refraction Hairline */}
          <motion.div
            aria-hidden="true"
            style={{ scaleX: scrollScaleX }}
            className="h-[2px] w-full origin-left bg-gradient-to-r from-cyan-400 via-sky-300 to-indigo-400 opacity-85"
          />

          {/* Responsive Liquid Glass Mobile Drawer */}
          <AnimatePresence>
            {mobileMenuOpen && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
                className="overflow-hidden border-t border-white/10 bg-[#060B18]/95 backdrop-blur-2xl lg:hidden"
              >
                <div className="mx-auto grid max-w-[1360px] gap-1 px-4 py-3 text-sm font-medium text-slate-200 sm:px-6">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveGameId(null);
                      setFilter('all');
                      setMobileMenuOpen(false);
                    }}
                    className="rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-white/8"
                  >
                    All 33 Games
                  </button>
                  <button
                    type="button"
                    onClick={() => launchGame(dailyChallenge.gameId)}
                    className="rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-white/8"
                  >
                    Daily Challenge
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowAchievements(true);
                      setMobileMenuOpen(false);
                    }}
                    className="rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-white/8"
                  >
                    Achievements
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowLeaderboard(true);
                      setMobileMenuOpen(false);
                    }}
                    className="rounded-xl px-3 py-2.5 text-left transition-colors hover:bg-white/8"
                  >
                    Leaderboard
                  </button>
                  <a
                    href="#creator"
                    onClick={() => {
                      if (activeGameId) setActiveGameId(null);
                      setMobileMenuOpen(false);
                    }}
                    className="rounded-xl px-3 py-2.5 font-display font-bold text-white transition-colors hover:bg-white/8"
                  >
                    About Bhavishya Parjapati
                  </a>
                  <a
                    href="https://bhvsy.github.io/"
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => setMobileMenuOpen(false)}
                    className="mt-1 inline-flex items-center justify-between rounded-xl border border-cyan-400/35 bg-cyan-500/14 px-3.5 py-2.5 font-semibold text-cyan-200 transition-colors hover:bg-cyan-500/24"
                  >
                    <span className="inline-flex items-center gap-2">
                      <Globe className="h-4 w-4 text-cyan-300" />
                      Go to Main Website (bhvsy.github.io)
                    </span>
                    <ArrowUpRight className="h-4 w-4" />
                  </a>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </header>

        {/* Main Workspace Container */}
        <main className="relative z-10 mx-auto w-full max-w-[1360px] flex-1 px-4 py-5 sm:px-6 sm:py-7">
          {/* Compact Liquid Glass Utility Bar */}
          <motion.div
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.34, ease: [0.16, 1, 0.3, 1] }}
            className="mb-6 flex flex-wrap items-center justify-between gap-3"
          >
            <div className="relative flex-1 min-w-[210px] max-w-md">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  if (activeGameId && e.target.value.trim()) setActiveGameId(null);
                }}
                placeholder="Search 33 famous games by title, genre, or vibe..."
                className="w-full rounded-xl liquid-glass-subtle py-2.5 pl-10 pr-3 text-sm text-slate-100 placeholder-slate-400 outline-none transition-all duration-200 focus:border-cyan-400/60 focus:shadow-[0_0_24px_-8px_rgba(34,211,238,0.45)]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <motion.button
                type="button"
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.96 }}
                onClick={launchRandomGame}
                className="inline-flex items-center gap-1.5 rounded-xl btn-liquid-glass px-3.5 py-2 text-xs font-semibold text-slate-200 hover:text-cyan-200 whitespace-nowrap"
              >
                <Shuffle className="h-3.5 w-3.5 text-cyan-400" />
                Surprise Me
              </motion.button>

              <motion.button
                type="button"
                whileHover={{ y: -1 }}
                whileTap={{ scale: 0.96 }}
                onClick={() => setShowAiCoach(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-400/35 bg-indigo-500/14 px-3.5 py-2 text-xs font-semibold text-indigo-200 backdrop-blur transition-colors hover:border-indigo-300/50 hover:bg-indigo-500/24 whitespace-nowrap"
              >
                <Sparkles className="h-3.5 w-3.5" />
                AI Coach
              </motion.button>

              <motion.button
                type="button"
                whileTap={{ scale: 0.92 }}
                onClick={() => updateSettings({ muted: !saveData.settings.muted })}
                aria-label={saveData.settings.muted ? 'Unmute audio' : 'Mute audio'}
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl btn-liquid-glass text-slate-200"
              >
                {saveData.settings.muted ? (
                  <VolumeX className="h-4 w-4 text-rose-400" />
                ) : (
                  <Volume2 className="h-4 w-4 text-cyan-400" />
                )}
              </motion.button>

              <motion.button
                type="button"
                whileTap={{ scale: 0.92 }}
                onClick={() => setShowSettings(true)}
                aria-label="Open settings and save backup"
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl btn-liquid-glass text-slate-200"
              >
                <Settings className="h-4 w-4" />
              </motion.button>

              <PWAInstallButton />
            </div>
          </motion.div>

          {/* Animated Switch Between Active Game Stage & Hub Home */}
          <AnimatePresence mode="wait">
            {activeGame ? (
              <motion.div
                key={`stage-${activeGame.id}`}
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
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

                  {/* Professional About & How to Play Panel Directly Below Active Game */}
                  <GameInfoSection
                    game={activeGame}
                    bestScore={saveData.highScores[activeGame.id] ?? 0}
                    playCount={saveData.playCounts[activeGame.id] ?? 0}
                    onOpenLeaderboard={() => setShowLeaderboard(true)}
                  />
                </div>

                {/* Up Next / Popular Games Rail */}
                <aside className={viewMode === 'theater' ? 'w-full' : 'lg:col-span-4 xl:col-span-3'}>
                  <div className="mb-3 flex items-center justify-between">
                    <h3 className="font-display text-sm font-bold tracking-tight text-slate-100">
                      Popular Up Next
                    </h3>
                    <button
                      type="button"
                      onClick={() => setActiveGameId(null)}
                      className="text-xs font-semibold text-cyan-300 transition-colors hover:text-cyan-200"
                    >
                      All 33 Games
                    </button>
                  </div>
                  <div
                    className={
                      viewMode === 'theater'
                        ? 'grid gap-3 sm:grid-cols-2 lg:grid-cols-4'
                        : 'grid gap-2.5 sm:grid-cols-2 lg:grid-cols-1'
                    }
                  >
                    {upNextGames.slice(0, viewMode === 'theater' ? 8 : 9).map((g, idx) => (
                      <motion.button
                        key={g.id}
                        type="button"
                        initial={{ opacity: 0, x: 10 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ duration: 0.24, delay: idx * 0.03, ease: [0.16, 1, 0.3, 1] }}
                        whileTap={{ scale: 0.985 }}
                        onClick={() => launchGame(g.id)}
                        className="group flex items-center gap-3 overflow-hidden rounded-xl liquid-glass-card p-2 text-left"
                      >
                        <div className="h-14 w-24 overflow-hidden rounded-lg border border-white/10 shrink-0">
                          <div className="h-full w-full transition-transform duration-300 group-hover:scale-105">
                            <GameThumbnailSvg
                              gameId={g.id}
                              accent={g.accentHex}
                              secondary={g.secondaryHex}
                            />
                          </div>
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="truncate font-display text-sm font-bold text-white transition-colors group-hover:text-cyan-300">
                            <span className="mr-1.5 font-mono text-xs text-cyan-400">
                              #{g.popularityRank}
                            </span>
                            {g.title}
                          </div>
                          <div className="mt-0.5 truncate text-xs text-slate-400">
                            {g.categoryLabel} · Best {(saveData.highScores[g.id] ?? 0).toLocaleString()}
                          </div>
                        </div>
                      </motion.button>
                    ))}
                  </div>
                </aside>
              </motion.div>
            ) : (
              /* HUB HOME VIEW */
              <motion.div
                key="arcade-hub"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                transition={{ duration: 0.32, ease: [0.16, 1, 0.3, 1] }}
              >
                {/* Hero & Player Progression Split */}
                <section className="grid gap-6 lg:grid-cols-12 lg:items-stretch">
                  {/* Primary Liquid Glass Hero with Highest Priority for Bhavishya Parjapati */}
                  <motion.div
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                    className="flex flex-col justify-between rounded-2xl liquid-glass-hero p-6 sm:p-8 lg:col-span-8"
                  >
                    <div>
                      <motion.div
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.35, delay: 0.05, ease: [0.16, 1, 0.3, 1] }}
                        className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold text-cyan-300"
                      >
                        <span className="font-display text-sm font-bold tracking-tight text-white">
                          Bhavishya Parjapati
                        </span>
                        <span className="text-slate-500" aria-hidden="true">·</span>
                        <a
                          href="https://bhvsy.github.io/"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-cyan-300 underline-offset-4 transition-colors hover:text-cyan-200 hover:underline"
                        >
                          Bhvsy OS (bhvsy.github.io)
                          <ArrowUpRight className="h-3 w-3" />
                        </a>
                      </motion.div>

                      <motion.h1
                        initial={{ opacity: 0, y: 12 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.42, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
                        className="mt-2.5 font-display text-4xl font-extrabold tracking-tight text-liquid-gradient sm:text-5xl lg:text-[3.5rem] lg:leading-[1.05]"
                      >
                        BHVSY ARCADE
                      </motion.h1>

                      <motion.p
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.42, delay: 0.16, ease: [0.16, 1, 0.3, 1] }}
                        className="mt-3.5 max-w-2xl text-sm leading-relaxed text-slate-300 sm:text-base"
                      >
                        Architected by <strong className="font-display font-bold text-white">Bhavishya Parjapati</strong> — 33
                        zero-download native browser games ranked by popularity, spanning iconic
                        arcade classics, strategy boards, psychological reflex labs, and tactile
                        physics hits.
                      </motion.p>
                    </div>

                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.42, delay: 0.22, ease: [0.16, 1, 0.3, 1] }}
                      className="mt-7 flex flex-wrap items-center gap-3"
                    >
                      <motion.button
                        type="button"
                        whileHover={{ y: -2 }}
                        whileTap={{ scale: 0.97 }}
                        onClick={() => launchGame(saveData.recentlyPlayed[0] || GAME_CATALOG[0].id)}
                        className="inline-flex items-center gap-2 rounded-xl btn-liquid-primary px-5 py-2.5 text-sm font-bold whitespace-nowrap"
                      >
                        <Play className="h-4 w-4 fill-current" />
                        {saveData.recentlyPlayed[0] ? 'Resume Last Game' : 'Play #1 Neon Tetris'}
                      </motion.button>
                      <motion.button
                        type="button"
                        whileHover={{ y: -2 }}
                        whileTap={{ scale: 0.97 }}
                        onClick={() => setShowAchievements(true)}
                        className="inline-flex items-center gap-2 rounded-xl btn-liquid-glass px-4 py-2.5 text-sm font-semibold text-slate-100 whitespace-nowrap"
                      >
                        <Award className="h-4 w-4 text-emerald-400" />
                        {saveData.achievements.length}/{ACHIEVEMENTS.length} Badges
                      </motion.button>
                      <motion.button
                        type="button"
                        whileHover={{ y: -2 }}
                        whileTap={{ scale: 0.97 }}
                        onClick={() => setShowLeaderboard(true)}
                        className="inline-flex items-center gap-2 rounded-xl btn-liquid-glass px-4 py-2.5 text-sm font-semibold text-slate-100 whitespace-nowrap"
                      >
                        <Trophy className="h-4 w-4 text-amber-400" />
                        Leaderboards
                      </motion.button>
                    </motion.div>
                  </motion.div>

                  {/* Right Column: Rank Progression + Daily Challenge */}
                  <motion.div
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.45, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
                    className="flex flex-col justify-between gap-4 rounded-2xl liquid-glass p-6 lg:col-span-4"
                  >
                    <div>
                      <div className="flex items-center justify-between">
                        <div>
                          <p className="text-xs text-slate-400">Player Rank</p>
                          <h2
                            className="font-display text-2xl font-extrabold tracking-tight"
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
                      <div className="mt-3.5 h-2.5 w-full overflow-hidden rounded-full bg-slate-900/90 p-[1px] ring-1 ring-white/8">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${Math.max(4, levelInfo.progressPct)}%` }}
                          transition={{ type: 'spring', stiffness: 120, damping: 20, delay: 0.18 }}
                          className="h-full rounded-full xp-bar-fill"
                        />
                      </div>
                      <div className="mt-2 flex items-center justify-between font-mono text-[11px] text-slate-400 tabular-nums">
                        <span>{levelInfo.progressPct}% to Lv.{levelInfo.level + 1}</span>
                        <span>{Math.floor(saveData.totalPlaytimeSec / 60)}m played</span>
                      </div>
                    </div>

                    <div className="border-t border-white/10 pt-4">
                      <div className="flex items-center justify-between text-xs">
                        <span className="font-display font-bold text-amber-300">Daily Challenge</span>
                        <span className="inline-flex items-center gap-1 font-mono text-slate-300 tabular-nums">
                          <Flame className="h-3.5 w-3.5 text-amber-400" />
                          {saveData.dailyStreak}d streak
                        </span>
                      </div>
                      <p className="mt-1.5 text-sm font-medium leading-snug text-white">
                        {dailyChallenge.description}
                      </p>
                      <div className="mt-3.5 flex items-center justify-between">
                        <span className="font-mono text-xs text-emerald-400">
                          {isDailyComplete ? 'Completed Today' : `+${dailyChallenge.xpReward} XP Reward`}
                        </span>
                        <motion.button
                          type="button"
                          whileHover={{ scale: 1.03 }}
                          whileTap={{ scale: 0.96 }}
                          onClick={() => launchGame(dailyChallenge.gameId)}
                          className="rounded-lg border border-cyan-400/40 bg-cyan-500/18 px-3.5 py-1.5 text-xs font-semibold text-cyan-200 transition-colors hover:bg-cyan-500/28"
                        >
                          {isDailyComplete ? 'Replay' : 'Play Mission'}
                        </motion.button>
                      </div>
                    </div>
                  </motion.div>
                </section>

                {/* Spring-Physics Category Filter Segmented Control + Popularity Sort */}
                <section className="mt-9">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div
                      role="tablist"
                      aria-label="Game categories"
                      className="flex items-center gap-1 overflow-x-auto rounded-xl liquid-glass-subtle p-1"
                    >
                      {CATEGORY_TABS.map((tab) => {
                        const active = filter === tab.id;
                        return (
                          <button
                            key={tab.id}
                            type="button"
                            role="tab"
                            aria-selected={active}
                            onClick={() => setFilter(tab.id)}
                            className={`relative rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                              active ? 'text-slate-950' : 'text-slate-300 hover:text-white'
                            }`}
                          >
                            {active && (
                              <motion.span
                                layoutId="activeCategoryTab"
                                transition={{ type: 'spring', stiffness: 460, damping: 34 }}
                                className="absolute inset-0 rounded-lg bg-gradient-to-r from-cyan-300 to-cyan-400 shadow-[0_6px_18px_-6px_rgba(34,211,238,0.8)]"
                              />
                            )}
                            <span className="relative z-10">
                              {tab.label}
                              <span
                                className={`ml-1.5 font-mono text-[11px] tabular-nums ${
                                  active ? 'text-slate-900/80' : 'text-slate-500'
                                }`}
                              >
                                {categoryCounts[tab.id]}
                              </span>
                            </span>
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
                        className="rounded-xl liquid-glass-subtle px-3 py-1.5 text-xs font-semibold text-slate-100 outline-none transition-colors focus:border-cyan-400"
                      >
                        <option value="popular" className="bg-[#0B1120]">Most Popular (#1–#33)</option>
                        <option value="most-played" className="bg-[#0B1120]">Most Played</option>
                        <option value="highest-score" className="bg-[#0B1120]">Highest Score</option>
                        <option value="shortest" className="bg-[#0B1120]">Shortest Session</option>
                      </select>
                    </div>
                  </div>

                  {/* Organized 33-Game Library */}
                  {filteredGames.length === 0 ? (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.98 }}
                      animate={{ opacity: 1, scale: 1 }}
                      className="mt-6 rounded-2xl liquid-glass p-10 text-center"
                    >
                      <p className="text-sm text-slate-300">No games match your current filter.</p>
                      <button
                        type="button"
                        onClick={() => {
                          setSearchQuery('');
                          setFilter('all');
                          setSortBy('popular');
                        }}
                        className="mt-3 text-xs font-semibold text-cyan-300 hover:text-cyan-200"
                      >
                        Show all 33 games
                      </button>
                    </motion.div>
                  ) : (
                    <div className="mt-7 space-y-12">
                      {showSpotlightSplit && spotlightGames.length > 0 && (
                        <div>
                          <div className="mb-4 flex items-baseline justify-between gap-4 border-b border-white/8 pb-3">
                            <div>
                              <h2 className="font-display text-xl font-extrabold tracking-tight text-white sm:text-2xl">
                                Top Most Popular
                              </h2>
                              <p className="mt-0.5 text-xs text-slate-400">
                                The four most iconic, replayable instant-play hits in BHVSY ARCADE
                              </p>
                            </div>
                            <span className="font-mono text-xs font-semibold text-cyan-300 tabular-nums">
                              #1 – #4
                            </span>
                          </div>
                          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
                            {spotlightGames.map((g, i) => renderGameCard(g, i, true))}
                          </div>
                        </div>
                      )}

                      <div>
                        <div className="mb-4 flex items-baseline justify-between gap-4 border-b border-white/8 pb-3">
                          <div>
                            <h2 className="font-display text-xl font-extrabold tracking-tight text-white sm:text-2xl">
                              {showSpotlightSplit
                                ? 'Full Ranked Library'
                                : `${CATEGORY_TABS.find((t) => t.id === filter)?.label || 'Games'} (${filteredGames.length})`}
                            </h2>
                            <p className="mt-0.5 text-xs text-slate-400">
                              {showSpotlightSplit
                                ? 'All remaining classics, puzzle boards, reflex arenas & physics sandboxes ranked by popularity'
                                : 'Sorted cleanly by your selected order — click any card to launch instantly'}
                            </p>
                          </div>
                          {showSpotlightSplit && (
                            <span className="font-mono text-xs text-slate-400 tabular-nums">
                              #5 – #{GAME_CATALOG.length}
                            </span>
                          )}
                        </div>

                        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                          {catalogGridGames.map((g, i) => renderGameCard(g, i, false))}
                        </div>
                      </div>
                    </div>
                  )}
                </section>

                {/* Prominent Creator Section for Bhavishya Parjapati */}
                <CreatorSpotlight />
              </motion.div>
            )}
          </AnimatePresence>
        </main>

        {/* Quiet Editorial Footer */}
        <footer className="relative z-10 mt-14 border-t border-white/10 bg-[#040711]/85 py-6 backdrop-blur-xl">
          <div className="mx-auto flex max-w-[1360px] flex-wrap items-center justify-between gap-4 px-4 text-xs text-slate-400 sm:px-6">
            <div>
              <strong className="font-display text-sm font-bold text-white">Bhavishya Parjapati</strong> ·
              BHVSY ARCADE (33 Native Games) · Built for instant play at{' '}
              <a
                href="https://bhvsy.github.io/Games"
                target="_blank"
                rel="noopener noreferrer"
                className="text-cyan-400 hover:underline"
              >
                bhvsy.github.io/Games
              </a>
            </div>
            <div className="flex flex-wrap items-center gap-5">
              <a
                href="https://bhvsy.github.io/"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 font-semibold text-cyan-300 transition-colors hover:text-cyan-200"
              >
                Main Website
                <ArrowUpRight className="h-3 w-3" />
              </a>
              <button type="button" onClick={() => setShowAchievements(true)} className="transition-colors hover:text-white">
                Achievements
              </button>
              <button type="button" onClick={() => setShowSettings(true)} className="transition-colors hover:text-white">
                Backup Save
              </button>
            </div>
          </div>
        </footer>

        {/* Spring-Physics Live Achievement / Status Toasts */}
        <div className="pointer-events-none fixed bottom-4 right-4 z-50 flex flex-col items-end gap-2">
          <AnimatePresence initial={false}>
            {toasts.map((t) => (
              <motion.div
                key={t.id}
                layout
                initial={{ opacity: 0, x: 24, scale: 0.94 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0, x: 18, scale: 0.94 }}
                transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                className="pointer-events-auto rounded-xl liquid-glass border-cyan-400/35 px-4 py-2.5 text-xs font-semibold text-cyan-100 shadow-2xl"
              >
                {t.text}
              </motion.div>
            ))}
          </AnimatePresence>
        </div>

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

        {/* Authorized Domain Setup Helper (for GitHub Pages / custom domain Google Sign-In) */}
        <AnimatePresence>
          {unauthorizedHost && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.94, y: 14 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 10 }}
                transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                className="w-full max-w-md rounded-2xl liquid-glass p-6"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-amber-300">One-Time Firebase Domain Setup</p>
                    <h3 className="mt-1 font-display text-lg font-bold text-white">
                      Authorize {unauthorizedHost} for Google Sign-In
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => setUnauthorizedHost(null)}
                    aria-label="Close setup helper"
                    className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <p className="mt-3 text-xs leading-relaxed text-slate-300">
                  Firebase blocks Google Sign-In on external domains until they are allowlisted. Add{' '}
                  <strong className="font-mono text-cyan-300">{unauthorizedHost}</strong> under{' '}
                  <strong className="text-white">Authentication → Settings → Authorized domains</strong>{' '}
                  in your Firebase project (<code className="font-mono text-slate-200">{FIREBASE_PROJECT_ID}</code>).
                </p>
                <div className="mt-4 flex items-center gap-2 rounded-xl border border-white/12 bg-[#070B17] px-3 py-2">
                  <code className="flex-1 truncate font-mono text-xs text-cyan-300">{unauthorizedHost}</code>
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard?.writeText(unauthorizedHost);
                      pushToast(`Copied ${unauthorizedHost}`);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 text-xs font-semibold text-white transition-colors hover:bg-white/15"
                  >
                    <Copy className="h-3 w-3" />
                    Copy
                  </button>
                </div>
                <div className="mt-5 flex flex-wrap items-center gap-2.5">
                  <a
                    href={`https://console.firebase.google.com/project/${FIREBASE_PROJECT_ID}/authentication/settings`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl btn-liquid-primary px-4 py-2.5 text-xs font-bold whitespace-nowrap"
                  >
                    Open Firebase Auth Settings
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </a>
                  <button
                    type="button"
                    onClick={() => setUnauthorizedHost(null)}
                    className="rounded-xl btn-liquid-glass px-4 py-2.5 text-xs font-semibold text-slate-200"
                  >
                    Close
                  </button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </ErrorBoundary>
  );
}
