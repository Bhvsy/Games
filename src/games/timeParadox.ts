import { soundEngine } from '../engine/audio';
import { VirtualInputAction } from '../types/arcade';
import { BaseCanvasGame } from './BaseCanvasGame';

interface RoundResult {
  target: number;
  actual: number;
  errorMs: number;
  points: number;
}

const TARGET_POOL = [3.5, 4.25, 5.0, 5.75, 6.5, 4.75, 7.0];

export class TimeParadoxGame extends BaseCanvasGame {
  private round = 1;
  private maxRounds = 5;
  private score = 0;
  private results: RoundResult[] = [];

  private phase: 'idle' | 'running' | 'reveal' = 'idle';
  private targetSec = 5.0;
  private startedAt = 0;
  private elapsedSec = 0;
  private revealTimer = 0;
  private lastResult: RoundResult | null = null;

  // Distraction polyrhythm timers
  private decoyTickTimer = 0;
  private decoyInterval = 0.77;
  private decoyFlash = 0;

  protected onInit(): void {
    this.onReset();
  }

  protected onReset(): void {
    this.round = 1;
    this.score = 0;
    this.results = [];
    this.lastResult = null;
    this.pickTarget();
    this.phase = 'idle';
    this.elapsedSec = 0;
    this.emitHud();
  }

  private pickTarget(): void {
    const idx = (this.round - 1 + Math.floor(Math.random() * TARGET_POOL.length)) % TARGET_POOL.length;
    this.targetSec = TARGET_POOL[idx];
    // Off-tempo distraction beat (intentionally NOT 1.0s!)
    this.decoyInterval = Math.random() < 0.5 ? 0.74 : 1.28;
    this.decoyTickTimer = this.decoyInterval;
  }

  private emitHud(): void {
    this.callbacks.onHudUpdate({
      score: this.score,
      secondaryLabel: 'Round',
      secondaryValue: `${this.round}/${this.maxRounds}`,
      extraText: `Target: ${this.targetSec.toFixed(2)}s`,
    });
  }

  private triggerAction(): void {
    if (this.status !== 'playing') return;

    if (this.phase === 'idle') {
      this.phase = 'running';
      this.startedAt = performance.now();
      this.elapsedSec = 0;
      soundEngine.tick(true);
    } else if (this.phase === 'running') {
      const actual = (performance.now() - this.startedAt) / 1000;
      this.elapsedSec = actual;
      const errorMs = Math.round(Math.abs(actual - this.targetSec) * 1000);
      // Max 200 pts per round; 0 pts if off by >= 1.5s
      const points = Math.max(0, Math.round(200 * Math.max(0, 1 - errorMs / 1200)));
      this.score += points;
      this.lastResult = { target: this.targetSec, actual, errorMs, points };
      this.results.push(this.lastResult);
      this.phase = 'reveal';
      this.revealTimer = 1.9;

      if (errorMs <= 120) soundEngine.powerup();
      else if (errorMs <= 350) soundEngine.correct(3);
      else soundEngine.wrong();

      this.emitHud();
    } else if (this.phase === 'reveal' && this.revealTimer < 1.35) {
      this.advanceRound();
    }
  }

  private advanceRound(): void {
    if (this.round >= this.maxRounds) {
      const avgErr = Math.round(
        this.results.reduce((sum, r) => sum + r.errorMs, 0) / Math.max(1, this.results.length)
      );
      const bestErr = Math.min(...this.results.map((r) => r.errorMs));
      soundEngine.levelUp();
      this.triggerGameOver({
        score: this.score,
        isWin: this.score >= 650,
        reason: `5-round temporal calibration complete (Avg error ±${avgErr}ms)`,
        stats: [
          { label: 'Precision Score', value: `${this.score} / 1000` },
          { label: 'Best Estimate', value: `±${bestErr} ms` },
          { label: 'Average Drift', value: `±${avgErr} ms` },
        ],
      });
      return;
    }
    this.round++;
    this.pickTarget();
    this.phase = 'idle';
    this.elapsedSec = 0;
    this.lastResult = null;
    this.emitHud();
  }

  protected onKeyDown(e: KeyboardEvent): void {
    if (e.key === ' ' || e.key === 'Enter') this.triggerAction();
  }

  protected onPointerDown(): void {
    this.triggerAction();
  }

  public handleVirtualInput(action: VirtualInputAction, pressed: boolean): void {
    if (pressed && action === 'action') this.triggerAction();
  }

