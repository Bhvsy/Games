import { soundEngine } from '../engine/audio';
import { BaseCanvasGame } from './BaseCanvasGame';

type Phase = 'memorize' | 'transform' | 'recall' | 'result';
type TransformKind = 'none' | 'rot90cw' | 'rot90ccw' | 'rot180' | 'invert';

export class PhantomMemoryGame extends BaseCanvasGame {
  private round = 1;
  private gridSize = 3;
  private score = 0;
  private lives = 3;

  private phase: Phase = 'memorize';
  private phaseTimer = 0;
  private transformKind: TransformKind = 'none';
  private visualAngle = 0;
  private targetAngle = 0;

  private originalTargets: Set<number> = new Set();
  private expectedTargets: Set<number> = new Set();
  private selectedCells: Set<number> = new Set();
  private wrongCells: Set<number> = new Set();

  private statusBanner = '';

  protected onInit(): void {
    this.onReset();
  }

  protected onReset(): void {
    this.round = 1;
    this.score = 0;
    this.lives = 3;
    this.setupRound();
  }

  private emitHud(): void {
    this.callbacks.onHudUpdate({
      score: this.score,
      lives: this.lives,
      maxLives: 3,
      secondaryLabel: 'Round',
      secondaryValue: String(this.round),
      extraText: this.statusBanner,
    });
  }

  private transformIndex(idx: number, n: number, kind: TransformKind): number {
    const r = Math.floor(idx / n);
    const c = idx % n;
    if (kind === 'rot90cw') {
      return c * n + (n - 1 - r);
    }
    if (kind === 'rot90ccw') {
      return (n - 1 - c) * n + r;
    }
    if (kind === 'rot180') {
      return (n - 1 - r) * n + (n - 1 - c);
    }
    return idx;
  }

  private setupRound(): void {
    this.gridSize = this.round <= 2 ? 3 : this.round <= 6 ? 4 : 5;
    const total = this.gridSize * this.gridSize;
    const tileCount = Math.min(Math.floor(total * 0.48), 3 + Math.floor(this.round * 0.85));

    this.originalTargets.clear();
    while (this.originalTargets.size < tileCount) {
      this.originalTargets.add(Math.floor(Math.random() * total));
    }

    // Choose transformation
    if (this.round === 1) {
      this.transformKind = 'none';
    } else if (this.round >= 5 && this.round % 3 === 0) {
      this.transformKind = 'invert';
    } else {
      const rots: TransformKind[] = ['rot90cw', 'rot90ccw', 'rot180'];
      this.transformKind = rots[(this.round - 2) % rots.length];
    }

    this.expectedTargets.clear();
    if (this.transformKind === 'invert') {
      // Pick the inverse of the smaller pattern (keep count manageable by inverting a larger set)
      // Actually flash (total - tileCount) tiles? Better: invert only on 3x3/4x4 with small complement!
      const complementCount = Math.max(3, Math.min(6, tileCount));
      this.originalTargets.clear();
      const nonTargets = new Set<number>();
      while (nonTargets.size < complementCount) {
        nonTargets.add(Math.floor(Math.random() * total));
      }
      for (let i = 0; i < total; i++) {
        if (!nonTargets.has(i)) this.originalTargets.add(i);
        else this.expectedTargets.add(i);
      }
    } else {
      this.originalTargets.forEach((idx) => {
        this.expectedTargets.add(this.transformIndex(idx, this.gridSize, this.transformKind));
      });
    }

    this.selectedCells.clear();
    this.wrongCells.clear();
    this.visualAngle = 0;
    this.targetAngle =
      this.transformKind === 'rot90cw'
        ? Math.PI / 2
        : this.transformKind === 'rot90ccw'
          ? -Math.PI / 2
          : this.transformKind === 'rot180'
            ? Math.PI
            : 0;

    this.phase = 'memorize';
    this.phaseTimer = Math.max(1.5, 2.3 - this.round * 0.06);
    this.statusBanner = 'MEMORIZE THE GLOWING TILES';
    soundEngine.tick(true);
    this.emitHud();
  }

  private getBoardGeometry() {
    const pad = 8;
    const maxBoard = Math.min(this.width - 48, this.height - 110, 360);
    const cell = Math.floor((maxBoard - pad * (this.gridSize - 1)) / this.gridSize);
    const boardPx = cell * this.gridSize + pad * (this.gridSize - 1);
    const ox = Math.floor((this.width - boardPx) / 2);
    const oy = Math.floor((this.height - boardPx) / 2) + 16;
    return { cell, pad, boardPx, ox, oy };
  }

