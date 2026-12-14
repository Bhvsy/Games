import React from 'react';
import { motion } from 'motion/react';
import {
  ArrowUpRight,
  BookOpen,
  Compass,
  Keyboard,
  Lightbulb,
  Trophy,
} from 'lucide-react';
import { GameMeta } from '../types/arcade';

interface Props {
  game: GameMeta;
  bestScore: number;
  playCount: number;
  onOpenLeaderboard: () => void;
}

export const GameInfoSection: React.FC<Props> = ({
  game,
  bestScore,
  playCount,
  onOpenLeaderboard,
}) => {
  return (
    <motion.section
      key={game.id}
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
      aria-label={`About and how to play ${game.title}`}
      className="mt-5 liquid-glass rounded-2xl p-5 sm:p-7"
    >
      {/* Editorial Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/10 pb-5">
        <div>
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs font-semibold text-cyan-300">
            <span className="font-mono tabular-nums">#{game.popularityRank} Most Popular</span>
            <span className="text-slate-600" aria-hidden="true">·</span>
            <span className="text-slate-300">{game.categoryLabel}</span>
            <span className="text-slate-600" aria-hidden="true">·</span>
            <span className="font-mono text-slate-400 tabular-nums">~{game.avgSessionMin} min session</span>
          </div>
          <h2 className="mt-1.5 font-display text-2xl font-extrabold tracking-tight text-signature-gradient sm:text-3xl">
            About {game.title}
          </h2>
          <p className="mt-1 text-sm text-slate-400">{game.subtitle}</p>
        </div>

        <div className="flex flex-wrap items-center gap-5 text-xs">
          <div className="text-right">
            <div className="text-slate-500">Personal Best</div>
            <div className="font-mono text-base font-bold text-cyan-300 tabular-nums">
              {bestScore.toLocaleString()}
            </div>
          </div>
          <div className="text-right">
            <div className="text-slate-500">Sessions</div>
            <div className="font-mono text-base font-semibold text-slate-200 tabular-nums">
              {playCount}
            </div>
          </div>
          <motion.button
            type="button"
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.96 }}
            onClick={onOpenLeaderboard}
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-400/30 bg-amber-500/12 px-3.5 py-2 font-semibold text-amber-200 transition-colors hover:bg-amber-500/22 whitespace-nowrap"
          >
            <Trophy className="h-3.5 w-3.5" />
            Leaderboard
          </motion.button>
        </div>
      </div>

      {/* Main Content Grid */}
      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        {/* Left Column: About + How to Play */}
        <div className="space-y-6 lg:col-span-7">
          <div>
            <div className="flex items-center gap-2 font-display text-sm font-bold text-cyan-300">
              <BookOpen className="h-4 w-4" />
              <span>Game Overview</span>
            </div>
            <p className="mt-2.5 text-sm leading-relaxed text-slate-200">
              {game.about}
            </p>
          </div>

          <div>
            <div className="flex items-center gap-2 font-display text-sm font-bold text-emerald-300">
              <Compass className="h-4 w-4" />
              <span>How to Play</span>
            </div>
            <ol className="mt-3 space-y-2.5">
              {game.howToPlay.map((step, idx) => (
                <motion.li
                  key={idx}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.28, delay: 0.08 + idx * 0.05, ease: [0.16, 1, 0.3, 1] }}
                  className="flex items-start gap-3 text-sm leading-relaxed text-slate-300"
                >
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border border-cyan-400/25 bg-cyan-500/15 font-mono text-xs font-bold text-cyan-300 tabular-nums">
                    {idx + 1}
                  </span>
                  <span>{step}</span>
                </motion.li>
              ))}
            </ol>
          </div>
        </div>

        {/* Right Column: Controls Table + Pro Strategy Tips */}
        <div className="space-y-5 lg:col-span-5">
          <div className="liquid-glass-subtle rounded-xl p-4">
            <div className="flex items-center gap-2 font-display text-sm font-bold text-cyan-300">
              <Keyboard className="h-4 w-4" />
              <span>Controls Reference</span>
            </div>
            <div className="mt-3 divide-y divide-white/8">
              {game.controls.map((ctrl, idx) => (
                <div key={idx} className="flex items-center justify-between gap-4 py-2.5 text-xs">
                  <kbd className="kbd-glass font-mono font-semibold text-white">{ctrl.key}</kbd>
                  <span className="text-right text-slate-300">{ctrl.action}</span>
                </div>
              ))}
            </div>
          </div>

          {game.proTips && game.proTips.length > 0 && (
            <div className="liquid-glass-subtle rounded-xl p-4">
              <div className="flex items-center gap-2 font-display text-sm font-bold text-amber-300">
                <Lightbulb className="h-4 w-4" />
                <span>Pro Strategy Tips</span>
              </div>
              <ul className="mt-3 space-y-2.5 text-xs leading-relaxed text-slate-300">
                {game.proTips.map((tip, idx) => (
                  <li key={idx} className="flex items-start gap-2.5">
                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-400" />
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      </div>

      {/* Creator Attribution Strip */}
      <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-white/10 pt-4 text-xs text-slate-400">
        <span>
          Engineered by <strong className="font-display text-white">Bhavishya Parjapati</strong> · Zero-download HTML5 Canvas + Procedural Web Audio
        </span>
        <a
          href="https://bhvsy.github.io/"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 font-semibold text-cyan-300 transition-colors hover:text-cyan-200"
        >
          Visit Main Website (bhvsy.github.io)
          <ArrowUpRight className="h-3.5 w-3.5" />
        </a>
      </div>
    </motion.section>
  );
};
