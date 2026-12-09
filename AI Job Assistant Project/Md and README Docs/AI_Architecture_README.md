# AI Career Platform

## Frozen evaluator and execution boundary (December 5, 2026)

Policy v5 uses GPT-6.1 Terra for JD Reconstruction and Resume Match, GPT-5.6 Luna for Job Evaluation, Organizational Maturity, Alex Fit and Opportunity Priority, and GPT-6 Luna for Company Alignment and Burnout Risk. Organizational Maturity v8 and Burnout Risk v3 preserve semantic validation and evidence provenance. Ghost Job Risk stays deterministic when objective history is insufficient. Resume Match's 240-second deadline is covered by a 300-second worker lease. The durable pre-send fence, ceiling, batch reservation/reconciliation and audited pre-claim cancellation protect both individual and bulk work. See [Evaluator Status](EVALUATOR_STATUS.md#22-final-evaluator-baseline-and-acceptance-december-5-2026) for the full contract.

**Last updated:** November 2, 2026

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

## Pre-Evaluator Triage Boundary (added after `45d5fff`)

The final evaluator/product integration at `45d5fff` is the preserved pre-triage baseline. Commit `5ac3c9d` adds one deterministic product gate in the existing evaluation service:

```text
normalized Opportunity + active profile policy
→ persisted PreEvaluatorTriage assessment
    → EVALUATE → duplicate-spend lock → budget/admission/backlog → evaluator
    → NEEDS_REVIEW → no admission or evaluator rows → user chooses Evaluate or Reject
    → REJECT → no admission or evaluator rows
```

The Core package owns the outcome/reason/manual-decision contract. The Customer Success domain owns the pure deterministic policy over normalized salary, residency, work-arrangement and work-authorization facts. The database owns one current assessment per Opportunity plus reason JSON, input fingerprint, profile/version and manual-decision audit fields. The web evaluation service composes the gate before execution configuration, duplicate-spend, budget and enqueue; `/budget` and the opportunity page expose the backlog and exactly two manual actions.

This boundary does not parse source prose, call an LLM, create a parallel evaluator, or alter normalized facts. Unknown/conflicting/incomplete prerequisites become Needs Review. Only a definite structured hard-policy conflict becomes Reject. Manual choices remain effective across reassessment; new observations refresh the automatic outcome in the same row without changing opportunity identity, source/provenance history or `firstSeenAt`.

The evaluator remains downstream and unchanged: exactly six normalized fields are released, sixteen remain withheld (fifteen before `residencyExclusions` was classified on November 30, 2026), Ghost Job Risk stays deterministic Unknown when evidence is insufficient, and Final Recommendation remains deterministic Apply / Review / Skip logic.

### Language eligibility (Amendment L, December 8, 2026)

Two profile-independent normalized facts are written by both shared normalizers on every acquisition path (no source-specific parser, no extra page request):

