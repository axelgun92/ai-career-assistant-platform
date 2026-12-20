# WP2 Phase 1 pilot report (December 20, 2026; revised after Alex's owner decisions)

Branch `claude/wp2-coverage-completion-2026-12-19`, built on Phase 0 as accepted (`ca6790b`). Integration (`81bc330`) and holding (`cf32ba4`) are unchanged.

Phase 1 covers evidence collection, verification and defect assessment only:

- no production normalization or UI code changed;
- the accepted verification framework is unchanged (comparators, live binding, replay identity, review credit). The only additions are test tooling to load live specimens (§9);
- language eligibility and the frozen evaluator are untouched;
- no application database was accessed, and no migrations or paid calls were made.

**Status:**

- Cloud-side collection is complete.
- Alex's five decisions (§5) are recorded, and the counts are reconciled (§1).
- Local captures await Alex: LinkedIn, WWR page/feed pairs, Himalayas, Working Nomads, and Workday tenants other than Salesforce. The staged instructions are in §8.
- Phase 2 has not started.

**Revision note.** The first version of this report (`7286dad`) said 42 differing cells were "36 defects + 6 awaiting decisions". The recorded cells were in fact 38 defects and 4 awaiting decisions (P1-R1: 2, P1-A3: 2). The counts below come from the recorded cells and are checked by the generated test.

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

**Results, after the owner decisions.**

- **Matches:** 764 of the 814 authored cells match.
- **Discrepancies:** 50 cells differ. All 50 are confirmed defects in 13 mechanisms (§4); none awaits a decision. Each is recorded with its observed value, and the generated test asserts it exactly.
  - 10 mechanisms are new Phase 1 findings: P1-C1, P1-C2, P1-A1, P1-A2, P1-A4, P1-M1, P1-K1, P1-L1, P1-P1 and P1-P2.
  - 3 reproduce known findings: S3, D1 (S8) and W2-F2.
  - A further finding, P1-W1, is reported but not asserted (§5).
- **How the totals move from the first version:**
  - 42 − 4 (P1-R1 and P1-A3, decided as correct) + 6 (P1-A4) + 5 (P1-P1) + 1 (P1-P2) = 50;
  - 38 + 12 = 50 defect cells.
- **Corrections:** 26 recorded, each with its reason.
  - 10 first-draft authoring errors (one caught by the cue audit).
  - 16 owner-decision changes: P1-R1 2, P1-A3 2, P1-A4 6, P1-P1 5, P1-P2 1.

**Matrix (from Phase 0 `ca6790b`):**

- 162 PRODUCT_WIDE cells have verified live credit (fresh public fetch, bound to the exact specimen);
- 34 cells that passed on historical evidence alone now fail on live evidence (RT → DEF);
- no UV cells remain from Phase 1;
- 0 structural and 0 interim errors.

**Assessment:** the method works. One historical specimen per cell overstated coverage. On fresh postings, every source × path with live evidence showed at least one new mechanism, and most are shared reader mechanisms that surface on several paths. Phase 2 needs the adjustments in §9.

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
| Salesforce | Agentic Customer Success Manager/Senior Manager (JR373330) | https://salesforce.wd12.myworkdayjobs.com/External_Career_Site/job/California---San-Francisco/Agentic-Customer-Success-Manager-Senior-Manager_JR373330-1 | Workday PUBLIC, Mode A | 9 locations with remote type "Remote Customer-Based"; general-plus-exception pay; TELECOMMUTE JSON-LD |
| Salesforce | Customer Success Lead (JR373264) | https://salesforce.wd12.myworkdayjobs.com/External_Career_Site/job/United-Kingdom---London/Customer-Success-Lead_JR373264 | Workday PUBLIC | UK, no pay; title level vs prose level |
| Salesforce | Customer Success Manager (JR372522) | https://salesforce.wd12.myworkdayjobs.com/External_Career_Site/job/Mexico---Mexico-City/Customer-Success-Manager_JR372522 | Workday PUBLIC, Mode A, paste | Mexico; "Office - Flexible" with "3 days in-office"; colon-less label lines when pasted |

