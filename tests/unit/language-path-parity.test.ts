// Semantic parity of the language facts across every acquisition path
// (Language Eligibility Plan §7, correction F; WP-L4). The same posting text
// reaches the shared normalizers the way each path delivers it in
// production: a real adapter fixture listing (API, FEED, EMBEDDED, PUBLIC)
// with its description replaced, an extension capture through the
// production capture mapping (Mode A "single", Mode B "batch"), and the
// manual normalizer (manual entry, pasted posting). Every path must give the
// same language facts, eligibility outcome and reason codes; the legitimate
// differences (structured posting language and its disagreement, provenance
// and evidence source labels, raw payloads, hashes, confidence numbers) are
// excluded and the structured case is asserted separately. Page transport
// itself is covered by the existing Mode A / Mode B parity suites.
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  extensionCaptureSchema,
  extensionCaptureSchemaVersion,
  languageEligibility,
  languageProfileSchema,
  pageReaderRevision,
  rawOpportunitySchema,
  type RawOpportunity,
} from "@ai-career/core";
import { customerSuccessDiscoveryConfiguration } from "@ai-career/customer-success";
import { createManualOpportunityNormalizer, createRetrievedOpportunityNormalizer } from "@ai-career/normalization";
import { capturedListing } from "../../apps/web/src/server/extension-capture";
import { collectFixture, type FixtureAdapterKey } from "../support/adapter-fixture-harness";

const alex = languageProfileSchema.parse({
  schemaVersion: 2,
  acceptedJdLanguages: ["en"],
  languages: [{ code: "en", native: true, proficiency: null }],
  rejectUnsupportedJdLanguage: true,
  rejectUnmetMandatory: true,
});
const retrieved = createRetrievedOpportunityNormalizer();
const manual = createManualOpportunityNormalizer();
const constructed = JSON.parse(readFileSync("tests/fixtures/synthetic/language/constructed.json", "utf8")) as Record<string, string>;
const BASE = `About the role
You will own onboarding, adoption and retention for a portfolio of mid-market customers, run quarterly business reviews and partner with Sales on expansion.

Requirements
At least three years of experience in B2B SaaS customer success.`;

// Real French posting, English with a mandatory and an alternative
// requirement, a conditional assignment, and a complete bilingual posting.
const postings: Record<string, { text: string; status: string }> = {
  frenchReal: { text: readFileSync("tests/fixtures/real-evidence/language/wttj-fr-93cde265.txt", "utf8"), status: "REJECT" },
  germanRequired: { text: `${BASE}\nFluent German required.`, status: "REJECT" },
  englishOrGerman: { text: `${BASE}\nEnglish or German is required.`, status: "COMPATIBLE" },
  // Policy of December 15, 2026: the conditional requirement rejects an
  // applicant without German, on every path.
  conditional: { text: `${BASE}\nIf assigned to the DACH region, fluent German is required.`, status: "REJECT" },
  bilingual: { text: `${constructed.en_short_real}\n\n${constructed.fr_short_translation}`, status: "COMPATIBLE" },
};

type Path = "API" | "FEED" | "EMBEDDED" | "PUBLIC" | "EXT_A" | "EXT_B" | "MANUAL" | "PASTE";
const adapterPaths: Array<[FixtureAdapterKey, Path]> = [
  ["greenhouse", "API"], ["lever", "API"], ["ashby", "API"], ["smartrecruiters", "API"], ["workable", "API"], ["remote-ok", "API"],
  ["himalayas", "API"], ["working-nomads", "API"], ["we-work-remotely", "FEED"], ["wellfound", "EMBEDDED"], ["workday", "PUBLIC"],
];
const pageUrls: Record<string, string> = {
  greenhouse: "https://job-boards.greenhouse.io/parityco/jobs/4528853009",
  lever: "https://jobs.lever.co/parityco/0d4f3c3a-1b2c-4d5e-8f90-123456789abc",
  ashby: "https://jobs.ashbyhq.com/parityco/893cd08a-0000-4000-8000-000000000001",
  smartrecruiters: "https://jobs.smartrecruiters.com/ParityCo/744000156080369-customer-success-manager",
  workday: "https://parityco.wd5.myworkdayjobs.com/en-US/External/job/Chicago/Customer-Success-Manager_JR-0110682",
  workable: "https://apply.workable.com/parityco/j/ABCDEF1234/",
  wellfound: "https://wellfound.com/jobs/3112233-customer-success-manager",
  "remote-ok": "https://remoteok.com/remote-jobs/remote-customer-success-manager-parityco-1093321",
  "we-work-remotely": "https://weworkremotely.com/remote-jobs/parityco-customer-success-manager",
  himalayas: "https://himalayas.app/companies/parityco/jobs/customer-success-manager",
  "working-nomads": "https://www.workingnomads.com/jobs/customer-success-manager-parityco",
  linkedin: "https://www.linkedin.com/jobs/view/4123456789/",
  "welcome-to-the-jungle": "https://www.welcometothejungle.com/en/companies/parityco/jobs/customer-success-manager_paris",
};

