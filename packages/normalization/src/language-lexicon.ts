// The bounded cue lexicons of the restructured language requirement reader
// (reader `language-requirements/5`; K1 option 2, K7). One lexicon shape for
// English and for each locale the approved bounded foreign readers cover
// (fr, de, es, nl, pl, it, pt). The interpreter (language-interpreter.ts) is
// the same for every locale; only these word classes differ. Nothing here is
// employer-, source-, profession- or posting-specific. A word the lexicon does
// not know is never guessed: the interpreter records it as unresolved.
import { allLanguages, languageByCode, languageNamesTable, type RequirementStrength } from "@ai-career/core";
import { lexicons as foreignLexicons, type TermCategory } from "./language-counterpart-cues";

export type SectionType = "REQUIREMENTS" | "PREFERRED" | "DUTIES" | "ROLE" | "COMPANY" | "BENEFITS" | "LEGAL" | "PROCESS" | "UNKNOWN";

export interface LevelPattern {
  pattern: RegExp;
  kind: "NATIVE" | "TERM" | "CEFR" | "ILR" | "ILR_NAMED" | "ACTFL" | "UNMAPPED";
  // English term name (the stored `term`), or the named ILR level.
  value?: string;
}

export interface Mention {
  code: string | null; // null: a requirement naming no recognizable language
  start: number;
  end: number;
  text: string;
}

export interface Locale {
  code: string;
  english: boolean;
  mentions: (text: string) => Mention[];
  notRequired: RegExp;
  required: RegExp;
  preferred: RegExp;
  optional: RegExp;
  hedged: RegExp | null;
  // A strength adverb that marks one member of a list ("and ideally German").
  memberAdverb: RegExp;
  contrast: RegExp;
  strongOr: RegExp;
  or: RegExp;
  strongAnd: RegExp;
  and: RegExp;
  either: RegExp;
  both: RegExp;
  oneOf: RegExp;
  copulaEnd: RegExp; // an elliptical clause ("…, but English is.")
  copula: RegExp;
  bothModality: RegExp;
  written: RegExp;
  spoken: RegExp;
  conditional: RegExp;
  negatedConditional: RegExp;
  levels: LevelPattern[];
  minimum: RegExp;
  // Words that carry no requirement meaning in a member's own wording
  // (articles, copulas, neutral nouns such as "knowledge of"). For bounded
  // foreign locales any other word there is level wording the lexicon does
  // not know: the level is unresolved (fail-closed).
  neutral: RegExp;
  labelledList: RegExp;
  // Nouns a language name modifies as a nationality, market or population
  // ("clients allemands", "deutsche Kunden"): never a language the
  // candidate uses.
  modifiedNouns: RegExp;
  countries: Array<[RegExp, string]>;
  headings: Array<[RegExp, SectionType]>;
  // A statement of the company's own working language (P8 correction 5):
  // the working-language wording, a company subject and no role subject.
  // English uses the interpreter's own rules.
  companyLanguage: { working: RegExp; company: RegExp; role: RegExp } | null;
}

const escape = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/'/g, "['’]").replace(/ /g, "\\s+");
export const wordsPattern = (words: string[], flags = "giu") => new RegExp(`(?<![\\p{L}\\d])(?:${[...words].sort((a, b) => b.length - a.length).map(escape).join("|")})(?![\\p{L}\\d])`, flags);
const never = /(?!)/gu;

export const regionTargets: Array<[RegExp, string]> = [
  [/(?<![\p{L}])DACH(?![\p{L}])/u, "region:dach"],
  [/(?<![\p{L}])(?:Benelux|BENELUX)(?![\p{L}])/u, "region:benelux"],
  [/(?<![\p{L}])(?:LATAM|LatAm|Latin America)(?![\p{L}])/u, "region:latam"],
  [/(?<![\p{L}])EMEA(?![\p{L}])/u, "region:emea"],
  [/(?<![\p{L}])APAC(?![\p{L}])/u, "region:apac"],
  [/(?<![\p{L}])(?:Nordics?|Nordic region)(?![\p{L}])/u, "region:nordics"],
  [/(?<![\p{L}])(?:CEE|Central and Eastern Europe)(?![\p{L}])/u, "region:cee"],
  [/(?<![\p{L}])MENA(?![\p{L}])/u, "region:mena"],
  [/(?<![\p{L}])(?:North America|NAMER|NORAM)(?![\p{L}])/u, "region:north-america"],
  [/(?<![\p{L}])(?:Iberia|Iberian)(?![\p{L}])/u, "region:iberia"],
];

const country = (pattern: string, code: string): [RegExp, string] => [new RegExp(`(?<![\\p{L}])(?:${pattern})(?![\\p{L}])`, "iu"), `country:${code}`];

