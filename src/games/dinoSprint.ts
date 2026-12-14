import { soundEngine } from '../engine/audio';
import { VirtualInputAction } from '../types/arcade';
import { BaseCanvasGame } from './BaseCanvasGame';

interface DinoObstacle {
  x: number;
  y: number;
  w: number;
  h: number;
  kind: 'cactus' | 'double' | 'drone';
}

export class DinoSprintGame extends BaseCanvasGame {
  private dinoY = 0;
  private dinoVy = 0;
  private ducking = false;
  private speed = 340;
  private distance = 0;
  private nextMilestone = 250;
  private spawnTimer = 0.8;
  private obstacles: DinoObstacle[] = [];
  private groundScroll = 0;
  private legClock = 0;

  protected onInit(): void {
    this.onReset();
  }

  protected onReset(): void {
    this.dinoY = 0;
    this.dinoVy = 0;
    this.ducking = false;
    this.speed = 340;
    this.distance = 0;
    this.nextMilestone = 250;
    this.spawnTimer = 0.9;
    this.obstacles = [];
    this.groundScroll = 0;
    this.emitHud();
  }

  private emitHud(): void {
    this.callbacks.onHudUpdate({
      score: Math.floor(this.distance),
      secondaryLabel: 'Speed',
      secondaryValue: `${Math.round(this.speed / 10)} m/s`,
      extraText: 'Space/Up: Jump · Down: Duck',
    });
  }

  private jump(): void {
    if (this.status !== 'playing') return;
    if (this.dinoY <= 1) {
      this.dinoVy = 590;
      this.ducking = false;
      soundEngine.jump();
    }
  }

