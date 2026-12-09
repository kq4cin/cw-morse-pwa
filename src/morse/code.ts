export const MORSE: Record<string, string> = {
  A: '.-', B: '-...', C: '-.-.', D: '-..', E: '.', F: '..-.', G: '--.', H: '....',
  I: '..', J: '.---', K: '-.-', L: '.-..', M: '--', N: '-.', O: '---', P: '.--.',
  Q: '--.-', R: '.-.', S: '...', T: '-', U: '..-', V: '...-', W: '.--', X: '-..-',
  Y: '-.--', Z: '--..',
  '0': '-----', '1': '.----', '2': '..---', '3': '...--', '4': '....-',
  '5': '.....', '6': '-....', '7': '--...', '8': '---..', '9': '----.',
  '?': '..--..', '/': '-..-.', '.': '.-.-.-', ',': '--..--', '=': '-...-',
  // Prosigns are sent as a single run-together character.
  '<AR>': '.-.-.', '<SK>': '...-.-', '<BT>': '-...-', '<KN>': '-.--.', '<SOS>': '...---...',
};

export const PROSIGNS = ['<AR>', '<SK>', '<BT>', '<KN>', '<SOS>'] as const;

const REVERSE: Record<string, string> = {};
for (const [ch, pat] of Object.entries(MORSE)) {
  // '=' and <BT> share a pattern; prefer the prosign form for decoding.
  if (!REVERSE[pat] || ch.startsWith('<')) REVERSE[pat] = ch;
}

export function decodePattern(pattern: string): string | null {
  return REVERSE[pattern] ?? null;
}

/** Splits text into Morse tokens: single characters, prosigns like <AR>, and ' ' word gaps. */
export function tokenize(text: string): string[] {
  const out: string[] = [];
  const s = text.toUpperCase().replace(/\s+/g, ' ').trim();
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === '<') {
      const end = s.indexOf('>', i);
      if (end > i) {
        const tok = s.slice(i, end + 1);
        if (MORSE[tok]) {
          out.push(tok);
          i = end;
          continue;
        }
      }
    }
    if (c === ' ') {
      if (out.length && out[out.length - 1] !== ' ') out.push(' ');
      continue;
    }
    if (MORSE[c]) out.push(c);
  }
  while (out[out.length - 1] === ' ') out.pop();
  return out;
}

export function patternOf(token: string): string {
  return MORSE[token] ?? '';
}

export function textToPatterns(text: string): string {
  return tokenize(text)
    .map((t) => (t === ' ' ? '/' : patternOf(t)))
    .join(' ');
}

export function prettyPattern(p: string): string {
  return p.replace(/\./g, '·').replace(/-/g, '−');
}
