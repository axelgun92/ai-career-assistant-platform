// The constituent interpreter of the restructured language requirement
// reader (reader `language-requirements/5`, December 2026; K1 option 2 with
// the fail-closed principle). One implementation for the English version and
// for every complete counterpart a bounded foreign lexicon covers: each
// sentence becomes the shared representation (LanguageRequirementNode with
// level alternatives, condition scope and unresolved dimensions).
//
// Mechanisms (LANGUAGE_READER_VERIFICATION_DESIGN.md; architecture
// investigation R1–R8):
// - mention roles (R2): a language name is a skill the candidate uses, the
//   medium of a duty, a speaker population served, or an incidental
//   modifier (a market, customers, a team, a law, a product, a benefit, a
//   word's origin); only the first three can be requirements;
// - conditions (R4): a conditional clause is set apart before anything else
//   is read; its scope is a canonical target when the bounded target lexicon
//   establishes one, otherwise its own clause in order (never invented);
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
import { regionTargets, type LevelPattern, type Locale, type Mention, type SectionType } from "./language-lexicon";

type Leaf = Extract<LanguageRequirementNode, { type: "LANGUAGE" }>;
type Node = LanguageRequirementNode;
type Note = AssessedLanguageRequirements["notes"][number];
type Role = "SKILL" | "MEDIUM" | "POPULATION" | "INCIDENTAL";

export interface SentenceContext {
  locale: Locale & { bounded: boolean };
  section: SectionType;
  evidenceId: string;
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
      const level = matched.toUpperCase().replace(/^PRE-?A1$/, "PRE_A1");
      // A scale value outside the scale ("C1+") is never compared as if it
      // were a level: it is stated but unmapped (fail-closed).
      if (!proficiencyAxis.CEFR[level]) return { ...unspecified(), stated: matched, source: "EMPLOYER_TERM", term: matched, mapping: "UNMAPPED" };
      return { stated: matched, source: "SCALE", scale: "CEFR", level, term: null, context: null, minimum, axis: proficiencyAxis.CEFR[level] ?? null, mapping: "APPROXIMATE" };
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
  if (test(locale.bothModality, text)) return "BOTH";
  const written = test(locale.written, text);
  const spoken = test(locale.spoken, text);
  if (written && spoken) return "BOTH";
  return written ? "WRITTEN" : spoken ? "SPOKEN" : null;
}

// --- conditions -----------------------------------------------------------------
interface ConditionSpan {
  start: number;
  end: number;
  condition: Condition;
  // False for an assignment the sentence itself names as possible ("you may
  // be assigned German-speaking customers"): the population it names is the
  // requirement the condition scopes, not a target set apart.
  exclusive: boolean;
}
const assignmentWord = /\b(?:assign\w*|allocat\w*|placed|territor\w*|markets?|regions?|accounts?|portfolio)\b/iu;
// English "when"/"whenever"/"where" wording that does not restrict when a
// requirement applies.
function notACondition(word: string, before: string, text: string): boolean {
  // An emphasis on an unconditional requirement.
  if (/\b(?:especially|particularly|notably|including|even|mainly|mostly|primarily|chiefly|above\s+all|for\s+example|e\.g\.)\s*,?\s*$/iu.test(before)) return true;
  // The start of employment, not a circumstance of the work.
  if (/^when(?:ever)?\s+(?:you\s+)?(?:join|start|begin|arrive|are\s+hired|get\s+hired|first\s+start)\b/iu.test(text)) return true;
  // "Where" restricts a requirement only as a leading clause ("Where
  // required, …"); after a word it is relative ("a team where", "markets
  // where").
  if (word === "where" && before.trim() !== "" && !/[,;:]\s*$/.test(before)) return true;
  // A time expression ("at a time when", "the day when").
  if (word === "when" && /\b(?:time|times|day|days|moment|period|year|years)\s*$/iu.test(before)) return true;
  return false;
}

function normalizedClause(text: string, locale: Locale): string {
  const cleaned = text
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
  const lead = find(locale.conditional, cleaned);
  return lead && lead.index === 0 ? cleaned.slice(lead[0].length).trim() : cleaned;
}

