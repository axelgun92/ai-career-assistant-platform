// The language requirement verification oracle itself (P1, December 15,
// 2026): it reproduces the approved policy's own examples, and it is
// independent of the production implementation. These checks pass on any
// branch; the oracle's verdicts on production behaviour are in
// tests/language-oracle/ (pnpm test:language-oracle).
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { compareLevel, compareVersions, evaluate, expectedAcceptedNonEnglishOnly, expectedBilingual, expectedOutcome, expectedWithUninterpretedMention } from "../support/language-oracle/evaluate";
import { contractViolations } from "../support/language-oracle/legacy-contract";
import { all, any, cefr, condition, has, identityOf, lang, NATIVE, NONE, normalizeSpec, posting, profile, term, unestablishedCondition, unresolved } from "../support/language-oracle/spec";

const user = (level: "NATIVE" | "C2" | "C1" | "B2" | "B1") => (level === "NATIVE" ? { native: true, level: null } : { native: false, level });
const alex = profile("alex", has("en"));

describe("oracle §5.3 comparison reproduces the plan's validated examples", () => {
  it.each([
    [cefr("B2"), "B2", "MET"],
    [cefr("B2"), "C1", "MET"],
    [cefr("B2"), "B1", "UNMET"],
    [NATIVE, "C2", "UNCERTAIN"],
    [NATIVE, "B2", "UNMET"],
    [term("fluent"), "C1", "UNCERTAIN"],
    [term("fluent"), "B2", "UNMET"],
    [term("excellent"), "C1", "UNCERTAIN"],
    [NONE, "C1", "UNCERTAIN"],
    [NONE, "NATIVE", "MET"],
  ] as const)("%o against %s → %s", (level, userLevel, expected) => {
    expect(compareLevel(level, user(userLevel))).toBe(expected);
  });
  it("a missing language is UNMET", () => expect(compareLevel(NONE, null)).toBe("UNMET"));
});

describe("oracle §5.4 recursive evaluation and K4 alternatives", () => {
  const p = profile("p", has("en"), has("de", "C1"));
  it("ANY_OF: a MET alternative conclusively resolves sibling uncertainty", () => {
    expect(evaluate(any(lang("en"), lang("de")), p).result).toBe("MET");
    expect(evaluate(any(lang("fr"), lang("de")), p).result).toBe("UNCERTAIN");
  });
  it("ALL_OF: an UNMET member is conclusive", () => expect(evaluate(all(lang("fr"), lang("de")), p).result).toBe("UNMET"));
  it("preferred, optional and not-required leaves are not applicable", () => {
    for (const strength of ["PREFERRED", "OPTIONAL", "NOT_REQUIRED"] as const) expect(evaluate(lang("fr", strength), p).result).toBe("NA");
  });
  it("an unresolved node is decided only when every reading agrees", () => {
    expect(evaluate(unresolved("x", [lang("en"), lang("en", "REQUIRED", { levels: [term("fluent")] })]), p).result).toBe("MET");
    expect(evaluate(unresolved("x", [lang("en"), lang("fr")]), p).result).toBe("UNCERTAIN");
    expect(evaluate(unresolved("x"), p).result).toBe("UNCERTAIN");
  });
  it("a condition leaves a mandatory requirement as stated", () => {
    // Policy of December 15, 2026: a condition attached to a mandatory requirement
    // never decides eligibility (superseding the conditional-applicability rule).
    // The result is exactly that of the same requirement without a condition.
    expect(evaluate(lang("fr", "REQUIRED", { condition: condition("region:dach") }), p)).toEqual({ result: "UNMET" });
    expect(evaluate(lang("en", "REQUIRED", { condition: condition("region:dach") }), p)).toEqual({ result: "MET" });
    expect(evaluate(lang("de", "REQUIRED", { condition: condition("region:dach") }), p)).toEqual(evaluate(lang("de"), p));
  });
  it("K4: met when any alternative is met, unmet only when all are clearly unmet", () => {
    const nativeOrNear = lang("de", "REQUIRED", { levels: [NATIVE, term("near-native")] });
    expect(evaluate(nativeOrNear, profile("x", has("de"))).result).toBe("MET");
    expect(evaluate(nativeOrNear, profile("x", has("de", "C2"))).result).toBe("UNCERTAIN");
    expect(evaluate(nativeOrNear, profile("x", has("de", "C1"))).result).toBe("UNMET");
    const nativeOrFluent = lang("de", "REQUIRED", { levels: [NATIVE, term("fluent")] });
    expect(evaluate(nativeOrFluent, profile("x", has("de", "C1"))).result).toBe("UNCERTAIN");
    expect(evaluate(nativeOrFluent, profile("x", has("de", "B2"))).result).toBe("UNMET");
  });
  it("BOTH modality combines the written and spoken comparisons", () => {
    const both = lang("de", "REQUIRED", { levels: [cefr("C1")], modality: "BOTH" });
    expect(evaluate(both, profile("x", has("de", "B2", { written: "C1", spoken: "B1" }))).result).toBe("UNMET");
    expect(evaluate(both, profile("x", has("de", "B2", { written: "C1", spoken: "C1" }))).result).toBe("MET");
    expect(evaluate(lang("de", "REQUIRED", { levels: [cefr("C1")], modality: "WRITTEN" }), profile("x", has("de", "B2", { written: "C1", spoken: "B1" }))).result).toBe("MET");
  });
});

