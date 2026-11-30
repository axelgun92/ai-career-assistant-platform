import { z } from "zod";
import { duplicateResolutionChoiceSchema } from "./deduplication";
import { parseGeographyList, residencyRequirementFor, residencyRequirementValues } from "./geography";
import {
  compensationCurrencyCodes,
  employmentTypeValues,
  seniorityValues,
  workArrangementValues,
} from "./opportunity";

// Form fields the New Opportunity page may fill in from the pasted posting
// (November 30, 2026). A field the user cleared after it was filled in is
// sent in notStatedFields: it stays Unknown, and saving does not read it
// from the posting again.
export const manualExtractableFields = [
  "title",
  "company",
  "location",
  "compensationText",
  "postingDate",
  "closingDate",
  "sourceUrl",
  "applicationUrl",
  "workArrangement",
  "seniority",
  "employmentType",
  "residencyRequirement",
  "residencyRegions",
  "timeZoneRequirements",
  "department",
] as const;
export type ManualExtractableField = (typeof manualExtractableFields)[number];

const optionalSuppliedText = z
  .string()
  .min(1)
  .refine((value) => value.trim().length > 0, "Must contain visible text")
  .optional();

export const manualOpportunitySubmissionSchema = z
  .object({
    rawText: z
      .string()
      .min(1, "Raw opportunity text is required")
      .refine(
        (value) => value.trim().length > 0,
        "Raw opportunity text must contain visible text",
      ),
    title: optionalSuppliedText,
    company: optionalSuppliedText,
    location: optionalSuppliedText,
    compensationText: optionalSuppliedText,
    postingDate: z.iso.date().optional(),
    sourceUrl: z.url().optional(),
    applicationUrl: z.url().optional(),
    // The listing's own job/requisition identifier, when the user knows it.
    sourceJobId: optionalSuppliedText,
    // Where the user found the listing. Informational provenance only: manual
    // captures always keep source "manual-input" / sourceType MANUAL.
    foundOn: optionalSuppliedText,
    // Optional details the user states explicitly. Each one is recorded as
    // entered; nothing here is guessed from the job text.
    workArrangement: z.enum(workArrangementValues).optional(),
    seniority: z.enum(seniorityValues).optional(),
    employmentType: z.enum(employmentTypeValues).optional(),
    department: optionalSuppliedText.refine(
      (value) => value === undefined || value.trim().length <= 120,
      "Department must be at most 120 characters",
    ),
    closingDate: z.iso.date().optional(),
    // Stated time-zone requirements (for example "US Eastern hours"); never
    // read from the job text.
    timeZoneRequirements: optionalSuppliedText.refine(
      (value) => value === undefined || value.trim().length <= 120,
      "Time-zone requirements must be at most 120 characters",
    ),
    compensationCurrency: z.enum(compensationCurrencyCodes).optional(),
    // Where the employee may (or must) reside, as the listing states it.
    residencyRequirement: z.enum(residencyRequirementValues).optional(),
    residencyRegions: optionalSuppliedText.refine(
      (value) => value === undefined || (value.length <= 200 && parseGeographyList(value) !== null),
      "List countries, states, provinces or regions such as United States, Texas, Ontario, Spain or EU. Some names are ambiguous: write California (not CA), GA for the U.S. state of Georgia, and Washington State or Washington, D.C.",
    ),
    domain: optionalSuppliedText.refine(
      (value) =>
        value === undefined || /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value),
      "Domain must be a lowercase slug such as customer-success",
    ),
    // Processing choice for an exact duplicate (not a listing fact; never
    // stored in the raw payload). Absent means ATTACH.
    duplicateResolution: duplicateResolutionChoiceSchema.optional(),
    // Fields the user cleared after the page filled them in from the posting
    // (never a field the submission also states).
    notStatedFields: z.array(z.enum(manualExtractableFields)).max(manualExtractableFields.length).optional(),
  })
  .strict()
  .superRefine((value, context) => {
    for (const field of value.notStatedFields ?? []) {
      if (value[field] !== undefined) {
        context.addIssue({ code: "custom", path: ["notStatedFields"], message: `${field} cannot be both stated and not stated` });
      }
    }
    // A stated requirement and stated locations must agree.
    if (!value.residencyRequirement || !value.residencyRegions) return;
    const regions = parseGeographyList(value.residencyRegions);
    if (regions && residencyRequirementFor(regions) !== value.residencyRequirement) {
      context.addIssue({
        code: "custom",
        path: ["residencyRegions"],
        message:
          value.residencyRequirement === "US_REQUIRED"
            ? "U.S. residence required conflicts with locations outside the United States"
            : "Non-U.S. residence conflicts with a United States-only location",
      });
    }
  });

// The explicitly stated details as preserved in the manual SourceRecord's
// sourceMetadata.details. Older records have none; every value is optional.
export const manualStatedDetailsSchema = z
  .object({
    workArrangement: z.enum(workArrangementValues).nullable().default(null),
    seniority: z.enum(seniorityValues).nullable().default(null),
    department: z.string().nullable().default(null),
    closingDate: z.string().nullable().default(null),
    timeZoneRequirements: z.string().nullable().default(null),
    compensationCurrency: z.enum(compensationCurrencyCodes).nullable().default(null),
    residencyRequirement: z.enum(residencyRequirementValues).nullable().default(null),
    residencyRegions: z.string().nullable().default(null),
    // Fields the user said the posting does not state (absent on older
    // records and when there are none).
    notStated: z.array(z.enum(manualExtractableFields)).default([]),
  })
  .default({
    workArrangement: null,
    seniority: null,
    department: null,
    closingDate: null,
    timeZoneRequirements: null,
    compensationCurrency: null,
    residencyRequirement: null,
    residencyRegions: null,
    notStated: [],
  });

export type ManualStatedDetails = z.infer<typeof manualStatedDetailsSchema>;

export const opportunityIdSchema = z.uuid();

export type ManualOpportunitySubmission = z.infer<
  typeof manualOpportunitySubmissionSchema
>;
