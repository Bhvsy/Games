import React, { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Gamepad2,
  Gauge,
  Heart,
  HelpCircle,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RectangleHorizontal,
  RotateCcw,
  Share2,
  Sparkles,
  Star,
  X,
  Zap,
} from 'lucide-react';
import { createGameInstance } from '../games/registry';
import { soundEngine } from '../engine/audio';
import {
  GameHUD,
  GameInstance,
  GameMeta,
  GameOverPayload,
  GameStateStatus,
  PlayerViewMode,
  VirtualInputAction,
} from '../types/arcade';
import { ErrorBoundary } from './ErrorBoundary';

interface Props {
  game: GameMeta;
  bestScore: number;
  isFavorite: boolean;
  viewMode: PlayerViewMode;
  performanceMode: boolean;
  showFps: boolean;
  showVirtualControls: boolean;
  onChangeViewMode: (mode: PlayerViewMode) => void;
  onTogglePerformance: () => void;
  onToggleFps: () => void;
  onToggleVirtualControls: () => void;
  onToggleFavorite: () => void;
  onBackToHub: () => void;
  onSessionComplete: (payload: GameOverPayload, durationSec: number) => {
    xpEarned: number;
    isNewBest: boolean;
    dailyCompletedNow: boolean;
  };
  onToast: (msg: string) => void;
}

