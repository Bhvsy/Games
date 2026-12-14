import { soundEngine } from '../engine/audio';
import { VirtualInputAction } from '../types/arcade';
import { BaseCanvasGame } from './BaseCanvasGame';

interface Rock {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  rot: number;
  vrot: number;
  verts: number[];
}

interface Shot {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
}

export class AsteroidDriftGame extends BaseCanvasGame {
  private sx = 400;
  private sy = 225;
  private svx = 0;
  private svy = 0;
  private angle = -Math.PI / 2;
  private lives = 3;
  private score = 0;
  private wave = 1;
  private invuln = 2;
  private fireCd = 0;

  private rocks: Rock[] = [];
  private shots: Shot[] = [];
  private keys: Record<string, boolean> = {};

  protected onInit(): void {
    this.onReset();
  }

  protected onReset(): void {
    this.sx = this.width / 2;
    this.sy = this.height / 2;
    this.svx = 0;
    this.svy = 0;
    this.angle = -Math.PI / 2;
    this.lives = 3;
    this.score = 0;
    this.wave = 1;
    this.invuln = 2;
    this.shots = [];
    this.spawnWave(4);
    this.emitHud();
  }

  private makeRock(x: number, y: number, r: number): Rock {
    const spd = 45 + Math.random() * 85 + this.wave * 8;
    const ang = Math.random() * Math.PI * 2;
    return {
      x,
      y,
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd,
      r,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 2.2,
      verts: Array.from({ length: 9 }, () => 0.76 + Math.random() * 0.36),
    };
  }

  private spawnWave(count: number): void {
    this.rocks = [];
    for (let i = 0; i < count; i++) {
      let x = Math.random() * this.width;
      let y = Math.random() * this.height;
      if (Math.hypot(x - this.sx, y - this.sy) < 120) {
        x = (x + this.width / 2) % this.width;
      }
      this.rocks.push(this.makeRock(x, y, 36));
    }
  }

  private emitHud(): void {
    this.callbacks.onHudUpdate({
      score: this.score,
      lives: this.lives,
      maxLives: 3,
      secondaryLabel: 'Wave',
      secondaryValue: String(this.wave),
      extraText: `Asteroids: ${this.rocks.length}`,
    });
  }

  private fire(): void {
    if (this.fireCd > 0 || this.status !== 'playing') return;
    this.fireCd = 0.2;
    this.shots.push({
      x: this.sx + Math.cos(this.angle) * 16,
      y: this.sy + Math.sin(this.angle) * 16,
      vx: Math.cos(this.angle) * 480 + this.svx * 0.3,
      vy: Math.sin(this.angle) * 480 + this.svy * 0.3,
      life: 1.05,
    });
    soundEngine.laser();
  }

  protected onKeyDown(e: KeyboardEvent): void {
    this.keys[e.key.toLowerCase()] = true;
    if (e.key === ' ') this.fire();
  }

  protected onKeyUp(e: KeyboardEvent): void {
    this.keys[e.key.toLowerCase()] = false;
  }

  public handleVirtualInput(action: VirtualInputAction, pressed: boolean): void {
    if (action === 'left') this.keys['arrowleft'] = pressed;
    else if (action === 'right') this.keys['arrowright'] = pressed;
    else if (action === 'up') this.keys['arrowup'] = pressed;
    else if (action === 'action' && pressed) this.fire();
  }

