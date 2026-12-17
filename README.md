# Fastest Bulk IBAN Checksum Validator in Node

`main.ts` (plain JavaScript, Node.js 22 standard library only) reads the one
file in `/input` (or `$MAKEFUN_INPUT_DIR`) and writes one answer per line to
the matching file in `/output` (or `$MAKEFUN_OUTPUT_DIR`): spaces removed,
letters upper-cased, `XX INVALID` when the first two characters are not both
ASCII letters, otherwise `CC VALID` only for 15–34 characters matching
`^[A-Z]{2}\d{2}[A-Z0-9]+$` whose rotated digit expansion is 1 mod 97.

## How it is fast

- One pass over the input `Buffer`; no string, regex, or BigInt per line.
- Lookup tables fold `a-z` to letter values 10–35, give digit values, and
  give each byte its expanded width (×10 digit, ×100 letter).
- Each line is parsed in phases (country letters, check digits, body). As
  soon as a line is known invalid — bad leading letters, a letter among the
  check digits, punctuation or a non-ASCII byte in the body, or a 35th
  character — the rest of the line is skipped with `Buffer.indexOf('\n')`.
- The body is accumulated as a running number reduced mod 97 whenever it
  passes 10^6, keeping arithmetic in fast 32-bit integers with a division
  only every few characters. The first four characters expand to six digits,
  so validity is `(rem * 27 + first4) % 97 === 1` (10^6 mod 97 = 27).
- Answers are written as raw bytes into one preallocated output buffer
  (grown only if many empty lines ever require it) and written once.

Non-ASCII bytes can never be part of a valid IBAN or a leading ASCII letter,
so byte-level handling gives the same answers as character-level handling
for every line shape in the brief, including empty and spaces-only lines.

[![make.fun badge](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9.svg)](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9.svg)
[![rank](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/Buruhcrypto777/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/rank.svg)](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/Buruhcrypto777/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/rank.svg)
[![reward](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/Buruhcrypto777/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/reward.svg)](https://make.fun/badge/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/Buruhcrypto777/u-bryanphan-fastest-bulk-iban-checksum-validator-in-689658c9/reward.svg)