// ---------------------------------------------------------------------------
// English.
// ---------------------------------------------------------------------------
const englishNames = new Map<string, string>();
for (const language of allLanguages) englishNames.set(language.name.split(" ")[0]!, language.code);
for (const [alias, code] of [["Mandarin", "zh"], ["Cantonese", "zh"], ["Farsi", "fa"], ["Flemish", "nl"], ["Castilian", "es"], ["Brazilian Portuguese", "pt"], ["Norwegian", "nb"], ["Filipino", "tl"], ["Bahasa", "id"]] as const) {
  englishNames.set(alias, code);
}
const englishNameList = [...englishNames.keys()].sort((a, b) => b.length - a.length);
export const englishNameRegex = new RegExp(`(?<![\\p{L}-])(${englishNameList.map((name) => name.replace(/ /g, "\\s+")).join("|")})(?![\\p{L}])`, "gu");
export const englishCodeOfName = (name: string) => englishNames.get(name.replace(/\s+/g, " ")) ?? null;
const englishUnnamed =
  /\b(?:the\s+)?local\s+languages?\b|\bthe\s+languages?\s+(?:spoken\s+)?(?:of|in)\s+(?:your|the)\s+(?:assigned\s+|local\s+)?(?:markets?|regions?|countr(?:y|ies)|territor(?:y|ies)|customers?|clients?)\b|\bthe\s+(?:regional|national|official)\s+languages?\b/giu;

function englishMentions(text: string): Mention[] {
  const found: Mention[] = [];
  for (const match of text.matchAll(englishNameRegex)) {
    const code = englishCodeOfName(match[1]!);
    if (code) found.push({ code, start: match.index ?? 0, end: (match.index ?? 0) + match[1]!.length, text: match[1]! });
  }
  for (const match of text.matchAll(englishUnnamed)) found.push({ code: null, start: match.index ?? 0, end: (match.index ?? 0) + match[0].length, text: match[0] });
  return found.sort((a, b) => a.start - b.start);
}

const englishLevels: LevelPattern[] = [
  { pattern: /\bnative or bilingual proficiency\b/iu, kind: "ILR_NAMED", value: "NATIVE_OR_BILINGUAL" },
  { pattern: /\bfull professional(?: working)? proficiency\b/iu, kind: "ILR_NAMED", value: "FULL_PROFESSIONAL" },
  { pattern: /\bprofessional working proficiency\b/iu, kind: "ILR_NAMED", value: "PROFESSIONAL_WORKING" },
  { pattern: /\blimited working proficiency\b/iu, kind: "ILR_NAMED", value: "LIMITED_WORKING" },
  { pattern: /\belementary proficiency\b/iu, kind: "ILR_NAMED", value: "ELEMENTARY" },
  { pattern: /\bILR\s*(?:level\s*)?[0-5]\+?/iu, kind: "ILR" },
  { pattern: /\b(?:Novice|Intermediate|Advanced)[\s-]+(?:Low|Mid|High)\b|\bACTFL\s+(?:Superior|Distinguished)\b/iu, kind: "ACTFL" },
  { pattern: /(?<![\p{L}\d])(?:Pre-?A1|[ABC][12]\+?)(?![\p{L}\d+])/u, kind: "CEFR" },
  { pattern: /\bnear[\s-]native\b|\bnative[\s-](?:level|like)\b/iu, kind: "TERM", value: "near-native" },
  { pattern: /\bnative(?:\s+speakers?|\s+language)?\b|\bmother[\s-]tongue\b|\bfirst language\b/iu, kind: "NATIVE" },
  { pattern: /\bprofessional(?:ly)?\s+(?:working\s+)?fluen(?:t|cy)\b/iu, kind: "TERM", value: "fluent" },
  { pattern: /\bworking proficiency\b/iu, kind: "TERM", value: "working proficiency" },
  { pattern: /\bworking knowledge\b/iu, kind: "TERM", value: "working knowledge" },
  { pattern: /\bgood command\b/iu, kind: "TERM", value: "good command" },
  { pattern: /\bgood level\b/iu, kind: "TERM", value: "good level" },
  { pattern: /\bbusiness[\s-](?:level|fluent|fluency|proficiency)\b/iu, kind: "TERM", value: "business level" },
  { pattern: /\bconversational\b/iu, kind: "TERM", value: "conversational" },
  { pattern: /\bintermediate\b/iu, kind: "TERM", value: "intermediate" },
  { pattern: /\bproficien(?:t|cy)\b/iu, kind: "TERM", value: "proficient" },
  { pattern: /\badvanced\b/iu, kind: "TERM", value: "advanced" },
  { pattern: /\bexcellent\b|\bexceptional\b|\boutstanding\b/iu, kind: "TERM", value: "excellent" },
  { pattern: /\bbasic\b|\bbeginner\b/iu, kind: "TERM", value: "basic" },
  { pattern: /\belementary\b/iu, kind: "TERM", value: "elementary" },
  { pattern: /\bbilingual\b/iu, kind: "TERM", value: "bilingual" },
  { pattern: /\bprofessional\b/iu, kind: "TERM", value: "professional" },
  { pattern: /\bfluent(?:ly)?\b|\bfluency\b/iu, kind: "TERM", value: "fluent" },
  { pattern: /\bstrong\b|\bsolid\b|\bgood\b|\bdecent\b/iu, kind: "UNMAPPED" },
];

