// Counterpart statement cues (LE-01 correction, December 9, 2026; the
// amendment Alex authorized to Language Eligibility Plan rev 2.1 §3.3,
// §6.2(b) and correction C).
//
// Non-English content is still never interpreted into requirement
// expressions. For each sentence of a non-English portion that names a
// language, this records a bounded statement signature: the languages and
// CEFR levels it names, and whichever of a small fixed set of cues it
// carries: strength (required / preferred / optional / not required), the
// connector between two or more named languages (and / or), modality
// (written / spoken) and a conditional cue. Section headings give a default
// strength, as they do for English. A cue the lexicon does not know is
// recorded as absent (null), never guessed; eligibility then treats the
// statement as uninterpreted (§6.2 as amended). The lexicon covers the
// languages the detector's role lexicons already cover.
//
// Reader `/4` (generalized LE-01 correction, December 9, 2026): cues are
// bound to the language they apply to. Each named language belongs to a
// list group (languages joined only by connectors and level or modality
// words) inside its own clause. Strength, negation and conditions apply
// within that clause only. A level or modality binds to its own language,
// or to the whole group when stated before the list (or after it, for a
// level word or a modality phrase). Levels are recorded as a CEFR level, a
// native category, a recognized employer term (mapped to the English term
// category), or unrecognized level wording.
import type { CounterpartAssociation, CounterpartStatement } from "@ai-career/core";
import type { LanguageSegment } from "./language-detection";

type Strength = NonNullable<CounterpartStatement["strength"]>;
export interface Lexicon {
  notRequired: string[];
  required: string[];
  preferred: string[];
  optional: string[];
  and: string[];
  or: string[];
  written: string[];
  spoken: string[];
  conditional: string[];
  requiredHeading: string[];
  preferredHeading: string[];
  // Level wording: a native category, employer terms by English term
  // category, and words that announce a level the lexicon may not know.
  native: string[];
  terms: Partial<Record<TermCategory, string[]>>;
  levelWords: string[];
}
export type TermCategory = "fluent" | "professional" | "business" | "good" | "basic" | "advanced" | "excellent" | "bilingual";

