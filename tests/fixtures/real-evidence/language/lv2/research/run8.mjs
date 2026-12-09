// Scratch: length-stable margin (distance gap per trigram) restricted to confusable groups.
import fs from 'node:fs';
import { asTuples } from 'trigram-utils';
import { data } from './node_modules/franc/data.js';
import { expressions } from './node_modules/franc/expressions.js';
import { ALLOW } from './detector.mjs';
export const GROUPS = [['deu','nld','afr'],['dan','nob','nno','swe'],['spa','cat','glg','por','ita','fra','ron'],['hrv','bos','srp','slv'],['ces','slk','pol'],['rus','ukr','bel'],['bul','mkd'],['ind','zlm'],['tur','azj','kaz','uzn'],['lit','lvs'],['fin','ekk'],['arb','pes','urd']];
const group = (c) => GROUPS.find((g) => g.includes(c)) ?? [c];
const models = {}; for (const s in data) { models[s] = {}; for (const n in data[s]) { const m = {}; data[s][n].split('|').forEach((t, i) => (m[t] = i)); models[s][n] = m; } }
function script(v) { let b = null, c = -1; for (const s in expressions) { const k = (v.match(expressions[s]) || []).length / v.length; if (k > c) { c = k; b = s; } } return b; }
export function ranked(text) { const v = text.slice(0, 2048); const s = script(v); const t = asTuples(v); const ms = models[s]; if (!ms) return null;
  const d = Object.entries(ms).filter(([n]) => ALLOW.includes(n)).map(([n, m]) => { let x = 0; for (const [g, c] of t) { let diff = 300; if (g in m) { diff = Math.abs(c - m[g] - 1); } x += diff; } return [n, x / (t.length * 300)]; }).sort((a, b) => a[1] - b[1]); return d; }
export function groupGap(text) { const r = ranked(text); if (!r) return null; const g = group(r[0][0]); const rival = r.find((x, i) => i > 0 && g.includes(x[0])); return { top: r[0][0], gap: rival ? +(rival[1] - r[0][1]).toFixed(4) : null, rival: rival?.[0] ?? null, anyGap: r[1] ? +(r[1][1] - r[0][1]).toFixed(4) : null }; }
if (process.argv[1].endsWith('run8.mjs')) {
  const uns = JSON.parse(fs.readFileSync('./unsupported.json', 'utf8'));
  const ml = JSON.parse(fs.readFileSync('./multilingual.json', 'utf8'));
  const docs = JSON.parse(fs.readFileSync('./corpus/docs.json', 'utf8'));
  for (const k of ['ltz', 'fry', 'oci', 'nds', 'yor', 'sco']) console.log('UNS', k, JSON.stringify(groupGap(uns[k])));
  const sup = Object.entries(ml).map(([k, t]) => [k, groupGap(t)]).filter(([, g]) => g && g.gap !== null).sort((a, b) => a[1].gap - b[1].gap);
  console.log('SUPPORTED singles, smallest in-group gaps', JSON.stringify(sup.slice(0, 8)));
  const real = docs.map((d) => [d.id, groupGap(d.text)]).filter(([, g]) => g && g.gap !== null).sort((a, b) => a[1].gap - b[1].gap);
  console.log('REAL docs with an in-group rival', real.length, 'smallest', JSON.stringify(real.slice(0, 6)));
  const anyReal = docs.map((d) => groupGap(d.text).anyGap).sort((a, b) => a - b); console.log('REAL any-language gap min', anyReal[0], 'median', anyReal[Math.floor(anyReal.length / 2)]);
}
