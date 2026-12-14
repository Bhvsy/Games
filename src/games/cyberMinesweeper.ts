import { soundEngine } from '../engine/audio';
import { BaseCanvasGame } from './BaseCanvasGame';

type Difficulty = 'easy' | 'medium' | 'hard';

interface MineCell {
  mine: boolean;
  revealed: boolean;
  flagged: boolean;
  adj: number;
}

const DIFF_CONFIG: Record<Difficulty, { cols: number; rows: number; mines: number; label: string }> = {
  easy: { cols: 9, rows: 9, mines: 10, label: 'Easy 9×9' },
  medium: { cols: 13, rows: 10, mines: 24, label: 'Medium 13×10' },
  hard: { cols: 16, rows: 11, mines: 40, label: 'Hard 16×11' },
};

const NUM_COLORS = ['', '#38BDF8', '#10B981', '#F43F5E', '#A78BFA', '#F59E0B', '#2DD4BF', '#E2E8F0', '#94A3B8'];

export class CyberMinesweeperGame extends BaseCanvasGame {
  private diff: Difficulty = 'easy';
  private cols = 9;
  private rows = 9;
  private mineCount = 10;

  private grid: MineCell[][] = [];
  private firstClick = true;
  private flagMode = false;
  private elapsedSec = 0;
  private revealedCount = 0;
  private flagsPlaced = 0;

  private diffRects: { id: Difficulty; x: number; y: number; w: number; h: number }[] = [];
  private toolRect = { x: 0, y: 0, w: 0, h: 0 };

  protected onInit(): void {
    this.addListener(this.canvas, 'contextmenu', (e: Event) => {
      e.preventDefault();
      if (this.status !== 'playing') return;
      const me = e as MouseEvent;
      const rect = this.canvas.getBoundingClientRect();
      this.handleBoardClick(me.clientX - rect.left, me.clientY - rect.top, true);
    });
    this.onReset();
  }

  protected onReset(): void {
    const cfg = DIFF_CONFIG[this.diff];
    this.cols = cfg.cols;
    this.rows = cfg.rows;
    this.mineCount = cfg.mines;
    this.firstClick = true;
    this.elapsedSec = 0;
    this.revealedCount = 0;
    this.flagsPlaced = 0;
    this.grid = Array.from({ length: this.rows }, () =>
      Array.from({ length: this.cols }, () => ({
        mine: false,
        revealed: false,
        flagged: false,
        adj: 0,
      }))
    );
    this.emitHud();
  }

  private emitHud(): void {
    const remainingMines = Math.max(0, this.mineCount - this.flagsPlaced);
    const progressScore = this.revealedCount * 10;
    this.callbacks.onHudUpdate({
      score: progressScore,
      secondaryLabel: 'Mines',
      secondaryValue: String(remainingMines),
      extraText: `${Math.floor(this.elapsedSec)}s · ${this.flagMode ? 'FLAG MODE' : 'DIG MODE'}`,
    });
  }

