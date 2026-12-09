// JD language detection (Amendment L; Language Eligibility Plan rev 2.1 §3.2,
// parameters `jd-language/2`). Deterministic and offline: franc 6.2.0
// (pinned) with a 55-language allowlist, plus the validated safeguards —
// S1 unrestricted sentinel, S2 absolute model fit, S3 related-language gap
// and group agreement, S4 inseparable sets, S5 script shares — and role
// coverage for complete-versus-partial versions. Profile-independent: the
// output never says whether a language is accepted.
//
// Input is the stored description only. Title, page context, UI or URL
// locale, `<html lang>`, headquarters, location and customer geography are
// never evidence.
import {
  languageByFranc,
  supportedLanguages,
  type AssessedJdLanguage,
  type DetectedLanguage,
} from "@ai-career/core";
import { francAll } from "franc";
import { data as francData } from "franc/data.js";
import { expressions as francExpressions } from "franc/expressions.js";
import { asTuples } from "trigram-utils";
import { postingRoles, type PostingRole } from "./language-roles";

export const jdLanguageDetectionParameters = {
  version: "jd-language/2",
  detector: { name: "franc", version: "6.2.0" },
  headingMaxCharacters: 60,
  headingMaxWords: 8,
  minChunkLetters: 120,
  shortDocumentLetters: 300,
  insufficientCharacters: 100,
  shortMarginBelow150: 0.15,
  shortMargin: 0.05,
  incidentalShare: 0.15,
  roleLessMinorityShare: 0.3,
  mirrorRatio: 0.6,
  fitFloor: 0.3,
  groupGap: 0.01,
  groupAgreement: 0.75,
  runSampleCharacters: 2048,
  materialScriptShare: 0.05,
} as const;

const allowFranc = supportedLanguages.map((language) => language.franc);
const sentinelAlias: Record<string, string> = { sco: "eng" };
export const confusableGroups: readonly string[][] = [
  ["deu", "nld", "afr"],
  ["dan", "nob", "nno", "swe"],
  ["spa", "cat", "glg", "por", "ita", "fra", "ron"],
  ["hrv", "bos", "srp", "slv"],
  ["ces", "slk", "pol"],
  ["rus", "ukr", "bel"],
  ["bul", "mkd"],
  ["ind", "zlm"],
  ["tur", "azj", "kaz", "uzn"],
  ["lit", "lvs"],
  ["fin", "ekk"],
  ["arb", "pes", "urd"],
];
export const inseparableSets: readonly string[][] = [["hrv", "bos", "srp"], ["ind", "zlm"]];

// ISO 15924 for franc's script expressions (multi-language scripts and the
// single-language ones franc detects by script alone).
const scriptCodes: Record<string, string> = {
  Latin: "Latn", Cyrillic: "Cyrl", Arabic: "Arab", Devanagari: "Deva", Hebrew: "Hebr", Myanmar: "Mymr", Ethiopic: "Ethi",
  cmn: "Hani", jpn: "Jpan", kor: "Hang", ell: "Grek", tha: "Thai", ben: "Beng", kat: "Geor", hye: "Armn", tel: "Telu", tam: "Taml",
  guj: "Gujr", kan: "Knda", mal: "Mlym", pan: "Guru", sin: "Sinh", khm: "Khmr", lao: "Laoo", bod: "Tibt", sat: "Olck", zgh: "Tfng",
  iii: "Yiii", aii: "Syrc",
};

// Trigram models for the absolute fit and the length-stable distance (the
// same data and distance franc itself uses; a test asserts equal ranking).
const models: Record<string, Record<string, Record<string, number>>> = {};
for (const [script, languages] of Object.entries(francData)) {
  models[script] = {};
  for (const [name, model] of Object.entries(languages)) {
    const ranks: Record<string, number> = {};
    model.split("|").forEach((trigram, index) => (ranks[trigram] = index));
    models[script][name] = ranks;
  }
}

const letters = (text: string) => (text.match(/\p{L}/gu) ?? []).length;
const clean = (text: string) => text.replace(/https?:\/\/\S+|www\.\S+|\S+@\S+\.\S+/g, " ").replace(/[\t ]+/g, " ");

