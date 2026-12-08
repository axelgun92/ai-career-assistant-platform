// LinkedIn public evidence: salary, work arrangement and employment type
// (November 28, 2026). The confirmed failing record (Salesforce, job
// 4465315142, Atlanta, GA) is replayed from its public logged-out page
// (tests/fixtures/real-captures/linkedin-nov28-salesforce.json) through every
// LinkedIn reader: the browser extension's job-page reader and its
// structured-data reader (Single Job and the Mode B worker run the same
// reader), a text selection on the same job, and the Feature 14A adapter.
// Each must reach the same normalized facts: Hybrid, the general base range
// $123,100–$227,000 USD for Atlanta with both tiers kept, Full-time.
// Then the evidence vocabulary, the salary tiers by location, the search
// filter as weak context, employment-type mappings, the field-aware LinkedIn
// evidence status and refresh, and the commands' argument guards.
import { JSDOM } from "jsdom";
import { describe, expect, it } from "vitest";
import {
  extensionCaptureSchema,
  linkedinEvidenceRevision,
  linkedinEvidenceStatus,
  linkedInSearchWorkplaceFilter,
  pageCaptureRefreshReason,
  type RawOpportunity,
} from "@ai-career/core";
import { customerSuccessDiscoveryConfiguration, defineCustomerSuccessPreferences, triageCustomerSuccessOpportunity } from "@ai-career/customer-success";
import { createBrowserSession, linkedinAdapter, type CollectContext } from "@ai-career/discovery";
import {
  createRetrievedOpportunityNormalizer,
  linkedInEvidenceDiagnostics,
  readJobTextFacts,
  standardizeEmploymentType,
  usCityAndState,
} from "@ai-career/normalization";
import { buildCaptureEnvelope } from "../../apps/extension/src/envelope";
import type { PageExtraction } from "../../apps/extension/src/extract";
import { capturedListing } from "../../apps/web/src/server/extension-capture";
import { readJobPage } from "../../apps/web/src/server/page-capture-acquisition";
import { parseAuditArguments, parseReapplyArguments } from "../../apps/web/src/server/linkedin-evidence-correction";
import fixture from "../fixtures/real-captures/linkedin-nov28-salesforce.json";
import { createFixtureBrowser, parsePage } from "../support/linkedin-fixtures";

const capturedAt = new Date("2026-11-28T15:00:00.000Z");
const jobUrl = fixture.sourceUrl;
const generalTier = { minimum: 123_100, maximum: 227_000 };

// The same public page with the employer's JobPosting data (the structured
// branch): the same description, employment type and organization.
function withJobPosting(html: string): string {
  const description = /<div[^>]*show-more-less-html__markup[^>]*>([\s\S]*?)<\/div>/.exec(html)![1]!;
  const jsonLd = `<script type="application/ld+json">${JSON.stringify({
    "@context": "http://schema.org",
    "@type": "JobPosting",
    title: "Customer Success Manager – Digital (Marketing & Commerce) Clouds",
    description: description.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"),
    employmentType: "FULL_TIME",
    datePosted: "2026-11-18",
    hiringOrganization: { "@type": "Organization", name: "Salesforce" },
    jobLocation: { "@type": "Place", address: { "@type": "PostalAddress", addressLocality: "Atlanta", addressRegion: "GA" } },
  }).replace(/</g, "\\u003c")}</script>`;
  return html.replace("</head>", `${jsonLd}</head>`);
}

function extract(html: string): PageExtraction {
  const window = new JSDOM(html, { url: jobUrl, runScripts: "outside-only" }).window;
  try {
    return { ...readJobPage(window.document)!, pageUrl: jobUrl };
  } finally {
    window.close();
  }
}

function captured(extraction: PageExtraction, choice: "page" | "selection" = "page", context: Partial<Parameters<typeof capturedListing>[1]> = {}): RawOpportunity {
  const built = buildCaptureEnvelope(extraction, choice, { extensionVersion: "0.3.0", capturedAt });
  if (!built.ok) throw new Error(built.problems.join("; "));
  return capturedListing(extensionCaptureSchema.parse(built.envelope), {
    pairingId: "00000000-0000-4000-8000-000000000001",
    domain: customerSuccessDiscoveryConfiguration.domain,
    receivedAt: capturedAt,
    method: "single",
    ...context,
  }).raw;
}

