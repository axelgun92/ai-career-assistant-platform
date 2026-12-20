# WP2 Phase 1 pilot report (December 20, 2026)

Branch `claude/wp2-coverage-completion-2026-12-19`, built on Phase 0 as accepted (`ca6790b`). Integration (`81bc330`) and holding (`cf32ba4`) are unchanged.

Phase 1 covers evidence collection, verification and defect assessment only:

- no production normalization code changed;
- the accepted verification framework is unchanged (comparators, live binding, replay identity, review credit); the only additions are test tooling to load live specimens (§9);
- language eligibility and the frozen evaluator are untouched;
- no database was accessed, and no migrations or paid calls were made.

**Status:** cloud-side collection is complete. The local browser captures (LinkedIn, WWR page/feed pairs, Himalayas, Working Nomads) await Alex; instructions are in §8. Phase 2 is not started.

## 1. Summary

**Corpus.** 13 currently published Customer Success–family postings, collected on December 20, 2026, gave 21 live specimens on 6 source × path combinations:

| Source × path | Specimens |
|---|---|
| Greenhouse API | 10 |
| Greenhouse Mode A | 2 |
| Workday PUBLIC | 3 |
| Workday Mode A | 2 |
| Paste | 2 |
| Manual entry | 2 |

- 814 field values were authored by hand from the raw evidence before any output was examined.
- Four postings were collected on two to four paths each, to test parity.

**Results.**

- **Matches:** 772 of the 814 authored cells match.
- **Discrepancies:** 42 cells differ. Each one is recorded and explained, with the observed value asserted by the generated test.
  - 36 are confirmed defects in ten mechanisms.
  - 6 await a decision from Alex (two questions).
  - Seven of the ten defect mechanisms are new Phase 1 findings. Three reproduce known findings: S3, D1 and W2-F2.
- **Authoring errors:** 10 first-draft values were corrected and recorded with their reasons. The cue audit caught one of them; Codex can review them.

**Matrix.**

- 168 PRODUCT_WIDE cells now have verified live credit (fresh public fetch, bound to the exact specimen).
- 24 cells that passed on historical evidence alone now fail on live evidence (RT → DEF).
- 4 cells are UV pending Alex's decisions.
- Structural errors: 0. Interim errors: 0.

**Assessment:** the method works and is sufficient for Phase 2 with the adjustments in §9.

The pilot's main finding is that one historical specimen per cell overstated coverage. On fresh postings, each source × path with live evidence showed at least one new mechanism. Most are shared reader mechanisms that surface on several paths: compensation tier headings, cadence phrasing, label vocabularies, page headers.

## 2. Collected postings

Collected December 20, 2026, about 11:39–12:10 UTC, with HTTP 200 and the listing live at collection. Each artifact is stored as served, with its SHA-256 in `tests/fixtures/coverage/live-evidence.json`. Artifacts are in `tests/fixtures/live-corpus/2026-12-20/`; the manifest is `tests/fixtures/live-corpus/manifest.json`.

