// LE-02 (December 9, 2026): the canonical projections of the assessed-
// language fingerprint component (Language Eligibility Plan rev 2.1 §3.6).
// What the language decision reads is in (notes only as {kind, language});
// evidence text, excerpts, evidence ids, character counts, raw shares and
// confidence figures and meaningless order are out. The production service is tested on the test
// database in tests/integration/language-fingerprint.test.ts.
//
// Every description is an authentic posting (approved December 17, 2026;
// tests/fixtures/real-evidence/language/postings, and GitLab 8877426002 as
// retrieved on October 16 in tests/fixtures/sources/greenhouse): trivago
// ("Fluency in German (C1) and English"), N26 (German professional working
// proficiency and English), two Celonis postings stating "German (native or
// fluent) and English" and one stating "German (fluent) and English", and
// GitLab postings with no language qualification. Hand-built confirmed facts
// carry no job-description text.
import { readFileSync } from "node:fs";
import { beforeAll, describe, expect, it } from "vitest";
import {
  canonicalJdLanguageFacts,
  canonicalLanguageProfile,
  canonicalLanguageRequirementFacts,
  languageEligibilityRulesVersion,
  languageFingerprintComponent,
  languageProfileSchema,
  type LanguageProfile,
} from "@ai-career/core";
import { htmlToText, readLanguageFacts } from "@ai-career/normalization";
import { collectPosting, postingById } from "../support/authentic-postings";

const texts: Record<string, string> = {};
beforeAll(async () => {
  for (const id of ["8937853002", "8161390", "8040046003", "8039943003", "8042632003", "8877426002", "8860219002"]) texts[id] = (await collectPosting(postingById(id))).description;
  const october = (JSON.parse(readFileSync("tests/fixtures/sources/greenhouse/response.json", "utf8")) as { jobs: Array<{ id: number; content: string }> }).jobs.find((job) => job.id === 8877426002)!;
  texts["8877426002-october"] = htmlToText(october.content)!;
});
const read = (id: string) => readLanguageFacts({ description: texts[id]!, observedAt: null });
const profile = (german: string): LanguageProfile =>
  languageProfileSchema.parse({
    schemaVersion: 2,
    acceptedJdLanguages: ["en"],
    languages: [
      { code: "en", native: true, proficiency: null },
      { code: "de", native: false, proficiency: { scale: "CEFR", level: german, stated: null } },
    ],
    rejectUnsupportedJdLanguage: true,
    rejectUnmetMandatory: true,
  });
const component = (id: string, languageProfile: LanguageProfile | null, confirmed: Array<{ fieldName: string; value: unknown }> = []) => {
  const facts = read(id);
  return languageFingerprintComponent({ jdLanguage: facts.jdLanguage, languageRequirements: facts.languageRequirements, confirmed, profile: languageProfile });
};
const trivago = "8937853002";

