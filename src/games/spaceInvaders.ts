import { soundEngine } from '../engine/audio';
import { VirtualInputAction } from '../types/arcade';
import { BaseCanvasGame } from './BaseCanvasGame';

interface Invader {
  x: number;
  y: number;
  row: number;
  alive: boolean;
}

interface Bolt {
  x: number;
  y: number;
  vy: number;
  enemy?: boolean;
}

interface Shield {
  x: number;
  y: number;
  hp: number;
}

export class SpaceInvadersGame extends BaseCanvasGame {
  private px = 400;
  private lives = 3;
  private score = 0;
  private wave = 1;
  private invaders: Invader[] = [];
  private dir = 1;
  private marchAccum = 0;
  private animFrame = 0;
  private bolts: Bolt[] = [];
  private shields: Shield[] = [];
  private ufo: { x: number; active: boolean } = { x: -60, active: false };
  private ufoTimer = 11;
  private fireCd = 0;
  private enemyFireTimer = 1.1;
  private keys: Record<string, boolean> = {};

  protected onInit(): void {
    this.onReset();
  }

  protected onReset(): void {
    this.px = this.width / 2;
    this.lives = 3;
    this.score = 0;
    this.wave = 1;
    this.bolts = [];
    this.buildShields();
    this.buildWave();
    this.emitHud();
  }

  private buildShields(): void {
    this.shields = [];
    for (let i = 0; i < 4; i++) {
      const cx = this.width * (0.2 + i * 0.2);
      for (let r = 0; r < 2; r++) {
        for (let c = -1; c <= 1; c++) {
          this.shields.push({ x: cx + c * 18, y: this.height - 86 + r * 14, hp: 3 });
        }
      }
    }
  }

