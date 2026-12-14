import { soundEngine } from '../engine/audio';
import { BaseCanvasGame } from './BaseCanvasGame';

interface ColorOption {
  id: string;
  label: string;
  hex: string;
}

const COLORS: ColorOption[] = [
  { id: 'cyan', label: 'CYAN', hex: '#06B6D4' },
  { id: 'crimson', label: 'CRIMSON', hex: '#F43F5E' },
  { id: 'emerald', label: 'EMERALD', hex: '#10B981' },
  { id: 'amber', label: 'AMBER', hex: '#F59E0B' },
];

interface ButtonRect {
  x: number;
  y: number;
  w: number;
  h: number;
  option: ColorOption;
  idx: number;
}

export class StroopGlitchGame extends BaseCanvasGame {
  private score = 0;
  private lives = 3;
  private streak = 0;
  private totalAnswered = 0;
  private totalCorrect = 0;
  private reactionTimes: number[] = [];

  private rule: 'ink' | 'word' = 'ink';
  private wordOption: ColorOption = COLORS[0];
  private inkOption: ColorOption = COLORS[1];
  private trialStart = 0;
  private trialLimit = 3.2;
  private trialRemaining = 3.2;

  private decoyFlashColor: string | null = null;
  private decoyFlashAlpha = 0;
  private feedbackText = '';
  private feedbackColor = '#10B981';
  private feedbackTimer = 0;

  private buttonRects: ButtonRect[] = [];

  protected onInit(): void {
    this.onReset();
  }

  protected onReset(): void {
    this.score = 0;
    this.lives = 3;
    this.streak = 0;
    this.totalAnswered = 0;
    this.totalCorrect = 0;
    this.reactionTimes = [];
    this.feedbackText = '';
    this.feedbackTimer = 0;
    this.decoyFlashAlpha = 0;
    this.nextTrial();
    this.emitHud();
  }

  private emitHud(): void {
    const avgMs = this.reactionTimes.length
      ? Math.round(this.reactionTimes.reduce((a, b) => a + b, 0) / this.reactionTimes.length)
      : 0;
    const acc = this.totalAnswered ? Math.round((this.totalCorrect / this.totalAnswered) * 100) : 100;
    this.callbacks.onHudUpdate({
      score: this.score,
      lives: this.lives,
      maxLives: 3,
      secondaryLabel: 'Avg RT',
      secondaryValue: avgMs ? `${avgMs}ms` : '--',
      extraText: `Accuracy ${acc}% · Streak x${Math.max(1, this.streak)}`,
    });
  }

  private nextTrial(): void {
    // Switch rule unpredictably (45% chance to flip)
    if (this.totalAnswered === 0) {
      this.rule = 'ink';
    } else if (Math.random() < 0.48) {
      this.rule = this.rule === 'ink' ? 'word' : 'ink';
    }

    const wordIdx = Math.floor(Math.random() * COLORS.length);
    let inkIdx = Math.floor(Math.random() * COLORS.length);
    // High probability of Stroop conflict (85% mismatched)
    if (Math.random() < 0.85 && inkIdx === wordIdx) {
      inkIdx = (inkIdx + 1 + Math.floor(Math.random() * (COLORS.length - 1))) % COLORS.length;
    }

    this.wordOption = COLORS[wordIdx];
    this.inkOption = COLORS[inkIdx];
    this.trialLimit = Math.max(1.35, 3.2 - this.totalCorrect * 0.055);
    this.trialRemaining = this.trialLimit;
    this.trialStart = performance.now();

    // Occasional deceptive background flash of a wrong color
    if (this.totalAnswered >= 2 && Math.random() < 0.55) {
      const decoy = COLORS[Math.floor(Math.random() * COLORS.length)];
      this.decoyFlashColor = decoy.hex;
      this.decoyFlashAlpha = 0.24;
    }
  }

  private submitChoice(opt: ColorOption): void {
    if (this.status !== 'playing') return;
    const rt = Math.max(80, Math.round(performance.now() - this.trialStart));
    const expected = this.rule === 'ink' ? this.inkOption.id : this.wordOption.id;
    this.totalAnswered++;

    if (opt.id === expected) {
      this.totalCorrect++;
      this.streak++;
      this.reactionTimes.push(rt);
      const speedBonus = Math.max(10, Math.round((this.trialRemaining / this.trialLimit) * 75));
      const mult = Math.min(4, 1 + Math.floor(this.streak / 4));
      this.score += (40 + speedBonus) * mult;
      this.feedbackText = `CORRECT · ${rt}ms`;
      this.feedbackColor = '#10B981';
      this.feedbackTimer = 0.55;
      soundEngine.correct(this.streak);
      this.nextTrial();
    } else {
      this.handleMistake(`Selected ${opt.label} instead of ${expected.toUpperCase()}`);
    }
    this.emitHud();
  }

  private handleMistake(msg: string): void {
    this.lives--;
    this.streak = 0;
    this.feedbackText = msg;
    this.feedbackColor = '#F43F5E';
    this.feedbackTimer = 0.7;
    soundEngine.wrong();

    if (this.lives <= 0) {
      const avgMs = this.reactionTimes.length
        ? Math.round(this.reactionTimes.reduce((a, b) => a + b, 0) / this.reactionTimes.length)
        : 0;
      const acc = this.totalAnswered ? Math.round((this.totalCorrect / this.totalAnswered) * 100) : 0;
      this.triggerGameOver({
        score: this.score,
        reason: 'Cognitive overload — 3 errors reached',
        reactionMs: avgMs || undefined,
        accuracyPct: acc,
        stats: [
          { label: 'Correct Trials', value: `${this.totalCorrect} / ${this.totalAnswered}` },
          { label: 'Accuracy', value: `${acc}%` },
          { label: 'Avg Reaction', value: avgMs ? `${avgMs} ms` : 'N/A' },
        ],
      });
    } else {
      this.nextTrial();
    }
  }