| Employer | Title | URL | Paths | Selected for (original content) |
|---|---|---|---|---|
| Samsara | Customer Success Account Manager - Basic | https://www.samsara.com/company/careers/roles/8282629?gh_jid=8282629 | Greenhouse API | remote location field; metro-area residency exclusions; single OTE range over pay zones |
| Brex | Mid-Market Customer Success Manager | https://www.brex.com/careers/8963126002?gh_jid=8963126002 | Greenhouse API | office role with two company cadence statements; OTE range |
| Airtable | Customer Success Manager | https://job-boards.greenhouse.io/airtable/jobs/8936208002 | Greenhouse API, Mode A, paste | remote US; two place-labelled OTE tiers; misleading requisition field |
| Datadog | Enterprise Customer Success Manager - Boston/New York | https://careers.datadoghq.com/detail/8282212/?gh_jid=8282212 | Greenhouse API | two-city location; company hybrid policy (negative); salary without basis |
| MongoDB | Senior Customer Success Manager - French Speaking | https://www.mongodb.com/careers/job/?gh_jid=7944089 | Greenhouse API | CAD range scoped to Canada (S3 negative); language requirement |
| Cloudflare | Customer Experience Manager | https://boards.greenhouse.io/cloudflare/jobs/7988072?gh_jid=7988072 | Greenhouse API, Mode A, manual | arrangement word as location; no pay amount; export-control wording |
| Toast | Sr. Customer Success Manager II, ENT | https://careers.toasttab.com/jobs?gh_jid=8473230 | Greenhouse API | remote Canada; USD pay for a Canadian role; basis a sentence away (D1) |
| PagerDuty | Customer Success Manager | https://job-boards.greenhouse.io/pagerduty/jobs/6231165004 | Greenhouse API, manual | role-level cadence; company-wide exclusion list |
| Okta | Customer Success Manager (Tokyo) | https://www.okta.com/company/careers/job-listing/?gh_jid=8419201 | Greenhouse API (class) | `#LI` tag variants |
| Figma | L&D & Onboarding Partner | https://boards.greenhouse.io/figma/jobs/6281313004?gh_jid=6281313004 | Greenhouse API (class) | 2–3 day in-person range; explicit full-time |
| Salesforce | Agentic Customer Success Manager/Senior Manager (JR373330) | https://salesforce.wd12.myworkdayjobs.com/External_Career_Site/job/California---San-Francisco/Agentic-Customer-Success-Manager-Senior-Manager_JR373330-1 | Workday PUBLIC, Mode A | 9 locations with one remote; general-plus-exception pay; TELECOMMUTE JSON-LD |
| Salesforce | Customer Success Lead (JR373264) | https://salesforce.wd12.myworkdayjobs.com/External_Career_Site/job/United-Kingdom---London/Customer-Success-Lead_JR373264 | Workday PUBLIC | UK, no pay; title level vs prose level |
| Salesforce | Customer Success Manager (JR372522) | https://salesforce.wd12.myworkdayjobs.com/External_Career_Site/job/Mexico---Mexico-City/Customer-Success-Manager_JR372522 | Workday PUBLIC, Mode A, paste | Mexico; '3 days in-office'; colon-less label lines when pasted |

The selection covered:

- positive, negative, ambiguous, conflicting and unstated cases for location, arrangement, residency, compensation, basis, tiers, seniority, employment type and closing date;
- for the ten Greenhouse postings, the employers whose boards returned Customer Success roles at collection.

No posting was chosen for its normalization result.

## 3. Coverage

- Each of the 6 paths has live evidence for all 41 authored fields of the 43-field contract.
- Core specimens author all 41 fields. Class specimens (Okta, Figma) author the fields their selection targets.
- Live specimens also take part in the cue audit: every authored Unknown whose specimen mentions the subject has a reviewed disposition. That is 157 live cells (60 Greenhouse API and 97 on the other paths); the 98th flagged cell was an authoring omission, corrected and recorded as P1-L1.

| Source × path | RT | DEF | UV | EXP | Change from Phase 0 |
|---|---|---|---|---|---|
| greenhouse.API | 25 | 9 | 1 | 6 | 7 RT → DEF, 1 RT → UV |
| greenhouse.EXT_A | 23 | 12 | 0 | 6 | 9 RT → DEF |
| workday.PUBLIC | 29 | 4 | 2 | 6 | 2 RT → DEF, 2 RT → UV |
| workday.EXT_A | 29 | 6 | 0 | 6 | 3 RT → DEF |
| manual.PASTE | 29 | 7 | 0 | 5 | 5 RT → DEF |
| manual.MANUAL | 33 | 2 | 1 | 5 | 1 RT → UV |

The display-priority fields that the contract carries were authored on every core specimen. Language fields stay frozen; the live specimens assert them, and none differs.

## 4. Expected versus actual, by mechanism

