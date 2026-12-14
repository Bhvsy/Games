import { soundEngine } from '../engine/audio';
import { BaseCanvasGame } from './BaseCanvasGame';

const ROWS = 6;
const COLS = 7;

interface FallingDisc {
  col: number;
  targetRow: number;
  y: number;
  vy: number;
  player: 1 | 2;
}

export class ConnectFourGame extends BaseCanvasGame {
  private grid: number[][] = [];
  private currentPlayer: 1 | 2 = 1;
  private mode: 'ai' | '2p' = 'ai';
  private hoverCol = 3;
  private falling: FallingDisc | null = null;
  private winCells: [number, number][] = [];
  private score = 0;
  private wins = 0;
  private startTime = 0;
  private boardRect = { x: 0, y: 0, w: 350, h: 300, cell: 50 };
  private modeBtn = { x: 0, y: 0, w: 120, h: 24 };
  private roundEnding = false;

  protected onInit(): void {
    this.onReset();
  }

  protected onReset(): void {
    this.score = 0;
    this.wins = 0;
    this.startTime = performance.now();
    this.resetBoard();
  }

  private resetBoard(): void {
    this.grid = Array.from({ length: ROWS }, () => Array(COLS).fill(0));
    this.currentPlayer = 1;
    this.falling = null;
    this.winCells = [];
    this.roundEnding = false;
    this.syncHud();
  }

  private syncHud(): void {
    this.callbacks.onHudUpdate({
      score: this.score,
      secondaryLabel: 'Wins',
      secondaryValue: String(this.wins),
      extraText: this.mode === 'ai' ? 'VS Tactical AI' : '2 Players Local',
    });
  }

  private getOpenRow(b: number[][], col: number): number {
    for (let r = ROWS - 1; r >= 0; r--) {
      if (b[r][col] === 0) return r;
    }
    return -1;
  }

