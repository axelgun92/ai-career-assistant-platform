// Professional language requirements (Amendment L; Language Eligibility Plan
// rev 2.1 §3.3, reader `language-requirements/3` since the LE-01 counterpart
// statements, December 9, 2026). Shared and deterministic:
// one implementation for every source and acquisition path, no source- or
// employer-specific phrases. It interprets English text only — every English
// chunk, boilerplate sections included (correction E) — and records other
// languages' content as uninterpreted, with a language-mention signature
// (correction C). Semantic classes (§3.3): mandatory, minimum level, native,
// employer terms, preferred/optional, not required, ALL_OF / ANY_OF / nested,
// per-language level and modality, company vs role working language,
// customer-facing duty, speaker-population duty (approved R3), conditional
// assignment, geography/nationality (never a requirement), ambiguity and
// conflict (kept as UNCERTAIN nodes so they can never be bypassed).
import {
  employerTermAxis,
  languageByCode,
  languageNamesTable,
  proficiencyAxis,
  allLanguages,
  type AssessedJdLanguage,
  type AssessedLanguageRequirements,
  type Condition,
  type LanguageRequirementNode,
  type Proficiency,
} from "@ai-career/core";
import { counterpartStatements } from "./language-counterpart-cues";
import { languageSegments, type LanguageSegment } from "./language-detection";

type Leaf = Extract<LanguageRequirementNode, { type: "LANGUAGE" }>;
type Strength = Leaf["strength"];

// English language names (capitalized, as postings write them) → code.
const englishNames = new Map<string, string>();
for (const language of allLanguages) englishNames.set(language.name.split(" ")[0], language.code);
for (const [alias, code] of [["Mandarin", "zh"], ["Cantonese", "zh"], ["Farsi", "fa"], ["Flemish", "nl"], ["Castilian", "es"], ["Brazilian Portuguese", "pt"], ["Norwegian", "nb"], ["Filipino", "tl"], ["Bahasa", "id"]] as const) {
  englishNames.set(alias, code);
}
// Languages franc cannot detect but postings may require (§2.1.4): named so a
// requirement is never silently dropped; they never become JD-language facts.
const extraRequirementNames: Record<string, string> = {};
const allNames = [...englishNames.keys(), ...Object.keys(extraRequirementNames)].sort((a, b) => b.length - a.length);
const nameAlternation = allNames.map((name) => name.replace(/ /g, "\\s+")).join("|");
const nameRegex = new RegExp(`(?<![\\p{L}-])(${nameAlternation})(?![\\p{L}])`, "gu");
const codeOfName = (name: string) => englishNames.get(name.replace(/\s+/g, " ")) ?? extraRequirementNames[name] ?? null;

const cefrPattern = /\b(Pre-?A1|[ABC][12]\+?)\b/;
const cefrGlobal = /\b(?:Pre-?A1|[ABC][12]\+?)\b/g;

// --- Signatures (language mentions) for uninterpreted text ----------------
type NamesTable = Record<string, Record<string, string>>;
const namesTable: NamesTable = languageNamesTable;
function stemsFor(locales: string[]): Array<[string, string]> {
  const stems: Array<[string, string]> = [];
  for (const locale of locales) {
    for (const [code, name] of Object.entries(namesTable[locale] ?? {})) {
      const stem = name.toLowerCase().split(/[\s-]/)[0].replace(/[()]/g, "");
      if (stem.length >= 4) stems.push([stem, code]);
    }
  }
  return stems;
}
export function languageMentions(text: string, locale: string | null): { languages: string[]; cefrLevels: string[] } {
  const locales = locale && namesTable[locale] ? [locale] : Object.keys(namesTable);
  const stems = stemsFor(locales);
  const words = text.toLowerCase().match(/\p{L}+/gu) ?? [];
  const found = new Set<string>();
  for (const word of words) for (const [stem, code] of stems) if (word.startsWith(stem)) found.add(code);
  const levels = new Set((text.match(cefrGlobal) ?? []).map((level) => level.toUpperCase().replace("PRE-A1", "PRE_A1").replace("PREA1", "PRE_A1")));
  return { languages: [...found].filter((code) => languageByCode.has(code)).sort(), cefrLevels: [...levels].sort() };
}

// The same mentions with their positions (for counterpart statements).
export function languageMentionPositions(text: string, locale: string): Array<{ code: string; start: number; end: number }> {
  const stems = stemsFor(namesTable[locale] ? [locale] : Object.keys(namesTable));
  const found: Array<{ code: string; start: number; end: number }> = [];
  for (const match of text.matchAll(/\p{L}+/gu)) {
    const word = match[0].toLowerCase();
    const stem = stems.find(([candidate]) => word.startsWith(candidate));
    if (stem && languageByCode.has(stem[1])) found.push({ code: stem[1], start: match.index ?? 0, end: (match.index ?? 0) + match[0].length });
  }
  return found;
}