export const GameStagePlayer: React.FC<Props> = ({
  game,
  bestScore,
  isFavorite,
  viewMode,
  performanceMode,
  showFps,
  showVirtualControls,
  onChangeViewMode,
  onTogglePerformance,
  onToggleFps,
  onToggleVirtualControls,
  onToggleFavorite,
  onBackToHub,
  onSessionComplete,
  onToast,
}) => {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const stageContainerRef = useRef<HTMLDivElement | null>(null);
  const instanceRef = useRef<GameInstance | null>(null);
  const sessionStartRef = useRef<number>(Date.now());

  const [status, setStatus] = useState<GameStateStatus>('ready');
  const [hud, setHud] = useState<GameHUD>({ score: 0 });
  const [fps, setFps] = useState<number>(60);
  const [gameOver, setGameOver] = useState<GameOverPayload | null>(null);
  const [sessionReward, setSessionReward] = useState<{
    xpEarned: number;
    isNewBest: boolean;
    dailyCompletedNow: boolean;
  } | null>(null);
  const [showHelp, setShowHelp] = useState(false);
  const [stageResetNonce, setStageResetNonce] = useState(0);

  // Quick low-latency Gemini tip state (gemini-3.5-flash-lite)
  const [quickTip, setQuickTip] = useState<string | null>(null);
  const [quickTipLoading, setQuickTipLoading] = useState(false);
  const [quickTipError, setQuickTipError] = useState<string | null>(null);

  // Mount & strictly clean up game instance on game.id or reset change
  useEffect(() => {
    const container = stageContainerRef.current;
    if (!container) return;

    setGameOver(null);
    setSessionReward(null);
    setQuickTip(null);
    setQuickTipError(null);
    setHud({ score: 0 });
    setStatus('ready');

    const instance = createGameInstance(game.id);
    instanceRef.current = instance;
    instance.setPerformanceMode(performanceMode);

    instance.mount(container, {
      onHudUpdate: (nextHud) => setHud(nextHud),
      onStatusChange: (nextStatus) => {
        setStatus(nextStatus);
        if (nextStatus === 'playing') {
          sessionStartRef.current = Date.now();
        }
      },
      onFpsSample: (sample) => setFps(sample),
      onToast: (msg) => onToast(msg),
      onGameOver: (payload) => {
        const elapsed = Math.max(1, Math.round((Date.now() - sessionStartRef.current) / 1000));
        setGameOver(payload);
        const reward = onSessionComplete(payload, elapsed);
        setSessionReward(reward);
      },
    });

    const ro = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const { width, height } = entry.contentRect;
        if (width > 20 && height > 20) {
          instance.resize(width, height);
        }
      }
    });
    ro.observe(container);

    return () => {
      ro.disconnect();
      instance.destroy();
      instanceRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [game.id, stageResetNonce]);

  useEffect(() => {
    instanceRef.current?.setPerformanceMode(performanceMode);
  }, [performanceMode]);

  // Global keyboard shortcuts for instant Restart (R) & Pause (P / Escape)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;

      if ((e.key === 'r' || e.key === 'R') && (status === 'playing' || status === 'paused' || status === 'gameover')) {
        e.preventDefault();
        handleRestart();
      } else if (e.key === 'p' || e.key === 'P' || e.key === 'Escape') {
        if (showHelp) {
          setShowHelp(false);
          return;
        }
        if (status === 'playing') {
          e.preventDefault();
          instanceRef.current?.pause();
        } else if (status === 'paused') {
          e.preventDefault();
          instanceRef.current?.resume();
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [status, showHelp]);

  // Sync browser Fullscreen API with viewMode gracefully (with iOS/webview fallback)
  const toggleFullscreen = async () => {
    const el = wrapperRef.current;
    if (viewMode === 'fullscreen') {
      if (document.fullscreenElement) {
        try {
          await document.exitFullscreen();
        } catch {
          // Fallback already handled
        }
      }
      onChangeViewMode('standard');
      return;
    }

    onChangeViewMode('fullscreen');
    if (el && typeof el.requestFullscreen === 'function') {
      try {
        await el.requestFullscreen();
      } catch {
        // Graceful CSS fixed-inset fullscreen fallback for iOS Safari / in-app webviews
      }
    }
  };

  useEffect(() => {
    const onFsChange = () => {
      if (!document.fullscreenElement && viewMode === 'fullscreen') {
        // Keep CSS fallback active only if browser did not grant native FS; if user pressed Esc out of native FS, return to standard
        onChangeViewMode('standard');
      }
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, [viewMode, onChangeViewMode]);

  const handleStart = () => {
    soundEngine.click();
    setGameOver(null);
    setSessionReward(null);
    sessionStartRef.current = Date.now();
    instanceRef.current?.start();
  };

  const handleRestart = () => {
    soundEngine.click();
    setGameOver(null);
    setSessionReward(null);
    setQuickTip(null);
    sessionStartRef.current = Date.now();
    instanceRef.current?.restart();
  };

  const handleShareScore = async () => {
    const finalScore = gameOver?.score ?? hud.score;
    const text = `I scored ${finalScore.toLocaleString()} in ${game.title} on BHVSY ARCADE (by Bhavishya Parjapati) — play at https://bhvsy.github.io/Games and beat my score!`;
    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({ title: `${game.title} — BHVSY ARCADE`, text });
        return;
      } catch {
        // Fallback to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      onToast('Score challenge copied to clipboard.');
    } catch {
      onToast('Copy unavailable in this browser context.');
    }
  };

  const fetchQuickTip = async () => {
    setQuickTipLoading(true);
    setQuickTipError(null);
    try {
      const res = await fetch('/api/ai/quick-tip', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          gameTitle: game.title,
          score: gameOver?.score ?? hud.score,
          bestScore,
          reason: gameOver?.reason || '',
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Could not retrieve tactical tip.');
      }
      setQuickTip(data.text);
    } catch (err) {
      setQuickTipError(err instanceof Error ? err.message : 'Quick tip unavailable offline.');
    } finally {
      setQuickTipLoading(false);
    }
  };

  const bindVirtual = (action: VirtualInputAction) => ({
    onPointerDown: (e: React.PointerEvent) => {
      e.preventDefault();
      instanceRef.current?.handleVirtualInput(action, true);
    },
    onPointerUp: (e: React.PointerEvent) => {
      e.preventDefault();
      instanceRef.current?.handleVirtualInput(action, false);
    },
    onPointerLeave: () => {
      instanceRef.current?.handleVirtualInput(action, false);
    },
    onPointerCancel: () => {
      instanceRef.current?.handleVirtualInput(action, false);
    },
  });

  const isFullscreen = viewMode === 'fullscreen';
  const stageHeightClass = isFullscreen
    ? 'flex-1 min-h-0'
    : viewMode === 'theater'
      ? 'h-[62dvh] min-h-[340px] max-h-[760px]'
      : 'aspect-[16/10] sm:aspect-[16/9] min-h-[320px] max-h-[68dvh]';

  return (
    <div
      ref={wrapperRef}
      className={
        isFullscreen
          ? 'fixed inset-0 z-50 flex flex-col bg-[#060913]'
          : 'flex flex-col overflow-hidden rounded-2xl liquid-glass'
      }
    >
      {/* Top Game HUD Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 bg-[#080E1E]/80 px-3 py-2 backdrop-blur-md sm:px-4">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => {
              if (isFullscreen) void toggleFullscreen();
              else onBackToHub();
            }}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 bg-white/5 text-slate-300 transition-colors hover:bg-white/10 hover:text-white shrink-0"
            aria-label={isFullscreen ? 'Exit fullscreen' : 'Back to games catalog'}
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div className="min-w-0">
            <h2 className="truncate font-display text-sm font-bold text-white sm:text-base">
              {game.title}
            </h2>
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <span className="truncate">{hud.extraText || game.categoryLabel}</span>
            </div>
          </div>
        </div>

        {/* Live Tabular Metrics */}
        <div className="flex items-center gap-4 text-xs sm:gap-5">
          {typeof hud.lives === 'number' && (
            <div className="flex items-center gap-1" aria-label={`Lives remaining: ${hud.lives}`}>
              {Array.from({ length: hud.maxLives ?? 3 }).map((_, i) => (
                <Heart
                  key={i}
                  className={`h-3.5 w-3.5 ${
                    i < hud.lives! ? 'fill-rose-500 text-rose-500' : 'text-slate-700'
                  }`}
                />
              ))}
            </div>
          )}

          {hud.secondaryLabel && (
            <div className="hidden sm:flex flex-col items-end">
              <span className="text-[11px] text-slate-500">{hud.secondaryLabel}</span>
              <span className="font-mono font-semibold text-slate-200 tabular-nums">
                {hud.secondaryValue}
              </span>
            </div>
          )}

          <div className="flex flex-col items-end">
            <span className="text-[11px] text-slate-500">Score</span>
            <span className="font-mono text-sm font-bold text-cyan-300 tabular-nums">
              {hud.score.toLocaleString()}
            </span>
          </div>

          <div className="flex flex-col items-end">
            <span className="text-[11px] text-slate-500">Best</span>
            <span className="font-mono text-sm font-semibold text-slate-200 tabular-nums">
              {Math.max(bestScore, hud.score).toLocaleString()}
            </span>
          </div>

          {showFps && (
            <div className="hidden md:flex flex-col items-end">
              <span className="text-[11px] text-slate-500">FPS</span>
              <span className="font-mono text-xs font-semibold text-emerald-400 tabular-nums">
                {fps}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* Adaptive Canvas Stage Viewport */}
      <div className={`relative w-full overflow-hidden bg-[#070A12] ${stageHeightClass}`}>
        <ErrorBoundary
          title={`${game.title} encountered an error`}
          onReset={() => setStageResetNonce((n) => n + 1)}
        >
          <div ref={stageContainerRef} className="h-full w-full game-stage-surface" />
        </ErrorBoundary>

        {/* Ready / Start Overlay */}
        <AnimatePresence>
          {status === 'ready' && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              className="absolute inset-0 z-10 flex items-center justify-center bg-[#040711]/78 p-4 backdrop-blur-md"
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.94, y: 14 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.96, y: 8 }}
                transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                className="w-full max-w-md rounded-2xl liquid-glass p-6 text-center"
              >
                <p className="text-xs font-semibold text-cyan-300">
                  #{game.popularityRank} · {game.categoryLabel}
                </p>
                <h3 className="mt-1.5 font-display text-2xl font-extrabold tracking-tight text-signature-gradient sm:text-3xl">
                  {game.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-300">{game.subtitle}</p>
                <div className="mt-4 flex flex-wrap items-center justify-center gap-x-3 gap-y-2 text-xs text-slate-400">
                  {game.controls.slice(0, 3).map((c, idx) => (
                    <span key={idx} className="inline-flex items-center gap-1.5">
                      <kbd className="kbd-glass font-mono text-[11px] font-semibold text-white">{c.key}</kbd>
                      <span>{c.action}</span>
                    </span>
                  ))}
                </div>
                <motion.button
                  type="button"
                  whileHover={{ y: -2, scale: 1.02 }}
                  whileTap={{ scale: 0.96 }}
                  onClick={handleStart}
                  className="mt-6 inline-flex items-center justify-center gap-2 rounded-xl btn-liquid-primary px-7 py-2.5 text-sm font-bold"
                >
                  <Play className="h-4 w-4 fill-current" />
                  Start Game
                </motion.button>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Pause Overlay */}
        <AnimatePresence>
          {status === 'paused' && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.18 }}
              className="absolute inset-0 z-10 flex items-center justify-center bg-[#040711]/78 p-4 backdrop-blur-md"
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.94, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 8 }}
                transition={{ type: 'spring', stiffness: 400, damping: 30 }}
                className="w-full max-w-xs rounded-2xl liquid-glass p-6 text-center"
              >
                <h3 className="font-display text-xl font-extrabold text-white">Game Paused</h3>
                <p className="mt-1 text-xs text-slate-400">Press P or Resume to jump right back in.</p>
                <div className="mt-5 flex flex-col gap-2.5">
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.97 }}
                    onClick={() => instanceRef.current?.resume()}
                    className="inline-flex items-center justify-center gap-2 rounded-xl btn-liquid-primary px-4 py-2.5 text-sm font-bold"
                  >
                    <Play className="h-4 w-4 fill-current" />
                    Resume
                  </motion.button>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.97 }}
                    onClick={handleRestart}
                    className="inline-flex items-center justify-center gap-2 rounded-xl btn-liquid-glass px-4 py-2 text-sm font-medium text-slate-200"
                  >
                    <RotateCcw className="h-4 w-4" />
                    Restart (R)
                  </motion.button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Game Over Summary Overlay */}
        <AnimatePresence>
          {status === 'gameover' && gameOver && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.22 }}
              className="absolute inset-0 z-20 flex items-center justify-center overflow-y-auto bg-[#040711]/82 p-4 backdrop-blur-md"
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.92, y: 18 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: 10 }}
                transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                className="w-full max-w-md rounded-2xl liquid-glass p-6"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold text-cyan-300">
                      {gameOver.isWin ? 'Victory Achieved' : 'Run Complete'}
                    </p>
                    <h3 className="mt-0.5 font-display text-3xl font-extrabold tracking-tight text-white tabular-nums">
                      {gameOver.score.toLocaleString()}{' '}
                      <span className="text-sm font-normal text-slate-400">{game.scoreUnit || 'pts'}</span>
                    </h3>
                  </div>
                  {sessionReward && (
                    <motion.div
                      initial={{ opacity: 0, scale: 0.85 }}
                      animate={{ opacity: 1, scale: 1 }}
                      transition={{ type: 'spring', stiffness: 420, damping: 24, delay: 0.1 }}
                      className="text-right"
                    >
                      <span className="font-mono text-sm font-bold text-emerald-400 tabular-nums">
                        +{sessionReward.xpEarned} XP
                      </span>
                      {sessionReward.isNewBest && (
                        <p className="text-xs font-semibold text-amber-300">New High Score</p>
                      )}
                      {sessionReward.dailyCompletedNow && (
                        <p className="text-xs font-semibold text-cyan-300">Daily Mission Cleared</p>
                      )}
                    </motion.div>
                  )}
                </div>

                {gameOver.reason && (
                  <p className="mt-2 text-sm text-slate-300">{gameOver.reason}</p>
                )}

                {gameOver.stats && gameOver.stats.length > 0 && (
                  <div className="mt-4 grid grid-cols-2 gap-2.5 border-y border-white/10 py-3 sm:grid-cols-3">
                    {gameOver.stats.map((st, idx) => (
                      <motion.div
                        key={idx}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.22, delay: 0.08 + idx * 0.04 }}
                      >
                        <div className="text-[11px] text-slate-500">{st.label}</div>
                        <div className="font-mono text-sm font-semibold text-slate-100 tabular-nums">
                          {st.value}
                        </div>
                      </motion.div>
                    ))}
                  </div>
                )}

                {/* Quick Low-Latency AI Tip (gemini-3.5-flash-lite) */}
                {quickTip && (
                  <motion.div
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="mt-3 rounded-xl border border-cyan-500/25 bg-cyan-950/30 p-3 text-xs leading-relaxed text-cyan-100"
                  >
                    <div className="mb-1 font-semibold text-cyan-300">Fast Tactical Tip</div>
                    {quickTip}
                  </motion.div>
                )}
                {quickTipError && (
                  <p className="mt-2 text-xs text-rose-400">{quickTipError}</p>
                )}

                <div className="mt-5 flex flex-wrap items-center gap-2.5">
                  <motion.button
                    type="button"
                    whileHover={{ y: -1 }}
                    whileTap={{ scale: 0.96 }}
                    onClick={handleRestart}
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl btn-liquid-primary px-4 py-2.5 text-sm font-bold whitespace-nowrap"
                  >
                    <RotateCcw className="h-4 w-4" />
                    Play Again
                  </motion.button>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    onClick={() => void handleShareScore()}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl btn-liquid-glass px-3.5 py-2.5 text-sm font-medium text-slate-200 whitespace-nowrap"
                  >
                    <Share2 className="h-4 w-4" />
                    Share
                  </motion.button>
                  <motion.button
                    type="button"
                    whileTap={{ scale: 0.96 }}
                    onClick={() => void fetchQuickTip()}
                    disabled={quickTipLoading}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-indigo-400/35 bg-indigo-500/14 px-3.5 py-2.5 text-sm font-medium text-indigo-200 transition-colors hover:bg-indigo-500/24 disabled:opacity-50 whitespace-nowrap"
                  >
                    <Sparkles className="h-4 w-4" />
                    {quickTipLoading ? 'Thinking...' : 'Quick Tip'}
                  </motion.button>
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Optional On-Screen Virtual Arcade D-Pad / Action Controls */}
      {showVirtualControls && game.virtualControls !== 'none' && (
        <div className="flex items-center justify-between gap-4 border-t border-white/8 bg-[#090E1A] px-4 py-3 game-stage-surface">
          {game.virtualControls === 'dpad' && (
            <div className="grid grid-cols-3 gap-1.5">
              <div />
              <button
                type="button"
                aria-label="Up"
                {...bindVirtual('up')}
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/12 bg-white/5 text-slate-200 active:bg-cyan-500 active:text-slate-950"
              >
                <ChevronUp className="h-5 w-5" />
              </button>
              <div />
              <button
                type="button"
                aria-label="Left"
                {...bindVirtual('left')}
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/12 bg-white/5 text-slate-200 active:bg-cyan-500 active:text-slate-950"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
              <button
                type="button"
                aria-label="Down"
                {...bindVirtual('down')}
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/12 bg-white/5 text-slate-200 active:bg-cyan-500 active:text-slate-950"
              >
                <ChevronDown className="h-5 w-5" />
              </button>
              <button
                type="button"
                aria-label="Right"
                {...bindVirtual('right')}
                className="flex h-11 w-11 items-center justify-center rounded-xl border border-white/12 bg-white/5 text-slate-200 active:bg-cyan-500 active:text-slate-950"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </div>
          )}

          {game.virtualControls === 'leftright' && (
            <div className="flex items-center gap-2.5">
              <button
                type="button"
                aria-label="Move Left"
                {...bindVirtual('left')}
                className="flex h-12 w-16 items-center justify-center rounded-xl border border-white/12 bg-white/5 text-slate-200 active:bg-cyan-500 active:text-slate-950"
              >
                <ChevronLeft className="h-6 w-6" />
              </button>
              <button
                type="button"
                aria-label="Move Right"
                {...bindVirtual('right')}
                className="flex h-12 w-16 items-center justify-center rounded-xl border border-white/12 bg-white/5 text-slate-200 active:bg-cyan-500 active:text-slate-950"
              >
                <ChevronRight className="h-6 w-6" />
              </button>
            </div>
          )}

          {game.virtualControls === 'tap' && (
            <p className="text-xs text-slate-400">Tap anywhere on stage or use the action pad</p>
          )}

          <button
            type="button"
            {...bindVirtual('action')}
            className="ml-auto flex h-14 min-w-[96px] items-center justify-center rounded-2xl border border-cyan-400/40 bg-cyan-500/20 px-5 font-display text-sm font-bold text-cyan-200 active:bg-cyan-500 active:text-slate-950"
          >
            {game.actionLabel || 'Action'}
          </button>
        </div>
      )}

      {/* YouTube-Style Bottom Player Control Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/8 bg-[#0A0F1C] px-3 py-2 sm:px-4">
        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => {
              if (status === 'ready') handleStart();
              else if (status === 'playing') instanceRef.current?.pause();
              else if (status === 'paused') instanceRef.current?.resume();
              else handleRestart();
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10 whitespace-nowrap"
          >
            {status === 'playing' ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            {status === 'playing' ? 'Pause' : status === 'paused' ? 'Resume' : 'Play'}
          </button>

          <button
            type="button"
            onClick={handleRestart}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-slate-200 hover:bg-white/10 whitespace-nowrap"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Restart
          </button>

          <button
            type="button"
            onClick={onToggleFavorite}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap ${
              isFavorite
                ? 'border-amber-400/40 bg-amber-500/15 text-amber-300'
                : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
            }`}
          >
            <Star className={`h-3.5 w-3.5 ${isFavorite ? 'fill-amber-400' : ''}`} />
            {isFavorite ? 'Saved' : 'Favorite'}
          </button>

          <button
            type="button"
            onClick={() => setShowHelp(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:bg-white/10 whitespace-nowrap"
          >
            <HelpCircle className="h-3.5 w-3.5" />
            Controls
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {game.virtualControls !== 'none' && (
            <button
              type="button"
              onClick={onToggleVirtualControls}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap ${
                showVirtualControls
                  ? 'border-cyan-400/40 bg-cyan-500/15 text-cyan-200'
                  : 'border-white/10 bg-white/5 text-slate-400 hover:text-slate-200'
              }`}
              title="Toggle on-screen touch arcade pad"
            >
              <Gamepad2 className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Touch Pad</span>
            </button>
          )}

          <button
            type="button"
            onClick={onTogglePerformance}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap ${
              performanceMode
                ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-300'
                : 'border-white/10 bg-white/5 text-slate-400 hover:text-slate-200'
            }`}
            title="Reduce glow & particle load on low-end devices"
          >
            <Zap className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Perf</span>
          </button>

          <button
            type="button"
            onClick={onToggleFps}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap ${
              showFps
                ? 'border-cyan-400/40 bg-cyan-500/15 text-cyan-200'
                : 'border-white/10 bg-white/5 text-slate-400 hover:text-slate-200'
            }`}
            title="Toggle real-time FPS counter"
          >
            <Gauge className="h-3.5 w-3.5" />
            <span className="hidden md:inline">FPS</span>
          </button>

          <button
            type="button"
            onClick={() => void handleShareScore()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:bg-white/10 whitespace-nowrap"
            title="Share your score"
          >
            <Share2 className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => onChangeViewMode(viewMode === 'theater' ? 'standard' : 'theater')}
            className={`hidden sm:inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap ${
              viewMode === 'theater'
                ? 'border-cyan-400/40 bg-cyan-500/15 text-cyan-200'
                : 'border-white/10 bg-white/5 text-slate-300 hover:bg-white/10'
            }`}
            title="Theater Mode"
          >
            <RectangleHorizontal className="h-3.5 w-3.5" />
            <span className="hidden lg:inline">Theater</span>
          </button>

          <button
            type="button"
            onClick={() => void toggleFullscreen()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:bg-white/10 whitespace-nowrap"
            title="Fullscreen Mode"
          >
            {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            <span className="hidden lg:inline">{isFullscreen ? 'Exit' : 'Fullscreen'}</span>
          </button>
        </div>
      </div>

      {/* How to Play & Controls Modal */}
      <AnimatePresence>
        {showHelp && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={(e) => {
              if (e.target === e.currentTarget) setShowHelp(false);
            }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.94, y: 14 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              transition={{ type: 'spring', stiffness: 390, damping: 30 }}
              className="w-full max-w-md rounded-2xl liquid-glass p-6"
            >
              <div className="flex items-center justify-between">
                <h3 className="font-display text-lg font-extrabold text-signature-gradient">
                  How to Play — {game.title}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowHelp(false)}
                  aria-label="Close instructions"
                  className="rounded-lg p-1 text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <ul className="mt-4 space-y-2 text-sm text-slate-300">
                {game.howToPlay.map((line, i) => (
                  <li key={i} className="leading-relaxed">
                    <span className="mr-1.5 font-mono text-xs font-bold text-cyan-300">{i + 1}.</span>
                    {line}
                  </li>
                ))}
              </ul>
              <div className="mt-5 border-t border-white/10 pt-4">
                <h4 className="font-display text-xs font-bold text-slate-300">Controls</h4>
                <div className="mt-2.5 space-y-2 text-sm">
                  {game.controls.map((c, i) => (
                    <div key={i} className="flex items-center justify-between gap-4">
                      <kbd className="kbd-glass font-mono text-xs text-cyan-200">{c.key}</kbd>
                      <span className="text-right text-xs text-slate-300">{c.action}</span>
                    </div>
                  ))}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowHelp(false)}
                className="mt-6 w-full rounded-xl btn-liquid-primary py-2.5 text-sm font-bold"
              >
                Back to Stage
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
