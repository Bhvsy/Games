// Procedural Web Audio API synthesizer + Mobile Haptics engine (zero external audio files)

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private activeNodes: Set<AudioNode> = new Set();
  private muted = false;
  private volume = 0.55;
  private hapticsEnabled = true;

  private ensureContext(): AudioContext | null {
    if (this.muted || this.volume <= 0.001) return null;
    if (typeof window === 'undefined') return null;

    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.volume;
      this.masterGain.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }

    return this.ctx;
  }

  public configure(opts: { muted?: boolean; volume?: number; haptics?: boolean }) {
    if (typeof opts.muted === 'boolean') this.muted = opts.muted;
    if (typeof opts.volume === 'number') this.volume = Math.max(0, Math.min(1, opts.volume));
    if (typeof opts.haptics === 'boolean') this.hapticsEnabled = opts.haptics;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : this.volume, this.ctx.currentTime, 0.015);
    }
  }

  public vibrate(pattern: number | number[]) {
    if (!this.hapticsEnabled) return;
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(pattern);
      } catch {
        // Ignore on unsupported webviews
      }
    }
  }

  public stopAll() {
    this.activeNodes.forEach((node) => {
      try {
        if ('stop' in node && typeof (node as OscillatorNode).stop === 'function') {
          (node as OscillatorNode).stop();
        }
        node.disconnect();
      } catch {
        // Already stopped
      }
    });
    this.activeNodes.clear();
  }

  private playTone(
    freq: number,
    endFreq: number,
    duration: number,
    type: OscillatorType = 'sine',
    gainPeak = 0.22,
    delay = 0
  ) {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(40, freq), now);
    if (endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + Math.min(0.015, duration * 0.25));
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(gain);
    gain.connect(this.masterGain);

    this.activeNodes.add(osc);
    osc.onended = () => {
      this.activeNodes.delete(osc);
      osc.disconnect();
      gain.disconnect();
    };

    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private playNoise(duration: number, gainPeak = 0.2, filterFreq = 1200) {
    const ctx = this.ensureContext();
    if (!ctx || !this.masterGain) return;

    const bufferSize = Math.max(1, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(filterFreq, ctx.currentTime);
    filter.frequency.exponentialRampToValueAtTime(120, ctx.currentTime + duration);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(gainPeak, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.masterGain);

    this.activeNodes.add(src);
    src.onended = () => {
      this.activeNodes.delete(src);
      src.disconnect();
      filter.disconnect();
      gain.disconnect();
    };

    src.start();
  }

  private lastUiClickAt = 0;

  public click() {
    this.playTone(540, 680, 0.045, 'triangle', 0.11);
  }

  public uiClick() {
    const now = performance.now();
    if (now - this.lastUiClickAt < 45) return;
    this.lastUiClickAt = now;
    // Crisp tactile glass tap: short harmonic transient + soft crystalline shimmer
    this.playTone(720, 1080, 0.032, 'sine', 0.09);
    this.playTone(1440, 1920, 0.022, 'triangle', 0.04, 0.008);
  }

  public jump() {
    this.playTone(220, 560, 0.14, 'sine', 0.18);
  }

  public slide() {
    this.playTone(340, 120, 0.12, 'sawtooth', 0.1);
  }

  public laneSwitch() {
    this.playTone(420, 620, 0.06, 'triangle', 0.12);
  }

  public coin(combo = 1) {
    const base = 660 * Math.pow(1.06, Math.min(12, combo - 1));
    this.playTone(base, base * 1.4, 0.09, 'sine', 0.18);
    this.playTone(base * 1.5, base * 1.5, 0.11, 'triangle', 0.14, 0.05);
    this.vibrate(12);
  }

  public laser() {
    this.playTone(880, 210, 0.09, 'sawtooth', 0.12);
  }

  public brickHit(pitchStep = 0) {
    const freq = 320 * Math.pow(1.07, Math.min(16, pitchStep));
    this.playTone(freq, freq * 1.15, 0.08, 'triangle', 0.2);
    this.vibrate(10);
  }

  public merge(power: number) {
    const freq = 220 * Math.pow(1.12, Math.min(14, power));
    this.playTone(freq, freq * 1.25, 0.13, 'sine', 0.22);
    this.vibrate(14);
  }

  public explosion() {
    this.playNoise(0.28, 0.28, 950);
    this.playTone(140, 42, 0.25, 'sawtooth', 0.22);
    this.vibrate([30, 20, 40]);
  }

  public crash() {
    this.playNoise(0.22, 0.24, 700);
    this.playTone(180, 55, 0.24, 'square', 0.18);
    this.vibrate([45, 30, 60]);
  }

  public correct(streak = 1) {
    const f = 520 * Math.pow(1.05, Math.min(12, streak));
    this.playTone(f, f * 1.25, 0.09, 'sine', 0.2);
    this.vibrate(10);
  }

  public wrong() {
    this.playTone(190, 120, 0.22, 'sawtooth', 0.2);
    this.vibrate([50, 25, 50]);
  }

  public tick(accent = false) {
    this.playTone(accent ? 880 : 480, accent ? 880 : 480, 0.035, 'sine', accent ? 0.14 : 0.08);
  }

  public powerup() {
    this.playTone(440, 660, 0.09, 'triangle', 0.18, 0);
    this.playTone(660, 880, 0.11, 'triangle', 0.18, 0.07);
    this.playTone(880, 1180, 0.16, 'sine', 0.2, 0.14);
    this.vibrate([15, 15, 25]);
  }

  public levelUp() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this.playTone(n, n, 0.16, 'triangle', 0.2, i * 0.08);
    });
    this.vibrate([20, 20, 40]);
  }
}

export const soundEngine = new SoundEngine();
