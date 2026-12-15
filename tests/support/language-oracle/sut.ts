// Language requirement verification oracle (P1): the system-under-test
// adapter. The ONLY oracle module that touches production code. It drives
// the production pipeline exactly as the normalizers do (readLanguageFacts →
// languageEligibility, and the production fingerprint component the triage
// service hashes), converts oracle profiles to production profiles, and
// projects the production requirement expression into the oracle's semantic
// model so representations can be compared with the specification.
//
// The projection reads the stored contract (reader /2–/4 today). For reader
// /5 (P3, K2) it also reads the additive fields proposed in
// LANGUAGE_READER_VERIFICATION_DESIGN.md §J: `proficiencyAlternatives` on a
// leaf and `scope` on a condition. Absent fields project to what the stored
// facts actually say: no alternatives, and a condition whose scope is
// UNESTABLISHED (never an invented scope).
import {
  languageEligibility,
  languageFingerprintComponent,
  languageProfileSchema,
  type LanguageProfile,
  type LanguageRequirementNode,
  type Proficiency,
} from "@ai-career/core";
import { readLanguageFacts } from "@ai-career/normalization";
import type { Level, OracleProfile, SpecNode } from "./spec";

export type Facts = ReturnType<typeof readLanguageFacts>;

export function toProductionProfile(oracle: OracleProfile): LanguageProfile {
  return languageProfileSchema.parse({
    schemaVersion: 2,
    acceptedJdLanguages: ["en"],
    languages: oracle.languages.map((entry) => ({
      code: entry.code,
      native: entry.level === "NATIVE",
      proficiency: entry.level === "NATIVE" ? null : { scale: "CEFR", level: entry.level, stated: null },
      ...(entry.written ? { written: { scale: "CEFR", level: entry.written, stated: null } } : {}),
      ...(entry.spoken ? { spoken: { scale: "CEFR", level: entry.spoken, stated: null } } : {}),
    })),
    rejectUnsupportedJdLanguage: true,
    rejectUnmetMandatory: true,
  });
}

const factsCache = new Map<string, Facts>();
export function read(description: string): Facts {
  let facts = factsCache.get(description);
  if (!facts) {
    facts = readLanguageFacts({ description, observedAt: null });
    factsCache.set(description, facts);
  }
  return facts;
}

export interface Observed {
  status: "NOT_CONFIGURED" | "NOT_ASSESSED" | "COMPATIBLE" | "REVIEW" | "REJECT";
  codes: string[];
  states: string[];
}
export function observe(facts: Facts, profile: OracleProfile): Observed {
  const result = languageEligibility({ jdLanguage: facts.jdLanguage, languageRequirements: facts.languageRequirements, profile: toProductionProfile(profile) });
  return { status: result.status, codes: result.reasons.map((reason) => reason.code), states: (result.counterparts ?? []).map((item) => item.state) };
}

// The fingerprint inputs: the exact component the production triage service
// hashes (pre-evaluator-triage-service.ts), for a fixed profile and no
// confirmed facts.
const fixedProfile = toProductionProfile({ name: "fingerprint", languages: [{ code: "en", level: "NATIVE" }] });
export function fingerprint(facts: Facts, options: { withoutNotes?: boolean } = {}): string {
  const component = languageFingerprintComponent({ jdLanguage: facts.jdLanguage, languageRequirements: facts.languageRequirements, confirmed: [], profile: fixedProfile });
  if (options.withoutNotes && component.facts.languageRequirements) {
    const { notes: _notes, ...rest } = component.facts.languageRequirements as Record<string, unknown>;
    return JSON.stringify({ ...component, facts: { ...component.facts, languageRequirements: rest } });
  }
  return JSON.stringify(component);
}

// ---------------------------------------------------------------------------
// Projection of the production expression into the oracle model.
// ---------------------------------------------------------------------------
const termLevel: Record<string, string> = {
  fluent: "fluent",
  conversational: "conversational",
  "business level": "business",
  excellent: "excellent",
  "near-native": "near-native",
  basic: "basic",
};
export function levelOf(proficiency: Proficiency): Level {
  if (proficiency.source === "NATIVE_CATEGORY") return { kind: "NATIVE" };
  if (proficiency.source === "SCALE" && proficiency.scale === "CEFR" && proficiency.level) return { kind: "CEFR", level: proficiency.level as "B2" };
  if (proficiency.source === "EMPLOYER_TERM" && proficiency.term) {
    if (proficiency.term === "fluent" && proficiency.context !== "PROFESSIONAL") return { kind: "TERM", term: "fluent(undetermined)" as "fluent" };
    return { kind: "TERM", term: (termLevel[proficiency.term] ?? proficiency.term) as "fluent" };
  }
  if (proficiency.source === "SCALE") return { kind: "TERM", term: `${proficiency.scale}:${proficiency.level}` as "fluent" };
  return { kind: "NONE" };
}

type Leaf = Extract<LanguageRequirementNode, { type: "LANGUAGE" }> & {
  proficiencyAlternatives?: Proficiency[];
  condition: (NonNullable<Extract<LanguageRequirementNode, { type: "LANGUAGE" }>["condition"]> & { scope?: { target?: string } }) | null;
};

export function project(node: LanguageRequirementNode | null): SpecNode | null {
  if (!node) return null;
  if (node.type === "LANGUAGE") {
    const leaf = node as Leaf;
    const levels = [leaf.proficiency, ...(leaf.proficiencyAlternatives ?? [])].map(levelOf);
    const condition =
      !leaf.condition || leaf.condition.sourceApplicability === "ALWAYS"
        ? null
        : { target: leaf.condition.sourceApplicability === "NEVER" ? "NEVER" : (leaf.condition.scope?.target ?? "UNESTABLISHED") };
    return { t: "lang", lang: leaf.language, strength: leaf.strength, levels, modality: leaf.modality, condition };
  }
  if (node.type === "UNCERTAIN") {
    const readings = node.readings.map(project).filter((reading): reading is SpecNode => reading !== null);
    return { t: "unresolved", readings: readings.length ? readings : null, why: node.reason };
  }
  const children = node.children.map(project).filter((child): child is SpecNode => child !== null);
  return { t: node.type === "ALL_OF" ? "all" : "any", children };
}

export function expressionOf(facts: Facts): LanguageRequirementNode | null {
  return facts.languageRequirements.expression ?? null;
}
