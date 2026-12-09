# WP2 holding branch: incomplete, unverified, unaccepted

This branch (`claude/wp2-unaccepted-holding-2026-12-08`) exists only so that unfinished WP2 work isn't lost if the cloud container is reclaimed. Alex authorized it in the December 9, 2026 recovery assignment.

**Status.** The work here is:

- incomplete;
- unverified;
- unaccepted;
- preserved for recovery only;
- not authorized for integration.

Never merge this branch into `claude/gallant-pasteur-y1ou3i` or `integration/final-evaluator-product`. WP2 resumes only after language eligibility is accepted and Alex explicitly authorizes it. Saving it here is not acceptance of WP2.

**Base.** `a7400249b37e4238e650d14e505c1bcca0c1cf02`, the synchronized implementation checkpoint.

## Commit 1: the newer unfinished WP2 draft (December 9, 2026, about 02:20–02:26 UTC)

These are the working-tree changes exactly as they stood when Alex stopped the work:

- `package.json`: adds the script `coverage:build-fields`.
- `tests/support/coverage-evidence.ts`: builds the real evidence items through each production acquisition path.
- `tests/support/build-field-coverage.ts`: the generator and the confirmed-defect list (`defects`).
- `tests/unit/source-field-coverage.build.test.ts`: the regeneration entry point. It is skipped unless `COVERAGE_BUILD=1` or `COVERAGE_DUMP` is set.
- `tests/unit/source-field-coverage.test.ts`: the generated assertions, one annotated assertion per cell. **The run of this file was interrupted and never completed.**
- `tests/fixtures/coverage/field-expectations.json`: the generated values that the assertions compare against.
- `tests/fixtures/coverage/source-coverage.json`: the PRODUCT_WIDE cells, provisionally classified.
- `AI Job Assistant Project/Md and README Docs/SOURCE_COVERAGE.md`: the regenerated report.
- `wp2-holding/newer-draft-review-evidence/`: the review material behind the classification:
  - `wp2-dump.json`: the normalized values of every evidence item.
  - `wp2-review.txt`: the compact review table.
  - `cues.txt`: description cues found behind Unknown values.
  - `raw-desc.json`: the evidence descriptions, from fixtures already committed.
  - `probe.txt`: the pasted-posting reader's output on the paste evidence.

### Provisional classification (unaccepted)

The draft classifies 1,148 PRODUCT_WIDE cells:

| Classification | Cells |
|---|---|
| Real evidence plus a value assertion (RT) | 709 |
| Expected by design (EXP) | 166 |
| Not applicable (NA) | 28 |
| Confirmed defect (DEF) | 41 |
| Proposed deferral (PROPOSED_DEFER, **not approved**) | 204 |

The 204 proposed deferrals are 34 cells each for Lever, Ashby, Workable, Wellfound, Himalayas and Working Nomads, none of which has a real Mode A page retained. PRODUCT_WIDE enforcement remains in "report" mode.

### Findings reported during the draft review (need verification and disposition in WP3)

1. **Pasted title shortened.** The evidence is `tests/fixtures/real-captures/mode-b-e5-linkedin-nov7.json`, listing `thomson-reuters`, pasted with nothing typed.
   - Expected title: "Customer Success Manager - Global Trade".
   - Actual: "Customer Success Manager".
   - Code: `packages/normalization/src/pasted-posting.ts`, the leading-title-line rule.
2. **Pasted title rejected.** The evidence is the same file, listing `juniper-square`.
   - Expected title: "Customer Success Manager, Scaled Mid-Market".
   - Actual: no title, so the title is Unknown.
   - Code: the same rule.
3. **INNERGY residency missed.** The evidence is `tests/fixtures/real-captures/feature-14b-live-round-2.json`, capture `remoteok-innergy-default` (Remote OK, Mode A).
   - Statement: "This is a U.S.-based remote role. … we are only able to consider candidates residing in certain U.S. states."
   - Expected: US residency required.
   - Actual: residency Unknown.
   - Code: `packages/normalization/src/residency.ts`, the sentence readers.
4. **INNERGY exclusions missed.** The same capture states: "candidates located in California, Colorado, New York, Illinois, Washington … are not eligible".
   - Expected: those five states recorded as residency exclusions.
   - Actual: no exclusions.
   - Code: the same reader (exclusion phrasing).

The other defects in the `defects` list restate findings from the approved investigation:

- S2–S6 and S9;
- D1 base wording;
- the relocation-offer class;
- remote jurisdiction;
- N1–N3.

## Commit 2: the earlier discarded WP2 draft (December 8, 2026, up to about 22:10 UTC)

This draft is kept separately in `wp2-holding/earlier-draft-2026-12-08/` and was never combined with the newer draft. It was written on top of `be28cd06057ee6cc4a35ba369287fbe0bfa56e66` (WP1), before the documentation merge. It contains:

- `tracked.diff`: its changes to `IMPLEMENTATION_LEDGER.md`, `SOURCE_COVERAGE.md` and `source-coverage.json`. Apply them to `be28cd0`.
- `files/`: its four new files. One of them, `tests/unit/source-field-coverage.test.ts`, was written by a command Alex interrupted and may be incomplete.