// The comparable language projection (§7): identical on every path.
async function projection(raw: RawOpportunity, normalizer = retrieved) {
  const { opportunity } = await normalizer.normalize(raw);
  const jd = opportunity.jdLanguage as {
    state: string; boilerplateLanguages: string[];
    languages: Array<{ code: string; alternatives: string[]; coverage: string; roles: string[] }>;
  };
  const requirements = opportunity.languageRequirements as {
    summary: string; expression: unknown; notes: unknown; uninterpreted: unknown; interpretedMentions: unknown;
  };
  const eligibility = languageEligibility({ jdLanguage: opportunity.jdLanguage, languageRequirements: opportunity.languageRequirements, profile: alex });
  return {
    jdLanguage: {
      state: jd.state,
      languages: jd.languages.map(({ code, alternatives, coverage, roles }) => ({ code, alternatives, coverage, roles })),
      boilerplateLanguages: jd.boilerplateLanguages,
    },
    languageRequirements: {
      summary: requirements.summary,
      expression: requirements.expression,
      notes: requirements.notes,
      uninterpreted: requirements.uninterpreted,
      interpretedMentions: requirements.interpretedMentions,
    },
    eligibility: { status: eligibility.status, reasons: eligibility.reasons.map((reason) => reason.code) },
  };
}

// An adapter listing with the posting text, without the structured posting
// language (a legitimate difference, asserted below).
async function adapterRaw(key: FixtureAdapterKey, text: string): Promise<RawOpportunity> {
  const [listing] = await collectFixture(key);
  const metadata = (listing!.sourceMetadata ?? {}) as Record<string, unknown>;
  const { postingLanguage: _postingLanguage, ...sourceFacts } = (metadata.sourceFacts ?? {}) as Record<string, unknown>;
  return { ...listing!, description: text, sourceMetadata: { ...metadata, sourceFacts } };
}

function extensionRaw(site: string, text: string, method: "single" | "batch"): RawOpportunity {
  const envelope = extensionCaptureSchema.parse({
    schemaVersion: extensionCaptureSchemaVersion,
    pageUrl: pageUrls[site]!,
    extractor: "structured-data",
    capturedAt: "2026-12-08T10:00:00.000Z",
    extensionVersion: "0.3.0",
    readerRevision: pageReaderRevision,
    fields: { title: "Customer Success Manager", company: "Parityco", location: "Remote", description: text },
    editedFields: [],
  });
  return capturedListing(envelope, { pairingId: "00000000-0000-4000-8000-0000000a11ce", domain: customerSuccessDiscoveryConfiguration.domain, receivedAt: new Date("2026-12-08T10:00:00Z"), method }).raw;
}

function manualRaw(text: string): RawOpportunity {
  return rawOpportunitySchema.parse({
    source: "manual", sourceType: "MANUAL", sourceUrl: null, applicationUrl: null, domain: "customer-success", externalId: null,
    requisitionId: null, title: "Customer Success Manager", company: "Parityco", location: null, description: text,
    salaryText: null, employmentType: null, postingDate: null, sourceMetadata: null, rawPayload: null, discoveredAt: new Date("2026-12-08T00:00:00Z"),
  });
}

