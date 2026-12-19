// Extraction preview for the New Opportunity page (November 30, 2026). The
// user pastes a raw posting; this runs the same manual normalizer that
// saving runs (createManualOpportunityNormalizer: the shared job-text reader
// and the pasted-posting reader) on the capture the submission would make,
// and returns what it read, mapped onto the form's fields, each with the
// statement it came from. Nothing is written, no duplicate check or
// evaluation runs, and no provider is called.
//
// Fields the request states (what the user entered or corrected) are never
// returned: what the user entered always wins. When the user saves, a field
// still holding the value filled in here is not sent; the server reads it
// from the posting again in the same way, so the stored opportunity carries
// the posting's provenance (DETERMINISTIC, rawText markers), not a
// user-entered value.

import {
  compensationArrangement,
  geographyName,
  manualExtractableFields,
  manualOpportunitySubmissionSchema,
  manualRawOpportunity,
  parseGeographyList,
  type FieldProvenanceInput,
  type ManualExtractableField,
  type NormalizedOpportunity,
} from "@ai-career/core";
import { createManualOpportunityNormalizer, readPastedPosting } from "@ai-career/normalization";
import { ZodError } from "zod";
import { formatWorkAuthorization } from "@/components/opportunity-facts";
import { salaryCurrencyOptions } from "./opportunity-query";

export type ExtractionFormField = ManualExtractableField | "compensationCurrency";

export interface ExtractedFormValue {
  value: string;
  // The statement the value was read from (null when it follows from
  // another field, e.g. a currency from the salary text).
  sourceText: string | null;
  sourceField: string;
}

export interface ManualExtraction {
  fields: Partial<Record<ExtractionFormField, ExtractedFormValue>>;
  // Facts read from the posting that the form has no field for; saved with
  // the opportunity, correctable later on its page.
  alsoRead: Array<{ label: string; value: string; sourceText: string | null }>;
  // Fields left blank because the posting states them in ways that
  // disagree.
  conflicts: Array<ExtractionFormField | "equity">;
}

const statedKeys = new Set<string>([...manualExtractableFields, "compensationCurrency"]);

// A residency place list the form's own validation reads back as the same
// places ("United States, GA" rather than the ambiguous "Georgia").
function regionList(codes: readonly string[]): string | null {
  const names = codes.map((code) => {
    const name = geographyName(code);
    if (parseGeographyList(name)?.join(",") === code) return name;
    const short = code.split("-")[1];
    return short && parseGeographyList(short)?.join(",") === code ? short : code;
  });
  const text = names.join(", ");
  return parseGeographyList(text)?.slice().sort().join(",") === [...codes].sort().join(",") ? text : null;
}

const day = (value: Date | null) => (value ? value.toISOString().slice(0, 10) : null);

function provenanceOf(provenance: FieldProvenanceInput[], fieldName: string) {
  return provenance.find((row) => row.fieldName === fieldName && row.sourceReference === "manual-submission") ?? null;
}

function formValues(opportunity: NormalizedOpportunity): Array<[ExtractionFormField, string | null, string]> {
  return [
    ["title", opportunity.title, "title"],
    ["company", opportunity.companyName, "company.name"],
    ["location", opportunity.location, "location"],
    ["compensationText", opportunity.salaryText, "salaryText"],
    [
      "compensationCurrency",
      opportunity.currency && (salaryCurrencyOptions as readonly string[]).includes(opportunity.currency) ? opportunity.currency : null,
      "currency",
    ],
    ["postingDate", day(opportunity.postingDate), "postingDate"],
    ["closingDate", day(opportunity.closingDate), "closingDate"],
    ["sourceUrl", opportunity.canonicalUrl, "canonicalUrl"],
    ["applicationUrl", opportunity.applicationUrl, "applicationUrl"],
    ["workArrangement", opportunity.remoteStatus, "remoteStatus"],
    ["seniority", opportunity.seniority, "seniority"],
    ["employmentType", opportunity.employmentType, "employmentType"],
    ["residencyRequirement", opportunity.residencyRequirement, "residencyRequirement"],
    ["residencyRegions", opportunity.residencyRegions.length ? regionList(opportunity.residencyRegions) : null, "residencyRegions"],
    ["timeZoneRequirements", opportunity.timeZoneRequirements, "timeZoneRequirements"],
    ["department", opportunity.department, "department"],
  ];
}