function topScript(value: string): string | null {
  let best: string | null = null;
  let bestShare = 0;
  for (const [script, expression] of Object.entries(francExpressions)) {
    const share = (value.match(expression) ?? []).length / (value.length || 1);
    if (share > bestShare) {
      bestShare = share;
      best = script;
    }
  }
  return best;
}

// Shares of the text's letters per script. Only letters are counted on both
// sides: franc's script ranges also match combining marks (Devanagari vowel
// signs, Hebrew points), which are not letters, so counting them made a
// share exceed 1 and the facts invalid (found by the WP-L4 Mode B batch).
export function scriptShares(text: string): Array<{ script: string; share: number }> {
  const total = letters(text) || 1;
  const shares: Array<{ script: string; share: number }> = [];
  for (const [script, expression] of Object.entries(francExpressions)) {
    const count = (text.match(expression) ?? []).filter((match) => /^\p{L}+$/u.test(match)).length;
    if (count) shares.push({ script: scriptCodes[script] ?? script, share: Math.round((count / total) * 100) / 100 });
  }
  return shares.filter((entry) => entry.share > 0).sort((a, b) => b.share - a.share);
}

// Share of the text's trigram occurrences found in the language's model (S2).
export function modelFit(text: string, franc: string): number | null {
  const sample = text.slice(0, jdLanguageDetectionParameters.runSampleCharacters);
  const script = topScript(sample);
  const model = script ? models[script]?.[franc] : undefined;
  if (!model) return null;
  let found = 0;
  let total = 0;
  for (const [trigram, count] of asTuples(sample)) {
    total += count;
    if (trigram in model) found += count;
  }
  return total ? found / total : 0;
}

// franc's distance per trigram (length-stable), allowlisted languages only.
export function rankedDistances(text: string): Array<[string, number]> {
  const sample = text.slice(0, jdLanguageDetectionParameters.runSampleCharacters);
  const script = topScript(sample);
  const languages = script ? models[script] : undefined;
  if (!languages) return [];
  const tuples = asTuples(sample);
  return Object.entries(languages)
    .filter(([name]) => allowFranc.includes(name))
    .map(([name, model]): [string, number] => {
      let distance = 0;
      for (const [trigram, count] of tuples) distance += trigram in model ? Math.abs(count - model[trigram] - 1) : 300;
      return [name, distance / (tuples.length * 300)];
    })
    .sort((a, b) => a[1] - b[1]);
}

interface Classification {
  franc: string;
  margin: number;
}
function classify(text: string): Classification {
  const all = francAll(text, { only: allowFranc, minLength: 10 });
  const [top, second] = all;
  if (!top || top[0] === "und") return { franc: "und", margin: 0 };
  return { franc: top[0], margin: top[1] - (second?.[1] ?? 0) };
}

function sentinelAgrees(text: string, franc: string): boolean {
  const unrestricted = francAll(text.slice(0, jdLanguageDetectionParameters.runSampleCharacters), { minLength: 10 })[0]?.[0];
  if (!unrestricted || unrestricted === "und") return true;
  return unrestricted === franc || allowFranc.includes(unrestricted) || sentinelAlias[unrestricted] === franc;
}

interface Section {
  heading: string | null;
  // Every heading-like line of the section (a run of short lines is often a
  // bullet list); kept for the requirement reader, which reads every line.
  headingLines: string[];
  lines: string[];
}
interface Chunk {
  section: number;
  heading: string | null;
  text: string;
  lines: string[];
  boilerplate: boolean;
  franc: string;
  margin: number;
  letters: number;
}

const isHeading = (line: string) =>
  line.length <= jdLanguageDetectionParameters.headingMaxCharacters &&
  line.split(/\s+/).length <= jdLanguageDetectionParameters.headingMaxWords &&
  /\p{L}/u.test(line) &&
  !/[.!?;,]$/.test(line) &&
  (line.match(/:/g) ?? []).length <= 1 &&
  (!line.includes(":") || line.endsWith(":"));

