import { soundEngine } from '../engine/audio';
import { VirtualInputAction } from '../types/arcade';
import { BaseCanvasGame } from './BaseCanvasGame';

const COLS = 10;
const ROWS = 20;

interface PieceDef {
  id: string;
  color: string;
  shape: number[][];
}

const PIECES: PieceDef[] = [
  { id: 'I', color: '#06B6D4', shape: [[0,0,0,0],[1,1,1,1],[0,0,0,0],[0,0,0,0]] },
  { id: 'O', color: '#FACC15', shape: [[1,1],[1,1]] },
  { id: 'T', color: '#A855F7', shape: [[0,1,0],[1,1,1],[0,0,0]] },
  { id: 'S', color: '#10B981', shape: [[0,1,1],[1,1,0],[0,0,0]] },
  { id: 'Z', color: '#F43F5E', shape: [[1,1,0],[0,1,1],[0,0,0]] },
  { id: 'J', color: '#3B82F6', shape: [[1,0,0],[1,1,1],[0,0,0]] },
  { id: 'L', color: '#F97316', shape: [[0,0,1],[1,1,1],[0,0,0]] },
];

interface ActivePiece {
  def: PieceDef;
  matrix: number[][];
  x: number;
  y: number;
}

export class NeonTetrisGame extends BaseCanvasGame {
  private board: (string | null)[][] = [];
  private bag: PieceDef[] = [];
  private active!: ActivePiece;
  private holdDef: PieceDef | null = null;
  private holdUsed = false;

  private score = 0;
  private lines = 0;
  private level = 1;
  private dropAccum = 0;
  private softDropping = false;

  protected onInit(): void {
    this.onReset();
  }

  protected onReset(): void {
    this.board = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
    this.bag = [];
    this.holdDef = null;
    this.holdUsed = false;
    this.score = 0;
    this.lines = 0;
    this.level = 1;
    this.dropAccum = 0;
    this.softDropping = false;
    this.refillBag();
    this.spawnNext();
    this.emitHud();
  }

  private emitHud(): void {
    this.callbacks.onHudUpdate({
      score: this.score,
      secondaryLabel: 'Lines',
      secondaryValue: String(this.lines),
      extraText: `Level ${this.level} · Hold: ${this.holdDef ? this.holdDef.id : 'Empty'} (C)`,
    });
  }

  private refillBag(): void {
    while (this.bag.length < 7) {
      const shuffled = [...PIECES].sort(() => Math.random() - 0.5);
      this.bag.push(...shuffled);
    }
  }

  private spawnPiece(def: PieceDef): void {
    const matrix = def.shape.map((r) => [...r]);
    const x = Math.floor((COLS - matrix[0].length) / 2);
    const y = 0;
    this.active = { def, matrix, x, y };
    if (this.collides(matrix, x, y)) {
      soundEngine.crash();
      this.triggerGameOver({
        score: this.score,
        reason: 'Tower stacked past the skyline',
        stats: [
          { label: 'Lines Cleared', value: String(this.lines) },
          { label: 'Level Reached', value: String(this.level) },
        ],
      });
    }
  }

  private spawnNext(): void {
    this.refillBag();
    const next = this.bag.shift()!;
    this.holdUsed = false;
    this.spawnPiece(next);
  }

  private collides(matrix: number[][], px: number, py: number): boolean {
    for (let r = 0; r < matrix.length; r++) {
      for (let c = 0; c < matrix[r].length; c++) {
        if (!matrix[r][c]) continue;
        const nx = px + c;
        const ny = py + r;
        if (nx < 0 || nx >= COLS || ny >= ROWS) return true;
        if (ny >= 0 && this.board[ny][nx]) return true;
      }
    }
    return false;
  }

  private rotateMatrix(m: number[][]): number[][] {
    const n = m.length;
    return Array.from({ length: n }, (_, r) =>
      Array.from({ length: n }, (_, c) => m[n - 1 - c][r])
    );
  }

  private tryMove(dx: number, dy: number): boolean {
    if (!this.collides(this.active.matrix, this.active.x + dx, this.active.y + dy)) {
      this.active.x += dx;
      this.active.y += dy;
      return true;
    }
    return false;
  }

