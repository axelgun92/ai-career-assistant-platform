// The language requirement verification oracle itself (P1, December 15,
// 2026): it reproduces the approved policy's own examples, and it is
// independent of the production implementation. These checks pass on any
// branch; the oracle's verdicts on production behaviour are in
// tests/language-oracle/ (pnpm test:language-oracle).
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { compareLevel, compareVersions, evaluate, expectedBilingual, expectedOutcome, expectedWithUninterpretedMention } from "../support/language-oracle/evaluate";
import { all, any, cefr, condition, conditionKey, has, identityOf, lang, NATIVE, NONE, normalizeSpec, posting, profile, term, unestablishedCondition, unresolved } from "../support/language-oracle/spec";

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
  it("an unresolved condition keeps MET and otherwise gives a condition-only uncertainty", () => {
    expect(evaluate(lang("de", "REQUIRED", { condition: condition("region:dach") }), p)).toEqual({ result: "UNCERTAIN", conditionOnly: true });
    expect(evaluate(lang("en", "REQUIRED", { condition: condition("region:dach") }), p)).toEqual({ result: "MET", conditionOnly: false });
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
    ["German for one of several optional assignments", posting(lang("de", "REQUIRED", { condition: condition("region:dach") })), "REVIEW"],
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
  it("matching names with a different condition scope differ", () => {
    const dach = posting(lang("de", "REQUIRED", { condition: condition("region:dach") }));
    const france = posting(lang("de", "REQUIRED", { condition: condition("country:fr") }));
    expect(expectedBilingual(dach, france, profile("de", has("en"), has("de")))).toMatchObject({ status: "REVIEW", state: "DIFFERS" });
    expect(expectedBilingual(dach, dach, profile("de", has("en"), has("de")))).toMatchObject({ status: "COMPATIBLE", state: "EQUIVALENT" });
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
    expect(compareVersions(posting(writtenSpoken("C1", "B2")), posting(reordered))).toEqual({ disputed: [], unresolved: false, immaterial: false });
    expect(expectedBilingual(posting(writtenSpoken("C1", "B2")), posting(reordered), writerC1SpeakerB2)).toMatchObject({ status: "COMPATIBLE", state: "EQUIVALENT" });
  });
  it("a level stated in one version only is unresolved, not a difference; the native-speaker control stays compatible", () => {
    const c1 = posting(lang("de", "REQUIRED", { levels: [cefr("C1")] }));
    const unstated = posting(lang("de"));
    expect(compareVersions(c1, unstated)).toEqual({ disputed: [], unresolved: true, immaterial: false });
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
    expect(compareVersions(posting(conditional("region:latam")), posting(conditional("region:iberia"))).disputed).toEqual(["es"]);
    expect(compareVersions(posting(lang("pt", "REQUIRED", { modality: "BOTH" })), posting(lang("pt", "REQUIRED", { modality: "WRITTEN" }))).disputed).toEqual(["pt"]);
  });
});

describe("oracle C3: condition identity keeps target, kind, negation and relationship", () => {
  it("a reversed relationship is a different condition; the same clause is the same condition", () => {
    expect(conditionKey(unestablishedCondition("If implementation follows onboarding"))).not.toBe(conditionKey(unestablishedCondition("If onboarding follows implementation")));
    expect(conditionKey(unestablishedCondition("If implementation follows onboarding,"))).toBe(conditionKey(unestablishedCondition("if Implementation follows onboarding")));
  });
  it("negation, kind and established scope are part of the identity", () => {
    expect(conditionKey(condition("region:dach"))).not.toBe(conditionKey(condition("region:dach", { negated: true })));
    expect(conditionKey(condition("region:dach"))).not.toBe(conditionKey(condition("region:dach", { kind: "DUTY_SCOPE" })));
    expect(conditionKey(condition("region:dach"))).not.toBe(conditionKey(unestablishedCondition("region:dach")));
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
  it("distinguishes strength, operator, level set, modality and condition scope", () => {
    const base = identityOf(normalizeSpec(all(lang("de"), lang("fr"))));
    for (const other of [
      all(lang("de"), lang("fr", "PREFERRED")),
      any(lang("de"), lang("fr")),
      all(lang("de", "REQUIRED", { levels: [NATIVE, term("fluent")] }), lang("fr")),
      all(lang("de", "REQUIRED", { modality: "BOTH" }), lang("fr")),
      all(lang("de", "REQUIRED", { condition: condition("region:dach") }), lang("fr")),
    ]) {
      expect(identityOf(normalizeSpec(other))).not.toBe(base);
    }
    expect(identityOf(normalizeSpec(lang("de", "REQUIRED", { condition: condition("region:dach") })))).not.toBe(identityOf(normalizeSpec(lang("de", "REQUIRED", { condition: condition("region:nordics") }))));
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
