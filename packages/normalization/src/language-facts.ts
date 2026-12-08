// The two Amendment L normalized facts and their provenance, read once per
// normalization by both shared normalizers (retrieved and manual), from the
// stored description only (Language Eligibility Plan §3.1, §3.4, §7).
import type { AssessedJdLanguage, AssessedLanguageRequirements, FieldProvenanceInput } from "@ai-career/core";
import { detectJdLanguages, normalizePostingLanguage } from "./language-detection";
import { readLanguageRequirements } from "./language-requirements";

export const languageProvenanceSourceFields = {
  detector: "detector:jd-language",
  requirements: "rawText:language-requirement",
  postingLanguage: "source.postingLanguage",
} as const;

export function readLanguageFacts(input: {
  description: string | null | undefined;
  structuredPostingLanguage?: string | null;
  observedAt: Date | null;
}): { jdLanguage: AssessedJdLanguage; languageRequirements: AssessedLanguageRequirements; provenance: FieldProvenanceInput[] } {
  const jdLanguage = detectJdLanguages(input.description, { structuredPostingLanguage: input.structuredPostingLanguage ?? null });
  const languageRequirements = readLanguageRequirements(input.description, jdLanguage);
  const provenance: FieldProvenanceInput[] = [];
  const excerpt = jdLanguage.evidence.map((item) => item.excerpt).join("\n…\n");
  provenance.push({
    fieldName: "jdLanguage",
    sourceField: languageProvenanceSourceFields.detector,
    kind: "DETERMINISTIC",
    normalizedValue: { state: jdLanguage.state, languages: jdLanguage.languages.map((language) => `${language.code}:${language.coverage}`) },
    sourceReference: null,
    sourceText: excerpt || null,
    collectedAt: input.observedAt,
  });
  const posting = normalizePostingLanguage(input.structuredPostingLanguage);
  if (input.structuredPostingLanguage && posting) {
    provenance.push({
      fieldName: "jdLanguage",
      sourceField: languageProvenanceSourceFields.postingLanguage,
      kind: "DIRECT",
      normalizedValue: posting,
      sourceReference: null,
      sourceText: input.structuredPostingLanguage,
      collectedAt: input.observedAt,
    });
  }
  if (languageRequirements.evidence.length || languageRequirements.uninterpreted.length) {
    provenance.push({
      fieldName: "languageRequirements",
      sourceField: languageProvenanceSourceFields.requirements,
      kind: "DETERMINISTIC",
      normalizedValue: { summary: languageRequirements.summary },
      sourceReference: null,
      sourceText: languageRequirements.evidence.map((item) => item.text).join("\n").slice(0, 2000) || null,
      collectedAt: input.observedAt,
    });
  }
  return { jdLanguage, languageRequirements, provenance };
}
