# Development Plan

## Current roadmap checkpoint (December 5, 2026)

Evaluator accepted and frozen; final product integration testing is underway, including the separate source-specific normalization investigation; its final acceptance is pending. The current phase is end-to-end testing of the integrated product, with separate approval for each live or paid step: capture and source handling, normalized opportunity and triage workflows, single/bulk admission, worker and budget operations, dashboard/recommendation/lifecycle views, and application and analytics flows. Keep features 19–23 deferred. Compare any later material evaluator change to [Evaluator Status](EVALUATOR_STATUS.md#22-final-evaluator-baseline-and-acceptance-december-5-2026); monitor calibration from ordinary use rather than tuning against individual acceptance postings.

**Project:** AI Career Platform / AI Job Assistant  
**Last updated:** December 8, 2026

## Unified normalization and language eligibility (December 8, 2026)

Approved roadmap: [Normalization Implementation Plan](NORMALIZATION_IMPLEMENTATION_PLAN.md) (December 8 consolidated revision) and [Language Eligibility Implementation Plan](LANGUAGE_ELIGIBILITY_IMPLEMENTATION_PLAN.md) (rev 2.1), implemented as one coordinated assignment. Progress is recorded in the [Implementation Ledger](IMPLEMENTATION_LEDGER.md).

- **Workstream A (language): ACCEPTED December 18, 2026** (A `fd7979b`, B `bb9f63a`; record §17 of `LANGUAGE_READER_RESTRUCTURING_P2_P8.md`). Integrated into `integration/final-evaluator-product` on December 18, 2026 (`c1a41d6`). *History (superseded by the acceptance):* WP-C1 and WP-L1 to WP-L4 are implemented. Codex's independent verification confirmed two blockers, LE-01 (bilingual comparison) and LE-02 (assessed-language fingerprint). Both were corrected on December 9 on `claude/language-eligibility-corrections-2026-12-09`. Codex's re-verification then found the comparison, English nesting and canonical ordering still incomplete; those were corrected the same day, at the shared mechanisms and grounded in real postings (see `HANDOFFS.md`). Not accepted: Codex re-verification and Alex's approval come before any push to `integration/final-evaluator-product`.
- **Status (December 19, 2026):** final evaluator accepted and frozen; language eligibility accepted and integrated (`c1a41d6`); WP0/WP1 accepted and integrated (December 19; reconciled on `claude/wp0-wp1-reconciliation-2026-12-19`); WP2 revised after Codex review (Phase 0 repair complete; fresh-corpus pilot awaits approval; `claude/wp2-coverage-completion-2026-12-19`); WP3–WP6 pending implementation; combined formal documentation revisions and final product integration testing pending.
- **Workstream B (remaining normalization), after that checkpoint:** WP0 reconcile → WP1 Adzuna removal → WP2 coverage PRODUCT_WIDE → WP3 shared corrections (S1–S3) → WP4 source mappings (S5 after V4, S6) → WP5 alternatives and downstream eligibility (S7, D2) → WP6 decision-gated items (D1, D3, D4, D6 profile/geography/salary, D11, WTTJ tags).
- **Then:** combined acceptance, documentation reconciliation, closeout with local sync, and handoff to final product integration testing (features 1–18).
- Deferred: D8 (attached-source complement), comprehensive multilingual requirement parsing, translation.
- Every implementation assignment follows the permanent standards in `AGENTS.md` → Implementation and Acceptance Standards (December 9, 2026): root cause, real evidence first, three-layer verification, traceability, proactive gap analysis. Product-wide coverage enforcement is due at the end of step 6 (normalization plan §D rule 4), not at the end of WP2.

## Goal

Complete the full intended main product while preserving a usable manual workflow throughout development. Automated retrieval is part of the main product, not a later optional add-on, and final product acceptance occurs only after main-product features 1–18 are complete.

The manual workflow does not depend on automated retrieval: a user can enter an opportunity manually, evaluate it, review the persisted recommendation and evidence, and use the product meaningfully. Retrieval work must not destabilize that foundation.

## Current Development State

- The Customer Success evaluator architecture, optimizations, and routing policy are established.
- Final routing is locked; Company Alignment and Burnout Risk use GPT-6 Luna, while the remaining accepted routes stay unchanged.
- Task 7 normalized salary/currency/residency facts are complete at `754f956dc0860149760936a61bdace0489404b9a`.
- Codex Milestone 4 has consumed that contract and aligned the Customer Success salary policy at `267124f`.
- *(Historical; integrated and accepted December 5, 2026.)* Codex has completed the evaluator side of the Feature 14B compensation-basis contract (October 25, 2026; uncommitted on `codex/evaluator-live-diagnostic`): Core preserves OTE numeric facts. Milestone 4 treats OTE-only compensation as Unknown for confirmed base-salary eligibility (`cs-hard-filters-v3`, `cs-salary-policy-v3-ecb-2026-10-14`).
- Task 8 — Application Tracker completion pass is complete at `534a4c718b21086d9419c0b0d18b0c907c15b3f9`.
- Task 9 — Operations hardening completion pass is complete (commit `feat: complete operational hardening`, October 16, 2026).
- The post-Task-9 versioned PRD/TDD/Semantic Evaluation Playbook update is complete (October 16, 2026).
- The features 1–10 gap audit is complete (October 17, 2026), and the Features 1–10 Gap Closure is committed (`d573acf`).
- Feature 11A (automated retrieval from the verified official API and feed sources) is committed (`fad2341`), and Feature 11B (the verified public/guest-endpoint and public-HTML sources) is committed (`2a1d8c2`). Feature 12 (source health and conservative retrieval) is committed (`f10a02b`). Feature 13 (posting history and listing removal) is committed (`d1bf217`), Feature 14 is complete (14A `dd77d29`; 14B `e6bacc6`, live acceptance passed October 29, 2026 at `2ccdc7f`), and Feature 15 (Source Intelligence) is complete (accepted October 31, 2026). Main-product features 16–18 follow. *(Earlier: "Feature 13 … is implemented and verified and awaiting review (not committed). Main-product features 14–18 follow.")*
- Main-product features 1–18 are complete. Final evaluator/product integration is complete at `45d5fff` (November 2, 2026).
- A new, explicitly post-baseline Milestone 9 admission/backlog enhancement adds deterministic pre-evaluator triage at `5ac3c9d`. It was not part of the historical Milestone 9 or `45d5fff` state.
- November 25, 2026: the Feature 14B final dashboard, deduplication and job-management corrections (triage-to-lifecycle routing for every automatic source and a one-time, reversible historical cleanup command; a dashboard triage summary; the centralized Possible Duplicates review with a non-merging "same job" decision; the duplicate-notice consistency fix; identifier-first duplicate candidate lookup; a stale-generated-client doctor check; migration 30) are implemented, verified offline, approved by Alex and committed (with his per-listing Keep/Dismiss correction). Then: Alex's dry run and apply of `pnpm triage:route-historical` on the acceptance database, and the final LinkedIn Mode B live batch.
- November 28, 2026: LinkedIn public evidence normalization correction (salary, work arrangement and employment type: shared explicit-evidence JD rules, general-plus-location salary tiers, LinkedIn acquisition parity, field-aware evidence refresh, read-only audit and a LinkedIn-only historical correction with dry run and separate apply) is implemented, verified offline, approved by Alex and committed. Earlier testing established LinkedIn public retrieval but did not enforce end-to-end parity for these fields. After approval: the acceptance dry run, then a separately approved apply, before the LinkedIn Mode B live batch.
- November 26, 2026: bulk paid evaluation from the dashboard's Evaluate section (user-initiated selection; all-or-nothing admission checked against every enabled limit, including the output-token worst case, counted once per provider call in the current monthly window; one transaction under the duplicate-spend and admission locks; the existing queue and single worker; no schema change) is implemented, verified offline, approved by Alex and committed. Next, as before: deploying to the acceptance checkout, Alex's historical routing and the final LinkedIn Mode B live batch, each separately approved.
- November 25, 2026 (later): the post-Feature-14B corrections (lifecycle-based working categories and skip-not-failure moves, opportunity-keyed bulk results, safe dashboard diagnostics and a stale-client fix, a formatting-tolerant doctor, the Customer Success seniority, work-arrangement, employment-type and compensation-tier triage rules, stale triage re-runs with history, the Add missing information workflow; migration 31) were approved and committed as `3097980`. Then, as before: Alex's historical routing on the acceptance database and the final LinkedIn Mode B live batch, each separately authorized.
- Next is the Milestones 1–10 historical integrity audit. Final live/provider acceptance remains separately authorized work.

**Branch state:** `integration/final-evaluator-product` contains the completed combined product/evaluator state. `45d5fff` is the authoritative pre-triage integration baseline; `5ac3c9d` adds the conservative product-side triage gate. Exactly six normalized fields remain released to the evaluator and fifteen remain withheld; triage reads product normalization before the evaluator boundary and does not expand evaluator input.

*(Earlier development order, superseded on October 15, 2026: Finish Evaluator + Finish Remaining Main Product → Integrate into a Stable Usable Product → Build Retrieval / Scraper → Expand Discovery, Analytics, and Domains. Retrieval and intelligence are now main-product features 11–18, completed before final acceptance.)*

## Accepted Development Order

```text
1. Finish evaluator implementation / corrections
        +
2. Finish core main-product completion pass (features 1–10)
        ↓
3. Build remaining main-product retrieval and intelligence (features 11–18)
        ↓
4. Final evaluator + product integration, acceptance, freeze, and deliberate merge — complete at `45d5fff`
        ↓
4a. Post-baseline pre-evaluator triage admission/backlog enhancement — complete at `5ac3c9d`
        ↓
4b. Milestones 1–10 historical integrity audit — next; evaluate pre-triage history against `45d5fff`
        ↓
5. Later add-ons (features 19–23)
```

The evaluator and main-product workstreams may progress in parallel as long as ownership boundaries remain explicit.

## Phase 1 — Evaluator Implementation and Corrections

The evaluator should remain stable while only demonstrated correctness/contract issues are addressed.

### Current state

- Resume Match Optimization #2 is the accepted Resume Match optimization baseline.
- JD Reconstruction State2 remains the accepted JD Reconstruction optimization baseline.
- The accepted cost figures (`EVALUATOR_STATUS.md` §13) belong to those baselines. The evaluator branch has since changed the JD Reconstruction and Resume Match contracts (`cs-jd-reconstruction-v7`, `cs-resume-match-v4`). The cost of the current contracts is unmeasured until an authorized run at final integration.
- Final routing policy is locked:
  - **Deterministic:** Hard Filters; Ghost Job Risk when objective posting-history evidence is unavailable; Final Recommendation.
  - **GPT-6.1 Terra (policy v5, November 30, 2026; accepted and frozen December 5, 2026):** JD Reconstruction; Resume Match. GPT-5.6 Terra served both until then.
  - **GPT-5.6 Luna:** Job Evaluation; Organizational Maturity; Alex Fit; Opportunity Priority.
  - **GPT-6 Luna:** Company Alignment; Burnout Risk.
- Milestone 4 now consumes the Task 7 salary/currency/residency contract and, on the evaluator worktree (October 25, 2026), the Feature 14B `compensationBasis`: an OTE-only range keeps its numbers but is Unknown for confirmed base-salary eligibility.
- Both the GPT-6 Luna routes and the Milestone 4 work are on `codex/evaluator-live-diagnostic` and reach the product only at final integration.

### Evaluator rules

- Preserve established architecture, schemas, evidence behavior, Unknown handling, contradictions, and recommendation semantics.
- Do not fix only the latest observed symptom; treat an affected evaluator path as one contract from provider response through transport, conversion, validation, persistence, and downstream consumption.
- Optimize for the quality/cost sweet spot offline before paid verification.
- Never reduce required semantic quality merely to lower cost.
- Compare every candidate against the last known-good implementation as **BETTER / SAME / WORSE** on required quality and structural cost.
- Accept a candidate when it provides the same or better required quality at the same or lower total cost.
- Do not accept higher cost unless the additional quality is genuinely required.
- Keep paid provider actions explicitly authorized.
- Preserve isolated live-test safeguards: fresh checkpoint, at-most-once operation, single-stage scope free from unrelated semantic calls, zero retry, zero fallback, no normal-database mutation.
- Do not rerun already-settled model benchmarks without a demonstrated reason.
- Final full live acceptance belongs to the later whole-product integration phase.

## Phase 2 — Complete Main-Product Features 1–10

The completion pass audits existing work against the authoritative PRDs/TDDs and adds only missing, incomplete, or newly established requirements. It is not a redesign pass.

### Core main-product scope

1. Full opportunity dashboard.
2. Search, sorting, and filtering.
3. Evaluation history.
4. Application tracker.
5. Saved/rejected/archived organization.
6. Manual job capture.
7. AI usage and cost dashboard.
8. Job source/provenance preservation.
9. Deduplication with provenance retention.
10. Persistent backlog plus budget-aware evaluation.

### Current sequence

- Tasks 1–9 have completed their current completion work (Task 8 at `534a4c7`; Task 9 on October 16, 2026).
- **Done:** the post-Task-9 versioned PRD/TDD/Semantic Evaluation Playbook update (Core AI Framework PRD v1.5, Customer Success PRD v1.4, Core Platform TDD v1.6, Customer Success TDD v1.4, Semantic Evaluation Playbook v1.3).
- **Done:** the read-only audit of features 1–10 (October 17, 2026). It found the feature 9 deduplication gap and smaller gaps in features 2, 3, 6, 7 and 8.
- **Done:** the Features 1–10 Gap Closure (`d573acf`, October 17, 2026). *(Earlier entry: "Now: the Features 1–10 Gap Closure, implemented and verified and awaiting review. It reuses the existing ingestion boundary; feature 11 extends the same capture transaction and deduplication engine to retrieved sources, adding cross-source matching, canonical-source selection, posting history and any merging of opportunities with history.")*

### Completion-pass rule

For each task:

- classify requirements as complete, partial, missing, inconsistent, or intentionally out of scope;
- preserve working implementation when it already satisfies the requirement;
- update the current implementation directly when a final requirement changed;
- do not bolt a parallel “amendment subsystem” onto obsolete behavior;
- use only isolated/offline testing unless a paid/live action is explicitly authorized;
- never use the normal application database for experiments or test validation;
- consume the evaluator as an existing product boundary rather than redesign it.

## Phase 3 — Build Main-Product Features 11–18

These features are part of the intended main product and must be complete before final product acceptance.

11. Automated job discovery/retrieval/scraping, in two acceptance units:
    - **11A (complete, `fad2341`, October 18, 2026):**
      - the collection framework, and the verified Type #1 adapters (Greenhouse, Lever, Ashby, SmartRecruiters, Remote OK, We Work Remotely, Himalayas, Working Nomads; Adzuna, registered then but never verified or enabled, was removed on December 8, 2026, WP1);
      - source and run storage, the retrieval worker, `/sources`, and title-only role-family discovery;
      - cross-source deduplication (`core-dedup-v2`), canonical-link precedence, and re-observation with linked changed observations;
      - no automatic evaluation.
    - **11B (complete, `2a1d8c2`, October 18, 2026):**
      - Workday (employer career sites; stateless JSON POST list with offset paging, capped detail requests, tenant-scoped listing IDs), Workable (the Jobs by Workable search; token paging, complete inline text) and Wellfound (embedded state of the public Customer Success role page; up to 11 pages, 2 s apart);
      - a JSON POST transport method and source-specific request intervals and page caps, with the existing limits and status handling;
      - Welcome to the Jungle / Otta registered but unverified (no anonymous listing interface on its current logged-out site); it may be reconsidered with browser-assisted retrieval (feature 14). *(Feature 14, October 19, 2026: reclassified as public logged-out webpage retrieval and kept as an unverified candidate: its tested public pages expose no usable job records. The search page has no listings; the company jobs page loads logged out from a local browser but, rendered, shows no job records; the Claude cloud browser's HTTP 403 was environment-specific.)*
      - *(Feature 14 changes, October 19, 2026: We Work Remotely moved from one category feed to the official all-jobs RSS feed with the local title filter, and Wellfound's interval rose from 2 to 12 seconds.)*
12. Source health monitoring and conservative retrieval: pacing, backoff, failure isolation and freshness checks. **Complete (`f10a02b`, October 18, 2026):**
    - 5xx classified as `SERVER_ERROR`; any server error, like a 429 or 401/403, stops further requests to that host for the run; a valid Retry-After (429 or 503) is honoured in full; no retries within a run, no automatic disabling;
    - one backoff gate per source (`RetrievalSource.nextEligibleAt`) written with each run's outcome: escalating backoff capped at 7 days, at least a day after an access or contract failure; neutral outcomes on our side never count;
    - Run now never passes a rate limit or a wait the source asked for; other backoff only with an explicit "Run now anyway"; a settings change clears only our own backoff;
    - health, last successful retrieval, next run, staleness (2× the schedule) and empty-result notes on `/sources`; read-only `pnpm app:doctor` warnings.
    - *(Scope change, October 18, 2026: listing expiry/removal detection moved from feature 12 to feature 13.)*
13. Ghost-job/posting-history intelligence, including listing expiry/removal detection and reappearance (moved from feature 12 on October 18, 2026). **Complete (`d1bf217`, October 19, 2026):** *(earlier status: "Implemented and verified October 19, 2026; awaiting review")*
    - listing coverage recorded before the title filter; removal confirmed only by Greenhouse, Lever and Ashby, and by Workday and SmartRecruiters when their stated total is read in full and the unique IDs equal it exactly;
    - a listing ledger (`RetrievedListing`) per opaque tracking-scope generation: a retrieval-scope settings change starts a fresh generation (A → B → A never inherits history); pre-feature-13 listings backfilled as HISTORICAL, never as currently listed;
    - MISSING after one qualifying complete miss, REMOVED after two at least 24 hours apart; only REMOVED → LISTED is a reappearance; bounded or incomplete runs never infer absence; source expiry dates are display-only;
    - deterministic posting-history facts in the evaluator's input shape, contract-tested but **withheld** from `loadSubject()` and the evaluator (no routing, cost or recommendation change); a "Posting history" section on the opportunity page, a current-scope "No longer listed" dashboard badge, and an evaluation warning (not a block); no automatic lifecycle change.
14. Browser extension companion and browser-assisted retrieval, in two acceptance units. **Complete** (14B accepted October 29, 2026). *(Earlier: "Feature 14 is not complete until 14B is accepted".)*:
    - **14A — browser-assisted retrieval and source corrections. Complete (`dd77d29`, accepted October 20, 2026):** *(earlier status: "Implemented and verified October 19, 2026; awaiting review")*
      - a reusable browser-assisted runner (`packages/discovery` browser session, `packages/browser-retrieval` Playwright/Chromium driver): a fresh logged-out context per run with no cookies, profile or stored state; navigation only (no clicks, typing or account actions); one page at a time, at least 5 seconds apart; per-run page caps, timeouts and a page-size limit; images, fonts and media not downloaded; any 403, 429, 999, sign-in wall, authwall, checkpoint, CAPTCHA, challenge or account cookie stops the run with no further request and hands it to Feature 12 backoff;
      - LinkedIn (public, logged-out job search and job pages): separate discovery and detail budgets (default 4 search pages / 100 results, hard caps 8 / 200; default 20 job pages per run, hard cap 25); title matches whose details are not stored are kept as pending ledger rows (no migration) and read first in later runs, oldest first; bounded, never removal-capable; unverified and not enableable until a live logged-out verification of the adapter succeeds from a local runtime (the Claude cloud check met HTTP 429 and LinkedIn's anti-bot interstitial; a local logged-out browser check loaded normal public results; the committed adapter's local check on October 20, 2026 discovered 60 public jobs, then a job page answered HTTP 429 and the run stopped, so LinkedIn stays unverified and disabled);
      - We Work Remotely on the official all-jobs RSS feed with the local title filter; Wellfound at 12 seconds between requests; Welcome to the Jungle / Otta reclassified as public webpage retrieval but unverified (its tested public pages expose no usable job records); the other sources audited and unchanged;
    - **14B — browser extension companion using the same backend, account, data, evaluator, lifecycle, provenance, budget, and dashboard as the main app. Committed `e6bacc6` (October 20, 2026); live acceptance passed October 29, 2026 (round 2).** It never becomes a second evaluator, and its infrastructure belongs to the shared Core Platform. *(Earlier status: "Implemented and verified October 20, 2026; awaiting review and local acceptance; not committed.")*
      - **Correction from local acceptance (implemented and verified October 23, 2026; committed; accepted with Feature 14B on October 29, 2026; earlier: awaiting review; not committed):** the shared Core job-text fallback.
        - Both shared normalizers, and so every ingestion path, now read already-supported facts the source left missing from explicit statements in the job text: company, location, work arrangement, employment type, salary text and amounts, posting and closing dates, time-zone requirement, and labelled seniority and department.
        - The browser extension also supplies bounded job-page context beside a structured description (labelled metadata only; never on LinkedIn).
        - User-stated and structured values keep precedence, and the fallback never overwrites.
        - A bare "$" is USD only with clear U.S. evidence.
        - Deduplication is unchanged.
        - Specified in Core Platform TDD v1.15 and Core AI Framework PRD v1.14.
        - **Current-version projection (same review, implemented and verified October 23, 2026; committed; accepted with Feature 14B on October 29, 2026; earlier: awaiting review; not committed):**
          - A CHANGED observation of the originating listing re-projects the opportunity's current facts; every version and its provenance are kept (`FieldProvenance.supersededAt`).
          - Evaluations are bound to the source version they evaluate (`Evaluation.sourceRecordId`), with an opportunity-page hint when the listing has changed since.
          - There is no automatic reevaluation.
          - An additive migration, applied only to the isolated test database.
        - **Shared-normalization convergence (implemented and verified October 25, 2026; committed; accepted with Feature 14B on October 29, 2026; earlier: awaiting review; not committed):** stated compensation keeps its numbers and basis in its original currency; work authorization is a normalized fact with a separate user-relevance layer (`UserEligibility`); explicit team statements populate the department; the application URL is captured with its basis on every path; structured closing dates are collected. An additive migration, applied only to the isolated test database.
        - **Cross-source correction (implemented and verified October 26, 2026; committed; accepted with Feature 14B on October 29, 2026; earlier: awaiting review; not committed):** the batch correction from the live acceptance of every supported source.
          - **Shared fixes:** remote-hiring geography as location and eligibility (no optional office as location); one-range compensation agreement and regional tiers with no single range; time-zone preferences; source-stated posting age; stated seniority labels (`seniorityLabel`); labelled requisition IDs; fuller labelled locations; office cadence and office-or-remote arrangements; residency lists and the continental U.S.
          - **Extension collection fixes:** microdata, structured data without a description, the job's own container (never another job's `<article>`), other-jobs lists excluded, page context one item per line, application page above `directApply`, and the LinkedIn criteria list and posted age.
          - **Product decisions:** Department removed from the product; Salary shown instead of a separate Compensation row.
        - *(The corrections above were committed as checkpoint v7, `6536ef8`, October 26, 2026, with the read-only retest helper `362fe01`.)*
        - **Final cross-source batch (implemented, verified and committed October 27, 2026):** the defects Alex's final human cross-source retest found on ten sources, fixed as shared contracts along the whole capture path: page metadata read with or without a colon and without layout separators, arrangement-only locations, more precise labelled locations, bounded explicit statements (fully remote, Virtual First, a labelled work persona, employment classification lines, zone abbreviations and overlap requirements, end dates), rounded and exact ranges agreeing, variable pay kept apart from the salary (`bonus`), annualized hourly pay, a recognized currency symbol read directly as its currency with a stated code or name taking precedence (corrected the same day; the batch first counted U.S. work authorization as U.S. context for a bare "$"), labelled regional pay tiers as a normalized fact shown as the Salary (`compensationTiers`, additive migration), the posting's own heading over a careers-site title, microdata pay, apply-link fixes, the page's full description over a shortened structured copy, no default "Anywhere" over a stated location, the requisition ID shown, and the popup's note when an evaluation is of an earlier listing version.
        - **Live acceptance batch (implemented, verified and committed October 29, 2026):** the defects of Alex's latest full live round, fixed end to end: the job's own metadata sidebar in page context; apply links in the job's side panel, a sticky header repeating the job, or a button carrying its address, never other jobs' rows; LinkedIn's top-card posted age and Apply link beside its JSON-LD; zones stated in one statement or as label and amount lines as `compensationTiers`; a salary with a trailing bonus clause; dash-separated labels, labelled WFH or office options kept with the source's single value; dashed header employment items; refined labelled locations for "Remote, <place>" and remote hiring places; "<title> | <Company> | <platform>" page titles; no closing date from Welcome to the Jungle's rolling `validThrough`. No evaluator change, no migration.
        - **Live acceptance, round 2 (verified in the real environment and committed October 29, 2026):** the cases the live round of `76ce118` still failed, traced on real evidence (Alex's stored extension captures from the acceptance database, and the live pages rendered and read in Chromium) and verified by Alex through the installed Chrome extension: icons before labels; the more specific of two compatible places; hidden apply controls and other jobs' expanded copies never counted; the job container widened past a header to the posting body; "Remote <title> at <Company>" page titles; the page's line-structured description over a run-on JSON-LD copy; labelled zone tiers in the real Workday text. All eight blocker cases pass.
        - **14B live acceptance passed (October 29, 2026).** Known non-blocking edge cases: Lever Bluesight's employment type, Jobs for Humanity's monthly pay, Remote OK Renaissance's short description (the page shows only that), NLBM's "Region: Anywhere" not shown as a location. *(Earlier: "14B closes after the live acceptance batch's targeted live verification passes, then acceptance". Earlier, October 27, 2026: "after the final batch's small targeted live verification passes". Before that: "after Alex's review and a complete cross-source live retest of every supported source domain (generic employer pages excluded), then acceptance", done October 26–27, 2026; before that: "after Alex's review, a minimal human retest and acceptance".)*
    - *(Correction, October 20, 2026: An October 19, 2026 implementation instruction incorrectly treated Feature 14B, the required browser-extension companion, as deferred, an optional future idea and not required. No approved roadmap or authoritative product-scope revision removed Feature 14B from the main product. This correction (October 20, 2026) resolves that inconsistency while preserving Feature 14A's accepted implementation. From October 19 this item called the extension "deferred as an optional future idea"; that statement is superseded.)*
    - **Known contract gaps recorded during the 14B correction (not built; decide before final product integration):**
      - ~~**Work authorization and visa eligibility.** There is no normalized field, and such language is never read as residency.~~ Implemented October 25, 2026 as a separate normalized fact, interpreted for the user by a separate relevance layer.
      - ~~**Generic employer apply-link extraction from captured pages.** Application URLs carry identity, so it needs its own approval.~~ Approved and implemented October 25, 2026 (explicit apply links and on-page application forms, with basis provenance).
      - ~~**Bare-"$" currency with a city-only location.** It stays Unknown: cities are not in the geography vocabulary.~~ Superseded October 27, 2026 by Alex's currency rule: a recognized currency symbol is read as its currency ("$" US dollars) and a stated code or name takes precedence; recorded in Core Platform TDD v1.16 and Core AI Framework PRD v1.15.
15. Source intelligence: source quality, duplicate rates, reliability, cost per useful job, and outcomes by source. **Complete (implemented, verified and accepted October 31, 2026).** Built to the approved contract (Customer Success PRD v1.13 §19, Core Platform TDD v1.16 §51):
    - read-only over the persisted history (no migration, no new data, no evaluation, retrieval or provider call); `/sources/insights` (part of Sources), `/sources/[id]/insights` and a last-30-days line on each `/sources` card; `GET /api/sources/insights` and `/api/sources/[id]/insights`;
    - one row per configured source (adapter grouping secondary) and a separate user-collected section (extension per site, manual entry), never ranked against automated sources;
    - first-discovery credit (earliest record) for new jobs, evaluation cost and outcomes; every other source is presence, never summed; already known on arrival, repost on the same source, possible duplicates and the platform duplicate rate kept apart; ledger presence counts a configured source that wrote no record;
    - useful = Apply or Review over completed evaluations only; budget and usage-limit waits, in-progress, failed, dismissed, no-longer-listed and not-yet-evaluated jobs are neutral states; applications/interviews/offers counted once with a 30-day maturity rule; cost per useful job from completed-evaluation spend, failed and unknown cost apart;
    - geography (US, Canada, UK, Europe excl. UK, Latin America, APAC, Global, Other, Unknown; multi-valued), ATS mix and direct ATS coverage via the shared known-site table, Feature 12 reliability; sample labels (under 5 insufficient, 5–19 small), no verdicts, no auto-disable;
    - automated database tests now refuse any database that is not an isolated `_test` database.
16. Job-market analytics: salary, role, location, skills/requirements, seniority, and recommendation trends. **Complete (implemented, verified and accepted October 31, 2026).** Built to the approved contract (Customer Success PRD v1.14 §19, Core Platform TDD v1.17 §51):
    - read-only over persisted opportunities, source records, evaluations, recommendations, deferrals and duplicate references (no migration, no stored aggregate, no evaluation, retrieval or provider call); `/market` (top-level Market navigation) and `GET /api/market`;
    - one canonical opportunity per job by first-seen date (7/30/90 days, all time, custom; weekly trends); Automated only by default (the originating source record was automated), All collected with the selection-bias note; probable pairs both counted; optional "Exclude no longer listed";
    - salary only within one currency and basis (BASE / OTE / Unknown), medians with n and sample label, 10k midpoint bands, tiers apart, amounts without a stated currency in coverage only; title groups from the discovery terms with the evaluator role classification separate; job location, hiring eligibility and arrangement apart; persisted seniority;
    - evaluated-only requirements (job-side JD Reconstruction; versions combined only within a declared compatible group — `cs-jd-reconstruction-v3` today), customer segment and Apply / Review / Skip mix (overall and per first-seen week, with n and coverage) and the evaluation disclosure.
17. Personal job-search analytics: best-fit roles, recurring gaps, application-to-interview outcomes, strongest sources, and wasted effort. **Complete (implemented, verified and accepted October 31, 2026).** Built to the approved contract (Customer Success PRD v1.15 §19, Core Platform TDD v1.18 §51):
    - read-only (no migration, no stored aggregate, no evaluation, retrieval or provider call); `/my-search` ("My search" navigation) and `GET /api/my-search`;
    - "best-fit roles" = roles by evaluator fit beside roles by outcomes (no composite score); "recurring gaps" = structured Genuine Gaps by category and exact wording, per profile and compatible Resume Match version; "application-to-interview outcomes" with the Feature 15 rules and in-process applications excluded from offer rates; "strongest sources" = personal outcomes by first-discovering source; "wasted effort" = "Where applications are not progressing" (≥ 5 mature applications, no interview), never called wasted;
    - recommendation at application from timing evidence ("same-day order unknown" kept apart); no accuracy measure.
18. Company intelligence: repost/frequency patterns, hiring speed, remote friendliness, response patterns, and recurring roles. **Complete (implemented, verified and accepted October 31, 2026).** Built to the approved contract (Customer Success PRD v1.16 §19, Core Platform TDD v1.19 §51):
    - read-only (no migration, no stored aggregate, no evaluation, retrieval or provider call); `/companies`, `/companies/[id]` ("Companies" navigation) and `GET /api/companies`, `GET /api/companies/[id]`;
    - "repost/frequency patterns" = observed postings by month first seen (never "hires") plus Feature 13 reposts and relisting under a new listing ID with the same requisition; "recurring roles" = ≥ 2 roles in one title group, kept apart from reposts; "remote friendliness" = the observed arrangement mix and hiring regions, no label; "response patterns" = your applications there with the Feature 17 outcomes; "hiring speed" = observed listing duration and your application-process timing, never time to hire;
    - companies grouped by exact normalized name, different legal entities kept apart; no company score, ranking or label.

### Retrieval principles

- No second evaluator.
- Retrieval feeds the existing `RawOpportunity → Normalization → Deduplication → Domain Evaluation` boundary.
- Preserve one clear ingestion contract between retrieval and the existing Core Platform.
- Keep source retrieval separate from normalization and evaluation logic.
- Preserve every source and source provenance.
- Prefer the strongest verified collection interface for each source.
- Verify retrieval methods by evidence, not assumptions.
- Once a source is sufficiently classified under the established source/retrieval categories, stop unnecessary reverse-engineering unless additional detail is actually required.
- Use browser-assisted collection only where browser/session access is genuinely required. It is public and logged-out only (feature 14): no login or account actions, no proxy rotation, stealth or fingerprint changes, no CAPTCHA solving or access-control bypass, and no query splitting to get around result caps.
- The extension (Feature 14B) is a companion client, not a separate product or dashboard.
- Extension Mode B is ingestion and discovery, bounded by the user's own action: at most 25 already-loaded cards, with no autoscroll, paging, crawling, clicking or navigation. Continuous capture (November 15, 2026) is the one explicit exception: started by the user for one search, it loads more results only through the site's own "See more jobs" control or the same search's next page number, in batches of at most 25, and stops at once on any restriction. Automatic detail acquisition uses only a mechanism verified for that site by a bounded experiment; a failed experiment stops further investigation unless Alex authorizes more.
- Do not mutate an evaluated opportunity's canonical JD/raw description in place; append observations/source records and preserve history.
- Keep deduplication upstream of paid evaluation to avoid duplicate spend.
- Source health must be conservative and respectful of each source.
- Verify each source's real response contract with one approved low-volume request and a small sanitized fixture before its adapter can be enabled; do not retry or probe alternatives without approval (applied throughout 11A).
- Retrieved jobs arrive unevaluated; no retrieval path bypasses the budget gate, limits, hard filters or duplicate-spend protection.

## Phase 4 — Final Integration, Acceptance, and Freeze

This phase begins only after main-product features 1–18 and the evaluator implementation are complete.

Current sequence (updated November 4, 2026):
1. Done: CX-1 to CX-4 integration (`45d5fff`).
2. Done: the pre-evaluator triage enhancement (`5ac3c9d`, documented in `e84c1cc`).
3. Done: the Milestones 1–10 integrity audit (no blocker).
4. **Now: extension Mode B, bounded results-page ingestion.** It is committed (`6768598`, `3ce9100`, `c946e1b`). LinkedIn enablement (November 4) is verified offline. *(Earlier, November 3: "implemented after `e84c1cc` and verified offline; it awaits Alex's review and commit approval.")*
   - **Mode A**, the single-job "Read this page", is unchanged and optional.
   - **Mode B** reads up to 25 already-loaded cards per action and stages them (`PageCaptureItem`). It acquires each job's details automatically where the site's mechanism is verified, ingests them through the unchanged capture path, and hands each new opportunity to the existing triage-gated evaluation request.
   - Awaiting details is a per-job fallback only.
5. Next, per site. Mode B is complete for a site only when an approved automatic mechanism moves its batch jobs into real opportunities without Alex opening each one.
   - **LinkedIn:** F0 and P1 done (PASS); enabled. Next is its targeted end-to-end acceptance (separately authorized).
   - **Welcome to the Jungle / Otta:** F0 done; P1 BLOCKED (HTTP 403); P3 unsupported. P2 — sequential background tabs triggered by the single Save action for up to 25 loaded jobs — is implemented and verified offline (November 4, 2026), awaiting review and commit approval. Next: live acceptance in Alex's Chrome, with separate authorization, on the acceptance database with `PAGE_CAPTURE_ACCEPTANCE_SITES=welcome-to-the-jungle`; then set `cardVerified`/`detailVerified` on the evidence. No separate proof-of-concept phase.
     - *(Earlier, November 4: "Its implementation needs separate approval, then live acceptance.")*
   - *(Earlier, November 3: "Next: F0 results-page fixtures and the bounded P1 detail experiment per site …, then each site's targeted live acceptance. … If P1 fails, another mechanism (P2: background tabs in Alex's Chrome) needs Alex's separate decision.")*
   - **Consolidated acceptance fixes (November 5, 2026).**
     - Workstreams A (diagnostic) and C–E are committed (`6795fe2`): triage at single-job save, the side panel with Single Job / Batch Capture, capture history, Captured Jobs, Setup & Connection.
     - The pre-acceptance round is committed (`39757c1`): the "Pre-Evaluation Review" rename, overlapping and cross-method captures, and the triage policy mapping.
     - Salary policy v4 (Alex's approved D-P1 and D-P2) is implemented, verified and approved. No new deterministic triage rule for role titles, working hours or travel (on hold / not implemented by Alex's decision); explicit working-hours text must be preserved through capture and normalization.
     - Workstream B (WTTJ description completeness, Apply links, normalization, LinkedIn friction) is implemented and verified offline from Alex's E1–E3 evidence, with real-markup regression fixtures; approved and committed with Decision 2 (a shown LinkedIn sign-in modal over loaded cards is read through, never dismissed). The full integrated regression (E2E 59/59) passed. Next: the pre-acceptance report, then the single live acceptance round.
     - The November 5 live round (LinkedIn worker stopped after 5 of 25 jobs; WTTJ saved jobs never re-read) led to the Mode B live-round fixes, implemented and verified offline on November 6 (worker failure classes with provisional DB accounting, consistent capture transactions, selective re-observation, evidence-based updates, LinkedIn listing fallback, residency exclusions, country salary tiers, Captured Jobs hydration). The completion audit's E4-independent gaps (partial salary, salary and arrangement withdrawals, FourKites identity regression, refresh and post-save database failures, evaluation-worker scoping, restriction durability, refresh timing, missing tests) are fixed and verified. Next: Alex's read-only E4 evidence; the source-specific fixes it supports; full verification and one coordinated closeout commit; the acceptance-database migration (authorization); then the controlled live round (recover the 20 LinkedIn jobs first, then the LinkedIn and WTTJ refresh saves).
     - Committed as `58ef504`. The Rev 3 final review (November 6) incorporated the closed E4/E4b evidence (TENEX.AI, LinkedIn 4372638963, was the sixth job; the P2028's transaction is unproven), added the received-HTML LinkedIn apply link, persistent worker diagnostics, opt-in page evidence and a read-only failure evidence package, and verified the 25-job TENEX.AI scenarios offline. Next: Alex's approval and closeout; optionally the three stored E4 texts (Juniper Square, AlertMedia, Critical Start) to check the wording fixes; the acceptance-database migration (authorization); then the controlled live round with diagnostics and page evidence on.
     - Committed as `4847751`. The November 7 live round accepted WTTJ Mode B Rev 3; LinkedIn stopped on LinkedIn's HTTP 429 after three jobs were read one Retry at a time (a worker without a browser had parked the batch). The November 8 follow-up (no Retry per job without a browser; TENEX.AI, Nearmap and Thomson Reuters on their real texts; WTTJ refresh dates) is verified offline. Approved by Alex on November 8 (not LinkedIn acceptance). Next: a controlled LinkedIn live round after the stop (2026-11-08 19:15Z), with separate authorization: the worker attempts the 17 waiting jobs automatically, with no Retry, but given LinkedIn's confirmed HTTP 429 limits, all 17 completing in one run is not guaranteed; a 429 stops the site for a day with nothing counted, and the rest resume on their own. The five November 5 jobs are refreshed on the next save of their page. Option A (reading LinkedIn's page as sent without running its scripts) is to be scoped for Alex's approval before any signed-in-browser approach.
     - The follow-up was committed and pushed as `ddf5937`. Option A was approved by Alex on November 8 and is implemented and verified offline on top of `ddf5937`, and approved by Alex and committed as `42a647c` (not LinkedIn acceptance). LinkedIn job pages are read with JavaScript off and only the document requested, reversibly (`PAGE_CAPTURE_LINKEDIN_PAGE_SCRIPTS=run`). Each read records its request counts. An incomplete scriptless page is never saved. On the real November 7 pages, extraction is identical with one request per job. The final pre-live corrections (November 8, on top of `42a647c`) are verified offline and were approved by Alex and committed:
       - Salary in the employer's terms ("(OTE)" only when stated; "(Target total cash: base + incentives)"; "(Includes bonuses)"; variable-inclusive totals never base internally).
       - D1, approved by Alex: an unchanged Single Capture or eligible Mode B refresh re-normalizes the same evidence and corrects only stated, differing facts. It adds no new version, keeps user corrections and other sources' evidence, is idempotent and triggers no evaluation. It is proven on the saved November 5–7 facts in both modes.
       - Duplicates verified.
       - The D1 contract is adopted in Core Platform TDD v1.20 (v1.19 archived unchanged).

       Next: then the local acceptance sequence (Phase 1 preflight against the new commit, then each live step separately authorized: Phase 1 recovery, optionally a Single Capture regression on previously tested listings, then Phase 2, the controlled LinkedIn live test). It measures extraction correctness and retrieval reliability: jobs completed before any restriction, total page requests, failed attempts, automatic recovery and elapsed time. One action still starts automatic processing of up to 25 loaded jobs, and multi-day recovery alone is not acceptable performance.
     - LinkedIn Option A Phase 1 (November 9) stopped one job short on a P2028 (job 4476234680, counted once as approved; root cause not identified). Fixes F1–F4 (per-step timing, a statement timeout after the capture lock, one bounded retry with uncertain-commit verification, JSDOM cleanup) are implemented and verified offline on top of `e2a8049`, approved by Alex and committed (root cause still unconfirmed). Next, each separately authorized: the Phase 1 follow-up for job 4476234680, then a Single Capture regression pass. Phase 2 stays blocked until both are done.
     - The November 9 LinkedIn Mode B live round saved all 25 jobs of one save (core requirement passed). The read-only diagnostic and Q1–Q4 led to shared reader and normalization corrections: escaped structured descriptions, role-level hybrid statements, and LinkedIn validThrough as listing expiry with retraction on re-read. These are verified offline on top of `03aa99e`, including the six stored Q4 descriptions, approved by Alex and committed. They are adopted in Core Platform TDD v1.21 (approved November 10, 2026; v1.20 archived unchanged). Next, each separately authorized: the 25-record audit, and any targeted live confirmation (for example re-reading Kerv and Staffr).
     - November 15: the November 15 LinkedIn normalization failures are fixed with general rules (F1–F7: arrangement precedence role > title > company-wide, role statements, office-day counts, work authorization without sponsorship, employer base over a board OTE range, nationwide residency, title arrangement), and continuous Mode B for LinkedIn and WTTJ (one Start, successive batches of 25, skip captured jobs, "See more jobs" or numbered pages, settle before the next batch, Stop/Resume, worker-restart recovery, confirmed-end completion) is implemented and verified offline on top of `eacf5c2`; committed unchanged as `05cb9c6` after live acceptance. The Core Platform TDD v1.22 amendment is proposed separately. Next, each separately authorized: L0 WTTJ pagination structure, L1 Single Capture re-reads of the five November 15 jobs, L2 a LinkedIn continuous run, L3 a WTTJ continuous run over three or more pages, L4 unattended operation.
     - November 17–18: live acceptance of the November 15 candidate. WTTJ continuous passed; L1 passed; LinkedIn continuous passed operationally after one manual Resume. The November 18 follow-up (bounded LinkedIn load progress with an unread-jobs completion check, the Mode B role-family title check before evaluation, and the verify command's application-link evidence) is verified offline, approved by Alex and committed as `e881b4c`. E1 (November 18, one logged-out read of Salesforce 4483587199): the page LinkedIn sent held no employer application link, so the listing fallback and its wording stay (resolved for that retrieval, not generalized). Repository closeout done November 18: `05cb9c6` (the tested candidate, unchanged), then `e881b4c` (the follow-up), pushed to `integration/final-evaluator-product`.
     - November 22: universal pre-capture title filtering (one configurable Target Job Titles policy for every automatic source, checked before any job page is read) and opportunity management (Move to, bulk actions, Dismissed restore and permanent deletion with retained usage accounting and tombstones) implemented and verified offline on top of `85727dd`. November 23: automatic pre-evaluator triage of new configured-source jobs after ingestion (triage only, never an evaluation) and processing-status visibility on the dashboard and opportunity page, verified offline; both approved and committed as `eaa0297`. November 24: Alex's read-only audit (290 opportunities, 210 backfill candidates) and the approved triage-only backfill command, verified offline and committed; Alex runs the dry run, then the apply after separate approval; then one LinkedIn Mode B live batch (unattended capture, continuation and the title filter), then final triage and evaluator acceptance with the active profile. No further WTTJ batch.
     - Then a live check of the side panel in Alex's Chrome, and the WTTJ and LinkedIn acceptance reruns, each separately authorized.
6. Then: the final whole-product regression gate, the final evaluator live acceptance (D8, separately authorized), and the next formal PRD/TDD versions covering triage and the extension together, then the freeze. *(Update, December 8, 2026: the evaluator live acceptance and freeze are done (December 5); the formal versions are Core AI Framework PRD v1.21, Core Platform TDD v1.24, Customer Success AI Assistant PRD v1.18 and Customer Success Assistant TDD v1.18; final product integration testing is underway.)*

The final pass should:

- deliberately combine the Claude product work and Codex evaluator work;
- resolve recorded handoffs and shared-contract differences, including the evaluator release of the Task 7 fields (`fieldsWithheldFromEvaluator` and its tests; see the October 15 annotations in `HANDOFFS.md`);
- review persisted attempts/resume behavior and pre-send/in-flight accounting risks;
- verify profile limitations and active/pinned profile behavior;
- run the full isolated test suite, typecheck, lint, build, Prisma/migration checks, and E2E acceptance, and re-run the full DB-backed integration and E2E suites whenever evaluator contracts change;
- perform any explicitly authorized final live evaluator verification;
- confirm recommendation/evidence contracts and the final routing policy;
- freeze the evaluator baseline only after acceptance;
- merge to main deliberately rather than automatically.

Final integration is not the first time known requirements should become correct. Each task should already satisfy its own final product contract before reaching this phase.

## Phase 5 — Later Add-ons Only

The following are the only currently designated later add-ons:

19. Company watchlists.
20. Notifications and proactive follow-ups.
21. Calendar integration.
22. Email integration.
23. Application assistance, including resume tailoring, cover letters, application-question help, interview preparation, and skills-gap/learning assistance.

These are not required for completion of main-product features 1–18.

Beyond these add-ons, the platform may later:

- add additional domain assistants;
- revisit other deferred product features defined in the authoritative PRDs/TDDs as justified.

## Parallel Agent Strategy

### Codex

Primary ownership:

- evaluator internals;
- evaluator-sensitive contract changes;
- model routing and pricing policy;
- deep evaluator debugging/audits;
- paid/live diagnostics and final live acceptance when explicitly authorized.

### Claude / Claude Code

Primary ownership:

- product/UI/workflow completion;
- application logic;
- profile/budget/dashboard/tracker behavior;
- retrieval architecture and most main-product implementation outside evaluator internals;
- isolated product integration tests.

### Shared rules

- The builder gets the first opportunity to debug its own code; the other agent may provide a second opinion.
- Neither agent auto-merges main.
- Shared schemas, persistence contracts, evaluator orchestration, queue/worker behavior, and ingestion/evaluator boundaries require explicit coordination.
- Agents should not edit the same files at the same time.
- Retrieval work may be split once ownership can be cleanly separated, but both agents must use one shared ingestion contract. A possible split: one agent for source retrieval/adapters; one for normalization, ingestion, deduplication, evaluator handoff, testing, and error handling. The exact split may change, but ownership must remain explicit.

## Completion Principle

The priority is not merely to make an early manual demo usable. The priority is to finish the complete intended main product without letting retrieval work destabilize the already-working evaluator/product foundation.

**Evaluator stability + features 1–10 → features 11–18 → final integration/acceptance → later add-ons 19–23**
