import { soundEngine } from '../engine/audio';
import { BaseCanvasGame } from './BaseCanvasGame';

type Difficulty = 'easy' | 'medium' | 'hard';

const BASE_SOLUTION = [
  [5, 3, 4, 6, 7, 8, 9, 1, 2],
  [6, 7, 2, 1, 9, 5, 3, 4, 8],
  [1, 9, 8, 3, 4, 2, 5, 6, 7],
  [8, 5, 9, 7, 6, 1, 4, 2, 3],
  [4, 2, 6, 8, 5, 3, 7, 9, 1],
  [7, 1, 3, 9, 2, 4, 8, 5, 6],
  [9, 6, 1, 5, 3, 7, 2, 8, 4],
  [2, 8, 7, 4, 1, 9, 6, 3, 5],
  [3, 4, 5, 2, 8, 6, 1, 7, 9],
];

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function generateSudoku(difficulty: Difficulty): { solution: number[][]; puzzle: number[][] } {
  const digits = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9]);
  const bandOrder = shuffle([0, 1, 2]);
  const stackOrder = shuffle([0, 1, 2]);
  const rowOrder: number[] = [];
  const colOrder: number[] = [];

  for (const b of bandOrder) {
    for (const r of shuffle([0, 1, 2])) rowOrder.push(b * 3 + r);
  }
  for (const s of stackOrder) {
    for (const c of shuffle([0, 1, 2])) colOrder.push(s * 3 + c);
  }

  const transpose = Math.random() > 0.5;
  const solution: number[][] = Array.from({ length: 9 }, (_, r) =>
    Array.from({ length: 9 }, (_, c) => {
      const br = rowOrder[transpose ? c : r];
      const bc = colOrder[transpose ? r : c];
      return digits[BASE_SOLUTION[br][bc] - 1];
    })
  );

  const removeCount = difficulty === 'easy' ? 34 : difficulty === 'medium' ? 44 : 52;
  const puzzle = solution.map((row) => [...row]);
  const indices = shuffle(Array.from({ length: 81 }, (_, i) => i));
  for (let i = 0; i < removeCount; i++) {
    const idx = indices[i];
    puzzle[Math.floor(idx / 9)][idx % 9] = 0;
  }

  return { solution, puzzle };
}

interface HitBox {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

export class SudokuNeonGame extends BaseCanvasGame {
  private difficulty: Difficulty = 'easy';
  private solution: number[][] = [];
  private board: number[][] = [];
  private fixed: boolean[][] = [];
  private selR = 4;
  private selC = 4;
  private mistakes = 0;
  private maxMistakes = 3;
  private hintsLeft = 3;
  private score = 0;
  private puzzlesSolved = 0;
  private startTime = 0;
  private gridRect = { x: 0, y: 0, size: 300, cell: 33 };
  private buttons: HitBox[] = [];
  private flashError = 0;

  protected onInit(): void {
    this.onReset();
  }

  protected onReset(): void {
    this.score = 0;
    this.puzzlesSolved = 0;
    this.startTime = performance.now();
    this.newPuzzle();
  }

  private newPuzzle(): void {
    const { solution, puzzle } = generateSudoku(this.difficulty);
    this.solution = solution;
    this.board = puzzle.map((row) => [...row]);
    this.fixed = puzzle.map((row) => row.map((v) => v !== 0));
    this.mistakes = 0;
    this.hintsLeft = 3;
    this.flashError = 0;
    this.syncHud();
  }

  private syncHud(): void {
    this.callbacks.onHudUpdate({
      score: this.score,
      lives: this.maxMistakes - this.mistakes,
      maxLives: this.maxMistakes,
      secondaryLabel: 'Hints',
      secondaryValue: String(this.hintsLeft),
      extraText: `${this.difficulty.toUpperCase()} · Cleared ${this.puzzlesSolved}`,
    });
  }

  private placeNumber(n: number): void {
    if (this.status !== 'playing') return;
    if (this.fixed[this.selR][this.selC]) return;

    if (n === 0) {
      this.board[this.selR][this.selC] = 0;
      soundEngine.tick(false);
      return;
    }

    if (this.solution[this.selR][this.selC] === n) {
      const wasEmpty = this.board[this.selR][this.selC] === 0;
      this.board[this.selR][this.selC] = n;
      this.fixed[this.selR][this.selC] = true;
      if (wasEmpty) {
        const mult = this.difficulty === 'hard' ? 35 : this.difficulty === 'medium' ? 25 : 15;
        this.score += mult;
      }
      soundEngine.correct(2);
      this.syncHud();
      this.checkSolved();
    } else {
      this.mistakes++;
      this.flashError = 0.45;
      soundEngine.wrong();
      this.syncHud();
      if (this.mistakes >= this.maxMistakes) {
        this.triggerGameOver({
          score: this.score,
          isWin: this.puzzlesSolved > 0,
          reason: `3 logic conflicts reached. Puzzles cleared: ${this.puzzlesSolved}.`,
          stats: [
            { label: 'Puzzles', value: String(this.puzzlesSolved) },
            { label: 'Difficulty', value: this.difficulty.toUpperCase() },
          ],
        });
      }
    }
  }

