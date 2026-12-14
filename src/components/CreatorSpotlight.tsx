import React from 'react';
import { motion } from 'motion/react';
import { ArrowUpRight, Globe, ShieldCheck, TrendingUp, Cpu } from 'lucide-react';

export const CreatorSpotlight: React.FC = () => {
  return (
    <motion.section
      id="creator"
      initial={{ opacity: 0, y: 18 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-60px' }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      className="mt-14 liquid-glass rounded-2xl p-6 sm:p-8"
    >
      <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
        <div className="lg:col-span-7">
          <p className="text-xs font-semibold text-cyan-300">
            Created &amp; Architected By
          </p>
          <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-white sm:text-4xl">
            Bhavishya Parjapati
          </h2>
          <p className="mt-1.5 text-sm font-medium text-slate-400">
            Founder of Bhvsy OS · Digital Architect, Software Builder &amp; Trader · Hisar, India
          </p>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-slate-300">
            BHVSY ARCADE is part of <strong className="text-white">Bhvsy OS</strong>—the personal
            digital ecosystem crafted by <strong className="text-white">Bhavishya Parjapati</strong>.
            Operating at the intersection of global financial markets, funded prop-firm trading systems,
            and precision web engineering, Bhavishya builds fast, resilient software designed to work
            cleanly without bloat.
          </p>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <a
              href="https://bhvsy.github.io/"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-xl bg-cyan-400 px-5 py-2.5 text-sm font-bold text-slate-950 transition-colors hover:bg-cyan-300 whitespace-nowrap"
            >
              <Globe className="h-4 w-4" />
              Visit Main Website
              <ArrowUpRight className="h-4 w-4" />
            </a>
            <a
              href="https://bhvsy.github.io/Games"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-medium text-slate-200 transition-colors hover:bg-white/10 whitespace-nowrap"
            >
              bhvsy.github.io/Games
              <ArrowUpRight className="h-4 w-4" />
            </a>
          </div>
        </div>

        <div className="grid gap-3 lg:col-span-5">
          <div className="liquid-glass-subtle rounded-xl p-4 transition-colors hover:border-cyan-400/35">
            <div className="flex items-center gap-2.5">
              <Cpu className="h-4 w-4 text-cyan-400 shrink-0" />
              <h3 className="font-display text-sm font-bold text-white">Bhvsy OS</h3>
              <span className="ml-auto text-xs text-slate-500">Digital Ecosystem</span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
              Bhavishya Parjapati&apos;s flagship web portal housing AI Lab, The Vault, custom trading
              utilities, setup blueprints, and BHVSY ARCADE.
            </p>
          </div>

          <div className="liquid-glass-subtle rounded-xl p-4 transition-colors hover:border-emerald-400/35">
            <div className="flex items-center gap-2.5">
              <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0" />
              <h3 className="font-display text-sm font-bold text-white">RakshaNet</h3>
              <span className="ml-auto text-xs text-slate-500">AI Cyber Shield</span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
              AI-powered Android fraud protection app detecting suspicious links, UPI IDs, and scam
              messages with plain explanations in English, Hindi, and Haryanvi.
            </p>
          </div>

          <div className="liquid-glass-subtle rounded-xl p-4 transition-colors hover:border-violet-400/35">
            <div className="flex items-center gap-2.5">
              <TrendingUp className="h-4 w-4 text-violet-400 shrink-0" />
              <h3 className="font-display text-sm font-bold text-white">News Guard</h3>
              <span className="ml-auto text-xs text-slate-500">Trader Utility</span>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
              Purpose-built browser extension shielding funded prop-firm traders from high-impact market
              news volatility with live alerts and countdown timers.
            </p>
          </div>
        </div>
      </div>
    </motion.section>
  );
};
