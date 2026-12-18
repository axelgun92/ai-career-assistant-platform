// The constituent interpreter of the restructured language requirement
// reader (reader `language-requirements/5`, December 2026; K1 option 2 with
// the fail-closed principle). One implementation for the English version and
// for every complete counterpart a bounded foreign lexicon covers: each
// sentence becomes the shared representation (LanguageRequirementNode with
// level alternatives and unresolved dimensions).
//
// Mechanisms (LANGUAGE_READER_VERIFICATION_DESIGN.md; architecture
// investigation R1–R8):
// - positive recognition (December 17, 2026): a language name is a
//   qualification only when it heads its own phrase and the posting attaches
//   qualification wording to it (a level, a strength, "fluency in", "skills",
//   "speaker", a labelled language list, the role's working language);
//   every other mention (a market, customers, a speaking population, a law,
//   a product, a benefit, the medium of a duty) is incidental and takes no
//   part in eligibility;
// - conditions: kept as wording for display only; a qualification is
//   evaluated as stated whatever the circumstance (policies of December 15
//   and 16, 2026);
// - constituents (R1): parentheticals and set-off members are constituents
//   with their own cues; clauses with their own predicates are separate
//   statements; one scope rule for every cue — a cue applies to its own
//   constituent, a shared cue to the members of its list unless a member
//   states its own;
// - coordination (R3): a small precedence grammar over the members and a
//   closed connector set (and, or, either/both, at least one of, as well as,
//   together with, plus, alternatively); a mix the grammar cannot order
//   keeps every reading as UNCERTAIN;
// - fail-closed (R5, R6): anything the lexicon cannot establish (a language
//   it cannot name, level wording it does not know, a connector it does not
//   know, a missing strength) stays in place as an unresolved node or
//   dimension, never a guess and never an omission.
import {
  employerTermAxis,
  proficiencyAxis,
  type AssessedLanguageRequirements,
  type Condition,
  type LanguageRequirementNode,
  type Proficiency,
  type RequirementStrength,
} from "@ai-career/core";
import { type LevelPattern, type Locale, type Mention, type SectionType } from "./language-lexicon";

type Leaf = Extract<LanguageRequirementNode, { type: "LANGUAGE" }>;
type Node = LanguageRequirementNode;
type Note = AssessedLanguageRequirements["notes"][number];
// SKILL: a qualification the employee must or should have. VOCABULARY: a
// language linked to its phrase only by ability vocabulary ("speak",
// "-speaking", "speaker", "communication"); it is a qualification only where
// the statement also carries qualification evidence (a strength cue, or a
// qualification heading, labelled list or inherited strength), never on its
// own (December 17, 2026). MEDIUM: the role's working language.
type Role = "SKILL" | "VOCABULARY" | "MEDIUM" | "INCIDENTAL";
type Evidence = "QUALIFICATION" | "VOCABULARY" | null;

export interface SentenceContext {
  locale: Locale & { bounded: boolean };
  section: SectionType;
  evidenceId: string;
  // The strength of the statement a parenthetical list stands in
  // ("additional languages (German, Spanish) a plus").
  inherited?: RequirementStrength;
}
export interface SentenceReading {
  node: Node | null;
  notes: Note[];
}

// --- regex helpers (no shared lastIndex state) --------------------------------
const cache = new Map<string, RegExp>();
function variant(pattern: RegExp, global: boolean): RegExp {
  const flags = pattern.flags.replace("g", "") + (global ? "g" : "");
  const key = `${pattern.source}/${flags}`;
  let value = cache.get(key);
  if (!value) {
    value = new RegExp(pattern.source, flags);
    cache.set(key, value);
  }
  value.lastIndex = 0;
  return value;
}
const test = (pattern: RegExp, text: string) => variant(pattern, false).test(text);
const find = (pattern: RegExp, text: string) => variant(pattern, false).exec(text);
function spans(pattern: RegExp, text: string): Array<{ start: number; end: number; text: string }> {
  return [...text.matchAll(variant(pattern, true))].filter((match) => match[0].length > 0).map((match) => ({ start: match.index ?? 0, end: (match.index ?? 0) + match[0].length, text: match[0] }));
}
const blank = (text: string, start: number, end: number) => text.slice(0, start) + " ".repeat(Math.max(0, end - start)) + text.slice(end);

// --- proficiency ----------------------------------------------------------------
const unspecified = (): Proficiency => ({ stated: null, source: "UNSPECIFIED", scale: null, level: null, term: null, context: null, minimum: false, axis: null, mapping: "UNSPECIFIED" });

function proficiencyOf(pattern: LevelPattern, matched: string, minimum: boolean): Proficiency {
  switch (pattern.kind) {
    case "NATIVE":
      return { stated: matched, source: "NATIVE_CATEGORY", scale: null, level: null, term: null, context: null, minimum: false, axis: null, mapping: "CATEGORY" };
    case "CEFR": {
      const value = matched.toUpperCase().replace(/^PRE-?A1$/, "PRE_A1");
      // A plus the scale does not define ("C1+") means that level or higher:
      // C1 and C2 meet "C1+" (product owner, December 16, 2026). The plus
      // levels the scale defines (A2+, B1+, B2+) keep their own position.
      const level = proficiencyAxis.CEFR[value] ? value : value.replace(/\+$/, "");
      if (!proficiencyAxis.CEFR[level]) return { ...unspecified(), stated: matched, source: "EMPLOYER_TERM", term: matched, mapping: "UNMAPPED" };
      return { stated: matched, source: "SCALE", scale: "CEFR", level, term: null, context: null, minimum: minimum || level !== value, axis: proficiencyAxis.CEFR[level] ?? null, mapping: "APPROXIMATE" };
    }
    case "ILR": {
      const level = /([0-5]\+?)\s*$/.exec(matched)?.[1] ?? "0";
      return { stated: matched, source: "SCALE", scale: "ILR", level, term: null, context: null, minimum, axis: proficiencyAxis.ILR[level] ?? null, mapping: "EXACT" };
    }
    case "ILR_NAMED":
      return { stated: matched, source: "SCALE", scale: "ILR_NAMED", level: pattern.value!, term: null, context: null, minimum, axis: proficiencyAxis.ILR_NAMED[pattern.value!] ?? null, mapping: "EXACT" };
    case "ACTFL": {
      const level = matched.replace(/^ACTFL\s+/i, "").toUpperCase().replace(/[\s-]+/g, "_");
      return { stated: matched, source: "SCALE", scale: "ACTFL", level, term: null, context: null, minimum, axis: proficiencyAxis.ACTFL[level] ?? null, mapping: "APPROXIMATE" };
    }
    case "UNMAPPED":
      return { ...unspecified(), stated: matched, source: "EMPLOYER_TERM", term: matched.toLowerCase(), mapping: "UNMAPPED" };
    case "TERM": {
      const term = pattern.value!;
      // A requirement statement is a professional context (L-D1).
      if (term === "fluent") return { stated: matched, source: "EMPLOYER_TERM", scale: null, level: null, term, context: "PROFESSIONAL", minimum, axis: employerTermAxis["fluent:professional"]!, mapping: "APPROXIMATE" };
      const axis = employerTermAxis[term] ?? null;
      return { stated: matched, source: "EMPLOYER_TERM", scale: null, level: null, term, context: null, minimum, axis, mapping: axis ? "APPROXIMATE" : "UNMAPPED" };
    }
  }
}
const specificity = (proficiency: Proficiency) =>
  proficiency.source === "SCALE" ? 4 : proficiency.source === "NATIVE_CATEGORY" ? 3 : proficiency.source === "EMPLOYER_TERM" && proficiency.mapping !== "UNMAPPED" ? 2 : proficiency.source === "EMPLOYER_TERM" ? 1 : 0;