const normalizer = createRetrievedOpportunityNormalizer(linkedInEvidenceDiagnostics);
async function normalized(raw: RawOpportunity) {
  const { opportunity, provenance } = await normalizer.normalize(raw);
  return { opportunity, provenance };
}

// The Feature 14A adapter on the same page (a fixture browser; nothing
// reaches the network).
async function adapterListing(html: string, workplace?: "remote"): Promise<RawOpportunity> {
  const config = linkedinAdapter.configSchema.parse({ maxDetailsPerRun: "1", ...(workplace ? { workplace } : {}) });
  const browser = createFixtureBrowser((url) => {
    if (url.includes("/jobs/search") || url.includes("seeMoreJobPostings")) {
      return {
        status: 200,
        html: `<html><body><ul class="jobs-search__results-list"><li><div class="base-card base-search-card job-search-card" data-entity-urn="urn:li:jobPosting:${fixture.listingId}"><a class="base-card__full-link" href="https://www.linkedin.com/jobs/view/customer-success-manager-${fixture.listingId}"></a><h3 class="base-search-card__title">Customer Success Manager – Digital (Marketing &amp; Commerce) Clouds</h3><h4 class="base-search-card__subtitle"><a href="https://www.linkedin.com/company/salesforce">Salesforce</a></h4><span class="job-search-card__location">Atlanta, GA</span></div></li></ul></body></html>`,
      };
    }
    if (url.endsWith(fixture.listingId)) return { status: 200, html };
    return undefined;
  });
  const context = {
    transport: { request: async () => ({ status: 404, contentType: "text/plain", body: "", url: "" }) },
    discovery: customerSuccessDiscoveryConfiguration,
    keepTitle: () => true,
    env: {},
    now: () => capturedAt,
    maxPages: 1,
    maxDetailRequests: 1,
    lastChecked: async () => new Map(),
    pendingListings: async () => [],
    browser: createBrowserSession(browser.driver, {
      minIntervalMs: 5_000,
      maxNavigations: linkedinAdapter.browser!.maxNavigations,
      authCookieNames: linkedinAdapter.browser!.authCookieNames!,
      detectFriction: linkedinAdapter.browser!.detectFriction!,
      parse: (body, url) => parsePage(body, url),
      sleep: async () => undefined,
    }),
  } as unknown as CollectContext;
  const result = await linkedinAdapter.collect(context, config);
  expect(result.listings).toHaveLength(1);
  return result.listings[0]!;
}

function expectSalesforceFacts(opportunity: Awaited<ReturnType<typeof normalized>>["opportunity"]) {
  expect(opportunity.remoteStatus).toBe("HYBRID");
  expect(opportunity.employmentType).toBe("FULL_TIME");
  expect({ minimum: opportunity.salaryMin, maximum: opportunity.salaryMax }).toEqual(generalTier);
  expect(opportunity.currency).toBe("USD");
  expect(opportunity.compensationBasis).toBe("BASE");
  expect(opportunity.compensationTiers).toEqual([
    { label: "Other locations", minimum: 123_100, maximum: 227_000, currency: "USD" },
    { label: "California, New York, Boston, Chicago, Seattle, Washington DC", minimum: 147_400, maximum: 247_900, currency: "USD" },
  ]);
}

