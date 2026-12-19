import { createHash } from "node:crypto";
import {
  effectivePreEvaluatorTriageOutcome,
  isAssessedJdLanguage,
  isAssessedLanguageRequirements,
  languageFingerprintComponent,
  type PreEvaluatorTriageManualDecision,
  type PreEvaluatorTriageReason,
} from "@ai-career/core";
import {
  customerSuccessTriageRulesVersion,
  loadCustomerSuccessPreferencesFromProfile,
  triageCustomerSuccessOpportunity,
} from "@ai-career/customer-success";
import { readPositionEvidence } from "@ai-career/normalization";
import {
  PrismaPreEvaluatorTriageRepository,
  type PreEvaluatorTriageRecord,
} from "@ai-career/database";

export interface PreEvaluatorTriageView {
  id: string;
  opportunityId: string;
  outcome: "EVALUATE" | "NEEDS_REVIEW" | "REJECT";
  automaticOutcome: "EVALUATE" | "NEEDS_REVIEW" | "REJECT";
  reasons: PreEvaluatorTriageReason[];
  manualDecision: PreEvaluatorTriageManualDecision | null;
  manuallyDecidedAt: Date | null;
  userProfileId: string | null;
  userProfileVersion: number | null;
  assessedAt: Date;
}

// What prompted an assessment (kept in the triage history).
export type TriageTrigger = "INITIAL" | "CAPTURE_CHANGED" | "PROFILE_CHANGED" | "USER_CORRECTION" | "RULES_CHANGED" | "INPUT_CHANGED";

export interface EvaluationTriageGate {
  assess(input: {
    opportunityId: string;
    domain: string;
    profile: { id: string; version: number };
    trigger?: TriageTrigger;
  }): Promise<PreEvaluatorTriageView>;
  // Whether the stored assessment no longer matches the current inputs
  // (facts, confirmed facts, profile, eligibility or rules), with the most
  // likely cause; null when there is no stored assessment.
  staleness?(input: { opportunityId: string; domain: string; profile: { id: string; version: number } }): Promise<TriageTrigger | "CURRENT" | null>;
  get(opportunityId: string): Promise<PreEvaluatorTriageView | null>;
  decide(input: {
    opportunityId: string;
    decision: PreEvaluatorTriageManualDecision;
  }): Promise<PreEvaluatorTriageView | null>;
}

function viewOf(record: PreEvaluatorTriageRecord): PreEvaluatorTriageView {
  return {
    id: record.id,
    opportunityId: record.opportunityId,
    outcome: effectivePreEvaluatorTriageOutcome(record),
    automaticOutcome: record.outcome,
    reasons: record.reasons,
    manualDecision: record.manualDecision,
    manuallyDecidedAt: record.manuallyDecidedAt,
    userProfileId: record.userProfileId,
    userProfileVersion: record.userProfileVersion,
    assessedAt: record.assessedAt,
  };
}