describe("oracle §6.4 outcomes with Alex's profile (English rows)", () => {
  it.each([
    ["fluent German required", posting(lang("de", "REQUIRED", { levels: [term("fluent")] })), "REJECT"],
    ["French B2 required", posting(lang("fr", "REQUIRED", { levels: [cefr("B2")] })), "REJECT"],
    ["German preferred", posting(lang("de", "PREFERRED")), "COMPATIBLE"],
    ["English required + Polish desirable", posting(lang("en"), lang("pl", "PREFERRED")), "COMPATIBLE"],
    ["English or German required", posting(any(lang("en"), lang("de"))), "COMPATIBLE"],
    ["English and German required", posting(all(lang("en"), lang("de"))), "REJECT"],
    ["no requirements", posting(), "COMPATIBLE"],
    ["ambiguous mandatory requirement", posting(unresolved("unnamed")), "REVIEW"],
    // Superseded rev 2.1 row (policy of December 15, 2026): Reject.
    ["German for one of several optional assignments", posting(lang("de", "REQUIRED", { condition: condition("region:dach") })), "REJECT"],
  ] as const)("%s → %s", (_label, spec, status) => {
    expect(expectedOutcome(spec, alex).status).toBe(status);
  });
});

describe("oracle LE-01 (generalized) complete parallel versions", () => {
  const germanB2 = profile("de-B2", has("en"), has("de", "B2"));
  it("a material difference is Needs Review even when both versions are individually compatible", () => {
    const result = expectedBilingual(posting(all(lang("en", "REQUIRED", { levels: [cefr("B2")] }), lang("de", "REQUIRED", { levels: [cefr("C1")] }))), posting(all(lang("en", "REQUIRED", { levels: [cefr("C1")] }), lang("de", "REQUIRED", { levels: [cefr("B2")] }))), profile("both", has("en"), has("de")));
    expect(result).toMatchObject({ status: "REVIEW", state: "DIFFERS" });
  });
  it("a disputed requirement never rejects on its own", () => {
    expect(expectedBilingual(posting(lang("de", "REQUIRED", { levels: [cefr("C1")] })), posting(lang("de", "REQUIRED", { levels: [cefr("B2")] })), germanB2).status).toBe("REVIEW");
    expect(expectedBilingual(posting(all(lang("fr"), lang("de"))), posting(any(lang("fr"), lang("de"))), profile("fr", has("en"), has("fr"))).status).toBe("REVIEW");
  });
  it("an undisputed unmet requirement still rejects", () => {
    expect(expectedBilingual(posting(all(lang("es"), lang("de", "PREFERRED"))), posting(all(lang("es"), lang("de"))), profile("en", has("en"))).status).toBe("REJECT");
  });
  it("preferred versus optional or not required is immaterial", () => {
    expect(expectedBilingual(posting(lang("de", "PREFERRED")), posting(lang("de", "OPTIONAL")), alex)).toMatchObject({ status: "COMPATIBLE", state: "IMMATERIAL" });
  });
  it("an unnamed foreign requirement is unresolved and material when the English version is met", () => {
    expect(expectedBilingual(posting(lang("en")), posting(lang("en"), unresolved("unnamed")), alex)).toMatchObject({ status: "REVIEW", state: "UNRESOLVED" });
  });
  it("the same requirement attached to different circumstances does not differ", () => {
    // Policy of December 15, 2026: a condition attached to a mandatory requirement
    // never decides eligibility (superseding the conditional-applicability rule).
    const dach = posting(lang("de", "REQUIRED", { condition: condition("region:dach") }));
    const france = posting(lang("de", "REQUIRED", { condition: condition("country:fr") }));
    expect(expectedBilingual(dach, france, profile("de", has("en"), has("de")))).toMatchObject({ status: "COMPATIBLE", state: "EQUIVALENT" });
    expect(expectedBilingual(dach, france, profile("en", has("en")))).toMatchObject({ status: "REJECT", state: "EQUIVALENT" });
  });
});

