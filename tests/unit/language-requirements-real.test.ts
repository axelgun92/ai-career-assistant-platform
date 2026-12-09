// Layer 1 real-world evidence for professional language requirement
// interpretation: original employer statements, read in their full original
// postings by the production reader, with expected facts and eligibility set
// from the approved specification (tests/fixtures/real-evidence/language/
// requirements/statements.json). Synthetic and derived variations live in
// language-requirements-association.test.ts.
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { languageEligibility, type LanguageProfile, type LanguageRequirementNode } from "../../packages/core/src/language";
import { detectJdLanguages } from "../../packages/normalization/src/language-detection";
import { readLanguageRequirements } from "../../packages/normalization/src/language-requirements";

type Locator = { corpus?: "differential" | "lv2"; id?: string; page?: string; excerpt?: string };
type ExpectedLeaf = { language: string; strength: string; proficiencyTerm?: string; proficiencyStated?: string; cefr?: string; modality?: string };
type Statement = {
  id: string;
  text: Locator;
  statement: string;
  expected: { leaves: ExpectedLeaf[]; operator?: string | null; uninterpreted?: string };
  eligibility: Record<string, string>;
};
type Negative = { id: string; text: Locator; excerpt: string; class: string };

const evidence = JSON.parse(readFileSync("tests/fixtures/real-evidence/language/requirements/statements.json", "utf8")) as {
  evidence: string;
  profiles: Record<string, { acceptedJdLanguages: string[]; languages: Array<{ code: string; native?: boolean; cefr?: string }> }>;
  statements: Statement[];
  negativeControls: Negative[];
};
const differential = new Map(
  (JSON.parse(gunzipSync(readFileSync("tests/fixtures/normalization-differential/corpus-d876351.json.gz")).toString("utf8")).entries as Array<{ id: string; input: Array<{ description: string }> }>).map((entry) => [entry.id, entry.input[0].description]),
);
const lv2 = new Map(
  (JSON.parse(gunzipSync(readFileSync("tests/fixtures/real-evidence/language/lv2/corpus-docs.json.gz")).toString("utf8")) as Array<{ id: string; text: string }>).map((doc) => [doc.id, doc.text]),
);
// An excerpt is read on its own; its page (or corpus record) is the original.
const originalOf = (locator: Locator) => (locator.page ? readFileSync(locator.page, "utf8") : locator.corpus === "lv2" ? lv2.get(locator.id!) : differential.get(locator.id!))!;
const textOf = (locator: Locator) => locator.excerpt ?? originalOf(locator);

const profile = (name: string): LanguageProfile => {
  const spec = evidence.profiles[name]!;
  return {
    schemaVersion: 2,
    acceptedJdLanguages: spec.acceptedJdLanguages,
    languages: spec.languages.map((entry) => ({
      code: entry.code,
      native: entry.native ?? false,
      proficiency: entry.cefr ? { scale: "CEFR", level: entry.cefr, stated: null } : null,
    })),
    rejectUnsupportedJdLanguage: true,
    rejectUnmetMandatory: true,
  };
};

const leaves = (node: LanguageRequirementNode | null): Array<Extract<LanguageRequirementNode, { type: "LANGUAGE" }>> =>
  !node ? [] : node.type === "LANGUAGE" ? [node] : node.type === "UNCERTAIN" ? [] : node.children.flatMap(leaves);
const uncertainNodes = (node: LanguageRequirementNode | null): string[] =>
  !node ? [] : node.type === "UNCERTAIN" ? [node.reason] : node.type === "LANGUAGE" ? [] : node.children.flatMap(uncertainNodes);
const operatorOver = (node: LanguageRequirementNode | null, codes: string[]): string | null => {
  // The lowest group whose leaves are exactly the expected languages.
  if (!node || node.type === "LANGUAGE" || node.type === "UNCERTAIN") return null;
  const own = [...new Set(leaves(node).map((leaf) => leaf.language))].sort();
  for (const child of node.children) {
    const found = operatorOver(child, codes);
    if (found) return found;
  }
  return JSON.stringify(own) === JSON.stringify([...codes].sort()) ? node.type : null;
};

const read = (text: string) => {
  const jdLanguage = detectJdLanguages(text);
  return { jdLanguage, requirements: readLanguageRequirements(text, jdLanguage) };
};

