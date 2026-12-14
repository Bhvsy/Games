import { soundEngine } from '../engine/audio';
import { VirtualInputAction } from '../types/arcade';
import { BaseCanvasGame } from './BaseCanvasGame';

interface LaserGate {
  x: number;
  gapY: number;
  baseGapY: number;
  gapH: number;
  oscAmp: number;
  oscPhase: number;
  oscSpeed: number;
  passed: boolean;
}

interface TrailPoint {
  x: number;
  y: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
}

export class GravityPulseGame extends BaseCanvasGame {
  private droneY = 200;
  private droneVy = 0;
  private score = 0;
  private streak = 0;
  private scrollSpeed = 230;
  private gateSpawnTimer = 0;

  private gates: LaserGate[] = [];
  private trail: TrailPoint[] = [];
  private particles: Particle[] = [];
  private bgOffset = 0;

  protected onInit(): void {
    this.onReset();
  }

  protected onReset(): void {
    this.droneY = this.height * 0.48;
    this.droneVy = 0;
    this.score = 0;
    this.streak = 0;
    this.scrollSpeed = 230;
    this.gateSpawnTimer = 0.6;
    this.gates = [];
    this.trail = [];
    this.particles = [];
    this.emitHud();
  }

  private emitHud(): void {
    this.callbacks.onHudUpdate({
      score: this.score,
      secondaryLabel: 'Streak',
      secondaryValue: `x${Math.max(1, this.streak)}`,
      extraText: 'Tap / Space to pulse',
    });
  }

