import { soundEngine } from '../engine/audio';
import { BaseCanvasGame } from './BaseCanvasGame';

interface TargetOrb {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  color: string;
  kind: 'orb' | 'gold' | 'bomb';
  sliced: boolean;
  rot: number;
  vrot: number;
}

interface SlashHalf {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  color: string;
  angle: number;
  side: -1 | 1;
  life: number;
}

interface TrailPt {
  x: number;
  y: number;
  age: number;
}

const ORB_COLORS = ['#22d3ee', '#f472b6', '#34d399', '#a78bfa', '#fb923c'];

export class FruitSlicerGame extends BaseCanvasGame {
  private orbs: TargetOrb[] = [];
  private halves: SlashHalf[] = [];
  private trail: TrailPt[] = [];
  private slicing = false;
  private lastX = 0;
  private lastY = 0;

  private lives = 3;
  private score = 0;
  private slicedCount = 0;
  private spawnTimer = 0.6;
  private slowMoTimer = 0;
  private comboWindow = 0;
  private comboHits = 0;
  private bannerText = '';
  private bannerTimer = 0;
  private startTime = 0;

  protected onInit(): void {
    this.onReset();
  }

  protected onReset(): void {
    this.orbs = [];
    this.halves = [];
    this.trail = [];
    this.slicing = false;
    this.lives = 3;
    this.score = 0;
    this.slicedCount = 0;
    this.spawnTimer = 0.5;
    this.slowMoTimer = 0;
    this.comboWindow = 0;
    this.comboHits = 0;
    this.bannerText = '';
    this.bannerTimer = 0;
    this.startTime = performance.now();
    this.syncHud();
  }

  private syncHud(): void {
    this.callbacks.onHudUpdate({
      score: this.score,
      lives: this.lives,
      maxLives: 3,
      secondaryLabel: 'Sliced',
      secondaryValue: String(this.slicedCount),
      extraText: this.slowMoTimer > 0 ? 'SLOW-MO MATRIX' : 'Plasma Blade Active',
    });
  }

  private spawnWave(): void {
    const count = 1 + Math.floor(Math.random() * 3) + (this.score > 1200 ? 1 : 0);
    for (let i = 0; i < count; i++) {
      const r = Math.random();
      let kind: 'orb' | 'gold' | 'bomb' = 'orb';
      if (r < 0.16 && this.slicedCount > 2) kind = 'bomb';
      else if (r < 0.25) kind = 'gold';

      const x = this.width * (0.16 + Math.random() * 0.68);
      const y = this.height + 28;
      const targetX = this.width * (0.25 + Math.random() * 0.5);
      const vx = (targetX - x) * (0.55 + Math.random() * 0.35);
      const peakH = this.height * (0.64 + Math.random() * 0.26);
      const grav = 620;
      const vy = -Math.sqrt(2 * grav * peakH);

      this.orbs.push({
        x,
        y,
        vx,
        vy,
        r: kind === 'gold' ? 21 : kind === 'bomb' ? 24 : 25 + Math.random() * 6,
        color:
          kind === 'bomb'
            ? '#f43f5e'
            : kind === 'gold'
            ? '#fbbf24'
            : ORB_COLORS[Math.floor(Math.random() * ORB_COLORS.length)],
        kind,
        sliced: false,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 4,
      });
    }
  }

  private distToSegment(px: number, py: number, x1: number, y1: number, x2: number, y2: number): number {
    const dx = x2 - x1;
    const dy = y2 - y1;
    const lenSq = dx * dx + dy * dy;
    if (lenSq === 0) return Math.hypot(px - x1, py - y1);
    const t = Math.max(0, Math.min(1, ((px - x1) * dx + (py - y1) * dy) / lenSq));
    return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
  }

  private checkSliceSegment(x1: number, y1: number, x2: number, y2: number): void {
    const angle = Math.atan2(y2 - y1, x2 - x1);
    for (const o of this.orbs) {
      if (o.sliced) continue;
      if (this.distToSegment(o.x, o.y, x1, y1, x2, y2) <= o.r + 6) {
        o.sliced = true;
        if (o.kind === 'bomb') {
          soundEngine.explosion();
          this.triggerGameOver({
            score: this.score,
            isWin: false,
            reason: `Sliced a crimson bomb! Total orbs sliced: ${this.slicedCount}.`,
            stats: [{ label: 'Orbs Sliced', value: String(this.slicedCount) }],
          });
          return;
        }

        this.slicedCount++;
        this.comboHits++;
        this.comboWindow = 0.24;

        if (o.kind === 'gold') {
          this.score += 200;
          this.slowMoTimer = 3.5;
          this.bannerText = 'SLOW-MO MATRIX! +200';
          this.bannerTimer = 1.4;
          soundEngine.powerup();
        } else {
          this.score += 45;
          soundEngine.laser();
        }

        if (this.comboHits >= 3) {
          const bonus = this.comboHits * 40;
          this.score += bonus;
          this.bannerText = `${this.comboHits}x BLADE COMBO! +${bonus}`;
          this.bannerTimer = 1.1;
          soundEngine.coin(this.comboHits);
        }

        // Spawn split halves
        for (const side of [-1, 1] as const) {
          this.halves.push({
            x: o.x,
            y: o.y,
            vx: o.vx + Math.cos(angle + side * 1.4) * 120,
            vy: o.vy - 60,
            r: o.r,
            color: o.color,
            angle,
            side,
            life: 1,
          });
        }
        this.syncHud();
      }
    }
  }