export const lexicons: Record<string, Lexicon> = {
  fr: {
    notRequired: ["pas obligatoire", "pas nécessaire", "pas requis", "pas requise", "non requis", "non requise", "n'est pas exigé", "n'est pas exigée", "pas exigé", "pas exigée", "non obligatoire", "facultatif", "facultative"],
    required: ["obligatoire", "obligatoires", "exigé", "exigée", "exigés", "exigées", "requis", "requise", "requises", "indispensable", "indispensables", "impératif", "impérative", "nécessaire", "nécessaires", "doit", "devez", "devrez", "devra", "requiert", "maîtrise impérative"],
    preferred: ["souhaité", "souhaitée", "souhaités", "souhaitées", "apprécié", "appréciée", "appréciés", "appréciées", "un plus", "un atout", "atout", "idéalement", "de préférence", "préférable", "bienvenu", "bienvenue"],
    optional: ["optionnel", "optionnelle"],
    and: ["et", "ainsi que"],
    or: ["ou", "soit"],
    written: ["écrit", "écrite", "écrits", "écrites", "à l'écrit", "rédactionnel", "rédactionnelle"],
    spoken: ["oral", "orale", "oraux", "parlé", "parlée", "à l'oral"],
    conditional: ["si", "lorsque", "quand", "selon", "en cas de", "le cas échéant", "en fonction de"],
    requiredHeading: ["profil", "compétences", "qualifications", "exigences", "prérequis", "requis", "ce que nous recherchons"],
    preferredHeading: ["atouts", "un plus", "souhaité", "apprécié", "bonus"],
    native: ["langue maternelle", "natif", "native", "niveau natif", "niveau langue maternelle"],
    terms: {
      fluent: ["courant", "courante", "couramment", "fluide", "parfaitement"],
      professional: ["professionnel", "professionnelle", "niveau professionnel"],
      business: ["niveau business", "anglais des affaires"],
      good: ["bon niveau", "bonne maîtrise", "bonne connaissance", "bonnes connaissances", "bon"],
      basic: ["notions", "bases", "débutant", "niveau débutant", "élémentaire"],
      advanced: ["avancé", "avancée", "confirmé", "confirmée"],
      excellent: ["excellent", "excellente", "parfaite maîtrise", "très bon niveau", "très bonne maîtrise"],
      bilingual: ["bilingue", "bilingues"],
    },
    levelWords: ["niveau", "maîtrise", "connaissance", "connaissances", "compétences linguistiques"],
  },
  de: {
    notRequired: ["nicht erforderlich", "nicht notwendig", "nicht zwingend", "nicht vorausgesetzt", "keine voraussetzung", "nicht nötig"],
    required: ["erforderlich", "vorausgesetzt", "voraussetzung", "zwingend", "notwendig", "unabdingbar", "unerlässlich", "muss", "müssen", "pflicht", "setzen voraus", "benötigt"],
    preferred: ["wünschenswert", "von vorteil", "ein plus", "pluspunkt", "bevorzugt", "idealerweise", "gerne gesehen", "wäre schön"],
    optional: ["optional"],
    and: ["und", "sowie", "als auch"],
    or: ["oder", "entweder"],
    written: ["schriftlich", "in wort und schrift"],
    spoken: ["mündlich", "gesprochen"],
    conditional: ["wenn", "falls", "sofern", "je nach", "bei bedarf", "abhängig von"],
    requiredHeading: ["anforderungen", "voraussetzungen", "profil", "qualifikation", "qualifikationen", "was du mitbringst", "was sie mitbringen", "dein profil", "ihr profil"],
    preferredHeading: ["wünschenswert", "von vorteil", "pluspunkte", "nice to have"],
    native: ["muttersprache", "muttersprachlich", "muttersprachliche", "muttersprachlicher", "muttersprachliches", "muttersprachler", "muttersprachlerin", "muttersprachniveau"],
    terms: {
      fluent: ["fließend", "fliessend", "fließende", "fließendes"],
      business: ["verhandlungssicher", "verhandlungssichere", "verhandlungssicheres", "business"],
      professional: ["professionell", "professionelle"],
      good: ["gute", "gut", "gutes", "guten"],
      basic: ["grundkenntnisse", "grundlegende", "basiskenntnisse"],
      advanced: ["fortgeschritten", "fortgeschrittene", "fortgeschrittenes"],
      excellent: ["sehr gute", "sehr gutes", "ausgezeichnete", "exzellente", "hervorragende"],
      bilingual: ["zweisprachig", "zweisprachige"],
    },
    levelWords: ["niveau", "kenntnisse", "sprachkenntnisse", "beherrschung"],
  },
  es: {
    notRequired: ["no es necesario", "no es obligatorio", "no se requiere", "no requerido", "no requerida", "no imprescindible"],
    required: ["obligatorio", "obligatoria", "imprescindible", "imprescindibles", "requisito", "requerido", "requerida", "requeridos", "indispensable", "necesario", "necesaria", "debe", "debes", "deberá"],
    preferred: ["deseable", "valorable", "se valorará", "se valora", "un plus", "preferible", "preferiblemente", "idealmente"],
    optional: ["opcional"],
    and: ["y", "e"],
    or: ["o", "u"],
    written: ["escrito", "escrita"],
    spoken: ["oral", "hablado", "hablada"],
    conditional: ["si", "cuando", "según", "en caso de", "dependiendo de"],
    requiredHeading: ["requisitos", "perfil", "requerimientos", "qué buscamos"],
    preferredHeading: ["deseable", "valorable", "se valorará"],
    native: ["nativo", "nativa", "lengua materna"],
    terms: {
      fluent: ["fluido", "fluida", "con fluidez", "fluidez"],
      professional: ["profesional"],
      business: ["nivel negocios"],
      good: ["buen nivel", "buenos conocimientos", "buen dominio"],
      basic: ["básico", "básica", "conocimientos básicos"],
      advanced: ["avanzado", "avanzada"],
      excellent: ["excelente", "excelentes"],
      bilingual: ["bilingüe", "bilingües"],
    },
    levelWords: ["nivel", "dominio", "conocimiento", "conocimientos"],
  },
  nl: {
    notRequired: ["niet vereist", "niet nodig", "niet verplicht", "geen vereiste"],
    required: ["vereist", "verplicht", "noodzakelijk", "vereiste", "moet", "moeten", "is een must"],
    preferred: ["pré", "gewenst", "pluspunt", "een pluspunt", "wenselijk", "bij voorkeur", "idealiter"],
    optional: ["optioneel"],
    and: ["en", "als ook"],
    or: ["of"],
    written: ["schriftelijk"],
    spoken: ["mondeling", "gesproken"],
    conditional: ["als", "indien", "wanneer", "afhankelijk van"],
    requiredHeading: ["functie-eisen", "eisen", "profiel", "wat vragen wij", "wat breng je mee"],
    preferredHeading: ["pré", "pluspunten", "gewenst"],
    native: ["moedertaal", "moedertaalniveau"],
    terms: {
      fluent: ["vloeiend", "vloeiende"],
      professional: ["professioneel", "professionele"],
      business: ["zakelijk", "zakelijke"],
      good: ["goede", "goed"],
      basic: ["basiskennis", "basis"],
      advanced: ["gevorderd", "gevorderde"],
      excellent: ["uitstekend", "uitstekende", "perfecte"],
      bilingual: ["tweetalig", "tweetalige"],
    },
    levelWords: ["niveau", "beheersing", "kennis"],
  },
  pl: {
    notRequired: ["nie jest wymagany", "nie jest wymagana", "nie jest wymagane", "niewymagany", "niewymagana", "nie jest konieczna", "nie jest konieczny"],
    required: ["wymagany", "wymagana", "wymagane", "wymagania", "obowiązkowy", "obowiązkowa", "obowiązkowe", "konieczny", "konieczna", "konieczne", "niezbędny", "niezbędna", "niezbędne", "musi"],
    preferred: ["mile widziany", "mile widziana", "mile widziane", "dodatkowy atut", "atut", "atutem", "preferowany", "preferowana", "pożądany", "pożądana"],
    optional: ["opcjonalny", "opcjonalna", "opcjonalne"],
    and: ["i", "oraz"],
    or: ["lub", "albo"],
    written: ["pisemny", "pisemna", "w piśmie"],
    spoken: ["ustny", "ustna", "w mowie"],
    conditional: ["jeśli", "jeżeli", "gdy", "w zależności od"],
    requiredHeading: ["wymagania", "oczekujemy", "profil"],
    preferredHeading: ["mile widziane", "dodatkowe atuty"],
    native: ["ojczysty", "ojczystym", "natywny", "natywnym"],
    terms: {
      fluent: ["płynny", "płynna", "płynnie", "biegły", "biegła", "biegle", "biegłą"],
      professional: ["profesjonalny", "profesjonalnym"],
      business: ["biznesowy", "biznesowym"],
      good: ["dobry", "dobra", "dobrej", "dobrą", "dobrym"],
      basic: ["podstawowy", "podstawowa", "podstawowej", "podstawowym"],
      advanced: ["zaawansowany", "zaawansowana", "zaawansowanym", "zaawansowanej"],
      excellent: ["bardzo dobra", "bardzo dobry", "bardzo dobrej", "doskonała", "doskonały"],
      bilingual: ["dwujęzyczny", "dwujęzyczna"],
    },
    levelWords: ["poziom", "poziomie", "znajomość", "znajomości"],
  },
  it: {
    notRequired: ["non richiesto", "non richiesta", "non è necessario", "non è necessaria", "non obbligatorio", "non obbligatoria"],
    required: ["obbligatorio", "obbligatoria", "richiesto", "richiesta", "richiesti", "indispensabile", "necessario", "necessaria", "requisito", "deve"],
    preferred: ["gradito", "gradita", "graditi", "preferibile", "costituisce un plus", "un plus", "titolo preferenziale", "preferenziale", "idealmente"],
    optional: ["opzionale", "facoltativo", "facoltativa"],
    and: ["e", "ed"],
    or: ["o", "oppure"],
    written: ["scritto", "scritta"],
    spoken: ["orale", "parlato", "parlata"],
    conditional: ["se", "qualora", "a seconda", "in base a"],
    requiredHeading: ["requisiti", "profilo", "competenze"],
    preferredHeading: ["preferenziale", "graditi", "plus"],
    native: ["madrelingua", "nativo", "nativa", "lingua madre"],
    terms: {
      fluent: ["fluente", "fluentemente", "fluido", "fluida"],
      professional: ["professionale"],
      business: ["livello business"],
      good: ["buona", "buon livello", "buona conoscenza", "buono"],
      basic: ["di base", "elementare", "base"],
      advanced: ["avanzato", "avanzata"],
      excellent: ["ottima", "ottimo", "eccellente"],
      bilingual: ["bilingue"],
    },
    levelWords: ["livello", "padronanza", "conoscenza"],
  },
  pt: {
    notRequired: ["não é necessário", "não é obrigatório", "não obrigatório", "não exigido", "não exigida"],
    required: ["obrigatório", "obrigatória", "exigido", "exigida", "requerido", "requerida", "imprescindível", "indispensável", "necessário", "necessária", "requisito", "deve"],
    preferred: ["desejável", "um diferencial", "diferencial", "um plus", "preferencial", "preferencialmente", "idealmente"],
    optional: ["opcional"],
    and: ["e"],
    or: ["ou"],
    written: ["escrito", "escrita"],
    spoken: ["oral", "falado", "falada"],
    conditional: ["se", "quando", "caso", "dependendo de"],
    requiredHeading: ["requisitos", "perfil", "qualificações"],
    preferredHeading: ["desejável", "diferenciais"],
    native: ["nativo", "nativa", "língua materna"],
    terms: {
      fluent: ["fluente", "fluência"],
      professional: ["profissional"],
      business: ["nível de negócios"],
      good: ["bom nível", "bom", "boa"],
      basic: ["básico", "básica"],
      advanced: ["avançado", "avançada"],
      excellent: ["excelente"],
      bilingual: ["bilíngue"],
    },
    levelWords: ["nível", "domínio", "conhecimento"],
  },
};

