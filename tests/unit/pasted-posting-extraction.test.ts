// New Opportunity: automatic field extraction from a pasted raw posting
// (November 30, 2026). The manual normalizer reads the title, employer,
// equity and labelled links a pasted posting states (pasted-posting.ts), on
// top of the shared job-text reading. Regression case: the historical
// Instrumentl Customer Enablement Manager posting, saved as "Untitled
// opportunity" / "Unknown company" although both were stated.
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { rawOpportunitySchema, type RawOpportunity } from "@ai-career/core";
import { createManualOpportunityNormalizer, readPastedPosting } from "@ai-career/normalization";

const instrumentl = readFileSync("tests/fixtures/manual-postings/instrumentl-customer-enablement-manager.txt", "utf8");
// The original posting, when a local copy is available (it is private).
const original = process.env.MANUAL_POSTING_INSTRUMENTL;

function raw(text: string, stated: Partial<Record<"title" | "company" | "location" | "salaryText", string>> & { details?: Record<string, unknown> } = {}): RawOpportunity {
  return rawOpportunitySchema.parse({
    source: "manual-input",
    sourceType: "MANUAL",
    sourceUrl: null,
    applicationUrl: null,
    domain: "customer-success",
    externalId: null,
    requisitionId: null,
    title: stated.title ?? null,
    company: stated.company ?? null,
    location: stated.location ?? null,
    description: text,
    salaryText: stated.salaryText ?? null,
    employmentType: null,
    postingDate: null,
    sourceMetadata: { details: stated.details ?? {} },
    rawPayload: {},
    discoveredAt: new Date("2026-11-30T12:00:00.000Z"),
  });
}
const normalize = (rawOpportunity: RawOpportunity) => createManualOpportunityNormalizer().normalize(rawOpportunity);
const rows = (provenance: Array<{ fieldName: string; sourceField: string; kind: string; sourceText: string | null }>, fieldName: string) =>
  provenance.filter((row) => row.fieldName === fieldName);

function expectInstrumentl(text: string) {
  return normalize(raw(text)).then(({ opportunity, provenance }) => {
    expect(opportunity).toMatchObject({
      title: "Customer Enablement Manager",
      companyName: "Instrumentl",
      salaryMin: 70000,
      salaryMax: 85000,
      currency: "USD",
      remoteStatus: null,
      workArrangements: [],
      residencyRequirement: null,
      residencyRegions: [],
      seniority: null,
    });
    expect(opportunity.equity).toMatch(/equity/i);
    // The reporting manager's title is never the advertised title.
    expect(opportunity.title).not.toMatch(/^Manager/);
    // Every extracted fact is DETERMINISTIC, with the posting's statement.
    for (const fieldName of ["title", "company.name", "equity"]) {
      const [row] = rows(provenance, fieldName);
      expect(row).toMatchObject({ kind: "DETERMINISTIC", sourceReference: "manual-submission" });
      expect(row!.sourceField).toMatch(/^rawText:/);
      expect(text).toContain(row!.sourceText!.split("\n")[0]!);
    }
    // The complete original posting is preserved as the job description.
    expect(opportunity.jobDescription).toBe(text);
    return { opportunity, provenance };
  });
}

describe("Instrumentl Customer Enablement Manager (regression)", () => {
  it("reads the title, company, salary and equity it states, and nothing it does not", async () => {
    const { provenance } = await expectInstrumentl(instrumentl);
    expect(rows(provenance, "title")[0]).toMatchObject({
      sourceField: "rawText:explicit-title-statement",
      sourceText: expect.stringContaining("We’re hiring a Customer Enablement Manager, reporting to the Manager, Customer Success"),
    });
    // "Experience working remotely" is a requirement, not the arrangement;
    // a USD salary is not a residency restriction.
    expect(rows(provenance, "remoteStatus")).toEqual([]);
    expect(rows(provenance, "residencyRequirement")).toEqual([]);
    // "diversity, equity and inclusion" is not the equity statement.
    expect(rows(provenance, "equity")[0]!.sourceText).toContain("plus equity");
  });

  it("reads the same with the title as a heading above the posting", async () => {
    await expectInstrumentl(`Customer Enablement Manager\n\n${instrumentl}`);
  });

  // The original begins "About the job" / "Hello, we’re Instrumentl. 👋" (a
  // LinkedIn copy) and has no "About Instrumentl" heading: the employer
  // introduces itself in the first person (local acceptance, November 30,
  // 2026: company was Unknown before this reading).
  it("reads the company from the posting's first-person introduction, as the original states it", async () => {
    const linkedInCopy = instrumentl
      .replace("About Instrumentl\n\n", "About the job\nHello, we’re Instrumentl. 👋\n\n")
      .replace("At Instrumentl, we are committed to diversity, equity and inclusion.", "We are committed to diversity, equity and inclusion.");
    expect(linkedInCopy).not.toMatch(/About Instrumentl|At Instrumentl/);
    const { provenance } = await expectInstrumentl(linkedInCopy);
    expect(rows(provenance, "company.name")[0]).toMatchObject({ sourceField: "rawText:explicit-company-statement", sourceText: "Hello, we’re Instrumentl." });
  });

  it.skipIf(!original || !existsSync(original))("reads the original posting the same way", async () => {
    await expectInstrumentl(readFileSync(original!, "utf8"));
  });
});