// Boilerplate lexicon (en, fr, de, es, nl, pl): excluded from coverage only.
export const boilerplatePattern =
  /\b(equal (employment )?opportunit\w*|e\.?e\.?o\b|diversity|inclusion|discriminat\w*|accommodation|privacy|gdpr|data protection|personal data|chancengleichheit|datenschutz|diskriminier\w*|égalité|données personnelles|rgpd|protección de datos|igualdad de oportunidades|privacybeleid|gelijke kansen|ochrona danych|rodo|benefits|perks|avantages|vorteile|wir bieten|nous offrons|was wir bieten|what we offer|beneficios|voordelen|benefity)\b/i;

function sectionsOf(text: string): Section[] {
  const lines = clean(text).split(/\n/).map((line) => line.trim()).filter(Boolean);
  const sections: Section[] = [];
  let current: Section = { heading: null, headingLines: [], lines: [] };
  for (const line of lines) {
    if (isHeading(line)) {
      if (current.lines.length) {
        sections.push(current);
        current = { heading: line, headingLines: [line], lines: [] };
      } else {
        current.heading = line;
        current.headingLines.push(line);
      }
    } else current.lines.push(line);
  }
  sections.push(current);
  return sections;
}

function chunksOf(sections: Section[]): Chunk[] {
  const chunks: Chunk[] = [];
  sections.forEach((section, index) => {
    const boilerplate = boilerplatePattern.test(section.heading ?? "") || (section.lines.length > 0 && section.lines.every((line) => boilerplatePattern.test(line)));
    let accumulated: string[] = [];
    const push = (lines: string[]) =>
      chunks.push({ section: index, heading: section.heading, text: lines.join(" "), lines, boilerplate, franc: "und", margin: 0, letters: 0 });
    for (const line of section.lines) {
      accumulated.push(line);
      if (letters(accumulated.join(" ")) >= jdLanguageDetectionParameters.minChunkLetters) {
        push(accumulated);
        accumulated = [];
      }
    }
    if (accumulated.length) {
      const last = chunks[chunks.length - 1];
      if (last && last.section === index) {
        last.lines.push(...accumulated);
        last.text = last.lines.join(" ");
      } else push(accumulated);
    }
  });
  for (const chunk of chunks) Object.assign(chunk, classify(chunk.text), { letters: letters(chunk.text) });
  return chunks;
}

function evenSample(texts: string[]): string {
  const limit = jdLanguageDetectionParameters.runSampleCharacters;
  const total = texts.reduce((sum, text) => sum + text.length + 1, 0);
  if (total <= limit) return texts.join(" ");
  const step = Math.ceil(total / limit);
  return texts
    .filter((_, index) => index % step === 0)
    .join(" ")
    .slice(0, limit);
}

const toCode = (franc: string) => languageByFranc.get(franc)?.code ?? "und";
const round = (value: number | null, places = 3) => (value === null ? null : Math.round(value * 10 ** places) / 10 ** places);
const groupOf = (franc: string) => confusableGroups.find((group) => group.includes(franc)) ?? [franc];

export function normalizePostingLanguage(value: string | null | undefined): string | null {
  if (!value) return null;
  const primary = value.trim().toLowerCase().split(/[-_]/)[0];
  if (supportedLanguages.some((language) => language.code === primary)) return primary;
  const fromFranc = languageByFranc.get(primary);
  return fromFranc ? fromFranc.code : null;
}

interface Run {
  franc: string;
  chunks: Chunk[];
}

