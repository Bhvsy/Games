import { soundEngine } from '../engine/audio';
import { VirtualInputAction } from '../types/arcade';
import { BaseCanvasGame } from './BaseCanvasGame';

type HeatPhase = 'countdown' | 'hold' | 'go' | 'result' | 'jump';

export class ReactionF1Game extends BaseCanvasGame {
  private heat = 1;
  private readonly TOTAL_HEATS = 5;
  private phase: HeatPhase = 'countdown';
  private lightsLit = 0;
  private phaseTimer = 0;
  private goTimestamp = 0;
  private resultsMs: number[] = [];
  private lastResultText = '';
  private score = 0;
  private startTime = 0;

  protected onInit(): void {
    this.onReset();
  }

  protected onReset(): void {
    this.heat = 1;
    this.resultsMs = [];
    this.score = 0;
    this.startTime = performance.now();
    this.startHeat();
  }

  private startHeat(): void {
    this.phase = 'countdown';
    this.lightsLit = 0;
    this.phaseTimer = 0.55;
    this.lastResultText = `HEAT ${this.heat}/${this.TOTAL_HEATS} — WAIT FOR LIGHTS OUT`;
    this.syncHud();
  }

  private syncHud(): void {
    const valid = this.resultsMs.filter((ms) => ms > 0);
    const avg = valid.length ? Math.round(valid.reduce((a, b) => a + b, 0) / valid.length) : 0;
    this.callbacks.onHudUpdate({
      score: this.score,
      secondaryLabel: 'Avg',
      secondaryValue: avg ? `${avg}ms` : '--',
      extraText: `Heat ${this.heat}/${this.TOTAL_HEATS}`,
    });
  }

  private triggerLaunch(): void {
    if (this.status !== 'playing') return;

    if (this.phase === 'countdown' || this.phase === 'hold') {
      // Jump start!
      this.phase = 'jump';
      this.phaseTimer = 1.2;
      this.resultsMs.push(550);
      this.lastResultText = 'JUMP START! (+550ms penalty)';
      soundEngine.wrong();
      this.syncHud();
      return;
    }

    if (this.phase === 'go') {
      const ms = Math.max(85, Math.round(performance.now() - this.goTimestamp));
      this.resultsMs.push(ms);
      const pts = Math.max(50, Math.round(650 - ms));
      this.score += pts;
      this.phase = 'result';
      this.phaseTimer = 1.2;
      this.lastResultText = `${ms} ms — ${ms < 210 ? 'PRO F1 START!' : ms < 280 ? 'SHARP LAUNCH' : 'SOLID'} (+${pts})`;
      if (ms < 220) soundEngine.powerup();
      else soundEngine.correct(2);
      this.syncHud();
    }
  }

  public override handleVirtualInput(action: VirtualInputAction, pressed: boolean): void {
    if (pressed && (action === 'action' || action === 'up')) this.triggerLaunch();
  }

  protected onKeyDown(e: KeyboardEvent): void {
    if (this.status !== 'playing') return;
    if (e.key === ' ' || e.key === 'Enter') {
      e.preventDefault();
      this.triggerLaunch();
    }
  }

  protected onTap(): void {
    this.triggerLaunch();
  }

  protected onUpdate(dt: number): void {
    if (this.phase === 'countdown') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        this.lightsLit++;
        soundEngine.tick(true);
        if (this.lightsLit >= 5) {
          this.phase = 'hold';
          this.phaseTimer = 0.8 + Math.random() * 2.1;
        } else {
          this.phaseTimer = 0.62;
        }
      }
    } else if (this.phase === 'hold') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        this.lightsLit = 0;
        this.phase = 'go';
        this.goTimestamp = performance.now();
        this.lastResultText = 'LIGHTS OUT — GO! GO! GO!';
        soundEngine.coin(4);
      }
    } else if (this.phase === 'result' || this.phase === 'jump') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        if (this.heat >= this.TOTAL_HEATS) {
          const avg = Math.round(this.resultsMs.reduce((a, b) => a + b, 0) / this.resultsMs.length);
          const best = Math.min(...this.resultsMs);
          soundEngine.levelUp();
          this.triggerGameOver({
            score: this.score,
            isWin: avg < 290,
            reactionMs: avg,
            reason: `5-Heat Average: ${avg}ms · Best Launch: ${best}ms`,
            stats: [
              { label: 'Avg Reaction', value: `${avg}ms` },
              { label: 'Best Launch', value: `${best}ms` },
            ],
          });
        } else {
          this.heat++;
          this.startHeat();
        }
      }
    }
  }

  protected onRender(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, this.phase === 'go' ? '#062c22' : this.phase === 'jump' ? '#2c0a16' : '#060a16');
    bg.addColorStop(1, '#0d152a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Gantry housing
    const gantryW = Math.min(w - 36, 440);
    const gantryH = Math.min(130, h * 0.34);
    const gx = (w - gantryW) / 2;
    const gy = h * 0.24;

    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.3)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(gx, gy, gantryW, gantryH, 16);
    ctx.fill();
    ctx.stroke();

    // 5 F1 pods (2 lights each vertically)
    const podSpacing = gantryW / 5;
    const r = Math.min(18, podSpacing * 0.23, gantryH * 0.16);
    for (let i = 0; i < 5; i++) {
      const cx = gx + podSpacing * i + podSpacing / 2;
      const lit = i < this.lightsLit && (this.phase === 'countdown' || this.phase === 'hold');

      for (const offsetY of [-r * 1.45, r * 1.45]) {
        const cy = gy + gantryH / 2 + offsetY;
        ctx.save();
        if (lit) {
          ctx.shadowColor = '#f43f5e';
          ctx.shadowBlur = 24;
          ctx.fillStyle = '#fb7185';
        } else if (this.phase === 'go') {
          ctx.shadowColor = '#34d399';
          ctx.shadowBlur = 18;
          ctx.fillStyle = '#34d399';
        } else {
          ctx.fillStyle = '#1e293b';
        }
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }

    // Center telemetry prompt
    ctx.fillStyle =
      this.phase === 'go' ? '#34d399' : this.phase === 'jump' ? '#fb7185' : '#f8fafc';
    ctx.font = `800 ${Math.min(24, Math.max(15, Math.floor(w * 0.036)))}px "Outfit", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(this.lastResultText, w / 2, gy + gantryH + 48);

    // Past heat splits
    if (this.resultsMs.length > 0) {
      const splits = this.resultsMs.map((m, idx) => `H${idx + 1}: ${m}ms`).join('   ·   ');
      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 12px "JetBrains Mono", monospace';
      ctx.fillText(splits, w / 2, gy + gantryH + 86);
    }

    ctx.fillStyle = 'rgba(148, 163, 184, 0.65)';
    ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
    ctx.fillText('Press SPACE or TAP anywhere the instant all 5 red lights go out', w / 2, h - 26);
  }
}