Every cell below is recorded in `field-coverage-expectations.json` with its observed value, and the generated test asserts it exactly. Confirmed scope is the live specimens that reproduce a mechanism; potential scope is what the mechanism could affect beyond them.

| Finding | Classification | Proposed WP | Cells | Expected → actual | Responsible mechanism | Confirmed scope | Potential scope |
|---|---|---|---|---|---|---|---|
| **P1-C1** long tier lead-in | Shared defect | WP6 | 12 | Two OTE tiers (Bay Area/Seattle/LA/NY 128,000–166,900; all other incl. remote 115,000–149,400) → one tier read as the role's range (API, paste) or pay Unknown (Mode A) | `job-text-facts.ts` collectPayStatements treats lines over 100 characters as statements, not headings | Airtable on API, Mode A, paste | any tier heading over 100 characters |
| **P1-C2** general-plus-exception phrasing | Shared defect | WP6 | 7 | Other locations 123,100–227,000 and SF/NYC 147,400–247,900 → Unknown or a "Range 1" tier | the accepted general-plus-exception reading (Nov 28) does not recognize "In select cities within the … metropolitan area" | Salesforce JR373330 on PUBLIC and Mode A | other phrasings of a general range with place exceptions |
| **P1-W1** Workday double-escaped line breaks | Source-specific mapping | WP4 | (in P1-C2 cells) | description with line breaks → literal `&#xa;` text | Workday PUBLIC decodes the detail HTML once; Workday's own page renders `&amp;#xa;` as line breaks | Salesforce JR373330 PUBLIC | any Workday tenant that double-escapes |
| **P1-A1** in-person part-week | Shared defect | WP3 | 2 | HYBRID → ONSITE | "in-person work 2–3 days per week" read as on-site | Figma | in-person phrasing with a day range |
| **P1-A2** `#LI` tag variants | Shared defect | WP3 | 2 | HYBRID → Unknown | "#LI - hybrid" (spaced, lower case) not recognized | Okta (19 postings on its board use it) | employers using spaced or lower-case tags |
| **P1-M1** Greenhouse page header | Acquisition path | WP4 | 6 | "Remote - US" / "Hybrid" header → location (and arrangement, residency) Unknown | Mode A falls back to main content on Greenhouse's current job-board layout; the header's `job__location` is not read | Airtable and Cloudflare Mode A | every Greenhouse job-board capture |
| **P1-K1** "\<Company\> Offices" | Shared defect | WP3 | 1 | "Cloudflare" → Unknown | `namesSomethingElse` treats "Cloudflare Offices or Cloudflare Hubs" as naming a place | Cloudflare Mode A | employers whose postings say "\<Company\> office(s)/HQ" |
| **P1-L1** Workday "time type" label | Shared defect | WP3 | 1 | FULL_TIME → Unknown | the text reader's employment-type labels lack Workday's "time type" (control: "employment type" is read) | Salesforce JR372522 paste | any pasted Workday posting |
| **W2-F2** atsPlatform on employer ATS captures | Acquisition path | WP4 | 4 | greenhouse / workday → "browser-extension" | capture mapping stores the capture channel, not the site's ATS | all four Mode A specimens | every employer-ATS capture |
| **S3** scope-limited "only" | Shared defect (known) | WP3 | 2 | no residency → NON_US / CA | "only applicable to candidates based in Canada" (pay scope) read as residency | MongoDB | pay-scope sentences |
| **D1 / S8** basis a sentence away | Shared defect (known, accepted target) | WP6 | 1 | BASE → Unknown | basis stated a sentence after the range | Toast | as accepted |
| **P1-R1** company-wide exclusion list | Decision pending | — | 2 | ? → none | "we cannot employ candidates residing in:" + country list, company-wide | PagerDuty API, manual | — |
| **P1-A3** one remote location among nine | Decision pending | — | 2 | ? → REMOTE | Workday location list with one "Florida - Remote" | Salesforce JR373330 PUBLIC | multi-location Workday roles |

Correct behaviour confirmed on live evidence (selected):

