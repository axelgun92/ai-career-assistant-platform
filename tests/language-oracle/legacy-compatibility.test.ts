// Historical compatibility and the reassessment contract (K2; design §J;
// strengthened December 15 after independent review: the pin compares the
// whole assessment — status, reason codes and counterpart comparison states
// for every pinned profile — not the status alone).
// Stored language facts written by earlier readers are never re-read from
// the description; they are evaluated and fingerprinted as stored. Under
// the restructuring:
//   - stored facts without a complete counterpart keep their exact
//     fingerprint and outcome (no blanket invalidation, no unexplained
//     change);
//   - stored facts with a complete counterpart (the only class whose
//     comparison semantics change, P5) may change outcome only together with
//     their fingerprint, so the existing staleness mechanism refreshes them
//     (scoped invalidation; no silent change behind a CURRENT assessment).
// The pin was recorded at e21a711 by record-legacy-pin.ts.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { languageEligibility, languageFingerprintComponent } from "@ai-career/core";
import { log } from "../support/language-oracle/harness";
import { legacyProfiles } from "../support/language-oracle/legacy-profiles";
import { toProductionProfile } from "../support/language-oracle/sut";

const pin = JSON.parse(gunzipSync(readFileSync("tests/fixtures/language-oracle/legacy-pin-e21a711.json.gz")).toString("utf8")) as {
  entries: Array<{ key: string; jdLanguage: unknown; languageRequirements: { uninterpreted?: Array<{ counterpartOf: string | null }> }; fingerprint: string; assessments: Record<string, { status: string; reasons: string[]; counterparts: string[] }> }>;
};
const fixed = toProductionProfile(legacyProfiles[0]!);
const assessment = (entry: (typeof pin.entries)[number], item: (typeof legacyProfiles)[number]) => {
  const result = languageEligibility({ jdLanguage: entry.jdLanguage, languageRequirements: entry.languageRequirements, profile: toProductionProfile(item) });
  return JSON.stringify({ status: result.status, reasons: result.reasons.map((reason) => reason.code).sort(), counterparts: (result.counterparts ?? []).map((value) => `${value.language}:${value.state}`).sort() });
};

describe("[LEGACY/reassessment-contract] stored reader /4 facts", () => {
  it("facts without a complete counterpart keep their fingerprint and their whole assessment", () => {
    const mismatches: string[] = [];
    for (const entry of pin.entries.filter((item) => !(item.languageRequirements.uninterpreted ?? []).some((part) => part.counterpartOf))) {
      const hash = createHash("sha256").update(JSON.stringify(languageFingerprintComponent({ jdLanguage: entry.jdLanguage, languageRequirements: entry.languageRequirements, confirmed: [], profile: fixed }))).digest("hex");
      if (hash !== entry.fingerprint) mismatches.push(`${entry.key}: fingerprint changed`);
      for (const item of legacyProfiles) {
        const now = assessment(entry, item);
        const then = JSON.stringify(entry.assessments[item.name]);
        if (now !== then) mismatches.push(`${entry.key} [${item.name}]: ${then} → ${now}`);
      }
    }
    log({ suite: "legacy", family: "LEGACY", construct: "no-counterpart", id: "pin", property: "stable", mismatches });
    expect(mismatches).toEqual([]);
  });

  it("facts with a complete counterpart change their assessment (status, reasons or comparison state) only together with their fingerprint", () => {
    const mismatches: string[] = [];
    for (const entry of pin.entries.filter((item) => (item.languageRequirements.uninterpreted ?? []).some((part) => part.counterpartOf))) {
      const hash = createHash("sha256").update(JSON.stringify(languageFingerprintComponent({ jdLanguage: entry.jdLanguage, languageRequirements: entry.languageRequirements, confirmed: [], profile: fixed }))).digest("hex");
      const changed = legacyProfiles.filter((item) => assessment(entry, item) !== JSON.stringify(entry.assessments[item.name]));
      if (changed.length && hash === entry.fingerprint) mismatches.push(`${entry.key}: assessment changed for ${changed.map((item) => item.name).join(", ")} behind an unchanged fingerprint`);
    }
    log({ suite: "legacy", family: "LEGACY", construct: "counterpart", id: "pin", property: "scoped", mismatches });
    expect(mismatches).toEqual([]);
  });
});
