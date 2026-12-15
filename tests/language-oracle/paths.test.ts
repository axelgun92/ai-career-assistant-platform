// Capture-path consistency for generated constructs (P1.5): a sample of
// generated realisations, one per construct family and the bilingual
// states, reaches the shared normalizers the way each supported path
// delivers it (API, FEED, EMBEDDED, PUBLIC adapters; extension Mode A and
// Mode B; manual entry and pasted posting) and must give the same language
// facts and outcome as the manual path. The mechanics are those of
// tests/unit/language-path-parity.test.ts (WP-L4).
import { describe, expect, it, vi } from "vitest";
import {
  extensionCaptureSchema,
  extensionCaptureSchemaVersion,
  languageEligibility,
  pageReaderRevision,
  rawOpportunitySchema,
  type RawOpportunity,
} from "@ai-career/core";
import { customerSuccessDiscoveryConfiguration } from "@ai-career/customer-success";
import { createManualOpportunityNormalizer, createRetrievedOpportunityNormalizer } from "@ai-career/normalization";
import { capturedListing } from "../../apps/web/src/server/extension-capture";
import { collectFixture, type FixtureAdapterKey } from "../support/adapter-fixture-harness";
import { englishCases } from "../support/language-oracle/english";
import { bilingualCases } from "../support/language-oracle/foreign";
import { log } from "../support/language-oracle/harness";
import { has, profile } from "../support/language-oracle/spec";
import { toProductionProfile } from "../support/language-oracle/sut";

// The oracle suites run in the default unit suite (design §I.1); their
// generated checks take longer than the default per-test timeout.
vi.setConfig({ testTimeout: 120_000 });

const retrieved = createRetrievedOpportunityNormalizer();
const manual = createManualOpportunityNormalizer();
const reference = toProductionProfile(profile("english-only", has("en")));
const adapterPaths: Array<[FixtureAdapterKey, string]> = [
  ["greenhouse", "API"], ["lever", "API"], ["ashby", "API"], ["smartrecruiters", "API"], ["workable", "API"], ["remote-ok", "API"],
  ["himalayas", "API"], ["working-nomads", "API"], ["we-work-remotely", "FEED"], ["wellfound", "EMBEDDED"], ["workday", "PUBLIC"],
];
const pages: Record<string, string> = {
  greenhouse: "https://job-boards.greenhouse.io/parityco/jobs/4528853009",
  linkedin: "https://www.linkedin.com/jobs/view/4123456789/",
  "welcome-to-the-jungle": "https://www.welcometothejungle.com/en/companies/parityco/jobs/customer-success-manager_paris",
};

async function projection(raw: RawOpportunity, normalizer = retrieved) {
  const { opportunity } = await normalizer.normalize(raw);
  const requirements = opportunity.languageRequirements as { summary: string; expression: unknown; notes: unknown; uninterpreted: unknown };
  const jd = opportunity.jdLanguage as { state: string; languages: Array<{ code: string; coverage: string }> };
  const result = languageEligibility({ jdLanguage: opportunity.jdLanguage, languageRequirements: opportunity.languageRequirements, profile: reference });
  return {
    jd: { state: jd.state, languages: jd.languages.map(({ code, coverage }) => ({ code, coverage })) },
    requirements: { summary: requirements.summary, expression: requirements.expression, notes: requirements.notes, uninterpreted: requirements.uninterpreted },
    status: result.status,
    reasons: result.reasons.map((reason) => reason.code),
  };
}
async function adapterRaw(key: FixtureAdapterKey, text: string): Promise<RawOpportunity> {
  const [listing] = await collectFixture(key);
  const metadata = (listing!.sourceMetadata ?? {}) as Record<string, unknown>;
  const { postingLanguage: _postingLanguage, ...sourceFacts } = (metadata.sourceFacts ?? {}) as Record<string, unknown>;
  return { ...listing!, description: text, sourceMetadata: { ...metadata, sourceFacts } };
}
function extensionRaw(site: string, text: string, method: "single" | "batch"): RawOpportunity {
  const envelope = extensionCaptureSchema.parse({
    schemaVersion: extensionCaptureSchemaVersion, pageUrl: pages[site]!, extractor: "structured-data", capturedAt: "2026-12-15T10:00:00.000Z", extensionVersion: "0.3.0", readerRevision: pageReaderRevision,
    fields: { title: "Customer Success Manager", company: "Parityco", location: "Remote", description: text }, editedFields: [],
  });
  return capturedListing(envelope, { pairingId: "00000000-0000-4000-8000-0000000a11ce", domain: customerSuccessDiscoveryConfiguration.domain, receivedAt: new Date("2026-12-15T10:00:00Z"), method }).raw;
}
function manualRaw(text: string): RawOpportunity {
  return rawOpportunitySchema.parse({
    source: "manual", sourceType: "MANUAL", sourceUrl: null, applicationUrl: null, domain: "customer-success", externalId: null, requisitionId: null, title: "Customer Success Manager", company: "Parityco",
    location: null, description: text, salaryText: null, employmentType: null, postingDate: null, sourceMetadata: null, rawPayload: null, discoveredAt: new Date("2026-12-15T00:00:00Z"),
  });
}

// One realisation per family, plus one per bilingual construct class.
const sample = [
  ...[...new Map(englishCases.map((item) => [item.family, item])).values()].map((item) => ({ id: item.id, text: item.realisations[item.realisations.length - 1]!.text })),
  ...[...new Map(bilingualCases.map((item) => [item.construct.split("-")[0], item])).values()].map((item) => ({ id: item.id, text: item.realisations[0]!.text })),
];

describe("[PATH/capture-parity] generated constructs give the same facts on every path", () => {
  for (const item of sample) {
    it(item.id, async () => {
      const expected = await projection(manualRaw(item.text), manual);
      const mismatches: string[] = [];
      for (const [key, path] of adapterPaths) if (JSON.stringify(await projection(await adapterRaw(key, item.text))) !== JSON.stringify(expected)) mismatches.push(`${key} ${path}`);
      for (const site of Object.keys(pages)) if (JSON.stringify(await projection(extensionRaw(site, item.text, "single"))) !== JSON.stringify(expected)) mismatches.push(`${site} Mode A`);
      for (const site of ["linkedin", "welcome-to-the-jungle"]) if (JSON.stringify(await projection(extensionRaw(site, item.text, "batch"))) !== JSON.stringify(expected)) mismatches.push(`${site} Mode B`);
      if (JSON.stringify(await projection(manualRaw(`Customer Success Manager\nParityco\n\n${item.text}`), manual)) !== JSON.stringify(expected)) mismatches.push("pasted posting");
      log({ suite: "paths", family: "PATH", construct: "capture-parity", id: item.id, property: "paths", mismatches });
      expect(mismatches).toEqual([]);
    });
  }
});
