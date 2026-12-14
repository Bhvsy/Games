import { soundEngine } from '../engine/audio';
import { VirtualInputAction } from '../types/arcade';
import { BaseCanvasGame } from './BaseCanvasGame';

interface Obstacle {
  lane: number; // -1, 0, 1
  z: number; // 1.0 (horizon) down to 0.0 (player)
  kind: 'barrier' | 'laser' | 'train' | 'ramp';
  hit?: boolean;
}

interface Coin {
  lane: number;
  z: number;
  kind: 'coin' | 'magnet';
  collected?: boolean;
  offsetX?: number;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
  size: number;
}

export class NeonMetroDashGame extends BaseCanvasGame {
  private lane = 0; // -1, 0, 1
  private visualLane = 0;
  private jumpY = 0;
  private jumpVel = 0;
  private slideTimer = 0;

  private speed = 0.62; // z units per second
  private distance = 0;
  private coinsCollected = 0;
  private score = 0;
  private magnetTimer = 0;
  private boostTimer = 0;
  private shakeTimer = 0;

  private spawnTimer = 0;
  private coinTimer = 0;
  private railOffset = 0;

  private obstacles: Obstacle[] = [];
  private coins: Coin[] = [];
  private sparks: Spark[] = [];

  protected onInit(): void {
    this.onReset();
  }

  protected onReset(): void {
    this.lane = 0;
    this.visualLane = 0;
    this.jumpY = 0;
    this.jumpVel = 0;
    this.slideTimer = 0;
    this.speed = 0.62;
    this.distance = 0;
    this.coinsCollected = 0;
    this.score = 0;
    this.magnetTimer = 0;
    this.boostTimer = 0;
    this.shakeTimer = 0;
    this.spawnTimer = 0.7;
    this.coinTimer = 0.25;
    this.railOffset = 0;
    this.obstacles = [];
    this.coins = [];
    this.sparks = [];
    this.emitHud();
  }

  private emitHud(): void {
    const buffs: string[] = [];
    if (this.magnetTimer > 0) buffs.push(`Magnet ${this.magnetTimer.toFixed(1)}s`);
    if (this.boostTimer > 0) buffs.push(`2x Turbo ${this.boostTimer.toFixed(1)}s`);
    this.callbacks.onHudUpdate({
      score: Math.floor(this.score),
      secondaryLabel: 'Coins',
      secondaryValue: String(this.coinsCollected),
      extraText: buffs.length ? buffs.join(' · ') : `${Math.round(this.speed * 110)} km/h`,
    });
  }

  private moveLane(dir: -1 | 1): void {
    const next = Math.max(-1, Math.min(1, this.lane + dir));
    if (next !== this.lane) {
      this.lane = next;
      soundEngine.laneSwitch();
    }
  }

  private triggerJump(): void {
    if (this.jumpY <= 0.02) {
      this.jumpVel = 3.2;
      this.slideTimer = 0;
      soundEngine.jump();
    }
  }

  private triggerSlide(): void {
    if (this.jumpY > 0.05) {
      // Fast-fall slam
      this.jumpVel = -4.2;
    }
    this.slideTimer = 0.68;
    soundEngine.slide();
  }

  protected onKeyDown(e: KeyboardEvent): void {
    if (this.status !== 'playing') return;
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') this.moveLane(-1);
    else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') this.moveLane(1);
    else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W' || e.key === ' ') this.triggerJump();
    else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') this.triggerSlide();
  }

  protected onSwipe(dir: 'up' | 'down' | 'left' | 'right'): void {
    if (this.status !== 'playing') return;
    if (dir === 'left') this.moveLane(-1);
    else if (dir === 'right') this.moveLane(1);
    else if (dir === 'up') this.triggerJump();
    else if (dir === 'down') this.triggerSlide();
  }

  public handleVirtualInput(action: VirtualInputAction, pressed: boolean): void {
    if (!pressed || this.status !== 'playing') return;
    if (action === 'left') this.moveLane(-1);
    else if (action === 'right') this.moveLane(1);
    else if (action === 'up' || action === 'action') this.triggerJump();
    else if (action === 'down') this.triggerSlide();
  }

