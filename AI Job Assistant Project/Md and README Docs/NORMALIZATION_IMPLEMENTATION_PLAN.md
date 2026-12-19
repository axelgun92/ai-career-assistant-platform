# Final Normalized Opportunity Investigation — Findings and Implementation Plan (Dec 7, 2026; corrected revision, with Amendment L) — Dec 8 consolidated revision (decisions approved; implementation authorization pending)

## Context
- **Why:** a closing investigation of Normalized Opportunity extraction and normalization, covering:
  - a Source Technical Schema Inventory;
  - a JD Language-Pattern Inventory;
  - a permanent Coverage and Regression Matrix;
  - product-wide missing-information resolution;
  - the approved complete removal of Adzuna;
  - the approved language eligibility capability (Amendment L);
  - a bounded implementation roadmap.
- **Inputs:**
  - accepted baseline `d87635111a6340490af8bbd18cfacf3cfe3c4ab0` (integration/final-evaluator-product);
  - the Codex bundle `normalized-opportunity-audit-2026-12-07.zip`, extracted read-only to `/tmp/claude-0/-home-user-ai-career-assistant-platform/10772820-f03b-5507-b78f-ce12a7622440/scratchpad/evidence-2026-12-07/bundle`;
  - the Dec 6 audits.
- **Not changed:** no code, test, fixture, document or database. The evaluator stays frozen.
- **Evidence references:** `B:` = bundle path; `T:` = test at d876351; `C:` = code at d876351.
- **Status (December 19, 2026):**
  - all decision-register items approved by Alex on December 8; implementation authorized the same day, unified with the Language Eligibility Plan rev 2.1;
  - step 5 (language eligibility: WP-C1, WP-L1 to WP-L4 and the later corrections) is **complete: accepted on December 18 and integrated into `integration/final-evaluator-product` at `c1a41d6`**;
  - step 6 resumes on that baseline: WP0 and WP1 were reconciled, **accepted and integrated on December 19, 2026** (see "WP0 reconciliation" after section H);
  - WP2 (coverage completion) on `claude/wp2-coverage-completion-2026-12-19` (record in `IMPLEMENTATION_LEDGER.md`) is not accepted or integrated:
    - Codex judged the first candidate NOT READY;
    - Alex approved a revised WP2: a systemic repair (Phase 0, complete December 19), then a fresh live authentic corpus (Phase 1 pilot, awaiting approval; then Phase 2);
    - WP3–WP6 are pending.
  - Progress: `IMPLEMENTATION_LEDGER.md`.
- *Superseded status (December 8):* consolidated roadmap ready for final review and explicit implementation authorization; no implementation performed.

### Integrated technical clarifications (Alex-directed revision)
1. Conditional language requirements preserve source-established conditions; user-dependent applicability is computed only during eligibility assessment.
2. Nested ALL_OF / ANY_OF expressions are evaluated recursively; rejection and uncertainty follow the complete expression, not isolated leaves.
3. V4 deferral permits postponing an unresolved mapping, never implementing an unsupported interpretation.
4. This complete document is the authoritative working roadmap. Before approval, incorporate all F1 findings, resolved decisions, safeguards, dependencies and approved deferrals directly into it. After language eligibility closeout, reconcile only completed work, the new baseline, implementation findings and affected dependencies. Preserve unaffected approved content.

