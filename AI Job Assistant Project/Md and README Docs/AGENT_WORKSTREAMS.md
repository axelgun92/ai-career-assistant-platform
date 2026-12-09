# Agent Workstreams

## Current workstream handoff (December 5, 2026)

Evaluator accepted and frozen; final product integration testing is underway, including the separate source-specific normalization investigation; its final acceptance is pending. Preserve the accepted evaluator and the product boundary. Do not reopen scoring or routing for an isolated disagreement; compare any later material enhancement against [Evaluator Status](EVALUATOR_STATUS.md#22-final-evaluator-baseline-and-acceptance-december-5-2026). Final product integration testing is the current phase; each live or paid step still needs separate authorization. Historical ownership and branch descriptions below are not current release status.

**Project:** AI Career Platform / AI Job Assistant  
**Last updated:** November 2, 2026

## Purpose

This document defines current ownership boundaries for coding agents so parallel development does not create conflicting edits, architectural drift, or duplicated work.

It is a coordination document, not a product specification.

## Current Workstream State (November 2, 2026)

- Final evaluator/product integration is complete on `integration/final-evaluator-product`; `45d5fff` is the preserved pre-triage baseline.
- Codex completed the separate product-side pre-evaluator triage enhancement at `5ac3c9d`. The gate lives in the existing Milestone 9 admission/backlog path, after normalization/deduplication and before budget/admission. It did not modify evaluator prompts, routing, stage schemas, the six-released/fifteen-withheld boundary, or Apply / Review / Skip.
- The next assigned task is the Milestones 1–10 historical integrity audit. Its comparison point is `45d5fff`; the audit must not treat triage as historical Milestone 9 behavior.
- No extension implementation, paid/live evaluator acceptance, or later-add-on work is active. Those require their own handoff and authorization.
- The October 15 split below is retained as workstream history and remains useful for ownership boundaries, but its branch-status statements are superseded by this section.

## Current Workstream Split (October 15, 2026; status updated October 16, 2026)

Ownership as defined in `DEVELOPMENT_PLAN.md` (October 15, 2026):

### Codex

Primary ownership:

- evaluator internals;
- evaluator-sensitive contract changes;
- model routing and pricing policy;
- deep evaluator debugging/audits;
- paid/live diagnostics and final live acceptance when explicitly authorized.

*(Historical; superseded by the December 5, 2026 evaluator freeze — policy v5 integrated and accepted; see [Evaluator Status §22](EVALUATOR_STATUS.md#22-final-evaluator-baseline-and-acceptance-december-5-2026).)* The evaluator routing policy is locked. Codex's evaluator work lives on the evaluator branch (`codex/evaluator-live-diagnostic`). That includes the GPT-6 Luna routes for Company Alignment and Burnout Risk, the October 10–13 semantic-contract repairs (`cs-jd-reconstruction-v7`, `cs-resume-match-v4`, `cs-organizational-maturity-v7`) and the Milestone 4 salary-policy alignment (`267124f`). It is combined with the main-product branch only at the final integration checkpoint.

Outstanding evaluator work (October 16, 2026): final live acceptance of the integrated evaluator and measurement of the current-contract cost. Both belong to the final integration pass and need explicit paid-call authorization. No evaluator-branch commits after `267124f` (October 15) are recorded, and the repository does not record any newer Codex activity.

### Claude / Claude Code

Primary ownership:

- product/UI/workflow completion;
- application logic;
- profile/budget/dashboard/tracker behavior;
- retrieval architecture and most main-product implementation outside evaluator internals, including main-product features 11–18;
- isolated product integration tests.

Claude treats the evaluator as an existing boundary unless a genuine integration defect requires coordinated change. Current Claude work is on `claude/gallant-pasteur-y1ou3i`: the Task 1–9 completion pass.

- Task 8 — Application Tracker completion pass: complete (`534a4c7`, October 16, 2026).
- Task 9 — Operations hardening completion pass: complete (commit `feat: complete operational hardening`, October 16, 2026).
- The post-Task-9 versioned PRD/TDD/Semantic Evaluation Playbook update is complete (Core AI Framework PRD v1.5, Customer Success PRD v1.4, Core Platform TDD v1.6, Customer Success TDD v1.4, Semantic Evaluation Playbook v1.3).
- The features 1–10 gap audit is complete (October 17, 2026), and the Features 1–10 Gap Closure is committed (`d573acf`). Its shared-boundary changes (the capture transaction, deduplication, the duplicate-spend refusal, one more withheld evaluator field) are recorded in `HANDOFFS.md` for the Codex review at final integration.
- Feature 11A (automated retrieval from the verified official API and feed sources) is complete (`fad2341`). Its shared-boundary changes (retrieval ingestion on the capture repository, deduplication engine `core-dedup-v2`, new `SourceRecord` columns, the Customer Success discovery configuration) are recorded in `HANDOFFS.md`. The evaluator, its semantic logic, provider inputs, stage routing and `loadSubject()` are unchanged: retrieved opportunities reach evaluation only through the existing evaluation workflow.
- Feature 11B (the verified public/guest-endpoint and public-HTML sources: Workday, Workable and Wellfound; Welcome to the Jungle / Otta registered but unverified) is complete (`2a1d8c2`). It reuses the 11A adapter contract and ingestion path; its one shared-contract addition is a JSON POST method on the retrieval transport (recorded in `HANDOFFS.md`). The evaluator and `loadSubject()` are unchanged.
- Feature 12 (source health and conservative retrieval) is complete (`f10a02b`). Its shared-contract changes (the `SERVER_ERROR` adapter code, Retry-After on the transport response, stopping a host after any 5xx, two nullable columns) are recorded in `HANDOFFS.md`. Retrieval, ingestion, deduplication, the evaluator and `loadSubject()` are otherwise unchanged.
- Feature 13 (posting history and listing removal) is complete (`d1bf217`). Its shared-contract changes (optional listing coverage on `CollectResult`, adapter `listingCoverage`/`trackingScope`, the `RetrievedListing` ledger and tracking-scope generations) and the ready-but-withheld posting-history fact contract for Ghost Job Risk are recorded in `HANDOFFS.md`. `loadSubject()` and the evaluator are unchanged.
- Feature 14A (browser-assisted retrieval for public, logged-out LinkedIn job pages; We Work Remotely on its all-jobs RSS feed; Wellfound at 12 seconds between requests) is complete (`dd77d29`, accepted October 20, 2026; LinkedIn stays unverified and disabled). Its shared-contract additions (the browser session on `CollectContext`, `requiresBrowser`/`browser` on the adapter, `discovered`/`unavailable` on `CollectResult`, pending listings read from the existing `RetrievedListing` ledger, and the new `packages/browser-retrieval` driver used only by the retrieval worker and `sources:verify`) are recorded in `HANDOFFS.md`. No migration; the evaluator and `loadSubject()` are unchanged. Feature 14B, the browser-extension companion, is required main-product work; it is committed as `e6bacc6` (October 20, 2026; `apps/extension`, `/api/extension/*`, the `/extension` page, one additive `ExtensionPairing` migration) and its live acceptance passed on October 29, 2026 (`2ccdc7f`), completing Feature 14. Its local acceptance had led to the approved shared-Core job-text fallback correction (`packages/normalization/src/job-text-facts.ts`, used by both shared normalizers, plus the safer bare-"$" currency rule; no migration, no backfill, deduplication unchanged). That correction and the later 14B corrections are committed. Neither changed evaluator internals, model routing, semantic schemas or recommendation logic.
- Feature 15 (Source Intelligence) is complete (implemented, verified and accepted October 31, 2026). It is read-only (no migration): a pure Core module (`packages/core/src/source-intelligence.ts`), a read-model repository, a service, `/sources/insights` and `/sources/[id]/insights`. Shared additions: the known-site table moved to Core (`known-sites.ts`, used by extension capture), the exported `noLongerListedCondition`, `costBasis()` on the budget service, and the test-only database guard. It reads Customer Success recommendations only as stored and changes no evaluator internals, routing, schemas, recommendation logic or Ghost Job Risk (see `HANDOFFS.md`).
- Feature 16 (Job-Market Analytics) is complete (implemented, verified and accepted October 31, 2026). It is read-only (no migration): a pure Core module (`packages/core/src/market-analytics.ts`), a read-model repository (`database/src/market-analytics-repository.ts`), a service, `/market` (top-level Market navigation) and `GET /api/market`. It reads the evaluator's stored job-side outputs (role classification, customer segment, JD Reconstruction requirements and their prompt version) without changing any evaluator contract; the JD Reconstruction v3 → v7 compatibility boundary is recorded in `HANDOFFS.md`.
- Feature 17 (Personal Job-Search Analytics) is complete (implemented, verified and accepted October 31, 2026). It is read-only (no migration): a pure Core module (`packages/core/src/personal-analytics.ts`), a read-model repository (`database/src/personal-analytics-repository.ts`), a service, `/my-search` ("My search" navigation) and `GET /api/my-search`. It reads the evaluator's stored Resume Match band and structured GENUINE_GAP assessments, Alex Fit, role classification and company classifications plus the Resume Match prompt version, without changing any evaluator contract; the Resume Match v2 → v3/v4 Genuine Gap boundary is recorded in `HANDOFFS.md`.
- Feature 18 (Company Intelligence) is complete (implemented, verified and accepted October 31, 2026). It is read-only (no migration): a pure Core module (`packages/core/src/company-intelligence.ts`), a read-model repository (`database/src/company-intelligence-repository.ts`), a service, `/companies` and `/companies/[id]` ("Companies" navigation) and `GET /api/companies`, `GET /api/companies/[id]`. It reads only the evaluator's stored company-side Company Alignment classifications (customer segment, customer type, business model) and never Ghost Job Risk; it reuses the Feature 13 listing facts, Feature 15/16 helpers and Feature 17 outcomes. It completes main-product features 1–18.
- Main-product features 1–18 are complete. After that: the deliberate evaluator/product integration (not started). *(Earlier: "After that: main-product feature 18.", "After that: main-product features 17–18.", "After that: main-product features 16–18." and "After that: main-product features 14–18.")*
- Only after features 1–18: deliberate evaluator/product integration, full isolated verification, evaluator freeze and merge. Features 19–23 remain later add-ons.

### Shared rules (October 15, 2026)

- The builder gets the first opportunity to debug its own code; the other agent may provide a second opinion.
- Neither agent auto-merges `main`.
- Shared schemas, persistence contracts, evaluator orchestration, queue/worker behavior, and ingestion/evaluator boundaries require explicit coordination.
- Retrieval work may be split once ownership can be cleanly separated, but both agents must use one shared ingestion contract.
- Agents should not edit the same files at the same time.

## Earlier Workstream Split (October 5, 2026; superseded, kept as history)

### Codex

Primary responsibility:

- finish the Customer Success evaluator;
- evaluator optimization;
- evaluator-sensitive implementation changes;
- architecture/code audits tied to evaluator correctness;
- bugs affecting semantic execution;
- isolated/live verification;
- final mixed-model integration;
- evaluator regression protection.

Codex should preserve the existing evaluator contracts and should not redesign settled architecture without a demonstrated product requirement.

### Claude / Claude Code

Primary responsibility:

- remaining main-product work outside evaluator internals;
- application logic;
- remaining UI;
- workflow completion;
- integration around the evaluator;
- product-level usability work;
- non-evaluator implementation needed to reach a stable usable product.

Claude should treat the evaluator as an existing boundary unless a genuine integration defect requires coordinated change.

## Shared Rules

Both agents must:

- read the authoritative PRDs and TDDs before changing product behavior;
- read the Semantic Evaluation Playbook before changing semantic execution;
- preserve existing product semantics unless a new authoritative requirement says otherwise;
- avoid duplicating architecture in a second subsystem;
- keep Unknowns, evidence, contradictions, and persisted recommendations intact;
- avoid silently changing recommendation behavior;
- prefer targeted fixes over unnecessary redesigns;
- update current progress after meaningful completed work.

## Files and Areas with Extra Coordination Risk

The following areas should not be edited concurrently without an explicit handoff:

- evaluator orchestration;
- semantic provider/model routing;
- Customer Success stage contracts;
- shared schemas;
- persistence contracts used by both evaluator and UI;
- queue/worker behavior;
- recommendation logic;
- ingestion/evaluator boundary.

If both agents need the same area, one agent should finish and hand off before the other begins.

## Retrieval / Scraper Phase

**Current (October 15, 2026):** retrieval and intelligence are **main-product features 11–18**, not a later post-product phase:

- automated retrieval/scraping;
- source health and conservative retrieval;
- posting-history/ghost-job intelligence;
- the browser extension companion *(feature 14B, committed `e6bacc6`, with its shared-Core normalization correction implemented and verified October 23, 2026, its cross-source correction of October 26, 2026 (committed as checkpoint v7 `6536ef8`), its final cross-source batch of October 27, 2026 (committed) its live acceptance batch of October 29, 2026 (committed) and its live acceptance round 2 of October 29, 2026 (committed; live acceptance passed; Feature 14 complete); feature 14A, browser-assisted retrieval for public, logged-out LinkedIn pages and source corrections, is complete)*;
- source intelligence *(feature 15, complete October 31, 2026)*;
- job-market analytics *(feature 16, complete October 31, 2026)*;
- personal job-search analytics *(feature 17, complete October 31, 2026)*;
- company intelligence *(feature 18, complete October 31, 2026)*.

They are built after the Task 1–9 completion pass and must be complete before final evaluator/product integration and acceptance. Only features 19–23 are later add-ons. See `DEVELOPMENT_PLAN.md`.

*Earlier wording (October 5, 2026; superseded):* Retrieval begins after the evaluator and usable product are complete.

At that point, work may be split between agents.

Example split:

### Retrieval Agent

- source adapters;
- retrieval methods;
- source-specific collection;
- source fixtures;
- source failure handling.

### Integration Agent

- ingestion contract;
- normalization;
- deduplication;
- provenance;
- evaluator handoff;
- duplicate-evaluation prevention;
- integration testing;
- error handling.

The exact division can change, but both agents must use one shared ingestion contract.

## Ownership Changes

Whenever ownership changes:

1. update this file if the workstream split materially changes;
2. add a handoff entry to `HANDOFFS.md` (repository root) when work is actively transferred;
3. update `AI Job Assistant Project/Md and README Docs/CURRENT_PROGRESS.md` with the new current owner and next task.