describe("oracle C1: clause identity and grouped uncertainty in complete parallel versions", () => {
  const writtenSpoken = (written: "C1" | "B2", spoken: "C1" | "B2") => all(lang("de", "REQUIRED", { levels: [cefr(written)], modality: "WRITTEN" }), lang("de", "REQUIRED", { levels: [cefr(spoken)], modality: "SPOKEN" }));
  const writerC1SpeakerB2 = profile("w-C1-s-B2", has("en"), has("de", "B2", { written: "C1", spoken: "B2" }));
  it("keeps several clauses for one language: written C1 + spoken B2 vs written C1 + spoken C1 differs", () => {
    expect(compareVersions(posting(writtenSpoken("C1", "B2")), posting(writtenSpoken("C1", "C1"))).disputed).toEqual(["de"]);
    expect(expectedBilingual(posting(writtenSpoken("C1", "B2")), posting(writtenSpoken("C1", "C1")), writerC1SpeakerB2)).toMatchObject({ status: "REVIEW", state: "DIFFERS" });
  });
  it("reordering equivalent clauses is equivalent", () => {
    const reordered = all(lang("de", "REQUIRED", { levels: [cefr("B2")], modality: "SPOKEN" }), lang("de", "REQUIRED", { levels: [cefr("C1")], modality: "WRITTEN" }));
    expect(compareVersions(posting(writtenSpoken("C1", "B2")), posting(reordered))).toEqual({ disputed: [], disputedClauses: [], unresolved: false, immaterial: false });
    expect(expectedBilingual(posting(writtenSpoken("C1", "B2")), posting(reordered), writerC1SpeakerB2)).toMatchObject({ status: "COMPATIBLE", state: "EQUIVALENT" });
  });
  it("a level stated in one version only is unresolved, not a difference; the native-speaker control stays compatible", () => {
    const c1 = posting(lang("de", "REQUIRED", { levels: [cefr("C1")] }));
    const unstated = posting(lang("de"));
    expect(compareVersions(c1, unstated)).toEqual({ disputed: [], disputedClauses: [], unresolved: true, immaterial: false });
    expect(expectedBilingual(c1, unstated, profile("native", has("en"), has("de"))).status).toBe("COMPATIBLE");
    expect(expectedBilingual(c1, unstated, profile("de-C1", has("en"), has("de", "C1")))).toMatchObject({ status: "REVIEW", state: "UNRESOLVED" });
  });
  it("an unresolved alternative stays in its one-of group: a user meeting the English alternative is compatible", () => {
    const counterpart = posting(any(lang("en"), unresolved("unnamed language")));
    expect(expectedBilingual(posting(lang("en")), counterpart, profile("native-en", has("en"))).status).toBe("COMPATIBLE");
    expect(expectedBilingual(posting(lang("en")), counterpart, profile("no-en", has("fr"))).status).toBe("REJECT");
    // The same unresolved requirement as an additional simultaneous one is material.
    expect(expectedBilingual(posting(lang("en")), posting(all(lang("en"), unresolved("unnamed language"))), profile("native-en", has("en")))).toMatchObject({ status: "REVIEW", state: "UNRESOLVED" });
  });
  it("generalizes across languages, levels, modality, conditions and nesting", () => {
    const nested = all(lang("en"), any(lang("de"), lang("fr")));
    expect(compareVersions(posting(nested), posting(all(any(lang("fr"), lang("de")), lang("en")))).disputed).toEqual([]);
    expect(compareVersions(posting(nested), posting(all(lang("en"), lang("de"), lang("fr")))).disputed.length).toBeGreaterThan(0);
    const conditional = (target: string) => lang("es", "REQUIRED", { levels: [term("fluent")], condition: condition(target) });
    // Policy of December 15, 2026: the circumstance is not part of the clause.
    expect(compareVersions(posting(conditional("region:latam")), posting(conditional("region:iberia"))).disputed).toEqual([]);
    expect(compareVersions(posting(lang("pt", "REQUIRED", { modality: "BOTH" })), posting(lang("pt", "REQUIRED", { modality: "WRITTEN" }))).disputed).toEqual(["pt"]);
  });
});

