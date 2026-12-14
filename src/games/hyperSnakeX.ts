import { soundEngine } from '../engine/audio';
import { VirtualInputAction } from '../types/arcade';
import { BaseCanvasGame } from './BaseCanvasGame';

interface Cell {
  x: number;
  y: number;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
}

export class HyperSnakeXGame extends BaseCanvasGame {
  private cols = 24;
  private rows = 16;
  private wallInset = 0;
  private shrinkMode = false;
  private shrinkTimer = 0;

  private snake: Cell[] = [];
  private prevSnake: Cell[] = [];
  private dir: Cell = { x: 1, y: 0 };
  private dirQueue: Cell[] = [];

  private food: Cell = { x: 14, y: 8 };
  private bonusFood: (Cell & { timer: number }) | null = null;

  private stepAccum = 0;
  private stepDuration = 0.115;
  private boosting = false;
  private boostEnergy = 100;

  private score = 0;
  private combo = 1;
  private comboTimer = 0;
  private eatenCount = 0;
  private sparks: Spark[] = [];

  protected onInit(): void {
    this.onReset();
  }

  protected onReset(): void {
    this.wallInset = 0;
    this.shrinkTimer = 14;
    this.snake = [
      { x: 8, y: 8 },
      { x: 7, y: 8 },
      { x: 6, y: 8 },
      { x: 5, y: 8 },
    ];
    this.prevSnake = this.snake.map((s) => ({ ...s }));
    this.dir = { x: 1, y: 0 };
    this.dirQueue = [];
    this.stepAccum = 0;
    this.boosting = false;
    this.boostEnergy = 100;
    this.score = 0;
    this.combo = 1;
    this.comboTimer = 0;
    this.eatenCount = 0;
    this.bonusFood = null;
    this.sparks = [];
    this.spawnFood();
    this.emitHud();
  }

  private emitHud(): void {
    this.callbacks.onHudUpdate({
      score: this.score,
      secondaryLabel: 'Combo',
      secondaryValue: `x${this.combo}`,
      extraText: `Boost ${Math.round(this.boostEnergy)}% · ${this.shrinkMode ? 'Shrinking Arena' : 'Classic Arena'} (M)`,
    });
  }

  private queueDir(nx: number, ny: number): void {
    const last = this.dirQueue.length ? this.dirQueue[this.dirQueue.length - 1] : this.dir;
    if (last.x === -nx && last.y === -ny) return;
    if (last.x === nx && last.y === ny) return;
    if (this.dirQueue.length < 3) {
      this.dirQueue.push({ x: nx, y: ny });
    }
  }

  protected onKeyDown(e: KeyboardEvent): void {
    if (e.key === 'm' || e.key === 'M') {
      this.shrinkMode = !this.shrinkMode;
      if (!this.shrinkMode) this.wallInset = 0;
      soundEngine.click();
      this.emitHud();
      return;
    }
    if (this.status !== 'playing') return;
    if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') this.queueDir(0, -1);
    else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') this.queueDir(0, 1);
    else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') this.queueDir(-1, 0);
    else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') this.queueDir(1, 0);
    else if (e.key === ' ' || e.key === 'Shift') this.boosting = true;
  }

  protected onKeyUp(e: KeyboardEvent): void {
    if (e.key === ' ' || e.key === 'Shift') this.boosting = false;
  }

  protected onSwipe(dir: 'up' | 'down' | 'left' | 'right'): void {
    if (this.status !== 'playing') return;
    if (dir === 'up') this.queueDir(0, -1);
    else if (dir === 'down') this.queueDir(0, 1);
    else if (dir === 'left') this.queueDir(-1, 0);
    else if (dir === 'right') this.queueDir(1, 0);
  }

  public handleVirtualInput(action: VirtualInputAction, pressed: boolean): void {
    if (action === 'action') {
      this.boosting = pressed;
      return;
    }
    if (!pressed || this.status !== 'playing') return;
    if (action === 'up') this.queueDir(0, -1);
    else if (action === 'down') this.queueDir(0, 1);
    else if (action === 'left') this.queueDir(-1, 0);
    else if (action === 'right') this.queueDir(1, 0);
  }

  private getGridGeometry() {
    const cellSize = Math.floor(Math.min((this.width - 24) / this.cols, (this.height - 24) / this.rows));
    const gridW = cellSize * this.cols;
    const gridH = cellSize * this.rows;
    const ox = Math.floor((this.width - gridW) / 2);
    const oy = Math.floor((this.height - gridH) / 2);
    return { cellSize, gridW, gridH, ox, oy };
  }

  private isOccupied(x: number, y: number): boolean {
    if (this.snake.some((s) => s.x === x && s.y === y)) return true;
    if (this.food && this.food.x === x && this.food.y === y) return true;
    if (this.bonusFood && this.bonusFood.x === x && this.bonusFood.y === y) return true;
    return false;
  }