  private tryRotate(): void {
    const rotated = this.rotateMatrix(this.active.matrix);
    const kicks = [0, -1, 1, -2, 2];
    for (const k of kicks) {
      if (!this.collides(rotated, this.active.x + k, this.active.y)) {
        this.active.matrix = rotated;
        this.active.x += k;
        soundEngine.laneSwitch();
        return;
      }
    }
  }

  private hardDrop(): void {
    let dist = 0;
    while (this.tryMove(0, 1)) dist++;
    this.score += dist * 2;
    this.lockPiece();
  }

  private triggerHold(): void {
    if (this.holdUsed) return;
    soundEngine.click();
    const current = this.active.def;
    if (this.holdDef) {
      const swap = this.holdDef;
      this.holdDef = current;
      this.spawnPiece(swap);
    } else {
      this.holdDef = current;
      this.spawnNext();
    }
    this.holdUsed = true;
    this.emitHud();
  }

  private lockPiece(): void {
    const { matrix, x, y, def } = this.active;
    for (let r = 0; r < matrix.length; r++) {
      for (let c = 0; c < matrix[r].length; c++) {
        if (matrix[r][c] && y + r >= 0 && y + r < ROWS) {
          this.board[y + r][x + c] = def.color;
        }
      }
    }

    // Clear full lines
    let cleared = 0;
    for (let r = ROWS - 1; r >= 0; r--) {
      if (this.board[r].every((cell) => cell !== null)) {
        this.board.splice(r, 1);
        this.board.unshift(Array(COLS).fill(null));
        cleared++;
        r++;
      }
    }

    if (cleared > 0) {
      const pts = [0, 100, 300, 500, 800][cleared] * this.level;
      this.score += pts;
      this.lines += cleared;
      this.level = 1 + Math.floor(this.lines / 10);
      if (cleared === 4) soundEngine.powerup();
      else soundEngine.coin(cleared + 1);
    } else {
      soundEngine.tick(false);
    }

    this.spawnNext();
    this.emitHud();
  }

  protected onKeyDown(e: KeyboardEvent): void {
    if (this.status !== 'playing') return;
    const k = e.key;
    if (k === 'ArrowLeft' || k === 'a' || k === 'A') {
      if (this.tryMove(-1, 0)) soundEngine.tick(false);
    } else if (k === 'ArrowRight' || k === 'd' || k === 'D') {
      if (this.tryMove(1, 0)) soundEngine.tick(false);
    } else if (k === 'ArrowUp' || k === 'w' || k === 'W' || k === 'x' || k === 'X') {
      this.tryRotate();
    } else if (k === 'ArrowDown' || k === 's' || k === 'S') {
      this.softDropping = true;
    } else if (k === ' ') {
      this.hardDrop();
    } else if (k === 'c' || k === 'C' || k === 'Shift') {
      this.triggerHold();
    }
  }

