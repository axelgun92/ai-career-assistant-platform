// WP2 (Alex's decision 3, December 19, 2026): abbreviated salary ranges with
// an upper- or lower-case K, on both ends or shared, and the written-out form,
// read the same through the compensation parser and through the shared
// job-text pay-statement reader the normalizers use. Synthetic controls
// (parser and reader behaviour), not evidence of any posting.
//
// The holding branch's finding N1 ("$45–60K plus revenue-share bonus" read as
// Unknown) does not reproduce as a K-suffix problem: every form below parses.
// The statement is discarded earlier, by the job-text business-metric
// exclusion matching "revenue" inside "revenue-share" (recorded as a WP6
// deviation on the original specimen, we-work-remotely.FEED#growth-minded).
import { manualOpportunitySubmissionSchema, manualRawOpportunity } from "@ai-career/core";
import { createManualOpportunityNormalizer, parseCompensation } from "@ai-career/normalization";
import { describe, expect, it } from "vitest";

const forms = ["$45K–$60K", "$45k–$60k", "$45–60K", "$45–60k", "$45,000–$60,000", "$45K-$60K", "$45k - $60k", "$45 - 60K"];

describe("abbreviated salary ranges", () => {
  it.each(forms)("the parser reads %s as 45,000–60,000 USD", (form) => {
    const parsed = parseCompensation(`Salary: ${form} per year`);
    expect({ minimum: parsed.minimum, maximum: parsed.maximum, currency: parsed.currency }).toEqual({ minimum: 45000, maximum: 60000, currency: "USD" });
  });

  it.each(forms)("the job-text pay-statement reader reads 'Compensation: %s' in a pasted posting", async (form) => {
    const raw = manualRawOpportunity(
      manualOpportunitySubmissionSchema.parse({ domain: "customer-success", rawText: `Customer Success Manager\n\nWhat you'll do\n\n- Own a book of customers.\n\nCompensation: ${form} per year\n` }),
      new Date("2026-12-19T00:00:00Z"),
    );
    const { opportunity } = await createManualOpportunityNormalizer().normalize(raw);
    expect({ salaryMin: opportunity.salaryMin, salaryMax: opportunity.salaryMax, currency: opportunity.currency }).toEqual({ salaryMin: 45000, salaryMax: 60000, currency: "USD" });
  });
});
