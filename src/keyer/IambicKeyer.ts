import { ditMs } from '../morse/timing';
import type { Element, MorseDecoder } from './MorseDecoder';
import type { KeyEvents, ToneSink } from './StraightKeyer';

export type Paddle = 'dit' | 'dah';
export type IambicMode = 'A' | 'B';

export interface IambicConfig {
  wpm: number;
  mode: IambicMode;
  tolerance: number;
}

const other = (p: Paddle): Paddle => (p === 'dit' ? 'dah' : 'dit');

/**
 * Iambic keyer state machine (Curtis-style):
 * - Holding one paddle repeats its element followed by a one-unit space.
 * - Squeezing both alternates elements, starting with whichever paddle closed first.
 * - Element memory: a *new* press of a paddle while the keyer is busy is remembered
 *   and sent next, so quick thumb/index rolls (C, K, R, Q) are never dropped.
 * - Mode B: if a squeeze was present during an element and both paddles are
 *   released, one extra opposite element is sent. Mode A stops immediately.
 */
export class IambicKeyer {
  private held: Record<Paddle, boolean> = { dit: false, dah: false };
  private pressedAt: Record<Paddle, number> = { dit: 0, dah: 0 };
  private memory: Record<Paddle, boolean> = { dit: false, dah: false };
  private squeezeSeen = false;
  private busy = false;
  private last: Paddle | null = null;
  private timers: ReturnType<typeof setTimeout>[] = [];

  constructor(
    private decoder: MorseDecoder,
    private sink: ToneSink,
    private getConfig: () => IambicConfig,
    private events: KeyEvents,
  ) {}

  get isBusy() {
    return this.busy;
  }

  setPaddle(p: Paddle, down: boolean) {
    const was = this.held[p];
    if (was === down) return;
    this.held[p] = down;
    if (!down) return;
    this.pressedAt[p] = performance.now();
    if (this.busy) {
      this.memory[p] = true;
      if (this.held.dit && this.held.dah) this.squeezeSeen = true;
      return;
    }
    this.busy = true;
    this.last = null;
    this.decoder.cancelGaps();
    this.runNext();
  }

  private decide(): Paddle | null {
    const { dit, dah } = this.held;
    if (this.last === null) {
      if (dit && dah) return this.pressedAt.dit <= this.pressedAt.dah ? 'dit' : 'dah';
      if (dit) return 'dit';
      if (dah) return 'dah';
      return null;
    }
    const opp = other(this.last);
    if (this.memory[opp]) return opp;
    if (dit && dah) return opp;
    if (this.memory[this.last]) return this.last;
    if (dit) return 'dit';
    if (dah) return 'dah';
    if (this.getConfig().mode === 'B' && this.squeezeSeen) return opp;
    return null;
  }

  private runNext = () => {
    const cfg = this.getConfig();
    const u = ditMs(cfg.wpm);
    const next = this.decide();
    if (!next) {
      this.busy = false;
      this.last = null;
      this.events.onMark(null);
      // One unit of space has already elapsed; character gap needs ~2 more.
      this.decoder.scheduleGaps(u * 1.5 * cfg.tolerance, u * 5 * cfg.tolerance);
      return;
    }
    this.memory[next] = false;
    this.squeezeSeen = this.held.dit && this.held.dah;
    this.last = next;
    const dur = next === 'dit' ? u : u * 3;
    const start = performance.now();
    const el: Element = next === 'dit' ? '.' : '-';
    this.sink.tone(dur);
    this.events.onMark(el);
    this.decoder.pushElement(el);
    this.timers = [
      setTimeout(() => this.events.onMark(null), dur),
      // Compensate for timer drift by measuring from the element's real start.
      setTimeout(this.runNext, Math.max(0, start + dur + u - performance.now())),
    ];
  };

  cancel() {
    this.timers.forEach((t) => clearTimeout(t));
    this.timers = [];
    this.held = { dit: false, dah: false };
    this.memory = { dit: false, dah: false };
    this.squeezeSeen = false;
    this.busy = false;
    this.last = null;
    this.sink.up();
    this.events.onMark(null);
  }
}