  private spawnFood(): void {
    const minX = this.wallInset;
    const maxX = this.cols - 1 - this.wallInset;
    const minY = this.wallInset;
    const maxY = this.rows - 1 - this.wallInset;
    for (let attempt = 0; attempt < 150; attempt++) {
      const x = minX + Math.floor(Math.random() * Math.max(1, maxX - minX + 1));
      const y = minY + Math.floor(Math.random() * Math.max(1, maxY - minY + 1));
      if (!this.isOccupied(x, y)) {
        this.food = { x, y };
        return;
      }
    }
  }

  private spawnBonusFood(): void {
    const minX = this.wallInset;
    const maxX = this.cols - 1 - this.wallInset;
    const minY = this.wallInset;
    const maxY = this.rows - 1 - this.wallInset;
    for (let attempt = 0; attempt < 80; attempt++) {
      const x = minX + Math.floor(Math.random() * Math.max(1, maxX - minX + 1));
      const y = minY + Math.floor(Math.random() * Math.max(1, maxY - minY + 1));
      if (!this.isOccupied(x, y)) {
        this.bonusFood = { x, y, timer: 6.5 };
        return;
      }
    }
  }

  private burstCell(cx: number, cy: number, color: string): void {
    const { cellSize, ox, oy } = this.getGridGeometry();
    const px = ox + (cx + 0.5) * cellSize;
    const py = oy + (cy + 0.5) * cellSize;
    const n = this.performanceMode ? 6 : 14;
    for (let i = 0; i < n; i++) {
      const ang = Math.random() * Math.PI * 2;
      const spd = 40 + Math.random() * 140;
      this.sparks.push({
        x: px,
        y: py,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        life: 0.4,
        color,
      });
    }
  }

