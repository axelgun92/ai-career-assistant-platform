// Layer 1 (original real evidence): the complete disclosed Qevlar AI posting
// (opportunity cc86a16b-6cb6-450f-8aef-5e28fcb5375f; K5). The whole retained
// description is read, not the isolated statement: section context ("Who
// You Are", a qualification list), the rest of the posting (markets,
// customers, offices) and the mixed-strength line. Expected values come
// from the specification (§3.3 section defaults and cues; K3), not from the
// current output. The other retained real statements RS01–RS12 and RN01–RN08
// stay asserted in tests/unit/language-requirements-real.test.ts.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { expectedOutcome } from "../support/language-oracle/evaluate";
import { log } from "../support/language-oracle/harness";
import { all, has, identityOf, lang, normalizeSpec, posting, profile, term } from "../support/language-oracle/spec";
import { expressionOf, observe, project, read } from "../support/language-oracle/sut";

// The oracle suites run in the default unit suite (design §I.1); their
// generated checks take longer than the default per-test timeout.
vi.setConfig({ testTimeout: 120_000 });

const fixture = JSON.parse(readFileSync("tests/fixtures/real-evidence/language/requirements/disclosed/cc86a16b-qevlar.json", "utf8")) as { description: string; sha256: string; languageStatement: string };
const spec = posting(all(lang("en", "REQUIRED", { levels: [term("fluent")] }), lang("fr", "PREFERRED")));
const profiles = [
  profile("native-english", has("en")),
  profile("native-english-native-french", has("en"), has("fr")),
  profile("english-C2", has("en", "C2")),
  profile("english-C1", has("en", "C1")),
  profile("english-B2", has("en", "B2")),
  profile("no-english-native-french", has("fr")),
];

describe("[REAL/disclosed-posting] cc86a16b Qevlar AI Customer Success Manager", () => {
  it("is the disclosed text, byte for byte", () => {
    expect(createHash("sha256").update(fixture.description, "utf8").digest("hex")).toBe(fixture.sha256);
    expect(fixture.description).toContain(fixture.languageStatement);
  });

  it("is an English posting (the accepted posting language is separate from professional proficiency)", () => {
    const facts = read(fixture.description);
    expect(facts.jdLanguage.languages.find((language) => language.code === "en")?.coverage).toBe("COMPLETE");
  });

  it("representation: English REQUIRED fluent, French PREFERRED, nothing else", () => {
    const projected = project(expressionOf(read(fixture.description)));
    const mismatches = identityOf(projected ? normalizeSpec(projected) : null) === identityOf(normalizeSpec(spec.root!)) ? [] : [`expected ${identityOf(normalizeSpec(spec.root!))}, got ${identityOf(projected ? normalizeSpec(projected) : null)}`];
    log({ suite: "real", family: "REAL", construct: "disclosed-posting", id: "cc86a16b", property: "representation", mismatches });
    expect(mismatches).toEqual([]);
  });

  it("eligibility: the French preference never weakens the English requirement", () => {
    const facts = read(fixture.description);
    const mismatches = profiles.flatMap((item) => {
      const expected = expectedOutcome(spec, item).status;
      const observed = observe(facts, item).status;
      return observed === expected ? [] : [`[${item.name}] expected ${expected}, got ${observed}`];
    });
    log({ suite: "real", family: "REAL", construct: "disclosed-posting", id: "cc86a16b", property: "eligibility", mismatches });
    expect(mismatches).toEqual([]);
  });
});
