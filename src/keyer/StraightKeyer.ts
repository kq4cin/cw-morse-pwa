import { ditMs } from '../morse/timing';
import type { Element, MorseDecoder } from './MorseDecoder';

export interface ToneSink {
  down(): void;
  up(): void;
  tone(ms: number): void;
}

export interface StraightKeyConfig {
  wpm: number;
  /** 1.0 = strict ITU spacing; higher values allow longer gaps inside a character. */
  tolerance: number;
  /** Learn the operator's actual dit/dah lengths and adapt thresholds. */
  adaptive: boolean;
}

export interface KeyEvents {
  /** Live element indicator: '.'/'-' while sounding, null when silent. */
  onMark(active: Element | null): void;
}

const DEBOUNCE_MS = 12;

/**
 * Straight key timing decoder: classifies each press as dit/dah by duration,
 * and each release gap as intra-element, character or word spacing.
 */
export class StraightKeyer {
  private downAt = 0;
  private isDown = false;
  private avgDit: number;
  private avgDah: number;
  private holdTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private decoder: MorseDecoder,
    private sink: ToneSink,
    private getConfig: () => StraightKeyConfig,
    private events: KeyEvents,
  ) {
    const d = ditMs(getConfig().wpm);
    this.avgDit = d;
    this.avgDah = d * 3;
  }

  resetAdaptation() {
    const d = ditMs(this.getConfig().wpm);
    this.avgDit = d;
    this.avgDah = d * 3;
  }

  /** Current dit/dah decision threshold in ms (exposed for telemetry). */
  get threshold(): number {
    const cfg = this.getConfig();
    const nominal = ditMs(cfg.wpm);
    if (!cfg.adaptive) return nominal * 2;
    const mid = (this.avgDit + this.avgDah) / 2;
    return Math.min(Math.max(mid, nominal * 1.3), nominal * 4);
  }

  private get unit(): number {
    const cfg = this.getConfig();
    const nominal = ditMs(cfg.wpm);
    return cfg.adaptive ? Math.min(Math.max(this.avgDit, nominal * 0.6), nominal * 2) : nominal;
  }

  press() {
    if (this.isDown) return;
    this.isDown = true;
    this.downAt = performance.now();
    this.decoder.cancelGaps();
    this.sink.down();
    // Live classification: shows DIT on press, flips to DAH once the hold passes the threshold.
    this.events.onMark('.');
    this.holdTimer = setTimeout(() => this.events.onMark('-'), this.threshold);
  }

  private clearHold() {
    if (this.holdTimer !== null) clearTimeout(this.holdTimer);
    this.holdTimer = null;
  }

  release() {
    if (!this.isDown) return;
    this.isDown = false;
    this.clearHold();
    this.sink.up();
    const dur = performance.now() - this.downAt;
    this.events.onMark(null);
    if (dur < DEBOUNCE_MS) {
      this.armGaps();
      return;
    }
    const el: Element = dur < this.threshold ? '.' : '-';
    if (this.getConfig().adaptive) {
      if (el === '.') this.avgDit = this.avgDit * 0.75 + dur * 0.25;
      else this.avgDah = this.avgDah * 0.75 + dur * 0.25;
    }
    this.decoder.pushElement(el);
    this.armGaps();
  }

  private armGaps() {
    const tol = this.getConfig().tolerance;
    const u = this.unit;
    // Ideal gaps: 1 unit (intra), 3 units (char), 7 units (word).
    this.decoder.scheduleGaps(u * 2.5 * tol, u * 6 * tol);
  }

  cancel() {
    this.clearHold();
    if (this.isDown) {
      this.isDown = false;
      this.sink.up();
      this.events.onMark(null);
    }
  }
}
