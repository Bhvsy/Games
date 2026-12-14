import { soundEngine } from '../engine/audio';
import { VirtualInputAction } from '../types/arcade';
import { BaseCanvasGame } from './BaseCanvasGame';

// 19x15 classic compact neon labyrinth: #=wall, .=pellet, o=power orb, ' '=empty
const MAZE_TEMPLATE = [
  '###################',
  '#o.......#.......o#',
  '#.##.###.#.###.##.#',
  '#.................#',
  '#.##.#.#####.#.##.#',
  '#....#...#...#....#',
  '####.### # ###.####',
  '   #.#       #.#   ',
  '####.# ## ## #.####',
  '    .  #   #  .    ',
  '####.# ##### #.####',
  '#........#........#',
  '#.##.###.#.###.##.#',
  '#o.#.....P.....#.o#',
  '###################',
];

interface Ghost {
  x: number;
  y: number;
  dx: number;
  dy: number;
  color: string;
  homeX: number;
  homeY: number;
}

export class CyberPacmanGame extends BaseCanvasGame {
  private rows = MAZE_TEMPLATE.length;
  private cols = MAZE_TEMPLATE[0].length;
  private grid: string[][] = [];
  private px = 9;
  private py = 13;
  private dx = 1;
  private dy = 0;
  private wantDx = 1;
  private wantDy = 0;

  private ghosts: Ghost[] = [];
  private frightenedTimer = 0;
  private ghostCombo = 0;
  private score = 0;
  private lives = 3;
  private stage = 1;
  private pelletsLeft = 0;
  private stepAccum = 0;
  private ghostAccum = 0;
  private mouthPhase = 0;

  protected onInit(): void {
    this.onReset();
  }

  protected onReset(): void {
    this.score = 0;
    this.lives = 3;
    this.stage = 1;
    this.loadStage();
  }

  private loadStage(): void {
    this.pelletsLeft = 0;
    this.grid = MAZE_TEMPLATE.map((row, r) =>
      row.split('').map((ch, c) => {
        if (ch === 'P') {
          this.px = c;
          this.py = r;
          return ' ';
        }
        if (ch === '.' || ch === 'o') this.pelletsLeft++;
        return ch;
      })
    );
    this.resetPositions();
    this.emitHud();
  }

  private resetPositions(): void {
    this.px = 9;
    this.py = 13;
    this.dx = 1;
    this.dy = 0;
    this.wantDx = 1;
    this.wantDy = 0;
    this.frightenedTimer = 0;
    this.ghostCombo = 0;
    this.ghosts = [
      { x: 9, y: 7, dx: -1, dy: 0, color: '#F43F5E', homeX: 9, homeY: 9 },
      { x: 8, y: 9, dx: 0, dy: -1, color: '#EC4899', homeX: 8, homeY: 9 },
      { x: 9, y: 9, dx: 0, dy: -1, color: '#06B6D4', homeX: 9, homeY: 9 },
      { x: 10, y: 9, dx: 0, dy: -1, color: '#F97316', homeX: 10, homeY: 9 },
    ];
  }

  private emitHud(): void {
    this.callbacks.onHudUpdate({
      score: this.score,
      lives: this.lives,
      maxLives: 3,
      secondaryLabel: 'Stage',
      secondaryValue: String(this.stage),
      extraText:
        this.frightenedTimer > 0
          ? `POWER MODE ${this.frightenedTimer.toFixed(1)}s`
          : `Dots left: ${this.pelletsLeft}`,
    });
  }

  private isWalkable(x: number, y: number): boolean {
    if (y < 0 || y >= this.rows) return false;
    const wx = (x + this.cols) % this.cols;
    return this.grid[y][wx] !== '#';
  }

  protected onKeyDown(e: KeyboardEvent): void {
    if (this.status !== 'playing') return;
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') { this.wantDx = -1; this.wantDy = 0; }
    else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') { this.wantDx = 1; this.wantDy = 0; }
    else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') { this.wantDx = 0; this.wantDy = -1; }
    else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') { this.wantDx = 0; this.wantDy = 1; }
  }