function targetsIn(text: string, locale: Locale): string[] {
  const targets = new Set<string>();
  for (const [pattern, target] of regionTargets) if (test(pattern, text)) targets.add(target);
  for (const match of text.matchAll(/([\p{L}]+)-speaking\b/gu)) {
    const mentions = locale.mentions(match[1]!);
    if (mentions[0]?.code) targets.add(`population:${mentions[0].code}-speaking`);
  }
  if (!targets.size) for (const [pattern, target] of locale.countries) if (test(pattern, text.replace(/[\p{L}]+-speaking/gu, " "))) targets.add(target);
  return [...targets].sort();
}

function conditionsIn(sentence: string, locale: Locale, evidenceId: string): ConditionSpan[] {
  const found: ConditionSpan[] = [];
  const make = (start: number, end: number, negated: boolean) => {
    const text = sentence.slice(start, end).replace(/^[\s,;]+|[\s,;.]+$/g, "");
    const targets = targetsIn(text, locale);
    const established = targets.length > 0;
    const scope = established
      ? { target: targets.join("|"), kind: "ASSIGNMENT" as const, negated, established: true }
      : { target: normalizedClause(text, locale) || "?", kind: "OTHER" as const, negated, established: false };
    found.push({ start, end, condition: { text: text.slice(0, 200), kind: scope.kind, sourceApplicability: "UNDETERMINED", evidenceId, scope }, exclusive });
  };
  let exclusive = true;
  // "You may (occasionally) be assigned X": the assignment is the condition.
  const assigned = /\bmay\s+(?:occasionally\s+|sometimes\s+|also\s+)?be\s+assigned\b/iu.exec(sentence);
  if (locale.english && assigned) {
    const stop = sentence.indexOf(";", assigned.index);
    exclusive = false;
    make(assigned.index, stop >= 0 ? stop : sentence.length, false);
    exclusive = true;
  }
  for (const cue of spans(locale.conditional, sentence)) {
    if (found.some((span) => cue.start >= span.start && cue.start < span.end)) continue;
    const before = sentence.slice(0, cue.start);
    // English "when"/"where" are conditions only with an assignment or a scope.
    const word = cue.text.toLowerCase();
    // The clause runs to the next comma or semicolon, or to the next strength
    // cue (a condition in the middle of a statement), or to the end.
    const after = sentence.slice(cue.end);
    const stops = [after.search(/[;,]/), ...[locale.required, locale.preferred, locale.notRequired, locale.optional].map((pattern) => find(pattern, after)?.index ?? -1)].filter((index) => index >= 0);
    // A condition placed first runs to its comma; one placed after the
    // requirement runs to the end of the sentence (or a semicolon).
    const leading = before.trim() === "" || /[,;:]\s*$/.test(before);
    const end = leading ? cue.end + (stops.length ? Math.min(...stops) : after.length) : cue.end + (after.search(/;/) >= 0 ? after.search(/;/) : stops.length ? Math.min(...stops.filter((stop) => stop > 0), after.length) : after.length);
    const text = sentence.slice(cue.start, end);
    // "When"/"whenever"/"where" introduce a condition on the requirement's
    // applicability (P8 correction 3: "When leading onboarding sessions,
    // German is required" applies only if the role leads them), except where
    // the wording is not a condition: an emphasis on an unconditional
    // requirement ("especially when presenting"), the start of employment
    // ("when you join"), or a relative "where" after a noun ("markets where
    // German is spoken"). An assignment named in the clause is always a
    // condition.
    if (locale.english && (word === "when" || word === "where" || word === "whenever") && !assignmentWord.test(text) && notACondition(word, before, text)) continue;
    make(cue.start, end, test(locale.negatedConditional, cue.text));
  }
  // "For the DACH market, German is required": a scope phrase naming a
  // target from the bounded lexicon.
  if (locale.english) {
    for (const match of sentence.matchAll(/(?:^|[;:]\s*|,\s*)(for\s+(?:the\s+|our\s+)?([\p{L}][\p{L}-]*(?:\s+[\p{L}][\p{L}-]*)?)\s+(?:markets?|regions?|accounts?|customers?|clients?|territor(?:y|ies)))\s*,/giu)) {
      const start = (match.index ?? 0) + match[0].indexOf(match[1]!);
      const end = start + match[1]!.length;
      if (found.some((span) => start < span.end && end > span.start)) continue;
      if (!targetsIn(match[1]!, locale).length) continue;
      make(start, end, false);
    }
  }
  return found.sort((a, b) => a.start - b.start);
}

