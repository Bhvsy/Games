import { soundEngine } from '../engine/audio';
import { VirtualInputAction } from '../types/arcade';
import { BaseCanvasGame } from './BaseCanvasGame';

interface UndoSnapshot {
  grid: number[][];
  score: number;
}

const TILE_PALETTE: Record<number, { bg: string; fg: string }> = {
  0: { bg: '#0F172A', fg: '#0F172A' },
  2: { bg: '#162038', fg: '#E2E8F0' },
  4: { bg: '#1B2A4A', fg: '#BAE6FD' },
  8: { bg: '#0E7490', fg: '#F8FAFC' },
  16: { bg: '#0891B2', fg: '#F8FAFC' },
  32: { bg: '#2563EB', fg: '#F8FAFC' },
  64: { bg: '#4F46E5', fg: '#F8FAFC' },
  128: { bg: '#7C3AED', fg: '#F8FAFC' },
  256: { bg: '#9333EA', fg: '#F8FAFC' },
  512: { bg: '#C026D3', fg: '#F8FAFC' },
  1024: { bg: '#DB2777', fg: '#F8FAFC' },
  2048: { bg: '#F59E0B', fg: '#070A12' },
};

export class Neon2048Game extends BaseCanvasGame {
  private grid: number[][] = [];
  private popScale: number[][] = [];
  private score = 0;
  private undoUsed = false;
  private snapshot: UndoSnapshot | null = null;
  private moves = 0;
  private undoRect = { x: 0, y: 0, w: 0, h: 0 };

  protected onInit(): void {
    this.onReset();
  }

  protected onReset(): void {
    this.grid = Array.from({ length: 4 }, () => [0, 0, 0, 0]);
    this.popScale = Array.from({ length: 4 }, () => [1, 1, 1, 1]);
    this.score = 0;
    this.moves = 0;
    this.undoUsed = false;
    this.snapshot = null;
    this.spawnTile();
    this.spawnTile();
    this.emitHud();
  }

  private emitHud(): void {
    const maxTile = Math.max(...this.grid.flat());
    this.callbacks.onHudUpdate({
      score: this.score,
      secondaryLabel: 'Max Tile',
      secondaryValue: String(maxTile),
      extraText: this.undoUsed ? 'Undo used' : '1 Undo ready (Z)',
    });
  }