  protected onUpdate(dt: number): void {
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) {
        this.combo = 1;
        this.emitHud();
      }
    }

    if (this.bonusFood) {
      this.bonusFood.timer -= dt;
      if (this.bonusFood.timer <= 0) this.bonusFood = null;
    }

    // Shrinking arena mode
    if (this.shrinkMode) {
      this.shrinkTimer -= dt;
      if (this.shrinkTimer <= 0 && this.wallInset < 4) {
        this.wallInset++;
        this.shrinkTimer = 14;
        soundEngine.tick(true);
        if (
          this.food.x < this.wallInset ||
          this.food.x > this.cols - 1 - this.wallInset ||
          this.food.y < this.wallInset ||
          this.food.y > this.rows - 1 - this.wallInset
        ) {
          this.spawnFood();
        }
      }
    }

    const activeBoost = this.boosting && this.boostEnergy > 4;
    if (activeBoost) {
      this.boostEnergy = Math.max(0, this.boostEnergy - dt * 36);
    } else {
      this.boostEnergy = Math.min(100, this.boostEnergy + dt * 14);
    }

    const baseStep = Math.max(0.068, 0.118 - this.eatenCount * 0.0014);
    this.stepDuration = activeBoost ? baseStep * 0.55 : baseStep;
    this.stepAccum += dt;

    while (this.stepAccum >= this.stepDuration) {
      this.stepAccum -= this.stepDuration;
      if (!this.stepSnake(activeBoost)) return;
    }

    for (const s of this.sparks) {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.life -= dt;
    }
    this.sparks = this.sparks.filter((s) => s.life > 0);
  }

  private stepSnake(activeBoost: boolean): boolean {
    if (this.dirQueue.length) {
      this.dir = this.dirQueue.shift()!;
    }
    this.prevSnake = this.snake.map((s) => ({ ...s }));

    const head = this.snake[0];
    const next: Cell = { x: head.x + this.dir.x, y: head.y + this.dir.y };

    // Wall check
    if (
      next.x < this.wallInset ||
      next.x >= this.cols - this.wallInset ||
      next.y < this.wallInset ||
      next.y >= this.rows - this.wallInset
    ) {
      soundEngine.crash();
      this.triggerGameOver({
        score: this.score,
        reason: 'Crashed into the arena wall',
        stats: [
          { label: 'Length', value: String(this.snake.length) },
          { label: 'Orbs Eaten', value: String(this.eatenCount) },
        ],
      });
      return false;
    }

    // Self collision
    for (let i = 0; i < this.snake.length - 1; i++) {
      if (this.snake[i].x === next.x && this.snake[i].y === next.y) {
        soundEngine.crash();
        this.triggerGameOver({
          score: this.score,
          reason: 'Tangled into your own neon tail',
          stats: [
            { label: 'Length', value: String(this.snake.length) },
            { label: 'Orbs Eaten', value: String(this.eatenCount) },
          ],
        });
        return false;
      }
    }

    this.snake.unshift(next);

    let ate = false;
    if (next.x === this.food.x && next.y === this.food.y) {
      ate = true;
      this.eatenCount++;
      this.combo = this.comboTimer > 0 ? Math.min(5, this.combo + 1) : 1;
      this.comboTimer = 3.6;
      this.score += (activeBoost ? 15 : 10) * this.combo;
      this.boostEnergy = Math.min(100, this.boostEnergy + 22);
      soundEngine.coin(this.combo);
      this.burstCell(next.x, next.y, '#10B981');
      this.spawnFood();
      if (this.eatenCount % 5 === 0 && !this.bonusFood) {
        this.spawnBonusFood();
      }
      this.emitHud();
    } else if (this.bonusFood && next.x === this.bonusFood.x && next.y === this.bonusFood.y) {
      ate = true;
      this.eatenCount++;
      this.score += 50 * this.combo;
      this.boostEnergy = 100;
      soundEngine.powerup();
      this.burstCell(next.x, next.y, '#F59E0B');
      this.bonusFood = null;
      this.emitHud();
    }

    if (!ate) {
      this.snake.pop();
    } else {
      // Keep prevSnake matched in length for smooth interpolation
      this.prevSnake.push({ ...this.prevSnake[this.prevSnake.length - 1] });
    }
    return true;
  }

  protected onRender(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    ctx.fillStyle = '#070A12';
    ctx.fillRect(0, 0, w, h);

    const { cellSize, gridW, gridH, ox, oy } = this.getGridGeometry();

    // Arena floor
    ctx.fillStyle = '#0B1120';
    ctx.fillRect(ox, oy, gridW, gridH);

    // Subtle grid lines
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.06)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= this.cols; x++) {
      ctx.beginPath();
      ctx.moveTo(ox + x * cellSize, oy);
      ctx.lineTo(ox + x * cellSize, oy + gridH);
      ctx.stroke();
    }
    for (let y = 0; y <= this.rows; y++) {
      ctx.beginPath();
      ctx.moveTo(ox, oy + y * cellSize);
      ctx.lineTo(ox + gridW, oy + y * cellSize);
      ctx.stroke();
    }

    // Shrinking walls zone
    if (this.wallInset > 0) {
      ctx.fillStyle = 'rgba(244, 63, 94, 0.16)';
      const ins = this.wallInset * cellSize;
      ctx.fillRect(ox, oy, gridW, ins);
      ctx.fillRect(ox, oy + gridH - ins, gridW, ins);
      ctx.fillRect(ox, oy + ins, ins, gridH - ins * 2);
      ctx.fillRect(ox + gridW - ins, oy + ins, ins, gridH - ins * 2);
    }

    // Active boundary outline
    const ins = this.wallInset * cellSize;
    ctx.strokeStyle = this.wallInset > 0 ? '#F43F5E' : '#10B981';
    ctx.lineWidth = 2;
    ctx.strokeRect(ox + ins, oy + ins, gridW - ins * 2, gridH - ins * 2);

    // Food orb
    const pulse = 1 + Math.sin(performance.now() * 0.009) * 0.14;
    ctx.save();
    ctx.shadowColor = '#06B6D4';
    ctx.shadowBlur = this.performanceMode ? 0 : 14;
    ctx.fillStyle = '#22D3EE';
    ctx.beginPath();
    ctx.arc(
      ox + (this.food.x + 0.5) * cellSize,
      oy + (this.food.y + 0.5) * cellSize,
      cellSize * 0.34 * pulse,
      0,
      Math.PI * 2
    );
    ctx.fill();
    ctx.restore();

    // Bonus golden fruit
    if (this.bonusFood) {
      ctx.save();
      ctx.shadowColor = '#F59E0B';
      ctx.shadowBlur = this.performanceMode ? 0 : 18;
      ctx.fillStyle = '#FBBF24';
      const bx = ox + (this.bonusFood.x + 0.5) * cellSize;
      const by = oy + (this.bonusFood.y + 0.5) * cellSize;
      ctx.beginPath();
      ctx.arc(bx, by, cellSize * 0.4 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Interpolated smooth snake
    const t = Math.min(1, this.stepAccum / Math.max(0.01, this.stepDuration));
    for (let i = this.snake.length - 1; i >= 0; i--) {
      const curr = this.snake[i];
      const prev = this.prevSnake[i] || curr;
      const ix = prev.x + (curr.x - prev.x) * t;
      const iy = prev.y + (curr.y - prev.y) * t;
      const px = ox + ix * cellSize;
      const py = oy + iy * cellSize;
      const ratio = 1 - i / Math.max(1, this.snake.length);

      ctx.fillStyle = i === 0 ? '#34D399' : `rgba(${Math.round(16 + 18 * ratio)}, ${Math.round(185 + 30 * ratio)}, ${Math.round(129 + 70 * ratio)}, 0.95)`;
      const pad = i === 0 ? 1.5 : 2.5;
      ctx.beginPath();
      ctx.roundRect(px + pad, py + pad, cellSize - pad * 2, cellSize - pad * 2, cellSize * 0.28);
      ctx.fill();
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
