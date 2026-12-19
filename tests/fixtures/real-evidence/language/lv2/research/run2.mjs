import fs from 'node:fs';
import { franc, francAll } from 'franc';
import * as fmin from 'franc-min';
const A = process.argv[2];
const docs = JSON.parse(fs.readFileSync(A + '/corpus/docs.json', 'utf8'));
// 1. whole-document
let t0 = performance.now(); const whole = docs.map((d) => ({ ...d, full: franc(d.text), min: fmin.franc(d.text) })); const ms = performance.now() - t0;
const labelled = whole.filter((d) => d.truth);
console.log('== whole documents: labelled', labelled.length, 'franc correct', labelled.filter((d) => d.full === d.truth).length, 'franc-min correct', labelled.filter((d) => d.min === d.truth).length);
const unl = whole.filter((d) => !d.truth);
const dist = {}; for (const d of unl) dist[d.full] = (dist[d.full] || 0) + 1; console.log('   unlabelled real fixtures (franc):', JSON.stringify(dist));
for (const d of unl) if (d.full !== 'eng') console.log('   non-eng fixture:', d.id, d.full, JSON.stringify(d.text.slice(0, 120)));
console.log('   runtime: total', ms.toFixed(1), 'ms for', docs.length, 'docs; mean chars', Math.round(docs.reduce((s, d) => s + d.text.length, 0) / docs.length));
// 2. segment-level by length, using whole-document truth for single-language docs
const truthOf = (d) => d.truth || (d.full === 'eng' ? 'eng' : null);
const buckets = [[10, 29], [30, 59], [60, 99], [100, 199], [200, 399], [400, 100000]];
const stats = buckets.map(() => ({ n: 0, ok: 0, und: 0, wrong: 0, marginsOk: [], marginsBad: [] }));
const wrongs = [];
for (const d of docs) {
  const truth = truthOf(d); if (!truth) continue;
  const segs = d.text.split(/\n\s*\n|\n/).map((s) => s.trim()).filter((s) => s.length >= 10);
  for (const s of segs) {
    const b = buckets.findIndex(([lo, hi]) => s.length >= lo && s.length <= hi); if (b < 0) continue;
    const all = francAll(s, { minLength: 10 }); const top = all[0]; const second = all[1] ?? ['und', 0];
    const margin = top[0] === 'und' ? 0 : top[1] - second[1];
    const st = stats[b]; st.n++;
    if (top[0] === 'und') st.und++; else if (top[0] === truth) { st.ok++; st.marginsOk.push(margin); } else { st.wrong++; st.marginsBad.push(margin); if (s.length >= 60) wrongs.push([truth, top[0], margin.toFixed(3), s.slice(0, 90)]); }
  }
}
const pct = (a, b) => (b ? ((100 * a) / b).toFixed(1) : '-');
const q = (arr, p) => { if (!arr.length) return '-'; const s = [...arr].sort((x, y) => x - y); return s[Math.floor(p * (s.length - 1))].toFixed(3); };
console.log('== segments (lines/paragraphs) by length: n, correct%, und%, wrong%, margin p10/p50 correct, margin p50/p90 wrong');
buckets.forEach(([lo, hi], i) => { const s = stats[i]; console.log(`  ${lo}-${hi}`.padEnd(12), s.n, pct(s.ok, s.n), pct(s.und, s.n), pct(s.wrong, s.n), '| ok', q(s.marginsOk, 0.1), q(s.marginsOk, 0.5), '| bad', q(s.marginsBad, 0.5), q(s.marginsBad, 0.9)); });
console.log('== sample wrong segments >=60 chars'); for (const w of wrongs.slice(0, 15)) console.log('  ', w.join(' | '));
// margin threshold sweep for >=60 chars
for (const thr of [0.02, 0.05, 0.08, 0.1, 0.15]) {
  let keepOk = 0, keepBad = 0, n = 0;
  stats.slice(2).forEach((s) => { n += s.n; keepOk += s.marginsOk.filter((m) => m >= thr).length; keepBad += s.marginsBad.filter((m) => m >= thr).length; });
  console.log(`  margin>=${thr}: segments>=60 accepted-correct ${keepOk}, accepted-wrong ${keepBad}, of ${n}`);
}
