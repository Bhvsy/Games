import { soundEngine } from '../engine/audio';
import { BaseCanvasGame } from './BaseCanvasGame';

type TargetKind = 'none' | 'glitch' | 'gold' | 'bomb';

interface Pod {
  kind: TargetKind;
  timer: number;
  maxTime: number;
  pop: number;
  hitFlash: number;
}

export class WhackAGlitchGame extends BaseCanvasGame {
  private pods: Pod[] = [];
  private podRects: { x: number; y: number; w: number; h: number }[] = [];
  private timeLeft = 45;
  private spawnTimer = 0.5;
  private score = 0;
  private combo = 0;
  private hits = 0;
  private startTime = 0;

  protected onInit(): void {
    this.onReset();
  }

  protected onReset(): void {
    this.pods = Array.from({ length: 9 }, () => ({
      kind: 'none',
      timer: 0,
      maxTime: 1,
      pop: 0,
      hitFlash: 0,
    }));
    this.timeLeft = 45;
    this.spawnTimer = 0.35;
    this.score = 0;
    this.combo = 0;
    this.hits = 0;
    this.startTime = performance.now();
    this.syncHud();
  }

  private syncHud(): void {
    this.callbacks.onHudUpdate({
      score: this.score,
      secondaryLabel: 'Time',
      secondaryValue: `${Math.ceil(this.timeLeft)}s`,
      extraText: `Hits: ${this.hits}${this.combo > 1 ? ` · ×${this.combo}` : ''}`,
    });
  }

  private spawnOne(): void {
    const empty = this.pods
      .map((p, idx) => (p.kind === 'none' ? idx : -1))
      .filter((i) => i >= 0);
    if (empty.length === 0) return;

    const idx = empty[Math.floor(Math.random() * empty.length)];
    const r = Math.random();
    const speedFactor = Math.max(0.5, 1 - (45 - this.timeLeft) * 0.011);
    let kind: TargetKind = 'glitch';
    let dur = 1.25 * speedFactor;

    if (r < 0.16) {
      kind = 'gold';
      dur = 0.85 * speedFactor;
    } else if (r < 0.34) {
      kind = 'bomb';
      dur = 1.15 * speedFactor;
    }

    this.pods[idx] = { kind, timer: dur, maxTime: dur, pop: 0, hitFlash: 0 };
  }

  private whack(idx: number): void {
    if (this.status !== 'playing') return;
    const pod = this.pods[idx];
    if (!pod || pod.kind === 'none') {
      this.combo = 0;
      soundEngine.tick(false);
      this.syncHud();
      return;
    }

    if (pod.kind === 'bomb') {
      this.combo = 0;
      this.timeLeft = Math.max(0, this.timeLeft - 5);
      pod.kind = 'none';
      pod.hitFlash = -0.35;
      soundEngine.explosion();
    } else if (pod.kind === 'gold') {
      this.combo++;
      this.hits++;
      this.score += 180 + this.combo * 25;
      pod.kind = 'none';
      pod.hitFlash = 0.35;
      soundEngine.powerup();
    } else {
      this.combo++;
      this.hits++;
      this.score += 60 + this.combo * 10;
      pod.kind = 'none';
      pod.hitFlash = 0.35;
      soundEngine.coin(this.combo);
    }
    this.syncHud();
  }

  protected onKeyDown(e: KeyboardEvent): void {
    if (this.status !== 'playing') return;
    if (e.key >= '1' && e.key <= '9') {
      this.whack(Number(e.key) - 1);
    }
  }

  protected onTap(x: number, y: number): void {
    if (this.status !== 'playing') return;
    for (let i = 0; i < this.podRects.length; i++) {
      const r = this.podRects[i];
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) {
        this.whack(i);
        return;
      }
    }
  }

  protected onUpdate(dt: number): void {
    this.timeLeft = Math.max(0, this.timeLeft - dt);
    this.syncHud();

    if (this.timeLeft <= 0) {
      soundEngine.levelUp();
      this.triggerGameOver({
        score: this.score,
        isWin: this.score >= 1200,
        reason: `Whacked ${this.hits} glitches in 45 seconds!`,
        stats: [{ label: 'Hits', value: String(this.hits) }],
      });
      return;
    }

    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      this.spawnOne();
      if (this.timeLeft < 20 && Math.random() < 0.35) this.spawnOne();
      this.spawnTimer = Math.max(0.28, 0.72 - (45 - this.timeLeft) * 0.009);
    }

    for (const p of this.pods) {
      if (p.hitFlash > 0) p.hitFlash = Math.max(0, p.hitFlash - dt);
      if (p.hitFlash < 0) p.hitFlash = Math.min(0, p.hitFlash + dt);

      if (p.kind !== 'none') {
        p.timer -= dt;
        p.pop = Math.min(1, p.pop + dt * 7);
        if (p.timer <= 0) {
          if (p.kind === 'glitch') this.combo = 0;
          p.kind = 'none';
          p.pop = 0;
        }
      }
    }
  }

  protected onRender(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#070b17');
    bg.addColorStop(1, '#111a33');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Timer bar
    const barW = Math.min(w - 40, 380);
    const barX = (w - barW) / 2;
    ctx.fillStyle = 'rgba(30, 41, 59, 0.8)';
    ctx.beginPath();
    ctx.roundRect(barX, 14, barW, 8, 4);
    ctx.fill();
    ctx.fillStyle = this.timeLeft < 10 ? '#f43f5e' : '#22d3ee';
    ctx.beginPath();
    ctx.roundRect(barX, 14, barW * (this.timeLeft / 45), 8, 4);
    ctx.fill();

    const gridSize = Math.max(190, Math.min(w - 40, h - 56, 360));
    const gap = 14;
    const cell = (gridSize - gap * 2) / 3;
    const startX = (w - gridSize) / 2;
    const startY = 36 + Math.max(0, (h - 48 - gridSize) / 2);

    this.podRects = [];
    for (let i = 0; i < 9; i++) {
      const col = i % 3;
      const row = Math.floor(i / 3);
      const px = startX + col * (cell + gap);
      const py = startY + row * (cell + gap);
      this.podRects.push({ x: px, y: py, w: cell, h: cell });

      const pod = this.pods[i];
      ctx.fillStyle =
        pod.hitFlash > 0
          ? 'rgba(52, 211, 153, 0.25)'
          : pod.hitFlash < 0
          ? 'rgba(244, 63, 94, 0.35)'
          : 'rgba(15, 23, 42, 0.9)';
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.22)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(px, py, cell, cell, 16);
      ctx.fill();
      ctx.stroke();

      // Key hint
      ctx.fillStyle = 'rgba(148, 163, 184, 0.35)';
      ctx.font = '700 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'top';
      ctx.fillText(String(i + 1), px + 8, py + 7);

      if (pod.kind !== 'none') {
        const cx = px + cell / 2;
        const cy = py + cell / 2 + (1 - pod.pop) * 16;
        const r = cell * 0.31 * (0.4 + 0.6 * pod.pop);
        const colFill =
          pod.kind === 'gold' ? '#fbbf24' : pod.kind === 'bomb' ? '#f43f5e' : '#22d3ee';

        ctx.save();
        ctx.shadowColor = colFill;
        ctx.shadowBlur = 18;
        ctx.fillStyle = colFill;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();

        ctx.fillStyle = '#04101c';
        ctx.font = `800 ${Math.round(r * 0.95)}px "Outfit", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(pod.kind === 'bomb' ? '✕' : pod.kind === 'gold' ? '★' : '◉', cx, cy + 1);
      }
    }
  }
}
