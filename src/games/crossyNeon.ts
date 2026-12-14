import { soundEngine } from '../engine/audio';
import { VirtualInputAction } from '../types/arcade';
import { BaseCanvasGame } from './BaseCanvasGame';

interface LaneItem {
  x: number;
  w: number;
}

interface Lane {
  rowIdx: number;
  kind: 'safe' | 'road' | 'river';
  speed: number;
  items: LaneItem[];
  color: string;
}

export class CrossyNeonGame extends BaseCanvasGame {
  private cols = 11;
  private px = 5;
  private py = 0; // row index going upward (0, 1, 2...)
  private maxRow = 0;
  private cameraRow = -2;
  private lanes: Map<number, Lane> = new Map();

  protected onInit(): void {
    this.onReset();
  }

  protected onReset(): void {
    this.px = 5;
    this.py = 0;
    this.maxRow = 0;
    this.cameraRow = -1.5;
    this.lanes.clear();
    for (let r = -3; r <= 24; r++) this.ensureLane(r);
    this.emitHud();
  }

  private ensureLane(rowIdx: number): Lane {
    const existing = this.lanes.get(rowIdx);
    if (existing) return existing;

    let kind: Lane['kind'] = 'safe';
    if (rowIdx > 1) {
      const mod = rowIdx % 7;
      if (mod === 0) kind = 'safe';
      else if (mod <= 3) kind = 'road';
      else if (mod === 4) kind = 'safe';
      else kind = 'river';
    }

    const dir = rowIdx % 2 === 0 ? 1 : -1;
    const baseSpd = 1.6 + Math.min(3.0, rowIdx * 0.035) + Math.random() * 1.1;
    const items: LaneItem[] = [];
    if (kind === 'road') {
      const count = 2 + (rowIdx % 2);
      const gap = this.cols / count;
      for (let i = 0; i < count; i++) {
        items.push({ x: i * gap + Math.random() * 1.2, w: 1.5 + (rowIdx % 2) * 0.5 });
      }
    } else if (kind === 'river') {
      const count = 3;
      const gap = this.cols / count;
      for (let i = 0; i < count; i++) {
        items.push({ x: i * gap, w: 2.35 });
      }
    }

    const lane: Lane = {
      rowIdx,
      kind,
      speed: kind === 'safe' ? 0 : baseSpd * dir,
      items,
      color: kind === 'road' ? (dir > 0 ? '#F43F5E' : '#F59E0B') : '#06B6D4',
    };
    this.lanes.set(rowIdx, lane);
    return lane;
  }

  private emitHud(): void {
    this.callbacks.onHudUpdate({
      score: this.maxRow,
      secondaryLabel: 'Row',
      secondaryValue: String(this.py),
      extraText: 'Hop roads & ride river rafts',
    });
  }

  private hop(dx: number, dy: number): void {
    if (this.status !== 'playing') return;
    const nx = Math.max(0.4, Math.min(this.cols - 0.4, Math.round(this.px) + dx));
    const ny = Math.max(Math.floor(this.cameraRow), this.py + dy);
    this.px = nx;
    this.py = ny;
    if (this.py > this.maxRow) {
      this.maxRow = this.py;
      for (let r = this.maxRow; r <= this.maxRow + 20; r++) this.ensureLane(r);
      soundEngine.coin(1);
    } else {
      soundEngine.laneSwitch();
    }
    this.emitHud();
  }

  protected onKeyDown(e: KeyboardEvent): void {
    if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W' || e.key === ' ') this.hop(0, 1);
    else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') this.hop(0, -1);
    else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') this.hop(-1, 0);
    else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') this.hop(1, 0);
  }

  protected onSwipe(dir: 'up' | 'down' | 'left' | 'right'): void {
    if (dir === 'up') this.hop(0, 1);
    else if (dir === 'down') this.hop(0, -1);
    else if (dir === 'left') this.hop(-1, 0);
    else if (dir === 'right') this.hop(1, 0);
  }

  protected onTap(): void {
    this.hop(0, 1);
  }

