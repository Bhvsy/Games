import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Award,
  Brain,
  CheckCircle2,
  Download,
  Lock,
  Sparkles,
  Trash2,
  Trophy,
  Upload,
  Volume2,
  VolumeX,
  X,
  Zap,
} from 'lucide-react';
import { GAME_CATALOG } from '../data/catalog';
import {
  ACHIEVEMENTS,
  calculateLevelFromXp,
  exportSaveJson,
  fetchGameLeaderboard,
  importSaveJson,
} from '../engine/storage';
import { ArcadeSaveData, ArcadeSettings, LeaderboardRecord } from '../types/arcade';

const MODAL_SPRING = { type: 'spring' as const, stiffness: 390, damping: 30 };

/* -------------------- ACHIEVEMENTS MODAL -------------------- */
export const AchievementsModal: React.FC<{
  open: boolean;
  onClose: () => void;
  saveData: ArcadeSaveData;
}> = ({ open, onClose, saveData }) => {
  const unlockedSet = new Set(saveData.achievements);
  const unlockedCount = unlockedSet.size;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={MODAL_SPRING}
            className="flex max-h-[86dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl liquid-glass"
          >
            <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
              <div>
                <h3 className="font-display text-lg font-extrabold tracking-tight text-signature-gradient">
                  Achievements
                </h3>
                <p className="text-xs text-slate-400 tabular-nums">
                  {unlockedCount} of {ACHIEVEMENTS.length} unlocked across BHVSY ARCADE
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close achievements"
                className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid gap-3 overflow-y-auto p-6 sm:grid-cols-2">
              {ACHIEVEMENTS.map((ach, idx) => {
                const unlocked = unlockedSet.has(ach.id);
                return (
                  <motion.div
                    key={ach.id}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.24, delay: Math.min(idx * 0.025, 0.25), ease: [0.16, 1, 0.3, 1] }}
                    className={`rounded-xl border p-4 transition-colors ${
                      unlocked
                        ? 'border-emerald-400/35 bg-emerald-950/25 shadow-[inset_0_1px_0_rgba(52,211,153,0.16)]'
                        : 'border-white/8 bg-[#070C18]/80 opacity-75'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        {unlocked ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                        ) : (
                          <Lock className="h-4 w-4 text-slate-500 shrink-0" />
                        )}
                        <h4 className="font-display text-sm font-bold text-white">{ach.title}</h4>
                      </div>
                      <span className="font-mono text-xs text-cyan-300 tabular-nums">
                        +{ach.xpReward} XP
                      </span>
                    </div>
                    <p className="mt-1.5 text-xs leading-relaxed text-slate-400">{ach.description}</p>
                  </motion.div>
                );
              })}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

/* -------------------- LEADERBOARD MODAL -------------------- */
export const LeaderboardModal: React.FC<{
  open: boolean;
  onClose: () => void;
  initialGameId: string;
  currentUid: string | null;
  onSignIn: () => void;
}> = ({ open, onClose, initialGameId, currentUid, onSignIn }) => {
  const [selectedGame, setSelectedGame] = useState(initialGameId || GAME_CATALOG[0].id);
  const [rows, setRows] = useState<LeaderboardRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetchGameLeaderboard(selectedGame)
      .then((list) => {
        if (!cancelled) setRows(list);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Unable to load leaderboard.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, selectedGame]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={MODAL_SPRING}
            className="flex max-h-[86dvh] w-full max-w-xl flex-col overflow-hidden rounded-2xl liquid-glass"
          >
            <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
              <div className="flex items-center gap-2.5">
                <Trophy className="h-5 w-5 text-amber-400" />
                <div>
                  <h3 className="font-display text-lg font-extrabold tracking-tight text-signature-gradient">
                    Global Leaderboard
                  </h3>
                  <p className="text-xs text-slate-400">Live Firestore high scores synced across devices</p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close leaderboard"
                className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="border-b border-white/10 px-6 py-3">
              <select
                value={selectedGame}
                onChange={(e) => setSelectedGame(e.target.value)}
                aria-label="Select game leaderboard"
                className="w-full rounded-xl border border-white/12 bg-[#070B18] px-3.5 py-2 text-sm text-slate-100 outline-none transition-colors focus:border-cyan-400"
              >
                {GAME_CATALOG.map((g) => (
                  <option key={g.id} value={g.id}>
                    #{g.popularityRank} {g.title} ({g.categoryLabel})
                  </option>
                ))}
              </select>
            </div>

            <div className="flex-1 overflow-y-auto p-6">
              {loading && <p className="text-center text-sm text-slate-400">Loading rankings...</p>}
              {error && (
                <p className="rounded-xl border border-rose-500/30 bg-rose-950/30 p-3 text-xs text-rose-200">
                  {error}
                </p>
              )}
              {!loading && !error && rows.length === 0 && (
                <div className="py-8 text-center">
                  <Award className="mx-auto h-8 w-8 text-slate-600" />
                  <p className="mt-2 text-sm text-slate-300">No scores posted for this game yet.</p>
                  <p className="mt-1 text-xs text-slate-500">
                    Sign in with Google and finish a run to claim the #1 rank.
                  </p>
                </div>
              )}
              {!loading && rows.length > 0 && (
                <div className="divide-y divide-white/6">
                  {rows.map((r, i) => (
                    <motion.div
                      key={r.id}
                      initial={{ opacity: 0, x: -8 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.2, delay: Math.min(i * 0.03, 0.25) }}
                      className={`flex items-center justify-between py-2.5 text-sm ${
                        r.uid === currentUid ? 'font-semibold text-cyan-300' : 'text-slate-200'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="w-6 font-mono text-xs text-slate-500 tabular-nums">
                          #{i + 1}
                        </span>
                        <span className="truncate">{r.displayName}</span>
                        <span className="font-mono text-xs text-slate-500 tabular-nums">Lv.{r.level}</span>
                      </div>
                      <span className="font-mono font-bold tabular-nums">
                        {r.score.toLocaleString()}
                      </span>
                    </motion.div>
                  ))}
                </div>
              )}
            </div>

            {!currentUid && (
              <div className="flex items-center justify-between gap-3 border-t border-white/10 bg-[#070B18]/90 px-6 py-3.5">
                <p className="text-xs text-slate-400">Sign in to publish your best scores globally.</p>
                <button
                  type="button"
                  onClick={onSignIn}
                  className="rounded-lg btn-liquid-primary px-4 py-1.5 text-xs font-bold whitespace-nowrap"
                >
                  Sign In
                </button>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

/* -------------------- AI ARCADE COACH MODAL -------------------- */
export const AiCoachModal: React.FC<{
  open: boolean;
  onClose: () => void;
  saveData: ArcadeSaveData;
  activeGameTitle?: string;
}> = ({ open, onClose, saveData, activeGameTitle }) => {
  const [mode, setMode] = useState<'fast' | 'deep'>('fast');
  const [prompt, setPrompt] = useState('');
  const [answer, setAnswer] = useState<string | null>(null);
  const [usedModel, setUsedModel] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const runCoach = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setAnswer(null);

    try {
      if (mode === 'fast') {
        const res = await fetch('/api/ai/quick-tip', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            gameTitle: activeGameTitle || 'BHVSY ARCADE',
            bestScore: Math.max(0, ...Object.values(saveData.highScores)),
            question:
              prompt.trim() ||
              `Give me an instant pro tactic for ${activeGameTitle || 'Neon Metro Dash and Stroop Glitch'}.`,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Fast tip request failed.');
        setAnswer(data.text);
        setUsedModel(data.model || 'gemini-3.5-flash-lite');
      } else {
        const prog = calculateLevelFromXp(saveData.xp);
        const res = await fetch('/api/ai/deep-coach', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            playerStats: {
              level: prog.level,
              rank: prog.rank.name,
              xp: saveData.xp,
              dailyStreak: saveData.dailyStreak,
              fastestReactionMs: saveData.fastestReactionMs,
              highScores: saveData.highScores,
              playCounts: saveData.playCounts,
            },
            focusPrompt:
              prompt.trim() ||
              'Analyze my high scores, cognitive reaction metrics, and play history to build a 3-drill strategy plan.',
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || 'Deep thinking audit failed.');
        setAnswer(data.text);
        setUsedModel(`${data.model || 'gemini-4-carbon'} (High Thinking)`);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to reach AI Coach. Check your API key in Settings > Secrets.'
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={MODAL_SPRING}
            className="flex max-h-[88dvh] w-full max-w-xl flex-col overflow-hidden rounded-2xl liquid-glass"
          >
            <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
              <div className="flex items-center gap-2.5">
                <Sparkles className="h-5 w-5 text-cyan-400" />
                <div>
                  <h3 className="font-display text-lg font-extrabold tracking-tight text-signature-gradient">
                    AI Strategy Coach
                  </h3>
                  <p className="text-xs text-slate-400">
                    Fast tactical tips or deep high-thinking performance analysis
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close AI coach"
                className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6">
              {/* Segmented Mode Switcher */}
              <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#070B18] p-1 ring-1 ring-white/8">
                <button
                  type="button"
                  onClick={() => setMode('fast')}
                  className={`flex items-center justify-center gap-2 rounded-lg py-2 text-xs font-semibold transition-all ${
                    mode === 'fast'
                      ? 'bg-cyan-400 text-slate-950 shadow'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Zap className="h-3.5 w-3.5" />
                  Fast Tip (Flash-Lite)
                </button>
                <button
                  type="button"
                  onClick={() => setMode('deep')}
                  className={`flex items-center justify-center gap-2 rounded-lg py-2 text-xs font-semibold transition-all ${
                    mode === 'deep'
                      ? 'bg-indigo-500 text-white shadow'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Brain className="h-3.5 w-3.5" />
                  Deep Audit (High Thinking)
                </button>
              </div>

              <form onSubmit={(e) => void runCoach(e)} className="mt-4 space-y-3">
                <textarea
                  value={prompt}
                  onChange={(e) => setPrompt(e.target.value)}
                  rows={3}
                  placeholder={
                    mode === 'fast'
                      ? 'Ask a quick tactic question (e.g., How do I pass wave 6 boss in Starfield Blaster?)'
                      : 'Ask for a deep profile breakdown or custom cognitive training regimen...'
                  }
                  className="w-full rounded-xl border border-white/12 bg-[#070B18] p-3 text-sm text-slate-100 placeholder-slate-500 outline-none transition-colors focus:border-cyan-400"
                />
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full rounded-xl btn-liquid-primary py-2.5 text-sm font-bold disabled:opacity-50"
                >
                  {loading
                    ? mode === 'deep'
                      ? 'Running Deep Reasoning...'
                      : 'Fetching Instant Tip...'
                    : mode === 'deep'
                      ? 'Run Deep Strategy Audit'
                      : 'Get Instant Tactical Tip'}
                </button>
              </form>

              {error && (
                <div className="mt-4 rounded-xl border border-rose-500/30 bg-rose-950/30 p-3.5 text-xs leading-relaxed text-rose-200">
                  {error}
                  {mode === 'deep' && (
                    <p className="mt-1.5 text-slate-300">
                      Note: Deep Audit uses <code className="font-mono">gemini-4-carbon</code> (paid API key).
                      Switch to <strong className="text-cyan-300">Fast Tip</strong> for low-latency advice anytime.
                    </p>
                  )}
                </div>
              )}

              {answer && (
                <motion.div
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="mt-4 rounded-xl border border-white/10 bg-[#070B18] p-4"
                >
                  <div className="mb-2 flex items-center justify-between text-xs text-slate-400">
                    <span className="font-semibold text-cyan-300">Coach Response</span>
                    {usedModel && <span className="font-mono text-[11px]">{usedModel}</span>}
                  </div>
                  <div className="whitespace-pre-wrap text-sm leading-relaxed text-slate-200">
                    {answer}
                  </div>
                </motion.div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

/* -------------------- SETTINGS & SAVE DATA MODAL -------------------- */
export const SettingsModal: React.FC<{
  open: boolean;
  onClose: () => void;
  saveData: ArcadeSaveData;
  onUpdateSettings: (patch: Partial<ArcadeSettings>) => void;
  onImportSave: (imported: ArcadeSaveData) => void;
  onResetSave: () => void;
  onToast: (msg: string) => void;
}> = ({ open, onClose, saveData, onUpdateSettings, onImportSave, onResetSave, onToast }) => {
  const [importText, setImportText] = useState('');
  const [confirmReset, setConfirmReset] = useState(false);

  const handleDownloadJson = () => {
    const json = exportSaveJson(saveData);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bhvsy-arcade-save-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onToast('Save data exported as JSON.');
  };

  const handleImportSubmit = () => {
    try {
      const parsed = importSaveJson(importText);
      onImportSave(parsed);
      setImportText('');
      onToast('Save data imported successfully.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Invalid JSON save file.');
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = importSaveJson(String(reader.result || ''));
        onImportSave(parsed);
        onToast('Save file imported successfully.');
      } catch (err) {
        onToast(err instanceof Error ? err.message : 'Could not parse save file.');
      }
    };
    reader.readAsText(file);
  };

  const s = saveData.settings;

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-md"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.94, y: 16 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 10 }}
            transition={MODAL_SPRING}
            className="flex max-h-[88dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl liquid-glass"
          >
            <div className="flex items-center justify-between border-b border-white/10 px-6 py-4">
              <h3 className="font-display text-lg font-extrabold tracking-tight text-signature-gradient">
                Settings &amp; Save Data
              </h3>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close settings"
                className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-white/10 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-5 overflow-y-auto p-6">
              {/* Audio Volume */}
              <div>
                <div className="flex items-center justify-between text-sm">
                  <span className="font-medium text-slate-200">Procedural Audio Volume</span>
                  <button
                    type="button"
                    onClick={() => onUpdateSettings({ muted: !s.muted })}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-cyan-300"
                  >
                    {s.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
                    {s.muted ? 'Muted' : `${Math.round(s.volume * 100)}%`}
                  </button>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={s.muted ? 0 : s.volume}
                  onChange={(e) =>
                    onUpdateSettings({ volume: Number(e.target.value), muted: Number(e.target.value) === 0 })
                  }
                  className="mt-2 w-full accent-cyan-400"
                />
              </div>

              {/* Toggle Rows */}
              <div className="space-y-3 border-y border-white/10 py-4 text-sm">
                {[
                  {
                    label: 'Mobile Haptic Feedback',
                    desc: 'Subtle vibration on collisions, merges, and unlocks',
                    value: s.haptics,
                    toggle: () => onUpdateSettings({ haptics: !s.haptics }),
                  },
                  {
                    label: 'Performance Mode',
                    desc: 'Reduces particle density & glow shaders for older phones',
                    value: s.performanceMode,
                    toggle: () => onUpdateSettings({ performanceMode: !s.performanceMode }),
                  },
                  {
                    label: 'Show Live FPS Meter',
                    desc: 'Display real-time frame rate inside the game stage HUD',
                    value: s.showFps,
                    toggle: () => onUpdateSettings({ showFps: !s.showFps }),
                  },
                  {
                    label: 'On-Screen Virtual Arcade Pad',
                    desc: 'Show touch D-pad & Action buttons below compatible games',
                    value: s.showVirtualControls,
                    toggle: () => onUpdateSettings({ showVirtualControls: !s.showVirtualControls }),
                  },
                ].map((item, i) => (
                  <div key={i} className="flex items-center justify-between gap-4">
                    <div>
                      <div className="font-medium text-slate-200">{item.label}</div>
                      <div className="text-xs text-slate-400">{item.desc}</div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={item.value}
                      onClick={item.toggle}
                      className={`h-6 w-11 rounded-full p-0.5 transition-colors shrink-0 ${
                        item.value ? 'bg-cyan-400' : 'bg-slate-700'
                      }`}
                    >
                      <motion.span
                        layout
                        transition={{ type: 'spring', stiffness: 520, damping: 30 }}
                        className={`block h-5 w-5 rounded-full bg-white shadow ${
                          item.value ? 'ml-auto' : 'mr-auto'
                        }`}
                      />
                    </button>
                  </div>
                ))}
              </div>

              {/* Save Data Export / Import */}
              <div>
                <h4 className="font-display text-sm font-bold text-white">
                  Backup &amp; Transfer Save Data (JSON)
                </h4>
                <p className="mt-1 text-xs text-slate-400">
                  Export your high scores, XP, achievements, and daily streak from{' '}
                  <code className="font-mono text-slate-300">bhvsy_arcade_v1</code> or restore on another device.
                </p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={handleDownloadJson}
                    className="inline-flex items-center gap-1.5 rounded-lg btn-liquid-glass px-3.5 py-2 text-xs font-semibold text-slate-200"
                  >
                    <Download className="h-3.5 w-3.5" />
                    Export JSON
                  </button>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg btn-liquid-glass px-3.5 py-2 text-xs font-semibold text-slate-200">
                    <Upload className="h-3.5 w-3.5" />
                    Upload JSON File
                    <input type="file" accept="application/json" onChange={handleFileUpload} className="hidden" />
                  </label>
                </div>

                <div className="mt-3 flex gap-2">
                  <input
                    type="text"
                    value={importText}
                    onChange={(e) => setImportText(e.target.value)}
                    placeholder="Or paste exported JSON save string..."
                    className="flex-1 rounded-lg border border-white/12 bg-[#070B18] px-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 outline-none focus:border-cyan-400"
                  />
                  <button
                    type="button"
                    onClick={handleImportSubmit}
                    disabled={!importText.trim()}
                    className="rounded-lg btn-liquid-primary px-3.5 py-1.5 text-xs font-bold disabled:opacity-40"
                  >
                    Import
                  </button>
                </div>
              </div>

              {/* Danger Zone */}
              <div className="border-t border-white/10 pt-4">
                {!confirmReset ? (
                  <button
                    type="button"
                    onClick={() => setConfirmReset(true)}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-400 transition-colors hover:text-rose-300"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Reset local progress
                  </button>
                ) : (
                  <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-500/30 bg-rose-950/25 p-3">
                    <span className="text-xs text-rose-200">Clear all local scores and XP?</span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setConfirmReset(false)}
                        className="rounded-lg px-2.5 py-1 text-xs text-slate-300 hover:bg-white/5"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onResetSave();
                          setConfirmReset(false);
                          onToast('Local save data cleared.');
                        }}
                        className="rounded-lg bg-rose-500 px-3 py-1 text-xs font-bold text-white hover:bg-rose-400"
                      >
                        Confirm Reset
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
