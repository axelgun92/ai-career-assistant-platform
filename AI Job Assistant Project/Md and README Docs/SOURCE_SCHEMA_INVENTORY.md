# Source Technical Schema Inventory

Permanent resource (Normalization Implementation Plan §B and §I). Maintained under the AGENTS.md "Extraction / normalization change workflow". Each source answers Q1 structured fields, Q2 meaning, Q3 multiple values, Q4 alternative structures, Q5 API vs page, Q6 JD-only facts, then mapping, evidence, tests and status (coverage codes as in SOURCE_COVERAGE.md). References: `C:` code at d876351, `B:` the December 7 Codex evidence bundle (retained outside the repository), `T:` tests.

Status at creation (December 8, 2026, WP-C1): content carried from the approved plan; updated by each work package that changes a mapping.

## Shared pipeline (reviewed once)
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
6. **Contract:** 41 fields at the d876351 baseline (`B:normalized-field-coverage.csv`); 43 since the language workstream (December 8, 2026), adding `jdLanguage` and `languageRequirements` (Amendment L), written by both shared normalizers on every path. The posting language stated by Greenhouse (`language`), SmartRecruiters (`language.code`) and Workable (`language`) is now mapped to `sourceFacts.postingLanguage` (corroboration only; also in the hashed `material`, so the 7 listed fixture listings in `tests/fixtures/sources/content-hash-changes.json` changed hash, X1). Every other source: JD text only; page UI and URL locale are never evidence.

The questions per source: (Q1) structured fields; (Q2) meaning; (Q3) multiple values; (Q4) alternative structures; (Q5) API vs page; (Q6) JD-only facts. Then the mapping, evidence, tests and status.

## Greenhouse (API: boards-api; Mode A: job-boards pages; Mode B: NA)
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

## Lever (API: api.lever.co/v0/postings; Mode A: jobs.lever.co pages)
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

## Ashby (API: api.ashbyhq.com/posting-api/job-board/{board}; Mode A: jobs.ashbyhq.com)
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

## SmartRecruiters (API: /v1/companies/{c}/postings plus detail)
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

## Workday (guest cxs: /wday/cxs/{tenant}/{site}/jobs plus detail)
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

## Workable (guest: jobs.workable.com search)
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

## Wellfound (public HTML, embedded Next.js state)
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

## Remote OK (public JSON API; Mode A pages)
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

## We Work Remotely (RSS: /remote-jobs.rss; Mode A pages)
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

## Himalayas (public API)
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

## Working Nomads (public API)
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

## LinkedIn (Mode A and Mode B extension; 14A adapter BROWSER_ASSISTED, disabled, unverified)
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

## Welcome to the Jungle / Otta (Mode A and Mode B; adapter disabled: no verified listing page)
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

## Manual entry and paste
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

## Adzuna
Removed (WP1, larger plan section G). Historical Adzuna records stay readable through the unknown-adapter handling; an Adzuna URL is an ordinary capture.

## WP2 field-coverage findings (December 19, 2026; candidate, awaiting Codex verification)

Source facts established while authoring the product-wide field expectations. Each confirmed defect is a DEF cell with the observed value; the record is in `tests/fixtures/coverage/field-coverage-expectations.json`.

- **Ashby API (W2-F1):** 893cd08a publishes five regional Salary tiers (Australia AUD, Singapore SGD, Japan JPY, South Korea KRW, Philippines PHP) with `shouldDisplayCompensationOnJobPostings: true`. The adapter keeps multi-tier compensation only as source data, so no tiers and no tier salary text are normalized. Core TDD v1.24 §51 says regional tiers become the salary text and tiers. Proposed for WP6; Alex decides.
- **Employer ATS page captures (W2-F2):** a Mode A capture of a Greenhouse, Lever, Ashby, SmartRecruiters or Workday page records `atsPlatform` "browser-extension". The cause is `retrieved.ts`, which sets `atsPlatform` to the raw source when `sourceCategory` is ATS. It should be the employer ATS the page belongs to. Impact is limited: Source Intelligence's ATS view prefers direct capture provenance (`captureSiteOf` in `source-intelligence.ts`) over the stored value, so it already shows the right ATS. The stored `Opportunity.atsPlatform` is still wrong, and any correction must confirm the frozen evaluator's input is unaffected. Proposed for WP4; Alex decides.
- **Wellfound embedded (W2-F5):** the source compensation text "₹30,000 – ₹50,000" leaves currency Unknown, although "₹" is a recognized symbol on every path. Proposed for WP6; Alex decides.
- **Remote OK page:** the page's "Location" block names the employer's location ("Austin, Austin, Texas, United States"). On INNERGY's U.S.-based remote role it replaces the remote-hiring place "United States" as the location (DEF, WP3 S1 page-context location lines).
- **We Work Remotely page:**
  - the page shows "Country (This job is GeoLocked)" with the hiring country; it is not read as remote-hiring places (DEF, the page form of S6, WP4);
  - "Apply before <date>" is read as the closing date; it coincides with the board's listing window (recorded limitation).
