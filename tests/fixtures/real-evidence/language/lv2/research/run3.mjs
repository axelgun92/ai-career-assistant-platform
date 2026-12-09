import fs from 'node:fs';
import { detect } from './detector.mjs';
const A = process.argv[2];
const docs = JSON.parse(fs.readFileSync(A + '/corpus/docs.json', 'utf8'));
const C = JSON.parse(fs.readFileSync(A + '/constructed.json', 'utf8'));
const get = (id) => docs.find((d) => d.id.startsWith(id)).text;
const show = (name, r) => console.log(name.padEnd(46), r.state.padEnd(12), JSON.stringify(r.languages.map((l) => `${l.code}:${l.coverage}:${l.share}${l.sections ? ':s' + l.sections : ''}`)), r.boilerLangs?.length ? 'boiler=' + r.boilerLangs.join(',') : '');
// monolingual real corpus
let bad = 0; const states = {};
const t0 = performance.now();
for (const d of docs) {
  const r = detect(d.text); states[r.state] = (states[r.state] || 0) + 1;
  const truth = d.truth || (d.id.includes('87fe7050') ? 'rus' : 'eng');
  const ok = r.languages[0]?.code === truth && r.languages[0]?.coverage === 'COMPLETE' && r.state === 'CONFIDENT' && !r.languages.slice(1).some((l) => l.coverage === 'COMPLETE');
  if (!ok) { bad++; show('  MISMATCH ' + d.id + ' truth=' + truth, r); }
}
console.log('== real corpus', docs.length, 'docs; mismatches', bad, 'states', JSON.stringify(states), 'ms', (performance.now() - t0).toFixed(0));
console.log('== constructed scenarios');
const fr = get('acc:93cde265'), fr2 = get('acc:84d432df'), en = get('acc:417e6738');
const S = {
  'S1 short real English (670 chars)': C.en_short_real,
  'S2 short French translation': C.fr_short_translation,
  'S3 complete parallel EN + FR': C.en_short_real + '\n\n' + C.fr_short_translation,
  'S3b complete parallel FR + EN': C.fr_short_translation + '\n\n' + C.en_short_real,
  'S4 real EN JD + German EEO/privacy boilerplate': en + '\n\n' + C.de_eeo,
  'S12 real EN JD + French benefits block': en + '\n\n' + C.fr_benefits,
  'S6 real FR JD + English company intro': C.en_intro + '\n\n' + fr,
  'S7 FR full + EN partial (intro lines only)': C.fr_short_translation + '\n\n' + C.en_short_real.split('\n').slice(0, 4).join('\n'),
  'S8 mixed: EN duties + FR requirements': C.en_short_real.split('\n\n').slice(0, 2).join('\n\n') + '\n\n' + C.fr_short_translation.split('\n\n')[2],
  'S9 short German (220 chars)': C.de_short,
  'S10 tiny French (40 chars)': C.fr_tiny,
  'S10b tiny Polish (40 chars)': C.pl_tiny,
  'S5 real French JD 93cde265': fr,
  'S5b real French JD 84d432df': fr2,
};
for (const [k, v] of Object.entries(S)) show(k, detect(v));
