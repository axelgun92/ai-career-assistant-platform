# Product Status

## Current release gate (December 5, 2026)

Evaluator accepted and frozen; final product integration testing is underway, including the separate source-specific normalization investigation; its final acceptance is pending. The Customer Success evaluator passed technical and semantic acceptance in three individual cases and the full two-job bulk path. No further evaluator acceptance or paid tests are required. Continue the final integrated product workflow, with separate authorization for each live or paid step, not new features or scorer changes. See [Evaluator Status](EVALUATOR_STATUS.md#22-final-evaluator-baseline-and-acceptance-december-5-2026).

**Project:** AI Career Platform / AI Job Assistant  
**Primary implemented domain:** Customer Success  
**Status:** Evaluator accepted and frozen December 5, 2026; final product integration testing underway (see the opening paragraph). Running history of earlier statuses: active development; pre-evaluator triage complete; extension Mode B committed, LinkedIn enabled (awaiting end-to-end acceptance), Welcome to the Jungle / Otta P2 committed (awaiting live acceptance; not complete); workstreams C–E and Workstream B capture correctness committed; Workstream B Mode B live-round fixes (worker resilience, selective re-observation, evidence-based updates, LinkedIn listing fallback, residency exclusions, country salary tiers) and every E4-independent gap implemented and verified offline; committed as `58ef504`; Mode B Rev 3 final review committed as `4847751`; **WTTJ Mode B Rev 3 accepted by Alex in the November 7 live round**; LinkedIn Mode B not yet accepted (three jobs read, then LinkedIn answered HTTP 429 to its fourth logged-out page in five minutes); the November 7 follow-up fixes (no Retry per job when the worker has no browser; TENEX.AI Hybrid with remote only by exception; Nearmap Remote within the continental U.S.; Thomson Reuters target total cash; WTTJ refresh dates) implemented, verified offline and approved (not LinkedIn acceptance); a controlled LinkedIn live round pending separate authorization; **November 15: normalization fixes F1–F7 and continuous Mode B (LinkedIn and Welcome to the Jungle) implemented and verified offline on top of `eacf5c2`, live-accepted November 17–18 (LinkedIn after one Resume) and committed as `05cb9c6`; the November 18 follow-up (bounded LinkedIn loading, Mode B role-family title check, apply-link evidence) committed as `e881b4c`**; **November 22: universal pre-capture target job titles and opportunity management (Move to, bulk actions, Dismissed restore and permanent deletion) implemented and verified offline on top of `85727dd`, approved and committed as `eaa0297`**; **November 23: automatic triage of configured-source jobs after ingestion and processing-status visibility (dashboard triage badge and summary, opportunity-page breakdown) implemented and verified offline, approved and committed with it as `eaa0297`; next: the read-only triage coverage audit of Alex's opportunities, then a separate backfill decision**; **November 25: Feature 14B final corrections (triage-to-lifecycle routing and the historical cleanup command, dashboard triage results, Possible Duplicates review, the duplicate-notice fix, identifier-first duplicate lookup, the stale-client doctor check; migration 30) implemented and verified offline, approved by Alex and committed (with the per-listing Keep/Dismiss correction); next: Alex's dry run of `pnpm triage:route-historical` on the acceptance database**
**Last updated:** December 19, 2026 (language eligibility integrated; WP0/WP1 accepted and integrated; WP2 candidate awaiting Codex verification)
**Earlier (December 1, 2026; superseded by the December 5 freeze):** the consolidated corrections after the November 30 live acceptance are implemented and verified offline (uncommitted): Organizational Maturity prompt v8, the 8-call Budget page minimum, the worker lease and routing diagnostics, a pre-send spending ceiling and the rejected-output diagnostic. Live re-acceptance needs separate authorization.
**Earlier (November 30, 2026; superseded by the December 5 freeze):** final evaluator corrections C1–C5 and the GPT-6.1 Terra routing (policy v5) are implemented and verified offline (uncommitted); integrated evaluator acceptance, including the bridge validation, migration 32 on the acceptance database and closeout each await separate approval.

## Language eligibility (accepted December 18, 2026)

**Accepted by Alex on December 18, 2026** (A `fd7979b`, B `bb9f63a`):
- all 23 authentic target-role postings were correct for Alex's profile;
- qualification recognition, proficiency comparison, written and spoken modalities, AND/OR and profile-driven eligibility were independently verified;
- the historical differential and the frozen evaluator boundary passed;
- the original posting-language policy is intact.

The Corsearch full-text paste limitation is accepted. Language eligibility was integrated into `integration/final-evaluator-product` on December 18, 2026 (`c1a41d6`). See `LANGUAGE_READER_RESTRUCTURING_P2_P8.md` §17.

| Workstream | Status |
|---|---|
| Final evaluator | Accepted and frozen |
| Language eligibility | Accepted |
| Language integration | Complete (December 18, 2026; `integration/final-evaluator-product` at `c1a41d6`) |
| Larger normalization WP0/WP1 | Accepted and integrated December 19, 2026 (WP1 removed Adzuna) |
| Larger normalization WP2 | Revised after Codex review: Phase 0 verification repair complete (December 19, 2026); fresh-corpus pilot awaits approval; test resources only, no behaviour change |
| Larger normalization WP3–WP6 | Pending implementation |
| Combined formal documentation revisions | Pending |
| Final product integration testing | Pending |

**Earlier (December 8, 2026; superseded by the December 18 acceptance):** implemented and verified offline; **not accepted**. Codex's independent verification found two blockers (bilingual requirement comparison, LE-01; assessed-language triage fingerprint, LE-02). Both were corrected on December 9. After re-verification they were generalized the same day: bilingual versions are compared language by language, English nesting and requirement-section context are preserved, and the fingerprint is order-independent. The language-only candidate awaits focused independent re-verification and Alex's approval before any push to `integration/final-evaluator-product`. Language preferences live in Profile → Work eligibility → Languages. Jobs are checked before any paid evaluation: a job description clearly written only in other languages, or a required language you do not have, rejects the job when the corresponding switch is on (held for review otherwise); uncertainty is always held for review. Jobs saved before December 8 show "Not assessed" until their next re-observation or until you confirm their language facts. See [Current Progress](CURRENT_PROGRESS.md).

## Purpose

This document provides a concise current-state view of the product. It does not replace the authoritative PRDs, TDDs, Semantic Evaluation Playbook, or detailed handoffs.

Use it to answer:

1. What is working now?
2. What is being completed now?
3. What remains before main-product acceptance?

## Current Working Product

The platform already supports a meaningful manual Customer Success workflow:

```text
Manual Opportunity
→ Raw source/provenance preservation
→ Deterministic normalization
→ Dashboard / search / filters
→ Deterministic pre-evaluator triage (Evaluate / Needs Review / Reject)
→ Budget admission and queued evaluation
→ Background Customer Success evaluation
→ Deterministic Apply / Review / Skip
→ Persisted results/evidence/history
→ Lifecycle and application workflow
```

Automated discovery is implemented for the verified official API and feed sources (Feature 11A, committed as `fad2341`) and for the verified public/guest-endpoint and public-HTML sources (Feature 11B, committed as `2a1d8c2`). Sources added on `/sources` start disabled; once enabled, the retrieval worker collects listings whose title matches a Customer Success role family and feeds them, unevaluated, into the same normalization, deduplication and evaluation path. Source health and conservative retrieval (Feature 12, committed as `f10a02b`) back a failing source off, honour a source's request to wait, and show each source's health and freshness. Posting history (Feature 13, committed as `d1bf217`) records where and when each retrieved listing was seen, confirms removal only from sources that show their whole board, and shows a listing that returns as listed again. Browser-assisted retrieval of public, logged-out LinkedIn job pages (Feature 14A, accepted as `dd77d29`) is built and tested, but the LinkedIn source stays disabled because LinkedIn rate-limited its job pages in the local check; We Work Remotely now reads its all-jobs feed. The browser-extension companion (Feature 14B, committed as `e6bacc6`) saves the job page you are viewing, when you ask, into the same application. It stays open: its acceptance led to shared-Core corrections (committed as checkpoint v7, `6536ef8`) and, after the final human cross-source retest, the final cross-source batch (October 27, 2026; committed), which awaits a small targeted live verification. *(Earlier: "the approved shared-Core correction is implemented and verified (October 23, 2026) and awaits Alex's review (not committed)".)* The manual workflow is unchanged and remains the stable foundation.

```text
Enabled source (Greenhouse, Lever, Ashby, SmartRecruiters, Workday, Remote OK, We Work Remotely, Himalayas, Working Nomads, Workable, Wellfound; LinkedIn once verified)
→ Retrieval worker (title-term filter, raw source preserved; a logged-out browser only for LinkedIn)
→ Deterministic normalization
→ Deduplication (attach, flag or create; employer link preferred; changes recorded)
→ Dashboard, unevaluated until the user requests an evaluation
```

*(Earlier wording, superseded on October 18, 2026: "Automated discovery is not yet complete, but the manual workflow remains the stable product foundation that later retrieval will feed. The current product can evaluate a manually entered job without automated retrieval.")*

**Branch note:** `integration/final-evaluator-product` contains the completed evaluator/product integration at `45d5fff`. That commit is the preserved pre-triage baseline. The new deterministic pre-evaluator triage enhancement follows at `5ac3c9d`; it is product admission logic, not a retroactive Milestone 9 or evaluator change.

### Pre-evaluator triage (post-`45d5fff` enhancement)

- Runs after normalized facts and deduplication, before budget/admission and any evaluator task.
- Outcomes are exactly **Evaluate**, **Needs Review** and **Reject**. Evaluate enters the existing backlog/admission flow. Needs Review waits for the user's explicit **Evaluate** or **Reject** choice. Reject stops before evaluator spend.
- Uses only structured normalized facts and existing configured hard policies: salary, residency/location eligibility, work arrangement, and conservative work-authorization relevance. Unknown, conflicting or incomplete hard prerequisites become Needs Review; only definite incompatibility becomes Reject.
- Persists reasons, causal fields, profile version, fingerprint and manual decision in one additive `PreEvaluatorTriage` record per Opportunity. Reassessment updates that record without changing source/provenance history, and never silently erases a manual choice.
- The semantic evaluator and its Apply / Review / Skip recommendation remain unchanged. Needs Review and Reject create no evaluator, admission, deferral or semantic-operation rows.

### Browser extension Mode B — bounded results-page ingestion (implemented after `e84c1cc`; not yet committed or live-accepted)

The extension has two modes:
- **Mode A**, "Read this page": the single-job capture. It is unchanged and optional.
- **Mode B**, "Save jobs on this page": an ingestion and discovery mechanism, not a bookmark list.

```text
Supported results page (Alex's Chrome)
→ up to 25 already-loaded cards; no autoscroll, paging, crawling, clicking or navigation
→ preview with per-job deselect → Save selected
→ staged (PageCaptureItem; not yet an opportunity)
→ automatic detail acquisition, only where the site's mechanism is verified
   (the retrieval worker reads each job's own page in a fresh logged-out headless browser, with the unchanged single-job reader)
→ the same capture ingestion as Mode A: normalization → dedup / re-observation → Opportunity (browser extension, user-collected)
→ handed once to the existing evaluation request → pre-evaluator triage (Evaluate / Needs Review / Reject)
→ Evaluate: normal admission/backlog → evaluator → Apply / Review / Skip
```

- **Per-job fallback:** a job whose page cannot be read waits as **Awaiting details**, with its reason and Retry, Dismiss and Open job. It is never an opportunity and never evaluable. Progress is on **Captured Jobs** (`/extension/jobs`; formerly "Jobs from results pages").
- **Extension experience (November 5, 2026; implemented offline; side panel, Captured Jobs and Setup & Connection committed as `6795fe2`; the pre-acceptance round awaits review):**
  - Chrome **side panel** with explicit **Single Job | Batch Capture** modes, current/latest/previous captures, and a session view of each capture's jobs. No new host permission: the toolbar button gives access to the page shown.
  - In the app, two Extension destinations:
    - **Setup & Connection**: Pair New Extension, paired browsers with last use and version, **Unpair / Revoke Access** with confirmation, troubleshooting, installation/updates, supported sites and modes;
    - **Captured Jobs**: single-job and results-page captures in one list, plus capture history (additive `PageCaptureSession`).
  - Single-job saves are triaged at save (triage only, with an active profile; otherwise reported not triaged).
  - The dashboard lifecycle view "To triage" is now **Pre-Evaluation Review**, and a **Needs Review before evaluation** count links to the triage queue.
  - Overlapping captures: a later batch reports jobs already added by an earlier capture as already saved, and marks them in that capture. Both captures stay intact. A job saved both as a Single Job and from a results page is one job and one row.
  - Capture correctness from the November 4 acceptance evidence (offline; approved and committed), confirmed against real pages:
    - WTTJ descriptions keep their requirements and hiring-process sections;
    - batch background tabs wait for the rendered page, so Apply links and header tags are captured;
    - WTTJ remote tags are normalized;
    - the LinkedIn false FRICTION (a hidden reCAPTCHA badge) is fixed; a shown sign-in modal over loaded cards no longer stops the read (the cards are read, the modal is left untouched and reported), and only a sign-in wall, a shown challenge or a prompt with no readable cards is FRICTION.
    - Live confirmation is still required.
  - *(Earlier, before the E1–E3 evidence: "Capture-correctness fixes from the November 4–5 acceptance wait for Alex's E1–E3 evidence." Superseded: those fixes are committed in `144fa6c`, above.)*
  - **Mode B live-round fixes (November 6, 2026; implemented and verified offline, including every E4-independent gap from the completion audit; committed and pushed as `58ef504`):** from the November 5 live round (the LinkedIn worker stopped after 5 of 25 jobs on a Prisma P2028).
    - One job's database failure no longer ends the pass or the worker: lock contention requeues uncounted; a job's own refused data counts one attempt; a transient failure is provisional until the next job or a capture-lock probe proves it, so an outage never uses up any job's attempts. All capture-lock transactions share one set of options.
    - A later save of the same page re-reads a saved job only when its last read is outdated, incomplete (after 24 h, at most 3 times) or 14 days old: same job, no second hand-off; a failed or unavailable refresh leaves the job untouched. This corrects the November 4–5 records on their next save.
    - A re-read updates only what it states; unstated facts are kept; a partial salary never overwrites a saved one; only the posting's own explicit words withdraw a closing date, salary or work arrangement, never a "Not specified" label.
    - A database failure during a re-read, or after a job was already saved, never charges the job or touches the saved job; a site restriction met while re-reading saved jobs keeps the site stopped; the evaluation worker's error handling is unchanged.
    - LinkedIn jobs with no employer link found get "Apply on LinkedIn (listing page)", never a careers front page; an employer link always wins.
    - Residency exclusions are kept (additive field; migration on the test database only), country-labelled salary tiers are read, and Captured Jobs shows the saved job's company and location.
    - Verified offline: unit 2,260, integration 411, E2E 60/60. Wording-specific fixes and the P2028 root cause wait for Alex's read-only E4 evidence; the acceptance-database migration and the live round need authorization.
  - **November 9 LinkedIn live round and diagnostic corrections (November 10, 2026; corrections implemented and verified offline on top of `03aa99e`; approved by Alex and committed):**
    - LinkedIn Mode B: one save, 25 claimed and 25 ingested. The core one-action requirement passed; the record-by-record audit is still open.
    - Shared reader: escaped structured descriptions are read as clean text, the same on both LinkedIn reader branches (reader revision 2, no refresh minimum raised).
    - Shared arrangement reader: weekly office frequencies and role-level hybrid requirements are read (Papirfly and Kerv → Hybrid). Company prose stays Unknown (Busuu, SWEEP).
    - LinkedIn's validThrough is a listing expiry, not a closing date. An earlier expiry-based closing date is retracted, with provenance, on the job's next read.
    - Adopted in Core Platform TDD v1.21 (approved November 10, 2026; v1.20 archived unchanged).
  - **LinkedIn Option A Phase 1 P2028 fixes F1–F4 (November 9, 2026; implemented and verified offline on top of `e2a8049`; approved by Alex and committed; root cause unconfirmed; live follow-up pending):**
    - Phase 1: job 4476234680's capture transaction hit P2028 "expired" (36,578 ms against 30,000 ms). It was handled as approved (counted once, retried after an hour, nothing saved). The root cause is not identified; H1 (database or WSL stall), H2 (worker stall) and H3 (contention plus a second wait) remain open.
    - F1: per-step capture-transaction timings, event-loop delay and memory in the worker diagnostics, kept through failures and uncertain commits.
    - F2: a statement timeout set after the capture lock (≤ 10 s), so one stalled statement fails alone with 57014. Contention stays 55P03.
    - F3: one immediate retry of a transient capture failure (1 per job, 3 per pass, none while a job is `DB_PENDING` or after a failed retry). An uncertain first commit is verified from the database.
    - F4: JSDOM windows are closed after reading; saved captures are unchanged.
    - Verified offline, including real-database stall, lock-held and lost-commit tests. The Phase 1 follow-up (job 4476234680) and a Single Capture regression pass each need authorization; Phase 2 stays blocked until both.
  - **Final pre-live corrections (November 8, 2026; implemented and verified offline on top of `42a647c`; approved by Alex and committed; live acceptance pending):**
    - Salary: one field, in the employer's terms.
      - Displays: "(Base salary)", "base + commission", "(Includes bonuses)", "(Target total cash: base + incentives)" (Thomson Reuters), and "(OTE)" only when the employer says OTE or on-target (Dataminr).
      - Every variable-inclusive total is internally not base salary, so the salary policy returns Unknown for it.
      - A structured salary range takes the description's wording only from a statement of exactly that range. Unconnected or conflicting wording shows no label and never confirms base.
    - D1 (approved contract change):
      - An unchanged recapture (Single Capture or an eligible Mode B refresh) re-normalizes the same evidence and corrects only genuinely different, stated facts. It creates no new version and keeps user corrections and other sources' evidence.
      - It is idempotent and triggers no evaluation.
      - The three events (unchanged, corrected, changed) are shown distinctly.
      - Proven on the real saved November 5–7 facts in both modes.
    - The D1 contract is adopted in Core Platform TDD v1.20, Section 51 (approved November 8, 2026; v1.19 archived unchanged).
    - Verified offline: unit 2,353, integration 471, E2E 60/60.
  - **LinkedIn Mode B Option A (November 8, 2026; implemented and verified offline on top of `ddf5937`; approved by Alex and committed as `42a647c`; not LinkedIn acceptance):**
    - The worker reads LinkedIn job pages with JavaScript off and requests only the job page's document, following its redirects. Every other subresource is refused in the browser. `PAGE_CAPTURE_LINKEDIN_PAGE_SCRIPTS=run` restores script-enabled reading. WTTJ is unchanged.
    - Each read records its requests (documents, redirects, sent, refused by type). The evidence package summarizes jobs saved before any restriction, request totals, attempts counted, recovery and elapsed time.
    - A scriptless page without a complete posting (title, and a description of at least 200 characters) is never saved: one is the job's attempt; two in a row are the site's, with nothing counted and a one-hour wait. The 200-character minimum is a heuristic: an unusually short legitimate posting could be refused (a false positive), shown with its reason and Retry.
    - On the real November 7 pages (offline, local only), the scriptless read matches the script-enabled read field by field, with one request per job instead of the page plus its subresources. Whether that keeps LinkedIn below its logged-out limit is for the controlled live test.
    - Verified offline: unit 2,317, integration 427, E2E 60/60.
  - **Mode B November 7 live round and follow-up (November 8, 2026; follow-up implemented, verified offline and approved on top of `4847751`; committed and pushed as `ddf5937`; not LinkedIn acceptance):**
    - WTTJ Mode B Rev 3 is accepted: the one-click batch re-read the saved jobs and recovered their qualifications, Apply links and arrangements.
    - LinkedIn: after a worker started without a browser had parked the 20 recovered jobs, three were read one Retry at a time; LinkedIn then answered HTTP 429 to the fourth logged-out page (1–3 minutes apart, so not a pacing problem), and the site was stopped for a day with nothing counted, as designed.
    - Fixed: a worker without a browser leaves jobs in the batch and they are read automatically once a browser is configured (no Retry per job); TENEX.AI is Hybrid with remote availability only by exception; Nearmap is Remote within the continental U.S. (excluding Alaska and Hawaii); Thomson Reuters' range is target total cash (base plus target incentive); refreshed WTTJ jobs record when they were read.
    - ServiceTitan's Customer Success Manager job already holds its Workday link; the ServiceTitan job without one is a different listing not on the November 7 page.
    - Verified offline: unit 2,303, integration 418, E2E 60/60. LinkedIn's logged-out page budget remains the limit for a 25-job batch.
  - **Mode B Rev 3 final review (November 6, 2026; committed and pushed as `4847751`; earlier: "implemented and verified offline on top of `58ef504`; not committed, awaiting approval"):**
    - E4/E4b: the sixth LinkedIn job was TENEX.AI (4372638963), left ACQUIRING with nothing saved; which transaction raised the P2028 is not proven, and historical search is closed.
    - LinkedIn's employer apply link is also read from the page as LinkedIn sent it when the rendered page no longer has it (approved precedence step 2); otherwise the labelled listing fallback, as before.
    - The retrieval worker now keeps a persistent, sanitized diagnostics file (automatic, local, 30-day retention); page evidence is opt-in (`PAGE_CAPTURE_EVIDENCE_DIR`); `pnpm diagnostics:package` assembles a read-only failure evidence package from the test or acceptance database only.
    - The 25-job TENEX.AI scenarios (localized P2028, outage, restart, unnormalized-listing and staging P2028) pass on the test database. Verified offline: unit 2,278, integration 416, E2E 60/60; 14B historical suites 195. No live or paid call.
    - On their real stored text (E4): Critical Start's application deadline is read; AlertMedia is Remote with U.S. residence and its 15 excluded states (work authorization separate); Juniper Square keeps both country tiers with no primary (Canada is open). Diagnostic artifacts are refused inside any Git checkout, owner-only, secret-redacted, and pruned by `pnpm diagnostics:cleanup` at any time. Unit 2,288, integration 416, E2E 60/60.
- **Continuous capture (November 15, 2026; live-accepted November 17–18: WTTJ 79 jobs completed, LinkedIn 112 jobs completed after one Resume; follow-up fixes November 18, verified offline; committed as `05cb9c6` and `e881b4c`):** a separate, explicit "Start continuous capture" in batch mode captures a LinkedIn or Welcome to the Jungle search in successive batches of at most 25. Jobs captured before are skipped before a batch is filled; the run uses the site's own "See more jobs" button (LinkedIn) or the next page number (WTTJ, at least 12 s apart); each batch is submitted only after the previous one has settled. It ends COMPLETED only on the site's end-of-results evidence (LinkedIn's end marker; WTTJ last-page pagination read twice); otherwise STOPPED_NO_MORE_RESULTS or STOPPED_UNCONFIRMED after the discovered jobs are captured; a restriction stops it at once. Stop, Resume and Discard; it survives service-worker restarts and pauses on a browser restart. No duration limit. WTTJ's pagination selectors are unverified until live step L0. The single 25-job save is unchanged. **November 18 follow-up:** LinkedIn loads now count a job the run has not seen (readable or not) as progress, stop only after bounded attempts plus one recheck, and never report Completed while loaded jobs remain unread. Mode B no longer sends jobs whose titles are outside every Customer Success role family to evaluation automatically; they are saved and can be evaluated from their own page.
  - **Salesforce 4483587199 application link (E1, November 18, 2026):** the page LinkedIn sent the logged-out worker held no employer application link (both Apply controls were sign-in prompts), so the labelled LinkedIn listing fallback is correct for that retrieval and unchanged. Observed for that job only; not generalized to other postings.
- **Safety:** each read is open-only, sequential and paced (5 s LinkedIn, 12 s Welcome to the Jungle / Otta), at most 25 per pass. Any refusal, sign-in wall, challenge or rate limit stops the site for at least a day, with no retry or workaround. No configured retrieval source is created. Analytics (Features 13 and 15–18) see batch jobs exactly as Mode A captures. The evaluator and the triage are unchanged; Mode B only hands jobs to the existing request.
- **Site status (November 4, 2026):** the V1 sites are LinkedIn and Welcome to the Jungle / Otta; Wellfound is excluded.
  - **LinkedIn: enabled.** F0: 5/5 real cards read exactly. P1: PASS, 5/5 job pages read in a fresh logged-out browser. Its automatic detail mechanism is verified, but Mode B for LinkedIn is not complete until its targeted end-to-end acceptance (separately authorized).
  - **Welcome to the Jungle / Otta: not complete, not offered by default.** F0 done; P1 BLOCKED (HTTP 403 on the first job page); P3 unsupported (the cards hold no job description).
    - P2 is implemented and verified offline (November 4, 2026), and awaits review and commit approval. The single Save action for up to 25 already-loaded jobs automatically reads each job in sequential background tabs of Alex's Chrome, with no second action. Safeguards:
      - the WTTJ-only optional permission is asked inside the Save click (declined: nothing is staged);
      - one tab at a time, ≥ 12 s apart; the extension closes only its own tabs;
      - an identity check of each page;
      - an access restriction stops the batch and the site for ≥ 24 h, with no automatic resume;
      - interruption and Stop handling.
    - It is not live-accepted. Until then it is enabled only by `PAGE_CAPTURE_ACCEPTANCE_SITES=welcome-to-the-jungle`, and WTTJ jobs otherwise use Mode A.
    - *(Earlier, November 4, before implementation: "It is not yet implemented (implementation needs separate approval), then needs live acceptance." Superseded plan: a separate three-job proof-of-concept phase, removed November 4, 2026.)*
  - Mode B is complete for a site only when an approved automatic detail mechanism moves its batch jobs into real opportunities without Alex opening each one. Awaiting details never counts.
  - *(Earlier, November 3: "Neither is enabled or complete yet", pending F0 and P1.)*

### New Opportunity automatic field extraction (November 30, 2026; post-Feature 18 product improvement; verified offline; approved and committed)

- **What changed:** pasting a raw job posting on the New Opportunity page fills in the fields it states (title, company, location, salary and currency, dates, links, work arrangement, residency, employment type, seniority, time zone), each marked "From the posting" with the statement it came from. Facts with no form field (requisition ID, compensation basis, bonus and equity, work authorization, department) are listed and saved with the opportunity.
- **Review stays with the user:** a field the user typed, corrected or cleared is never overwritten; a cleared field is saved as not stated. Nothing is saved, deduplicated or evaluated until the user saves, and saving never starts an evaluation.
- **Regression fixed:** the Instrumentl Customer Enablement Manager posting is no longer saved as "Untitled opportunity" / "Unknown company" (title, company, $70,000–$85,000 USD and equity are read; the reporting manager's title is never taken; work arrangement and residency stay Unknown). Corrected on December 1, 2026: a posting that introduces its employer in the first person ("Hello, we’re Instrumentl.") now gives the company, as the original posting does.
- **How:** deterministic reading only (no paid provider call), through the existing manual normalizer, provenance and deduplication pipeline; no schema change or migration. Other sources are unchanged.
- **Existing records:** manual opportunities already saved without a title or company are not corrected automatically (re-paste, or "Add missing information"; a backfill needs separate approval).

### LinkedIn public evidence: salary, work arrangement and employment type (November 28, 2026; verified offline; approved and committed)

- **What changed:** LinkedIn jobs no longer reach Needs Review for these three fields when the public page or the preserved description states them. The Salesforce example (Atlanta, GA) now reads Hybrid, a $123,100–$227,000 base range (the general tier; the California/New York/metro tier kept beside it) and Full-time.
- **Correction:** earlier testing established LinkedIn public retrieval but did not enforce end-to-end parity for these fields across every LinkedIn path.
- **Existing records:** `pnpm normalization:reapply --database <name> --source linkedin` (dry run, then a separate `--apply`) corrects saved LinkedIn records from their stored evidence; `--request-refresh` queues one public read for records whose evidence was never stored. Not yet run on the acceptance database (separate approval).
- **Other sources:** unchanged (verified against a pre-change baseline of every non-LinkedIn fixture).

### Bulk paid evaluation from the Evaluate section (November 26, 2026; verified offline; approved and committed)

- **What it does:** in the dashboard's Evaluate section, the user selects jobs (one at a time or all on the current page) and chooses "Evaluate N selected…".
- **Before anything happens:** the server checks every selected job and every enabled Budget limit (monthly AI budget, daily and weekly evaluations, and the monthly output-token limit at its worst case, counting each provider call once, with reported usage replacing its estimate and unused potential released when an evaluation finishes) for the whole selection. Nothing is reserved, queued or spent before the user confirms.
- **All or nothing:** every job is queued in one transaction, or none is, with each exceeded limit named and a Budget settings link, or with the jobs no longer available listed.
- **After queueing:** "N evaluations queued. They will run one at a time. Refresh the page to see their latest statuses." (the dashboard does not refresh by itself).
- **Unchanged:** jobs run through the existing queue and single worker, one at a time. Individual requests, Mode B hand-off and deferrals are unchanged.

### Post-Feature-14B corrections and final product-integration fixes (November 25, 2026; verified offline; approved and committed as `3097980`)

- **Working categories follow the lifecycle:** the dashboard's triage cards count and list Active jobs only; moving a job out of Active takes it out of its category, and its triage result stays in its details and history. Moving a job to the category it is already in is reported as skipped ("Already in Dismissed"), never as a failure; mixed selections are handled per job, with results keyed by opportunity.
- **Customer Success hard requirements in triage:** seniority above Mid rejects (ambiguous manager or executive titles wait for review; never inferred from years of experience), Onsite-only rejects (Remote and Hybrid pass), non-full-time employment rejects (a contract without a stated full-time schedule waits for review), and compensation tiers are judged by the applicable tier or all tiers together. Automatic acquisition skips clearly disallowed titles before reading the job page.
- **Triage stays current:** a changed capture, profile, eligibility, rules version or user correction re-runs triage, keeping every assessment in a history shown on the opportunity page; re-assessment never moves a job or starts an evaluation.
- **Add missing information:** on a Customer Success opportunity, facts the job description states but the capture missed can be confirmed (with a quotation and note), edited and undone; triage re-runs at once and the job moves to its category. A later capture never overwrites a confirmed fact; a disagreement is shown as a conflict.
- **Reliability:** dashboard load failures log safe diagnostics (name, code, redacted message, view and filters); a development server keeps working after `pnpm prisma:generate`; `pnpm app:doctor` tolerates Prisma formatting differences and names the first genuine difference.
- Migration 31 (additive). The evaluator is unchanged.

### Feature 14B final dashboard, deduplication and job-management corrections (November 25, 2026; verified offline; approved and committed)

- **Where triaged jobs land:** every automatic source (configured and ATS sources, the LinkedIn adapter, LinkedIn and Welcome to the Jungle Mode B) keeps EVALUATE and NEEDS_REVIEW jobs Active and moves REJECT and off-title jobs to Dismissed, reversibly, with the reason shown on the job. Jobs with application history, any earlier lifecycle action or manual triage decision of the user's, or evaluation work in flight are never moved; deliberate captures are never moved.
- **Historical cleanup:** `pnpm triage:route-historical` (read-only dry run; `--apply --expect --manifest`; `--verify`; `--restore`). Alex runs it on the acceptance database; nothing was run there.
- **Dashboard:** a Triage results summary (Evaluate, Needs Review, Rejected, Outside target titles) with live counts linking to their lists including Dismissed; the total shown apart from Active; counts on every lifecycle tab; Dismissed and Possible duplicates one click away; less-used filters under "More filters".
- **Possible duplicates (`/duplicates`):** groups of similar listings side by side with each pair decided once (Not the same job, Same job, Undo), Keep and Dismiss for each listing on its own (any combination; dismissed listings stay in the group; neither records a duplicate decision), Delete permanently (guarded, from Dismissed only), Review later; paginated; nothing is merged.
- **Fixed:** duplicate notices that seemed to disappear and reappear when moving between related jobs; identifier and URL matches can no longer be cut off by the 500-candidate lookup; `pnpm app:doctor` reports a generated client older than the schema (the cause of the "AI usage totals" and outside-titles load errors); a browser-extension hydration warning is ignored on `<body>`.

### Triage-only backfill command (November 24, 2026; verified offline; approved and committed; not run on any real database)

- After the read-only audit of Alex's acceptance database (290 opportunities, none triaged, 210 backfill candidates), `pnpm triage:backfill` triages the audit's candidates once with the existing deterministic triage and the active profile. Dry run by default; `--apply --expect <count>` only after reviewing it; each job rechecked first. No paid evaluation is requested or reserved, and nothing else about the jobs changes.

### Automatic triage after ingestion and processing-status visibility (November 23, 2026; implemented and verified offline; committed as `eaa0297`)

- **Automatic triage:** every new configured-source job (and a changed one never assessed) gets the existing deterministic pre-evaluator triage with the active User Profile right after ingestion and deduplication; attached exact duplicates and unchanged re-observations are skipped; manual decisions are kept. Triage only: an EVALUATE outcome makes the job eligible for a later evaluation, never starts one. No active profile or a failure is counted and never stops retrieval. Single Capture (triage at save) is unchanged. A later Mode B capture of a job triaged EVALUATE still requests its evaluation through the usual gate and budget; Needs review and Reject (automatic or decided) stay held, and a job already evaluated or deferred is never requested twice.
- **Processing status:** dashboard rows show "Triage: Evaluate / Needs review / Reject / not assessed" beside the evaluation state, and the evaluator's decision as "AI recommendation: Apply / Review / Skip", so a job that passed triage but was not evaluated is distinct from one never triaged. The opportunity page has a Processing status breakdown: capture, duplicate check, triage, AI evaluation, AI recommendation. Read from existing records; nothing new is stored and no tab changed.

### Universal target job titles and opportunity management (November 22, 2026; implemented and verified offline on top of `85727dd`; committed as `eaa0297`)

- **Target job titles (automatic capture):** one policy, edited on the Profile page (accepted and excluded patterns, Test a title, Reset to defaults), applied by every automatic source to the listing's title before any job page is read: configured sources, results-page capture (LinkedIn worker, WTTJ tabs, other sites) and jobs queued earlier. Outside titles are skipped with counts only (never read, saved, triaged, evaluated or dismissed). Deliberate captures are always kept; ticking an outside card in the single-pass save overrides. Defaults are Alex's career targets (Onboarding Specialist and Customer Education Specialist among them; education, learning, training and enablement need a Customer or Client qualifier). Title relevance decides retrieval only; suitability stays with the description, hard filters, triage and evaluator.
- **Mode B:** a batch holds up to 25 eligible jobs; outside titles take no slot and still count as progress; November 18 safeguards unchanged.
- **Opportunity management:** dashboard checkboxes, page-scoped selection and bulk Move to (Active, Saved, Dismissed, Archived, Restore) with per-item results, a row ⋯ Move to menu, and one Move to on the opportunity page; Applied stays with the Application Tracker. Dismissed is a recycle bin: Restore, Delete selected permanently and Empty Dismissed with exact-count confirmation. Deletion refuses application history and open evaluation work, keeps budget and usage totals unchanged, and leaves only fingerprints so automatic capture never adds the job again; a manual capture still can.
- **Cleanup:** the dashboard lists opportunities whose titles are outside the target job titles; nothing is changed automatically.
- **Deduplication:** unchanged (regression-tested).

## Complete or Substantially Implemented

### Core platform and product workflow

- Repository and modular-monolith foundation.
- PostgreSQL persistence and Prisma schema/migrations.
- Manual opportunity capture with raw `SourceRecord` preservation and field provenance.
- Deterministic normalization.
- Shared evaluation framework with ordered stages.
- Evidence records.
- Explicit Unknown handling.
- Contradiction handling.
- Structured semantic-output validation.
- Background evaluation processing.
- Full opportunity dashboard with search, filtering, sorting, pagination, Unknown states, and persisted evaluator-derived fields.
- Evaluation history and persisted recommendation display; results retrieval through the application.
- Saved/dismissed/archived/applied lifecycle actions with guarded transitions and action history.
- User profile/preferences management and versioning, including optional limitations.
- Semantic-operation usage and estimated-cost accounting, with AI usage/cost display.
- Restart-safe per-evaluation semantic-call budgeting.
- Persistent monthly budget ledger, reservation/reconciliation, warning thresholds, throughput/token limits, budget deferral/resume/cancel, and backlog/capacity reporting.
- Application tracker, complete after the Task 8 completion pass (`534a4c7`, October 16, 2026):
  - stages and outcomes, with applied and closed dates checked as calendar dates;
  - follow-ups that can be rescheduled or reworded;
  - interviews with full editing, plus contacts and notes;
  - next-action and due/overdue/due-today visibility for open, non-archived applications;
  - `/applications` views, filters and in-tracker recovery from empty results;
  - stale-write protection that keeps typed input;
  - guarded lifecycle interaction.
- Operational hardening and product-acceptance infrastructure, complete after the Task 9 completion pass (October 16, 2026):
  - setup, migration verification and the read-only `pnpm app:doctor`, which reports budget deferrals and usage-limit deferrals separately;
  - `/api/health`, with tested failure handling that returns no error detail;
  - a single-worker lock with idle-only recovery; the guarantee holds while the lock's database connection stays up;
  - honest queue states and safe public errors, with the opportunity API routes logging only the error name;
  - whole-product acceptance tests, whose E2E runs always use a deterministic, non-live AI credential.

  Task 9 added no migration and changed no queue, worker, lease or evaluator code.

`CURRENT_PROGRESS.md` records each task in detail.

### Task 7 normalized opportunity facts

Task 7 is complete at `754f956dc0860149760936a61bdace0489404b9a`.

Normalized/persisted facts now include, when explicitly supported by source data:

- salary minimum/maximum;
- currency;
- original salary text;
- work arrangement;
- seniority;
- department (no longer a user-facing field since October 26, 2026);
- employment type;
- closing date;
- residency requirement;
- residency regions.

Unknown stays Unknown. Raw text and provenance remain preserved. Salary amounts are stored as stated and are not FX-converted in persistence.

**Job-text fallback (Feature 14B correction, October 23, 2026; committed; accepted with Feature 14B on October 29, 2026; earlier: awaiting review).**
- **When the source states nothing:** when the source supplies no structured or stated value, these facts, and the company, location, posting date and time-zone requirement, are also read from explicit statements in the job description itself. Examples: "This is a full-time, NYC-Hybrid position.", "Salary: $100,000–$120,000", "Anticipated role close date: 11/30/2026", "Must overlap Eastern Time business hours."
- **How:** one shared Core reader serves manual entry, automated retrieval and the browser extension alike. Facts a job source states in its own fields also reach it now: department, seniority or experience level, and Wellfound's compensation text. That covers Greenhouse, Lever, Ashby, SmartRecruiters, Workable, Himalayas, LinkedIn and Wellfound.
- **Changes on a saved job page:** if a labelled detail on the page changes, the next capture is recorded as a change; layout or navigation changes are not.
- **Changed listings update the saved job (current-version projection, October 23, 2026; committed; accepted with Feature 14B on October 29, 2026; earlier: awaiting review).** When the listing a job was found from changes, the job shows the newest version's facts and description; a fact the newest version no longer states becomes Unknown.
  - Every earlier version and its provenance are kept, as history.
  - A copy of the job from another site never overwrites the facts.
  - A manually entered job is never changed by retrieval.
  - A value you corrected is kept until you change it.
  - Nothing is evaluated automatically. An earlier evaluation is kept and is tied to the listing version it evaluated, and the job page says when the listing has changed since, so you can reevaluate if you choose.
  - *(Before, a changed listing was kept as a linked version but the job's facts stayed as first seen.)*
- **Precedence and provenance:** a value the user stated or corrected, or a source's structured value, always wins. Text-derived values are marked in provenance as read from the text.
- **OTE:** OTE is never turned into base salary. *(Superseded October 25, 2026: a stated range keeps its numbers, marked as OTE or base salary when the posting says, in its original currency; the evaluator decides whether it counts as base salary.)*
- **Work authorization (October 25, 2026; committed; accepted with Feature 14B on October 29, 2026; earlier: awaiting review):** explicit work-authorization, citizenship, sponsorship, relocation and employer-of-record statements are captured for every job, separate from where candidates must live. Under "Work eligibility" on the profile page you record where you may work; a requirement you already meet raises no warning, and jobs in other countries whose requirements or sponsorship need a look (or state nothing) are marked "Check work eligibility".
- **Department and application link (October 25, 2026):** a stated team ("You'll join … Customer Success team") fills the department, and the application page is captured whenever the job shows one (an apply link, the page's own application form), with how it was found. *(October 26, 2026: Department is no longer shown, filtered on or entered; see below.)*
- **Cross-source correction (October 26, 2026; committed; accepted with Feature 14B on October 29, 2026; earlier: awaiting review and the cross-source live retest).** This follows from the live acceptance captures of every supported source.
  - **Remote roles:** a remote role's location is where the source says it may be done from ("Remote (United States)"), and that is its eligible geography. An optional office is never the role's location, and an ordinary job or office location never sets eligibility on its own. A posting's own fuller location statement ("Chicago Office or Remote, North America (US & Canada)") is kept over a narrower listing location it includes. Eligible states listed one per line are read, and "continental U.S." counts as the U.S.
  - **Pay:** one pay range stays readable beside its own OTE or base-plus-variable detail. Pay stated in regional tiers or zones is kept as stated, with no single range and no tier applied everywhere.
  - **Work arrangement:** several stated options are kept, in the posting's order ("Office or Remote" shows as "On-site / Remote"; "Remote or Hybrid" as "Remote / Hybrid"); the dashboard's arrangement filter finds the job under each option. Only ambiguous or conflicting statements stay Unknown.
  - **Other facts:** a stated time-zone preference is kept as a preference. A stated seniority label is kept as written ("Mid-Senior level", "Junior and Mid level"). A posting's stated age ("2 weeks ago") is dated approximately and shown as such. A labelled requisition ID ("JR115971") is read.
  - **Pages:** job-page details shown as separate items (salary, office days, seniority, employment type, posted age, "Visa Sponsorship: Not Available") are read. Lists of other jobs on the page (We Work Remotely's Related Jobs) are never part of the posting. A job's own application page outranks the posting page.
  - **Product decisions:** the opportunity shows **Salary**: the normalized range, or Unknown when there is none (several regional tiers included); the stated compensation text stays in the data and its provenance, not as a separate Compensation row. **Department** is no longer shown, filtered on the dashboard or entered manually; the data stays only for compatibility, and the evaluator never used it.
- **Final cross-source batch (October 27, 2026; committed; awaiting the targeted live verification).** From Alex's final human retest of every source:
  - **Pay:** labelled ranges for several zones or places are shown side by side as the Salary, each with its own currency, never merged ("Zone 1: 92,600–139,000 USD · Zone 2: 86,600–129,800 USD"). A rounded and an exact statement of one range agree (the exact one is kept). A bonus stated on its own is kept separately, never as the salary. Hourly pay with its stated annual equivalent gives the annual range. A "$" is US dollars with no other context (see Currency symbols below).
  - **Job pages:** details a page shows as "Job type Full-Time" or "Region United States" (no colon), or with layout separators ("Full Time /"), are read. A salary a page splits ("$80" / "-95k") is read whole. "Location: Remote" says Remote rather than naming a place; "United States (East Coast)" is kept over "United States".
  - **Statements now read:** "Fully remote work", Virtual First's "remote work is the primary experience", a labelled "Work Persona: Flexible or Remote" (Hybrid / Remote), "Full-Time, Non-Exempt (W2)", "EST or CST" or a required overlap with Pacific Time, "End Date:" and "This job posting will close …".
  - **The extension:** the posting's own title (never a careers site's own name), a SmartRecruiters page's pay and "I'm interested" link, the full description when a board's job data holds only a teaser, and no worldwide eligibility from a default "Anywhere" when the page states a location. The popup says when the evaluation shown is of an earlier version of the posting (after "Use my selected text instead").
  - **Shown:** the opportunity's requisition ID.
- **Live acceptance, round 2 (October 29, 2026; committed; live acceptance passed).** Verified by Alex through the installed Chrome extension, after tracing each case on his real stored captures and the real rendered pages:
  - **Location:** "📍 Locations (Remote): United States (East Coast)" is kept over a page header's "United States" (icons before labels are ignored; the more specific of two compatible places wins). No East Coast residency or Eastern time zone is inferred.
  - **Where to apply:** SmartRecruiters' "I'm interested" link is read (its hidden "Apply with Smartr" duplicates no longer make it ambiguous); on Remote OK the job's own Apply is read among other jobs' hidden expanded copies.
  - **Complete default captures:** We Work Remotely pages are read in full without highlighting (the posting body beside the header, the sidebar's facts, and the company from "Remote <title> at <Company>"); Workday's line-structured page description is used over its run-on JSON-LD copy, so "Able to work PST/MST hours" is read.
  - **Pay:** Workday's "Zone 1: $76,900 USD - $115,300 USD Applicable for: CA, …" zones show side by side; a posting's own range wins over a board's coarser salary bucket.
  - **Known, non-blocking:** Lever Bluesight's employment type; Jobs for Humanity's monthly pay; Remote OK Renaissance's short description (the page shows only that); NLBM's "Region: Anywhere" not shown as a location.
- **Live acceptance batch (October 29, 2026; committed; its live round led to round 2 above).** From Alex's latest full live round:
  - **Job pages:** a job's own sidebar ("About the job": job type, salary, region, posted) is read; a page header item such as "Full Time - Remote - In-person meeting attendance required" gives Full-time; "WORK STYLE – WFH or come to the office" gives Remote / On-site, even on a listing the site marks remote; "United States (East Coast)" is kept also when the page writes the place as "Remote, United States"; "USA Only", "Only US" and "Anywhere in the US" are U.S. places.
  - **Pay:** zones stated in one sentence (ServiceTitan) or as a label line and an amount line (Dropbox) show side by side as the Salary; "$85,000 - $90,000 with bonus potential up to $10,000" gives the range with the bonus apart. Monthly pay ("$1,500–$3,000 per month") stays Unknown as a salary, never annualized (product decision recorded).
  - **Where to apply:** the job's own Apply or "I'm interested" button is read in its sidebar, a sticky header that repeats the job, or a button that carries its address, and other jobs' Apply buttons on the same page no longer hide it (Remote OK, SmartRecruiters). On LinkedIn, the employer's Apply link and the posted age ("12 hours ago") are read also on pages with structured data.
  - **Dates:** Welcome to the Jungle's rolling listing expiry is no closing date.
- **Currency symbols (corrected October 27, 2026):** a recognized currency symbol is read directly as its currency ("$" US dollars, "€" euros, "£" pounds sterling, "₹" rupees, "¥" yen), with no geography or other context; a currency code or name the posting states ("$100,000 CAD", "Canadian dollars") takes precedence over the symbol. Two different stated currencies, or two different symbols with none stated, leave the currency Unknown. *(Superseded rule: "Bare "$": read as US dollars only when the job is clearly in the U.S.; otherwise the currency stays Unknown. A location that names its country settles a state abbreviation that could mean two places".)*

*(Before this correction, these facts were read only from structured or stated fields and never from the job text, and a bare "$" was always read as US dollars.)*

### Customer Success evaluator

- Nine-stage Customer Success evaluation pipeline plus deterministic Final Recommendation.
- Hard Filters.
- JD Reconstruction.
- Job Evaluation.
- Company Alignment.
- Organizational Maturity.
- Alex Fit.
- Burnout Risk.
- Resume Match with Effective Seniority.
- Opportunity Priority.
- Ghost Job Risk fallback to deterministic `UNKNOWN` when posting-history evidence is unavailable.
- Apply / Review / Skip output.
- Evidence-backed explanations, Unknowns, contradictions, and versioned evaluation metadata.
- Preservation of Unknowns and contradictions.
- Resume Match Optimization #2 and JD Reconstruction State2 are the accepted optimization baselines.

### Results Experience

- Queued/running/completed/failed status handling.
- Bounded API polling.
- Polling cleanup when leaving the page.
- Persisted recommendation display.
- No recommendation recalculation in browser code.
- Expandable evaluation sections.
- Distinction between job-description evidence and profile evidence.
- Explicit display of Unknowns and contradictions.
- Safe rendering of untrusted job-description content as text.
- Evaluation history without overwriting previous evaluations.
- Accessible headings, controls, and status messaging.

### Current routing lock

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
| Ghost Job Risk | Deterministic when posting-history evidence is insufficient |
| Final Recommendation | Deterministic application logic |

Policy `customer-success-semantic-policy-v5-terra61-luna-gpt6` (November 30, 2026): JD Reconstruction and Resume Match (including Effective Seniority) run on GPT-6.1 Terra (`gpt-6.1-terra`, pricing `openai-gpt-6.1-terra-standard-2026-11-29`: $1 input, $0.05 cached input, $1.25 prompt-cache write, $5 output per million tokens); every Luna assignment is unchanged. Adoption is provisional until integrated evaluator acceptance; earlier evaluations keep the model, pricing and policy they recorded.

Routing is an execution detail and does not change stage semantics or recommendation rules.

*(Historical; superseded by the December 5, 2026 evaluator freeze — policy v5 integrated and accepted; see [Evaluator Status §22](EVALUATOR_STATUS.md#22-final-evaluator-baseline-and-acceptance-december-5-2026).)* **Branch state:** the GPT-6 Luna routing for Company Alignment and Burnout Risk is on `codex/evaluator-live-diagnostic`. `claude/gallant-pasteur-y1ou3i` still carries the earlier accepted routing (GPT-5.6 Luna for both) until final branch combination.

### Milestone 4 salary-policy alignment

*(Historical; superseded by the December 5, 2026 evaluator freeze — policy v5 integrated and accepted; see [Evaluator Status §22](EVALUATOR_STATUS.md#22-final-evaluator-baseline-and-acceptance-december-5-2026).)* Milestone 4 now consumes the Task 7 salary/currency/residency contract at commit `267124f` on `codex/evaluator-live-diagnostic` (not yet merged; on `claude/gallant-pasteur-y1ou3i` the evaluator subject still withholds all ten Task 7 fields until final branch combination).

- **Salary policy v4 (November 5, 2026; Alex's approved corrections D-P1 and D-P2; `cs-salary-policy-v4-ecb-2026-10-14`).** It supersedes the two bands marked below, for both the pre-evaluator triage and the evaluator's hard filter. Nothing else in this section changes.
  - `US_REQUIRED` with a minimum of `$55,000–$59,999` = Review (triage Needs Review), including ranges such as `$57,000–$70,000`; below `$55,000` = Fail/Skip.
  - `NON_US` below `$50,000` = Review when the eligible location matches a configured lower-cost country; otherwise still Fail/Skip.
- *(Before v4:)* `US_REQUIRED`: `$60,000 USD-equivalent` or more = Pass; below `$60,000` = Fail/Skip. No U.S. Review band and no maximum.
- `NON_US`: `$60,000+` = Pass; `$55,000–$59,999.99` = Review; `$50,000–$54,999.99` = conditional Review only when explicit configured geography supports viability, otherwise Unknown; below `$50,000` = Fail/Skip.
- `null` residency requirement = Unknown.
- Residency selects the policy; currency does not.
- Foreign compensation uses the versioned `cs-salary-policy-v2-ecb-2026-10-14` FX policy.
- A disclosed minimum is the gate. Max-only remains Unknown unless even the maximum is below the applicable floor.
- Released to evaluator (on the Codex branch): salary minimum/maximum, currency, residency requirement, residency regions.
- Still withheld pending later coordinated adoption: work arrangement, seniority, department, employment type, closing date.

#### Compensation-basis correction (October 25, 2026, Codex; not merged)

Codex completed the evaluator side of the Feature 14B compensation-basis contract on `codex/evaluator-live-diagnostic`, over `267124f`. It is uncommitted on the evaluator worktree and not merged; the list above is its earlier `267124f` state, preserved as written.

Core preserves OTE numeric facts. Milestone 4 treats OTE-only compensation as Unknown for confirmed base-salary eligibility.

- **Basis:** `compensationBasis` is exactly `BASE` | `OTE` | `null`. `BASE` and `null` (an ordinary stated range) are evaluated normally. `OTE` keeps its normalized bounds untouched, but salary eligibility is Unknown unless separate confirmed base-salary evidence exists; that Unknown still points to the OTE evidence.
- **Thresholds:** unchanged (the bands above).
- **Currency and FX:** the evaluator reads the currency Core normalized and does not repeat Core's bare-"$" geography rule. FX conversion stays evaluator-only, and nothing converted is written back.
- **Residency and work authorization:** residency still selects the policy branch. Work-authorization facts, sponsorship, relocation, citizenship and `UserEligibility` are never evaluator input.
- **Identifiers:** Hard Filters `cs-hard-filters-v3`; salary policy `cs-salary-policy-v3-ecb-2026-10-14`. Semantic prompts, provider models and routing are unchanged.
- **Released to the evaluator there:** `compensationBasis`, in addition to the five fields above (`salaryText` is evaluator input on both branches). Until the native Core field exists on that branch, it reads the basis through a temporary compatibility boundary, which is replaced by the native Core field at integration. On `claude/gallant-pasteur-y1ou3i`, `compensationBasis` stays in `fieldsWithheldFromEvaluator` until then.
- **Core side, resolved October 25, 2026 (Feature 14B v5):**
  - OTE wording takes precedence over a "base" mention in the same statement: "$120,000 - $150,000 OTE (base + commission)" is `OTE`, not ordinary salary.
  - A source-stated range is also `OTE` when the job description states that same range as OTE.
  - See the integration contract in `HANDOFFS.md`.

### Evaluator semantic-contract repairs (evaluator branch, not merged)

Between October 10 and 13, 2026, the evaluator branch repaired several semantic contracts.

- Provider-authored prose became display-only, so no acceptance decision depends on it.
- Requirement statements, experience levels and Genuine Gap evidence became structured fields.
- Structured profile limitations became the only proof of a Genuine Gap.
- INDUSTRY evidence became requirement-relative.
- A Resume Match run fails closed on an outdated JD Reconstruction map.
- Current prompt identifiers on that branch:
  - `cs-jd-reconstruction-v7`
  - `cs-resume-match-v4`
  - `cs-organizational-maturity-v7`

The main-product branch still runs `cs-jd-reconstruction-v3`, `cs-resume-match-v2` and `cs-organizational-maturity-v6`. Details, residual risks and outstanding verification are in `EVALUATOR_STATUS.md` §20.

## In Progress Now

### Main-product tasks

**In progress now: extension Mode B (bounded results-page ingestion), implemented and verified offline after `e84c1cc` and awaiting Alex's review; see "Browser extension Mode B" above.** *(Earlier, November 2, 2026: "No implementation task is currently in progress. Main-product features 1–18 and final evaluator/product integration are complete; the post-`45d5fff` pre-evaluator triage enhancement is complete at `5ac3c9d`. The next separate task is the Milestones 1–10 historical integrity audit.")* The Feature 18 record below is preserved as its October 31 closeout:
- **Companies** (`/companies`, top-level navigation after Market; `/companies/[id]`; `GET /api/companies` and `GET /api/companies/[id]`): an index of companies with at least one role first observed in the window (applications alone never add a company; a company page opened directly still shows its applications by application date, even with no role in the window), with observed roles, currently listed, listed again after removal (Feature 13 reappearance only; a same-requisition relisting is a separate company-page signal), recurring role groups, remote of known arrangements, your applications, interviews, offers and last observed (filters: name, window, title group, work arrangement, has listed roles, has applications, has posting-history signals; ordered by counts or name, never by a rate); a company page with Overview (incl. company type), Observed postings, Recurring roles, Work arrangement and hiring regions, Your history with this company, Posting-history signals and the observed roles. The opportunity page links its company.
- **Identity:** company = Company rows sharing an exact normalized name (the dashboard filter grouping); any member id opens it; no fuzzy or alias matching; jobs without a company are counted only. A role is one canonical opportunity.
- **Postings and listing history:** "Observed postings" by month first seen, never "hires"; listed / no longer listed / unknown from Feature 13; listed again after confirmed removal, relisted under a new listing ID with the same requisition (stored MATCH evidence), closed on the employer board but seen elsewhere, unchanged ≥ 30 days — each "x of n"; Ghost Job Risk not summarized. Recurring role group = ≥ 2 roles in one title group, not a repost.
- **Arrangement, timing and history:** arrangement mix and hiring / job-location regions as separate tables (no threshold label); your applications with the Feature 17 outcomes (recorded "no response" apart from nothing recorded); observed listing duration per listing (each listing's own first sighting to its own confirmed removal; still-listed listings as lower bounds) and application-process timing in whole days (progress dates are when you recorded them), values below 5, median from 5; no "hiring speed". Company type from each role's latest completed evaluation (segment, customer type, business model). Windows 30/90/180 days, 1 year, all time (default), custom. Salary only as stated text.

**Feature 17, Personal Job-Search Analytics, is complete: implemented, verified and accepted by Alex on October 31, 2026.** Built to the approved Feature 17 contract (October 31, 2026; Customer Success PRD v1.15 §19):
- **My search** (`/my-search`, top-level navigation after Applications; `GET /api/my-search`): Overview, Application funnel, Roles, Recurring Genuine Gaps, Sources, Where applications are not progressing, Company type; filters for window (30/90/180 days, all time by default, custom), title group, recommendation at application, work arrangement, seniority, first-discovering source and profile version.
- **Outcomes:** Feature 15 rules (application once per job; interview incl. recruiter screen; 30-day maturity). Interview rate over mature applications; offer rate over resolved applications (in-process screening/interviewing/final round excluded); interview → offer over concluded interviews.
- **Recommendation at application:** an exact Mark-as-applied time credits the latest evaluation before it; with a date only, earlier-day evaluations count, later-day are "Evaluated after applying", same-day is "Same-day order unknown".
- **Roles:** title group primary (role classification secondary); evaluator view (Apply rate, Resume Match good+, Alex Fit strong/good) beside outcomes; no composite score; orderings rank only groups with n ≥ 5.
- **Genuine Gaps:** structured GENUINE_GAP assessments by category then exact wording (no semantic merging, never prose); otherwise-good = Apply or Review; active profile version by default; Resume Match versions combined only when declared compatible (v2 only today).
- **Also:** personal outcomes by first-discovering source (user-collected apart; link to Source insights); groups with ≥ 5 mature applications and no interview; Apply recommendations not applied (information only); outcomes by customer segment and type (evaluated only). Disclosure: «These tables show what happened after each stored evaluation or recommendation. They do not measure evaluator accuracy.» No accuracy, effort or learning figures; read-only, no migration.

**Feature 16, Job-Market Analytics, is complete: implemented, verified and accepted by Alex on October 31, 2026.** Built to the approved Feature 16 contract (October 31, 2026; Customer Success PRD v1.14 §19):
- **Market** (`/market`, a top-level navigation entry; `GET /api/market`): one page with Overview, Salary, Roles and titles, Location and work arrangement, Seniority, Requirements, Customer segment and Recommendations, filtered by window, title group, seniority, work arrangement, job region, salary currency, collected by and "Exclude no longer listed".
- **Cohort:** one canonical opportunity per job, every lifecycle status, by first-seen date; **Automated only** by default (jobs first discovered by automated retrieval; a job the user captured first stays out even if found automatically later), **All collected** adds the jobs the user captured first, with the selection-bias note; unresolved possible duplicates both count and the pairs are shown.
- **Salary:** one currency and one basis (base / OTE / unknown) at a time, never converted or combined; median minimum, maximum and midpoint (both bounds only), exact / min-only / max-only counts, 10k midpoint bands, breakdowns within one currency and basis; tiered pay listed tier by tier and never in medians; amounts without a stated currency count toward coverage only.
- **Roles, geography, seniority:** title groups from the discovery terms (longest match, "Other title"), the evaluator's role classification as a separate evaluated-only view; job location, hiring eligibility, work authorization, sponsorship, relocation, EOR and time zones kept apart; persisted seniority only; Unknown always shown.
- **Evaluated jobs only:** job-side requirements (categories, required vs preferred, the highest stated minimum experience requirement per job, top phrases; versions combined only when compatible), customer segment, and the Apply / Review / Skip mix, overall and per first-seen week, with n, coverage and the disclosure «Evaluations are jobs you chose to evaluate. These results describe evaluated opportunities, not the entire collected market.»
- **No verdicts:** counts, coverage and sample labels on every figure; no colouring; read-only, no migration.

**Feature 15, Source Intelligence, is complete: implemented, verified and accepted by Alex on October 31, 2026.** Built to the approved Feature 15 contract (October 31, 2026):
- **Source insights** (`/sources/insights`, part of Sources; no new top-level navigation): for each configured source, and in a separate **User-collected** section for jobs saved with the extension (per site) or entered manually, it shows listings found, new jobs, already known on arrival, repost on the same source, possible duplicates and exclusive jobs; evaluated and useful jobs (Apply or Review, with Apply alone too); applications, interviews and offers; cost per useful job; geographic and employer-ATS coverage; and retrieval success, for 7, 30 or 90 days, all time or a custom range. Each source has a drill-down (`/sources/<id>/insights`) with every listing's provenance, and each `/sources` card shows a last-30-days line.
- **Credit:** each job is credited to the source that found it first; other sources that also listed it are shown as presence ("also listed", "also listed before the outcome") and never added to the totals.
- **Never held against a source:** jobs waiting on the AI budget or a usage limit, being evaluated, whose evaluation failed, dismissed by the user, no longer listed before evaluation, or not yet evaluated. Applications under 30 days old without a response are "awaiting response", not "no interview".
- **No verdicts:** every rate shows its counts; under 5 is an insufficient sample (never used to order or highlight sources), 5–19 a small sample. Nothing ranks, colours, judges or disables a source.
- **Read-only:** no new data, migration, evaluation, retrieval or provider call. Automated database tests now refuse any database that is not an isolated `_test` database.

*(Status before October 29, 2026, kept as written; Feature 14 is now complete: 14B's live acceptance passed on October 29, 2026, `2ccdc7f`.)*

Feature 14 has two parts and is not complete yet. **Feature 14B, the browser-extension companion, is committed as `e6bacc6` (October 20, 2026) and stays open.** Alex's local acceptance passed for the local fixture, LinkedIn (Incognito, logged out), Welcome to the Jungle and revocation. On Greenhouse, Lever and an employer careers page, it showed that the shared normalizers left facts stated only in the job description Unknown (company, location, salary, closing date, work arrangement). The approved correction is implemented and verified (October 23, 2026) and awaits Alex's review, then a minimal retest; it is not committed. It is a shared Core job-text fallback with a safer bare-"$" rule, and no extension- or site-specific parsing. **Feature 14A, browser-assisted retrieval and source corrections, is complete**: committed as `dd77d29` and accepted on October 20, 2026 (Feature 13: `d1bf217`). Features 15–18 follow 14B. Feature 14A:

- **LinkedIn (public, logged-out pages only):** a new source that reads LinkedIn's public job search and public job pages in a headless browser started fresh for each run, with no account, cookies, profile or stored state. It never signs in, applies, saves, follows or messages, and only opens and reads pages, one at a time and at least 5 seconds apart. Any refusal (HTTP 403, 429 or 999), sign-in wall, authwall, checkpoint, CAPTCHA or challenge ends the run, and the source waits through Feature 12's backoff; nothing is retried or worked around.
- **Discovery and details separately:** each run reads up to 4 search pages (at most 100 results; both adjustable within hard caps of 8 and 200) and keeps the Customer Success titles. It then opens at most 20 job pages (hard cap 25). Matches whose page has not been read yet are remembered and read first in later runs, oldest first, even after they leave the search; stored jobs are re-read only when last checked over a week ago. LinkedIn never confirms that a listing is gone.
- **Not enabled yet, but viable:** from the Claude cloud environment, LinkedIn answered the single automated check with HTTP 429 and an anti-bot page, so retrieval stopped there as designed. A separate logged-out check from a local browser loaded normal public results (about 11,000 Customer Success jobs in the United States, with titles, companies, locations and links), under a "Sign in to view more jobs" modal that did not hide them. So LinkedIn is not generally blocked: the cloud result is specific to that environment. The adapter's own check from the local runtime (October 20, 2026) found 60 public jobs on the search page, then the first job page answered HTTP 429 and the run stopped at once with no retry. That is LinkedIn limiting requests, not a fault in the product, so LinkedIn stays unverified and disabled. The source is listed on `/sources` but cannot be enabled until one logged-out check of a real search page and job page succeeds (`pnpm sources:verify linkedin`). It also needs `RETRIEVAL_BROWSER_EXECUTABLE` (a Chromium or Chrome binary) for the retrieval worker.
- **We Work Remotely** now reads its official all-jobs RSS feed and applies the Customer Success title filter itself, instead of one category feed; it never reads WWR's web pages.
- **Wellfound** requests are now at least 12 seconds apart (was 2), still one at a time from the page's embedded data.
- **Audited and unchanged:** Greenhouse, Lever, Ashby, SmartRecruiters, Himalayas, Remote OK, Working Nomads (its public `exposed_jobs` feed, not the site's internal search), Workday (tenant JSON) and Workable (anonymous JSON). Adzuna, then disabled pending verification, was removed as a source on December 8, 2026 (WP1).
- **Welcome to the Jungle / Otta:** now treated as a public-webpage source (it has no public jobs API) rather than ruled out by its terms, but still not enabled, because no tested public page shows usable job records. Its public search page shows no listings. From the Claude cloud environment a browser load was refused (HTTP 403), but a local browser check loaded its public company jobs page without any block; that page needs JavaScript and, once rendered, showed a job count but "We didn’t find any jobs for your search", with no job details.
- **Feature 14B, the browser-extension companion (committed `e6bacc6`; accepted October 29, 2026; earlier: normalization correction awaiting review):** a Chrome extension (`apps/extension`; `pnpm extension:build`, then load `apps/extension/dist` unpacked) that saves the job page you are viewing into your local AI Job Assistant, only when you ask it to.
  - **Before saving:** you see an editable preview and can correct the title, company, location or description; nothing is sent until you press Save.
  - **What it reads:** that one page's job posting: its structured job data; on LinkedIn, only the job-detail areas of a job page; the text you selected; or, except on LinkedIn, the page's main content. It never reads other tabs, history, cookies, or account, profile, messaging or feed content.
  - **Where saved jobs go:** into the same normalization, deduplication, provenance and lifecycle as every other source, shown as "Found via <site> (browser extension)". An unrecognised site is kept as the lowest-priority source and never replaces an employer or ATS link.
  - **Normalization:** Core's shared normalization fills facts the page states only in its text (company, location, pay, work arrangement and so on), including labelled job details shown beside a structured description ("Remote Type: Hybrid"). The extension sends the page's title, and the job's own page content without navigation, footers or other jobs, as neutral context and interprets nothing itself. A field you corrected in the preview is recorded as user-corrected.
  - **Duplicates:** the same job saved from another site is added to the existing opportunity only when they share a listing URL, or a listing or requisition ID at the same company. Otherwise a sufficiently similar copy is flagged as a possible duplicate, and other copies stay separate. Similar text alone never merges anything.
  - **Evaluation:** saving never evaluates. **Request evaluation** uses the existing evaluation path (budget, duplicate-spend protection, queue), and the popup shows the persisted state and recommendation, read-only.
  - **Pairing:** a browser is paired on the new **Extension** page with a credential shown once, stored only as a hash, and revocable.
  - **LinkedIn:** capture complements 14A; it does not change 14A's disabled LinkedIn adapter.
  - Until 14B is accepted, adding a job by hand remains the established way to capture a single page. *(Earlier wording, superseded on October 20, 2026 when 14B was implemented: "Not yet built (Feature 14B): … the next task …". An October 19, 2026 implementation instruction incorrectly treated Feature 14B, the required browser-extension companion, as deferred, an optional future idea and not required. No approved roadmap or authoritative product-scope revision removed Feature 14B from the main product. The October 20, 2026 correction resolved that inconsistency while preserving Feature 14A's accepted implementation.)*

How each source is read (least intrusive method that works):

| Method | Sources |
| --- | --- |
| Official API or feed | Greenhouse, Lever, Ashby, SmartRecruiters, Himalayas, Remote OK, We Work Remotely (RSS) |
| Public feed | Working Nomads (`exposed_jobs` JSON) |
| Public structured data, no browser | Workday (tenant career-site JSON), Workable (anonymous search JSON) |
| Public data embedded in a webpage | Wellfound (conservative 12-second cadence) |
| Browser-assisted, public and logged-out | LinkedIn (unverified and disabled: its local adapter check discovered public jobs, then a job page answered HTTP 429; the Claude cloud check met an anti-bot page) |
| Public logged-out webpage (candidate) | Welcome to the Jungle / Otta (unverified: its tested public pages expose no usable job records) |
| Browser extension, on request (Feature 14B, accepted October 29, 2026) | any job page you are viewing and choose to save, including LinkedIn job pages and Welcome to the Jungle / Otta through the generic reader |
| Browser extension, results page (Mode B; single-pass save; continuous capture passed live November 17–18, 2026 — WTTJ 79 jobs completed, LinkedIn 112 jobs after one manual Resume — later corrections verified offline, no live re-acceptance or unattended LinkedIn completion yet) | up to 25 already-loaded jobs on a LinkedIn results page (enabled; details read automatically with the verified logged-out mechanism); Welcome to the Jungle / Otta not offered by default (P1 blocked, P3 unsupported; P2 background tabs implemented offline, not live-accepted). Continuous capture of a whole LinkedIn or WTTJ search in batches of 25 (November 15, 2026; verified offline, not live-accepted) |

*(Earlier status, superseded on October 19, 2026 when Feature 13 was committed as `d1bf217`. It read as follows.)*

Feature 13, posting history and listing removal, is implemented and verified on the isolated test database and awaiting user review; it is not committed. Feature 12 was committed as `f10a02b` (October 18, 2026). Feature 13 adds an objective posting history for retrieved listings, without changing how they are retrieved, ingested, deduplicated or evaluated:

- **What a run saw:** each run records the IDs of every listing the source listed, before the role-title filter, so a listing whose title changes is still seen. Only Greenhouse, Lever and Ashby, and Workday and SmartRecruiters when a run reads their stated total in full (exactly that many listings), can confirm that a listing is gone; the other sources only record sightings.
- **Removal and reappearance:** a listing missing from one complete check is "Not found in the latest complete check"; missing from two, at least 24 hours apart, it is "No longer listed". A listing that returns is "Listed again". An expiry date a source states is shown, but is never treated as removal.
- **Source settings:** changing what a source retrieves (its board, site, company or career site) starts fresh tracking; changing it back does not bring the old history back. Listings found before Feature 13 show "Last observed …; current status unknown" until they are seen again.
- **Where it shows:** a "Posting history" section on the opportunity page with objective facts (for example "Listed on the employer's board" or "Removed by the employer, still visible elsewhere"), a "No longer listed" dashboard badge when every source that can confirm it has, and a warning, not a block, before evaluating such a listing. Nothing closes or archives an opportunity automatically.
- **Evaluator:** the facts are ready in Ghost Job Risk's input shape but are not passed to the evaluator yet; Ghost Job Risk stays Unknown, and evaluation cost and recommendations are unchanged, until the coordinated evaluator integration.

*(Earlier status, superseded on October 19, 2026 when Feature 12 was committed as `f10a02b`. It read as follows.)*

Feature 12, source health and conservative retrieval, is implemented and verified on the isolated test database and awaiting user review; it is not committed. Feature 11B was committed as `2a1d8c2` (October 18, 2026). Feature 12 adds deterministic health and backoff around the existing sources, without changing any adapter:

- **Stopping politely within a run:** a server error (any 5xx, now its own `SERVER_ERROR` code), like a rate limit (429) or an access refusal (401/403), stops all further requests to that source for the run. Nothing is retried within a run.
- **Waiting between runs:** after a source failure the next run waits longer each time, up to once a week; an access refusal or a changed response format waits at least a day. A source's own Retry-After (on a 429 or 503) is honoured in full, however long. Failures on our side (an interrupted worker, an internal error) never count. No source is ever disabled automatically.
- **Run now:** it can never override a rate limit ("Rate limited until …") or a wait the source asked for ("Retry after … (requested by the source)"). Our own backoff can be passed once with an explicit "Run now anyway". Changing a source's settings clears only our own backoff; enabling or disabling a source keeps any wait.
- **Health on `/sources`:** Healthy, Degraded, Failing, Needs attention, Rate limited or Waiting, with the last attempt, the last successful retrieval, the next run and why, the latest failure, a stale note when no successful retrieval happened for two schedule intervals, and an empty-result note. A run stopped part-way by the source never counts as a successful retrieval.
- **`pnpm app:doctor`:** read-only warnings for enabled sources that are rate limited, waiting, failing, need attention or are stale.
- Listing expiry and removal detection moved to feature 13 (posting history).

*(Earlier status, superseded on October 18, 2026 when Feature 11B was committed as `2a1d8c2`. It read as follows.)*

Feature 11B is implemented and verified on the isolated test database and awaiting user review; it is not committed. Feature 11A was committed as `fad2341` (October 18, 2026). 11B adds the verified public/guest-endpoint and public-HTML sources to the same retrieval path:

- **Workday** (employer ATS): add an employer's career-site address (for example `https://acme.wd5.myworkdayjobs.com/External`). Each run reads a bounded window of the first 100 postings Workday's listing returns (5 pages of 20; Workday does not state their order) and fetches the full details of matching titles, at most 25 per run, postings not seen before first. The company comes from the posting (an optional company name is used only when it is missing).
- **Workable** (job board): the Jobs by Workable search for "customer success", with no setup. Each result already has its full text, so no extra requests are made per job. A run reads a bounded window of the search results (up to 5 pages, relevance order, not newest first).
- **Wellfound** (startup marketplace): the public Customer Success role page, with no setup. Listings are read from the page's embedded data (complete descriptions), up to 11 pages per run, at least 2 seconds apart. Compensation is shown as the source states it and is not normalized.
- **Welcome to the Jungle / Otta** is listed but cannot be enabled: its logged-out site now shows a sign-up and matching flow instead of a public job search, so no listing interface could be verified. It may be reconsidered with browser-assisted retrieval (feature 14).
- Everything else works as in 11A: title-only discovery, complete descriptions, cross-source deduplication with the employer's link preferred, changed listings kept as linked versions, no automatic evaluation, and the same safety limits.

*(Earlier status, superseded on October 18, 2026 when Feature 11A was committed as `fad2341`. It read as follows.)*

Feature 11A is implemented and verified on the isolated test database and awaiting user review; it is not committed. It adds automated retrieval from the verified official API and feed sources:

- **Sources:** Greenhouse, Lever, Ashby and SmartRecruiters (employer ATS), plus Remote OK, We Work Remotely, Himalayas and Working Nomads. Each was verified against one approved live response and a small committed fixture. Adzuna, listed then but never verified or enabled, was removed as a source on December 8, 2026 (WP1).
- **`/sources`:** add, configure, enable or disable a source, Run now, view run history, remove (archived when it has history) or restore. Sources start disabled and run every 12 hours once enabled.
- **Discovery:** only listings whose title contains a Customer Success core or adjacent role-family term are kept. The complete description and raw source data are preserved.
- **Deduplication across sources:** exact duplicates are attached (engine `core-dedup-v2`, with source-scoped listing IDs) and possible duplicates are flagged. An employer-ATS application link replaces an aggregator's, and a link you entered is never replaced.
- **Re-retrieval:** an unchanged listing only updates last-seen times. A changed listing is kept as a linked new version, shown as "Listing changed since first seen", while the original description stays. *(Superseded October 23, 2026: a changed version of the originating listing now becomes the job's current facts and description, with every version kept; see "Job-text fallback" above.)*
- **No automatic evaluation:** retrieved jobs arrive unevaluated, and evaluation stays your choice within the budget.
- **Safety:** an identifying User-Agent, a 20 s timeout, a 10 MB response ceiling, at least 1 s between requests to a host, a stop on 429 or 403, and one retrieval worker at a time.

Feature 11B (the verified public/guest-endpoint and public-HTML sources) follows as a separate acceptance unit.

*(Earlier status, superseded on October 18, 2026 when the gap closure was committed as `d573acf` on October 17. It read as follows.)*

The Features 1–10 Gap Closure is implemented and verified on the isolated test database and awaiting user review; it is not committed. It followed a read-only audit of features 1–10 (October 17, 2026) and closes these gaps:

- **Feature 9, deduplication with provenance retention:**
  - an exact duplicate capture (same listing URL, or the same job ID at the same company) is added to the saved opportunity as another source instead of becoming a second opportunity;
  - a possible duplicate is flagged for review and never merged;
  - "Not the same job" decisions are reversible.
- **Feature 10:** a paid evaluation, or a deferred resume, is refused when an exact duplicate already has an evaluation or a pending request. The check is serialized, so simultaneous requests cannot both pay.
- **Features 2 and 8:** company names are normalized and reused, so the dashboard company filter treats spellings of one company as one company. An explicit, additive `pnpm db:backfill-dedup` covers existing data; it is not run automatically.
- **Feature 3:** evaluation-history rows show the profile and evaluator versions behind them.
- **Feature 6:** an optional stated time-zone requirement, never read from the job text and withheld from the evaluator.
- **Feature 7:** AI usage and spend by domain and source on `/budget`.
- Phone-width layout fixes on the opportunity page and `/profile`.

The Task 1–9 completion pass and the post-Task-9 versioned PRD/TDD/Semantic Evaluation Playbook update are complete. *(Earlier status, superseded on October 17, 2026: "No main-product implementation task is open … The next step is an audit of any remaining gaps in features 1–10.")*

### Evaluator acceptance state

*(Historical; superseded by the December 5, 2026 evaluator freeze — policy v5 integrated and accepted; see [Evaluator Status §22](EVALUATOR_STATUS.md#22-final-evaluator-baseline-and-acceptance-december-5-2026).)*

The evaluator routing policy is locked on the evaluator branch.

The main-product branch runs its own unit, DB-backed integration and E2E suites with deterministic fixtures on every task. What stays deferred until all intended main-product work is complete:

- DB-backed and E2E acceptance of the merged evaluator contracts;
- whole-product acceptance;
- any final live provider verification;
- measurement of the current-contract evaluation cost.

## Next Main-Product Work

Task 8 and Task 9 are complete. In order:

1. Done: the post-Task-9 versioned PRD/TDD/Semantic Evaluation Playbook update (Core AI Framework PRD v1.5, Customer Success PRD v1.4, Core Platform TDD v1.6, Customer Success TDD v1.4, Semantic Evaluation Playbook v1.3).
2. Done: the Features 1–10 Gap Closure (`d573acf`, October 17, 2026). *(Earlier step: "Now: the Features 1–10 Gap Closure. The audit is complete; the implementation is verified and awaiting review, then the versioned-specification check and the commit.")*
3. Done: Feature 11A (`fad2341`, October 18, 2026), with Core AI Framework PRD v1.7, Customer Success PRD v1.6, Core Platform TDD v1.8 and Customer Success TDD v1.6. *(Earlier step: "Now: Feature 11A, implemented and verified, awaiting review.")*
4. Done: Feature 11B (`2a1d8c2`, October 18, 2026), with Core AI Framework PRD v1.8, Customer Success PRD v1.7, Core Platform TDD v1.9 and Customer Success TDD v1.7. *(Earlier step: "Now: Feature 11B, implemented and verified, awaiting review.")*
5. Done: Feature 12 (`f10a02b`, October 18, 2026), with Core AI Framework PRD v1.9, Customer Success PRD v1.8, Core Platform TDD v1.10 and Customer Success TDD v1.8. *(Earlier step: "Now: Feature 12, source health and conservative retrieval, implemented and verified, awaiting review.")*
6. Done: Feature 13 (`d1bf217`, October 19, 2026), with Core AI Framework PRD v1.10, Customer Success PRD v1.9, Core Platform TDD v1.11 and Customer Success TDD v1.9. *(Earlier step: "Now: Feature 13, posting history and listing removal, implemented and verified, awaiting review.")*
7. Done: Feature 14A (`dd77d29`, accepted October 20, 2026), browser-assisted LinkedIn retrieval and source corrections, with Core AI Framework PRD v1.11, Customer Success PRD v1.10, Core Platform TDD v1.12 and Customer Success TDD v1.10; LinkedIn stays unverified and disabled. *(Earlier step: "Now: Feature 14, … implemented and verified, awaiting review.")* *(Corrected October 20, 2026: this step previously also called the browser extension deferred and optional, following an October 19 implementation instruction; see the correction note under "Main-product tasks".)*
8. Done: Feature 14B, the browser-extension companion (committed `e6bacc6`; live acceptance passed October 29, 2026, `2ccdc7f`), completing Feature 14. *(Earlier step: "Now: Feature 14B … awaiting Alex's review. Then come the minimal human retest, acceptance and the commit. Feature 14 is not complete until 14B is accepted, and Feature 15 has not started.")*
9. Done: Feature 15, Source Intelligence, implemented, verified and accepted October 31, 2026, with Core AI Framework PRD v1.15, Customer Success PRD v1.13, Core Platform TDD v1.16 and Customer Success TDD v1.13. *(Earlier step: "Now: Feature 15 … awaiting Alex's review, then the commit.")*
10. Done: Feature 16, Job-Market Analytics, implemented, verified and accepted October 31, 2026, with Core AI Framework PRD v1.16, Customer Success PRD v1.14, Core Platform TDD v1.17 and Customer Success TDD v1.14. *(Earlier step: "Now: Feature 16 … awaiting Alex's review, then the commit.")* *(Earlier step: "Next: main-product features 16–18 (Feature 16 has not started)".)*
11. Done: Feature 17, Personal Job-Search Analytics, implemented, verified and accepted October 31, 2026, with Core AI Framework PRD v1.17, Customer Success PRD v1.15, Core Platform TDD v1.18, Customer Success TDD v1.15; accepted and committed. *(Earlier step: "Now: Feature 17 … awaiting Alex's review, then the commit.")*
12. Done: Feature 18, Company Intelligence, implemented, verified and accepted October 31, 2026, with Core AI Framework PRD v1.18, Customer Success PRD v1.16, Core Platform TDD v1.19 and Customer Success TDD v1.16; accepted and committed. Main-product features 1–18 are complete. *(Earlier step: "Now: Feature 18 … awaiting Alex's review, then the commit.")* *(Earlier step: "Next: main-product feature 18, company intelligence (not started).")*
13. Done: deliberate evaluator/product integration, committed as `45d5fff` on November 2, 2026. Ghost Job Risk remains deterministically Unknown while its required evidence is insufficient.
14. Done: the new post-baseline pre-evaluator triage admission/backlog enhancement, committed as `5ac3c9d` on November 2, 2026.
15. Done: the Milestones 1–10 historical integrity audit (Codex, against `45d5fff`): materially complete, with 0 critical, 0 major, 0 partial and 0 missing findings and no freeze blocker. *(Earlier step: "Next (not started): the Milestones 1–10 historical integrity audit, using `45d5fff` as the pre-triage reference.")*
*(Historical; superseded by the December 5, 2026 evaluator freeze — policy v5 integrated and accepted; see [Evaluator Status §22](EVALUATOR_STATUS.md#22-final-evaluator-baseline-and-acceptance-december-5-2026).)*
16. Now: extension Mode B, bounded results-page ingestion (Revision 5 plan). It is implemented on `integration/final-evaluator-product` after `e84c1cc` and verified offline on the test database; it awaits Alex's review and commit approval.
17. Then: F0 fixtures and the bounded P1 experiment per site (Alex, local), and each site's targeted live acceptance. Mode B is complete only for sites meeting its completion criterion.
18. Then: the final whole-product regression gate, the final evaluator live acceptance (D8, separately authorized), and the next formal PRD/TDD versions covering triage and the extension together, then the freeze.

Features 19–23 remain later add-ons (see below).

Retrieval flow:

```text
Job Sources
→ Retrieval / Scraping
→ Normalization
→ Deduplication
→ Existing Evaluator
→ Apply / Review / Skip
```

The retrieval layer should feed the existing evaluator rather than redesign it.

## Awaiting Final Integration or Acceptance

*(Historical; superseded by the December 5, 2026 evaluator freeze — policy v5 integrated and accepted; see [Evaluator Status §22](EVALUATOR_STATUS.md#22-final-evaluator-baseline-and-acceptance-december-5-2026).)* Final product integration testing is now underway, including the separate source-specific normalization investigation; its final acceptance is pending.

These happen only at the final evaluator/product integration, after features 1–18 are complete:

- merging the evaluator branch: routing lock, October 10–13 contract repairs, Milestone 4 alignment and its October 25 compensation-basis correction;
- removing the five released Task 7 fields, plus `compensationBasis`, from `fieldsWithheldFromEvaluator`, and replacing the evaluator's temporary compensation-basis compatibility read with the native Core field;
- the open Codex reviews listed in `HANDOFFS.md`;
- the `Recommendation.evidenceReferences` drift decision;
- full DB-backed, E2E and live acceptance of the integrated evaluator;
- current-contract cost measurement;
- the evaluator freeze and the deliberate merge.

## Later Add-ons Only

The following are not part of main-product acceptance:

- company watchlists;
- proactive notifications/follow-ups;
- calendar integration;
- email integration;
- application assistance such as resume tailoring, cover letters, application questions, interview preparation, and skills-gap/learning assistance.

Beyond the Customer Success product:

- additional domain assistants;
- additional deferred features defined in the authoritative PRDs/TDDs.

## Current Boundaries

- Core remains domain-neutral.
- Customer Success owns its salary thresholds and affordability policy.
- Retrieval must feed the existing normalization/dedup/evaluator boundary rather than create a second evaluator.
- The browser extension (Feature 14B, required; accepted October 29, 2026) is a companion to the same application, backend, data, evaluator, lifecycle, provenance, budget, and dashboard; it never becomes a second evaluator.
- Extension Mode B reads only cards already loaded in the user's own page (at most 25 per action; no autoscroll, paging, crawling, clicking or navigation). The one exception is continuous capture (November 15, 2026), started explicitly by the user for one search: it loads more results only through the site's own "See more jobs" control (LinkedIn) or the same search's next page number (WTTJ), in the user's own tab, paced, with batches of at most 25 and no duration limit; it stops at once on any restriction. Its automatic detail reading uses only a site's verified, logged-out mechanism, and it hands jobs to the existing triage-gated evaluation request, never to the evaluator directly.
- Browser-assisted retrieval is public and logged-out only: no account, cookies or stored state, no account actions, and no proxy rotation, stealth, fingerprint changes, CAPTCHA solving or access-control bypass.
- Paid provider calls require explicit authorization.
- Experiments/tests must not use the normal application database without explicit authorization.
- Historical milestone/status documents should remain truthful history; current-state documents should reflect the latest accepted implementation.