function fingerprint(value: unknown) {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

export function createPreEvaluatorTriageService(dependencies: {
  repository: PrismaPreEvaluatorTriageRepository;
  now?: () => Date;
}) {
  const now = dependencies.now ?? (() => new Date());
  // The assessment and its input fingerprint, from the stored facts with
  // the user's confirmed facts applied.
  async function prepare(input: { opportunityId: string; domain: string; profile: { id: string; version: number } }) {
    const loaded = await dependencies.repository.loadAssessmentInput(input.opportunityId, input.profile.id);
    if (!loaded || loaded.domain !== input.domain || input.domain !== "customer-success") {
      throw new Error("Pre-evaluator triage input is unavailable");
    }
    const preferences = loadCustomerSuccessPreferencesFromProfile(loaded.profile.domainPreferences);
    // Amendment L (Language Eligibility Plan §3.6): the language facts (with
    // confirmed language facts applied) leave the opportunity object before
    // the existing triage and fingerprint, so those stay exactly as before.
    const { jdLanguage, languageRequirements, ...facts } = loaded.opportunity;
    // The explicit position evidence in the listing's own title and stored
    // description (people-management duties, a full-time schedule); a
    // full-time schedule the user confirmed counts as stated.
    const evidence = readPositionEvidence({ title: facts.title, description: loaded.text });
    const opportunity = {
      ...facts,
      evidence: facts.fullTimeScheduleConfirmed
        ? { ...evidence, fullTimeSchedule: { sourceText: "Full-time schedule confirmed by you" } }
        : evidence,
    };
    const confirmedLanguage = loaded.confirmed.filter((fact) => fact.fieldName === "jdLanguages" || fact.fieldName === "languageRequirements");
    // A job is language-assessable when its facts are assessed or the user
    // confirmed language facts. Only then does the language component join
    // the fingerprint: an unassessed job's fingerprint is byte-identical to
    // the one before Amendment L, whatever the language profile.
    const assessable = isAssessedJdLanguage(jdLanguage) || isAssessedLanguageRequirements(languageRequirements) || confirmedLanguage.length > 0;
    const language = { jdLanguage, languageRequirements, profile: loaded.languageProfile };
    const assessment = triageCustomerSuccessOpportunity({ opportunity, preferences, eligibility: loaded.eligibility, language: assessable ? language : null });
    const inputFingerprint = fingerprint({
      rules: customerSuccessTriageRulesVersion,
      opportunity,
      preferences: { salary: preferences.salary, location: preferences.location, workArrangement: preferences.workArrangement },
      eligibility: loaded.eligibility,
      profile: input.profile,
      // Language Eligibility Plan rev 2.1 §3.6 (LE-02 correction, December
      // 9, 2026): {rules, facts, confirmed, profile}, each a canonical
      // projection of what the language decision reads. A change to any of
      // them makes the assessment stale even when the outcome is unchanged;
      // evidence text, excerpts and character counts are not inputs, so an
      // incidental edit to the description does not.
      ...(assessable ? { language: languageFingerprintComponent({ ...language, confirmed: confirmedLanguage }) } : {}),
    });
    return { assessment, inputFingerprint };
  }

  const gate: EvaluationTriageGate = {
    async assess(input) {
      const prepared = await prepare(input);
      const previous = await dependencies.repository.get(input.opportunityId);
      return viewOf(
        await dependencies.repository.saveAssessment({
          opportunityId: input.opportunityId,
          domain: input.domain,
          userProfileId: input.profile.id,
          userProfileVersion: input.profile.version,
          assessment: prepared.assessment,
          inputFingerprint: prepared.inputFingerprint,
          assessedAt: now(),
          trigger: input.trigger ?? (previous ? "INPUT_CHANGED" : "INITIAL"),
        }),
      );
    },
    async staleness(input) {
      const stored = await dependencies.repository.get(input.opportunityId);
      if (!stored) return null;
      const prepared = await prepare(input);
      if (stored.inputFingerprint === prepared.inputFingerprint) return "CURRENT";
      return stored.userProfileId !== input.profile.id || stored.userProfileVersion !== input.profile.version ? "PROFILE_CHANGED" : "INPUT_CHANGED";
    },
    async get(opportunityId) {
      const record = await dependencies.repository.get(opportunityId);
      return record ? viewOf(record) : null;
    },
    async decide(input) {
      const record = await dependencies.repository.decide({
        ...input,
        decidedAt: now(),
      });
      return record ? viewOf(record) : null;
    },
  };
  return {
    gate,
    // The assessment the current rules would make, without saving anything
    // (November 30, 2026: the read-only title-rules dry run).
    async preview(input: { opportunityId: string; domain: string; profile: { id: string; version: number } }) {
      return (await prepare(input)).assessment;
    },
    async listNeedsReview() {
      return (await dependencies.repository.listNeedsReview()).map((record) => ({
        ...viewOf(record),
        opportunityTitle: record.opportunityTitle,
        opportunityStatus: record.opportunityStatus,
        companyName: record.companyName,
      }));
    },
  };
}

let service: ReturnType<typeof createPreEvaluatorTriageService> | undefined;

export function getPreEvaluatorTriageService() {
  service ??= createPreEvaluatorTriageService({
    repository: new PrismaPreEvaluatorTriageRepository(),
  });
  return service;
}