export const counterpartCueLanguages = Object.keys(lexicons);

const escape = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/'/g, "['’]").replace(/ /g, "\\s+");
const phrase = (words: string[], flags = "iu") => (words.length ? new RegExp(`(?<![\\p{L}])(?:${words.map(escape).join("|")})(?![\\p{L}])`, flags) : null);
const has = (pattern: RegExp | null, text: string) => (pattern ? pattern.test(text) : false);

interface Compiled {
  notRequired: RegExp | null;
  required: RegExp | null;
  preferred: RegExp | null;
  optional: RegExp | null;
  and: RegExp | null;
  or: RegExp | null;
  written: RegExp | null;
  spoken: RegExp | null;
  conditional: RegExp | null;
  requiredHeading: RegExp | null;
  preferredHeading: RegExp | null;
  native: RegExp | null;
  terms: Array<[TermCategory, RegExp]>;
  levelWords: RegExp | null;
  connectors: RegExp | null;
}
const noCues: Compiled = {
  notRequired: null, required: null, preferred: null, optional: null, and: null, or: null,
  written: null, spoken: null, conditional: null, requiredHeading: null, preferredHeading: null,
  native: null, terms: [], levelWords: null, connectors: null,
};
const compiled = new Map<string, Compiled>(
  Object.entries(lexicons).map(([code, lexicon]) => [
    code,
    {
      notRequired: phrase(lexicon.notRequired),
      required: phrase(lexicon.required),
      preferred: phrase(lexicon.preferred),
      optional: phrase(lexicon.optional),
      and: phrase(lexicon.and),
      or: phrase(lexicon.or),
      written: phrase(lexicon.written),
      spoken: phrase(lexicon.spoken),
      conditional: phrase(lexicon.conditional),
      requiredHeading: phrase(lexicon.requiredHeading),
      preferredHeading: phrase(lexicon.preferredHeading),
      native: phrase(lexicon.native),
      // Longer phrases first ("très bon niveau" before "bon").
      terms: (Object.entries(lexicon.terms) as Array<[TermCategory, string[]]>)
        .flatMap(([category, words]) => words.map((word) => [category, word] as const))
        .sort((a, b) => b[1].length - a[1].length)
        .map(([category, word]) => [category, phrase([word])!] as [TermCategory, RegExp]),
      levelWords: phrase(lexicon.levelWords),
      connectors: phrase([...lexicon.and, ...lexicon.or], "giu"),
    } satisfies Compiled,
  ]),
);