The selection covered:

- positive, negative, ambiguous, conflicting and unstated cases for location, arrangement, residency, compensation, basis, tiers, seniority, employment type and closing date;
- for the ten Greenhouse postings, the employers whose boards returned Customer Success roles at collection.

No posting was chosen for its normalization result.

## 3. Coverage

- Each of the 6 paths has live evidence for all 41 authored fields of the 43-field contract.
- Core specimens author all 41 fields. Class specimens (Okta, Figma) author the fields their selection targets.
- Live specimens also take part in the cue audit: every authored Unknown whose specimen mentions the subject has a reviewed disposition.
  - The audit caught one authoring omission (P1-L1).
  - Dispositions that the owner decisions superseded were removed with the changed values.

| Source × path | RT | DEF | UV | EXP |
|---|---|---|---|---|
| greenhouse.API | 26 | 9 | 0 | 6 |
| greenhouse.EXT_A | 23 | 12 | 0 | 6 |
| workday.PUBLIC | 29 | 6 | 0 | 6 |
| workday.EXT_A | 27 | 8 | 0 | 6 |
| manual.PASTE | 23 | 13 | 0 | 5 |
| manual.MANUAL | 34 | 2 | 0 | 5 |

The display-priority fields that the contract carries were authored on every core specimen. Language fields stay frozen; the live specimens assert them, and none differs.

## 4. Expected versus actual, by mechanism

Every cell below is recorded in `field-coverage-expectations.json` with its observed value, and the generated test asserts it exactly. Confirmed scope is the live specimens that reproduce a mechanism; potential scope is what the mechanism could affect beyond them.

| Finding | Classification | Proposed WP | Cells | Expected → actual | Responsible mechanism | Confirmed scope | Potential scope |
|---|---|---|---|---|---|---|---|
| **P1-C1** long tier lead-in | Shared defect | WP6 | 12 | Two OTE tiers (Bay Area/Seattle/LA/NY 128,000–166,900; all other incl. remote 115,000–149,400) → one tier read as the role's range (API, paste) or pay Unknown (Mode A) | `job-text-facts.ts` collectPayStatements treats lines over 100 characters as statements, not headings | Airtable on API, Mode A, paste | any tier heading over 100 characters |
| **P1-C2** general-plus-exception phrasing | Shared defect | WP6 | 7 | Other locations 123,100–227,000 and SF/NYC 147,400–247,900 → Unknown or a "Range 1" tier | the accepted general-plus-exception reading (Nov 28) does not recognize "In select cities within the … metropolitan area" | Salesforce JR373330 on PUBLIC and Mode A | other phrasings of a general range with place exceptions |
| **P1-A4** flexible work location with office days | Shared defect; contradictory source metadata | WP3 (4 cells); WP4 (2 cells) | 6 | HYBRID → Unknown (PUBLIC, paste) or REMOTE (Mode A) | the reader maps neither Workday's remote type "Office - Flexible" nor "flexible schedule, 3 days in-office" (controls: "in the office 3 days per week" is read; "3 days a week in-office" is not). On Mode A, JSON-LD says TELECOMMUTE, and structured precedence gives REMOTE | Salesforce JR372522 on PUBLIC, Mode A, paste | flexible-location wording on any source; Workday TELECOMMUTE metadata |
| **P1-A1** in-person part-week | Shared defect | WP3 | 2 | HYBRID → ONSITE | "in-person work 2–3 days per week" read as on-site | Figma | in-person phrasing with a day range |
| **P1-A2** `#LI` tag variants | Shared defect | WP3 | 2 | HYBRID → Unknown | "#LI - hybrid" (spaced, lower case) not recognized | Okta (19 postings on its board use it) | employers using spaced or lower-case tags |
| **P1-P1** unlabelled header in pasted text | Shared defect | WP3 | 5 | "Remote - US", REMOTE, United States → all Unknown | the paste reader reads labelled values and sentences only (controls: a pasted bare "Remote" or "Hybrid" line is not read either) | Airtable paste | any pasted posting with header lines |
| **P1-M1** Greenhouse page header | Acquisition path | WP4 | 6 | "Remote - US" / "Hybrid" header → location (and arrangement, residency) Unknown | Mode A falls back to main content on Greenhouse's current job-board layout; the header's `job__location` is not read | Airtable and Cloudflare Mode A | every Greenhouse job-board capture |
| **P1-P2** relative age in pasted text | Shared extraction gap | WP3 | 1 | 2026-12-18 → Unknown | the manual reader dates "Posted 2 Days Ago" only for page captures; the paste's submission time is known | Salesforce JR372522 paste | any pasted posting with a relative age |
| **P1-K1** "\<Company\> Offices" | Shared defect | WP3 | 1 | "Cloudflare" → Unknown | `namesSomethingElse` treats "Cloudflare Offices or Cloudflare Hubs" as naming a place | Cloudflare Mode A | employers whose postings say "\<Company\> office(s)/HQ" |
| **P1-L1** Workday "time type" label | Shared defect | WP3 | 1 | FULL_TIME → Unknown | the text reader's employment-type labels lack Workday's "time type" (control: "employment type" is read) | Salesforce JR372522 paste | any pasted Workday posting |
| **W2-F2** atsPlatform on employer ATS captures | Acquisition path | WP4 | 4 | greenhouse / workday → "browser-extension" | the capture mapping stores the capture channel, not the site's ATS | all four Mode A specimens | every employer-ATS capture |
| **S3** scope-limited "only" | Shared defect (known) | WP3 | 2 | no residency → NON_US / CA | "only applicable to candidates based in Canada" (pay scope) read as residency | MongoDB | pay-scope sentences |
| **D1 / S8** basis a sentence away | Shared defect (known, accepted target) | WP6 | 1 | BASE → Unknown | basis stated a sentence after the range | Toast | as accepted |
| | | | **50** | | | | |

