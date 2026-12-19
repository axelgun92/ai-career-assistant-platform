# Final evaluator acceptance: PRD and TDD addendum

**Approved:** December 5, 2026

**Scope:** The accepted evaluator baseline on `integration/final-evaluator-product`, not final product integration acceptance.

**Incorporated (December 8, 2026):** this addendum is incorporated into Core AI Framework PRD v1.21, Core Platform TDD v1.24, Customer Success AI Assistant PRD v1.18 and Customer Success Assistant TDD v1.18, which are now authoritative. The text below is kept as approved on December 5, 2026; its section headings name the editions that were current then.

This addendum supplies the accepted implementation facts and status for the four listed specifications. Their current Word editions remain unchanged; older status and route statements in them are historical where this addendum specifies a newer accepted state. Product requirements, semantic definitions, and recommendation thresholds are otherwise unchanged.

## Core AI Framework PRD v1.18

The platform must support independent evaluations initiated individually or admitted together in an all-or-nothing bulk operation. Evaluate only after eligibility and budget checks. Keep auditable usage and reservations; when authorized cancellation occurs before work is claimed or sent, release unused budget without deleting history or enqueueing a replacement. Unknown cost or potentially billable work must remain conservatively held until it can be reconciled.

## Core Platform TDD v1.21

Pin the admitted source snapshot, policy and call budget. Enforce budget at admission and before each provider send. A fenced, durable attempt reserves worst-case exposure; ambiguous sends are not automatically retried, and audited resolution requires supporting evidence. Migration 32 adds durable send state, attempt resolution, and prompt-cache-write accounting. Budget and usage are reconciled from immutable history and reported usage at versioned rates. Preserve the 300-second lease and reject workers with insufficient lease coverage or a mismatched queued policy.

Stage writes remain atomic: batch evidence persistence while keeping rollback and stale-claim protection. Use compatible opportunity writer locks for non-key updates rather than blocking foreign-key evidence inserts. Keep sanitized, opt-in diagnostics distinct from raw private capture and provider artifacts. The permanent product safeguards remain separate from the private local acceptance ceiling and benchmark carry-forward.

## Customer Success AI Assistant PRD v1.16

Alex approved technical and semantic evaluator acceptance in three individual cases and the complete two-opportunity bulk path. The evaluator is frozen. Recommendations remain evidence-based and deterministic. A role's exposure to a SaaS product does not independently establish the employer's business model; uncertainties stay visible. No product scoring or thresholds were changed. Final integrated product testing remains separate.

## Customer Success Assistant TDD v1.16

Policy `customer-success-semantic-policy-v5-terra61-luna-gpt6` routes JD Reconstruction and Resume Match to GPT-6.1 Terra; Job Evaluation, Organizational Maturity, Alex Fit and Opportunity Priority to GPT-5.6 Luna; and Company Alignment and Burnout Risk to GPT-6 Luna. Resume Match uses a 240-second deadline and the worker lease is 300 seconds. Organizational Maturity v8 contains impact citations within assessments. Burnout Risk v3 bounds narrative, Unknown and contradiction references and preserves its affirmative scoring catalog. Keep original Job Evaluation and Company Alignment evidence-reference mechanisms; do not activate benchmark candidates. Ghost Job Risk remains deterministic Unknown without sufficient objective posting history.

Version-bound location and compensation facts, confirmed-base handling and the deterministic position work-arrangement reader protect Hard Filters. Preserve qualification strength, alternatives, scope and uncertainty, and do not overfit thresholds to acceptance cases. Monitor evidence coverage and role-level versus company-level inference during normal use.

See [Evaluator Status §22](EVALUATOR_STATUS.md#22-final-evaluator-baseline-and-acceptance-december-5-2026) for the full outcome and approved accounting, and the [Semantic Evaluation Playbook v1.4](AI_Career_Assistant_Semantic_Evaluation_Playbook_v1.4.md) for change control.
