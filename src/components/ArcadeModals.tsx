import React, { useEffect, useState } from 'react';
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

/* -------------------- ACHIEVEMENTS MODAL -------------------- */
export const AchievementsModal: React.FC<{
  open: boolean;
  onClose: () => void;
  saveData: ArcadeSaveData;
}> = ({ open, onClose, saveData }) => {
  if (!open) return null;
  const unlockedSet = new Set(saveData.achievements);
  const unlockedCount = unlockedSet.size;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="flex max-h-[86dvh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#0E1526] shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/8 px-6 py-4">
          <div>
            <h3 className="font-display text-lg font-bold text-white">Achievements</h3>
            <p className="text-xs text-slate-400">
              {unlockedCount} of {ACHIEVEMENTS.length} unlocked across BHVSY ARCADE
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close achievements"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/5 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="grid gap-3 overflow-y-auto p-6 sm:grid-cols-2">
          {ACHIEVEMENTS.map((ach) => {
            const unlocked = unlockedSet.has(ach.id);
            return (
              <div
                key={ach.id}
                className={`rounded-xl border p-4 ${
                  unlocked
                    ? 'border-emerald-500/30 bg-emerald-950/20'
                    : 'border-white/8 bg-[#0A101E] opacity-75'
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
              </div>
            );
          })}
        </div>
      </div>
    </div>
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

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="flex max-h-[86dvh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#0E1526] shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/8 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <Trophy className="h-5 w-5 text-amber-400" />
            <div>
              <h3 className="font-display text-lg font-bold text-white">Global Leaderboard</h3>
              <p className="text-xs text-slate-400">Live Firestore high scores synced across devices</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close leaderboard"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/5 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="border-b border-white/8 px-6 py-3">
          <select
            value={selectedGame}
            onChange={(e) => setSelectedGame(e.target.value)}
            aria-label="Select game leaderboard"
            className="w-full rounded-xl border border-white/12 bg-[#080D1A] px-3.5 py-2 text-sm text-slate-100 outline-none focus:border-cyan-400"
          >
            {GAME_CATALOG.map((g) => (
              <option key={g.id} value={g.id}>
                {g.title} ({g.categoryLabel})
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
                <div
                  key={r.id}
                  className={`flex items-center justify-between py-2.5 text-sm ${
                    r.uid === currentUid ? 'text-cyan-300 font-semibold' : 'text-slate-200'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="w-6 font-mono text-xs text-slate-500 tabular-nums">
                      #{i + 1}
                    </span>
                    <span className="truncate">{r.displayName}</span>
                    <span className="text-xs text-slate-500">Lv.{r.level}</span>
                  </div>
                  <span className="font-mono font-bold tabular-nums">
                    {r.score.toLocaleString()}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {!currentUid && (
          <div className="flex items-center justify-between gap-3 border-t border-white/8 bg-[#0A101E] px-6 py-3">
            <p className="text-xs text-slate-400">Sign in to publish your best scores globally.</p>
            <button
              type="button"
              onClick={onSignIn}
              className="rounded-lg bg-cyan-500 px-3.5 py-1.5 text-xs font-bold text-slate-950 hover:bg-cyan-400 whitespace-nowrap"
            >
              Sign In
            </button>
          </div>
        )}
      </div>
    </div>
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

  if (!open) return null;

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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="flex max-h-[88dvh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#0E1526] shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/8 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <Sparkles className="h-5 w-5 text-cyan-400" />
            <div>
              <h3 className="font-display text-lg font-bold text-white">AI Strategy Coach</h3>
              <p className="text-xs text-slate-400">
                Fast tactical tips or deep high-thinking performance analysis
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close AI coach"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/5 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {/* Segmented Mode Switcher */}
          <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-[#080D1A] p-1">
            <button
              type="button"
              onClick={() => setMode('fast')}
              className={`flex items-center justify-center gap-2 rounded-lg py-2 text-xs font-semibold transition-colors ${
                mode === 'fast'
                  ? 'bg-cyan-500 text-slate-950'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Zap className="h-3.5 w-3.5" />
              Fast Tip (Flash-Lite)
            </button>
            <button
              type="button"
              onClick={() => setMode('deep')}
              className={`flex items-center justify-center gap-2 rounded-lg py-2 text-xs font-semibold transition-colors ${
                mode === 'deep'
                  ? 'bg-violet-500 text-white'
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
              className="w-full rounded-xl border border-white/12 bg-[#080D1A] p-3 text-sm text-slate-100 placeholder-slate-500 outline-none focus:border-cyan-400"
            />
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-cyan-500 py-2.5 text-sm font-bold text-slate-950 transition-colors hover:bg-cyan-400 disabled:opacity-50"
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
            <div className="mt-4 rounded-xl border border-white/10 bg-[#080D1A] p-4">
              <div className="mb-2 flex items-center justify-between text-xs text-slate-400">
                <span className="font-semibold text-cyan-300">Coach Response</span>
                {usedModel && <span className="font-mono text-[11px]">{usedModel}</span>}
              </div>
              <div className="whitespace-pre-wrap text-sm leading-relaxed text-slate-200">
                {answer}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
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

  if (!open) return null;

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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
      <div className="flex max-h-[88dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-white/10 bg-[#0E1526] shadow-2xl">
        <div className="flex items-center justify-between border-b border-white/8 px-6 py-4">
          <h3 className="font-display text-lg font-bold text-white">Settings &amp; Save Data</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white/5 hover:text-white"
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
          <div className="space-y-3 border-y border-white/8 py-4 text-sm">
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
                  className={`h-6 w-11 rounded-full transition-colors shrink-0 ${
                    item.value ? 'bg-cyan-500' : 'bg-slate-700'
                  }`}
                >
                  <span
                    className={`block h-5 w-5 rounded-full bg-white transition-transform ${
                      item.value ? 'translate-x-5' : 'translate-x-0.5'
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
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/12 bg-white/5 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10"
              >
                <Download className="h-3.5 w-3.5" />
                Export JSON
              </button>
              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-white/12 bg-white/5 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:bg-white/10">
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
                className="flex-1 rounded-lg border border-white/12 bg-[#080D1A] px-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 outline-none focus:border-cyan-400"
              />
              <button
                type="button"
                onClick={handleImportSubmit}
                disabled={!importText.trim()}
                className="rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-cyan-400 disabled:opacity-40"
              >
                Import
              </button>
            </div>
          </div>

          {/* Danger Zone */}
          <div className="border-t border-white/8 pt-4">
            {!confirmReset ? (
              <button
                type="button"
                onClick={() => setConfirmReset(true)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-400 hover:text-rose-300"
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
      </div>
    </div>
  );
};
