// Scratch: how often would the non-English language-mention trigger fire on real English postings?
import fs from 'node:fs';
import { detect } from './detector.mjs';
import { signature } from './run10.mjs';
const LOC = { fra: 'fr', deu: 'de', spa: 'es', nld: 'nl', pol: 'pl', ita: 'it', por: 'pt', glg: 'gl', cat: 'ca', rus: 'ru', afr: 'af', swe: 'sv', dan: 'da', ron: 'ro', tgl: 'fil', ind: 'id', zlm: 'ms' };
const docs = JSON.parse(fs.readFileSync('./corpus/docs.json', 'utf8'));
let eng = 0, fired = 0; const ex = [];
for (const d of docs) { const r = detect(d.text); if (r.languages[0]?.code !== 'eng') continue; eng++;
  const foreign = r.chunks.filter((c) => c.lang !== 'eng' && c.lang !== 'und');
  const hits = foreign.map((c) => [c.lang, signature(c.text, LOC[c.lang] ?? 'en'), c.text.slice(0, 90)]).filter(([, s]) => s.langs.length || s.cefr.length);
  if (hits.length) { fired++; ex.push([d.id, hits]); } }
console.log({ englishDocs: eng, trigger: fired }); console.log(JSON.stringify(ex, null, 0).slice(0, 1500));
