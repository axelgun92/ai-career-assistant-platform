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
import type { CounterpartStatement } from "@ai-career/core";
import type { LanguageSegment } from "./language-detection";

type Strength = NonNullable<CounterpartStatement["strength"]>;
interface Lexicon {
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
}

const lexicons: Record<string, Lexicon> = {
  fr: {
    notRequired: ["pas obligatoire", "pas nécessaire", "pas requis", "pas requise", "non requis", "non requise", "n'est pas exigé", "n'est pas exigée", "pas exigé", "pas exigée", "non obligatoire", "facultatif", "facultative"],
    required: ["obligatoire", "obligatoires", "exigé", "exigée", "exigés", "exigées", "requis", "requise", "requises", "indispensable", "indispensables", "impératif", "impérative", "nécessaire", "nécessaires", "doit", "devez", "devrez", "devra", "maîtrise impérative"],
    preferred: ["souhaité", "souhaitée", "souhaités", "souhaitées", "apprécié", "appréciée", "appréciés", "appréciées", "un plus", "un atout", "atout", "idéalement", "de préférence", "préférable", "bienvenu", "bienvenue"],
    optional: ["optionnel", "optionnelle"],
    and: ["et", "ainsi que"],
    or: ["ou", "soit"],
    written: ["écrit", "écrite", "écrits", "écrites", "à l'écrit", "rédactionnel", "rédactionnelle"],
    spoken: ["oral", "orale", "oraux", "parlé", "parlée", "à l'oral"],
    conditional: ["si", "lorsque", "quand", "selon", "en cas de", "le cas échéant", "en fonction de"],
    requiredHeading: ["profil", "compétences", "qualifications", "exigences", "prérequis", "requis", "ce que nous recherchons"],
    preferredHeading: ["atouts", "un plus", "souhaité", "apprécié", "bonus"],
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
  },
};

export const counterpartCueLanguages = Object.keys(lexicons);

const escape = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/'/g, "['’]").replace(/ /g, "\\s+");
const phrase = (words: string[]) => (words.length ? new RegExp(`(?<![\\p{L}])(?:${words.map(escape).join("|")})(?![\\p{L}])`, "iu") : null);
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
}
const noCues: Compiled = {
  notRequired: null, required: null, preferred: null, optional: null, and: null, or: null,
  written: null, spoken: null, conditional: null, requiredHeading: null, preferredHeading: null,
};
const compiled = new Map<string, Compiled>(
  Object.entries(lexicons).map(([code, lexicon]) => [
    code,
    Object.fromEntries(Object.entries(lexicon).map(([key, words]) => [key, phrase(words as string[])])) as unknown as Compiled,
  ]),
);

// The strength cue classes a piece of text carries.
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

const cefrGlobal = /(?<![\p{L}\d])(?:Pre-?A1|[ABC][12]\+?)(?![\p{L}\d])/giu;
const normalizeLevel = (level: string) => level.toUpperCase().replace("PRE-A1", "PRE_A1").replace("PREA1", "PRE_A1");

function sentencesOf(text: string): string[] {
  return text
    .split(/\n+|(?<=[.!?])\s+|\s+[•·]\s+/)
    .map((sentence) => sentence.replace(/^[\s\-•*·–]+/, "").trim())
    .filter(Boolean);
}

function statementOf(text: string, mentioned: Mentioned[], strength: Strength | null, cues: Compiled): CounterpartStatement {
  const languages = [...new Set(mentioned.map((mention) => mention.code))].sort();
  let operator: CounterpartStatement["operator"] = null;
  if (languages.length > 1) {
    // The connectors between consecutive named languages.
    let and = false;
    let or = false;
    let unknown = false;
    for (let index = 0; index < mentioned.length - 1; index += 1) {
      if (mentioned[index].code === mentioned[index + 1].code) continue;
      const between = text.slice(mentioned[index].end, mentioned[index + 1].start);
      // A bare comma joins list items; the explicit connector decides.
      if (has(cues.or, between)) or = true;
      else if (has(cues.and, between)) and = true;
      else if (!/^[\s,]*,[\s,]*$/.test(between)) unknown = true;
    }
    operator = unknown || (and && or) ? "UNKNOWN" : or ? "ANY_OF" : "ALL_OF";
  }
  const written = has(cues.written, text);
  const spoken = has(cues.spoken, text);
  return {
    languages,
    cefrLevels: [...new Set((text.match(cefrGlobal) ?? []).map(normalizeLevel))].sort(),
    strength,
    operator,
    modality: written && spoken ? "BOTH" : written ? "WRITTEN" : spoken ? "SPOKEN" : null,
    conditional: has(cues.conditional, text),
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
      const mentioned = mentionsAt(sentence, locale);
      if (!mentioned.length) continue;
      if (!cues) {
        // No lexicon for this language: the statement is recorded with its
        // languages and levels only (every cue absent).
        statements.push(statementOf(sentence, mentioned, null, noCues));
        continue;
      }
      const classes = strengthCues(sentence, cues);
      if (classes.length <= 1) {
        statements.push(statementOf(sentence, mentioned, classes[0] ?? fallback, cues));
        continue;
      }
      // Several strength cues in one sentence ("anglais courant exigé,
      // allemand souhaité"): each clause that names a language takes its
      // own cue; a clause naming a language without exactly one cue is
      // recorded without a strength.
      const clauses = sentence.split(/[,;]|(?<![\p{L}])(?:mais|aber|pero|maar|ale|ma|mas)(?![\p{L}])/iu);
      for (const clause of clauses) {
        const inClause = mentionsAt(clause, locale);
        if (!inClause.length) continue;
        const clauseClasses = strengthCues(clause, cues);
        statements.push(statementOf(clause, inClause, clauseClasses.length === 1 ? clauseClasses[0] : null, cues));
      }
    }
  }
  return statements;
}
