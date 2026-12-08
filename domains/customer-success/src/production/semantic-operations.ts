import type { SemanticExecutor } from "@ai-career/evaluation";
import type { ZodType } from "zod";
import type { CustomerSuccessSemanticOperations } from "../extraction/extractor";
import {
  alexFitEvidenceCatalog,
  createSemanticAlexFitTransportSchema,
  customerSuccessAlexFitPromptVersion,
  semanticAlexFitFromIndexedTransport,
} from "../schemas/alex-fit";
import {
  burnoutRiskAffirmativeFactCatalog,
  burnoutRiskSemanticInstructions,
  createSemanticBurnoutRiskTransportSchema,
  customerSuccessBurnoutRiskPromptVersion,
  semanticBurnoutRiskFromAffirmativeTransport,
} from "../schemas/burnout-risk";
import {
  semanticCompanyAlignmentFromTransport,
  semanticCompanyAlignmentTransportSchema,
} from "../schemas/company-alignment";
import {
  semanticGhostJobRiskFromTransport,
  semanticGhostJobRiskTransportSchema,
} from "../schemas/ghost-job-risk";
import {
  semanticReconstructionFromTransport,
  semanticReconstructionTransportSchema,
} from "../schemas/maps";
import {
  customerSuccessOpportunityPriorityPromptVersion,
  opportunityPriorityEvidenceCatalog,
  semanticOpportunityPriorityFromTransport,
  semanticOpportunityPriorityTransportSchema,
} from "../schemas/opportunity-priority";
import {
  createSemanticOrganizationalMaturityContainedTransportSchema,
  customerSuccessOrganizationalMaturityPromptVersion,
  organizationalMaturitySemanticInstructions,
  organizationalMaturityRelationshipCatalog,
  semanticOrganizationalMaturityFromTransport,
} from "../schemas/organizational-maturity";
import {
  createResumeMatchProviderInputProjection,
  createSemanticResumeMatchTransportSchema,
  customerSuccessResumeMatchPromptVersion,
  projectResumeMatchContextForProvider,
  semanticResumeMatchFromTransport,
  semanticResumeMatchJobEvidenceCatalog,
  semanticResumeMatchRequirementsForProvider,
} from "../schemas/resume-match";
import {
  semanticJobEvaluationFromTransport,
  semanticJobEvaluationTransportSchema,
} from "../schemas/results";
import {
  customerSuccessProfileLimitationsByEvidenceReference,
  profileLimitationEvidenceType,
} from "../profile/user-profile";
import { convertWithRejectedOutputDiagnostic } from "@ai-career/evaluation";

export const customerSuccessProductionPromptVersion = "cs-m9-prompts-v1";
export const customerSuccessJdReconstructionPromptVersion =
  "cs-jd-reconstruction-v7";
export const customerSuccessJdReconstructionInstructions =
  "Reconstruct actual Customer Success work into the Responsibility, Requirement, Ownership, and role-metadata maps. Do not treat isolated titles or buzzwords as proof. Missing responsibility information must remain UNKNOWN: omission, unrelated positive work, and general role framing do not establish ABSENT. Use ABSENT only when the source explicitly excludes the responsibility; cite source-grounded EXPLICIT/CONFIRMED evidence with evidenceType responsibilityAbsence and absenceBasis EXPLICIT_EXCLUSION. Record each candidate requirement statement (bullet or sentence) once, citing one evidence record that quotes it verbatim, and decompose it into qualifications: independently assessable qualifications are separate INDEPENDENT_QUALIFICATION entries, and a different strength or level is always a separate qualification. Use SINGLE_COMPOUND_CONCEPT only when the elements form one concept that cannot be assessed meaningfully on their own, and explain why. Use AMBIGUOUS only when the statement states no strength. Create semantic evidence only from the supplied job description. Every evidence item must use sourceIndex 0; the application restores canonical source and provenance metadata. Preserve semantic claims, source quotations, section-level source fields, evidence types, origin, and evidence level.";

export const customerSuccessSemanticOperationIds = [
  "customer-success.jd-reconstruction",
  "customer-success.job-evaluation",
  "customer-success.company-alignment",
  "customer-success.organizational-maturity",
  "customer-success.alex-fit",
  "customer-success.burnout-risk",
  "customer-success.resume-match",
  "customer-success.opportunity-priority",
  "customer-success.ghost-job-risk",
] as const;