describe("other raw posting formats", () => {
  it("a labelled header block", async () => {
    const text = [
      "Job Title: Senior Customer Success Manager",
      "Company: Acme Analytics",
      "Location: Austin, TX",
      "Employment Type: Full-time",
      "Salary: $110,000 - $130,000 per year",
      "Date posted: November 2, 2026",
      "Apply by: December 15, 2026",
      "Req ID: R-1234",
      "Apply here: https://jobs.acmeanalytics.com/apply/1234",
      "",
      "Acme Analytics helps hospitals understand their data. You will own a book of enterprise accounts.",
      "Requirements: 5+ years of experience in Customer Success. Experience working remotely with distributed teams.",
    ].join("\n");
    const { opportunity, provenance } = await normalize(raw(text));
    expect(opportunity).toMatchObject({
      title: "Senior Customer Success Manager",
      companyName: "Acme Analytics",
      location: "Austin, TX",
      employmentType: "FULL_TIME",
      salaryMin: 110000,
      salaryMax: 130000,
      currency: "USD",
      atsRequisitionId: "R-1234",
      applicationUrl: "https://jobs.acmeanalytics.com/apply/1234",
      canonicalUrl: null,
      remoteStatus: null,
      // Seniority from the explicit title, never from "5+ years".
      seniority: "SENIOR",
    });
    expect(opportunity.postingDate?.toISOString()).toBe("2026-11-02T00:00:00.000Z");
    expect(opportunity.closingDate?.toISOString()).toBe("2026-12-15T00:00:00.000Z");
    expect(rows(provenance, "title")[0]!.sourceField).toBe("rawText:labelled-title");
    expect(rows(provenance, "seniority")[0]).toMatchObject({ sourceField: "rawText:labelled-title", sourceText: "Job Title: Senior Customer Success Manager" });
    expect(rows(provenance, "applicationUrl")[0]).toMatchObject({ kind: "DETERMINISTIC", sourceField: "rawText:labelled-application-url" });
  });

  it("a copied page: link on top, '<title> at <Company>' heading, work authorization and stock options", async () => {
    const text = [
      "https://jobs.lever.co/brightwave/7f1c2d3e-aaaa-bbbb-cccc-1234567890ab",
      "Customer Success Manager at Brightwave",
      "",
      "About Brightwave",
      "Brightwave builds scheduling software for clinics. As a Customer Success Manager at Brightwave, you will onboard new clinics and run quarterly business reviews.",
      "You must be authorized to work in the United States. We are unable to sponsor visas.",
      "Compensation: $85,000 – $95,000 base salary plus bonus and stock options.",
    ].join("\n");
    const { opportunity, provenance } = await normalize(raw(text));
    expect(opportunity).toMatchObject({
      title: "Customer Success Manager",
      companyName: "Brightwave",
      canonicalUrl: "https://jobs.lever.co/brightwave/7f1c2d3e-aaaa-bbbb-cccc-1234567890ab",
      salaryMin: 85000,
      salaryMax: 95000,
      compensationBasis: "BASE",
      equity: "Stock options",
      workAuthorizationRequirement: "RIGHT_TO_WORK",
      visaSponsorship: "NOT_AVAILABLE",
      residencyRequirement: null,
    });
    expect(rows(provenance, "canonicalUrl")[0]!.sourceField).toBe("rawText:leading-source-url");
    // Read around the title, as for every source.
    expect(rows(provenance, "company.name")[0]!.sourceField).toBe("rawText:explicit-company-statement");
  });

  it("leaves missing facts Unknown", async () => {
    const text = "You will partner with Sales and Support to keep customers healthy. 3+ years of SaaS experience preferred.";
    const { opportunity, provenance } = await normalize(raw(text));
    expect(opportunity).toMatchObject({ title: null, companyName: null, salaryMin: null, equity: null, canonicalUrl: null, applicationUrl: null, seniority: null });
    // Amendment L (December 2026): every description is assessed for its language.
    expect(provenance.map((row) => row.fieldName).sort()).toEqual(["domain", "jdLanguage", "jobDescription"]);
  });

  it("never reads a reporting line, another role or a passing mention as the title or company", () => {
    const facts = readPastedPosting({
      text: [
        "This role reports to the Director of Customer Success.",
        "The Head of Customer Success will set your goals.",
        "Customers like Salesforce rely on us.",
        "Our salary bands are based on U.S. market data.",
      ].join("\n"),
    });
    expect(facts.title).toBeNull();
    expect(facts.companyName).toBeNull();
    expect(facts.conflicts).toEqual([]);
  });

  it("a first-person introduction names the employer only when the name ends the clause and recurs", () => {
    const company = (text: string) => readPastedPosting({ text }).companyName?.value ?? null;
    for (const text of [
      "Hello, we’re Instrumentl. 👋\nInstrumentl helps nonprofits find grants.",
      "Hi there, we're Instrumentl!\nWork with the Instrumentl team.",
      "We are Brightwave, a scheduling platform for clinics. Brightwave is growing fast.",
      "We’re Acme Analytics — and we help hospitals. Acme Analytics was founded in 2019.",
    ]) expect(company(text), text).not.toBeNull();
    for (const text of [
      // Named once only.
      "Hello, we’re Instrumentl. 👋 We help nonprofits find grants.",
      // Not a name ending the clause.
      "We’re hiring a Customer Enablement Manager. Hiring is hard.",
      "We are a team of 40. Team spirit matters.",
      "We’re Instrumentl partners and resellers. Instrumentl partners sell grants software.",
      // A stage, arrangement, team or past tense, not an employer.
      "We are Series B. Series B funding closed in March.",
      "We’re Remote. Remote work is our default.",
      "We’re Customer Success. Customer Success owns renewals.",
      "Were Acme customers happy? Acme customers renewed.",
    ]) expect(company(text), text).toBeNull();
  });

  it("conflicting titles stay Unknown and are reported", async () => {
    const text = [
      "Job Title: Customer Success Manager",
      "We're hiring an Account Manager to grow our mid-market book.",
    ].join("\n");
    expect(readPastedPosting({ text }).conflicts).toContain("title");
    expect((await normalize(raw(text))).opportunity.title).toBeNull();
  });

  it("a more specific heading agrees with the hiring statement", () => {
    const facts = readPastedPosting({ text: "Senior Customer Enablement Manager\nWe’re hiring a Customer Enablement Manager to run onboarding." });
    expect(facts.title?.value).toBe("Senior Customer Enablement Manager");
  });

  it("equity only as pay: never diversity, equity and inclusion, pay equity or a negation", () => {
    for (const text of [
      "We are committed to diversity, equity and inclusion.",
      "We review pay equity every year. Salary: $90,000.",
      "This role is not eligible for equity. Salary: $90,000.",
      "Our investors include leading private equity firms.",
    ]) {
      expect(readPastedPosting({ text }).equity, text).toBeNull();
    }
    expect(readPastedPosting({ text: "Benefits\n- Meaningful equity\n- Health insurance" }).equity?.value).toBe("Equity");
    expect(readPastedPosting({ text: "Equity: 0.05% – 0.10%" }).equity?.value).toBe("0.05% – 0.10%");
  });

  it("links only when the posting labels them", () => {
    const facts = readPastedPosting({ text: "Learn more about us at https://brightwave.example.com.\nWe are growing fast." });
    expect(facts.sourceUrl).toBeNull();
    expect(facts.applicationUrl).toBeNull();
    // A bare domain on top is not a posting link.
    expect(readPastedPosting({ text: "https://brightwave.example.com\nCustomer Success Manager" }).sourceUrl).toBeNull();
  });
});