  protected onUpdate(dt: number): void {
    if (this.invuln > 0) this.invuln = Math.max(0, this.invuln - dt);
    if (this.fireCd > 0) this.fireCd -= dt;

    if (this.keys['arrowleft'] || this.keys['a']) this.angle -= 3.8 * dt;
    if (this.keys['arrowright'] || this.keys['d']) this.angle += 3.8 * dt;
    if (this.keys['arrowup'] || this.keys['w']) {
      this.svx += Math.cos(this.angle) * 320 * dt;
      this.svy += Math.sin(this.angle) * 320 * dt;
    }
    if (this.keys[' ']) this.fire();

    this.svx *= 0.992;
    this.svy *= 0.992;
    this.sx = (this.sx + this.svx * dt + this.width) % this.width;
    this.sy = (this.sy + this.svy * dt + this.height) % this.height;

    for (const s of this.shots) {
      s.x = (s.x + s.vx * dt + this.width) % this.width;
      s.y = (s.y + s.vy * dt + this.height) % this.height;
      s.life -= dt;
    }

    const nextRocks: Rock[] = [];
    for (const r of this.rocks) {
      r.x = (r.x + r.vx * dt + this.width) % this.width;
      r.y = (r.y + r.vy * dt + this.height) % this.height;
      r.rot += r.vrot * dt;

      let destroyed = false;
      for (const s of this.shots) {
        if (s.life > 0 && Math.hypot(s.x - r.x, s.y - r.y) < r.r + 3) {
          s.life = 0;
          destroyed = true;
          this.score += r.r > 28 ? 30 : r.r > 16 ? 60 : 100;
          soundEngine.explosion();
          if (r.r > 17) {
            nextRocks.push(this.makeRock(r.x, r.y, r.r * 0.56));
            nextRocks.push(this.makeRock(r.x, r.y, r.r * 0.56));
          }
          this.emitHud();
          break;
        }
      }
      if (destroyed) continue;

      if (this.invuln <= 0 && Math.hypot(this.sx - r.x, this.sy - r.y) < r.r + 10) {
        this.lives--;
        this.invuln = 2.2;
        this.sx = this.width / 2;
        this.sy = this.height / 2;
        this.svx = 0;
        this.svy = 0;
        soundEngine.crash();
        this.emitHud();
        if (this.lives <= 0) {
          this.triggerGameOver({
            score: this.score,
            reason: 'Starship shattered in asteroid belt',
            stats: [{ label: 'Wave Reached', value: String(this.wave) }],
          });
          return;
        }
      }
      nextRocks.push(r);
    }

    this.rocks = nextRocks;
    this.shots = this.shots.filter((s) => s.life > 0);

    if (this.rocks.length === 0) {
      this.wave++;
      this.score += 150;
      soundEngine.levelUp();
      this.spawnWave(3 + this.wave);
      this.emitHud();
    }
  }

  protected onRender(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    ctx.fillStyle = '#060912';
    ctx.fillRect(0, 0, w, h);

    // Rocks
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 2;
    for (const r of this.rocks) {
      ctx.save();
      ctx.translate(r.x, r.y);
      ctx.rotate(r.rot);
      ctx.beginPath();
      r.verts.forEach((v, i) => {
        const a = (i / r.verts.length) * Math.PI * 2;
        const px = Math.cos(a) * r.r * v;
        const py = Math.sin(a) * r.r * v;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();
      ctx.fillStyle = 'rgba(245, 158, 11, 0.1)';
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // Shots
    ctx.fillStyle = '#22D3EE';
    for (const s of this.shots) {
      ctx.beginPath();
      ctx.arc(s.x, s.y, 3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Ship
    if (this.invuln <= 0 || Math.floor(this.invuln * 10) % 2 === 0) {
      ctx.save();
      ctx.translate(this.sx, this.sy);
      ctx.rotate(this.angle);
      ctx.strokeStyle = '#22D3EE';
      ctx.fillStyle = 'rgba(34, 211, 238, 0.18)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(16, 0);
      ctx.lineTo(-12, -10);
      ctx.lineTo(-7, 0);
      ctx.lineTo(-12, 10);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      if (this.keys['arrowup'] || this.keys['w']) {
        ctx.fillStyle = '#F97316';
        ctx.beginPath();
        ctx.moveTo(-9, -4);
        ctx.lineTo(-19, 0);
        ctx.lineTo(-9, 4);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }
  }
}
