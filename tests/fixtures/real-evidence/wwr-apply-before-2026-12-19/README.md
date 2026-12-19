# We Work Remotely "Apply before": targeted investigation (December 19, 2026)

Authorized by Alex (decision 1, December 19, 2026). The Normalized Opportunity's Closing date is an established employer-stated application deadline; an automatically generated job-board listing expiry is not one. This folder holds the evidence for WWR's "Apply before" / `expires_at`.

| File | What |
|---|---|
| `remote-jobs.rss.gz` | The public WWR RSS feed (`https://weworkremotely.com/remote-jobs.rss`), as served (gzip of the unedited response, 100 current items). Fetched at the time and with the SHA-256 recorded in `analysis.json`. |
| `analysis.json` | Per item: `pubDate`, `expires_at`, the gap in days, and any employer-deadline sentence in the item text. Derived from the feed only, never from normalizer output. |

**Findings:**

- **Board-set durations.** The gap from `pubDate` to `expires_at` is 30 days for 69 of 100 items. Others are 60 (9), 90 (4), 150, 240, 270, 420, 930, 960 and 1,290 days, consistent with listing renewals and extensions. A handful of irregular gaps (32.04 to 56.36 days) remain.
- **Shared expiry across employers.** Three postings from different employers carry the identical `expires_at` 2027-01-18T06:01:13Z, a board-generated value.
- **Employer deadline differs from the board expiry.** The one posting whose text states a deadline (Meowtel, "Please apply by Tuesday, December 29th at 9pm PT") has the WWR expiry 2027-01-03T19:37:00Z, a different date.
- **Same posting, earlier capture.** The page's "Apply before Nov 18th, 2026" equals the RSS `expires_at` (18 Nov 2026) for the same New Law Business Model posting (`tests/fixtures/pages/we-work-remotely-nlbm.html` and `tests/fixtures/sources/we-work-remotely/response.rss`).

**Limitations:**

- Every current WWR job page returned a Cloudflare challenge ("Just a moment…", HTTP 403) to the cloud HTTP client. Page requests stopped there, with no attempt to get past it.
- Page-level comparison of current postings therefore needs an ordinary local browser (Alex).
- The production feed path does not turn `expires_at` into a closing date. It does not read Meowtel's own yearless deadline either; that is an observation for Phase 1, not a recorded defect.

**Status: pending (Codex review of 7e8df70).** The evidence so far points to WWR's "Apply before" (page) and `expires_at` (feed) being a board-set listing window, not an employer deadline, but it is not finalized. Three facts are recorded separately: the board's listing expiry (source metadata), an employer-stated deadline (the Closing date when the posting states one), and application availability (neither date alone establishes it). Whether the page's "Apply before" always equals the feed's `expires_at`, and so is never an employer deadline, is confirmed with fresh page/feed pairs of the same postings during the pilot; the interpretation stays pending until then. If confirmed, the page path's current reading of "Apply before" as the closing date would be a defect (WP3, stated-deadline reading); Alex finalizes.