describe("the Salesforce record through every LinkedIn route", () => {
  it("the job page reader (Single Job, and the Mode B worker's reader): Hybrid, the Atlanta base range with both tiers, Full-time", async () => {
    const raw = captured(extract(fixture.html));
    expect(raw.employmentType).toBe("Full-time");
    expect((raw.sourceMetadata?.sourceFacts as Record<string, unknown>).employmentTypeBasis).toBe("criteria");
    expect((raw.sourceMetadata?.capture as Record<string, unknown>).linkedinEvidence).toBe(linkedinEvidenceRevision);
    const { opportunity, provenance } = await normalized(raw);
    expectSalesforceFacts(opportunity);
    // Provenance: the office statement, the applicable tier with the job's
    // location, and the not-remote statement as evidence only.
    expect(provenance.find((row) => row.fieldName === "remoteStatus")?.sourceText).toContain("office-flexible");
    expect(provenance.find((row) => row.fieldName === "salaryMin")?.sourceField).toBe("rawText:compensation-tier-applicable");
    expect(provenance.find((row) => row.fieldName === "salaryMin")?.sourceText).toContain("Atlanta, GA");
    expect(provenance.find((row) => row.fieldName === "evidence.remoteStatus" && row.normalizedValue === "NOT_REMOTE")?.sourceText).toBe("This is not a remote position.");
    expect(provenance.find((row) => row.fieldName === "employmentType")?.sourceText).toBe("Full-time");
  });

  it("the structured-data reader on the same page reaches the same facts", async () => {
    const raw = captured(extract(withJobPosting(fixture.html)));
    expect((raw.sourceMetadata?.sourceFacts as Record<string, unknown>).employmentTypeBasis).toBe("json-ld");
    expectSalesforceFacts((await normalized(raw)).opportunity);
  });

  it("a Mode B batch read (with the search's filter as context) reaches the same facts", async () => {
    const raw = captured(extract(fixture.html), "page", { method: "batch", searchWorkplaceFilter: linkedInSearchWorkplaceFilter("https://www.linkedin.com/jobs/search/?keywords=csm&f_WT=1") });
    const { opportunity, provenance } = await normalized(raw);
    expectSalesforceFacts(opportunity);
    // On-site filter, Hybrid job: recorded as disagreeing, never applied.
    expect(provenance.find((row) => row.sourceField === "searchContext.workplaceFilter")?.normalizedValue).toEqual({ filter: "ONSITE", relation: "DISAGREES" });
  });

  it("a text selection on the same LinkedIn job keeps the page's employment type and reaches the same facts", async () => {
    const extraction = extract(fixture.html);
    const description = extraction.posting!.description!;
    const raw = captured({ ...extraction, selection: { title: extraction.posting!.title!, description } }, "selection");
    expect(raw.employmentType).toBe("Full-time");
    expectSalesforceFacts((await normalized(raw)).opportunity);
  });

  it("the Feature 14A adapter on the same page reaches the same facts (and its Remote filter is only context)", async () => {
    const raw = await adapterListing(fixture.html, "remote");
    expect((raw.sourceMetadata?.sourceFacts as Record<string, unknown>).searchWorkplaceFilter).toBe("REMOTE");
    const { opportunity, provenance } = await normalized(raw);
    expectSalesforceFacts(opportunity);
    expect(provenance.find((row) => row.sourceField === "searchContext.workplaceFilter")?.normalizedValue).toEqual({ filter: "REMOTE", relation: "DISAGREES" });
  });

  it("the 14A adapter reads JobPosting baseSalary as the extension does", async () => {
    const html = withJobPosting(fixture.html).replace(
      '"employmentType":"FULL_TIME"',
      '"employmentType":"FULL_TIME","baseSalary":{"@type":"MonetaryAmount","currency":"USD","value":{"@type":"QuantitativeValue","minValue":123100,"maxValue":227000,"unitText":"YEAR"}}',
    );
    const raw = await adapterListing(html);
    expect(raw.sourceMetadata?.structured).toMatchObject({ salaryMin: 123_100, salaryMax: 227_000, salaryCurrency: "USD", salaryPeriod: "YEAR" });
    const extensionRaw = captured(extract(html));
    expect(extensionRaw.sourceMetadata?.structured).toMatchObject({ salaryMin: 123_100, salaryMax: 227_000, salaryCurrency: "USD", salaryPeriod: "YEAR" });
    const [adapterFacts, extensionFacts] = await Promise.all([normalized(raw), normalized(extensionRaw)]);
    for (const field of ["salaryMin", "salaryMax", "currency", "remoteStatus", "employmentType"] as const) {
      expect(adapterFacts.opportunity[field]).toEqual(extensionFacts.opportunity[field]);
    }
  });

  it("the corrected facts reach triage: none of the three fields holds the job for review", async () => {
    const { opportunity } = await normalized(captured(extract(fixture.html)));
    const preferences = defineCustomerSuccessPreferences({
      salary: { currency: "USD", passMinimum: 60_000, reviewMinimum: 55_000, substantiallyLowerCostCountries: [] },
      location: { allowedCountries: [], disallowedCountries: [], allowUnitedStatesOnlyRoles: true },
      travel: { allowInfrequentCompanyEvents: true, allowExceptionalCustomerVisits: true, recurringCustomerOnsiteResult: "FAIL", fieldTravelResult: "FAIL" },
      workArrangement: { allowed: ["REMOTE", "HYBRID"], unknownResult: "UNKNOWN" },
      roleFamilies: { continuingClassifications: ["CORE_CS", "CS_ADJACENT"] },
    });
    const result = triageCustomerSuccessOpportunity({
      opportunity: {
        title: opportunity.title,
        seniority: opportunity.seniority,
        seniorityLabel: opportunity.seniorityLabel ?? null,
        employmentType: opportunity.employmentType,
        evidence: { peopleManagement: null, fullTimeSchedule: null },
        salaryMin: opportunity.salaryMin,
        salaryMax: opportunity.salaryMax,
        currency: opportunity.currency,
        compensationBasis: opportunity.compensationBasis,
        compensationTiers: opportunity.compensationTiers ?? [],
        residencyRequirement: opportunity.residencyRequirement ?? null,
        residencyRegions: opportunity.residencyRegions ?? [],
        remoteStatus: opportunity.remoteStatus,
        workArrangements: opportunity.workArrangements ?? [],
        location: opportunity.location,
        workAuthorizationRequirement: opportunity.workAuthorizationRequirement ?? null,
        workAuthorizationRegions: opportunity.workAuthorizationRegions ?? [],
        visaSponsorship: opportunity.visaSponsorship ?? null,
        relocationSupport: opportunity.relocationSupport ?? null,
        employerOfRecordRegions: opportunity.employerOfRecordRegions ?? [],
      },
      preferences,
      eligibility: { authorizedRegions: ["US"], citizenshipRegions: ["US"] },
    });
    const codes = result.reasons.map((reason) => reason.code);
    // The three fields are resolved: no salary-missing or tiers-differ
    // reason, nothing for the arrangement or employment type. (A residency
    // rule the posting does not state is outside these three fields.)
    expect(codes).not.toContain("salary-unknown-salary");
    expect(codes).not.toContain("salary-tiers-differ");
    for (const code of codes) expect(code).not.toMatch(/^(?:work-arrangement|employment-type)/);
  });
});

