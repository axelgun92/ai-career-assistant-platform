// Records the historical-compatibility pin for stored language facts (P1;
// K2), re-recorded on December 17, 2026 from the authentic posting corpus
// (approved: replace the pin's text with authentic postings).
//
// The pin holds what the unchanged e21a711 runtime (reader /4) stores for
// each authentic posting in tests/fixtures/real-evidence/language/postings,
// read through that runtime's production adapter and retrieved-opportunity
// normalizer, with that runtime's fingerprint component hash and eligibility
// assessment for the fixed profile set (legacy-profiles.ts, written out here
// because the e21a711 tree predates it). The pin is not a correctness
// expectation: it is the reassessment contract for historical facts
// (LANGUAGE_READER_VERIFICATION_DESIGN.md §J), replayed by
// tests/language-oracle/legacy-compatibility.test.ts and
// tests/integration/language-reader-transitions.test.ts.
//
// It must run against the e21a711 runtime, not this tree:
//   git worktree add --detach <dir> e21a7117c64eeffbb341a5811f6870417a210bc5
//   (cd <dir> && pnpm install --offline --frozen-lockfile)
//   cp tests/support/language-oracle/record-legacy-pin.ts <dir>/tests/unit/record-legacy-pin.test.ts
//   (cd <dir> && POSTINGS=$PWD/tests/fixtures/real-evidence/language/postings OUT=<file> npx vitest run tests/unit/record-legacy-pin.test.ts)
// then copy <file> to tests/fixtures/language-oracle/legacy-pin-e21a711.json.gz.
import { createHash } from "node:crypto";
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { it } from "vitest";
import { languageEligibility, languageFingerprintComponent, languageProfileSchema } from "@ai-career/core";
import { customerSuccessDiscoveryConfiguration } from "@ai-career/customer-success";
import { createFixtureTransport, defaultAdapterRegistry } from "@ai-career/discovery";
import { createRetrievedOpportunityNormalizer } from "@ai-career/normalization";

type Entry = { code: string; level: string };
const profile = (...languages: Entry[]) =>
  languageProfileSchema.parse({
    schemaVersion: 2,
    acceptedJdLanguages: ["en"],
    languages: languages.map((entry) => ({ code: entry.code, native: entry.level === "NATIVE", proficiency: entry.level === "NATIVE" ? null : { scale: "CEFR", level: entry.level, stated: null } })),
    rejectUnsupportedJdLanguage: true,
    rejectUnmetMandatory: true,
  });
const has = (code: string, level = "NATIVE") => ({ code, level });
const profiles = {
  "english-only": profile(has("en")),
  "no-english": profile(has("fr")),
  "german-C1": profile(has("en"), has("de", "C1")),
  polyglot: profile(has("en"), has("de"), has("fr"), has("es")),
};

it("records the legacy pin", async () => {
  const directory = process.env.POSTINGS!;
  const normalizer = createRetrievedOpportunityNormalizer();
  const entries = [];
  for (const file of readdirSync(directory).filter((name) => name.endsWith(".json")).sort()) {
    const posting = JSON.parse(readFileSync(`${directory}/${file}`, "utf8"));
    const adapter = defaultAdapterRegistry.get(posting.platform)!;
    const config = adapter.configSchema.parse(
      posting.platform === "greenhouse" ? { board: posting.board } : posting.platform === "lever" ? { site: posting.board, company: posting.employer } : { board: posting.board, company: posting.employer },
    );
    const body = posting.platform === "greenhouse" ? { jobs: [posting.raw], meta: { total: 1 } } : posting.platform === "lever" ? [posting.raw] : { apiVersion: "1", jobs: [posting.raw] };
    const result = await adapter.collect(
      {
        transport: createFixtureTransport({ [adapter.verificationUrl(config)]: { status: 200, contentType: "application/json", body: JSON.stringify(body) } }),
        discovery: customerSuccessDiscoveryConfiguration,
        keepTitle: () => true,
        env: {},
        now: () => new Date("2026-12-17T12:00:00Z"),
        maxPages: 1,
        maxDetailRequests: 1,
      } as never,
      config,
    );
    if (result.listings.length !== 1) throw new Error(file);
    const { opportunity } = await normalizer.normalize(result.listings[0]!);
    const facts = { jdLanguage: opportunity.jdLanguage, languageRequirements: opportunity.languageRequirements };
    const fingerprints: Record<string, string> = {};
    const assessments: Record<string, unknown> = {};
    for (const [name, item] of Object.entries(profiles)) {
      fingerprints[name] = createHash("sha256").update(JSON.stringify(languageFingerprintComponent({ ...facts, confirmed: [], profile: item }))).digest("hex");
      const outcome = languageEligibility({ ...facts, profile: item }) as { status: string; reasons: Array<{ code: string }>; counterparts?: Array<{ language: string; state: string }> };
      assessments[name] = { status: outcome.status, reasons: outcome.reasons.map((reason) => reason.code).sort(), counterparts: (outcome.counterparts ?? []).map((value) => `${value.language}:${value.state}`).sort() };
    }
    entries.push({ key: `authentic:${posting.platform}:${posting.sourceJobId}`, ...facts, fingerprints, assessments });
  }
  writeFileSync(
    process.env.OUT!,
    gzipSync(JSON.stringify({
      recordedAt: "e21a7117c64eeffbb341a5811f6870417a210bc5",
      recordedOn: "2026-12-17",
      note: "Historical-compatibility pin (P1; re-recorded December 17, 2026 from the authentic posting corpus). Each entry holds the language facts the e21a711 runtime (reader /4) stores for an authentic posting read through its production adapter and normalizer, with that runtime's fingerprint component hash and assessment per profile. See LANGUAGE_READER_VERIFICATION_DESIGN.md §J.",
      entries,
    })),
  );
}, 600_000);
