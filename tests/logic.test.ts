import assert from 'node:assert/strict';
import { beforeEach, describe, test } from 'node:test';
import { ALL_LESSONS, MODULES } from '../src/data/curriculum';
import { IambicKeyer, type IambicMode, type Paddle } from '../src/keyer/IambicKeyer';
import { MorseDecoder } from '../src/keyer/MorseDecoder';
import { StraightKeyer, type ToneSink } from '../src/keyer/StraightKeyer';
import { vigenereDecrypt, vigenereEncrypt } from '../src/morse/cipher';
import { MORSE, tokenize } from '../src/morse/code';
import { scoreCopy } from '../src/morse/scoring';
import { continueLessonId, DEFAULT_SETTINGS, nextUnlockedLessonId, type AppState } from '../src/state/store';
import { ditMs, farnsworthTiming } from '../src/morse/timing';
import { assignBrowserVoices, browserPitch, voiceGender } from '../src/tts/browserVoices';
import { CHARACTERS } from '../src/data/characters';

// ---- Deterministic virtual clock for setTimeout + performance.now ----
let now = 0;
let seq = 0;
let timers: { id: number; t: number; fn: () => void }[] = [];
globalThis.setTimeout = ((fn: () => void, ms = 0) => {
  const id = ++seq;
  timers.push({ id, t: now + Math.max(0, ms), fn });
  return id;
}) as unknown as typeof setTimeout;
globalThis.clearTimeout = ((id: number) => {
  timers = timers.filter((x) => x.id !== id);
}) as unknown as typeof clearTimeout;
Object.defineProperty(globalThis, 'performance', { value: { now: () => now }, configurable: true });

function advanceTo(target: number) {
  for (;;) {
    timers.sort((a, b) => a.t - b.t || a.id - b.id);
    const next = timers[0];
    if (!next || next.t > target) break;
    timers.shift();
    now = next.t;
    next.fn();
  }
  now = target;
}

const silentSink: ToneSink = { down() {}, up() {}, tone() {} };
const WPM = 20;
const U = ditMs(WPM); // 60 ms

function iambicRig(mode: IambicMode) {
  const decoder = new MorseDecoder(() => {});
  const keyer = new IambicKeyer(decoder, silentSink, () => ({ wpm: WPM, mode, tolerance: 1 }), { onMark() {} });
  /** Plays a script of [timeInDits, paddle, down] events and returns the decoded text. */
  return (events: [number, Paddle, boolean][]) => {
    for (const [t, p, down] of events) {
      advanceTo(t * U);
      keyer.setPaddle(p, down);
    }
    advanceTo(now + 40 * U);
    return decoder.flush();
  };
}

function straightRig() {
  const decoder = new MorseDecoder(() => {});
  const key = new StraightKeyer(decoder, silentSink, () => ({ wpm: WPM, tolerance: 1, adaptive: false }), {
    onMark() {},
  });
  const press = (atDits: number, lenDits: number) => {
    advanceTo(atDits * U);
    key.press();
    advanceTo((atDits + lenDits) * U);
    key.release();
  };
  const finish = () => {
    advanceTo(now + 40 * U);
    return decoder.flush();
  };
  return { press, finish };
}

beforeEach(() => {
  now = 0;
  timers = [];
});

describe('iambic keyer', () => {
  test('holding the dit paddle repeats dits (S)', () => {
    assert.equal(iambicRig('A')([[0, 'dit', true], [4.5, 'dit', false]]), 'S');
  });

  test('squeeze starting on dah, released during 2nd dah: Mode A = K, Mode B = C', () => {
    const script: [number, Paddle, boolean][] = [
      [0, 'dah', true],
      [0.5, 'dit', true],
      [7, 'dah', false],
      [7, 'dit', false],
    ];
    assert.equal(iambicRig('A')(script), 'K');
    assert.equal(iambicRig('B')(script), 'C');
  });

  test('element memory keeps a quick opposite tap during a dit (A)', () => {
    assert.equal(
      iambicRig('A')([
        [0, 'dit', true],
        [0.3, 'dit', false],
        [0.5, 'dah', true],
        [0.7, 'dah', false],
      ]),
      'A',
    );
  });

  test('fast roll for Q (--.-) using element memory', () => {
    assert.equal(
      iambicRig('A')([
        [0, 'dah', true],
        [5, 'dit', true],
        [6.5, 'dah', false],
        [8.2, 'dah', true],
        [8.4, 'dah', false],
        [8.6, 'dit', false],
      ]),
      'Q',
    );
  });
});

describe('straight key decoder', () => {
  test('classifies dit/dah by duration and splits characters on a 3-unit gap', () => {
    const k = straightRig();
    k.press(0, 1); // .
    k.press(2, 3); // -  => A
    k.press(8, 3); // -  => T
    assert.equal(k.finish(), 'AT');
  });

  test('a long pause inserts a word space', () => {
    const k = straightRig();
    k.press(0, 1); // E
    k.press(12, 3); // T
    assert.equal(k.finish(), 'E T');
  });
});

