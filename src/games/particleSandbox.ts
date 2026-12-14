import { soundEngine } from '../engine/audio';
import { BaseCanvasGame } from './BaseCanvasGame';

type SandboxMode = 'attract' | 'repel' | 'vortex' | 'paint' | 'fireworks';

interface FluidParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  hue: number;
  size: number;
  life: number;
  decay: number;
}

interface ModeBtn {
  mode: SandboxMode;
  label: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

const MODES: { id: SandboxMode; label: string }[] = [
  { id: 'attract', label: '1 Black Hole' },
  { id: 'repel', label: '2 Shockwave' },
  { id: 'vortex', label: '3 Vortex' },
  { id: 'paint', label: '4 Zero-G Paint' },
  { id: 'fireworks', label: '5 Fireworks' },
];

export class ParticleSandboxGame extends BaseCanvasGame {
  private particles: FluidParticle[] = [];
  private mode: SandboxMode = 'attract';
  private pointerDown = false;
  private pointerX = 400;
  private pointerY = 225;
  private hueClock = 190;
  private sparksCreated = 0;
  private modeBtns: ModeBtn[] = [];

  protected onInit(): void {
    this.onReset();
  }

  protected onReset(): void {
    this.particles = [];
    this.mode = 'attract';
    this.sparksCreated = 0;
    this.pointerDown = false;
    this.seedAmbientField();
    this.emitHud();
  }

  private seedAmbientField(): void {
    const initialCount = this.performanceMode ? 220 : 480;
    for (let i = 0; i < initialCount; i++) {
      this.particles.push({
        x: Math.random() * this.width,
        y: Math.random() * this.height,
        vx: (Math.random() - 0.5) * 40,
        vy: (Math.random() - 0.5) * 40,
        hue: (180 + Math.random() * 140) % 360,
        size: 1.8 + Math.random() * 2.2,
        life: 1,
        decay: 0,
      });
    }
  }

  private emitHud(): void {
    const label = MODES.find((m) => m.id === this.mode)?.label.slice(2) ?? this.mode;
    this.callbacks.onHudUpdate({
      score: this.sparksCreated,
      secondaryLabel: 'Particles',
      secondaryValue: String(this.particles.length),
      extraText: `Mode: ${label} · Drag to sculpt`,
    });
  }

  private spawnBurst(x: number, y: number, count: number, speed: number, decay: number): void {
    const maxP = this.performanceMode ? 650 : 1800;
    for (let i = 0; i < count; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = (0.25 + Math.random() * 0.95) * speed;
      this.particles.push({
        x,
        y,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        hue: (this.hueClock + Math.random() * 48) % 360,
        size: 1.6 + Math.random() * 2.8,
        life: 1,
        decay,
      });
      this.sparksCreated++;
    }
    if (this.particles.length > maxP) {
      this.particles.splice(0, this.particles.length - maxP);
    }
  }

  protected onKeyDown(e: KeyboardEvent): void {
    if (e.key >= '1' && e.key <= '5') {
      this.mode = MODES[Number(e.key) - 1].id;
      soundEngine.click();
      this.emitHud();
    } else if (e.key === 'c' || e.key === 'C') {
      this.particles = [];
      this.seedAmbientField();
      soundEngine.slide();
    }
  }

  protected onPointerDown(x: number, y: number): void {
    // Check mode toolbar click first
    for (const btn of this.modeBtns) {
      if (x >= btn.x && x <= btn.x + btn.w && y >= btn.y && y <= btn.y + btn.h) {
        this.mode = btn.mode;
        soundEngine.click();
        this.emitHud();
        return;
      }
    }

    if (this.status !== 'playing') return;
    this.pointerDown = true;
    this.pointerX = x;
    this.pointerY = y;

    if (this.mode === 'fireworks') {
      this.spawnBurst(x, y, this.performanceMode ? 36 : 95, 290, 0.72);
      soundEngine.coin(Math.floor(Math.random() * 8) + 1);
      this.emitHud();
    } else if (this.mode === 'repel') {
      this.spawnBurst(x, y, this.performanceMode ? 18 : 42, 220, 0.25);
      soundEngine.jump();
      this.emitHud();
    }
  }

  protected onPointerMove(x: number, y: number): void {
    this.pointerX = x;
    this.pointerY = y;
  }

  protected onPointerUp(): void {
    this.pointerDown = false;
  }

  protected onIdleUpdate(dt: number): void {
    this.stepPhysics(dt, false);
  }

  protected onUpdate(dt: number): void {
    this.stepPhysics(dt, true);
  }

