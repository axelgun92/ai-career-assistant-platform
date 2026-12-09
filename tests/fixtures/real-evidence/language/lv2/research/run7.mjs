// Scratch: chunk agreement within a language run (related-language residual check).
import fs from 'node:fs';
import { francAll } from 'franc';
import { ALLOW } from './detector.mjs';
const top = (t) => { const r = francAll(t, { only: ALLOW, minLength: 10 }); return [r[0][0], +(r[0][1] - (r[1]?.[1] ?? 0)).toFixed(3)]; };
const L = (s) => (s.match(/\p{L}/gu) || []).length;
function chunks(text, min = 120) { const out = []; let acc = ''; for (const p of text.split(/(?<=[.!?])\s+|\n+/)) { acc += (acc ? ' ' : '') + p; if (L(acc) >= min) { out.push(acc); acc = ''; } } if (acc && out.length) out[out.length - 1] += ' ' + acc; else if (acc) out.push(acc); return out; }
function agreement(text) { const w = top(text)[0]; const cs = chunks(text).map((c) => top(c)); return { whole: w, n: cs.length, agree: +(cs.filter((c) => c[0] === w).length / cs.length).toFixed(2), tops: cs.map((c) => c.join(':')).join(' ') }; }
const uns = JSON.parse(fs.readFileSync('./unsupported.json', 'utf8'));
for (const k of ['ltz', 'fry', 'oci', 'yor', 'nds', 'sco']) console.log(k, JSON.stringify(agreement(uns[k])));
const docs = JSON.parse(fs.readFileSync('./corpus/docs.json', 'utf8'));
const ag = docs.map((d) => [d.id, agreement(d.text.replace(/https?:\/\/\S+|\S+@\S+\.\S+/g, ' '))]).sort((a, b) => a[1].agree - b[1].agree);
console.log('real docs lowest agreement', JSON.stringify(ag.slice(0, 5).map(([i, a]) => [i, a.whole, a.n, a.agree])));
const hist = {}; for (const [, a] of ag) { const b = a.agree >= 0.9 ? '>=0.9' : a.agree >= 0.8 ? '0.8-0.9' : a.agree >= 0.7 ? '0.7-0.8' : '<0.7'; hist[b] = (hist[b] || 0) + 1; } console.log(hist);
