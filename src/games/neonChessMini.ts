import { soundEngine } from '../engine/audio';
import { BaseCanvasGame } from './BaseCanvasGame';

type Color = 'w' | 'b';
type PieceType = 'p' | 'n' | 'b' | 'r' | 'q' | 'k';
interface Piece {
  c: Color;
  t: PieceType;
  moved?: boolean;
}
interface Move {
  fr: number;
  fc: number;
  tr: number;
  tc: number;
  castle?: 'k' | 'q';
}

const PIECE_VALUES: Record<PieceType, number> = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 20000 };
const GLYPHS: Record<Color, Record<PieceType, string>> = {
  w: { k: '♔', q: '♕', r: '♖', b: '♗', n: '♘', p: '♙' },
  b: { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' },
};

export class NeonChessMiniGame extends BaseCanvasGame {
  private board: (Piece | null)[][] = [];
  private turn: Color = 'w';
  private selected: { r: number; c: number } | null = null;
  private legalForSelected: Move[] = [];
  private lastMove: Move | null = null;
  private statusText = 'Your Turn (Cyan)';
  private score = 0;
  private aiThinking = false;
  private startTime = 0;
  private boardRect = { x: 0, y: 0, size: 320, cell: 40 };

  protected onInit(): void {
    this.onReset();
  }

  protected onReset(): void {
    this.board = this.createInitialBoard();
    this.turn = 'w';
    this.selected = null;
    this.legalForSelected = [];
    this.lastMove = null;
    this.statusText = 'Your Turn (Cyan)';
    this.score = 0;
    this.aiThinking = false;
    this.startTime = performance.now();
    this.syncHud();
  }

  private createInitialBoard(): (Piece | null)[][] {
    const back: PieceType[] = ['r', 'n', 'b', 'q', 'k', 'b', 'n', 'r'];
    const b: (Piece | null)[][] = Array.from({ length: 8 }, () => Array(8).fill(null));
    for (let c = 0; c < 8; c++) {
      b[0][c] = { c: 'b', t: back[c] };
      b[1][c] = { c: 'b', t: 'p' };
      b[6][c] = { c: 'w', t: 'p' };
      b[7][c] = { c: 'w', t: back[c] };
    }
    return b;
  }

  private syncHud(): void {
    this.callbacks.onHudUpdate({
      score: this.score,
      secondaryLabel: 'Turn',
      secondaryValue: this.turn === 'w' ? 'YOU' : 'AI',
      extraText: this.statusText,
    });
  }

  private cloneBoard(b: (Piece | null)[][]): (Piece | null)[][] {
    return b.map((row) => row.map((p) => (p ? { ...p } : null)));
  }

  private applyMoveOn(b: (Piece | null)[][], m: Move): Piece | null {
    const piece = b[m.fr][m.fc];
    const captured = b[m.tr][m.tc];
    if (!piece) return null;
    b[m.tr][m.tc] = { ...piece, moved: true };
    b[m.fr][m.fc] = null;

    if (piece.t === 'p' && (m.tr === 0 || m.tr === 7)) {
      b[m.tr][m.tc] = { c: piece.c, t: 'q', moved: true };
    }
    if (m.castle === 'k') {
      b[m.fr][5] = { ...(b[m.fr][7] as Piece), moved: true };
      b[m.fr][7] = null;
    } else if (m.castle === 'q') {
      b[m.fr][3] = { ...(b[m.fr][0] as Piece), moved: true };
      b[m.fr][0] = null;
    }
    return captured;
  }

  private isSquareAttacked(b: (Piece | null)[][], r: number, c: number, byColor: Color): boolean {
    const pawnDir = byColor === 'w' ? 1 : -1;
    for (const dc of [-1, 1]) {
      const pr = r + pawnDir;
      const pc = c + dc;
      if (pr >= 0 && pr < 8 && pc >= 0 && pc < 8 && b[pr][pc]?.c === byColor && b[pr][pc]?.t === 'p') {
        return true;
      }
    }
    const knights = [
      [-2, -1], [-2, 1], [-1, -2], [-1, 2],
      [1, -2], [1, 2], [2, -1], [2, 1],
    ];
    for (const [dr, dc] of knights) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && b[nr][nc]?.c === byColor && b[nr][nc]?.t === 'n') {
        return true;
      }
    }
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (dr === 0 && dc === 0) continue;
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && b[nr][nc]?.c === byColor && b[nr][nc]?.t === 'k') {
          return true;
        }
      }
    }
    const diag = [[-1, -1], [-1, 1], [1, -1], [1, 1]];
    for (const [dr, dc] of diag) {
      let nr = r + dr;
      let nc = c + dc;
      while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
        const p = b[nr][nc];
        if (p) {
          if (p.c === byColor && (p.t === 'b' || p.t === 'q')) return true;
          break;
        }
        nr += dr;
        nc += dc;
      }
    }
    const ortho = [[-1, 0], [1, 0], [0, -1], [0, 1]];
    for (const [dr, dc] of ortho) {
      let nr = r + dr;
      let nc = c + dc;
      while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
        const p = b[nr][nc];
        if (p) {
          if (p.c === byColor && (p.t === 'r' || p.t === 'q')) return true;
          break;
        }
        nr += dr;
        nc += dc;
      }
    }
    return false;
  }

  private inCheck(b: (Piece | null)[][], color: Color): boolean {
    const opp: Color = color === 'w' ? 'b' : 'w';
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        if (b[r][c]?.c === color && b[r][c]?.t === 'k') {
          return this.isSquareAttacked(b, r, c, opp);
        }
      }
    }
    return false;
  }

  private getPseudoMoves(b: (Piece | null)[][], r: number, c: number): Move[] {
    const p = b[r][c];
    if (!p) return [];
    const moves: Move[] = [];
    const opp: Color = p.c === 'w' ? 'b' : 'w';

    if (p.t === 'p') {
      const dir = p.c === 'w' ? -1 : 1;
      const startRow = p.c === 'w' ? 6 : 1;
      if (r + dir >= 0 && r + dir < 8 && !b[r + dir][c]) {
        moves.push({ fr: r, fc: c, tr: r + dir, tc: c });
        if (r === startRow && !b[r + dir * 2][c]) {
          moves.push({ fr: r, fc: c, tr: r + dir * 2, tc: c });
        }
      }
      for (const dc of [-1, 1]) {
        const nr = r + dir;
        const nc = c + dc;
        if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && b[nr][nc]?.c === opp) {
          moves.push({ fr: r, fc: c, tr: nr, tc: nc });
        }
      }
    } else if (p.t === 'n') {
      const deltas = [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]];
      for (const [dr, dc] of deltas) {
        const nr = r + dr;
        const nc = c + dc;
        if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && b[nr][nc]?.c !== p.c) {
          moves.push({ fr: r, fc: c, tr: nr, tc: nc });
        }
      }
    } else if (p.t === 'k') {
      for (let dr = -1; dr <= 1; dr++) {
        for (let dc = -1; dc <= 1; dc++) {
          if (dr === 0 && dc === 0) continue;
          const nr = r + dr;
          const nc = c + dc;
          if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && b[nr][nc]?.c !== p.c) {
            moves.push({ fr: r, fc: c, tr: nr, tc: nc });
          }
        }
      }
      // Castling
      if (!p.moved && !this.inCheck(b, p.c)) {
        if (
          b[r][7]?.t === 'r' &&
          !b[r][7]?.moved &&
          !b[r][5] &&
          !b[r][6] &&
          !this.isSquareAttacked(b, r, 5, opp) &&
          !this.isSquareAttacked(b, r, 6, opp)
        ) {
          moves.push({ fr: r, fc: c, tr: r, tc: 6, castle: 'k' });
        }
        if (
          b[r][0]?.t === 'r' &&
          !b[r][0]?.moved &&
          !b[r][1] &&
          !b[r][2] &&
          !b[r][3] &&
          !this.isSquareAttacked(b, r, 3, opp) &&
          !this.isSquareAttacked(b, r, 2, opp)
        ) {
          moves.push({ fr: r, fc: c, tr: r, tc: 2, castle: 'q' });
        }
      }
    } else {
      const dirs: number[][] = [];
      if (p.t === 'b' || p.t === 'q') dirs.push([-1, -1], [-1, 1], [1, -1], [1, 1]);
      if (p.t === 'r' || p.t === 'q') dirs.push([-1, 0], [1, 0], [0, -1], [0, 1]);
      for (const [dr, dc] of dirs) {
        let nr = r + dr;
        let nc = c + dc;
        while (nr >= 0 && nr < 8 && nc >= 0 && nc < 8) {
          if (!b[nr][nc]) {
            moves.push({ fr: r, fc: c, tr: nr, tc: nc });
          } else {
            if (b[nr][nc]?.c === opp) moves.push({ fr: r, fc: c, tr: nr, tc: nc });
            break;
          }
          nr += dr;
          nc += dc;
        }
      }
    }
    return moves;
  }

  private getLegalMoves(b: (Piece | null)[][], color: Color): Move[] {
    const legal: Move[] = [];
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        if (b[r][c]?.c === color) {
          for (const m of this.getPseudoMoves(b, r, c)) {
            const copy = this.cloneBoard(b);
            this.applyMoveOn(copy, m);
            if (!this.inCheck(copy, color)) legal.push(m);
          }
        }
      }
    }
    return legal;
  }

  private evaluateBoard(b: (Piece | null)[][]): number {
    let val = 0;
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const p = b[r][c];
        if (!p) continue;
        const centerBonus = (3.5 - Math.abs(c - 3.5)) * 6 + (3.5 - Math.abs(r - 3.5)) * 6;
        const s = PIECE_VALUES[p.t] + centerBonus;
        val += p.c === 'b' ? s : -s;
      }
    }
    return val;
  }

  private computeAiMove(): Move | null {
    const moves = this.getLegalMoves(this.board, 'b');
    if (moves.length === 0) return null;

    let bestScore = -Infinity;
    let bestMove = moves[0];

    for (const m of moves) {
      const b1 = this.cloneBoard(this.board);
      this.applyMoveOn(b1, m);
      const replies = this.getLegalMoves(b1, 'w');
      let worstReply = Infinity;
      if (replies.length === 0) {
        worstReply = this.inCheck(b1, 'w') ? 99999 : 0;
      } else {
        for (const r of replies) {
          const b2 = this.cloneBoard(b1);
          this.applyMoveOn(b2, r);
          const sc = this.evaluateBoard(b2);
          if (sc < worstReply) worstReply = sc;
        }
      }
      const jitter = Math.random() * 4;
      if (worstReply + jitter > bestScore) {
        bestScore = worstReply + jitter;
        bestMove = m;
      }
    }
    return bestMove;
  }

  private executeMove(m: Move): void {
    const captured = this.applyMoveOn(this.board, m);
    this.lastMove = m;
    this.selected = null;
    this.legalForSelected = [];

    if (this.turn === 'w' && captured) {
      this.score += Math.round(PIECE_VALUES[captured.t] / 2);
      soundEngine.coin(2);
    } else {
      soundEngine.click();
    }

    this.turn = this.turn === 'w' ? 'b' : 'w';
    const nextMoves = this.getLegalMoves(this.board, this.turn);
    const check = this.inCheck(this.board, this.turn);

    if (nextMoves.length === 0) {
      if (check) {
        const playerWon = this.turn === 'b';
        if (playerWon) {
          this.score += 1000;
          soundEngine.levelUp();
        } else {
          soundEngine.crash();
        }
        this.statusText = playerWon ? 'CHECKMATE — YOU WIN!' : 'CHECKMATE — AI WINS';
        this.syncHud();
        this.safeTimeout(() => {
          this.triggerGameOver({
            score: this.score,
            isWin: playerWon,
            reason: playerWon ? 'Brilliant tactical checkmate against the AI!' : 'The Neon AI found checkmate.',
          });
        }, 1200);
      } else {
        this.score += 250;
        this.statusText = 'STALEMATE — DRAW';
        this.syncHud();
        this.safeTimeout(() => {
          this.triggerGameOver({
            score: this.score,
            isWin: false,
            reason: 'Stalemate draw.',
          });
        }, 1100);
      }
      return;
    }

    this.statusText = check
      ? this.turn === 'w'
        ? 'CHECK! Defend your King'
        : 'AI in Check...'
      : this.turn === 'w'
      ? 'Your Turn (Cyan)'
      : 'AI Thinking...';
    this.syncHud();

    if (this.turn === 'b') {
      this.aiThinking = true;
      this.safeTimeout(() => {
        this.aiThinking = false;
        if (this.status !== 'playing' || this.turn !== 'b') return;
        const aiMove = this.computeAiMove();
        if (aiMove) this.executeMove(aiMove);
      }, 320);
    }
  }

  protected onTap(x: number, y: number): void {
    if (this.status !== 'playing' || this.turn !== 'w' || this.aiThinking) return;
    const b = this.boardRect;
    if (x < b.x || x > b.x + b.size || y < b.y || y > b.y + b.size) return;

    const c = Math.min(7, Math.max(0, Math.floor((x - b.x) / b.cell)));
    const r = Math.min(7, Math.max(0, Math.floor((y - b.y) / b.cell)));

    const moveMatch = this.legalForSelected.find((m) => m.tr === r && m.tc === c);
    if (moveMatch) {
      this.executeMove(moveMatch);
      return;
    }

    if (this.board[r][c]?.c === 'w') {
      this.selected = { r, c };
      this.legalForSelected = this.getLegalMoves(this.board, 'w').filter((m) => m.fr === r && m.fc === c);
      soundEngine.tick(false);
    } else {
      this.selected = null;
      this.legalForSelected = [];
    }
  }

  protected onUpdate(_dt: number): void {}

  protected onRender(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#060a16');
    bg.addColorStop(1, '#0e162a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Status bar
    ctx.fillStyle = this.turn === 'w' ? '#67e8f9' : '#f472b6';
    ctx.font = '700 13px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(this.statusText, w / 2, 18);

    const size = Math.max(180, Math.min(w - 28, h - 50, 420));
    const cell = size / 8;
    const bx = (w - size) / 2;
    const by = 34 + Math.max(0, (h - 42 - size) / 2);
    this.boardRect = { x: bx, y: by, size, cell };

    ctx.strokeStyle = 'rgba(56, 189, 248, 0.45)';
    ctx.lineWidth = 2;
    ctx.strokeRect(bx - 2, by - 2, size + 4, size + 4);

    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) {
        const sx = bx + c * cell;
        const sy = by + r * cell;
        const light = (r + c) % 2 === 0;
        ctx.fillStyle = light ? '#1c2842' : '#0f172a';
        ctx.fillRect(sx, sy, cell, cell);

        if (
          this.lastMove &&
          ((this.lastMove.fr === r && this.lastMove.fc === c) ||
            (this.lastMove.tr === r && this.lastMove.tc === c))
        ) {
          ctx.fillStyle = 'rgba(250, 204, 21, 0.16)';
          ctx.fillRect(sx, sy, cell, cell);
        }

        if (this.selected && this.selected.r === r && this.selected.c === c) {
          ctx.fillStyle = 'rgba(34, 211, 238, 0.32)';
          ctx.fillRect(sx, sy, cell, cell);
        }

        const isLegalTarget = this.legalForSelected.some((m) => m.tr === r && m.tc === c);
        if (isLegalTarget) {
          ctx.fillStyle = this.board[r][c] ? 'rgba(244, 63, 94, 0.42)' : 'rgba(52, 211, 153, 0.65)';
          ctx.beginPath();
          ctx.arc(sx + cell / 2, sy + cell / 2, this.board[r][c] ? cell * 0.4 : cell * 0.15, 0, Math.PI * 2);
          ctx.fill();
        }

        const piece = this.board[r][c];
        if (piece) {
          ctx.font = `${Math.round(cell * 0.72)}px serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.shadowColor = piece.c === 'w' ? 'rgba(34, 211, 238, 0.7)' : 'rgba(236, 72, 153, 0.75)';
          ctx.shadowBlur = 10;
          ctx.fillStyle = piece.c === 'w' ? '#e0f2fe' : '#f472b6';
          ctx.fillText(GLYPHS[piece.c][piece.t], sx + cell / 2, sy + cell / 2 + 2);
          ctx.shadowBlur = 0;
        }
      }
    }
  }
}