describe("work arrangement evidence", () => {
  const arrangement = (text: string) => readJobTextFacts({ text, title: "Customer Success Manager" });
  it("Hybrid needs office attendance plus a flexibility or remote cue", () => {
    expect(arrangement("Note: This role is office-flexible and the expectation is to be in-office a minimum of three (3) days per week. This is not a remote position.").remoteStatus?.value).toBe("HYBRID");
    expect(arrangement("This role is hybrid: in the office a minimum of three (3) days per week.").remoteStatus?.value).toBe("HYBRID");
    expect(arrangement("This role requires you to be in-office at least three (3) days per week, working from home on the other days.").remoteStatus?.value).toBe("HYBRID");
  });
  it("partial-week attendance with no flexibility cue stays unresolved, kept as evidence", () => {
    const facts = arrangement("This role requires being in-office a minimum of three (3) days per week.");
    expect(facts.remoteStatus).toBeNull();
    expect(facts.officeAttendance?.value).toBe("OFFICE_ATTENDANCE");
  });
  it("every working day in the office is On-site", () => {
    expect(arrangement("This role requires being in the office every day.").remoteStatus?.value).toBe("ONSITE");
    expect(arrangement("This role is in-office five (5) days per week.").remoteStatus?.value).toBe("ONSITE");
  });
  it("'not a remote position' excludes Remote, never implies On-site alone, and never blocks Hybrid", () => {
    const alone = arrangement("This is not a remote position.");
    expect(alone.remoteStatus).toBeNull();
    expect(alone.notRemote?.value).toBe("NOT_REMOTE");
    expect(arrangement("This is a fully remote position. This is not a remote position.").remoteStatus).toBeNull();
  });
  it("remote by exception and JD-only Remote keep their existing readings", () => {
    expect(arrangement("This is a fully remote position.").remoteStatus?.value).toBe("REMOTE");
    const office = arrangement("We are eager to find people who relocate and commute here for in-person work. For candidates who embody the rare talent, we offer the flexibility of fully remote work.");
    expect(office.remoteStatus?.value).toBe("HYBRID");
    expect(office.remoteByException).not.toBeNull();
  });
  it("a leading note marker does not hide a position statement", () => {
    expect(arrangement("Note: This position is fully remote.").remoteStatus?.value).toBe("REMOTE");
  });
  it("conflicting statements leave it Unknown", () => {
    expect(arrangement("This role is hybrid. This is a fully remote position.").remoteStatus).toBeNull();
  });
});