  public handleVirtualInput(action: VirtualInputAction, pressed: boolean): void {
    if (!pressed || this.status !== 'playing') return;
    if (action === 'up' || action === 'action') this.hop(0, 1);
    else if (action === 'down') this.hop(0, -1);
    else if (action === 'left') this.hop(-1, 0);
    else if (action === 'right') this.hop(1, 0);
  }

  protected onUpdate(dt: number): void {
    // Camera follows smoothly upward
    const desiredCam = Math.max(this.cameraRow + dt * 0.45, this.py - 3.2);
    this.cameraRow += (desiredCam - this.cameraRow) * Math.min(1, dt * 6);

    // Move road cars & river logs
    for (const lane of this.lanes.values()) {
      if (lane.rowIdx < this.cameraRow - 4 || lane.rowIdx > this.cameraRow + 18) continue;
      for (const it of lane.items) {
        it.x += lane.speed * dt;
        if (lane.speed > 0 && it.x > this.cols + 2) it.x = -it.w - 1;
        if (lane.speed < 0 && it.x + it.w < -2) it.x = this.cols + 1;
      }
    }

    // Check current lane hazard
    const curLane = this.ensureLane(this.py);
    if (curLane.kind === 'road') {
      for (const car of curLane.items) {
        if (this.px + 0.32 > car.x && this.px - 0.32 < car.x + car.w) {
          this.fail('Hit by an oncoming neon hover-truck');
          return;
        }
      }
    } else if (curLane.kind === 'river') {
      let onRaft = false;
      for (const raft of curLane.items) {
        if (this.px >= raft.x - 0.25 && this.px <= raft.x + raft.w + 0.25) {
          onRaft = true;
          this.px += curLane.speed * dt;
          break;
        }
      }
      if (!onRaft || this.px < -0.3 || this.px > this.cols + 0.3) {
        this.fail('Fell into the plasma river');
        return;
      }
    }

    if (this.py < this.cameraRow - 0.6) {
      this.fail('Swept off the trailing horizon');
    }
  }

  private fail(reason: string): void {
    soundEngine.crash();
    this.triggerGameOver({
      score: this.maxRow,
      reason,
      stats: [{ label: 'Furthest Row', value: String(this.maxRow) }],
    });
  }

  protected onRender(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    ctx.fillStyle = '#070A12';
    ctx.fillRect(0, 0, w, h);

    const cell = Math.min(w / this.cols, h / 11);
    const boardW = cell * this.cols;
    const ox = (w - boardW) / 2;

    const minR = Math.floor(this.cameraRow) - 1;
    const maxR = minR + 13;

    for (let r = minR; r <= maxR; r++) {
      const lane = this.ensureLane(r);
      const sy = h - (r - this.cameraRow + 1.5) * cell;
      if (lane.kind === 'safe') ctx.fillStyle = '#0D1729';
      else if (lane.kind === 'road') ctx.fillStyle = '#111625';
      else ctx.fillStyle = '#07223B';
      ctx.fillRect(ox, sy, boardW, cell + 1);

      // Subtle lane stripe
      ctx.fillStyle = 'rgba(255,255,255,0.04)';
      ctx.fillRect(ox, sy, boardW, 1);

      for (const it of lane.items) {
        const ix = ox + it.x * cell;
        const iw = it.w * cell;
        ctx.fillStyle = lane.kind === 'river' ? '#0891B2' : lane.color;
        ctx.beginPath();
        ctx.roundRect(ix + 2, sy + cell * 0.16, iw - 4, cell * 0.68, 6);
        ctx.fill();
      }
    }

    // Player hopper
    const pxScreen = ox + this.px * cell;
    const pyScreen = h - (this.py - this.cameraRow + 1) * cell;
    ctx.fillStyle = '#34D399';
    ctx.beginPath();
    ctx.roundRect(pxScreen - cell * 0.34, pyScreen - cell * 0.34, cell * 0.68, cell * 0.68, 8);
    ctx.fill();
    ctx.fillStyle = '#070A12';
    ctx.fillRect(pxScreen - 6, pyScreen - 5, 4, 4);
    ctx.fillRect(pxScreen + 2, pyScreen - 5, 4, 4);
  }
}
