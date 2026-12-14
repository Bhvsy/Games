import { soundEngine } from '../engine/audio';
import { VirtualInputAction } from '../types/arcade';
import { BaseCanvasGame } from './BaseCanvasGame';

interface Ball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  stuck?: boolean;
}

interface Brick {
  x: number;
  y: number;
  w: number;
  h: number;
  hp: number;
  color: string;
  explosive?: boolean;
  alive: boolean;
}

interface Capsule {
  x: number;
  y: number;
  kind: 'multi' | 'wide' | 'score';
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
  size: number;
}

const ROW_COLORS = ['#F43F5E', '#F59E0B', '#10B981', '#06B6D4', '#8B5CF6'];

export class NeonBrickShatterGame extends BaseCanvasGame {
  private paddleX = 400;
  private paddleW = 112;
  private wideTimer = 0;
  private lives = 3;
  private level = 1;
  private score = 0;
  private combo = 0;

  private shakeTimer = 0;
  private slowMoTimer = 0;
  private keys: Record<string, boolean> = {};

  private balls: Ball[] = [];
  private bricks: Brick[] = [];
  private capsules: Capsule[] = [];
  private particles: Particle[] = [];

  protected onInit(): void {
    this.onReset();
  }

  protected onReset(): void {
    this.paddleX = this.width / 2;
    this.paddleW = 114;
    this.wideTimer = 0;
    this.lives = 3;
    this.level = 1;
    this.score = 0;
    this.combo = 0;
    this.shakeTimer = 0;
    this.slowMoTimer = 0;
    this.capsules = [];
    this.particles = [];
    this.buildLevel(1);
    this.resetBall();
    this.emitHud();
  }

  private emitHud(): void {
    const remaining = this.bricks.filter((b) => b.alive).length;
    this.callbacks.onHudUpdate({
      score: this.score,
      lives: this.lives,
      maxLives: 3,
      secondaryLabel: 'Stage',
      secondaryValue: String(this.level),
      extraText: `Bricks left: ${remaining} · Balls: ${this.balls.length}`,
    });
  }