describe("structured workplace and the search filter as weak context", () => {
  const base = () => captured(extract(fixture.html));
  const withStructured = (raw: RawOpportunity, workplaceType: "REMOTE" | "HYBRID" | "ONSITE"): RawOpportunity => ({
    ...raw,
    sourceMetadata: { ...raw.sourceMetadata, structured: { ...(raw.sourceMetadata?.structured as object), workplaceType } },
  });
  it("structured Remote, Hybrid and On-site win; a disagreeing text statement is surfaced, never applied", async () => {
    for (const value of ["REMOTE", "HYBRID", "ONSITE"] as const) {
      const { opportunity, provenance } = await normalized(withStructured(base(), value));
      expect(opportunity.remoteStatus).toBe(value);
      const conflict = provenance.find((row) => row.fieldName === "evidence.remoteStatus" && row.sourceField.startsWith("conflict:"));
      if (value === "HYBRID") expect(conflict).toBeUndefined();
      else expect(conflict?.normalizedValue).toMatchObject({ kept: value });
    }
  });
  it("the filter never sets the value on its own, and corroborates when it agrees", async () => {
    const jd = "<p>Own onboarding and renewals for a book of customers.</p>";
    const html = fixture.html.replace(/(<div[^>]*show-more-less-html__markup[^>]*>)[\s\S]*?(<\/div>)/, `$1${jd}$2`);
    const unresolved = await normalized(captured(extract(html), "page", { method: "batch", searchWorkplaceFilter: "REMOTE" }));
    expect(unresolved.opportunity.remoteStatus).toBeNull();
    expect(unresolved.provenance.find((row) => row.sourceField === "searchContext.workplaceFilter")?.normalizedValue).toEqual({ filter: "REMOTE", relation: "UNRESOLVED" });
    const agrees = await normalized(captured(extract(fixture.html), "page", { method: "batch", searchWorkplaceFilter: "HYBRID" }));
    expect(agrees.provenance.find((row) => row.sourceField === "searchContext.workplaceFilter")?.normalizedValue).toEqual({ filter: "HYBRID", relation: "CORROBORATES" });
  });
  it("reads a single f_WT value only", () => {
    expect(linkedInSearchWorkplaceFilter("https://www.linkedin.com/jobs/search/?f_WT=2")).toBe("REMOTE");
    expect(linkedInSearchWorkplaceFilter("https://www.linkedin.com/jobs/search/?f_WT=3")).toBe("HYBRID");
    expect(linkedInSearchWorkplaceFilter("https://www.linkedin.com/jobs/search/?f_WT=1")).toBe("ONSITE");
    expect(linkedInSearchWorkplaceFilter("https://www.linkedin.com/jobs/search/?f_WT=1%2C2")).toBeNull();
    expect(linkedInSearchWorkplaceFilter("https://www.linkedin.com/jobs/search/?keywords=csm")).toBeNull();
    expect(linkedInSearchWorkplaceFilter("https://www.welcometothejungle.com/en/jobs?f_WT=2")).toBeNull();
  });
  it("no diagnostics for a normalizer called without them (other sources)", async () => {
    const { provenance } = await createRetrievedOpportunityNormalizer().normalize(base());
    expect(provenance.some((row) => row.fieldName.startsWith("evidence."))).toBe(false);
  });
});

