import { soundEngine } from '../engine/audio';
import { VirtualInputAction } from '../types/arcade';
import { BaseCanvasGame } from './BaseCanvasGame';

interface RingLevel {
  y: number; // tower depth coordinate (increases downward)
  gapStart: number; // radians
  gapWidth: number;
  hazardStart: number;
  hazardWidth: number;
  shattered: boolean;
  shatterAnim: number;
}

export class HelixJumpGame extends BaseCanvasGame {
  private levels: RingLevel[] = [];
  private towerAngle = 0;
  private ballY = 0;
  private ballVy = 0;
  private cameraY = 0;
  private dropStreak = 0;
  private score = 0;
  private floorsCleared = 0;
  private startTime = 0;

  private keys = { left: false, right: false };
  private dragging = false;
  private lastPointerX = 0;
  private readonly LEVEL_GAP = 86;

  protected onInit(): void {
    this.onReset();
  }

  protected onReset(): void {
    this.towerAngle = 0;
    this.ballY = -50;
    this.ballVy = 0;
    this.cameraY = -120;
    this.dropStreak = 0;
    this.score = 0;
    this.floorsCleared = 0;
    this.startTime = performance.now();
    this.levels = [];
    for (let i = 0; i < 16; i++) {
      this.levels.push(this.createLevel(i));
    }
    this.syncHud();
  }

  private createLevel(index: number): RingLevel {
    const gapStart = Math.random() * Math.PI * 2;
    const gapWidth = Math.max(0.75, 1.25 - index * 0.008);
    const hazardStart = (gapStart + gapWidth + 0.6 + Math.random() * 2.2) % (Math.PI * 2);
    const hazardWidth = index < 2 ? 0 : Math.min(1.35, 0.55 + index * 0.014);
    return {
      y: index * this.LEVEL_GAP,
      gapStart,
      gapWidth,
      hazardStart,
      hazardWidth,
      shattered: false,
      shatterAnim: 0,
    };
  }

  private syncHud(): void {
    this.callbacks.onHudUpdate({
      score: this.score,
      secondaryLabel: 'Floor',
      secondaryValue: String(this.floorsCleared),
      extraText: this.dropStreak >= 3 ? 'SUPER SMASH READY' : `Drop Streak ×${this.dropStreak}`,
    });
  }

  private normalizeAngle(a: number): number {
    const twoPi = Math.PI * 2;
    return ((a % twoPi) + twoPi) % twoPi;
  }

  private angleInRange(angle: number, start: number, width: number): boolean {
    if (width <= 0) return false;
    const a = this.normalizeAngle(angle);
    const s = this.normalizeAngle(start);
    const diff = this.normalizeAngle(a - s);
    return diff <= width;
  }

  public override handleVirtualInput(action: VirtualInputAction, pressed: boolean): void {
    if (action === 'left') this.keys.left = pressed;
    if (action === 'right') this.keys.right = pressed;
  }

  protected onKeyDown(e: KeyboardEvent): void {
    if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') this.keys.left = true;
    if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') this.keys.right = true;
  }

  protected onKeyUp(e: KeyboardEvent): void {
    if (e.key === 'ArrowLeft' || e.key.toLowerCase() === 'a') this.keys.left = false;
    if (e.key === 'ArrowRight' || e.key.toLowerCase() === 'd') this.keys.right = false;
  }

  protected onPointerDown(x: number): void {
    this.dragging = true;
    this.lastPointerX = x;
  }

  protected onPointerMove(x: number): void {
    if (!this.dragging || this.status !== 'playing') return;
    const dx = x - this.lastPointerX;
    this.lastPointerX = x;
    this.towerAngle += dx * 0.012;
  }

  protected onPointerUp(): void {
    this.dragging = false;
  }

