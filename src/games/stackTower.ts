import { soundEngine } from '../engine/audio';
import { VirtualInputAction } from '../types/arcade';
import { BaseCanvasGame } from './BaseCanvasGame';

interface Block {
  x: number;
  w: number;
  y: number;
  hue: number;
}

interface Debris {
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  hue: number;
  life: number;
}

export class StackTowerGame extends BaseCanvasGame {
  private blocks: Block[] = [];
  private debris: Debris[] = [];
  private activeX = 0;
  private activeW = 160;
  private activeDir = 1;
  private activeSpeed = 190;
  private cameraY = 0;
  private score = 0;
  private perfectStreak = 0;
  private perfectFlash = 0;
  private startTime = 0;
  private readonly BLOCK_H = 26;

  protected onInit(): void {
    this.onReset();
  }

  protected onReset(): void {
    const baseW = Math.min(200, Math.max(130, this.width * 0.34));
    this.blocks = [{ x: -baseW / 2, w: baseW, y: 0, hue: 192 }];
    this.debris = [];
    this.activeW = baseW;
    this.activeX = -baseW / 2 - 140;
    this.activeDir = 1;
    this.activeSpeed = 195;
    this.cameraY = 0;
    this.score = 0;
    this.perfectStreak = 0;
    this.perfectFlash = 0;
    this.startTime = performance.now();
    this.syncHud();
  }

  private syncHud(): void {
    this.callbacks.onHudUpdate({
      score: this.score,
      secondaryLabel: 'Height',
      secondaryValue: String(this.blocks.length - 1),
      extraText: this.perfectStreak > 0 ? `Perfect ×${this.perfectStreak}` : 'Align & Drop',
    });
  }

  private dropBlock(): void {
    if (this.status !== 'playing') return;
    const prev = this.blocks[this.blocks.length - 1];
    const currY = prev.y + this.BLOCK_H;
    const hue = (192 + this.blocks.length * 14) % 360;

    const delta = this.activeX - prev.x;
    const tolerance = 7;

    if (Math.abs(delta) <= tolerance) {
      // Perfect snap!
      this.perfectStreak++;
      this.perfectFlash = 0.45;
      let nextW = prev.w;
      let nextX = prev.x;
      if (this.perfectStreak >= 5) {
        const grow = Math.min(18, 220 - prev.w);
        if (grow > 0) {
          nextW += grow;
          nextX -= grow / 2;
        }
      }
      this.blocks.push({ x: nextX, w: nextW, y: currY, hue });
      this.activeW = nextW;
      this.score += 100 + this.perfectStreak * 30;
      soundEngine.merge(this.perfectStreak + 2);
    } else {
      const overlapStart = Math.max(prev.x, this.activeX);
      const overlapEnd = Math.min(prev.x + prev.w, this.activeX + this.activeW);
      const overlapW = overlapEnd - overlapStart;

      if (overlapW <= 4) {
        // Missed completely
        this.debris.push({
          x: this.activeX,
          y: currY,
          w: this.activeW,
          h: this.BLOCK_H,
          vx: this.activeDir * 50,
          vy: -40,
          hue,
          life: 1,
        });
        soundEngine.crash();
        this.triggerGameOver({
          score: this.score,
          isWin: this.blocks.length >= 25,
          reason: `Stacked ${this.blocks.length - 1} neon tiers!`,
          stats: [{ label: 'Height', value: String(this.blocks.length - 1) }],
        });
        return;
      }

      // Slice overhang
      const cutW = this.activeW - overlapW;
      const cutX = delta < 0 ? this.activeX : overlapEnd;
      this.debris.push({
        x: cutX,
        y: currY,
        w: cutW,
        h: this.BLOCK_H,
        vx: delta < 0 ? -90 : 90,
        vy: -30,
        hue,
        life: 1,
      });

      this.perfectStreak = 0;
      this.blocks.push({ x: overlapStart, w: overlapW, y: currY, hue });
      this.activeW = overlapW;
      this.score += 50;
      soundEngine.brickHit(this.blocks.length % 12);
    }

    const level = this.blocks.length;
    this.activeSpeed = Math.min(440, 195 + level * 7);
    this.activeDir = level % 2 === 0 ? 1 : -1;
    const travel = Math.min(240, this.width * 0.42);
    this.activeX = this.activeDir > 0 ? -travel : travel - this.activeW;
    this.syncHud();
  }

