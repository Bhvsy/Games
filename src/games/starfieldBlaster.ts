import { soundEngine } from '../engine/audio';
import { VirtualInputAction } from '../types/arcade';
import { BaseCanvasGame } from './BaseCanvasGame';

interface Bullet {
  x: number;
  y: number;
  vx: number;
  vy: number;
  damage: number;
  enemy?: boolean;
  color: string;
  radius: number;
}

interface Enemy {
  x: number;
  y: number;
  vx: number;
  vy: number;
  hp: number;
  maxHp: number;
  kind: 'scout' | 'striker' | 'heavy' | 'boss';
  shootTimer: number;
  phase: number;
  radius: number;
}

interface Powerup {
  x: number;
  y: number;
  kind: 'spread' | 'laser' | 'shield';
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
}

export class StarfieldBlasterGame extends BaseCanvasGame {
  private px = 400;
  private py = 360;
  private lives = 3;
  private shield = false;
  private weapon: 'standard' | 'spread' | 'laser' = 'standard';
  private weaponTimer = 0;
  private empCharge = 0; // 0..100
  private score = 0;
  private wave = 1;
  private kills = 0;
  private invulnTimer = 0;

  private fireCooldown = 0;
  private waveSpawnRemaining = 0;
  private spawnTimer = 0;
  private bossActive = false;

  private keys: Record<string, boolean> = {};
  private pointerActive = false;
  private targetX = 400;
  private targetY = 360;

  private stars: { x: number; y: number; s: number; spd: number }[] = [];
  private bullets: Bullet[] = [];
  private enemies: Enemy[] = [];
  private powerups: Powerup[] = [];
  private sparks: Spark[] = [];

  protected onInit(): void {
    this.stars = Array.from({ length: 65 }, () => ({
      x: Math.random() * this.width,
      y: Math.random() * this.height,
      s: 1 + Math.random() * 2,
      spd: 40 + Math.random() * 110,
    }));
    this.onReset();
  }

  protected onReset(): void {
    this.px = this.width / 2;
    this.py = this.height * 0.82;
    this.targetX = this.px;
    this.targetY = this.py;
    this.lives = 3;
    this.shield = false;
    this.weapon = 'standard';
    this.weaponTimer = 0;
    this.empCharge = 35;
    this.score = 0;
    this.wave = 1;
    this.kills = 0;
    this.invulnTimer = 0;
    this.fireCooldown = 0;
    this.bullets = [];
    this.enemies = [];
    this.powerups = [];
    this.sparks = [];
    this.keys = {};
    this.pointerActive = false;
    this.startWave(1);
    this.emitHud();
  }

  private startWave(w: number): void {
    this.wave = w;
    this.bossActive = w % 3 === 0;
    if (this.bossActive) {
      this.waveSpawnRemaining = 0;
      const bossHp = 32 + w * 10;
      this.enemies.push({
        x: this.width / 2,
        y: -50,
        vx: 95,
        vy: 60,
        hp: bossHp,
        maxHp: bossHp,
        kind: 'boss',
        shootTimer: 1.2,
        phase: 0,
        radius: 36,
      });
    } else {
      this.waveSpawnRemaining = 7 + w * 3;
      this.spawnTimer = 0.35;
    }
    this.emitHud();
  }

  private emitHud(): void {
    const wepLabel = this.weapon === 'spread' ? 'Spread' : this.weapon === 'laser' ? 'Laser' : 'Blaster';
    this.callbacks.onHudUpdate({
      score: this.score,
      lives: this.lives,
      maxLives: 3,
      secondaryLabel: 'Wave',
      secondaryValue: String(this.wave),
      extraText: `${wepLabel} · EMP ${Math.round(this.empCharge)}%`,
    });
  }

  private fireEmp(): void {
    if (this.empCharge < 100 || this.status !== 'playing') return;
    this.empCharge = 0;
    soundEngine.explosion();
    this.bullets = this.bullets.filter((b) => !b.enemy);
    for (const e of this.enemies) {
      e.hp -= 12;
      this.explode(e.x, e.y, '#8B5CF6', 10);
    }
    this.emitHud();
  }

  protected onKeyDown(e: KeyboardEvent): void {
    this.keys[e.key.toLowerCase()] = true;
    if (e.key === ' ') this.fireEmp();
  }

  protected onKeyUp(e: KeyboardEvent): void {
    this.keys[e.key.toLowerCase()] = false;
  }

