import { decodePattern } from '../morse/code';

export type Element = '.' | '-';

export interface DecoderSnapshot {
  pattern: string;
  tokens: string[];
  text: string;
  lastChar: string | null;
}

const MAX_PATTERN = 9;

/**
 * Collects keyed elements into a pattern, commits patterns to characters on a
 * character gap, and inserts word spaces on a word gap. Gap detection is driven
 * by timers that the keyers (re)arm after every element.
 */
export class MorseDecoder {
  private pattern = '';
  private tokens: string[] = [];
  private lastChar: string | null = null;
  private charTimer: ReturnType<typeof setTimeout> | null = null;
  private wordTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(private onChange: (s: DecoderSnapshot) => void) {}

  snapshot(): DecoderSnapshot {
    return { pattern: this.pattern, tokens: [...this.tokens], text: this.tokens.join(''), lastChar: this.lastChar };
  }

  private emit() {
    this.onChange(this.snapshot());
  }

  pushElement(el: Element) {
    this.cancelGaps();
    this.pattern += el;
    if (this.pattern.length > MAX_PATTERN) {
      this.commitChar();
      return;
    }
    this.emit();
  }

  commitChar() {
    if (!this.pattern) return;
    const ch = decodePattern(this.pattern) ?? '*';
    this.tokens.push(ch);
    this.lastChar = ch;
    this.pattern = '';
    this.emit();
  }

  wordSpace() {
    this.commitChar();
    if (this.tokens.length && this.tokens[this.tokens.length - 1] !== ' ') {
      this.tokens.push(' ');
      this.emit();
    }
  }

  /** Arm character/word gap timers measured from "now" (end of the last mark). */
  scheduleGaps(charGapMs: number, wordGapMs: number) {
    this.cancelGaps();
    this.charTimer = setTimeout(() => this.commitChar(), charGapMs);
    this.wordTimer = setTimeout(() => this.wordSpace(), wordGapMs);
  }

  cancelGaps() {
    if (this.charTimer !== null) clearTimeout(this.charTimer);
    if (this.wordTimer !== null) clearTimeout(this.wordTimer);
    this.charTimer = this.wordTimer = null;
  }

  /** Flush any pending pattern (used before TRANSMIT). */
  flush(): string {
    this.cancelGaps();
    this.commitChar();
    while (this.tokens[this.tokens.length - 1] === ' ') this.tokens.pop();
    this.emit();
    return this.tokens.join('');
  }

  backspace() {
    this.cancelGaps();
    if (this.pattern) this.pattern = '';
    else {
      while (this.tokens[this.tokens.length - 1] === ' ') this.tokens.pop();
      this.tokens.pop();
    }
    this.emit();
  }

  clear() {
    this.cancelGaps();
    this.pattern = '';
    this.tokens = [];
    this.lastChar = null;
    this.emit();
  }

  dispose() {
    this.cancelGaps();
  }
}