  private seedMines(safeR: number, safeC: number): void {
    let placed = 0;
    while (placed < this.mineCount) {
      const r = Math.floor(Math.random() * this.rows);
      const c = Math.floor(Math.random() * this.cols);
      if (Math.abs(r - safeR) <= 1 && Math.abs(c - safeC) <= 1) continue;
      if (!this.grid[r][c].mine) {
        this.grid[r][c].mine = true;
        placed++;
      }
    }

    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        if (this.grid[r][c].mine) continue;
        let count = 0;
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            const nr = r + dr;
            const nc = c + dc;
            if (nr >= 0 && nr < this.rows && nc >= 0 && nc < this.cols && this.grid[nr][nc].mine) {
              count++;
            }
          }
        }
        this.grid[r][c].adj = count;
      }
    }
  }

  private revealCell(r: number, c: number): void {
    const cell = this.grid[r]?.[c];
    if (!cell || cell.revealed || cell.flagged) return;

    if (this.firstClick) {
      this.firstClick = false;
      this.seedMines(r, c);
    }

    cell.revealed = true;
    if (cell.mine) {
      // Reveal all mines on detonation
      for (const row of this.grid) {
        for (const item of row) {
          if (item.mine) item.revealed = true;
        }
      }
      soundEngine.explosion();
      this.triggerGameOver({
        score: this.revealedCount * 10,
        reason: 'Detonated a hidden cyber-mine',
        stats: [
          { label: 'Safe Cells Cleared', value: String(this.revealedCount) },
          { label: 'Time Elapsed', value: `${Math.floor(this.elapsedSec)}s` },
        ],
      });
      return;
    }

    this.revealedCount++;
    soundEngine.click();

    // Flood fill zeros
    if (cell.adj === 0) {
      const queue: [number, number][] = [[r, c]];
      while (queue.length > 0) {
        const [cr, cc] = queue.shift()!;
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            const nr = cr + dr;
            const nc = cc + dc;
            const nCell = this.grid[nr]?.[nc];
            if (nCell && !nCell.revealed && !nCell.flagged && !nCell.mine) {
              nCell.revealed = true;
              this.revealedCount++;
              if (nCell.adj === 0) queue.push([nr, nc]);
            }
          }
        }
      }
    }

    // Check victory
    const totalSafe = this.cols * this.rows - this.mineCount;
    if (this.revealedCount >= totalSafe) {
      const diffMult = this.diff === 'hard' ? 3 : this.diff === 'medium' ? 2 : 1;
      const timeBonus = Math.max(50, Math.round(600 - this.elapsedSec * 4));
      const finalScore = (totalSafe * 12 + timeBonus) * diffMult;
      soundEngine.levelUp();
      this.triggerGameOver({
        score: finalScore,
        isWin: true,
        reason: `Sector swept clean in ${Math.floor(this.elapsedSec)}s!`,
        stats: [
          { label: 'Difficulty', value: DIFF_CONFIG[this.diff].label },
          { label: 'Clear Time', value: `${Math.floor(this.elapsedSec)}s` },
        ],
      });
    }
    this.emitHud();
  }

  private chordReveal(r: number, c: number): void {
    const cell = this.grid[r]?.[c];
    if (!cell || !cell.revealed || cell.adj === 0) return;
    let flaggedNeighbors = 0;
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (this.grid[r + dr]?.[c + dc]?.flagged) flaggedNeighbors++;
      }
    }
    if (flaggedNeighbors === cell.adj) {
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          const n = this.grid[r + dr]?.[c + dc];
          if (n && !n.revealed && !n.flagged) {
            this.revealCell(r + dr, c + dc);
          }
        }
      }
    }
  }

  private getGridGeo() {
    const topSpace = 56;
    const availW = this.width - 28;
    const availH = this.height - topSpace - 18;
    const cell = Math.max(18, Math.floor(Math.min(availW / this.cols, availH / this.rows, 38)));
    const bw = cell * this.cols;
    const bh = cell * this.rows;
    const ox = Math.floor((this.width - bw) / 2);
    const oy = topSpace + Math.floor((availH - bh) / 2);
    return { cell, bw, bh, ox, oy };
  }

  private handleBoardClick(x: number, y: number, forceFlag: boolean): void {
    const { cell, bw, bh, ox, oy } = this.getGridGeo();
    if (x < ox || x > ox + bw || y < oy || y > oy + bh) return;
    const c = Math.floor((x - ox) / cell);
    const r = Math.floor((y - oy) / cell);
    const item = this.grid[r]?.[c];
    if (!item) return;

    if (forceFlag || this.flagMode) {
      if (!item.revealed) {
        item.flagged = !item.flagged;
        this.flagsPlaced += item.flagged ? 1 : -1;
        soundEngine.tick(item.flagged);
        this.emitHud();
      }
    } else {
      if (item.revealed) {
        this.chordReveal(r, c);
      } else {
        this.revealCell(r, c);
      }
    }
  }

  protected onTap(x: number, y: number): void {
    // Check difficulty buttons
    for (const d of this.diffRects) {
      if (x >= d.x && x <= d.x + d.w && y >= d.y && y <= d.y + d.h) {
        this.diff = d.id;
        soundEngine.click();
        this.onReset();
        return;
      }
    }

    // Check Dig/Flag toggle button
    const t = this.toolRect;
    if (x >= t.x && x <= t.x + t.w && y >= t.y && y <= t.y + t.h) {
      this.flagMode = !this.flagMode;
      soundEngine.click();
      this.emitHud();
      return;
    }

    if (this.status !== 'playing') return;
    this.handleBoardClick(x, y, false);
  }

  protected onUpdate(dt: number): void {
    if (!this.firstClick) {
      this.elapsedSec += dt;
    }
  }

  protected onRender(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    ctx.fillStyle = '#070A12';
    ctx.fillRect(0, 0, w, h);

    // Top bar: Difficulty selector + Dig/Flag mobile toggle
    const diffs: Difficulty[] = ['easy', 'medium', 'hard'];
    const gap = 8;
    const totalW = Math.min(w - 24, 480);
    const btnH = 30;
    const toolW = 112;
    const diffW = (totalW - toolW - gap * 3) / 3;
    const startX = (w - totalW) / 2;
    const yTop = 12;

    this.diffRects = [];
    diffs.forEach((d, i) => {
      const bx = startX + i * (diffW + gap);
      const active = this.diff === d;
      this.diffRects.push({ id: d, x: bx, y: yTop, w: diffW, h: btnH });

      ctx.fillStyle = active ? 'rgba(16, 185, 129, 0.22)' : '#0F172A';
      ctx.strokeStyle = active ? '#10B981' : 'rgba(148, 163, 184, 0.2)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(bx, yTop, diffW, btnH, 7);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = active ? '#ECFDF5' : '#94A3B8';
      ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(d.toUpperCase(), bx + diffW / 2, yTop + btnH / 2);
    });

    // Dig / Flag toggle
    const tx = startX + 3 * (diffW + gap);
    this.toolRect = { x: tx, y: yTop, w: toolW, h: btnH };
    ctx.fillStyle = this.flagMode ? 'rgba(244, 63, 94, 0.24)' : 'rgba(6, 182, 212, 0.2)';
    ctx.strokeStyle = this.flagMode ? '#F43F5E' : '#06B6D4';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(tx, yTop, toolW, btnH, 7);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#F8FAFC';
    ctx.font = '700 11px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(this.flagMode ? 'MODE: FLAG' : 'MODE: DIG', tx + toolW / 2, yTop + btnH / 2);

    // Grid rendering
    const { cell, ox, oy } = this.getGridGeo();
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const item = this.grid[r][c];
        const x = ox + c * cell;
        const y = oy + r * cell;
        const pad = 1.5;

        if (!item.revealed) {
          ctx.fillStyle = '#141E36';
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(x + pad, y + pad, cell - pad * 2, cell - pad * 2, 4);
          ctx.fill();
          ctx.stroke();

          if (item.flagged) {
            ctx.fillStyle = '#F43F5E';
            ctx.beginPath();
            ctx.moveTo(x + cell * 0.36, y + cell * 0.24);
            ctx.lineTo(x + cell * 0.74, y + cell * 0.42);
            ctx.lineTo(x + cell * 0.36, y + cell * 0.58);
            ctx.closePath();
            ctx.fill();
            ctx.fillRect(x + cell * 0.33, y + cell * 0.22, 2, cell * 0.56);
          }
        } else {
          ctx.fillStyle = item.mine ? '#4C0519' : '#0B1020';
          ctx.strokeStyle = 'rgba(148, 163, 184, 0.08)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(x + pad, y + pad, cell - pad * 2, cell - pad * 2, 4);
          ctx.fill();
          ctx.stroke();

          if (item.mine) {
            ctx.fillStyle = '#F43F5E';
            ctx.beginPath();
            ctx.arc(x + cell / 2, y + cell / 2, cell * 0.26, 0, Math.PI * 2);
            ctx.fill();
          } else if (item.adj > 0) {
            ctx.fillStyle = NUM_COLORS[item.adj] || '#F8FAFC';
            ctx.font = `700 ${Math.max(11, Math.round(cell * 0.54))}px "JetBrains Mono", monospace`;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.fillText(String(item.adj), x + cell / 2, y + cell / 2 + 1);
          }
        }
      }
    }
  }
}