  protected onPointerDown(x: number, y: number): void {
    if (this.status !== 'playing') return;
    this.pointerActive = true;
    this.targetX = x;
    this.targetY = y;
  }

  protected onPointerMove(x: number, y: number): void {
    if (!this.pointerActive || this.status !== 'playing') return;
    this.targetX = x;
    this.targetY = y;
  }

  protected onPointerUp(): void {
    this.pointerActive = false;
  }

  public handleVirtualInput(action: VirtualInputAction, pressed: boolean): void {
    if (action === 'left') this.keys['arrowleft'] = pressed;
    else if (action === 'right') this.keys['arrowright'] = pressed;
    else if (action === 'up') this.keys['arrowup'] = pressed;
    else if (action === 'down') this.keys['arrowdown'] = pressed;
    else if (action === 'action' && pressed) this.fireEmp();
  }

  private explode(x: number, y: number, color: string, count: number): void {
    const n = this.performanceMode ? Math.ceil(count * 0.45) : count;
    for (let i = 0; i < n; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 50 + Math.random() * 190;
      this.sparks.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0.4 + Math.random() * 0.25,
        color,
      });
    }
  }

  protected onIdleUpdate(dt: number): void {
    for (const s of this.stars) {
      s.y = (s.y + s.spd * dt) % this.height;
    }
  }

  protected onUpdate(dt: number): void {
    for (const s of this.stars) {
      s.y += s.spd * dt;
      if (s.y > this.height) {
        s.y = 0;
        s.x = Math.random() * this.width;
      }
    }

    // Player steering
    const spd = 340;
    let dx = 0;
    let dy = 0;
    if (this.keys['arrowleft'] || this.keys['a']) dx -= 1;
    if (this.keys['arrowright'] || this.keys['d']) dx += 1;
    if (this.keys['arrowup'] || this.keys['w']) dy -= 1;
    if (this.keys['arrowdown'] || this.keys['s']) dy += 1;

    if (dx !== 0 || dy !== 0) {
      const len = Math.hypot(dx, dy);
      this.px += (dx / len) * spd * dt;
      this.py += (dy / len) * spd * dt;
    } else if (this.pointerActive) {
      this.px += (this.targetX - this.px) * Math.min(1, dt * 14);
      this.py += (this.targetY - this.py) * Math.min(1, dt * 14);
    }

    this.px = Math.max(20, Math.min(this.width - 20, this.px));
    this.py = Math.max(30, Math.min(this.height - 24, this.py));

    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.weaponTimer > 0) {
      this.weaponTimer -= dt;
      if (this.weaponTimer <= 0) this.weapon = 'standard';
    }

    // Auto-fire
    this.fireCooldown -= dt;
    if (this.fireCooldown <= 0) {
      if (this.weapon === 'spread') {
        this.fireCooldown = 0.16;
        [-0.26, 0, 0.26].forEach((ang) => {
          this.bullets.push({
            x: this.px,
            y: this.py - 16,
            vx: Math.sin(ang) * 520,
            vy: -Math.cos(ang) * 520,
            damage: 1.2,
            color: '#22D3EE',
            radius: 4,
          });
        });
      } else if (this.weapon === 'laser') {
        this.fireCooldown = 0.11;
        this.bullets.push({
          x: this.px,
          y: this.py - 18,
          vx: 0,
          vy: -760,
          damage: 2.3,
          color: '#F59E0B',
          radius: 5,
        });
      } else {
        this.fireCooldown = 0.17;
        this.bullets.push({
          x: this.px - 8,
          y: this.py - 12,
          vx: 0,
          vy: -560,
          damage: 1,
          color: '#A78BFA',
          radius: 3.5,
        });
        this.bullets.push({
          x: this.px + 8,
          y: this.py - 12,
          vx: 0,
          vy: -560,
          damage: 1,
          color: '#A78BFA',
          radius: 3.5,
        });
      }
      soundEngine.laser();
    }

    // Spawn enemies
    if (this.waveSpawnRemaining > 0) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this.waveSpawnRemaining--;
        this.spawnTimer = Math.max(0.32, 0.88 - this.wave * 0.05);
        const r = Math.random();
        const kind: Enemy['kind'] = r < 0.5 ? 'scout' : r < 0.82 ? 'striker' : 'heavy';
        const hp = kind === 'heavy' ? 5 + this.wave : kind === 'striker' ? 2 + Math.floor(this.wave / 2) : 1 + Math.floor(this.wave / 3);
        this.enemies.push({
          x: 36 + Math.random() * (this.width - 72),
          y: -26,
          vx: (Math.random() - 0.5) * 90,
          vy: kind === 'heavy' ? 58 : kind === 'striker' ? 115 : 140,
          hp,
          maxHp: hp,
          kind,
          shootTimer: 0.9 + Math.random() * 1.1,
          phase: Math.random() * Math.PI * 2,
          radius: kind === 'heavy' ? 20 : 14,
        });
      }
    }

    // Update enemies
    for (const e of this.enemies) {
      e.phase += dt * 3;
      if (e.kind === 'boss') {
        if (e.y < 85) e.y += e.vy * dt;
        else {
          e.x += e.vx * dt;
          if (e.x < 60 || e.x > this.width - 60) e.vx *= -1;
        }
        e.shootTimer -= dt;
        if (e.shootTimer <= 0) {
          e.shootTimer = 0.85;
          for (let a = -2; a <= 2; a++) {
            const ang = a * 0.25;
            this.bullets.push({
              x: e.x,
              y: e.y + 24,
              vx: Math.sin(ang) * 230,
              vy: Math.cos(ang) * 230,
              damage: 1,
              enemy: true,
              color: '#F43F5E',
              radius: 5,
            });
          }
        }
      } else {
        if (e.kind === 'striker') e.x += Math.sin(e.phase) * 140 * dt;
        else e.x += e.vx * dt;
        e.y += e.vy * dt;
        if (e.x < 24 || e.x > this.width - 24) e.vx *= -1;

        e.shootTimer -= dt;
        if (e.shootTimer <= 0 && e.y > 20 && e.y < this.height * 0.7) {
          e.shootTimer = e.kind === 'heavy' ? 1.3 : 2.1;
          const ang = Math.atan2(this.py - e.y, this.px - e.x);
          this.bullets.push({
            x: e.x,
            y: e.y + 12,
            vx: Math.cos(ang) * 220,
            vy: Math.sin(ang) * 220,
            damage: 1,
            enemy: true,
            color: '#FB7185',
            radius: 4,
          });
        }
      }

      // Ram collision with player
      if (this.invulnTimer <= 0 && Math.hypot(e.x - this.px, e.y - this.py) < e.radius + 13) {
        this.damagePlayer();
        if (e.kind !== 'boss') e.hp = 0;
      }
    }

    // Update bullets
    for (const b of this.bullets) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;

      if (b.enemy) {
        if (this.invulnTimer <= 0 && Math.hypot(b.x - this.px, b.y - this.py) < b.radius + 12) {
          b.y = -999;
          this.damagePlayer();
        }
      } else {
        for (const e of this.enemies) {
          if (e.hp > 0 && Math.hypot(b.x - e.x, b.y - e.y) < e.radius + b.radius) {
            e.hp -= b.damage;
            b.y = -999;
            this.explode(b.x, b.y, b.color, 4);
            break;
          }
        }
      }
    }

    // Check enemy deaths & drops
    const survivors: Enemy[] = [];
    for (const e of this.enemies) {
      if (e.hp <= 0) {
        this.kills++;
        const pts = e.kind === 'boss' ? 450 : e.kind === 'heavy' ? 90 : e.kind === 'striker' ? 50 : 30;
        this.score += pts;
        this.empCharge = Math.min(100, this.empCharge + (e.kind === 'boss' ? 40 : 7));
        soundEngine.explosion();
        this.explode(e.x, e.y, e.kind === 'boss' ? '#F59E0B' : '#F43F5E', e.kind === 'boss' ? 30 : 12);
        if (Math.random() < (e.kind === 'boss' ? 1 : 0.16)) {
          const kinds: Powerup['kind'][] = ['spread', 'laser', 'shield'];
          this.powerups.push({ x: e.x, y: e.y, kind: kinds[Math.floor(Math.random() * 3)] });
        }
      } else if (e.y < this.height + 40) {
        survivors.push(e);
      }
    }
    this.enemies = survivors;
    this.bullets = this.bullets.filter((b) => b.y > -40 && b.y < this.height + 40 && b.x > -40 && b.x < this.width + 40);

    // Powerups
    for (const p of this.powerups) {
      p.y += 105 * dt;
      if (Math.hypot(p.x - this.px, p.y - this.py) < 26) {
        p.y = this.height + 100;
        soundEngine.powerup();
        if (p.kind === 'shield') this.shield = true;
        else {
          this.weapon = p.kind;
          this.weaponTimer = 10;
        }
      }
    }
    this.powerups = this.powerups.filter((p) => p.y < this.height + 24);

    // Wave progression
    if (this.waveSpawnRemaining <= 0 && this.enemies.length === 0) {
      this.score += 120;
      soundEngine.levelUp();
      this.startWave(this.wave + 1);
    }

    // Sparks
    for (const s of this.sparks) {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.life -= dt;
    }
    this.sparks = this.sparks.filter((s) => s.life > 0);

    this.emitHud();
  }

  private damagePlayer(): void {
    if (this.shield) {
      this.shield = false;
      this.invulnTimer = 1.2;
      soundEngine.brickHit(4);
      this.explode(this.px, this.py, '#10B981', 14);
      return;
    }
    this.lives--;
    this.invulnTimer = 1.5;
    soundEngine.crash();
    this.explode(this.px, this.py, '#F43F5E', 18);
    if (this.lives <= 0) {
      this.triggerGameOver({
        score: this.score,
        reason: 'Starfighter hull destroyed',
        stats: [
          { label: 'Wave Reached', value: String(this.wave) },
          { label: 'Hostiles Destroyed', value: String(this.kills) },
        ],
      });
    }
  }

  protected onRender(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    ctx.fillStyle = '#060913';
    ctx.fillRect(0, 0, w, h);

    // Starfield
    ctx.fillStyle = 'rgba(226, 232, 240, 0.55)';
    for (const s of this.stars) {
      ctx.fillRect(s.x, s.y, s.s, s.s);
    }

    // Powerups
    for (const p of this.powerups) {
      const col = p.kind === 'spread' ? '#06B6D4' : p.kind === 'laser' ? '#F59E0B' : '#10B981';
      ctx.save();
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 11, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#070A12';
      ctx.font = '700 11px Outfit, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(p.kind === 'spread' ? 'S' : p.kind === 'laser' ? 'L' : 'H', p.x, p.y);
      ctx.restore();
    }

    // Bullets
    for (const b of this.bullets) {
      ctx.fillStyle = b.color;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.radius, 0, Math.PI * 2);
      ctx.fill();
    }

    // Enemies
    for (const e of this.enemies) {
      ctx.save();
      ctx.translate(e.x, e.y);
      if (e.kind === 'boss') {
        ctx.fillStyle = '#4C1D95';
        ctx.strokeStyle = '#F43F5E';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(0, 32);
        ctx.lineTo(44, -8);
        ctx.lineTo(28, -30);
        ctx.lineTo(-28, -30);
        ctx.lineTo(-44, -8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();

        // Boss health bar
        ctx.fillStyle = '#1E293B';
        ctx.fillRect(-46, -44, 92, 6);
        ctx.fillStyle = '#F43F5E';
        ctx.fillRect(-46, -44, 92 * Math.max(0, e.hp / e.maxHp), 6);
      } else {
        ctx.fillStyle = e.kind === 'heavy' ? '#BE123C' : e.kind === 'striker' ? '#9333EA' : '#0284C7';
        ctx.beginPath();
        ctx.moveTo(0, e.radius);
        ctx.lineTo(e.radius, -e.radius * 0.7);
        ctx.lineTo(-e.radius, -e.radius * 0.7);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
    }

    // Player Starfighter
    if (this.invulnTimer <= 0 || Math.floor(this.invulnTimer * 14) % 2 === 0) {
      ctx.save();
      ctx.translate(this.px, this.py);
      if (this.shield) {
        ctx.strokeStyle = '#10B981';
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(0, 0, 22, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = '#22D3EE';
      ctx.beginPath();
      ctx.moveTo(0, -18);
      ctx.lineTo(15, 14);
      ctx.lineTo(0, 8);
      ctx.lineTo(-15, 14);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(-2, -6, 4, 9);
      ctx.restore();
    }

    // Sparks
    for (const s of this.sparks) {
      ctx.globalAlpha = Math.max(0, s.life * 2.5);
      ctx.fillStyle = s.color;
      ctx.fillRect(s.x - 2, s.y - 2, 4, 4);
    }
    ctx.globalAlpha = 1;
  }
}
