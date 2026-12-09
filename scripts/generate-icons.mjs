// Generates the PWA PNG icons with zero dependencies (raw PNG encoder via zlib).
import { mkdirSync, writeFileSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

const AMBER = [255, 176, 0];
const BG = [22, 19, 15];

function crc32(buf) {
  let c;
  const table = [];
  for (let n = 0; n < 256; n++) {
    c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  let crc = 0xffffffff;
  for (const b of buf) crc = table[(crc ^ b) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}

function png(size, draw) {
  const raw = Buffer.alloc((size * 3 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 3 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      const [r, g, b] = draw(x / size, y / size);
      const o = y * (size * 3 + 1) + 1 + x * 3;
      raw[o] = r;
      raw[o + 1] = g;
      raw[o + 2] = b;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8;
  ihdr[9] = 2;
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

// Radar ring + "dit dah" glyph. `scale` shrinks the artwork into the maskable safe zone.
function art(scale) {
  return (u, v) => {
    const x = (u - 0.5) / scale;
    const y = (v - 0.5) / scale;
    const r = Math.hypot(x, y);
    if (r > 0.4 && r < 0.45) return AMBER;
    if (Math.abs(x) < 0.33 && Math.abs(y) < 0.0035) return [90, 64, 0];
    if (Math.hypot(x + 0.2, y) < 0.065) return AMBER;
    if (x > -0.07 && x < 0.27 && Math.abs(y) < 0.06) return AMBER;
    return BG;
  };
}

mkdirSync('public/icons', { recursive: true });
writeFileSync('public/icons/icon-192.png', png(192, art(1)));
writeFileSync('public/icons/icon-512.png', png(512, art(1)));
writeFileSync('public/icons/icon-maskable-512.png', png(512, art(0.75)));
writeFileSync('public/icons/apple-touch-icon.png', png(180, art(0.85)));
writeFileSync(
  'public/favicon.svg',
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><rect width="100" height="100" rx="14" fill="#16130f"/><circle cx="50" cy="50" r="42.5" fill="none" stroke="#ffb000" stroke-width="5"/><circle cx="30" cy="50" r="6.5" fill="#ffb000"/><rect x="43" y="44" width="34" height="12" rx="2" fill="#ffb000"/></svg>\n`,
);
console.log('icons written to public/icons');