export function detectJdLanguages(description: string | null | undefined, options: { structuredPostingLanguage?: string | null } = {}): AssessedJdLanguage {
  const parameters = jdLanguageDetectionParameters;
  const structured = normalizePostingLanguage(options.structuredPostingLanguage);
  const base = {
    status: "ASSESSED" as const,
    schemaVersion: 2 as const,
    detector: { name: "franc" as const, version: "6.2.0" as const, parameters: "jd-language/2" as const },
    structuredPostingLanguage: structured,
  };
  const text = description ?? "";
  const sections = sectionsOf(text);
  const chunks = chunksOf(sections);
  const substantive = chunks.filter((chunk) => !chunk.boilerplate && chunk.franc !== "und");
  const boilerplateLanguages = [...new Set(chunks.filter((chunk) => chunk.boilerplate && chunk.franc !== "und").map((chunk) => toCode(chunk.franc)))];
  const substantiveText = (substantive.length ? substantive : chunks).map((chunk) => chunk.text).join(" ").replace(/\s+/g, " ").trim();
  const scripts = scriptShares(substantiveText || clean(text));
  const substantiveLetters = substantive.reduce((sum, chunk) => sum + chunk.letters, 0);
  const evidenceFor = (code: string, source: string) => ({ code, excerpt: source.slice(0, 300) });
  const insufficient = (): AssessedJdLanguage => ({
    ...base,
    state: "INSUFFICIENT",
    scripts,
    languages: [],
    boilerplateLanguages,
    structuredDisagreement: false,
    substantiveCharacters: substantiveText.length,
    evidence: [],
  });

  // Short documents: classify the whole substantive text.
  if (substantiveLetters < parameters.shortDocumentLetters) {
    const whole = substantiveText || clean(text).replace(/\s+/g, " ").trim();
    if (whole.length < parameters.insufficientCharacters) return insufficient();
    const result = classify(whole);
    if (result.franc === "und") return insufficient();
    const fit = modelFit(whole, result.franc);
    const sentinel = sentinelAgrees(whole, result.franc);
    const recognized = sentinel && (fit === null || fit >= parameters.fitFloor);
    const required = whole.length < 150 ? parameters.shortMarginBelow150 : parameters.shortMargin;
    const confident = result.margin >= required;
    const code = recognized ? toCode(result.franc) : "und";
    const language: DetectedLanguage = {
      code,
      closestSupported: recognized ? null : toCode(result.franc),
      alternatives: recognized ? inseparable(result.franc) : [],
      coverage: "COMPLETE",
      coverageReason: null,
      share: 1,
      sections: new Set(substantive.map((chunk) => chunk.section)).size || 1,
      roles: postingRoles(chunks.map((chunk) => ({ heading: chunk.heading, text: chunk.text }))),
      confidence: { margin: round(result.margin), fit: round(fit), groupGap: null, groupAgreement: null, sentinel: sentinel ? "AGREES" : "DISAGREES" },
    };
    const state = !recognized ? "UNRECOGNIZED" : !confident ? "UNCERTAIN" : language.alternatives.length ? "AMBIGUOUS" : "CONFIDENT";
    return {
      ...base,
      state,
      scripts,
      languages: [language],
      boilerplateLanguages,
      structuredDisagreement: disagreement(state, [language], structured),
      substantiveCharacters: whole.length,
      evidence: [evidenceFor(code, whole)],
    };
  }

  // Long documents: per-language runs with the safeguards, then coverage.
  const byLanguage = new Map<string, Run>();
  for (const chunk of substantive) {
    const run = byLanguage.get(chunk.franc) ?? { franc: chunk.franc, chunks: [] };
    run.chunks.push(chunk);
    byLanguage.set(chunk.franc, run);
  }
  const contiguous: Array<{ franc: string; letters: number }> = [];
  for (const chunk of substantive) {
    const last = contiguous[contiguous.length - 1];
    if (last && last.franc === chunk.franc) last.letters += chunk.letters;
    else contiguous.push({ franc: chunk.franc, letters: chunk.letters });
  }
  const entries = [...byLanguage.values()]
    .map((run) => {
      const runLetters = run.chunks.reduce((sum, chunk) => sum + chunk.letters, 0);
      const sample = evenSample(run.chunks.map((chunk) => chunk.text));
      const fit = modelFit(sample, run.franc);
      const sentinel = sentinelAgrees(sample, run.franc);
      const recognized = sentinel && (fit === null || fit >= parameters.fitFloor);
      const group = groupOf(run.franc);
      const ranked = rankedDistances(sample);
      const top = ranked[0];
      const rival = ranked.find(([name], index) => index > 0 && group.includes(name) && name !== run.franc);
      const gap = top && rival && top[0] === run.franc ? rival[1] - top[1] : null;
      const groupChunks = substantive.filter((chunk) => group.includes(chunk.franc));
      const agreement = groupChunks.length ? groupChunks.filter((chunk) => chunk.franc === run.franc).length / groupChunks.length : 1;
      const alternatives = new Set<string>(inseparable(run.franc));
      if (gap !== null && gap < parameters.groupGap && rival) alternatives.add(toCode(rival[0]));
      if (agreement < parameters.groupAgreement) for (const chunk of groupChunks) if (chunk.franc !== run.franc) alternatives.add(toCode(chunk.franc));
      const margin = run.chunks.reduce((sum, chunk) => sum + chunk.margin, 0) / run.chunks.length;
      return {
        franc: run.franc,
        runLetters,
        share: runLetters / substantiveLetters,
        runs: contiguous.filter((entry) => entry.franc === run.franc).length,
        sections: new Set(run.chunks.map((chunk) => chunk.section)).size,
        roles: postingRoles(run.chunks.map((chunk) => ({ heading: chunk.heading, text: chunk.text }))) as PostingRole[],
        recognized,
        detected: {
          code: recognized ? toCode(run.franc) : "und",
          closestSupported: recognized ? null : toCode(run.franc),
          alternatives: recognized ? [...alternatives].filter((code) => code !== toCode(run.franc)).sort() : [],
          coverage: "COMPLETE" as DetectedLanguage["coverage"],
          coverageReason: null as DetectedLanguage["coverageReason"],
          share: Math.round((runLetters / substantiveLetters) * 100) / 100,
          sections: 0,
          roles: [] as PostingRole[],
          confidence: {
            margin: round(margin),
            fit: round(fit),
            groupGap: round(gap, 4),
            groupAgreement: round(agreement, 2),
            sentinel: (sentinel ? "AGREES" : "DISAGREES") as "AGREES" | "DISAGREES",
          },
        },
        sample,
      };
    })
    .sort((a, b) => b.runLetters - a.runLetters);

  const primary = entries[0];
  const roleful = entries.filter((entry) => entry.roles.length);
  for (const entry of entries) {
    if (entry === primary) continue;
    if (entry.share < parameters.incidentalShare) {
      entry.detected.coverage = "INCIDENTAL";
      entry.detected.coverageReason = "MINOR_SHARE";
    } else if (!entry.roles.length && roleful.length && entry.share < parameters.roleLessMinorityShare) {
      entry.detected.coverage = "INCIDENTAL";
      entry.detected.coverageReason = "NO_ROLE_CONTENT";
    }
  }
  const counting = entries.filter((entry) => entry.detected.coverage !== "INCIDENTAL");
  let undeterminedRoles = false;
  if (counting.length > 1) {
    if (!counting.some((entry) => entry.roles.length)) undeterminedRoles = true;
    for (const entry of counting) {
      const others = counting.filter((other) => other !== entry);
      const otherRoles = new Set(others.flatMap((other) => other.roles));
      const coversRoles = entry.roles.length > 0 && [...otherRoles].every((role) => entry.roles.includes(role));
      const counterpart = others.sort((a, b) => b.runLetters - a.runLetters)[0];
      const ratio = counterpart ? entry.runLetters / counterpart.runLetters : 1;
      const mirrored = ratio >= parameters.mirrorRatio && ratio <= 1 / parameters.mirrorRatio;
      if (undeterminedRoles) {
        entry.detected.coverage = "PARTIAL";
        entry.detected.coverageReason = "ROLE_COVERAGE_UNDETERMINED";
      } else if (!coversRoles) {
        entry.detected.coverage = "PARTIAL";
        entry.detected.coverageReason = "ROLE_COVERAGE_MISSING";
      } else if (entry.runs !== 1) {
        entry.detected.coverage = "PARTIAL";
        entry.detected.coverageReason = "NOT_CONTIGUOUS";
      } else if (!mirrored) {
        entry.detected.coverage = "PARTIAL";
        entry.detected.coverageReason = "LENGTH_MISMATCH";
      }
    }
    if (!undeterminedRoles && counting.some((entry) => entry.detected.coverage === "PARTIAL")) {
      for (const entry of counting) {
        if (entry.detected.coverage === "COMPLETE") {
          entry.detected.coverage = "PARTIAL";
          entry.detected.coverageReason = "COUNTERPART_PARTIAL";
        }
      }
    }
  }
  for (const entry of entries) {
    entry.detected.sections = entry.sections;
    entry.detected.roles = entry.roles;
  }
  const languages = entries.map((entry) => entry.detected);
  const complete = languages.filter((language) => language.coverage === "COMPLETE");
  const mixed = !undeterminedRoles && counting.length > 1 && counting.some((entry) => entry.detected.coverage === "PARTIAL");
  const whole = classify(evenSample(substantive.map((chunk) => chunk.text)));
  const wholeDisagrees = complete.length > 0 && !complete.some((language) => language.code === toCode(whole.franc) || language.closestSupported === toCode(whole.franc));
  const state: AssessedJdLanguage["state"] = counting.some((entry) => !entry.recognized)
    ? "UNRECOGNIZED"
    : mixed
      ? "MIXED"
      : undeterminedRoles || wholeDisagrees
        ? "UNCERTAIN"
        : complete.some((language) => language.alternatives.length)
          ? "AMBIGUOUS"
          : "CONFIDENT";
  return {
    ...base,
    state,
    scripts,
    languages,
    boilerplateLanguages,
    structuredDisagreement: disagreement(state, languages, structured),
    substantiveCharacters: substantiveText.length,
    evidence: entries.slice(0, 3).map((entry) => evidenceFor(entry.detected.code, entry.sample)),
  };
}

