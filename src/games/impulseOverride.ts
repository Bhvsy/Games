import { soundEngine } from '../engine/audio';
import { VirtualInputAction } from '../types/arcade';
import { BaseCanvasGame } from './BaseCanvasGame';

type CueKind = 'wait' | 'go' | 'nogo' | 'bait';

export class ImpulseOverrideGame extends BaseCanvasGame {
  private score = 0;
  private lives = 3;
  private trialIndex = 0;
  private maxTrials = 25;
  private consecutiveGo = 0;
  private trapsAvoided = 0;
  private reactionTimes: number[] = [];

  private cue: CueKind = 'wait';
  private cueTimer = 1.0;
  private cueStartedAt = 0;
  private cueResponded = false;

  private bannerMsg = 'READY YOUR REFLEX';
  private bannerColor = '#94A3B8';
  private pulseRing = 0;

  protected onInit(): void {
    this.onReset();
  }

  protected onReset(): void {
    this.score = 0;
    this.lives = 3;
    this.trialIndex = 0;
    this.consecutiveGo = 0;
    this.trapsAvoided = 0;
    this.reactionTimes = [];
    this.cue = 'wait';
    this.cueTimer = 0.85;
    this.cueResponded = false;
    this.bannerMsg = 'WAIT FOR SIGNAL...';
    this.bannerColor = '#94A3B8';
    this.pulseRing = 0;
    this.emitHud();
  }

  private emitHud(): void {
    const avgMs = this.reactionTimes.length
      ? Math.round(this.reactionTimes.reduce((a, b) => a + b, 0) / this.reactionTimes.length)
      : 0;
    this.callbacks.onHudUpdate({
      score: this.score,
      lives: this.lives,
      maxLives: 3,
      secondaryLabel: 'Trial',
      secondaryValue: `${Math.min(this.maxTrials, this.trialIndex)}/${this.maxTrials}`,
      extraText: avgMs ? `Avg ${avgMs}ms · Traps Dodged: ${this.trapsAvoided}` : 'Tap GREEN · Freeze RED',
    });
  }

  private spawnNextCue(): void {
    if (this.trialIndex >= this.maxTrials) {
      this.finishSession('All 25 inhibition trials completed!', true);
      return;
    }
    this.trialIndex++;
    this.cueResponded = false;
    this.cueStartedAt = performance.now();
    this.pulseRing = 1;

    // Psychological bait algorithm: build 3-4 consecutive GO signals, then spring a high-probability NO-GO trap!
    const trapChance = this.consecutiveGo >= 3 ? 0.72 : this.consecutiveGo === 2 ? 0.35 : 0.22;
    if (Math.random() < trapChance && this.trialIndex > 1) {
      this.consecutiveGo = 0;
      this.cue = Math.random() < 0.38 ? 'bait' : 'nogo';
      this.cueTimer = Math.max(0.75, 1.05 - this.trialIndex * 0.01);
      soundEngine.tick(false);
    } else {
      this.consecutiveGo++;
      this.cue = 'go';
      this.cueTimer = Math.max(0.68, 1.15 - this.trialIndex * 0.016);
      soundEngine.tick(true);
    }
    this.emitHud();
  }

  private scheduleWait(): void {
    this.cue = 'wait';
    // Variable inter-stimulus interval to prevent blind rhythmic tapping
    this.cueTimer = 0.45 + Math.random() * 0.75;
  }

  private handleStrike(): void {
    if (this.status !== 'playing') return;

    if (this.cue === 'wait') {
      this.registerError('FALSE START — Waited too impatiently!');
      return;
    }

    if (this.cue === 'go') {
      if (this.cueResponded) return;
      this.cueResponded = true;
      const rt = Math.max(90, Math.round(performance.now() - this.cueStartedAt));
      this.reactionTimes.push(rt);
      const pts = Math.max(20, Math.round(130 - rt * 0.16));
      this.score += pts;
      this.bannerMsg = `CLEAN STRIKE · ${rt}ms (+${pts})`;
      this.bannerColor = '#10B981';
      soundEngine.correct(Math.min(10, this.consecutiveGo));
      this.scheduleWait();
      this.emitHud();
    } else {
      // Struck on NO-GO or BAIT!
      this.registerError(this.cue === 'bait' ? 'FELL FOR THE FAKE-OUT TRAP!' : 'IMPULSE FAILURE — Struck on RED STOP!');
    }
  }