describe("what the user entered wins", () => {
  it("a stated title and company are kept; the employer is read around the stated title", async () => {
    const { opportunity, provenance } = await normalize(raw(instrumentl, { title: "Customer Enablement Manager (CS)", company: "Instrumentl, Inc." }));
    expect(opportunity.title).toBe("Customer Enablement Manager (CS)");
    expect(opportunity.companyName).toBe("Instrumentl, Inc.");
    expect(rows(provenance, "title")).toEqual([expect.objectContaining({ kind: "DIRECT", sourceField: "title" })]);
    expect(rows(provenance, "company.name")).toEqual([expect.objectContaining({ kind: "DIRECT", sourceField: "company" })]);
  });

  it("fields the user cleared after they were filled in stay Unknown", async () => {
    const text = [
      "Job Title: Senior Customer Success Manager",
      "Company: Acme Analytics",
      "Location: Remote - United States",
      "Salary: $110,000 - $130,000 per year",
      "Apply here: https://jobs.acmeanalytics.com/apply/1234",
    ].join("\n");
    const before = (await normalize(raw(text))).opportunity;
    expect(before).toMatchObject({ title: "Senior Customer Success Manager", seniority: "SENIOR", salaryMin: 110000, applicationUrl: expect.any(String) });
    const { opportunity, provenance } = await normalize(raw(text, {
      details: { notStated: ["title", "seniority", "compensationText", "applicationUrl", "workArrangement", "residencyRequirement"] },
    }));
    expect(opportunity).toMatchObject({
      title: null,
      seniority: null,
      salaryText: null,
      salaryMin: null,
      salaryMax: null,
      currency: null,
      applicationUrl: null,
      remoteStatus: null,
      residencyRequirement: null,
      residencyRegions: [],
      // Not cleared: still read.
      companyName: "Acme Analytics",
      location: "Remote - United States",
    });
    for (const fieldName of ["title", "seniority", "salaryText", "salaryMin", "applicationUrl", "remoteStatus", "residencyRequirement"]) {
      expect(rows(provenance, fieldName), fieldName).toEqual([]);
    }
  });
});
