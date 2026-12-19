import {
  defineDomainEvaluator,
  type CoreEvaluationContext,
} from "@ai-career/evaluation";
import type { CustomerSuccessPreferences } from "./config/preferences";
import { createHardFiltersStage } from "./evaluation/hard-filters";
import { createJobEvaluationStage } from "./evaluation/job-evaluation";
import { createCompanyAlignmentStage } from "./evaluation/company-alignment";
import { createOrganizationalMaturityStage } from "./evaluation/organizational-maturity";
import { createAlexFitStage } from "./evaluation/alex-fit";
import { createBurnoutRiskStage } from "./evaluation/burnout-risk";
import { createResumeMatchStage } from "./evaluation/resume-match";
import { createOpportunityPriorityStage } from "./evaluation/opportunity-priority";
import { createGhostJobRiskStage } from "./evaluation/ghost-job-risk";
import type { CustomerSuccessSemanticOperations } from "./extraction/extractor";
import type { CustomerSuccessJdReconstruction } from "./schemas/maps";
import type { EvidenceRecordDraft } from "@ai-career/evidence";
import type { CustomerSuccessProfileContext } from "./profile/user-profile";
import {
  customerSuccessMilestoneEightResultSchema,
  hardFiltersDataSchema,
  jobEvaluationDataSchema,
} from "./schemas/results";
import { companyAlignmentDataSchema } from "./schemas/company-alignment";
import { organizationalMaturityDataSchema } from "./schemas/organizational-maturity";
import { alexFitDataSchema } from "./schemas/alex-fit";
import { burnoutRiskDataSchema } from "./schemas/burnout-risk";
import { resumeMatchDataSchema } from "./schemas/resume-match";
import { opportunityPriorityDataSchema } from "./schemas/opportunity-priority";
import { ghostJobRiskDataSchema } from "./schemas/ghost-job-risk";
import { createCustomerSuccessRecommendation } from "./recommendation/recommendation";

export interface CustomerSuccessDomainData {
  preferences: CustomerSuccessPreferences;
  semanticOperations: CustomerSuccessSemanticOperations;
  reconstruction: CustomerSuccessJdReconstruction | null;
  userProfile: CustomerSuccessProfileContext | null;
  evaluationDate: Date;
  derivedEvidence: EvidenceRecordDraft[];
}

export function createCustomerSuccessDomainData(input: {
  preferences: CustomerSuccessPreferences;
  semanticOperations: CustomerSuccessSemanticOperations;
  evaluationDate?: Date;
}): CustomerSuccessDomainData {
  return {
    preferences: input.preferences,
    semanticOperations: input.semanticOperations,
    reconstruction: null,
    userProfile: null,
    evaluationDate: new Date(input.evaluationDate ?? new Date()),
    derivedEvidence: [],
  };
}

export function createCustomerSuccessEvaluator() {
  return defineDomainEvaluator({
    domain: "customer-success",
    evaluationVersion: "cs-evaluation-v1.2-m9",
    domainVersion: "customer-success-v1.2",
    // cs-rules-v1.3 (November 30, 2026): the hard-filter location rule.
    // cs-rules-v1.4 (December 1, 2026): the evidence-grounded work arrangement.
    ruleVersion: "cs-rules-v1.4",
    promptVersion: "cs-m9-prompts-v1",
    stages: [
      createHardFiltersStage(),
      createJobEvaluationStage(),
      createCompanyAlignmentStage(),
      createOrganizationalMaturityStage(),
      createAlexFitStage(),
      createBurnoutRiskStage(),
      createResumeMatchStage(),
      createOpportunityPriorityStage(),
      createGhostJobRiskStage(),
    ],
    resultSchema: customerSuccessMilestoneEightResultSchema,
    async finalize(context: CoreEvaluationContext<CustomerSuccessDomainData>) {
      const hardFilters = context.previousStageResults.find(
        (stage) => stage.stageId === "hard-filters",
      );
      const jobEvaluation = context.previousStageResults.find(
        (stage) => stage.stageId === "job-evaluation",
      );
      const companyAlignment = context.previousStageResults.find(
        (stage) => stage.stageId === "company-alignment",
      );
      const organizationalMaturity = context.previousStageResults.find(
        (stage) => stage.stageId === "organizational-maturity",
      );
      const alexFit = context.previousStageResults.find(
        (stage) => stage.stageId === "alex-fit",
      );
      const burnoutRisk = context.previousStageResults.find(
        (stage) => stage.stageId === "burnout-risk",
      );
      const resumeMatch = context.previousStageResults.find(
        (stage) => stage.stageId === "resume-match",
      );
      const opportunityPriority = context.previousStageResults.find(
        (stage) => stage.stageId === "opportunity-priority",
      );
      const ghostJobRisk = context.previousStageResults.find(
        (stage) => stage.stageId === "ghost-job-risk",
      );
      const parsed = {
        hardFilters: hardFiltersDataSchema.parse(hardFilters?.result?.data),
        jobEvaluation: jobEvaluationDataSchema.parse(jobEvaluation?.result?.data),
        companyAlignment: companyAlignmentDataSchema.parse(
          companyAlignment?.result?.data,
        ),
        organizationalMaturity: organizationalMaturityDataSchema.parse(
          organizationalMaturity?.result?.data,
        ),
        alexFit: alexFitDataSchema.parse(alexFit?.result?.data),
        burnoutRisk: burnoutRiskDataSchema.parse(burnoutRisk?.result?.data),
        resumeMatch: resumeMatchDataSchema.parse(resumeMatch?.result?.data),
        opportunityPriority: opportunityPriorityDataSchema.parse(
          opportunityPriority?.result?.data,
        ),
        ghostJobRisk: ghostJobRiskDataSchema.parse(ghostJobRisk?.result?.data),
      };
      const availableEvidence = [
        ...(context.domainData.reconstruction?.evidence ?? []),
        ...(context.domainData.userProfile?.evidence ?? []),
        ...context.domainData.derivedEvidence,
      ];
      const synthesis = createCustomerSuccessRecommendation({
        ...parsed,
        availableEvidence,
      });
      return { ...parsed, ...synthesis };
    },
    toRecommendation(result) {
      return {
        decision: result.recommendation.recommendation,
        explanation: [
          result.recommendation.summary,
          ...result.recommendation.precedenceReasons,
        ].join(" "),
        strongestPositives: result.strengths,
        strongestConcerns: result.concerns,
        reviewConditions: result.recommendation.decisionRelevantUnknowns,
        unknowns: result.unknowns,
        contradictions: result.contradictions,
        evidenceReferences: result.recommendation.evidenceReferences,
      };
    },
  });
}
