import { soundEngine } from '../engine/audio';
import { VirtualInputAction } from '../types/arcade';
import { BaseCanvasGame } from './BaseCanvasGame';

export class NeonPongGame extends BaseCanvasGame {
  private twoPlayer = false;
  private p1Y = 200;
  private p2Y = 200;
  private paddleH = 84;
  private bx = 400;
  private by = 225;
  private bvx = 340;
  private bvy = 160;
  private p1Score = 0;
  private p2Score = 0;
  private rally = 0;
  private arcadePts = 0;
  private keys: Record<string, boolean> = {};
  private modeBtn = { x: 0, y: 0, w: 0, h: 0 };

  protected onInit(): void {
    this.onReset();
  }

  protected onReset(): void {
    this.p1Score = 0;
    this.p2Score = 0;
    this.arcadePts = 0;
    this.p1Y = this.height / 2;
    this.p2Y = this.height / 2;
    this.serveBall(1);
    this.emitHud();
  }

  private serveBall(dir: 1 | -1): void {
    this.bx = this.width / 2;
    this.by = this.height / 2;
    const ang = (Math.random() - 0.5) * 0.85;
    const spd = 350;
    this.bvx = Math.cos(ang) * spd * dir;
    this.bvy = Math.sin(ang) * spd;
    this.rally = 0;
  }

  private emitHud(): void {
    this.callbacks.onHudUpdate({
      score: this.arcadePts,
      secondaryLabel: 'Match',
      secondaryValue: `${this.p1Score} - ${this.p2Score}`,
      extraText: `${this.twoPlayer ? '2P Local (W/S vs ↑/↓)' : '1P vs AI'} · Rally ${this.rally}`,
    });
  }

  protected onKeyDown(e: KeyboardEvent): void {
    this.keys[e.key.toLowerCase()] = true;
  }

  protected onKeyUp(e: KeyboardEvent): void {
    this.keys[e.key.toLowerCase()] = false;
  }

  protected onPointerMove(_x: number, y: number): void {
    if (this.status !== 'playing' || this.twoPlayer) return;
    this.p1Y = Math.max(this.paddleH / 2 + 8, Math.min(this.height - this.paddleH / 2 - 8, y));
  }