  private pulse(): void {
    if (this.status !== 'playing') return;
    this.droneVy = -345;
    soundEngine.jump();
    const droneX = this.width * 0.28;
    const count = this.performanceMode ? 4 : 9;
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: droneX - 10,
        y: this.droneY + (Math.random() - 0.5) * 10,
        vx: -80 - Math.random() * 90,
        vy: 60 + Math.random() * 110,
        life: 0.35 + Math.random() * 0.2,
        color: '#38BDF8',
      });
    }
  }

  protected onKeyDown(e: KeyboardEvent): void {
    if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
      this.pulse();
    }
  }

  protected onPointerDown(): void {
    this.pulse();
  }

  public handleVirtualInput(action: VirtualInputAction, pressed: boolean): void {
    if (pressed && (action === 'action' || action === 'up')) {
      this.pulse();
    }
  }

  protected onIdleUpdate(dt: number): void {
    this.bgOffset = (this.bgOffset + dt * 60) % 48;
    this.droneY = this.height * 0.48 + Math.sin(performance.now() * 0.004) * 14;
  }

  protected onUpdate(dt: number): void {
    const droneX = this.width * 0.28;
    const droneR = 13;

    this.bgOffset = (this.bgOffset + this.scrollSpeed * dt * 0.4) % 48;
    this.scrollSpeed = Math.min(390, 230 + this.score * 4.2);

    // Gravity physics
    this.droneVy += 920 * dt;
    this.droneY += this.droneVy * dt;

    // Ribbon trail
    this.trail.push({ x: droneX, y: this.droneY });
    for (const pt of this.trail) {
      pt.x -= this.scrollSpeed * dt;
    }
    const maxTrail = this.performanceMode ? 12 : 24;
    if (this.trail.length > maxTrail) this.trail.shift();

    // Spawn gates
    this.gateSpawnTimer -= dt;
    if (this.gateSpawnTimer <= 0) {
      const gapH = Math.max(114, Math.min(162, this.height * 0.34 - this.score * 0.9));
      const margin = 52 + gapH / 2;
      const baseGapY = margin + Math.random() * Math.max(20, this.height - margin * 2);
      const oscAmp = this.score >= 5 ? Math.min(58, (this.score - 4) * 5.5) : 0;
      this.gates.push({
        x: this.width + 50,
        gapY: baseGapY,
        baseGapY,
        gapH,
        oscAmp,
        oscPhase: Math.random() * Math.PI * 2,
        oscSpeed: 1.5 + Math.random() * 1.1,
        passed: false,
      });
      this.gateSpawnTimer = Math.max(1.05, 1.55 - this.score * 0.015);
    }

    // Update gates & collisions
    const gateW = 46;
    for (const g of this.gates) {
      g.x -= this.scrollSpeed * dt;
      if (g.oscAmp > 0) {
        g.oscPhase += g.oscSpeed * dt;
        g.gapY = Math.max(
          g.gapH / 2 + 28,
          Math.min(this.height - g.gapH / 2 - 28, g.baseGapY + Math.sin(g.oscPhase) * g.oscAmp)
        );
      }

      if (!g.passed && g.x + gateW / 2 < droneX) {
        g.passed = true;
        const centerError = Math.abs(this.droneY - g.gapY);
        const precisionHit = centerError < g.gapH * 0.22;
        if (precisionHit) {
          this.streak++;
          this.score += 2;
          soundEngine.coin(this.streak + 2);
          for (let i = 0; i < (this.performanceMode ? 6 : 14); i++) {
            const ang = (Math.PI * 2 * i) / 14;
            this.particles.push({
              x: droneX,
              y: this.droneY,
              vx: Math.cos(ang) * 140,
              vy: Math.sin(ang) * 140,
              life: 0.45,
              color: '#10B981',
            });
          }
        } else {
          this.streak = 0;
          this.score += 1;
          soundEngine.coin(1);
        }
        this.emitHud();
      }

      const inX = droneX + droneR > g.x - gateW / 2 && droneX - droneR < g.x + gateW / 2;
      if (inX) {
        const topBottom = g.gapY - g.gapH / 2;
        const botTop = g.gapY + g.gapH / 2;
        if (this.droneY - droneR < topBottom || this.droneY + droneR > botTop) {
          this.crash('Sliced by a laser barrier');
          return;
        }
      }
    }
    this.gates = this.gates.filter((g) => g.x > -70);

    // Ceiling / Floor collision
    if (this.droneY - droneR < 0 || this.droneY + droneR > this.height) {
      this.crash('Lost altitude into the boundary wall');
      return;
    }

    // Particles
    for (const p of this.particles) {
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
  }

  private crash(reason: string): void {
    soundEngine.crash();
    this.triggerGameOver({
      score: this.score,
      reason,
      stats: [
        { label: 'Gates Score', value: String(this.score) },
        { label: 'Speed', value: `${Math.round(this.scrollSpeed)} px/s` },
      ],
    });
  }

  protected onRender(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    ctx.fillStyle = '#070A12';
    ctx.fillRect(0, 0, w, h);

    // Scrolling subtle grid
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.06)';
    ctx.lineWidth = 1;
    for (let x = -this.bgOffset; x < w; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y < h; y += 48) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Laser gates
    const gateW = 46;
    for (const g of this.gates) {
      const topH = Math.max(0, g.gapY - g.gapH / 2);
      const botY = g.gapY + g.gapH / 2;
      const botH = Math.max(0, h - botY);

      ctx.fillStyle = '#111932';
      ctx.strokeStyle = g.oscAmp > 0 ? '#A855F7' : '#06B6D4';
      ctx.lineWidth = 2;

      ctx.fillRect(g.x - gateW / 2, 0, gateW, topH);
      ctx.strokeRect(g.x - gateW / 2, 0, gateW, topH);

      ctx.fillRect(g.x - gateW / 2, botY, gateW, botH);
      ctx.strokeRect(g.x - gateW / 2, botY, gateW, botH);

      // Precision sweet-spot ring indicator
      if (!g.passed) {
        ctx.strokeStyle = 'rgba(16, 185, 129, 0.45)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(g.x, g.gapY, 10, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    // Drone neon ribbon trail
    if (this.trail.length > 1) {
      ctx.beginPath();
      ctx.moveTo(this.trail[0].x, this.trail[0].y);
      for (let i = 1; i < this.trail.length; i++) {
        ctx.lineTo(this.trail[i].x, this.trail[i].y);
      }
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.stroke();
    }

    // Particles
    for (const p of this.particles) {
      ctx.globalAlpha = Math.max(0, p.life * 2);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - 2, p.y - 2, 4, 4);
    }
    ctx.globalAlpha = 1;

    // Drone body
    const droneX = w * 0.28;
    const tilt = Math.max(-0.55, Math.min(0.75, this.droneVy / 520));
    ctx.save();
    ctx.translate(droneX, this.droneY);
    ctx.rotate(tilt);
    ctx.shadowColor = '#38BDF8';
    ctx.shadowBlur = this.performanceMode ? 0 : 16;
    ctx.fillStyle = '#38BDF8';
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(-12, -11);
    ctx.lineTo(-7, 0);
    ctx.lineTo(-12, 11);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#E0F2FE';
    ctx.beginPath();
    ctx.arc(2, 0, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}
