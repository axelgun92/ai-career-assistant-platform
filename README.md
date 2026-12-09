# AI Career Platform

## Evaluator release and operator controls

Evaluator accepted and frozen; final product integration testing is underway, including the separate source-specific normalization investigation; its final acceptance is pending. See [Evaluator Status](AI%20Job%20Assistant%20Project/Md%20and%20README%20Docs/EVALUATOR_STATUS.md#22-final-evaluator-baseline-and-acceptance-december-5-2026) for the frozen policy v5 routes, contracts, and individual/bulk acceptance results. The worker lease must cover the longest active timeout plus the safety margin (240 seconds for Resume Match, 300-second lease on the accepted default policy).

For an evaluation that has never been claimed or sent, a scoped operator can use:

```sh
pnpm evaluator:cancel-unclaimed --database <configured-db-name> --evaluation <uuid> --actor <name> --reason "<audit reason>"
```

Confirm the database and evaluation first; omit secrets and provider input from audit reasons. This preserves history, releases unused reservation atomically and does not requeue the evaluation. Ambiguous sends remain on hold until supported evidence permits an audited resolution. Keep diagnostic payloads outside version control.

A modular AI-assisted career platform for discovering, evaluating, and prioritizing opportunities using transparent, evidence-based reasoning.

The platform is designed to support multiple domain-specific assistants on top of a shared Core AI Framework. The first implemented domain is the **Customer Success AI Assistant**.

## What the Product Does

The platform is built to help users evaluate opportunities based on the actual work described in a listing rather than relying only on job titles or keyword matching.

At a high level, the platform is designed to:

- collect or accept opportunity data;
- normalize opportunities into a common internal format;
- evaluate opportunities through domain-specific pipelines;
- preserve supporting evidence, Unknowns, and contradictions;
- generate transparent recommendations;
- store evaluation history and results;
- support future discovery, deduplication, analytics, and additional domain assistants.

The current working Customer Success flow supports:

```text
Manual Opportunity
→ Persistence
→ Pre-Evaluator Triage (Evaluate / Needs Review / Reject)
→ Background Evaluation
→ Customer Success Evaluation Pipeline
→ Deterministic Final Recommendation
→ Persisted Apply / Review / Skip Result
→ Results UI
```

Future automated opportunity ingestion will feed the same existing evaluation pipeline:

```text
Job Source(s)
→ Retrieval / Collection
→ Normalization
→ Deduplication
→ Pre-Evaluator Triage
→ Existing Evaluator
→ Apply / Review / Skip
```

## Customer Success Assistant

The Customer Success Assistant evaluates whether a role aligns with the user's career strategy, experience, preferences, and long-term goals.

Its evaluation considers:

- hard filters such as role relevance, location, salary, and travel;
- the actual responsibilities described in the job description;
- company alignment;
- organizational maturity;
- personalized fit;
- burnout risk;
- resume match and transferable experience;
- effective seniority;
- opportunity priority;
- ghost-job risk when sufficient posting-history evidence exists.

The final recommendation is one of:

- **Apply**
- **Review**
- **Skip**

The system does not rely on a single Overall Match score or a simple weighted average to make the final recommendation.

## Evaluation Principles

The evaluator follows several core rules:

- **Evidence first.** Important conclusions should be traceable to supporting evidence.
- **Unknown stays Unknown.** Missing information is not converted into an assumed positive or negative.
- **Substance over buzzwords.** The evaluator reconstructs responsibilities, workflows, ownership, and operating models rather than rewarding expected terminology.
- **Deterministic where possible.** Explicit rules such as salary thresholds, posting-age guidance, and recommendation precedence remain application logic.
- **Semantic analysis where needed.** AI is used for interpretation-heavy work such as responsibility reconstruction, ownership analysis, operating-model inference, transferable-experience comparison, and contradiction detection.
- **Preserve contradictions.** Conflicting signals are surfaced rather than silently resolved.
- **Transparent recommendations.** Apply / Review / Skip should be explainable from the underlying evidence and rules.

## Current Evaluator Architecture

The Customer Success evaluator uses ordered semantic and deterministic stages.

Current accepted semantic model routing:

| Operation | Execution |
| --- | --- |
| Hard Filters | Deterministic |
| JD Reconstruction | GPT-6.1 Terra |
| Job Evaluation | GPT-5.6 Luna |
| Company Alignment | GPT-6 Luna |
| Organizational Maturity | GPT-5.6 Luna |
| Alex Fit | GPT-5.6 Luna |
| Burnout Risk | GPT-6 Luna |
| Resume Match (including Effective Seniority) | GPT-6.1 Terra |
| Opportunity Priority | GPT-5.6 Luna |
| Ghost Job Risk | Deterministic Unknown when posting-history evidence is insufficient |
| Final Recommendation | Deterministic application logic |

Policy `customer-success-semantic-policy-v5-terra61-luna-gpt6` (November 30, 2026): JD Reconstruction and Resume Match (including Effective Seniority) run on GPT-6.1 Terra (`gpt-6.1-terra`, pricing `openai-gpt-6.1-terra-standard-2026-11-29`: $1 input, $0.05 cached input, $1.25 prompt-cache write, $5 output per million tokens); every Luna assignment is unchanged. Adoption is provisional until integrated evaluator acceptance; earlier evaluations keep the model, pricing and policy they recorded.

The routing policy is locked (October 15, 2026). A GPT-6 Luna Job Evaluation benchmark was rejected because it regressed an established classification and omitted established evidence; the remaining GPT-6 benchmarks were skipped by product decision.

**Branch state:** the completed product/evaluator integration is on `integration/final-evaluator-product` at `45d5fff` (the preserved pre-triage baseline). The new product-side pre-evaluator triage enhancement is `5ac3c9d`. It does not change evaluator routing, schemas or Apply / Review / Skip.

Model routing is treated as an execution detail. It does not change the meaning of the domain schemas, stage outputs, evidence rules, Unknown handling, contradictions, or recommendation behavior.

### Deterministic salary eligibility contract

The Customer Success salary Hard Filter consumes normalized Core facts rather than re-parsing compensation text. Its integration contract is `salaryMin`, `salaryMax`, `currency`, `salaryText`, `compensationBasis`, `residencyRequirement`, and `residencyRegions`.

- `compensationBasis = BASE` and a `null`/unknown basis use the existing versioned FX and residency-selected salary thresholds.
- `compensationBasis = OTE` preserves the stated numeric range and original currency as facts, but the range does not establish qualifying base salary; base-salary eligibility remains Unknown unless a separate future contract supplies qualifying base evidence.
- USD-equivalent conversion is evaluator-only. It never overwrites the persisted opportunity currency or compensation values.
- Residency selects the U.S. or non-U.S. salary-policy branch. Work authorization remains a separate concept and `UserEligibility` is not evaluator input.

## Current Development Status

### Implemented

- shared Core evaluation framework;
- manual opportunity ingestion with source provenance;
- PostgreSQL persistence;
- background evaluation processing with a single-worker lock and crash recovery;
- ordered Customer Success evaluation stages;
- evidence tracking;
- Unknown and contradiction handling;
- structured semantic outputs and validation;
- deterministic recommendation logic;
- semantic usage and estimated-cost accounting;
- per-operation model routing;
- persisted evaluation history;
- Customer Success results interface;
- bounded evaluation polling and status handling;
- safe rendering of untrusted job-description content;
- opportunity lifecycle (save, apply, dismiss, archive, restore);
- versioned profile and preferences management with an explicit active version, including persisted structured profile limitations;
- monthly AI budget with reservation/reconciliation, warnings, daily/weekly evaluation and monthly output-token limits, and deferral, resume and cancel;
- dashboard search, filters, sorting and summaries;
- Task 7 normalized opportunity facts: salary minimum/maximum and currency, work arrangement, seniority, department (no longer user-facing since October 26, 2026), employment type, closing date, and residency requirement/regions, with provenance and Unknown preserved;
- shared-normalization convergence (October 25, 2026; committed; accepted with Feature 14B on October 29, 2026; earlier: awaiting review): a stated compensation range keeps its numbers and basis (base or OTE) in its original currency; explicit work-authorization, sponsorship, relocation and employer-of-record facts for every job, shown against your own "Work eligibility" (profile page) so a requirement you already meet raises no warning; explicit team statements fill the department; and the application URL is captured with how it was found (an apply link, the page's own application form, or the source's posting page);
- final cross-source batch (October 27, 2026; committed; awaiting a small targeted live verification): page details read with or without a colon, labelled regional pay ranges shown side by side as the Salary, a bonus kept apart from the salary, annualized hourly pay, the posting's own title over a careers-site title, the page's full description over a shortened copy, and the requisition ID shown;
- cross-source correction (October 26, 2026; committed as checkpoint v7 `6536ef8`): one shared contract for every supported source. A remote role's location is where it may be done from, never an optional office. Regional pay tiers have no single range. Stated time-zone preferences, seniority labels and posting ages are kept. Job-page details shown as separate items are read, and other jobs' lists never enter the posting. The opportunity shows Salary, not a separate Compensation row, and Department is no longer a product field;
- application tracker (Task 8 completion pass complete): stages and outcomes with calendar-date rules, rescheduling follow-ups, interviews, contacts, notes, next-action and due visibility, and stale-write protection;
- setup and operations tooling (Task 9 completion pass complete): `pnpm app:setup`, `pnpm app:doctor`, migration verification, `/api/health`, the single-worker lock, honest queue states, error-name-only API logging, and whole-product acceptance tests with a deterministic, non-live E2E credential;
- Features 1–10 Gap Closure (complete, `d573acf`):
  - deduplication of captured listings with provenance retention: an exact duplicate is added to the saved opportunity as another source instead of becoming a second opportunity, and a possible duplicate is flagged for review;
  - a guard against paying twice for one listing, rechecked before a deferred evaluation resumes;
  - company names normalized, so the dashboard company filter treats spellings of one company as one company;
  - versions on evaluation-history rows, an optional stated time-zone requirement, AI usage and spend by domain and source on `/budget`, and phone-width layout fixes;
- Feature 11A, automated retrieval from the verified official API and feed sources (complete, `fad2341`):
  - Greenhouse, Lever, Ashby and SmartRecruiters (employer ATS), plus Remote OK, We Work Remotely, Himalayas and Working Nomads. Adzuna is listed but stays disabled until it is verified;
  - sources managed on `/sources`, disabled until enabled, then run every 12 hours by the single retrieval worker (`pnpm worker:retrieval`);
  - only listings whose title matches a Customer Success role family are kept, with their complete description and raw source data;
  - cross-source deduplication, an employer-ATS application link preferred over an aggregator's, and a changed listing kept as a linked new version ("Listing changed since first seen");
  - retrieved jobs arrive unevaluated: evaluation stays your choice within the budget;
- Feature 11B, the verified public/guest-endpoint and public-HTML sources (complete, `2a1d8c2`):
  - Workday (an employer's career site), the Workable job search and the Wellfound Customer Success role page, through the same retrieval, deduplication and provenance path;
  - Welcome to the Jungle / Otta is listed but cannot be enabled (no public listing interface on its current logged-out site);
- Feature 12, source health and conservative retrieval (complete, `f10a02b`):
  - a failing source is tried again less often (up to once a week), a source's own Retry-After is honoured in full, nothing is retried within a run and no source is disabled automatically;
  - each source on `/sources` shows its health, last successful retrieval and next run; Run now cannot override a rate limit or a wait the source asked for;
- Feature 13, posting history and listing removal (complete, `d1bf217`):
  - each retrieved listing records where and when it was seen; a listing is confirmed "No longer listed" only by a source that shows its whole board, after two complete checks at least a day apart, and one that returns is "Listed again";
  - a "Posting history" section on the opportunity page and a "No longer listed" dashboard badge; nothing closes an opportunity automatically, and Ghost Job Risk does not use this history yet.
- Feature 14A, browser-assisted retrieval and source corrections (complete, `dd77d29`; LinkedIn stays unverified and disabled):
  - LinkedIn's public, logged-out job search and job pages, read in a headless browser started fresh for each run with no account, cookies or stored state, one page at a time at least 5 seconds apart; any refusal, sign-in wall or challenge ends the run and the source backs off. Listed on `/sources` but not enableable: its local adapter check discovered 60 public jobs, then the first job page answered HTTP 429;
  - We Work Remotely reads its all-jobs RSS feed (Customer Success titles kept locally); Wellfound waits at least 12 seconds between requests;
  - the browser-extension companion is not part of 14A: it is Feature 14B.

- Feature 14B, the browser-extension companion (complete, committed `e6bacc6`; live acceptance passed October 29, 2026, `2ccdc7f`; Feature 14 is complete):
  - a Chrome Manifest V3 extension (`apps/extension`) that saves the job page you are viewing, only when you ask, into the same ingestion, deduplication, provenance and lifecycle as every other source;
  - it reads structured job data, LinkedIn's job-detail areas only (on LinkedIn job pages), your selected text, or (not on LinkedIn) the page's main content; one shared job-text fallback reads facts a job's description states when the source supplied none, for every ingestion path; a recognized currency symbol is read as its currency and a stated currency code takes precedence;
  - saving never evaluates; "Request evaluation" uses the existing evaluation path and the popup shows the persisted result;
  - browsers are paired on the Extension page (`/extension`) with a revocable credential shown once and stored only as a hash. See "5b. The browser extension" below.
- Extension Mode B, bounded results-page ingestion (implemented after `e84c1cc`; not yet committed or live-accepted):
  - **Save jobs on this page** reads up to 25 job cards a supported results page has already loaded. There is no autoscroll, paging, crawling, clicking or navigation. A preview lets you untick jobs, and nothing is sent before Save;
  - saved jobs are staged (`PageCaptureItem`). For a site whose detail reading is verified, the retrieval worker reads each job's own page in a fresh logged-out headless browser with the unchanged single-job reader. The job is then ingested like a single-job capture, and each new job is handed once to the existing triage-gated evaluation request (Evaluate / Needs Review / Reject). Nobody opens the jobs one by one;
  - a job whose page cannot be read waits as Awaiting details (never evaluable), with Retry, Dismiss and Open job, on **Captured Jobs** (`/extension/jobs`, formerly "Jobs from results pages"), which also lists single-job captures and each results-page save (capture history);
  - V1 sites are LinkedIn and Welcome to the Jungle / Otta; Wellfound is excluded.
    - **LinkedIn is enabled** (November 4, 2026): its F0 cards read 5/5, and its P1 detail experiment passed 5/5. Its Mode B is not complete until targeted end-to-end acceptance.
    - **Welcome to the Jungle / Otta is not offered by default and not complete**: P1 was blocked (HTTP 403) and P3 is unsupported. Its mechanism, P2, is implemented and verified offline (November 4, 2026), not live-accepted. The single Save action for up to 25 already-loaded jobs automatically reads each job in sequential background tabs of Alex's Chrome, with no second action. Until its live acceptance it is enabled only by `PAGE_CAPTURE_ACCEPTANCE_SITES=welcome-to-the-jungle`. *(Earlier, November 4, before implementation: "It is not yet implemented (implementation needs separate approval), then needs live acceptance." Superseded plan: a separate three-job proof-of-concept phase, removed November 4, 2026.)*
    - Mode A ("Read this page") is unchanged and optional.
    - *(Earlier wording: "Both stay unverified and not offered" until F0 and P1 pass.)*

- Pre-evaluator triage (new after final-integration baseline `45d5fff`; implementation `5ac3c9d`):
  - deterministic product gate after normalization/deduplication and before budget admission, deferral or evaluator enqueue;
  - exactly Evaluate, Needs Review and Reject; Needs Review exposes exactly Evaluate and Reject actions on the opportunity and `/budget` review backlog;
  - uses normalized salary, residency, work-arrangement and conservative work-authorization evidence; Unknown/conflicting/incomplete hard prerequisites wait for review, and only definite incompatibility rejects;
  - one persisted triage record per opportunity keeps reasons, causal fields, profile version, fingerprint and manual choice; re-observation refreshes the automatic assessment without duplicating the opportunity or erasing provenance/manual choice;
  - Needs Review and Reject create zero evaluator/admission/deferral/semantic-operation rows. The evaluator's six-released/fifteen-withheld contract (sixteen withheld since `residencyExclusions` was classified on November 30, 2026) and Apply / Review / Skip remain unchanged.

- LinkedIn public evidence (November 28, 2026; verified offline; approved and committed):
  - LinkedIn salary, work arrangement and employment type are read from every public source the page offers (JobPosting data, the job criteria, the salary element) and from the full description: Hybrid needs office attendance plus a flexibility or remote cue; a general salary range with ranges for named locations keeps every tier and applies the one the listing's city and state establish;
  - troubleshooting a LinkedIn job held for Unknown salary, arrangement or employment type: run `pnpm normalization:field-audit --database <name>` (read-only) to see the reason; then `pnpm normalization:reapply --database <name> --source linkedin` (dry run), `--apply --expect <n>` to correct from stored evidence, and, separately, `--request-refresh --expect <m>` to queue one public read for records whose evidence was never stored. Run against the acceptance database only with approval.
- Language eligibility (December 8, 2026; verified offline; awaiting approval):
  - Profile → Work eligibility → Languages: accepted job-description languages, the languages you work in (native-speaker flag, CEFR / ILR / ACTFL levels, written and spoken levels) and two switches (reject a job description written only in other languages; reject an unmet required language). With a switch off, the job is held for review instead; uncertainty is always held for review;
  - every newly captured or re-observed job stores its posting language and language requirements; older jobs show "Not assessed" (no backfill) until re-observed or until you confirm them under Add missing information ("Suggest from the job description" saves nothing until you confirm);
  - migration `20261208090000_language_eligibility` (additive): after pulling, run `pnpm prisma:generate` and `pnpm db:migrate`, then restart the app and workers;
  - coverage and regression tools: `pnpm coverage:report` (regenerates `SOURCE_COVERAGE.md` from `tests/fixtures/coverage/source-coverage.json`), `pnpm normalization:differential record|compare` (read-only real-corpus differential; every change must be classified INTENDED) and `pnpm language:names` (regenerates the committed ICU language-name table).
- Bulk paid evaluation (November 26, 2026; verified offline; approved and committed):
  - in the dashboard's Evaluate section (`/?triage=evaluate`), select jobs individually or with "Select all on this page" (the current page only), then choose **Evaluate N selected…** in the Paid evaluation panel;
  - the server first checks the whole selection against every enabled Budget limit (monthly AI budget, evaluations per day and per week, and output tokens per month at their worst case: each provider call counts once, at its reported usage when known and otherwise its maximum, and an evaluation's unused calls stop counting when it finishes) and each job's eligibility; nothing is reserved, queued or spent before you confirm;
  - it is all or nothing: on confirm every job is queued in one transaction, or none is, and the panel names each limit that would be exceeded (with a Budget settings link) or lists the jobs no longer available;
  - queued jobs run through the existing queue and the single evaluation worker, one at a time; the dashboard does not refresh by itself, so refresh the page to see their latest statuses.
- Post-Feature-14B corrections (November 25, 2026; approved and committed as `3097980`):
  - the dashboard's triage cards count and list Active jobs only; a move to the category a job is already in is reported as skipped, not failed;
  - Customer Success triage checks seniority (above Mid rejects; ambiguous manager or executive titles wait for review), work arrangement (Onsite-only rejects), employment type (non-full-time rejects) and compensation tiers;
  - triage re-runs when its inputs change (capture, profile, eligibility, corrections), keeping a history shown on the opportunity page;
  - **Add missing information** on a Customer Success opportunity: confirm a fact the description states (with a quotation), edit or undo it; triage re-runs at once and a later capture never overwrites it.

### In Progress

- *(Superseded: the evaluator was accepted and frozen on December 5, 2026, and final product integration testing is underway, including the separate source-specific normalization investigation; its final acceptance is pending. The following entry is historical.)*
- Nothing is in progress: main-product features 1–18, final evaluator/product integration (`45d5fff`) and the new pre-evaluator triage enhancement (`5ac3c9d`) are complete. The next separate task is the Milestones 1–10 historical integrity audit, using `45d5fff` as the pre-triage reference.
- Feature 18, Company Intelligence, is complete (implemented, verified and accepted October 31, 2026):
  - **Companies** (`/companies`, a top-level entry after Market) and a page per company (`/companies/[id]`): what has been observed about each company over time — the distinct roles your sources collected by the month first seen (a job on several sources counts once; a posting is never called a hire), which are still listed, roles listed again after removal or relisted under a new listing ID with the same requisition, recurring role groups (kept apart from reposts), how roles are offered and who may be hired (no "remote-friendly" label), the company type the evaluator identified, and your own applications there with their outcomes and timing (observed listing duration and your process timing instead of "hiring speed");
  - companies are grouped by exact normalized name (different legal entities or brands stay separate, and the page says so); no company score, ranking or label; the opportunity page links its company; `GET /api/companies` and `GET /api/companies/[id]` return the same data; read-only, no migration. It completes main-product features 1–18.
  - (earlier: "Nothing is in progress: Feature 18, company intelligence, is next and has not started.")
- Feature 17, Personal Job-Search Analytics, is complete (implemented, verified and accepted October 31, 2026):
  - **My search** (`/my-search`, a top-level entry after Applications): what is working in your own search — your applications and their interviews and offers (an application under 30 days old without a reply is awaiting response; one still interviewing is in process and not counted against offers), what the evaluator said beside what actually happened by kind of role, recurring Genuine Gaps against your profile, outcomes by the source that found each job first and by company type, and where applications are not progressing;
  - the recommendation you had when you applied is credited only when the timing shows it came first ("same-day order unknown" otherwise); no composite score, no accuracy figure, no effort estimate and no learning plan; `GET /api/my-search` returns the same data; read-only, no migration.
  - (earlier: "Nothing is in progress: Feature 17, personal job-search analytics, is next and has not started.")
- Feature 16, Job-Market Analytics, is complete (implemented, verified and accepted October 31, 2026):
  - **Market** (`/market`, a top-level entry in the main navigation): what the collected job market looks like — salary by stated currency and basis (base, OTE or unknown; never converted or combined; amounts without a stated currency count only toward coverage), with tiered pay listed apart; title groups, top titles and the evaluator's role classification; job location, hiring eligibility, work authorization and work arrangement; seniority; the requirements and customer segment of evaluated jobs; and the Apply / Review / Skip mix among evaluated jobs, overall and week by week;
  - each job counts once, by the date it was first seen (last 7, 30 or 90 days, all time or a custom range); jobs first found by automated retrieval by default (a job you captured first stays out even if it is found automatically later), with an "All collected" view that adds your own captures and says they may introduce selection bias;
  - every figure shows its count, coverage and sample label, Unknown is always shown, and nothing is coloured or ranked as good or bad; `GET /api/market` returns the same data; read-only, no migration.
  - (earlier: "Nothing is in progress: Feature 16, job-market analytics, is next and has not started.")
- Feature 15, Source Intelligence, is complete (implemented, verified and accepted October 31, 2026):
  - **Source insights** (`/sources/insights`, part of Sources): for each configured source, and separately for jobs you collected with the extension or entered yourself, the listings found, new and already-known jobs, useful jobs (Apply or Review), applications, interviews and offers, evaluation cost per useful job, geographic and employer-ATS coverage and retrieval reliability, for the last 7, 30 or 90 days, all time or a custom range;
  - each job is credited to the source that found it first; other sources that also listed it are shown as presence and never added to the totals;
  - jobs waiting on the AI budget or a usage limit, not yet evaluated, or not evaluated because of a failure never count against a source; every rate shows its counts and a sample label, and nothing ranks, judges or disables a source;
  - a drill-down per source (`/sources/<id>/insights`) and a short last-30-days summary on each source card; read-only, no migration. See "Source insights" below.
- Features 11A (`fad2341`), 11B (`2a1d8c2`), 12 (`f10a02b`), 13 (`d1bf217`), 14A (`dd77d29`) and 14B (`e6bacc6`, accepted at `2ccdc7f`) are complete.
- The Features 1–10 Gap Closure (`d573acf`) and the read-only gap audit of features 1–10 that preceded it are complete.
- Task 8, Task 9 and the post-Task-9 versioned PRD/TDD/Semantic Evaluation Playbook update are complete.

### Main-product work still required before final acceptance

- feature 16 — job-market analytics (complete, October 31, 2026);
- feature 17 — personal job-search analytics (complete, October 31, 2026);
- feature 18 — company intelligence (complete, October 31, 2026);
- only after all main-product features 1–18 are complete: deliberate evaluator/product integration, full isolated verification, evaluator freeze, and merge.

### Later add-ons only (features 19–23)

- company watchlists;
- proactive notifications/follow-ups;
- calendar integration;
- email integration;
- application assistance such as resume tailoring, cover letters, application questions, interview preparation, and learning recommendations.

Beyond these add-ons, additional domain assistants remain planned on the same Core platform.

*(Historical; superseded by the December 5, 2026 evaluator freeze, policy v5. See Evaluator Status §22.)* The evaluator branch (Codex) holds the locked routing, the October 10–13 evaluator semantic-contract repairs and the Milestone 4 salary-policy alignment, including its October 25 compensation-basis correction (uncommitted there; `cs-hard-filters-v3`, `cs-salary-policy-v3-ecb-2026-10-14`). Core preserves OTE numeric facts. Milestone 4 treats OTE-only compensation as Unknown for confirmed base-salary eligibility. They reach the product at the final integration checkpoint (see `HANDOFFS.md`, final integration checklist and the October 15 annotations).

## Architecture

The shared platform is designed as a modular monolith with clear boundaries between platform infrastructure and domain-specific evaluation logic.

High-level architecture:

```text
Sources
→ Collection
→ Normalization
→ Deduplication
→ Domain Evaluation
→ Evidence Validation
→ Recommendation
→ Storage
→ UI
→ Analytics
```

The Core Platform remains domain-agnostic.

Domain assistants provide their own:

- evaluation criteria;
- hard filters;
- user preferences;
- scoring semantics;
- prompts;
- schemas;
- recommendation rules;
- domain-specific result presentation.

The Customer Success Assistant is the first reference implementation.

## Technology Stack

Current design targets:

- **Frontend:** React + TypeScript
- **Web framework:** Next.js
- **Backend/API:** Next.js server/API layer
- **Database:** PostgreSQL
- **ORM:** Prisma
- **Validation:** Zod / JSON Schema
- **Background processing:** lightweight worker / queue architecture
- **Testing:** Vitest + Playwright
- **Browser-assisted retrieval:** Playwright (`playwright-core`) with headless Chromium, logged out, retrieval worker only (feature 14)
- **Browser extension:** TypeScript + Chrome Manifest V3, bundled with esbuild, loaded unpacked (Feature 14B; `apps/extension`)
- **Version control:** Git

The project intentionally avoids unnecessary infrastructure complexity while the core workflow is being completed.

## Documentation

Authoritative product and technical documentation includes:

- **Core AI Framework PRD** — defines what the shared platform should do.
- **Core Platform TDD** — defines how the shared platform implements those requirements.
- **Customer Success AI Assistant PRD** — defines the Customer Success product requirements.
- **Customer Success Assistant TDD** — defines the executable Customer Success technical design.
- **AI Career Assistant Semantic Evaluation Implementation Playbook** — preserves evaluator implementation safeguards, testing lessons, routing guidance, and optimization rules.

Additional project documentation (paths are listed in the "Documentation Locations" table in `AGENTS.md`):

- `MILESTONES_1_10.md` — Milestones 1–10 implementation history;
- `PRODUCT_STATUS.md` — current product status;
- `EVALUATOR_STATUS.md` — evaluator routing, optimization, and status history;
- `DEVELOPMENT_PLAN.md` — development plan and feature scope (main-product features 1–18; later add-ons 19–23);
- `AGENT_WORKSTREAMS.md` — active workstreams and ownership;
- `CURRENT_PROGRESS.md` — current progress and task records;
- `HANDOFFS.md` — agent handoffs;
- `CHANGELOG.md` — notable project changes.

Superseded PRD/TDD versions are kept for history in the `Archive/` folders beside the current PRDs and TDDs.

## Development Priorities

The current development order (October 16, 2026) is:

1. keep the evaluator stable and make only demonstrated evaluator-sensitive corrections;
2. the Task 1–9 product completion pass is complete (Task 8 and Task 9 complete); the post-Task-9 versioned PRD/TDD/Semantic Evaluation Playbook update is complete; the features 1–10 gap audit is complete and the Features 1–10 Gap Closure is implemented and under review;
3. build main-product features 11–18: retrieval, source health, posting-history/ghost-job intelligence, browser-assisted retrieval (feature 14A, complete), the browser extension companion (feature 14B, accepted October 29, 2026; earlier: implemented, awaiting review and local acceptance), source intelligence, job-market analytics, personal job-search analytics, and company intelligence;
4. only after features 1–18: deliberate evaluator/product integration, full isolated verification, evaluator freeze, and merge;
5. add the later add-ons (features 19–23) afterward.

*(Earlier order, superseded on October 15, 2026: finish the evaluator, complete the remaining main-product work, integrate into a usable product, then add retrieval, then expand discovery and analytics.)*

The retrieval layer must feed the existing evaluator rather than redesign it. The browser extension (Feature 14B) is a companion client to the same backend, data, evaluator and dashboard, not a separate product.

## Local Development

This is the authoritative setup and operations guide. Commands are run from the repository root.

### 1. Prerequisites

- Node.js >= 20.9 and pnpm 11.16.0 (`corepack enable` picks the pinned version)
- PostgreSQL (16 is what tests run against)
- An OpenAI API key only if you want real (paid) AI evaluations

### 2. First-time setup

```bash
pnpm install
cp .env.example .env          # then set DATABASE_URL (and OPENAI_API_KEY for real evaluations)
createdb ai_career_assistant  # or create the database another way
pnpm app:setup                # = pnpm prisma:generate && pnpm db:migrate
pnpm profile:import:customer-success --activate   # or use "Create from the starting profile" on /profile
pnpm app:doctor               # read-only check of everything above
```

`pnpm prisma:generate` is required after every clean clone: the generated client (`database/generated/`) is not committed. `pnpm app:setup` runs it and applies all migrations (`prisma migrate deploy`). After pulling changes that add a migration (for example migration 31, November 25, 2026), run `pnpm prisma:generate` and `pnpm db:migrate` (or `pnpm app:setup`) and restart the app and workers. To allow Hybrid on an existing database, do **not** re-import the bundled profile with `--activate` (it would activate the bundled document as a whole and undo later Profile-page edits). Instead change only the allowed work arrangements of the active version, which saves and activates a new version and keeps everything else: on `/profile`, set **Allowed work arrangements** to Remote and Hybrid and save as active; or, with the app running:

```bash
BASE=$(curl -s http://127.0.0.1:3000/api/profile | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>console.log(JSON.parse(s).active.userProfileId))')
curl -s -X POST http://127.0.0.1:3000/api/profile/structured -H 'Content-Type: application/json' \
  -d "{\"baseVersionId\":\"$BASE\",\"changes\":{\"domainPreferences.customerSuccess.workArrangement.allowed\":[\"REMOTE\",\"HYBRID\"]},\"activate\":true}"
```

The reply is `{"status":"CREATED",…,"activated":true}` (`ALREADY_IMPORTED` when nothing changed). Triage of affected jobs becomes stale and is assessed again after the save (and lazily on the opportunity page). Work eligibility and confirmed facts are not touched.

`pnpm app:doctor` is strictly read-only. It checks Node, configuration (by variable name; values are never printed), database reachability, applied migrations, the generated client, the active profile, whether an evaluation worker is connected, the queue, and whether company names still need the deduplication backfill. It never changes data.

**Existing databases (once, after migrating to the deduplication release):** `pnpm db:backfill-dedup --dry-run` reports what would change; `pnpm db:backfill-dedup` then fills `Company.normalizedName` where it is empty and records duplicate relationships among existing opportunities. It is additive and idempotent: it never renames, merges, deletes or re-links a company or an opportunity, and never changes an existing relationship. It changes data, so `pnpm app:setup` does not run it; run it deliberately against the database you intend (it prints the target host and database name first). (The script is named `app:doctor`/`app:setup` because `pnpm doctor` and `pnpm setup` are built-in pnpm commands.)

### 3. Environment variables

| Group | Variables |
|---|---|
| Required to start | `DATABASE_URL` |
| Required for real AI evaluation | `OPENAI_API_KEY`, `AI_MODEL`, `AI_MAX_OUTPUT_TOKENS`, `AI_RETRY_LIMIT`, `AI_CALL_BUDGET`, `AI_REQUEST_TIMEOUT_MS`, `EVALUATION_JOB_MAX_ATTEMPTS` |
| Required by the worker | the row above plus `EVALUATION_JOB_LEASE_SECONDS`, `EVALUATION_WORKER_POLL_MS` |
| Optional (accepted defaults) | `AI_DEFAULT_REASONING_EFFORT`, `AI_OPERATION_EXECUTION_OVERRIDES_JSON`, `AI_PRICING_*`, `AI_*_COST_PER_MILLION_TOKENS`, `AI_LONG_CONTEXT_*`, `AI_PRICING_EFFECTIVE_FROM` |
| Leave unset | `AI_EXECUTION_POLICY_VERSION`: the policy version is built into the evaluator and changes with it. An override goes stale, mislabels evaluations and weakens the worker's queued-policy check; `pnpm app:doctor` warns about one. |
| Retrieval (optional) | `RETRIEVAL_WORKER_POLL_MS` (default 60000), `RETRIEVAL_USER_AGENT` (default: an identifying product string), `ADZUNA_APP_ID` and `ADZUNA_APP_KEY` (Adzuna also stays disabled until it is verified), `RETRIEVAL_BROWSER_EXECUTABLE` (a Chromium or Chrome binary for browser-assisted sources, LinkedIn; without it they cannot be enabled) |
| Test-only | `TEST_DATABASE_URL` (required for integration and E2E tests: an isolated database whose name ends in `_test`), `PLAYWRIGHT_CHROMIUM_EXECUTABLE` (optional) |

Without an OpenAI key (empty, or the old `YOUR_OPENAI_API_KEY` placeholder) the product still runs: capture, dashboard, profile, budget, applications and existing results all work. Requesting an evaluation returns "AI evaluation is not configured" (nothing is queued), and the worker refuses to start with a clear message. Changing AI settings requires restarting the web app and worker.

### 4. Normal startup

```bash
pnpm dev                  # terminal 1: web app on http://127.0.0.1:3000
pnpm worker:evaluations   # terminal 2: exactly one evaluation worker
pnpm worker:retrieval     # terminal 3 (optional): exactly one retrieval worker, for sources enabled on /sources
```

Health check: `GET /api/health` returns `{"status":"ok","service":"ai-career-platform","database":"ok","aiConfigured":true}` (HTTP 503 with `"database":"unavailable"` when the database is down). Production-style: `pnpm build && pnpm start`.

### 5. The evaluation worker and queue

- **One worker.** The worker takes a database lock when it starts; a second worker exits with "another evaluation worker is already running". `pnpm worker:evaluations:once` processes at most one task and exits.
  - The lock lives on the worker's own database connection and is not a heartbeat. If that connection drops while a task is running, the worker keeps running the task, and a second worker started meanwhile can take the lock. That second worker's recovery fails any task whose lease expired on its final attempt (`EVALUATION_LEASE_EXPIRED`), even if the first worker is still running it. Leases are not renewed, and claims are not owned by a worker, so this cannot be detected. Run exactly one worker, and stop the old one before starting another.
- **States shown on an opportunity:**
  - *Queued* — waiting for the worker. After a minute: "If the evaluation worker isn't running, start it".
  - *Running*.
  - *Running past its lease* (`RUNNING_STALE`) — the run has exceeded its worker lease (300 s by default; leases are not renewed, and a full evaluation can legitimately take longer). The run may still be in progress, or the worker may have stopped; this is **not** proof the worker stopped.
  - *Deferred — waiting for budget* or *Deferred — waiting for usage limits* — never queued. The first means the monthly AI budget has no room; the second means a daily or weekly evaluation limit, or the monthly output-token limit, is reached. Resume it from the page or `/budget`.
  - *Failed* — with a safe message and failure code; the last completed result stays visible.
- **Recovery.** If a worker dies mid-run, the task is retried automatically when attempts remain. If it died on the final attempt, the next worker start (or its idle loop) marks it failed (`EVALUATION_LEASE_EXPIRED`), which releases its budget hold and allows reevaluation. Recovery only runs in the worker that holds the lock, and only while it is not running a task, so it never fails a live run while that lock connection stays up (see the caveat under **One worker**).
- **Errors.** Temporary infrastructure problems (database unreachable or restarting, dropped connections, timeouts) are logged without details and retried with backoff (capped at 30 s). Configuration problems and unexpected errors stop the worker with a non-zero exit code instead of looping. Evaluation failures are recorded on the evaluation and the worker continues.
- **Shutdown.** Ctrl-C stops after the current task; a second Ctrl-C exits immediately (the task is then recovered as above).

### 5a. Sources and the retrieval worker (features 11A, 11B, 12, 13 and 14)

- **Sources.** Add a source on `/sources`: the source type, its board, site or company identifier (Lever and Ashby also need the company name, which their APIs do not return; Workday needs the employer's career-site address, for example `https://acme.wd5.myworkdayjobs.com/External`, and takes an optional company name used only when a posting names none), an optional name, and a schedule (12 hours by default). Workable and Wellfound need no settings: they search for Customer Success roles themselves. Every source starts disabled, and nothing is retrieved until you enable it. A newly enabled source runs at the worker's next check, then on its schedule. Run now queues a run for an enabled source. Removing a source that has run archives it (its listings keep their provenance); a source that never ran is deleted.
- **One worker.** `pnpm worker:retrieval` takes its own database lock; a second one exits. `pnpm worker:retrieval:once` processes the queued and due runs once and exits. It contacts only enabled sources: one request at a time per host, at least 1 s apart (12 s for Wellfound, 5 s between LinkedIn pages). It stops a host for the rest of the run on HTTP 429 (rate limited), 401/403 (access refused) or any 5xx (server error), never retries within a run, and refuses responses over 10 MB. It never starts an evaluation.
- **Source health and backoff (feature 12).** After a source failure the next run waits longer: after a rate limit, the schedule doubled per consecutive failure; after a server or network error, the normal schedule the first time and then doubling; after an access refusal or a changed response format, at least a day, then doubling. Every wait is capped at 7 days, except that a source's own Retry-After (on a 429 or 503) is honoured in full however long it is. Failures on our side (an interrupted worker, an internal error) never count, and no source is disabled automatically. Each source card shows its health (Healthy, Degraded, Failing, Needs attention, Rate limited, Waiting), the last attempt, the last successful retrieval, the next run and why, and the latest failure; it notes a stale source (no successful retrieval for two schedule intervals) and a successful run that found no listings. A run stopped part-way by the source never counts as a successful retrieval.
- **Run now and waits.** Run now is disabled while a source is rate limited ("Rate limited until …") or waiting as the source asked ("Retry after … (requested by the source)"); neither can be overridden. During our own backoff, Run now asks first and "Run now anyway" sends one run. Changing a source's settings (through `PATCH /api/sources/<id>`) clears our own backoff but never a source's wait; enabling or disabling a source keeps any wait.
- **Posting history (feature 13).** Each run also records which listings the source listed, before the role-title filter, so a stored listing whose title changes is still seen. A listing missing from one complete check shows "Not found in the latest complete check"; missing from two consecutive complete checks at least 24 hours apart it is "No longer listed", and a listing that returns is "Listed again". Only Greenhouse, Lever and Ashby (one response with the whole board), and Workday and SmartRecruiters when a run reads exactly the total they state (at most 100 and 500 postings), can confirm removal; Wellfound, Himalayas, Remote OK, Working Nomads, Workable and We Work Remotely show a limited window and only record sightings. An expiry date a source states is shown, never treated as removal. Changing what a source retrieves (its board, site, company identifier or career site) starts fresh tracking, and changing it back does not bring back the old history; changing only a display name does not. Listings retrieved before feature 13 show "Last observed …; current status unknown" until they are seen again. The opportunity page has a "Posting history" section, dashboard rows show "No longer listed" when every source that can confirm it has, and evaluating such a listing shows a warning but is allowed. Nothing closes or archives an opportunity automatically, and the posting-history facts are not passed to the evaluator yet.
- **LinkedIn, browser-assisted (feature 14).** LinkedIn has no public API, so its public, logged-out job search and job pages are read in headless Chromium (set `RETRIEVAL_BROWSER_EXECUTABLE`). Each run starts a fresh browser with no account, cookies, profile or stored state and closes it afterwards; it only opens and reads pages (no sign-in, applying, saving, following, messaging or clicking), one at a time and at least 5 s apart, and skips images, fonts and media. A run reads up to `maxSearchPages` search pages (default 4, at most 8) and keeps up to `maxDiscovered` results (default 100, at most 200), filters the titles, then opens at most `maxDetailsPerRun` job pages (default 20, at most 25). Matches whose page is not read yet are remembered and read first in later runs, oldest first, even after they leave the search; stored jobs are re-read only after a week. Any HTTP 403, 429 or 999, sign-in wall, authwall, checkpoint, CAPTCHA, challenge or account cookie ends the run immediately with no further request, and Feature 12's backoff applies (at least a day after an access refusal). LinkedIn never confirms removal. The adapter is not yet verified against live pages: from the Claude cloud environment its single check met HTTP 429 and LinkedIn's anti-bot page (a stop), while a separate local logged-out browser check loaded normal public results under a "Sign in to view more jobs" modal, which the adapter does not treat as a block while results are present. The source cannot be enabled until `pnpm sources:verify linkedin --config '{"maxSearchPages":1,"maxDetailsPerRun":1}' --raw-dir <dir>` succeeds and the adapter is marked verified.
- **We Work Remotely (feature 14).** Reads the official all-jobs RSS feed (`https://weworkremotely.com/remote-jobs.rss`) and keeps Customer Success titles locally; a category saved earlier is ignored. It never reads WWR's web pages.
- **What a run does.** Only listings whose title contains a Customer Success role-family term are kept.
  - A new listing is normalized and deduplicated like a manual capture.
  - A listing seen again unchanged only updates its last-seen time.
  - A changed listing is stored as a new, linked version. When it is the listing the opportunity was found from, its newest version becomes the opportunity's current facts and description (October 23, 2026 correction; committed; accepted with Feature 14B on October 29, 2026; earlier: awaiting review). Earlier versions and their provenance are kept, attached copies from other sites and manual entries are never re-projected, and nothing is evaluated automatically.
  - Run history on `/sources` shows each run's counts and, if it failed, a safe reason.
  - **Coverage per run:** SmartRecruiters reads up to the newest 500 postings, Workday the first 100 postings its listing endpoint returns (5 pages of 20; Workday does not state the order), Workable a bounded window of its search results (up to 5 pages, relevance order) and Wellfound up to 11 pages of its role page. Sources whose lists lack full descriptions (SmartRecruiters, Workday) fetch at most 25 details per run, new listings first.
- **Verifying a source contract.** `pnpm sources:verify <adapter> --config '<json>' --raw-dir <directory outside the repository>` makes that adapter's single verification request and checks the mapping (for LinkedIn, one search page and its first job page in a fresh logged-out browser). `--offline <directory>` re-checks saved responses without the network. It touches no database. Only run it with approval for that source.

- **Source insights (feature 15).** `/sources/insights` (Source insights, next to Manage sources) shows what each source has contributed, from recorded history only: listings found, new jobs (it found them first), already known on arrival, repost on the same source, possible duplicates and exclusive jobs; jobs evaluated and useful (Apply or Review, with Apply alone shown too); applications, interviews and offers; evaluation cost per useful job (completed evaluations only; failed evaluations and unknown costs shown apart, never as zero); geography and employer-ATS coverage; and retrieval success. Choose the last 7, 30 or 90 days, all time or a custom range, group configured sources by adapter, and include archived sources. Each job is credited to the source that found it first; a source that listed it later shows it as presence ("also listed"), never in its totals. Jobs waiting on the AI budget or a usage limit, being evaluated, failed, dismissed, no longer listed or not yet evaluated are counted in their own states and never lower a source's rates. Rates under 5 are labelled an insufficient sample and never order sources; 5–19 is a small sample. Jobs you saved with the extension or entered yourself are a separate section, never compared with automated sources. Each source's name opens its drill-down with every listing's provenance; the same data is at `GET /api/sources/insights` and `GET /api/sources/<id>/insights`. Nothing on these pages changes, ranks or disables a source.

### 5b. The browser extension (Feature 14B)

- **Build and load.** Run `pnpm extension:build`, which writes `apps/extension/dist` (git-ignored). Open `chrome://extensions`, turn on Developer mode, choose **Load unpacked** and select `apps/extension/dist`. After a rebuild, press the extension's reload button.
- **Pair.** In the app, open **Extension** → **Setup & Connection**, use **Pair New Extension** and copy the credential (shown once; only its hash is stored). Paste it with the app's address (for example `http://localhost:3000`) into the extension's Options. **Unpair / Revoke Access** there (with confirmation) at any time; the next request from that browser gets 401, and captured jobs are kept.
- **Capture.** Click the AI Job Assistant toolbar button: the extension's side panel opens (and stays open while you browse) with two modes:
  - **Single Job** on a job page: **Read this page**, check (and if needed correct) the editable preview, then **Save to AI Job Assistant**. Nothing is sent before Save. With an active profile, the saved job is triaged at once (triage only, never an evaluation).
  - **Batch Capture** on a supported results page, with its current and previous captures.
  After moving to another page, click the toolbar button once there so the panel may read it.
  - The extension reads that one page only after you click, and sends only the job's fields to the local app's `/api/extension/*` routes.
  - It reads structured job data first; on LinkedIn, only the job-detail areas of a job page; then your selected text; then, except on LinkedIn, the page's main content.
  - Unrecognised sites are kept as the lowest-priority source.
  - Core's shared normalization fills facts the page states only in its text. The extension also sends neutral context (not on LinkedIn): the tab's title and, beside structured data or a selection, the job's own page content without navigation, footers or other jobs. Only labelled details such as "Remote Type: Hybrid" are read from that content. Fields you corrected are recorded as user-corrected.
  - **Duplicates.** A capture is added to an opportunity you already have only when it shares that listing's identity: the same listing URL, or the same listing or requisition ID at the same company. A copy of the same job on another site, without that shared identity, may stay a separate opportunity. When there is enough evidence (the same company, with similar title, location and description) it is flagged as a possible duplicate. Similarity alone never merges anything.
  - A saved job is never evaluated automatically: **Request evaluation** uses the existing path, within your budget.
- **Save jobs on this page (Mode B).** On a supported results page, **Save jobs on this page** reads up to 25 already-loaded job cards and shows them for you to untick. **Save selected jobs** stages them, and **Open progress in AI Job Assistant** opens `/extension/jobs`. Where a site's detail reading is verified, `pnpm worker:retrieval` (with `RETRIEVAL_BROWSER_EXECUTABLE`) reads each job's own page when no retrieval run is due. It ingests the job like a single-job capture and hands it once to the existing evaluation request, whose pre-evaluator triage decides Evaluate, Needs Review or Reject before any spend. LinkedIn is enabled (F0 and P1 verified; not complete until its targeted end-to-end acceptance). Welcome to the Jungle / Otta is not offered by default (P1 blocked, P3 unsupported). Its mechanism, P2, is implemented: the extension reads each saved job in a background tab of your Chrome, one at a time, at least 12 s apart, started by the same single Save action, after asking for the site's permission in that click. It is not yet live-accepted; for its acceptance only, start the app with `PAGE_CAPTURE_ACCEPTANCE_SITES=welcome-to-the-jungle`. The site verification steps are under "Mode B site verification" in `apps/extension/README.md`.
- **Permissions:** `activeTab`, `scripting`, `storage`, `alarms` and `sidePanel`, plus host access to `127.0.0.1` and `localhost` only, and optional host access to the two Welcome to the Jungle hosts, asked only inside **Save selected jobs** there. There are no content scripts and no access to other tabs, history or cookies. The service worker restricts the extension's storage to its own pages and, during a Welcome to the Jungle save only, reads the saved jobs in its own background tabs. Details, privacy and the acceptance runbook (on a dedicated acceptance database) are in `apps/extension/README.md`.
- **Doctor.** `pnpm app:doctor` now names the database it connected to (name and host only) and counts paired browsers.

### 6. Deterministic, no-paid-call workflow

Every automated test uses a deterministic fixture provider; no test can make a paid call. There is deliberately no "fake AI" mode for normal use, because fixture results would be stored as if real.

```bash
pnpm typecheck
pnpm -r --workspace-concurrency=1 --if-present lint
pnpm prisma:validate
pnpm db:verify-migrations   # applies all migrations to a temporary database and checks for drift
pnpm test                   # unit
pnpm test:integration       # needs PostgreSQL
pnpm build
pnpm test:e2e               # Playwright; starts its own dev server unless one is already on :3000
```

Test-only startup notes:

- Integration and E2E tests run only against an isolated test database: `TEST_DATABASE_URL` (or `DATABASE_URL`) must name a database ending in `_test`, such as `ai_career_assistant_test`; any other target, including the normal `ai_career_assistant` and the acceptance database, is refused before a test starts (Feature 15). They clean up what they create and restore the budget and active profile.
- Stop any `pnpm dev` you started yourself before `pnpm test:e2e`, or Playwright reuses it with your environment. Do **not** run a real worker during E2E (the tests run their own deterministic worker).
- E2E always uses a deterministic, non-live `OPENAI_API_KEY`, even when `.env` holds a real key: `playwright.config.ts` replaces it for the test runner, its helpers and the web server. Other AI settings in `.env` still apply. No E2E path calls a provider.
- If Playwright's bundled Chromium is unavailable, set `PLAYWRIGHT_CHROMIUM_EXECUTABLE` to a local Chrome/Chromium.
- E2E projects run in order: `chromium` → `profile-management` → `budget` → `dashboard` → `acceptance` → `extension` → `source-insights` (later projects change global profile/budget state; Source insights reads platform-wide totals, so it runs last).

### 7. Real-evaluation workflow

Set `OPENAI_API_KEY` (and keep the accepted AI and pricing defaults), start the web app and one worker, capture an opportunity, and select **Evaluate**. Each evaluation makes paid provider calls; usage and estimated cost appear on the opportunity and in the dashboard totals. Set a monthly budget on `/budget` to defer evaluations that would not fit, and optional daily or weekly evaluation limits or a monthly output-token limit to defer evaluations beyond them.

### 8. Troubleshooting

| Symptom | Cause and fix |
|---|---|
| "AI evaluation is not configured" | `OPENAI_API_KEY` is empty, the placeholder, or an AI setting is invalid. Run `pnpm app:doctor`, fix `.env`, restart. |
| Failure code `PROVIDER_HTTP_401`/`403` | The key was rejected. Check the key; requeue with **Reevaluate**. |
| Stuck "queued" | No worker is running. Start `pnpm worker:evaluations`. |
| "Running past its lease" | A long run, or a worker that stopped. If no worker is running (`pnpm app:doctor` shows "not running"), start one; it recovers the evaluation. |
| Worker exits: "another evaluation worker is already running" | Only one worker may run. Stop the other one. |
| Worker exits with a configuration error | Fix the named variables (see `pnpm app:doctor`). |
| "An evaluation is already queued or running" but none shows | A request crashed between admission and queueing; it is released automatically after 10 minutes. |
| "Deferred — waiting for usage limits" | A daily or weekly evaluation limit, or the monthly output-token limit, set on `/budget` is reached. Raise the limit or wait for its window to reset, then resume the request from the page or `/budget`. `pnpm app:doctor` shows how many deferrals wait for the budget and how many for usage limits. |
| `/api/health` returns 503 | The database is unreachable. Start PostgreSQL / check `DATABASE_URL`. |
| `prisma migrate dev` reports a `Recommendation.evidenceReferences` change | Known, documented drift (awaiting a decision); use `pnpm db:migrate` (deploy). `pnpm db:verify-migrations` confirms it is the only difference. |
| `Cannot find module …/generated/prisma` | Run `pnpm prisma:generate`. |
| Dashboard logs "could not load AI usage totals" or "could not load opportunities" with `Cannot read properties of undefined (reading 'findMany')` | The generated Prisma client is older than `database/prisma/schema.prisma` (after a pull or checkout, `pnpm install` does not regenerate it). Run `pnpm prisma:generate` (or `pnpm app:setup`), then restart `pnpm dev` and the workers. `pnpm app:doctor` reports an out-of-date client (November 25, 2026). |
| The dashboard logs "Opportunity dashboard could not load opportunities" | The log line now names the error (name, Prisma code, SQLSTATE, a redacted message) and the view and filters. `P1001`/`ECONNREFUSED`: PostgreSQL is down or restarting; start it and refresh. A `TypeError` about `findMany`: the generated client is out of date (see the row above). The server log is also replayed in the browser console in development. |
| A job moved to a category it is already in shows "skipped" | Expected (November 25, 2026): "Already in Dismissed" and similar are skips, not failures; the other selected jobs are moved. |
| `pnpm app:doctor` fails on the generated client right after `prisma format` | Fixed November 25, 2026: formatting differences are ignored; a failure now names the first differing schema line. Run `pnpm prisma:generate` if it persists. |
| Hydration warning about `cz-shortcut-listen` (or another unknown `<body>` attribute) | A browser extension (here ColorZilla) adds the attribute before React loads; it is not the app's. The root layout ignores attribute differences on `<body>` only. |
| The first dashboard load in `pnpm dev` takes minutes | Development mode compiles each route on its first request; later requests take about a second. For daily use, `pnpm build && pnpm start`. |
| `pnpm app:doctor` warns about the evaluation policy version | `.env` pins `AI_EXECUTION_POLICY_VERSION`. Remove the line and restart the web app and worker. Evaluations already queued under another policy fail safely with `SEMANTIC_EXECUTION_POLICY_MISMATCH`; request them again. |
| `pnpm app:doctor` warns about company names | Companies saved before the deduplication release have no normalized name, so the company filter lists them separately. Run `pnpm db:backfill-dedup --dry-run`, then `pnpm db:backfill-dedup`, against this database. |
| "This listing is a duplicate of an opportunity that already has an evaluation…" | The opportunity is an exact duplicate (same listing URL, or same job ID at the same company) of one that already has an evaluation or a pending request, so evaluating it would pay twice. Open the other opportunity, or choose **Not the same job** on this page if they are different jobs (reversible with **Undo**). |
| `pnpm app:doctor` warns that deferrals use another profile version | Each deferral resumes with the profile version it was requested with. On `/budget`, resume to keep that version, or cancel and request again to use the active one. |
| A source cannot be enabled on `/sources` | Its adapter is awaiting verification (Adzuna; LinkedIn, whose adapter check from a local runtime was rate-limited by LinkedIn on its first job page; Welcome to the Jungle / Otta, whose tested public pages show no usable job records) or needs environment variables that are not set (LinkedIn needs `RETRIEVAL_BROWSER_EXECUTABLE`); the card says which. |
| A LinkedIn run failed with "refused access" | LinkedIn answered 403 or 999, or showed a sign-in wall, authwall, checkpoint or challenge. The run stopped at once and the source waits at least a day (longer after repeated failures). Nothing logs in or works around it; if it persists, leave LinkedIn disabled. |
| A LinkedIn run failed with "internal error" right away | The browser could not start: check that `RETRIEVAL_BROWSER_EXECUTABLE` points to a Chromium or Chrome binary. |
| The browser-driver integration test cannot launch Chromium | Set `PLAYWRIGHT_CHROMIUM_EXECUTABLE` to an installed Chromium (as for E2E), or install Playwright's Chromium. |
| `pnpm app:doctor` warns that the retrieval worker is not running | A source is enabled but no worker runs it. Start `pnpm worker:retrieval`. |
| A retrieval run failed with "refused access" or "rate-limited" | The source answered 401/403 or 429; retrieval from it stopped for that run. Nothing is retried automatically within the run; check the source's settings (board name, career-site address) and wait for the next scheduled run. Some sources limit requests from particular networks (Workable answered one network with 429 while others worked), so a persistent rate limit can depend on where the worker runs. |
| A run failed with "server error" | The source answered with a 5xx; retrieval from it stopped for that run. The first time, the source runs again on its normal schedule; repeated failures wait longer (up to 7 days). |
| Run now is disabled with "Rate limited until …" or "Retry after … (requested by the source)" | The source asked retrieval to wait, and that wait is always honoured, however long; it cannot be overridden, and enabling, disabling or changing the source's settings does not clear it. The source runs again on its own after that date. |
| Run now asks "Run now anyway" | The source is backing off after failures (shown as Needs attention, Failing or Degraded). Fix its settings if they are wrong (that clears the backoff), or confirm to send one run now. |
| An opportunity shows "No longer listed" | Every source that can confirm it (a whole-board ATS: Greenhouse, Lever, Ashby, or Workday/SmartRecruiters read in full) has not listed it in two complete checks at least a day apart, and no other source saw it afterwards. The opportunity is kept; archive it yourself if you no longer need it. If it is listed again, the badge goes away. |
| A listing says "Last observed …; current status unknown" | It was retrieved before posting history existed, or its source shows only a limited window or has not run recently. It changes as soon as a run sees the listing again; absence alone never marks it removed. |
| `pnpm app:doctor` warns about retrieval source health | An enabled source is rate limited, waiting, failing, needs attention or is stale; its card on `/sources` shows the latest failure and when it will run again. The doctor only reports; it never changes a source. |

### 9. Updating the evaluator or the bundled profile

When a new evaluator version or a new bundled Customer Success profile arrives:

1. **Policy version:** keep `AI_EXECUTION_POLICY_VERSION` unset and run `pnpm app:doctor`. The "Evaluation policy version" line must show the evaluator's built-in version with PASS. Restart the web app and the worker together.
2. **Profile:** run `pnpm profile:import:customer-success --activate`. This appends a new version (old versions are never changed) and makes it active. `pnpm app:doctor` then shows the active version and whether it stores structured limitations.
3. **Deferred requests:** if `pnpm app:doctor` reports deferrals pinned to another profile version, review them on `/budget`. Resume keeps the pinned version. **Cancel request** followed by **Evaluate** on the opportunity uses the active one. Never edit them in the database.
4. **Existing evaluations** keep the profile version, policy and pricing they ran with; reevaluate an opportunity to apply the new evaluator and profile.

### 10. Ingestion boundary

Every source must converge on one pipeline: *source adapter → `RawOpportunity` (`packages/core/src/raw-opportunity.ts`) → normalizer for that source type → one capture transaction (preserved `SourceRecord` → duplicate decision → new `Opportunity` + `FieldProvenance`, or the `SourceRecord` attached to the existing opportunity) → evaluation*. A capture whose normalization fails still preserves its raw `SourceRecord`, unlinked. Manual entry and the feature 11A retrieval adapters (`packages/discovery`, normalized by `createRetrievedOpportunityNormalizer`) are the adapters today.

Deduplication (`packages/deduplication`, engine `core-dedup-v2`; records decided before October 18, 2026 keep their `core-dedup-v1` label):

- **MATCH** (same listing URL with nothing conflicting, or the same source job/requisition ID at the same company): the new `SourceRecord` is attached to the earliest-seen matching opportunity (`duplicateDecision`/`duplicateEvidence` on the record). The opportunity's fields, lifecycle, evaluations and application are unchanged; only its last-seen time moves. `POST /api/opportunities` then returns 200 with that opportunity (201 when one is created). The capture form asks first (read-only `POST /api/opportunities/duplicate-check`); "Save as a separate opportunity" keeps it apart and records the pair as `DISTINCT`, which can be undone.
- **PROBABLE_MATCH** (same company and similar title, location and description, or a shared URL/ID with a conflict): the opportunity is created and the pair is recorded as a warning; nothing is ever merged on a probable match.
- **Duplicate spend:** an opportunity that has never completed an evaluation cannot request one (or resume a deferred one) while an unresolved exact duplicate already has a completed or active evaluation, a live admission or an open deferred request. The check and the admission it allows are serialized by an advisory lock on a dedicated connection.
- Companies are reused by normalized name (case, punctuation, `&` and one recognized legal suffix such as Inc, LLC or GmbH are ignored); stored names are never rewritten, and what the user typed stays in the raw source and field provenance.
- **Source-scoped listing IDs (`core-dedup-v2`):** a retrieved listing ID is compared as `<source>::<id>`, so a Greenhouse 123 never matches a Lever 123. Manually entered IDs keep their plain form; requisition IDs and URLs still match across sources. Differing listing IDs count as a conflict only when both come from the same source.
- **Retrieved listings:**
  - **Re-observation:** a listing already stored from the same source with the same ID is a re-observation. If its content hash (over material fields only) is unchanged, only the last-seen times move. If it changed, a new `SourceRecord` is linked through `previousSourceRecordId`.
  - For the originating listing (the opportunity's first source record's source and ID), the new version is re-normalized and re-projected. Replaced field provenance is marked `supersededAt`, never deleted, and a field with `userCorrected:*` provenance is kept.
  - Evaluations record the version they evaluated in `Evaluation.sourceRecordId`.
  - **Application link:** on an attach, the opportunity's application link moves to a strictly higher-precedence source (employer ATS/careers, then job board/marketplace, then aggregator) with field provenance; a manually entered link is never replaced.

Known points for later features:

- the manual submission schema, `submit()` and `POST /api/opportunities` stay manual-specific; retrieval enters through `createRetrievalIngestionService` and the worker;
- merging opportunities that already have history is not done (by decision); posting history (feature 13) is recorded per listing in `RetrievedListing`, and its facts are not yet passed to the evaluator;
- the evaluator reads an opportunity's oldest `SourceRecord` (attached duplicates and changed observations come after it), and retrieved source items live under `rawPayload.source`, never as posting history;
- the browser-extension companion (`apps/extension`, Feature 14B) enters through `POST /api/extension/captures`, which maps a capture to a retrieved listing with `BROWSER_EXTENSION` provenance and uses `createRetrievalIngestionService`; it never evaluates, and its evaluation wrappers call the existing evaluation handlers.

## Project Status

**Active development**

Main-product features 1–18 and final evaluator/product integration are complete on `integration/final-evaluator-product`; `45d5fff` is the authoritative pre-triage baseline. The deterministic pre-evaluator triage enhancement is complete at `5ac3c9d`. Next is the Milestones 1–10 historical integrity audit. Final live/provider acceptance and later add-ons remain separately authorized work.