describe("oracle revision 3: disputes are masked per clause, never per language", () => {
  const ws = (written: "C1" | "B2", spoken: "C1" | "B2") => all(lang("de", "REQUIRED", { levels: [cefr(written)], modality: "WRITTEN" }), lang("de", "REQUIRED", { levels: [cefr(spoken)], modality: "SPOKEN" }));
  it("an undisputed unmet clause still rejects beside a disputed clause for the same language", () => {
    // Both require written C1; they disagree only on spoken B2 vs C1. Written
    // B1 fails the agreed written requirement.
    const user = profile("w-B1-s-C2", has("en"), has("de", "B2", { written: "B1", spoken: "C2" }));
    expect(compareVersions(posting(ws("C1", "B2")), posting(ws("C1", "C1"))).disputedClauses).toHaveLength(1);
    expect(expectedBilingual(posting(ws("C1", "B2")), posting(ws("C1", "C1")), user)).toMatchObject({ status: "REJECT", state: "DIFFERS" });
  });
  it("a disputed clause alone never rejects", () => {
    const user = profile("w-C1-s-B1", has("en"), has("de", "B2", { written: "C1", spoken: "B1" }));
    expect(expectedBilingual(posting(ws("C1", "B2")), posting(ws("C1", "C1")), user)).toMatchObject({ status: "REVIEW", state: "DIFFERS" });
  });
  it("generalizes: conditional clauses, other languages and nested groups", () => {
    const dach = lang("de", "REQUIRED", { condition: condition("region:dach") });
    const france = lang("de", "REQUIRED", { condition: condition("country:fr") });
    // Policy of December 15, 2026: different circumstances are not a dispute;
    // the German requirement both versions state is unmet: Reject.
    expect(expectedBilingual(posting(all(lang("fr"), dach)), posting(all(lang("fr"), france)), profile("en", has("en"))).status).toBe("REJECT");
    expect(expectedBilingual(posting(all(lang("fr"), dach)), posting(all(lang("fr"), france)), profile("fr", has("en"), has("fr"))).status).toBe("REJECT");
    // Spanish written/spoken in a nested group with an undisputed English requirement.
    const nested = (spoken: "C1" | "B2") => all(lang("en"), any(all(lang("es", "REQUIRED", { levels: [cefr("C1")], modality: "WRITTEN" }), lang("es", "REQUIRED", { levels: [cefr(spoken)], modality: "SPOKEN" })), lang("pt")));
    expect(expectedBilingual(posting(nested("B2")), posting(nested("C1")), profile("no-en", has("es"))).status).toBe("REJECT");
    expect(expectedBilingual(posting(nested("B2")), posting(nested("C1")), profile("en+es", has("en"), has("es"))).status).toBe("REVIEW");
    // A one-of versus all-of dispute masks exactly the two related clauses.
    expect(compareVersions(posting(all(lang("en"), all(lang("de"), lang("fr")))), posting(all(lang("en"), any(lang("de"), lang("fr"))))).disputedClauses).toHaveLength(2);
    expect(expectedBilingual(posting(all(lang("en"), lang("de"), lang("fr"))), posting(all(lang("en"), any(lang("de"), lang("fr")))), profile("no-en", has("de"), has("fr"))).status).toBe("REJECT");
  });
});