  protected onUpdate(dt: number): void {
    const rotSpeed = 3.2;
    if (this.keys.left) this.towerAngle -= rotSpeed * dt;
    if (this.keys.right) this.towerAngle += rotSpeed * dt;

    const prevY = this.ballY;
    this.ballVy += 1180 * dt;
    this.ballY += this.ballVy * dt;

    // Ball rests at front-center angle = PI/2 in world space -> relative to tower is PI/2 - towerAngle
    const relAngle = this.normalizeAngle(Math.PI / 2 - this.towerAngle);

    for (const lvl of this.levels) {
      if (lvl.shattered) {
        lvl.shatterAnim = Math.min(1, lvl.shatterAnim + dt * 3.5);
        continue;
      }

      if (this.ballVy > 0 && prevY <= lvl.y - 10 && this.ballY >= lvl.y - 10) {
        const inGap = this.angleInRange(relAngle, lvl.gapStart, lvl.gapWidth);
        const inHazard = this.angleInRange(relAngle, lvl.hazardStart, lvl.hazardWidth);

        if (inGap) {
          // Drop cleanly through!
          lvl.shattered = true;
          this.dropStreak++;
          this.floorsCleared++;
          this.score += 40 * this.dropStreak;
          soundEngine.coin(this.dropStreak);
          this.syncHud();
        } else if (this.dropStreak >= 3) {
          // Super Smash fireball shatters the whole ring!
          lvl.shattered = true;
          this.floorsCleared++;
          this.score += 180;
          this.dropStreak = 0;
          this.ballY = lvl.y - 12;
          this.ballVy = -410;
          soundEngine.explosion();
          this.syncHud();
        } else if (inHazard) {
          soundEngine.crash();
          this.triggerGameOver({
            score: this.score,
            isWin: this.floorsCleared >= 25,
            reason: `Hit crimson hazard sector on floor ${this.floorsCleared}.`,
            stats: [{ label: 'Floors', value: String(this.floorsCleared) }],
          });
          return;
        } else {
          // Safe bounce
          this.ballY = lvl.y - 12;
          this.ballVy = -410;
          this.dropStreak = 0;
          soundEngine.jump();
          this.syncHud();
        }
      }
    }

    // Generate deeper levels
    const lastY = this.levels[this.levels.length - 1].y;
    if (this.ballY + this.LEVEL_GAP * 8 > lastY) {
      this.levels.push(this.createLevel(Math.round(lastY / this.LEVEL_GAP) + 1));
    }
    if (this.levels.length > 26) {
      this.levels.shift();
    }

    const targetCam = this.ballY - 120;
    if (targetCam > this.cameraY) {
      this.cameraY += (targetCam - this.cameraY) * Math.min(1, dt * 8);
    }
  }

  protected onRender(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#070b18');
    bg.addColorStop(1, '#121a35');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    const cx = w / 2;
    const rx = Math.min(135, w * 0.34);
    const ry = rx * 0.36;
    const pillarW = rx * 0.38;

    // Central core pillar
    const pillarGrad = ctx.createLinearGradient(cx - pillarW / 2, 0, cx + pillarW / 2, 0);
    pillarGrad.addColorStop(0, '#0f172a');
    pillarGrad.addColorStop(0.5, '#1e293b');
    pillarGrad.addColorStop(1, '#0b1120');
    ctx.fillStyle = pillarGrad;
    ctx.fillRect(cx - pillarW / 2, 0, pillarW, h);

    // Draw rings bottom-to-top for painter's order
    const visible = [...this.levels]
      .filter((l) => {
        const sy = l.y - this.cameraY + h * 0.36;
        return sy > -50 && sy < h + 80;
      })
      .sort((a, b) => b.y - a.y);

    for (const lvl of visible) {
      const sy = lvl.y - this.cameraY + h * 0.36;
      const expand = lvl.shattered ? 1 + lvl.shatterAnim * 0.6 : 1;
      const alpha = lvl.shattered ? Math.max(0, 1 - lvl.shatterAnim) : 1;
      if (alpha <= 0.02) continue;

      ctx.save();
      ctx.globalAlpha = alpha;
      const segments = 36;
      const step = (Math.PI * 2) / segments;

      for (let i = 0; i < segments; i++) {
        const relA = i * step + step / 2;
        if (this.angleInRange(relA, lvl.gapStart, lvl.gapWidth)) continue;
        const isHazard = this.angleInRange(relA, lvl.hazardStart, lvl.hazardWidth);
        const worldA0 = relA - step / 2 + this.towerAngle;
        const worldA1 = relA + step / 2 + this.towerAngle + 0.02;

        const rOutX = rx * expand;
        const rOutY = ry * expand;
        const rInX = pillarW * 0.52 * expand;
        const rInY = ry * 0.32 * expand;

        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(worldA0) * rInX, sy + Math.sin(worldA0) * rInY);
        ctx.lineTo(cx + Math.cos(worldA0) * rOutX, sy + Math.sin(worldA0) * rOutY);
        ctx.lineTo(cx + Math.cos(worldA1) * rOutX, sy + Math.sin(worldA1) * rOutY);
        ctx.lineTo(cx + Math.cos(worldA1) * rInX, sy + Math.sin(worldA1) * rInY);
        ctx.closePath();

        const frontLight = Math.sin(worldA0) > 0 ? 1 : 0.68;
        ctx.fillStyle = isHazard
          ? frontLight > 0.8
            ? '#f43f5e'
            : '#be123c'
          : frontLight > 0.8
          ? '#0ea5e9'
          : '#0369a1';
        ctx.fill();
      }
      ctx.restore();
    }

    // Energy ball (front of pillar at angle PI/2)
    const ballScreenY = this.ballY - this.cameraY + h * 0.36;
    const ballScreenX = cx;
    const isSuper = this.dropStreak >= 3;

    ctx.save();
    ctx.shadowColor = isSuper ? '#fbbf24' : '#22d3ee';
    ctx.shadowBlur = isSuper ? 26 : 16;
    ctx.fillStyle = isSuper ? '#fde047' : '#67e8f9';
    ctx.beginPath();
    ctx.arc(ballScreenX, ballScreenY, isSuper ? 14 : 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    if (isSuper) {
      ctx.fillStyle = '#fde047';
      ctx.font = '800 12px "Outfit", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('SUPER SMASH ACTIVE!', cx, 26);
    }
  }
}