  protected onTap(x: number, y: number): void {
    if (this.status !== 'playing' || this.phase !== 'recall') return;
    const { cell, pad, ox, oy } = this.getBoardGeometry();

    for (let r = 0; r < this.gridSize; r++) {
      for (let c = 0; c < this.gridSize; c++) {
        const cx = ox + c * (cell + pad);
        const cy = oy + r * (cell + pad);
        if (x >= cx && x <= cx + cell && y >= cy && y <= cy + cell) {
          const idx = r * this.gridSize + c;
          if (this.selectedCells.has(idx) || this.wrongCells.has(idx)) return;

          if (this.expectedTargets.has(idx)) {
            this.selectedCells.add(idx);
            soundEngine.correct(this.selectedCells.size);
            if (this.selectedCells.size === this.expectedTargets.size) {
              const pts = 80 + this.round * 35 + (this.transformKind !== 'none' ? 50 : 0);
              this.score += pts;
              this.phase = 'result';
              this.phaseTimer = 0.95;
              this.statusBanner = `MATRIX SOLVED! (+${pts})`;
              soundEngine.powerup();
              this.emitHud();
            }
          } else {
            this.wrongCells.add(idx);
            this.lives--;
            soundEngine.wrong();
            this.emitHud();
            if (this.lives <= 0) {
              this.triggerGameOver({
                score: this.score,
                reason: 'Spatial map fractured — 3 errors reached',
                stats: [
                  { label: 'Round Reached', value: String(this.round) },
                  { label: 'Final Grid', value: `${this.gridSize}×${this.gridSize}` },
                ],
              });
            }
          }
          return;
        }
      }
    }
  }

  protected onUpdate(dt: number): void {
    if (this.phase === 'memorize') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        if (this.transformKind === 'none') {
          this.phase = 'recall';
          this.statusBanner = `RECALL ${this.expectedTargets.size} TILES`;
        } else {
          this.phase = 'transform';
          this.phaseTimer = 1.05;
          this.statusBanner =
            this.transformKind === 'rot90cw'
              ? 'ROTATING MATRIX 90° CLOCKWISE...'
              : this.transformKind === 'rot90ccw'
                ? 'ROTATING MATRIX 90° COUNTER-CLOCKWISE...'
                : this.transformKind === 'rot180'
                  ? 'ROTATING MATRIX 180°...'
                  : 'INVERTING POLARITY — TAP DARK TILES!';
          soundEngine.slide();
        }
        this.emitHud();
      }
    } else if (this.phase === 'transform') {
      this.phaseTimer -= dt;
      const progress = Math.min(1, 1 - this.phaseTimer / 1.05);
      // Smooth cubic ease
      const eased = 1 - Math.pow(1 - progress, 3);
      this.visualAngle = this.targetAngle * eased;
      if (this.phaseTimer <= 0) {
        this.visualAngle = 0;
        this.phase = 'recall';
        const hint =
          this.transformKind === 'rot90cw'
            ? '90° CW APPLIED'
            : this.transformKind === 'rot90ccw'
              ? '90° CCW APPLIED'
              : this.transformKind === 'rot180'
                ? '180° FLIP APPLIED'
                : 'INVERTED — TAP THE UNLIT TILES';
        this.statusBanner = `${hint} · FIND ${this.expectedTargets.size}`;
        this.emitHud();
      }
    } else if (this.phase === 'result') {
      this.phaseTimer -= dt;
      if (this.phaseTimer <= 0) {
        this.round++;
        this.setupRound();
      }
    }
  }

  protected onRender(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    ctx.fillStyle = '#070A12';
    ctx.fillRect(0, 0, w, h);

    // Phase Banner
    const accent =
      this.phase === 'memorize'
        ? '#06B6D4'
        : this.phase === 'transform'
          ? '#F59E0B'
          : this.phase === 'result'
            ? '#10B981'
            : '#8B5CF6';
    ctx.fillStyle = accent;
    ctx.font = '700 14px Outfit, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(this.statusBanner, w / 2, 28);

    const { cell, pad, boardPx, ox, oy } = this.getBoardGeometry();
    const cx = ox + boardPx / 2;
    const cy = oy + boardPx / 2;

    ctx.save();
    ctx.translate(cx, cy);
    if (this.phase === 'transform') {
      ctx.rotate(this.visualAngle);
    }
    ctx.translate(-boardPx / 2, -boardPx / 2);

    // Subtle directional notch on top edge so player can visually track rotation!
    ctx.fillStyle = accent;
    ctx.fillRect(boardPx / 2 - 22, -10, 44, 4);

    for (let r = 0; r < this.gridSize; r++) {
      for (let c = 0; c < this.gridSize; c++) {
        const idx = r * this.gridSize + c;
        const x = c * (cell + pad);
        const y = r * (cell + pad);

        let fill = '#0F172A';
        let stroke = 'rgba(148, 163, 184, 0.18)';

        if (this.phase === 'memorize' && this.originalTargets.has(idx)) {
          fill = this.transformKind === 'invert' ? '#8B5CF6' : '#06B6D4';
          stroke = '#E0F2FE';
        } else if (this.phase === 'recall' || this.phase === 'result') {
          if (this.selectedCells.has(idx)) {
            fill = '#10B981';
            stroke = '#A7F3D0';
          } else if (this.wrongCells.has(idx)) {
            fill = '#F43F5E';
            stroke = '#FECDD3';
          }
        }

        ctx.fillStyle = fill;
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(x, y, cell, cell, 10);
        ctx.fill();
        ctx.stroke();
      }
    }

    ctx.restore();
  }
}