function inseparable(franc: string): string[] {
  const set = inseparableSets.find((group) => group.includes(franc));
  return set ? set.filter((name) => name !== franc).map(toCode).sort() : [];
}

function disagreement(state: AssessedJdLanguage["state"], languages: DetectedLanguage[], structured: string | null): boolean {
  if (!structured || (state !== "CONFIDENT" && state !== "AMBIGUOUS")) return false;
  const complete = languages.filter((language) => language.coverage === "COMPLETE");
  return complete.length > 0 && !complete.some((language) => language.code === structured || language.alternatives.includes(structured));
}

// The description's sections and chunks with their detected language, for the
// shared requirement reader (it reads English text, boilerplate included).
export interface LanguageSegment {
  section: number;
  heading: string | null;
  text: string;
  boilerplate: boolean;
  code: string; // BCP-47, or "und"
  // False when the segment is too short for a reliable language of its own
  // (the reader then uses the posting's complete language).
  reliable: boolean;
  // True for a run of heading-like (short) lines: real headings and short
  // bullet items look alike, so the reader decides line by line.
  headingRun: boolean;
}
export function languageSegments(description: string | null | undefined): LanguageSegment[] {
  const sections = sectionsOf(description ?? "");
  const chunks = chunksOf(sections);
  const segments: LanguageSegment[] = [];
  sections.forEach((section, index) => {
    const own = chunks.filter((chunk) => chunk.section === index);
    // Heading-like lines take the language of their section (or the nearest
    // chunk); a run of them is read under the run's first line as heading.
    if (section.headingLines.length) {
      const nearest = own[0] ?? chunks.find((chunk) => chunk.section > index) ?? chunks[chunks.length - 1];
      const code = nearest ? toCode(nearest.franc) : "und";
      segments.push({
        section: index,
        heading: section.headingLines.length > 1 ? section.headingLines[0] : null,
        text: section.headingLines.join("\n"),
        boilerplate: own.length > 0 && own.every((chunk) => chunk.boilerplate),
        code,
        reliable: false,
        headingRun: true,
      });
    }
    for (const chunk of own) {
      segments.push({
        section: chunk.section,
        heading: chunk.heading,
        text: chunk.lines.join("\n"),
        boilerplate: chunk.boilerplate,
        code: toCode(chunk.franc),
        reliable: chunk.letters >= jdLanguageDetectionParameters.minChunkLetters,
        headingRun: false,
      });
    }
  });
  return segments;
}

// franc's own top language over the allowlist (test support for the
// ranking-equality check of `rankedDistances`).
export function francTopLanguage(text: string, only: readonly string[] = allowFranc): string {
  return francAll(text, { only: [...only], minLength: 10 })[0]?.[0] ?? "und";
}
