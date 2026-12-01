# Manual-entry posting fixtures

Raw job postings as a user pastes them on the New Opportunity page, used by
`tests/unit/pasted-posting-extraction.test.ts` and
`tests/integration/manual-entry-extraction.test.ts`.

- `instrumentl-customer-enablement-manager.txt` — a reconstruction of the
  historical Instrumentl Customer Enablement Manager posting (November 30,
  2026). It keeps the statements the regression case depends on: the hiring
  sentence "We’re hiring a Customer Enablement Manager, reporting to the
  Manager, Customer Success, …", the company naming itself Instrumentl
  throughout, the $70,000–$85,000 USD range with equity, remote-work
  *experience* in the requirements (not a remote arrangement), and
  "diversity, equity and inclusion" (not pay). The original posting text is
  private; point `MANUAL_POSTING_INSTRUMENTL` at a local copy of it to run the
  same assertions against the original as well.