### Final targeted corrections (previous revision)
1. **Section B:** the six-question structure (Q1–Q6) is completed for every retained source and path. Missing answers are filled from the existing findings, or classified explicitly as UV (unverified), EXT (externally unavailable) or NA. The Lever and Ashby multi-location semantics are now stated as unverified rather than assumed.
2. **Lever and Ashby multi-location (V4):** semantic verification moves into F3, before WP4. It distinguishes alternative job locations, employer offices, remote eligibility and primary vs secondary. Acceptance confirmation stays in F4. If evidence is insufficient: a documented limitation and an approved deferral, never an unsupported mapping. The S5 finding (not promoted today) is preserved.
3. **Amendment L, `jdLanguage`:** profile-independent. It stores the detected substantive languages, the complete and partial versions, mixed and uncertain content, evidence and confidence. The eligibility layer compares these with the accepted languages, so a profile change needs no re-normalization.
4. **Amendment L, requirements:** the representation must preserve per-language proficiency and modality, simultaneous and alternative requirements and nested combinations, language-specific conditions, per-requirement evidence, and uncertainty or conflicts, without flattening. The schema is reserved for the language plan.
5. **Deferrals:** the plan now distinguishes synthetic coverage available, real evidence required, proposed deferral (status `PROPOSED_DEFER`) and approved deferral (status `DEFER`, which needs Alex's approval, a limitation, the approver and a date). No DEFER is assigned without approval.

### Corrections in the previous revision
1. **Section B** restored to the full original six-question detail for every source and path. The language-metadata findings are merged into each source.
2. **Sections A, C and E** restored to their original detail. Language rows were added to C; E's counterfactual figures are labelled as upper-bound arithmetic, not established improvements; the WTTJ explanation is marked provisional pending V2.
3. **Sections F and H:**
   - verification that can change a decision or the scope (V1, V2, V3, V5, V7) now runs before the larger plan is approved;
   - each item states its question, evidence, dependent decision, timing, completion criteria and whether an unresolved result blocks approval;
   - four verification categories are separated.
4. **Decision register:** historical note superseded by the December 8 approval record below.
5. **Sequence** restated as Alex's eight steps.

---

## J. Executive summary for Alex (plain English)

1. **Sources.**
   - **API/feed adapters** (Greenhouse, Lever, Ashby, SmartRecruiters, Workday, Workable, Wellfound, Remote OK, We Work Remotely, Himalayas, Working Nomads):
     - Real API samples exist for all of them, and the common fields map correctly.
     - Three adapters drop or blur real location data: Ashby (secondary locations), Lever (all locations), We Work Remotely (hiring region).
     - Three APIs (Greenhouse, SmartRecruiters, Workable) state the posting language.
     - Your acceptance data contains no API/feed jobs.
   - **Extension sources** (LinkedIn, WTTJ, Greenhouse and Ashby pages): the shared code is sound. The gaps are specific representation classes: combined header lines; grouped "or" locations; non-English text.
2. **Earlier investigations** were thorough for the failing postings, not for each source's full data shape. Hence the permanent matrix.
3. **Residency is the most frequent Needs Review reason:** Unknown on 71/74 LinkedIn jobs and 26/26 WTTJ batch jobs. Under the specs, a city or office location never establishes where candidates may live. V1 and focused profile verification are complete; overall review reduction remains unmeasured.
4. **LinkedIn arithmetic, not an established improvement:** removing reasons from the 69 historical reviews shows that clearing work arrangement alone, or arrangement plus residency, releases 0. Clearing residency, arrangement and the residency-dependent salary branch gives an upper bound of 11, or 19 if undisclosed salary is also cleared. Whether any of these can legitimately be cleared depends on V1 and the decisions.
   - V3 completed: 19 Salesforce jobs, 16 not fully remote and 3 conditional alternatives; no general precision estimate.
   - The logged-out employer link is unavailable (external limitation).
5. **WTTJ:**
   - Earlier real tests covered English US pages correctly.
   - Provisional explanation: the batch was mostly French Paris jobs and San Francisco city jobs, tagged "Not specified" or untagged.
   - V2 completed: 20 Occasional remote, 5 Not specified, 1 Fully-remote; tags retained in page context. See F1 closeout. French JDs are handled by language eligibility.
6. **Confirmed defects:** S1, S2 (regression), S3, S5, S6, S7 (residency and location).
7. **Order of work (Alex's eight steps):**
   1. finalize this plan;
   2. complete the decision-relevant verification;
   3. resolve the decisions and approve;
   4. prepare the language plan;
   5. implement, verify and publish language eligibility;
   6. resume this plan on the new baseline;
   7. combined verification and closeout;
   8. resume integration testing.
8. **Adzuna removal:** small and non-destructive. V7 confirms the historical rows first.
9. **Recurrence is prevented by:** the matrix plus completeness checks; meaningful asserting tests; the real-corpus differential; the AGENTS.md workflow.

---

## A. Historical reconciliation addendum
- I confirm Codex's findings (`B:CLAUDE-HANDOFF.txt`, `B:local-reconciliation.json`):
  - the active acceptance checkout is clean at the accepted commit;
  - no approved committed correction is missing;
  - all remote branches are ancestors of d876351 (Dec 6 audit);
  - the merge 45d5fff kept every product extraction and normalization file.
- The older Windows checkout (76ce118, `claude/gallant-pasteur-y1ou3i`, dirty) holds earlier forms of logic the baseline already contains in newer form:
  - `onTargetStatementFor` (since 6536ef8; still in `C:packages/normalization/src/index.ts`);
  - `remotePrimary` / `fullyRemoteLead` (51f3279, still in `job-text-facts.ts`);
  - `residenceVerb, openTo, basedIn` (8c91c8c → 05cb9c6, still in `residency.ts`);
  - its `compensationTiers` type lacks the later `scope` member.
  - None of this is lost work. Do not transplant.
- Stashes 4c96541 (WTTJ acceptance evidence SQL and JSON) and ce70bbf (docs), plus untracked Windows fixtures (Greenhouse SafeBreach, SmartRecruiters apply entries, round-2 captures and tests), are investigative leads only.
- The S2 regression is confirmed independently by Codex and me:
  - 754f956 (Oct 14) read "Remote (US or Canada)" and "Remote - US or Canada" as NON_US [US, CA];
  - 6536ef8 (Oct 26) split on "or" before reading the scope, so both became Unknown;
  - no residency test ever covered the form;
  - it is documented as supported in HANDOFFS.md:1037, CURRENT_PROGRESS.md:3554 and the `residency.ts:171` comment.
- New observation 1: triage `residency-unknown` (`C:domains/customer-success/src/triage/pre-evaluator-triage.ts:63-75`, invoked at :377) applies whatever the arrangement is. Every job without an explicit residency statement, including on-site and hybrid city jobs, is held. This is consistent with TDD 283 and Architecture README 121/138 ("an ordinary job or office location never sets eligibility").
- New observation 2: manual record 0a2611a6 (opportunity eb7adc69-…) states "Full-time, remote within the United States. Annual base salary: $80,000-$100,000 USD", yet its stored arrangement, residency and employment type are Unknown (`B:normalized-field-coverage.csv`, Manual cohort). Possible causes: an older normalizer version, user-declined fields (`declined()` in `C:packages/normalization/src/index.ts:200-230`), or a reader miss. Unresolved → V5.

---

## B. Source Technical Schema Inventory

### Shared pipeline (reviewed once)
1. **Acquisition:**
   - adapter (`C:packages/discovery/src/adapters/*.ts`) via `buildRetrievedListing` (`C:packages/discovery/src/listing.ts`). Content hash `listingContentHash` covers title, company, location, description, dates, URLs, `structured` and `material`; each `sourceFacts` value must also be in `material` (:110);
   - or extension `extractJobPosting` (`C:apps/extension/src/extract.ts`): JSON-LD `structured()` → `microdata()` → `linkedInReader()` → selection → `mainContent()` (title and description only), plus `pageContext()` (the job container plus `jobMetadataPanels`; not on LinkedIn);
   - then `buildCaptureEnvelope` (`C:apps/extension/src/envelope.ts`) → `capturedListing` (`C:apps/web/src/server/extension-capture.ts:154`), shared by Mode A and Mode B; site rules: WTTJ, Otta and LinkedIn validThrough is a listing expiry; the LinkedIn `searchWorkplaceFilter` comes from `page-capture-acquisition.ts:425`.
2. **Normalization:**
   - `createRetrievedOpportunityNormalizer` (`C:packages/normalization/src/retrieved.ts`) for adapters, Mode A and Mode B;
   - `createManualOpportunityNormalizer` (`C:index.ts:120`) for manual and paste;
   - both use `readJobTextFacts` (`job-text-facts.ts`: labelled values, page-context bare lines at :710 for place lists and :1050 for arrangements, sentence readers), `parseResidency` (`residency.ts:271`, `readLocation` :173), `parseCompensation` (`compensation.ts`), `primaryCountryTier` / `primaryLocationTier` (`salary-tiers.ts`), `standardizeEmploymentType` (`position.ts:73`), and `baseAndOnTargetStatements` (`job-text-facts.ts:1624`, used only at `retrieved.ts:492` when a source range exists).
3. **Persistence:** `C:database/src/manual-opportunity-repository.ts`.
   - Capture: dedup via `decideDuplicates` (`C:packages/deduplication/src/engine.ts`), exact MATCH on a URL key, or listing or requisition ID plus company.
   - Attach (:712-715): "fields … are not changed"; only `applyApplicationLinkPrecedence` applies.
   - `reprojectCurrentFacts` runs for the originating listing only. Evidence-only rules apply to extension re-reads. D1 correction is supported.
   - SAME_JOB merges nothing (`schema.prisma:57-62`).
4. **Downstream:**
   - `triageCustomerSuccessOpportunity` (`pre-evaluator-triage.ts:360`): seniority, employment, salary, residency, arrangement and authorization reasons;
   - `workAuthorizationRelevance` (`C:packages/core/src/eligibility.ts:83`; S7 at :93 and :101);
   - the evaluator subject excludes `fieldsWithheldFromEvaluator` (`C:database/src/evaluation-repository.ts:29`).
5. **Precedence:** user-confirmed > structured > dedicated field > page title > text fallback.
6. **Contract:** 41 fields at the d876351 baseline (`B:normalized-field-coverage.csv`). The future contract is 43, adding `jdLanguage` and `languageRequirements` (Amendment L).

The questions per source: (Q1) structured fields; (Q2) meaning; (Q3) multiple values; (Q4) alternative structures; (Q5) API vs page; (Q6) JD-only facts. Then the mapping, evidence, tests and status.

### Greenhouse (API: boards-api; Mode A: job-boards pages; Mode B: NA)
- **Q1:**
  - `GET boards-api.greenhouse.io/v1/boards/{board}/jobs?content=true`;
  - per job: `id`, `title`, `location.name`, `company_name`, `content` (HTML), `first_published`, `updated_at`, `requisition_id`, `absolute_url`, `departments[]{name}`, `offices[]{name, location}`, `metadata[]{id, name, value, value_type}`, `application_deadline`, `internal_job_id`, `data_compliance`, `language` (ISO 639-1, "en" ×3 in the fixture);
  - `pay_input_ranges` appears only with `pay_transparency=true`, never requested (the ClearGov and Submittable reads had [] Dec 3).
- **Q2:**
  - `location.name` is the employer's free text;
  - `offices` are office records (TDD §51: never eligibility);
  - `metadata` is board-custom (e.g. "Quota Coverage Type");
  - `language` is the employer-selected posting language.
- **Q3:** multi-location is ";"-joined text ("Remote, Canada; Remote, United Kingdom; Remote, United States"); offices are an array ("Remote - US").
- **Q4:** location in the API or the page header; salary only in content (pay ranges unused).
- **Q5:** real job-boards pages carry no JSON-LD. The extension uses main-content (no company or location); the header line ("United States, Remote" or "Remote") reaches page context only.
- **Q6:** arrangement, employment type, salary and basis, authorization, sponsorship, residency, language requirements.
- **Mapping** (`C:greenhouse.ts:70-102`):
  - requisitionId, company_name, location.name, `htmlToText(content)`, first_published, absolute_url (SOURCE_POSTING_PAGE), single department, application_deadline;
  - `offices` go to material and metadata;
  - custom `metadata` and `language` are not stored;
  - no salary, employment type or workplace mapping.
- **Evidence:**
  - real API fixture `B:evidence/baseline/tests/fixtures/sources/greenhouse/response.json` (3 jobs; GitLab);
  - real API reads of ClearGov 4528853009 and Submittable 6236293004 (Dec 3, scratch);
  - Mode A: `B:evidence/acceptance/Greenhouse/{44e726bd (ClearGov), 16768071 (Submittable), 5413de5d (OneStream)}.json` and SafeBreach (`B:…/real-captures/feature-14b-live-round-2.json`).
- **Tests:**
  - `T:tests/unit/adapter-normalization-contract.test.ts:97-107` asserts GitLab 8716179002 salary, department, requisition and apply URL, and 8877426002 residency US and date. It does not assert 8716179002 residency.
  - Mode A tests in `live-acceptance-batch.test.ts` and `cross-source-final-batch.test.ts` use synthetic JSON-LD (not representative). Healthie convergence is synthetic (`tests/support/healthie-fixture.ts`).
- **Status:**
  - RT: title, company, JD, posting date, requisition ID, application URL, JD single-range salary (ClearGov BASE 75–85k, GitLab);
  - DEF: S1 Mode A header line (ClearGov); S2 and S3 multi-option residency (GitLab: false US_REQUIRED from the pay-scope sentence); S9 (Submittable authorization and visa wording); S8 Submittable base+OTE (spec conflict, D1);
  - EXT: employment type and workplace (not in the API);
  - UV: custom metadata usage across boards; pay_input_ranges;
  - EXP: offices are never eligibility (D-9);
  - R: `language` (unmapped).
- **Risks:** shared residency and page-context changes affect all main-content sites.

### Lever (API: api.lever.co/v0/postings; Mode A: jobs.lever.co pages)
- **Q1:** `id`, `text`, `categories{location, allLocations[], commitment, team, department}`, `workplaceType` (remote, hybrid, onsite, unspecified), `descriptionPlain` / `description`, `lists[]{text, content}`, `additional`, `hostedUrl`, `applyUrl`, `createdAt`; `salaryRange{min, max, currency, interval}` documented but not present on the verified site. No language field in the sample.
- **Q2:**
  - `categories.location` is the posting's primary location label;
  - `allLocations` is a location array whose semantics are **unverified** (alternative job locations vs employer offices vs remote eligibility; V4);
  - `commitment` is the employer's employment-type label (free text);
  - `workplaceType` is Lever's structured workplace;
  - `team` and `department` are organisational labels.
- **Q3:** the `allLocations` array (single-element in every real sample; no real multi-value sample, V4).
- **Q4:**
  - location: primary `categories.location` or the `allLocations` array;
  - arrangement: structured `workplaceType` or JD text;
  - compensation: documented `salaryRange` (never observed, UV) or JD text;
  - description: `description` plus `lists[]` plus `additional`.
- **Q5:** hosted pages carry JSON-LD (14B Mongoose and Wing, reported; not committed). The page's representation of multiple locations is UV.
- **Q6:** salary (when `salaryRange` is absent), authorization, sponsorship, residency, language requirements.
- **Mapping** (`C:lever.ts:91`):
  - location = `categories.location` only; `allLocations` goes to material and metadata;
  - company from config; commitment → employmentType; structured workplaceType;
  - description = description + lists + additional;
  - applyUrl (SOURCE_APPLY_URL).
- **Evidence:** `B:…/sources/lever/response.json` (3 real, single location). No Mode A page committed. No real multi-location sample.
- **Tests:** `adapter-normalization-contract.test.ts:110-116` (/apply, workplace ONSITE, DC bare-$ USD derived, department).
- **Status:**
  - RT: workplace, commitment, apply URL, department, JD salary;
  - DEF (implementation analysis): S5 `allLocations` not promoted;
  - UV: salaryRange; Mode A pages; multi-location sample and semantics (V4, before WP4).

### Ashby (API: api.ashbyhq.com/posting-api/job-board/{board}; Mode A: jobs.ashbyhq.com)
- **Q1:** `id`, `title`, `location`, `secondaryLocations[]{location, address}`, `address.postalAddress{addressCountry, addressRegion, addressLocality}`, `workplaceType` (Remote, Hybrid, OnSite), `isRemote`, `employmentType` (FullTime, …), `compensation{compensationTierSummary, compensationTiers[]{components[]{compensationType: Salary|Commission|Bonus|EquityPercentage…, minValue, maxValue, currencyCode, interval}}}`, `publishedAt`, `jobUrl`, `applyUrl`, `descriptionHtml` / `descriptionPlain`, `department`, `team`. No language field.
- **Q2:**
  - `location` is the primary location label;
  - `secondaryLocations` are additional locations of the same posting. Whether they are alternative job locations, offices or remote eligibility is **unverified** (V4); the real values mix both kinds ("Singapore", "Remote - Canada");
  - `workplaceType` and `isRemote` are structured arrangement;
  - `compensationTiers[].components[]` separates Salary, Commission, Bonus and Equity;
  - `address.postalAddress` is a structured address (relationship to the primary label UV).
- **Q3:** primary plus an array.
- **Q4:** salary as a structured component or the summary text.
- **Q5:** pages render JSON-LD (multi-location representation UV).
- **Q6:** authorization, sponsorship, residency statements, OTE wording, language requirements.
- **Mapping** (`C:ashby.ts:126`):
  - location = `job.location` only; `secondaryLocations` goes to metadata;
  - a single Salary component → structured salary (period YEAR); summary → salaryText; multi-tier → source data only;
  - Commission, Bonus and Equity components not mapped;
  - workplaceType, employmentType, publishedAt, applyUrl ?? jobUrl; company from config.
- **Evidence:**
  - `B:…/sources/ashby/response.json` (real; 893cd08a primary "Australia" + Singapore, South Korea, Philippines, Japan; dfc35159 "Remote - US" + "Remote - Canada");
  - Mode A descriptions `B:evidence/acceptance/Ashby/{49646d1f (Regard), 92916fe4 (DeepJudge), e658ab85 (Ashby SMB)}.json`;
  - DeepJudge public board read Dec 3 (scratch).
- **Tests:** `adapter-normalization-contract.test.ts:118-122` asserts only AUD salary, department, workplace and application link. The secondary locations are present in the fixture but never asserted.
- **Status:**
  - RT: workplace, employment type, AUD salary, apply URL;
  - DEF: S5, additional locations not promoted (dfc35159 stored as US_REQUIRED [US], "Remote - Canada" not represented; 893cd08a stored as "Australia"). The correct interpretation awaits V4 before WP4;
  - IA: Commission, Bonus and Equity components;
  - UV: Mode A JSON-LD multi-location;
  - EXP: "Australia" plus remote with no remote geography gives residency Unknown (TDD §51).

### SmartRecruiters (API: /v1/companies/{c}/postings plus detail)
- **Q1:** detail `id`, `name`, `refNumber`, `company{name}`, `location{fullLocation, city, region, country, remote, hybrid}`, `typeOfEmployment{label}`, `experienceLevel{label}`, `department{label}`, `function{label}`, `jobAd{sections{companyDescription, jobDescription, qualifications, additionalInformation}}`, `releasedDate`, `postingUrl`, `applyUrl`, `language{code, label, labelNative}` ("en", "English (US)").
- **Q2:**
  - `location.fullLocation` is the posting's location text;
  - `remote` and `hybrid` are explicit flags (neither set is not read as on-site);
  - `typeOfEmployment` is the employment type;
  - `experienceLevel` is SmartRecruiters' seniority vocabulary;
  - `refNumber` is the employer requisition;
  - `language` is the employer-selected posting language.
- **Q3:** a single location per posting (EXT: no multi-location).
- **Q4:**
  - location: `fullLocation` or the city, region and country parts;
  - arrangement: flags or JD;
  - description: the `jobAd.sections` (four parts).
- **Q5:** Mode A page carries JSON-LD (round 2). The page's metadata matched the API for the mapped fields; other page-only representations UV.
- **Q6:** salary (no API field), authorization, sponsorship, residency, language requirements.
- **Mapping:**
  - fullLocation, typeOfEmployment, workplace from the remote and hybrid flags only;
  - experienceLevel → seniority; refNumber; applyUrl; the jobAd sections → description;
  - `language` not mapped.
- **Evidence:** `B:…/sources/smartrecruiters/{response.json, response-page-2.json, detail-744000156080369.json}` (real; 1 detail); Mode A real page (feature-14b-live-round-2).
- **Tests:** `adapter-normalization-contract.test.ts:124-132` (BASE range, Sunnyvale bare-$ USD derived).
- **Status:**
  - RT: location, employment type, workplace HYBRID, seniority SENIOR, requisition, apply URL, base salary (thin: 1 listing);
  - RT: Mode A;
  - R: `language`.

### Workday (guest cxs: /wday/cxs/{tenant}/{site}/jobs plus detail)
- **Q1:** list `jobPostings[]{title, externalPath, locationsText, remoteType, bulletFields[]}`; detail `jobPostingInfo{title, location, additionalLocations[], remoteType, timeType, startDate, jobReqId, externalUrl, jobDescription}`, `hiringOrganization{name}`. No language field in the sample.
- **Q2:**
  - `location` is the primary posting location;
  - `additionalLocations` are further posting locations (joined today; real sample: Chicago plus New York);
  - `remoteType` is Workday's own vocabulary (Remote, Onsite, Flex; Flex meaning not established, so not read as hybrid);
  - `timeType` is the employment type;
  - `jobReqId` is the requisition;
  - `startDate` is the posting date.
- **Q3:** primary plus `additionalLocations` array.
- **Q4:**
  - remoteType vocabulary Remote / Onsite / Flex, or JD;
  - location list or `locationsText` (list summary);
  - pay: JD text only (tiers by location in the real sample).
- **Q5:** Mode A pages give JSON-LD or main-content; the header "US Remote" vs JSON-LD jobLocation was investigated in 14B and left unchanged.
- **Q6:** salary and tiers, authorization, residency, language requirements (no API language field in the sample; UV for other tenants).
- **Mapping** (`C:workday.ts`): locations joined with "; "; remoteType Remote/Onsite only (Flex kept as source data); timeType; jobReqId; startDate.
- **Evidence:** `B:…/sources/workday/{response.json, response-page-2.json, detail-JR-0110682.json}` (real); Mode A ServiceTitan (round 2).
- **Tests:** `adapter-normalization-contract.test.ts:168-173`.
- **Status:**
  - RT: locations (Chicago + NY), requisition, employment type, posting page;
  - EXP: 3 pay tiers on a multi-location posting give no applicable tier; Flex;
  - R: Mode A header.

### Workable (guest: jobs.workable.com search)
- **Q1:** `id`, `title`, `company{title}`, `locations[]` (strings; "TELECOMMUTE" marker), `workplace` (on_site, hybrid, remote), `employmentType`, `department`, `created`, `updated`, `url`, `language` ("en"; kept in metadata, `C:workable.ts:138`).
- **Q2:**
  - `locations[]` are posting location strings, with "TELECOMMUTE" as a remote marker;
  - `workplace` is structured arrangement;
  - `employmentType` is the employment type (sometimes empty);
  - `url` is the jobs.workable.com listing page (not an application page);
  - `language` is the posting language.
  - Whether a country-only location on a remote posting is remote eligibility is unverified (treated as an ordinary location, D-7b EXP).
- **Q3:** an array of locations.
- **Q4:**
  - arrangement: `workplace` or the TELECOMMUTE marker or JD;
  - location: array entries.
- **Q5:** API only for the adapter. Employer-hosted Workable pages (apply.workable.com) are captured by Mode A (1 baseline input); their structure is UV.
- **Q6:** salary, authorization, residency, language requirements.
- **Mapping:** locations joined, workplace, employmentType, department, created, url (SOURCE_LISTING_PAGE, so no application URL).
- **Evidence:** `B:…/sources/workable/{response.json, response-page-2.json}` (real); Mode A: 1 baseline input only.
- **Tests:** `adapter-normalization-contract.test.ts:175-179`.
- **Status:**
  - RT: workplace, department, employment type;
  - EXP: REMOTE + "United States" gives residency Unknown (D-7b);
  - UV: salary, Mode A;
  - R: `language`.

### Wellfound (public HTML, embedded Next.js state)
- **Q1:** in `__NEXT_DATA__`/Apollo state, job listings: `id`, `slug`, `title`, `locationNames[]`, `acceptedRemoteLocationNames[]`, `remoteConfig{kind}`, `remote`, `jobType`, `compensation` (string), `description` (markdown), `liveStartAt`; company `name`. The page `<html lang>` is UI locale.
- **Q2:**
  - `acceptedRemoteLocationNames` is remote-hiring eligibility;
  - `locationNames` are job or office locations;
  - `remoteConfig.kind` is the arrangement;
  - `compensation` is the employer's display string (period not always stated).
- **Q3:** arrays.
- **Q4:**
  - remoteConfig kinds (ONSITE, REMOTE, ONSITE_OR_REMOTE…), or the `remote` boolean, or JD;
  - compensation string vs JD.
- **Q5:** the adapter reads embedded state from the public role page; the visible job pages (Mode A) are UV (1 baseline input).
- **Q6:** authorization, sponsorship, residency beyond accepted remote locations, structured salary amounts, language requirements.
- **Mapping:** locationNames joined; `sourceFacts.remoteLocations` from acceptedRemoteLocationNames; explicit kinds only; compensation text.
- **Evidence:** `B:…/sources/wellfound/response.html` (real); Mode A: 1 input.
- **Tests:** `adapter-normalization-contract.test.ts:181-188`.
- **Status:**
  - RT: remote eligibility (Medsender US), workplace, jobType;
  - EXP: ONSITE_OR_REMOTE unmapped; compensation without a period gives no amounts;
  - UV: Mode A.

### Remote OK (public JSON API; Mode A pages)
- **Q1:** `id`, `position`, `company`, `location` (poster free text: "Remote", "", city), `tags[]`, `salary_min` / `salary_max` (no currency; 0 = none), `date`, `apply_url`, `url`, `description`.
- **Q2:**
  - `location` semantics are unestablished (eligibility vs office; V6);
  - `salary_min` / `salary_max` are amounts without a currency (0 = none);
  - `tags` are board tags;
  - `apply_url` often repeats the listing page.
- **Q3:** a single free-text location string. A list inside the string is possible but UV.
- **Q4:**
  - location: the API string or the page's structured data;
  - salary: currencyless numbers or JD text.
- **Q5:** Mode A pages carry JSON-LD (8 baseline inputs; `B:…/pages/remote-ok-innergy.html`); the page and the API location agree in the samples; other differences UV.
- **Q6:** employment type, currency-bearing salary, authorization, residency, language requirements.
- **Mapping:** location as stated; salary kept as source data only; apply_url basis rules.
- **Evidence:** `B:…/sources/remote-ok/response.json` (real, 3); Mode A page `B:…/pages/remote-ok-innergy.html` (real) plus round 2.
- **Tests:** `adapter-normalization-contract.test.ts:134-140`; `live-acceptance-batch.test.ts` apply link.
- **Status:**
  - RT: apply-URL rule, currencyless salary excluded (EXP), Mode A structured data;
  - R/UV: location semantics (V6);
  - EXT: employment type.

### We Work Remotely (RSS: /remote-jobs.rss; Mode A pages)
- **Q1:** RSS items: `title` ("Company: Job title"), `region` ("USA Only", "Anywhere in the World"), `state`, `country`, `type`, `skills`, `category`, `pubDate`, `expires_at`, `guid`, `link`, `description`.
- **Q2:** `region` is WWR's hiring-restriction vocabulary. A precise jurisdiction is not guaranteed (Codex note), but the values are restriction phrases.
- **Q3:** a single `region` value per item, plus optional `state` and `country` elements (empty in 3 of 3 samples for `country`; `state` "Maryland" once). Multi-region items are UV.
- **Q4:**
  - hiring geography: RSS `region` or the page's labelled "Region";
  - employment: RSS `type` or the page metadata;
  - title and company: combined RSS title or the page heading.
- **Q5:** pages show a labelled "Region" in the "About the job" sidebar (read by Mode A); the RSS `region` is merged into location by the adapter, so the two paths diverge.
- **Q6:** salary and basis, time zones, authorization, arrangement beyond the board context, language requirements.
- **Mapping** (`C:we-work-remotely.ts:35`): `location()` merges region + state + country ("Anywhere in the World, Maryland"); splitWwrTitle; type; pubDate. Mode A reads the labelled "Region USA Only" as eligibility (baseline).
- **Evidence:** `B:…/sources/we-work-remotely/response.rss` (real, 3); pages `B:…/pages/we-work-remotely-dropbox.html`, `-nlbm.html` (real); round 2.
- **Tests:** `adapter-normalization-contract.test.ts:142-151`.
- **Status:**
  - RT: title and company split, type, OTE, time zone, Mode A region (5 of 9 baseline inputs);
  - DEF: S6 (adapter merges region into an ordinary location; adapter and extension diverge);
  - DECISION: D9 board-level remote.

### Himalayas (public API)
- **Q1:** `guid`, `title`, `companyName`, `locationRestrictions[]`, `timezoneRestrictions[]` (UTC offsets), `minSalary`, `maxSalary`, `currency`, `salaryPeriod`, `seniority[]`, `employmentType`, `applicationLink`, `pubDate`, `description`.
- **Q2:** locationRestrictions is remote eligibility; timezone offsets appear location-derived (not employer-stated; EXP as source data); `seniority[]` is Himalayas' vocabulary; `salaryPeriod` is stated.
- **Q3:** arrays (`locationRestrictions` with up to 5 countries in the samples; `seniority[]`).
- **Q4:** salary as structured fields or JD text (monthly and hourly via `salaryPeriod`).
- **Q5:** API for the adapter. Himalayas job pages via Mode A are UV (baseline synthetic only).
- **Q6:** authorization, sponsorship, arrangement detail beyond remote, language requirements.
- **Mapping:** location = restrictions joined; `sourceFacts.remoteLocations`; structured salary with period; seniority; timezone offsets as source data.
- **Evidence:** `B:…/sources/himalayas/{response.json, response-page-2.json}` (real, 6).
- **Tests:** `adapter-normalization-contract.test.ts:153-159`.
- **Status:**
  - RT: EUR salary, monthly and hourly pay excluded, seniority, single-country residency;
  - DEF: S4 ("Estonia, Latvia, Lithuania, Poland, Spain" makes the whole list Unknown);
  - EXP: timezone offsets;
  - UV: Mode A.

### Working Nomads (public API)
- **Q1:** `url`, `title`, `company_name`, `location` (free text: "United States", "USA, Canada, Ireland or UK only", "Global"), `tags`, `category_name`, `pub_date`, `description`.
- **Q2:** `location` semantics are unestablished (eligibility vs office; V6). Some values are restriction phrases ("… only"). `tags` and `category_name` are board taxonomy.
- **Q3:** a single free-text location string that may list several countries ("USA, Canada, Ireland or UK only").
- **Q4:** location string or JD statements; arrangement from the title ("Remote") or JD.
- **Q5:** API for the adapter. Mode A pages are UV (baseline main-content inputs are not committed real pages).
- **Q6:** employment type, salary, authorization, arrangement, language requirements.
- **Mapping:** location as stated; arrangement only from title or text.
- **Evidence:** `B:…/sources/working-nomads/response.json` (real, 3).
- **Tests:** `adapter-normalization-contract.test.ts:161-166`.
- **Status:**
  - R: mapping;
  - UV: location semantics (V6);
  - EXT: employment type and salary;
  - UV: Mode A.

### LinkedIn (Mode A and Mode B extension; 14A adapter BROWSER_ASSISTED, disabled, unverified)
- **Q1 (logged-out job page):**
  - JSON-LD JobPosting on some pages (title, hiringOrganization, jobLocation, datePosted, employmentType, validThrough, baseSalary sometimes);
  - top card (title, company, location, posted age);
  - criteria list (Seniority level, Employment type, Job function, Industries);
  - description markup;
  - `.compensation__salary`;
  - `<html lang>` = UI locale.
- **Q2:** no workplace element; no employer apply link (apply is a sign-in modal; CURRENT_PROGRESS:539, 917).
- **Q3:** one location ("Denver, CO", "United States", "Austin, Texas Metropolitan Area").
- **Q4:**
  - search cards show city only (`B:…/page-capture/linkedin-f0-cards.json`); search controls in `linkedin-nov15-search-controls.json`; f_WT values 1 on-site, 2 remote, 3 hybrid;
  - salary from JSON-LD `baseSalary`, the salary element or JD;
  - employment type from criteria or JSON-LD.
- **Q5:**
  - no API path is enabled (the 14A adapter parses the same public pages; UV, disabled);
  - logged-out pages (Mode B worker reads) lack the workplace element and the employer apply link;
  - signed-in Mode A reads can show the employer apply link (14B, Serrala), but the signed-in workplace representation is UV.
- **Q6:** arrangement, residency, salary text, authorization, language requirements.
- **Mapping:**
  - `linkedInReader` (`C:extract.ts:421`) plus a JSON-LD merge (criteria employment type with basis);
  - Mode B per-job reads go through `page-capture-acquisition.ts`;
  - a single f_WT is kept as provenance `evidence.searchContext.workplaceFilter` (`C:retrieved.ts:290`); combined values are not recorded.
- **Evidence:**
  - `B:…/real-captures/linkedin-{e3-friction, nov7-job-pages, nov9-q4-descriptions, nov28-salesforce}.json`, `mode-b-e4-linkedin-nov5.json`, `mode-b-e5-linkedin-nov7.json`;
  - 9 acceptance descriptions `B:evidence/acceptance/LinkedIn/*`;
  - cohort measures `B:linkedin-detail-redacted.json`, `B:linkedin-link-measures.json`, `B:search-origin-aggregates.json`, `B:search-urls-sanitized.json`.
- **Tests:** the parity suite (`mode-a-mode-b-parity.test.ts:773-916`), the Nov 28 LinkedIn evidence tests, `adapter-normalization-contract.test.ts:190`.
- **Status:**
  - RT: criteria employment type (0/74 missing), seniority label (74/74), JSON-LD and JD salary and tiers, JD arrangement rules;
  - EXT: workplace element and employer link (0/74 employer links);
  - EXP: seniority level Unknown when the label names no single level (72/74);
  - search filter: evidence only; reliability unmeasured (V3).

### Welcome to the Jungle / Otta (Mode A and Mode B; adapter disabled: no verified listing page)
- **Q1:** JSON-LD JobPosting (title, hiringOrganization, jobLocation, employmentType incl. INTERN, baseSalary, datePosted, validThrough; jobLocationType=TELECOMMUTE only for full remote; no `inLanguage`); a visible remote tag ("Fully-remote", "A few days at home", "No remote", "Remote: Not specified", or absent); URL `/en/` = UI locale.
- **Q2:**
  - JSON-LD `jobLocationType=TELECOMMUTE` means full remote;
  - the visible tag is WTTJ's remote policy ("Not specified" states none);
  - `validThrough` is a rolling listing expiry (14B);
  - `employmentType` includes INTERN;
  - `baseSalary` is the employer range when present.
- **Q3:** single location.
- **Q4:**
  - arrangement: JSON-LD TELECOMMUTE, the visible tag or JD;
  - salary: JSON-LD `baseSalary` or JD.
- **Q5:** no adapter (disabled: no verified listing page). Mode A and Mode B read the same job page (parity suite). Batch-card previews (`wttj-f0-cards.json`) carry "Remote: Not specified" tags.
- **Q6:** English or French JD; residency, authorization and language requirements are JD-only.
- **Mapping:** JSON-LD plus `pageMetadataArrangementValues` (`C:job-text-facts.ts:355-362`); validThrough is not a closing date.
- **Evidence:**
  - `B:…/real-captures/wttj-acceptance-e1.json` (20 records: 9 "Fully-remote", 3 "Not specified", 8 none);
  - `wttj-e2-pages.json`, `B:…/page-capture/wttj-f0-cards.json`;
  - 9 batch descriptions `B:evidence/acceptance/WTTJ-Otta/*` (6 French).
- **Tests:** `T:tests/unit/wttj-acceptance-e1.test.ts:91-113` (REMOTE plus US residency for tagged remote; Unknown for Beam, FourKites, Mintlify, ServiceUp city jobs); the parity suite (597-771).
- **Status:**
  - RT: e1 English;
  - LIMIT: French JD (Amendment L for eligibility);
  - UV: batch remote tags (V2).

### Manual entry and paste
- **Q1:** form fields: title, company, location, work arrangement, employment type, seniority, salary text, salary currency, residency requirement, application URL, description.
- **Q2:** form values are user-stated (DIRECT, user-corrected precedence). The paste is the posting text.
- **Q3:** a single location field; multi-location only as typed text (the same shared readers apply).
- **Q4:** a fact from the form field or from the pasted description (autofill preview; the user's edits are kept).
- **Q5:** NA (no source page).
- **Q6:** everything not entered in the form: arrangement, residency, salary, authorization, language requirements.
- **Implementation:** form fields (user-stated = DIRECT), `readJobTextFacts` fallback (`C:index.ts:147-230`, with `declined()`), the pasted-posting reader (8500e80, 8b1cc24).
- **Evidence:** 2 retained (`B:evidence/acceptance/Manual-pasted/*`); fixture `tests/fixtures/manual-postings/instrumentl-customer-enablement-manager.txt` (a reconstruction).
- **Tests:** `pasted-posting-extraction.test.ts`, `manual-entry-extraction.test.ts`.
- **Status:** SY/R for the shared readers; V5 open.

### Adzuna
Removed (WP1; G). Historical Adzuna records stay readable through the unknown-adapter handling.

### Isolation and cross-source risk
- Source differences sit in adapters, the extension site readers and the capture site rules.
- Shared risk sits in:
  - the `residency.ts` and `job-text-facts.ts` sentence readers (every source and path);
  - the page-context readers (every non-LinkedIn extension capture);
  - `eligibility.ts` and the triage (all opportunities).
- Guards: the content-hash snapshot (36 raw listings); `normalization-baseline` (403 inputs, frozen outputs, including the current defects).

---

## C. JD Language-Pattern Inventory
Key:
- Impl: JTF (`job-text-facts.ts`), RES (`residency.ts`), COMP (`compensation.ts`), RET (`retrieved.ts`), ELIG (`eligibility.ts`).
- Ev: R = real (bundle or fixture id), S = synthetic.

| Field | Semantic class | Intended | Positive (Ev) | Negative / misleading (Ev) | Impl | Status |
|---|---|---|---|---|---|---|
| Arrangement | Direct role statement | value | "This role is fully remote" (S); AlertMedia "Position is fully remote and open to candidates in Austin, Texas or other cities in the United States" (R LinkedIn f07d723f) | — | JTF roleArrangementStatement | RT |
| Arrangement | Weekly cadence plus flexibility cue | HYBRID | Salesforce "office-flexible … three (3) days" (R linkedin-nov28) | cadence without a cue stays Unknown (S) | JTF (Nov 28) | RT |
| Arrangement | Company-wide policy, role unspecified | Unknown | — | "Remote-First Work Model: We are a remote-first company, but you can always drop by our offices" (R WTTJ ba063b3f, f16a869c); "a variety of ways to work, ranging from a fully remote experience to working full-time in one of our physical offices" (R LinkedIn 921fe08d, c7e7ee84) | JTF tiers (05cb9c6) | UV (V1) |
| Arrangement | Office model plus role-specific remote | role value | "Our offices support a hybrid model …" with "working remotely from anywhere in the United States" (R LinkedIn d5e7382f) | — | JTF tiers | UV (V1) |
| Arrangement | Remote with relocation option | REMOTE + relocation | "Remote with an option of a company paid relocation package" (R LinkedIn c4ce68ec) | — | JTF | UV (V1) |
| Arrangement | Board metadata tag | value / none | "Fully-remote", "A few days at home" (R e1) | "Remote: Not specified" (R) | JTF:355 | RT |
| Arrangement | Combined header line (S1) | place + arrangement | "United States, Remote" (R ClearGov 44e726bd); "Remote - United States" (S) | "Hybrid - Chicago, IL" (S); "Toronto, ON, Canada (Remote)" (S) | JTF:710/1050 (pure lines only) | **DEF** |
| Arrangement | Hashtag | not evidence | — | "#LI-Remote" (R OneStream 5413de5d) | — | EXP |
| Arrangement | Non-English | handled by language eligibility | "Télétravail : 1 jour/semaine avec un système flex" (R WTTJ 84d432df) | "Possibilité de télétravailler" (R WTTJ 1c491864) | none | LIMIT (Amendment L) |
| Arrangement | Search filter | never the value | — | f_WT=2 (R, 19 jobs) | RET:290 | EXP |
| Remote geography / residency | Remote location field | regions | "Remote - US", "Remote (US, Canada)", "Remote - US & Canada" (R/S) | "Boston, MA (Remote)" stays unread (S) | RES readLocation | RT |
| Residency | Grouped alternatives (S2) | regions (NON_US mixed) | "Remote (US or Canada)", "Remote - US or Canada" (S; Task 7 example) | — | RES:173 | **DEF (regression)** |
| Residency | Multiple remote options | regions | "Remote, Canada; Remote, United Kingdom; Remote, United States" (R GitLab fixture); "Remote - US; Remote - Canada" (Ashby dfc35159 once joined) | — | RES:173 | **DEF** |
| Residency | Candidate-subject restriction | regions | "Candidates must reside in the United States" (R baseline); "must reside in one of the following states: Arizona, Colorado, Florida, Texas" (R) | — | RES readSentence | RT |
| Residency | Scoped "<place> only" (S3) | not residency | — | "The base salary range for this role's listed level is currently for residents of the United States only" (R GitLab 8716179002); "Our platform is currently available in the US only" (S); "We sell to customers in North America only" (S) | RES onlySuffix | **DEF** |
| Residency | Remote anywhere in a country | regions | "working remotely from anywhere in the United States" (R d5e7382f) | — | RES / JTF | UV (V1) |
| Residency | Proximity condition | qualified / Unknown | — | "Must be based within 50 miles of a major airport within the US" (R Ashby 49646d1f) | RES qualifier | UV (V1) |
| Residency | Preference | not a requirement | — | "with a preference for candidates based in San Diego, San Francisco, or New York" (R d5e7382f) | RES qualifier | UV (V1) |
| Residency | Unknown-country list (S4) | regions | — | "Remote (Estonia, Latvia, Lithuania, Poland, Spain)" (R Himalayas) | core geography (42 countries) | **DEF** (decision D4) |
| Exclusions | State list | exclusions | Submittable 12 states (R 16768071) | — | RES readExclusion | R, no committed assertion |
| Employment | Criteria / structured | value | LinkedIn "Full-time" (R, 74/74) | "Permanent" alone stays Unknown (S) | position.ts | RT |
| Compensation | Single base range | BASE | ClearGov "base salary for this position is $75,000 - $85,000 USD" (R) | — | COMP | RT |
| Compensation | OTE range | OTE | "The OTE salary range for this position is $110,000 - $150,000 per year" (R 417e6738); "on-target earnings (OTE) … $94,588 - $139,412, which consists of the annual base salary" (R bea790b7); DeepJudge "$135,000 OTE and $175,000 OTE" (R) | — | COMP | RT |
| Compensation | Separately labelled base + OTE (S8) | pending D1 | Submittable "base $70,000–$80,000 … OTE $87,500–$100,000" (R); Fullpath (R) | — | RET:492 (needs a board range) | **PARTIAL / spec conflict** |
| Compensation | Place tiers | tiers + applicable | Salesforce, ServiceTitan, Dropbox (R) | — | salary-tiers | RT |
| Compensation | Level tiers | Unknown | — | "Level II / Level III" (S) | COMP | EXP |
| Authorization | Requirement verb + country | RIGHT_TO_WORK | "must be legally authorized to work in the U.S." (R) | — | JTF collectWorkAuthorization | RT |
| Authorization | Restrictive eligibility frame (S9) | RIGHT_TO_WORK | "This position is open to candidates who are legally authorized to work in the United States" (R DeepJudge 92916fe4); "Regard is currently only considering candidates who are authorized to work in the US without visa sponsorship" (R 49646d1f); "We are interested in every qualified candidate eligible to work in the United States" (R Submittable) | "Eligible employees may also receive incentives" (R) | JTF requirementWords gate | **DEF (recall)** |
| Authorization | Relative jurisdiction | decision D11 | "All candidates must be legally authorized to work … in the country where this position is located without sponsorship" (R OneStream) | — | JTF | UV / decision |
| Authorization | Alternatives vs simultaneous (S7) | decision D2 | "authorized to work in the US or Canada" (S) | — | ELIG:93,101 | **DEF downstream** |
| Sponsorship | Refusal with "sponsor" | NOT_AVAILABLE | "This position is not eligible for visa sponsorship" (R AlertMedia) | "Sponsorship may be available for exceptional candidates" stays Unknown (S) | JTF collectOffer | RT |
| Sponsorship | Refusal without "sponsor" (S9) | NOT_AVAILABLE | "we cannot accommodate scholastic or employment visas at this time" (R Submittable) | — | JTF topic gate | **DEF (recall)** |
| Relocation | Offer | AVAILABLE | "option of a company paid relocation package" (R c4ce68ec) | — | JTF collectOffer | UV (V1) |
| Seniority | Label vs level | label kept; level only when single | LinkedIn criteria (R) | "Mid-Senior level" gives level Unknown | position.ts | RT / EXP |
| Language | (new category; see L5) | per L4 | French WTTJ ×6 (R, detection) | see L5 | Amendment L | Phase 2 |

Gaps: relative-jurisdiction authorization (D11); the real-text classes marked UV until V1; language requirement phrasing (L-V1).

---

## D. Coverage and Regression Matrix (permanent standard; architecture agreed before the larger plan is approved)

**Codes**
- RT = real evidence plus a meaningful asserting test.
- R = real evidence, no meaningful assertion.
- SY = synthetic only.
- IA = implementation analysis.
- DEF = confirmed defect.
- EXP = expected.
- EXT = external limitation.
- NA = not applicable.
- UV = unverified.
- PROPOSED_DEFER = deferral proposed, not yet approved. It counts as an unresolved gap.
- DEFER = deferral explicitly approved by Alex, with a documented limitation, the approver and a date.

Material coverage gaps must be resolved, or reach DEFER, before the applicable acceptance and closeout gate. Synthetic coverage (SY), real evidence still required, PROPOSED_DEFER and DEFER are always reported separately.

**Cell:** `{source, path (API|FEED|EMBEDDED|PUBLIC|EXT_A|EXT_B|MANUAL|PASTE), field (43-field contract), class, expected, impl, evidence {path, real|synthetic}, tests [file::name], status, limitation, deferral, scope (INTERIM_WORKSTREAM|PRODUCT_WIDE)}`.

**Rules**
1. **Meaningful assertion.** RT requires real evidence AND a test asserting the cell's normalized value or eligibility outcome for that evidence.
   - Tests annotate the cell IDs they cover at the assertion. Reviewers confirm adequacy in change control.
   - A static field and fixture reference alone is never proof.
   - The completeness check validates annotations and references; semantic adequacy is verified by review.
2. **Real vs synthetic.** Fixture meta carries `real` or `synthetic`. Synthetic evidence never backs RT.
3. **Unverified.** Every material UV is resolved or reaches DEFER (approved) with a documented limitation before its acceptance gate. PROPOSED_DEFER does not satisfy the gate. An approved V4 deferral permits postponement of an unresolved mapping only, never an unsupported implementation.
4. **Completeness check** (`tests/unit/source-coverage-matrix.test.ts`) verifies:
   - registry sources (minus removed ones) × applicable paths × contract fields all have cells;
   - inventory classes are present;
   - references resolve;
   - UV and DEFER rules hold.
   - INTERIM scope (Phase 2) enforces only the language workstream's cells and reports every other cell as "pending product-wide", never as complete.
   - PRODUCT_WIDE scope (from the end of step 6) enforces all cells.
   - It is not proof of semantic correctness.
5. **Real-corpus differential** (`pnpm normalization:differential`, read-only): re-normalizes real fixtures plus an optional local export of stored source versions, current vs proposed, and reports field, provenance and triage changes per source, field and class.
   - INTENDED changes must reference a confirmed defect (S-id or DEF cell), an approved specification or policy change (decision ID), or an approved new normalized field (cell ID).
   - Anything else is UNINTENDED and blocking.
   - Baselines are never auto-regenerated.
   - Reuses `renormalizeStoredSourceVersion` (`C:apps/web/src/server/source-version-check.ts`) and `tests/support/normalization-characterization.setup.ts`.
6. **Content-hash protection:** changes are allowed only for listings affected by an approved source-specific correction (S5, S6) or the approved posting-language addition (Greenhouse, SmartRecruiters, Workable), each listed by ID. Any other change fails.

**Workflow (AGENTS.md):** list affected cells → consult both inventories → assess cross-source effects → add or update meaningful asserting tests → update cells → run the completeness check and the differential → document limitations and decisions.
- **Add a source:** a real sample per class, a schema entry and cells before enabling.
- **Remove a source:** delete cells; keep historical readability.
- **Unaffected cells:** no update.

---

## E. Product-wide missing-information investigation
Classes: (1) structured not extracted; (2) visible not extracted; (3) JD not recognized; (4) mis-normalized; (5) complement elsewhere; (6) source silent; (7) ambiguous → Unknown correct; (8) evidence insufficient.

- **Corpus:** 110 opportunities / 319 source records (`B:audit-counts.json`): LinkedIn B 74, WTTJ B 26, WTTJ origin unknown 2, Ashby A 3, Greenhouse A 3, manual 2. No API/feed acquisitions; not representative of those paths.
- **LinkedIn (74; `B:linkedin-detail-redacted.json`):**
  - **Arrangement Unknown 62:** class 6 for page metadata (EXT). In the JD, 45 have lexical cues (`B:retained-evidence-candidates.json`); these are unadjudicated, not confirmed misses. Real samples show company-wide policies (class 7 expected) and role-level statements (class 3 or 1, unverified) → V1.
  - **Residency Unknown 71:** city locations, so class 6/7 under the spec unless the JD states eligibility; 32 have unadjudicated cues → V1.
  - **Salary missing 46:** 9 carry tiers (EXP, no applicable tier); 27 have cues → V1; the rest presumed class 6, pending V1.
  - **Seniority level 72:** EXP (label kept). **Time zone 74:** class 6 (2 cues).
  - **Reason combinations among the 69 reviews:**
    - ARR+RES+SAL+SEN 13; ARR+AUTH+RES+SAL 9; ARR+RES+SAL-by-RES 9; ARR+RES+TIERS 6;
    - ARR+AUTH+RES+SAL+SEN 5; ARR+OTE+RES 4; ARR+RES+SAL 4; ARR+RES+SEN+TIERS 3; ARR+RES+SAL-by-RES+SEN 3; ARR+OTE+RES+SEN 3;
    - SAL 2; RES+SAL-by-RES 2; RES+SAL 2; RES+SAL-by-RES+SEN 2; CUR+MGR?+RES 1; ARR+AUTH+RES+SAL-by-RES 1.
    - REJECT 4: ONSITE+RES+SAL-by-RES 2; ARR+MGR+RES+SAL 2. EVALUATE 1.
  - **Counterfactual arithmetic** (upper bound if the reasons could be legitimately cleared; not an established improvement):
    - arrangement alone: 0;
    - residency alone: 0;
    - both: 0;
    - plus the residency-dependent salary branch: 11;
    - plus undisclosed salary: 19.
  - **Reasons expected to remain where evidenced:** seniority ambiguity 29, OTE without confirmed base 7, tiers differ 9, authorization unresolved 15 (partly S7).
- **WTTJ (26 batch) — provisional pending V2:**
  - Arrangement Unknown on 25: the retained descriptions are mostly French (6/9) or US city jobs; the batch tags were not retained.
  - Earlier e1 evidence shows WTTJ tags "Remote: Not specified" or none for city jobs.
  - Residency 26: city locations (Paris, San Francisco), so EXP under the spec.
  - 10 REJECT for not full-time (INTERN JSON-LD): correct.
  - Earlier tests asserted Unknown for city jobs, so there is no contradiction, pending V2.
- **Greenhouse Mode A (3):**
  - ClearGov: S1 (class 2: header line lost).
  - Submittable: S8, S9; residency class 7 (only exclusions plus an authorization statement).
  - OneStream: "#LI-Remote" is not evidence (EXP); relative-jurisdiction authorization (D11).
  - Employment type 3/3: class 6.
- **Ashby (3):** complete. e658ab85 `work-authorization-unresolved` is S7. One OTE without confirmed base (S8).
- **Manual (2):** 0a2611a6 → V5. 09f6fdde has no arrangement statement (class 6).
- **Complementary information:**
  - 0 exact attached cross-source records; 4 SAME_JOB decisions (`B:linkedin-link-measures.json`); 32 duplicate references product-wide (27 DISTINCT, 4 SAME_JOB, 1 unresolved);
  - no employer links (EXT for logged-out LinkedIn);
  - attached facts are never used by design;
  - benefit unmeasured.
- **Resolved policies:** D6 replaces P1 with existing eligibility-path comparison of confirmed employment geography, current residence and work rights; salary threshold selection is separate from employer tier selection. D7/P2 is context only. D8/P3 is deferred. See binding decision register below.

---

## F. Targeted verification schedule (all read-only; no live capture; no paid calls)

### F1. Completed December 8 — original verification criteria retained for audit

| # | Question | Minimum evidence | Depends on it | Complete when | If unresolved |
|---|---|---|---|---|---|
| V1 | Which lexical JD cues (arrangement, residency, salary, authorization, relocation) are real misses under the d876351 normalizer, and in which classes? | Offline replay, in scratch, of the 23 retained descriptions (bundle) plus Codex's read-only export of the 110 stored source versions (description, page context, structured and source facts) through the d876351 normalizer; per-record adjudication of each cue as RECOGNIZED / MISSED-CLASS / NOT-A-STATEMENT | D6 (P1), D3 (S9 scope), section C UV rows, WP3 scope | Every cue in `B:retained-evidence-candidates.json` for the LinkedIn, WTTJ, Greenhouse, Ashby and manual cohorts is adjudicated; misses are mapped to classes | Blocks approval of D6 and D3. Other decisions may proceed; the C rows stay UV (a PROPOSED_DEFER only if Alex chooses to defer them) |
| V2 | What WTTJ's remote tag and page context said for the 26 batch jobs | A read-only SELECT of `SourceRecord.sourceMetadata` (capture extractor, structured workplaceType value, page context) for those records | The WTTJ explanation in E and J; the WTTJ matrix cells | Tag value or absence recorded per record and compared with stored arrangement | The WTTJ explanation stays "provisional / unestablished"; it does not block other decisions |
| V3 | Do jobs captured under f_WT=2 have job-level remote evidence (filter precision)? | Codex export of the 19 stored JDs; human adjudication: REMOTE / NOT REMOTE / NOT STATED | D7 (P2) | All 19 adjudicated | If adjudication cannot establish reliability, the limitation is recorded explicitly and D7 is decided on that basis (no reliance on the filter) |
| V5 | Why manual 0a2611a6 has Unknown arrangement, residency and employment type | `pnpm acceptance:check-source-version --database ai_career_assistant_acceptance --opportunity eb7adc69-…` (read-only) plus the record's field provenance and `declined` state | WP3 scope (whether the manual path has a defect) | Cause classified: version / declined / reader miss | Blocks finalizing the manual-path correction scope only |
| V7 | Do any `RetrievalSource.adapterKey='adzuna'` or `SourceRecord.source='adzuna'` rows exist? | Two read-only COUNTs on acceptance (and on the normal database if Alex uses it) | G historical-compatibility requirements | Counts recorded | Blocks finalizing G only |


### F1 closeout — verified findings and coverage obligations (December 8)

## B. V1 closeout — December 8, 2026

V1 contextual review is complete for all 732 existing cue–field pairs: **162 RECOGNIZED, 514 NOT-A-STATEMENT, 55 MISSED-CLASS, 1 UNRESOLVED**. The remaining unresolved entry is a limitation of the retained evidence, not an unreviewed cue. V2, V3, V5 and V7 were already accepted and remain unchanged. At the time of this report decisions were pending; superseded by December 8 approvals.

## C. Findings

### V1 — Final contextual adjudication

Reviewed 470 exact wording/field groups covering all 732 rows, including all 528 initial unresolved rows and all 13 initial miss rows. The grouped judgments preserve exact cue and source/opportunity IDs, nearby retained JD evidence, replay and stored values. Outcome variants were split where relevant: in the geographic compensation groups, a named replay tier and an otherwise identical replay with a generic Range 2 label receive different classifications. There was no new candidate scan, production replay or DB export. The prior 112 linked version replays across 110 opportunities were reused. The historic aggregate-only cue inventory is not individually reconstructible, so these results apply to the defined 732-cue artifact.

| Confirmed semantic class | Cue rows | Source versions | Distinct opportunities |
|---|---:|---:|---:|
| COMPANY_POLICY_AS_ROLE_ARRANGEMENT | 2 | 2 | 1 |
| COMPOUND_POSITION_HEADER | 3 | 2 | 2 |
| CONDITIONAL_ARRANGEMENT_ALTERNATIVES | 11 | 4 | 4 |
| GEOGRAPHIC_PAY_TIER_SCOPE | 14 | 7 | 7 |
| INCIDENTAL_OR_PART_WEEK_AS_ONSITE | 2 | 2 | 2 |
| ROLE_RELOCATION_OFFER | 1 | 1 | 1 |
| ROLE_REMOTE_WITHIN_JURISDICTION | 2 | 2 | 2 |
| ROLE_SCOPED_ARRANGEMENT_DECLARATION | 6 | 6 | 6 |
| S8_DISTINCT_BASE_AND_OTE | 4 | 2 | 2 |
| S8_PAY_COMPONENT_SCOPE | 1 | 1 | 1 |
| S9_AUTHORIZATION_FRAME | 2 | 2 | 2 |
| S9_CITIZENSHIP_REQUIREMENT | 6 | 6 | 6 |
| S9_VISA_REFUSAL_OR_CONDITION | 1 | 1 | 1 |

The same source record can contribute multiple rows and appear in multiple classes. These counts are evidence occurrences, not population error rates. The companion class inventory supplies positive examples, negative or contrast controls, paths, expected fields and actual replay values. A correct Unknown is not a failure to adjudicate: a title/benefit, EEO notice, scope-limited relocation choice, pay-region label or ordinary office location must not be promoted to an unsupported normalized constraint.

- **V1-0239 — workAuthorizationRequirement**: The JD clearly requires authorization in the country where the position is located. The retained quote and source location do not unambiguously establish the referenced jurisdiction for this position; do not silently substitute the capture location.

### V2 — WTTJ

The original 26 batch-opportunity cohort appears in V2-wttj-records.json; the two opportunities with retained revisions and earlier missing method markers are accounted for separately, not mixed with this denominator. Workplace structured retention: {'EXPLICIT_NULL_IN_CAPTURE': 25, 'EXPLICIT_VALUE_RETAINED': 1}. Literal tags in retained page text: {'Occasional remote': 20, 'Remote: Not specified': 5, 'Fully-remote': 1}. Current stored: {'UNKNOWN': 25, 'REMOTE': 1}. Production replay: {'UNKNOWN': 25, 'REMOTE': 1}. All 26 have retained page context and used the structured-data extractor.

This supports the claim that most structured workplace fields were null, but contradicts a blanket claim that the tags were not retained. The tags survive in page text, including “Occasional remote” and “Remote: Not specified.” Those labels do not prove fully remote work. The positive structured REMOTE value remains REMOTE. Explicit secondary descriptions, e.g. mostly in person with partial telework, are a separate arrangement/representation question. Unknowns cannot prove any content absent from the original page. Do not convert all occasional-remote tags to a single value without approved semantics.

### V3 — LinkedIn

PageCaptureItem ties each opportunity to f_WT=2. All 19 listings are Salesforce; the filter was not used to label any arrangement. Observed: 0 REMOTE; 16 NOT REMOTE (84.2%); 3 NOT STATED for one definite arrangement (15.8%). The last three are explicit conditional cases, not silence: DMV hybrid OR Hawaii remote, office cadence only in DMV. The replay emits only HYBRID; it drops the remote option. For the other 16, employer language requires three office days a week; some additionally say “This is not a remote position.” No agreement as a single fully-remote comparator; no separate independent comparator cohort; no general precision estimate from one employer/template cluster. Do not use the filter as eligibility evidence.

### V5 — Manual case

Opportunity eb7adc69-1a7d-451f-a132-d3d25f90f4d4; source 0a2611a6-b603-485a-b19a-63e805c18366. One retained version with no identified declared, declined, or confirmed override on the affected fields. The supported source-version CLI was inspected and run read-only; it confirms that current and stored normalization agree, both leaving all three values Unknown. The exact sentence “Full-time, remote within the United States.” reproduced those three misses in isolation. A separately labeled control returned FULL_TIME, REMOTE and US_REQUIRED [US]; both full versions correctly preserve annual USD base compensation. The defect is a scoped compound statement missed by the shared reader, not proof of a manual-only integration issue or an old-normalizer-only discrepancy. Add scoped shared coverage to WP3 if approved; no phrase exception.

### V7 — Adzuna

Acceptance database: 0 matching RetrievalSource and 0 matching SourceRecord. Normal product connection outcome: {'database': 'ai_career_assistant', 'client': 'Windows native PostgreSQL 18 psql / loopback', 'readOnly': 'on', 'sourceRecords': 553, 'adzunaRecords': 0, 'adzunaRetrieval': None, 'retrievalSourceTablePresent': False, 'note': 'The configured normal product database was verified from Windows. Opportunity and SourceRecord exist; RetrievalSource does not. Its Adzuna retrieval-row count is unavailable, not zero.'}. An unavailable table is not a verified zero count. Retain Section G's non-destructive unknown-adapter/historical compatibility.


All 13 V1 classes become permanent matrix obligations, with class inventory positive/negative controls, paraphrases and applicable cross-source parity. WP3 covers company-policy subject guards, compound headers/statements, conditional arrangement alternatives, incidental/part-week presence, role-scoped arrangement and remote jurisdiction; WP6 covers geographic pay tier scope, base/OTE, pay component scope, relocation offer versus requirement, authorization, citizenship and visa refusal/conditions. V1-0239 remains unresolved jurisdiction evidence under D11, not an unreviewed cue. V4 and V6 retain their existing later gates. Historical counts are not projected review reductions.

### F2. Reserved for the dedicated language implementation plan (step 4)
- **L-V2:** focused franc-min validation (L8).
- Final detection parameters.
- The cross-scale table.
- Conditional-applicability rules.

### F3. Required before specific work packages (step 6)
- V1 results feed the WP3 test classes. V2 results feed the WTTJ cells.
- **V4 (before WP4; Lever and Ashby multi-location semantics):**
  - **Question:** do Lever `categories.allLocations` and Ashby `secondaryLocations` denote alternative job locations, employer office locations, remote-hiring eligibility, or primary vs secondary locations of one role? Possibly different per source, or per value ("Singapore" vs "Remote - Canada").
  - **Minimum evidence:**
    - Ashby: the existing real fixture values (893cd08a, dfc35159) plus each posting's JD and page or JSON-LD representation where retained, or the vendor's public API documentation;
    - Lever: one real multi-location posting (a stored record, the public API documentation, or an existing saved response). No new live capture without separate authorization.
  - **Depends on it:** the WP4 S5 mapping for that source. S5 itself (not promoted today) stays a confirmed finding.
  - **Complete when:** for each source, the semantics are documented in the inventory with evidence, and the mapping rule (location list; remote eligibility via `sourceFacts.remoteLocations`; or both by value form) is specified.
  - **If unresolved:** document the limitation. The affected WP4 mapping remains unimplemented until sufficient evidence establishes its semantics. An approved deferral permits postponing that mapping only (status `PROPOSED_DEFER`, then `DEFER` once approved); it never authorizes implementation without evidence. No unsupported interpretation is implemented. Approval of the larger plan is not blocked.

### F4. Acceptance after implementation
- **V4 acceptance:** after WP4, confirm the implemented Lever and Ashby mappings against real samples (stored or public) in the matrix cells.
- **V6** (Remote OK and Working Nomads location semantics): stored records or vendor docs. It does not block approval (no change is planned).
- **L-V1** (real non-English requirement and bilingual JDs) and **L-V3** (source-native language filters, optional): during language acceptance.

---

## G. Adzuna removal plan (approved scope; implemented in step 6, WP1; reconciled, accepted and integrated December 19, 2026)
- **Actual dependencies (d876351):**
  - `packages/discovery/src/adapters/adzuna.ts` (adapter, client, redaction);
  - `registry.ts:1,48`;
  - `index.ts:11`;
  - `packages/core/src/known-sites.ts:37` (host classification for capture and application-link precedence);
  - `.env.example:63-66`.
- **Tests:**
  - `tests/support/adapter-fixture-harness.ts` (key, synthetic response, env);
  - `adapter-normalization-contract.test.ts:199`;
  - `retrieval-adapters.test.ts:148`;
  - `retrieval-framework.test.ts:10, 550-557` (keep redactUrl coverage with a neutral host);
  - `retrieval-ui.test.tsx:60,116,144`;
  - `extension-server.test.ts:60`;
  - `posting-history.test.ts:148`;
  - `tests/e2e/retrieval.spec.ts:141`;
  - `tests/fixtures/sources/content-hashes-e6bacc6.json` (2 keys).
- **Docs:** README, apps/extension/README, AI_Architecture_README, PRODUCT_STATUS, DEVELOPMENT_PLAN, HANDOFFS, CURRENT_PROGRESS (status lines only; historical entries kept), CHANGELOG (new entry; history kept).
- **Not dependencies:**
  - no Prisma enum or migration (`adapterKey String`, `schema.prisma:356`);
  - no UI hard-code (the UI lists the registry);
  - never scheduled (it could not be enabled).
- **Keep:** `job-text-facts.ts:282` "adzuna" in `platformNames`. It is a generic list of platform names never read as a company, not source support.
- **Historical compatibility (finalized after V7):** unknown adapter keys are already handled (`retrieval-service.ts:136,204` summary `adapter: null` and enabling blocked; `retrieval-worker.ts:163` ADAPTER_UNAVAILABLE; `doctor.ts:429` "unknown source type"). No transformation, no destructive operation, no migration.
- **Regression:**
  - the registry lacks adzuna;
  - adding it → 400 ADAPTER_UNKNOWN;
  - an existing row renders as an unknown type and cannot be enabled;
  - an adzuna URL is a generic capture;
  - other adapters' fixtures and hashes are unchanged;
  - full gate;
  - a docs grep finds no "supported, planned or awaiting" wording.

---

## H. Implementation sequence (Alex's eight steps)

1. **Finalize this larger plan:** incorporate the corrections; agree the coverage architecture (D) as binding for steps 5 and 6.
2. **Complete the verification in F1** (V1, V2, V3, V5, V7) and record the results in the relevant sections.
3. **Resolve D1–D4, D6–D11 and X1;** obtain approval of the larger plan. The complete approved plan is preserved in this chat as the authoritative copy-ready roadmap, with all verification findings, resolved decisions, technical clarifications, safeguards, dependencies, approved deferrals and acceptance criteria incorporated directly. No required instruction is left solely in a supplementary message.
4. **Prepare the dedicated language eligibility implementation plan** (WP-L0). Contents:
   - the L-V2 validation;
   - final detection parameters;
   - the cross-scale table and rationale;
   - conditional-applicability rules;
   - profile UI detail;
   - acceptance fixtures;
   - X1's resolution applied.
   Completed and approved as revision 2.1; implementation remains pending.
5. **Implement, verify and publish language eligibility** — *complete: accepted December 18, 2026; integrated at `c1a41d6`:*
   - **WP-C1:** coverage resources (matrix file and schema; INTERIM completeness check; fixture meta flags; differential command; the language portions of both inventories; AGENTS.md workflow).
   - **WP-L1:** core module, detection, shared requirement interpretation, posting-language mapping for the 3 adapters, normalizer wiring, unit tests per class.
   - **WP-L2:** migration, persistence and projection groups, confirmed facts, evaluator withheld list, eligibility API and profile UI, opportunity display.
   - **WP-L3:** triage reasons and outcome matrix.
   - **WP-L4:** parity integration across every path; the 25-item mixed-language Mode B batch; evaluator-subject regression evidence; differential; full gate; Codex review; docs; commit and push after approval; remote, checkout, sync and clean-worktree verification; refresh of Alex's documentation copies.
6. **Resume the larger plan on the new baseline:**
   - **WP0 Reconcile** (*reconciled, accepted and integrated December 19, 2026*): reconcile references; mark WP-C1 and WP-L* complete; adjust only affected dependencies and references; incorporate relevant completed work and implementation findings into the preserved plan without reopening unaffected approved scope.
   - **WP1:** Adzuna removal (G) (*implemented December 8; reconciled, accepted and integrated December 19, 2026*).
   - **WP2 Coverage completion:** extend the same resources to every remaining field, source and path; completeness at PRODUCT_WIDE. *(Candidate December 19, 2026, awaiting Codex verification and Alex's acceptance: every product-wide field cell of 26 of 28 source × path combinations classified against hand-authored values from real evidence, plus 46 semantic-class cells; Himalayas and Working Nomads EXT_A remain unverified pending Alex's decision; confirmed defects assigned to WP3–WP6, with six new findings proposed for a work package.)*
   - **WP3 Shared corrections**, each with class-level positive and negative tests:
     - S2: grouped alternatives and multiple remote options; re-establish the 754f956 behaviour inside the current splitter; office options kept;
     - S3: candidate or role subject guard;
     - S1: page-context location-expression lines, plus the TDD §51 amendment;
     - shared compound-statement correction confirmed by V5; all WP3 classes in the F1 closeout below.
   - **WP4 Source mapping:**
     - S5 Ashby `secondaryLocations` and Lever `allLocations` promoted per the semantics V4 established for each source (after S2 and V4; not assumed identical to Workday). A source without established semantics stays unmapped; an approved deferral permits postponement only. Implementation requires sufficient semantic evidence regardless of deferral status.
     - S6 WWR region → `sourceFacts.remoteLocations`, no longer merged into location.
   - **WP5 Downstream:** S7 branch-aware residency/location/authorization per D2; prepare shared eligibility projection and geographic comparison for D6, with scenario tests.
   - **WP6 Approved scope:** S8 (D1), S9 (D3), S4 (D4), revised D6 profile/geography/salary implementation, D11 and WTTJ tags. D7 context-only; D8 deferred. Integrate and test WP5 branch associations with compensation and geographic decisions. Comprehensive multilingual requirement parsing and automatic translation stay deferred.
7. **Combined verification and closeout:**
   - the differential over real fixtures plus the stored-version export (Alex runs it read-only);
   - completeness at PRODUCT_WIDE;
   - the content-hash rule (D.6);
   - parity and convergence suites;
   - offline integration on `ai_career_assistant_test`;
   - full gate;
   - Codex review;
   - documentation;
   - commit, push and sync verification after approval.
8. **Resume** the final product integration testing for Features 1–18.

### Verification applied in steps 5–7
- **Independent Codex verification:**
  - WP3 and WP5;
  - the language changes: shared interpretation; proficiency and eligibility comparison; migration and backward compatibility; pre-evaluator rejection and admission protection; the evaluator input boundary; acquisition-method parity.
- **Evaluator protection:** the withheld list is necessary but not sufficient. Required evidence:
  - equivalent existing opportunities produce byte-identical evaluator subjects, subject and input fingerprints, routing and stage selection before and after (offline, test database);
  - existing evaluator suites pass unchanged;
  - no paid calls.
- **Gate:** full unit, integration and E2E (retries 0), typecheck, lint, build, prisma validate.

### WP0 reconciliation (December 19, 2026)

This section is recorded in place, per Language Eligibility Plan §13 and step 6 above.
- Approved scope, decisions, dependencies, deferrals and acceptance criteria are not reopened.
- It supersedes the provisional WP0 text written on December 8 on `claude/gallant-pasteur-y1ou3i` (`0f85572`), which preceded the language corrections and acceptance.

**Baseline**

- **Workstream A (language eligibility) is complete:**
  - accepted by Alex on December 18, 2026 (accepted commits A `fd7979b`, B `bb9f63a`);
  - integrated by fast-forward into `integration/final-evaluator-product` at `c1a41d65dfd282e11f77825a9f81d6c616e49403` (from `20f7b18`);
  - final record: `LANGUAGE_READER_RESTRUCTURING_P2_P8.md` §17.
- **Workstream B builds on `c1a41d6`.** WP0 and WP1 are reconciled on an isolated candidate branch; WP2–WP6 are pending.
- **WP2 holding branch:** the unfinished WP2 draft stays on `claude/wp2-unaccepted-holding-2026-12-08` (`cf32ba4`) and is not part of this baseline.
- **Fingerprint neutrality:** the gate remains measured against `d876351`. Later geographic rule versioning is tested separately and is not a language regression.

**Final language contracts on the baseline (43-field normalized contract)**

- **Facts:**
  - `jdLanguage` (schema v2; detector parameters `jd-language/2`);
  - `languageRequirements` (schema v2; reader `language-requirements/5`);
  - `{}` means not assessed.
- **Profile:** `LanguageProfile` v2 in `UserEligibility.languageProfile`, beside `authorizedRegions` and `citizenshipRegions`, which keep their API semantics.
- **`/api/eligibility`:** every key is optional. A save keeps the keys it does not send, and `null` clears the language profile.
- **Eligibility rules version:** `language-eligibility-2026-12-09.2`.
- **Historical compatibility:** facts from earlier readers are evaluated through the frozen projection `packages/core/src/language-legacy-e21a711.ts`, with scoped reassessment.
- **Migration:** `20261208090000_language_eligibility` (additive; 33 migrations).
  - It is in the integrated code. Applying it to the acceptance database is a separate, authorized step.

**Modules reusable by WP3–WP6**

- `packages/core/src/language.ts`:
  - the language tables (`supportedLanguages`, `additionalLanguages`, `languageByCode`) and the schemas;
  - `compareProficiency`, `compareWithModality`, `evaluateRequirementExpression`, `languageEligibility`, `languageFingerprintComponent`.
- `packages/normalization/src/`:
  - `language-detection.ts`: `detectJdLanguages`, `languageSegments`, `scriptShares`, `boilerplatePattern`;
  - `language-roles.ts`: `postingRoles`;
  - `language-requirements.ts`: `readLanguageRequirements`, `languageMentions`;
  - `language-interpreter.ts`: the constituent interpreter;
  - `language-lexicon.ts`;
  - `language-counterpart-cues.ts`;
  - `language-facts.ts`: `readLanguageFacts`.
- **Tooling:**
  - `tests/support/coverage-matrix.ts`;
  - `apps/web/src/server/normalization-differential(-cli).ts`;
  - `tests/integration/evaluator-subject-regression.test.ts`;
  - the authentic evidence corpora: `tests/fixtures/real-evidence/language/postings` and `…/pages`, with `tests/support/authentic-postings.ts` and `authentic-pages.ts`.
- **Triage:** the `language` input of `triageCustomerSuccessOpportunity`. The language fingerprint component is added only for language-assessable jobs.

**Coverage**

- `tests/fixtures/coverage/source-coverage.json` covers every retained source × applicable path × the 43-field contract. Its source list already excludes Adzuna (`removedSources` in `coverage-matrix.ts`).
- Enforcement: INTERIM_WORKSTREAM `enforce`; PRODUCT_WIDE `report`. Report state at `c1a41d6`: 0 structural, 0 interim, 1,148 product-wide open.
- WP2 extends the same matrix to PRODUCT_WIDE.

**Inventory additions** (recorded in `SOURCE_SCHEMA_INVENTORY.md` and `JD_LANGUAGE_PATTERNS.md`)

- The three posting-language fields: Greenhouse `language`, SmartRecruiters `language.code`, Workable `language`.
- UI and URL-locale exclusions.
- The accepted language classes, which supersede the December 8 list:
  - positive qualification recognition;
  - the role working language (D3);
  - other people's language and speaker populations as incidental;
  - shared set-off qualifiers;
  - coordinated modality.
- Confusable groups and the `sco`→`eng` sentinel alias; role-coverage lexicons.

**Acceptance evidence**

- Codex's independent verification on 23 authentic target-role postings.
- The historical differential (`d876351` corpus: 9 INTENDED, 0 unintended against `3304085`).
- The frozen evaluator boundary.
- Full gates: `LANGUAGE_READER_RESTRUCTURING_P2_P8.md` §13–§17.

**Accepted limitations:** record §17.2 (Corsearch full-text paste; Citylogix detector contiguity; Turno; Venn L3; Similarweb; WorkForce separate statements; Hopper 17199b64; uninterpreted accepted non-English requirements).

**Implementation findings relevant to Workstream B**

1. Combining marks are not letters. Any new script- or letter-share computation must count letters only.
2. `.gitignore`'s bare `coverage/` rule hid the matrix. New fixture directories must be checked with `git check-ignore`.
3. The differential's `record` command gzips `.gz` outputs. It re-normalizes stored raw inputs and needs no adapter, so records of removed sources stay replayable.
4. Description edits that change no decision must not make a job stale. WP5 and WP6 fingerprint components should hold decision results or decision-relevant projections, not raw evidence.
5. Acceptance evidence is authentic postings only, with authored expectations, read through the production adapters or the capture path (`AGENTS.md` standards of December 9). A fact-level comparison over the fetched live sets catches regressions that outcome comparisons hide.
6. The normalization-baseline replay (400+ normalizations) has an explicit 60-second timeout; it already took about 5 seconds.

**Dependency notes**

- WP1 (Adzuna removal) is reconciled on this baseline:
  - the adapter, its harness key, fixture cells and content hashes are removed;
  - the evaluator-subject regression ignores only the baseline's two Adzuna listings;
  - the historical Adzuna records in the normalization baseline, the differential corpus and the evaluator-subject baseline still normalize unchanged.
- WP2 extends the matrix to PRODUCT_WIDE.
- WP3 reuses the shared helpers above.
- The D6 profile fields (residence, structured permits) extend `UserEligibility` and its explicit triage projection, with their own fingerprint handling.

**Documentation**

- PRD/TDD Word revisions are not produced per work package. The reconciled authoritative documents are Core PRD v1.21, Core TDD v1.24, CS PRD v1.18 and CS TDD v1.18 (`20f7b18`).
- All amendments accumulate in `PENDING_SPEC_AMENDMENTS.md`, including the accepted language amendments. They are consolidated into new formal versions after the larger normalization work is accepted, coordinated with ChatGPT and Alex.

---

## I. Permanent resource locations
- `AI Job Assistant Project/Md and README Docs/SOURCE_SCHEMA_INVENTORY.md`
- `…/JD_LANGUAGE_PATTERNS.md`
- `…/SOURCE_COVERAGE.md` (generated)
- `tests/fixtures/coverage/source-coverage.json`
- `tests/unit/source-coverage-matrix.test.ts`
- `tests/fixtures/sources/*/meta.json` and `tests/fixtures/real-captures/*` (`real` / `synthetic` flags)
- `tests/fixtures/real-evidence/` (curated redacted real JDs)
- `apps/web/src/server/normalization-differential(-cli).ts` plus `pnpm normalization:differential`
- AGENTS.md: workflow and Documentation Locations rows.
- Records kept distinct:
  - this approved larger plan (DEVELOPMENT_PLAN section plus a HANDOFFS entry);
  - the dedicated language implementation plan;
  - the language workstream's implementation and acceptance records (CURRENT_PROGRESS, CHANGELOG);
  - the new baseline commit;
  - the remaining larger work (DEVELOPMENT_PLAN).
- Closeout updates: AGENTS.md, CURRENT_PROGRESS, CHANGELOG, PRODUCT_STATUS, DEVELOPMENT_PLAN, HANDOFFS, AI_Architecture_README, AI_Career_Platform_README, README, apps/extension/README; the PRD and TDD changes go through the separate Word update task.

---

## Decision register
- **Previously approved**
  - Adzuna complete removal.
  - The language eligibility capability (Amendment L; replaces D5).
  - The existing specifications.
  - Investigation findings and architecture accepted as the basis.
- **Confirmed defects (no decision needed):** S1 (plus the TDD wording), S2, S3, S5, S6, S7 (residency and location).
- **Requirements established by Alex's revisions**
  - The eight-step sequence; language first after plan approval.
  - Coverage architecture agreed before approval; incremental delivery; INTERIM vs PRODUCT_WIDE; meaningful assertions.
  - L-D1 (terminology; unspecified stays unspecified; "fluent" means FULL_PROFESSIONAL in clear professional contexts; no interchangeability).
  - L-D2 (offline deterministic detection; provisional thresholds; required behaviours; focused validation).
  - L-D3 and L-D7 (mandatory duty / conditional assignment / preferred / geographic references).
  - L-D4 (non-destructive; unassessed distinct).
  - L-D5 (corroboration only).
  - L-D6 (preserve stated, scale and approximate; unreliable → Needs Review).
  - Differential INTENDED classes; the content-hash rule; expanded Codex verification; evaluator-subject regression evidence; the verification timing in F.
- **Approved decisions (Alex, December 8, 2026; binding):**
  - D1/S8: explicit base plus OTE normalizes BASE while preserving both complete ranges and component scope; commission alone does not establish OTE. Preserve named geographic tiers, scope, currency, basis and period. Pay geography is not residency.
  - D2/S7: preserve genuine ANY_OF alternatives and ALL_OF simultaneous requirements, including location/arrangement/authorization/compensation associations. Evaluate complete viable branches, never combine unrelated branch facts.
  - D3/S9: generalized frame-level recognition of explicit authorization, citizenship, sponsorship refusal/conditions and relocation; distinguish all concepts.
  - D4/S4: expand country names and unambiguous aliases; retain recognized entries and unresolved evidence without guessing ambiguous aliases.
  - D6: replace P1; see detailed approved policy below.
  - D7: search filters context only, not normalized or eligibility evidence.
  - D8: defer automatic attached-source complement; existing manual corrections and duplicate management remain.
  - D9: remote board identity alone is not arrangement evidence.
  - D10: permanent coverage standard D, generalized positive/negative/paraphrase/cross-source tests, meaningful assertions and differential; correct invalid historical expectations rather than preserve them blindly.
  - D11: resolve relative jurisdiction from full JD, metadata and role context only when established; retain requirement with unresolved jurisdiction otherwise. Preserve genuine alternatives.
  - WTTJ: Fully remote → REMOTE; Occasional remote → HYBRID where established role-specific semantics support it; Not specified → Unknown; handle contradictions conservatively.
  - X1(a): legitimate re-observation uses current normalization; no mass backfill, viewing-triggered renormalization or automatic paid reevaluation; preserve history and confirmed facts.
  - Five-field profile and Language Eligibility Plan revision 2.1 approved.
- **Reserved for the dedicated language plan:**
  - final detection parameters, boilerplate and section rules;
  - the exact `jdLanguage` JSON (profile-independent);
  - the requirement-expression schema and recursive comparison implementation, including conditional applicability and non-mandatory nodes;
  - the cross-scale table and rationale;
  - profile UI layout;
  - conditional-applicability rules;
  - detailed acceptance fixtures.
- **Deferrals:** D8 approved for deferment on December 8; other individual unresolved cells require explicit approval. Any PROPOSED_DEFER (for example L-V1, or V4 if unresolved) needs Alex's explicit approval to become DEFER.


### D6 — Approved profile, geographic and compensation eligibility policy

The December 8 focused Codex verification found existing editable `UserEligibility.citizenshipRegions` (US) and `authorizedRegions` (empty), with citizenship currently substituting for work rights. Current residence and permit fields are absent. Core PRD v1.18 §13, Core TDD v1.21 §§12,27,51 and CS PRD v1.16 §§3,8 / CS TDD v1.16 §13 distinguish source facts and user eligibility. Reuse the existing eligibility API/UI, not the immutable evaluator profile.

Approved fields, exact order and Alex's confirmed values:
1. Citizenship(s) — United States
2. Current country of residence — United States
3. Countries authorized to work in — United States
4. Additional active residency permits — None
5. Additional active work permits — None

Reuse the two existing arrays; add validated residence and structured permit entries (country and permit type inside each entry, not extra top-level fields; controlled type with Other and optional user wording). Do not infer rights from free text, residence from citizenship, or work rights from a residency permit. Legacy missing data remains Unknown until explicit save; no backfill. Preserve existing geographic preferences and relocation settings. No nationality, domicile or residency-status-by-country fields.

Use authoritative role employment geography and confirmed user circumstances in existing deterministic eligibility path. A domestic role with established employment country, compatible current residence and work rights does not require an explicit residency or sponsorship statement. Preserve normalized Unknown residency; no separate commute-country mechanism. Explicit state exclusions, regional restrictions, proximity and mandatory relocation take precedence; unresolved material local restrictions → Review without adding profile fields. Foreign roles compare confirmed rights and residence, sponsorship and relocation separately; an offer is not guaranteed authorization. Worldwide is not a country; alternatives require a viable branch, simultaneous requirements all applicable conditions. No US-specific hardcoding. Headquarters, customer geography, pay tiers and search filters do not establish employment geography.

Salary policy: independently establish viable employment branches, employer compensation tier applicability (or general salary when no tiers), and the user's existing salary threshold for that employment geography. Preserve complete displayed salary ranges, all tiers, base and OTE; do not change existing range comparison, currency or threshold policy. Missing explicit residency alone must not produce `salary-unknown-residency` when applicable employment geography is established. Never choose the highest tier arbitrarily or combine salary from one branch with eligibility from another. If applicable tier is unresolved but all exhaustively covered viable tiers pass, salary can pass; mixed pass/fail with unresolved applicability → Review unless a genuinely viable passing alternative is established. Unknown geography → Review only when material to salary decision. Explicit compensation scope and restrictions remain binding.

Codex observed domestic remote/hybrid `residency-unknown` and `salary-unknown-residency`; onsite rejection independent. State exclusions/radius/mandatory moves were not adequately consumed; current residency comparison uses preferences, not actual residence. Citizenship shortcut and all-of authorization lists require correction; worldwide currently triggers unresolved authorization. These are confirmed findings, not measured post-fix results. No overall review-reduction estimate is established.

Acceptance: generalized domestic/international scenarios, multiple citizenships and work rights, permits without rights, sponsorship offered/refused/silent, relocation support versus mandatory move, local restrictions, worldwide and alternatives; single salary without residency, shared and different city ranges, cross-country thresholds, overlapping/unknown tiers, separate base/OTE, pay geography not residency. Assert independent reason codes and branch associations, preserve all source facts and display ranges. Explicit geographic eligibility fingerprint projection and changed-rule versioning must preserve manual decisions/history and avoid enqueueing paid work. Coordinate with language projection; geographic changes are later WP5/WP6 work, not part of language-only fingerprint neutrality gate. Frozen evaluator inputs, prompts, stages, scoring and paid execution unchanged.

### Genuine technical contradiction
- **X1. Posting-language metadata, re-observation and historical non-change.**
  - Adapter source facts must also be in the hashed `material` (`C:packages/discovery/src/listing.ts:110`). Adding `postingLanguage` for Greenhouse, SmartRecruiters and Workable therefore changes those listings' content hashes.
  - The next retrieval of an existing listing then stores a new version and re-projects its facts (API sources replace all fields), so language facts populate and triage may change for historical opportunities.
  - Likewise, any normal re-observation (a changed API listing, or an extension D1 re-read) would assess language for an existing opportunity.
  - This conflicts with L-D4 unless re-observation counts as normal operation rather than a backfill.
  - Historical alternatives (resolved: Alex approved (a)):
    - (a) re-observation after deployment assesses language like any other field (not a backfill); or
    - (b) no language assessment on re-observation of pre-existing opportunities. This needs a per-opportunity assessment marker and an exception to the material-hash convention, specified in the language plan.
  - Current practical scope: the acceptance database has no configured API sources (`B:CLAUDE-HANDOFF.txt`); the D1 path applies to LinkedIn and WTTJ re-reads.

---

## Amendment L — Configurable Language Eligibility and JD Language Detection (approved capability; replaces D5; step 5)

### L1. Requirements
- **Profile:** platform-wide and configurable:
  - accepted JD languages;
  - the user's languages with proficiency (original wording and scale preserved);
  - policy switches.
- **Normalization (profile-independent):** the detected JD languages and professional-language requirements.
  - The JD facts record the detected substantive languages, the languages with complete substantive versions, those with partial versions, mixed and uncertain content, evidence and confidence. They never record whether a version is "accepted" (that is profile-dependent).
  - The requirements must preserve, without flattening:
    - per-language strength (required, preferred, optional, not required, uncertain);
    - per-language proficiency (stated, scale, normalized tier or unspecified, approximate flag) and modality (written, spoken, either);
    - simultaneous and alternative relationships, including nested combinations;
    - language-specific conditions, their meaning, relationship to the requirement and supporting evidence; source-established applicability only when independent of the user;
    - requirement-specific evidence;
    - uncertainty and conflicts.
    Example: "Native English and written French at B2 level are required, or professional German is accepted instead of French" keeps English mandatory (native), and French (written, B2) OR German (professional) as an alternative group, each with its own proficiency and modality.
  - A complex requirement that cannot be interpreted reliably is preserved as evidence plus uncertainty, never simplified.
- **Triage:** deterministic before paid evaluation, with transparent reasons. REJECT only when established; NEEDS_REVIEW when uncertain; compatible otherwise. A compatible result never bypasses other requirements.
- **Independence:** never inferred from headquarters, location, market, customers or hiring region.
- **Out of scope:** comprehensive multilingual requirement parsing, translation, runtime learning, evaluator changes.
- **Alex's initial configuration:**
  - accepted JD language: English;
  - English: native or bilingual;
  - reject confidently established unsupported JD languages;
  - reject unmet mandatory requirements;
  - accept preferred or optional languages;
  - accept postings with no requirements;
  - accept bilingual postings with a complete English version.

### L2. Technical design
- **Core `packages/core/src/language.ts` (new, pure):**
  - ISO 639-1 codes with English names and endonyms.
  - Descriptive tiers: ELEMENTARY, CONVERSATIONAL, LIMITED_WORKING, PROFESSIONAL_WORKING, FULL_PROFESSIONAL, NATIVE_BILINGUAL. Native and bilingual is a distinct category, never derived from acquired-proficiency terms or C2.
  - CEFR A1–C2, ILR 0–5 and ACTFL ordered within their own scales.
  - The cross-scale table is reserved for the language plan; its results carry `approximate: true`.
  - `languageEligibility(facts, profile)` → COMPATIBLE | REJECT_JD_LANGUAGE | REJECT_REQUIREMENT | REVIEW | NOT_CONFIGURED | NOT_ASSESSED, plus reasons. Same pattern as `workAuthorizationRelevance` (`C:packages/core/src/eligibility.ts`).
- **Detection `packages/normalization/src/language-detection.ts` (new; server-side; offline):**
  - Candidate `franc-min`, subject to L-V2.
  - Paragraph segmentation; boilerplate (legal, EEO, benefits) and URL handling; section-aware analysis.
  - Output (profile-independent; exact JSON reserved for the language plan): assessment status; the detected substantive languages with evidence and confidence; per language, version coverage (COMPLETE, PARTIAL); mixed or uncertain content flags; the detection state (CONFIDENT, MIXED, UNCERTAIN, INSUFFICIENT); detector and version; structured posting language. There is no accepted-version determination.
  - Structured posting language (Greenhouse `language`, SmartRecruiters `language.code`, Workable `language`) corroborates only. Disagreement with substantive JD evidence → uncertainty handling.
  - UI locale, URL locale, headquarters and location are never evidence.
- **Requirements `packages/normalization/src/language-requirements.ts` (new, shared):** class rules per L5, reusing job-text-facts sentence, labelled-value, conditional, negation and alternative idioms. No source-specific parsers.
- **Contract (43 fields):**
  - `Opportunity.jdLanguage Json @default("{}")`: `{}` = UNASSESSED.
  - `Opportunity.languageRequirements Json @default("{}")`: `{}` = UNASSESSED. An assessed value carries a set-level status (NONE_STATED, STATED, AMBIGUOUS, CONFLICTING) plus a requirement expression.
    - The expression is a tree of ALL_OF / ANY_OF groups whose leaves are single-language requirements.
    - Each leaf has its own strength, proficiency `{stated, scale, tier|UNSPECIFIED, approximate}`, modality, optional condition preserving text, meaning, relationship and evidence, with source-established applicability only where profile-independent and source evidence.
    - Uninterpretable parts are kept as evidence-bearing UNCERTAIN nodes.
    - The exact schema and comparison implementation are reserved for the language plan; it must represent the L1 example without flattening.
  - User-dependent condition applicability (APPLIES, NOT_APPLIES, UNRESOLVED) is computed during eligibility assessment, never stored as a normalized opportunity fact. Profile changes recompute applicability without re-normalizing unchanged evidence.
  - Both fields distinguish unassessed / absent / ambiguous / conflicting.
  - `jdLanguage` holds only profile-independent facts. Compatibility with the accepted JD languages is computed by `languageEligibility` at triage time, so changing the profile needs no re-normalization.
  - Provenance: `rawText:language-requirement`, `pageContext:language-requirement`, `source.postingLanguage`, `detector:jd-language`.
  - Both fields are added to `fieldsWithheldFromEvaluator` (`C:database/src/evaluation-repository.ts:29`), with `withheldValues` `{}`.
- **Persistence:** two projection groups in `reprojectCurrentFacts` (evidence-only for extension re-reads); re-observation per X1.
- **Confirmed facts:** `jdLanguage` and `languageRequirements` in `confirmedFactValueSchemas` (`C:packages/core/src/confirmed-facts.ts`). They outrank everything and re-run triage.
- **Triage (CS):** `languageReasons(...)`:
  - `language-jd-unsupported` (REJECT);
  - `language-requirement-unmet` (REJECT);
  - `language-requirement-ambiguous` (NEEDS_REVIEW);
  - `language-requirement-condition-unresolved` (NEEDS_REVIEW);
  - `language-detection-uncertain` (NEEDS_REVIEW).
  - NOT_CONFIGURED and NOT_ASSESSED add nothing.
  - REJECT blocks evaluation admission (existing gate).

### L3. Schema, profile and UI
- **Migration (additive, forward-only):**
  - `UserEligibility.languageProfile Json?` (null = not configured);
  - `Opportunity.jdLanguage Json @default("{}")`;
  - `Opportunity.languageRequirements Json @default("{}")`.
  - No data transformation.
- **Profile schema (zod, core):** `{acceptedJdLanguages[], languages[{code, proficiency{stated, scale, tier?}, modality?}], rejectUnsupportedJdLanguage, rejectUnmetMandatory}`, validated against known codes.
- **API:** extend `/api/eligibility` (`C:apps/web/src/server/eligibility-api.ts`). Saving re-runs triage only (no re-normalization), and only for opportunities with ASSESSED language facts. Compatibility is recomputed from the stored profile-independent facts.
- **UI:**
  - Profile, Work eligibility: a Languages section.
  - Opportunity page: JD language and Language requirements rows, an eligibility note and reasons.
  - Add missing information: a languages entry.
  - Dashboard: the new reasons in existing filters and labels.
- **Backward compatibility:**
  - with no profile, no language reason;
  - UNASSESSED gives no language reason and is shown as "Not assessed" (distinct from "Compatible");
  - no backfill, re-normalization or database-wide retriage;
  - historical application only through a separately approved dry-run-first process.

### L4. Eligibility and comparison rules
- **JD language** (thresholds provisional; final from L-V2 in the language plan). The eligibility layer compares the normalized per-language version coverage with the profile's accepted JD languages:
  - Reject a clearly unsupported-language JD with no complete accepted-language version.
  - Uncertain → Needs Review, never reject.
  - Short JDs are never compatible merely for being short: short and confidently unsupported → reject; short and unidentifiable → Needs Review.
  - Foreign boilerplate never disqualifies an accepted-language JD.
  - An English company introduction or an isolated English section never establishes a complete English version.
  - A complete version must cover the substantive posting, including the material responsibilities and qualifications, by section and content, not by percentage alone.
  - A complete parallel translation is distinguished from partial or mixed content; the latter → Needs Review unless clearly unsupported.
- **Requirements:**
  - PREFERRED, OPTIONAL and NOT_REQUIRED → compatible.
  - A mandatory language the user does not have → REJECT.
  - Mandatory with an unspecified level that the user has: met if NATIVE_BILINGUAL; otherwise Needs Review (no invented minimum).
  - A stated level: compare within the same scale. Cross-scale comparisons are decisive only where the language plan's table establishes them reliably; otherwise Needs Review. Never reject on an unvalidated band difference alone.
  - "Fluent" → FULL_PROFESSIONAL in clear professional contexts; otherwise treated as stated but unmapped (the unspecified-level handling).
  - Groups are evaluated recursively; each leaf uses its own proficiency, modality, strength, condition and evidence. ANY_OF is satisfied if any alternative is conclusively satisfied, unmet only if all alternatives are conclusively unmet, and uncertain otherwise. ALL_OF is unmet if any required child is conclusively unmet, satisfied if all required children are satisfied, and uncertain otherwise. Non-mandatory or inapplicable requirements impose no mandatory constraint and must not be treated as satisfying an otherwise mandatory alternative. The dedicated language plan specifies handling of such nodes and empty groups. Rejection or review follows the complete expression, not isolated leaves.
  - Modality is compared when stated.
  - An UNCERTAIN node contributes uncertainty to its enclosing expression. An unmet or uncertain alternative cannot cause rejection or review when another valid alternative conclusively satisfies the ANY_OF group. An unmet mandatory child of an ALL_OF group makes that group unmet; propagate outcomes recursively to the root before assigning rejection or review.
- **Conditional and customer-facing:**
  - a required duty needing the language → mandatory;
  - a genuinely conditional assignment: determine applicability at eligibility time from source facts and relevant user circumstances. APPLIES and unmet → unmet leaf; NOT_APPLIES → no mandatory constraint; UNRESOLVED and otherwise unmet or uncertain → uncertain leaf. If the requirement is conclusively met regardless of applicability, it does not cause review. Propagate through the complete expression before assigning rejection or review. Preserve unresolved applicability without guessing;
  - preferred for a responsibility → compatible;
  - customer nationality, location, market, region, headquarters or job location never create a requirement.
- **Expected outcomes for Alex's profile:**

| Case | Outcome |
|---|---|
| English JD, German or Polish company | Compatible |
| French-only JD | Reject |
| Fluent German required | Reject |
| French B2 required | Reject |
| German preferred | Compatible |
| Dutch a plus | Compatible |
| English required + Polish desirable | Compatible |
| English or German required | Compatible |
| English and German required | Reject |
| No requirements | Compatible |
| Ambiguous mandatory requirement | Needs Review |
| English JD with foreign boilerplate | Compatible |
| Bilingual JD with complete English | Compatible |
| Must speak German to support assigned DACH customers | Reject |
| German required for one of several optional market assignments, unresolved | Needs Review |
| German preferred when supporting DACH customers | Compatible |
| Supporting German customers in English | Compatible |
| Supporting customers throughout Germany | No requirement |

### L5. Inventory and coverage obligations
- **Source inventory:**
  - Greenhouse `language` (R, "en" ×3); SmartRecruiters `language{code, label, labelNative}` (R); Workable `language` (R; metadata only today).
  - Lever, Ashby, Workday, Wellfound, Remote OK, WWR, Himalayas and Working Nomads: none in the real samples (UV for docs; JD text only).
  - LinkedIn, WTTJ and Wellfound `<html lang>` and URL locale: UI only (EXP, not evidence).
  - Manual and paste: text only.
  - Mapping: the three codes → `sourceFacts.postingLanguage` (X1 applies).
- **JD Language-Pattern Inventory, "Language" category.** Each class with positive and negative tests:
  - mandatory;
  - minimum level (CEFR, ILR, ACTFL);
  - native or bilingual;
  - full professional, professional working, limited working, conversational, elementary and synonyms;
  - preferred, optional and plus;
  - alternatives and simultaneous;
  - mandatory duty vs conditional assignment;
  - per-language levels;
  - written vs spoken;
  - negative;
  - working-language statement;
  - customer-facing requirement;
  - geographic, market and customer reference (negative);
  - ambiguous;
  - mandatory vs preferred conflict;
  - bilingual JD;
  - foreign boilerplate;
  - partial translation.
  - Real evidence: 6 French WTTJ descriptions (detection). Requirement phrasing is SY pending L-V1.
- **Matrix cells:** `jdLanguage` and `languageRequirements` × every retained source × path (API, FEED, EMBEDDED, PUBLIC, EXT_A, EXT_B, MANUAL, PASTE), including:
  - per-language proficiency and modality;
  - nested ALL_OF / ANY_OF, including satisfied alternatives alongside unmet or uncertain alternatives, all alternatives unmet, unresolved alternatives, and unmet simultaneous requirements;
  - language-specific conditions and profile-independent normalization versus user-dependent applicability;
  - uncertain nodes;
  - profile change without re-normalization.
  - Eligibility cells: profile × outcome; parity; user-confirmed override; conflict; not configured; unassessed; evaluator subject unchanged; no admission on REJECT.
  - Scope INTERIM in step 5; PRODUCT_WIDE by step 7.

### L6. Placement
Step 5 (WP-C1, WP-L1 to WP-L4), after the plan is approved (step 3) and the language plan is approved (step 4). Step 6 marks them complete and integrates them product-wide.

### L7. Acceptance criteria
- All 18 outcome cases pass at both the triage-unit and the normalized end-to-end level.
- The L1 nested example is preserved without flattening and evaluates correctly. Positive, negative and uncertainty tests cover nested ALL_OF / ANY_OF groups, including satisfied alternatives suppressing rejection or review from other alternatives, all alternatives unmet, unresolved alternatives and unmet simultaneous requirements.
- Conditional applicability regression: identical source evidence produces identical normalized facts across profiles; eligibility alone computes user-dependent applicability and changes outcomes without re-normalization. Test applicable, inapplicable and unresolved conditions, including nested alternatives.
- Changing the accepted JD languages changes outcomes without re-normalizing.
- Parity across Mode A, Mode B, API, FEED, EMBEDDED, PUBLIC, MANUAL and PASTE.
- A 25-item mixed-language Mode B batch:
  - all processed;
  - incompatible jobs automatically REJECT with no clicks;
  - the navigation count is unchanged;
  - no AI or provider call.
- The 6 real French WTTJ descriptions → `fr` → REJECT with the profile; no reason without it.
- With no profile or UNASSESSED facts: zero language reasons; "Not assessed" is distinct.
- REJECT is never admitted to evaluation.
- The evaluator-subject regression evidence passes.
- User-confirmed facts override and re-run triage.
- Content-hash changes are limited per D.6.
- The differential classifies every change. Completeness passes in INTERIM scope.
- Full gate passes.

### L8. Targeted verification (language)
- **L-V1 (acceptance):** real English JDs with non-English requirements, plus bilingual and boilerplate cases.
  - Synthetic coverage available: class tests built in WP-L1.
  - Real evidence still required: none is retained.
  - Proposed deferral: the language-requirement cells stay SY with a PROPOSED_DEFER until real samples are collected from Alex's normal runs. It becomes DEFER only with Alex's explicit approval, a documented limitation, the approver and a date.
  - It must be resolved or approved as DEFER before the step-5 acceptance gate.
- **L-V2 (language plan, before WP-L1 parameters are fixed):** focused franc-min validation:
  - supported language breadth for international searches;
  - accuracy on the 23 retained real English and French texts;
  - short-text limits;
  - mixed, bilingual and boilerplate behaviour (constructed from real paragraphs);
  - offline operation;
  - licensing and maintenance.
- **L-V3 (optional, acceptance):** source-native language filters on WTTJ and LinkedIn. No new infrastructure.

### L9. Documentation (proposed before implementation, finalized after)
- Core PRD: requirement and profile.
- Core TDD §51: fields, detection, classes, evidence; the profile contract.
- CS PRD: outcome table.
- CS TDD: triage reasons and evaluator boundary.
- Architecture and Platform READMEs.
- Both inventories and the matrix.
- AGENTS.md.
- PRODUCT_STATUS, CURRENT_PROGRESS, CHANGELOG, DEVELOPMENT_PLAN, HANDOFFS.
- apps/extension/README: parity statement.
- User help: Profile languages.