  protected onSwipe(dir: 'up' | 'down' | 'left' | 'right'): void {
    if (dir === 'left') { this.wantDx = -1; this.wantDy = 0; }
    else if (dir === 'right') { this.wantDx = 1; this.wantDy = 0; }
    else if (dir === 'up') { this.wantDx = 0; this.wantDy = -1; }
    else if (dir === 'down') { this.wantDx = 0; this.wantDy = 1; }
  }

  public handleVirtualInput(action: VirtualInputAction, pressed: boolean): void {
    if (!pressed || this.status !== 'playing') return;
    if (action === 'left') { this.wantDx = -1; this.wantDy = 0; }
    else if (action === 'right') { this.wantDx = 1; this.wantDy = 0; }
    else if (action === 'up') { this.wantDx = 0; this.wantDy = -1; }
    else if (action === 'down') { this.wantDx = 0; this.wantDy = 1; }
  }

  protected onUpdate(dt: number): void {
    this.mouthPhase += dt * 14;
    if (this.frightenedTimer > 0) {
      this.frightenedTimer = Math.max(0, this.frightenedTimer - dt);
    }

    const playerStep = Math.max(0.11, 0.165 - (this.stage - 1) * 0.01);
    this.stepAccum += dt;
    if (this.stepAccum >= playerStep) {
      this.stepAccum -= playerStep;
      if (this.isWalkable(this.px + this.wantDx, this.py + this.wantDy)) {
        this.dx = this.wantDx;
        this.dy = this.wantDy;
      }
      if (this.isWalkable(this.px + this.dx, this.py + this.dy)) {
        this.px = (this.px + this.dx + this.cols) % this.cols;
        this.py += this.dy;
      }
      const cell = this.grid[this.py][this.px];
      if (cell === '.') {
        this.grid[this.py][this.px] = ' ';
        this.score += 10;
        this.pelletsLeft--;
        soundEngine.tick(false);
      } else if (cell === 'o') {
        this.grid[this.py][this.px] = ' ';
        this.score += 50;
        this.pelletsLeft--;
        this.frightenedTimer = 7.0;
        this.ghostCombo = 0;
        soundEngine.powerup();
      }
      if (this.pelletsLeft <= 0) {
        this.stage++;
        this.score += 300;
        soundEngine.levelUp();
        this.loadStage();
        return;
      }
      this.checkCollisions();
      this.emitHud();
    }

    const ghostStep = this.frightenedTimer > 0 ? 0.25 : Math.max(0.135, 0.2 - (this.stage - 1) * 0.012);
    this.ghostAccum += dt;
    if (this.ghostAccum >= ghostStep) {
      this.ghostAccum -= ghostStep;
      this.moveGhosts();
      this.checkCollisions();
    }
  }

  private moveGhosts(): void {
    const dirs = [
      { dx: 1, dy: 0 },
      { dx: -1, dy: 0 },
      { dx: 0, dy: 1 },
      { dx: 0, dy: -1 },
    ];
    for (const g of this.ghosts) {
      const options = dirs.filter(
        (d) => !(d.dx === -g.dx && d.dy === -g.dy) && this.isWalkable(g.x + d.dx, g.y + d.dy)
      );
      const candidates = options.length
        ? options
        : dirs.filter((d) => this.isWalkable(g.x + d.dx, g.y + d.dy));
      if (!candidates.length) continue;

      let chosen = candidates[Math.floor(Math.random() * candidates.length)];
      if (Math.random() < 0.72) {
        candidates.sort((a, b) => {
          const da = Math.hypot(g.x + a.dx - this.px, g.y + a.dy - this.py);
          const db = Math.hypot(g.x + b.dx - this.px, g.y + b.dy - this.py);
          return this.frightenedTimer > 0 ? db - da : da - db;
        });
        chosen = candidates[0];
      }
      g.dx = chosen.dx;
      g.dy = chosen.dy;
      g.x = (g.x + g.dx + this.cols) % this.cols;
      g.y += g.dy;
    }
  }