  private buildWave(): void {
    this.invaders = [];
    const cols = 10;
    const rows = 5;
    const spacingX = Math.min(48, (this.width - 120) / cols);
    const startX = (this.width - (cols - 1) * spacingX) / 2;
    const startY = Math.min(110, 52 + (this.wave - 1) * 12);
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        this.invaders.push({ x: startX + c * spacingX, y: startY + r * 30, row: r, alive: true });
      }
    }
    this.dir = 1;
    this.marchAccum = 0;
  }

  private emitHud(): void {
    const alive = this.invaders.filter((i) => i.alive).length;
    this.callbacks.onHudUpdate({
      score: this.score,
      lives: this.lives,
      maxLives: 3,
      secondaryLabel: 'Wave',
      secondaryValue: String(this.wave),
      extraText: `Invaders remaining: ${alive}`,
    });
  }

  private shoot(): void {
    if (this.fireCd > 0 || this.status !== 'playing') return;
    this.fireCd = 0.28;
    this.bolts.push({ x: this.px, y: this.height - 42, vy: -540 });
    soundEngine.laser();
  }

  protected onKeyDown(e: KeyboardEvent): void {
    this.keys[e.key.toLowerCase()] = true;
    if (e.key === ' ' || e.key === 'ArrowUp') this.shoot();
  }

  protected onKeyUp(e: KeyboardEvent): void {
    this.keys[e.key.toLowerCase()] = false;
  }

  protected onPointerDown(x: number): void {
    this.px = x;
    this.shoot();
  }

  protected onPointerMove(x: number): void {
    if (this.status === 'playing') {
      this.px = Math.max(24, Math.min(this.width - 24, x));
    }
  }

  public handleVirtualInput(action: VirtualInputAction, pressed: boolean): void {
    if (action === 'left') this.keys['arrowleft'] = pressed;
    else if (action === 'right') this.keys['arrowright'] = pressed;
    else if (action === 'action' && pressed) this.shoot();
  }

  protected onUpdate(dt: number): void {
    if (this.fireCd > 0) this.fireCd -= dt;
    if (this.keys['arrowleft'] || this.keys['a']) this.px -= 340 * dt;
    if (this.keys['arrowright'] || this.keys['d']) this.px += 340 * dt;
    if (this.keys[' ']) this.shoot();
    this.px = Math.max(24, Math.min(this.width - 24, this.px));

    // UFO bonus saucer
    if (!this.ufo.active) {
      this.ufoTimer -= dt;
      if (this.ufoTimer <= 0) {
        this.ufo = { x: -30, active: true };
        this.ufoTimer = 15 + Math.random() * 8;
        soundEngine.tick(true);
      }
    } else {
      this.ufo.x += 135 * dt;
      if (this.ufo.x > this.width + 40) this.ufo.active = false;
    }

    // Invader march accelerates as fewer remain
    const aliveList = this.invaders.filter((i) => i.alive);
    if (aliveList.length === 0) {
      this.wave++;
      this.score += 200;
      soundEngine.levelUp();
      this.buildWave();
      this.emitHud();
      return;
    }

    const stepDelay = Math.max(0.08, (aliveList.length / 50) * 0.58 - (this.wave - 1) * 0.04);
    this.marchAccum += dt;
    if (this.marchAccum >= stepDelay) {
      this.marchAccum = 0;
      this.animFrame = 1 - this.animFrame;
      let hitEdge = false;
      for (const inv of aliveList) {
        if ((this.dir > 0 && inv.x > this.width - 34) || (this.dir < 0 && inv.x < 34)) {
          hitEdge = true;
          break;
        }
      }
      if (hitEdge) {
        this.dir *= -1;
        for (const inv of aliveList) {
          inv.y += 16;
          if (inv.y >= this.height - 64) {
            soundEngine.crash();
            this.triggerGameOver({
              score: this.score,
              reason: 'Aliens breached the planetary defense line',
              stats: [{ label: 'Wave Reached', value: String(this.wave) }],
            });
            return;
          }
        }
      } else {
        for (const inv of aliveList) inv.x += this.dir * 14;
      }
    }

    // Enemy return fire
    this.enemyFireTimer -= dt;
    if (this.enemyFireTimer <= 0) {
      this.enemyFireTimer = Math.max(0.45, 1.25 - this.wave * 0.1);
      const shooter = aliveList[Math.floor(Math.random() * aliveList.length)];
      this.bolts.push({ x: shooter.x, y: shooter.y + 12, vy: 250, enemy: true });
    }

    // Bolts update & collisions
    for (const b of this.bolts) {
      b.y += b.vy * dt;

      // Shield hits
      for (const s of this.shields) {
        if (s.hp > 0 && Math.abs(b.x - s.x) < 10 && Math.abs(b.y - s.y) < 9) {
          s.hp--;
          b.y = -999;
          break;
        }
      }

      if (b.enemy) {
        if (Math.abs(b.x - this.px) < 18 && Math.abs(b.y - (this.height - 32)) < 14) {
          b.y = 9999;
          this.lives--;
          soundEngine.crash();
          this.emitHud();
          if (this.lives <= 0) {
            this.triggerGameOver({
              score: this.score,
              reason: 'Defense cannon destroyed',
              stats: [{ label: 'Wave Reached', value: String(this.wave) }],
            });
            return;
          }
        }
      } else {
        if (this.ufo.active && Math.abs(b.x - this.ufo.x) < 24 && Math.abs(b.y - 26) < 14) {
          this.ufo.active = false;
          this.score += 200;
          b.y = -999;
          soundEngine.powerup();
          this.emitHud();
        }
        for (const inv of aliveList) {
          if (Math.abs(b.x - inv.x) < 15 && Math.abs(b.y - inv.y) < 12) {
            inv.alive = false;
            b.y = -999;
            this.score += (5 - inv.row) * 10;
            soundEngine.explosion();
            this.emitHud();
            break;
          }
        }
      }
    }
    this.bolts = this.bolts.filter((b) => b.y > -20 && b.y < this.height + 20);
  }

  protected onRender(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    ctx.fillStyle = '#060913';
    ctx.fillRect(0, 0, w, h);

    // UFO
    if (this.ufo.active) {
      ctx.fillStyle = '#F43F5E';
      ctx.beginPath();
      ctx.ellipse(this.ufo.x, 26, 20, 8, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    // Invaders
    const rowCols = ['#F43F5E', '#A855F7', '#8B5CF6', '#06B6D4', '#10B981'];
    for (const inv of this.invaders) {
      if (!inv.alive) continue;
      ctx.fillStyle = rowCols[inv.row % rowCols.length];
      ctx.beginPath();
      ctx.roundRect(inv.x - 12, inv.y - 8, 24, 15, 4);
      ctx.fill();
      // Animated tentacles
      const legOffset = this.animFrame ? 3 : -3;
      ctx.fillRect(inv.x - 10 + legOffset, inv.y + 7, 5, 4);
      ctx.fillRect(inv.x + 5 - legOffset, inv.y + 7, 5, 4);
      // Eyes
      ctx.fillStyle = '#070A12';
      ctx.fillRect(inv.x - 6, inv.y - 3, 4, 4);
      ctx.fillRect(inv.x + 2, inv.y - 3, 4, 4);
    }

    // Shields
    for (const s of this.shields) {
      if (s.hp <= 0) continue;
      ctx.fillStyle = s.hp === 3 ? '#10B981' : s.hp === 2 ? '#059669' : '#065F46';
      ctx.fillRect(s.x - 8, s.y - 6, 16, 12);
    }

    // Bolts
    for (const b of this.bolts) {
      ctx.fillStyle = b.enemy ? '#FB7185' : '#22D3EE';
      ctx.fillRect(b.x - 2, b.y - 6, 4, 12);
    }

    // Player Cannon
    ctx.fillStyle = '#22D3EE';
    ctx.beginPath();
    ctx.roundRect(this.px - 18, h - 34, 36, 12, 4);
    ctx.fill();
    ctx.fillRect(this.px - 4, h - 42, 8, 10);
  }
}
