// PROTOTYPE (scratch only): shared semantic classes for language mentions in English text,
// plus the cross-version language-mention signature for bilingual postings.
const CODES = ['en','de','fr','es','it','pt','nl','pl','sv','da','no','fi','cs','sk','ro','hu','bg','hr','sr','sl','lt','lv','et','ca','uk','ru','tr','he','ar','fa','hi','ja','zh','ko','el','my','km','mt','ms','id','vi','th'];
const en = new Intl.DisplayNames(['en'], { type: 'language' });
const NAME = new Map(CODES.map((c) => [en.of(c).toLowerCase().replace(/ .*/, ''), c])); // "norwegian bokmål" -> norwegian
NAME.set('mandarin', 'zh'); NAME.set('farsi', 'fa'); NAME.set('persian', 'fa'); NAME.set('burmese', 'my'); NAME.set('khmer', 'km');
const LANG = `(${[...NAME.keys()].join('|')})`;
const RX = {
  name: new RegExp(`\\b${LANG}\\b`, 'gi'),
  // the name used as a language: medium, skill, speaker, level, or a "Languages:" list
  use: new RegExp(`\\b(in|speak|speaks|speaking|spoken|write|written|read|fluent|fluency|native|proficien\\w*|command of|knowledge of|mother tongue)\\s+(\\w+\\s+){0,3}?${LANG}\\b|\\b${LANG}(\\s*\\(|\\s+(language|speaker|speakers|skills?|proficiency|fluency|level|(is|are) (required|essential|mandatory|a plus|preferred|desirable|an advantage|not required))|-speaking|\\s+at\\s+[ABC][12]|\\s+[ABC][12]\\b|\\s+(native|fluent|\\(native\\)))|^languages?\\s*:`, 'i'),
  // nationality / geography: the adjective qualifies people, markets or organisations
  geo: new RegExp(`\\b${LANG}(-speaking)?\\s+(customers?|clients?|market|markets|companies|accounts|businesses|partners|users|subsidiar\\w+|office|headquarters)\\b`, 'i'),
  company: /\b(our|the) (company|team|organi[sz]ation|business|workplace|group)('s)? (working|official|corporate|internal|common) language\b|\bworking language (at|in) (our|the) (company|team|organi[sz]ation)\b|\bwe are an? \w+-speaking (company|team|organi[sz]ation)\b|\bour (working|company) language is\b/i,
  role: /\b(this|the) (role|position|job)\b.*\b(conducted|performed|carried out|done|operates?)\b.*\bin\b|\ball work in this (role|position)\b|\byou will (work|communicate|operate) (entirely|exclusively|daily|primarily)? ?in\b/i,
  duty: /\b(support|serve|communicate with|work with|manage|handle|speak with|present to|engage)\b[^.]*\bin\s+LANGX\b|\bto (support|serve|communicate with)\b/i,
  required: /\b(must|required|requirement|essential|mandatory|need to|needs to|necessary|is a must|\(required\))\b/i,
  preferred: /\b(preferred|desirable|an advantage|a plus|nice to have|ideally|bonus|is an asset|beneficial)\b/i,
  notRequired: /\b(not required|not necessary|no \w+ (needed|required)|is not a requirement)\b/i,
  conditional: /\b(if|when|should you|depending on|in case|where)\b[^.]*\b(assign\w*|allocated|placed|support(ing)? the \w+ (region|market))/i,
};
export function classify(sentence) {
  const names = [...sentence.matchAll(RX.name)].map((m) => NAME.get(m[1].toLowerCase()));
  if (!names.length) return { kind: 'NO_LANGUAGE' };
  if (RX.company.test(sentence) && !RX.role.test(sentence)) return { kind: 'WORKING_LANGUAGE_NOTE', scope: 'COMPANY', langs: names };
  if (new RegExp(`\\b${LANG}-speaking\\s+(customers?|clients?|markets?|accounts|users|partners)\\b`, 'i').test(sentence) && !RX.required.test(sentence) && !RX.preferred.test(sentence)) return { kind: 'UNCERTAIN', reason: 'SPEAKER_POPULATION_ONLY', langs: names };
  const used = RX.use.test(sentence) || new RegExp(`\\b${LANG}\\s+and\\s+${LANG}\\s+(are|is)\\s+(required|essential|mandatory)`, 'i').test(sentence);
  if (!used && RX.geo.test(sentence)) return { kind: 'NOT_A_REQUIREMENT', reason: 'NATIONALITY_OR_GEOGRAPHY', langs: names };
  if (!used && !RX.role.test(sentence)) return { kind: 'UNCERTAIN', reason: 'LANGUAGE_USE_UNDETERMINED', langs: names };
  const strength = RX.notRequired.test(sentence) ? 'NOT_REQUIRED' : RX.preferred.test(sentence) ? 'PREFERRED' : RX.required.test(sentence) || RX.role.test(sentence) ? 'REQUIRED' : RX.duty.test(sentence.replace(RX.name, 'LANGX')) ? 'REQUIRED_DUTY' : 'UNDETERMINED';
  const conditional = RX.conditional.test(sentence);
  const op = /\b(or|either|and\/or|instead of)\b/i.test(sentence) && names.length > 1 ? 'ANY_OF' : names.length > 1 ? 'ALL_OF' : 'SINGLE';
  return { kind: RX.role.test(sentence) ? 'ROLE_WORKING_LANGUAGE' : 'REQUIREMENT', strength, conditional, op, langs: names };
}
// Language-mention signature of a version in any locale (names from ICU in that locale; CEFR codes).
export function signature(text, locale) {
  const dn = new Intl.DisplayNames([locale], { type: 'language' });
  const stems = CODES.map((c) => [dn.of(c).toLowerCase().split(/[ \-]/)[0], c]).filter(([s]) => s.length >= 4);
  const words = text.toLowerCase().match(/\p{L}+/gu) || [];
  const langs = new Set(); for (const w of words) for (const [s, c] of stems) if (w.startsWith(s)) langs.add(c);
  const cefr = new Set((text.match(/\b[ABC][12]\b/g) || []));
  return { langs: [...langs].sort(), cefr: [...cefr].sort() };
}
if (process.argv[1].endsWith('run10.mjs')) {
  const cases = [
    ['Our working language is English.', 'WORKING_LANGUAGE_NOTE'],
    ['We are an English-speaking company with offices in Berlin.', 'WORKING_LANGUAGE_NOTE'],
    ['All work in this position is conducted in German.', 'ROLE_WORKING_LANGUAGE/REQUIRED'],
    ['This role operates entirely in German.', 'UNCERTAIN|ROLE'],
    ['You will work exclusively in French with our clients.', 'ROLE_WORKING_LANGUAGE/REQUIRED'],
    ['Our headquarters are in Germany.', 'NO_LANGUAGE'],
    ['You will support customers throughout Germany.', 'NO_LANGUAGE'],
    ['You will support German customers in English.', 'REQUIREMENT/REQUIRED_DUTY(en)'],
    ['You will manage our German accounts.', 'NOT_A_REQUIREMENT'],
    ['Must speak German to support assigned DACH customers.', 'REQUIREMENT/REQUIRED'],
    ['German is preferred when supporting DACH customers.', 'REQUIREMENT/PREFERRED'],
    ['If assigned to the DACH region, fluent German is required.', 'REQUIREMENT/REQUIRED conditional'],
    ['Fluent German required.', 'REQUIREMENT/REQUIRED'],
    ['French at B2 level or above is required.', 'REQUIREMENT/REQUIRED'],
    ['Dutch is a plus.', 'REQUIREMENT/PREFERRED'],
    ['English and German are required.', 'REQUIREMENT/REQUIRED ALL_OF'],
    ['English or German is required.', 'REQUIREMENT/REQUIRED ANY_OF'],
    ['Polish is desirable.', 'REQUIREMENT/PREFERRED'],
    ['German is not required for this role.', 'REQUIREMENT/NOT_REQUIRED'],
    ['Fluent French language skills (required)', 'REQUIREMENT/REQUIRED'],
    ['Excellent written and spoken English.', 'REQUIREMENT/UNDETERMINED (section decides)'],
    ['Native or fluent speakers of Burmese, Persian, Khmer, Maltese, and Slovenian.', 'REQUIREMENT ANY_OF'],
    ['Languages: English (native), German (B2).', 'REQUIREMENT'],
    ['You will be part of our French team.', 'UNCERTAIN|NOT_A_REQUIREMENT'],
    ['Support our German-speaking customers.', 'UNCERTAIN'],
    ['Experience selling into the Polish market.', 'NOT_A_REQUIREMENT'],
    ['Native English and written French at B2 level are required, or professional German is accepted instead of French.', 'REQUIREMENT/REQUIRED (nested)'],
  ];
  let ok = 0;
  for (const [s, exp] of cases) { const r = classify(s); const got = `${r.kind}${r.strength ? '/' + r.strength : ''}${r.conditional ? ' conditional' : ''}${r.op && r.op !== 'SINGLE' ? ' ' + r.op : ''}`; console.log(got.padEnd(46), '| expected', exp.padEnd(36), '|', s); }
  const EN = 'Requirements\nAt least three years of experience in B2B SaaS customer success.\nExcellent written and spoken English.';
  const DE_SAME = 'Ihr Profil\nMindestens drei Jahre Erfahrung im B2B-SaaS-Kundenerfolg.\nSehr gute Englischkenntnisse in Wort und Schrift.';
  const DE_MORE = 'Ihr Profil\nMindestens drei Jahre Erfahrung im B2B-SaaS-Kundenerfolg.\nSehr gute Deutsch- und Englischkenntnisse in Wort und Schrift.';
  const FR_CEFR = 'Profil\nAu moins trois ans d’expérience.\nAnglais courant et allemand niveau B2 exigés.';
  console.log('EN', signature(EN, 'en'), '| DE same', signature(DE_SAME, 'de'), '| DE more', signature(DE_MORE, 'de'), '| FR', signature(FR_CEFR, 'fr'));
  const fr93 = 'Langues : Français courant ; un bon niveau d’anglais est requis pour échanger avec nos partenaires internationaux.';
  console.log('real WTTJ 93cde265 French requirement line', signature(fr93, 'fr'));
}
