import { soundEngine } from '../engine/audio';
import { BaseCanvasGame } from './BaseCanvasGame';

type Suit = 0 | 1 | 2 | 3; // 0:♠ 1:♥ 2:♣ 3:♦
interface Card {
  suit: Suit;
  rank: number; // 1..13
  faceUp: boolean;
}

interface Selection {
  source: 'waste' | 'tableau';
  col: number;
  index: number;
}

const SUIT_SYMBOLS = ['♠', '♥', '♣', '♦'];
const RANK_LABELS = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];

function isRed(suit: Suit): boolean {
  return suit === 1 || suit === 3;
}

export class NeonSolitaireGame extends BaseCanvasGame {
  private stock: Card[] = [];
  private waste: Card[] = [];
  private foundations: Card[][] = [[], [], [], []];
  private tableau: Card[][] = [[], [], [], [], [], [], []];
  private selected: Selection | null = null;
  private score = 0;
  private moves = 0;
  private startTime = 0;

  // Layout metrics
  private cardW = 60;
  private cardH = 86;
  private colGap = 10;
  private marginX = 20;
  private topY = 48;
  private tabY = 152;
  private autoBtn = { x: 0, y: 0, w: 0, h: 0 };

  protected onInit(): void {
    this.onReset();
  }

  protected onReset(): void {
    const deck: Card[] = [];
    for (let s = 0; s < 4; s++) {
      for (let r = 1; r <= 13; r++) {
        deck.push({ suit: s as Suit, rank: r, faceUp: false });
      }
    }
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }

    this.tableau = Array.from({ length: 7 }, () => []);
    for (let col = 0; col < 7; col++) {
      for (let row = 0; row <= col; row++) {
        const card = deck.pop()!;
        card.faceUp = row === col;
        this.tableau[col].push(card);
      }
    }
    this.stock = deck;
    this.waste = [];
    this.foundations = [[], [], [], []];
    this.selected = null;
    this.score = 0;
    this.moves = 0;
    this.startTime = performance.now();
    this.syncHud();
  }

  private syncHud(): void {
    const placed = this.foundations.reduce((s, f) => s + f.length, 0);
    this.callbacks.onHudUpdate({
      score: this.score,
      secondaryLabel: 'Cards',
      secondaryValue: `${placed}/52`,
      extraText: `Moves: ${this.moves}`,
    });
  }

  private canMoveToFoundation(card: Card, fIdx: number): boolean {
    const pile = this.foundations[fIdx];
    if (pile.length === 0) return card.rank === 1;
    const top = pile[pile.length - 1];
    return top.suit === card.suit && card.rank === top.rank + 1;
  }

  private canMoveToTableau(card: Card, col: number): boolean {
    const pile = this.tableau[col];
    if (pile.length === 0) return card.rank === 13;
    const top = pile[pile.length - 1];
    return top.faceUp && isRed(top.suit) !== isRed(card.suit) && card.rank === top.rank - 1;
  }

  private autoMoveOne(): boolean {
    if (this.waste.length > 0) {
      const top = this.waste[this.waste.length - 1];
      for (let f = 0; f < 4; f++) {
        if (this.canMoveToFoundation(top, f)) {
          this.foundations[f].push(this.waste.pop()!);
          this.score += 15;
          this.moves++;
          soundEngine.coin(2);
          this.syncHud();
          this.checkVictory();
          return true;
        }
      }
    }
    for (let col = 0; col < 7; col++) {
      const pile = this.tableau[col];
      if (pile.length === 0) continue;
      const top = pile[pile.length - 1];
      if (!top.faceUp) continue;
      for (let f = 0; f < 4; f++) {
        if (this.canMoveToFoundation(top, f)) {
          this.foundations[f].push(pile.pop()!);
          if (pile.length > 0 && !pile[pile.length - 1].faceUp) {
            pile[pile.length - 1].faceUp = true;
            this.score += 5;
          }
          this.score += 15;
          this.moves++;
          soundEngine.coin(2);
          this.syncHud();
          this.checkVictory();
          return true;
        }
      }
    }
    return false;
  }

  private checkVictory(): void {
    const placed = this.foundations.reduce((s, f) => s + f.length, 0);
    if (placed === 52) {
      this.score += 500;
      soundEngine.levelUp();
      this.syncHud();
      this.triggerGameOver({
        score: this.score,
        isWin: true,
        reason: `Cleared all 52 cards in ${this.moves} moves!`,
        stats: [{ label: 'Moves', value: String(this.moves) }],
      });
    }
  }

  private drawStock(): void {
    this.selected = null;
    if (this.stock.length > 0) {
      const c = this.stock.pop()!;
      c.faceUp = true;
      this.waste.push(c);
      this.moves++;
      soundEngine.tick(true);
    } else if (this.waste.length > 0) {
      while (this.waste.length > 0) {
        const c = this.waste.pop()!;
        c.faceUp = false;
        this.stock.push(c);
      }
      soundEngine.click();
    }
  }

  private tryMoveSelectedToFoundation(fIdx: number): boolean {
    if (!this.selected) return false;
    if (this.selected.source === 'waste') {
      const card = this.waste[this.waste.length - 1];
      if (card && this.canMoveToFoundation(card, fIdx)) {
        this.foundations[fIdx].push(this.waste.pop()!);
        this.score += 15;
        this.moves++;
        this.selected = null;
        soundEngine.coin(2);
        this.syncHud();
        this.checkVictory();
        return true;
      }
    } else {
      const pile = this.tableau[this.selected.col];
      if (this.selected.index === pile.length - 1) {
        const card = pile[pile.length - 1];
        if (card && this.canMoveToFoundation(card, fIdx)) {
          this.foundations[fIdx].push(pile.pop()!);
          if (pile.length > 0 && !pile[pile.length - 1].faceUp) {
            pile[pile.length - 1].faceUp = true;
            this.score += 5;
          }
          this.score += 15;
          this.moves++;
          this.selected = null;
          soundEngine.coin(2);
          this.syncHud();
          this.checkVictory();
          return true;
        }
      }
    }
    return false;
  }

  private tryMoveSelectedToTableau(destCol: number): boolean {
    if (!this.selected) return false;
    if (this.selected.source === 'waste') {
      const card = this.waste[this.waste.length - 1];
      if (card && this.canMoveToTableau(card, destCol)) {
        this.tableau[destCol].push(this.waste.pop()!);
        this.score += 10;
        this.moves++;
        this.selected = null;
        soundEngine.click();
        this.syncHud();
        return true;
      }
    } else if (this.selected.col !== destCol) {
      const src = this.tableau[this.selected.col];
      const moving = src.slice(this.selected.index);
      if (moving.length > 0 && this.canMoveToTableau(moving[0], destCol)) {
        this.tableau[destCol].push(...moving);
        src.splice(this.selected.index);
        if (src.length > 0 && !src[src.length - 1].faceUp) {
          src[src.length - 1].faceUp = true;
          this.score += 5;
        }
        this.score += 5;
        this.moves++;
        this.selected = null;
        soundEngine.click();
        this.syncHud();
        return true;
      }
    }
    return false;
  }

  protected onKeyDown(e: KeyboardEvent): void {
    if (this.status !== 'playing') return;
    if (e.key === ' ') {
      e.preventDefault();
      this.drawStock();
    } else if (e.key.toLowerCase() === 'a') {
      this.autoMoveOne();
    }
  }

  protected onTap(x: number, y: number): void {
    if (this.status !== 'playing') return;

    // Auto-Move button
    if (
      x >= this.autoBtn.x &&
      x <= this.autoBtn.x + this.autoBtn.w &&
      y >= this.autoBtn.y &&
      y <= this.autoBtn.y + this.autoBtn.h
    ) {
      if (!this.autoMoveOne()) soundEngine.tick(false);
      return;
    }

    // Top row: Stock (col 0), Waste (col 1), Foundations (cols 3..6)
    if (y >= this.topY && y <= this.topY + this.cardH) {
      const col = Math.floor((x - this.marginX) / (this.cardW + this.colGap));
      if (col === 0) {
        this.drawStock();
        return;
      }
      if (col === 1 && this.waste.length > 0) {
        if (this.selected?.source === 'waste') {
          // Second tap tries auto-foundation
          for (let f = 0; f < 4; f++) {
            if (this.tryMoveSelectedToFoundation(f)) return;
          }
          this.selected = null;
        } else {
          this.selected = { source: 'waste', col: 1, index: this.waste.length - 1 };
          soundEngine.tick(false);
        }
        return;
      }
      if (col >= 3 && col <= 6) {
        this.tryMoveSelectedToFoundation(col - 3);
        return;
      }
    }

    // Tableau columns
    if (y >= this.tabY) {
      const col = Math.floor((x - this.marginX) / (this.cardW + this.colGap));
      if (col >= 0 && col < 7) {
        const pile = this.tableau[col];
        if (this.selected) {
          // If clicking same card again, attempt auto-foundation
          if (
            this.selected.source === 'tableau' &&
            this.selected.col === col &&
            this.selected.index === pile.length - 1
          ) {
            for (let f = 0; f < 4; f++) {
              if (this.tryMoveSelectedToFoundation(f)) return;
            }
            this.selected = null;
            return;
          }
          if (this.tryMoveSelectedToTableau(col)) return;
        }

        if (pile.length === 0) {
          this.selected = null;
          return;
        }

        const faceDownStep = Math.max(10, Math.min(16, this.cardH * 0.16));
        const faceUpStep = Math.max(18, Math.min(26, this.cardH * 0.28));
        let cy = this.tabY;
        let hitIdx = -1;
        for (let i = 0; i < pile.length; i++) {
          const isLast = i === pile.length - 1;
          const step = pile[i].faceUp ? faceUpStep : faceDownStep;
          const cardBottom = isLast ? cy + this.cardH : cy + step;
          if (y >= cy && y <= cardBottom) hitIdx = i;
          cy += step;
        }

        if (hitIdx >= 0 && pile[hitIdx].faceUp) {
          this.selected = { source: 'tableau', col, index: hitIdx };
          soundEngine.tick(false);
        } else {
          this.selected = null;
        }
      }
    }
  }

  protected onUpdate(_dt: number): void {}

  private drawCard(
    ctx: CanvasRenderingContext2D,
    card: Card,
    x: number,
    y: number,
    isSel: boolean
  ): void {
    const w = this.cardW;
    const h = this.cardH;

    if (!card.faceUp) {
      ctx.fillStyle = '#13203d';
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(x, y, w, h, 7);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = 'rgba(56, 189, 248, 0.15)';
      ctx.strokeRect(x + 5, y + 5, w - 10, h - 10);
      return;
    }

    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = isSel ? '#22d3ee' : 'rgba(148, 163, 184, 0.35)';
    ctx.lineWidth = isSel ? 2.5 : 1.25;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 7);
    ctx.fill();
    ctx.stroke();

    const red = isRed(card.suit);
    const col = red ? '#fb7185' : '#e2e8f0';
    const label = `${RANK_LABELS[card.rank]}${SUIT_SYMBOLS[card.suit]}`;

    ctx.fillStyle = col;
    ctx.font = `700 ${Math.max(11, Math.floor(w * 0.23))}px "JetBrains Mono", monospace`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(label, x + 5, y + 5);

    ctx.font = `${Math.max(18, Math.floor(w * 0.42))}px serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(SUIT_SYMBOLS[card.suit], x + w / 2, y + h * 0.58);
  }

  protected onRender(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#07101f');
    bg.addColorStop(1, '#0c1b2e');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Responsive card sizing
    const maxBoardW = Math.min(w - 24, 620);
    this.colGap = Math.max(6, Math.floor(maxBoardW * 0.018));
    this.cardW = Math.floor((maxBoardW - this.colGap * 6) / 7);
    this.cardH = Math.min(Math.floor(this.cardW * 1.38), Math.floor(h * 0.24));
    const totalW = this.cardW * 7 + this.colGap * 6;
    this.marginX = (w - totalW) / 2;
    this.topY = 40;
    this.tabY = this.topY + this.cardH + 16;

    // Top control strip
    this.autoBtn = { x: this.marginX + totalW - 110, y: 8, w: 110, h: 24 };
    ctx.fillStyle = 'rgba(6, 182, 212, 0.22)';
    ctx.strokeStyle = 'rgba(34, 211, 238, 0.5)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(this.autoBtn.x, this.autoBtn.y, this.autoBtn.w, this.autoBtn.h, 6);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#67e8f9';
    ctx.font = '700 11px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('AUTO-MOVE (A)', this.autoBtn.x + this.autoBtn.w / 2, this.autoBtn.y + 12);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('Tap card to select · Tap again to send to foundation', this.marginX, 20);

    const colX = (c: number) => this.marginX + c * (this.cardW + this.colGap);

    // Stock slot
    if (this.stock.length > 0) {
      this.drawCard(ctx, this.stock[this.stock.length - 1], colX(0), this.topY, false);
      ctx.fillStyle = '#67e8f9';
      ctx.font = '700 12px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(this.stock.length), colX(0) + this.cardW / 2, this.topY + this.cardH / 2);
    } else {
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(colX(0), this.topY, this.cardW, this.cardH, 7);
      ctx.stroke();
      ctx.fillStyle = '#64748b';
      ctx.font = '700 18px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('↻', colX(0) + this.cardW / 2, this.topY + this.cardH / 2);
    }

    // Waste slot
    if (this.waste.length > 0) {
      this.drawCard(
        ctx,
        this.waste[this.waste.length - 1],
        colX(1),
        this.topY,
        this.selected?.source === 'waste'
      );
    } else {
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
      ctx.beginPath();
      ctx.roundRect(colX(1), this.topY, this.cardW, this.cardH, 7);
      ctx.stroke();
    }

    // Foundations
    for (let f = 0; f < 4; f++) {
      const fx = colX(3 + f);
      const pile = this.foundations[f];
      if (pile.length > 0) {
        this.drawCard(ctx, pile[pile.length - 1], fx, this.topY, false);
      } else {
        ctx.fillStyle = 'rgba(15, 23, 42, 0.45)';
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.roundRect(fx, this.topY, this.cardW, this.cardH, 7);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = 'rgba(148, 163, 184, 0.35)';
        ctx.font = '700 16px serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(SUIT_SYMBOLS[f], fx + this.cardW / 2, this.topY + this.cardH / 2);
      }
    }

    // Tableau
    const faceDownStep = Math.max(10, Math.min(16, this.cardH * 0.16));
    const faceUpStep = Math.max(18, Math.min(26, this.cardH * 0.28));

    for (let col = 0; col < 7; col++) {
      const tx = colX(col);
      const pile = this.tableau[col];
      if (pile.length === 0) {
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
        ctx.beginPath();
        ctx.roundRect(tx, this.tabY, this.cardW, this.cardH, 7);
        ctx.stroke();
        continue;
      }
      let cy = this.tabY;
      for (let i = 0; i < pile.length; i++) {
        const isSel =
          this.selected?.source === 'tableau' && this.selected.col === col && i >= this.selected.index;
        this.drawCard(ctx, pile[i], tx, cy, isSel);
        cy += pile[i].faceUp ? faceUpStep : faceDownStep;
      }
    }
  }
}