  private registerError(reason: string): void {
    this.lives--;
    this.consecutiveGo = 0;
    this.bannerMsg = reason;
    this.bannerColor = '#F43F5E';
    soundEngine.wrong();
    this.emitHud();

    if (this.lives <= 0) {
      this.finishSession(reason, false);
    } else {
      this.scheduleWait();
    }
  }

  private finishSession(reason: string, isWin: boolean): void {
    const avgMs = this.reactionTimes.length
      ? Math.round(this.reactionTimes.reduce((a, b) => a + b, 0) / this.reactionTimes.length)
      : 0;
    if (isWin) soundEngine.levelUp();
    this.triggerGameOver({
      score: this.score,
      reason,
      isWin,
      reactionMs: avgMs || undefined,
      stats: [
        { label: 'Trials Survived', value: `${this.trialIndex} / ${this.maxTrials}` },
        { label: 'Avg GO Reaction', value: avgMs ? `${avgMs} ms` : 'N/A' },
        { label: 'Traps Resisted', value: String(this.trapsAvoided) },
      ],
    });
  }

  protected onKeyDown(e: KeyboardEvent): void {
    if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowUp') {
      this.handleStrike();
    }
  }

  protected onPointerDown(): void {
    this.handleStrike();
  }

  public handleVirtualInput(action: VirtualInputAction, pressed: boolean): void {
    if (pressed && action === 'action') this.handleStrike();
  }

  protected onUpdate(dt: number): void {
    if (this.pulseRing > 0) this.pulseRing = Math.max(0, this.pulseRing - dt * 2.2);

    this.cueTimer -= dt;
    if (this.cueTimer <= 0) {
      if (this.cue === 'wait') {
        this.spawnNextCue();
      } else if (this.cue === 'go') {
        if (!this.cueResponded) {
          this.registerError('MISSED GO SIGNAL — Too slow!');
        }
      } else {
        // Successfully resisted NO-GO / BAIT!
        this.trapsAvoided++;
        this.score += 65;
        this.bannerMsg = 'INHIBITION HELD! (+65)';
        this.bannerColor = '#06B6D4';
        soundEngine.coin(3);
        this.scheduleWait();
        this.emitHud();
      }
    }
  }

  protected onRender(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    ctx.fillStyle = '#070A12';
    ctx.fillRect(0, 0, w, h);

    const cx = w / 2;
    const cy = h * 0.48;
    const baseR = Math.min(w, h) * 0.23;

    // Expanding pulse ring
    if (this.pulseRing > 0 && this.cue !== 'wait') {
      ctx.save();
      ctx.strokeStyle = this.cue === 'go' ? '#10B981' : '#F43F5E';
      ctx.globalAlpha = this.pulseRing * 0.6;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, baseR + (1 - this.pulseRing) * 70, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Central Signal Core
    let fill = '#111827';
    let stroke = '#334155';
    let label = 'STANDBY';
    let sub = 'Hold fire...';

    if (this.cue === 'go') {
      fill = 'rgba(16, 185, 129, 0.22)';
      stroke = '#10B981';
      label = 'GO!';
      sub = 'TAP NOW';
    } else if (this.cue === 'nogo') {
      fill = 'rgba(244, 63, 94, 0.24)';
      stroke = '#F43F5E';
      label = 'STOP';
      sub = 'DO NOT TAP';
    } else if (this.cue === 'bait') {
      // Psychological bait: green outer hint, crimson X + "HOLD" text!
      fill = 'rgba(244, 63, 94, 0.22)';
      stroke = '#F59E0B';
      label = 'HOLD!';
      sub = 'FAKE-OUT — FREEZE';
    }

    ctx.save();
    ctx.fillStyle = fill;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 4;
    if (this.cue !== 'wait' && !this.performanceMode) {
      ctx.shadowColor = stroke;
      ctx.shadowBlur = 28;
    }
    ctx.beginPath();
    ctx.arc(cx, cy, baseR, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    ctx.fillStyle = '#F8FAFC';
    ctx.font = `800 ${Math.max(24, Math.round(baseR * 0.42))}px Outfit, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, cx, cy - 8);

    ctx.fillStyle = this.cue === 'go' ? '#6EE7B7' : this.cue === 'wait' ? '#94A3B8' : '#FDA4AF';
    ctx.font = '600 13px "JetBrains Mono", monospace';
    ctx.fillText(sub, cx, cy + baseR * 0.32);

    // Feedback status footer
    ctx.fillStyle = this.bannerColor;
    ctx.font = '600 14px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(this.bannerMsg, cx, h - 32);
  }
}
