// PROTOTYPE (scratch only) of the proposed segment-aware JD language detector.
import { francAll } from 'franc';
export const ALLOW = 'eng fra deu nld pol spa ita por swe dan nob nno fin ces slk ron hun bul hrv srp bos slv lit lvs ekk cat glg ukr rus bel tur heb arb pes hin urd vie ind zlm tgl afr als mkd kaz uzn azj ell jpn cmn kor tha ben kat hye'.split(' ');
export const P = { minChunkLetters: 120, minDocLetters: 100, confidentMargin: 0.05, wholeMargin: 0.1, partialMinLetters: 120, incidentalShare: 0.15, mirrorRatio: 0.6 };
const BOILER = /\b(equal (employment )?opportunit|e\.?e\.?o\b|diversity|inclusion|discriminat|accommodation|privacy|gdpr|data protection|personal data|chancengleichheit|datenschutz|diskriminier|égalité|discrimination|données personnelles|rgpd|protección de datos|igualdad de oportunidades|privacybeleid|gelijke kansen|ochrona danych|rodo|benefits|perks|avantages|vorteile|wir bieten|nous offrons|was wir bieten|what we offer|beneficios|voordelen|benefity)\b/i;
const HEADING = (l) => l.length <= 60 && !/[.!?;:,]$/.test(l) && /[A-Za-zÀ-ž]/.test(l) && l.split(/\s+/).length <= 8;
const letters = (s) => (s.match(/\p{L}/gu) || []).length;
const clean = (t) => t.replace(/https?:\/\/\S+|\S+@\S+\.\S+/g, ' ').replace(/[\t ]+/g, ' ');
function classify(text, margin) {
  const all = francAll(text, { only: ALLOW, minLength: 10 });
  const [top, second = ['und', 0]] = all;
  if (!top || top[0] === 'und') return { lang: 'und', margin: 0, confident: false };
  const m = top[1] - second[1];
  return { lang: top[0], margin: m, confident: m >= margin };
}
export function detect(raw) {
  const lines = clean(raw).split(/\n/).map((l) => l.trim()).filter(Boolean);
  // sections: a heading line starts a new section
  const sections = []; let cur = { heading: null, lines: [] };
  for (const l of lines) { if (HEADING(l) && cur.lines.length) { sections.push(cur); cur = { heading: l, lines: [] }; } else if (HEADING(l) && !cur.lines.length) cur.heading = l; else cur.lines.push(l); }
  sections.push(cur);
  // chunks within sections, at least minChunkLetters (a section's remainder joins its last chunk)
  const chunks = [];
  sections.forEach((s, si) => {
    const boiler = BOILER.test(s.heading || '') || (s.lines.length && s.lines.every((l) => BOILER.test(l)));
    let acc = [];
    const flush = (force) => { const t = acc.join(' '); if (!t) return; if (letters(t) >= P.minChunkLetters || force) { chunks.push({ section: si, text: t, boiler }); acc = []; } };
    for (const l of s.lines) { acc.push(l); flush(false); }
    if (acc.length) { const t = acc.join(' '); const last = chunks[chunks.length - 1]; if (last && last.section === si && letters(t) < P.minChunkLetters) last.text += ' ' + t; else chunks.push({ section: si, text: t, boiler }); }
  });
  for (const c of chunks) Object.assign(c, classify(c.text, P.confidentMargin), { letters: letters(c.text) });
  const subst = chunks.filter((c) => !c.boiler && c.lang !== 'und');
  const total = subst.reduce((s, c) => s + c.letters, 0);
  if (letters(raw) < P.minDocLetters) return { state: 'INSUFFICIENT', languages: [], chunks };
  // short documents: classify whole text
  if (total < 300) {
    const w = classify(clean(raw), P.wholeMargin);
    return { state: w.confident ? 'CONFIDENT' : 'UNCERTAIN', languages: w.lang === 'und' ? [] : [{ code: w.lang, coverage: w.confident ? 'COMPLETE' : 'PARTIAL', share: 1, margin: +w.margin.toFixed(3) }], chunks, short: true };
  }
  const by = {};
  for (const c of subst) { const b = (by[c.lang] ||= { letters: 0, lines: 0, sections: new Set() }); b.letters += c.letters; b.lines += c.text.split(/(?<=[.;:!?])\s+|\s{2,}/).length; b.sections.add(c.section); }
  const langs = Object.entries(by).map(([code, b]) => ({ code, letters: b.letters, lines: b.lines, share: b.letters / total, sections: b.sections.size })).sort((a, b) => b.letters - a.letters);
  const primary = langs[0];
  // runs: contiguous substantive chunks of one language
  const runs = []; for (const c of subst) { const r = runs[runs.length - 1]; if (r && r.lang === c.lang) { r.letters += c.letters; r.n++; } else runs.push({ lang: c.lang, letters: c.letters, n: 1 }); }
  const mirror = (a, b) => { const r = a.letters / b.letters; return r >= P.mirrorRatio && r <= 1 / P.mirrorRatio; };
  let mixed = false;
  for (const l of langs) {
    if (l === primary) continue;
    if (l.share < P.incidentalShare) { l.coverage = 'INCIDENTAL'; continue; }
    const contiguous = runs.filter((r) => r.lang === l.code).length === 1 && runs.filter((r) => r.lang === primary.code).length === 1;
    if (contiguous && mirror(l, primary)) l.coverage = 'COMPLETE'; else { l.coverage = 'PARTIAL'; mixed = true; }
  }
  primary.coverage = mixed ? 'PARTIAL' : 'COMPLETE';
  // confidence: the whole substantive text agrees with the primary, and chunk agreement is high within each complete language's run
  const whole = classify(subst.map((c) => c.text).join(' '), 0).lang;
  const agree = subst.filter((c) => c.lang === primary.code || langs.find((l) => l.code === c.lang)?.coverage !== 'INCIDENTAL').length / subst.length;
  let state = mixed ? 'MIXED' : 'CONFIDENT';
  if (!mixed && (whole !== primary.code && !langs.some((l) => l.code === whole && l.coverage === 'COMPLETE'))) state = 'UNCERTAIN';
  return { state, languages: langs.map((l) => ({ code: l.code, coverage: l.coverage, share: +l.share.toFixed(2), sections: l.sections })), chunks, boilerLangs: [...new Set(chunks.filter((c) => c.boiler).map((c) => c.lang))], whole, agree: +agree.toFixed(2) };
}