// --- mention roles (English; P2) --------------------------------------------------
const headOk = new Set(
  (
    "is are was were would will must should shall may can could be being at as to in on for with and or nor but both each plus also too either alternatively " +
    "together along alongside preferred required essential mandatory optional desirable beneficial necessary needed skills skill proficiency proficient fluency knowledge level levels " +
    "speaker speakers abilities ability communication native fluent written spoken verbal oral writing speaking reading working business a an nice ideally preferably highly strongly not would " +
    "language languages is."
  ).split(/\s+/),
);
const incidentalAfterLanguage = /^[\s-]*languages?\s+(?:classes|class|courses?|lessons?|workshops?|tuition|training|school|schools|arts|media|content|versions?|editions?|websites?|sites?|markets?|support|teachers?|tutoring|apps?|learning|exchange|programs?|programmes?)\b/iu;
const productBefore = /\b(?:available|offered|translated|localized|localised|published|supported|provided|launched|released)\s+(?:in|into)\s+(?:both\s+)?$/iu;
const skillBeforeIn = /\b(?:fluen(?:t|cy)|proficien(?:t|cy)|skills?|communicat\w*|work(?:ing)?|conduct\w*|native|competen\w*|comfortable|confident|literate|capable|ability\s+to\s+\w+|able\s+to\s+\w+)\s+(?:\w+\s+){0,2}in\s+(?:both\s+)?$/iu;
const dutyVerb =
  /\b(?:support\w*|serv(?:e|es|ing)|communicat\w*|work(?:s|ing)?\s+with|manag\w*|handl\w*|speak(?:s|ing)?\s+with|present\w*|engag\w*|onboard\w*|interact\w*|liais\w*|assist\w*|help\w*|advis\w*|own(?:s|ing)?|look\s+after|run(?:s|ning)?|lead(?:s|ing)?|deliver\w*|conduct\w*|hold(?:s|ing)?|train\w*|coach\w*|negotiat\w*|sell\w*|write|writing|respond\w*|answer\w*|work)\b/iu;
