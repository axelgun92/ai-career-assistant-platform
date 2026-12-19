// PROTOTYPE v2 (scratch only): adds role (section) coverage, run safeguards and related-language ambiguity.
import { detect as detect1, P } from './detector.mjs';
import { groupGap } from './run8.mjs';
import { analyse } from './run5.mjs';
const RESP_H = /(responsibilit|what you('|’)ll do|your role|the role|duties|key tasks|\bmissions?\b|responsabilit|ce que vous ferez|aufgaben|verantwortlich|responsabilidades|funciones|\btaken\b|verantwoordelijkheden|obowiązk)/i;
const QUAL_H = /(requirement|qualification|what you bring|you have|about you|who you are|\bskills\b|\bprofile?\b|must.have|nice to have|profil|compétences|prérequis|exigences|anforderungen|qualifikation|bringst du mit|requisitos|perfil|vereisten|profiel|wat breng je mee|wymagania|oczekujemy|required:|requis)/i;
const RESP_C = /^(own|manage|drive|lead|build|partner|support|develop|collaborate|ensure|conduct|serve|maintain|identify|help|work|piloter|gérer|accompagner|assurer|développer|construire|collaborer|animer|participer|betreuen|führen|sie betreuen|du betreust)\b|\b(you will|you'll|vous serez|vous allez|sie betreuen|sie führen)\b/i;
const QUAL_C = /\b\d+\+?\s*(years?|ans|jahre|años|jaar|lat)\b|\b(experience|expérience|erfahrung|experiencia|ervaring|doświadczenie)\b|\b(required|requis|erforderlich|requerido|vereist|wymagan\w*)\b/i;
export function roles(chunks) { const r = new Set(); for (const c of chunks) { const h = c.heading || ''; if (RESP_H.test(h)) r.add('RESP'); if (QUAL_H.test(h)) r.add('QUAL'); for (const l of c.text.split(/(?<=[.;!?])\s+/)) { if (RESP_C.test(l.trim())) r.add('RESP'); if (QUAL_C.test(l)) r.add('QUAL'); } } return r; }
export function detect2(raw) {
  const d = detect1(raw);
  // attach headings to chunks (detector v1 keeps section index only)
  const lines = raw.split(/\n/).map((l) => l.trim()).filter(Boolean);
  const heads = []; let cur = null; for (const l of lines) { if (l.length <= 60 && !/[.!?;,]$/.test(l) && l.split(/\s+/).length <= 8 && /\p{L}/u.test(l)) heads.push(l); }
  for (const c of d.chunks) c.heading = c.text.split(' ').slice(0, 0).join(' ');
  const subst = d.chunks.filter((c) => !c.boiler && c.lang !== 'und');
  const head = (t) => heads.find((h) => t.startsWith(h) || raw.indexOf(h) >= 0 && raw.indexOf(h) < raw.indexOf(t.slice(0, 30)) && raw.indexOf(t.slice(0, 30)) - raw.indexOf(h) < h.length + 3);
  for (const c of subst) c.heading = head(c.text) || '';
  const out = { state: d.state, languages: d.languages.map((l) => ({ ...l })), boilerLangs: d.boilerLangs };
  if (d.state === 'INSUFFICIENT') return out;
  // run safeguards (sentinel + fit) and related-language ambiguity per language
  for (const l of out.languages) {
    const text = subst.filter((c) => c.lang === l.code).map((c) => c.text).join(' ');
    const a = analyse(text); const g = groupGap(text);
    l.recognized = (['eng', 'fra', 'deu', 'nld', 'pol', 'spa', 'ita', 'por', 'swe', 'dan', 'nob', 'nno', 'fin', 'ces', 'slk', 'ron', 'hun', 'bul', 'hrv', 'srp', 'bos', 'slv', 'lit', 'lvs', 'ekk', 'cat', 'glg', 'ukr', 'rus', 'bel', 'tur', 'heb', 'arb', 'pes', 'hin', 'urd', 'vie', 'ind', 'zlm', 'tgl', 'afr', 'als', 'mkd', 'kaz', 'uzn', 'azj'].includes(a.sentinel) || (a.sentinel === 'sco' && l.code === 'eng')) && (a.fit === null || Number.isNaN(a.fit) || a.fit >= 0.3);
    l.alternatives = g && g.gap !== null && g.gap < 0.01 ? [g.rival] : [];
    l.roles = [...roles(subst.filter((c) => c.lang === l.code))];
  }
  // complete-version evidence: role coverage must match the posting's other substantive content
  // role-less minority content (no duties, no qualifications) while another language carries the roles: incidental
  const roleful = out.languages.filter((l) => l.roles.length);
  for (const l of out.languages) if (l.coverage !== 'INCIDENTAL' && !l.roles.length && roleful.length && l.share < 0.3) { l.coverage = 'INCIDENTAL'; l.reason = 'NO_ROLE_CONTENT'; }
  if (out.languages.filter((l) => l.coverage !== 'INCIDENTAL').length === 1) { const only = out.languages.find((l) => l.coverage !== 'INCIDENTAL'); if (only.coverage === 'PARTIAL' && out.state === 'MIXED') { only.coverage = 'COMPLETE'; out.state = 'CONFIDENT'; } }
  const multi = out.languages.filter((l) => l.coverage !== 'INCIDENTAL').length > 1;
  if (multi) {
    let partial = false;
    for (const l of out.languages.filter((x) => x.coverage === 'COMPLETE')) {
      const others = new Set(out.languages.filter((x) => x !== l && x.coverage !== 'INCIDENTAL').flatMap((x) => x.roles));
      const covers = l.roles.length > 0 && [...others].every((r) => l.roles.includes(r));
      if (!covers) { l.coverage = 'PARTIAL'; l.reason = l.roles.length ? 'ROLE_COVERAGE_MISSING' : 'ROLE_COVERAGE_UNDETERMINED'; partial = true; }
    }
    if (partial) { out.state = 'MIXED'; for (const l of out.languages) if (l.coverage === 'COMPLETE') { l.coverage = 'PARTIAL'; l.reason ||= 'COUNTERPART_PARTIAL'; } }
  }
  if (out.languages.some((l) => l.coverage !== 'INCIDENTAL' && !l.recognized)) out.state = 'UNRECOGNIZED';
  else if (out.state === 'CONFIDENT' && out.languages.some((l) => l.coverage === 'COMPLETE' && l.alternatives.length)) out.state = 'AMBIGUOUS';
  return out;
}