const englishHeadings: Array<[RegExp, SectionType]> = [
  [/\b(?:nice[\s-]to[\s-]haves?|preferred|bonus|desirable|good to have|advantage|would be great|great if|ideally|extra credit|pluses|optional)\b|^plus(?:es)?$/iu, "PREFERRED"],
  [
    /\b(?:requirements?|required|qualifications?|must[\s-]haves?|essential|mandatory|minimum|what you(?:['’]ll| will)? bring|what we(?:['’]re| are) looking for|looking for|about you|who you are|you have|you(?:['’]ll| will)? need|what you need|we expect|expectations|ensure you|make sure you|you must|profile|criteria|competenc\w*|(?:skills|knowledge|experience)\s+(?:and|&)\s+(?:experience|skills|qualifications))\b|^languages?$/iu,
    "REQUIREMENTS",
  ],
  [/\b(?:responsibilit\w*|what you(?:['’]ll| will) do|your (?:role|day|mission|impact)|day[\s-]to[\s-]day|in this role|key tasks|duties|what you(?:['’]ll| will) be doing)\b/iu, "DUTIES"],
  [/\b(?:benefits?|perks|what we offer|we offer|why (?:join|us|you(?:['’]ll| will) love)|compensation|salary|pay\b|what(?:['’]s| is) in it for you|rewards)\b/iu, "BENEFITS"],
  [/\b(?:equal (?:employment )?opportunit\w*|eeo|diversity|inclusion|privacy|accommodation|data protection)\b/iu, "LEGAL"],
  [/\b(?:hiring process|interview\w*|how to apply|application process|recruitment process|next steps|apply)\b/iu, "PROCESS"],
  [/\b(?:about us|about the (?:company|team)|who we are|what we do|our (?:company|story|mission|team|culture|values)|the team|culture|values)\b/iu, "COMPANY"],
  [/\b(?:about the (?:role|job|position|opportunity)|the role|the opportunity|the job|overview|summary|job description|position)\b/iu, "ROLE"],
  [/^(?:additional|other|further|more|general|important)\s+(?:information|info|details|notes?)$|^good to know$|^miscellaneous$|^notes?$|^location$|^logistics$/iu, "UNKNOWN"],
];

const englishCountries: Array<[RegExp, string]> = [
  country("Switzerland|Swiss", "ch"),
  country("Germany|German", "de"),
  country("Austria|Austrian", "at"),
  country("France|French", "fr"),
  country("Spain|Spanish", "es"),
  country("Italy|Italian", "it"),
  country("the Netherlands|Netherlands|Dutch", "nl"),
  country("Belgium|Belgian", "be"),
  country("Poland|Polish", "pl"),
  country("Portugal|Portuguese", "pt"),
  country("the United Kingdom|United Kingdom|UK|British", "gb"),
  country("the United States|United States|US|USA|American", "us"),
  country("Canada|Canadian", "ca"),
  country("Brazil|Brazilian", "br"),
  country("Mexico|Mexican", "mx"),
  country("Japan|Japanese", "jp"),
];

export const english: Locale = {
  code: "en",
  english: true,
  mentions: englishMentions,
  notRequired: /\b(?:not\s+(?:required|necessary|needed|mandatory|essential|a\s+requirement|a\s+must|expected)|no\s+need|(?:do|does|did|will)\s+not\s+need|don['’]t\s+need|doesn['’]t\s+need|won['’]t\s+need|isn['’]t\s+(?:required|necessary|needed)|aren['’]t\s+(?:required|necessary|needed))\b/giu,
  required: /\b(?:must|required|requires?|requirement|essential|mandatory|need(?:s|ed)?|necessary|non[\s-]negotiable|looking\s+for|seeking|prerequisite)\b|\ba\s+must\b/giu,
  preferred: /\b(?:preferred|preferably|prefer|desirable|an?\s+advantage|advantageous|a\s+plus|a\s+bonus|bonus|nice[\s-]to[\s-]have|ideally|an?\s+asset|beneficial|welcome[d]?|helpful|useful|appreciated|valued|valuable|would\s+be\s+(?:great|nice|good)|great\s+to\s+have|good\s+to\s+have)\b/giu,
  optional: /\boptional(?:ly)?\b/giu,
  hedged: /\b(?:may|might|could)\s+be\s+(?:required|needed|necessary|expected)\b/iu,
  memberAdverb: /\b(?:ideally|preferably|optionally)(?:\s+(?:also|even))?\s*$/iu,
  contrast: /;|,?\s+\b(?:but|while|whereas|although|though)\b/giu,
  strongOr: /,?\s*\bor\s+alternatively\b|,?\s*\balternatively\b/giu,
  or: /\band\/or\b|\bor\b|\bnor\b/giu,
  strongAnd: /\bas\s+well\s+as\b|\btogether\s+with\b|\balong\s+with\b|\balongside\b|\bin\s+addition\s+to\b|\band\s+also\b|\bplus\b/giu,
  and: /\band\b|&/giu,
  either: /\beither\b/iu,
  both: /\bboth\b/iu,
  oneOf: /\b(?:at\s+least\s+one\s+of|one\s+of|any\s+of)\b/iu,
  copulaEnd: /\b(?:is|are)(\s+not)?\s*[.!]?\s*$/iu,
  copula: /\b(?:is|are|be|will|would|must|should)\b/iu,
  bothModality:
    /\b(?:written\s*(?:and|&)\s*(?:spoken|verbal|oral)|(?:spoken|verbal|oral)\s*(?:and|&)\s*written|speaking\s*(?:and|&)\s*writing|writing\s*(?:and|&)\s*speaking|speak\s+and\s+write|write\s+and\s+speak|orally\s+and\s+in\s+writing)\b/iu,
  written: /\b(?:written|writing)\b/iu,
  // "speaking" as a verb ("speaking with customers") is bare "speak" (L4):
  // no modality.
  spoken: /(?<![\p{L}-])(?:spoken|verbal|oral|speaking(?!\s+(?:with|to)\b))\b/iu,
  conditional: /\b(?:if|when|whenever|where|should\s+you|in\s+case|provided\s+that|depending\s+on|unless)\b/iu,
  negatedConditional: /\bunless\b/iu,
  levels: englishLevels,
  minimum: /\b(?:or\s+above|or\s+higher|or\s+better|at\s+least|(?:at\s+a\s+)?minimum(?:\s+of)?|min\.)\b/iu,
  neutral: never,
  labelledList: /^languages?\s*:/iu,
  modifiedNouns: /(?!)/u,
  countries: englishCountries,
  headings: englishHeadings,
  companyLanguage: null,
};

// ---------------------------------------------------------------------------
// Bounded foreign locales (fr, de, es, nl, pl, it, pt): the approved LE-01
// cue lexicons, with inflected forms, in the same shape.
// ---------------------------------------------------------------------------
const foreignExtra: Record<string, { required?: string[]; preferred?: string[]; notRequired?: string[]; strongAnd?: string[]; either?: string[]; both?: string[]; copula: string[]; neutral: string[]; conditional?: string[]; negatedConditional?: string[]; unnamed: RegExp; labelled: string[]; countries: Array<[string, string]>; contrast: string[]; written?: string[]; spoken?: string[]; bothModality?: string[]; duties: RegExp; sections: { company: string[]; benefits: string[]; legal: string[] }; companyLanguage: { working: RegExp; company: RegExp; role: RegExp } }> = {
  fr: {
    copula: ["est", "sont", "sera", "seront", "serait", "seraient", "être"],
    neutral: ["comme", "le", "la", "les", "l", "un", "une", "de", "du", "des", "d", "en", "langue", "langues", "maîtrise", "connaissance", "connaissances", "pratique", "compétences", "linguistiques", "niveau", "minimum", "au", "moins", "et", "ou", "également", "aussi", "requis", "est", "sont", "à", "l'oral", "l'écrit", "comme"],
    unnamed: /\b(?:la\s+)?langue\s+(?:locale|du\s+pays|de\s+la\s+région|régionale)\b/giu,
    labelled: ["langues", "langue"],
    countries: [["France", "fr"], ["Allemagne", "de"], ["Suisse", "ch"], ["Espagne", "es"], ["Italie", "it"], ["Belgique", "be"], ["Autriche", "at"], ["Pays-Bas", "nl"], ["Pologne", "pl"], ["Portugal", "pt"]],
    contrast: ["mais", "tandis que", "alors que"],
    strongAnd: ["ainsi que", "en plus de"],
    either: ["soit"],
    duties: /^(?:responsabilit|missions?|vos missions|ce que vous ferez)/iu,
    sections: {
      company: ["à propos de nous", "à propos de l'entreprise", "à propos de la société", "à propos", "qui sommes-nous", "qui sommes nous", "notre entreprise", "notre société", "l'entreprise", "la société", "notre histoire", "notre culture", "nos valeurs"],
      benefits: ["avantages", "nos avantages", "ce que nous offrons", "ce que nous proposons", "pourquoi nous rejoindre"],
      legal: ["égalité des chances", "diversité", "protection des données"],
    },
    companyLanguage: {
      working: /\blangues?\s+(?:de\s+travail|officielle|de\s+l['’]entreprise|de\s+communication\s+interne)\b|\b(?:entreprise|société|équipe)\s+(?:franco|germano|anglo|hispano|italo|lusophone)\w*/iu,
      company: /\b(?:notre|nos|la|l['’])\s*(?:entreprise|société|groupe|équipe|organisation|siège)\b|\bnous\b|\bchez\s+\p{Lu}/iu,
      role: /\b(?:poste|rôle|fonction|mission|vous\s+(?:travaillerez|devrez|communiquerez))\b/iu,
    },
  },
  de: {
    required: ["erforderlich", "erforderliche", "erforderlicher", "erforderliches"],
    notRequired: ["nicht erforderlich", "keine voraussetzung", "nicht zwingend erforderlich"],
    copula: ["ist", "sind", "wird", "werden", "wäre", "wären", "sein"],
    neutral: ["als", "auf", "der", "die", "das", "den", "dem", "des", "ein", "eine", "einer", "kenntnisse", "sprachkenntnisse", "sprache", "auf", "niveau", "als", "in", "mindestens", "und", "oder", "auch", "ist", "sind"],
    unnamed: /\b(?:Kenntnisse\s+der\s+)?Landessprache\b|\blokale[nr]?\s+Sprache\b|\bSprache\s+des\s+(?:Landes|Marktes)\b/giu,
    labelled: ["sprachen", "sprache"],
    countries: [["Frankreich", "fr"], ["Deutschland", "de"], ["Schweiz", "ch"], ["Österreich", "at"], ["Spanien", "es"], ["Italien", "it"], ["Belgien", "be"], ["Niederlande\\w*", "nl"], ["Polen", "pl"], ["Portugal", "pt"]],
    contrast: ["aber", "jedoch", "während"],
    either: ["entweder"],
    both: ["sowohl"],
    written: ["schriftlich", "schriftliche", "schriftlicher", "schriftliches", "schriftlichen", "in schrift"],
    spoken: ["mündlich", "mündliche", "mündlicher", "mündliches", "mündlichen", "gesprochen", "gesprochenes", "in wort"],
    bothModality: ["in wort und schrift", "schriftlich und mündlich", "mündlich und schriftlich"],
    duties: /^(?:ihre aufgaben|deine aufgaben|aufgaben|verantwortung)/iu,
    sections: {
      company: ["über uns", "wer wir sind", "unser unternehmen", "das unternehmen", "unternehmen", "unsere kultur", "unsere werte"],
      benefits: ["was wir bieten", "wir bieten", "unser angebot", "benefits", "vorteile"],
      legal: ["chancengleichheit", "datenschutz", "vielfalt"],
    },
    companyLanguage: {
      working: /\b(?:Arbeits|Unternehmens|Firmen|Konzern|Geschäfts)sprache\b/iu,
      company: /\b(?:Unternehmens|Firmen|Konzern)sprache\b|\b(?:unser(?:e[mnrs]?)?|bei\s+uns|im\s+Unternehmen|des\s+Unternehmens|in\s+unserem|wir)\b/iu,
      role: /\b(?:Position|Stelle|Rolle|Sie\s+arbeiten|du\s+arbeitest)\b/iu,
    },
  },
  es: {
    required: ["obligatorios", "obligatorias", "requeridas", "imprescindible", "imprescindibles", "necesarios", "necesarias", "requisito", "requisitos", "se requiere", "requiere", "requerimos", "se necesita", "necesitamos"],
    preferred: ["deseables", "valorables"],
    notRequired: ["no requerido", "no requerida", "no requeridos", "no requeridas", "no obligatorio", "no obligatoria"],
    copula: ["es", "son", "será", "serán", "sería", "serían", "ser", "se"],
    neutral: ["como", "en", "el", "la", "los", "las", "lo", "un", "una", "de", "del", "al", "idioma", "idiomas", "lengua", "dominio", "conocimiento", "conocimientos", "nivel", "mínimo", "como", "y", "o", "también", "es", "son"],
    unnamed: /\b(?:el\s+)?(?:idioma|lengua)\s+(?:local|del\s+país|de\s+la\s+región)\b/giu,
    labelled: ["idiomas", "idioma"],
    countries: [["Francia", "fr"], ["Alemania", "de"], ["Suiza", "ch"], ["Austria", "at"], ["España", "es"], ["Italia", "it"], ["Bélgica", "be"], ["Países Bajos", "nl"], ["Polonia", "pl"], ["Portugal", "pt"]],
    contrast: ["pero", "mientras que", "aunque"],
    conditional: ["si", "cuando", "según", "en caso de", "dependiendo de", "en función de"],
    negatedConditional: ["salvo que", "a menos que"],
    either: [],
    duties: /^(?:responsabilidades|funciones|tus tareas)/iu,
    sections: {
      company: ["sobre nosotros", "quiénes somos", "acerca de nosotros", "nuestra empresa", "la empresa", "sobre la empresa", "nuestra cultura", "nuestros valores"],
      benefits: ["beneficios", "qué ofrecemos", "te ofrecemos", "ofrecemos"],
      legal: ["igualdad de oportunidades", "protección de datos", "diversidad"],
    },
    companyLanguage: {
      working: /\b(?:idioma|lengua)s?\s+(?:de\s+trabajo|oficial(?:es)?|corporativ[oa]s?)\b/iu,
      company: /\b(?:nuestra|la)\s+(?:empresa|compañía|organización|sociedad)\b|\bnosotros\b|\b(?:nuestro|el)\s+equipo\b/iu,
      role: /\b(?:puesto|rol|cargo|posición|trabajarás|trabajará)\b/iu,
    },
  },
  pt: {
    required: ["obrigatórios", "obrigatórias", "exigidos", "exigidas", "necessários", "necessárias", "exige-se", "é exigido", "é necessário"],
    preferred: ["desejáveis", "diferenciais"],
    notRequired: ["não obrigatório", "não obrigatória", "não é obrigatório", "não exigido", "não exigida", "não necessário"],
    copula: ["é", "são", "será", "serão", "seria", "seriam", "ser"],
    neutral: ["como", "em", "o", "a", "os", "as", "um", "uma", "de", "do", "da", "dos", "das", "em", "no", "na", "idioma", "idiomas", "língua", "domínio", "conhecimento", "conhecimentos", "nível", "mínimo", "e", "ou", "também", "é", "são"],
    unnamed: /\b(?:o\s+)?(?:idioma|língua)\s+(?:local|do\s+país|da\s+região)\b/giu,
    labelled: ["idiomas", "línguas"],
    countries: [["França", "fr"], ["Alemanha", "de"], ["Suíça", "ch"], ["Áustria", "at"], ["Espanha", "es"], ["Itália", "it"], ["Bélgica", "be"], ["Holanda", "nl"], ["Países Baixos", "nl"], ["Polônia", "pl"], ["Polónia", "pl"], ["Portugal", "pt"], ["Brasil", "br"]],
    contrast: ["mas", "enquanto", "embora"],
    conditional: ["se", "quando", "caso", "conforme", "dependendo de", "de acordo com"],
    negatedConditional: ["a menos que", "salvo se"],
    duties: /^(?:responsabilidades|atribuições)/iu,
    sections: {
      company: ["sobre nós", "quem somos", "nossa empresa", "a empresa", "sobre a empresa", "nossa cultura", "nossos valores"],
      benefits: ["benefícios", "o que oferecemos", "oferecemos"],
      legal: ["igualdade de oportunidades", "proteção de dados", "diversidade"],
    },
    companyLanguage: {
      working: /\b(?:idioma|língua)s?\s+(?:de\s+trabalho|oficia(?:l|is)|corporativ[oa]s?)\b/iu,
      company: /\b(?:nossa|a)\s+(?:empresa|companhia|organização)\b|\bnós\b|\b(?:nossa|a)\s+equipe\b/iu,
      role: /\b(?:vaga|cargo|função|posição|você\s+trabalhará)\b/iu,
    },
  },
  nl: {
    copula: ["is", "zijn", "wordt", "worden"],
    neutral: ["als", "op", "de", "het", "een", "van", "in", "taal", "talen", "kennis", "beheersing", "niveau", "minimaal", "en", "of", "ook", "is", "zijn"],
    unnamed: /\b(?:de\s+)?(?:lokale\s+taal|landstaal|taal\s+van\s+het\s+land)\b/giu,
    labelled: ["talen", "taal"],
    // "als" is both "if" and "as" ("als moedertaal"): only "als je/u" is a
    // condition.
    conditional: ["indien", "wanneer", "afhankelijk van", "als je", "als u", "mits"],
    countries: [["Frankrijk", "fr"], ["Duitsland", "de"], ["Zwitserland", "ch"], ["Oostenrijk", "at"], ["Spanje", "es"], ["Italië", "it"], ["België", "be"], ["Nederland", "nl"], ["Polen", "pl"], ["Portugal", "pt"]],
    contrast: ["maar", "terwijl"],
    duties: /^(?:jouw rol|taken|verantwoordelijkheden)/iu,
    sections: {
      company: ["over ons", "wie zijn wij", "wie we zijn", "ons bedrijf", "het bedrijf", "over het bedrijf", "onze cultuur"],
      benefits: ["wat wij bieden", "wat bieden wij", "wat we bieden", "arbeidsvoorwaarden", "voordelen"],
      legal: ["gelijke kansen", "diversiteit"],
    },
    companyLanguage: {
      working: /\b(?:voer|werk|bedrijfs)taal\b/iu,
      company: /\b(?:ons|het)\s+(?:bedrijf|team|organisatie)\b|\b(?:binnen|bij)\s+ons\b|\bonze\b|\bwij\b|\bbedrijfstaal\b/iu,
      role: /\b(?:functie|rol|je\s+werkt|u\s+werkt)\b/iu,
    },
  },
  pl: {
    copula: ["jest", "są", "będzie"],
    neutral: ["jako", "w", "język", "języka", "językiem", "języki", "znajomość", "znajomości", "na", "poziomie", "poziom", "w", "i", "oraz", "lub", "co", "najmniej", "jest", "są"],
    unnamed: /\bjęzyk\w*\s+lokaln\w+\b/giu,
    labelled: ["języki"],
    countries: [["Francj\\w+", "fr"], ["Niemc\\w+", "de"], ["Szwajcari\\w+", "ch"], ["Austri\\w+", "at"], ["Hiszpani\\w+", "es"], ["Włoch\\w*", "it"], ["Polsk\\w+", "pl"]],
    contrast: ["ale", "lecz", "natomiast"],
    duties: /^(?:obowiązki|zakres obowiązków|twoje zadania)/iu,
    sections: {
      company: ["o nas", "o firmie", "kim jesteśmy", "nasza firma"],
      benefits: ["oferujemy", "co oferujemy", "benefity"],
      legal: ["równe szanse", "ochrona danych", "różnorodność"],
    },
    companyLanguage: {
      working: /\bjęzyk\w*\s+(?:roboczy\w*|firmow\w*|korporacyjn\w*|służbow\w*)\b/iu,
      company: /\b(?:nasz\w*|w\s+firmie|w\s+naszej|firm\w*|spółk\w*)\b/iu,
      role: /\b(?:stanowisk\w*|rol[ia]\b|będziesz\s+pracować)\b/iu,
    },
  },
  it: {
    required: ["obbligatori", "obbligatorie", "richieste", "indispensabili", "necessari", "necessarie"],
    // "quando" (when) restricts applicability like the other locales' "when"
    // (P8 correction 3).
    conditional: ["se", "qualora", "quando", "a seconda", "in base a"],
    copula: ["è", "sono", "sarà", "sarebbe", "essere"],
    neutral: ["come", "in", "il", "lo", "la", "i", "gli", "le", "l", "un", "una", "di", "del", "della", "lingua", "lingue", "conoscenza", "padronanza", "livello", "minimo", "e", "o", "anche", "è", "sono"],
    unnamed: /\b(?:la\s+)?lingua\s+(?:locale|del\s+paese)\b/giu,
    labelled: ["lingue"],
    countries: [["Francia", "fr"], ["Germania", "de"], ["Svizzera", "ch"], ["Austria", "at"], ["Spagna", "es"], ["Italia", "it"], ["Belgio", "be"], ["Paesi Bassi", "nl"], ["Polonia", "pl"], ["Portogallo", "pt"]],
    contrast: ["ma", "mentre"],
    duties: /^(?:responsabilità|mansioni)/iu,
    sections: {
      company: ["chi siamo", "l'azienda", "la nostra azienda", "sull'azienda", "su di noi", "la nostra cultura"],
      benefits: ["cosa offriamo", "offriamo", "benefit", "vantaggi"],
      legal: ["pari opportunità", "protezione dei dati", "diversità"],
    },
    companyLanguage: {
      working: /\blingu[ae]\s+(?:di\s+lavoro|ufficial[ei]|aziendal[ei])\b/iu,
      company: /\b(?:nostra|l['’])\s*(?:azienda|società|organizzazione)\b|\bnoi\b|\b(?:nostro|il)\s+team\b/iu,
      role: /\b(?:ruolo|posizione|lavorerai|mansione)\b/iu,
    },
  },
};

const modifiedNouns: Record<string, RegExp> = {
  fr: /^(?:clients?|clientèles?|marchés?|comptes?|entreprises?|sociétés?|équipes?|filiales?|partenaires?|utilisateurs?|bureaux?|sièges?|régions?|territoires?|collègues|droit|lois?)$/iu,
  de: /^(?:kunden|kundinnen|markt|märkte|märkten|unternehmen|firmen|teams?|tochtergesellschaft\w*|partner\w*|nutzer\w*|büros?|standort\w*|regionen?|kollegen|recht|gesetz\w*)$/iu,
  es: /^(?:clientes?|mercados?|cuentas?|empresas?|equipos?|filiales?|socios?|usuarios?|oficinas?|regiones?|compañeros?|derecho|leyes?)$/iu,
  pt: /^(?:clientes?|mercados?|contas?|empresas?|equipes?|equipas?|filiais?|parceiros?|usuários?|utilizadores?|escritórios?|regiões?|colegas|direito|leis?)$/iu,
  nl: /^(?:klanten|markt\w*|bedrijven|teams?|partners?|gebruikers|kantoren|collega\w*|recht|wet\w*)$/iu,
  pl: /^(?:klien\w*|rynk\w*|rynek|firm\w*|zespo\w*|partner\w*|użytkownik\w*|biur\w*|prawo|prawa)$/iu,
  it: /^(?:clienti|cliente|mercat[oi]|aziende?|team|squadr[ae]|partner|utenti|uffici|colleghi|diritto|leggi?)$/iu,
};

const termValue: Record<TermCategory, string> = {
  fluent: "fluent",
  professional: "professional",
  business: "business level",
  good: "good level",
  basic: "basic",
  advanced: "advanced",
  excellent: "excellent",
  bilingual: "bilingual",
};

function stemsFor(locale: string): Array<[string, string]> {
  const stems: Array<[string, string]> = [];
  for (const [code, name] of Object.entries(languageNamesTable[locale] ?? {})) {
    const stem = name.toLowerCase().split(/[\s-]/)[0]!.replace(/[()]/g, "");
    if (stem.length >= 4 && languageByCode.has(code)) stems.push([stem, code]);
  }
  return stems.sort((a, b) => b[0].length - a[0].length);
}

function foreignLocale(code: string): Locale {
  const base = foreignLexicons[code]!;
  const extra = foreignExtra[code]!;
  const stems = stemsFor(code);
  const countries = extra.countries.map(([pattern, target]) => country(pattern, target));
  const mentions = (text: string): Mention[] => {
    const found: Mention[] = [];
    for (const match of text.matchAll(/\p{L}+/gu)) {
      const word = match[0].toLowerCase();
      if (countries.some(([pattern]) => pattern.test(match[0]))) continue;
      const stem = stems.find(([candidate]) => word.startsWith(candidate));
      if (stem) found.push({ code: stem[1], start: match.index ?? 0, end: (match.index ?? 0) + match[0].length, text: match[0] });
    }
    for (const match of text.matchAll(extra.unnamed)) found.push({ code: null, start: match.index ?? 0, end: (match.index ?? 0) + match[0].length, text: match[0] });
    return found.sort((a, b) => a.start - b.start);
  };
  const levels: LevelPattern[] = [
    { pattern: /(?<![\p{L}\d])(?:Pre-?A1|[ABC][12]\+?)(?![\p{L}\d+])/iu, kind: "CEFR" },
    { pattern: wordsPattern(base.native, "iu"), kind: "NATIVE" },
    ...(Object.entries(base.terms) as Array<[TermCategory, string[]]>)
      .flatMap(([category, words]) => words.map((word) => [category, word] as const))
      .sort((a, b) => b[1].length - a[1].length)
      .map(([category, word]): LevelPattern => ({ pattern: wordsPattern([word], "iu"), kind: "TERM", value: termValue[category] })),
  ];
  return {
    code,
    english: false,
    mentions,
    notRequired: wordsPattern([...base.notRequired, ...(extra.notRequired ?? [])]),
    required: wordsPattern([...base.required, ...(extra.required ?? [])]),
    preferred: wordsPattern([...base.preferred, ...(extra.preferred ?? [])]),
    optional: wordsPattern(base.optional),
    hedged: null,
    memberAdverb: new RegExp(`(?:${wordsPattern(base.preferred, "iu").source})\\s*$`, "iu"),
    contrast: new RegExp(`;|,?\\s*${wordsPattern(extra.contrast, "giu").source}`, "giu"),
    strongOr: never,
    or: wordsPattern(base.or),
    strongAnd: extra.strongAnd?.length ? wordsPattern(extra.strongAnd) : never,
    and: wordsPattern(base.and.filter((word) => !(extra.strongAnd ?? []).includes(word))),
    either: extra.either?.length ? wordsPattern(extra.either, "iu") : /(?!)/u,
    both: extra.both?.length ? wordsPattern(extra.both, "iu") : /(?!)/u,
    oneOf: /(?!)/u,
    copulaEnd: new RegExp(`${wordsPattern(extra.copula, "iu").source}\\s*[.!]?\\s*$`, "iu"),
    copula: wordsPattern(extra.copula, "iu"),
    bothModality: extra.bothModality?.length ? wordsPattern(extra.bothModality, "iu") : /(?!)/u,
    written: wordsPattern([...base.written, ...(extra.written ?? [])], "iu"),
    spoken: wordsPattern([...base.spoken, ...(extra.spoken ?? [])], "iu"),
    conditional: wordsPattern(extra.conditional ?? base.conditional, "iu"),
    negatedConditional: extra.negatedConditional?.length ? wordsPattern(extra.negatedConditional, "iu") : /(?!)/u,
    levels,
    minimum: /(?<![\p{L}])(?:minimum|mindestens|mínimo|minimaal|co najmniej|au moins)(?![\p{L}])/iu,
    neutral: wordsPattern(extra.neutral, "iu"),
    labelledList: new RegExp(`^(?:${extra.labelled.join("|")})\\s*:`, "iu"),
    modifiedNouns: modifiedNouns[code] ?? /(?!)/u,
    countries,
    headings: [
      [wordsPattern(base.preferredHeading, "iu"), "PREFERRED"],
      [wordsPattern(base.requiredHeading, "iu"), "REQUIREMENTS"],
      [extra.duties, "DUTIES"],
      // Company, benefits and legal sections (P8 correction 5): a contextual
      // default only, never an exclusion of an explicit requirement.
      [wordsPattern(extra.sections.company, "iu"), "COMPANY"],
      [wordsPattern(extra.sections.benefits, "iu"), "BENEFITS"],
      [wordsPattern(extra.sections.legal, "iu"), "LEGAL"],
    ],
    companyLanguage: extra.companyLanguage,
  };
}

const foreignLocales = new Map(Object.keys(foreignExtra).map((code) => [code, foreignLocale(code)]));
export const boundedForeignLocales = [...foreignLocales.keys()];

// A locale the bounded lexicons do not cover: language names only, every
// cue unknown. Each named language is an unresolved requirement.
function unknownLocale(code: string): Locale {
  const stems = stemsFor(code in languageNamesTable ? code : "en");
  const mentions = (text: string): Mention[] => {
    const found: Mention[] = [];
    for (const match of text.matchAll(/\p{L}+/gu)) {
      const stem = stems.find(([candidate]) => match[0].toLowerCase().startsWith(candidate));
      if (stem) found.push({ code: stem[1], start: match.index ?? 0, end: (match.index ?? 0) + match[0].length, text: match[0] });
    }
    return found;
  };
  return { ...foreignLocale("fr"), code, mentions, notRequired: never, required: never, preferred: never, optional: never, memberAdverb: /(?!)/u, levels: [], headings: [], countries: [], neutral: never, labelledList: /(?!)/u, companyLanguage: null };
}

export function localeFor(code: string): Locale & { bounded: boolean } {
  if (code === "en") return { ...english, bounded: true };
  const known = foreignLocales.get(code);
  return known ? { ...known, bounded: true } : { ...unknownLocale(code), bounded: false };
}

export const strengthOrder: RequirementStrength[] = ["NOT_REQUIRED", "REQUIRED", "PREFERRED", "OPTIONAL"];
