import { MORSE, prettyPattern } from '../morse/code';

interface Props {
  chars: string[];
  highlight?: string[];
}

export function RefChart({ chars, highlight = [] }: Props) {
  const list = chars.filter((c) => MORSE[c]);
  return (
    <div className="refchart" role="table" aria-label="Morse reference chart">
      {list.map((c) => (
        <div key={c} className={`refchart__cell ${highlight.includes(c) ? 'refchart__cell--new' : ''}`} role="row">
          <span className="refchart__char">{c.replace(/[<>]/g, '')}</span>
          <span className="refchart__pat">{prettyPattern(MORSE[c])}</span>
        </div>
      ))}
    </div>
  );
}