describe("employment type", () => {
  it("maps the established values and common variants", () => {
    expect(standardizeEmploymentType("Full-time")).toBe("FULL_TIME");
    expect(standardizeEmploymentType("Full time")).toBe("FULL_TIME");
    expect(standardizeEmploymentType("Part-time")).toBe("PART_TIME");
    expect(standardizeEmploymentType("Contract")).toBe("CONTRACT");
    expect(standardizeEmploymentType("Contract-to-hire")).toBe("CONTRACT");
    expect(standardizeEmploymentType("Freelance")).toBe("CONTRACT");
    expect(standardizeEmploymentType("Temporary")).toBe("TEMPORARY");
    expect(standardizeEmploymentType("Fixed-term")).toBe("TEMPORARY");
    expect(standardizeEmploymentType("Seasonal")).toBe("TEMPORARY");
    expect(standardizeEmploymentType("Internship")).toBe("INTERNSHIP");
    expect(standardizeEmploymentType("Stage")).toBe("INTERNSHIP");
    expect(standardizeEmploymentType("Alternance")).toBe("APPRENTICESHIP");
    expect(standardizeEmploymentType("Apprenticeship")).toBe("APPRENTICESHIP");
  });
  it("'Permanent' alone is neither temporary nor full-time; an unrecognized value stays Unknown", () => {
    expect(standardizeEmploymentType("Permanent")).toBeNull();
    expect(standardizeEmploymentType("Full-time, Permanent")).toBe("FULL_TIME");
    expect(standardizeEmploymentType("Other")).toBeNull();
    expect(standardizeEmploymentType("Full-time, Contract")).toBeNull();
  });
  it("the criteria value is used; without one, an explicit JD statement; a disagreeing JD statement is surfaced", async () => {
    const criteriaOnly = await normalized(captured(extract(fixture.html)));
    expect(criteriaOnly.opportunity.employmentType).toBe("FULL_TIME");
    const noCriteria = fixture.html.replace(/<ul class="description__job-criteria-list">[\s\S]*?<\/ul>/, "");
    const jdFallback = noCriteria.replace("Note: This role is office-flexible", "This is a part-time position. Note: This role is office-flexible");
    expect((await normalized(captured(extract(jdFallback)))).opportunity.employmentType).toBe("PART_TIME");
    expect((await normalized(captured(extract(noCriteria)))).opportunity.employmentType).toBeNull();
    const disagreeing = fixture.html.replace("Note: This role is office-flexible", "This is a part-time position. Note: This role is office-flexible");
    const conflict = await normalized(captured(extract(disagreeing)));
    expect(conflict.opportunity.employmentType).toBe("FULL_TIME");
    expect(conflict.provenance.find((row) => row.fieldName === "evidence.employmentType")?.normalizedValue).toEqual({ kept: "FULL_TIME", stated: "PART_TIME" });
  });
});

describe("salary: a general range with named-location exceptions", () => {
  const forLocation = async (location: string | null) => {
    const html = fixture.html.replace(/(<span[^>]*topcard__flavor--bullet[^>]*>)[\s\S]*?(<\/span>)/, `$1${location ?? ""}$2`);
    return (await normalized(captured(extract(html)))).opportunity;
  };
  it("Atlanta and Springfield (Illinois) get the general range; Chicago and San Francisco the exception; both tiers always kept", async () => {
    for (const [location, range] of [
      ["Atlanta, GA", generalTier],
      ["Springfield, Illinois", generalTier],
      ["Atlanta, Georgia, United States", generalTier],
      ["Chicago, IL", { minimum: 147_400, maximum: 247_900 }],
      ["San Francisco, CA", { minimum: 147_400, maximum: 247_900 }],
      ["New York, NY", { minimum: 147_400, maximum: 247_900 }],
      ["Washington, DC", { minimum: 147_400, maximum: 247_900 }],
      ["Spokane, WA", generalTier],
    ] as const) {
      const opportunity = await forLocation(location);
      expect({ location, minimum: opportunity.salaryMin, maximum: opportunity.salaryMax }).toEqual({ location, ...range });
      expect(opportunity.compensationTiers).toHaveLength(2);
    }
  });
  it("an absent, remote or ambiguous location keeps the tiers and establishes no range", async () => {
    for (const location of [null, "United States (Remote)", "Chicago, IL or Atlanta, GA", "United States"]) {
      const opportunity = await forLocation(location);
      expect({ location, minimum: opportunity.salaryMin, maximum: opportunity.salaryMax }).toEqual({ location, minimum: null, maximum: null });
      expect(opportunity.compensationTiers).toHaveLength(2);
    }
  });
  it("reads the listing's city and state apart (a named city never stands for its whole state)", () => {
    expect(usCityAndState("Atlanta, GA")).toEqual({ city: "Atlanta", state: "US-GA" });
    expect(usCityAndState("Springfield, Illinois")).toEqual({ city: "Springfield", state: "US-IL" });
    expect(usCityAndState("Washington, DC")).toEqual({ city: "Washington", state: "US-DC" });
    expect(usCityAndState("Seattle, Washington")).toEqual({ city: "Seattle", state: "US-WA" });
    expect(usCityAndState("Remote")).toBeNull();
  });
  const salaryOf = (text: string, location = "Atlanta, GA") =>
    normalized({ ...captured(extract(fixture.html)), description: text, location }).then(({ opportunity }) => opportunity);
  it("one employer base range, dash and wording variants, currency", async () => {
    for (const text of [
      "The base salary range for this position is $90,000 - $110,000 annually.",
      "The base salary range for this position is $90,000–$110,000 per year.",
      "The base salary range for this position is $90,000 — $110,000 a year.",
      "Base pay: USD 90,000 to 110,000 per year.",
    ]) {
      const opportunity = await salaryOf(text);
      expect({ text, minimum: opportunity.salaryMin, maximum: opportunity.salaryMax, currency: opportunity.currency }).toEqual({ text, minimum: 90_000, maximum: 110_000, currency: "USD" });
    }
  });
  it("on-target earnings are never base; hourly pay is never an annual range", async () => {
    const ote = await salaryOf("On-target earnings (OTE) of $120,000 - $150,000 per year.");
    expect(ote.compensationBasis).toBe("OTE");
    const hourly = await salaryOf("The base pay for this role is $40 - $50 per hour.");
    expect(hourly.salaryMin).toBeNull();
    expect(hourly.salaryMax).toBeNull();
  });
  it("a general range beside an on-target exception is not read as tiers", async () => {
    const opportunity = await salaryOf("The typical base salary range for this position is $90,000 - $110,000 annually. In California, the on-target earnings are $150,000 - $180,000 per year.");
    expect(opportunity.compensationTiers).toEqual([]);
  });
  it("two unlabelled ranges conflict: Unknown", async () => {
    const opportunity = await salaryOf("The base salary range is $90,000 - $110,000 annually. The base salary range is $120,000 - $140,000 annually.");
    expect(opportunity.salaryMin).toBeNull();
    expect(opportunity.compensationTiers).toEqual([]);
  });
  it("a LinkedIn salary estimate is never read (only the employer's own pay element is)", () => {
    const html = fixture.html.replace("</h1>", '</h1><div class="salary-estimate jobs-premium-salary-insights">Estimated $150K/yr - $200K/yr</div>');
    const extraction = extract(html);
    expect(extraction.posting?.salaryText).toBeNull();
  });
});

