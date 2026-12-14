import { soundEngine } from '../engine/audio';
import {
  GameCallbacks,
  GameInstance,
  GameOverPayload,
  GameStateStatus,
  VirtualInputAction,
} from '../types/arcade';

interface RegisteredListener {
  target: EventTarget;
  type: string;
  handler: EventListenerOrEventListenerObject;
  options?: AddEventListenerOptions | boolean;
}

export abstract class BaseCanvasGame implements GameInstance {
  protected container!: HTMLElement;
  protected canvas!: HTMLCanvasElement;
  protected ctx!: CanvasRenderingContext2D;
  protected callbacks!: GameCallbacks;

  protected width = 800;
  protected height = 450;
  protected dpr = 1;
  protected status: GameStateStatus = 'ready';
  protected performanceMode = false;

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private fpsFrames = 0;
  private fpsAccum = 0;

  private listeners: RegisteredListener[] = [];
  private timeouts: Set<number> = new Set();
  private intervals: Set<number> = new Set();
  private destroyed = false;

  // Touch swipe tracking
  private touchStartX = 0;
  private touchStartY = 0;
  private touchStartTime = 0;
  private touchMoved = false;

  public mount(container: HTMLElement, callbacks: GameCallbacks): void {
    this.container = container;
    this.callbacks = callbacks;
    this.destroyed = false;

    container.innerHTML = '';
    const canvas = document.createElement('canvas');
    canvas.style.width = '100%';
    canvas.style.height = '100%';
    canvas.style.display = 'block';
    canvas.className = 'game-stage-surface';
    container.appendChild(canvas);

    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) {
      throw new Error('Failed to initialize 2D canvas context.');
    }

    this.canvas = canvas;
    this.ctx = ctx;

    const rect = container.getBoundingClientRect();
    this.resize(Math.max(240, rect.width || 800), Math.max(200, rect.height || 450));