- structured precedence (TELECOMMUTE, Greenhouse location field);
- company working-model prose stating nothing (Datadog, Brex);
- place-labelled tiers with labels as stated (Samsara single range, Workday Mode A);
- closing-date handling on validThrough;
- requisition IDs;
- manual-entry precedence for user values (Cloudflare manual);
- application URLs;
- posting dates from Workday startDate.

## 5. Questions for Alex

| # | Question | Evidence | Effect today |
|---|---|---|---|
| P1-R1 | Is a company-wide "we cannot employ candidates residing in: …" list a residency exclusion for this role? | PagerDuty | Unknown (UV on API and manual) |
| P1-A3 | When one of nine Workday locations is "Remote", is the role REMOTE? | Salesforce JR373330 | REMOTE (UV) |
| P1-A4 | Is "flexible schedule, 3 days in-office" (no period) HYBRID? Control: "3 days a week in-office" is not read either (shared phrasing gap, potential WP3), while "in the office 3 days per week" is | Salesforce JR372522 on PUBLIC, Mode A, paste | Unknown |
| P1-P1 | Should header lines in pasted text ("Remote - US", "Hybrid") be read? The paste reader reads labelled values and sentences only; Mode A reads page lines as page context | Airtable paste | Unknown |
| P1-P2 | Should "Posted 2 Days Ago" in pasted text be dated from the paste time? | Salesforce JR372522 paste | Unknown |
| R8 | Workday Mode A: TELECOMMUTE JSON-LD on an "Office - Flexible" role gives REMOTE and Mexico residency. That complies with the contract (structured precedence) but is probably wrong for the user | JR372522 Mode A | REMOTE |
| — | Workday Mode A validThrough 2027-12-18 vs "accepted on an ongoing basis" in the text; PUBLIC has no closing date | JR373330 | Closing date 2027-12-18 on Mode A only |
| — | Title level vs body level: "Customer Success Lead" with "As a Senior CSM" | JR373264 | Unknown (AMBIGUOUS) |
| — | Greenhouse metadata (employer-defined pay ranges, employment type), as for Datadog and MongoDB, is not read by the contract | Datadog, MongoDB | Unknown where the text states none |
| — | Metro-area residency exclusions (San Francisco Bay, NYC, D.C.) are not representable in the geography vocabulary | Samsara | Unknown (BY_APPROVED_DESIGN) |
| — | Company identity: Salesforce appears as "100 Salesforce, Inc.", "428 Salesforce UK Limited" and "120 SFDC Mexico S. de R.L. de C.V." (Workday hiringOrganization, as stated) | Workday PUBLIC | three company records (company-intelligence fragmentation) |

**Verification limitation.** The accepted description comparator decodes entities, so it cannot flag P1-W1 (the literal `&#xa;`). P1-W1 was established by comparing with Workday's rendered page and is reported here, not asserted. Per the Phase 1 scope, the comparator was not changed.

## 6. Outliers

None proposed. Every discrepancy traced to a mechanism that applies beyond its posting.

## 7. Acquisition limitations (Phase 1)

Each challenge was stopped at the first response; nothing was bypassed. The network hosts were approved by Alex.

| Source × path | Result |
|---|---|
| Greenhouse API, Workday PUBLIC | public endpoints, fetched as served |
| Greenhouse / Workday Mode A | rendered DOM captured in the cloud browser after Alex approved the Greenhouse job-board and Salesforce Workday hosts; replayed through the extension's own page reader (`pageCapture`). Not the installed extension: a local extension capture (§8) would confirm parity |
| Workday tenants | Workday's own tenant (wd5) and ServiceTitan answered 429 "Security Check": stopped. Salesforce dropped the connection on the 4th list page: paging stopped at offsets 0/20/40 |
| We Work Remotely pages | 403 Cloudflare challenge: stopped. The feed stays readable. The page/feed comparison needs local captures (§8) |
| Himalayas pages | 403 "Just a moment…" challenge after one request: stopped (`tests/fixtures/real-evidence/himalayas-page-attempt-2026-12-20/`). himalayas.EXT_A stays UV |
| Working Nomads | the feed's job links answer 302 to the employer's ATS; whether the board shows its own job page is not established (the list needs scripts from hosts this environment does not allow). working-nomads.EXT_A stays UV, not NA (`tests/fixtures/real-evidence/working-nomads-native-page-2026-12-20/`) |
| LinkedIn Mode A/B | local only (§8) |

