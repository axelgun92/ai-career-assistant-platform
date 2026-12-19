// New Opportunity automatic field extraction, end to end (November 30,
// 2026): a pasted raw posting saved with nothing else entered is stored with
// the facts it states (title, company, salary, equity), each with posting
// provenance, through the existing normalization, provenance and
// deduplication pipeline; the full posting is preserved; nothing is
// evaluated; and fields the user cleared stay Unknown.
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { afterAll, afterEach, describe, expect, it } from "vitest";
import { createManualOpportunityService } from "@ai-career/core";
import { getDatabaseClient, PrismaManualOpportunityRepository } from "@ai-career/database";
import { createManualOpportunityNormalizer } from "@ai-career/normalization";

const database = getDatabaseClient();
const service = createManualOpportunityService({
  repository: new PrismaManualOpportunityRepository(),
  normalizer: createManualOpportunityNormalizer(),
});
const instrumentl = readFileSync("tests/fixtures/manual-postings/instrumentl-customer-enablement-manager.txt", "utf8");
const created: string[] = [];
const tokens: string[] = [];

afterEach(async () => {
  const records = await database.sourceRecord.findMany({
    where: { OR: tokens.splice(0).map((token) => ({ rawDescription: { contains: token } })) },
    select: { id: true, opportunityId: true },
  });
  const ids = [...new Set([...created.splice(0), ...records.map((record) => record.opportunityId).filter((id): id is string => Boolean(id))])];
  const companies = await database.opportunity.findMany({ where: { id: { in: ids } }, select: { companyId: true } });
  await database.sourceRecord.deleteMany({ where: { OR: [{ id: { in: records.map((record) => record.id) } }, { opportunityId: { in: ids } }] } });
  await database.opportunity.deleteMany({ where: { id: { in: ids } } });
  for (const companyId of new Set(companies.map((company) => company.companyId).filter((id): id is string => Boolean(id)))) {
    if (!(await database.opportunity.count({ where: { companyId } }))) await database.company.delete({ where: { id: companyId } }).catch(() => undefined);
  }
});
afterAll(() => database.$disconnect());

function posting() {
  const token = `MX${randomUUID().slice(0, 8)}`;
  tokens.push(token);
  return { token, text: `${instrumentl}\nPosting reference ${token}.` };
}

describe("a pasted posting saved with nothing else entered", () => {
  it("stores the title, company, salary and equity it states, with posting provenance, and evaluates nothing", async () => {
    const { text } = posting();
    const detail = await service.submit({ rawText: text, domain: "customer-success" });
    created.push(detail.opportunity.id);

    expect(detail.opportunity).toMatchObject({
      title: "Customer Enablement Manager",
      companyName: "Instrumentl",
      salaryMin: 70000,
      salaryMax: 85000,
      currency: "USD",
      equity: "Equity",
      remoteStatus: null,
      residencyRequirement: null,
      residencyRegions: [],
      status: "NORMALIZED",
    });
    const provenance = (fieldName: string) => detail.fieldProvenance.filter((row) => row.fieldName === fieldName);
    expect(provenance("title")).toEqual([expect.objectContaining({ kind: "DETERMINISTIC", sourceField: "rawText:explicit-title-statement" })]);
    expect(provenance("company.name")).toEqual([expect.objectContaining({ kind: "DETERMINISTIC", sourceField: "rawText:explicit-company-statement" })]);
    expect(provenance("equity")).toEqual([expect.objectContaining({ kind: "DETERMINISTIC", sourceField: "rawText:explicit-equity-statement" })]);
    // The complete original posting is preserved, and the raw capture holds
    // only what the user entered (no title or company).
    expect(detail.sourceRecords).toHaveLength(1);
    expect(detail.sourceRecords[0]).toMatchObject({ rawDescription: text, rawTitle: null, rawCompany: null, sourceType: "MANUAL" });
    // Saving never starts an evaluation.
    expect(await database.evaluation.count({ where: { opportunityId: detail.opportunity.id } })).toBe(0);

    const stored = await database.opportunity.findUniqueOrThrow({ where: { id: detail.opportunity.id }, include: { company: true } });
    expect(stored).toMatchObject({ title: "Customer Enablement Manager", equity: "Equity" });
    expect(stored.company?.name).toBe("Instrumentl");
  });

  it("a second paste of the same posting is flagged as a possible duplicate by the existing engine", async () => {
    const { text } = posting();
    const first = await service.submit({ rawText: text, domain: "customer-success" });
    created.push(first.opportunity.id);
    // The extracted title and company now reach deduplication. Without a
    // listing URL or ID the engine never merges on similarity: a possible
    // duplicate for the user to decide (core-dedup-v2, unchanged).
    const check = await service.checkDuplicates({ rawText: text, domain: "customer-success" });
    expect(check.decision).toBe("PROBABLE_MATCH");
    expect(check.matches.map((match) => match.opportunityId)).toContain(first.opportunity.id);
    expect(check.matches.find((match) => match.opportunityId === first.opportunity.id)).toMatchObject({ title: "Customer Enablement Manager", companyName: "Instrumentl" });
    const second = await service.submit({ rawText: text, domain: "customer-success" });
    created.push(second.opportunity.id);
    expect(second.deduplication).toMatchObject({ outcome: "CREATED", decision: "PROBABLE_MATCH" });
  });

  it("a posting link pasted with it makes the same posting an exact duplicate", async () => {
    const { token, text } = posting();
    const linked = `https://instrumentl.example.com/careers/${token}\n${text}`;
    const first = await service.submit({ rawText: linked, domain: "customer-success" });
    created.push(first.opportunity.id);
    expect(first.opportunity.canonicalUrl).toBe(`https://instrumentl.example.com/careers/${token}`);
    const second = await service.submit({ rawText: linked, domain: "customer-success" });
    expect(second.deduplication.outcome).toBe("ATTACHED");
    expect(second.opportunity.id).toBe(first.opportunity.id);
  });

  it("a user correction is stored as stated; a cleared field stays Unknown and is recorded as not stated", async () => {
    const { text } = posting();
    const detail = await service.submit({ rawText: text, domain: "customer-success", title: "Enablement Manager", notStatedFields: ["compensationText"] });
    created.push(detail.opportunity.id);
    expect(detail.opportunity).toMatchObject({ title: "Enablement Manager", companyName: "Instrumentl", salaryText: null, salaryMin: null, salaryMax: null, currency: null });
    expect(detail.fieldProvenance.filter((row) => row.fieldName === "title")).toEqual([expect.objectContaining({ kind: "DIRECT", sourceField: "title" })]);
    expect(detail.sourceRecords[0]!.sourceMetadata).toMatchObject({ details: { notStated: ["compensationText"] } });
    expect(detail.sourceRecords[0]!.rawPayload).toMatchObject({ notStatedFields: ["compensationText"] });
  });

  it("refuses a field sent as both stated and not stated", async () => {
    await expect(service.submit({ rawText: posting().text, title: "Enablement Manager", notStatedFields: ["title"] })).rejects.toThrow(/both stated and not stated/);
  });
});