// The strength cue classes a piece of text carries (negation first).
function strengthCues(text: string, cues: Compiled): Strength[] {
  if (has(cues.notRequired, text)) return ["NOT_REQUIRED"];
  const found: Strength[] = [];
  if (has(cues.required, text)) found.push("REQUIRED");
  if (has(cues.preferred, text)) found.push("PREFERRED");
  if (has(cues.optional, text)) found.push("OPTIONAL");
  return found;
}

function headingDefault(heading: string | null, cues: Compiled): Strength | null {
  if (!heading) return null;
  if (has(cues.preferredHeading, heading)) return "PREFERRED";
  if (has(cues.requiredHeading, heading)) return "REQUIRED";
  return null;
}

interface Mentioned {
  code: string;
  start: number;
  end: number;
}

const cefrOne = /(?<![\p{L}\d])(Pre-?A1|[ABC][12]\+?)(?![\p{L}\d])/iu;
const cefrGlobal = /(?<![\p{L}\d])(?:Pre-?A1|[ABC][12]\+?)(?![\p{L}\d])/giu;
const normalizeLevel = (level: string) => level.toUpperCase().replace("PRE-A1", "PRE_A1").replace("PREA1", "PRE_A1");

function sentencesOf(text: string): string[] {
  return text
    .split(/\n+|(?<=[.!?])\s+|\s+[•·]\s+/)
    .map((sentence) => sentence.replace(/^[\s\-•*·–]+/, "").trim())
    .filter(Boolean);
}

