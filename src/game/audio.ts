import { loadMutedPreference, saveMutedPreference } from './data';

type OscWave = OscillatorType;

export type SfxName =
  | 'step'
  | 'cursor'
  | 'confirm'
  | 'cancel'
  | 'blocked'
  | 'door'
  | 'encounter'
  | 'boss'
  | 'slash'
  | 'fire'
  | 'hitPlayer'
  | 'heal'
  | 'coin'
  | 'chest'
  | 'save'
  | 'levelUp'
  | 'victory'
  | 'defeat'
  | 'flee'
  | 'ending';

export class ChiptuneAudio {
  private ctx: AudioContext | null = null;
  private noiseBuffer: AudioBuffer | null = null;
  private muted: boolean = loadMutedPreference();
  private stepFlip = false;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(value: boolean): void {
    this.muted = value;
    saveMutedPreference(value);
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    if (!this.muted) {
      this.play('cursor');
    }
    return this.muted;
  }

  public unlock(): void {
    if (this.muted) return;
    const ctx = this.ensureContext();
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  }

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext })
          .webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private getNoiseBuffer(ctx: AudioContext): AudioBuffer {
    if (!this.noiseBuffer) {
      const length = Math.floor(ctx.sampleRate * 0.4);
      const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuffer = buffer;
    }
    return this.noiseBuffer;
  }

  private tone(
    freq: number,
    duration: number,
    opts?: {
      wave?: OscWave;
      gain?: number;
      delay?: number;
      slideTo?: number;
    }
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + (opts?.delay ?? 0);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = opts?.wave ?? 'square';
    osc.frequency.setValueAtTime(Math.max(40, freq), now);
    if (opts?.slideTo) {
      osc.frequency.exponentialRampToValueAtTime(
        Math.max(40, opts.slideTo),
        now + duration
      );
    }
    const peak = opts?.gain ?? 0.08;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(peak, now + Math.min(0.012, duration * 0.25));
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  private noise(
    duration: number,
    opts?: { gain?: number; delay?: number; cutoff?: number }
  ): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + (opts?.delay ?? 0);
    const src = ctx.createBufferSource();
    src.buffer = this.getNoiseBuffer(ctx);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(opts?.cutoff ?? 1600, now);
    const g = ctx.createGain();
    const peak = opts?.gain ?? 0.06;
    g.gain.setValueAtTime(peak, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    src.connect(filter);
    filter.connect(g);
    g.connect(ctx.destination);
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  public play(name: SfxName): void {
    if (this.muted) return;
    switch (name) {
      case 'step': {
        this.stepFlip = !this.stepFlip;
        this.tone(this.stepFlip ? 128 : 146, 0.045, {
          wave: 'triangle',
          gain: 0.055,
          slideTo: 85,
        });
        break;
      }
      case 'cursor':
        this.tone(660, 0.045, { wave: 'square', gain: 0.04 });
        break;
      case 'confirm':
        this.tone(523.25, 0.06, { wave: 'square', gain: 0.05 });
        this.tone(783.99, 0.09, { wave: 'square', gain: 0.05, delay: 0.05 });
        break;
      case 'cancel':
        this.tone(420, 0.06, { wave: 'triangle', gain: 0.06 });
        this.tone(280, 0.09, { wave: 'triangle', gain: 0.06, delay: 0.05 });
        break;
      case 'blocked':
        this.tone(150, 0.08, { wave: 'square', gain: 0.045, slideTo: 110 });
        break;
      case 'door':
        this.tone(260, 0.08, { wave: 'triangle', gain: 0.07 });
        this.tone(392, 0.1, { wave: 'triangle', gain: 0.07, delay: 0.07 });
        this.tone(523.25, 0.14, { wave: 'triangle', gain: 0.06, delay: 0.15 });
        break;
      case 'encounter':
        this.tone(220, 0.09, { wave: 'sawtooth', gain: 0.05, slideTo: 330 });
        this.tone(330, 0.09, {
          wave: 'sawtooth',
          gain: 0.05,
          delay: 0.08,
          slideTo: 493,
        });
        this.tone(493, 0.16, {
          wave: 'square',
          gain: 0.055,
          delay: 0.16,
          slideTo: 247,
        });
        break;
      case 'boss':
        [146.83, 138.59, 130.81, 110].forEach((f, i) => {
          this.tone(f, 0.16, {
            wave: 'sawtooth',
            gain: 0.065,
            delay: i * 0.14,
            slideTo: f * 0.9,
          });
        });
        this.noise(0.28, { gain: 0.06, delay: 0.1, cutoff: 700 });
        break;
      case 'slash':
        this.noise(0.11, { gain: 0.08, cutoff: 2600 });
        this.tone(420, 0.09, { wave: 'sawtooth', gain: 0.055, slideTo: 110 });
        this.tone(180, 0.08, {
          wave: 'square',
          gain: 0.05,
          delay: 0.05,
          slideTo: 75,
        });
        break;
      case 'fire':
        this.noise(0.28, { gain: 0.09, cutoff: 1400 });
        this.tone(220, 0.18, { wave: 'sawtooth', gain: 0.055, slideTo: 520 });
        this.tone(520, 0.22, {
          wave: 'triangle',
          gain: 0.06,
          delay: 0.09,
          slideTo: 120,
        });
        break;
      case 'hitPlayer':
        this.noise(0.12, { gain: 0.08, cutoff: 900 });
        this.tone(160, 0.14, { wave: 'square', gain: 0.065, slideTo: 62 });
        break;
      case 'heal':
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
          this.tone(f, 0.12, { wave: 'triangle', gain: 0.065, delay: i * 0.065 });
        });
        break;
      case 'coin':
        this.tone(987.77, 0.07, { wave: 'square', gain: 0.05 });
        this.tone(1318.51, 0.16, { wave: 'square', gain: 0.05, delay: 0.06 });
        break;
      case 'chest':
        [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => {
          this.tone(f, 0.13, { wave: 'square', gain: 0.045, delay: i * 0.08 });
        });
        break;
      case 'save':
        this.tone(587.33, 0.07, { wave: 'triangle', gain: 0.06 });
        this.tone(880, 0.16, { wave: 'triangle', gain: 0.06, delay: 0.06 });
        break;
      case 'levelUp':
        [523.25, 659.25, 783.99, 1046.5, 987.77, 1318.51].forEach((f, i) => {
          this.tone(f, i === 5 ? 0.28 : 0.09, {
            wave: 'square',
            gain: 0.048,
            delay: i * 0.075,
          });
        });
        break;
      case 'victory':
        [523.25, 523.25, 659.25, 783.99].forEach((f, i) => {
          this.tone(f, i === 3 ? 0.26 : 0.1, {
            wave: 'square',
            gain: 0.048,
            delay: i * 0.11,
          });
        });
        break;
      case 'defeat':
        [392, 349.23, 329.63, 261.63].forEach((f, i) => {
          this.tone(f, i === 3 ? 0.34 : 0.16, {
            wave: 'triangle',
            gain: 0.065,
            delay: i * 0.16,
          });
        });
        break;
      case 'flee':
        [440, 587.33, 739.99].forEach((f, i) => {
          this.tone(f, 0.07, { wave: 'triangle', gain: 0.055, delay: i * 0.05 });
        });
        break;
      case 'ending':
        [
          { f: 523.25, d: 0.16, t: 0 },
          { f: 659.25, d: 0.16, t: 0.16 },
          { f: 783.99, d: 0.16, t: 0.32 },
          { f: 1046.5, d: 0.28, t: 0.48 },
          { f: 783.99, d: 0.14, t: 0.78 },
          { f: 1046.5, d: 0.48, t: 0.94 },
        ].forEach((n) => {
          this.tone(n.f, n.d, { wave: 'square', gain: 0.045, delay: n.t });
          this.tone(n.f / 2, n.d, { wave: 'triangle', gain: 0.04, delay: n.t });
        });
        break;
    }
  }
}