  protected onKeyDown(e: KeyboardEvent): void {
    if (this.status !== 'playing') return;
    if (e.key === ' ' || e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') {
      this.jump();
    } else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
      this.ducking = true;
      if (this.dinoY > 2) this.dinoVy = Math.min(this.dinoVy, -620);
    }
  }

  protected onKeyUp(e: KeyboardEvent): void {
    if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
      this.ducking = false;
    }
  }

  protected onPointerDown(): void {
    this.jump();
  }

  protected onSwipe(dir: 'up' | 'down' | 'left' | 'right'): void {
    if (dir === 'up') this.jump();
    else if (dir === 'down') {
      this.ducking = true;
      if (this.dinoY > 2) this.dinoVy = -620;
      this.safeTimeout(() => { this.ducking = false; }, 450);
    }
  }

  public handleVirtualInput(action: VirtualInputAction, pressed: boolean): void {
    if (action === 'down') {
      this.ducking = pressed;
      if (pressed && this.dinoY > 2) this.dinoVy = -620;
    } else if (pressed && (action === 'up' || action === 'action')) {
      this.jump();
    }
  }

  protected onUpdate(dt: number): void {
    this.speed = Math.min(720, this.speed + dt * 11);
    this.distance += (this.speed * dt) / 14;
    this.groundScroll = (this.groundScroll + this.speed * dt) % 48;
    this.legClock += dt * 16;

    if (this.distance >= this.nextMilestone) {
      this.nextMilestone += 250;
      soundEngine.coin(4);
    }

    // Gravity
    if (this.dinoY > 0 || this.dinoVy !== 0) {
      this.dinoY += this.dinoVy * dt;
      this.dinoVy -= 1750 * dt;
      if (this.dinoY <= 0) {
        this.dinoY = 0;
        this.dinoVy = 0;
      }
    }

    // Spawn obstacles
    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0) {
      const minGap = Math.max(0.62, 1.35 - (this.speed - 340) * 0.0016);
      this.spawnTimer = minGap + Math.random() * 0.55;
      const r = Math.random();
      if (this.distance > 120 && r < 0.3) {
        // Swooping cyber drone (duckable!)
        const high = Math.random() < 0.65;
        this.obstacles.push({
          x: this.width + 40,
          y: high ? 34 : 8,
          w: 42,
          h: 24,
          kind: 'drone',
        });
      } else if (r < 0.65) {
        this.obstacles.push({ x: this.width + 40, y: 0, w: 24, h: 46, kind: 'cactus' });
      } else {
        this.obstacles.push({ x: this.width + 40, y: 0, w: 46, h: 40, kind: 'double' });
      }
    }

    const dinoX = Math.min(120, this.width * 0.18);
    const dinoW = this.ducking ? 42 : 30;
    const dinoH = this.ducking ? 26 : 48;

    for (const o of this.obstacles) {
      o.x -= this.speed * dt;
      // Forgiving hitbox
      const hitX = dinoX + dinoW - 6 > o.x + 4 && dinoX + 6 < o.x + o.w - 4;
      const hitY = this.dinoY < o.y + o.h - 4 && this.dinoY + dinoH > o.y + 4;
      if (hitX && hitY) {
        soundEngine.crash();
        this.triggerGameOver({
          score: Math.floor(this.distance),
          reason: o.kind === 'drone' ? 'Clipped a swooping cyber-drone' : 'Struck a neon laser cactus',
          stats: [
            { label: 'Distance', value: `${Math.floor(this.distance)} m` },
            { label: 'Peak Velocity', value: `${Math.round(this.speed / 10)} m/s` },
          ],
        });
        return;
      }
    }
    this.obstacles = this.obstacles.filter((o) => o.x + o.w > -40);
    this.emitHud();
  }

  protected onRender(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const nightPhase = Math.floor(this.distance / 500) % 2 === 1;
    ctx.fillStyle = nightPhase ? '#09071A' : '#070A12';
    ctx.fillRect(0, 0, w, h);

    const groundY = h * 0.78;

    // Horizon line & scrolling neon ticks
    ctx.strokeStyle = nightPhase ? '#A855F7' : '#06B6D4';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, groundY);
    ctx.lineTo(w, groundY);
    ctx.stroke();

    ctx.fillStyle = 'rgba(148,163,184,0.22)';
    for (let x = -this.groundScroll; x < w; x += 48) {
      ctx.fillRect(x, groundY + 10, 18, 2);
      ctx.fillRect(x + 22, groundY + 20, 8, 2);
    }

    // Obstacles
    for (const o of this.obstacles) {
      const oy = groundY - o.y - o.h;
      if (o.kind === 'drone') {
        ctx.fillStyle = '#F43F5E';
        ctx.beginPath();
        ctx.moveTo(o.x, oy + o.h / 2);
        ctx.lineTo(o.x + o.w, oy + 4);
        ctx.lineTo(o.x + o.w - 8, oy + o.h - 4);
        ctx.closePath();
        ctx.fill();
      } else {
        ctx.fillStyle = '#10B981';
        ctx.beginPath();
        ctx.roundRect(o.x, oy, o.w, o.h, 5);
        ctx.fill();
        ctx.fillStyle = '#34D399';
        ctx.fillRect(o.x + o.w * 0.4, oy + 4, 4, o.h - 8);
      }
    }

    // Cyber Dino runner
    const dinoX = Math.min(120, w * 0.18);
    const dinoW = this.ducking ? 42 : 30;
    const dinoH = this.ducking ? 26 : 48;
    const dy = groundY - this.dinoY - dinoH;

    ctx.fillStyle = '#22D3EE';
    ctx.beginPath();
    ctx.roundRect(dinoX, dy, dinoW, dinoH - 6, 6);
    ctx.fill();
    // Visor eye
    ctx.fillStyle = '#070A12';
    ctx.fillRect(dinoX + dinoW - 11, dy + 6, 7, 5);
    // Animated legs
    const legToggle = this.dinoY > 2 ? 0 : Math.sin(this.legClock) > 0 ? 1 : -1;
    ctx.fillStyle = '#22D3EE';
    ctx.fillRect(dinoX + 6, dy + dinoH - 6 + (legToggle > 0 ? -3 : 0), 6, 6);
    ctx.fillRect(dinoX + dinoW - 12, dy + dinoH - 6 + (legToggle < 0 ? -3 : 0), 6, 6);
  }
}
