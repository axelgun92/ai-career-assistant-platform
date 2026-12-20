# Working Nomads native job-page check (WP2 Phase 1, December 20, 2026)

Bounded investigation authorized by Alex (Phase 1). Question: does Working Nomads have its own job pages (Mode A, EXT_A), or does a listing lead straight to the employer?

**Evidence collected from the cloud session:**
- `exposed-jobs.json.gz`: the public feed the adapter reads (`https://www.workingnomads.com/api/exposed_jobs/`, HTTP 200, 38 current jobs), stored as served. Every job's `url` is `https://www.workingnomads.com/job/go/<id>/`.
- `job-go-2104337.headers.txt`: one such link requested without following redirects. It answers `302` with `location: https://ynab.pinpointhq.com/postings/…?utm_medium=paid_job_board&utm_source=Working+Nomads`, the employer's own applicant-tracking page. So the feed's link is a redirect to the employer, not a Working Nomads job page.
- The board's listing page (`/jobs`) loaded (HTTP 200), but its job list did not render: the scripts that build it come from hosts this environment does not allow (a CDN and code.jquery.com). Nothing was bypassed.

**Result:** not established from the cloud. The feed's links go to the employer. Whether the board itself shows a job page before the employer's (Codex: the FAQ describes job pages before applying) needs one ordinary check in a local browser: open `https://www.workingnomads.com/jobs`, click one current job, and record whether a Working Nomads page with the job description opens (and its URL) or the employer's page opens directly.

`working-nomads.EXT_A` stays UV, not NA.