  private spawnSparks(x: number, y: number, color: string, count: number): void {
    const n = this.performanceMode ? Math.ceil(count * 0.45) : count;
    for (let i = 0; i < n; i++) {
      const angle = Math.random() * Math.PI * 2;
      const spd = 60 + Math.random() * 190;
      this.sparks.push({
        x,
        y,
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd - 40,
        life: 0.35 + Math.random() * 0.35,
        color,
        size: 2 + Math.random() * 3.5,
      });
    }
  }

  protected onIdleUpdate(dt: number): void {
    this.railOffset = (this.railOffset + dt * 0.5) % 1;
  }

  protected onUpdate(dt: number): void {
    const activeSpeed = this.speed * (this.boostTimer > 0 ? 1.42 : 1);
    this.speed = Math.min(1.45, this.speed + dt * 0.014);
    this.distance += activeSpeed * dt * 100;
    this.score += activeSpeed * dt * (this.boostTimer > 0 ? 130 : 75);
    this.railOffset = (this.railOffset + activeSpeed * dt * 2.2) % 1;

    // Smooth lane lerp
    this.visualLane += (this.lane - this.visualLane) * Math.min(1, dt * 15);

    // Jump physics
    if (this.jumpY > 0 || this.jumpVel !== 0) {
      this.jumpY += this.jumpVel * dt;
      this.jumpVel -= 9.8 * dt;
      if (this.jumpY <= 0) {
        this.jumpY = 0;
        this.jumpVel = 0;
      }
    }

    if (this.slideTimer > 0) this.slideTimer = Math.max(0, this.slideTimer - dt);
    if (this.magnetTimer > 0) this.magnetTimer = Math.max(0, this.magnetTimer - dt);
    if (this.boostTimer > 0) this.boostTimer = Math.max(0, this.boostTimer - dt);
    if (this.shakeTimer > 0) this.shakeTimer = Math.max(0, this.shakeTimer - dt);

    // Spawn obstacle patterns (always guarantee at least 1 passable lane)
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      const interval = Math.max(0.46, 1.05 - (this.speed - 0.62) * 0.58);
      this.spawnTimer = interval;

      const lanes = [-1, 0, 1];
      const safeLane = lanes[Math.floor(Math.random() * 3)];
      const count = Math.random() < 0.45 ? 2 : 1;

      const blocked = lanes.filter((l) => l !== safeLane).sort(() => Math.random() - 0.5).slice(0, count);
      for (const bLane of blocked) {
        const r = Math.random();
        let kind: Obstacle['kind'] = 'barrier';
        if (r < 0.34) kind = 'train';
        else if (r < 0.66) kind = 'barrier';
        else kind = 'laser';
        this.obstacles.push({ lane: bLane, z: 1.0, kind });
      }

      // Occasionally place a speed ramp in the safe lane
      if (Math.random() < 0.16) {
        this.obstacles.push({ lane: safeLane, z: 1.0, kind: 'ramp' });
      }
    }

    // Spawn coin streams and rare magnets
    this.coinTimer -= dt;
    if (this.coinTimer <= 0) {
      this.coinTimer = 0.52;
      const lane = [-1, 0, 1][Math.floor(Math.random() * 3)];
      const isMagnet = Math.random() < 0.085 && this.magnetTimer <= 0;
      if (isMagnet) {
        this.coins.push({ lane, z: 1.0, kind: 'magnet' });
      } else {
        for (let i = 0; i < 3; i++) {
          this.coins.push({ lane, z: 1.0 + i * 0.09, kind: 'coin' });
        }
      }
    }

    // Player screen coordinates for sparks
    const pProj = this.project(this.visualLane, 0.08);

    // Update obstacles
    for (const obs of this.obstacles) {
      obs.z -= activeSpeed * dt;
      if (!obs.hit && obs.z <= 0.13 && obs.z >= 0.03) {
        const laneMatch = Math.abs(obs.lane - this.visualLane) < 0.42;
        if (laneMatch) {
          if (obs.kind === 'ramp') {
            obs.hit = true;
            this.boostTimer = 4.5;
            this.jumpVel = 2.6;
            this.score += 65;
            soundEngine.powerup();
            this.spawnSparks(pProj.x, pProj.y, '#10B981', 18);
          } else if (obs.kind === 'barrier') {
            if (this.jumpY < 0.28) {
              this.handleCrash(pProj.x, pProj.y, 'Clipped a neon barrier');
              return;
            }
          } else if (obs.kind === 'laser') {
            if (this.slideTimer <= 0) {
              this.handleCrash(pProj.x, pProj.y, 'Hit an overhead laser gate');
              return;
            }
          } else if (obs.kind === 'train') {
            this.handleCrash(pProj.x, pProj.y, 'Collided with a cyber-metro train');
            return;
          }
        }
      }
    }
    this.obstacles = this.obstacles.filter((o) => o.z > -0.1);

