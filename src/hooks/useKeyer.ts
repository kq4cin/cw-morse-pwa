import { useCallback, useEffect, useRef, useState } from 'react';
import { audio } from '../audio/AudioEngine';
import { IambicKeyer, type Paddle } from '../keyer/IambicKeyer';
import { MorseDecoder, type DecoderSnapshot, type Element } from '../keyer/MorseDecoder';
import { StraightKeyer, type ToneSink } from '../keyer/StraightKeyer';
import { store, useAppState } from '../state/store';

export type Side = 'left' | 'right';
export type Mark = Element | null;

const sink: ToneSink = {
  down: () => audio.keyDown(),
  up: () => audio.keyUp(),
  tone: (ms) => audio.toneFor(ms),
};

const isEditable = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName));

export interface KeyerApi {
  snapshot: DecoderSnapshot;
  mark: Mark;
  pressed: { straight: boolean; left: boolean; right: boolean };
  straightDown(): void;
  straightUp(): void;
  setSide(side: Side, down: boolean): void;
  clear(): void;
  backspace(): void;
  /** Flushes the pending character and returns the decoded text. */
  flush(): string;
  sideToPaddle(side: Side): Paddle;
}

export function useKeyer(onEnter?: () => void): KeyerApi {
  const settings = useAppState((s) => s.settings);
  const [snapshot, setSnapshot] = useState<DecoderSnapshot>({ pattern: '', tokens: [], text: '', lastChar: null });
  const [mark, setMark] = useState<Mark>(null);
  const [pressed, setPressed] = useState({ straight: false, left: false, right: false });

  const refs = useRef<{ decoder: MorseDecoder; straight: StraightKeyer; iambic: IambicKeyer } | null>(null);
  if (!refs.current) {
    const decoder = new MorseDecoder(setSnapshot);
    const events = { onMark: setMark };
    const s = () => store.get().settings;
    refs.current = {
      decoder,
      straight: new StraightKeyer(
        decoder,
        sink,
        () => ({ wpm: s().keyerWpm, tolerance: s().tolerance, adaptive: s().adaptive }),
        events,
      ),
      iambic: new IambicKeyer(
        decoder,
        sink,
        () => ({ wpm: s().keyerWpm, mode: s().iambicMode, tolerance: s().tolerance }),
        events,
      ),
    };
  }
  const { decoder, straight, iambic } = refs.current;

  const sideToPaddle = useCallback(
    (side: Side): Paddle => {
      const leftIsDit = !settings.paddleSwap;
      return (side === 'left') === leftIsDit ? 'dit' : 'dah';
    },
    [settings.paddleSwap],
  );

  const straightDown = useCallback(() => {
    straight.press();
    setPressed((p) => ({ ...p, straight: true }));
  }, [straight]);
  const straightUp = useCallback(() => {
    straight.release();
    setPressed((p) => ({ ...p, straight: false }));
  }, [straight]);
  const setSide = useCallback(
    (side: Side, down: boolean) => {
      iambic.setPaddle(sideToPaddle(side), down);
      setPressed((p) => ({ ...p, [side]: down }));
    },
    [iambic, sideToPaddle],
  );

  // Switching modes or swapping paddles must never leave a key stuck down.
  useEffect(() => {
    straight.cancel();
    iambic.cancel();
    setPressed({ straight: false, left: false, right: false });
  }, [settings.keyerMode, settings.paddleSwap, straight, iambic]);

  useEffect(() => {
    straight.resetAdaptation();
  }, [settings.keyerWpm, straight]);

  const onEnterRef = useRef(onEnter);
  onEnterRef.current = onEnter;

  useEffect(() => {
    const mode = settings.keyerMode;
    const sideFor = (code: string): Side | null => {
      if (code === 'KeyZ' || code === 'ArrowLeft') return 'left';
      if (code === 'KeyX' || code === 'ArrowRight') return 'right';
      return null;
    };
    const down = (e: KeyboardEvent) => {
      if (isEditable(e.target)) return;
      if (e.code === 'Space') {
        e.preventDefault();
        if (!e.repeat && mode === 'straight') straightDown();
        return;
      }
      const side = sideFor(e.code);
      if (side) {
        e.preventDefault();
        if (!e.repeat && mode === 'iambic') setSide(side, true);
        return;
      }
      if (e.repeat) return;
      if (e.code === 'Enter') {
        e.preventDefault();
        onEnterRef.current?.();
      } else if (e.code === 'Backspace') {
        e.preventDefault();
        decoder.backspace();
      } else if (e.code === 'Escape') {
        decoder.clear();
      }
    };
    const up = (e: KeyboardEvent) => {
      if (e.code === 'Space' && mode === 'straight') {
        e.preventDefault();
        straightUp();
        return;
      }
      const side = sideFor(e.code);
      if (side && mode === 'iambic') {
        e.preventDefault();
        setSide(side, false);
      }
    };
    const panic = () => {
      straight.cancel();
      iambic.cancel();
      setPressed({ straight: false, left: false, right: false });
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', panic);
    document.addEventListener('visibilitychange', panic);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', panic);
      document.removeEventListener('visibilitychange', panic);
    };
  }, [settings.keyerMode, straightDown, straightUp, setSide, decoder, straight, iambic]);

  useEffect(
    () => () => {
      straight.cancel();
      iambic.cancel();
      decoder.dispose();
    },
    [straight, iambic, decoder],
  );

  return {
    snapshot,
    mark,
    pressed,
    straightDown,
    straightUp,
    setSide,
    clear: () => decoder.clear(),
    backspace: () => decoder.backspace(),
    flush: () => decoder.flush(),
    sideToPaddle,
  };
}