## 8. Local captures for Alex (Ubuntu / WSL)

These steps use a separate worktree and a disposable database. They:

- never touch your normal application database;
- start no evaluation worker;
- leave the OpenAI key empty, so no evaluation can be queued or paid for.

**1. Worktree and disposable database (once)**

```bash
cd ~/ai-career-assistant-platform            # your checkout
git fetch origin claude/wp2-coverage-completion-2026-12-19
git worktree add --detach ~/aija-p1-capture origin/claude/wp2-coverage-completion-2026-12-19
cd ~/aija-p1-capture && pnpm install
createdb ai_career_p1_collection
export P1_DB=postgresql://localhost/ai_career_p1_collection   # add user:password@ if your Postgres needs them
```

**2. Run the app against the disposable database only**

Your shell's DATABASE_URL would win over a `.env` file, so each command below sets it explicitly.

```bash
cd ~/aija-p1-capture
env DATABASE_URL=$P1_DB OPENAI_API_KEY= pnpm app:setup
env DATABASE_URL=$P1_DB OPENAI_API_KEY= pnpm app:doctor   # must name ai_career_p1_collection; stop if it names any other database
env DATABASE_URL=$P1_DB OPENAI_API_KEY= pnpm dev          # terminal 1
pnpm extension:build                                       # then reload the unpacked extension from apps/extension/dist
```

Then pair the extension with this app: Extension → Setup & Connection → Pair New Extension.

**3. Captures (choose by content, not by result)**

- **LinkedIn**, logged out or in, as you normally browse. From a Customer Success search, choose 4–6 current jobs covering:
  - a stated salary range;
  - remote, hybrid and on-site;
  - a residency or work-authorization statement;
  - a seniority label.

  For each job:
  - **Mode A:** on the job page, use **Single Job → Read this page → Save**.
  - **Mode B:** on the results page, use **Save jobs on this page**. To read the details, run `env DATABASE_URL=$P1_DB OPENAI_API_KEY= RETRIEVAL_BROWSER_EXECUTABLE=/usr/bin/chromium pnpm worker:retrieval:once` (adjust the browser path).
  - **The same page's DOM:** in DevTools → Console, paste:
    ```js
    (() => { const b = new Blob([document.documentElement.outerHTML], { type: "text/html" }); const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = `${location.hostname}-${Date.now()}.html`; a.click(); })()
    ```
  - Where the job links to the employer's own ATS page, save that page too (Mode A and the DOM). The same posting on two paths tests parity.
- **We Work Remotely**, three pairs:
  - open three current Customer Success listings and save each with Mode A plus the DOM snippet;
  - within the same minutes, run `curl -sS -D wwr-feed.headers -o wwr-feed.rss https://weworkremotely.com/remote-jobs.rss`;
  - prefer listings whose page shows an expiry or "apply before" date.
- **Himalayas:** open one current Customer Success job page. If a challenge appears, stop and note it. Otherwise save it with Mode A plus the DOM snippet.
- **Working Nomads:** open https://www.workingnomads.com/jobs and click one current job. Note whether a Working Nomads page with the description opens (and its URL) or the employer's page opens directly. If a board page opens, save it with Mode A plus the DOM snippet.
- **Optional, Workday:** one Customer Success job from a tenant other than Salesforce, saved with Mode A plus the DOM snippet.

**4. Export and hand over**