describe("real employer language requirement statements", () => {
  it("is real evidence and every statement occurs verbatim in its original text", () => {
    expect(evidence.evidence).toBe("real");
    for (const statement of evidence.statements) {
      expect(textOf(statement.text), statement.id).toContain(statement.statement);
      for (const line of (statement.text.excerpt ?? "").split("\n")) expect(originalOf(statement.text), statement.id).toContain(line);
    }
    for (const control of evidence.negativeControls) for (const line of control.excerpt.split("\n")) expect(originalOf(control.text), control.id).toContain(line);
  });

  it.each(evidence.statements.map((statement) => [statement.id, statement] as const))("%s: normalized facts", (_id, statement) => {
    const { requirements } = read(textOf(statement.text));
    if (statement.expected.uninterpreted) {
      // coverage: *.*.languageRequirements.REAL_EMPLOYER_STATEMENTS
      expect({ leaves: leaves(requirements.expression).length, uninterpreted: requirements.uninterpreted.some((entry) => entry.language === statement.expected.uninterpreted) }).toEqual({
        leaves: 0,
        uninterpreted: true,
      });
      return;
    }
    const actual = leaves(requirements.expression);
    const relevant = statement.expected.leaves.map((want) => {
      const leaf = actual.find((candidate) => candidate.language === want.language && candidate.strength === want.strength);
      return {
        language: want.language,
        strength: leaf?.strength ?? "missing",
        ...(want.proficiencyTerm ? { proficiencyTerm: leaf?.proficiency.term ?? null } : {}),
        ...(want.proficiencyStated ? { proficiencyStated: leaf?.proficiency.stated?.toLowerCase() ?? null } : {}),
        ...(want.cefr ? { cefr: leaf?.proficiency.scale === "CEFR" ? leaf.proficiency.level : null } : {}),
        ...(want.modality ? { modality: leaf?.modality ?? null } : {}),
      };
    });
    // coverage: *.*.languageRequirements.REAL_EMPLOYER_STATEMENTS *.*.languageRequirements.EMPLOYER_TERMS *.*.languageRequirements.ALL_OF *.*.languageRequirements.PREFERRED_OPTIONAL *.*.languageRequirements.SECTION_CONTEXT
    expect({
      leaves: relevant,
      uncertain: uncertainNodes(requirements.expression),
      ...(statement.expected.operator ? { operator: operatorOver(requirements.expression, statement.expected.leaves.map((leaf) => leaf.language)) } : {}),
    }).toEqual({
      leaves: statement.expected.leaves.map((want) => ({
        language: want.language,
        strength: want.strength,
        ...(want.proficiencyTerm ? { proficiencyTerm: want.proficiencyTerm } : {}),
        ...(want.proficiencyStated ? { proficiencyStated: want.proficiencyStated } : {}),
        ...(want.cefr ? { cefr: want.cefr } : {}),
        ...(want.modality ? { modality: want.modality } : {}),
      })),
      uncertain: [],
      ...(statement.expected.operator ? { operator: statement.expected.operator } : {}),
    });
  });

  it.each(evidence.statements.map((statement) => [statement.id, statement] as const))("%s: eligibility for each profile", (_id, statement) => {
    const { jdLanguage, requirements } = read(textOf(statement.text));
    const actual = Object.fromEntries(
      Object.keys(statement.eligibility).map((name) => [name, languageEligibility({ jdLanguage, languageRequirements: requirements, profile: profile(name) }).status]),
    );
    // coverage: *.*.eligibility:language.REAL_EMPLOYER_STATEMENTS
    expect(actual).toEqual(statement.eligibility);
  });

  it.each(evidence.negativeControls.map((control) => [control.id, control] as const))("%s: incidental or communication-only wording adds no requirement", (_id, control) => {
    if (!["RN01", "RN02", "RN03", "RN04"].includes(control.id)) {
      // Read the excerpt on its own: it must add no requirement.
      const { requirements } = read(control.excerpt);
      // coverage: *.*.languageRequirements.REAL_INCIDENTAL_CONTROLS
      expect(leaves(requirements.expression).map((leaf) => leaf.language)).toEqual([]);
      return;
    }
    const { requirements } = read(textOf(control.text));
    const languages = leaves(requirements.expression).map((leaf) => leaf.language);
    const unexpected = { RN01: languages, RN02: languages.filter((code) => code !== "fr" && code !== "en"), RN03: languages.filter((code) => code === "nb" || code === "no" || code === "nn"), RN04: languages }[control.id] ?? languages;
    // coverage: *.*.languageRequirements.REAL_INCIDENTAL_CONTROLS
    expect(unexpected).toEqual([]);
  });
});
