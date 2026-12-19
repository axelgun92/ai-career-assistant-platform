// Professional language requirements (Amendment L; Language Eligibility Plan
// rev 2.1 §3.3). Reader `language-requirements/5` (December 2026, the
// restructuring Alex approved as K1 option 2 with the fail-closed principle):
// - P2, typed document structure: lines are headings (typed by a heading
//   lexicon: requirements, preferred, duties, role, company, benefits, legal,
//   process, unknown), lead-ins or content items; a short content line never
//   ends a section; a section supplies a contextual default strength, never
//   an exclusion, and benefits, company and legal sections never turn a
//   mention into a requirement without an explicit cue (K3, L1);
// - P3, the English version and P4, every complete counterpart, are read by
//   one constituent interpreter (language-interpreter.ts) into one shared
//   representation: role-based recognition, uniform cue attachment,
//   coordination with nesting, level alternatives, condition scope and
//   unresolved dimensions in place.
// Shared and deterministic: one implementation for every source and
// acquisition path, no source-, employer- or profession-specific phrases.
// Non-English content that is not a complete counterpart of the English
// version stays uninterpreted, with its language-mention signature
// (correction C). Facts written by /2–/4 stay valid and are read as stored.
import {
  languageByCode,
  languageNamesTable,
  allLanguages,
  type AssessedJdLanguage,
  type AssessedLanguageRequirements,
  type LanguageRequirementNode,
} from "@ai-career/core";
import { currentLanguageRequirementsReader } from "@ai-career/core";
import { languageSegments, type LanguageSegment } from "./language-detection";
import { interpretSentence } from "./language-interpreter";
import { english as englishLocale, localeFor, type Locale, type SectionType } from "./language-lexicon";

const cefrGlobal = /\b(?:Pre-?A1|[ABC][12]\+?)(?![\p{L}\d+])/gu;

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
  const found = new Set<string>();
  if (locale === "en") {
    // English names are matched as whole words ("Germany" is not German,
    // "polished" is not Polish).
    for (const mention of englishLocale.mentions(text)) if (mention.code) found.add(mention.code);
  } else {
    const locales = locale && namesTable[locale] ? [locale] : Object.keys(namesTable);
    const stems = stemsFor(locales);
    const words = text.toLowerCase().match(/\p{L}+/gu) ?? [];
    for (const word of words) for (const [stem, code] of stems) if (word.startsWith(stem)) found.add(code);
  }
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

// --- P2: typed document structure ------------------------------------------
type Leaf = Extract<LanguageRequirementNode, { type: "LANGUAGE" }>;
const bullet = /^\s*[-•*·–▪◦●]\s*/u;
const stripBullet = (text: string) => text.replace(/^[\s\-•*·–▪◦●]+/u, "").trim();