describe("language facts are identical on every path (§7)", () => {
  for (const [name, posting] of Object.entries(postings)) {
    it(`${name}: ${posting.status} on every path`, async () => {
      const reference = await projection(manualRaw(posting.text), manual);
      expect(reference.eligibility.status).toBe(posting.status);

      for (const [key, path] of adapterPaths) {
        // coverage: greenhouse.API.jdLanguage.PATH_INTEGRATION, greenhouse.API.languageRequirements.PATH_INTEGRATION, lever.API.jdLanguage.PATH_INTEGRATION, lever.API.languageRequirements.PATH_INTEGRATION, ashby.API.jdLanguage.PATH_INTEGRATION, ashby.API.languageRequirements.PATH_INTEGRATION, smartrecruiters.API.jdLanguage.PATH_INTEGRATION, smartrecruiters.API.languageRequirements.PATH_INTEGRATION, workable.API.jdLanguage.PATH_INTEGRATION, workable.API.languageRequirements.PATH_INTEGRATION, remote-ok.API.jdLanguage.PATH_INTEGRATION, remote-ok.API.languageRequirements.PATH_INTEGRATION, himalayas.API.jdLanguage.PATH_INTEGRATION, himalayas.API.languageRequirements.PATH_INTEGRATION, working-nomads.API.jdLanguage.PATH_INTEGRATION, working-nomads.API.languageRequirements.PATH_INTEGRATION, we-work-remotely.FEED.jdLanguage.PATH_INTEGRATION, we-work-remotely.FEED.languageRequirements.PATH_INTEGRATION, wellfound.EMBEDDED.jdLanguage.PATH_INTEGRATION, wellfound.EMBEDDED.languageRequirements.PATH_INTEGRATION, workday.PUBLIC.jdLanguage.PATH_INTEGRATION, workday.PUBLIC.languageRequirements.PATH_INTEGRATION
        expect(await projection(await adapterRaw(key, posting.text)), `${key} ${path}`).toEqual(reference);
      }
      for (const site of Object.keys(pageUrls)) {
        // coverage: greenhouse.EXT_A.jdLanguage.PATH_INTEGRATION, greenhouse.EXT_A.languageRequirements.PATH_INTEGRATION, lever.EXT_A.jdLanguage.PATH_INTEGRATION, lever.EXT_A.languageRequirements.PATH_INTEGRATION, ashby.EXT_A.jdLanguage.PATH_INTEGRATION, ashby.EXT_A.languageRequirements.PATH_INTEGRATION, smartrecruiters.EXT_A.jdLanguage.PATH_INTEGRATION, smartrecruiters.EXT_A.languageRequirements.PATH_INTEGRATION, workday.EXT_A.jdLanguage.PATH_INTEGRATION, workday.EXT_A.languageRequirements.PATH_INTEGRATION, workable.EXT_A.jdLanguage.PATH_INTEGRATION, workable.EXT_A.languageRequirements.PATH_INTEGRATION, wellfound.EXT_A.jdLanguage.PATH_INTEGRATION, wellfound.EXT_A.languageRequirements.PATH_INTEGRATION, remote-ok.EXT_A.jdLanguage.PATH_INTEGRATION, remote-ok.EXT_A.languageRequirements.PATH_INTEGRATION, we-work-remotely.EXT_A.jdLanguage.PATH_INTEGRATION, we-work-remotely.EXT_A.languageRequirements.PATH_INTEGRATION, himalayas.EXT_A.jdLanguage.PATH_INTEGRATION, himalayas.EXT_A.languageRequirements.PATH_INTEGRATION, working-nomads.EXT_A.jdLanguage.PATH_INTEGRATION, working-nomads.EXT_A.languageRequirements.PATH_INTEGRATION, linkedin.EXT_A.jdLanguage.PATH_INTEGRATION, linkedin.EXT_A.languageRequirements.PATH_INTEGRATION, welcome-to-the-jungle.EXT_A.jdLanguage.PATH_INTEGRATION, welcome-to-the-jungle.EXT_A.languageRequirements.PATH_INTEGRATION
        expect(await projection(extensionRaw(site, posting.text, "single")), `${site} Mode A`).toEqual(reference);
      }
      for (const site of ["linkedin", "welcome-to-the-jungle"]) {
        // coverage: linkedin.EXT_B.jdLanguage.PATH_INTEGRATION, linkedin.EXT_B.languageRequirements.PATH_INTEGRATION, welcome-to-the-jungle.EXT_B.jdLanguage.PATH_INTEGRATION, welcome-to-the-jungle.EXT_B.languageRequirements.PATH_INTEGRATION
        expect(await projection(extensionRaw(site, posting.text, "batch")), `${site} Mode B`).toEqual(reference);
      }
      // coverage: manual.MANUAL.jdLanguage.PATH_INTEGRATION, manual.MANUAL.languageRequirements.PATH_INTEGRATION, manual.PASTE.jdLanguage.PATH_INTEGRATION, manual.PASTE.languageRequirements.PATH_INTEGRATION, *.*.eligibility:language.SEMANTIC_PARITY
      expect(await projection(manualRaw(`Customer Success Manager\nParityco\n\n${posting.text}`), manual), "pasted posting").toEqual(reference);
    });
  }

  it("the structured posting language is the one legitimate difference: corroboration on agreement, Review on disagreement", async () => {
    const [listing] = await collectFixture("greenhouse");
    const english = await retrieved.normalize({ ...listing!, description: postings.germanRequired!.text });
    expect(english.opportunity.jdLanguage).toMatchObject({ structuredPostingLanguage: "en", structuredDisagreement: false });
    const french = await retrieved.normalize({ ...listing!, description: postings.frenchReal!.text });
    expect(french.opportunity.jdLanguage).toMatchObject({ structuredPostingLanguage: "en", structuredDisagreement: true });
    const result = languageEligibility({ jdLanguage: french.opportunity.jdLanguage, languageRequirements: french.opportunity.languageRequirements, profile: alex });
    expect(result.status).toBe("REVIEW");
  });
});