- **Lever page:** the category line "On-site" is read as the arrangement (a page line that is only an arrangement). "Relocation assistance" in the benefits is not read (DEF, ROLE_RELOCATION_OFFER, WP6).
- **Workday:**
  - "The application deadline … is the same as the posting end date stated as below: 11/30/2026" is not read as the closing date (W2-F6; proposed WP3);
  - `remoteType` "Flex" names the employer's company-wide Flex Work model and states no role arrangement.
- **Himalayas (Mode A):** himalayas.app serves a Cloudflare bot challenge (HTTP 403) to the capture browser (December 19, 2026), and no stored capture exists. Its EXT_A cells stay UV; a deferral decision is requested from Alex.
- **Working Nomads (Mode A):** the site has no job page of its own (`/job/go/<id>/` redirects to the employer posting or a category page), so its EXT_A cells stay UV; an applicability (NA) decision is requested from Alex.
- **New authentic Mode A pages (December 19, 2026):**
  - Lever 00c2c97b and 1345438c, Ashby 893cd08a, Workable ClickView, Wellfound 5280900 and 4779172, in `tests/fixtures/pages/mode-a-2026-12-19/`;
  - captured unedited with Chromium; the earlier Wellfound fixture jobs are taken down (410) and Ashby 55078a90 returns 404.

## Product-facing field mapping (WP2 Phase 0, December 19, 2026)

The application's Normalized Opportunity section (`apps/web/src/app/opportunities/[id]/page.tsx`) and its consumers, mapped to the normalization contract. The internal 43-field contract and its compatibility fields are unchanged. WP2 verification priority follows this mapping (`fieldPriority` in `tests/support/field-coverage.ts`):

- **P1:** shown and read by triage, eligibility or the evaluator.
- **P2:** shown, or used for identity, deduplication and the intelligence pages.
- **P3:** compatibility-only or empty by design.