// A connector between two modality words ("écrit et oral") or two levels
// joins wording about one language, not two languages: masked (same length)
// before list and clause boundaries are found.
function masked(text: string, cues: Compiled): string {
  if (!cues.connectors) return text;
  const modality = [cues.written, cues.spoken].filter(Boolean) as RegExp[];
  return text.replace(cues.connectors, (match, offset: number) => {
    const before = text.slice(Math.max(0, offset - 24), offset);
    const after = text.slice(offset + match.length, offset + match.length + 24);
    const word = (pattern: RegExp, value: string, end: boolean) => {
      const tail = end ? value.match(/[\p{L}'’]+\s*$/u)?.[0] : value.match(/^\s*(?:à\s+l['’])?[\p{L}'’]+/u)?.[0];
      return !!tail && pattern.test(tail);
    };
    const joinsModality = modality.some((left) => word(left, before, true)) && modality.some((right) => word(right, after, false));
    return joinsModality ? "_".repeat(match.length) : match;
  });
}

const contrast = /(?<![\p{L}])(?:mais|aber|pero|maar|ale|ma|mas)(?![\p{L}])/iu;

function levelOf(text: string, cues: Compiled): CounterpartAssociation["level"] {
  const cefr = cefrOne.exec(text);
  if (cefr) return { kind: "CEFR", value: normalizeLevel(cefr[1]) };
  if (has(cues.native, text)) return { kind: "NATIVE", value: null };
  for (const [category, pattern] of cues.terms) if (pattern.test(text)) return { kind: "TERM", value: category };
  if (has(cues.levelWords, text)) return { kind: "UNRECOGNIZED", value: null };
  return { kind: "NONE", value: null };
}
function modalityOf(text: string, cues: Compiled): CounterpartAssociation["modality"] {
  const written = has(cues.written, text);
  const spoken = has(cues.spoken, text);
  return written && spoken ? "BOTH" : written ? "WRITTEN" : spoken ? "SPOKEN" : null;
}

// The associations of one sentence: groups of languages joined only by
// connectors and level or modality words, each group in its own clause.
function associationsOf(
  sentence: string,
  mentioned: Mentioned[],
  fallback: Strength | null,
  cues: Compiled,
): Pick<CounterpartStatement, "associations" | "groups" | "between"> {
  const text = masked(sentence, cues);
  const linked = (left: Mentioned, right: Mentioned) => {
    const between = text.slice(left.end, right.start);
    if (/[;:]/.test(between) || contrast.test(between)) return false;
    if (strengthCues(between, cues).length || has(cues.conditional, between)) return false;
    const words = between.match(/[\p{L}\d+'’-]+/gu) ?? [];
    return words.length <= 4;
  };
  const groups: Mentioned[][] = [];
  for (const mention of mentioned) {
    const last = groups[groups.length - 1];
    if (last && linked(last[last.length - 1], mention)) last.push(mention);
    else groups.push([mention]);
  }
  // Clause limits: between two groups, the last ";", contrast word or comma,
  // else the last connector; the text before it belongs to the earlier group.
  const limits: Array<{ start: number; end: number }> = groups.map(() => ({ start: 0, end: sentence.length }));
  let between: "ALL_OF" | "UNKNOWN" = "ALL_OF";
  for (let index = 0; index < groups.length - 1; index += 1) {
    const from = groups[index][groups[index].length - 1].end;
    const to = groups[index + 1][0].start;
    const gap = text.slice(from, to);
    const separators = [...gap.matchAll(/[;,]|(?<![\p{L}])(?:mais|aber|pero|maar|ale|ma|mas)(?![\p{L}])/giu)];
    const connectors = cues.connectors ? [...gap.matchAll(new RegExp(cues.connectors.source, "giu"))] : [];
    const cut = separators[separators.length - 1] ?? connectors[connectors.length - 1];
    if (cut === undefined) {
      limits[index].end = to;
      limits[index + 1].start = to;
      continue;
    }
    if (!separators.length && cut && has(cues.or, cut[0])) between = "UNKNOWN";
    const at = from + (cut.index ?? 0);
    limits[index].end = at;
    limits[index + 1].start = at + cut[0].length;
  }
  const associations: CounterpartAssociation[] = [];
  const operators: NonNullable<CounterpartStatement["groups"]> = [];
  groups.forEach((group, groupIndex) => {
    const clause = sentence.slice(limits[groupIndex].start, limits[groupIndex].end);
    const offset = limits[groupIndex].start;
    // Connectors inside the group decide its operator.
    // A bare comma joins list items; a separator the lexicon does not know
    // ("/") leaves the relationship unknown.
    let and = false;
    let or = false;
    let unknown = false;
    for (let index = 0; index < group.length - 1; index += 1) {
      const gap = text.slice(group[index].end, group[index + 1].start);
      if (has(cues.or, gap)) or = true;
      else if (has(cues.and, gap)) and = true;
      else if (!/^[\s,]*,[\s,]*$/.test(gap)) unknown = true;
    }
    operators.push({ operator: unknown || (and && or) ? "UNKNOWN" : or ? "ANY_OF" : "ALL_OF" });
    const classes = strengthCues(clause, cues);
    const conditional = has(cues.conditional, clause);
    // Text before the group (shared level and modality) and after it.
    const pre = sentence.slice(offset, group[0].start);
    const post = sentence.slice(group[group.length - 1].end, limits[groupIndex].end);
    const sharedPre = levelOf(pre, cues);
    const postLevel = levelOf(post, cues);
    // A level word or a native category after the list applies to every
    // member ("anglais et allemand courants"); a scale level after the list
    // does not (it may belong to the last language only).
    const sharedPost = postLevel.kind === "TERM" || postLevel.kind === "NATIVE" ? postLevel : { kind: "NONE" as const, value: null };
    const sharedModality = modalityOf(pre, cues) ?? modalityOf(post, cues);
    group.forEach((mention, index) => {
      // Own window: from the previous member (or the clause start) to the
      // next member (or the clause end), cut at connectors and commas.
      const left = index > 0 ? group[index - 1].end : offset;
      const right = index < group.length - 1 ? group[index + 1].start : limits[groupIndex].end;
      const beforeRaw = text.slice(left, mention.start);
      const cutBefore = Math.max(0, ...[...beforeRaw.matchAll(/,/g), ...(cues.connectors ? beforeRaw.matchAll(new RegExp(cues.connectors.source, "giu")) : [])].map((match) => (match.index ?? 0) + match[0].length));
      const afterRaw = text.slice(mention.end, right);
      const boundary = index < group.length - 1 ? afterRaw.search(/,|(?<![\p{L}])(?:et|und|y|e|en|i|oraz|ed|ou|oder|o|u|of|lub|albo|oppure|soit|entweder|sowie|ainsi)(?![\p{L}])/iu) : -1;
      const own = sentence.slice(left + cutBefore, mention.end + (boundary >= 0 ? boundary : afterRaw.length));
      const ownLevel = levelOf(own, cues);
      const level = ownLevel.kind !== "NONE" ? ownLevel : sharedPre.kind !== "NONE" ? sharedPre : index < group.length - 1 ? sharedPost : ownLevel;
      const ownClasses = strengthCues(own, cues);
      const strength = classes.length === 1 ? classes[0] : classes.length > 1 && ownClasses.length === 1 ? ownClasses[0] : classes.length === 0 ? fallback : null;
      associations.push({
        language: mention.code,
        strength,
        strengthBasis: strength === null ? null : classes.length ? "CUE" : "SECTION",
        level,
        modality: modalityOf(own, cues) ?? sharedModality,
        conditional,
        group: groupIndex,
      });
    });
  });
  return { associations, groups: operators, between };
}

function statementOf(text: string, mentioned: Mentioned[], fallback: Strength | null, cues: Compiled, known: boolean): CounterpartStatement {
  const languages = [...new Set(mentioned.map((mention) => mention.code))].sort();
  const bound = known
    ? associationsOf(text, mentioned, fallback, cues)
    : {
        // No lexicon for this language: every cue absent.
        associations: mentioned.map((mention, index) => ({
          language: mention.code,
          strength: null,
          strengthBasis: null,
          level: cefrOne.exec(text) ? { kind: "UNRECOGNIZED" as const, value: null } : { kind: "NONE" as const, value: null },
          modality: null,
          conditional: false,
          group: index,
        })),
        groups: mentioned.map(() => ({ operator: "UNKNOWN" as const })),
        between: "UNKNOWN" as const,
      };
  const strengths = [...new Set(bound.associations!.map((association) => association.strength))];
  const modalities = [...new Set(bound.associations!.map((association) => association.modality))];
  const operators = [...new Set(bound.groups!.map((group) => group.operator))];
  return {
    languages,
    cefrLevels: [...new Set((text.match(cefrGlobal) ?? []).map(normalizeLevel))].sort(),
    strength: strengths.length === 1 ? strengths[0] : null,
    operator: languages.length < 2 ? null : bound.groups!.length === 1 ? operators[0] : bound.between === "UNKNOWN" ? "UNKNOWN" : "ALL_OF",
    modality: modalities.length === 1 ? modalities[0] : null,
    conditional: bound.associations!.some((association) => association.conditional),
    ...bound,
  };
}

// The statements of one non-English portion. `mentionsAt` finds the
// language names (with positions) in that language's own words.
export function counterpartStatements(
  segments: LanguageSegment[],
  locale: string,
  mentionsAt: (text: string, locale: string) => Mentioned[],
): CounterpartStatement[] {
  const cues = compiled.get(locale) ?? null;
  const statements: CounterpartStatement[] = [];
  for (const segment of segments) {
    const fallback = cues ? headingDefault(segment.heading, cues) : null;
    for (const sentence of sentencesOf(segment.text)) {
      const mentioned = mentionsAt(sentence, locale).sort((a, b) => a.start - b.start);
      if (!mentioned.length) continue;
      statements.push(statementOf(sentence, mentioned, fallback, cues ?? noCues, cues !== null));
    }
  }
  return statements;
}
