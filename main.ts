// Fastest Bulk IBAN Checksum Validator (Node.js 22, standard library only).
//
// One pass over the input bytes. Spaces are skipped and a-z is folded to A-Z
// through lookup tables, so no string is built per line. Each line is parsed
// in phases (country letters, check digits, body); as soon as a line is known
// to be invalid the rest of it is skipped with Buffer.indexOf (native memchr).
//
// Checksum: the body (characters after the first four) is accumulated as a
// running number, letters counting as two digits (A=10 .. Z=35). The
// accumulator is reduced mod 97 whenever it passes 10^6, which keeps every
// step in fast 32-bit integer arithmetic while needing a division only every
// few characters (measured faster than rarer reductions on 64-bit floats).
// The first four characters expand to exactly six digits, so the rotated
// number is body * 10^6 + first4, and 10^6 mod 97 = 27; since the final
// accumulator is at most 10^6, (rem * 27 + first4) % 97 needs one division.

import { readFileSync, writeFileSync, readdirSync } from 'node:fs';

const inDir = process.env.MAKEFUN_INPUT_DIR || '/input';
const outDir = process.env.MAKEFUN_OUTPUT_DIR || '/output';
const name = readdirSync(inDir)[0];
let buf = readFileSync(inDir + '/' + name);
const n = buf.length;

// Every input line ends with LF; append one if a file ever lacks it, so the
// parser can rely on an LF sentinel instead of bounds checks.
if (n > 0 && buf[n - 1] !== 10) buf = Buffer.concat([buf, Buffer.from([10])]);

// val[b]: digit value 0-9, letter value 10-35 (either case), else 255.
// mult[b]: 10 for a digit, 100 for a letter (its expanded width).
// letVal[b]: letter value 10-35 (either case), else 255.
const val = new Uint8Array(256).fill(255);
const mult = new Uint8Array(256);
const letVal = new Uint8Array(256).fill(255);
for (let d = 0; d < 10; d++) {
  val[48 + d] = d;
  mult[48 + d] = 10;
}
for (let c = 0; c < 26; c++) {
  val[65 + c] = 10 + c;
  val[97 + c] = 10 + c;
  mult[65 + c] = 100;
  mult[97 + c] = 100;
  letVal[65 + c] = 10 + c;
  letVal[97 + c] = 10 + c;
}

// Answers are at most 11 bytes and typical lines shrink, so the input size
// is ample. Grow (rarely, e.g. many empty lines) if ever needed.
let out = Buffer.allocUnsafe(n + 64);
let o = 0;

let i = 0;
while (i < n) {
  if (o + 11 > out.length) {
    const bigger = Buffer.allocUnsafe(out.length * 2);
    out.copy(bigger);
    out = bigger;
  }

  // First country letter.
  while (buf[i] === 32) i++;
  let v = letVal[buf[i]];
  if (v === 255) {
    // XX INVALID
    out[o] = 88; out[o + 1] = 88; out[o + 2] = 32;
    out[o + 3] = 73; out[o + 4] = 78; out[o + 5] = 86; out[o + 6] = 65;
    out[o + 7] = 76; out[o + 8] = 73; out[o + 9] = 68; out[o + 10] = 10;
    o += 11;
    i = buf.indexOf(10, i) + 1;
    continue;
  }
  const c0 = v + 55; // back to the uppercase ASCII byte
  let first4 = v;
  i++;

  // Second country letter.
  while (buf[i] === 32) i++;
  v = letVal[buf[i]];
  if (v === 255) {
    out[o] = 88; out[o + 1] = 88; out[o + 2] = 32;
    out[o + 3] = 73; out[o + 4] = 78; out[o + 5] = 86; out[o + 6] = 65;
    out[o + 7] = 76; out[o + 8] = 73; out[o + 9] = 68; out[o + 10] = 10;
    o += 11;
    i = buf.indexOf(10, i) + 1;
    continue;
  }
  const c1 = v + 55;
  first4 = first4 * 100 + v;
  i++;

  // Check digits: both must be digits.
  while (buf[i] === 32) i++;
  v = val[buf[i]];
  if (v > 9) {
    out[o] = c0; out[o + 1] = c1; out[o + 2] = 32;
    out[o + 3] = 73; out[o + 4] = 78; out[o + 5] = 86; out[o + 6] = 65;
    out[o + 7] = 76; out[o + 8] = 73; out[o + 9] = 68; out[o + 10] = 10;
    o += 11;
    i = buf.indexOf(10, i) + 1;
    continue;
  }
  first4 = first4 * 10 + v;
  i++;
  while (buf[i] === 32) i++;
  v = val[buf[i]];
  if (v > 9) {
    out[o] = c0; out[o + 1] = c1; out[o + 2] = 32;
    out[o + 3] = 73; out[o + 4] = 78; out[o + 5] = 86; out[o + 6] = 65;
    out[o + 7] = 76; out[o + 8] = 73; out[o + 9] = 68; out[o + 10] = 10;
    o += 11;
    i = buf.indexOf(10, i) + 1;
    continue;
  }
  first4 = first4 * 10 + v;
  i++;

  // Body: accumulate the running number until LF, an invalid byte, or the
  // 35th character (too long either way).
  let rem = 0;
  let count = 4;
  let bad = false;
  for (;;) {
    const b = buf[i++];
    v = val[b];
    if (v > 35) {
      if (b === 32) continue;
      if (b === 10) break;
      bad = true;
      break;
    }
    rem = rem * mult[b] + v;
    if (rem > 1e6) rem %= 97;
    if (++count > 34) { bad = true; break; }
  }
  if (bad) i = buf.indexOf(10, i - 1) + 1;

  if (!bad && count >= 15 && (rem * 27 + first4) % 97 === 1) {
    // CC VALID
    out[o] = c0; out[o + 1] = c1; out[o + 2] = 32;
    out[o + 3] = 86; out[o + 4] = 65; out[o + 5] = 76; out[o + 6] = 73;
    out[o + 7] = 68; out[o + 8] = 10;
    o += 9;
  } else {
    // CC INVALID
    out[o] = c0; out[o + 1] = c1; out[o + 2] = 32;
    out[o + 3] = 73; out[o + 4] = 78; out[o + 5] = 86; out[o + 6] = 65;
    out[o + 7] = 76; out[o + 8] = 73; out[o + 9] = 68; out[o + 10] = 10;
    o += 11;
  }
}

const outName = name.endsWith('.in') ? name.slice(0, -3) + '.out' : name + '.out';
writeFileSync(outDir + '/' + outName, out.subarray(0, o));