// The levels a window states: alternatives joined by "or" are kept as
// alternatives (K4); several levels not joined by "or" describe one level,
// and the most specific is kept.
export function levelsIn(window: string, locale: Locale): Proficiency[] {
  const found: Array<{ start: number; end: number; proficiency: Proficiency }> = [];
  let rest = window;
  const minimum = test(locale.minimum, window);
  for (const pattern of locale.levels) {
    for (const match of spans(pattern.pattern, rest)) {
      found.push({ start: match.start, end: match.end, proficiency: proficiencyOf(pattern, match.text, minimum) });
      rest = blank(rest, match.start, match.end);
    }
  }
  if (!found.length) return [];
  found.sort((a, b) => a.start - b.start);
  const groups: Array<typeof found> = [[found[0]!]];
  for (const item of found.slice(1)) {
    const previous = groups[groups.length - 1]!;
    const between = window.slice(previous[previous.length - 1]!.end, item.start);
    if ((test(locale.or, between) || /^\s*_+\s*$/.test(between)) && !/[;,.]/.test(between) && between.trim().split(/\s+/).length <= 3) previous.push(item);
    else groups.push([item]);
  }
  const best = groups
    .map((group) => ({ group, score: Math.max(...group.map((item) => specificity(item.proficiency))) }))
    .sort((a, b) => b.score - a.score || b.group.length - a.group.length)[0]!.group;
  if (best.length > 1) {
    const stated = window.slice(best[0]!.start, best[best.length - 1]!.end).trim();
    return best.map((item, index) => (index === 0 ? { ...item.proficiency, stated } : item.proficiency));
  }
  return best.map((item) => item.proficiency);
}

function modalityIn(window: string, locale: Locale): Leaf["modality"] | null {
  const text = window.replace(/[\p{L}]+-speaking/gu, " ");
  if (test(locale.bothModality, text) || test(locale.coordinatedModality, text)) return "BOTH";
  const written = test(locale.written, text);
  const spoken = test(locale.spoken, text);
  if (written && spoken) return "BOTH";
  return written ? "WRITTEN" : spoken ? "SPOKEN" : null;
}

// --- conditions (display only) ------------------------------------------------------
// The eligibility filter compares the applicant's language abilities with the
// employer's stated qualifications (policies of December 15 and 16, 2026). A
// condition attached to a qualification ("German is required when assigned to
// the DACH market") never decides eligibility: the qualification is
// evaluated as stated. The condition's wording is kept for display only.
interface ConditionSpan {
  start: number;
  end: number;
  condition: Condition;
}

function conditionsIn(sentence: string, locale: Locale, evidenceId: string): ConditionSpan[] {
  const found: ConditionSpan[] = [];
  for (const cue of spans(locale.conditional, sentence)) {
    if (found.some((span) => cue.start >= span.start && cue.start < span.end)) continue;
    const before = sentence.slice(0, cue.start);
    // The clause runs to the next comma or semicolon, or to the next strength
    // cue (a condition in the middle of a statement), or to the end.
    const after = sentence.slice(cue.end);
    const stops = [after.search(/[;,]/), ...[locale.required, locale.preferred, locale.notRequired, locale.optional].map((pattern) => find(pattern, after)?.index ?? -1)].filter((index) => index >= 0);
    // A condition placed first runs to its comma; one placed after the
    // requirement runs to the end of the sentence (or a semicolon).
    const leading = before.trim() === "" || /[,;:]\s*$/.test(before);
    const end = leading ? cue.end + (stops.length ? Math.min(...stops) : after.length) : cue.end + (after.search(/;/) >= 0 ? after.search(/;/) : stops.length ? Math.min(...stops.filter((stop) => stop > 0), after.length) : after.length);
    const text = sentence.slice(cue.start, end).replace(/^[\s,;]+|[\s,;.]+$/g, "");
    // A clause naming a language is the statement itself, not a condition on
    // it ("markets where Mandarin is essential"; authentic: GitLab 8627768002).
    if (locale.mentions(text).some((mention) => mention.code)) continue;
    found.push({ start: cue.start, end, condition: { text: text.slice(0, 200), kind: "OTHER", sourceApplicability: "UNDETERMINED", evidenceId } });
  }
  return found.sort((a, b) => a.start - b.start);
}

// --- employee language qualifications (positive recognition) -----------------------
// Language eligibility is decided by what the posting states about the
// languages the prospective employee must or should know (product owner,
// December 17, 2026). A language name is a requirement candidate only when it
// heads its own phrase and qualification wording is attached to it; every
// other mention is incidental and takes no part in eligibility. Validated on
// authentic employer postings (JD_LANGUAGE_PATTERNS.md, authentic corpus).
//
// Words that may follow a language name heading its own phrase: verbs,
// copulas, cues, connectors, prepositions, qualification nouns and level
// words. Any other word after the name is a noun the name describes ("German
// labour law", "Polish business contract structures", "Chinese restaurant
// partners").
const headOk = new Set(
  (
    "is are was were would will must should shall may can could be being at as to in on for with and or nor but both each plus also too either alternatively " +
    "together along alongside preferred required essential mandatory optional desirable beneficial necessary needed skills skill proficiency proficient fluency knowledge level levels " +
    "speaker speakers abilities ability communication native fluent written spoken verbal oral writing speaking reading a an nice ideally preferably highly strongly not would " +
    "equivalent requirement requirements which that who whom dependent depending according " +
    "language languages is."
  ).split(/\s+/),
);
// The role's working language (approved D3; unchanged in scope).
const roleWorkingLanguage =
  /\b(?:this|the)\s+(?:role|position|job)\b[^.]*\b(?:conducted|performed|carried\s+out|done|operates?|operating|run)\b[^.]*\bin\b|\ball\s+(?:work|communication)\s+in\s+this\s+(?:role|position)\b|\byou\s+will\s+(?:work|communicate|operate)\s+(?:entirely\s+|exclusively\s+|daily\s+|primarily\s+|mainly\s+)?in\b/iu;