describe("the assessed-language fingerprint component", () => {
  it("is {rules, facts, confirmed, profile} with the language rules version", () => {
    const value = component(trivago, profile("C1"));
    expect(Object.keys(value).sort()).toEqual(["confirmed", "facts", "profile", "rules"]);
    expect(value.rules).toBe(languageEligibilityRulesVersion);
  });

  it("differs for a same-outcome profile change (German C1 → C2)", () => {
    expect(component(trivago, profile("C1"))).not.toEqual(component(trivago, profile("C2")));
  });

  it("differs for a same-outcome change to the assessed requirement and to a confirmation", () => {
    // trivago's German C1 and N26's professional working proficiency: both met at C1.
    expect(component(trivago, profile("C1"))).not.toEqual(component("8161390", profile("C1")));
    const confirmation = (level: string) => [{ fieldName: "languageRequirements", value: { none: false, requirements: [{ language: "de", strength: "REQUIRED", native: false, proficiency: { scale: "CEFR", level }, modality: "ANY" }] } }];
    expect(component(trivago, profile("C1"), confirmation("C1"))).not.toEqual(component(trivago, profile("C1")));
    expect(component(trivago, profile("C1"), confirmation("C1"))).not.toEqual(component(trivago, profile("C1"), confirmation("B2")));
  });

  it("is the same for incidental edits and reordering that change no decision input", () => {
    // The same GitLab listing on October 16 and December 17 (a salary block added).
    expect(texts["8877426002-october"]).not.toBe(texts["8877426002"]);
    expect(component("8877426002-october", profile("C1"))).toEqual(component("8877426002", profile("C1")));
    // Two Celonis postings stating the same requirement in otherwise different text.
    expect(texts["8040046003"]).not.toBe(texts["8039943003"]);
    expect(component("8040046003", profile("C1"))).toEqual(component("8039943003", profile("C1")));
    const reordered = languageProfileSchema.parse({ ...profile("C1"), languages: [...profile("C1").languages].reverse() });
    expect(component(trivago, reordered)).toEqual(component(trivago, profile("C1")));
  });

  it("keeps decision inputs and drops evidence, counts, shares and confidence", () => {
    const facts = read(trivago);
    const jd = canonicalJdLanguageFacts(facts.jdLanguage)!;
    expect(Object.keys(jd).sort()).toEqual(["detector", "languages", "materialScripts", "state", "structuredDisagreement", "structuredPostingLanguage"]);
    expect(jd.languages[0]).toEqual({ code: "en", coverage: "COMPLETE", alternatives: expect.any(Array) });
    const requirements = JSON.stringify(canonicalLanguageRequirementFacts(facts.languageRequirements));
    for (const volatile of ['"evidence"', '"evidenceIds"', '"evidenceId"', '"text"']) expect(requirements).not.toContain(volatile);
    // Reader /5 (§J.3 revision 3): notes and interpreted mentions are read by
    // no decision, so they are not inputs; GitLab's German market and German
    // clients change nothing.
    const noted = canonicalLanguageRequirementFacts(read("8860219002").languageRequirements);
    expect(JSON.stringify(noted)).not.toContain("NATIONALITY_OR_GEOGRAPHY");
    expect(requirements).toContain('"s":"REQUIRED"');
    expect(requirements).toContain("SCALE:CEFR:C1");
  });

  // LE-02 canonical ordering (December 9, independently reproduced): two
  // simultaneous confirmed requirements in either order are the same input.
  const requirement = (language: string, level: string, modality = "ANY", strength = "REQUIRED") => ({ language, strength, native: false, proficiency: { scale: "CEFR", level }, modality });
  const confirmed = (requirements: unknown[]) => [{ fieldName: "languageRequirements", value: { none: false, requirements } }];

  it("is the same for every semantically equivalent permutation", () => {
    const base = component(trivago, profile("C1"), confirmed([requirement("de", "B1"), requirement("fr", "B2")]));
    // coverage: *.*.eligibility:language.FINGERPRINT_ASSESSED_INPUTS
    expect(component(trivago, profile("C1"), confirmed([requirement("fr", "B2"), requirement("de", "B1")]))).toEqual(base);
    const jd = (versions: string[]) => [{ fieldName: "jdLanguages", value: { completeVersions: versions } }];
    // coverage: *.*.eligibility:language.FINGERPRINT_ASSESSED_INPUTS
    expect(component(trivago, profile("C1"), jd(["en", "fr"]))).toEqual(component(trivago, profile("C1"), jd(["fr", "en"])));
    // A confirmed expression: group children in any order, nested groups too.
    const leaf = (language: string) => ({ type: "LANGUAGE", language, strength: "REQUIRED", basis: "EXPLICIT", proficiency: { stated: null, source: "UNSPECIFIED", scale: null, level: null, term: null, context: null, minimum: false, axis: null, mapping: "UNSPECIFIED" }, modality: "ANY", condition: null, evidenceIds: ["confirmed"] });
    const expression = (outer: unknown[]) => [{ fieldName: "languageRequirements", value: { none: false, requirements: [], expression: { type: "ALL_OF", evidenceIds: [], children: outer } } }];
    const nested = (a: string, b: string) => ({ type: "ANY_OF", evidenceIds: [], children: [leaf(a), leaf(b)] });
    // coverage: *.*.eligibility:language.FINGERPRINT_ASSESSED_INPUTS
    expect(component(trivago, profile("C1"), expression([leaf("en"), nested("de", "fr")]))).toEqual(component(trivago, profile("C1"), expression([nested("fr", "de"), leaf("en")])));
    const accepted = (order: string[]) => languageProfileSchema.parse({ ...profile("C1"), acceptedJdLanguages: order });
    // coverage: *.*.eligibility:language.FINGERPRINT_ASSESSED_INPUTS
    expect(component(trivago, accepted(["en", "fr"]))).toEqual(component(trivago, accepted(["fr", "en"])));
  });

  it("differs for every meaningful change, even one that keeps the outcome", () => {
    const base = component(trivago, profile("C1"), confirmed([requirement("de", "B1"), requirement("fr", "B2")]));
    for (const changed of [
      confirmed([requirement("de", "A2"), requirement("fr", "B2")]), // proficiency
      confirmed([requirement("de", "B1"), requirement("es", "B2")]), // language
      confirmed([requirement("de", "B1"), requirement("fr", "B2", "ANY", "PREFERRED")]), // strength
      confirmed([requirement("de", "B1", "WRITTEN"), requirement("fr", "B2")]), // modality
      confirmed([requirement("de", "B1")]), // one requirement removed
    ]) {
      // coverage: *.*.eligibility:language.FINGERPRINT_ASSESSED_INPUTS
      expect(component(trivago, profile("C1"), changed)).not.toEqual(base);
    }
    // A captured level term: Celonis "German (native or fluent)" vs "German (fluent)".
    // coverage: *.*.eligibility:language.FINGERPRINT_ASSESSED_INPUTS
    expect(component("8040046003", profile("C1"))).not.toEqual(component("8042632003", profile("C1")));
  });

  it("is null for unassessed facts and no profile", () => {
    expect(canonicalJdLanguageFacts({})).toBeNull();
    expect(canonicalLanguageRequirementFacts({})).toBeNull();
    expect(canonicalLanguageProfile(null)).toBeNull();
  });
});
