import { tokenize } from './code';

export type DiffOp =
  | { kind: 'match'; expected: string; got: string }
  | { kind: 'sub'; expected: string; got: string }
  | { kind: 'miss'; expected: string }
  | { kind: 'extra'; got: string };

export interface ScoreResult {
  ops: DiffOp[];
  correct: number;
  total: number;
  accuracy: number; // 0..100
}

/** Prosigns score the same whether keyed run-together (<AR>) or as letters (AR). */
function normalize(text: string): string[] {
  return tokenize(text).flatMap((t) => (t.startsWith('<') ? [...t.slice(1, -1)] : [t]));
}

/** Character-by-character alignment (Levenshtein backtrace) over Morse tokens. */
export function scoreCopy(expectedText: string, gotText: string): ScoreResult {
  const e = normalize(expectedText);
  const g = normalize(gotText);
  const n = e.length;
  const m = g.length;
  const d: number[][] = Array.from({ length: n + 1 }, () => new Array<number>(m + 1).fill(0));
  for (let i = 0; i <= n; i++) d[i][0] = i;
  for (let j = 0; j <= m; j++) d[0][j] = j;
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      const cost = e[i - 1] === g[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + cost);
    }
  }
  const ops: DiffOp[] = [];
  let i = n;
  let j = m;
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && d[i][j] === d[i - 1][j - 1] + (e[i - 1] === g[j - 1] ? 0 : 1)) {
      ops.push(
        e[i - 1] === g[j - 1]
          ? { kind: 'match', expected: e[i - 1], got: g[j - 1] }
          : { kind: 'sub', expected: e[i - 1], got: g[j - 1] },
      );
      i--;
      j--;
    } else if (i > 0 && d[i][j] === d[i - 1][j] + 1) {
      ops.push({ kind: 'miss', expected: e[i - 1] });
      i--;
    } else {
      ops.push({ kind: 'extra', got: g[j - 1] });
      j--;
    }
  }
  ops.reverse();
  const correct = ops.filter((o) => o.kind === 'match').length;
  const total = Math.max(n, m);
  return { ops, correct, total, accuracy: total === 0 ? 100 : Math.round((correct / total) * 100) };
}
