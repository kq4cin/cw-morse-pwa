import type { ScoreResult } from '../morse/scoring';

const show = (t: string) => (t === ' ' ? '␣' : t);

export function ScoreDiff({ result }: { result: ScoreResult }) {
  return (
    <div className="diff">
      <div className={`diff__score ${result.accuracy >= 80 ? 'good' : 'bad'}`}>
        {result.accuracy}% <small>({result.correct}/{result.total})</small>
      </div>
      <div className="diff__row" aria-label="Character by character comparison">
        {result.ops.map((op, i) => {
          if (op.kind === 'match')
            return (
              <span key={i} className="diff__ch ok">
                {show(op.expected)}
              </span>
            );
          if (op.kind === 'sub')
            return (
              <span key={i} className="diff__ch sub" title={`expected ${op.expected}, got ${op.got}`}>
                <s>{show(op.got)}</s>
                <b>{show(op.expected)}</b>
              </span>
            );
          if (op.kind === 'miss')
            return (
              <span key={i} className="diff__ch miss" title={`missed ${op.expected}`}>
                <b>{show(op.expected)}</b>
              </span>
            );
          return (
            <span key={i} className="diff__ch extra" title={`extra ${op.got}`}>
              <s>{show(op.got)}</s>
            </span>
          );
        })}
      </div>
      <div className="diff__legend">
        <span className="ok">■ correct</span> <span className="sub">■ wrong</span>{' '}
        <span className="miss">■ missed</span> <span className="extra">■ extra</span>
      </div>
    </div>
  );
}