  private spawnTile(): void {
    const empty: [number, number][] = [];
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        if (this.grid[r][c] === 0) empty.push([r, c]);
      }
    }
    if (empty.length === 0) return;
    const [r, c] = empty[Math.floor(Math.random() * empty.length)];
    this.grid[r][c] = Math.random() < 0.9 ? 2 : 4;
    this.popScale[r][c] = 0.25;
  }

  private cloneGrid(g: number[][]): number[][] {
    return g.map((row) => [...row]);
  }

  private triggerUndo(): void {
    if (this.undoUsed || !this.snapshot || this.status !== 'playing') return;
    this.grid = this.cloneGrid(this.snapshot.grid);
    this.score = this.snapshot.score;
    this.undoUsed = true;
    this.snapshot = null;
    soundEngine.slide();
    this.emitHud();
  }

  private move(dir: 'left' | 'right' | 'up' | 'down'): void {
    if (this.status !== 'playing') return;
    const prevGrid = this.cloneGrid(this.grid);
    const prevScore = this.score;

    let moved = false;
    let highestMerge = 0;

    const slideLine = (line: number[]): { next: number[]; mergedAt: number[] } => {
      const compact = line.filter((v) => v !== 0);
      const out: number[] = [];
      const mergedAt: number[] = [];
      let i = 0;
      while (i < compact.length) {
        if (i + 1 < compact.length && compact[i] === compact[i + 1]) {
          const val = compact[i] * 2;
          out.push(val);
          mergedAt.push(out.length - 1);
          this.score += val;
          highestMerge = Math.max(highestMerge, val);
          i += 2;
        } else {
          out.push(compact[i]);
          i += 1;
        }
      }
      while (out.length < 4) out.push(0);
      return { next: out, mergedAt };
    };

    if (dir === 'left' || dir === 'right') {
      for (let r = 0; r < 4; r++) {
        const line = dir === 'left' ? [...this.grid[r]] : [...this.grid[r]].reverse();
        const { next, mergedAt } = slideLine(line);
        const finalLine = dir === 'left' ? next : next.reverse();
        for (let c = 0; c < 4; c++) {
          if (this.grid[r][c] !== finalLine[c]) moved = true;
          this.grid[r][c] = finalLine[c];
        }
        for (const mIdx of mergedAt) {
          const c = dir === 'left' ? mIdx : 3 - mIdx;
          this.popScale[r][c] = 1.24;
        }
      }
    } else {
      for (let c = 0; c < 4; c++) {
        const col = [0, 1, 2, 3].map((r) => this.grid[r][c]);
        const line = dir === 'up' ? col : [...col].reverse();
        const { next, mergedAt } = slideLine(line);
        const finalCol = dir === 'up' ? next : next.reverse();
        for (let r = 0; r < 4; r++) {
          if (this.grid[r][c] !== finalCol[r]) moved = true;
          this.grid[r][c] = finalCol[r];
        }
        for (const mIdx of mergedAt) {
          const r = dir === 'up' ? mIdx : 3 - mIdx;
          this.popScale[r][c] = 1.24;
        }
      }
    }

    if (!moved) return;

    if (!this.undoUsed) {
      this.snapshot = { grid: prevGrid, score: prevScore };
    }
    this.moves++;
    this.spawnTile();

    if (highestMerge > 0) {
      const power = Math.round(Math.log2(highestMerge));
      soundEngine.merge(power);
    } else {
      soundEngine.laneSwitch();
    }

    this.emitHud();

    if (!this.hasValidMoves()) {
      soundEngine.crash();
      const maxTile = Math.max(...this.grid.flat());
      this.triggerGameOver({
        score: this.score,
        isWin: maxTile >= 2048,
        reason: maxTile >= 2048 ? 'Reached 2048 Neon Core!' : 'No valid merges remaining',
        stats: [
          { label: 'Highest Tile', value: String(maxTile) },
          { label: 'Total Moves', value: String(this.moves) },
        ],
      });
    }
  }

  private hasValidMoves(): boolean {
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        if (this.grid[r][c] === 0) return true;
        if (c < 3 && this.grid[r][c] === this.grid[r][c + 1]) return true;
        if (r < 3 && this.grid[r][c] === this.grid[r + 1][c]) return true;
      }
    }
    return false;
  }

  protected onKeyDown(e: KeyboardEvent): void {
    if (this.status !== 'playing') return;
    if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') this.move('left');
    else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') this.move('right');
    else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') this.move('up');
    else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') this.move('down');
    else if (e.key === 'z' || e.key === 'Z') this.triggerUndo();
  }

  protected onSwipe(dir: 'up' | 'down' | 'left' | 'right'): void {
    this.move(dir);
  }

  protected onTap(x: number, y: number): void {
    const u = this.undoRect;
    if (x >= u.x && x <= u.x + u.w && y >= u.y && y <= u.y + u.h) {
      this.triggerUndo();
    }
  }

  public handleVirtualInput(action: VirtualInputAction, pressed: boolean): void {
    if (!pressed || this.status !== 'playing') return;
    if (action === 'left' || action === 'right' || action === 'up' || action === 'down') {
      this.move(action);
    } else if (action === 'action') {
      this.triggerUndo();
    }
  }

  protected onUpdate(dt: number): void {
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        const s = this.popScale[r][c];
        if (Math.abs(s - 1) > 0.005) {
          this.popScale[r][c] += (1 - s) * Math.min(1, dt * 16);
        } else {
          this.popScale[r][c] = 1;
        }
      }
    }
  }

  protected onRender(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    ctx.fillStyle = '#070A12';
    ctx.fillRect(0, 0, w, h);

    const boardSize = Math.min(w - 36, h - 78, 380);
    const pad = 10;
    const cell = (boardSize - pad * 5) / 4;
    const ox = Math.floor((w - boardSize) / 2);
    const oy = Math.floor((h - boardSize) / 2) - 10;

    // Board container
    ctx.fillStyle = '#0B1120';
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(ox, oy, boardSize, boardSize, 16);
    ctx.fill();
    ctx.stroke();

    // Cells
    for (let r = 0; r < 4; r++) {
      for (let c = 0; c < 4; c++) {
        const val = this.grid[r][c];
        const x = ox + pad + c * (cell + pad);
        const y = oy + pad + r * (cell + pad);

        // Slot background
        ctx.fillStyle = '#0F172A';
        ctx.beginPath();
        ctx.roundRect(x, y, cell, cell, 10);
        ctx.fill();

        if (val > 0) {
          const palette = TILE_PALETTE[val] || { bg: '#F59E0B', fg: '#070A12' };
          const scale = this.popScale[r][c];
          ctx.save();
          ctx.translate(x + cell / 2, y + cell / 2);
          ctx.scale(scale, scale);
          ctx.fillStyle = palette.bg;
          if (val >= 128 && !this.performanceMode) {
            ctx.shadowColor = palette.bg;
            ctx.shadowBlur = 16;
          }
          ctx.beginPath();
          ctx.roundRect(-cell / 2, -cell / 2, cell, cell, 10);
          ctx.fill();

          ctx.fillStyle = palette.fg;
          const fontSize = val >= 1024 ? cell * 0.3 : val >= 128 ? cell * 0.36 : cell * 0.44;
          ctx.font = `800 ${Math.round(fontSize)}px Outfit, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(String(val), 0, 1);
          ctx.restore();
        }
      }
    }

    // Undo button below board
    const canUndo = !this.undoUsed && this.snapshot !== null;
    const uw = 140;
    const uh = 32;
    const ux = w / 2 - uw / 2;
    const uy = oy + boardSize + 14;
    this.undoRect = { x: ux, y: uy, w: uw, h: uh };

    ctx.fillStyle = canUndo ? 'rgba(6, 182, 212, 0.2)' : 'rgba(15, 23, 42, 0.7)';
    ctx.strokeStyle = canUndo ? '#06B6D4' : 'rgba(148, 163, 184, 0.16)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(ux, uy, uw, uh, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = canUndo ? '#E0F2FE' : '#64748B';
    ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(this.undoUsed ? 'Undo Used (0/1)' : 'Undo Move (Z)', ux + uw / 2, uy + uh / 2);
  }
}
