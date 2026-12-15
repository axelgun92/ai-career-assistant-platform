// Records the historical-compatibility pin for stored language facts (P1,
// December 15, 2026; K2). Run once, at the P1 baseline e21a711:
//   pnpm exec tsx tests/support/language-oracle/record-legacy-pin.ts
// It stores, for every stored-format (reader /4) fact set the repository
// holds — the 403 non-LinkedIn normalization-baseline outputs and the
// generated bilingual postings read by the e21a711 reader — the facts
// themselves, the production fingerprint component's hash and the
// eligibility outcome for a fixed profile set. The pin is not a correctness
// expectation: it is the reassessment contract for historical facts
// (LANGUAGE_READER_VERIFICATION_DESIGN.md §J), replayed by
// tests/language-oracle/legacy-compatibility.test.ts. It refuses to
// overwrite an existing pin.
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { gunzipSync, gzipSync } from "node:zlib";
import { languageEligibility, languageFingerprintComponent } from "@ai-career/core";
import { bilingualCases } from "./foreign";
import { legacyProfiles } from "./legacy-profiles";
import { read, toProductionProfile } from "./sut";

export const target = "tests/fixtures/language-oracle/legacy-pin-e21a711.json.gz";
if (existsSync(target)) throw new Error(`${target} exists; the pin is recorded once`);

interface Entry {
  key: string;
  jdLanguage: unknown;
  languageRequirements: unknown;
}
const entries: Entry[] = [];
const baseline = JSON.parse(gunzipSync(readFileSync("tests/fixtures/normalization-baseline/non-linkedin.json.gz")).toString("utf8")) as { entries: Array<{ key: string; output: { opportunity: { jdLanguage: unknown; languageRequirements: unknown } } }> };
for (const entry of baseline.entries) {
  entries.push({ key: `baseline:${entry.key}`, jdLanguage: entry.output.opportunity.jdLanguage, languageRequirements: entry.output.opportunity.languageRequirements });
}
for (const item of bilingualCases) {
  for (const realisation of item.realisations) {
    const facts = read(realisation.text);
    entries.push({ key: `bilingual:${realisation.id}`, jdLanguage: facts.jdLanguage, languageRequirements: facts.languageRequirements });
  }
}

// The assessment for each profile: status, reason codes and the counterpart
// comparison states. A comparison that changes (DIFFERS → UNRESOLVED) while
// the status stays REVIEW is an assessment change too (C4 refinement).
const assessment = (entry: Entry, item: (typeof legacyProfiles)[number]) => {
  const result = languageEligibility({ jdLanguage: entry.jdLanguage, languageRequirements: entry.languageRequirements, profile: toProductionProfile(item) });
  return { status: result.status, reasons: result.reasons.map((reason) => reason.code).sort(), counterparts: (result.counterparts ?? []).map((item) => `${item.language}:${item.state}`).sort() };
};
// The fingerprint is per profile (the profile is a component input), so it
// is pinned per profile, next to that profile's assessment (revision 3).
const fingerprintFor = (entry: Entry, item: (typeof legacyProfiles)[number]) =>
  createHash("sha256").update(JSON.stringify(languageFingerprintComponent({ jdLanguage: entry.jdLanguage, languageRequirements: entry.languageRequirements, confirmed: [], profile: toProductionProfile(item) }))).digest("hex");
const pinned = entries.map((entry) => ({
  ...entry,
  fingerprints: Object.fromEntries(legacyProfiles.map((item) => [item.name, fingerprintFor(entry, item)])),
  assessments: Object.fromEntries(legacyProfiles.map((item) => [item.name, assessment(entry, item)])),
}));
writeFileSync(target, gzipSync(JSON.stringify({ recordedAt: "e21a7117c64eeffbb341a5811f6870417a210bc5", note: "Historical-compatibility pin (P1). Facts are stored reader /4 facts; see LANGUAGE_READER_VERIFICATION_DESIGN.md §J.", entries: pinned })));
console.log(`${pinned.length} entries → ${target}`);