By field family:

- **Compensation:** 20 cells (P1-C1, P1-C2, S8).
- **Work arrangement:** 14 cells (P1-A1, P1-A2, P1-A4, and the arrangement cells of P1-M1 and P1-P1).
- **Location and eligibility:** 9 cells.
- **Other:** 7 cells (company, employment type, posting date, atsPlatform).

Correct behaviour confirmed on live evidence (selected):

- structured precedence (Greenhouse location field, Workday remote type "Remote Customer-Based");
- company working-model prose stating nothing (Datadog, Brex);
- place-labelled tiers with labels as stated (Samsara single range, Workday Mode A);
- closing-date handling on validThrough;
- requisition IDs;
- manual-entry precedence for user values (Cloudflare manual);
- application URLs;
- posting dates from Workday startDate;
- PagerDuty location eligibility left Unknown.

## 5. Owner decisions (Alex, December 20, 2026) and remaining observations

| # | Decision | Effect on the evidence |
|---|---|---|
| P1-R1 | PagerDuty: Santiago, Hybrid, location eligibility Unknown. The company-wide exclusions do not clearly establish role-specific eligibility, so this is not a defect. Investigate country-grouped exclusion lists with postings where they clearly apply to the role. **UI amendment:** always display Location eligibility, including Unknown (recorded in `PENDING_SPEC_AMENDMENTS.md`; not implemented in WP2) | residencyExclusions expected [] on API and manual; both cells pass; evidence kept |
| P1-A3 | Salesforce JR373330: Remote, from the role-level remote type "Remote Customer-Based". Multiple office locations never imply Hybrid or On-site; geography stays distinct from eligibility. Not a defect; verify Workday's remote-type vocabulary across more employers | remoteStatus and workArrangements expected REMOTE on PUBLIC (excerpt: `jobPostingInfo.remoteType`); both pass |
| P1-A4 | "Office - Flexible" and "flexible schedule, 3 days in-office" establish Hybrid: flexibility of location, not of hours. Shared defect, WP3; contradictory TELECOMMUTE metadata, WP4 | JR372522 expected HYBRID on PUBLIC, Mode A and paste; 6 defect cells |
| P1-P1 | Airtable: location "Remote - US", Remote, United States. Pasted-header extraction, WP3; Greenhouse Mode A header acquisition, WP4 (P1-M1). Recognize labelled and unlabelled header information generally | 5 defect cells on the paste |
| P1-P2 | Reuse the existing relative posting-date normalization and provenance for pasted descriptions ("Posted 2 Days Ago" on December 20 → December 18). Posting date stays distinct from Posting history; no redesign. WP3 | 1 defect cell on the paste |