- `jdLanguage` (`packages/normalization/src/language-detection.ts`, parameters `jd-language/2`): an offline franc 6.2.0 detector over a 54-language allowlist with safeguards S1–S5 (sentinel, fit floor, confusable groups, inseparable sets, script shares), section-aware boilerplate handling and role coverage (a version is COMPLETE only when it carries the role's responsibilities or qualifications). The posting language stated by Greenhouse, SmartRecruiters and Workable is corroboration only; disagreement is reviewed. UI and URL locale, headquarters and location are never evidence.
- `languageRequirements` (`language-requirements.ts`, `language-requirements/2`): only English text is interpreted; requirements are an ALL_OF / ANY_OF tree of per-language leaves with strength, proficiency on its own scale (CEFR, ILR, ILR named levels, ACTFL, employer terms; native is a category, never C2), modality and conditions; company working language and geography or nationality references are notes, never requirements; uninterpretable parts are kept as UNCERTAIN nodes; non-English text is recorded with the languages it mentions.

`{}` means not assessed. The comparison with the user's platform-level language profile (`UserEligibility.languageProfile`, outside the evaluation profile) happens at triage time in `packages/core/src/language.ts` (`languageEligibility`, rules `language-eligibility-2026-12-08`), so a profile change never needs re-normalization. Triage adds the language reasons (`language-jd-unsupported`, `language-jd-unrecognized`, `language-detection-uncertain`, `language-detection-insufficient`, `language-requirement-unmet`, `language-requirement-ambiguous`, `language-requirement-condition-unresolved`, `language-requirements-not-interpreted`); a REJECT needs an established result and the matching profile switch, and is otherwise Needs Review. The eligibility projection the existing triage reads stays exactly the two geographic lists; the language component joins the input fingerprint only for language-assessable jobs (assessed facts or confirmed language facts) and holds the language assessment result, so jobs never assessed keep byte-identical fingerprints. Both fields are omitted from the evaluation subject (`fieldsExcludedFromEvaluatorSubject`); subjects are byte-identical to `d876351` (`tests/integration/evaluator-subject-regression.test.ts`).

## Normalized Opportunity and Evaluator Boundary

Core owns factual collection, normalization, persistence, and provenance. Domain modules decide how those facts affect recommendations.

The normalized Opportunity contract now supports factual fields including:

- salary minimum and maximum as stated;
- currency;
- original salary text;
- location and work arrangement;
- employment type, seniority (and its stated label), department (inert since October 26, 2026: not a user-facing field), and closing date;
- `residencyRequirement` (`US_REQUIRED`, `NON_US`, or Unknown);
- `residencyRegions` using supported country/subdivision/region codes.

Normalization never persists FX-converted salary amounts and never derives residency from currency, company headquarters, citizenship, work authorization, time zone, or ordinary city text. Missing or ambiguous information remains Unknown. Field provenance remains attached to normalized facts.

**Job-text fallback (Core Platform TDD §51, since v1.15).** Structured and user-stated values come first. When a source supplies none for an already-supported fact, Core's shared normalization (`readJobTextFacts` in `packages/normalization`) reads it from explicit statements in the posting's own text. That reader is one and the same for manual entry, every retrieval adapter and the browser extension, and adapters and the extension never parse these facts themselves. A page-based collector may add bounded neutral page context (the browser extension's `pageTitle`, and `pageText`: the job's own page content beside a structured description). Page context is read only through labelled values, with `pageContext:*` markers.
- **What it reads:** labelled lines and bounded job-specific constructions only.
- **Conflicts:** conflicting statements stay Unknown.
- **Provenance:** values are DETERMINISTIC with `rawText:*` markers, or `pageContext:page-title-company` for a company read from the page title.
- **Never:** it never overwrites a value and never infers a time zone from a place. A stated compensation range keeps its numbers whatever its basis, with `compensationBasis` (BASE / OTE; OTE wording takes precedence over a mention of base, and the description's statement of the same range as OTE also counts), in its original currency; whether an OTE range counts as base salary is evaluator policy (October 25, 2026; it previously never flattened OTE into base salary by leaving the bounds Unknown). Core preserves OTE numeric facts. Milestone 4 treats OTE-only compensation as Unknown for confirmed base-salary eligibility.
- **Currency (corrected October 27, 2026):** a recognized currency symbol is read directly as its currency ("$" US dollars, "€" euros, "£" pounds sterling, "₹" rupees, "¥" yen), with no geography or other context; a currency code or name the posting states ("$100,000 CAD", "Canadian dollars") takes precedence over the symbol (`parseCompensation`). *(Superseded: "Bare "$": USD only with clear U.S. evidence".)* An explicit country in a full location still settles an ambiguous region abbreviation for where the job is (`readLocationGeography`, used by the work-eligibility relevance layer).

**Final cross-source batch (October 27, 2026).** The same contract, completed from the final human retest:
- **Page metadata** is read with or without a colon ("Job type Full-Time"), each value checked as its kind, without layout separators, and with split ranges rejoined; colon-less labels are never read in the description.
- **Pay:** labelled regional tiers are a normalized fact (`Opportunity.compensationTiers`: label, amounts, currency each), shown as the Salary side by side; variable pay stated on its own is `bonus`; rounded and exact statements of one range agree; a stated annual equivalent of hourly pay is the range. Both new facts are withheld from the evaluator.
- **Location and arrangement:** an arrangement-only labelled location states the arrangement; a more precise labelled location replaces the source's; a default worldwide remote place never replaces a stated location.
- **Extension collection:** the posting's own heading over a careers-site title; microdata pay; the page's full description over a shortened structured copy; apply links in the job's own header or footer, with typographic apostrophes, one destination per address.

**Cross-source correction (October 26, 2026; Core Platform TDD §51, since v1.15).** One contract across every source; a source-specific reader only maps what a site exposes into these generic facts.
- **Remote-hiring geography:** `sourceFacts.remoteLocations` comes from JobPosting `applicantLocationRequirements` (extension), Wellfound's accepted remote locations and Himalayas' location restrictions. It makes a remote role's location "Remote (<places>)" and its eligible geography. An office in a remote posting's data is never the location.
- **Weaker readings:** a posting's statement that the remote role is based somewhere ("U.S.-based … remote role") reads as eligibility (`rawText:explicit-remote-base-statement`), and any explicit eligibility statement replaces it; an ordinary job or office location never sets eligibility. A posting's labelled location that contains the source's location and states more is the fuller statement of the same fact. One that names another place never replaces the source.
- **Compensation:** one range with its own OTE or breakdown detail is that range. Regional tiers, each labelled with its place or zone, have no single range, even over a source field; they are kept as the salary text with their labels, with their shared currency if they have one. The Salary field shows Unknown for them.
- **Other facts:** time-zone preferences are kept, and a Pacific-to-Eastern span is geography. A source's stated posting age is dated at day precision and marked. The stated seniority label is kept in `seniorityLabel`, withheld from the evaluator. A labelled requisition ID is read. Several stated arrangements ("Office or Remote", "Remote or Hybrid") are kept in `workArrangements`, in order, with `remoteStatus` null; one to four office days a week is hybrid. An approximate posting date is withheld from the evaluator subject.
- **Page context:** the extension sends it one visible item per line with every non-LinkedIn description. Core reads labelled values and whole metadata items (a salary, an employment type, an arrangement or cadence, a seniority label, a country list, a posting age) from it.
- **Extension collection:** JobPosting microdata, structured data without a description, the job's own container (never another job's `<article>`), other-jobs lists excluded, application page above `directApply`, and the LinkedIn criteria list and posted age.
- **Unchanged:** adapter content hashes, deduplication logic and the evaluator.

Work authorization is a normalized fact (October 25, 2026): the stated requirement and its countries, sponsorship, relocation and employer-of-record countries, for any country, never read as residency. What it means for the user is decided by a separate relevance layer (`workAuthorizationRelevance` in `packages/core/src/eligibility.ts`, with the user's `UserEligibility`), never by normalization and never as evaluator input. The application URL carries its basis in provenance on every path (`applicationUrlProvenance`), and the posting page counts as the application page only on explicit evidence.

Customer Success salary thresholds, affordability policy, and recommendation consequences remain inside `domains/customer-success`; they are not Core rules. With Customer Success Milestone 4 (`267124f` on `codex/evaluator-live-diagnostic`), the evaluator consumes salary minimum/maximum, currency, residency requirement, and residency regions. Work arrangement, seniority, department, employment type, and closing date remain withheld from the evaluator until separately adopted through a coordinated contract change.

**Branch state (historical; the release was integrated at `45d5fff` and accepted on December 5, 2026):** that release is not yet merged. On `claude/gallant-pasteur-y1ou3i`, `fieldsWithheldFromEvaluator` in `loadSubject()` still withholds all ten Task 7 fields; the five released fields are removed from that list (and its tests updated) at final branch combination.

**Compensation basis (October 25, 2026; Codex, uncommitted on `codex/evaluator-live-diagnostic`, not merged):** the evaluator side of the Feature 14B contract is complete there, as Hard Filters `cs-hard-filters-v3` and salary policy `cs-salary-policy-v3-ecb-2026-10-14`, with thresholds, prompts, models and routing unchanged.
- **Basis:** it consumes `compensationBasis` (exactly `BASE` | `OTE` | `null`). `BASE` and `null` are evaluated normally; `OTE` keeps its normalized bounds but makes salary eligibility Unknown unless separate base-salary evidence exists.
- **Currency:** it reads the currency Core normalized, keeps FX conversion internal and does not repeat Core's bare-"$" rule.
- **Residency:** residency selects the policy branch. Work-authorization facts and `UserEligibility` never reach it.
- **Integration:** it reads the basis through a temporary compatibility boundary, replaced by the native Core field at integration, when `compensationBasis` also leaves `fieldsWithheldFromEvaluator` here. Core's side is settled (Feature 14B v5): OTE wording takes precedence over a "base" mention in the same statement, and a source-stated range is `OTE` when the description states that same range as OTE (`onTargetStatementFor`), so an OTE range never reaches the evaluator as `null`.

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

Model routing is treated as an execution detail. It does not change the meaning of the domain schemas, stage outputs, evidence rules, Unknown handling, contradictions, or recommendation behavior.

The GPT-6 Luna routes for Company Alignment and Burnout Risk are implemented on `codex/evaluator-live-diagnostic`; `claude/gallant-pasteur-y1ou3i` keeps the earlier accepted GPT-5.6 Luna routes for both until final branch combination.

## Current Development Status

### Implemented / established

- shared Core evaluation framework and PostgreSQL-backed product foundation;
- background evaluation processing and persisted evaluation history;
- ordered Customer Success evaluation stages with evidence tracking, Unknown and contradiction handling, and structured semantic outputs and validation;
- deterministic recommendation logic;
- semantic usage and estimated-cost accounting;
- per-operation model routing;
- Customer Success results interface with bounded evaluation polling and status handling and safe rendering of untrusted job-description content;
- manual opportunity ingestion with raw-source preservation, deterministic normalization, and provenance;
- opportunity dashboard, search/sort/filter, lifecycle actions, evaluation history, profile/version management, AI usage/cost display, and budget controls;
- application tracker, complete after the Task 8 completion pass (`534a4c7`);
- setup and operations tooling, single-worker evaluation processing, honest queue states, and whole-product acceptance tests (original Task 9 work), complete after the Task 9 completion pass (October 16, 2026);
- deduplication with provenance retention for captured listings (an exact duplicate is added to the saved opportunity as another source; a possible duplicate is flagged and never merged), a serialized guard against paying twice for one listing, and normalized company names (Features 1–10 Gap Closure, `d573acf`);
- automated retrieval from the verified official API and feed sources (Greenhouse, Lever, Ashby, SmartRecruiters, Remote OK, We Work Remotely, Himalayas, Working Nomads): sources managed on `/sources` and disabled until enabled, title-only Customer Success role-family discovery, cross-source deduplication with employer-link preference, changed-listing observations, and no automatic evaluation (Feature 11A, `fad2341`);
- automated retrieval from the verified public/guest-endpoint and public-HTML sources (Workday career sites, the Workable job search, the Wellfound role page) through the same path; Welcome to the Jungle / Otta registered but not enabled (Feature 11B, `2a1d8c2`);
- source health and conservative retrieval: escalating backoff after source failures (capped at 7 days), a source's Retry-After honoured in full, any 5xx stopping a host for the run, no in-run retries or automatic disabling, derived health and freshness on `/sources`, Run now that cannot override a rate limit or requested wait, and read-only doctor warnings (Feature 12, `f10a02b`);
- posting history: listing coverage recorded before the title filter, removal confirmed only by complete boards (Greenhouse, Lever, Ashby; Workday and SmartRecruiters when their stated total is read exactly), a listing ledger per tracking-scope generation, reappearance, a "Posting history" section, a "No longer listed" dashboard badge, and evaluator-shaped facts withheld from the evaluator (Feature 13, `d1bf217`);
- persistent monthly AI budget ledger, atomic reservation/reconciliation, deferral/resume/cancel flow, warnings, and throughput/token limits;
- Task 7 normalized salary/currency/position/residency contract;
- Customer Success nine-stage evaluator plus deterministic Final Recommendation;
- Resume Match Optimization #2 and JD Reconstruction State2 accepted;
- *(The next three items are historical; superseded by the December 5, 2026 evaluator freeze: policy v5, integrated and accepted, with Organizational Maturity v8 and Burnout Risk v3.)*
- final routing policy locked (GPT-6 Luna routes on `codex/evaluator-live-diagnostic`; not yet merged);
- Customer Success Milestone 4 aligned to Task 7 salary/currency/residency facts at commit `267124f` on `codex/evaluator-live-diagnostic` (not yet merged), with the October 25 compensation-basis correction (`cs-hard-filters-v3`, `cs-salary-policy-v3-ecb-2026-10-14`) completed uncommitted on that branch's worktree;
- evaluator semantic-contract repairs of October 10–13 (`cs-jd-reconstruction-v7`, `cs-resume-match-v4`, `cs-organizational-maturity-v7`) on `codex/evaluator-live-diagnostic` (not yet merged; the main-product branch still runs `cs-jd-reconstruction-v3`, `cs-resume-match-v2` and `cs-organizational-maturity-v6`).

### In progress

- Extension Mode B, bounded results-page ingestion, is implemented after `e84c1cc` and verified offline. It is not yet committed or live-accepted.
  - "Save jobs on this page" reads up to 25 already-loaded cards with a self-contained reader (`apps/extension/src/results.ts`; no scroll, click, navigation or request) and posts a strict batch (`pageCaptureBatchSchema`, Core `page-capture.ts`) to `POST /api/extension/page-captures`.
  - The batch is staged in the additive `PageCaptureItem` work queue (migration `20261103090000_page_capture_item`). It is never a `RetrievalSource`, `RetrievedListing` or opportunity-less `SourceRecord`.
  - For a site with `detailVerified`, an isolated pass in the retrieval worker (`page-capture-acquisition.ts`) opens each job's page with the Feature 14A browser session (fresh, logged-out, sequential, paced, friction stop with a backoff of 24 hours or more) and runs the unchanged single-job reader (`extract.ts`) over it. It then builds the unchanged capture envelope and calls the unchanged `capturedListing()` and retrieval ingestion, so a batch job has Mode A's identity, `BROWSER_EXTENSION` provenance and `discoveredAt` = its first batch sighting.
  - Each new opportunity is handed once to `EvaluationService.requestEvaluation(id, {})`, whose existing pre-evaluator triage runs before any admission or spend.
  - A job whose page cannot be read stays Awaiting details. Progress is shown on `/extension/jobs`.
  - Extension experience (November 5, 2026; awaiting review):
    - the extension's UI is a Chrome side panel (`apps/extension/static/popup.html`, `src/popup.ts`, `src/panel-view.ts`) with Single Job and Batch Capture modes;
    - capture history is the additive `PageCaptureSession` (`database/src/page-capture-repository.ts` `listSessions` / `capturedJobs`), served to the panel by `GET /api/extension/page-captures/sessions[/<id>]`;
    - the app's two Extension destinations are Setup & Connection (`/extension`) and Captured Jobs (`/extension/jobs`);
    - single-job saves call `EvaluationService.assessTriage` (triage only, never admission).
  - **Worker failure classes (November 6, 2026; offline, awaiting closeout):** the acquisition pass classifies each job's ingestion failure (`classifyJobDatabaseFailure`): CONTENTION (55P03 lock timeout from the 20 s `lock_timeout` on the global capture lock, P2034, 40001, 40P01) requeues the job uncounted and ends the pass; PERMANENT (the job's own data refused) counts one attempt; TRANSIENT (P2028, connection, pool) is provisional (`lastReason` `DB_PENDING`, uncounted) until the next ingestion or `probeCaptureLock` decides: success counts it once by a conditional update, a second transient failure ends the pass with nothing counted; UNKNOWN is rethrown after releasing the claimed jobs. A job whose ingestion committed but whose item could not be marked or whose hand-off could not be recorded (`PageCaptureSavedError`) is never charged: it is requeued uncounted (SAVED_UNMARKED) or left added. A refresh's transient failure keeps it a refresh (`requeueUncounted`); proven its own, it ends REFRESH_FAILED. All capture-lock transactions share explicit options (15 s / 30 s). P2028 and 55P03 are transient for the retrieval worker loop only (`classifyRetrievalWorkerError`); the evaluation worker's `classifyWorkerError` is unchanged.
  - **No browser and refresh dates (November 8, 2026; offline, awaiting closeout):** a worker without a browser holds a server-browser site's queued jobs (`holdForBrowser`: `lastReason` `NO_BROWSER`, status QUEUED, unclaimed, uncounted); a worker with one releases them, including Awaiting-details `NO_BROWSER` jobs, before claiming (`releaseBrowserHold`). The shared page-capture ingestor dates a refresh by the read (`receivedAt` = now; a first read keeps the card's first sighting), so the new version's `discoveredAt`, `lastObservedAt` and the opportunity's `lastSeenAt` follow the read; the provenance view dates changes by the version's `createdAt`. An office-first posting with remote work only by exception reads as HYBRID with a `…:remote-by-exception` provenance row beside it (`formatArrangementWithExceptions`).
  - **Salary contract, D1 and capture parity (November 8, 2026; verified offline, approved and committed; D1 contract in Core Platform TDD v1.20, Section 51; live acceptance pending):**
    - **Salary label.** `packages/core/src/compensation-arrangement.ts` reads what a stated range is from the posting's own `salaryText` (and the stored `compensationBasis`). The kinds are:
      - OTE, only for explicit OTE or on-target wording;
      - TARGET_TOTAL, in the employer's terms, with the parts it names;
      - BASE, BASE_PLUS_VARIABLE, PLUS_VARIABLE and INCLUDES_VARIABLE.

      `formatSalary` (every Salary view) appends the label.
    - **Structured range linkage.** `statementsForRange` (job-text-facts) finds description statements of exactly the stated range. In the retrieved normalizer, one agreeing reading becomes `salaryText` (and its basis applies); disagreeing readings keep `salaryText` and set OTE when any is variable-inclusive. A stored OTE basis without wording shows no label.
    - **Internal basis.** The normalizer records every variable-inclusive total as basis OTE, so `evaluateSalaryPolicy` returns Unknown. The evaluator's input vocabulary is unchanged.
    - **D1.** `ingestRetrievedListing` handles an UNCHANGED browser-extension re-observation of the originating, current version as follows:
      - it calls `reprojectCurrentFacts(…, { correction: true })`, which writes only groups that are stated and differ (`sameFact`);
      - it skips user-corrected and other-listing-backed groups, and age-derived posting dates;
      - it calls `reprojectApplicationLink`;
      - it appends `sourceMetadata.normalizationCorrections` and returns `normalizationCorrected`.

      `reobservationEvent()` names the three events. Mode B records `REFRESHED:CORRECTED`, and the `job.ingested` diagnostics carry `reobservation` and `corrected`.

  - **LinkedIn Option A, script-disabled job pages (November 8, 2026; verified offline, approved and committed at `42a647c`; not live-tested):** a server-browser site's `detail.pageScripts` (`"run"` | `"skip"`, overridable by `PAGE_CAPTURE_<SITE>_PAGE_SCRIPTS`) is passed to `launchBrowserDriver`. With `"skip"` (LinkedIn), the context has JavaScript off and the route lets only the main-frame document `navigate()` requested leave the browser; its HTTP redirects are followed, and every other request is aborted (`blockedbyclient`). Each navigation reports `BrowserRequestCounts` (document requests incl. redirect hops, redirects, sent, refused, refused by type), carried on `BrowserPage` and on every `AdapterError` the session raises; the acquisition writes them to its events, the page evidence and the pass result, and `retrievalSummary` (evidence package) totals them. A scriptless read without a title and a description of at least 200 characters is never ingested (`scriptlessPageIncomplete`; the 200-character minimum is a heuristic, so an unusually short legitimate posting can be refused, visibly): a lone one is the job's attempt (`INCOMPLETE_PAGE`), two in a row defer the site's queued jobs an hour, uncounted. Extraction, mapping, normalization, restriction classification and recovery are unchanged; feature 14's sources keep scripts on, and WTTJ (extension tabs) is not affected.
  - **November 9 LinkedIn corrections (November 10, 2026; verified offline, approved and committed at `eaf1cdf`; contract in Core Platform TDD v1.21):**
    - One reader (`extract.ts`) and one normalizer serve Single Capture and Mode B. LinkedIn's page decides the branch (JobPosting structured data, or the job page).
    - `htmlText` reads an escaped structured description once more as HTML, only when the first parse holds no element and its text is markup, so both branches give the same description and content hash.
    - `job-text-facts.ts` reads weekly office frequencies and role-level hybrid requirements (`roleHybridRequirement`) and never company prose.
    - Core `listingExpiryValidThroughSites` (LinkedIn, WTTJ, Otta) keeps validThrough out of the closing date.
    - `reprojectCurrentFacts` retracts, on a browser-extension re-observation, a closing date backed by the same listing's `source.closingDate` on such a site (`listing-expiry:source.closingDate`).
    - `pageReaderRevision` is 2, with no refresh minimum raised.
  - **Capture-transaction timing, statement timeout and bounded retry (P2028 fixes F1–F4, November 9, 2026; verified offline, approved and committed; the November 9 P2028's root cause is not identified, and these make its next occurrence diagnosable):**
    - `database/src/capture-timing.ts` keeps an AsyncLocalStorage recorder, outside the transaction, which the Mode B worker opens per ingestion attempt (`observeIngestion`). `captureLockTransaction` runs all four capture-lock transactions and records fixed-name step timings: `connect-begin`, `capture-lock`, `statement-timeout`, each body step, and `commit`. A failure records the step in flight, or a commit outcome of `unknown` when the body had ended.
    - Once the lock is held, the transaction sets `statement_timeout` locally to min(10 s, remaining − 2 s), at least 1 s. Lock waits keep `lock_timeout` (55P03, contention). `isCaptureStatementTimeout` makes such a 57014 transient for the retrieval worker only.
    - The acquisition retries a transient `ingestRetrievedListing` failure once after 2 s with the same capture: 1 per job, 3 per pass, none while a job is `DB_PENDING` or after a failed retry. Otherwise the provisional accounting is unchanged.
    - An uncertain first commit is resolved by the read-only `describeCaptureOutcome` (`resolveUncertainCommit`), never by an UNCHANGED outcome alone.
    - Parsed JSDOM windows are closed after reading (`closeParsedPage`; also on friction in `browser.ts`).
  - **Continuous Mode B (November 15, 2026; committed `05cb9c6`):** each site's `continuation` in Core's registry (`show-more`: button and end-marker selectors; `pages`: page parameter and pagination selectors) with `pageCaptureSearchIdentity` (origin, path and non-volatile parameters). The extension's `continuous-capture.ts` runs one bounded step at a time under a 60 s lease from `chrome.storage.local["continuousCapture"]` (tab check with `expectedNavigation`, settle the batch in flight through the session's `settled`/`items`/`queuedTabItems`, submit with the optional envelope `continuous {runId, batchNumber}`, finish, discover through the read-only `POST /api/extension/page-captures/selection`, which uses staging's own `classifyPageCaptureCard`). Page functions: `readResultCards` (`excludeKeys`, `continuous`), `advanceResults` and `describeResultsPage` (`continuation.ts`); results pages are classified RENDERED, LAST_PAGE_EVIDENCE, RESTRICTED or UNCERTAIN (`classifyResultsPage`). Every write carries a revision: a step's copy yields to any newer write except the user's Stop, which it merges. A 30 s alarm resumes the run after the service worker stops.
  - **Historical duplicate investigation (November 24, 2026; committed):** `readDuplicateHistory` (`apps/web/src/server/duplicate-history-diagnostic.ts`) reads every `DuplicateReference` and both sides' facts and source records in read-only transactions, the stored engine identity (`opportunityIdentity`) and, in memory, the identity from the facts version re-normalized (`renormalizeStoredSourceVersion`). `comparePair` computes identifier, spelling, location, salary, employment-type and description-shingle comparisons plus `compareListings` verdicts; `classifyPair` applies the identifier-first rules; `sameVacancyClusters` groups same-posting pairs; `periodOf` maps a capture day to the dated `documentedChanges` table. CLI `duplicate-history-cli.ts` (`pnpm duplicates:history`).
  - **NEEDS_REVIEW diagnostic (November 24, 2026; committed):** `readNeedsReviewCases` (`apps/web/src/server/needs-review-diagnostic.ts`) reads effective NEEDS_REVIEW triage rows, stored facts (`triageFactsOf`, the triage loader's conversions), every source version (`readStoredSourceVersion`) and duplicate references with their stored `DuplicateEvidence`, all in read-only transactions. `analyzeNeedsReview` re-triages the stored facts and each version's in-memory `renormalizeStoredSourceVersion` result with `triageCustomerSuccessOpportunity`, then classifies each reason (`reasonInfo` catalog: family and missing / present-undecided / configuration; field signals over `versionText`; `minimumEvidenceCharacters` 400) and each duplicate (`pairClassOf`). CLI `needs-review-diagnostic-cli.ts` (`pnpm triage:review-diagnostic`).
  - **Triage-only backfill (November 24, 2026; committed):** `runTriageBackfill` (`apps/web/src/server/triage-backfill.ts`) classifies every opportunity with the audit's `backfillClassOf` from `readTriageCoverage` (read-only transaction; optional `opportunityId` filter for the recheck). Dry run returns the classes and candidates. Apply requires `expectedCandidates` equal to the current candidate count; per candidate it re-reads the row, requires CANDIDATE, the same active profile and no triage record (`getTriage`), then calls `EvaluationService.assessTriage`; `EvaluationApiError` → `UNAVAILABLE:<code>`, anything else → `FAILED`, and the loop continues. CLI `triage-backfill-cli.ts` (`pnpm triage:backfill`) checks `--database` against `DATABASE_URL`.
  - **Automatic triage after ingestion and processing status (November 23, 2026; committed `eaa0297`):**
    - `createAutomaticTriage` (`apps/web/src/server/automatic-triage.ts`): after `ingest`, CREATED, and CHANGED with no `PreEvaluatorTriage` row, call `EvaluationService.assessTriage` (active profile, `triageGate.assess`, upsert that keeps `manualDecision`); ATTACHED and UNCHANGED never. Never throws: `NO_PROFILE`, `UNAVAILABLE` (an `EvaluationApiError` code) and `FAILED` are results. `countAutomaticTriage` fills `RetrievalRunCounts.triage`. Wired as the retrieval worker's optional `triage` dependency (`retrieval-worker-cli.ts`); no admission, budget, queue or provider call. Mode B keeps `evaluationHandoff` (triage then admission); its `alreadyHandled` is true for an open deferral, any evaluation, or an effective Needs review / Reject triage, and false for an EVALUATE triage alone.
    - `processingStatusOf` (`apps/web/src/components/processing-status.ts`) derives the triage, evaluation (`evaluationStageOf`: active evaluation over open deferral) and recommendation stages and a summary from stored records. `OpportunityListItem.triage` comes from a LEFT JOIN on `PreEvaluatorTriage` (effective outcome `COALESCE(manualDecision, outcome)`). `ProcessingBreakdown` (`processing-breakdown.tsx`, `duplicateStageOf`) renders inside `EvaluationExperience` from its live status plus the page's capture and duplicate facts.
  - **Universal target job titles and opportunity management (November 22, 2026; committed `eaa0297`):**
    - `createTitlePolicy` (`packages/core/src/title-policy.ts`): normalized whole-word phrases (accents, case, `&` as "and", punctuation, plural folding), most specific match wins (an excluded pattern needs at least as many words as the accepted one it beats), missing titles never accepted, seniority never filtered. Defaults in `domains/customer-success/src/discovery/title-policy-defaults.ts`; the saved `TitlePolicySetting` row (Profile page, `/api/title-policy`) replaces them. `createTitlePolicyLoader` (`apps/web/src/server/title-policy-service.ts`) reads it per run, pass or request.
    - Configured sources: `retrieval-worker.ts` builds `keepTitle` from the policy per run and counts `skippedByTitle` / `missingTitle` / `deletedByUser` in `RetrievalRunCounts`. The LinkedIn adapter stores `RetrievedListing.title` for discovered IDs, re-checks pending IDs against it (legacy rows without a title wait until seen again) and re-checks the job page's title.
    - Mode B: `createPageCaptureService` (`titlePolicy`, `isDeletedCard`) skips off-title and tombstoned cards before `stageBatch` (outcome `SKIPPED`, counts `outsideTitles` / `deletedByUser`); `selection()` takes optional card titles and answers `OUTSIDE_TARGET_TITLES` / `DELETED`. Items queued earlier become `SKIPPED` (`OUTSIDE_TARGET_TITLES` / `MISSING_TITLE`) at worker claim and tab start (`itemsSkippedByTitle`, `skipItems`); `SKIPPED` is settled and stageable again. `PageCaptureItem.titleOverride` (single-pass ticks) bypasses the title checks and the post-ingest net.
    - Extension: continuous `discover()` sends titles and treats `OUTSIDE_TARGET_TITLES` as handled (seen for progress, never buffered; `totals.outsideTitles`). The popup marks off-title cards unticked and sends ticked ones with `titleOverride`.
    - Lifecycle: `REACTIVATE` (to the evaluation-derived system state), SAVE also from Dismissed/Archived, DISMISS also from Archived; `opportunityMoveOptions` and `moveChoices`; `createOpportunityMoveService` (`/api/opportunities/[id]/move`, `/api/opportunities/bulk/move`) applies each move through `applyLifecycleActionGuarded`. `lifecycleActionGuard` refuses REACTIVATE/SAVE away from a submitted application.
    - Deletion: `PrismaOpportunityDeletionRepository.deleteDismissed` (row lock; `REJECTED_BY_USER` only; refuses application history and open evaluation work) copies attempts to `RetainedEvaluationUsage` and live admissions to `RetainedEvaluationAdmission`, records SHA-256 fingerprints in `DeletedOpportunityTombstone`, clears its source records' content, removes its page-capture items, then deletes the opportunity (existing cascades). `budget-repository.ts` reads usage through `accountedAttempts` / `accountedAdmissions` (live plus retained); `usage-summary-repository.ts` adds retained rows. Manual capture clears matching tombstones.
  - **Mode B acceptance follow-up (November 18, 2026; committed `e881b4c`):**
    - The continuous reader returns `pageJobs` (raw job links, distinct jobs whose cards are not readable yet, jobs only in excluded areas).
    - `loadMore()` counts a job the run has not seen (handled, buffered or unread) as progress. It stops after 3 loads with no new link or job, or 10 that bring only repeated jobs, each followed by one 60 s recheck.
    - The completion check (`unreadableCheck`) re-reads unread jobs at 2, 5, 10 and 30 s and ends STOPPED_UNCONFIRMED when any remain.
    - The shared page-capture ingestor (`createPageCaptureIngestor`) checks the job's title with `createTitleMatcher(discovery.titleTerms)` before `handOff`; outside every family, it records `handoffOutcome = NOT_SENT:OUTSIDE_ROLE_FAMILIES` and requests no evaluation.
    - `page-capture:verify` reads with `pageCaptureDetailPageScripts(site, process.env)` (the worker's setting) and, with `--raw-dir`, keeps `servedHtml` and `applyEvidence()` per page (`pageCaptureVerifyApplyEvidence`).
  - **Arrangement precedence (November 15, 2026; committed `05cb9c6`):** `readJobTextFacts` sorts arrangement candidates into ROLE, TITLE (`titleArrangement`) and GENERAL tiers and decides by the first non-empty tier (`agreed()` inside it). `baseAndOnTargetStatements` lets `retrieved.ts` replace a board range without basis by the employer's stated base when an OTE equal to its maximum is also stated.
  - **Worker diagnostics and failure evidence (November 6, 2026; offline, awaiting closeout):** `apps/web/src/server/worker-diagnostics.ts` appends sanitized JSON-line events (worker lifecycle, lock, recovery, back-offs, crash; per pass the claimed jobs, each read, ingestion, failure with stage, class, decision, transaction settings and Prisma's fixed P2028 form, hand-off, probe, stop) to a local file outside the repository (`RETRIEVAL_WORKER_LOG_DIR`, default `~/.ai-job-assistant/diagnostics`; 0700/0600; 30-day retention). `page-capture-evidence.ts` keeps, only when `PAGE_CAPTURE_EVIDENCE_DIR` is set, each read page (rendered and as served) with its apply-link evidence and route. `diagnostics-package.ts` (`pnpm diagnostics:package`) assembles a read-only evidence package from a test or acceptance database. The browser driver returns the served HTML (`servedHtml`) from the same response; for LinkedIn the acquisition reads the employer apply link from it when the rendered page has none (precedence: rendered employer link, served employer link, labelled listing fallback). Capture and retrieval-run transactions carry their names on errors (`database/src/transaction-diagnostics.ts`). All three refuse any folder inside a Git checkout (resolved through links), keep files 0600 and folders 0700, and redact secrets from every logged string; `pnpm diagnostics:cleanup` applies retention on demand.
  - **Refresh contract:** captures carry `readerRevision` (stored with `readQuality` in `sourceMetadata.capture`). At intake a saved job is queued to be read again (`REFRESHING`, `lastReason` `REFRESH:<n>`) only per the site's `refresh` policy (outdated revision; incomplete after 24 h, max 3; stale after 14 days), never while stopped, dismissed or twice per batch. A refresh ingests onto the same opportunity, is never handed off again and restores the job (`REFRESH_UNAVAILABLE` / `_DEFERRED` / `_FAILED` / `_STOPPED`) when it ends without a read. A restriction met during refreshes keeps the stop on the restored items (REFRESH_DEFERRED with `nextAttemptAt`, read by `siteStoppedUntil`). Eligibility uses the latest read's own time, revision and quality: the stored capture, or a later unchanged read recorded as `sourceMetadata.lastRead`. Browser-extension re-observations re-project by field group: observed values update, unobserved values keep their provenance, a partial salary never overwrites saved amounts, and only `explicit-withdrawal:<closingDate|salary|workArrangement>` provenance (the posting's own words, `withdrawal.ts`) clears.
  - LinkedIn is `cardVerified`/`detailVerified: true` since November 4, 2026 (F0 5/5; P1 PASS 5/5), not complete until its targeted end-to-end acceptance. Welcome to the Jungle / Otta stays `false` (P1 BLOCKED by HTTP 403; P3 unsupported). P2, sequential background tabs triggered by the single Save action, is implemented and verified offline (November 4, 2026; awaiting review and live acceptance), so its Mode B is not complete. P2 runs in the extension's service worker (`apps/extension/src/tab-acquisition.ts`): the server never fetches the site, and the worker skips any site whose mechanism is not `server-browser`. Each job's page is reported to `apps/web/src/server/page-capture-tabs.ts`, identity-checked, and ingested through the same `createPageCaptureIngestor` path the LinkedIn worker uses. Until acceptance WTTJ is enabled only by `PAGE_CAPTURE_ACCEPTANCE_SITES`. *(Earlier, November 4: "is the chosen mechanism and is not yet implemented".)*
- Feature 18, Company Intelligence, is complete (implemented, verified and accepted October 31, 2026): read-only company view on `/companies` (a top-level Companies entry after Market) and `/companies/[id]`: companies grouped by exact normalized name (different legal entities or brands stay separate), observed postings by the month first seen (never "hires"), Feature 13 listing state and reposts plus relisting under a new listing ID with the same requisition, recurring role groups kept apart from reposts, work arrangement and hiring regions (no "remote-friendly" label), your applications there with the Feature 17 outcomes and tracker-dated timing (observed listing duration and process timing instead of "hiring speed"), and company type from evaluated roles; no score, ranking or label; no migration (Core AI Framework PRD v1.18, Customer Success PRD v1.16, Core Platform TDD v1.19, Customer Success TDD v1.16). It completes main-product features 1–18.
- Feature 17, Personal Job-Search Analytics, is complete (implemented, verified and accepted October 31, 2026): read-only personal view on `/my-search` (a top-level My search entry): applications by application date with the Feature 15 outcome rules, offer rates that exclude processes still in progress, the recommendation at application credited only when timing shows it came first, what the evaluator said beside what actually happened by title group, recurring Genuine Gaps by category and exact wording within one profile and Resume Match version, outcomes by first-discovering source and company type, and where applications are not progressing; no accuracy metric; no migration (Core AI Framework PRD v1.17, Customer Success PRD v1.15, Core Platform TDD v1.18, Customer Success TDD v1.15).
- Feature 16, Job-Market Analytics, is complete (implemented, verified and accepted October 31, 2026): read-only market view on `/market` (a top-level Market entry): each job counted once by the date it was first seen, jobs first discovered by automated retrieval by default with an "All collected" view and its selection-bias note, salary per stated currency and basis with tiered pay listed apart and unknown-currency amounts in coverage only, title groups from the Customer Success discovery terms, job location, hiring eligibility and work arrangement kept apart, stated seniority, and the requirements, customer segment and recommendation mix of evaluated jobs with coverage; no migration (Core AI Framework PRD v1.16, Customer Success PRD v1.14, Core Platform TDD v1.17, Customer Success TDD v1.14).
- Feature 15, Source Intelligence, is complete (implemented, verified and accepted October 31, 2026): read-only per-source evidence on `/sources/insights` (part of Sources) and a drill-down per source, with first-discovery credit and every other source as presence, useful jobs = Apply or Review over completed evaluations only, budget and usage-limit waits and other unevaluated states never counted against a source, outcomes counted once with a 30-day maturity rule, cost per useful job, geography and employer-ATS coverage, Feature 12 reliability and sample-size labels; no migration, no verdicts. Architecture: a pure Core module (`packages/core/src/source-intelligence.ts`) over facts from one read-only repository (`PrismaSourceIntelligenceRepository`), the shared known-site table in Core (`known-sites.ts`), and no evaluator, deduplication or schema change. Automated database tests now refuse any non-`_test` database.
- Feature 14B, the browser-extension companion, is complete: committed `e6bacc6` (October 20, 2026), live acceptance passed October 29, 2026 (`2ccdc7f`), completing Feature 14. It is a source-collection boundary only: captures enter retrieval ingestion with `BROWSER_EXTENSION` provenance, and evaluation is only ever the user's explicit request through the existing path. *(Earlier: "is committed … and stays open (Feature 14 is not complete until it is accepted).")*
- Feature 14A is complete (`dd77d29`, accepted October 20, 2026; LinkedIn stays unverified and disabled after its local adapter check met HTTP 429 on a job page): a reusable browser-assisted runner (a fresh logged-out Playwright/Chromium context per run, navigation only, sequential at least 5 seconds apart, page budgets, timeouts and a page-size limit, a stop with no further request on any 403, 429, 999, sign-in wall, authwall, checkpoint, CAPTCHA, challenge or account cookie, handed to Feature 12 backoff); the LinkedIn adapter for public, logged-out job search and job pages, with separate discovery and detail budgets and a pending queue of discovered matches kept in the `RetrievedListing` ledger (unverified: the Claude cloud check met HTTP 429 and an anti-bot interstitial and stopped as designed; a local logged-out browser check loaded normal public results, and the exact adapter's local check discovered 60 public jobs, then the first job page answered HTTP 429, so the source stays unverified and disabled); We Work Remotely on its all-jobs RSS feed; Wellfound at 12 seconds between requests; Welcome to the Jungle / Otta is reclassified as public logged-out webpage retrieval (no public jobs API) and stays an unverified candidate: its tested public surfaces expose no usable job records (the search page has no listings; the company jobs page, reachable logged out from a local browser though the Claude cloud browser got a CloudFront 403, renders only a job count and "no jobs found"). No migration. The browser-extension companion is Feature 14B, not part of 14A.
- Feature 13 is complete (`d1bf217`, October 19, 2026): pre-title-filter listing coverage, the removal-capable source matrix with exact stated totals, the `RetrievedListing` ledger with opaque tracking-scope generations and a HISTORICAL baseline, the removal and reappearance rules, posting-history facts withheld from the evaluator, and the opportunity-page and dashboard display.
- Feature 12 is complete (`f10a02b`, October 18, 2026): the `SERVER_ERROR` code and a host stop after any 5xx, Retry-After on the transport, one backoff gate per source (`RetrievalSource.nextEligibleAt`, with `RetrievalRun.retryAfterUntil`), derived source health, Run now's gate rules and doctor warnings. Listing expiry/removal detection moved to feature 13.
- Feature 11B is complete (`2a1d8c2`, October 18, 2026): the Workday, Workable and Wellfound adapters, a JSON POST transport method and source-specific request intervals and page caps; Welcome to the Jungle / Otta registered but unverified.
- Feature 11A is complete (`fad2341`, October 18, 2026): the collection framework, eight verified official API/feed adapters, the retrieval worker and `/sources`, title-only role-family discovery, cross-source deduplication (`core-dedup-v2`), canonical-link precedence and changed-listing observations.
- The Features 1–10 Gap Closure is complete (`d573acf`, October 17, 2026).
- The features 1–10 gap audit, Task 8, Task 9 and the post-Task-9 versioned PRD/TDD/Semantic Evaluation Playbook update are complete (Core AI Framework PRD v1.5, Customer Success PRD v1.4, Core Platform TDD v1.6, Customer Success TDD v1.4, Semantic Evaluation Playbook v1.3).

### Main-product work still required before final acceptance

- source intelligence (feature 15, complete October 31, 2026);
- job-market analytics (feature 16, complete October 31, 2026);
- personal job-search analytics (feature 17, complete October 31, 2026);
- company intelligence (complete, October 31, 2026);
- only after all main-product features 1–18 are complete: deliberate evaluator/product integration, full isolated verification, evaluator freeze, and merge.

### Later add-ons only

- company watchlists;
- proactive notifications/follow-ups;
- calendar integration;
- email integration;
- application-assistance features such as resume tailoring, cover letters, application questions, interview preparation, and learning recommendations.

Beyond these add-ons, additional domain assistants remain planned on the same Core platform.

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
- **Testing:** Vitest / Jest + Playwright
- **Browser-assisted retrieval:** Playwright (`playwright-core`) driving headless Chromium, logged out, retrieval worker only (feature 14)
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

The following repository documentation also exists (paths are listed in the "Documentation Locations" table in `AGENTS.md`):

- Milestones 1–10;
- current product status;
- evaluator status;
- development plan;
- active workstreams;
- current progress;
- future agent handoffs.

## Development Priorities

The current development order is:

1. keep the evaluator stable and make only demonstrated evaluator-sensitive corrections;
2. the Task 1–9 product completion pass is complete (Task 8 and Task 9 complete); the post-Task-9 versioned PRD/TDD/Semantic Evaluation Playbook update is complete; the features 1–10 gap audit, the Features 1–10 Gap Closure, Feature 11A, Feature 11B and Feature 12 are complete, Feature 12, Feature 13 and Feature 14 (14A and 14B) are complete, and Feature 15 (Source Intelligence) is complete;
3. build any still-missing main-product features through feature 18, including retrieval and analytics/intelligence;
4. only after features 1–18: deliberate evaluator/product integration, full isolated verification, evaluator freeze, and merge;
5. add features 19–23 later.

The retrieval layer must feed the existing evaluator rather than redesign it. The browser extension (Feature 14B) is a companion client to the same backend/data/evaluator/dashboard, not a separate product.

## Local Development

The repository-root `README.md` ("Local Development") is the authoritative operator guide for prerequisites, first-time setup, environment variables, normal startup (the web app and exactly one worker), test-only setup and the deterministic test workflow, worker/queue behavior, troubleshooting, and health checks.

Use the repository scripts documented there, including `pnpm app:setup` for setup and `pnpm app:doctor` for the read-only environment/health diagnostic. Do not duplicate machine-specific WSL paths or credentials in this architecture document.

Testing rules:

- unit tests may use deterministic/fake transports;
- DB-backed integration/E2E work must use the designated isolated test database/environment;
- never use, reset, seed, migrate, clean up, or otherwise modify the normal application database for experiments or tests without explicit authorization;
- real semantic evaluations can incur provider charges and require explicit authorization for paid diagnostic/acceptance work.

Operational notes:

- Playwright starts its own Next.js dev server **unless one is already running on port 3000** (`reuseExistingServer` outside CI); stop your own `pnpm dev` before E2E runs.
- Migrations are applied with `pnpm db:migrate` (`prisma migrate deploy`); `pnpm db:verify-migrations` checks a clean apply against a temporary database.
- No machine-specific paths are required (earlier notes referenced a personal WSL path).

### Historical development-environment notes (Windows/WSL, August 2026)

Restored from the earlier version of this document (removed in the Task 9 operations update on October 7, 2026). These are permanent implementation lessons, not setup requirements. The personal WSL path from the original notes is intentionally omitted.

- Development was performed through Ubuntu/WSL against a Windows-mounted repository.
- WSL is not established as a repository requirement.
- The worker was corrected to use an async `main()` rather than top-level `await`, allowing it to load under the project’s Node.js 24, Windows, pnpm, and `tsx` configuration.
- A machine-specific Node.js 24/`tsx` error was occasionally encountered with temporary one-off test harnesses:

```text
uv_os_get_passwd returned ENOMEM
```

This was handled with a temporary preload workaround. It has not been established as a requirement for the normal web or worker commands and should not be presented as standard setup.

- Playwright previously timed out while launching its web server. The current configuration fixes this by launching Next.js directly from `apps/web` on `127.0.0.1`. Do not reintroduce the old `pnpm dev` Playwright child-process configuration without retesting it.
- Run shell commands on separate lines. Combining commands accidentally produced invalid commands such as `HEADgit` and `statusgit`.

## Repository Structure

```text
apps/
  web/                 Next.js application and server-side worker/API code
  extension/           Browser-extension companion (Feature 14B; Manifest V3, loaded unpacked)

database/
  prisma/              Prisma schema and migrations
  src/                 PostgreSQL repositories and database client

domains/
  customer-success/    Customer Success schemas, extraction and evaluation logic

packages/
  core/                Domain-neutral opportunity and platform contracts
  evaluation/          Evaluation runner, stages and semantic executor
  evidence/            Evidence contracts
  normalization/       Opportunity normalization
  shared/              Environment and shared server configuration
  discovery/           Collection framework and source adapters (features 11A and 11B; feature 12 stop rules; feature 13 listing coverage; feature 14 browser session and LinkedIn)
  browser-retrieval/   Logged-out Playwright/Chromium driver for browser-assisted sources (feature 14; retrieval worker only)
  deduplication/       Domain-neutral deduplication package

tests/
  unit/
  integration/
  e2e/
```

### Additional architecture notes

- This is a private pnpm monorepo.
- Core remains domain-neutral; Customer Success rules live under `domains/customer-success`.
- Manual opportunities are normalized and persisted in PostgreSQL.
- Retrieved listings (features 11A and 11B) are collected by the single retrieval worker from sources enabled on `/sources`, through an injectable transport with politeness and size limits; feature 12 adds a backoff gate per source, written with each run's outcome, and source health derived from run history (`packages/core/src/retrieval-health.ts`); feature 13 records each listing's sightings, confirmed removal and reappearance in `RetrievedListing` and derives posting-history facts (`packages/core/src/posting-history.ts`), which are not passed to the evaluator; feature 14 adds a fresh logged-out browser per run for browser-assisted sources (LinkedIn) and keeps their discovered-but-not-yet-read matches as pending ledger rows. They are normalized and deduplicated in the same capture transaction as manual captures and arrive unevaluated.
- Evaluation tasks are stored in PostgreSQL and processed by the background worker.
- Semantic results use strict structured outputs, schema validation, evidence-reference validation, Unknown preservation, contradiction preservation, and bounded retry/call budgets.
- Provider calls and retries persist model, prompt version, token usage, pricing version, estimated cost, status, and duration.
- Production supports per-operation model routing with no automatic Luna-to-Terra fallback.
- Current routing (policy v5, November 30, 2026) uses GPT-6.1 Terra for JD Reconstruction and Resume Match; GPT-5.6 Luna for Job Evaluation, Organizational Maturity, Alex Fit, and Opportunity Priority; and GPT-6 Luna for Company Alignment and Burnout Risk (the GPT-6 Luna routes are on `codex/evaluator-live-diagnostic` until final integration).
- Ghost Job Risk remains deterministic `UNKNOWN` when objective posting-history evidence is unavailable.
- Final Apply/Review/Skip recommendation logic is deterministic.
- Unit tests and normal fake-provider integration flows do not require live OpenAI calls.
- Real evaluations can incur API charges and send the configured job description, company/opportunity data, profile-derived evidence, preferences, and intermediate stage results to OpenAI.


### Source retrieval methods (feature 14)

Each source uses the least intrusive method that works. The labels below describe how a source is read, not a claim about any source's terms; the adapter's own `retrievalType` keeps the established categories (for example `PUBLIC_GUEST_INTERNAL_ENDPOINT` for Workday and Workable).

| Method | Sources | Notes |
| --- | --- | --- |
| Official API or feed | Greenhouse, Lever, Ashby, SmartRecruiters, Himalayas, Remote OK, We Work Remotely, Adzuna | We Work Remotely: the all-jobs RSS feed (`remote-jobs.rss`) with the local title filter; Adzuna only once credentials exist and it is verified (disabled) |
| Public feed | Working Nomads | The public `exposed_jobs` JSON feed (labelled an official public feed in code); the site's internal `/jobsapi/_search` is not used, intercepted or replayed |
| Public structured data, no browser | Workday, Workable | Workday tenant career-site JSON; Workable's anonymous search JSON (not its large XML feed) |
| Public data embedded in a webpage | Wellfound | The role page's embedded state; at least 12 seconds between requests, sequential |
| Browser-assisted, public and logged-out | LinkedIn | Fresh logged-out Chromium context per run; navigation only; stops on any access friction; a sign-in modal over visible results is not a block; unverified and disabled (the Claude cloud check met HTTP 429 and an anti-bot interstitial; the local adapter check discovered public jobs, then a job page answered HTTP 429) |
| Public logged-out webpage (candidate) | Welcome to the Jungle / Otta | No public jobs API; unverified: the search page has no listings in its HTML; the company jobs page needs JavaScript and, rendered in a local browser, showed a job count but no job records; the Claude cloud browser got a CloudFront 403 (environment-specific) |
| Browser extension, on request (Feature 14B, accepted) | any job page the user is viewing and chooses to save | the user's own page view only; structured data, LinkedIn job-detail areas, the selection, or main content; same backend, data, evaluator and dashboard |
| Browser extension, results page (Mode B; not yet end-to-end accepted) | up to 25 already-loaded cards on a LinkedIn results page (enabled); Welcome to the Jungle / Otta not offered by default (P1 blocked by HTTP 403, P3 unsupported; P2 background tabs in Alex's Chrome implemented offline, not live-accepted) | the user's own loaded page only; details then read by LinkedIn's verified logged-out mechanism with the unchanged single-job reader (job pages with JavaScript off, document only, since Option A; `PAGE_CAPTURE_LINKEDIN_PAGE_SCRIPTS=run` reverts); staged in `PageCaptureItem`; ingested like Mode A; handed to the existing triage-gated evaluation request |

No adapter reads `robots.txt`; the conservative cadence, page caps, stop rules and Feature 12 backoff are the politeness controls today.

## Project Status

**Active development**

Main-product features 1–18 and the final Customer Success evaluator/product integration are complete on `integration/final-evaluator-product`; `45d5fff` is the preserved pre-triage baseline. The product-side pre-evaluator triage boundary described above is the separate `5ac3c9d` enhancement. Next is the Milestones 1–10 historical integrity audit. Features 19–23 and final live/provider acceptance remain later, separately authorized work.
