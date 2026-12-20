# Unified Normalization and Language Eligibility — Implementation Ledger

Durable recovery record for the coordinated implementation authorized by Alex on December 8, 2026.
Read this first after any context compaction, session interruption or usage-limit pause.

## Authority
- `NORMALIZATION_IMPLEMENTATION_PLAN.md` (master plan; Dec 8 consolidated revision) — this folder.
- `LANGUAGE_ELIGIBILITY_IMPLEMENTATION_PLAN.md` (revision 2.1, Dec 8 reconciliation) — this folder.
- Both are authoritative in their scopes. Do not reopen approved decisions (D1–D4, D6–D11, X1(a), WTTJ tags, Q-L1–Q-L8, R1–R5 with revised R3).

## Environment (Claude cloud session — NOT Alex's local checkout)
- Implementation worktree: `/home/user/aija-impl`, branch `impl/unified-normalization-language`, created from `d87635111a6340490af8bbd18cfacf3cfe3c4ab0`.
- Primary checkout `/home/user/ai-career-assistant-platform` (branch `claude/gallant-pasteur-y1ou3i` @ 8b1cc24) holds pre-existing uncommitted evaluator patches. Never touch, stash or merge it.
- Remote backup branch for work-in-progress: `claude/gallant-pasteur-y1ou3i` (fast-forward from 8b1cc24). Integration branch `integration/final-evaluator-product` is pushed only at approved closeouts.
- Test DB: local Postgres 16, `ai_career_assistant_test`, credentials in the worktree `.env` (gitignored). 32 migrations applied.
- Alex's Ubuntu/WSL checkout (`/home/khaleesi-zandra/aija/mode-b-rev3-acceptance`) and `ai_career_assistant_acceptance` are NOT accessible from here; provide commands or a Codex handoff.

## Baseline verification (December 8, 2026)
- `origin/integration/final-evaluator-product` = d87635111a6340490af8bbd18cfacf3cfe3c4ab0. 32 migrations.
- Baseline unit suite in the worktree: 2920 passed, 8 skipped, 1 failed — `tests/unit/mode-b-diagnostics.test.ts > names the checked-out commit without running git`. Cause: `gitHead()` reads `.git/HEAD` directly; in a git worktree `.git` is a file. Environment-only (worktree), not a product defect; expected to pass in a normal checkout.

## Sequence and status
| # | Work package | Status |
|---|---|---|
| 1 | WP-C1 coverage infrastructure (INTERIM) | complete (commit below) |
| 2 | WP-L1 detection / interpretation / comparison | complete |
| 3 | WP-L2 persistence / profile / evaluator omission / UI | complete (f770950; backup pushed) |
| 4 | WP-L3 triage / fingerprints | complete (23c8785; integration 630/630) |
| 5 | WP-L4 language acceptance + closeout checkpoint (Alex approval, Codex verification) | **complete: accepted December 18, 2026; integrated into `integration/final-evaluator-product` at `c1a41d6`** (history below) |
| 6 | WP0 reconcile | reconciled December 19, 2026 on `claude/wp0-wp1-reconciliation-2026-12-19` (from `c1a41d6`; supersedes the provisional `0f85572`); **accepted and integrated December 19, 2026** |
| 7 | WP1 Adzuna removal | implemented December 8 (`be28cd0`), reconciled December 19, 2026 on `claude/wp0-wp1-reconciliation-2026-12-19`; **accepted and integrated December 19, 2026** |
| 8 | WP2 coverage PRODUCT_WIDE | **Phase 0 accepted at `ca6790b` (December 20, 2026). Phase 1 pilot: cloud collection complete (13 postings, 21 live specimens, 50 defect cells in 13 mechanisms; `WP2_PHASE1_PILOT_REPORT.md`); Alex's five decisions recorded December 20; local captures pending; Phase 2 not started.** Earlier: Codex NOT READY; revised plan approved; Phase 0 repair complete December 19, 2026. Codex found Phase 0 NOT READY FOR PHASE 1 three times; simplified framework (December 19), three validation fixes and the reviewed-credit fix (December 20, 2026) complete, awaiting Codex (Phase 1 pilot awaits approval).** Earlier: candidate for Codex verification (December 19, 2026): `claude/wp2-coverage-completion-2026-12-19` from `81bc330` (record below); not accepted or integrated. The holding draft `cf32ba4` stays unchanged and unaccepted |
| 9 | WP3 shared corrections (Codex verification) | pending |
| 10 | WP4 source mappings (V4 gate) | pending |
| 11 | WP5 alternatives / downstream eligibility (Codex verification) | pending |
| 12 | WP6 D1/D3/D4/D6 profile+salary/D11/WTTJ | pending |
| 13–16 | Combined acceptance, docs, closeout, handoff | pending |