Remaining observations, not decided and not asserted as defects:

- **P1-W1:** Workday PUBLIC stores literal `&#xa;` where Workday's own page shows line breaks (source-specific mapping, proposed WP4). The accepted description comparator decodes entities, so it cannot flag this, and per the Phase 1 scope it was not changed.
- **Closing date:** Workday Mode A gives validThrough 2027-12-18 while the text says applications are "accepted on an ongoing basis"; PUBLIC has no closing date (JR373330).
- **Level:** title and body disagree, "Customer Success Lead" vs "As a Senior CSM" (JR373264). Seniority stays Unknown (AMBIGUOUS).
- **Greenhouse metadata:** employer-defined pay ranges and employment type (Datadog, MongoDB) are not read by the contract.
- **Metro areas:** metro-area residency exclusions (San Francisco Bay, NYC, D.C.) are not representable in the geography vocabulary (Samsara).
- **Company identity:** Salesforce appears as "100 Salesforce, Inc.", "428 Salesforce UK Limited" and "120 SFDC Mexico S. de R.L. de C.V." (Workday hiringOrganization, as stated). This fragments company intelligence.

## 6. Outliers

None proposed. Every discrepancy traced to a mechanism that applies beyond its posting.

## 7. Acquisition limitations (Phase 1, cloud)

Each challenge was stopped at the first response; nothing was bypassed. The network hosts were approved by Alex.

| Source × path | Result |
|---|---|
| Greenhouse API, Workday PUBLIC | public endpoints, fetched as served |
| Greenhouse / Workday Mode A | rendered DOM captured in the cloud browser and replayed through the extension's own page reader (`pageCapture`). Not the installed extension: the local captures (§8) confirm parity |
| Workday tenants | Workday's own tenant (wd5) and ServiceTitan answered 429 "Security Check": stopped. Salesforce dropped the connection on the 4th list page: paging stopped at offsets 0/20/40 |
| We Work Remotely pages | 403 Cloudflare challenge: stopped. The feed stays readable; the page/feed comparison needs local captures |
| Himalayas pages | 403 "Just a moment…" challenge after one request: stopped (`tests/fixtures/real-evidence/himalayas-page-attempt-2026-12-20/`). himalayas.EXT_A stays UV |
| Working Nomads | the feed's job links answer 302 to the employer's ATS; whether the board shows its own job page is not established. working-nomads.EXT_A stays UV, not NA (`tests/fixtures/real-evidence/working-nomads-native-page-2026-12-20/`) |
| LinkedIn Mode A / Mode B | local only |

## 8. Local captures (Ubuntu / WSL), in stages

**Isolation rules for every stage:**

- Your established checkout `~/aija/mode-b-rev3-acceptance` is used only to fetch the candidate and to read two settings (the database host and the browser path). Nothing in it changes.
- The candidate runs in a separate worktree, `~/aija/wp2-p1-capture`, against a new, empty database `ai_career_wp2_p1_capture`, on port 3100. Your normal app, database and extension pairing are untouched.
- Every command that starts the app goes through `p1`. That sets the disposable database and an **empty OpenAI key** explicitly, so exported shell variables and `.env` files cannot win. Do not start `pnpm worker:evaluations`.
- With no key, the accepted Mode B hand-off is refused as "AI evaluation is not configured", so nothing is queued or paid for.
- Mode B stays as accepted: fully automatic and batch-only. You save a batch from the results page, and the long-running retrieval worker reads every job on its own. No per-job reads, and no `--once` runs.
- Browser downloads go to a new, empty folder used only for this. Nothing is taken from your Downloads folder.

