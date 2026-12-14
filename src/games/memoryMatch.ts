import { soundEngine } from '../engine/audio';
import { BaseCanvasGame } from './BaseCanvasGame';

interface MemCard {
  symbol: number;
  flipped: boolean;
  matched: boolean;
  flipAnim: number;
}

const EMBLEMS = [
  { glyph: '◆', color: '#22d3ee' },
  { glyph: '★', color: '#fbbf24' },
  { glyph: '▲', color: '#f472b6' },
  { glyph: '●', color: '#34d399' },
  { glyph: '✦', color: '#a78bfa' },
  { glyph: '■', color: '#fb923c' },
  { glyph: '⬢', color: '#38bdf8' },
  { glyph: '✚', color: '#f43f5e' },
  { glyph: '▼', color: '#2dd4bf' },
  { glyph: '❖', color: '#e879f9' },
];

export class MemoryMatchGame extends BaseCanvasGame {
  private cards: MemCard[] = [];
  private cardRects: { x: number; y: number; w: number; h: number }[] = [];
  private cols = 4;
  private rows = 4;
  private firstIdx = -1;
  private secondIdx = -1;
  private lockInput = false;
  private stage = 1;
  private moves = 0;
  private streak = 0;
  private score = 0;
  private startTime = 0;

  protected onInit(): void {
    this.onReset();
  }

  protected onReset(): void {
    this.stage = 1;
    this.score = 0;
    this.streak = 0;
    this.startTime = performance.now();
    this.setupStage(1);
  }

  private setupStage(stage: number): void {
    this.stage = stage;
    this.cols = stage === 1 ? 4 : 5;
    this.rows = 4;
    const pairs = (this.cols * this.rows) / 2;
    const deck: number[] = [];
    for (let i = 0; i < pairs; i++) {
      deck.push(i, i);
    }
    for (let i = deck.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [deck[i], deck[j]] = [deck[j], deck[i]];
    }
    this.cards = deck.map((symbol) => ({ symbol, flipped: false, matched: false, flipAnim: 0 }));
    this.firstIdx = -1;
    this.secondIdx = -1;
    this.lockInput = false;
    this.moves = 0;
    this.syncHud();
  }

  private syncHud(): void {
    this.callbacks.onHudUpdate({
      score: this.score,
      secondaryLabel: 'Stage',
      secondaryValue: `${this.stage}/2`,
      extraText: `Moves: ${this.moves}${this.streak > 1 ? ` · Streak ×${this.streak}` : ''}`,
    });
  }

  protected onTap(x: number, y: number): void {
    if (this.status !== 'playing' || this.lockInput) return;

    for (let i = 0; i < this.cardRects.length; i++) {
      const r = this.cardRects[i];
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) {
        const card = this.cards[i];
        if (card.flipped || card.matched) return;

        card.flipped = true;
        soundEngine.tick(true);

        if (this.firstIdx === -1) {
          this.firstIdx = i;
        } else {
          this.secondIdx = i;
          this.moves++;
          this.lockInput = true;
          const a = this.cards[this.firstIdx];
          const b = this.cards[this.secondIdx];

          if (a.symbol === b.symbol) {
            a.matched = true;
            b.matched = true;
            this.streak++;
            this.score += 120 + this.streak * 40;
            soundEngine.correct(this.streak);
            this.firstIdx = -1;
            this.secondIdx = -1;
            this.lockInput = false;
            this.syncHud();

            if (this.cards.every((c) => c.matched)) {
              const effBonus = Math.max(50, 350 - this.moves * 10);
              this.score += effBonus;
              soundEngine.levelUp();
              this.syncHud();
              if (this.stage === 1) {
                this.safeTimeout(() => this.setupStage(2), 900);
              } else {
                this.safeTimeout(() => {
                  this.triggerGameOver({
                    score: this.score,
                    isWin: true,
                    reason: `Cleared both 4×4 and 5×4 memory boards!`,
                    stats: [{ label: 'Final Moves', value: String(this.moves) }],
                  });
                }, 900);
              }
            }
          } else {
            this.streak = 0;
            this.syncHud();
            const fIdx = this.firstIdx;
            const sIdx = this.secondIdx;
            this.safeTimeout(() => {
              this.cards[fIdx].flipped = false;
              this.cards[sIdx].flipped = false;
              this.firstIdx = -1;
              this.secondIdx = -1;
              this.lockInput = false;
            }, 680);
          }
        }
        return;
      }
    }
  }

  protected onUpdate(dt: number): void {
    for (const c of this.cards) {
      const target = c.flipped || c.matched ? 1 : 0;
      c.flipAnim += (target - c.flipAnim) * Math.min(1, dt * 12);
    }
  }

  protected onRender(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const bg = ctx.createLinearGradient(0, 0, w, h);
    bg.addColorStop(0, '#070b17');
    bg.addColorStop(1, '#101831');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 12px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`STAGE ${this.stage} · MOVES: ${this.moves}`, w / 2, 20);

    const gap = 10;
    const availW = w - 36;
    const availH = h - 54;
    const cardSize = Math.max(
      40,
      Math.min(Math.floor((availW - gap * (this.cols - 1)) / this.cols), Math.floor((availH - gap * (this.rows - 1)) / this.rows), 84)
    );
    const gridW = cardSize * this.cols + gap * (this.cols - 1);
    const gridH = cardSize * this.rows + gap * (this.rows - 1);
    const startX = (w - gridW) / 2;
    const startY = 36 + Math.max(0, (availH - gridH) / 2);

    this.cardRects = [];
    for (let i = 0; i < this.cards.length; i++) {
      const col = i % this.cols;
      const row = Math.floor(i / this.cols);
      const cx = startX + col * (cardSize + gap);
      const cy = startY + row * (cardSize + gap);
      this.cardRects.push({ x: cx, y: cy, w: cardSize, h: cardSize });

      const c = this.cards[i];
      const showFront = c.flipAnim > 0.5;
      const scaleX = Math.max(0.08, Math.abs(c.flipAnim * 2 - 1));
      const emb = EMBLEMS[c.symbol % EMBLEMS.length];

      ctx.save();
      ctx.translate(cx + cardSize / 2, cy + cardSize / 2);
      ctx.scale(scaleX, 1);

      if (showFront) {
        ctx.fillStyle = c.matched ? 'rgba(16, 185, 129, 0.16)' : '#13203d';
        ctx.strokeStyle = c.matched ? '#34d399' : emb.color;
        ctx.lineWidth = c.matched ? 2.2 : 1.8;
        ctx.beginPath();
        ctx.roundRect(-cardSize / 2, -cardSize / 2, cardSize, cardSize, 12);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = emb.color;
        ctx.font = `700 ${Math.round(cardSize * 0.48)}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(emb.glyph, 0, 2);
      } else {
        ctx.fillStyle = '#0f172a';
        ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(-cardSize / 2, -cardSize / 2, cardSize, cardSize, 12);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
        ctx.font = `700 ${Math.round(cardSize * 0.34)}px "Outfit", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('?', 0, 1);
      }
      ctx.restore();
    }
  }
}
