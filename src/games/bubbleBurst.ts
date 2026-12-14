import { soundEngine } from '../engine/audio';
import { BaseCanvasGame } from './BaseCanvasGame';

const BUBBLE_COLORS = ['#22d3ee', '#f472b6', '#34d399', '#fbbf24', '#a78bfa'];
const COLS = 10;
const MAX_ROWS = 12;

interface ShotBubble {
  x: number;
  y: number;
  vx: number;
  vy: number;
  color: number;
}

export class BubbleBurstGame extends BaseCanvasGame {
  private grid: number[][] = [];
  private currentColor = 0;
  private nextColor = 1;
  private aimAngle = -Math.PI / 2;
  private shot: ShotBubble | null = null;
  private score = 0;
  private shotsFired = 0;
  private startTime = 0;

  private radius = 16;
  private boardLeft = 0;
  private boardTop = 24;
  private boardWidth = 320;
  private launcherX = 200;
  private launcherY = 380;

  protected onInit(): void {
    this.onReset();
  }

  protected onReset(): void {
    this.grid = Array.from({ length: MAX_ROWS }, () => Array(COLS).fill(-1));
    for (let r = 0; r < 5; r++) {
      for (let c = 0; c < this.colsInRow(r); c++) {
        this.grid[r][c] = Math.floor(Math.random() * BUBBLE_COLORS.length);
      }
    }
    this.currentColor = Math.floor(Math.random() * BUBBLE_COLORS.length);
    this.nextColor = Math.floor(Math.random() * BUBBLE_COLORS.length);
    this.aimAngle = -Math.PI / 2;
    this.shot = null;
    this.score = 0;
    this.shotsFired = 0;
    this.startTime = performance.now();
    this.syncHud();
  }

  private colsInRow(r: number): number {
    return r % 2 === 0 ? COLS : COLS - 1;
  }

  private syncHud(): void {
    this.callbacks.onHudUpdate({
      score: this.score,
      secondaryLabel: 'Shots',
      secondaryValue: String(this.shotsFired),
      extraText: 'Match 3+ Bubbles',
    });
  }

  private computeLayout(w: number, h: number): void {
    this.radius = Math.max(12, Math.min(20, Math.floor((w - 40) / (COLS * 2 + 1)), Math.floor((h - 90) / 20)));
    this.boardWidth = this.radius * 2 * COLS;
    this.boardLeft = (w - this.boardWidth) / 2;
    this.boardTop = 22;
    this.launcherX = w / 2;
    this.launcherY = h - 34;
  }

  private cellCenter(r: number, c: number): { x: number; y: number } {
    const offset = r % 2 === 1 ? this.radius : 0;
    return {
      x: this.boardLeft + this.radius + offset + c * this.radius * 2,
      y: this.boardTop + this.radius + r * this.radius * 1.74,
    };
  }

  private fireShot(): void {
    if (this.status !== 'playing' || this.shot) return;
    const speed = 640;
    this.shot = {
      x: this.launcherX,
      y: this.launcherY,
      vx: Math.cos(this.aimAngle) * speed,
      vy: Math.sin(this.aimAngle) * speed,
      color: this.currentColor,
    };
    this.currentColor = this.nextColor;
    this.nextColor = Math.floor(Math.random() * BUBBLE_COLORS.length);
    this.shotsFired++;
    soundEngine.laser();
    this.syncHud();
  }