  private useHint(): void {
    if (this.hintsLeft <= 0 || this.status !== 'playing') return;
    let r = this.selR;
    let c = this.selC;
    if (this.fixed[r][c]) {
      outer: for (let i = 0; i < 9; i++) {
        for (let j = 0; j < 9; j++) {
          if (!this.fixed[i][j]) {
            r = i;
            c = j;
            break outer;
          }
        }
      }
    }
    if (this.fixed[r][c]) return;
    this.selR = r;
    this.selC = c;
    this.board[r][c] = this.solution[r][c];
    this.fixed[r][c] = true;
    this.hintsLeft--;
    soundEngine.powerup();
    this.syncHud();
    this.checkSolved();
  }

  private checkSolved(): void {
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        if (this.board[r][c] !== this.solution[r][c]) return;
      }
    }
    this.puzzlesSolved++;
    this.score += this.difficulty === 'hard' ? 600 : this.difficulty === 'medium' ? 400 : 250;
    soundEngine.levelUp();
    this.syncHud();
    this.safeTimeout(() => this.newPuzzle(), 900);
  }

  protected onKeyDown(e: KeyboardEvent): void {
    if (this.status !== 'playing') return;
    if (e.key >= '1' && e.key <= '9') {
      this.placeNumber(Number(e.key));
    } else if (e.key === 'Backspace' || e.key === 'Delete' || e.key === '0') {
      this.placeNumber(0);
    } else if (e.key === 'ArrowUp' || e.key === 'w') {
      this.selR = (this.selR + 8) % 9;
    } else if (e.key === 'ArrowDown' || e.key === 's') {
      this.selR = (this.selR + 1) % 9;
    } else if (e.key === 'ArrowLeft' || e.key === 'a') {
      this.selC = (this.selC + 8) % 9;
    } else if (e.key === 'ArrowRight' || e.key === 'd') {
      this.selC = (this.selC + 1) % 9;
    }
  }

  protected onTap(x: number, y: number): void {
    if (this.status !== 'playing') return;

    for (const b of this.buttons) {
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
        if (b.id.startsWith('num:')) {
          this.placeNumber(Number(b.id.slice(4)));
        } else if (b.id === 'erase') {
          this.placeNumber(0);
        } else if (b.id === 'hint') {
          this.useHint();
        } else if (b.id.startsWith('diff:')) {
          this.difficulty = b.id.slice(5) as Difficulty;
          soundEngine.click();
          this.newPuzzle();
        }
        return;
      }
    }

    const g = this.gridRect;
    if (x >= g.x && x <= g.x + g.size && y >= g.y && y <= g.y + g.size) {
      this.selC = Math.min(8, Math.max(0, Math.floor((x - g.x) / g.cell)));
      this.selR = Math.min(8, Math.max(0, Math.floor((y - g.y) / g.cell)));
      soundEngine.tick(false);
    }
  }

  protected onUpdate(dt: number): void {
    if (this.flashError > 0) this.flashError = Math.max(0, this.flashError - dt);
  }

  protected onRender(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#070b17');
    bg.addColorStop(1, '#0e162c');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    this.buttons = [];
    const wide = w > h * 1.18;

    const topBarH = 34;
    const diffs: Difficulty[] = ['easy', 'medium', 'hard'];
    const diffW = 74;
    const diffStartX = (w - (diffW * 3 + 12)) / 2;
    diffs.forEach((d, i) => {
      const bx = diffStartX + i * (diffW + 6);
      const by = 8;
      const active = this.difficulty === d;
      ctx.fillStyle = active ? 'rgba(6, 182, 212, 0.28)' : 'rgba(15, 23, 42, 0.75)';
      ctx.strokeStyle = active ? '#22d3ee' : 'rgba(148, 163, 184, 0.2)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(bx, by, diffW, 24, 6);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = active ? '#67e8f9' : '#94a3b8';
      ctx.font = '700 11px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(d.toUpperCase(), bx + diffW / 2, by + 12);
      this.buttons.push({ id: `diff:${d}`, x: bx, y: by, w: diffW, h: 24 });
    });

    // Compute board geometry
    const availH = h - topBarH - (wide ? 22 : 90);
    const availW = wide ? w - 210 : w - 24;
    const size = Math.max(180, Math.min(availH, availW, 380));
    const cell = size / 9;
    const gx = wide ? (w - 190 - size) / 2 + 12 : (w - size) / 2;
    const gy = topBarH + Math.max(8, (availH - size) / 2);
    this.gridRect = { x: gx, y: gy, size, cell };

    // Board background
    ctx.fillStyle = '#0b1224';
    ctx.strokeStyle = this.flashError > 0 ? '#f43f5e' : 'rgba(56, 189, 248, 0.45)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(gx - 2, gy - 2, size + 4, size + 4, 8);
    ctx.fill();
    ctx.stroke();

    const selVal = this.board[this.selR][this.selC];

    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) {
        const cx = gx + c * cell;
        const cy = gy + r * cell;
        const isSel = r === this.selR && c === this.selC;
        const isPeer =
          r === this.selR ||
          c === this.selC ||
          (Math.floor(r / 3) === Math.floor(this.selR / 3) &&
            Math.floor(c / 3) === Math.floor(this.selC / 3));
        const sameNum = selVal !== 0 && this.board[r][c] === selVal;

        if (isSel) {
          ctx.fillStyle = this.flashError > 0 ? 'rgba(244, 63, 94, 0.35)' : 'rgba(6, 182, 212, 0.32)';
          ctx.fillRect(cx, cy, cell, cell);
        } else if (sameNum) {
          ctx.fillStyle = 'rgba(139, 92, 246, 0.25)';
          ctx.fillRect(cx, cy, cell, cell);
        } else if (isPeer) {
          ctx.fillStyle = 'rgba(30, 41, 59, 0.45)';
          ctx.fillRect(cx, cy, cell, cell);
        }

        const val = this.board[r][c];
        if (val !== 0) {
          ctx.fillStyle = this.fixed[r][c] ? '#e2e8f0' : '#38bdf8';
          ctx.font = `700 ${Math.round(cell * 0.54)}px "JetBrains Mono", monospace`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(String(val), cx + cell / 2, cy + cell / 2 + 1);
        }
      }
    }

    // Grid lines
    for (let i = 1; i < 9; i++) {
      const thick = i % 3 === 0;
      ctx.strokeStyle = thick ? 'rgba(56, 189, 248, 0.6)' : 'rgba(148, 163, 184, 0.16)';
      ctx.lineWidth = thick ? 2 : 1;
      ctx.beginPath();
      ctx.moveTo(gx + i * cell, gy);
      ctx.lineTo(gx + i * cell, gy + size);
      ctx.moveTo(gx, gy + i * cell);
      ctx.lineTo(gx + size, gy + i * cell);
      ctx.stroke();
    }

    // Numpad & controls
    if (wide) {
      const padX = gx + size + 24;
      const padY = gy + 8;
      const bw = 46;
      const bh = 44;
      const gap = 8;

      for (let n = 1; n <= 9; n++) {
        const col = (n - 1) % 3;
        const row = Math.floor((n - 1) / 3);
        const bx = padX + col * (bw + gap);
        const by = padY + row * (bh + gap);
        this.drawPadButton(ctx, `num:${n}`, String(n), bx, by, bw, bh, '#38bdf8');
      }
      const actionY = padY + 3 * (bh + gap) + 6;
      const halfW = (bw * 3 + gap * 2 - gap) / 2;
      this.drawPadButton(ctx, 'erase', 'ERASE', padX, actionY, halfW, 36, '#94a3b8', true);
      this.drawPadButton(
        ctx,
        'hint',
        `HINT (${this.hintsLeft})`,
        padX + halfW + gap,
        actionY,
        halfW,
        36,
        '#fbbf24',
        true
      );
    } else {
      const padY = gy + size + 12;
      const bw = Math.min(34, (w - 28 - 8 * 4) / 9);
      const totalW = bw * 9 + 4 * 8;
      const startX = (w - totalW) / 2;
      for (let n = 1; n <= 9; n++) {
        this.drawPadButton(ctx, `num:${n}`, String(n), startX + (n - 1) * (bw + 4), padY, bw, 32, '#38bdf8');
      }
      const actY = padY + 38;
      this.drawPadButton(ctx, 'erase', 'ERASE', w / 2 - 96, actY, 90, 26, '#94a3b8', true);
      this.drawPadButton(ctx, 'hint', `HINT (${this.hintsLeft})`, w / 2 + 6, actY, 90, 26, '#fbbf24', true);
    }
  }

  private drawPadButton(
    ctx: CanvasRenderingContext2D,
    id: string,
    label: string,
    x: number,
    y: number,
    w: number,
    h: number,
    accent: string,
    small = false
  ): void {
    ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.26)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = accent;
    ctx.font = `700 ${small ? 11 : 17}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + w / 2, y + h / 2 + 1);
    this.buttons.push({ id, x, y, w, h });
  }
}