const companySubject = /^(?:we|we['’]re|we\s+are|our\s+(?:company|team|platform|product|business|customers|organi[sz]ation)|the\s+company|the\s+team)\b/iu;
const companyWorkingLanguage =
  /\b(?:our|the)\s+(?:company|team|organi[sz]ation|business|workplace|group|office)(?:['’]s)?\s+(?:working|official|corporate|internal|common|business)\s+language\b|\b(?:our\s+)?(?:working|official|corporate|company)\s+language\s+(?:is|at)\b|\bwe\s+are\s+an?\s+[\p{L}-]+-speaking\s+(?:company|team|organi[sz]ation|business|workplace)\b/iu;
const roleWorkingLanguage =
  /\b(?:this|the)\s+(?:role|position|job)\b[^.]*\b(?:conducted|performed|carried\s+out|done|operates?|operating|run)\b[^.]*\bin\b|\ball\s+(?:work|communication)\s+in\s+this\s+(?:role|position)\b|\byou\s+will\s+(?:work|communicate|operate)\s+(?:entirely\s+|exclusively\s+|daily\s+|primarily\s+|mainly\s+)?in\b/iu;
function companyLanguageStatement(sentence: string, locale: Locale): boolean {
  if (locale.english) return companyWorkingLanguage.test(sentence) && !roleWorkingLanguage.test(sentence);
  const rules = locale.companyLanguage;
  return !!rules && rules.working.test(sentence) && rules.company.test(sentence) && !rules.role.test(sentence);
}
const populationAfter = /^(?:-|\s+)speaking\s+(?:customers?|clients?|accounts?|users|partners|markets?|regions?|stakeholders|audiences?|countries|people|teams?|colleagues|communit(?:y|ies)|patients|students|parents|callers|merchants|buyers)\b/iu;

function roleOf(sentence: string, mentions: Mention[], index: number, locale: Locale): Role {
  const mention = mentions[index]!;
  if (mention.code === null) return "SKILL";
  if (!locale.english) {
    // A name next to a nationality, market or population noun modifies it.
    const before = /([\p{L}]+)\s*$/u.exec(sentence.slice(0, mention.start))?.[1] ?? "";
    const after = /^\s*([\p{L}]+)/u.exec(sentence.slice(mention.end))?.[1] ?? "";
    return test(locale.modifiedNouns, before) || test(locale.modifiedNouns, after) ? "INCIDENTAL" : "SKILL";
  }
  // The list this mention belongs to: members joined only by connectors.
  let last = index;
  while (last + 1 < mentions.length && /^[\s,]*(?:(?:and|or|and\/or|&)\s+)?$/iu.test(sentence.slice(mentions[last]!.end, mentions[last + 1]!.start))) last += 1;
  let first = index;
  while (first > 0 && /^[\s,]*(?:(?:and|or|and\/or|&)\s+)?$/iu.test(sentence.slice(mentions[first - 1]!.end, mentions[first]!.start))) first -= 1;
  const after = sentence.slice(mentions[last]!.end);
  const before = sentence.slice(0, mentions[first]!.start);
  if (populationAfter.test(after)) return "POPULATION";
  // A nationality adjective coordinated with another adjective that is not a
  // language ("a Dutch or Belgian company").
  const coordinated = /^\s*(?:and|or|&|\/)\s+(\p{Lu}[\p{L}-]*)/u.exec(after);
  if (coordinated && !locale.mentions(coordinated[1]!).some((item) => item.code)) return "INCIDENTAL";
  if (incidentalAfterLanguage.test(after)) return "INCIDENTAL";
  if (productBefore.test(before)) return "INCIDENTAL";
  if (/^[\s-]*languages?\b/iu.test(after)) return "SKILL";
  if (/\bin\s+(?:both\s+)?$/iu.test(before)) {
    if (roleWorkingLanguage.test(sentence)) return "MEDIUM";
    if (skillBeforeIn.test(before)) return "SKILL";
    if (dutyVerb.test(before)) return "MEDIUM";
  }
  const next = /^\s*([\p{L}][\p{L}\d+'’.-]*)/u.exec(after);
  if (!next || /^\s*[(,;:.!?/–—-]/u.test(after) || after.trim() === "") return "SKILL";
  const token = next[1]!.replace(/[.’'-]+$/u, "");
  const word = token.toLowerCase();
  // A verb, a cue, a level, a scale value or an adverb ("fluently") after
  // the name: the name is the head, a language used.
  if (headOk.has(word) || /^(?:pre-?a1|[abc][12]\+?)$/i.test(token) || /ly$/u.test(word)) return "SKILL";
  return "INCIDENTAL";
}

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
function linkOf(gap: string, locale: Locale): Link {
  const comma = gap.includes(",");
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
  for (const match of [...spans(locale.notRequired, rest), ...(locale.english ? spans(/\bno\s+(?:[\p{L}-]+\s+){0,3}(?:required|necessary|needed)\b/giu, rest) : [])]) {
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
  const conditions = conditionsIn(sentence, locale, evidenceId);
  const inCondition = (mention: Mention) => conditions.some((span) => span.exclusive && mention.start >= span.start && mention.end <= span.end);
  const mentions = allMentions.filter((mention) => !inCondition(mention));
  if (!mentions.length) return { node: null, notes };
  const note = (mention: Mention, kind: Note["kind"], reason: string) => {
    if (mention.code) notes.push({ kind, language: mention.code, reason, evidenceId });
  };
  // A company's working language is a note, never a requirement, in every
  // version (P8 correction 5) — unless the sentence itself states a
  // requirement ("…, so fluent English is required"), which is read as one.
  if (companyLanguageStatement(sentence, locale) && !strengthClasses(sentence, locale).classes.length) {
    for (const mention of mentions) note(mention, "COMPANY_WORKING_LANGUAGE", "company-level working language");
    return { node: null, notes };
  }
  const subject = sentence.replace(/^[\s\-•*·–]+/, "");
  let members: Member[] = mentions.map((mention, index) => ({ mention, role: roleOf(sentence, mentions, index, locale), attached: "", ownStrength: null }));
  for (const member of members) {
    if (member.role === "INCIDENTAL") note(member.mention, "NATIONALITY_OR_GEOGRAPHY", `"${member.mention.text}" names a market, customers, an organization, a product or a benefit, not a language the candidate uses`);
    if ((member.role === "POPULATION" || member.role === "MEDIUM") && companySubject.test(subject) && !roleWorkingLanguage.test(sentence)) {
      member.role = "INCIDENTAL";
      note(member.mention, "NATIONALITY_OR_GEOGRAPHY", "company context: a language-speaking population is not a candidate requirement");
    }
  }
  // A population served is a requirement only with a duty of this role
  // (approved R3), not past experience with it; an explicit medium ("… in
  // English") wins over it.
  const hasMedium = members.some((member) => member.role === "MEDIUM");
  const experienceFrame = /^(?:[\p{L}-]+\s+){0,3}?(?:experience|background|familiarity|track\s+record|exposure)\b/iu.test(subject);
  for (const member of members) {
    if (member.role === "POPULATION" && (hasMedium || experienceFrame || (!dutyVerb.test(sentence) && !conditions.length))) {
      member.role = "INCIDENTAL";
      note(member.mention, "NATIONALITY_OR_GEOGRAPHY", "a language-speaking population, not a stated duty in that language");
    }
  }
  // The medium of a duty in a language the sentence already requires as a
  // skill is the same requirement.
  members = members.filter((member) => member.role !== "MEDIUM" || !members.some((other) => other.role === "SKILL" && other.mention.code === member.mention.code));
  members = members.filter((member) => member.role !== "INCIDENTAL");
  if (!members.length) return { node: null, notes };

  // Working text: conditions blanked; parentheticals handled per member.
  let work = sentence;
  for (const span of conditions) if (span.exclusive) work = blank(work, span.start, span.end);
  const statements: Node[] = [];
  // Parentheticals: with a member inside, an embedded statement of its own;
  // without one, right after a member, that member's own wording.
  for (const match of [...sentence.matchAll(/\(([^()]*)\)/g)]) {
    const start = match.index ?? 0;
    const end = start + match[0].length;
    const inside = members.filter((member) => member.mention.start >= start && member.mention.end <= end);
    if (inside.length) {
      const embedded = interpretSentence(match[1]!, { ...context });
      if (embedded.node) statements.push(embedded.node);
      notes.push(...embedded.notes);
      members = members.filter((member) => !inside.includes(member));
      work = blank(work, start, end);
      continue;
    }
    const owner = [...members].reverse().find((member) => member.mention.end <= start);
    if (owner && !/[,;]|\b(?:and|or)\b/iu.test(sentence.slice(owner.mention.end, start)) && sentence.slice(owner.mention.end, start).trim().split(/\s+/).filter(Boolean).length <= 4) {
      owner.attached += ` ${match[1]}`;
      const own = strengthClasses(match[1]!, locale).classes;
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
  const sectionDefault: RequirementStrength | null = labelled ? "REQUIRED" : context.section === "REQUIREMENTS" ? "REQUIRED" : context.section === "PREFERRED" ? "PREFERRED" : null;
  const incidentalSection = context.section === "BENEFITS" || context.section === "COMPANY" || context.section === "LEGAL";
  // A condition applies to the clause it stands in (or the only clause).
  const clauseNodes: Array<{ node: Node; join: "AND" | "OR" }> = [];
  clauses.forEach((clause, clauseIndex) => {
    // The segment (between semicolons) a condition stands in scopes the
    // members of that segment.
    const segment = (position: number) => (sentence.slice(0, position).match(/;/g) ?? []).length;
    const own = conditions.filter((span) => clause.members.some((member) => segment(member.mention.start) === segment(span.start)));
    const condition = (own.find((span) => span.exclusive) ?? own[0])?.condition ?? null;
    const kind = { roleWorking: locale.english && roleWorkingLanguage.test(sentence), duty: locale.english && dutyVerb.test(sentence) && !companySubject.test(subject) };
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
  const key = (leaf: Leaf) => `${leaf.language}|${leaf.strength}|${leaf.modality}|${JSON.stringify(leaf.condition?.scope ?? null)}`;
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
  kind: { roleWorking: boolean; duty: boolean },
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
    const all = [...spans(/,/g, gap), ...spans(locale.and, gap), ...spans(locale.or, gap), ...spans(locale.strongAnd, gap), ...spans(locale.strongOr, gap), ...spans(locale.contrast, gap)].sort((a, b) => a.end - b.end);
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
    // language, a duty, or an explicit statement. For a counterpart, a
    // strength taken only from a heading is marked (the comparison reads it).
    let basis: Leaf["basis"] = labelled
      ? "LABELLED_LIST"
      : member.role === "MEDIUM" && kind.roleWorking
        ? "ROLE_WORKING_LANGUAGE"
        : member.role === "MEDIUM" || member.role === "POPULATION" || kind.duty
          ? "DUTY"
          : "EXPLICIT";
    if (memberStrength === null) {
      if (member.role === "MEDIUM" || member.role === "POPULATION") memberStrength = "REQUIRED";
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
