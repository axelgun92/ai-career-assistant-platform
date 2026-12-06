import {
  reconstructCustomerSuccessJob,
  requirementMatchAssessmentSchema,
  responsibilityAreas,
  semanticReconstructionFromTransport,
} from "@ai-career/customer-success";
import { describe, expect, it } from "vitest";

// Benchmark finding B (November 30, 2026): the Instrumentl statement "2+
// years of customer-facing work experience, ideally in Customer Success,
// Onboarding, or Training in a SaaS environment" reconstructed, as GPT-6.1
// Terra did, as one REQUIRED broader qualification and three separate IDEAL
// alternatives. Characterizes what the deterministic evaluator guarantees
// for that representation; the provider's semantic score is verified in
// integrated acceptance.

const quote =
  "2+ years of customer-facing work experience, ideally in Customer Success, Onboarding, or Training in a SaaS environment";

function qualification(requirement: string, fields: { strength: string; statedYears: number | null; level: string }) {
  return {
    requirement,
    category: "EXPERIENCE",
    strengthAssessment: { strength: fields.strength },
    statedYears: fields.statedYears,
    statedYearsMaximum: null,
    statedYearsOpenEnded: fields.statedYears !== null,
    experienceSpecificity: null,
    minimumExperienceSpecificity: fields.level,
    requiresStartupExperience: false,
    assessmentUnit: "INDEPENDENT_QUALIFICATION",
    compoundExplanation: null,
  };
}

async function instrumentlReconstruction() {
  const qualifications = [
    qualification("2+ years of customer-facing work experience", { strength: "REQUIRED", statedYears: 2, level: "BROADER_CUSTOMER_FACING" }),
    qualification("Customer Success experience in a SaaS environment", { strength: "IDEAL", statedYears: null, level: "DIRECT_SAAS_CUSTOMER_SUCCESS" }),
    qualification("Onboarding experience in a SaaS environment", { strength: "IDEAL", statedYears: null, level: "DIRECT_SAAS_CUSTOMER_SUCCESS" }),
    qualification("Training experience in a SaaS environment", { strength: "IDEAL", statedYears: null, level: "DIRECT_SAAS_CUSTOMER_SUCCESS" }),
  ];
  const transport = {
    responsibilityMap: {
      areas: responsibilityAreas.map((area) => ({ area, prominence: "UNKNOWN", ownership: "UNKNOWN", evidenceReferences: [] })),
      other: [],
    },
    requirementStatements: [{
      evidenceReference: "statement-0",
      statementStrengths: ["REQUIRED", "IDEAL"],
      statementExperienceLevels: ["BROADER_CUSTOMER_FACING", "DIRECT_SAAS_CUSTOMER_SUCCESS"],
      qualifications,
    }],
    ownershipMap: { functions: [] },
    roleMetadata: { actualRoleClassification: "CORE_CS", evidenceReferences: ["role"] },
    evidence: [
      { sourceIndex: 0, referenceId: "role", claim: "Customer enablement role.", sourceField: null, sourceText: null, evidenceType: "role", origin: "INFERRED", evidenceLevel: "POSSIBLE" },
      { sourceIndex: 0, referenceId: "statement-0", claim: `The job states: ${quote}`, sourceField: "requirements", sourceText: quote, evidenceType: "requirement", origin: "EXPLICIT", evidenceLevel: "CONFIRMED" },
    ],
    contradictions: [],
  };
  const source = { sourceIndex: 0, sourceType: "MANUAL", sourceRecordId: null, provenanceId: null, sourceReference: "manual-submission", collectedAt: null, sourceContent: quote };
  const restored = semanticReconstructionFromTransport(transport, source);
  return reconstructCustomerSuccessJob({
    opportunity: { id: "instrumentl", jobDescription: quote, title: null, companyName: null, sourceType: "MANUAL", salaryText: null, salaryMin: null, salaryMax: null, currency: null, location: null },
    rawSources: [{ id: null, sourceType: "MANUAL", sourceUrl: null, rawDescription: quote }],
    provenance: [],
    domainData: { semanticOperations: { reconstructJobDescription: async () => restored } },
  } as never);
}

function assessment(requirement: Awaited<ReturnType<typeof instrumentlReconstruction>>["requirements"][number], index: number, overrides: Record<string, unknown> = {}) {
  return {
    requirementIndex: index,
    requirementText: requirement.requirement,
    category: requirement.category,
    strength: requirement.strength,
    statedYears: requirement.statedYears,
    statedYearsMaximum: requirement.statedYearsMaximum,
    statedYearsOpenEnded: requirement.statedYearsOpenEnded,
    requestedExperienceSpecificity: requirement.experienceSpecificity,
    isAmbiguous: requirement.ambiguity.isAmbiguous,
    ambiguityExplanation: requirement.ambiguity.explanation,
    classification: "GENUINE_GAP",
    matchedExperienceSpecificity: "UNSUPPORTED",
    importanceExplanation: "An ideal alternative.",
    decisionImpact: "NON_DECISIVE",
    decisionImpactExplanation: "Ideal experience is not mandatory.",
    decisionImpactEvidenceReferences: [],
    explanation: "Not supported by the profile.",
    supportedPortion: null,
    unsupportedPortion: null,
    jdEvidenceReferences: requirement.evidenceReferences,
    profileEvidenceReferences: ["profile-1"],
    ...overrides,
  };
}

describe("alternative ideal qualifications (finding B)", () => {
  it("keep one REQUIRED threshold and three IDEAL alternatives with no years threshold of their own", async () => {
    const reconstruction = await instrumentlReconstruction();
    const summary = reconstruction.requirements.map((requirement) => [requirement.requirement, requirement.strength, requirement.statedYears]);
    expect(summary).toEqual([
      ["2+ years of customer-facing work experience", "REQUIRED", 2],
      ["Customer Success experience in a SaaS environment", "IDEAL", null],
      ["Onboarding experience in a SaaS environment", "IDEAL", null],
      ["Training experience in a SaaS environment", "IDEAL", null],
    ]);
    // Only one requirement is mandatory, and it is the broader threshold.
    expect(reconstruction.requirements.filter((requirement) => requirement.strength === "REQUIRED")).toHaveLength(1);
  });

  it("can never make an ideal alternative a decisive disqualifier", async () => {
    const reconstruction = await instrumentlReconstruction();
    const ideal = reconstruction.requirements[1]!;
    expect(requirementMatchAssessmentSchema.safeParse(assessment(ideal, 1)).success).toBe(true);
    const decisive = requirementMatchAssessmentSchema.safeParse(
      assessment(ideal, 1, {
        decisionImpact: "DECISIVE_DISQUALIFIER",
        decisionImpactEvidenceReferences: [...ideal.evidenceReferences, "profile-1"],
      }),
    );
    expect(decisive.success).toBe(false);
    expect(JSON.stringify(decisive.error?.issues)).toContain("Only an evidenced required Genuine Gap may be a decisive disqualifier");
  });
});
