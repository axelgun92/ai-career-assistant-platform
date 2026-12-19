import fs from 'node:fs';
import * as fmin from 'franc-min';
import * as ffull from 'franc';
const A = process.argv[2];
const ml = JSON.parse(fs.readFileSync(A + '/multilingual.json', 'utf8'));
console.log('== breadth (one ~180-char JD sentence per language)');
let okMin = 0, okFull = 0;
const eq = (a, b) => a === b || (b === 'est' && a === 'ekk') || (b === 'nob' && (a === 'nno' || a === 'nob'));
for (const [code, text] of Object.entries(ml)) {
  const m = fmin.franc(text), f = ffull.franc(text);
  okMin += eq(m, code); okFull += eq(f, code);
  console.log(code.padEnd(4), 'min=' + m.padEnd(4), eq(m, code) ? ' ' : 'X', 'full=' + f.padEnd(4), eq(f, code) ? ' ' : 'X');
}
console.log('correct: franc-min', okMin, '/', Object.keys(ml).length, ' franc', okFull, '/', Object.keys(ml).length);