// What a line is: a heading of a type, a lead-in, or content. A line naming a
// language is content; a bulleted line is content; a short line that matches
// no heading type and is not title case (an unmarked list item such as "CRM
// expertise") is content and never ends a section.
// A short question that names a heading type ("What Do You Need To Be
// Successful?") is a heading too.
function lineKind(raw: string, locale: Locale): { heading: SectionType; leadIn: boolean } | null {
  if (bullet.test(raw)) return null;
  const text = stripBullet(raw);
  if (!text || locale.mentions(text).length) return null;
  const words = text.match(/\p{L}[\p{L}'’-]*/gu) ?? [];
  const leadIn = /:\s*$/.test(text) && words.length <= 12;
  const question = /\?\s*$/.test(text) && words.length <= 10;
  const headingShaped = leadIn || question || (words.length <= 8 && text.length <= 70 && !/[.!?;,]$/.test(text) && !/\d{2,}/.test(text));
  if (!headingShaped) return null;
  const bare = text.replace(/[:?]\s*$/, "").trim();
  for (const [pattern, type] of locale.headings) if (pattern.test(bare)) return { heading: type, leadIn };
  if (question) return null;
  if (leadIn) return { heading: "UNKNOWN", leadIn };
  const titled = words.length >= 2 && words.every((word) => /^\p{Lu}/u.test(word) || /^(and|or|of|the|a|an|to|for|in|on|at|with|&|our|your|we)$/iu.test(word));
  return titled ? { heading: "UNKNOWN", leadIn } : null;
}

function sentencesOf(line: string): string[] {
  return line
    // Run-on sentences ("…in English).Spanish is a plus.") split too.
    .split(/(?<=[.!?])\s+(?=[\p{Lu}(•\-*[])|(?<=[\p{Ll})][.!?])(?=\p{Lu}\p{Ll})|\s+[•·]\s+|\s+-\s+(?=\p{Lu})/u)
    .map(stripBullet)
    .filter((sentence) => sentence.length > 0);
}

interface Reading {
  expression: LanguageRequirementNode | null;
  notes: AssessedLanguageRequirements["notes"];
  evidence: AssessedLanguageRequirements["evidence"];
}

// One version of the posting (the English version, or a complete
// counterpart), read line by line under its typed sections.
function readVersion(segments: LanguageSegment[], locale: Locale & { bounded: boolean }, evidence: AssessedLanguageRequirements["evidence"], prefix: string): Reading {
  const nodes: LanguageRequirementNode[] = [];
  const notes: AssessedLanguageRequirements["notes"] = [];
  let section: SectionType = "UNKNOWN";
  for (const segment of segments) {
    for (const line of segment.text.split("\n")) {
      if (!line.trim()) continue;
      const kind = lineKind(line, locale);
      if (kind) {
        // An unknown lead-in ("Background:") inside a known section keeps it.
        if (!(kind.heading === "UNKNOWN" && kind.leadIn && section !== "UNKNOWN")) section = kind.heading;
        continue;
      }
      for (const sentence of sentencesOf(line)) {
        const evidenceId = `${prefix}${evidence.length + 1}`;
        const result = interpretSentence(sentence, { locale, section, evidenceId });
        if (!result.node && !result.notes.length) continue;
        evidence.push({ id: evidenceId, text: sentence.slice(0, 600), sourceField: "description", section: segment.boilerplate ? "BOILERPLATE" : "SUBSTANTIVE" });
        if (result.node) nodes.push(result.node);
        notes.push(...result.notes);
      }
    }
  }
  const resolved = resolveConflicts(nodes);
  const expression: LanguageRequirementNode | null = resolved.length === 0 ? null : resolved.length === 1 && resolved[0]!.type !== "LANGUAGE" ? resolved[0]! : { type: "ALL_OF", children: resolved, evidenceIds: resolved.flatMap((node) => node.evidenceIds) };
  return { expression, notes, evidence };
}

function leavesOf(node: LanguageRequirementNode): Leaf[] {
  if (node.type === "LANGUAGE") return [node];
  if (node.type === "UNCERTAIN") return node.readings.flatMap(leavesOf);
  return node.children.flatMap(leavesOf);
}

// Same language stated REQUIRED in one statement and PREFERRED/OPTIONAL in
// another, with nothing else distinguishing them → one CONFLICT node holding
// both readings.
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
  // (LE-01: unless the short segment's own detection and the nearest
  // reliable segment agree on another language and it names no language in
  // English, so a short line of a non-English version stays with it).
  const contextOf = (index: number) => {
    for (let other = index - 1; other >= 0; other -= 1) if (segments[other]!.reliable) return segments[other]!.code;
    for (let other = index + 1; other < segments.length; other += 1) if (segments[other]!.reliable) return segments[other]!.code;
    return null;
  };
  const staysForeign = (segment: LanguageSegment, index: number) => {
    if (segment.code === "en" || segment.code === "und" || contextOf(index) !== segment.code) return false;
    return englishLocale.mentions(segment.text).filter((mention) => mention.code).length === 0;
  };
  const english = segments.filter((segment, index) => segment.code === "en" || (!segment.reliable && englishComplete && !staysForeign(segment, index)));
  const evidence: AssessedLanguageRequirements["evidence"] = [];
  const englishReading = readVersion(english, localeFor("en"), evidence, "lr-");
  const expression = englishReading.expression;
  const hasConflict = !!expression && JSON.stringify(expression).includes('"reason":"CONFLICT"');
  const hasUncertain = !!expression && JSON.stringify(expression).includes('"type":"UNCERTAIN"');
  // Uninterpreted content: every non-English portion, with its signature; a
  // complete counterpart of the English version is also read (P4) into the
  // shared representation, for the LE-01 comparison.
  const byLanguage = new Map<string, LanguageSegment[]>();
  for (const segment of segments.filter((item) => !english.includes(item))) {
    const key = `${segment.code}|${segment.boilerplate ? "B" : "S"}`;
    byLanguage.set(key, [...(byLanguage.get(key) ?? []), segment]);
  }
  const uninterpreted: AssessedLanguageRequirements["uninterpreted"] = [];
  for (const [key, list] of byLanguage) {
    const [code, kind] = key.split("|") as [string, string];
    const detected = detection.languages.find((language) => language.code === code);
    const coverage = kind === "B" ? "BOILERPLATE" : (detected?.coverage ?? "INCIDENTAL");
    const text = list.map((segment) => segment.text).join(" ");
    const counterpartOf = englishComplete && coverage === "COMPLETE" ? "en" : null;
    uninterpreted.push({
      language: code,
      coverage,
      counterpartOf,
      mentions: languageMentions(text, code === "und" ? null : code),
      ...(counterpartOf ? { expression: readVersion(list, localeFor(code), [], `cp-${code}-`).expression } : {}),
      evidenceIds: [],
    });
  }
  const interpretedText = english.map((segment) => segment.text).join(" ");
  const mentioned = languageMentions(interpretedText, "en");
  const leafCodes = expression ? leavesOf(expression).map((node) => node.language) : [];
  return {
    status: "ASSESSED",
    schemaVersion: 2,
    reader: currentLanguageRequirementsReader,
    summary: !expression ? "NONE_STATED" : hasConflict ? "CONFLICTING" : hasUncertain ? "AMBIGUOUS" : "STATED",
    expression,
    notes: dedupeNotes(englishReading.notes),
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
