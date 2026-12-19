// Scratch: calibrate the unsupported-language safeguards (sentinel, fit floor, alternatives window, script exclusion).
import fs from 'node:fs';
import { francAll } from 'franc';
import { analyse, fit } from './run5.mjs';
import { ALLOW } from './detector.mjs';
const uns = JSON.parse(fs.readFileSync('./unsupported.json', 'utf8'));
const ml = JSON.parse(fs.readFileSync('./multilingual.json', 'utf8'));
const docs = JSON.parse(fs.readFileSync('./corpus/docs.json', 'utf8'));
const ALIAS = { sco: 'eng' };
const FIT = +(process.env.FIT ?? 0.3), WIN = +(process.env.WIN ?? 0.03);
const letters = (s) => (s.match(/\p{L}/gu) || []).length;
function judge(text) {
  const a = analyse(text);
  const r = francAll(text, { only: ALLOW, minLength: 10 });
  const alts = r.filter((x) => r[0][1] - x[1] <= WIN).map((x) => x[0]);
  const sentinelOk = ALLOW.includes(a.sentinel) || ALIAS[a.sentinel] === a.top;
  const fitOk = a.fit === null || Number.isNaN(a.fit) || a.fit >= FIT; // single-language scripts have no trigram model
  return { ...a, alts, recognized: sentinelOk && fitOk, why: [!sentinelOk && 'sentinel:' + a.sentinel, !fitOk && 'fit'].filter(Boolean).join(',') };
}
const out = { unsupported: {}, supportedFalseFlags: [], realRunFlags: [], realPrefixFlags: {}, engFitUns: {} };
for (const [k, t] of Object.entries(uns)) for (const n of [150, 300, 2048]) { const j = judge(t.slice(0, n)); out.unsupported[k + '@' + n] = `${j.top} m=${j.margin} fit=${j.fit} alts=${j.alts.join('|')} ${j.recognized ? 'RECOGNIZED' : 'UNRECOGNIZED(' + j.why + ')'}`; }
for (const [k, t] of Object.entries(ml)) { const j = judge(t); if (!j.recognized || j.top !== (k === 'lav' ? 'lvs' : k === 'est' ? 'ekk' : k)) out.supportedFalseFlags.push([k, j]); }
// Real documents: language runs (substantive chunks of the doc's majority language), and short prefixes.
for (const d of docs) {
  const t = d.text.replace(/https?:\/\/\S+|\S+@\S+\.\S+/g, ' ');
  const j = judge(t);
  if (!j.recognized) out.realRunFlags.push([d.id, j]);
  for (const n of [100, 150, 200, 300]) { const p = t.slice(0, n); if (letters(p) < 60) continue; const jp = judge(p); const key = n; out.realPrefixFlags[key] ||= { n: 0, unrecognized: 0, wrong: 0, fits: [] }; const b = out.realPrefixFlags[key]; b.n++; b.fits.push(jp.fit); if (!jp.recognized) b.unrecognized++; if (jp.recognized && jp.top !== j.top) b.wrong++; }
}
for (const k in out.realPrefixFlags) { const b = out.realPrefixFlags[k]; b.fits.sort((x, y) => x - y); b.minFit = b.fits[0]; b.p05 = b.fits[Math.floor(b.fits.length * 0.05)]; delete b.fits; }
for (const [k, t] of Object.entries(uns)) out.engFitUns[k] = +fit(t, 'eng')?.toFixed(3);
const engReal = docs.filter((d) => analyse(d.text).top === 'eng').map((d) => fit(d.text, 'eng')).sort((a, b) => a - b);
out.engFitRealMin = engReal[0];
console.log(JSON.stringify(out, null, 1));