// The submission without stated fields that do not validate (a half-typed
// URL must not stop the preview): the pasted text itself must be valid.
function previewSubmission(body: unknown) {
  const parsed = manualOpportunitySubmissionSchema.safeParse(body);
  if (parsed.success) return parsed.data;
  const invalid = new Set(parsed.error.issues.map((issue) => String(issue.path[0] ?? "")));
  if (invalid.has("rawText") || typeof body !== "object" || body === null) throw parsed.error;
  const kept = Object.fromEntries(Object.entries(body).filter(([key]) => !invalid.has(key)));
  return manualOpportunitySubmissionSchema.parse(kept);
}

export async function extractManualOpportunity(body: unknown, now: Date = new Date()): Promise<ManualExtraction> {
  const submission = previewSubmission(body);
  const rawOpportunity = manualRawOpportunity(submission, now);
  const { opportunity, provenance } = await createManualOpportunityNormalizer().normalize(rawOpportunity);
  const stated = new Set(Object.keys(submission).filter((key) => statedKeys.has(key)));
  const declined = new Set<string>(submission.notStatedFields ?? []);

  const fields: ManualExtraction["fields"] = {};
  for (const [field, value, fieldName] of formValues(opportunity)) {
    if (value === null || value === "" || stated.has(field) || declined.has(field)) continue;
    const row = provenanceOf(provenance, fieldName);
    fields[field] = {
      value,
      sourceText: row?.sourceText ?? null,
      sourceField: row?.sourceField ?? "derived",
    };
  }
  // A currency follows the salary the posting states; it is not filled in
  // on its own.
  if (fields.compensationCurrency && !fields.compensationText) delete fields.compensationCurrency;

  const alsoRead: ManualExtraction["alsoRead"] = [];
  const add = (label: string, value: string | null, fieldName: string) => {
    if (value) alsoRead.push({ label, value, sourceText: provenanceOf(provenance, fieldName)?.sourceText ?? null });
  };
  add("Requisition ID", opportunity.atsRequisitionId, "atsRequisitionId");
  if (opportunity.salaryText) {
    const basis = opportunity.compensationBasis === "BASE" ? "Base salary" : opportunity.compensationBasis === "OTE" ? "On-target earnings (OTE)" : null;
    add("Compensation basis", basis, "compensationBasis");
  }
  if (opportunity.compensationTiers.length) {
    add("Salary tiers", opportunity.compensationTiers.map((tier) => tier.label).join("; "), "compensationTiers");
  }
  // Variable pay and equity as stated, together with what the salary
  // statement adds to the range ("plus bonus and stock options").
  const arrangement = opportunity.salaryText ? compensationArrangement(opportunity.compensationBasis, opportunity.salaryText) : null;
  const components = arrangement?.components ?? [];
  const additional = [
    ...(opportunity.bonus ? [opportunity.bonus] : components.filter((component) => component !== "equity")),
    ...(opportunity.equity ? [/\d/.test(opportunity.equity) ? `equity (${opportunity.equity})` : (opportunity.equity === "RSUs" ? "RSUs" : opportunity.equity.toLowerCase())] : components.filter((component) => component === "equity")),
  ];
  if (additional.length) {
    const source = opportunity.equity ? "equity" : opportunity.bonus ? "bonus" : "salaryText";
    alsoRead.push({
      label: "Additional compensation",
      value: additional.join(", "),
      sourceText: provenanceOf(provenance, source)?.sourceText ?? null,
    });
  }
  add(
    "Work authorization",
    formatWorkAuthorization(opportunity, geographyName),
    opportunity.workAuthorizationRequirement ? "workAuthorizationRequirement" : "visaSponsorship",
  );

  const conflicts = readPastedPosting({ text: submission.rawText, title: submission.title, company: submission.company }).conflicts
    .map((fact) => (fact === "companyName" ? "company" : fact))
    .filter((field) => !(field in fields) && !stated.has(field));
  return { fields, alsoRead, conflicts };
}

export function extractionErrorResponse(error: unknown): Response {
  if (error instanceof ZodError) {
    return Response.json(
      {
        error: "Paste the job posting first",
        issues: error.issues.map((issue) => ({ path: issue.path.join("."), message: issue.message })),
      },
      { status: 400 },
    );
  }
  console.error("Manual opportunity extraction failed", {
    errorName: error instanceof Error ? error.name : "UnknownError",
  });
  return Response.json({ error: "The posting could not be read" }, { status: 500 });
}
