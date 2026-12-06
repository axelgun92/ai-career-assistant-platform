import { fieldsWithheldFromEvaluator } from "../../database/src/evaluation-repository";
import { describe, expect, it } from "vitest";

describe("evaluation input contract", () => {
  it("releases the six approved fields while retaining all 16 unrelated fields", () => {
    expect(fieldsWithheldFromEvaluator).toEqual([
      "remoteStatus",
      "seniority",
      "department",
      "employmentType",
      "closingDate",
      "timeZoneRequirements",
      "workAuthorizationRequirement",
      "workAuthorizationRegions",
      "visaSponsorship",
      "relocationSupport",
      "employerOfRecordRegions",
      "seniorityLabel",
      "workArrangements",
      "compensationTiers",
      "bonus",
      // Explicitly classified as withheld (November 30, 2026).
      "residencyExclusions",
    ]);
    expect(fieldsWithheldFromEvaluator).not.toEqual(
      expect.arrayContaining([
        "salaryMin",
        "salaryMax",
        "salaryText",
        "currency",
        "compensationBasis",
        "residencyRequirement",
        "residencyRegions",
      ]),
    );
  });
});