describe("the field-aware LinkedIn evidence status and selective refresh", () => {
  const all = { salary: true, workArrangement: true, employmentType: true };
  const policy = { minReaderRevision: 1, incompleteRefreshAfterHours: 24, maxIncompleteRefreshes: 3, staleAfterDays: 14 };
  const now = new Date("2026-11-28T15:00:00.000Z");
  const latestRead = { readerRevision: 2, readQuality: "COMPLETE" as const, lastReadAt: new Date("2026-11-27T15:00:00.000Z") };
  const reason = (linkedinEvidence: ReturnType<typeof linkedinEvidenceStatus> | null) =>
    pageCaptureRefreshReason({ policy, latestRead, hasApplicationRoute: true, hasDescription: true, incompleteRefreshes: 0, now, linkedinEvidence });

  it("an old or missing revision with everything recoverable from storage: STALE_STORED, no refresh", () => {
    const status = linkedinEvidenceStatus({ site: "linkedin", linkedinEvidence: 0, resolved: all });
    expect(status).toEqual({ status: "STALE_STORED" });
    expect(reason(status)).toBeNull();
  });
  it("an old revision with salary, workplace or employment type still Unknown: STALE_UNAVAILABLE, eligible for EVIDENCE_MISSING", () => {
    for (const field of ["salary", "workArrangement", "employmentType"] as const) {
      const status = linkedinEvidenceStatus({ site: "linkedin", linkedinEvidence: 0, resolved: { ...all, [field]: false } });
      expect(status).toEqual({ status: "STALE_UNAVAILABLE", unresolved: [field] });
      expect(reason(status)).toBe("EVIDENCE_MISSING");
    }
  });
  it("the current revision with genuinely absent fields: CURRENT, never refreshed again", () => {
    const status = linkedinEvidenceStatus({ site: "linkedin", linkedinEvidence: linkedinEvidenceRevision, resolved: { salary: false, workArrangement: false, employmentType: false } });
    expect(status).toEqual({ status: "CURRENT", unresolved: ["salary", "workArrangement", "employmentType"] });
    expect(reason(status)).toBeNull();
  });
  it("another site is never evaluated and never refreshed for it; existing reasons unchanged", () => {
    const status = linkedinEvidenceStatus({ site: "welcome-to-the-jungle", linkedinEvidence: 0, resolved: { salary: false, workArrangement: false, employmentType: false } });
    expect(status).toEqual({ status: "NOT_LINKEDIN" });
    expect(reason(status)).toBeNull();
    expect(reason(null)).toBeNull();
    expect(pageCaptureRefreshReason({ policy, latestRead: { ...latestRead, readerRevision: 0 }, hasApplicationRoute: true, hasDescription: true, incompleteRefreshes: 0, now })).toBe("OUTDATED_READER");
    expect(pageCaptureRefreshReason({ policy, latestRead: { ...latestRead, lastReadAt: new Date("2026-11-01T00:00:00.000Z") }, hasApplicationRoute: true, hasDescription: true, incompleteRefreshes: 0, now })).toBe("STALE");
  });
  it("only LinkedIn envelopes carry the evidence revision; another site's selection carries no page facts", () => {
    const linkedIn = buildCaptureEnvelope(extract(fixture.html), "page", { extensionVersion: "0.3.0", capturedAt });
    expect(linkedIn.ok && linkedIn.envelope.linkedinEvidenceRevision).toBe(linkedinEvidenceRevision);
    const other: PageExtraction = {
      ...extract(fixture.html),
      pageUrl: "https://www.welcometothejungle.com/en/companies/acme/jobs/csm",
      selection: { title: "CSM", description: "Own onboarding." },
    };
    const built = buildCaptureEnvelope(other, "selection", { extensionVersion: "0.3.0", capturedAt });
    expect(built.ok).toBe(true);
    if (built.ok) {
      expect(built.envelope.linkedinEvidenceRevision).toBeUndefined();
      expect(built.envelope.fields).toMatchObject({ employmentType: null, workplaceType: null, salaryText: null, salaryMin: null });
      expect("employmentTypeBasis" in built.envelope.fields).toBe(false);
    }
  });
});