// --- Sentence classes ------------------------------------------------------
const requiredCue = /\b(must|required|requirement|essential|mandatory|need to|needs to|necessary|is a must|non-negotiable|looking for|seeking|we need|we require)\b|\(required\)/i;
const preferredCue = /\b(preferred|preferably|desirable|an advantage|advantageous|a plus|nice to have|nice-to-have|ideally|bonus|is an asset|an asset|beneficial|welcome)\b/i;
const optionalCue = /\b(optional)\b/i;
const notRequiredCue = /\b(not required|not necessary|not a requirement|no need|isn't required|is not needed|not needed|don't need|do not need)\b/i;
const requiredHeading = /(requirement|qualification|must.have|what you bring|what we('|’)re looking for|what we are looking for|about you|who you are|you have|skills|profile|languages?)/i;
const preferredHeading = /(nice to have|nice-to-have|preferred|bonus|plus|desirable|good to have)/i;
const companyWorkingLanguage =
  /\b(our|the) (company|team|organi[sz]ation|business|workplace|group|office)('s)? (working|official|corporate|internal|common|business) language\b|\b(working|official|corporate|company) language (is|at)\b|\bwe are an? [\p{L}-]+-speaking (company|team|organi[sz]ation|business|workplace)\b/iu;
const roleWorkingLanguage =
  /\b(this|the) (role|position|job)\b[^.]*\b(is |are )?(conducted|performed|carried out|done|operates?|operating|run)\b[^.]*\bin\b|\ball (work|communication) in this (role|position)\b|\byou will (work|communicate|operate) (entirely|exclusively|daily|primarily|mainly)? ?in\b/i;
const dutyVerb = /\b(support|supporting|serve|serving|communicate|communicating|work with|working with|manage|managing|handle|handling|speak with|speaking with|present|presenting|engage|engaging|onboard|onboarding|interact|interacting|liaise|liaising|assist|assisting|help|helping|advise|advising|own|owning|look after)\b/i;
const companySubject = /^(we|we're|we are|our (company|team|platform|product|business|customers)|the company|the team)\b/i;
const conditionalCue =
  /\b(if|when|where|should you be|depending on|in case|for (one|some|certain) of)\b[^.]*\b(assign\w*|allocated|placed|territor\w*|markets?|regions?|accounts?|portfolio)|\bmay (occasionally |sometimes |also )?be assigned\b|\bdepending on (the |your )?(assignment|territory|market|region|portfolio)\b/i;
const geographyNoun = /^(?:-speaking\s+)?\s*(customers?|clients?|markets?|accounts?|companies|businesses|partners|users|subsidiar\w+|offices?|headquarters|teams?|entity|entities|colleagues|region|territory)\b/i;
const useBefore = /\b(speak|speaks|speaking|spoken|write|writes|writing|written|read|reading|fluent|fluency|fluently|native|proficien\w*|command of|knowledge of|mother tongue|bilingual|level|skills in|communicate in|communicating in|conduct\w* in|work(ing)? in|business|professional|excellent|good|strong|advanced|basic|conversational|intermediate|working|verbal|oral)\s+(\S+\s+){0,3}$/i;
const useAfter = /^\s*(\(|language|languages|skills|speaker|speakers|speaking|proficiency|fluency|level|native|fluent|required|preferred|desirable|essential|mandatory|optional|a plus|is (required|essential|mandatory|a plus|preferred|desirable|an advantage|a must|not required|optional)|are (required|essential|mandatory|a plus|preferred|desirable)|at\s+(a\s+)?[ABC][12]|[ABC][12]\b|\s*-\s*(native|fluent|[ABC][12]))/i;

function stripBullet(text: string) {
  return text.replace(/^[\s\-•*·–]+/, "").trim();
}

function sentencesOf(segment: LanguageSegment): string[] {
  return segment.text
    .split(/\n+|(?<=[.!?])\s+(?=[A-Z(•\-*])|\s+[•·]\s+|\s+-\s+(?=[A-Z])/)
    .map(stripBullet)
    .filter((sentence) => sentence.length > 0);
}

interface Mention {
  name: string;
  code: string;
  start: number;
  end: number;
}
function mentionsIn(sentence: string): Mention[] {
  const mentions: Mention[] = [];
  for (const match of sentence.matchAll(nameRegex)) {
    const code = codeOfName(match[1]);
    if (code) mentions.push({ name: match[1], code, start: match.index ?? 0, end: (match.index ?? 0) + match[1].length });
  }
  return mentions;
}

const unspecified = (stated: string | null = null): Proficiency => ({
  stated,
  source: "UNSPECIFIED",
  scale: null,
  level: null,
  term: null,
  context: null,
  minimum: false,
  axis: null,
  mapping: "UNSPECIFIED",
});

const actflLevel = /\b(Novice|Intermediate|Advanced)[\s-]+(Low|Mid|High)\b|\b(Superior|Distinguished)\b/i;
const ilrNamed: Array<[RegExp, string]> = [
  [/\bnative or bilingual proficiency\b/i, "NATIVE_OR_BILINGUAL"],
  [/\bfull professional( working)? proficiency\b/i, "FULL_PROFESSIONAL"],
  [/\bprofessional working proficiency\b/i, "PROFESSIONAL_WORKING"],
  [/\blimited working proficiency\b/i, "LIMITED_WORKING"],
  [/\belementary proficiency\b/i, "ELEMENTARY"],
];
const termPatterns: Array<[RegExp, string]> = [
  [/\b(near[\s-]native|native[\s-]level|native[\s-]like)\b/i, "near-native"],
  [/\bworking knowledge\b/i, "working knowledge"],
  [/\bgood command\b/i, "good command"],
  [/\bgood level\b/i, "good level"],
  [/\bbusiness[\s-](level|fluent|fluency|proficiency)\b/i, "business level"],
  [/\bconversational\b/i, "conversational"],
  [/\bintermediate\b/i, "intermediate"],
  [/\bproficien(t|cy)\b/i, "proficient"],
  [/\badvanced\b/i, "advanced"],
  [/\bexcellent\b/i, "excellent"],
  [/\b(basic|beginner)\b/i, "basic"],
  [/\belementary\b/i, "elementary"],
  [/\bbilingual\b/i, "bilingual"],
  [/\bprofessional\b/i, "professional"],
  [/\b(fluent|fluency|fluently)\b/i, "fluent"],
  [/\b(strong|solid|good)\b/i, "UNMAPPED"],
];
const professionalContext = /\b(work|business|professional|customers?|clients?|role|position|job|team|stakeholders?|required|must|essential|preferred|support|communicat\w*)\b/i;

function proficiencyFrom(window: string, sentence: string, requirementSentence = false): Proficiency {
  const minimum = /\b(or above|or higher|or better|at least|minimum|min\.)\b/i.test(window);
  const nativeAlternatives = /\bnative or fluent\b|\bfluent or native\b/i.test(window);
  const cefr = cefrPattern.exec(window);
  if (cefr) {
    const level = cefr[1].toUpperCase().replace(/^PRE-?A1$/, "PRE_A1");
    return { stated: window.trim().slice(0, 200) || cefr[0], source: "SCALE", scale: "CEFR", level, term: null, context: null, minimum, axis: proficiencyAxis.CEFR[level] ?? null, mapping: "APPROXIMATE" };
  }
  const ilr = /\bILR\s*(?:level\s*)?([0-5]\+?)/i.exec(window);
  if (ilr) return { stated: ilr[0], source: "SCALE", scale: "ILR", level: ilr[1], term: null, context: null, minimum, axis: proficiencyAxis.ILR[ilr[1]] ?? null, mapping: "EXACT" };
  for (const [pattern, level] of ilrNamed) {
    const match = pattern.exec(window);
    if (match) return { stated: match[0], source: "SCALE", scale: "ILR_NAMED", level, term: null, context: null, minimum, axis: proficiencyAxis.ILR_NAMED[level], mapping: "EXACT" };
  }
  const actfl = /\bACTFL\b/i.test(sentence) ? actflLevel.exec(window) : /\b(Novice|Intermediate|Advanced)[\s-]+(Low|Mid|High)\b/i.exec(window);
  if (actfl) {
    const level = (actfl[3] ?? `${actfl[1]}_${actfl[2]}`).toUpperCase().replace(/[\s-]+/g, "_");
    if (proficiencyAxis.ACTFL[level]) return { stated: actfl[0], source: "SCALE", scale: "ACTFL", level, term: null, context: null, minimum, axis: proficiencyAxis.ACTFL[level], mapping: "APPROXIMATE" };
  }
  if (!nativeAlternatives && /\b(native speaker|native|mother[\s-]tongue|first language)\b/i.test(window) && !/\b(near[\s-]native|native[\s-]level|native[\s-]like)\b/i.test(window)) {
    return { stated: (/\b(native speaker|native|mother[\s-]tongue|first language)\b/i.exec(window) ?? [""])[0], source: "NATIVE_CATEGORY", scale: null, level: null, term: null, context: null, minimum: false, axis: null, mapping: "CATEGORY" };
  }
  for (const [pattern, term] of termPatterns) {
    const match = pattern.exec(window);
    if (!match) continue;
    if (term === "UNMAPPED") return { ...unspecified(match[0]), source: "EMPLOYER_TERM", term: match[0].toLowerCase(), mapping: "UNMAPPED" };
    if (term === "fluent") {
      const context = requirementSentence || professionalContext.test(sentence) ? "PROFESSIONAL" : "UNDETERMINED";
      return {
        stated: nativeAlternatives ? "native or fluent" : match[0],
        source: "EMPLOYER_TERM",
        scale: null,
        level: null,
        term: "fluent",
        context,
        minimum,
        axis: context === "PROFESSIONAL" ? employerTermAxis["fluent:professional"] : null,
        mapping: context === "PROFESSIONAL" ? "APPROXIMATE" : "UNMAPPED",
      };
    }
    return { stated: match[0], source: "EMPLOYER_TERM", scale: null, level: null, term, context: null, minimum, axis: employerTermAxis[term] ?? null, mapping: employerTermAxis[term] ? "APPROXIMATE" : "UNMAPPED" };
  }
  return unspecified();
}

function modalityFrom(rawWindow: string): Leaf["modality"] {
  const window = rawWindow.replace(/[\p{L}]+-speaking/gu, " ");
  if (/\b(written and (spoken|verbal|oral)|(spoken|verbal|oral) (and|&) written|written & (spoken|verbal|oral)|both written and)\b/i.test(window)) return "BOTH";
  if (/\bwritten\b/i.test(window) || /\bwriting\b/i.test(window)) return "WRITTEN";
  if (/\b(spoken|verbal|oral|speaking)\b/i.test(window)) return "SPOKEN";
  return "ANY";
}

function strengthOf(sentence: string, sectionDefault: Strength | null): Strength | null {
  if (notRequiredCue.test(sentence)) return "NOT_REQUIRED";
  // Hedged ("may be required") or both a mandatory and a preference cue in
  // one statement: the strength is ambiguous.
  if (/\b(may|might|could) be (required|needed|necessary|expected)\b/i.test(sentence)) return null;
  if (preferredCue.test(sentence) && requiredCue.test(sentence) && !/\b(looking for|seeking)\b/i.test(sentence)) return null;
  if (preferredCue.test(sentence)) return "PREFERRED";
  if (optionalCue.test(sentence)) return "OPTIONAL";
  if (requiredCue.test(sentence)) return "REQUIRED";
  return sectionDefault;
}

function conditionOf(sentence: string, evidenceId: string): Condition | null {
  const match = conditionalCue.exec(sentence);
  return match ? { text: match[0].slice(0, 200), kind: "ASSIGNMENT", sourceApplicability: "UNDETERMINED", evidenceId } : null;
}

interface SentenceResult {
  node: LanguageRequirementNode | null;
  notes: AssessedLanguageRequirements["notes"];
}

// Per-language windows: the text between the previous mention and the next
// conjunction boundary after this mention.
function windows(sentence: string, mentions: Mention[]): string[] {
  return mentions.map((mention, index) => {
    const previousEnd = index > 0 ? mentions[index - 1].end : 0;
    const nextStart = index < mentions.length - 1 ? mentions[index + 1].start : sentence.length;
    const rawBefore = sentence.slice(previousEnd, mention.start);
    const cut = Math.max(...[...rawBefore.matchAll(/,|;|\bor\b|\band\b|\binstead of\b|\bas well as\b|\bplus\b/gi)].map((match) => (match.index ?? 0) + match[0].length), 0);
    const before = rawBefore.slice(cut);
    const afterRaw = sentence.slice(mention.end, nextStart);
    const boundary = afterRaw.search(/,\s|\s(and|or(?!\s+(above|higher|better|equivalent|more)\b)|and\/or|as well as|plus|instead of)\s|;/i);
    const after = boundary >= 0 ? afterRaw.slice(0, boundary) : afterRaw;
    return `${before} ${mention.name}${after}`;
  });
}

function leaf(code: string, strength: Strength, basis: Leaf["basis"], proficiency: Proficiency, modality: Leaf["modality"], condition: Condition | null, evidenceId: string): Leaf {
  return { type: "LANGUAGE", language: code, strength, basis, proficiency, modality, condition, evidenceIds: [evidenceId] };
}

const knownCode = (code: string) => languageByCode.has(code);

export function classifyRequirementSentence(sentence: string, sectionDefault: Strength | null, evidenceId: string): SentenceResult {
  // Independent clauses are separate statements (ALL_OF): parts separated by
  // ";", or comma-separated parts that each name a language and state their
  // own strength ("Fluent English required, German a plus").
  let clauses = sentence.split(/;\s+/).filter((clause) => clause.trim());
  if (clauses.length === 1) {
    const parts = sentence.split(/,\s+(?:and\s+|but\s+|while\s+|with\s+)?/).filter((part) => part.trim());
    const stated = parts.filter((part) => mentionsIn(part).length > 0);
    if (stated.length > 1 && !parts.some((part) => /^(or|either)\b/i.test(part.trim())) && stated.every((part) => strengthOf(part, null) !== null) && parts.every((part) => mentionsIn(part).length > 0 || strengthOf(part, null) === null)) clauses = parts;
  }
  if (clauses.length > 1) {
    const results = clauses.map((clause) => classifyRequirementSentence(clause, sectionDefault, evidenceId));
    const nodes = results.flatMap((result) => (result.node ? [result.node] : []));
    return {
      node: nodes.length === 0 ? null : nodes.length === 1 ? nodes[0] : { type: "ALL_OF", children: nodes, evidenceIds: [evidenceId] },
      notes: results.flatMap((result) => result.notes),
    };
  }
  const mentions = mentionsIn(sentence).filter((mention) => !geographyNoun.test(sentence.slice(mention.end)) || /-speaking/.test(sentence.slice(mention.end, mention.end + 10)));
  const allMentions = mentionsIn(sentence);
  const notes: AssessedLanguageRequirements["notes"] = [];
  if (!allMentions.length) return { node: null, notes };
  const supportedMentions = (list: Mention[]) => list.filter((mention) => knownCode(mention.code));
  // Geography / nationality: a language adjective qualifying people, markets or organisations.
  for (const mention of allMentions) {
    const after = sentence.slice(mention.end);
    if (geographyNoun.test(after) && !/^-speaking/.test(after) && knownCode(mention.code)) {
      notes.push({ kind: "NATIONALITY_OR_GEOGRAPHY", language: mention.code, reason: `"${mention.name}" qualifies ${after.trim().split(/\s+/)[0]}, not a language the candidate uses`, evidenceId });
    }
  }
  // Company working language: a note, never a requirement.
  if (companyWorkingLanguage.test(sentence) && !roleWorkingLanguage.test(sentence)) {
    for (const mention of supportedMentions(allMentions)) notes.push({ kind: "COMPANY_WORKING_LANGUAGE", language: mention.code, reason: "company-level working language", evidenceId });
    return { node: null, notes };
  }
  const condition = conditionOf(sentence, evidenceId);
  const explicitStrength = strengthOf(sentence, null);
  // Role working language: the role itself is conducted in the language.
  if (roleWorkingLanguage.test(sentence)) {
    const targets = supportedMentions(mentions);
    if (targets.length) {
      const leaves = targets.map((mention) => leaf(mention.code, explicitStrength ?? "REQUIRED", "ROLE_WORKING_LANGUAGE", proficiencyFrom(sentence, sentence), "ANY", condition, evidenceId));
      return { node: leaves.length === 1 ? leaves[0] : { type: "ANY_OF", children: leaves, evidenceIds: [evidenceId] }, notes };
    }
  }
  // Speaker population (approved R3) and customer-facing duty.
  const speaking = [...sentence.matchAll(new RegExp(`(?<![\\p{L}-])(${nameAlternation})-speaking\\s+(customers?|clients?|accounts?|users|partners|markets?|regions?|stakeholders|audiences?)`, "gu"))];
  const medium = /\bin\s+([A-Z][\p{L}]+)/u.exec(sentence.replace(/\bin\s+(the|a|an|our|their|your)\b/g, "inX"));
  const mediumCode = medium ? codeOfName(medium[1]) : null;
  const subject = stripBullet(sentence);
  if (speaking.length) {
    if (condition && !companySubject.test(subject)) {
      const leaves = speaking
        .map((match) => codeOfName(match[1]))
        .filter((code): code is string => !!code && knownCode(code))
        .map((code) => leaf(mediumCode && knownCode(mediumCode) ? mediumCode : code, explicitStrength ?? "REQUIRED", "DUTY", unspecified(), "ANY", condition, evidenceId));
      if (leaves.length) return { node: leaves.length === 1 ? leaves[0] : { type: "ALL_OF", children: leaves, evidenceIds: [evidenceId] }, notes };
    }
    if (companySubject.test(subject) || !dutyVerb.test(sentence)) {
      for (const match of speaking) {
        const code = codeOfName(match[1]);
        if (code && knownCode(code)) notes.push({ kind: "NATIONALITY_OR_GEOGRAPHY", language: code, reason: "company context: a language-speaking population is not a candidate requirement", evidenceId });
      }
      return { node: null, notes };
    }
    if (mediumCode && knownCode(mediumCode)) {
      const strength = explicitStrength ?? "REQUIRED";
      return { node: leaf(mediumCode, strength, "DUTY", proficiencyFrom(sentence, sentence), modalityFrom(sentence), condition, evidenceId), notes };
    }
    const leaves = speaking
      .map((match) => codeOfName(match[1]))
      .filter((code): code is string => !!code && knownCode(code))
      .map((code) => leaf(code, explicitStrength ?? "REQUIRED", "DUTY", unspecified(), "ANY", condition, evidenceId));
    if (leaves.length) return { node: leaves.length === 1 ? leaves[0] : { type: "ALL_OF", children: leaves, evidenceIds: [evidenceId] }, notes };
  }
  // A language as the medium of a stated duty ("support customers in Spanish").
  if (mediumCode && knownCode(mediumCode) && dutyVerb.test(sentence) && !companySubject.test(subject)) {
    const prefix = sentence.slice(0, medium!.index);
    if (dutyVerb.test(prefix)) {
      return { node: leaf(mediumCode, explicitStrength ?? "REQUIRED", "DUTY", proficiencyFrom(sentence, sentence), modalityFrom(sentence), condition, evidenceId), notes };
    }
  }
  // Explicit requirement statements: language names used as languages.
  const labelled = /^languages?\s*:/i.test(subject);
  const directlyUsed = mentions.map((mention, index) => {
    if (labelled) return true;
    const before = sentence.slice(index > 0 ? mentions[index - 1].end : 0, mention.start);
    const after = sentence.slice(mention.end);
    return useBefore.test(before) || useAfter.test(after) || /\b(speakers? of|fluency in|proficiency in|knowledge of|command of|fluent in|skills in)\b/i.test(sentence.slice(0, mention.start));
  });
  // A list ("English and German are required", "Burmese, Persian, and Khmer")
  // shares the use cue of any member: members joined only by connectors and
  // level or modality words.
  const listLink = (index: number) =>
    /^[\s,]*((and|or|and\/or|as well as|plus|either|both)\s+)?([\p{L}+\d()-]+\s+){0,3}$/iu.test(sentence.slice(mentions[index].end, mentions[index + 1].start)) &&
    !/\b(is|are|required|preferred|desirable|must)\b/i.test(sentence.slice(mentions[index].end, mentions[index + 1].start));
  const group: number[] = mentions.map((_, index) => index);
  for (let index = 0; index < mentions.length - 1; index += 1) if (listLink(index)) group[index + 1] = group[index];
  const used = mentions.filter((_, index) => directlyUsed.some((value, other) => value && group[other] === group[index]));
  if (!used.length) {
    const requirementLike = (requiredCue.test(sentence) || preferredCue.test(sentence)) && !notes.length && supportedMentions(mentions).length > 0;
    return {
      node: requirementLike
        ? { type: "UNCERTAIN", reason: "AMBIGUOUS_LANGUAGE", readings: [], evidenceIds: [evidenceId] }
        : null,
      notes,
    };
  }
  const strength = strengthOf(sentence, labelled ? (sectionDefault ?? "REQUIRED") : sectionDefault);
  const listWindows = windows(sentence, used);
  const firstOfGroup = (mention: Mention) => mentions[group[mentions.indexOf(mention)]];
  const basis: Leaf["basis"] = labelled ? "LABELLED_LIST" : dutyVerb.test(sentence) && !companySubject.test(subject) ? "DUTY" : "EXPLICIT";
  const build = (resolvedStrength: Strength) =>
    used.map((mention, index) => {
      const window = listWindows[index];
      const requirementSentence = resolvedStrength === "REQUIRED" || resolvedStrength === "PREFERRED";
      // A list member without its own level takes the level stated before the
      // list ("native or fluent speakers of A, B and C"); a single mention
      // takes the sentence's level.
      const own = proficiencyFrom(window, sentence, requirementSentence);
      const shared = proficiencyFrom(sentence.slice(0, firstOfGroup(mention).start), sentence, requirementSentence);
      const proficiency = own.source !== "UNSPECIFIED" ? own : used.length === 1 ? proficiencyFrom(sentence, sentence, requirementSentence) : shared;
      const uncutBefore = sentence.slice(index > 0 ? used[index - 1].end : 0, mention.start);
      const ownModality = modalityFrom(uncutBefore) === "BOTH" ? "BOTH" : modalityFrom(window);
      const modality = ownModality === "ANY" ? modalityFrom(sentence.slice(0, used[0].start)) : ownModality;
      return { mention, node: leaf(mention.code, resolvedStrength, basis, proficiency, modality, condition, evidenceId) };
    });
  const unknownLanguages = used.filter((mention) => !knownCode(mention.code));
  const combine = (items: Array<{ mention: Mention; node: Leaf }>): LanguageRequirementNode => {
    const known = items.filter((item) => knownCode(item.mention.code));
    const nodes: LanguageRequirementNode[] = known.map((item) => item.node);
    if (unknownLanguages.length) nodes.push({ type: "UNCERTAIN", reason: "AMBIGUOUS_LANGUAGE", readings: [], evidenceIds: [evidenceId] });
    if (nodes.length === 1) return nodes[0];
    // Substitution: "X is accepted instead of Y" → Y becomes ANY_OF(Y, X).
    const substitution = /\b([A-Z][\p{L}]+)\b[^.,;]*\b(?:accepted |acceptable )?instead of\s+([A-Z][\p{L}]+)/u.exec(sentence);
    if (substitution) {
      const substitute = codeOfName(substitution[1]);
      const replaced = codeOfName(substitution[2]);
      const base = known.filter((item) => item.mention.code !== substitute || item.mention.start < (substitution.index ?? 0));
      const alternative = known.find((item) => item.mention.code === substitute && item.mention.start >= (substitution.index ?? 0));
      if (substitute && replaced && alternative) {
        const children = base
          .filter((item) => item !== alternative)
          .map((item) => (item.mention.code === replaced ? ({ type: "ANY_OF", children: [item.node, alternative.node], evidenceIds: [evidenceId] } as LanguageRequirementNode) : item.node));
        return { type: "ALL_OF", children, evidenceIds: [evidenceId] };
      }
    }
    const between = (index: number) => sentence.slice(known[index].mention.end, known[index + 1]?.mention.start ?? known[index].mention.end);
    const anyOr = known.slice(0, -1).some((_, index) => /\b(or|either|and\/or)\b/i.test(between(index))) || /\bspeakers? of\b/i.test(sentence) || /\bapply only for languages\b/i.test(sentence);
    const allAnd = known.slice(0, -1).some((_, index) => /\band\b|,|\bas well as\b|\bplus\b|\bboth\b/i.test(between(index)));
    const type = anyOr && !(/\bboth\b/i.test(sentence)) ? "ANY_OF" : allAnd ? "ALL_OF" : "ALL_OF";
    return { type, children: nodes, evidenceIds: [evidenceId] };
  };
  if (!strength) {
    // Requirement-like language statement with no strength: both readings kept.
    return {
      node: { type: "UNCERTAIN", reason: "AMBIGUOUS_STRENGTH", readings: [combine(build("REQUIRED")), combine(build("PREFERRED"))], evidenceIds: [evidenceId] },
      notes,
    };
  }
  return { node: combine(build(strength)), notes };
}

function sectionDefaultOf(heading: string | null): Strength | null {
  if (!heading) return null;
  if (preferredHeading.test(heading)) return "PREFERRED";
  if (requiredHeading.test(heading)) return "REQUIRED";
  return null;
}

function leavesOf(node: LanguageRequirementNode): Leaf[] {
  if (node.type === "LANGUAGE") return [node];
  if (node.type === "UNCERTAIN") return node.readings.flatMap(leavesOf);
  return node.children.flatMap(leavesOf);
}

// Same language stated REQUIRED in one statement and PREFERRED/OPTIONAL in
// another → one CONFLICT node holding both readings.
function resolveConflicts(nodes: LanguageRequirementNode[]): LanguageRequirementNode[] {
  const simple = nodes.filter((node): node is Leaf => node.type === "LANGUAGE" && !node.condition);
  const conflicted = new Set<string>();
  for (const required of simple.filter((node) => node.strength === "REQUIRED")) {
    if (simple.some((node) => node.language === required.language && (node.strength === "PREFERRED" || node.strength === "OPTIONAL"))) conflicted.add(required.language);
  }
  if (!conflicted.size) return nodes;
  const kept = nodes.filter((node) => !(node.type === "LANGUAGE" && !node.condition && conflicted.has(node.language) && node.strength !== "NOT_REQUIRED"));
  for (const code of conflicted) {
    const readings = simple.filter((node) => node.language === code && node.strength !== "NOT_REQUIRED");
    kept.push({ type: "UNCERTAIN", reason: "CONFLICT", readings, evidenceIds: readings.flatMap((node) => node.evidenceIds) });
  }
  return kept;
}

export function readLanguageRequirements(description: string | null | undefined, detection: AssessedJdLanguage): AssessedLanguageRequirements {
  const segments = languageSegments(description);
  const englishComplete = detection.languages.some((language) => language.code === "en" && language.coverage === "COMPLETE");
  // English text: segments detected as English, plus segments too short for
  // a reliable language of their own when English is a complete version
  // (LE-01, December 9, 2026: unless the short segment's own detection and
  // the nearest reliable segment agree on another language and it names no
  // language in English, so a short requirement line of a non-English
  // version stays with that version instead of disappearing into English).
  const contextOf = (index: number) => {
    for (let other = index - 1; other >= 0; other -= 1) if (segments[other].reliable) return segments[other].code;
    for (let other = index + 1; other < segments.length; other += 1) if (segments[other].reliable) return segments[other].code;
    return null;
  };
  const staysForeign = (segment: LanguageSegment, index: number) => {
    if (segment.code === "en" || segment.code === "und" || contextOf(index) !== segment.code) return false;
    nameRegex.lastIndex = 0;
    const namesEnglish = nameRegex.test(segment.text);
    nameRegex.lastIndex = 0;
    return !namesEnglish;
  };
  const english = segments.filter((segment, index) => segment.code === "en" || (!segment.reliable && englishComplete && !staysForeign(segment, index)));
  const nodes: LanguageRequirementNode[] = [];
  const notes: AssessedLanguageRequirements["notes"] = [];
  const evidence: AssessedLanguageRequirements["evidence"] = [];
  for (const segment of english) {
    for (const sentence of sentencesOf(segment)) {
      if (!nameRegex.test(sentence)) {
        nameRegex.lastIndex = 0;
        continue;
      }
      nameRegex.lastIndex = 0;
      const evidenceId = `lr-${evidence.length + 1}`;
      const result = classifyRequirementSentence(sentence, sectionDefaultOf(segment.heading), evidenceId);
      if (!result.node && !result.notes.length) continue;
      evidence.push({ id: evidenceId, text: sentence.slice(0, 600), sourceField: "description", section: segment.boilerplate ? "BOILERPLATE" : "SUBSTANTIVE" });
      if (result.node) nodes.push(result.node);
      notes.push(...result.notes);
    }
  }
  const resolved = resolveConflicts(nodes);
  const hasConflict = resolved.some((node) => node.type === "UNCERTAIN" && node.reason === "CONFLICT");
  const hasUncertain = JSON.stringify(resolved).includes('"type":"UNCERTAIN"');
  const expression: LanguageRequirementNode | null = resolved.length === 0 ? null : resolved.length === 1 && resolved[0].type !== "LANGUAGE" ? resolved[0] : { type: "ALL_OF", children: resolved, evidenceIds: resolved.flatMap((node) => node.evidenceIds) };
  // Uninterpreted content: every non-English portion, with its signature.
  const byLanguage = new Map<string, LanguageSegment[]>();
  for (const segment of segments.filter((item) => !english.includes(item))) {
    const key = `${segment.code}|${segment.boilerplate ? "B" : "S"}`;
    byLanguage.set(key, [...(byLanguage.get(key) ?? []), segment]);
  }
  const uninterpreted: AssessedLanguageRequirements["uninterpreted"] = [];
  for (const [key, list] of byLanguage) {
    const [code, kind] = key.split("|");
    const detected = detection.languages.find((language) => language.code === code);
    const coverage = kind === "B" ? "BOILERPLATE" : (detected?.coverage ?? "INCIDENTAL");
    const text = list.map((segment) => segment.text).join(" ");
    const counterpartOf = englishComplete && coverage === "COMPLETE" ? "en" : null;
    uninterpreted.push({
      language: code,
      coverage,
      counterpartOf,
      mentions: languageMentions(text, code === "und" ? null : code),
      // LE-01: a complete counterpart's statements and their cues.
      ...(counterpartOf ? { statements: counterpartStatements(list, code, languageMentionPositions) } : {}),
      evidenceIds: [],
    });
  }
  const interpretedText = english.map((segment) => segment.text).join(" ");
  const mentioned = languageMentions(interpretedText, "en");
  const leafCodes = expression ? leavesOf(expression).map((node) => node.language) : [];
  return {
    status: "ASSESSED",
    schemaVersion: 2,
    reader: "language-requirements/3",
    summary: !expression ? "NONE_STATED" : hasConflict ? "CONFLICTING" : hasUncertain ? "AMBIGUOUS" : "STATED",
    expression,
    notes: dedupeNotes(notes),
    uninterpreted: uninterpreted.sort((a, b) => a.language.localeCompare(b.language) || a.coverage.localeCompare(b.coverage)),
    interpretedMentions: { languages: [...new Set([...mentioned.languages, ...leafCodes])].sort(), cefrLevels: mentioned.cefrLevels },
    evidence,
  };
}

function dedupeNotes(notes: AssessedLanguageRequirements["notes"]) {
  const seen = new Set<string>();
  return notes.filter((note) => {
    const key = `${note.kind}|${note.language}|${note.evidenceId}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