  protected onUpdate(dt: number): void {
    if (this.decoyFlash > 0) this.decoyFlash = Math.max(0, this.decoyFlash - dt * 2.5);

    if (this.phase === 'running') {
      this.elapsedSec = (performance.now() - this.startedAt) / 1000;
      if (this.elapsedSec > 1.05) {
        this.decoyTickTimer -= dt;
        if (this.decoyTickTimer <= 0) {
          this.decoyTickTimer = this.decoyInterval;
          this.decoyFlash = 1;
          soundEngine.tick(false);
        }
      }
      if (this.elapsedSec >= this.targetSec + 5) {
        this.triggerAction();
      }
    } else if (this.phase === 'reveal') {
      this.revealTimer -= dt;
      if (this.revealTimer <= 0) {
        this.advanceRound();
      }
    }
  }

  protected onRender(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    ctx.fillStyle = '#070A12';
    ctx.fillRect(0, 0, w, h);

    const cx = w / 2;
    const cy = h * 0.5;
    const dialR = Math.min(w, h) * 0.28;

    // Polyrhythmic visual distraction ring
    if (this.decoyFlash > 0 && this.phase === 'running') {
      ctx.save();
      ctx.strokeStyle = '#8B5CF6';
      ctx.globalAlpha = this.decoyFlash * 0.45;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(cx, cy, dialR + (1 - this.decoyFlash) * 85, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Target badge at top
    ctx.fillStyle = '#F59E0B';
    ctx.font = '700 15px Outfit, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`TARGET DURATION: ${this.targetSec.toFixed(2)}s`, cx, 32);

    // Outer chronometer dial
    ctx.strokeStyle = this.phase === 'running' ? '#F59E0B' : '#334155';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, dialR, 0, Math.PI * 2);
    ctx.stroke();

    // Central clock text
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    if (this.phase === 'idle') {
      ctx.fillStyle = '#F8FAFC';
      ctx.font = `700 ${Math.max(28, Math.round(dialR * 0.34))}px "JetBrains Mono", monospace`;
      ctx.fillText('0.00s', cx, cy - 8);
      ctx.fillStyle = '#94A3B8';
      ctx.font = '600 13px "Plus Jakarta Sans", sans-serif';
      ctx.fillText('TAP OR PRESS SPACE TO START', cx, cy + 30);
    } else if (this.phase === 'running') {
      const hidden = this.elapsedSec >= 1.0;
      if (!hidden) {
        ctx.fillStyle = '#FBBF24';
        ctx.font = `700 ${Math.max(30, Math.round(dialR * 0.38))}px "JetBrains Mono", monospace`;
        ctx.fillText(`${this.elapsedSec.toFixed(2)}s`, cx, cy - 6);
        ctx.fillStyle = '#94A3B8';
        ctx.font = '600 12px "JetBrains Mono", monospace';
        ctx.fillText('CALIBRATING...', cx, cy + 32);
      } else {
        ctx.fillStyle = '#8B5CF6';
        ctx.font = `700 ${Math.max(26, Math.round(dialR * 0.32))}px "JetBrains Mono", monospace`;
        ctx.fillText('?.??s', cx, cy - 6);
        ctx.fillStyle = '#CBD5E1';
        ctx.font = '600 13px "Plus Jakarta Sans", sans-serif';
        ctx.fillText('TAP AT EXACT TARGET TIME', cx, cy + 32);
      }
    } else if (this.phase === 'reveal' && this.lastResult) {
      const err = this.lastResult.errorMs;
      const tier = err <= 70 ? 'ATOMIC' : err <= 180 ? 'SHARP' : err <= 400 ? 'CLOSE' : 'DRIFTED';
      const col = err <= 180 ? '#10B981' : err <= 400 ? '#F59E0B' : '#F43F5E';

      ctx.fillStyle = col;
      ctx.font = `700 ${Math.max(28, Math.round(dialR * 0.36))}px "JetBrains Mono", monospace`;
      ctx.fillText(`${this.lastResult.actual.toFixed(3)}s`, cx, cy - 16);

      ctx.fillStyle = '#F8FAFC';
      ctx.font = '700 14px Outfit, sans-serif';
      ctx.fillText(`${tier} · ±${err}ms (+${this.lastResult.points} pts)`, cx, cy + 20);
    }

    // Round pip progress at bottom
    const pipW = 34;
    const pipGap = 10;
    const totalW = this.maxRounds * pipW + (this.maxRounds - 1) * pipGap;
    const startX = cx - totalW / 2;
    for (let i = 0; i < this.maxRounds; i++) {
      ctx.fillStyle =
        i < this.results.length
          ? '#10B981'
          : i === this.round - 1
            ? '#F59E0B'
            : '#1E293B';
      ctx.beginPath();
      ctx.roundRect(startX + i * (pipW + pipGap), h - 26, pipW, 6, 3);
      ctx.fill();
    }
  }
}
