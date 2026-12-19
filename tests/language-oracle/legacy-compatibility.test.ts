// Historical compatibility and the reassessment contract (K2; design §J.3;
// revision 3). Stored language facts written by earlier readers are never
// re-read from the description; they are evaluated and fingerprinted as
// stored. The pin (recorded from the unchanged e21a711 runtime) holds, per
// fact set and profile, the whole assessment (status, reason codes,
// comparison states) and the fingerprint. The contract is checked in both
// directions by legacy-contract.ts, for every fact set: the fingerprint
// changes exactly when the assessment changes — an unchanged assessment stays
// CURRENT, a changed assessment (a comparison state, or since December 15,
// 2026 a conditional requirement now evaluated as stated) is INPUT_CHANGED
// even when the outcome is unchanged.
// Named controls make the two directions explicit for P5–P8.
// Since December 17, 2026 the pin holds only authentic postings: every
// posting of tests/fixtures/real-evidence/language/postings as the e21a711
// runtime (reader /4) stored them, read through their production adapters.
import { createHash } from "node:crypto";
import { readdirSync, readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { describe, expect, it, vi } from "vitest";
import { languageEligibility, languageFingerprintComponent } from "@ai-career/core";
import { log } from "../support/language-oracle/harness";
import { contractViolations, type Assessment } from "../support/language-oracle/legacy-contract";
import { legacyProfiles } from "../support/language-oracle/legacy-profiles";
import { toProductionProfile } from "../support/language-oracle/sut";

// The oracle suites run in the default unit suite (design §I.1); their
// generated checks take longer than the default per-test timeout.
vi.setConfig({ testTimeout: 120_000 });

interface PinEntry {
  key: string;
  jdLanguage: unknown;
  languageRequirements: { uninterpreted?: Array<{ counterpartOf: string | null }> };
  fingerprints: Record<string, string>;
  assessments: Record<string, Assessment>;
}
const pin = JSON.parse(gunzipSync(readFileSync("tests/fixtures/language-oracle/legacy-pin-e21a711.json.gz")).toString("utf8")) as { entries: PinEntry[] };
const hasCounterpart = (entry: PinEntry) => (entry.languageRequirements.uninterpreted ?? []).some((part) => part.counterpartOf);
const current = (entry: PinEntry, item: (typeof legacyProfiles)[number]) => {
  const profile = toProductionProfile(item);
  const result = languageEligibility({ jdLanguage: entry.jdLanguage, languageRequirements: entry.languageRequirements, profile });
  return {
    fingerprint: createHash("sha256").update(JSON.stringify(languageFingerprintComponent({ jdLanguage: entry.jdLanguage, languageRequirements: entry.languageRequirements, confirmed: [], profile }))).digest("hex"),
    assessment: { status: result.status, reasons: result.reasons.map((reason) => reason.code).sort(), counterparts: (result.counterparts ?? []).map((value) => `${value.language}:${value.state}`).sort() },
  };
};
const observations = (entry: PinEntry) =>
  legacyProfiles.map((item) => {
    const now = current(entry, item);
    return { profile: item.name, pinnedFingerprint: entry.fingerprints[item.name]!, currentFingerprint: now.fingerprint, pinnedAssessment: entry.assessments[item.name]!, currentAssessment: now.assessment };
  });

// Named controls for P5–P8 (design §J.3, §I.2), on the two authentic
// Hopper postings with complete French and English versions:
//   - unchanged: an equivalent complete counterpart whose assessment must
//     not change — it must stay CURRENT (8b3a31e4 for every profile; 17199b64
//     for an English speaker);
//   - expected to change: 17199b64 for an applicant without English, whose
//     stored comparison (the French version states the requirement
//     differently) now rejects the unmet French and English requirement
//     instead of sending it to Review — it must become INPUT_CHANGED.
const unchangedControls: Array<[string, string]> = [
  ...["english-only", "no-english", "german-C1", "polyglot"].map((profile) => ["authentic:ashby:8b3a31e4-634a-46f8-a0f4-6e9722565088", profile] as [string, string]),
  ["authentic:ashby:17199b64-cd35-48ab-868b-d18e38eef08b", "english-only"],
];
const changingControls: Array<[string, string]> = [["authentic:ashby:17199b64-cd35-48ab-868b-d18e38eef08b", "no-english"]];

describe("[LEGACY/reassessment-contract] stored reader /4 facts", () => {
  it("facts without a complete counterpart: the fingerprint changes exactly when the assessment changes (both directions)", () => {
    const mismatches = pin.entries.filter((entry) => !hasCounterpart(entry)).flatMap((entry) => contractViolations(entry.key, false, observations(entry)));
    log({ suite: "legacy", family: "LEGACY", construct: "no-counterpart", id: "pin", property: "scoped", mismatches });
    expect(mismatches).toEqual([]);
  });

  it("facts with a complete counterpart change their fingerprint exactly when their assessment changes (both directions)", () => {
    const mismatches = pin.entries.filter(hasCounterpart).flatMap((entry) => contractViolations(entry.key, true, observations(entry)));
    log({ suite: "legacy", family: "LEGACY", construct: "counterpart", id: "pin", property: "scoped", mismatches });
    expect(mismatches).toEqual([]);
  });

  it("the named controls exist with complete counterparts and move in their stated direction", () => {
    for (const [key, profile] of [...unchangedControls, ...changingControls]) {
      const entry = pin.entries.find((item) => item.key === key);
      expect(entry, key).toBeDefined();
      expect(hasCounterpart(entry!), key).toBe(true);
      const observation = observations(entry!).find((item) => item.profile === profile)!;
      const changed = changingControls.some(([k, p]) => k === key && p === profile);
      expect(observation.currentFingerprint !== observation.pinnedFingerprint, `${key} [${profile}]`).toBe(changed);
      expect(JSON.stringify(observation.currentAssessment) !== JSON.stringify(observation.pinnedAssessment), `${key} [${profile}]`).toBe(changed);
    }
  });

  it("holds only authentic postings", () => {
    expect(pin.entries.length).toBe(readdirSync("tests/fixtures/real-evidence/language/postings").filter((name) => name.endsWith(".json")).length);
    expect(pin.entries.every((entry) => entry.key.startsWith("authentic:"))).toBe(true);
  });
});