  private findWin(b: number[][], p: number): [number, number][] | null {
    const dirs = [
      [0, 1],
      [1, 0],
      [1, 1],
      [1, -1],
    ];
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (b[r][c] !== p) continue;
        for (const [dr, dc] of dirs) {
          const cells: [number, number][] = [[r, c]];
          for (let k = 1; k < 4; k++) {
            const nr = r + dr * k;
            const nc = c + dc * k;
            if (nr >= 0 && nr < ROWS && nc >= 0 && nc < COLS && b[nr][nc] === p) {
              cells.push([nr, nc]);
            } else break;
          }
          if (cells.length === 4) return cells;
        }
      }
    }
    return null;
  }

  private scoreWindow(w: number[], p: number): number {
    const opp = p === 2 ? 1 : 2;
    const pCount = w.filter((v) => v === p).length;
    const oCount = w.filter((v) => v === opp).length;
    const eCount = w.filter((v) => v === 0).length;
    if (pCount === 4) return 10000;
    if (pCount === 3 && eCount === 1) return 14;
    if (pCount === 2 && eCount === 2) return 4;
    if (oCount === 3 && eCount === 1) return -18;
    return 0;
  }

  private evaluate(b: number[][]): number {
    let sc = 0;
    for (let r = 0; r < ROWS; r++) {
      if (b[r][3] === 2) sc += 6;
    }
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c <= COLS - 4; c++) {
        sc += this.scoreWindow([b[r][c], b[r][c + 1], b[r][c + 2], b[r][c + 3]], 2);
      }
    }
    for (let c = 0; c < COLS; c++) {
      for (let r = 0; r <= ROWS - 4; r++) {
        sc += this.scoreWindow([b[r][c], b[r + 1][c], b[r + 2][c], b[r + 3][c]], 2);
      }
    }
    for (let r = 0; r <= ROWS - 4; r++) {
      for (let c = 0; c <= COLS - 4; c++) {
        sc += this.scoreWindow([b[r][c], b[r + 1][c + 1], b[r + 2][c + 2], b[r + 3][c + 3]], 2);
        sc += this.scoreWindow([b[r + 3][c], b[r + 2][c + 1], b[r + 1][c + 2], b[r][c + 3]], 2);
      }
    }
    return sc;
  }

  private minimax(
    b: number[][],
    depth: number,
    alpha: number,
    beta: number,
    maximizing: boolean
  ): { col: number; score: number } {
    if (this.findWin(b, 2)) return { col: -1, score: 100000 + depth };
    if (this.findWin(b, 1)) return { col: -1, score: -100000 - depth };
    const validCols = [3, 2, 4, 1, 5, 0, 6].filter((c) => this.getOpenRow(b, c) !== -1);
    if (validCols.length === 0) return { col: -1, score: 0 };
    if (depth === 0) return { col: validCols[0], score: this.evaluate(b) };

    if (maximizing) {
      let best = { col: validCols[0], score: -Infinity };
      for (const col of validCols) {
        const row = this.getOpenRow(b, col);
        b[row][col] = 2;
        const res = this.minimax(b, depth - 1, alpha, beta, false);
        b[row][col] = 0;
        if (res.score > best.score) best = { col, score: res.score };
        alpha = Math.max(alpha, best.score);
        if (alpha >= beta) break;
      }
      return best;
    } else {
      let best = { col: validCols[0], score: Infinity };
      for (const col of validCols) {
        const row = this.getOpenRow(b, col);
        b[row][col] = 1;
        const res = this.minimax(b, depth - 1, alpha, beta, true);
        b[row][col] = 0;
        if (res.score < best.score) best = { col, score: res.score };
        beta = Math.min(beta, best.score);
        if (alpha >= beta) break;
      }
      return best;
    }
  }

  private dropInCol(col: number): void {
    if (this.status !== 'playing' || this.falling || this.roundEnding) return;
    if (col < 0 || col >= COLS) return;
    const row = this.getOpenRow(this.grid, col);
    if (row === -1) return;

    this.falling = {
      col,
      targetRow: row,
      y: -0.6,
      vy: 0,
      player: this.currentPlayer,
    };
    soundEngine.tick(true);
  }

  private finishDrop(d: FallingDisc): void {
    this.grid[d.targetRow][d.col] = d.player;
    this.falling = null;
    soundEngine.brickHit(d.player === 1 ? 4 : 1);

    const win = this.findWin(this.grid, d.player);
    if (win) {
      this.winCells = win;
      this.roundEnding = true;
      if (d.player === 1) {
        this.wins++;
        this.score += 350 + this.wins * 50;
        soundEngine.levelUp();
        this.syncHud();
        this.safeTimeout(() => this.resetBoard(), 1400);
      } else if (this.mode === '2p') {
        soundEngine.powerup();
        this.safeTimeout(() => this.resetBoard(), 1400);
      } else {
        soundEngine.crash();
        this.safeTimeout(() => {
          this.triggerGameOver({
            score: this.score,
            isWin: this.wins > 0,
            reason: `AI connected four! Total victories: ${this.wins}.`,
            stats: [{ label: 'Victories', value: String(this.wins) }],
          });
        }, 1200);
      }
      return;
    }

    const boardFull = this.grid[0].every((v) => v !== 0);
    if (boardFull) {
      this.roundEnding = true;
      this.score += 100;
      this.syncHud();
      this.safeTimeout(() => this.resetBoard(), 1100);
      return;
    }

    this.currentPlayer = this.currentPlayer === 1 ? 2 : 1;
    if (this.mode === 'ai' && this.currentPlayer === 2) {
      this.safeTimeout(() => {
        if (this.status !== 'playing' || this.currentPlayer !== 2 || this.roundEnding) return;
        const copy = this.grid.map((r) => [...r]);
        const best = this.minimax(copy, 4, -Infinity, Infinity, true);
        if (best.col >= 0) this.dropInCol(best.col);
      }, 240);
    }
  }

  protected onKeyDown(e: KeyboardEvent): void {
    if (this.status !== 'playing') return;
    if (this.mode === 'ai' && this.currentPlayer === 2) return;
    if (e.key >= '1' && e.key <= '7') {
      this.dropInCol(Number(e.key) - 1);
    } else if (e.key === 'ArrowLeft' || e.key === 'a') {
      this.hoverCol = (this.hoverCol + COLS - 1) % COLS;
    } else if (e.key === 'ArrowRight' || e.key === 'd') {
      this.hoverCol = (this.hoverCol + 1) % COLS;
    } else if (e.key === ' ' || e.key === 'Enter' || e.key === 'ArrowDown') {
      this.dropInCol(this.hoverCol);
    }
  }

  protected onPointerMove(x: number): void {
    const b = this.boardRect;
    if (x >= b.x && x <= b.x + b.w) {
      this.hoverCol = Math.min(COLS - 1, Math.max(0, Math.floor((x - b.x) / b.cell)));
    }
  }

  protected onTap(x: number, y: number): void {
    if (this.status !== 'playing') return;

    if (
      x >= this.modeBtn.x &&
      x <= this.modeBtn.x + this.modeBtn.w &&
      y >= this.modeBtn.y &&
      y <= this.modeBtn.y + this.modeBtn.h
    ) {
      this.mode = this.mode === 'ai' ? '2p' : 'ai';
      soundEngine.click();
      this.resetBoard();
      return;
    }

    if (this.mode === 'ai' && this.currentPlayer === 2) return;
    const b = this.boardRect;
    if (x >= b.x && x <= b.x + b.w) {
      const col = Math.min(COLS - 1, Math.max(0, Math.floor((x - b.x) / b.cell)));
      this.hoverCol = col;
      this.dropInCol(col);
    }
  }

  protected onUpdate(dt: number): void {
    if (this.falling) {
      this.falling.vy += 38 * dt;
      this.falling.y += this.falling.vy * dt;
      if (this.falling.y >= this.falling.targetRow) {
        this.finishDrop(this.falling);
      }
    }
  }

  protected onRender(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#070b17');
    bg.addColorStop(1, '#101933');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Mode toggle button
    this.modeBtn = { x: w - 134, y: 10, w: 120, h: 24 };
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(this.modeBtn.x, this.modeBtn.y, this.modeBtn.w, this.modeBtn.h, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#67e8f9';
    ctx.font = '700 11px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(this.mode === 'ai' ? 'MODE: VS AI' : 'MODE: 2 PLAYERS', this.modeBtn.x + 60, this.modeBtn.y + 12);

    // Turn indicator
    ctx.fillStyle = this.currentPlayer === 1 ? '#22d3ee' : '#f43f5e';
    ctx.font = '700 13px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(
      this.currentPlayer === 1 ? 'CYAN TURN' : this.mode === 'ai' ? 'AI THINKING...' : 'MAGENTA TURN',
      16,
      22
    );

    const cell = Math.max(28, Math.min(Math.floor((w - 36) / COLS), Math.floor((h - 90) / ROWS), 58));
    const bw = cell * COLS;
    const bh = cell * ROWS;
    const bx = (w - bw) / 2;
    const by = 64 + Math.max(0, (h - 76 - bh) / 2);
    this.boardRect = { x: bx, y: by, w: bw, h: bh, cell };

    // Hover preview disc
    if (!this.falling && !this.roundEnding && !(this.mode === 'ai' && this.currentPlayer === 2)) {
      const px = bx + this.hoverCol * cell + cell / 2;
      const py = by - cell * 0.48;
      ctx.fillStyle = this.currentPlayer === 1 ? '#22d3ee' : '#f43f5e';
      ctx.beginPath();
      ctx.arc(px, py, cell * 0.36, 0, Math.PI * 2);
      ctx.fill();
    }

    // Board frame
    ctx.fillStyle = '#13203d';
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(bx - 6, by - 6, bw + 12, bh + 12, 14);
    ctx.fill();
    ctx.stroke();

    // Falling disc behind grid mask
    if (this.falling) {
      const fx = bx + this.falling.col * cell + cell / 2;
      const fy = by + this.falling.y * cell + cell / 2;
      ctx.fillStyle = this.falling.player === 1 ? '#22d3ee' : '#f43f5e';
      ctx.beginPath();
      ctx.arc(fx, fy, cell * 0.39, 0, Math.PI * 2);
      ctx.fill();
    }

    // Slots & settled discs
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const cx = bx + c * cell + cell / 2;
        const cy = by + r * cell + cell / 2;
        const v = this.grid[r][c];
        const isWin = this.winCells.some(([wr, wc]) => wr === r && wc === c);

        ctx.fillStyle = v === 0 ? '#070b17' : v === 1 ? '#22d3ee' : '#f43f5e';
        ctx.beginPath();
        ctx.arc(cx, cy, cell * 0.39, 0, Math.PI * 2);
        ctx.fill();

        if (isWin) {
          ctx.strokeStyle = '#fde047';
          ctx.lineWidth = 3.5;
          ctx.beginPath();
          ctx.arc(cx, cy, cell * 0.42, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    }
  }
}
