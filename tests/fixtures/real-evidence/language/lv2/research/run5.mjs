// Scratch validation (not product code): unsupported-language behaviour of the allowlisted detector,
// with candidate safeguards: (1) unrestricted sentinel, (2) absolute model fit.
import { francAll } from 'franc';
import { asTuples } from 'trigram-utils';
import { data } from './node_modules/franc/data.js';
import { expressions } from './node_modules/franc/expressions.js';
import fs from 'node:fs';
import { ALLOW } from './detector.mjs';

const models = {};
for (const s in data) { models[s] = {}; for (const n in data[s]) { const m = {}; data[s][n].split('|').forEach((t, i) => (m[t] = i)); models[s][n] = m; } }
function topScript(v) { let best = null, c = -1; for (const s in expressions) { const k = (v.match(expressions[s]) || []).length / v.length; if (k > c) { c = k; best = s; } } return best; }
// Absolute fit: share of the text's trigram occurrences found in the language model (0..1).
export function fit(text, lang) {
  const v = text.slice(0, 2048); const s = topScript(v); const m = models[s]?.[lang]; if (!m) return null;
  const t = asTuples(v); let inM = 0, all = 0; for (const [g, n] of t) { all += n; if (g in m) inM += n; } return all ? inM / all : 0;
}
const ALIAS = { sco: 'eng' }; // non-allowlisted languages that franc proposes for supported text (measured below)
export function analyse(text) {
  const r = francAll(text, { only: ALLOW, minLength: 10 });
  const u = francAll(text, { minLength: 10 });
  const top = r[0][0], margin = r[0][1] - (r[1]?.[1] ?? 0);
  return { top, margin: +margin.toFixed(3), sentinel: u[0][0], sentinelMargin: +(u[0][1] - (u[1]?.[1] ?? 0)).toFixed(3), fit: top === 'und' ? null : +(fit(text, top) ?? NaN).toFixed(3), engScore: +(r.find((x) => x[0] === 'eng')?.[1] ?? 0).toFixed(3) };
}
if (process.argv[1].endsWith('run5.mjs')) {
  const uns = JSON.parse(fs.readFileSync('./unsupported.json', 'utf8'));
  const ml = JSON.parse(fs.readFileSync('./multilingual.json', 'utf8'));
  const docs = JSON.parse(fs.readFileSync('./corpus/docs.json', 'utf8'));
  console.log('== Unsupported languages (whole text, ~400 chars) ==');
  for (const [k, t] of Object.entries(uns)) console.log(k.padEnd(4), JSON.stringify(analyse(t)));
  console.log('== Unsupported, 150-char prefix ==');
  for (const [k, t] of Object.entries(uns)) console.log(k.padEnd(4), JSON.stringify(analyse(t.slice(0, 150))));
  console.log('== Supported 31-language set ==');
  const mlE = Array.isArray(ml) ? ml.map((x) => [x.code ?? x.lang ?? x[0], x.text ?? x[1]]) : Object.entries(ml);
  for (const [k, t] of mlE) console.log(String(k).padEnd(4), JSON.stringify(analyse(t)));
  console.log('== Real documents: chunk-level fit and sentinel ==');
  const chunkFits = []; const sentinelOff = {}; let chunks = 0;
  for (const d of docs) {
    const paras = d.text.split(/\n+/).map((s) => s.trim()).filter(Boolean);
    let acc = '';
    for (const p of paras) { acc += (acc ? ' ' : '') + p; if ((acc.match(/\p{L}/gu) || []).length >= 120) { const a = analyse(acc); chunks++; chunkFits.push([a.fit, d.truth, a.top]); if (!ALLOW.includes(a.sentinel)) sentinelOff[a.sentinel] = (sentinelOff[a.sentinel] || 0) + 1; acc = ''; } }
    const w = analyse(d.text); if (w.top !== d.truth) console.log('WHOLE MISMATCH', d.id, d.truth, w);
  }
  chunkFits.sort((a, b) => a[0] - b[0]);
  console.log('chunks', chunks, 'lowest fits', JSON.stringify(chunkFits.slice(0, 8)), 'p05', chunkFits[Math.floor(chunks * 0.05)][0], 'median', chunkFits[Math.floor(chunks / 2)][0]);
  console.log('sentinel tops outside allowlist on real chunks', sentinelOff);
  const wholeFits = docs.map((d) => analyse(d.text).fit).sort((a, b) => a - b);
  console.log('whole-doc fit min', wholeFits[0], 'p05', wholeFits[Math.floor(wholeFits.length * 0.05)]);
}