  protected onKeyUp(e: KeyboardEvent): void {
    if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') {
      this.softDropping = false;
    }
  }

  protected onSwipe(dir: 'up' | 'down' | 'left' | 'right'): void {
    if (this.status !== 'playing') return;
    if (dir === 'left') this.tryMove(-1, 0);
    else if (dir === 'right') this.tryMove(1, 0);
    else if (dir === 'up') this.tryRotate();
    else if (dir === 'down') this.hardDrop();
  }

  public handleVirtualInput(action: VirtualInputAction, pressed: boolean): void {
    if (action === 'down') {
      this.softDropping = pressed;
      return;
    }
    if (!pressed || this.status !== 'playing') return;
    if (action === 'left') this.tryMove(-1, 0);
    else if (action === 'right') this.tryMove(1, 0);
    else if (action === 'up') this.tryRotate();
    else if (action === 'action') this.hardDrop();
  }

  protected onUpdate(dt: number): void {
    const baseStep = Math.max(0.09, 0.72 - (this.level - 1) * 0.065);
    const interval = this.softDropping ? Math.min(0.055, baseStep) : baseStep;
    this.dropAccum += dt;
    while (this.dropAccum >= interval) {
      this.dropAccum -= interval;
      if (!this.tryMove(0, 1)) {
        this.lockPiece();
        break;
      } else if (this.softDropping) {
        this.score += 1;
      }
    }
  }

  protected onRender(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    ctx.fillStyle = '#070A12';
    ctx.fillRect(0, 0, w, h);

    const cell = Math.max(12, Math.floor(Math.min((h - 24) / ROWS, (w - 170) / COLS)));
    const bw = cell * COLS;
    const bh = cell * ROWS;
    const ox = Math.floor((w - bw) / 2);
    const oy = Math.floor((h - bh) / 2);

    // Well background
    ctx.fillStyle = '#0B1120';
    ctx.fillRect(ox, oy, bw, bh);

    // Subtle grid
    ctx.strokeStyle = 'rgba(148,163,184,0.07)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= COLS; x++) {
      ctx.beginPath();
      ctx.moveTo(ox + x * cell, oy);
      ctx.lineTo(ox + x * cell, oy + bh);
      ctx.stroke();
    }
    for (let y = 0; y <= ROWS; y++) {
      ctx.beginPath();
      ctx.moveTo(ox, oy + y * cell);
      ctx.lineTo(ox + bw, oy + y * cell);
      ctx.stroke();
    }

    const drawBlock = (gx: number, gy: number, color: string, alpha = 1) => {
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.roundRect(ox + gx * cell + 1, oy + gy * cell + 1, cell - 2, cell - 2, 3);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.22)';
      ctx.fillRect(ox + gx * cell + 3, oy + gy * cell + 2, cell - 6, 3);
      ctx.restore();
    };

    // Locked blocks
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const col = this.board[r][c];
        if (col) drawBlock(c, r, col);
      }
    }

    // Ghost landing piece
    let ghostY = this.active.y;
    while (!this.collides(this.active.matrix, this.active.x, ghostY + 1)) ghostY++;
    for (let r = 0; r < this.active.matrix.length; r++) {
      for (let c = 0; c < this.active.matrix[r].length; c++) {
        if (this.active.matrix[r][c]) {
          drawBlock(this.active.x + c, ghostY + r, this.active.def.color, 0.22);
        }
      }
    }

    // Active piece
    for (let r = 0; r < this.active.matrix.length; r++) {
      for (let c = 0; c < this.active.matrix[r].length; c++) {
        if (this.active.matrix[r][c]) {
          drawBlock(this.active.x + c, this.active.y + r, this.active.def.color, 1);
        }
      }
    }

    ctx.strokeStyle = 'rgba(6, 182, 212, 0.45)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(ox, oy, bw, bh);

    // Side previews if space permits
    if (ox > 78) {
      const mini = Math.min(14, Math.floor(cell * 0.65));
      // Hold box (left)
      const hx = ox - 74;
      ctx.fillStyle = '#0C1324';
      ctx.strokeStyle = 'rgba(255,255,255,0.1)';
      ctx.beginPath();
      ctx.roundRect(hx, oy, 64, 68, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#94A3B8';
      ctx.font = '700 10px Outfit, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('HOLD (C)', hx + 32, oy + 14);
      if (this.holdDef) {
        this.drawMiniPiece(ctx, this.holdDef, hx + 32, oy + 42, mini);
      }

      // Next box (right)
      const nx = ox + bw + 10;
      ctx.fillStyle = '#0C1324';
      ctx.beginPath();
      ctx.roundRect(nx, oy, 64, 152, 8);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#94A3B8';
      ctx.fillText('NEXT', nx + 32, oy + 14);
      this.bag.slice(0, 3).forEach((p, i) => {
        this.drawMiniPiece(ctx, p, nx + 32, oy + 42 + i * 42, mini * 0.85);
      });
    }
  }

  private drawMiniPiece(ctx: CanvasRenderingContext2D, def: PieceDef, cx: number, cy: number, s: number): void {
    const sh = def.shape;
    const h = sh.length * s;
    const w = sh[0].length * s;
    ctx.fillStyle = def.color;
    for (let r = 0; r < sh.length; r++) {
      for (let c = 0; c < sh[r].length; c++) {
        if (sh[r][c]) {
          ctx.fillRect(cx - w / 2 + c * s + 1, cy - h / 2 + r * s + 1, s - 2, s - 2);
        }
      }
    }
  }
}