  private checkCollisions(): void {
    for (const g of this.ghosts) {
      if (g.x === this.px && g.y === this.py) {
        if (this.frightenedTimer > 0) {
          this.ghostCombo++;
          const bonus = 200 * Math.pow(2, Math.min(3, this.ghostCombo - 1));
          this.score += bonus;
          g.x = g.homeX;
          g.y = g.homeY;
          soundEngine.coin(this.ghostCombo + 2);
          this.emitHud();
        } else {
          this.lives--;
          soundEngine.crash();
          if (this.lives <= 0) {
            this.triggerGameOver({
              score: this.score,
              reason: 'Caught by the cyber-phantoms',
              stats: [
                { label: 'Stage Reached', value: String(this.stage) },
                { label: 'Score', value: String(this.score) },
              ],
            });
            return;
          }
          this.resetPositions();
          this.emitHud();
          return;
        }
      }
    }
  }

  protected onRender(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    ctx.fillStyle = '#070A12';
    ctx.fillRect(0, 0, w, h);

    const cell = Math.max(12, Math.floor(Math.min((w - 24) / this.cols, (h - 24) / this.rows)));
    const bw = cell * this.cols;
    const bh = cell * this.rows;
    const ox = Math.floor((w - bw) / 2);
    const oy = Math.floor((h - bh) / 2);

    // Draw maze
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const ch = this.grid[r][c];
        const x = ox + c * cell;
        const y = oy + r * cell;
        if (ch === '#') {
          ctx.fillStyle = '#111D38';
          ctx.strokeStyle = 'rgba(6, 182, 212, 0.45)';
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.roundRect(x + 1, y + 1, cell - 2, cell - 2, 4);
          ctx.fill();
          ctx.stroke();
        } else if (ch === '.') {
          ctx.fillStyle = '#FDE68A';
          ctx.beginPath();
          ctx.arc(x + cell / 2, y + cell / 2, Math.max(2, cell * 0.13), 0, Math.PI * 2);
          ctx.fill();
        } else if (ch === 'o') {
          const pulse = 1 + Math.sin(performance.now() * 0.01) * 0.22;
          ctx.fillStyle = '#22D3EE';
          ctx.beginPath();
          ctx.arc(x + cell / 2, y + cell / 2, cell * 0.28 * pulse, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }

    // Draw Pac runner
    const pcx = ox + (this.px + 0.5) * cell;
    const pcy = oy + (this.py + 0.5) * cell;
    const angle = Math.atan2(this.dy, this.dx);
    const mouth = 0.25 + Math.abs(Math.sin(this.mouthPhase)) * 0.45;
    ctx.save();
    ctx.fillStyle = '#FACC15';
    ctx.beginPath();
    ctx.moveTo(pcx, pcy);
    ctx.arc(pcx, pcy, cell * 0.42, angle + mouth, angle + Math.PI * 2 - mouth);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Draw Ghosts
    for (const g of this.ghosts) {
      const gx = ox + (g.x + 0.5) * cell;
      const gy = oy + (g.y + 0.5) * cell;
      const r = cell * 0.4;
      ctx.fillStyle = this.frightenedTimer > 0 ? '#2563EB' : g.color;
      ctx.beginPath();
      ctx.arc(gx, gy - r * 0.1, r, Math.PI, 0);
      ctx.lineTo(gx + r, gy + r * 0.85);
      ctx.lineTo(gx - r, gy + r * 0.85);
      ctx.closePath();
      ctx.fill();

      // Eyes
      ctx.fillStyle = '#F8FAFC';
      ctx.beginPath();
      ctx.arc(gx - r * 0.32, gy - r * 0.15, r * 0.22, 0, Math.PI * 2);
      ctx.arc(gx + r * 0.32, gy - r * 0.15, r * 0.22, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}