describe("command arguments", () => {
  const env = { DATABASE_URL: "postgresql://u:p@localhost:5432/ai_career_assistant_test" };
  it("normalization:reapply requires --source linkedin and refuses any other source", () => {
    expect(parseReapplyArguments(["--database", "ai_career_assistant_test"], env)).toEqual({ ok: false, problem: "--source linkedin is required" });
    expect(parseReapplyArguments(["--database", "ai_career_assistant_test", "--source", "wttj"], env)).toMatchObject({ ok: false });
    expect(parseReapplyArguments(["--database", "ai_career_assistant_test", "--source", "linkedin"], env)).toEqual({ ok: true, database: "ai_career_assistant_test", mode: "dry-run", list: false });
  });
  it("the mutating modes are separate, each with its own count guard", () => {
    const db = ["--database", "ai_career_assistant_test", "--source", "linkedin"];
    expect(parseReapplyArguments([...db, "--apply"], env)).toMatchObject({ ok: false });
    expect(parseReapplyArguments([...db, "--request-refresh"], env)).toMatchObject({ ok: false });
    expect(parseReapplyArguments([...db, "--apply", "--request-refresh", "--expect", "1"], env)).toMatchObject({ ok: false });
    expect(parseReapplyArguments([...db, "--expect", "1"], env)).toMatchObject({ ok: false });
    expect(parseReapplyArguments([...db, "--apply", "--expect", "3", "--limit", "1"], env)).toEqual({ ok: true, database: "ai_career_assistant_test", mode: "apply", expect: 3, limit: 1 });
    expect(parseReapplyArguments([...db, "--request-refresh", "--expect", "2"], env)).toEqual({ ok: true, database: "ai_career_assistant_test", mode: "request-refresh", expect: 2 });
  });
  it("the database must be the one DATABASE_URL names, and the URL is never echoed", () => {
    const result = parseReapplyArguments(["--database", "ai_career_assistant_acceptance", "--source", "linkedin"], env);
    expect(result.ok).toBe(false);
    expect(JSON.stringify(result)).not.toContain("postgresql://");
    expect(JSON.stringify(result)).not.toContain("u:p");
    expect(parseAuditArguments(["--database", "ai_career_assistant_test"], env)).toEqual({ ok: true, database: "ai_career_assistant_test", json: null, list: false });
    expect(parseAuditArguments(["--database", "ai_career_assistant_test", "--apply"], env)).toMatchObject({ ok: false });
  });
});