    // Update coins
    for (const c of this.coins) {
      c.z -= activeSpeed * dt;
      if (!c.collected && this.magnetTimer > 0 && c.kind === 'coin' && c.z < 0.45 && c.z > 0.02) {
        c.lane += (this.visualLane - c.lane) * Math.min(1, dt * 11);
      }
      if (!c.collected && c.z <= 0.13 && c.z >= 0.03 && Math.abs(c.lane - this.visualLane) < 0.48) {
        c.collected = true;
        if (c.kind === 'magnet') {
          this.magnetTimer = 7.5;
          soundEngine.powerup();
          this.spawnSparks(pProj.x, pProj.y - 20, '#A855F7', 16);
        } else {
          this.coinsCollected++;
          this.score += this.boostTimer > 0 ? 30 : 15;
          soundEngine.coin(Math.min(10, 1 + (this.coinsCollected % 8)));
          this.spawnSparks(pProj.x, pProj.y - 16, '#FACC15', 7);
        }
      }
    }
    this.coins = this.coins.filter((c) => !c.collected && c.z > -0.05);

    // Update sparks
    for (const s of this.sparks) {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vy += 320 * dt;
      s.life -= dt;
    }
    this.sparks = this.sparks.filter((s) => s.life > 0);

    this.emitHud();
  }

  private handleCrash(x: number, y: number, reason: string): void {
    this.shakeTimer = 0.35;
    soundEngine.crash();
    this.spawnSparks(x, y, '#F43F5E', 28);
    this.triggerGameOver({
      score: Math.floor(this.score),
      reason,
      stats: [
        { label: 'Distance', value: `${Math.floor(this.distance)} m` },
        { label: 'Coins', value: String(this.coinsCollected) },
        { label: 'Top Speed', value: `${Math.round(this.speed * 110)} km/h` },
      ],
    });
  }

  private project(lane: number, z: number): { x: number; y: number; scale: number } {
    const horizonY = this.height * 0.29;
    const groundY = this.height * 0.92;
    const clampedZ = Math.max(0.01, Math.min(1.25, z));
    // Perspective depth curve: t=0 at horizon, t=1 at bottom
    const t = Math.pow(1 - Math.min(1, clampedZ), 1.75);
    const y = horizonY + (groundY - horizonY) * t;
    const roadHalfWidth = Math.min(this.width * 0.43, 330) * (0.12 + 0.88 * t);
    const x = this.width / 2 + lane * (roadHalfWidth * 0.64);
    const scale = 0.16 + 0.84 * t;
    return { x, y, scale };
  }

  protected onRender(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    ctx.save();
    if (this.shakeTimer > 0) {
      const mag = this.shakeTimer * 18;
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }

    // Nightsky gradient backdrop
    const sky = ctx.createLinearGradient(0, 0, 0, h);
    sky.addColorStop(0, '#050814');
    sky.addColorStop(0.32, '#0B1228');
    sky.addColorStop(1, '#070A12');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    const horizonY = h * 0.29;

    // Horizon glow & minimalist metro skyline
    const glow = ctx.createRadialGradient(w / 2, horizonY, 10, w / 2, horizonY, w * 0.5);
    glow.addColorStop(0, this.boostTimer > 0 ? 'rgba(16,185,129,0.28)' : 'rgba(6,182,212,0.22)');
    glow.addColorStop(1, 'rgba(7,10,18,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, w, horizonY + 80);

    // Subtle skyline silhouettes
    ctx.fillStyle = '#0D152B';
    const bCount = 14;
    for (let i = 0; i < bCount; i++) {
      const bx = (i / bCount) * w;
      const bw = w / bCount + 2;
      const bh = 18 + ((i * 37) % 44);
      ctx.fillRect(bx, horizonY - bh, bw - 3, bh);
    }

    // Track bed polygon
    const topLeft = this.project(-1.55, 1.0);
    const topRight = this.project(1.55, 1.0);
    const botLeft = this.project(-1.55, 0.0);
    const botRight = this.project(1.55, 0.0);

    ctx.beginPath();
    ctx.moveTo(topLeft.x, topLeft.y);
    ctx.lineTo(topRight.x, topRight.y);
    ctx.lineTo(botRight.x, botRight.y);
    ctx.lineTo(botLeft.x, botLeft.y);
    ctx.closePath();
    ctx.fillStyle = '#0B1020';
    ctx.fill();

    // Horizontal sleeper ties scrolling toward camera
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.16)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 12; i++) {
      const z = ((i / 12) + (1 - this.railOffset) / 12) % 1;
      const pL = this.project(-1.5, z);
      const pR = this.project(1.5, z);
      ctx.beginPath();
      ctx.moveTo(pL.x, pL.y);
      ctx.lineTo(pR.x, pR.y);
      ctx.stroke();
    }

    // Lane dividers & neon outer rails
    const railPos = [-1.5, -0.5, 0.5, 1.5];
    railPos.forEach((rp, idx) => {
      const a = this.project(rp, 1.0);
      const b = this.project(rp, 0.0);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.strokeStyle = idx === 0 || idx === 3 ? '#06B6D4' : 'rgba(148, 163, 184, 0.25)';
      ctx.lineWidth = idx === 0 || idx === 3 ? 2.5 : 1.5;
      ctx.stroke();
    });

    // Sort drawable items back-to-front by z
    const drawList: { z: number; draw: () => void }[] = [];

    for (const c of this.coins) {
      if (c.z > 1.02) continue;
      drawList.push({
        z: c.z,
        draw: () => {
          const p = this.project(c.lane, c.z);
          const r = Math.max(4, 15 * p.scale);
          const bob = Math.sin(performance.now() * 0.008 + c.z * 10) * 4 * p.scale;
          ctx.save();
          if (c.kind === 'magnet') {
            ctx.fillStyle = '#A855F7';
            ctx.shadowColor = '#A855F7';
            ctx.shadowBlur = this.performanceMode ? 0 : 14;
            ctx.beginPath();
            ctx.arc(p.x, p.y - r * 1.5 + bob, r * 1.15, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = '#FFF';
            ctx.font = `700 ${Math.max(8, Math.round(r * 1.1))}px Outfit, sans-serif`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText('M', p.x, p.y - r * 1.5 + bob);
          } else {
            ctx.fillStyle = '#FACC15';
            ctx.shadowColor = '#FACC15';
            ctx.shadowBlur = this.performanceMode ? 0 : 10;
            ctx.beginPath();
            ctx.arc(p.x, p.y - r * 1.3 + bob, r * 0.85, 0, Math.PI * 2);
            ctx.fill();
            ctx.strokeStyle = '#FEF08A';
            ctx.lineWidth = 2 * p.scale;
            ctx.stroke();
          }
          ctx.restore();
        },
      });
    }

    for (const o of this.obstacles) {
      if (o.z > 1.02) continue;
      drawList.push({
        z: o.z,
        draw: () => {
          const p = this.project(o.lane, o.z);
          const bw = 96 * p.scale;
          ctx.save();
          if (o.kind === 'barrier') {
            const bh = 38 * p.scale;
            ctx.fillStyle = '#0891B2';
            ctx.strokeStyle = '#22D3EE';
            ctx.lineWidth = 2 * p.scale;
            ctx.fillRect(p.x - bw / 2, p.y - bh, bw, bh);
            ctx.strokeRect(p.x - bw / 2, p.y - bh, bw, bh);
            // Hazard stripes
            ctx.fillStyle = '#070A12';
            ctx.fillRect(p.x - bw * 0.36, p.y - bh * 0.62, bw * 0.72, bh * 0.24);
          } else if (o.kind === 'laser') {
            const pillarH = 92 * p.scale;
            const beamY = p.y - pillarH * 0.72;
            ctx.fillStyle = '#334155';
            ctx.fillRect(p.x - bw / 2, p.y - pillarH, 8 * p.scale, pillarH);
            ctx.fillRect(p.x + bw / 2 - 8 * p.scale, p.y - pillarH, 8 * p.scale, pillarH);
            ctx.fillStyle = '#F43F5E';
            ctx.shadowColor = '#F43F5E';
            ctx.shadowBlur = this.performanceMode ? 0 : 16;
            ctx.fillRect(p.x - bw / 2, beamY, bw, 14 * p.scale);
          } else if (o.kind === 'train') {
            const th = 104 * p.scale;
            ctx.fillStyle = '#1E1B4B';
            ctx.strokeStyle = '#8B5CF6';
            ctx.lineWidth = 2.5 * p.scale;
            ctx.fillRect(p.x - bw * 0.56, p.y - th, bw * 1.12, th);
            ctx.strokeRect(p.x - bw * 0.56, p.y - th, bw * 1.12, th);
            // Windshield & headlights
            ctx.fillStyle = '#06B6D4';
            ctx.fillRect(p.x - bw * 0.4, p.y - th * 0.82, bw * 0.8, th * 0.28);
            ctx.fillStyle = '#FDE047';
            ctx.fillRect(p.x - bw * 0.42, p.y - th * 0.24, bw * 0.18, th * 0.11);
            ctx.fillRect(p.x + bw * 0.24, p.y - th * 0.24, bw * 0.18, th * 0.11);
          } else if (o.kind === 'ramp') {
            const rh = 24 * p.scale;
            ctx.fillStyle = '#10B981';
            ctx.shadowColor = '#10B981';
            ctx.shadowBlur = this.performanceMode ? 0 : 14;
            ctx.beginPath();
            ctx.moveTo(p.x - bw * 0.45, p.y);
            ctx.lineTo(p.x + bw * 0.45, p.y);
            ctx.lineTo(p.x + bw * 0.34, p.y - rh);
            ctx.lineTo(p.x - bw * 0.34, p.y - rh);
            ctx.closePath();
            ctx.fill();
          }
          ctx.restore();
        },
      });
    }

    drawList.sort((a, b) => b.z - a.z);
    for (const item of drawList) item.draw();

    // Render Player Runner
    const playerP = this.project(this.visualLane, 0.08);
    const jumpPx = this.jumpY * 125;
    const isSliding = this.slideTimer > 0;
    const pw = 40 * playerP.scale;
    const ph = (isSliding ? 26 : 56) * playerP.scale;

    // Ground shadow
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.beginPath();
    ctx.ellipse(playerP.x, playerP.y + 2, pw * 0.75 * Math.max(0.4, 1 - this.jumpY * 0.5), 7, 0, 0, Math.PI * 2);
    ctx.fill();

    // Magnet aura ring
    if (this.magnetTimer > 0) {
      ctx.strokeStyle = 'rgba(168,85,247,0.7)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(playerP.x, playerP.y - jumpPx - ph / 2, pw * 1.25, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Runner silhouette (sleek hover-runner)
    ctx.save();
    ctx.shadowColor = this.boostTimer > 0 ? '#10B981' : '#06B6D4';
    ctx.shadowBlur = this.performanceMode ? 0 : 18;
    const grad = ctx.createLinearGradient(playerP.x, playerP.y - jumpPx - ph, playerP.x, playerP.y - jumpPx);
    grad.addColorStop(0, this.boostTimer > 0 ? '#34D399' : '#22D3EE');
    grad.addColorStop(1, '#3B82F6');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(playerP.x - pw / 2, playerP.y - jumpPx - ph, pw, ph, 10);
    ctx.fill();

    // Visor stripe
    ctx.fillStyle = '#070A12';
    ctx.fillRect(playerP.x - pw * 0.34, playerP.y - jumpPx - ph * 0.78, pw * 0.68, ph * 0.22);
    ctx.restore();

    // Render Sparks
    for (const s of this.sparks) {
      ctx.fillStyle = s.color;
      ctx.globalAlpha = Math.max(0, s.life * 2);
      ctx.fillRect(s.x, s.y, s.size, s.size);
    }
    ctx.globalAlpha = 1;

    ctx.restore();
  }
}