describe("oracle revision 3: comparison-state fidelity (exact LE-01 contract)", () => {
  it("unresolved content is UNRESOLVED even when the outcome is compatible; never EQUIVALENT", () => {
    const counterpart = posting(any(lang("en"), unresolved("unnamed language")));
    expect(expectedBilingual(posting(lang("en")), counterpart, profile("native-en", has("en")))).toMatchObject({ status: "COMPATIBLE", state: "UNRESOLVED", acceptableStates: ["UNRESOLVED"] });
    expect(expectedBilingual(posting(lang("de", "REQUIRED", { levels: [cefr("C1")] })), posting(lang("de")), profile("native", has("en"), has("de")))).toMatchObject({ status: "COMPATIBLE", state: "UNRESOLVED", acceptableStates: ["UNRESOLVED"] });
  });
  it("IMMATERIAL only for differences between non-mandatory classes; EQUIVALENT only when established", () => {
    expect(expectedBilingual(posting(lang("de", "PREFERRED")), posting(lang("de", "OPTIONAL")), alex).acceptableStates).toEqual(["IMMATERIAL"]);
    expect(expectedBilingual(posting(lang("de")), posting(lang("de")), alex).acceptableStates).toEqual(["EQUIVALENT"]);
  });
});

describe("oracle revision 3: accepted-non-English pathway (§6.2)", () => {
  it("mentions give Review, none compatible", () => {
    expect(expectedAcceptedNonEnglishOnly(true).status).toBe("REVIEW");
    expect(expectedAcceptedNonEnglishOnly(false).status).toBe("COMPATIBLE");
  });
});

describe("reassessment contract checker detects both directions", () => {
  const assessment = (status: string, state: string) => ({ status, reasons: status === "REVIEW" ? ["language-requirement-versions-differ"] : [], counterparts: [`fr:${state}`] });
  const observation = (pinned: ReturnType<typeof assessment>, now: ReturnType<typeof assessment>, pinnedHash: string, nowHash: string) => [{ profile: "p", pinnedFingerprint: pinnedHash, currentFingerprint: nowHash, pinnedAssessment: pinned, currentAssessment: now }];
  it("a changed comparison at an unchanged outcome behind an unchanged fingerprint is a violation", () => {
    expect(contractViolations("k", true, observation(assessment("REVIEW", "DIFFERS"), assessment("REVIEW", "UNRESOLVED"), "h1", "h1"))).toHaveLength(1);
  });
  it("a changed fingerprint for an unchanged assessment is a violation (blanket invalidation)", () => {
    expect(contractViolations("k", true, observation(assessment("COMPATIBLE", "EQUIVALENT"), assessment("COMPATIBLE", "EQUIVALENT"), "h1", "h2"))).toHaveLength(1);
  });
  it("matching changes and matching stability are not violations; facts without a counterpart must not change at all", () => {
    expect(contractViolations("k", true, observation(assessment("REVIEW", "DIFFERS"), assessment("REVIEW", "UNRESOLVED"), "h1", "h2"))).toEqual([]);
    expect(contractViolations("k", true, observation(assessment("COMPATIBLE", "EQUIVALENT"), assessment("COMPATIBLE", "EQUIVALENT"), "h1", "h1"))).toEqual([]);
    expect(contractViolations("k", false, observation(assessment("COMPATIBLE", "EQUIVALENT"), assessment("COMPATIBLE", "EQUIVALENT"), "h1", "h2"))).toHaveLength(1);
  });
});

// Oracle C3 (condition identity: target, kind, negation, relationship) was a
// property of the conditional-applicability policy, superseded by the policy
// of December 15, 2026: a condition is not part of a requirement's identity.
describe("oracle: a condition is not part of a requirement's identity (policy of December 15, 2026)", () => {
  it("the same requirement under any circumstance, or none, has one identity", () => {
    const identity = (node: ReturnType<typeof lang>) => identityOf(normalizeSpec(node));
    expect(identity(lang("de", "REQUIRED", { condition: unestablishedCondition("If implementation follows onboarding") }))).toBe(identity(lang("de", "REQUIRED", { condition: unestablishedCondition("If onboarding follows implementation") })));
    expect(identity(lang("de", "REQUIRED", { condition: condition("region:dach") }))).toBe(identity(lang("de", "REQUIRED", { condition: condition("region:dach", { negated: true }) })));
    expect(identity(lang("de", "REQUIRED", { condition: condition("region:dach") }))).toBe(identity(lang("de")));
  });
});