Send me the output marked **check** at the end of each stage before going on.

### Stage 1: worktree and disposable database (nothing starts yet)

```bash
# 1a. Fetch the candidate into a separate worktree (your checkout itself is not changed)
cd ~/aija/mode-b-rev3-acceptance
git fetch origin claude/wp2-coverage-completion-2026-12-19
git worktree add --detach ~/aija/wp2-p1-capture FETCH_HEAD
git -C ~/aija/wp2-p1-capture rev-parse HEAD                  # check: the candidate SHA I gave you

# 1b. Disposable database URL from your normal one (same server and login, different database).
#     Only the database names are printed, never the credentials.
NORMAL_URL=$(grep -m1 '^DATABASE_URL=' ~/aija/mode-b-rev3-acceptance/.env | cut -d= -f2- | tr -d "\"'")
P1_DB=$(printf '%s' "$NORMAL_URL" | sed -E 's#/[^/?]+(\?.*)?$#/ai_career_wp2_p1_capture\1#')
echo "normal=${NORMAL_URL##*/}  disposable=${P1_DB##*/}"     # check: two different names
unset NORMAL_URL

# 1c. One settings file for this capture only, outside the worktree
cat > ~/aija/wp2-p1-capture.env.sh <<EOF
export P1_DB='$P1_DB'
p1() { env DATABASE_URL="\$P1_DB" OPENAI_API_KEY= PORT=3100 "\$@"; }
EOF
source ~/aija/wp2-p1-capture.env.sh

# 1d. Create the database; stop if it already exists
psql "${P1_DB%/*}/postgres" -v ON_ERROR_STOP=1 -c 'create database ai_career_wp2_p1_capture'
psql "$P1_DB" -Atc "select current_database(), (select count(*) from information_schema.tables where table_schema = 'public')"
#                                                         check: ai_career_wp2_p1_capture|0

# 1e. The worktree's own .env: the disposable database, an empty key, and your browser path
cd ~/aija/wp2-p1-capture
{ printf 'DATABASE_URL=%s\nOPENAI_API_KEY=\n' "$P1_DB"; grep -m1 '^RETRIEVAL_BROWSER_EXECUTABLE=' ~/aija/mode-b-rev3-acceptance/.env; } > .env
ls -a | grep '^\.env'                                        # check: only .env
p1 sh -c 'echo "db=${DATABASE_URL##*/} key=[$OPENAI_API_KEY] port=$PORT"'
#                                                         check: db=ai_career_wp2_p1_capture key=[] port=3100
grep -c '^RETRIEVAL_BROWSER_EXECUTABLE=' .env                # check: 1

# 1f. Install and build (no database involved)
pnpm install
pnpm extension:build
```

### Stage 2: start the disposable app and a separate browser profile

In each new terminal, first run `source ~/aija/wp2-p1-capture.env.sh && cd ~/aija/wp2-p1-capture`.

```bash
p1 pnpm app:setup                       # migrations into the empty disposable database only
p1 pnpm app:doctor                      # check: names ai_career_wp2_p1_capture; AI evaluation not configured
p1 pnpm dev                             # terminal A: http://127.0.0.1:3100
p1 pnpm worker:retrieval                # terminal B: the long-running worker that reads Mode B batches automatically
curl -s http://127.0.0.1:3100/api/health    # check: "database":"ok" and "aiConfigured":false
```

In Chrome:

1. Create a new profile, "WP2 P1 capture". Do not sign in to Chrome or to any job site in it; browse logged out.
2. In that profile, go to Settings → Downloads, set the location to a new empty folder (for example `C:\wp2-p1-captures`, which WSL sees as `/mnt/c/wp2-p1-captures`), and turn on "Ask where to save each file".
3. Go to `chrome://extensions`, turn on Developer mode, choose **Load unpacked**, and select `\\wsl.localhost\Ubuntu\home\<you>\aija\wp2-p1-capture\apps\extension\dist`.
4. In the disposable app at http://127.0.0.1:3100, go to **Extension → Setup & Connection → Pair New Extension**. In the new profile's extension Options, enter the address `http://127.0.0.1:3100` and the credential.

**Check:** the side panel shows the connection. If it cannot reach port 3100, stop and tell me; do not repoint your normal extension.

### Stage 3: captures (choose by what the posting states, never by the result)

For every page, save the rendered DOM to the capture folder. In DevTools → Console, paste:

```js
(() => { const b = new Blob([document.documentElement.outerHTML], { type: "text/html" }); const a = document.createElement("a"); a.href = URL.createObjectURL(b); a.download = `${location.hostname}-${Date.now()}.html`; a.click(); })()
```

Keep a short note per page: URL, time (UTC), what you did, and anything that blocked you.

1. **LinkedIn**, logged out. Run a Customer Success search, and pick 4–6 current jobs that together state:
   - a salary range;
   - remote, hybrid and on-site;
   - a residency or work-authorization requirement;
   - a seniority label;
   - flexible-location wording if you see it.

   For each job:
   - **Mode A:** on the job page, use **Single Job → Read this page → Save**, then save the DOM.
   - **Mode B:** on the results page showing those jobs, use **Save jobs on this page → Save selected jobs**, then leave terminal B running until `/extension/jobs` shows each job read. Save the results page's DOM.
   - Where a job links to the employer's own ATS page, also save that page with Mode A plus the DOM: the same posting on two paths tests parity.
2. **We Work Remotely:** three current Customer Success listings, preferring ones that show an expiry or "apply before" date.
   - Save each with Mode A plus the DOM.
   - Within the same few minutes, run: `curl -sS -D /mnt/c/wp2-p1-captures/wwr-feed.headers -o /mnt/c/wp2-p1-captures/wwr-feed.rss https://weworkremotely.com/remote-jobs.rss`
   - If a challenge page appears, stop and note it.
3. **Himalayas:** open one current Customer Success job page. If a challenge appears, stop and note it. Otherwise save it with Mode A plus the DOM.
4. **Working Nomads:** open https://www.workingnomads.com/jobs and click one current job. Note whether a Working Nomads page with the job description opens (and its URL) or the employer's page opens directly. If a board page opens, save it with Mode A plus the DOM.
5. **Workday, employers other than Salesforce:** one or two current Customer Success jobs on other employers' `myworkdayjobs.com` sites.
   - Prefer different remote-type labels (for example remote, hybrid, flexible).
   - Save each with Mode A plus the DOM, and note the URL.
   - If a "Security Check" or challenge appears, stop and note it.

### Stage 4: export and hand over

```bash
source ~/aija/wp2-p1-capture.env.sh
mkdir -p ~/aija/wp2-p1-export && cd ~/aija/wp2-p1-export
psql "$P1_DB" -At -c 'select json_agg(row_to_json(s)) from "SourceRecord" s' > source-records.json
psql "$P1_DB" -At -c 'select json_agg(row_to_json(p)) from "PageCaptureItem" p' > page-capture-items.json
cp -r /mnt/c/wp2-p1-captures ./pages        # only the dedicated capture folder
cp ~/path/to/your-notes.txt ./notes.txt     # your per-page notes
date -u +%FT%TZ > exported-at.txt
tar czf ~/aija/wp2-p1-captures-$(date +%F).tar.gz -C ~/aija wp2-p1-export
```

Attach the archive to the next session. For each page I will:

- store the artifact as served;
- record its collection evidence;
- author the expected values from the page before replaying it;
- add the specimen.

### Stage 5: clean up (after I confirm the archive is complete)

Stop terminals A and B, then run:

```bash
git -C ~/aija/mode-b-rev3-acceptance worktree remove ~/aija/wp2-p1-capture
psql "${P1_DB%/*}/postgres" -c 'drop database ai_career_wp2_p1_capture'
rm ~/aija/wp2-p1-capture.env.sh
```

Then delete the "WP2 P1 capture" Chrome profile.

## 9. Sufficiency for Phase 2, and recommended adjustments

**The method is sufficient.** Pre-registered authoring from the raw evidence, the cue audit and exact binding found 13 asserted mechanisms in 13 postings. The cue audit also caught an authoring omission (P1-L1) that would otherwise have hidden a defect.

The comparators, binding and credit rules needed no changes, and they handled 6 paths, multi-path parity and shared artifacts. Phase 1 added only test tooling to carry live specimens:

- a live-corpus loader (`tests/support/live-corpus.ts`) that replays through the same production paths;
- two capture-replay helpers moved into `tests/support/capture-replay.ts`;
- the existing cue audit extended to live specimens, with a 60 s timeout on that generated test (under full-suite load it exceeded vitest's 5 s default once live specimens were added);
- a live-record ownership test.

**Phase 2 corpus selection (revised per Alex):**

1. **Coverage-driven selection with cross-path parity sets as the default unit.** The same posting on its API, its Mode A page, as a paste and as a manual entry exposed P1-M1, P1-K1, P1-L1, P1-P1 and P1-P2; any single path would have missed them.
2. **Stopping is coverage-based.** A run of postings without new defects is one signal, not the criterion. A source × path is sufficient only when it has live evidence for:
   - every supported source;
   - every applicable acquisition path;
   - every field the contract carries there;
   - each normalization **expression type** that occurs for that field:
     - structured value; labelled value; unlabelled header; sentence; list or table; tag;
     - relative versus absolute date;
     - positive, negative, conditional, scoped, conflicting and unstated statements.
   - Expression types are tracked per field in the manifest's selection notes, so a gap is visible before collection stops.
3. **Priorities from the pilot:**
   - compensation phrasing (20 defect cells): tier headings, general-plus-exception, basis placement;
   - work arrangement (14): flexible-location wording, cadence variants, `#LI` tags, header lines;
   - Workday remote-type vocabulary across employers (P1-A3, P1-A4);
   - country-grouped exclusion lists that clearly apply to the role (P1-R1).
4. **Sources not yet live-sampled:** Lever, Ashby, SmartRecruiters, Workable, Himalayas, Remote OK, Working Nomads, Wellfound, WTTJ and LinkedIn, each on its applicable paths, plus Workday tenants other than Salesforce.
5. **Local captures in batches** as in §8, since several boards challenge automated access (WWR, Himalayas, some Workday tenants).

**Effort, as measured.**

- A core specimen is 41 authored fields plus its cue-audit dispositions, about 5–8 Unknowns with cues each.
- Ten authoring corrections across 814 cells, a first-draft error rate of about 1.2%. All were caught by the bindings and the cue audit before acceptance.

## 10. Verification

All on this branch, with no probe files committed.

- `pnpm coverage:field-tests` (writer); `pnpm coverage:report`: 0 structural, 0 interim.
- Focused suites: `source-field-coverage`, `source-coverage-matrix`, `field-coverage-*` (comparators, binding, live, review, review-credit, unknown-triage, trace) and `compensation-abbreviated-ranges`: 157/157 pass.
- `tests/unit` full: everything passes except the known worktree-only `mode-b-diagnostics` "names the checked-out commit", which fails in every round in a git worktree.
- `pnpm typecheck`, `pnpm lint`: clean.
- Normalization differential on the 506-record corpus against the WP2 baseline: 0 changes.
- Production code: no file under `packages/`, `apps/` or `database/` changed.