  protected onTap(x: number, y: number): void {
    const b = this.modeBtn;
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
      this.twoPlayer = !this.twoPlayer;
      soundEngine.click();
      this.onReset();
    }
  }

  public handleVirtualInput(action: VirtualInputAction, pressed: boolean): void {
    if (action === 'up') this.keys['w'] = pressed;
    else if (action === 'down') this.keys['s'] = pressed;
  }

  protected onUpdate(dt: number): void {
    const padSpd = 430;
    if (this.keys['w'] || (!this.twoPlayer && this.keys['arrowup'])) this.p1Y -= padSpd * dt;
    if (this.keys['s'] || (!this.twoPlayer && this.keys['arrowdown'])) this.p1Y += padSpd * dt;

    if (this.twoPlayer) {
      if (this.keys['arrowup']) this.p2Y -= padSpd * dt;
      if (this.keys['arrowdown']) this.p2Y += padSpd * dt;
    } else {
      const target = this.bvx > 0 ? this.by : this.height / 2;
      const diff = target - this.p2Y;
      this.p2Y += Math.sign(diff) * Math.min(Math.abs(diff), 335 * dt);
    }

    const half = this.paddleH / 2;
    this.p1Y = Math.max(half + 6, Math.min(this.height - half - 6, this.p1Y));
    this.p2Y = Math.max(half + 6, Math.min(this.height - half - 6, this.p2Y));

    this.bx += this.bvx * dt;
    this.by += this.bvy * dt;

    if (this.by < 8) { this.by = 8; this.bvy = Math.abs(this.bvy); soundEngine.tick(false); }
    if (this.by > this.height - 8) { this.by = this.height - 8; this.bvy = -Math.abs(this.bvy); soundEngine.tick(false); }

    const p1X = 28;
    const p2X = this.width - 28;

    // Left paddle bounce
    if (this.bvx < 0 && this.bx - 8 <= p1X + 6 && this.bx >= p1X - 8 && Math.abs(this.by - this.p1Y) <= half + 8) {
      const rel = (this.by - this.p1Y) / half;
      const spd = Math.min(720, Math.hypot(this.bvx, this.bvy) * 1.055);
      const ang = rel * 1.05;
      this.bvx = Math.cos(ang) * spd;
      this.bvy = Math.sin(ang) * spd;
      this.bx = p1X + 15;
      this.rally++;
      this.arcadePts += 15;
      soundEngine.brickHit(Math.min(14, this.rally));
      this.emitHud();
    }

    // Right paddle bounce
    if (this.bvx > 0 && this.bx + 8 >= p2X - 6 && this.bx <= p2X + 8 && Math.abs(this.by - this.p2Y) <= half + 8) {
      const rel = (this.by - this.p2Y) / half;
      const spd = Math.min(720, Math.hypot(this.bvx, this.bvy) * 1.055);
      const ang = rel * 1.05;
      this.bvx = -Math.cos(ang) * spd;
      this.bvy = Math.sin(ang) * spd;
      this.bx = p2X - 15;
      this.rally++;
      soundEngine.brickHit(Math.min(14, this.rally));
      this.emitHud();
    }

    // Scoring
    if (this.bx < -16) {
      this.p2Score++;
      soundEngine.wrong();
      this.checkWin() || this.serveBall(1);
      this.emitHud();
    } else if (this.bx > this.width + 16) {
      this.p1Score++;
      this.arcadePts += 100;
      soundEngine.coin(4);
      this.checkWin() || this.serveBall(-1);
      this.emitHud();
    }
  }

  private checkWin(): boolean {
    if (this.p1Score >= 7 || this.p2Score >= 7) {
      const p1Won = this.p1Score >= 7;
      if (p1Won) soundEngine.levelUp();
      this.triggerGameOver({
        score: this.arcadePts + (p1Won ? 250 : 0),
        isWin: p1Won,
        reason: p1Won ? 'Player 1 wins the 7-point match!' : this.twoPlayer ? 'Player 2 wins the match!' : 'AI claimed the 7-point match',
        stats: [
          { label: 'Final Score', value: `${this.p1Score} – ${this.p2Score}` },
          { label: 'Arcade Points', value: String(this.arcadePts) },
        ],
      });
      return true;
    }
    return false;
  }

  protected onRender(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    ctx.fillStyle = '#070A12';
    ctx.fillRect(0, 0, w, h);

    // Center dashed line
    ctx.strokeStyle = 'rgba(148,163,184,0.18)';
    ctx.lineWidth = 2;
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.moveTo(w / 2, 0);
    ctx.lineTo(w / 2, h);
    ctx.stroke();
    ctx.setLineDash([]);

    // Large subtle scoreboard
    ctx.fillStyle = 'rgba(226,232,240,0.14)';
    ctx.font = '800 54px Outfit, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(this.p1Score), w * 0.35, 76);
    ctx.fillText(String(this.p2Score), w * 0.65, 76);

    // Mode toggle button
    const bw = 132;
    const bh = 26;
    const bx = w / 2 - bw / 2;
    const by = 12;
    this.modeBtn = { x: bx, y: by, w: bw, h: bh };
    ctx.fillStyle = '#0F172A';
    ctx.strokeStyle = 'rgba(6,182,212,0.45)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(bx, by, bw, bh, 7);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#E0F2FE';
    ctx.font = '600 11px "Plus Jakarta Sans", sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText(this.twoPlayer ? 'Mode: 2P Local' : 'Mode: 1P vs AI', bx + bw / 2, by + bh / 2);

    // Paddles
    const half = this.paddleH / 2;
    ctx.fillStyle = '#22D3EE';
    ctx.beginPath();
    ctx.roundRect(22, this.p1Y - half, 12, this.paddleH, 6);
    ctx.fill();

    ctx.fillStyle = '#EC4899';
    ctx.beginPath();
    ctx.roundRect(w - 34, this.p2Y - half, 12, this.paddleH, 6);
    ctx.fill();

    // Ball
    ctx.fillStyle = '#F8FAFC';
    ctx.beginPath();
    ctx.arc(this.bx, this.by, 8, 0, Math.PI * 2);
    ctx.fill();
  }
}