describe("oracle C4: §6.2(a) uninterpreted non-English mentions", () => {
  it("a mention gives Review unless the posting is already rejected", () => {
    expect(expectedWithUninterpretedMention(posting(), alex, true).status).toBe("REVIEW");
    expect(expectedWithUninterpretedMention(posting(), alex, false).status).toBe("COMPATIBLE");
    expect(expectedWithUninterpretedMention(posting(lang("de")), alex, true).status).toBe("REJECT");
  });
});

describe("oracle semantic identity (K2, K6)", () => {
  it("ignores member order and single-member groups", () => {
    expect(identityOf(normalizeSpec(all(lang("de"), lang("fr"))))).toBe(identityOf(normalizeSpec(all(lang("fr"), all(lang("de"))))));
  });
  it("distinguishes strength, operator, level set and modality", () => {
    const base = identityOf(normalizeSpec(all(lang("de"), lang("fr"))));
    for (const other of [
      all(lang("de"), lang("fr", "PREFERRED")),
      any(lang("de"), lang("fr")),
      all(lang("de", "REQUIRED", { levels: [NATIVE, term("fluent")] }), lang("fr")),
      all(lang("de", "REQUIRED", { modality: "BOTH" }), lang("fr")),
    ]) {
      expect(identityOf(normalizeSpec(other))).not.toBe(base);
    }
  });
});

describe("oracle independence (K6)", () => {
  it("no oracle module imports production code (only the SUT-side adapter, harness and pin recorder do)", () => {
    const directory = "tests/support/language-oracle";
    for (const file of readdirSync(directory).filter((name) => name.endsWith(".ts") && !["sut.ts", "harness.ts", "record-legacy-pin.ts"].includes(name))) {
      const source = readFileSync(`${directory}/${file}`, "utf8");
      expect(source, file).not.toMatch(/from\s+["'](@ai-career\/|[./]*packages\/|[./]*apps\/|[./]*database\/|[./]*domains\/)/);
    }
  });
});

describe("oracle P8 extension: repeated clauses (for Codex's review); conditions under the policy of December 15, 2026", () => {
  const b2 = lang("de", "REQUIRED", { levels: [cefr("B2")] });
  const c1 = lang("de", "REQUIRED", { levels: [cefr("C1")] });
  const counterpart = posting(all(any(c1, lang("fr")), any(b2, lang("es"))));
  const orderings = [all(any(b2, lang("fr")), any(b2, lang("es"))), all(any(lang("es"), b2), any(lang("fr"), b2))];
  it("masks only the occurrence the counterpart does not restate, in every ordering", () => {
    for (const english of orderings) {
      expect(compareVersions(posting(english), counterpart).disputedClauses).toHaveLength(1);
      expect(compareVersions(posting(english), counterpart).disputedClauses[0]).toMatch(/#any\[/);
      // French, no German, no Spanish: the undisputed Spanish group is unmet.
      expect(expectedBilingual(posting(english), counterpart, profile("fr", has("en"), has("fr")))).toMatchObject({ status: "REJECT", state: "DIFFERS" });
      // Spanish, no German, no French: only the disputed occurrence's group is at stake.
      expect(expectedBilingual(posting(english), counterpart, profile("es", has("en"), has("es"))).status).toBe("REVIEW");
    }
  });
  it("disputes every occurrence when which one differs is not established", () => {
    const english = posting(all(any(b2, lang("fr")), any(b2, lang("es"))));
    expect(compareVersions(english, posting(all(any(c1, lang("it")), any(c1, lang("pt"))))).disputedClauses.some((key) => key.endsWith("#*") || key.includes("#any"))).toBe(true);
  });
  it("conditions are neither unresolved nor disputed: the same requirement is equivalent (policy of December 15, 2026; supersedes the P8 condition rule)", () => {
    const pilot = lang("de", "REQUIRED", { condition: unestablishedCondition("if the rollout follows the pilot") });
    const reversed = lang("de", "REQUIRED", { condition: unestablishedCondition("if the pilot follows the rollout") });
    expect(compareVersions(posting(pilot), posting(reversed))).toMatchObject({ disputed: [], unresolved: false });
    const dach = lang("de", "REQUIRED", { condition: condition("region:dach") });
    expect(compareVersions(posting(dach), posting(lang("de", "REQUIRED", { condition: condition("country:ch") })))).toMatchObject({ disputed: [], unresolved: false });
    expect(compareVersions(posting(dach), posting(lang("de")))).toMatchObject({ disputed: [], unresolved: false });
  });
});
