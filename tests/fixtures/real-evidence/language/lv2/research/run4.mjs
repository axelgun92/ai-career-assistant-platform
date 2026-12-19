import fs from 'node:fs';
import { francAll } from 'franc';
import { ALLOW } from './detector.mjs';
const A = process.argv[2];
const docs = JSON.parse(fs.readFileSync(A + '/corpus/docs.json', 'utf8'));
const ml = JSON.parse(fs.readFileSync(A + '/multilingual.json', 'utf8'));
const samples = [];
for (const d of docs) { const truth = d.truth || (d.id.includes('87fe7050') ? 'rus' : 'eng'); const t = d.text.replace(/\s+/g, ' ').trim(); for (let off = 0; off + 400 < t.length && off < 2400; off += 400) samples.push([truth, t.slice(off)]); }
for (const [code, t] of Object.entries(ml)) samples.push([code === 'lav' ? 'lvs' : code === 'est' ? 'ekk' : code, t]);
console.log('samples', samples.length);
for (const len of [60, 100, 150, 200, 300]) {
  for (const thr of [0.05, 0.1, 0.15, 0.2]) {
    let conf = 0, confWrong = 0, unc = 0, n = 0;
    for (const [truth, t] of samples) {
      const s = t.slice(0, len); n++;
      const [top, second = ['und', 0]] = francAll(s, { only: ALLOW, minLength: 10 });
      const m = top[0] === 'und' ? 0 : top[1] - second[1];
      const ok = top[0] === truth || (truth === 'nob' && top[0] === 'nno');
      if (m >= thr) { conf++; if (!ok) confWrong++; } else unc++;
    }
    console.log(`len ${len} margin>=${thr}: confident ${conf} (wrong ${confWrong}), uncertain ${unc} of ${n}`);
  }
}