  public override handleVirtualInput(action: VirtualInputAction, pressed: boolean): void {
    if (pressed && (action === 'action' || action === 'down' || action === 'up')) {
      this.dropBlock();
    }
  }

  protected onKeyDown(e: KeyboardEvent): void {
    if (this.status !== 'playing') return;
    if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowDown') {
      e.preventDefault();
      this.dropBlock();
    }
  }

  protected onTap(): void {
    if (this.status === 'playing') this.dropBlock();
  }

  protected onUpdate(dt: number): void {
    const bound = Math.min(250, this.width * 0.44);
    this.activeX += this.activeDir * this.activeSpeed * dt;
    if (this.activeX + this.activeW > bound) {
      this.activeX = bound - this.activeW;
      this.activeDir = -1;
    } else if (this.activeX < -bound) {
      this.activeX = -bound;
      this.activeDir = 1;
    }

    const topY = (this.blocks.length - 1) * this.BLOCK_H;
    const targetCam = Math.max(0, topY - this.height * 0.44);
    this.cameraY += (targetCam - this.cameraY) * Math.min(1, dt * 7);

    if (this.perfectFlash > 0) this.perfectFlash = Math.max(0, this.perfectFlash - dt);

    for (let i = this.debris.length - 1; i >= 0; i--) {
      const d = this.debris[i];
      d.vy -= 560 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.life -= dt * 1.1;
      if (d.life <= 0) this.debris.splice(i, 1);
    }
  }

  protected onRender(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#070b18');
    bg.addColorStop(1, '#111a36');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    const cx = w / 2;
    const baseScreenY = h - 76 + this.cameraY;

    // Stacked blocks
    for (let i = 0; i < this.blocks.length; i++) {
      const b = this.blocks[i];
      const sy = baseScreenY - b.y - this.BLOCK_H;
      if (sy > h + 40 || sy < -60) continue;

      ctx.fillStyle = `hsl(${b.hue}, 82%, 52%)`;
      ctx.beginPath();
      ctx.roundRect(cx + b.x, sy, b.w, this.BLOCK_H - 2, 4);
      ctx.fill();

      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(cx + b.x + 2, sy + 1, b.w - 4, 4);
    }

    // Active sliding block
    const nextY = this.blocks.length * this.BLOCK_H;
    const activeSy = baseScreenY - nextY - this.BLOCK_H;
    const activeHue = (192 + this.blocks.length * 14) % 360;
    ctx.save();
    ctx.shadowColor = `hsl(${activeHue}, 90%, 60%)`;
    ctx.shadowBlur = 16;
    ctx.fillStyle = `hsl(${activeHue}, 88%, 58%)`;
    ctx.beginPath();
    ctx.roundRect(cx + this.activeX, activeSy, this.activeW, this.BLOCK_H - 2, 4);
    ctx.fill();
    ctx.restore();

    // Falling debris
    for (const d of this.debris) {
      const sy = baseScreenY - d.y - d.h;
      ctx.save();
      ctx.globalAlpha = Math.max(0, d.life);
      ctx.fillStyle = `hsl(${d.hue}, 75%, 45%)`;
      ctx.fillRect(cx + d.x, sy, d.w, d.h - 2);
      ctx.restore();
    }

    if (this.perfectFlash > 0) {
      ctx.save();
      ctx.globalAlpha = Math.min(1, this.perfectFlash * 2.2);
      ctx.fillStyle = '#fde047';
      ctx.font = '800 18px "Outfit", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        this.perfectStreak >= 5 ? `PERFECT ×${this.perfectStreak} · EXPAND!` : `PERFECT ×${this.perfectStreak}!`,
        cx,
        36
      );
      ctx.restore();
    }
  }
}
