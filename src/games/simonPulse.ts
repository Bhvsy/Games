import { soundEngine } from '../engine/audio';
import { BaseCanvasGame } from './BaseCanvasGame';

const PAD_COLORS = [
  { base: '#0e7490', lit: '#22d3ee', glow: 'rgba(34,211,238,0.8)', label: '1' },
  { base: '#a21caf', lit: '#f472b6', glow: 'rgba(244,114,182,0.8)', label: '2' },
  { base: '#047857', lit: '#34d399', glow: 'rgba(52,211,153,0.8)', label: '3' },
  { base: '#b45309', lit: '#fbbf24', glow: 'rgba(251,191,36,0.8)', label: '4' },
];

export class SimonPulseGame extends BaseCanvasGame {
  private sequence: number[] = [];
  private phase: 'watch' | 'input' | 'transition' = 'watch';
  private showIdx = 0;
  private inputIdx = 0;
  private litPad = -1;
  private litTimer = 0;
  private score = 0;
  private round = 0;
  private startTime = 0;
  private padRects: { x: number; y: number; w: number; h: number }[] = [];
  private watchTimer = 0;

  protected onInit(): void {
    this.onReset();
  }

  protected onReset(): void {
    this.sequence = [];
    this.score = 0;
    this.round = 0;
    this.litPad = -1;
    this.litTimer = 0;
    this.startTime = performance.now();
    this.nextRound();
  }

  private nextRound(): void {
    this.round++;
    this.sequence.push(Math.floor(Math.random() * 4));
    this.phase = 'watch';
    this.showIdx = 0;
    this.inputIdx = 0;
    this.watchTimer = 0.5;
    this.syncHud();
  }

  private syncHud(): void {
    this.callbacks.onHudUpdate({
      score: this.score,
      secondaryLabel: 'Round',
      secondaryValue: String(this.round),
      extraText: this.phase === 'watch' ? 'WATCH PATTERN' : 'REPEAT PATTERN',
    });
  }

  private playPadTone(idx: number): void {
    soundEngine.merge(idx * 2 + 2);
  }

  private handlePadPress(idx: number): void {
    if (this.status !== 'playing' || this.phase !== 'input') return;

    this.litPad = idx;
    this.litTimer = 0.24;
    this.playPadTone(idx);

    if (this.sequence[this.inputIdx] === idx) {
      this.inputIdx++;
      this.score += 35 + this.round * 10;
      this.syncHud();

      if (this.inputIdx >= this.sequence.length) {
        this.phase = 'transition';
        this.score += 100;
        soundEngine.correct(this.round);
        this.syncHud();
        this.safeTimeout(() => {
          if (this.status === 'playing') this.nextRound();
        }, 650);
      }
    } else {
      soundEngine.wrong();
      this.triggerGameOver({
        score: this.score,
        isWin: this.round >= 8,
        reason: `Reached sequence length ${this.sequence.length} on Round ${this.round}.`,
        stats: [
          { label: 'Round', value: String(this.round) },
          { label: 'Sequence', value: String(this.sequence.length) },
        ],
      });
    }
  }

  protected onKeyDown(e: KeyboardEvent): void {
    if (this.status !== 'playing') return;
    if (e.key === '1' || e.key === 'q') this.handlePadPress(0);
    else if (e.key === '2' || e.key === 'w') this.handlePadPress(1);
    else if (e.key === '3' || e.key === 'a') this.handlePadPress(2);
    else if (e.key === '4' || e.key === 's') this.handlePadPress(3);
  }

  protected onTap(x: number, y: number): void {
    if (this.status !== 'playing' || this.phase !== 'input') return;
    for (let i = 0; i < this.padRects.length; i++) {
      const r = this.padRects[i];
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) {
        this.handlePadPress(i);
        return;
      }
    }
  }

  protected onUpdate(dt: number): void {
    if (this.litTimer > 0) {
      this.litTimer = Math.max(0, this.litTimer - dt);
      if (this.litTimer === 0) this.litPad = -1;
    }

    if (this.phase === 'watch') {
      this.watchTimer -= dt;
      if (this.watchTimer <= 0) {
        if (this.showIdx < this.sequence.length) {
          const pad = this.sequence[this.showIdx];
          this.litPad = pad;
          const speed = Math.max(0.22, 0.52 - this.round * 0.022);
          this.litTimer = speed * 0.72;
          this.playPadTone(pad);
          this.showIdx++;
          this.watchTimer = speed;
        } else {
          this.phase = 'input';
          this.syncHud();
        }
      }
    }
  }

  protected onRender(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const bg = ctx.createRadialGradient(w / 2, h / 2, 20, w / 2, h / 2, Math.max(w, h) * 0.7);
    bg.addColorStop(0, '#0f172a');
    bg.addColorStop(1, '#050812');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = this.phase === 'input' ? '#34d399' : '#38bdf8';
    ctx.font = '700 14px "Outfit", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(
      this.phase === 'watch'
        ? `WATCH SEQUENCE · ROUND ${this.round}`
        : this.phase === 'input'
        ? `YOUR TURN (${this.inputIdx}/${this.sequence.length})`
        : 'PERFECT! NEXT ROUND...',
      w / 2,
      26
    );

    const gridSize = Math.max(180, Math.min(w - 48, h - 84, 340));
    const gap = 14;
    const padSize = (gridSize - gap) / 2;
    const startX = (w - gridSize) / 2;
    const startY = 48 + Math.max(0, (h - 64 - gridSize) / 2);

    this.padRects = [];
    for (let i = 0; i < 4; i++) {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const px = startX + col * (padSize + gap);
      const py = startY + row * (padSize + gap);
      this.padRects.push({ x: px, y: py, w: padSize, h: padSize });

      const c = PAD_COLORS[i];
      const isLit = this.litPad === i;

      ctx.save();
      if (isLit) {
        ctx.shadowColor = c.glow;
        ctx.shadowBlur = 28;
      }
      ctx.fillStyle = isLit ? c.lit : c.base;
      ctx.globalAlpha = isLit ? 1 : 0.42;
      ctx.beginPath();
      ctx.roundRect(px, py, padSize, padSize, 20);
      ctx.fill();

      ctx.globalAlpha = 1;
      ctx.strokeStyle = isLit ? '#ffffff' : c.lit;
      ctx.lineWidth = isLit ? 3 : 1.5;
      ctx.stroke();

      ctx.fillStyle = isLit ? '#04121d' : 'rgba(248, 250, 252, 0.85)';
      ctx.font = `800 ${Math.round(padSize * 0.28)}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(c.label, px + padSize / 2, py + padSize / 2);
      ctx.restore();
    }
  }
}
