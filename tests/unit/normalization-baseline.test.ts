// Cross-source regression guard (November 28, 2026). Every non-LinkedIn
// input the unit suite normalized at 9db355b, before the LinkedIn evidence
// correction, is replayed through today's normalizers and must give exactly
// the recorded output: every normalized field and every provenance row
// (tests/fixtures/normalization-baseline/non-linkedin.json.gz; recorded with
// tests/support/normalization-characterization.setup.ts). A shared
// normalization change that alters any of them is caught here and goes to
// separate review.
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { isDeepStrictEqual } from "node:util";
import { describe, expect, it } from "vitest";
import { rawOpportunitySchema, type RawOpportunity } from "@ai-career/core";
import { createManualOpportunityNormalizer, createRetrievedOpportunityNormalizer, linkedInEvidenceDiagnostics } from "@ai-career/normalization";
import { differingPaths } from "../support/normalization-differential";

interface Entry {
  key: string;
  fn: "retrieved.normalize" | "manual.normalize";
  input: unknown[];
  output: unknown;
}
const baseline = JSON.parse(gunzipSync(readFileSync("tests/fixtures/normalization-baseline/non-linkedin.json.gz")).toString("utf8")) as { entries: Entry[] };

// The production normalizers (the retrieved one with the LinkedIn evidence
// diagnostics, as ingestion builds it: they must change nothing for any
// other source).
const retrieved = createRetrievedOpportunityNormalizer(linkedInEvidenceDiagnostics);
const manual = createManualOpportunityNormalizer();
const roundTrip = (value: unknown) => JSON.parse(JSON.stringify(value)) as unknown;

describe("non-LinkedIn normalization is unchanged", () => {
  it("covers every source the unit suite normalizes", () => {
    expect(baseline.entries.length).toBeGreaterThan(400);
    const sources = new Set(baseline.entries.map((entry) => (entry.input[0] as { source?: string }).source));
    for (const source of ["greenhouse", "lever", "workday", "smartrecruiters", "wellfound", "remote-ok", "we-work-remotely", "browser-extension", "manual"]) {
      expect([...sources].some((name) => name?.includes(source))).toBe(true);
    }
  });

  // 400+ full normalizations (language detection included since WP-L1): a
  // fixed budget above the 5 s default, so a loaded parallel run never
  // times out; the assertion is unchanged.
  it("every recorded input gives exactly the recorded output, provenance included", { timeout: 60_000 }, async () => {
    const changed: string[] = [];
    for (const entry of baseline.entries) {
      const raw = rawOpportunitySchema.parse(entry.input[0]) as RawOpportunity;
      const normalizer = entry.fn === "manual.normalize" ? manual : retrieved;
      let output: unknown;
      try {
        output = roundTrip(await (normalizer.normalize as (...args: unknown[]) => Promise<unknown>)(raw, ...entry.input.slice(1)));
      } catch (error) {
        output = { error: error instanceof Error ? error.message : String(error) };
      }
      if (!isDeepStrictEqual(output, entry.output)) changed.push(`${entry.key}: ${differingPaths(entry.output, output).slice(0, 6).join(", ")}`);
    }
    expect(changed).toEqual([]);
    // More than 400 recorded normalizations: about five seconds on its own,
    // above the default limit when the suite runs in parallel.
  }, 60_000);
});