```bash
mkdir -p ~/p1-captures && cd ~/p1-captures
psql "$P1_DB" -At -c 'select json_agg(row_to_json(s)) from "SourceRecord" s' > source-records.json
psql "$P1_DB" -At -c 'select json_agg(row_to_json(p)) from "PageCaptureItem" p' > page-capture-items.json
mv ~/Downloads/*.html ~/p1-captures/ ; mv ~/aija-p1-capture/wwr-feed.* ~/p1-captures/ 2>/dev/null
date -u +%FT%TZ > collected-at.txt
tar czf ~/p1-captures-$(date +%F).tar.gz -C ~ p1-captures
```

Attach the archive and a short note per page (URL, time, what you saw, any challenge) to the next session. I will store each artifact as served, record its collection evidence, author the expected values from the page before replaying, and add the specimens.

**5. Clean up afterwards**

```bash
cd ~/ai-career-assistant-platform && git worktree remove ~/aija-p1-capture && dropdb ai_career_p1_collection
```

## 9. Sufficiency for Phase 2, and recommended adjustments

**The method is sufficient.** Pre-registered authoring from the raw evidence, the cue audit and exact binding found 10 mechanisms in 13 postings. The cue audit also caught an authoring omission (P1-L1) that would otherwise have hidden a defect. The comparators, binding and credit rules needed no changes and handled 6 paths, multi-path parity and shared artifacts. Phase 1 added only test tooling to carry live specimens:

- a live-corpus loader (`tests/support/live-corpus.ts`) that replays through the same production paths;
- two capture-replay helpers moved into `tests/support/capture-replay.ts`;
- the existing cue audit extended to live specimens;
- a live-record ownership test.

Recommended adjustments:

1. **Cross-path parity sets as the default unit.** The same posting on its API, its Mode A page, as a paste and as a manual entry exposed P1-M1, P1-K1 and P1-L1. Any single path would have missed them.
2. **Corpus size by coverage, not quota.** For each source × path, keep adding postings until a further 3 core postings expose no new mechanism. That suggests:
   - about 6–10 core postings for each API source not covered in Phase 1 (Lever, Ashby, SmartRecruiters, Workable, Himalayas, Remote OK, Working Nomads, Wellfound, WTTJ);
   - 3–4 for each Mode A, Mode B and paste path;
   - class specimens for targeted phrasings (cadence, tier headings, label vocabularies, scope sentences).
3. **Prioritize compensation and arrangement phrasing.** 20 of the 36 defect cells are compensation (pay, tiers, basis) and 6 are arrangement. Choose postings with tier tables, general-plus-exception pay, cadence statements and `#LI` tags.
4. **Local captures in batches**, as in §8, since several boards challenge automated access (WWR, Himalayas, some Workday tenants).
5. **Decisions first:** P1-R1, P1-A3, P1-A4, P1-P1, P1-P2. They set expected values, and Phase 2 will meet the same patterns.

**Effort, as measured.**

- A core specimen is 41 authored fields plus its cue-audit dispositions, about 5–8 Unknowns with cues each.
- Ten authoring corrections across 814 cells, a first-draft error rate of about 1.2%. All were caught by the bindings and the cue audit before acceptance.

## 10. Verification

All on this branch, with no `zz-*` probes committed.

- `pnpm coverage:field-tests` (writer); `pnpm coverage:report`: 0 structural, 0 interim, 202 PRODUCT_WIDE open.
- Focused suites: `source-field-coverage`, `source-coverage-matrix`, `field-coverage-*` (comparators, binding, live, review, review-credit, unknown-triage, trace) and `compensation-abbreviated-ranges`: 157/157 pass.
- `tests/unit` full: 3540 pass, 8 skipped, 1 failure. The failure is the known worktree-only `mode-b-diagnostics` "names the checked-out commit", which fails in every round in a git worktree.
- `pnpm typecheck`, `pnpm lint`: clean.
- Normalization differential on the 506-record corpus against the WP2 baseline: 0 changes (0 intended, 0 unintended).
- Production code: no file under `packages/` or `apps/` changed.