describe('morse core', () => {
  test('tokenizes prosigns as single characters', () => {
    assert.deepEqual(tokenize('r <ar>'), ['R', ' ', '<AR>']);
  });

  test('Farnsworth equals standard spacing when speeds match and stretches otherwise', () => {
    const std = farnsworthTiming(20, 20);
    assert.equal(std.charGap, std.dit * 3);
    const slow = farnsworthTiming(20, 8);
    assert.equal(slow.dit, 60);
    assert.ok(slow.charGap > std.charGap * 3);
    assert.ok(Math.abs(slow.wordGap / slow.charGap - 7 / 3) < 1e-9);
  });

  test('scoring treats run-together prosigns and letters equally, and finds errors', () => {
    assert.equal(scoreCopy('R <AR>', 'R AR').accuracy, 100);
    const r = scoreCopy('PATROL', 'PATRL');
    assert.equal(r.ops.filter((o) => o.kind === 'miss').length, 1);
    assert.equal(r.accuracy, 83);
  });

  test('Vigenère with EMBER matches the field manual example', () => {
    assert.equal(vigenereEncrypt('MOVE AT DAWN', 'EMBER'), 'QAWI RXPB AE');
    assert.equal(vigenereDecrypt('QAWI RXPB AE', 'EMBER'), 'MOVEATDAWN');
  });
});

describe('curriculum', () => {
  test('covers all 26 letters and 10 digits across modules 0-9', () => {
    assert.equal(MODULES.length, 10);
    const introduced = new Set(MODULES.flatMap((m) => m.lessons.flatMap((l) => l.newChars)));
    for (const c of 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789') assert.ok(introduced.has(c), `missing ${c}`);
  });

  test('lesson items only use characters the trainee has been taught', () => {
    for (const l of ALL_LESSONS) {
      const allowed = new Set(l.charset);
      const items = [...l.copyItems.map((i) => i.text), ...l.sendItems.map((i) => i.target)];
      for (const text of items) {
        for (const t of tokenize(text)) {
          if (t === ' ') continue;
          assert.ok(MORSE[t], `${l.id}: unknown token ${t}`);
          assert.ok(allowed.has(t), `${l.id}: "${text}" uses untaught ${t}`);
        }
      }
    }
  });

  test('Koch lessons introduce at most 4 new characters each', () => {
    for (const m of MODULES.filter((x) => x.id >= 1 && x.id <= 6)) {
      for (const l of m.lessons) assert.ok(l.newChars.length <= 4, `${l.id} introduces ${l.newChars.length}`);
    }
  });
});

describe('progression', () => {
  const done = { copyBest: 90, sendBest: 90, copyPassed: true, sendPassed: true, completed: true };
  const stateWith = (ids: string[], unlockAll = false): AppState => ({
    settings: { ...DEFAULT_SETTINGS, unlockAll },
    progress: Object.fromEntries(ids.map((id) => [id, done])),
    history: [],
  });

  test('continue points at the first uncleared unlocked lesson', () => {
    assert.equal(continueLessonId(stateWith([])), '0-1');
    assert.equal(continueLessonId(stateWith(['0-1'])), '0-2');
    const mod0 = MODULES[0].lessons.map((l) => l.id);
    assert.equal(continueLessonId(stateWith(mod0)), MODULES[1].lessons[0].id);
    assert.equal(continueLessonId(stateWith(ALL_LESSONS.map((l) => l.id))), null);
  });

  test('next lesson is offered only once it is unlocked', () => {
    assert.equal(nextUnlockedLessonId(stateWith([]), '0-1'), null);
    assert.equal(nextUnlockedLessonId(stateWith(['0-1']), '0-1'), '0-2');
    assert.equal(nextUnlockedLessonId(stateWith([], true), '0-1'), '0-2');
    assert.equal(nextUnlockedLessonId(stateWith([], true), ALL_LESSONS.at(-1)!.id), null);
  });
});

describe('browser voice assignment', () => {
  const v = (name: string, voiceURI = name, lang = 'en-US') => ({ name, lang, voiceURI });

  test('"Female" voices are not treated as male', () => {
    assert.equal(voiceGender(v('Google UK English Female')), 'female');
    assert.equal(voiceGender(v('Google UK English Male')), 'male');
    assert.equal(voiceGender(v('Google US English')), 'female');
    assert.equal(voiceGender(v('English United States', 'en-us-x-iom-local')), 'male');
  });

  test('characters get distinct, gender-matched voices (Chrome desktop)', () => {
    const voices = [v('Google US English'), v('Google UK English Female', undefined, 'en-GB'), v('Google UK English Male', undefined, 'en-GB'), v('Microsoft David'), v('Microsoft Mark'), v('Google Deutsch', undefined, 'de-DE')];
    const a = assignBrowserVoices(voices);
    assert.equal(voiceGender(a.elena!), 'female');
    for (const id of ['miller', 'vance', 'jackson'] as const) assert.equal(voiceGender(a[id]!), 'male', id);
    assert.equal(new Set(Object.values(a)).size, 4);
  });

  test('falls back to unused voices when gendered ones run out', () => {
    const a = assignBrowserVoices([v('Samantha'), v('Alex'), v('Voice A'), v('Voice B')]);
    assert.equal(a.miller?.name, 'Alex');
    assert.equal(a.elena?.name, 'Samantha');
    assert.equal(new Set(Object.values(a)).size, 4);
  });

  test('recognises Android "#male"/"#female" voice URIs', () => {
    assert.equal(voiceGender(v('English United States', 'en-us-x-abc#male_2-local')), 'male');
    assert.equal(voiceGender(v('English United States', 'en-us-x-abc#female_1-local')), 'female');
  });

  test('male characters are pitched down when only ungendered/female voices exist', () => {
    const male = v('Microsoft David');
    const android = v('English United States');
    for (const id of ['miller', 'vance', 'jackson'] as const) {
      assert.equal(browserPitch(id, male), CHARACTERS[id].fallback.pitch, id);
      assert.ok(browserPitch(id, android) < 0.7, id);
      assert.ok(browserPitch(id, null) < 0.7, id);
    }
    assert.equal(browserPitch('elena', android), CHARACTERS.elena.fallback.pitch);
  });
});
