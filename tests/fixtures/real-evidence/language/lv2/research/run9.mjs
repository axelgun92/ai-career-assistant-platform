import fs from 'node:fs';
import { detect2 } from './detector2.mjs';
const C = JSON.parse(fs.readFileSync('./constructed.json', 'utf8'));
const U = JSON.parse(fs.readFileSync('./unsupported.json', 'utf8'));
const docs = JSON.parse(fs.readFileSync('./corpus/docs.json', 'utf8'));
const EN_H = `About the role\nAcme helps finance teams close their books faster, and we are looking for a Customer Success Manager to join our growing European team in a fully remote position.\n\nResponsibilities\nOwn onboarding, adoption and retention for a portfolio of mid-market customers.\nRun quarterly business reviews and identify expansion opportunities with Sales.\nAct as the voice of the customer towards Product and Engineering.\n\nRequirements\nAt least three years of experience in B2B SaaS customer success.\nExcellent written and spoken English.\nExperience with CRM and customer success platforms is required.`;
const DE_H = `Über die Rolle\nAcme hilft Finanzteams, ihre Abschlüsse schneller zu erstellen, und wir suchen einen Customer Success Manager für unser wachsendes europäisches Team in einer vollständig remote Position.\n\nIhre Aufgaben\nSie verantworten Onboarding, Nutzung und Kundenbindung für ein Portfolio von Mittelstandskunden.\nSie führen vierteljährliche Business Reviews durch und identifizieren gemeinsam mit dem Vertrieb Wachstumschancen.\nSie vertreten die Stimme der Kunden gegenüber Produkt und Entwicklung.\n\nIhr Profil\nMindestens drei Jahre Erfahrung im B2B-SaaS-Kundenerfolg.\nSehr gute Deutsch- und Englischkenntnisse in Wort und Schrift.\nErfahrung mit CRM- und Customer-Success-Plattformen ist erforderlich.`;
// English abridged to the intro and duties only, padded to a comparable length (no requirements).
const EN_ABRIDGED = `About the role\nAcme helps finance teams close their books faster. Founded in Berlin, we now serve more than two thousand companies across Europe, and our customers rely on us every month for their reporting, their audits and their planning cycles.\n\nResponsibilities\nOwn onboarding, adoption and retention for a portfolio of mid-market customers.\nRun quarterly business reviews and identify expansion opportunities with Sales.\nAct as the voice of the customer towards Product and Engineering and the wider company.`;
const cases = {
  'complete parallel EN+FR (no headings)': C.en_short_real + '\n\n' + C.fr_short_translation,
  'complete parallel EN+DE (headings)': EN_H + '\n\n' + DE_H,
  'complete parallel DE+EN (headings)': DE_H + '\n\n' + EN_H,
  'DE complete + EN abridged (no requirements, comparable length)': DE_H + '\n\n' + EN_ABRIDGED,
  'EN responsibilities + DE requirements (split by heading)': EN_H.split('\n\nRequirements')[0] + '\n\n' + DE_H.split('\n\n')[2],
  'FR complete + EN partial (first lines)': C.fr_short_translation + '\n\n' + C.en_short_real.split('\n').slice(0, 4).join('\n'),
  'EN complete + FR intro paragraph (incidental)': 'À propos\nAcme aide les équipes financières à clôturer leurs comptes plus rapidement.\n\n' + EN_H,
  'FR complete + EN intro (accepted language incidental)': C.en_intro + '\n\n' + C.fr_short_translation + '\n\nVos missions\n' + C.fr_short_translation.split('\n').slice(5).join('\n'),
  'EN complete + DE EEO boilerplate': EN_H + '\n\n' + C.de_eeo,
  'Luxembourgish posting': U.ltz, 'Frisian posting': U.fry, 'Icelandic posting': U.isl, 'Maltese posting': U.mlt, 'Occitan posting': U.oci, 'Swahili posting': U.swh,
};
for (const [k, t] of Object.entries(cases)) { const r = detect2(t); console.log(k.padEnd(64), r.state.padEnd(12), r.languages.map((l) => `${l.code}:${l.coverage}${l.reason ? '(' + l.reason + ')' : ''}${l.recognized === false ? '!unrec' : ''}${l.alternatives?.length ? '~' + l.alternatives : ''}[${(l.roles || []).join('+')}]`).join(' ')); }
const tally = {}; for (const d of docs) { const r = detect2(d.text); const key = r.state + ' ' + r.languages.filter((l) => l.coverage === 'COMPLETE').map((l) => l.code).join(','); tally[key] = (tally[key] || 0) + 1; } console.log('75 real documents:', tally);
