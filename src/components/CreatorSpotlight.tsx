import React from 'react';
import { motion } from 'motion/react';
import { ArrowUpRight, Globe, ShieldCheck, TrendingUp, Cpu } from 'lucide-react';

const ECOSYSTEM_PROJECTS = [
  {
    title: 'Bhvsy OS',
    role: 'Digital Ecosystem',
    desc: "Bhavishya Parjapati's flagship web portal housing AI Lab, The Vault, custom trading utilities, setup blueprints, and BHVSY ARCADE.",
    icon: Cpu,
    accentIcon: 'text-cyan-400',
    hoverBorder: 'hover:border-cyan-400/40',
  },
  {
    title: 'RakshaNet',
    role: 'AI Cyber Shield',
    desc: 'AI-powered Android fraud protection app detecting suspicious links, UPI IDs, and scam messages with plain explanations in English, Hindi, and Haryanvi.',
    icon: ShieldCheck,
    accentIcon: 'text-emerald-400',
    hoverBorder: 'hover:border-emerald-400/40',
  },
  {
    title: 'News Guard',
    role: 'Trader Utility',
    desc: 'Purpose-built browser extension shielding funded prop-firm traders from high-impact market news volatility with live alerts and countdown timers.',
    icon: TrendingUp,
    accentIcon: 'text-indigo-400',
    hoverBorder: 'hover:border-indigo-400/40',
  },
];

export const CreatorSpotlight: React.FC = () => {
  return (
    <motion.section
      id="creator"
      initial={{ opacity: 0, y: 24 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: '-70px' }}
      transition={{ duration: 0.52, ease: [0.16, 1, 0.3, 1] }}
      className="mt-16 liquid-glass-hero rounded-2xl p-6 sm:p-9"
    >
      <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
        <div className="lg:col-span-7">
          <p className="text-xs font-semibold text-cyan-300">
            Created &amp; Architected By
          </p>
          <h2 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-liquid-gradient sm:text-5xl">
            Bhavishya Parjapati
          </h2>
          <p className="mt-2 text-sm font-medium text-slate-400">
            Founder of Bhvsy OS · Digital Architect, Software Builder &amp; Trader · Hisar, India
          </p>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-slate-300">
            BHVSY ARCADE is part of <strong className="font-display text-white">Bhvsy OS</strong>—the personal
            digital ecosystem crafted by <strong className="font-display text-white">Bhavishya Parjapati</strong>.
            Operating at the intersection of global financial markets, funded prop-firm trading systems,
            and precision web engineering, Bhavishya builds fast, resilient software designed to work
            cleanly without bloat.
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <motion.a
              href="https://bhvsy.github.io/"
              target="_blank"
              rel="noopener noreferrer"
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.97 }}
              className="inline-flex items-center gap-2 rounded-xl btn-liquid-primary px-5 py-2.5 text-sm font-bold whitespace-nowrap"
            >
              <Globe className="h-4 w-4" />
              Visit Main Website
              <ArrowUpRight className="h-4 w-4" />
            </motion.a>
            <motion.a
              href="https://bhvsy.github.io/Games"
              target="_blank"
              rel="noopener noreferrer"
              whileHover={{ y: -2 }}
              whileTap={{ scale: 0.97 }}
              className="inline-flex items-center gap-1.5 rounded-xl btn-liquid-glass px-4 py-2.5 text-sm font-medium text-slate-200 whitespace-nowrap"
            >
              bhvsy.github.io/Games
              <ArrowUpRight className="h-4 w-4" />
            </motion.a>
          </div>
        </div>

        <div className="grid gap-3.5 lg:col-span-5">
          {ECOSYSTEM_PROJECTS.map((proj, idx) => {
            const Icon = proj.icon;
            return (
              <motion.div
                key={proj.title}
                initial={{ opacity: 0, x: 18 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true, margin: '-40px' }}
                transition={{
                  duration: 0.42,
                  delay: idx * 0.09,
                  ease: [0.16, 1, 0.3, 1],
                }}
                whileHover={{ y: -3 }}
                className={`liquid-glass-subtle rounded-xl p-4 transition-colors duration-200 ${proj.hoverBorder}`}
              >
                <div className="flex items-center gap-2.5">
                  <Icon className={`h-4 w-4 shrink-0 ${proj.accentIcon}`} />
                  <h3 className="font-display text-sm font-bold text-white">{proj.title}</h3>
                  <span className="ml-auto text-xs text-slate-500">{proj.role}</span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
                  {proj.desc}
                </p>
              </motion.div>
            );
          })}
        </div>
      </div>
    </motion.section>
  );
};