    this.attachBaseInputListeners();
    this.onInit();
    this.setStatus('ready');
    this.startLoop();
  }

  public start(): void {
    if (this.destroyed) return;
    this.onReset();
    this.setStatus('playing');
  }

  public restart(): void {
    if (this.destroyed) return;
    this.clearTimers();
    this.onReset();
    this.setStatus('playing');
  }

  public pause(): void {
    if (this.status === 'playing') {
      this.setStatus('paused');
    }
  }

  public resume(): void {
    if (this.status === 'paused') {
      this.lastTimestamp = performance.now();
      this.setStatus('playing');
    }
  }

  public setPerformanceMode(enabled: boolean): void {
    this.performanceMode = enabled;
  }

  public resize(width: number, height: number): void {
    if (!this.canvas || !this.ctx || width <= 0 || height <= 0) return;
    this.width = Math.floor(width);
    this.height = Math.floor(height);
    this.dpr = Math.min(window.devicePixelRatio || 1, this.performanceMode ? 1.5 : 2);
    this.canvas.width = Math.max(1, Math.floor(this.width * this.dpr));
    this.canvas.height = Math.max(1, Math.floor(this.height * this.dpr));
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.onResize(this.width, this.height);
  }

  public handleVirtualInput(_action: VirtualInputAction, _pressed: boolean): void {
    // Subclasses override
  }

  public destroy(): void {
    this.destroyed = true;
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.clearTimers();
    for (const l of this.listeners) {
      l.target.removeEventListener(l.type, l.handler, l.options);
    }
    this.listeners = [];
    soundEngine.stopAll();
    if (this.container) {
      this.container.innerHTML = '';
    }
  }

  protected setStatus(status: GameStateStatus): void {
    this.status = status;
    this.callbacks?.onStatusChange?.(status);
  }

  protected triggerGameOver(payload: GameOverPayload): void {
    if (this.status === 'gameover') return;
    this.setStatus('gameover');
    this.callbacks.onGameOver(payload);
  }

  protected addListener(
    target: EventTarget,
    type: string,
    handler: EventListenerOrEventListenerObject,
    options?: AddEventListenerOptions | boolean
  ): void {
    target.addEventListener(type, handler, options);
    this.listeners.push({ target, type, handler, options });
  }

  protected safeTimeout(fn: () => void, ms: number): number {
    const id = window.setTimeout(() => {
      this.timeouts.delete(id);
      if (!this.destroyed) fn();
    }, ms);
    this.timeouts.add(id);
    return id;
  }

  protected safeInterval(fn: () => void, ms: number): number {
    const id = window.setInterval(() => {
      if (!this.destroyed) fn();
    }, ms);
    this.intervals.add(id);
    return id;
  }

  protected clearTimers(): void {
    this.timeouts.forEach((id) => window.clearTimeout(id));
    this.timeouts.clear();
    this.intervals.forEach((id) => window.clearInterval(id));
    this.intervals.clear();
  }

  private attachBaseInputListeners(): void {
    this.addListener(
      this.canvas,
      'touchstart',
      (e: Event) => {
        const te = e as TouchEvent;
        if (te.touches.length === 0) return;
        const t = te.touches[0];
        this.touchStartX = t.clientX;
        this.touchStartY = t.clientY;
        this.touchStartTime = performance.now();
        this.touchMoved = false;
        const rect = this.canvas.getBoundingClientRect();
        this.onPointerDown(t.clientX - rect.left, t.clientY - rect.top);
      },
      { passive: true }
    );

    this.addListener(
      this.canvas,
      'touchmove',
      (e: Event) => {
        const te = e as TouchEvent;
        if (te.touches.length === 0) return;
        te.preventDefault();
        const t = te.touches[0];
        const rect = this.canvas.getBoundingClientRect();
        this.onPointerMove(t.clientX - rect.left, t.clientY - rect.top);

        const dx = t.clientX - this.touchStartX;
        const dy = t.clientY - this.touchStartY;
        if (!this.touchMoved && (Math.abs(dx) > 26 || Math.abs(dy) > 26)) {
          this.touchMoved = true;
          if (Math.abs(dx) > Math.abs(dy)) {
            this.onSwipe(dx > 0 ? 'right' : 'left');
          } else {
            this.onSwipe(dy > 0 ? 'down' : 'up');
          }
        }
      },
      { passive: false }
    );

    this.addListener(
      this.canvas,
      'touchend',
      (e: Event) => {
        const te = e as TouchEvent;
        const dt = performance.now() - this.touchStartTime;
        const rect = this.canvas.getBoundingClientRect();
        const last = te.changedTouches[0];
        const x = last ? last.clientX - rect.left : this.width / 2;
        const y = last ? last.clientY - rect.top : this.height / 2;
        this.onPointerUp(x, y);
        if (!this.touchMoved && dt < 350) {
          this.onTap(x, y);
        }
      },
      { passive: true }
    );

    this.addListener(this.canvas, 'mousedown', (e: Event) => {
      const me = e as MouseEvent;
      const rect = this.canvas.getBoundingClientRect();
      const x = me.clientX - rect.left;
      const y = me.clientY - rect.top;
      this.onPointerDown(x, y);
      this.onTap(x, y);
    });

    this.addListener(this.canvas, 'mousemove', (e: Event) => {
      const me = e as MouseEvent;
      const rect = this.canvas.getBoundingClientRect();
      this.onPointerMove(me.clientX - rect.left, me.clientY - rect.top);
    });

    this.addListener(window, 'mouseup', (e: Event) => {
      const me = e as MouseEvent;
      const rect = this.canvas.getBoundingClientRect();
      this.onPointerUp(me.clientX - rect.left, me.clientY - rect.top);
    });

    this.addListener(window, 'keydown', (e: Event) => {
      const ke = e as KeyboardEvent;
      if (this.status === 'playing' && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', ' '].includes(ke.key)) {
        ke.preventDefault();
      }
      this.onKeyDown(ke);
    });

    this.addListener(window, 'keyup', (e: Event) => {
      this.onKeyUp(e as KeyboardEvent);
    });
  }

  private startLoop(): void {
    this.lastTimestamp = performance.now();
    const tick = (now: number) => {
      if (this.destroyed) return;
      const rawDt = (now - this.lastTimestamp) / 1000;
      this.lastTimestamp = now;
      const dt = Math.min(0.05, Math.max(0.001, rawDt));

      this.fpsFrames++;
      this.fpsAccum += rawDt;
      if (this.fpsAccum >= 0.4) {
        const fps = Math.round(this.fpsFrames / this.fpsAccum);
        this.callbacks?.onFpsSample?.(fps);
        this.fpsFrames = 0;
        this.fpsAccum = 0;
      }

      if (this.status === 'playing') {
        this.onUpdate(dt);
      } else if (this.status === 'ready') {
        this.onIdleUpdate(dt);
      }
      this.onRender(this.ctx, this.width, this.height);

      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  protected abstract onInit(): void;
  protected abstract onReset(): void;
  protected abstract onUpdate(dt: number): void;
  protected abstract onRender(ctx: CanvasRenderingContext2D, w: number, h: number): void;

  protected onIdleUpdate(_dt: number): void {}
  protected onResize(_w: number, _h: number): void {}
  protected onKeyDown(_e: KeyboardEvent): void {}
  protected onKeyUp(_e: KeyboardEvent): void {}
  protected onSwipe(_dir: 'up' | 'down' | 'left' | 'right'): void {}
  protected onTap(_x: number, _y: number): void {}
  protected onPointerDown(_x: number, _y: number): void {}
  protected onPointerMove(_x: number, _y: number): void {}
  protected onPointerUp(_x: number, _y: number): void {}
}