export type CustomerSuccessSemanticOperationId =
  (typeof customerSuccessSemanticOperationIds)[number];

// The operations a normal evaluation sends to the provider: eight. Ghost Job
// Risk is deterministic Unknown in production (its semantic branch runs only
// for posting-history facts no current capture path records), and the Final
// Recommendation is deterministic. A normal evaluation's call allowance must
// cover these (December 1, 2026: the Budget page and its validation counted
// all nine operation IDs and required nine calls).
export const customerSuccessProviderCallingOperationIds = customerSuccessSemanticOperationIds.filter(
  (operationId) => operationId !== "customer-success.ghost-job-risk",
);

const systemRules = [
  "You are a bounded semantic-analysis component in the AI Career Platform.",
  "Use only supplied evidence. Preserve Unknown when evidence is insufficient.",
  "Distinguish explicit facts from cautious inferences and preserve contradictions.",
  "Every substantive conclusion must cite an available evidence reference.",
  "Do not calculate or choose the final Apply, Review, or Skip recommendation.",
].join(" ");

// A domain converter whose contract rejection of a transport-valid output
// carries the output's structural skeleton (rejected-output-diagnostic.ts).
function diagnosed<TArgs extends [unknown, ...unknown[]], TResult>(convert: (...args: TArgs) => TResult) {
  return (...args: TArgs) => convertWithRejectedOutputDiagnostic(args[0], () => convert(...args));
}

function operation<TContext, TOutput>(
  executor: SemanticExecutor,
  input: {
    operationId: string;
    promptVersion?: string;
    schema: ZodType<TOutput>;
    instructions: string;
    userConfiguration?: unknown;
    trustedContext: TContext;
    untrustedSourceContent?: string | null;
  },
) {
  return executor.execute({
    operationId: input.operationId,
    promptVersion: input.promptVersion ?? customerSuccessProductionPromptVersion,
    schema: input.schema,
    systemRules,
    domainInstructions: input.instructions,
    userConfiguration: input.userConfiguration ?? {},
    trustedContext: input.trustedContext,
    untrustedSourceContent: input.untrustedSourceContent,
  });
}