  protected onPointerDown(x: number, y: number): void {
    if (this.status !== 'playing') return;
    this.slicing = true;
    this.lastX = x;
    this.lastY = y;
    this.trail.push({ x, y, age: 0 });
  }

  protected onPointerMove(x: number, y: number): void {
    if (!this.slicing || this.status !== 'playing') return;
    const dist = Math.hypot(x - this.lastX, y - this.lastY);
    if (dist > 3) {
      this.checkSliceSegment(this.lastX, this.lastY, x, y);
      this.trail.push({ x, y, age: 0 });
      this.lastX = x;
      this.lastY = y;
    }
  }

  protected onPointerUp(): void {
    this.slicing = false;
  }

  protected onUpdate(dt: number): void {
    const simDt = this.slowMoTimer > 0 ? dt * 0.5 : dt;
    if (this.slowMoTimer > 0) this.slowMoTimer = Math.max(0, this.slowMoTimer - dt);
    if (this.bannerTimer > 0) this.bannerTimer = Math.max(0, this.bannerTimer - dt);

    if (this.comboWindow > 0) {
      this.comboWindow = Math.max(0, this.comboWindow - dt);
      if (this.comboWindow === 0) this.comboHits = 0;
    }

    this.spawnTimer -= simDt;
    if (this.spawnTimer <= 0) {
      this.spawnWave();
      this.spawnTimer = Math.max(0.75, 1.55 - this.slicedCount * 0.012);
    }

    for (let i = this.orbs.length - 1; i >= 0; i--) {
      const o = this.orbs[i];
      o.vy += 620 * simDt;
      o.x += o.vx * simDt;
      o.y += o.vy * simDt;
      o.rot += o.vrot * simDt;

      if (o.sliced) {
        this.orbs.splice(i, 1);
      } else if (o.y > this.height + 60 && o.vy > 0) {
        if (o.kind === 'orb') {
          this.lives--;
          soundEngine.wrong();
          this.syncHud();
          if (this.lives <= 0) {
            this.triggerGameOver({
              score: this.score,
              isWin: this.slicedCount >= 30,
              reason: `Missed 3 neon orbs. Total sliced: ${this.slicedCount}.`,
              stats: [{ label: 'Orbs Sliced', value: String(this.slicedCount) }],
            });
            return;
          }
        }
        this.orbs.splice(i, 1);
      }
    }

    for (let i = this.halves.length - 1; i >= 0; i--) {
      const h = this.halves[i];
      h.vy += 680 * dt;
      h.x += h.vx * dt;
      h.y += h.vy * dt;
      h.life -= dt * 1.4;
      if (h.life <= 0) this.halves.splice(i, 1);
    }

    for (let i = this.trail.length - 1; i >= 0; i--) {
      this.trail[i].age += dt;
      if (this.trail[i].age > 0.16) this.trail.splice(i, 1);
    }
  }

  protected onRender(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, this.slowMoTimer > 0 ? '#111033' : '#060a16');
    bg.addColorStop(1, '#0e172c');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle grid
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.06)';
    ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }

    // Sliced halves
    for (const half of this.halves) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, half.life);
      ctx.translate(half.x, half.y);
      ctx.rotate(half.angle);
      ctx.fillStyle = half.color;
      ctx.beginPath();
      ctx.arc(0, 0, half.r, half.side > 0 ? 0 : Math.PI, half.side > 0 ? Math.PI : Math.PI * 2);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // Active orbs
    for (const o of this.orbs) {
      ctx.save();
      ctx.translate(o.x, o.y);
      ctx.rotate(o.rot);
      ctx.shadowColor = o.color;
      ctx.shadowBlur = o.kind === 'gold' ? 24 : 16;

      if (o.kind === 'bomb') {
        ctx.fillStyle = '#1e1b2e';
        ctx.strokeStyle = '#f43f5e';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, o.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#f43f5e';
        ctx.font = '800 18px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('✕', 0, 1);
      } else {
        ctx.fillStyle = o.color;
        ctx.beginPath();
        ctx.arc(0, 0, o.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,0.45)';
        ctx.beginPath();
        ctx.arc(-o.r * 0.28, -o.r * 0.28, o.r * 0.28, 0, Math.PI * 2);
        ctx.fill();
        if (o.kind === 'gold') {
          ctx.fillStyle = '#070b17';
          ctx.font = '800 16px sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('★', 0, 1);
        }
      }
      ctx.restore();
    }

    // Plasma blade trail
    if (this.trail.length > 1) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let i = 1; i < this.trail.length; i++) {
        const p0 = this.trail[i - 1];
        const p1 = this.trail[i];
        const alpha = Math.max(0, 1 - p1.age / 0.16);
        ctx.strokeStyle = `rgba(103, 232, 249, ${alpha})`;
        ctx.lineWidth = Math.max(1.5, alpha * 9);
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(p1.x, p1.y);
        ctx.stroke();
      }
      ctx.restore();
    }

    if (this.bannerTimer > 0 && this.bannerText) {
      ctx.fillStyle = '#fde047';
      ctx.font = '800 16px "Outfit", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(this.bannerText, w / 2, 34);
    }
  }
}