| Displayed row | Contract fields | Consumers | Priority |
|---|---|---|---|
| Lifecycle | (Opportunity.status; not a normalization field) | lifecycle | — |
| Domain | (configured domain; not a normalization field) | — | — |
| Title | title | title policy, position-requirements triage, deduplication, evaluator | P1 |
| Company | companyId (companyName at normalization) | deduplication, company intelligence | P2 |
| Location | location | triage geography, eligibility | P1 |
| Salary | salaryMin, salaryMax, currency, compensationBasis, compensationTiers; salaryText supplies only the basis wording of the range or tiers (`formatSalary`, `apps/web/src/components/opportunity-facts.ts`). With no range and no tiers the Salary is Unknown: the raw salary text is never shown in its place. (The company page's roles table shows salaryText separately as "Salary (as stated)".) | triage salary floor | P1 (salaryText P2) |
| On-target earnings (as stated; base + variable) | the employer's OTE statement in the salary provenance (employer base and OTE); compensationBasis | display | P1 via compensationBasis |
| Posting date / Closing date | postingDate, closingDate | dashboard, company and market intelligence | P2 |
| Work arrangement | remoteStatus, workArrangements (with remote-by-exception provenance) | triage (on-site-only rejects) | P1 |
| Work authorization | workAuthorizationRequirement, workAuthorizationRegions, visaSponsorship, relocationSupport, employerOfRecordRegions | eligibility relevance, triage | P1 |
| Location eligibility | residencyRequirement, residencyRegions (P1, triage geography); residencyExclusions (P2, display) | triage geography | P1 / P2 |
| Seniority (as stated) | seniorityLabel, seniority | position-requirements triage | P1 |
| Employment type | employmentType | triage | P1 |
| Time zone | timeZoneRequirements | display (opportunity and evaluation pages), market intelligence. Withheld from the frozen evaluator, which never reads this field: its time-zone evidence is derived separately from the JD and location text (`domains/customer-success/src/extraction/explicit-facts.ts`). Not a triage input. | P2 |
| Posting language / Language requirements | jdLanguage, languageRequirements | language eligibility (accepted; INTERIM cells, regression only) | — |
| Source URL / Application URL / Requisition ID | canonicalUrl, applicationUrl (with basis note), atsRequisitionId | links, deduplication | P2 |
| (not shown) | source, sourceType, externalListingId | identity, deduplication | P2 |
| (not shown) | jobDescription | evaluator input, language detection | P1 |
| (not shown) | department, atsPlatform, bonus, equity; responsibilities, requirements, benefits, additionalNotes, compensationNotes (empty by design) | compatibility, compensation-arrangement labels, Source Intelligence fallback | P3 |

**Phase 0 source findings:**

- **We Work Remotely "Apply before" (pending):** the evidence so far points to a board-set listing window, not an employer deadline; not yet finalized. Three facts are recorded separately: the board's listing expiry (source metadata), an employer-stated deadline (the Closing date when the posting states one), and application availability (neither date alone establishes it). Whether the page's "Apply before" always equals the feed's `expires_at`, and so is never an employer deadline, is confirmed with fresh page/feed pairs of the same postings during the pilot; the interpretation stays pending until then. Targeted investigation (December 19, 2026; `tests/fixtures/real-evidence/wwr-apply-before-2026-12-19/`): in the current public feed, 69 of 100 items expire exactly 30 days after `pubDate` and others at fixed renewal durations; three employers share one expiry timestamp; the one employer-stated deadline differs from its WWR expiry. Current pages returned a Cloudflare challenge to the cloud client, so page checks need a local browser. The earlier finding: the date is the board's 30-day listing window, not an employer deadline. For the same posting (New Law Business Model), the page's "Apply before Nov 18th, 2026" equals the RSS `expires_at` (18 Nov 2026). Fresh RSS items expire exactly 30 days after `pubDate`, and Dropbox's date is 30 days after its stated posting age. The page path reads it as the closing date. The cell is UV (DECISION_PENDING) until the pilot's page/feed pairs and Alex's decision.
- **Ashby page (Mode A):** the job's pay is only in the page's embedded application data, not in its JobPosting data or visible text, which are what the extension reads. Unknown is therefore expected on that path; the API path's multi-tier pay is W2-F1.
- **Ashby secondaryLocations (V4 evidence for 893cd08a):** the same posting's page lists all five countries as `applicantLocationRequirements`, so this posting's secondary locations are remote-hiring places. S5 stays a WP4 defect, after V4.

## Isolation and cross-source risk
- Source differences sit in adapters, the extension site readers and the capture site rules.
- Shared risk sits in:
  - the `residency.ts` and `job-text-facts.ts` sentence readers (every source and path);
  - the page-context readers (every non-LinkedIn extension capture);
  - `eligibility.ts` and the triage (all opportunities).
- Guards: the content-hash snapshot (36 raw listings); `normalization-baseline` (403 inputs, frozen outputs, including the current defects).


## Posting-language metadata (Amendment L; language workstream)

| Source | Field | Meaning | Mapping |
|---|---|---|---|
| Greenhouse | `job.language` (ISO 639-1; "en" ×3 in the fixture) | employer-selected posting language | `sourceFacts.postingLanguage` (corroboration only) — WP-L1 |
| SmartRecruiters | `language{code,label,labelNative}` | employer-selected posting language | `sourceFacts.postingLanguage` — WP-L1 |
| Workable | `language` (metadata today) | posting language | `sourceFacts.postingLanguage` — WP-L1 |
| Lever, Ashby, Workday, Wellfound, Remote OK, WWR, Himalayas, Working Nomads | none in real samples | — | JD text only |
| LinkedIn, WTTJ, Wellfound pages | `<html lang>`, URL locale (`/en/`) | UI locale | never evidence (EXP) |
| Manual / paste | — | — | text only |