export function createProductionCustomerSuccessSemanticOperations(
  executor: SemanticExecutor,
): CustomerSuccessSemanticOperations {
  return {
    async reconstructJobDescription(input) {
      const {
        untrustedJobDescription,
        sourceType,
        sourceReference,
        ...trustedContext
      } = input;
      return diagnosed(semanticReconstructionFromTransport)(
        await operation(executor, {
          operationId: "customer-success.jd-reconstruction",
          promptVersion: customerSuccessJdReconstructionPromptVersion,
          schema: semanticReconstructionTransportSchema,
          instructions: customerSuccessJdReconstructionInstructions,
          trustedContext,
          untrustedSourceContent: untrustedJobDescription,
        }),
        {
          sourceIndex: 0,
          sourceType,
          sourceRecordId: input.sourceRecordId,
          provenanceId: input.provenanceId,
          sourceReference,
          collectedAt: null,
          sourceContent: untrustedJobDescription,
        },
      );
    },
    async evaluateJob(input) {
      const { availableEvidence, ...trustedContext } = input;
      return diagnosed(semanticJobEvaluationFromTransport)(
        await operation(executor, {
          operationId: "customer-success.job-evaluation",
          schema: semanticJobEvaluationTransportSchema,
          instructions:
            "Explain the practical work using the validated Responsibility and Ownership maps. Assess lifecycle, ownership, strategy, technical and commercial exposure, cross-functional work, business impact, and Strategic Bridge Value without rereading the raw JD.",
          trustedContext,
        }),
        availableEvidence,
      );
    },
    async evaluateCompanyAlignment(input) {
      const { preferences, ...trustedContext } = input;
      return diagnosed(semanticCompanyAlignmentFromTransport)(
        await operation(executor, {
          operationId: "customer-success.company-alignment",
          schema: semanticCompanyAlignmentTransportSchema,
          instructions:
            "Classify business model, customer type, product type, and customer segment from evidence. Evaluate contextual alignment with the supplied preferences without numerical scoring or unsupported company assumptions.",
          userConfiguration: preferences,
          trustedContext,
        }),
        input.availableEvidence,
      );
    },
    async evaluateOrganizationalMaturity(input) {
      const crossFunctionalRelationshipCatalog =
        organizationalMaturityRelationshipCatalog(
          input.ownershipMap,
          input.availableEvidence,
        );
      return diagnosed(semanticOrganizationalMaturityFromTransport)(
        await operation(executor, {
          operationId: "customer-success.organizational-maturity",
          promptVersion: customerSuccessOrganizationalMaturityPromptVersion,
          // v8: impact evidence is contained in its assessment's evidence.
          schema: createSemanticOrganizationalMaturityContainedTransportSchema(
            input.responsibilityMap,
            crossFunctionalRelationshipCatalog,
          ),
          instructions: organizationalMaturitySemanticInstructions,
          trustedContext: { ...input, crossFunctionalRelationshipCatalog },
        }),
        input.availableEvidence,
        input.responsibilityMap,
        crossFunctionalRelationshipCatalog,
      );
    },
    async evaluateAlexFit(input) {
      const { preferences, availableEvidence, ...trustedContext } = input;
      return diagnosed(semanticAlexFitFromIndexedTransport)(
        await operation(executor, {
          operationId: "customer-success.alex-fit",
          promptVersion: customerSuccessAlexFitPromptVersion,
          schema: createSemanticAlexFitTransportSchema(availableEvidence),
          instructions:
            "Assess categorical fit against the supplied versioned candidate profile and preferences. Distinguish direct, related, and transferable experience and do not invent candidate facts. Every evidenceIndexes field must use only the zero-based evidenceIndex values in availableEvidenceCatalog. Upstream Unknown codes, stage names, dimensions, requirement IDs, and labels are context, not evidence. Preserve missing information through Unknown/context explanations, not fabricated evidence or positive/negative facts.",
          userConfiguration: preferences,
          trustedContext: { ...trustedContext, availableEvidenceCatalog: alexFitEvidenceCatalog(availableEvidence) },
        }),
        availableEvidence,
      );
    },
    async evaluateBurnoutRisk(input) {
      const { preferences, availableEvidence, ...trustedContext } = input;
      return diagnosed(semanticBurnoutRiskFromAffirmativeTransport)(
        await operation(executor, {
          operationId: "customer-success.burnout-risk",
          promptVersion: customerSuccessBurnoutRiskPromptVersion,
          schema: createSemanticBurnoutRiskTransportSchema(availableEvidence),
          instructions: burnoutRiskSemanticInstructions,
          userConfiguration: preferences,
          trustedContext: {
            ...trustedContext,
            availableEvidence: availableEvidence.map((evidence, evidenceIndex) => ({ ...evidence, evidenceIndex })),
            affirmativeFactCatalog: burnoutRiskAffirmativeFactCatalog(availableEvidence),
          },
        }),
        availableEvidence,
      );
    },
    async evaluateResumeMatch(input) {
      const {
        preferences,
        requirementMap,
        availableEvidence: profileAndJobEvidence,
        userProfile,
        ...trustedContext
      } = input;
      // Limitation semantics come from the structured profile, keyed by the
      // evidence identity that carries each limitation statement.
      const limitations =
        customerSuccessProfileLimitationsByEvidenceReference(userProfile);
      const availableEvidence = profileAndJobEvidence.map((evidence) => {
        const limitation = limitations.get(evidence.referenceId);
        return limitation &&
          evidence.sourceType === "USER_PROFILE" &&
          evidence.evidenceType === profileLimitationEvidenceType
          ? {
              ...evidence,
              limitation: {
                category: limitation.category,
                disclaimedExperienceSpecificity:
                  limitation.disclaimedExperienceSpecificity,
              },
            }
          : evidence;
      });
      const providerInput = createResumeMatchProviderInputProjection(
        availableEvidence,
      );
      const jobEvidenceCatalog =
        semanticResumeMatchJobEvidenceCatalog(availableEvidence);
      return diagnosed(semanticResumeMatchFromTransport)(
        await operation(executor, {
          operationId: "customer-success.resume-match",
          promptVersion: customerSuccessResumeMatchPromptVersion,
          schema: createSemanticResumeMatchTransportSchema(
            providerInput.schemaEvidence,
            requirementMap,
          ),
          instructions:
            "Compare every supplied Requirement Map entry to the separately identified jdEvidenceCatalog and profileEvidenceCatalog. Use their provider-local evidenceReference values for evidence-reference fields. Within each requirement and source, list an evidenceReference at most once in evidenceAssignments and give it exactly one purpose: DECISION_IMPACT only when it changes the requirement's decision impact, otherwise ASSESSMENT_ONLY. Never duplicate or reassign one identity across purposes. Preserve requirement metadata and order. Actual Responsibility Seniority answers only what level of responsibility the job carries: use the zero-based evidenceIndex values in jdEvidenceCatalog and never candidate/profile evidence for its classification or signals. Distinguish direct, partial, transferable, and genuine gaps. An EXPERIENCE requirement's minimumExperienceSpecificity is the least specific Customer Success experience that satisfies it: a strong match must reach it, and less specific evidence may support only a partial or transferable match where the schema allows. Use REQUIREMENT_SPECIFIC when evidence directly demonstrates a requirement whose subject is not a Customer Success level. An INDUSTRY requirement is matched as REQUIREMENT_SPECIFIC: actual work in that industry establishes it whatever its relation to Customer Success; work outside the industry, certifications, coursework, tools, self-study, or readiness do not, and may be positioning context only. Declare the experienceEvidenceBasis truthfully. A Genuine Gap requires a PROFILE_LIMITATION record offered as gap evidence for that requirement; its category and disclaimed experience level must cover the requirement. A required gap is decisive only with JD and profile evidence proving it is a true must-have disqualifier; preferred, ideal, and nice-to-have gaps remain non-decisive unless the authoritative contract says otherwise. Missing evidence remains Unknown unless the supplied profile explicitly establishes the gap. An Unknown assessment has no supported or unsupported portion; partial support is a PARTIAL_MATCH.",
          userConfiguration: preferences,
          trustedContext: {
            ...(projectResumeMatchContextForProvider(
              trustedContext,
              providerInput.providerReferenceByCoreReference,
            ) as typeof trustedContext),
            profileEvidenceCatalog: providerInput.profileEvidenceCatalog,
            jdEvidenceCatalog: providerInput.jdEvidenceCatalog,
            requirementMap:
              semanticResumeMatchRequirementsForProvider(
                requirementMap,
                providerInput.providerReferenceByCoreReference,
              ),
          },
        }),
        requirementMap,
        availableEvidence,
        jobEvidenceCatalog,
        providerInput,
      );
    },
    async evaluateOpportunityPriority(input) {
      const { availableEvidence, ...validatedFactors } = input;
      return diagnosed(semanticOpportunityPriorityFromTransport)(
        await operation(executor, {
          operationId: "customer-success.opportunity-priority",
          promptVersion: customerSuccessOpportunityPriorityPromptVersion,
          schema: semanticOpportunityPriorityTransportSchema,
          instructions:
            "Assess application timing and strategic attention from the supplied validated factors. Every provider evidenceIndexes field must contain only zero-based evidenceIndex values from availableEvidenceCatalog. Upstream field names and stage/result names are context labels, not evidence indexes. Cite the underlying catalog evidence supporting an upstream conclusion. Do not consume or predict the final recommendation, and do not use a weighted formula.",
          trustedContext: {
            ...validatedFactors,
            availableEvidenceCatalog:
              opportunityPriorityEvidenceCatalog(availableEvidence),
          },
        }),
        {
          availableEvidence,
          postingTimingEvidenceReferences:
            input.postingTiming.evidenceReferences,
        },
      );
    },
    async evaluateGhostJobRisk(input) {
      return diagnosed(semanticGhostJobRiskFromTransport)(
        await operation(executor, {
          operationId: "customer-success.ghost-job-risk",
          schema: semanticGhostJobRiskTransportSchema,
          instructions:
            "Assess categorical Ghost Job Risk only from supplied objective posting-history facts. Do not invent history; insufficient evidence must remain UNKNOWN.",
          trustedContext: input,
        }),
        input,
      );
    },
  };
}
