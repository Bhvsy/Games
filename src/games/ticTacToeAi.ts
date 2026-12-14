import { soundEngine } from '../engine/audio';
import { BaseCanvasGame } from './BaseCanvasGame';

type Mode = 'casual' | 'tactical' | 'unbeatable' | '2p';
type CellMark = '' | 'X' | 'O';

const WIN_LINES = [
  [0, 1, 2],
  [3, 4, 5],
  [6, 7, 8],
  [0, 3, 6],
  [1, 4, 7],
  [2, 5, 8],
  [0, 4, 8],
  [2, 4, 6],
];

const MODE_LIST: { id: Mode; label: string }[] = [
  { id: 'casual', label: 'Casual AI' },
  { id: 'tactical', label: 'Tactical AI' },
  { id: 'unbeatable', label: 'Unbeatable' },
  { id: '2p', label: '2P Local' },
];

export class TicTacToeAiGame extends BaseCanvasGame {
  private mode: Mode = 'unbeatable';
  private board: CellMark[] = Array(9).fill('');
  private turn: 'X' | 'O' = 'X';
  private winLine: number[] | null = null;
  private roundOver = false;
  private aiThinking = false;

  private score = 0;
  private wins = 0;
  private draws = 0;
  private losses = 0;
  private banner = 'Your turn (X)';

  private modeRects: { id: Mode; x: number; y: number; w: number; h: number }[] = [];
  private nextBtnRect = { x: 0, y: 0, w: 0, h: 0 };

  protected onInit(): void {
    this.onReset();
  }

  protected onReset(): void {
    this.score = 0;
    this.wins = 0;
    this.draws = 0;
    this.losses = 0;
    this.resetBoard();
  }

  private resetBoard(): void {
    this.board = Array(9).fill('');
    this.turn = 'X';
    this.winLine = null;
    this.roundOver = false;
    this.aiThinking = false;
    this.banner = this.mode === '2p' ? 'Player X Turn' : 'Your Turn (X)';
    this.emitHud();
  }

  private emitHud(): void {
    this.callbacks.onHudUpdate({
      score: this.score,
      secondaryLabel: 'W-D-L',
      secondaryValue: `${this.wins}-${this.draws}-${this.losses}`,
      extraText: this.banner,
    });
  }

  private checkWinner(b: CellMark[]): { winner: CellMark | 'DRAW' | null; line: number[] | null } {
    for (const line of WIN_LINES) {
      const [a, c, d] = line;
      if (b[a] && b[a] === b[c] && b[a] === b[d]) {
        return { winner: b[a], line };
      }
    }
    if (b.every((cell) => cell !== '')) {
      return { winner: 'DRAW', line: null };
    }
    return { winner: null, line: null };
  }

  private minimax(b: CellMark[], depth: number, isMax: boolean): number {
    const res = this.checkWinner(b).winner;
    if (res === 'O') return 10 - depth;
    if (res === 'X') return depth - 10;
    if (res === 'DRAW') return 0;

    if (isMax) {
      let best = -Infinity;
      for (let i = 0; i < 9; i++) {
        if (b[i] === '') {
          b[i] = 'O';
          best = Math.max(best, this.minimax(b, depth + 1, false));
          b[i] = '';
        }
      }
      return best;
    } else {
      let best = Infinity;
      for (let i = 0; i < 9; i++) {
        if (b[i] === '') {
          b[i] = 'X';
          best = Math.min(best, this.minimax(b, depth + 1, true));
          b[i] = '';
        }
      }
      return best;
    }
  }

  private pickAiMove(): number {
    const empty = this.board.map((v, i) => (v === '' ? i : -1)).filter((i) => i !== -1);
    if (empty.length === 0) return -1;

    if (this.mode === 'casual') {
      if (Math.random() < 0.65) {
        return empty[Math.floor(Math.random() * empty.length)];
      }
    }

    if (this.mode === 'tactical') {
      // Win if possible, block if needed, else 45% random / 55% minimax
      for (const idx of empty) {
        const copy = [...this.board];
        copy[idx] = 'O';
        if (this.checkWinner(copy).winner === 'O') return idx;
      }
      for (const idx of empty) {
        const copy = [...this.board];
        copy[idx] = 'X';
        if (this.checkWinner(copy).winner === 'X') return idx;
      }
      if (Math.random() < 0.4) {
        return empty[Math.floor(Math.random() * empty.length)];
      }
    }

    // Unbeatable Minimax
    let bestScore = -Infinity;
    let bestMove = empty[0];
    for (const idx of empty) {
      this.board[idx] = 'O';
      const val = this.minimax(this.board, 0, false);
      this.board[idx] = '';
      if (val > bestScore) {
        bestScore = val;
        bestMove = idx;
      }
    }
    return bestMove;
  }

  private placeMark(idx: number): void {
    if (this.board[idx] !== '' || this.roundOver) return;
    this.board[idx] = this.turn;
    soundEngine.click();

    const { winner, line } = this.checkWinner(this.board);
    if (winner) {
      this.roundOver = true;
      this.winLine = line;
      if (winner === 'X') {
        this.wins++;
        const pts = this.mode === 'unbeatable' ? 250 : this.mode === 'tactical' ? 150 : 75;
        this.score += pts;
        this.banner = this.mode === '2p' ? 'Player X Wins!' : `Victory! (+${pts} pts)`;
        soundEngine.levelUp();
      } else if (winner === 'O') {
        this.losses++;
        this.banner = this.mode === '2p' ? 'Player O Wins!' : 'AI Wins This Round';
        soundEngine.wrong();
      } else {
        this.draws++;
        const pts = this.mode === 'unbeatable' ? 50 : 20;
        this.score += pts;
        this.banner = this.mode === 'unbeatable' ? `Held Unbeatable AI to a Draw! (+${pts})` : `Draw (+${pts})`;
        soundEngine.coin(2);
      }
      this.emitHud();
      return;
    }

    this.turn = this.turn === 'X' ? 'O' : 'X';
    if (this.mode !== '2p' && this.turn === 'O') {
      this.aiThinking = true;
      this.banner = 'AI calculating move...';
      this.emitHud();
      this.safeTimeout(() => {
        if (this.status !== 'playing' || this.roundOver) return;
        this.aiThinking = false;
        const aiIdx = this.pickAiMove();
        if (aiIdx >= 0) this.placeMark(aiIdx);
      }, 420);
    } else {
      this.banner = this.mode === '2p' ? `Player ${this.turn} Turn` : 'Your Turn (X)';
      this.emitHud();
    }
  }

