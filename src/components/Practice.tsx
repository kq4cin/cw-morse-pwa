import { useState } from 'react';
import { useKeyer } from '../hooks/useKeyer';
import { MORSE } from '../morse/code';
import { KeyerPanel } from './KeyerPanel';
import { RefChart } from './RefChart';

export function Practice({ onBack }: { onBack: () => void }) {
  const [log, setLog] = useState<{ ts: number; text: string }[]>([]);
  const [chart, setChart] = useState(false);
  const transmit = () => {
    const text = keyer.flush();
    if (!text.trim()) return;
    setLog((l) => [{ ts: Date.now(), text }, ...l].slice(0, 30));
    keyer.clear();
  };
  const keyer = useKeyer(() => transmit());

  return (
    <div className="drill drill--send">
      <div className="drill__top">
        <div className="lesson__nav">
          <button type="button" className="chip" onClick={onBack}>
            ◀ OPS
          </button>
          <div className="lesson__title">
            <span className="dim">OPEN NET</span>
            <strong>Free Practice Keyer</strong>
          </div>
          <button type="button" className={`chip ${chart ? 'on' : ''}`} onClick={() => setChart((c) => !c)}>
            CHART
          </button>
        </div>
        {chart && <RefChart chars={Object.keys(MORSE)} />}
        <div className="panel log">
          <div className="dim small">TRANSMISSION LOG</div>
          {log.length === 0 && <div className="dim">Key anything and hit TRANSMIT. Nothing is scored here.</div>}
          {log.map((l) => (
            <div key={l.ts} className="log__line">
              <span className="dim">{new Date(l.ts).toLocaleTimeString([], { hour12: false })}</span> {l.text.replace(/[<>]/g, '')}
            </div>
          ))}
        </div>
      </div>
      <KeyerPanel keyer={keyer} onTransmit={transmit} />
    </div>
  );
}