  protected onKeyDown(e: KeyboardEvent): void {
    if (this.status !== 'playing') return;
    if (e.key >= '1' && e.key <= '4') {
      const idx = Number(e.key) - 1;
      if (COLORS[idx]) this.submitChoice(COLORS[idx]);
    }
  }

  protected onTap(x: number, y: number): void {
    if (this.status !== 'playing') return;
    for (const btn of this.buttonRects) {
      if (x >= btn.x && x <= btn.x + btn.w && y >= btn.y && y <= btn.y + btn.h) {
        this.submitChoice(btn.option);
        return;
      }
    }
  }

  protected onUpdate(dt: number): void {
    if (this.decoyFlashAlpha > 0) {
      this.decoyFlashAlpha = Math.max(0, this.decoyFlashAlpha - dt * 0.9);
    }
    if (this.feedbackTimer > 0) {
      this.feedbackTimer = Math.max(0, this.feedbackTimer - dt);
    }

    this.trialRemaining -= dt;
    if (this.trialRemaining <= 0) {
      this.totalAnswered++;
      this.handleMistake('TIME EXPIRED');
      this.emitHud();
    }
  }

  protected onRender(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    ctx.fillStyle = '#070A12';
    ctx.fillRect(0, 0, w, h);

    // Deceptive decoy flash overlay
    if (this.decoyFlashColor && this.decoyFlashAlpha > 0) {
      ctx.save();
      ctx.globalAlpha = this.decoyFlashAlpha;
      ctx.fillStyle = this.decoyFlashColor;
      ctx.fillRect(0, 0, w, h);
      ctx.restore();
    }

    // Rule Directive Banner
    const isInk = this.rule === 'ink';
    const bannerW = Math.min(w - 32, 360);
    const bannerX = (w - bannerW) / 2;
    const bannerY = Math.max(18, h * 0.08);
    ctx.fillStyle = isInk ? 'rgba(6, 182, 212, 0.16)' : 'rgba(139, 92, 246, 0.18)';
    ctx.strokeStyle = isInk ? '#06B6D4' : '#8B5CF6';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(bannerX, bannerY, bannerW, 42, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#F8FAFC';
    ctx.font = `700 ${Math.min(16, Math.max(12, Math.floor(w * 0.025)))}px Outfit, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(isInk ? 'RULE: CLICK THE INK COLOR' : 'RULE: CLICK THE WORD MEANING', w / 2, bannerY + 21);

    // Timer bar
    const barW = Math.min(w - 64, 420);
    const barX = (w - barW) / 2;
    const barY = bannerY + 56;
    const ratio = Math.max(0, Math.min(1, this.trialRemaining / this.trialLimit));
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.roundRect(barX, barY, barW, 6, 3);
    ctx.fill();
    ctx.fillStyle = ratio < 0.3 ? '#F43F5E' : '#06B6D4';
    ctx.beginPath();
    ctx.roundRect(barX, barY, barW * ratio, 6, 3);
    ctx.fill();

    // Central Stroop Word Stimulus
    const wordSize = Math.min(72, Math.max(38, Math.floor(w * 0.095)));
    ctx.save();
    ctx.font = `800 ${wordSize}px Outfit, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = this.inkOption.hex;
    ctx.shadowColor = this.inkOption.hex;
    ctx.shadowBlur = this.performanceMode ? 0 : 20;
    ctx.fillText(this.wordOption.label, w / 2, h * 0.46);
    ctx.restore();

    // Live Feedback line
    if (this.feedbackTimer > 0 && this.feedbackText) {
      ctx.fillStyle = this.feedbackColor;
      ctx.font = '600 13px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(this.feedbackText, w / 2, h * 0.59);
    }

    // 4 Color Answer Buttons (2x2 on narrow screens, 4-across on wide)
    const wide = w >= 520;
    const cols = wide ? 4 : 2;
    const rows = wide ? 1 : 2;
    const gap = 12;
    const gridW = Math.min(w - 32, wide ? 580 : 380);
    const btnW = (gridW - gap * (cols - 1)) / cols;
    const btnH = wide ? 60 : 54;
    const startX = (w - gridW) / 2;
    const startY = h - rows * btnH - (rows - 1) * gap - 24;

    this.buttonRects = [];
    COLORS.forEach((opt, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const bx = startX + col * (btnW + gap);
      const by = startY + row * (btnH + gap);
      this.buttonRects.push({ x: bx, y: by, w: btnW, h: btnH, option: opt, idx: i });

      ctx.fillStyle = '#0E1526';
      ctx.strokeStyle = opt.hex;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(bx, by, btnW, btnH, 12);
      ctx.fill();
      ctx.stroke();

      // Color swatch indicator (plus label so never hue-only!)
      ctx.fillStyle = opt.hex;
      ctx.beginPath();
      ctx.arc(bx + 18, by + btnH / 2, 7, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#F8FAFC';
      ctx.font = '700 14px Outfit, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(opt.label, bx + btnW / 2 + 6, by + btnH / 2);

      ctx.fillStyle = '#64748B';
      ctx.font = '600 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'right';
      ctx.fillText(String(i + 1), bx + btnW - 10, by + 14);
    });
  }
}