  private getBoardGeo() {
    const size = Math.min(this.width - 48, this.height - 135, 300);
    const cell = size / 3;
    const ox = Math.floor((this.width - size) / 2);
    const oy = Math.floor((this.height - size) / 2) + 8;
    return { size, cell, ox, oy };
  }

  protected onTap(x: number, y: number): void {
    // Check mode switcher
    for (const m of this.modeRects) {
      if (x >= m.x && x <= m.x + m.w && y >= m.y && y <= m.y + m.h) {
        this.mode = m.id;
        soundEngine.click();
        this.resetBoard();
        return;
      }
    }

    if (this.status !== 'playing') return;

    // Check next round / finish button
    if (this.roundOver) {
      const nb = this.nextBtnRect;
      if (x >= nb.x && x <= nb.x + nb.w && y >= nb.y && y <= nb.y + nb.h) {
        soundEngine.click();
        this.resetBoard();
        return;
      }
    }

    if (this.aiThinking || this.roundOver) return;

    const { size, cell, ox, oy } = this.getBoardGeo();
    if (x >= ox && x <= ox + size && y >= oy && y <= oy + size) {
      const c = Math.min(2, Math.floor((x - ox) / cell));
      const r = Math.min(2, Math.floor((y - oy) / cell));
      this.placeMark(r * 3 + c);
    }
  }

  protected onUpdate(): void {}

  protected onRender(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    ctx.fillStyle = '#070A12';
    ctx.fillRect(0, 0, w, h);

    // Top Mode Selector Bar
    const gap = 8;
    const totalW = Math.min(w - 28, 440);
    const btnW = (totalW - gap * 3) / 4;
    const btnH = 30;
    const startX = (w - totalW) / 2;
    const startY = 14;

    this.modeRects = [];
    MODE_LIST.forEach((m, i) => {
      const bx = startX + i * (btnW + gap);
      const active = this.mode === m.id;
      this.modeRects.push({ id: m.id, x: bx, y: startY, w: btnW, h: btnH });

      ctx.fillStyle = active ? 'rgba(6, 182, 212, 0.22)' : '#0F172A';
      ctx.strokeStyle = active ? '#22D3EE' : 'rgba(148, 163, 184, 0.2)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(bx, startY, btnW, btnH, 8);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = active ? '#F8FAFC' : '#94A3B8';
      ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(m.label, bx + btnW / 2, startY + btnH / 2);
    });

    // Status banner
    ctx.fillStyle = this.roundOver ? '#34D399' : '#CBD5E1';
    ctx.font = '700 14px Outfit, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(this.banner, w / 2, 62);

    // 3x3 Board
    const { size, cell, ox, oy } = this.getBoardGeo();
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
    ctx.lineWidth = 3;
    for (let i = 1; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(ox + i * cell, oy + 6);
      ctx.lineTo(ox + i * cell, oy + size - 6);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(ox + 6, oy + i * cell);
      ctx.lineTo(ox + size - 6, oy + i * cell);
      ctx.stroke();
    }

    // X and O marks
    for (let i = 0; i < 9; i++) {
      const mark = this.board[i];
      if (!mark) continue;
      const r = Math.floor(i / 3);
      const c = i % 3;
      const cx = ox + (c + 0.5) * cell;
      const cy = oy + (r + 0.5) * cell;
      const rad = cell * 0.28;

      ctx.save();
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      if (mark === 'X') {
        ctx.strokeStyle = '#06B6D4';
        ctx.beginPath();
        ctx.moveTo(cx - rad, cy - rad);
        ctx.lineTo(cx + rad, cy + rad);
        ctx.moveTo(cx + rad, cy - rad);
        ctx.lineTo(cx - rad, cy + rad);
        ctx.stroke();
      } else {
        ctx.strokeStyle = '#EC4899';
        ctx.beginPath();
        ctx.arc(cx, cy, rad, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }

    // Winning strike line
    if (this.winLine) {
      const first = this.winLine[0];
      const last = this.winLine[2];
      const x1 = ox + ((first % 3) + 0.5) * cell;
      const y1 = oy + (Math.floor(first / 3) + 0.5) * cell;
      const x2 = ox + ((last % 3) + 0.5) * cell;
      const y2 = oy + (Math.floor(last / 3) + 0.5) * cell;

      ctx.save();
      ctx.strokeStyle = '#FACC15';
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.restore();
    }

    // Play Next Round button
    if (this.roundOver) {
      const bw = 160;
      const bh = 34;
      const bx = w / 2 - bw / 2;
      const by = oy + size + 16;
      this.nextBtnRect = { x: bx, y: by, w: bw, h: bh };

      ctx.fillStyle = '#06B6D4';
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 9);
      ctx.fill();
      ctx.fillStyle = '#070A12';
      ctx.font = '700 13px Outfit, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('Next Round', bx + bw / 2, by + bh / 2);
    }
  }
}