  private stepPhysics(dt: number, interactive: boolean): void {
    this.hueClock = (this.hueClock + dt * 32) % 360;

    if (interactive && this.pointerDown) {
      if (this.mode === 'paint') {
        this.spawnBurst(this.pointerX, this.pointerY, this.performanceMode ? 6 : 16, 48, 0.14);
      } else if (this.mode === 'attract' || this.mode === 'vortex') {
        this.spawnBurst(this.pointerX, this.pointerY, this.performanceMode ? 3 : 8, 95, 0.08);
      } else if (this.mode === 'fireworks' && Math.random() < dt * 4) {
        this.spawnBurst(this.pointerX, this.pointerY, this.performanceMode ? 24 : 55, 260, 0.8);
        soundEngine.tick(true);
      }
      this.emitHud();
    }

    const drag = this.mode === 'paint' ? 0.985 : 0.992;

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];

      if (interactive && this.pointerDown && this.mode !== 'paint' && this.mode !== 'fireworks') {
        const dx = this.pointerX - p.x;
        const dy = this.pointerY - p.y;
        const distSq = dx * dx + dy * dy + 600;
        const dist = Math.sqrt(distSq);
        const nx = dx / dist;
        const ny = dy / dist;

        if (this.mode === 'attract') {
          const force = 92000 / distSq;
          p.vx += nx * force * dt * 60;
          p.vy += ny * force * dt * 60;
        } else if (this.mode === 'repel') {
          const force = 125000 / distSq;
          p.vx -= nx * force * dt * 60;
          p.vy -= ny * force * dt * 60;
        } else if (this.mode === 'vortex') {
          const force = 76000 / distSq;
          // Swirl tangent + gentle inward pull
          p.vx += (-ny * force * 1.4 + nx * force * 0.55) * dt * 60;
          p.vy += (nx * force * 1.4 + ny * force * 0.55) * dt * 60;
        }
      }

      if (this.mode === 'fireworks' && p.decay > 0.3) {
        p.vy += 180 * dt; // Gravity arc for fireworks sparks
      }

      p.vx *= drag;
      p.vy *= drag;
      p.x += p.vx * dt;
      p.y += p.vy * dt;

      // Soft bounce at canvas bounds
      if (p.x < 0) {
        p.x = 0;
        p.vx *= -0.7;
      } else if (p.x > this.width) {
        p.x = this.width;
        p.vx *= -0.7;
      }
      if (p.y < 0) {
        p.y = 0;
        p.vy *= -0.7;
      } else if (p.y > this.height) {
        p.y = this.height;
        p.vy *= -0.7;
      }

      if (p.decay > 0) {
        p.life -= p.decay * dt;
        if (p.life <= 0) {
          this.particles.splice(i, 1);
        }
      }
    }
  }

  protected onRender(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    // Motion trail persistence fill
    ctx.fillStyle = this.mode === 'paint' ? 'rgba(7, 10, 18, 0.08)' : 'rgba(7, 10, 18, 0.24)';
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const p of this.particles) {
      ctx.fillStyle = `hsla(${p.hue}, 92%, 62%, ${Math.max(0.1, p.life)})`;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.restore();

    // Pointer force ring
    if (this.pointerDown) {
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(this.pointerX, this.pointerY, 22, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Interactive Mode Selector Strip at bottom
    const gap = 8;
    const compact = w < 560;
    const btnH = 30;
    const totalW = Math.min(w - 24, compact ? w - 16 : 620);
    const btnW = (totalW - gap * (MODES.length - 1)) / MODES.length;
    const startX = (w - totalW) / 2;
    const startY = h - btnH - 12;

    this.modeBtns = [];
    MODES.forEach((m, i) => {
      const bx = startX + i * (btnW + gap);
      const active = this.mode === m.id;
      this.modeBtns.push({ mode: m.id, label: m.label, x: bx, y: startY, w: btnW, h: btnH });

      ctx.fillStyle = active ? 'rgba(6, 182, 212, 0.28)' : 'rgba(15, 23, 42, 0.86)';
      ctx.strokeStyle = active ? '#22D3EE' : 'rgba(148, 163, 184, 0.25)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(bx, startY, btnW, btnH, 8);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = active ? '#F8FAFC' : '#94A3B8';
      ctx.font = `600 ${compact ? 10 : 11}px "Plus Jakarta Sans", sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(compact ? m.label.split(' ')[1] : m.label, bx + btnW / 2, startY + btnH / 2);
    });
  }
}
