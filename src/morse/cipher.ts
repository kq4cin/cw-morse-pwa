const A = 'A'.charCodeAt(0);

function shiftLetters(text: string, key: string, dir: 1 | -1): string {
  const k = key.toUpperCase().replace(/[^A-Z]/g, '');
  if (!k) throw new Error('Cipher key must contain letters');
  let out = '';
  let ki = 0;
  for (const ch of text.toUpperCase()) {
    if (ch >= 'A' && ch <= 'Z') {
      const shift = k.charCodeAt(ki % k.length) - A;
      out += String.fromCharCode(((ch.charCodeAt(0) - A + dir * shift + 26) % 26) + A);
      ki++;
    }
  }
  return out;
}

/** Splits letters into standard cipher groups (default 4-letter groups). */
export function group(letters: string, size = 4): string {
  const parts: string[] = [];
  for (let i = 0; i < letters.length; i += size) parts.push(letters.slice(i, i + size));
  return parts.join(' ');
}

/** Vigenère encrypt; spaces/non-letters are stripped and ciphertext is regrouped. */
export function vigenereEncrypt(plain: string, key: string, groupSize = 4): string {
  return group(shiftLetters(plain, key, 1), groupSize);
}

export function vigenereDecrypt(cipher: string, key: string): string {
  return shiftLetters(cipher, key, -1);
}

/** Per-letter worksheet used by the cipher helper panel. */
export function vigenereWorksheet(plain: string, key: string) {
  const k = key.toUpperCase().replace(/[^A-Z]/g, '');
  const letters = plain.toUpperCase().replace(/[^A-Z]/g, '');
  return [...letters].map((p, i) => {
    const kc = k[i % k.length];
    const shift = kc.charCodeAt(0) - A;
    return { plain: p, key: kc, shift, cipher: String.fromCharCode(((p.charCodeAt(0) - A + shift) % 26) + A) };
  });
}
