import { useRef, type ReactNode } from 'react';
import type { KeyerApi } from '../hooks/useKeyer';
import { prettyPattern } from '../morse/code';
import { store, useAppState } from '../state/store';

interface PadProps {
  label: ReactNode;
  sub?: string;
  active: boolean;
  onDown: () => void;
  onUp: () => void;
  className?: string;
  ariaLabel: string;
}

/** A touch pad that tracks every pointerId so multi-finger squeezes are reliable. */
function Pad({ label, sub, active, onDown, onUp, className = '', ariaLabel }: PadProps) {
  const pointers = useRef(new Set<number>());
  const release = (id: number) => {
    if (pointers.current.delete(id) && pointers.current.size === 0) onUp();
  };
  return (
    <button
      type="button"
      aria-label={ariaLabel}
      className={`pad ${active ? 'pad--active' : ''} ${className}`}
      onPointerDown={(e) => {
        e.preventDefault();
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          /* synthetic pointers can't be captured */
        }
        const first = pointers.current.size === 0;
        pointers.current.add(e.pointerId);
        if (first) onDown();
      }}
      onPointerUp={(e) => release(e.pointerId)}
      onPointerCancel={(e) => release(e.pointerId)}
      onLostPointerCapture={(e) => release(e.pointerId)}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        // Keyboard keying is handled globally; stop buttons from "clicking" on Space/Enter.
        if (e.key === ' ' || e.key === 'Enter') e.preventDefault();
      }}
    >
      <span className="pad__label">{label}</span>
      {sub && <span className="pad__sub">{sub}</span>}
    </button>
  );
}

interface Props {
  keyer: KeyerApi;
  onTransmit: () => void;
  transmitDisabled?: boolean;
  /** Overrides the TRANSMIT label, e.g. "NEXT ▶" while a scored result is on screen. */
  transmitLabel?: string;
}

export function KeyerPanel({ keyer, onTransmit, transmitDisabled, transmitLabel }: Props) {
  const s = useAppState((st) => st.settings);
  const { snapshot, mark, pressed } = keyer;
  const leftPaddle = keyer.sideToPaddle('left');
  const rightPaddle = keyer.sideToPaddle('right');

  return (
    <section className="keyer" aria-label="Morse keyer">
      <div className="keyer__header">
        <div className="seg" role="group" aria-label="Keyer mode">
          <button
            type="button"
            className={s.keyerMode === 'straight' ? 'on' : ''}
            onClick={() => store.updateSettings({ keyerMode: 'straight' })}
          >
            <span className="wide-only">[ STRAIGHT KEY ]</span>
            <span className="narrow-only">STRAIGHT</span>
          </button>
          <button
            type="button"
            className={s.keyerMode === 'iambic' ? 'on' : ''}
            onClick={() => store.updateSettings({ keyerMode: 'iambic' })}
          >
            <span className="wide-only">[ IAMBIC PADDLES ]</span>
            <span className="narrow-only">IAMBIC</span>
          </button>
        </div>
        {s.keyerMode === 'iambic' && (
          <div className="keyer__sub">
            <button
              type="button"
              className="chip"
              onClick={() => store.updateSettings({ paddleSwap: !s.paddleSwap })}
              aria-label={s.paddleSwap ? 'Dah left, dit right. Tap to swap' : 'Dit left, dah right. Tap to swap'}
            >
              <span className="wide-only">{s.paddleSwap ? '[ DAH LEFT / DIT RIGHT ]' : '[ DIT LEFT / DAH RIGHT ]'}</span>
              <span className="narrow-only">⇄ {s.paddleSwap ? 'DAH' : 'DIT'} L</span>
            </button>
            <button
              type="button"
              className="chip"
              onClick={() => store.updateSettings({ iambicMode: s.iambicMode === 'A' ? 'B' : 'A' })}
              title="Iambic squeeze behaviour"
            >
              <span className="wide-only">IAMBIC </span>
              <span className="narrow-only">MODE </span>
              {s.iambicMode}
            </button>
          </div>
        )}
      </div>

      <div className="telemetry">
        <div className="telemetry__row">
          <div className="lamps" aria-hidden="true">
            <span className={`lamp ${mark === '.' ? 'lamp--on' : ''}`}>DIT</span>
            <span className={`lamp ${mark === '-' ? 'lamp--on' : ''}`}>DAH</span>
            <span className={`lamp lamp--key ${mark !== null ? 'lamp--on' : ''}`}>TX</span>
          </div>
          <span className="telemetry__pattern" aria-label="Current pattern">
            {prettyPattern(snapshot.pattern) || '\u00a0'}
          </span>
          <span className="telemetry__last" aria-label="Last decoded character">
            {snapshot.lastChar ?? '·'}
          </span>
        </div>
        <div className="telemetry__bufrow">
          <div className="telemetry__buffer" aria-live="polite" aria-label="Decoded text">
            {snapshot.text || <span className="dim">— key to begin —</span>}
            <span className="cursor">▌</span>
          </div>
          <span className="telemetry__wpm">{s.keyerWpm} WPM</span>
        </div>
        <div className="keyer__actions">
          <button type="button" onClick={keyer.clear}>
            CLEAR
          </button>
          <button type="button" onClick={keyer.backspace}>
            ⌫ BKSP
          </button>
          <button type="button" className="primary" onClick={onTransmit} disabled={transmitDisabled}>
            {transmitLabel ?? 'TRANSMIT ▶'}
          </button>
        </div>
      </div>

      {s.keyerMode === 'straight' ? (
        <div className="pads pads--single">
          <Pad
            ariaLabel="Straight key"
            label="KEY"
            sub="hold for dah · tap for dit · [SPACE]"
            active={pressed.straight}
            onDown={keyer.straightDown}
            onUp={keyer.straightUp}
            className="pad--straight"
          />
        </div>
      ) : (
        <div className="pads pads--dual">
          <Pad
            ariaLabel={`Left paddle (${leftPaddle})`}
            label={leftPaddle === 'dit' ? 'DIT ·' : 'DAH −'}
            sub="[Z] / [←]"
            active={pressed.left}
            onDown={() => keyer.setSide('left', true)}
            onUp={() => keyer.setSide('left', false)}
            className={leftPaddle === 'dit' ? 'pad--dit' : 'pad--dah'}
          />
          <Pad
            ariaLabel={`Right paddle (${rightPaddle})`}
            label={rightPaddle === 'dit' ? 'DIT ·' : 'DAH −'}
            sub="[X] / [→]"
            active={pressed.right}
            onDown={() => keyer.setSide('right', true)}
            onUp={() => keyer.setSide('right', false)}
            className={rightPaddle === 'dit' ? 'pad--dit' : 'pad--dah'}
          />
        </div>
      )}
    </section>
  );
}