// Does the language name head its own phrase? `after` is the text after the
// last member of its list.
function headsPhrase(after: string): boolean {
  let rest = after;
  for (;;) {
    const stripped = rest.replace(/^(?:[\s-]*speak(?:ing|ers?)\b|[\s-]+languages?\b)/iu, "");
    if (stripped === rest) break;
    rest = stripped;
  }
  if (/^\s*(?:[(),;:.!?/–—\]]|$)/u.test(rest) || /^\s+-\s/u.test(rest)) return true;
  // "business fluency", "working proficiency": a level phrase, not a noun.
  if (/^\s+(?:business|working)\s+(?:level|fluen\w*|proficien\w*|knowledge|competen\w*)/iu.test(rest)) return true;
  const next = /^\s*([\p{L}][\p{L}\d+'’.-]*)/u.exec(rest);
  if (!next) return true;
  const token = next[1]!.replace(/[.’'-]+$/u, "");
  const word = token.toLowerCase();
  return headOk.has(word) || /^(?:pre-?a1|[abc][12]\+?)$/i.test(token) || /ly$/u.test(word);
}

// Qualification wording before the language, within its own phrase.
const qualificationIn =
  /\b(?:fluen(?:t|cy)|proficien(?:t|cy)|skills?|competen\w*|native|bilingual|literate|comfortable|confident|command|knowledge|mastery|speakers?|communication(?!s)|abilit(?:y|ies)\s+to\b[^.;:]*|able\s+to\b[^.;:]*|capable\s+of\b[^.;:]*|you\s+can\b[^.;:]*)\s*(?:\([^)]*\)\s*)?(?:[^\s.;:]+\s+){0,3}?(?:in|of)\s+(?:the\s+)?(?:both\s+|either\s+)?(?:(?:all\s+)?(?:two|three|four|following)\s+languages\s*:?\s*)?[[(]?$/iu;
// The same without ability vocabulary ("speakers of", "communication in").
const qualificationNounIn =
  /\b(?:fluen(?:t|cy)|proficien(?:t|cy)|skills?|competen\w*|native|bilingual|literate|comfortable|confident|command|knowledge|mastery|abilit(?:y|ies)\s+to\b[^.;:]*|able\s+to\b[^.;:]*|capable\s+of\b[^.;:]*|you\s+can\b[^.;:]*)\s*(?:\([^)]*\)\s*)?(?:[^\s.;:]+\s+){0,3}?(?:in|of)\s+(?:the\s+)?(?:both\s+|either\s+)?(?:(?:all\s+)?(?:two|three|four|following)\s+languages\s*:?\s*)?[[(]?$/iu;
const abilityVerb = /\b(?:speak|speaks|write|writes|read|reads|understand|understands)\s+(?:fluent(?:ly)?\s+)?(?:both\s+|either\s+)?$/iu;
const capabilityPhrase = /\b(?:abilit(?:y|ies)\s+to|able\s+to|capable\s+of|you\s+can)\b[^.;:]*$/iu;
const governingCue = /\b(?:requires?|required\s*:|must\s+(?:have|know|speak)|needs?|looking\s+for|seeking)\s+(?:a\s+|an\s+)?$/iu;
const generalLanguageList = /\blanguages?\s*,?\s*(?:such\s+as|e\.g\.,?|for\s+example|including|like|especially)\s+$|\blanguages?\s*\(\s*$/iu;
function qualifiedBefore(before: string, locale: Locale): Evidence {
  // A language name modifying the next ("Chinese Mandarin") is set aside.
  const text = before.replace(/(?:\p{Lu}[\p{L}-]*\s+)$/u, (word) => (locale.mentions(word).some((item) => item.code) ? "" : word));
  const window = text.slice(-80);
  const last = /[^\s(]+\s*$/u.exec(window)?.[0] ?? "";
  if (locale.levels.some((level) => test(level.pattern, last)) || test(locale.written, last) || test(locale.spoken, last) || test(locale.bothModality, window.slice(-30))) return "QUALIFICATION";
  if (/(?:&|and)\s*$/iu.test(window) && (test(locale.written, window.slice(-30)) || test(locale.spoken, window.slice(-30)))) return "QUALIFICATION";
  if (!locale.english) return null;
  if (qualificationNounIn.test(text) || governingCue.test(text) || generalLanguageList.test(text)) return "QUALIFICATION";
  // "Ability to read, write, and speak English": an ability verb governed by
  // a capability phrase states the applicant's capability.
  if (abilityVerb.test(text) && capabilityPhrase.test(text)) return "QUALIFICATION";
  // "speak German", "communication in German", "speakers of German": ability
  // vocabulary only.
  return qualificationIn.test(text) || abilityVerb.test(text) ? "VOCABULARY" : null;
}

// Qualification wording after the language: a qualification noun, a level,
// a parenthetical with a level or cue, or a requirement or preference the
// language is the subject of ("German is a bonus.").
const qualificationAfter = /^(?:[\s-]+(?:languages?\s+)?(?:skills?|proficiency|fluency|knowledge|competenc\w*|abilit\w*|level)\b|\s+(?:fluently|proficiently)\b)/iu;
const vocabularyAfter = /^(?:[\s-]speaking\b|\s+speakers?\b|[\s-]+(?:languages?\s+)?communication\b)/iu;
const predicateStart = /^\s*(?:is|are|was|were|will|would|must|should|shall|may|can|could|be|also|too|an?|preferred|required|essential|mandatory|optional|desirable|beneficial|necessary|needed|highly|strongly|considered|nice|not|plus)\b/iu;
const levelNoun = /^\s*,?\s*at\s+an?\s+(?:[\p{L}-]+\s+){0,2}level\b/iu;
function qualifiedAfter(after: string, locale: Locale): Evidence {
  if (qualificationAfter.test(after) || levelNoun.test(after)) return "QUALIFICATION";
  const rest = after.replace(/^[\s,:–—-]*(?:\(\s*)?(?:(?:at|level|to)\s+)?/iu, "");
  if (locale.levels.some((level) => find(level.pattern, rest)?.index === 0)) return "QUALIFICATION";
  const paren = /^\s*\(([^()]*)\)/u.exec(after);
  if (paren && (strengthClasses(paren[1]!, locale).classes.length || levelsIn(paren[1]!, locale).length)) return "QUALIFICATION";
  if (predicateStart.test(after)) {
    const statement = after.split(/[.;]|,\s*but\b/iu)[0] ?? "";
    if (strengthClasses(statement, locale).classes.length) return "QUALIFICATION";
  }
  return vocabularyAfter.test(after) ? "VOCABULARY" : null;
}

// A line that is nothing but a list of languages with levels, cues and
// connectors ("Fluent French", "Dutch, French and English").
function languageListLine(sentence: string, locale: Locale): boolean {
  let rest = sentence;
  const blankAll = (pattern: RegExp) => {
    for (const match of spans(pattern, rest)) rest = blank(rest, match.start, match.end);
  };
  for (const mention of locale.mentions(sentence)) rest = blank(rest, mention.start, mention.end);
  for (const level of locale.levels) blankAll(level.pattern);
  for (const pattern of [locale.bothModality, locale.written, locale.spoken, locale.required, locale.preferred, locale.optional, locale.notRequired, locale.and, locale.or, locale.strongAnd, locale.strongOr, locale.minimum]) blankAll(pattern);
  if (locale.english) blankAll(/\b(?:e\.g\.|for\s+example|such\s+as|especially|including|either|both|at\s+least|one\s+of|any\s+of|languages?\s*:|the|a|an|is|are|in|level)\b|e\.g\./giu);
  else blankAll(locale.neutral);
  return !/\p{L}/u.test(rest);
}

// The list a mention belongs to: members joined only by commas, connectors or
// a suspended hyphen ("Portuguese- and Spanish-speaking"); a parenthetical
// level may stand between them ("German (C1) and English").
function listOf(sentence: string, mentions: Mention[], index: number) {
  const joined = (gap: string) => /^[\])]?(?:\s*\([^()]*\))?-?[\s,]*(?:(?:and|or|and\/or|&|plus|as\s+well\s+as|together\s+with|along\s+with)\s+|\/\s*)?$/iu.test(gap);
  let last = index;
  while (last + 1 < mentions.length && joined(sentence.slice(mentions[last]!.end, mentions[last + 1]!.start))) last += 1;
  let first = index;
  while (first > 0 && joined(sentence.slice(mentions[first - 1]!.end, mentions[first]!.start))) first -= 1;
  return { first, last };
}

// A speaker noun phrase ("native English speakers", "fluent German speaker")
// names people. It is the applicant's qualification where it stands for the
// applicant ("Native Dutch speaker is essential", "You are a fluent German
// speaker"); as the object of a preposition it names other people the
// applicant deals with ("communicating with native English speakers"), and
// its level words describe them, not the applicant (December 18, 2026).
// The phrase's own level, modality and article words are set aside to find
// the word that governs it.
function othersSpeakerPhrase(before: string, after: string, locale: Locale): { start: number; end: number } | null {
  const speakers = /^[\s-]*speakers?\b/iu.exec(after);
  if (!speakers) return null;
  let rest = before;
  for (;;) {
    const word = /(?:^|\s)([^\s]+)\s*$/u.exec(rest);
    if (!word) break;
    const token = word[1]!.replace(/[,]+$/u, "");
    const qualifier =
      /^(?:a|an|the|and|or|&|\/|both|either)$/iu.test(token) ||
      locale.levels.some((level) => test(level.pattern, token)) ||
      test(locale.written, token) ||
      test(locale.spoken, token);
    if (!qualifier) break;
    rest = rest.slice(0, rest.length - word[0].length);
  }
  // Offsets: the phrase starts after the governing preposition (in `before`)
  // and ends after "speaker(s)" (in `after`).
  return /\b(?:with|to|among|amongst|alongside|between|from)\s*$/iu.test(rest) ? { start: rest.length, end: speakers[0].length } : null;
}
// A parenthetical set off right after the last member of a list, holding only
// a level word or native category, a modality and their strength ("English
// and German (fluency required)", "English and either German or French
// (written and spoken)"), qualifies the whole list, as a set-off tail does
// (", written and spoken,"); it stays in the list's tail instead of becoming
// the last member's own wording (December 18, 2026). A scale level ("(C1)")
// after an unmarked list still belongs to the last member only (L3).
function sharedSetOff(sentence: string, mentions: Mention[], owner: Mention, content: string, locale: Locale): boolean {
  if (!locale.english) return false;
  const index = mentions.indexOf(owner);
  const { first, last } = listOf(sentence, mentions, index);
  if (first === index || last !== index) return false;
  const levels = levelsIn(content, locale);
  if (levels.some((level) => level.source !== "EMPLOYER_TERM" && level.source !== "NATIVE_CATEGORY")) return false;
  if (!levels.length && !modalityIn(content, locale)) return false;
  let rest = content;
  for (const pattern of [...locale.levels.map((level) => level.pattern), locale.bothModality, locale.coordinatedModality, locale.written, locale.spoken, locale.required, locale.preferred, locale.optional, locale.and, locale.or]) {
    for (const match of spans(pattern, rest)) rest = blank(rest, match.start, match.end);
  }
  return !/\p{L}/u.test(rest.replace(/\b(?:both|each|all|languages?|level|proficiency|is|are)\b/giu, " "));
}

// The phrase in the sentence for the mention at `index`, or null.
function othersSpeakerSpan(sentence: string, mentions: Mention[], index: number, locale: Locale): { start: number; end: number } | null {
  if (!locale.english || mentions[index]!.code === null) return null;
  const { first, last } = listOf(sentence, mentions, index);
  const phrase = othersSpeakerPhrase(sentence.slice(0, mentions[first]!.start), sentence.slice(mentions[last]!.end), locale);
  return phrase ? { start: phrase.start, end: mentions[last]!.end + phrase.end } : null;
}

function roleOf(sentence: string, mentions: Mention[], index: number, locale: Locale): Role {
  const mention = mentions[index]!;
  if (mention.code === null) return "SKILL";
  const subject = sentence.replace(/^[\s\-•*·–]+/, "");
  if (!locale.english) {
    // Bounded foreign versions: a name next to a nationality, market or
    // population noun modifies it; otherwise the name is a qualification when
    // its own phrase carries qualification wording.
    const before = /([\p{L}]+)\s*$/u.exec(sentence.slice(0, mention.start))?.[1] ?? "";
    const after = /^\s*([\p{L}]+)/u.exec(sentence.slice(mention.end))?.[1] ?? "";
    if (test(locale.modifiedNouns, before) || test(locale.modifiedNouns, after)) return "INCIDENTAL";
    if (test(locale.labelledList, subject) || languageListLine(sentence, locale)) return "SKILL";
    const start = Math.max(...[...sentence.slice(0, mention.start).matchAll(/[,;:.(]/gu)].map((match) => (match.index ?? 0) + 1), 0);
    const tailEnd = sentence.slice(mention.end).search(/[,;:.)]/u);
    const phrase = sentence.slice(start, tailEnd >= 0 ? mention.end + tailEnd : sentence.length);
    if (levelsIn(phrase, locale).length || strengthClasses(phrase, locale).classes.length || modalityIn(phrase, locale)) return "SKILL";
    if (index > 0) {
      const gap = sentence.slice(mentions[index - 1]!.end, mention.start);
      if (gap.trim().split(/\s+/).filter(Boolean).length <= 2 && (test(locale.and, gap) || test(locale.or, gap) || /^[\s,]*$/u.test(gap)) && roleOf(sentence, mentions, index - 1, locale) === "SKILL") return "SKILL";
    }
    return "INCIDENTAL";
  }
  const { first, last } = listOf(sentence, mentions, index);
  const after = sentence.slice(mentions[last]!.end);
  const before = sentence.slice(0, mentions[first]!.start);
  if (!headsPhrase(after)) return "INCIDENTAL";
  if (othersSpeakerPhrase(before, after, locale)) return "INCIDENTAL";
  if (roleWorkingLanguage.test(sentence) && /\bin\s+(?:both\s+)?$/iu.test(before)) return "MEDIUM";
  if (test(locale.labelledList, subject)) return "SKILL";
  const evidence = [qualifiedBefore(before, locale), qualifiedAfter(after, locale)];
  if (evidence.includes("QUALIFICATION") || languageListLine(sentence, locale)) return "SKILL";
  return evidence.includes("VOCABULARY") ? "VOCABULARY" : "INCIDENTAL";
}

// A general phrase after a statement ("…, an additional language such as
// Spanish is a plus") starts a statement of its own.
const generalLanguagePhrase =
  /(?:,|\s[-–—])\s+(?:(?:fluency|proficiency|knowledge|command)\s+(?:in|of)\s+)?(?:an?\s+)?(?:other|additional|further|any(?:\s+other|\s+additional)?|another|a\s+second)\s+(?:[\p{L}-]+\s+)?languages?\b/iu;

// --- clause and member structure -----------------------------------------------------
interface Member {
  mention: Mention;
  role: Role;
  attached: string; // own parenthetical content
  ownStrength: RequirementStrength | null;
}
interface Clause {
  start: number;
  end: number;
  members: Member[];
  join: "AND" | "OR";
}

type LinkKind = "STRONG_OR" | "OR" | "STRONG_AND" | "AND" | "COMMA" | "UNKNOWN";
interface Link {
  kind: LinkKind;
  comma: boolean;
}
// "Native in Mandarin with business proficiency in English": "with" followed
// by qualification wording for the next language joins two qualifications
// that hold together (a generalized grammatical rule; the span of "with").
function qualifiedWith(gap: string, locale: Locale): { start: number; end: number } | null {
  if (!locale.english) return null;
  const match = /^(\s*,?\s*)with\s+/iu.exec(gap);
  return match && qualifiedBefore(gap.slice(match[0].length), locale) === "QUALIFICATION" ? { start: match[1]!.length, end: match[0].length } : null;
}
function linkOf(gap: string, locale: Locale): Link {
  const comma = gap.includes(",");
  if (qualifiedWith(gap, locale)) return { kind: "AND", comma };
  // "Spanish/French", "Dutch/Flemish" (authentic): a slash between two
  // language names offers either.
  if (locale.english && /^\s*\/\s*$/u.test(gap)) return { kind: "OR", comma };
  if (test(locale.strongOr, gap)) return { kind: "STRONG_OR", comma };
  if (test(locale.or, gap)) return { kind: "OR", comma };
  if (test(locale.strongAnd, gap)) return { kind: "STRONG_AND", comma };
  if (test(locale.and, gap)) return { kind: "AND", comma };
  if (comma && gap.replace(/[\s,]/g, "") === "") return { kind: "COMMA", comma };
  if (comma) return { kind: "COMMA", comma };
  return { kind: "UNKNOWN", comma };
}

// Connectors inside a level or modality phrase ("native or fluent",
// "written and spoken") join wording about one language: masked.
function maskPhraseConnectors(text: string, locale: Locale): string {
  let masked = text;
  for (const match of spans(locale.bothModality, masked)) {
    const inner = match.text.replace(variant(locale.and, true), (connector) => "_".repeat(connector.length)).replace(/&/g, "_");
    masked = masked.slice(0, match.start) + inner + masked.slice(match.end);
  }
  // Level alternatives.
  const levelSpans = locale.levels.flatMap((pattern) => spans(pattern.pattern, text)).sort((a, b) => a.start - b.start);
  for (let i = 0; i + 1 < levelSpans.length; i += 1) {
    const between = text.slice(levelSpans[i]!.end, levelSpans[i + 1]!.start);
    if (between.trim().split(/\s+/).length <= 2 && test(locale.or, between) && !/[,;]/.test(between)) {
      masked = masked.slice(0, levelSpans[i]!.end) + between.replace(/\S/g, "_") + masked.slice(levelSpans[i + 1]!.start);
    }
  }
  return masked;
}

function strengthClasses(text: string, locale: Locale): { classes: RequirementStrength[]; hedged: boolean } {
  let rest = text;
  const classes: RequirementStrength[] = [];
  for (const match of [...spans(locale.notRequired, rest), ...(locale.english ? spans(/\bno\s+(?:[\p{L}-]+\s+){0,3}(?:required|necessary|needed|requirements?)\b/giu, rest) : [])]) {
    classes.push("NOT_REQUIRED");
    rest = blank(rest, match.start, match.end);
  }
  const hedged = !!locale.hedged && test(locale.hedged, rest);
  for (const [pattern, strength] of [
    [locale.preferred, "PREFERRED"],
    [locale.optional, "OPTIONAL"],
    [locale.required, "REQUIRED"],
  ] as const) {
    if (spans(pattern, rest).length) classes.push(strength);
  }
  return { classes: [...new Set(classes)], hedged };
}

// --- the coordination grammar ---------------------------------------------------------
function groupNode(type: "ALL_OF" | "ANY_OF", children: Node[], evidenceId: string): Node {
  return children.length === 1 ? children[0]! : { type, children, evidenceIds: [evidenceId] };
}

function coordinate(nodes: Node[], links: Link[], openers: Array<"EITHER" | "BOTH" | "ONE_OF" | null>, evidenceId: string): Node {
  // Units: a group opened by either / both / one of, or a single member.
  const units: Array<{ node: Node; last: number }> = [];
  const unit = (index: number): { node: Node; last: number } => {
    const opener = openers[index];
    if (opener === "ONE_OF") {
      let last = index;
      while (last < links.length && (links[last]!.kind === "AND" || links[last]!.kind === "OR" || links[last]!.kind === "COMMA")) last += 1;
      return { node: groupNode("ANY_OF", nodes.slice(index, last + 1), evidenceId), last };
    }
    if (opener === "BOTH") {
      let last = index;
      while (last < links.length && (links[last]!.kind === "AND" || (links[last]!.kind === "COMMA" && last + 1 < links.length && links[last + 1]!.kind === "AND"))) last += 1;
      return { node: groupNode("ALL_OF", nodes.slice(index, last + 1), evidenceId), last };
    }
    if (opener === "EITHER") {
      const members: Node[] = [nodes[index]!];
      let last = index;
      while (last < links.length && (links[last]!.kind === "OR" || (links[last]!.kind === "COMMA" && last + 1 < links.length && links[last + 1]!.kind === "OR"))) {
        const nested = openers[last + 1] === "BOTH" ? unit(last + 1) : { node: nodes[last + 1]!, last: last + 1 };
        members.push(nested.node);
        last = nested.last;
      }
      return { node: groupNode("ANY_OF", members, evidenceId), last };
    }
    return { node: nodes[index]!, last: index };
  };
  for (let index = 0; index < nodes.length; ) {
    const next = unit(index);
    units.push(next);
    index = next.last + 1;
  }
  const top = units.slice(0, -1).map((item) => links[item.last]!);
  const unitNodes = units.map((item) => item.node);
  return combine(unitNodes, top, evidenceId);
}

function combine(nodes: Node[], links: Link[], evidenceId: string): Node {
  if (nodes.length === 1) return nodes[0]!;
  const splitAt = (predicate: (link: Link) => boolean, outer: "ALL_OF" | "ANY_OF"): Node => {
    const parts: Array<{ nodes: Node[]; links: Link[] }> = [{ nodes: [nodes[0]!], links: [] }];
    links.forEach((link, index) => {
      if (predicate(link)) parts.push({ nodes: [nodes[index + 1]!], links: [] });
      else {
        parts[parts.length - 1]!.links.push(link);
        parts[parts.length - 1]!.nodes.push(nodes[index + 1]!);
      }
    });
    return groupNode(outer, parts.map((part) => combine(part.nodes, part.links, evidenceId)), evidenceId);
  };
  // The loosest connectors first: "alternatively", then "as well as /
  // together with / plus".
  if (links.some((link) => link.kind === "STRONG_OR")) return splitAt((link) => link.kind === "STRONG_OR", "ANY_OF");
  if (links.some((link) => link.kind === "STRONG_AND")) return splitAt((link) => link.kind === "STRONG_AND", "ALL_OF");
  const kinds = new Set(links.map((link) => link.kind).filter((kind) => kind !== "COMMA"));
  if (kinds.has("UNKNOWN")) return { type: "UNCERTAIN", reason: "UNPARSED", readings: [groupNode("ALL_OF", nodes, evidenceId), groupNode("ANY_OF", nodes, evidenceId)], evidenceIds: [evidenceId] };
  if (!kinds.has("OR")) return groupNode("ALL_OF", nodes, evidenceId);
  if (!kinds.has("AND")) return groupNode("ANY_OF", nodes, evidenceId);
  // A comma before every connector of one kind and none before the other
  // separates the groups ("English and German, or French").
  for (const kind of ["OR", "AND"] as const) {
    const other = kind === "OR" ? "AND" : "OR";
    if (links.filter((link) => link.kind === kind).every((link) => link.comma) && links.filter((link) => link.kind === other).every((link) => !link.comma)) {
      return splitAt((link) => link.kind === kind, kind === "OR" ? "ANY_OF" : "ALL_OF");
    }
  }
  return { type: "UNCERTAIN", reason: "UNPARSED", readings: [splitAt((link) => link.kind === "OR", "ANY_OF"), splitAt((link) => link.kind === "AND", "ALL_OF")], evidenceIds: [evidenceId] };
}

// --- the sentence ---------------------------------------------------------------------
export function interpretSentence(sentence: string, context: SentenceContext): SentenceReading {
  const { locale, evidenceId } = context;
  const notes: Note[] = [];
  const allMentions = locale.mentions(sentence);
  if (!allMentions.length) return { node: null, notes };
  // "Fluency in English, an additional language such as Spanish is a strong
  // advantage": the general phrase starts a statement of its own.
  if (locale.english) {
    const general = generalLanguagePhrase.exec(sentence);
    if (general && general.index > 0 && locale.mentions(sentence.slice(0, general.index)).some((mention) => mention.code)) {
      const head = interpretSentence(sentence.slice(0, general.index), context);
      const tail = interpretSentence(sentence.slice(general.index).replace(/^[\s,–—-]+/u, ""), context);
      const nodes = [head.node, tail.node].filter((node): node is Node => node !== null);
      return { node: nodes.length ? groupNode("ALL_OF", nodes, evidenceId) : null, notes: [...head.notes, ...tail.notes] };
    }
  }
  // Conditions are kept for display only.
  const conditions = conditionsIn(sentence, locale, evidenceId);
  const mentions = allMentions;
  const note = (mention: Mention, kind: Note["kind"], reason: string) => {
    if (mention.code) notes.push({ kind, language: mention.code, reason, evidenceId });
  };
  const subject = sentence.replace(/^[\s\-•*·–]+/, "");
  const parentheses = [...sentence.matchAll(/\(([^()]*)\)/g)].map((match) => ({ start: match.index ?? 0, end: (match.index ?? 0) + match[0].length, content: match[1]! }));
  // A parenthetical that elaborates a language word or a language name
  // ("additional languages (German, Spanish)", "English (and German)") and
  // holds only a list of languages: its members are qualifications.
  const elaborates = (start: number) => {
    const window = sentence.slice(Math.max(0, start - 40), start);
    if (/\blanguages?\b[^()]*$/iu.test(window)) return true;
    return mentions.some((mention) => mention.end <= start && start - mention.end <= 40 && /^[\p{L}\s]*$/u.test(sentence.slice(mention.end, start)));
  };
  let members: Member[] = mentions.map((mention, index) => {
    const paren = parentheses.find((item) => mention.start > item.start && mention.end < item.end);
    const role = paren && elaborates(paren.start) && languageListLine(paren.content, locale) ? "SKILL" : roleOf(sentence, mentions, index, locale);
    return { mention, role, attached: "", ownStrength: null };
  });
  for (const member of members) {
    if (member.role === "INCIDENTAL") note(member.mention, "NATIONALITY_OR_GEOGRAPHY", `"${member.mention.text}" names a market, customers, an organization, a product or a benefit, not a language the candidate uses`);
  }
  // The medium of a duty in a language the sentence already requires as a
  // skill is the same requirement.
  members = members.filter((member) => member.role !== "MEDIUM" || !members.some((other) => other.role === "SKILL" && other.mention.code === member.mention.code));
  members = members.filter((member) => member.role !== "INCIDENTAL");
  if (!members.length) return { node: null, notes };

  // Working text: parentheticals handled per member. A speaker phrase naming
  // other people is set aside whole, so its level words ("with native English
  // speakers") never attach to the applicant's qualification.
  let work = sentence;
  if (/speaker/iu.test(sentence)) {
    for (const index of mentions.keys()) {
      const span = othersSpeakerSpan(sentence, mentions, index, locale);
      if (span) work = blank(work, span.start, span.end);
    }
  }
  const statements: Node[] = [];
  // Parentheticals: with a member inside, an embedded statement of its own,
  // with the strength of the statement it stands in; without one, right
  // after a member, that member's own wording.
  const bounds = [0, ...spans(locale.contrast, sentence).flatMap((item) => [item.start, item.end]), sentence.length];
  for (const paren of parentheses) {
    const { start, end } = paren;
    const inside = members.filter((member) => member.mention.start >= start && member.mention.end <= end);
    if (inside.length) {
      const position = bounds.findIndex((bound, index) => index % 2 === 0 && start >= bound && start < bounds[index + 1]!);
      const segment = position >= 0 ? blank(sentence, start, end).slice(bounds[position]!, bounds[position + 1]!) : "";
      const { classes } = strengthClasses(segment, locale);
      const inherited: RequirementStrength | undefined =
        classes.length === 1 ? classes[0]! : classes.length > 1 && !classes.includes("REQUIRED") ? (classes.includes("PREFERRED") ? "PREFERRED" : classes.includes("OPTIONAL") ? "OPTIONAL" : "NOT_REQUIRED") : undefined;
      const embedded = interpretSentence(paren.content, { ...context, ...(inherited ? { inherited } : {}) });
      if (embedded.node) statements.push(embedded.node);
      notes.push(...embedded.notes);
      members = members.filter((member) => !inside.includes(member));
      work = blank(work, start, end);
      continue;
    }
    const owner = [...members].reverse().find((member) => member.mention.end <= start);
    if (owner && sharedSetOff(sentence, mentions, owner.mention, paren.content, locale)) continue;
    if (owner && !/[,;]|\b(?:and|or)\b/iu.test(sentence.slice(owner.mention.end, start)) && sentence.slice(owner.mention.end, start).trim().split(/\s+/).filter(Boolean).length <= 4) {
      owner.attached += ` ${paren.content}`;
      const own = strengthClasses(paren.content, locale).classes;
      if (own.length === 1) owner.ownStrength = own[0]!;
      work = blank(work, start, end);
    }
  }
  // A member set off with its own strength adverb ("and ideally German").
  for (const member of members) {
    const before = work.slice(0, member.mention.start);
    const adverb = find(locale.memberAdverb, before);
    if (adverb && /[,(]|\b(?:and|or)\b\s*\S*\s*$/iu.test(before.slice(Math.max(0, adverb.index - 8), adverb.index + adverb[0].length + 1))) {
      const own = strengthClasses(adverb[0], locale).classes;
      if (own.length === 1) {
        member.ownStrength = own[0]!;
        work = blank(work, adverb.index, adverb.index + adverb[0].length);
      }
    }
  }
  if (!members.length) return { node: statements.length ? groupNode("ALL_OF", statements, evidenceId) : null, notes };
  // Two aligned texts: `plain` for reading a member's wording (levels,
  // modality), `work` with connectors inside level and modality phrases
  // masked, for structure (links between members, clause limits).
  const plain = work;
  work = maskPhraseConnectors(work, locale);

  // Clauses: hard separators, and a connector between two members when both
  // sides carry their own predicate.
  const clauses: Clause[] = [];
  let current: Clause = { start: 0, end: sentence.length, members: [members[0]!], join: "AND" };
  for (let index = 1; index < members.length; index += 1) {
    const left = members[index - 1]!;
    const right = members[index]!;
    const gap = work.slice(left.mention.end, right.mention.start);
    const hard = spans(locale.contrast, gap);
    // The right side runs to the next hard separator: its own predicate may
    // follow a list ("…, and German or French is a plus").
    const restAll = work.slice(right.mention.start);
    const nextHard = spans(locale.contrast, restAll)[0];
    const rightRest = nextHard ? restAll.slice(0, nextHard.start) : restAll;
    const rightOwn = strengthClasses(rightRest, locale).classes.length > 0 || right.ownStrength !== null;
    const gapCue = strengthClasses(gap, locale).classes.length > 0;
    let cut: { start: number; end: number; join: "AND" | "OR" } | null = null;
    if (hard.length) cut = { start: left.mention.end + hard[hard.length - 1]!.start, end: left.mention.end + hard[hard.length - 1]!.end, join: "AND" };
    else if (gapCue && rightOwn && right.ownStrength === null) {
      const connectors = [...spans(locale.or, gap).map((item) => ({ ...item, join: "OR" as const })), ...spans(/,/g, gap).map((item) => ({ ...item, join: "AND" as const })), ...spans(locale.and, gap).map((item) => ({ ...item, join: "AND" as const })), ...spans(locale.strongAnd, gap).map((item) => ({ ...item, join: "AND" as const }))].sort((a, b) => a.start - b.start);
      const cue = Math.max(...[locale.required, locale.preferred, locale.notRequired, locale.optional].flatMap((pattern) => spans(pattern, gap).map((item) => item.end)), -1);
      const after = connectors.filter((item) => item.start >= cue);
      const chosen = after.find((item) => item.join === "OR") ?? after[after.length - 1];
      if (chosen) cut = { start: left.mention.end + chosen.start, end: left.mention.end + chosen.end, join: chosen.join };
    }
    if (cut) {
      current.end = cut.start;
      clauses.push(current);
      current = { start: cut.end, end: sentence.length, members: [right], join: cut.join };
    } else current.members.push(right);
  }
  // A semicolon followed by a statement with its own strength and no
  // language ("Fluency in English and Spanish and/or Portuguese; both is a
  // plus") ends the statement before it.
  const semicolon = work.indexOf(";", current.members[current.members.length - 1]!.mention.end);
  if (semicolon >= 0 && semicolon < current.end) {
    const rest = work.slice(semicolon + 1);
    if (strengthClasses(rest, locale).classes.length && !predicateStart.test(rest) && !locale.mentions(rest).length) current.end = semicolon;
  }
  clauses.push(current);

  // Strength per clause.
  const clauseStrength = clauses.map((clause) => {
    let text = work.slice(clause.start, clause.end);
    for (const member of clause.members) text = blank(text, member.mention.start - clause.start, member.mention.end - clause.start);
    return { ...strengthClasses(text, locale), elliptical: find(locale.copulaEnd, text) };
  });
  const resolvedStrength = clauses.map((clause, index): RequirementStrength | "AMBIGUOUS" | null => {
    const { classes, hedged, elliptical } = clauseStrength[index]!;
    if (hedged) return "AMBIGUOUS";
    if (classes.length === 1) return classes[0]!;
    // Only non-mandatory classes ("helpful but not required", "preferred
    // but not required"): not mandatory either way; the preference is kept.
    if (classes.length > 1 && !classes.includes("REQUIRED")) return classes.includes("PREFERRED") ? "PREFERRED" : classes.includes("OPTIONAL") ? "OPTIONAL" : "NOT_REQUIRED";
    if (classes.length > 1) return "AMBIGUOUS";
    if (elliptical) {
      // "…, but English is." / "…, but German is not.": the predicate of the
      // contrasted clause, with this clause's own polarity.
      const parallel = clauseStrength.map((item, other) => ({ item, other })).find(({ item, other }) => other !== index && item.classes.length === 1);
      if (parallel) {
        const base = parallel.item.classes[0]!;
        const negative = !!elliptical[1];
        if (negative) return base === "NOT_REQUIRED" ? "REQUIRED" : "NOT_REQUIRED";
        return base === "NOT_REQUIRED" ? "REQUIRED" : base;
      }
    }
    return null;
  });

  const labelled = test(locale.labelledList, subject);
  const sectionDefault: RequirementStrength | null = context.inherited ?? (labelled ? "REQUIRED" : context.section === "REQUIREMENTS" ? "REQUIRED" : context.section === "PREFERRED" ? "PREFERRED" : null);
  // Without a stated strength, a mention in a benefits, company, legal or
  // responsibilities section is no requirement (D4, December 17, 2026).
  const incidentalSection = context.section === "BENEFITS" || context.section === "COMPANY" || context.section === "LEGAL" || context.section === "DUTIES";
  // A condition applies to the clause it stands in (or the only clause).
  const clauseNodes: Array<{ node: Node; join: "AND" | "OR" }> = [];
  clauses.forEach((clause, clauseIndex) => {
    // The segment (between semicolons) a condition stands in scopes the
    // members of that segment.
    const segment = (position: number) => (sentence.slice(0, position).match(/;/g) ?? []).length;
    const own = conditions.filter((span) => clause.members.some((member) => segment(member.mention.start) === segment(span.start)));
    const condition = own[0]?.condition ?? null;
    const kind = { roleWorking: locale.english && roleWorkingLanguage.test(sentence) };
    const node = buildClause(clause, work, plain, resolvedStrength[clauseIndex]!, sectionDefault, labelled, incidentalSection, condition, context, kind);
    if (node) clauseNodes.push({ node, join: clause.join });
  });
  // Clauses are simultaneous statements, except where an "or" joins two
  // complete clauses ("French is required or German is required").
  const folded: Node[] = [];
  for (const item of clauseNodes) {
    if (item.join === "OR" && folded.length) folded.push({ type: "ANY_OF", children: [folded.pop()!, item.node], evidenceIds: [evidenceId] });
    else folded.push(item.node);
  }
  statements.push(...folded);
  if (!statements.length) return { node: null, notes };
  return { node: groupNode("ALL_OF", withoutUnstatedDuplicates(statements), evidenceId), notes };
}

// Within one sentence, a mention of a language with no stated level next to
// a requirement for the same language that states one (same strength,
// modality and condition) is that requirement, not a second one ("We work in
// English, so fluent English is required").
function withoutUnstatedDuplicates(statements: Node[]): Node[] {
  const flat = statements.flatMap((node) => (node.type === "ALL_OF" ? node.children : [node]));
  const leaves = flat.filter((node): node is Leaf => node.type === "LANGUAGE");
  const key = (leaf: Leaf) => `${leaf.language}|${leaf.strength}|${leaf.modality}|${leaf.condition?.text ?? "-"}`;
  const subsumed = new Set(leaves.filter((leaf) => leaf.proficiency.source === "UNSPECIFIED" && !leaf.proficiencyAlternatives && leaves.some((other) => other !== leaf && key(other) === key(leaf) && other.proficiency.source !== "UNSPECIFIED")));
  if (!subsumed.size) return statements;
  return statements.flatMap((node): Node[] => {
    if (node.type === "LANGUAGE") return subsumed.has(node) ? [] : [node];
    if (node.type === "ALL_OF") {
      const children = node.children.filter((child) => !(child.type === "LANGUAGE" && subsumed.has(child)));
      return children.length === 0 ? [] : children.length === 1 ? [children[0]!] : [{ ...node, children }];
    }
    return [node];
  });
}

function buildClause(
  clause: Clause,
  work: string,
  plain: string,
  strength: RequirementStrength | "AMBIGUOUS" | null,
  sectionDefault: RequirementStrength | null,
  labelled: boolean,
  incidentalSection: boolean,
  condition: Condition | null,
  context: SentenceContext,
  kind: { roleWorking: boolean },
): Node | null {
  const { locale, evidenceId } = context;
  // Substitution: "…, or B is accepted instead of A" — B is an alternative to
  // the requirement for A stated earlier in the clause.
  const substitutions: Array<{ replaced: Member; substitute: Member }> = [];
  let members = clause.members;
  for (let index = 2; index < members.length; index += 1) {
    const repeated = members[index]!;
    const substitute = members[index - 1]!;
    const before = work.slice(substitute.mention.end, repeated.mention.start);
    if (!/\b(?:instead\s+of|in\s+place\s+of|as\s+an?\s+alternative\s+to|rather\s+than)\s*$/iu.test(before)) continue;
    const replaced = members.slice(0, index - 1).find((member) => member.mention.code !== null && member.mention.code === repeated.mention.code);
    if (replaced && substitute.mention.code !== null) substitutions.push({ replaced, substitute });
  }
  if (substitutions.length) {
    const removed = new Set(substitutions.flatMap((item) => [item.substitute, members[members.indexOf(item.substitute) + 1]!]));
    const substituteNodes = substitutions.map((item) => {
      const position = members.indexOf(item.substitute);
      const gapBefore = work.slice(members[position - 1]!.mention.end, item.substitute.mention.start);
      const cutAt = Math.max(...[...spans(locale.or, gapBefore), ...spans(/,/g, gapBefore)].map((match) => match.end), 0);
      const window = plain.slice(members[position - 1]!.mention.end + cutAt, members[position + 1]!.mention.start);
      const levels = levelsIn(window, locale);
      const [first, ...alternatives] = levels.length ? levels : [unspecified()];
      return {
        replaced: item.replaced,
        node: {
          type: "LANGUAGE",
          language: item.substitute.mention.code!,
          strength: strength === "AMBIGUOUS" || strength === null ? (sectionDefault ?? "REQUIRED") : strength,
          basis: "EXPLICIT",
          proficiency: first!,
          ...(alternatives.length ? { proficiencyAlternatives: alternatives } : {}),
          modality: modalityIn(window, locale) ?? "ANY",
          condition,
          evidenceIds: [evidenceId],
        } as Leaf,
        limit: members[position - 1]!.mention.end + cutAt - (spans(locale.or, gapBefore).length ? 0 : 0),
      };
    });
    members = members.filter((member) => !removed.has(member));
    const built = buildClause({ ...clause, members, end: Math.min(clause.end, ...substituteNodes.map((item) => item.limit)) }, work, plain, strength, sectionDefault, labelled, incidentalSection, condition, context, kind);
    if (!built) return null;
    const replace = (node: Node): Node => {
      if (node.type === "LANGUAGE") {
        const match = substituteNodes.find((item) => item.replaced.mention.code === node.language);
        return match ? { type: "ANY_OF", children: [node, match.node], evidenceIds: [evidenceId] } : node;
      }
      if (node.type === "UNCERTAIN") return { ...node, readings: node.readings.map(replace) };
      return { ...node, children: node.children.map(replace) };
    };
    return replace(built);
  }
  const n = members.length;
  const gaps = members.slice(1).map((member, index) => work.slice(members[index]!.mention.end, member.mention.start));
  // Split a gap at its last connector or comma: the left part is the previous
  // member's own wording, the right part the next member's.
  const cutOf = (gap: string, offset: number) => {
    const withSpan = qualifiedWith(gap, locale);
    const all = [...spans(/,/g, gap), ...spans(locale.and, gap), ...spans(locale.or, gap), ...spans(locale.strongAnd, gap), ...spans(locale.strongOr, gap), ...spans(locale.contrast, gap), ...(withSpan ? [withSpan] : [])].sort((a, b) => a.end - b.end);
    const last = all[all.length - 1];
    const original = plain.slice(offset, offset + gap.length);
    return last ? { left: original.slice(0, last.start), right: original.slice(last.end) } : { left: original, right: "" };
  };
  const cuts = gaps.map((gap, index) => cutOf(gap, members[index]!.mention.end));
  const pre = plain.slice(clause.start, members[0]!.mention.start);
  const tail = plain.slice(members[n - 1]!.mention.end, clause.end);
  // List segments: members whose gap holds no predicate (no strength cue,
  // copula or strong connector) share wording stated before or after them.
  const linked = gaps.map((gap, index) => !strengthClasses(gap, locale).classes.length && !test(locale.copula, gap) && !test(locale.strongAnd, gap) && !test(locale.strongOr, gap) && members[index]!.ownStrength === null && members[index + 1]!.ownStrength === null);
  const segmentOf: number[] = [0];
  for (let index = 1; index < n; index += 1) segmentOf.push(linked[index - 1] ? segmentOf[index - 1]! : segmentOf[index - 1]! + 1);
  const firstSegment = segmentOf[0]!;
  const lastSegment = segmentOf[n - 1]!;
  const preLevels = levelsIn(pre, locale);
  const preModality = modalityIn(pre, locale);
  const tailLevels = levelsIn(tail, locale);
  const distributive = locale.english ? /\b(?:both|each|all)\s+(?:at\s+)?(?:an?\s+)?(?:minimum\s+(?:of\s+)?)?/iu.exec(tail) : null;
  const lastAttached = members[n - 1]!.attached;
  const attachedDistributive = locale.english && n > 1 && /\b(?:both|each|all)\b/iu.test(lastAttached) ? levelsIn(lastAttached, locale) : [];
  const distributiveLevels = attachedDistributive.length ? attachedDistributive : distributive ? levelsIn(tail.slice(distributive.index), locale) : [];
  const setOffTail = /^\s*[,(]\s*(?:both\s+)?/u.test(tail) ? tail.replace(/^\s*[,(]/, "").split(/[,)]/)[0] ?? "" : "";
  const tailModality = setOffTail ? modalityIn(setOffTail, locale) : null;
  const parenSetOffLevels = /^\s*\(/u.test(tail) ? levelsIn(setOffTail, locale).filter((level) => level.source === "EMPLOYER_TERM" || level.source === "NATIVE_CATEGORY") : [];

  const nodes: Node[] = [];
  const openers: Array<"EITHER" | "BOTH" | "ONE_OF" | null> = [];
  members.forEach((member, index) => {
    const ownPre = index === 0 ? (n === 1 ? pre : "") : cuts[index - 1]!.right;
    // A set-off phrase after a list (", written and spoken,") is shared by
    // the list, not the last member's own modifier.
    const ownPost = index === n - 1 ? (n > 1 && setOffTail ? tail.replace(setOffTail, " ") : tail) : cuts[index]!.left;
    const own = `${ownPre} ${ownPost} ${member.attached}`;
    const ownForLevels = index === n - 1 ? `${ownPre} ${tail} ${member.attached}` : own;
    const opening = index === 0 ? pre : cuts[index - 1]!.right;
    const openerText = opening.replace(/\s+$/, "");
    openers.push(
      test(locale.oneOf, openerText.slice(-24)) && /(?:of)\s*$/iu.test(openerText)
        ? "ONE_OF"
        : find(new RegExp(`${locale.either.source}\\s*$`, "iu"), openerText)
          ? "EITHER"
          : find(new RegExp(`${locale.both.source}\\s*$`, "iu"), openerText)
            ? "BOTH"
            : null,
    );
    // Strength.
    let memberStrength: RequirementStrength | "AMBIGUOUS" | null = member.ownStrength ?? strength;
    // The kind of statement (display): a labelled list, the role's working
    // language, or an explicit statement. For a counterpart, a strength taken
    // only from a heading is marked (the comparison reads it).
    let basis: Leaf["basis"] = labelled ? "LABELLED_LIST" : member.role === "MEDIUM" && kind.roleWorking ? "ROLE_WORKING_LANGUAGE" : "EXPLICIT";
    if (memberStrength === null) {
      if (member.role === "MEDIUM") memberStrength = "REQUIRED";
      else if (member.role === "VOCABULARY" && !sectionDefault) return;
      else if (sectionDefault) {
        memberStrength = sectionDefault;
        if (!labelled && !locale.english) basis = "SECTION_DEFAULT";
      } else if (incidentalSection) return;
      else memberStrength = "AMBIGUOUS";
    }
    // Level and modality: the member's own wording first, then wording its
    // list shares (stated before the list; after it, a level word, a native
    // category, an explicit "both/each at" or a set-off modality; a scale
    // level after an unmarked list belongs to the last member only).
    const ownLevels = levelsIn(ownForLevels, locale);
    const ownModality = modalityIn(own, locale);
    let levels = ownLevels;
    const setOff = member.ownStrength !== null;
    if (!levels.length && n > 1 && !ownModality && !setOff) {
      if (segmentOf[index] === firstSegment && preLevels.length && index > 0) levels = preLevels;
      else if (segmentOf[index] === lastSegment && index < n - 1) {
        if (distributiveLevels.length) levels = distributiveLevels;
        else if (attachedDistributive.length) levels = attachedDistributive;
        else if (tailLevels.length && tailLevels.every((level) => level.source === "EMPLOYER_TERM" || level.source === "NATIVE_CATEGORY")) levels = tailLevels;
      }
    }
    if (index === 0 && n > 1 && !ownLevels.length && preLevels.length) levels = preLevels;
    // A level in a parenthetical set off after the list qualifies the whole
    // list ("… skills in English and German (fluency required)") and governs
    // its members, as it governs the last one (December 18, 2026).
    if (n > 1 && !ownLevels.length && !setOff && segmentOf[index] === lastSegment && parenSetOffLevels.length) levels = parenSetOffLevels;
    let modality = ownModality;
    if (!modality && n > 1 && !setOff) {
      if (segmentOf[index] === firstSegment && preModality) modality = preModality;
      else if (segmentOf[index] === lastSegment && tailModality) modality = tailModality;
    }
    if (!modality && index === n - 1 && tailModality) modality = tailModality;
    // Fail-closed for bounded foreign lexicons: wording in the member's own
    // phrase the lexicon does not know is an unresolved level.
    const unknownWording = !locale.english && member.mention.code !== null && unknownWords(n === 1 ? `${pre} ${tail}` : own, locale);
    const build = (value: RequirementStrength): Node => {
      if (member.mention.code === null) return { type: "UNCERTAIN", reason: "UNNAMED_LANGUAGE", readings: [], ...(value === "REQUIRED" ? {} : { strength: value }), evidenceIds: [evidenceId] };
      const [first, ...alternatives] = levels.length ? levels : [unspecified()];
      const leaf: Leaf = {
        type: "LANGUAGE",
        language: member.mention.code,
        strength: value,
        basis,
        proficiency: first!,
        ...(alternatives.length ? { proficiencyAlternatives: alternatives } : {}),
        modality: modality ?? "ANY",
        condition,
        evidenceIds: [evidenceId],
      };
      if (unknownWording || !context.locale.bounded) return { type: "UNCERTAIN", reason: "UNRESOLVED", readings: [{ ...leaf, proficiency: unspecified(), proficiencyAlternatives: undefined }], evidenceIds: [evidenceId] };
      return leaf;
    };
    if (memberStrength === "AMBIGUOUS") nodes.push({ type: "UNCERTAIN", reason: "AMBIGUOUS_STRENGTH", readings: [build("REQUIRED"), build("PREFERRED")], evidenceIds: [evidenceId] });
    else nodes.push(build(memberStrength));
  });
  if (!nodes.length) return null;
  if (nodes.length !== n) return groupNode("ALL_OF", nodes.map((node) => node), evidenceId);
  // "Speakers of A, B and C" for separate language projects: one of them.
  if (locale.english && n > 1 && /\bspeakers?\s+of\s*$/iu.test(pre)) return groupNode("ANY_OF", nodes, evidenceId);
  return coordinate(nodes, gaps.map((gap) => linkOf(gap, locale)), openers, evidenceId);
}

function unknownWords(window: string, locale: Locale): boolean {
  let rest = window;
  for (const pattern of [locale.notRequired, ...locale.levels.map((level) => level.pattern), locale.bothModality, locale.written, locale.spoken, locale.required, locale.preferred, locale.optional, locale.and, locale.or, locale.copula, locale.neutral]) {
    for (const match of spans(pattern, rest)) rest = blank(rest, match.start, match.end);
  }
  return /\p{L}{2,}/u.test(rest.replace(/_+/g, " "));
}