  private buildLevel(lvl: number): void {
    this.bricks = [];
    const cols = Math.min(11, Math.max(7, Math.floor(this.width / 74)));
    const rows = Math.min(6, 4 + Math.floor((lvl - 1) / 2));
    const pad = 6;
    const totalW = Math.min(this.width - 36, 720);
    const ox = (this.width - totalW) / 2;
    const bw = (totalW - pad * (cols - 1)) / cols;
    const bh = 22;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        // Stylized gap patterns on higher levels
        if (lvl % 2 === 0 && (r + c) % 5 === 0) continue;
        const explosive = Math.random() < 0.14;
        const hp = explosive ? 1 : r === 0 && lvl >= 2 ? 2 : 1;
        this.bricks.push({
          x: ox + c * (bw + pad),
          y: 44 + r * (bh + pad),
          w: bw,
          h: bh,
          hp,
          color: explosive ? '#F59E0B' : ROW_COLORS[r % ROW_COLORS.length],
          explosive,
          alive: true,
        });
      }
    }
  }

  private resetBall(): void {
    this.balls = [
      {
        x: this.paddleX,
        y: this.height - 46,
        vx: 220 * (Math.random() < 0.5 ? -1 : 1),
        vy: -320,
        r: 7,
        stuck: true,
      },
    ];
  }

  private launchStuckBalls(): void {
    let launched = false;
    for (const b of this.balls) {
      if (b.stuck) {
        b.stuck = false;
        const angle = (Math.random() - 0.5) * 0.7;
        const spd = 390 + this.level * 22;
        b.vx = Math.sin(angle) * spd;
        b.vy = -Math.cos(angle) * spd;
        launched = true;
      }
    }
    if (launched) soundEngine.jump();
  }

  protected onKeyDown(e: KeyboardEvent): void {
    this.keys[e.key.toLowerCase()] = true;
    if (e.key === ' ' || e.key === 'ArrowUp') this.launchStuckBalls();
  }

  protected onKeyUp(e: KeyboardEvent): void {
    this.keys[e.key.toLowerCase()] = false;
  }

  protected onPointerMove(x: number): void {
    if (this.status !== 'playing') return;
    this.paddleX = Math.max(this.paddleW / 2 + 8, Math.min(this.width - this.paddleW / 2 - 8, x));
  }

  protected onPointerDown(x: number): void {
    if (this.status !== 'playing') return;
    this.paddleX = Math.max(this.paddleW / 2 + 8, Math.min(this.width - this.paddleW / 2 - 8, x));
    this.launchStuckBalls();
  }

  public handleVirtualInput(action: VirtualInputAction, pressed: boolean): void {
    if (action === 'left') this.keys['arrowleft'] = pressed;
    else if (action === 'right') this.keys['arrowright'] = pressed;
    else if (action === 'action' && pressed) this.launchStuckBalls();
  }

  private shatter(x: number, y: number, color: string, count: number): void {
    const n = this.performanceMode ? Math.ceil(count * 0.4) : count;
    for (let i = 0; i < n; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 50 + Math.random() * 220;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0.45 + Math.random() * 0.3,
        color,
        size: 2.5 + Math.random() * 3.5,
      });
    }
  }

  private destroyBrick(target: Brick): void {
    if (!target.alive) return;
    target.hp--;
    if (target.hp > 0) {
      soundEngine.brickHit(0);
      this.shatter(target.x + target.w / 2, target.y + target.h / 2, '#E2E8F0', 6);
      return;
    }

    target.alive = false;
    this.combo++;
    this.score += 25 + Math.min(75, this.combo * 5);
    this.shatter(target.x + target.w / 2, target.y + target.h / 2, target.color, target.explosive ? 22 : 12);

    if (target.explosive) {
      this.shakeTimer = 0.25;
      soundEngine.explosion();
      // Chain-reaction blast to neighboring bricks!
      const cx = target.x + target.w / 2;
      const cy = target.y + target.h / 2;
      for (const other of this.bricks) {
        if (other.alive) {
          const dist = Math.hypot(other.x + other.w / 2 - cx, other.y + other.h / 2 - cy);
          if (dist < target.w * 1.45) {
            this.destroyBrick(other);
          }
        }
      }
    } else {
      this.shakeTimer = Math.max(this.shakeTimer, 0.08);
      soundEngine.brickHit(this.combo);
    }

    // Powerup capsule drop
    if (Math.random() < 0.2) {
      const kinds: Capsule['kind'][] = ['multi', 'wide', 'score'];
      this.capsules.push({
        x: target.x + target.w / 2,
        y: target.y + target.h / 2,
        kind: kinds[Math.floor(Math.random() * kinds.length)],
      });
    }

    // Check stage clear -> cinematic slow-mo finish!
    const remaining = this.bricks.filter((b) => b.alive).length;
    if (remaining === 0) {
      this.slowMoTimer = 0.75;
      this.score += 250;
      soundEngine.levelUp();
      this.safeTimeout(() => {
        if (this.status === 'playing') {
          this.level++;
          this.buildLevel(this.level);
          this.resetBall();
          this.emitHud();
        }
      }, 720);
    }
    this.emitHud();
  }

  protected onUpdate(rawDt: number): void {
    const dt = this.slowMoTimer > 0 ? rawDt * 0.28 : rawDt;
    if (this.slowMoTimer > 0) this.slowMoTimer = Math.max(0, this.slowMoTimer - rawDt);
    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - rawDt);

    if (this.wideTimer > 0) {
      this.wideTimer -= rawDt;
      this.paddleW = this.wideTimer > 0 ? 164 : 114;
    }

    // Keyboard paddle
    const pSpd = 540;
    if (this.keys['arrowleft'] || this.keys['a']) this.paddleX -= pSpd * rawDt;
    if (this.keys['arrowright'] || this.keys['d']) this.paddleX += pSpd * rawDt;
    this.paddleX = Math.max(this.paddleW / 2 + 8, Math.min(this.width - this.paddleW / 2 - 8, this.paddleX));

    const paddleY = this.height - 30;

    // Update balls
    const activeBalls: Ball[] = [];
    for (const b of this.balls) {
      if (b.stuck) {
        b.x = this.paddleX;
        b.y = paddleY - 14;
        activeBalls.push(b);
        continue;
      }

      b.x += b.vx * dt;
      b.y += b.vy * dt;

      if (b.x - b.r < 0) {
        b.x = b.r;
        b.vx = Math.abs(b.vx);
      } else if (b.x + b.r > this.width) {
        b.x = this.width - b.r;
        b.vx = -Math.abs(b.vx);
      }
      if (b.y - b.r < 0) {
        b.y = b.r;
        b.vy = Math.abs(b.vy);
      }

      // Paddle bounce
      if (
        b.vy > 0 &&
        b.y + b.r >= paddleY - 7 &&
        b.y - b.r <= paddleY + 8 &&
        b.x >= this.paddleX - this.paddleW / 2 - 6 &&
        b.x <= this.paddleX + this.paddleW / 2 + 6
      ) {
        const rel = (b.x - this.paddleX) / (this.paddleW / 2);
        const bounceAng = rel * 1.15;
        const spd = Math.min(590, Math.hypot(b.vx, b.vy) * 1.018);
        b.vx = Math.sin(bounceAng) * spd;
        b.vy = -Math.cos(bounceAng) * spd;
        b.y = paddleY - 8 - b.r;
        this.combo = 0;
        soundEngine.laneSwitch();
      }

      // Brick collisions
      for (const br of this.bricks) {
        if (!br.alive) continue;
        if (
          b.x + b.r > br.x &&
          b.x - b.r < br.x + br.w &&
          b.y + b.r > br.y &&
          b.y - b.r < br.y + br.h
        ) {
          const overlapL = b.x + b.r - br.x;
          const overlapR = br.x + br.w - (b.x - b.r);
          const overlapT = b.y + b.r - br.y;
          const overlapB = br.y + br.h - (b.y - b.r);
          const minX = Math.min(overlapL, overlapR);
          const minY = Math.min(overlapT, overlapB);
          if (minX < minY) b.vx *= -1;
          else b.vy *= -1;
          this.destroyBrick(br);
          break;
        }
      }

      if (b.y - b.r < this.height + 16) {
        activeBalls.push(b);
      }
    }

    this.balls = activeBalls;

    if (this.balls.length === 0) {
      this.lives--;
      this.combo = 0;
      soundEngine.crash();
      this.emitHud();
      if (this.lives <= 0) {
        this.triggerGameOver({
          score: this.score,
          reason: 'Out of energy spheres',
          stats: [
            { label: 'Stage Reached', value: String(this.level) },
            { label: 'Score', value: String(this.score) },
          ],
        });
        return;
      }
      this.resetBall();
    }

    // Capsules
    for (const cap of this.capsules) {
      cap.y += 145 * dt;
      if (
        cap.y >= paddleY - 12 &&
        cap.y <= paddleY + 14 &&
        Math.abs(cap.x - this.paddleX) <= this.paddleW / 2 + 12
      ) {
        cap.y = this.height + 100;
        soundEngine.powerup();
        if (cap.kind === 'multi' && this.balls.length < 7) {
          const src = this.balls[0];
          if (src) {
            this.balls.push(
              { ...src, stuck: false, vx: src.vx * 0.8 + 120, vy: -Math.abs(src.vy) },
              { ...src, stuck: false, vx: src.vx * 0.8 - 120, vy: -Math.abs(src.vy) }
            );
          }
        } else if (cap.kind === 'wide') {
          this.wideTimer = 10;
          this.paddleW = 164;
        } else {
          this.score += 150;
        }
        this.emitHud();
      }
    }
    this.capsules = this.capsules.filter((c) => c.y < this.height + 24);

    // Particles
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 260 * dt;
      p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
  }

  protected onRender(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    ctx.save();
    if (this.shakeTimer > 0) {
      const m = this.shakeTimer * 24;
      ctx.translate((Math.random() - 0.5) * m, (Math.random() - 0.5) * m);
    }

    ctx.fillStyle = '#070A12';
    ctx.fillRect(0, 0, w, h);

    // Bricks
    for (const br of this.bricks) {
      if (!br.alive) continue;
      ctx.fillStyle = br.color;
      ctx.beginPath();
      ctx.roundRect(br.x, br.y, br.w, br.h, 5);
      ctx.fill();

      if (br.explosive) {
        ctx.strokeStyle = '#FEF08A';
        ctx.lineWidth = 2;
        ctx.stroke();
      } else if (br.hp > 1) {
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.fillRect(br.x + 4, br.y + 4, br.w - 8, 4);
      }
    }

    // Capsules
    for (const cap of this.capsules) {
      ctx.fillStyle = cap.kind === 'multi' ? '#06B6D4' : cap.kind === 'wide' ? '#10B981' : '#F59E0B';
      ctx.beginPath();
      ctx.roundRect(cap.x - 16, cap.y - 8, 32, 16, 8);
      ctx.fill();
      ctx.fillStyle = '#070A12';
      ctx.font = '700 10px Outfit, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(cap.kind === 'multi' ? 'x3' : cap.kind === 'wide' ? 'W+' : '+$', cap.x, cap.y);
    }

    // Paddle
    const paddleY = h - 30;
    ctx.save();
    ctx.shadowColor = '#06B6D4';
    ctx.shadowBlur = this.performanceMode ? 0 : 16;
    ctx.fillStyle = '#22D3EE';
    ctx.beginPath();
    ctx.roundRect(this.paddleX - this.paddleW / 2, paddleY - 6, this.paddleW, 12, 6);
    ctx.fill();
    ctx.restore();

    // Balls
    for (const b of this.balls) {
      ctx.save();
      ctx.shadowColor = '#F8FAFC';
      ctx.shadowBlur = this.performanceMode ? 0 : 12;
      ctx.fillStyle = '#F8FAFC';
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Particles
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.life * 2);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;
    ctx.restore();
  }
}