## Decisions taken during implementation (within approved scope)
- WP-C1: semantic class cells for the language fields are shared (`source "*"`, `path "*"`) because the readers are source-independent by design (one shared implementation, no source parsers); every retained source × path carries `PATH_INTEGRATION` cells (asserted by the semantic parity tests) and Greenhouse/SmartRecruiters/Workable API carry `STRUCTURED_POSTING_LANGUAGE` cells.
- WP-C1: an approved real-evidence deferral is recorded as status `DEFER` with `deferral {state: DEFER, approver: Alex, date: 2026-12-07, limitation}` and still requires annotated synthetic regression tests.
- WP-C1: the matrix `enforcement` switches gate scopes: INTERIM_WORKSTREAM → "enforce" at WP-L4; PRODUCT_WIDE → "enforce" from the end of step 6 (approved Normalization Plan §D rule 4; the earlier "end of WP2" wording was wrong, corrected December 9, 2026). Structural rules always block.
- WP-C1: differential corpus = every distinct normalizer input recorded by the d876351 unit suite (506 entries; 119 tagged real by matching committed real fixtures). Baseline records committed as `tests/fixtures/normalization-differential/records-d876351.json.gz` (deliberate, documented; the CLI itself never writes fixtures). Triage replay uses `reference-context.json` (test tooling, not Alex's saved data).

- WP-L1: the validated allowlist has 54 languages (46 trigram + 8 script); the plan's "55" is a counting slip in the prose — the list itself is identical to the L-V2 list.
- WP-L1: requirement-only languages (Basque, Icelandic, Maltese, Khmer, Burmese, Irish, Welsh, … 22 in `additionalLanguages`) are valid in requirements and profiles but never detected facts, so a requirement for them is never dropped (e.g. iMerit's Burmese/Khmer/Maltese).
- WP-L1: heading-like short lines (bullet lists) are read by the requirement reader; segments too short for their own language take the posting's complete language (English).
- WP-L1: a statement with both a mandatory and a preference cue, or hedged ("may be required"), has ambiguous strength (both readings kept); comma clauses that each name a language and a strength are separate statements.
- WP-L1: content-hash changes are listed explicitly in `tests/fixtures/sources/content-hash-changes.json` (7 listings: Greenhouse ×3, SmartRecruiters ×1, Workable ×3; reference X1); the e6bacc6 snapshot itself is unchanged.
- WP-L1: real structured disagreement exists in the committed Workable fixture (Russian posting stated as "en") → Review under L-D5.

- WP-L2: `/api/eligibility` keys are all optional (at least one); a save changes only what it sends (geographic saves keep `languageProfile`, language saves keep the countries; `null` clears). The form sends `languageProfile` only once preferences are set; "Clear language preferences" is a language-only save.
- WP-L2: a new language configuration starts with both reject switches OFF and no listed language (nothing inferred; Alex's preferences are data Alex enters). Accepted JD languages default to English in the form only as an editable starting value.
- WP-L2: confirmed `languageRequirements` = `{none, requirements[], expression?}`. Rows (simultaneous REQUIRED/PREFERRED languages with native / scale level / unstated, modality) cover the common case; a suggested expression that rows cannot express losslessly (alternatives, nesting, conditions, employer terms, "or above", optional/not-required) is confirmed as read (`expression`), so nothing is flattened. A confirmation may not contain an UNCERTAIN node. Confirmed facts never write normalized fields and are never evaluator input.
- WP-L2: the read-only suggestion (`GET /api/opportunities/{id}/language-suggestion`) reads the newest observation of the originating listing (no later observation, not an attached duplicate); nothing is persisted.
- WP-L3: language reasons are added by `languageReasons()` inside `triageCustomerSuccessOpportunity` (optional `language` input; absent → no reasons), so `customerSuccessTriageRulesVersion` stays `cs-triage-2026-11-30`. `loadAssessmentInput` keeps the eligibility projection exactly `{authorizedRegions, citizenshipRegions}` and returns `languageProfile` separately; `prepare()` strips the language fields from the opportunity object before the existing triage and fingerprint.
- WP-L3: the conditional fingerprint component (only when facts are ASSESSED or confirmed language facts exist) holds `{rules: languageEligibilityRulesVersion, result: languageEligibility(facts, profile)}` — the language assessment (statuses + reasons), not the raw detector facts. Reason: raw facts carry evidence excerpts and character counts that change with any description edit; fingerprinting them made a user-decided job stale on an edit that changed no decision (caught by `automatic-triage.test.ts`). Profile and confirmed-fact changes still re-triage exactly when they change the language assessment.
- WP-L3: the NEEDS_REVIEW diagnostic gains a `language` family (all language codes PRESENT_UNDECIDED) and re-triages with the stored language facts and profile, read through its own summary query (the shared `storedFactsSelect` is untouched so source-version comparison tools are unaffected).
- WP-L4: semantic parity is asserted at the shared-normalizer layer for every source × path (adapter fixture listings with the posting text; `capturedListing` with `single`/`batch`; the manual normalizer for manual and paste); page transport stays covered by the existing Mode A / Mode B parity suites (plan §7). The structured posting language is the one legitimate difference, asserted separately (agreement corroborates; disagreement → Review).
- WP-L4: the fingerprint-neutrality and confirmed-override assertions run on real stored jobs (the committed Greenhouse and Workable API fixtures, incl. the real Russian posting) so those cells are RT; admission and retention are asserted in the 25-item batch on the real French and Russian postings.
- WP-L4 defects found and fixed: (1) `scriptShares` counted franc's script-range matches including combining marks (Devanagari vowel signs, Hebrew points) against a letter-only total → share > 1 → facts rejected by the schema → the posting failed normalization as UNREADABLE in Mode B; now letters only (scripts without combining marks unchanged; frozen baselines identical); regression test over all 35 unsupported texts. (2) `.gitignore` `coverage/` also matched `tests/fixtures/coverage/`, so the WP-C1 matrix was never committed; re-included (`!tests/fixtures/coverage/`); every matrix reference verified tracked. (3) `normalization:differential record` wrote `.gz` names uncompressed; now gzip.
- Documentation coordination (Alex, December 8, 2026): a separate reconciliation is producing the authoritative PRD/TDD baseline (Core PRD v1.21, Core TDD v1.24, CS PRD v1.18, CS TDD v1.18). The Word files generated at WP-L4 (numbered PRD v1.19, TDD v1.22, CS PRD v1.17, CS TDD v1.17 from older repository versions) reuse numbers of distinct documents, so they were withdrawn from the official folders, the originals restored unchanged and the CLAUDE.md / AGENTS.md pointers reverted. Their full content is kept as provisional amendment references in `PENDING_SPEC_AMENDMENTS.md`, which also collects Workstream B's amendments. After both workstreams are complete and accepted, consolidate into the reconciled documents (provisional targets Core PRD v1.22, Core TDD v1.25, CS PRD v1.19, CS TDD v1.19; confirm against the baseline then), keep every prior requirement and the December 5 evaluator freeze, align versions/dependencies/section references/revision histories/pointers, and coordinate with ChatGPT and Alex before repository closeout. Scope and testing sequence unchanged.
- WP-L2: E2E `language-eligibility` runs as its own project after `opportunity-management` (it saves the global eligibility row and restores it).

## Tests and acceptance evidence
- WP-C1: d876351 differential baseline recorded twice, 0 differences between runs (506 records; triage 414 NEEDS_REVIEW / 63 REJECT / 29 EVALUATE under the reference context). New tests: source-coverage-matrix (9), normalization-differential (4). Unit suite 2934 passed / 1 known worktree failure; typecheck and lint clean.

- WP-L2: evaluator subjects for every adapter fixture listing + 2 manual entries byte-identical to d876351 (after canonicalizing ids, timestamps and same-transaction provenance order, which varies between two baseline runs too) — `tests/integration/evaluator-subject-regression.test.ts`. New: `tests/unit/language-profile-ui.test.tsx` (16), `tests/integration/language-persistence.test.ts` (4; evidence-only re-read, X1(a) assessment on re-observation, API posting language, manual, profile partial saves), E2E `tests/e2e/language-eligibility.spec.ts` (2). Integration suite 625/625 (the 13 browser-driver tests need `PLAYWRIGHT_CHROMIUM_EXECUTABLE=/opt/pw-browsers/chromium` in this container: the pinned Playwright expects chromium-1234, the container ships 1243 — environment only). Unit suite 3024 passed / 1 known worktree failure; typecheck and lint clean; `db:verify-migrations` 33 migrations.

- WP-L3: `tests/unit/language-triage.test.ts` (12: §6 outcomes through triage with both switch states, reason shape, no-profile / unassessed neutrality, compatible never bypasses other requirements, rules version unchanged, diagnostic family, suggested fields); `tests/integration/language-triage.test.ts` (5: fingerprint neutral on profile save/change/clear and worker-start reassessment, assessed jobs re-triaged by profile change with both switch states, description edit with unchanged assessment stays CURRENT, REJECT never admitted (0 evaluations/tasks) and dismissed TRIAGE_REJECT with reasons kept, confirmed facts override and re-run triage without writing normalized fields). Unit suite 3036 passed / 1 known worktree failure; typecheck, lint clean.

- WP-L4: `tests/unit/language-path-parity.test.ts` (6: 5 postings × every source × path + structured language); `tests/integration/language-mode-b-batch.test.ts` (25 jobs: 12 EVALUATE, 3 NEEDS_REVIEW, 10 REJECT; 25 page reads; 0 admissions for rejects; all rejects dismissed TRIAGE_REJECT; 0 semantic-operation attempts). Coverage: all 64 pending INTERIM cells now RT; INTERIM_WORKSTREAM enforced; 0 UV/PROPOSED_DEFER in INTERIM scope. Differential vs d876351 re-run: 1,672 INTENDED, 0 UNINTENDED, triage unchanged. Static gate: typecheck, lint, prisma validate, db:verify-migrations (33), extension build, web build — all pass. Unit 3043 passed / 1 known worktree failure; integration 631/631; E2E 81/81 (retries 0, 13.9 min). Evaluator-related diff since d876351: only triage files and the subject omission in `evaluation-repository.ts`; no evaluator package, prompt, routing or budget file.

- WP-L1: detector on 75 real documents: all CONFIDENT, correct language; 35 unsupported languages: 33 caught (residual Occitan, Scots as documented). Language unit tests: detection 16, requirements 16, eligibility/proficiency 40, posting-language facts 4. Differential vs d876351: 1,672 INTENDED (new fields + their provenance), 0 UNINTENDED, triage unchanged. Frozen baseline `non-linkedin.json.gz` regenerated with a guard that fails on any non-language change. Unit suite 3008 passed / 1 known worktree failure; typecheck and lint clean. Coverage: 64 interim cells pending (path integration and WP-L2–L4 cells).

## Language eligibility corrections (December 9, 2026)

This is the language-only correction branch `claude/language-eligibility-corrections-2026-12-09`, built from Reference A (`7fc5693`) plus the reconciled documentation (`20f7b18`, merged in `a12f552`). It excludes WP0, WP1 and WP2. Full detail, references and the re-verification request are in `HANDOFFS.md`.

- **LE-02 (`8e34b9b`):** the assessed-language triage fingerprint follows rev 2.1 §3.6 `{rules, facts, confirmed, profile}` (canonical projections). Before the fix it held only the rules and the result.
- **LE-01 (`f2a33e9`):** the authorized amendment to §3.3, §6.2(b) and correction C. It adds counterpart statement cues (reader `language-requirements/3`), keeps short counterpart lines with their version, and adds the reason `language-requirement-versions-differ`. A requirement the versions dispute never rejects on its own; a cue-less statement needs review only when its strictest reading would change the outcome. The rules version is now `language-eligibility-2026-12-09`.
- **Evaluator boundary with populated language data (`42763f5`):** the subject, the stage inputs, the stages and the versions are byte-identical.
- **Diagnosis correction:** the December 9 recovery note attributed LE-01 to `resolveConflicts`. The verified causes are the mention-only equivalence in `requirementEligibility` and the assignment of short segments to English in `readLanguageRequirements`.

## Generalized language corrections and permanent standards (December 9, 2026, after re-verification)

Codex's re-verification of `6e36f34` was **not ready**. It found three issues:
- **LE-01:** cues were pooled per sentence. A CEFR swap was read as COMPATIBLE, or REJECT for a German B2 profile; native vs B2 was COMPATIBLE; and an equivalent "not required" was sent to REVIEW.
- **English nesting:** "English and either German or French" was read as ANY_OF(en, de, fr).
- **LE-02:** reversing confirmed requirements changed the fingerprint.

This assignment's commits, on the language-only branch:

| Commit | Content |
|---|---|
| `68b0b50` | LV2 corpus recovery: 75 documents, original builder and scripts, manifest with provenance; repository gate 75/75 with the production detector |
| `dd247d9` | Real-world evidence base: 283 records, 86 unique postings, 11 with language requirements (none uses a standardized scale), statements RS01–RS12 and controls RN01–RN08, pattern analysis (JD_LANGUAGE_PATTERNS §4) |
| `6a237f0` | Mechanism corrections: counterpart associations and four-state comparison; English section context, list association, nesting; canonical ordering; reader `/4`, rules `language-eligibility-2026-12-09.2` |
| `5bbc6ac` | Layer 1 real tests, Layer 2 generalized tests, LE-02 unit and integration cases; guarded baseline update (400 reader-only entries + 3 intended real corrections: RS04, RS05, RS09); coverage cells (EMPLOYER_TERMS, ALL_OF, PREFERRED_OPTIONAL upgraded to RT on real samples) |
| (this records commit) | Records: traceability matrix, AGENTS.md standards |

**Differential:**
- **vs `d876351`:** 506 compared, 0 missing, 0 added, 1,673 intended, 0 unintended.
- **vs `6e36f34`:** 500 records change only `reader`; exactly 6 real records change their facts (RS04–RS09), all intended.

## Open blockers
- None.

## Next action
- STOPPED. Waiting for Alex's explicit authorization. Next: Codex re-verifies the corrected candidates (the HANDOFFS.md references), then Alex decides on acceptance, then the language-only publication if separately approved. WP0 and WP1 stay unaccepted; WP2–WP6 stay paused.

## Language requirement reader restructuring (December 15, 2026)

**Authority:** Alex's approval of Option 2 with the fail-closed principle and decisions K1–K8, after the December 14 Codex report and the December 14 architecture investigation.

**Status:**
- **P1 complete:** verification design, independent oracle, generated and bilingual suites, the Qevlar real-evidence case, the capture-path sample and the historical-compatibility pin.
- **Branch:** local `p1/language-reader-verification` from `e21a711`; not pushed.
- **Baseline:** 651 checks, 332 pass, 319 fail. The failures are the restructuring's targets: every reproduced December 14 defect plus new findings N1–N9.
- **Not authorized yet:** P2–P8.
- **Design and gate:** `LANGUAGE_READER_VERIFICATION_DESIGN.md`.

**Approved Claude–Codex workflow (Alex, December 15, 2026; supplements the Implementation and Acceptance Standards; to be added to `AGENTS.md` in the authorized documentation update):**
- **Roles:** Claude is the primary architecture, implementation, comprehensive testing, documentation and repository maintenance agent. Codex performs targeted independent verification at significant, high-risk milestones and the necessary local operations.
- **What verification covers:** independent verification assesses approved requirements and acceptance criteria. It does not introduce new ones.
- **Blockers:**
  - Findings become acceptance blockers only when they are reproducible, materially relevant and in scope.
  - Safely handled unusual inputs and approved limitations are not automatically blockers.
- **Disagreements:** resolved through specifications, reproducible evidence and actual product behaviour. Architectural preference alone does not justify replacing a functioning, compliant implementation.
- **Repeat audits:** previously verified functionality is not re-audited unless affected by later changes or required by a regression safeguard.
- **How work is done:**
  - Correct systemic mechanisms, not individual posting examples.
  - Keep reusable, industry-independent core functionality and configurable career-specific behaviour.
- **Closure:** close a workstream once its approved acceptance criteria are met. Scope expansions need explicit approval.
- **This workstream:** Codex reviews P1 and performs focused independent acceptance after P8. There are no routine Codex handoffs between P2 and P8.

**Revision 2 (December 15, 2026):**
- **Codex's review:** found the P1 baseline reproduced exactly, and four verification-design issues.
- **Alex and ChatGPT accepted all four and authorized the corrections:**
  - **C1:** clause identity and grouped uncertainty in the bilingual oracle.
  - **C2:** post-list scale per the December 9 amendment.
  - **C3:** order-preserving condition identity with kind, negation and established scope.
  - **C4:** fingerprint inputs; invariance tightened; a new fingerprint-input suite.
- **Pin:** whole assessments, re-recorded from the unchanged runtime (528 fact sets).
- **L1–L5 resolved:** L1 approved; L2 and L3 corrected; L4 approved; L5 approved in principle.
- **Baseline:** 711 checks, 275 pass (§H of the design explains every change).
- **New production finding N10:** a complete version with two clauses for one language is compared as equivalent.
- **Runtime code:** none changed.

**Revision 3 (December 15, 2026):** the final targeted P1 corrections after Codex's confirmation:
- disputes masked per clause;
- the exact LE-01 comparison states;
- fingerprint inputs on all approved pathways, including the accepted-non-English one;
- the historical invalidation contract in both directions, using the frozen `e21a711` evaluation (no blanket marker);
- a per-profile pin of 534 fact sets with named controls.

**Results:**
- Baseline: 720 checks, 274 pass. Oracle self-tests 53/53.
- New findings: N11 and N12.
- Runtime code: none changed.

**Next action:** STOPPED after P1 revision 3. Waiting for Alex's authorization of P2–P8.

**P2–P8 (December 15, 2026, after P1 acceptance and the consolidated authorization):**
- Implemented on candidate A in four traceable commits (P5–P6 core `e1f8e31`, P2–P4 normalization `663692d`, P7 consumers `90b2c0f`, P8 tests and baseline `75ec66b`) plus records; synchronized to candidate B by `cherry-pick -x` together with the three P1 commits, without conflicts.
- Gate results, commands and evidence: `LANGUAGE_READER_RESTRUCTURING_P2_P8.md` §5. Oracle 751/751 on both candidates, identical per test.
- No runtime change outside the language reader, comparison, eligibility, fingerprint, confirmed facts and the two language UI components. Detector and evaluator unchanged.
- WP0/WP1 stay only on B and unaccepted; WP2–WP6 paused.

**Next action:** STOPPED after P8. Codex's focused independent P8 acceptance, then Alex's decision. No integration publication.

**P8 corrections (December 15, 2026, after Codex's independent P8 verification):**
- Six defects corrected as mechanism classes on candidate A (`011b682` runtime, `b46f1c8` tests) plus records; synchronized to B by `cherry-pick -x`.
- Oracle extension for repeated clauses and unestablished conditions, identified for Codex's review (record §9.3).
- Results and the classified history changes: record §§9.4–9.5.

**Next action (superseded December 16):** STOPPED after the P8 corrections. Codex's targeted confirmation and held-out verification, then Alex's decision. No integration publication.

**Professional language eligibility policy revision (December 15–16, 2026):**
- The approved policy (conditional mandatory requirements reject) implemented on candidate A (`498093e` runtime, `c10aeb8` gate and tests) plus records; synchronized to B by `cherry-pick -x`.
- P8 corrections 2 and 3 superseded; the conditional-applicability rules of the language plan superseded (kept, marked).
- Results and classified history: record §10.

**Product-owner decisions of December 16, 2026:** C1+, NEVER exemption removed, three conditional-clause defects corrected (A `ef3338d`, `d79bf86`, records; B by `cherry-pick -x`). Record §11.

**Population served (December 16, 2026):** R3 superseded; a language-speaking population is never a requirement (A `ff5ca5f`, `28ebcda`, records; B by `cherry-pick -x`). Record §12.

**Positive qualification recognition and the authentic testing corpus (December 17, 2026):** approved F1–F8, G and H implemented on candidate A, synchronized to B by `cherry-pick -x`. Record §13.

**Final targeted qualification-recognition corrections (December 17, 2026):** ability vocabulary needs qualification evidence; capability phrases and "with" joining recognized (`language-interpreter.ts` only); 4 authentic postings and a posting-language configuration matrix added. A stricter posting-language rule was assigned and withdrawn the same day; it was reverted before commit, and the original §6.1 policy is retained. A, then B by `cherry-pick -x`. Record §14.

**Coordinated modality (December 18, 2026):** coordinated spoken and written ability lists read as both modalities (`language-lexicon.ts`, `language-interpreter.ts`); verified on Bidease, WorkForce Software and SizeUp; page captures added as authentic evidence. A, then B by `cherry-pick -x`. Record §15.

**Qualification association (December 18, 2026):** other-people speaker phrases and shared set-off parentheticals (`language-interpreter.ts`); Citylogix detector contiguity investigated read-only; Arena.im, Energy Exemplar and Corsearch added as evidence. A, then B by `cherry-pick -x`. Record §16.

**Language eligibility ACCEPTED (December 18, 2026):** Alex approved A `fd7979b` / B `bb9f63a`. The Corsearch full-text paste limitation is accepted. Language-only integration is prepared (fast-forward to A), awaiting authorization. Record §17.

**Language integration (December 18, 2026):** `integration/final-evaluator-product` fast-forwarded from `20f7b18` to `c1a41d6` with Alex's authorization.

**WP0/WP1 reconciliation (December 19, 2026):** WP0 rewritten for the accepted baseline (plan, after section H); WP1 applied from `be28cd0` with its normalization-baseline timeout dropped (already present) and one documentation correction. Candidate `claude/wp0-wp1-reconciliation-2026-12-19`.

**WP0/WP1 accepted (December 19, 2026):** Alex accepted the reconciled candidate and authorized integration; `integration/final-evaluator-product` fast-forwarded from `c1a41d6`.

**WP2 coverage completion candidate (December 19, 2026):** isolated branch `claude/wp2-coverage-completion-2026-12-19` from `81bc330`. Test resources and documentation only; no production change.

- **Method.** One primary real evidence item per retained source × path (26 of 28 combinations) is normalized through its production path. Every one of the 41 product-wide contract fields is compared with a value authored by hand from the item's raw evidence under Core Platform TDD v1.24 §51 and the plan's approved targets, never from normalizer output.
  - Files: `tests/fixtures/coverage/field-coverage-expectations.json` (values, the basis for each non-obvious value, corrections, deviations, semantic classes).
  - Generated test: `tests/unit/source-field-coverage.test.ts`, one annotated `expect` per cell, generated by `pnpm coverage:field-tests` (`tests/support/field-coverage-writer.ts`).
  - Evidence builder: `tests/support/coverage-evidence.ts`; comparison helper: `tests/support/field-coverage.ts`.
- **New authentic evidence (December 19):** unedited Mode A pages for Lever (2), Ashby, Workable and Wellfound (2), in `tests/fixtures/pages/mode-a-2026-12-19/`; one pasted posting (the rendered text of the Lever page), in `tests/fixtures/real-evidence/pastes/`.
- **Authoring corrections:** 25 cells were corrected, each justified against the TDD or accepted documented behaviour, with the first-draft value kept in the fixture's `corrections` list. 22 were corrected after the first comparison and 3 before it.
- **Deviations:** 45 field cells (plus one class item) where the normalizer does not produce the authored value. They are recorded as DEF with the observed value, defect and owning work package. The test asserts the observed value and that it still differs from the authored value.
  - WP3: 17. WP4 (S6): 6. WP6: 11 field cells plus the TENEX class item.
  - Six new or holding-review findings (W2-F1 to W2-F6) have no work package in the approved plan; they are proposed for one (Alex decides).
- **Matrix (PRODUCT_WIDE):** 1,148 field cells:
  - RT 867, of which 397 assert a stated value and 470 an asserted Unknown;
  - EXP 154: free-text fields by design, and retrieved-path equity;
  - DEF 45;
  - UV 82, still pending: Himalayas and Working Nomads EXT_A.
  - Plus 46 cross-source semantic-class cells (plan §C and the 13 V1 classes): RT 13, DEF 26, UV 3, EXP 4.
  - Structural 0, interim 0. PRODUCT_WIDE enforcement stays `report` until the end of step 6 (approved §D rule 4).
- **Holding branch (`cf32ba4`):**
  - Retained, corrected: the evidence builder (its assembled paste items replaced by a real pasted posting and real Mode A pages).
  - Used as an independent cross-check: its defect list and review findings.
  - Discarded: its `field-expectations.json`, which was generated from normalizer output and so only froze unchanged output; its snapshot generator and test; its 204 unapproved PROPOSED_DEFER cells.
- **Verification:** differential 506 records, 0 changes against the accepted runtime; full gates in CURRENT_PROGRESS.

**WP2 Codex review (December 19, 2026):** NOT READY. Codex found five verification-resource blockers: evidence cited that was not the evidence tested, permissive matchers, a known defect labelled RT, displaced holding-branch defects, and corrections without a supported rationale. Alex directed a revised WP2: systemic repair first (Phase 0), then a fresh live authentic corpus (pilot, then full collection), keeping historical evidence as regression only.

**WP2 Phase 0 (December 19, 2026):** the five blockers are repaired at their mechanisms. Record in CURRENT_PROGRESS; report and pilot plan delivered to Alex. Field cells: RT 849, EXP 154, DEF 62, UV 83. Holding defects: 40 of 41 retained, 1 reassessed. Differential 0 changes.

**Owner decisions and investigations (December 19, 2026):**

- **Decisions:** closing date (an employer-stated deadline, never a board expiry); compensation scope (no extraction of small incentives or certification bonuses); abbreviated salary ranges.
- **N1 reproduced.** The parser reads every K/k and shared-suffix form (16 regression tests). The defect is the upstream business-metric exclusion matching "revenue-share" (WP6, confirmed, no phrase exception).
- **WWR "Apply before".** The targeted investigation shows board-set expiries; the cell stays DECISION_PENDING for Alex.
- Record in CURRENT_PROGRESS.

**Next action:** Codex verification of the Phase 0 candidate; Alex's decision on WWR and on the Phase 1 pilot. Full corpus collection is not authorized.