  private neighbors(r: number, c: number): [number, number][] {
    const even = r % 2 === 0;
    const deltas = even
      ? [[-1, -1], [-1, 0], [0, -1], [0, 1], [1, -1], [1, 0]]
      : [[-1, 0], [-1, 1], [0, -1], [0, 1], [1, 0], [1, 1]];
    const res: [number, number][] = [];
    for (const [dr, dc] of deltas) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < MAX_ROWS && nc >= 0 && nc < this.colsInRow(nr)) {
        res.push([nr, nc]);
      }
    }
    return res;
  }

  private snapShot(): void {
    if (!this.shot) return;
    const s = this.shot;
    this.shot = null;

    // Find closest empty grid cell
    let bestR = 0;
    let bestC = 0;
    let bestDist = Infinity;
    for (let r = 0; r < MAX_ROWS; r++) {
      for (let c = 0; c < this.colsInRow(r); c++) {
        if (this.grid[r][c] !== -1) continue;
        const pos = this.cellCenter(r, c);
        const d = Math.hypot(pos.x - s.x, pos.y - s.y);
        if (d < bestDist) {
          bestDist = d;
          bestR = r;
          bestC = c;
        }
      }
    }
    this.grid[bestR][bestC] = s.color;

    // BFS same color cluster
    const visited = new Set<string>();
    const cluster: [number, number][] = [];
    const queue: [number, number][] = [[bestR, bestC]];
    visited.add(`${bestR},${bestC}`);

    while (queue.length > 0) {
      const [cr, cc] = queue.shift()!;
      cluster.push([cr, cc]);
      for (const [nr, nc] of this.neighbors(cr, cc)) {
        const key = `${nr},${nc}`;
        if (!visited.has(key) && this.grid[nr][nc] === s.color) {
          visited.add(key);
          queue.push([nr, nc]);
        }
      }
    }

    if (cluster.length >= 3) {
      for (const [pr, pc] of cluster) this.grid[pr][pc] = -1;
      let dropped = 0;

      // Drop floating clusters not connected to top row
      const anchored = new Set<string>();
      const aq: [number, number][] = [];
      for (let c = 0; c < this.colsInRow(0); c++) {
        if (this.grid[0][c] !== -1) {
          anchored.add(`0,${c}`);
          aq.push([0, c]);
        }
      }
      while (aq.length > 0) {
        const [ar, ac] = aq.shift()!;
        for (const [nr, nc] of this.neighbors(ar, ac)) {
          const key = `${nr},${nc}`;
          if (!anchored.has(key) && this.grid[nr][nc] !== -1) {
            anchored.add(key);
            aq.push([nr, nc]);
          }
        }
      }
      for (let r = 0; r < MAX_ROWS; r++) {
        for (let c = 0; c < this.colsInRow(r); c++) {
          if (this.grid[r][c] !== -1 && !anchored.has(`${r},${c}`)) {
            this.grid[r][c] = -1;
            dropped++;
          }
        }
      }

      this.score += cluster.length * 40 + dropped * 75;
      soundEngine.coin(cluster.length + dropped);
    } else {
      soundEngine.tick(false);
    }

    // Add a new ceiling row every 6 shots
    if (this.shotsFired % 6 === 0) {
      for (let r = MAX_ROWS - 1; r > 0; r--) {
        const cols = this.colsInRow(r);
        for (let c = 0; c < cols; c++) {
          this.grid[r][c] = c < this.colsInRow(r - 1) ? this.grid[r - 1][c] : -1;
        }
      }
      for (let c = 0; c < this.colsInRow(0); c++) {
        this.grid[0][c] = Math.floor(Math.random() * BUBBLE_COLORS.length);
      }
    }

    // Check clear or overflow
    const anyLeft = this.grid.some((row) => row.some((v) => v !== -1));
    if (!anyLeft) {
      this.score += 800;
      soundEngine.levelUp();
      this.syncHud();
      for (let r = 0; r < 4; r++) {
        for (let c = 0; c < this.colsInRow(r); c++) {
          this.grid[r][c] = Math.floor(Math.random() * BUBBLE_COLORS.length);
        }
      }
      return;
    }

    const overflow = this.grid[MAX_ROWS - 1].some((v) => v !== -1);
    this.syncHud();
    if (overflow) {
      soundEngine.crash();
      this.triggerGameOver({
        score: this.score,
        isWin: this.score >= 1500,
        reason: `Bubbles reached the safety floor after ${this.shotsFired} shots.`,
        stats: [{ label: 'Shots Fired', value: String(this.shotsFired) }],
      });
    }
  }

  private updateAimFromPoint(x: number, y: number): void {
    const angle = Math.atan2(y - this.launcherY, x - this.launcherX);
    this.aimAngle = Math.max(-Math.PI + 0.16, Math.min(-0.16, angle));
  }

  protected onPointerMove(x: number, y: number): void {
    if (this.status !== 'playing') return;
    this.updateAimFromPoint(x, y);
  }

  protected onTap(x: number, y: number): void {
    if (this.status !== 'playing') return;
    this.updateAimFromPoint(x, y);
    this.fireShot();
  }

  protected onKeyDown(e: KeyboardEvent): void {
    if (this.status !== 'playing') return;
    if (e.key === 'ArrowLeft' || e.key === 'a') this.aimAngle = Math.max(-Math.PI + 0.16, this.aimAngle - 0.1);
    else if (e.key === 'ArrowRight' || e.key === 'd') this.aimAngle = Math.min(-0.16, this.aimAngle + 0.1);
    else if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowUp') this.fireShot();
  }

  protected onUpdate(dt: number): void {
    this.computeLayout(this.width, this.height);
    if (!this.shot) return;

    const s = this.shot;
    s.x += s.vx * dt;
    s.y += s.vy * dt;

    if (s.x - this.radius < this.boardLeft) {
      s.x = this.boardLeft + this.radius;
      s.vx = Math.abs(s.vx);
      soundEngine.tick(false);
    } else if (s.x + this.radius > this.boardLeft + this.boardWidth) {
      s.x = this.boardLeft + this.boardWidth - this.radius;
      s.vx = -Math.abs(s.vx);
      soundEngine.tick(false);
    }

    if (s.y - this.radius <= this.boardTop) {
      this.snapShot();
      return;
    }

    for (let r = 0; r < MAX_ROWS; r++) {
      for (let c = 0; c < this.colsInRow(r); c++) {
        if (this.grid[r][c] === -1) continue;
        const pos = this.cellCenter(r, c);
        if (Math.hypot(pos.x - s.x, pos.y - s.y) <= this.radius * 1.88) {
          this.snapShot();
          return;
        }
      }
    }
  }

  protected onRender(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    this.computeLayout(w, h);

    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#070b18');
    bg.addColorStop(1, '#101a35');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Arena walls
    ctx.fillStyle = 'rgba(11, 18, 36, 0.72)';
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
    ctx.lineWidth = 1.5;
    ctx.fillRect(this.boardLeft, this.boardTop, this.boardWidth, h - this.boardTop - 10);
    ctx.strokeRect(this.boardLeft, this.boardTop, this.boardWidth, h - this.boardTop - 10);

    // Danger line
    const dangerY = this.boardTop + (MAX_ROWS - 1) * this.radius * 1.74;
    ctx.setLineDash([6, 6]);
    ctx.strokeStyle = 'rgba(244, 63, 94, 0.45)';
    ctx.beginPath();
    ctx.moveTo(this.boardLeft, dangerY);
    ctx.lineTo(this.boardLeft + this.boardWidth, dangerY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Dotted aim preview with wall bounce
    if (!this.shot) {
      ctx.save();
      ctx.strokeStyle = 'rgba(103, 232, 249, 0.55)';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 7]);
      ctx.beginPath();
      let px = this.launcherX;
      let py = this.launcherY;
      let dx = Math.cos(this.aimAngle);
      let dy = Math.sin(this.aimAngle);
      ctx.moveTo(px, py);
      for (let step = 0; step < 34; step++) {
        px += dx * 12;
        py += dy * 12;
        if (px < this.boardLeft + this.radius) {
          px = this.boardLeft + this.radius;
          dx = Math.abs(dx);
        } else if (px > this.boardLeft + this.boardWidth - this.radius) {
          px = this.boardLeft + this.boardWidth - this.radius;
          dx = -Math.abs(dx);
        }
        ctx.lineTo(px, py);
        if (py < this.boardTop + this.radius) break;
      }
      ctx.stroke();
      ctx.restore();
    }

    // Grid bubbles
    for (let r = 0; r < MAX_ROWS; r++) {
      for (let c = 0; c < this.colsInRow(r); c++) {
        const colIdx = this.grid[r][c];
        if (colIdx === -1) continue;
        const pos = this.cellCenter(r, c);
        this.drawBubble(ctx, pos.x, pos.y, this.radius - 1, BUBBLE_COLORS[colIdx]);
      }
    }

    // Active projectile
    if (this.shot) {
      this.drawBubble(ctx, this.shot.x, this.shot.y, this.radius - 1, BUBBLE_COLORS[this.shot.color]);
    }

    // Launcher & next bubble
    this.drawBubble(ctx, this.launcherX, this.launcherY, this.radius, BUBBLE_COLORS[this.currentColor]);
    this.drawBubble(ctx, this.launcherX + this.radius * 3.1, this.launcherY + 6, this.radius * 0.65, BUBBLE_COLORS[this.nextColor]);
  }

  private drawBubble(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color: string): void {
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.42)';
    ctx.beginPath();
    ctx.arc(x - r * 0.3, y - r * 0.3, r * 0.28, 0, Math.PI * 2);
    ctx.fill();
  }
}
