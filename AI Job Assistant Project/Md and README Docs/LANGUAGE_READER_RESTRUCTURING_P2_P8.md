# Language Requirement Reader Restructuring: P2–P8 Implementation and Verification Record

**Date:** December 15, 2026.

**Authorization:** "P1 Closure and Consolidated P2–P8 Implementation Authorization" (Alex and ChatGPT, December 15, 2026).
- Option 2 (a deterministic layered restructuring with one shared representation) with the fail-closed principle.
- K1–K8 and L1–L5.
- The confirmed disputed-requirement interpretation (design §L): a rejection must be established without any disputed clause.

**Status:**
- **Implemented and verified by Claude.** Codex's focused independent P8 verification found six material defects; they are corrected (§9, December 15, 2026, "Targeted P8 Semantic Corrections and Acceptance Completion").
- **Policy revision (§10, December 15–16, 2026):** the approved professional language eligibility policy replaces the conditional-applicability rules. An established mandatory requirement the applicant cannot meet rejects, whatever circumstance it is attached to. The earlier conditional decisions are kept below and marked superseded. Awaiting product-owner code inspection, targeted Codex verification and Alex's approval. The earlier Codex confirmation task is not resumed.
- **Not accepted, not published.** Integration is untouched. WP0–WP6 are not advanced.

**Binding gate:** [`LANGUAGE_READER_VERIFICATION_DESIGN.md`](LANGUAGE_READER_VERIFICATION_DESIGN.md), revision 3 §I. Its expectations are unchanged. The P8 corrections add 55 gate checks and a documented oracle extension for repeated clauses and unestablished conditions (§9.3), identified for Codex's review.

---

## 1. Repository references

| Reference | Commit |
|---|---|
| Frozen evaluator | `d87635111a6340490af8bbd18cfacf3cfe3c4ab0` |
| Integration (unchanged) | `20f7b180b0668fb89951e5ae712fff1fb16e4714` |
| Accepted P1 (verification-design baseline, preserved) | `p1/language-reader-verification` at `39336c5bded481927c40f991509683d94a54a792` |
| Candidate A before P2 | `e21a7117c64eeffbb341a5811f6870417a210bc5` |
| Candidate B before P2 | `ed3d11ca8d217078ee4228df82d6eaa017b5c39e` |
| WP2 holding (unchanged) | `cf32ba4f94f900001fe86c56ba44cbf69e8f1552` |

**Candidate A** (`claude/language-eligibility-corrections-2026-12-09`) is fast-forwarded through the accepted P1 commits. It then carries:

| Commit | Phase |
|---|---|
| `e1f8e31` | P5–P6 (core: `/5` schema, comparison, eligibility, fingerprint, frozen legacy module) |
| `663692d` | P2–P4 (normalization: document structure, roles, one constituent interpreter, bounded foreign lexicons) |
| `90b2c0f` | P7 (consumers: confirmed facts, opportunity page, confirmation dialog) |
| `75ec66b` | P8 (oracle in the default suite, variations, production-service transitions, classified baseline) |
| records | this record, AGENTS.md and the coordination files |

**Candidate B** (`claude/gallant-pasteur-y1ou3i`) receives the same commits by `cherry-pick -x`, so every B commit names its A source: the three P1 commits, then the four implementation commits, then the records.
- No conflicts.
- After the sync, A and B differ only in WP0/WP1 content (the Adzuna adapter, registry, `known-sites`, `.env.example`, the WP1 tests and fixture hashes) and the coordination records.
- The language runtime and every language test are byte-identical on both.

---

## 2. Implementation summary (P2–P7)

### P2 — Typed document structure and mention roles (`packages/normalization/src/language-requirements.ts`, `language-lexicon.ts`)

- **Line typing:** `lineKind` types each line of a version as one of:
  - a heading, classified by a heading lexicon: qualifications, preferred, responsibilities, benefits, company, neutral "additional information";
  - a list item;
  - a paragraph.
  Item boundaries are kept. A list item under a heading takes that heading's default strength.
- **Heading defaults are contextual, not exclusions (K3, L1).** An explicit requirement in an introduction, duties or policy text is read. A mention under a qualifications heading becomes a requirement only when its role is professional use. Explicit wording overrides a heading default.
- **Mention roles (`roleOf`):** professional use, duty medium, speaker population, working language, versus incidental references. Incidental means nationality and market adjectives, products, customers, regions, company descriptions and benefits classes.
  - A head-word rule decides "German customers" (incidental) versus "German speakers" (population).
  - Experience frames ("experience with German enterprise customers") are not duties.
  - Coordinated nationality adjectives stay incidental.
- **Unaffected:** the posting-language detector (LV2) and its facts.

### P3 — English constituent interpreter and the shared representation (`language-interpreter.ts`)

- **One interpreter (`interpretSentence`)** reads every version into the shared expression tree:
  - **Mentions first**, then conditions. Exclusive condition spans are blanked; "may be assigned" is non-exclusive and ends at ";". Conditions apply per semicolon segment.
  - **Then roles**, parenthetical modifiers, member adverbs and clause splitting. Hard contrast or ";" splits a clause, and so does a predicate on both sides.
  - **Then strength classes:** not-required first, then "no X required", ellipsis ("is / is not"). Non-mandatory mixes give PREFERRED; hedged wording gives ambiguous.
- **Constituent-level attachment (`buildClause`):**
  - a level stated per member;
  - a level shared before the list (first segment only);
  - a distributive tail ("both / each at C1", "(both C1)");
  - a post-list scale applies to the last member only (December 9 amendment, L3);
  - a set-off tail modality is shared ("German and French, written and spoken");
  - substitution ("instead of").
- **Coordination grammar:**
  - "either / both / one of" openers;
  - strong OR and AND split first; comma precedence;
  - mixed unmarked and/or gives an UNCERTAIN node with both readings (N9b stays Review);
  - "speakers of X or Y" gives ANY_OF.
- **Proficiency alternatives (K4):** "native or fluent", "C1 or C2" and similar are kept as alternatives on one leaf.
- **Unknown CEFR tokens** (for example "C1+") are unmapped, so they fail closed.
- **Negation is clause-scoped:** "German is not required, but English is" keeps English.

### P4 — Bounded foreign interpretation into the same representation (`language-lexicon.ts`)

- **The seven approved locales** (fr, de, es, nl, pl, it, pt) are `Locale` objects. Each is built from the existing counterpart lexicons (`language-counterpart-cues.ts`, now exported) plus bounded extras: required and copula forms, plural inflections (N5), neutral and unnamed-language words, contrast and conditional markers, country names.
- **The same `interpretSentence` runs on them.** There is no separate foreign parser, no translation and no new dependency.
- **Fail-closed:** a foreign sentence with words outside the bounded lexicon that could carry meaning (`unknownWords`) becomes an UNCERTAIN leaf (UNRESOLVED) in its original group. An unnamed-language requirement becomes an UNKNOWN_LANGUAGE leaf. Nothing is dropped.
- **Corrected modality:** "in Wort und Schrift" is BOTH (N7); "Schriftliches / Mündliches" are written and spoken (N6).

### P5 — Comparison and eligibility (`packages/core/src/language.ts`)

- **`compareVersions`** compares clauses by identity: language, level set, modality and condition identity.
  - Exact matches cancel.
  - A level stated in one version only → UNRESOLVED.
  - An unestablished condition scope on either side → UNRESOLVED.
  - A counterpart section-default leaf for a language the English version does not state → UNRESOLVED.
  - Remaining clauses → DIFFERS, recording the disputed English clause keys.
  - Different logical relations between paired clauses (nearest common group) → disputed.
- **States follow the exact LE-01 contract:** EQUIVALENT, DIFFERS, UNRESOLVED, IMMATERIAL.
  - IMMATERIAL only for established differences without effect.
  - Unresolved content is never EQUIVALENT or IMMATERIAL (N11).
- **Eligibility (`requirementEligibility`):**
  - Masking is per clause (`maskClauses`). A rejection must hold with every disputed clause masked, so an undisputed unmet requirement still rejects beside a dispute.
  - A disputed clause alone never rejects (N12). It gives `language-requirement-versions-differ` Review.
  - K4 alternatives are evaluated in `evaluateRequirementExpression`.
  - An UNCERTAIN node with a non-REQUIRED strength has no effect.
  - The proficiency comparison policy and thresholds are unchanged.
  - **Pathways:**
    - English accepted: the interpreted expression;
    - only a non-English complete version accepted: its mentions (rev 2.1 §6.2);
    - uninterpreted portions: §6.2(a).
- **Unchanged:** `languageEligibility`'s outer structure and the posting-language (§6.1) rules.

### P6 — `/5` representation, semantic fingerprint and historical compatibility

**`language-requirements/5`** (additive; no migration). The leaf gains:
- `proficiencyAlternatives`;
- `basis: SECTION_DEFAULT` (counterparts only);
- `condition.scope {target, kind, negated, established}`:
  - an established target from a bounded lexicon (regions, countries, speaker populations), kind ASSIGNMENT;
  - an unestablished scope is the normalized clause in original word order, kind OTHER (C3);
- UNCERTAIN reasons `UNNAMED_LANGUAGE` / `UNRESOLVED` with an optional strength;
- each complete counterpart carries its own `expression`;
- the reader enum adds `/5`. `/2`–`/4` stay valid and readable without invented content.

**Fingerprint (`languageFingerprintComponent`), for `/5` facts:**
- `{rules, facts, confirmed, profile}`. The rules version is **unchanged** (`language-eligibility-2026-12-09.2`); there is no global bump.
- `facts.jdLanguage` is the detector projection minus languages the detector marked INCIDENTAL (decision-irrelevant).
- `facts.languageRequirements` is `{reader, pathway, expression, portions}`:
  - the expression is canonical: unordered members, content-addressed groups, level sets, modality, strength, condition identity, unresolved dimensions in place;
  - pathway INTERPRETED: each counterpart's expression;
  - pathway ACCEPTED_NON_ENGLISH: per portion, the language, coverage and mention set (C4);
  - otherwise only portions with mentions.
- **Not inputs:** notes, interpreted mentions, summary, evidence, `stated`, `basis`.
- Confirmed values use a canonical semantic form, so confirmed alternatives in another order hash identically.

**Stored `/2`–`/4` facts:**
- The component is the frozen `e21a711` projection, byte for byte.
- It additionally carries `reassessment` (the canonical new assessment) only when the restructured assessment differs from the frozen `e21a711` assessment: status, reason codes or comparison states.
- The frozen module `packages/core/src/language-legacy-e21a711.ts` is a verbatim copy of the e21a711 functions under private names. It is not exported from the package index; it is deterministic, pure and read-only. `/5` processing never calls it.
- No writes during staleness reads, no backfill, no renormalization, no migration.

### P7 — Consumers and confirmed facts

- **Confirmed facts (`packages/core/src/confirmed-facts.ts`):** the expression schema accepts the additive fields. A confirmed value uses reader `/5` only when it uses `/5` fields, so existing confirmations stay valid.
- **Opportunity page (`apps/web/src/components/language-facts.ts`):** renders level alternatives, condition scope labels (region map, `Intl.DisplayNames`) and the new uncertain texts.
- **Confirmation dialog (`confirmed-facts/language-fact-inputs.tsx`):** flattens ALL_OF rows. Alternatives or conditions are not flattened into editable rows; they stay as stated.
- **Frozen evaluator boundary:** unchanged. The language fields stay withheld, and the populated-profile boundary test passes.

---

## 3. Root-cause corrections (mechanisms, not examples)

| Root cause (investigation §R) | Mechanism now | Defects closed |
|---|---|---|
| R1 untyped text, no section context | `lineKind` and heading lexicon; contextual defaults, explicit override | N1, N9a (headings) |
| R2 cue attachment by proximity | constituent attachment in `buildClause` (own, pre-list, distributive, post-list last member, set-off modality) | N3, N6, N9a (levels, distributive) |
| R3 coordination flattened | coordination grammar into nested ALL_OF / ANY_OF; UNCERTAIN with readings when unmarked | Dec 14 nesting, N9b (Review kept) |
| R4 alternatives and conditions lost | `proficiencyAlternatives`; condition scope with kind, negation and word order | RS05, N8, C3 class |
| R5 unresolved content dropped | UNKNOWN_LANGUAGE and UNRESOLVED leaves in place; fail-closed foreign reading | Dec 14 finding 5 |
| R6 separate foreign path | one interpreter, seven bounded locales | N5, N6, N7, foreign between-clause relations |
| R7 comparison by language | clause identity, relation disputes, exact states, per-clause masking | N10, N11, N12 |
| R8 fingerprint of display fields | semantic projection per pathway; frozen legacy plus scoped reassessment | C4, positional groups, condition changes |
| R9 verification by example | P1 oracle (720 checks), now in the default unit suite, plus 31 natural variations | — |

**Role errors closed:** N2 ("You will need X"), N4 (experience with German customers is not a requirement), N9a ("X is not a requirement", "We require X and Y", "X as your native language", "X at a conversational / business level", "Should you be assigned …, X will be required", "X, written and spoken").

---

## 4. Interpretations recorded (within approved requirements; no new policy)

1. ~~**Conditions:** two unestablished condition scopes compare as UNRESOLVED, never as equal, even with identical wording in both versions. The condition's meaning is not established (C3: never invent certainty).~~ **Superseded by the December 15 policy (§10):** a condition is not part of a requirement's identity; it never creates a bilingual discrepancy.
2. **Detector-INCIDENTAL languages** are excluded from the `/5` posting-language fingerprint projection. No eligibility pathway reads them. This keeps equivalent postings CURRENT.
3. **Counterpart notes** are no longer fingerprint inputs. Their decision effect is carried by the counterpart expressions.
4. **Foreign comma-grammar nesting:** an established foreign grouping ("A, B ou C") is read with the same grammar as English. A mixed foreign grouping stays UNCERTAIN.
5. ~~**Counterpart section-default leaf** for a language the English version does not state → UNRESOLVED, not DIFFERS.~~ **Superseded by P8 correction 4 (§9):** a requirement a qualification heading establishes counts like any other, so the versions DIFFER.
6. ~~**"when …" conditions** require an assignment word.~~ ~~**Superseded by P8 correction 3 (§9):** "when/whenever" restricts when a requirement applies, except for emphasis, start-of-employment, relative "where" and time expressions.~~ **Superseded by the December 15 policy (§10):** circumstance wording no longer changes eligibility; the requirement is evaluated as stated.
7. **Experience frames** ("experience with X customers") are not duties.
8. **Unknown CEFR values** ("C1+", "B2-") are unmapped, so the level is unresolved.
9. **Two inherited unit expectations were superseded** because the accepted oracle requires otherwise. These are not weakened assertions:
   - `language-requirements-association.test.ts`: two IMMATERIAL expectations → UNRESOLVED (N11, exact LE-01 states).
   - `language-bilingual.test.ts`: "Anglais/allemand" with no English requirement → REVIEW, UNRESOLVED (unresolved counterpart content is never IMMATERIAL). The nested-logic test now asserts that an established foreign grouping is EQUIVALENT and a mixed one is UNRESOLVED / Review.

Every other inherited language test kept its assertions. Only the reader version `/4` → `/5` changed where a test pinned it.

---

## 5. Verification results

All commands were run in isolated worktrees against the isolated database `ai_career_assistant_test`. There were no paid calls and no live retrieval.

### 5.1 Semantic oracle (binding gate §I.1)

**`pnpm test:language-oracle` on A: 751/751.** That is the 720 P1 checks plus 31 new variations. The accepted baseline was 274/720 at `e21a711`.

| Family | Checks | Pass |
|---|---|---|
| GRP coordination and nesting | 182 | 182 |
| STR strength | 72 | 72 |
| LVL levels | 72 | 72 |
| CND conditions (assignment, negated, relation direction, identity) | 54 | 54 |
| MOD modality | 52 | 52 |
| SHL shared and per-member levels | 46 | 46 |
| MIX mixed strengths | 30 | 30 |
| ALT level alternatives | 29 | 29 |
| CTX contextual recognition | 23 | 23 |
| INC incidental references | 22 | 22 |
| POL polarity / negation | 22 | 22 |
| AMB unsettled and/or (Review) | 8 | 8 |
| UNR unnamed and unresolved | 4 | 4 |
| Contrasts and metamorphic properties (generated, untagged) | 25 | 25 |
| BIL bilingual comparison | 39 | 39 |
| FPI fingerprint inputs (all pathways) | 15 | 15 |
| PATH capture paths | 18 | 18 |
| REAL real evidence (Qevlar, full context) | 4 | 4 |
| LEGACY historical contract (534 fact sets, 2,136 profile assessments) | 3 | 3 |
| VAR natural variations (new; derived independently from the specification) | 24 | 24 |
| FOREIGN reader-level preservation of the seven bounded locales (new) | 7 | 7 |

- **Oracle self-tests** (`tests/unit/language-oracle.test.ts`): 53/53, unchanged.
- **B:** identical. 751/751, and the per-test results are identical to A (compared test by test).
- **N1–N8, N9a, N10–N12** pass in their classes. N9b stays Review (AMB). N9c stays the corrected test expectation.
- **Real evidence:** Qevlar passes in full original context. RS01–RS12 and RN01–RN08 (`language-requirements-real.test.ts`) pass.

### 5.2 Historical compatibility (§J.3)

**Legacy contract** over 534 pinned `/4` fact sets × 4 profiles = 2,136 assessments, both directions:
- **104 assessments change.** They are on 32 of the 131 fact sets with complete counterparts. They carry a reassessment, so they become INPUT_CHANGED.
- **The other 2,032 keep their exact fingerprints**, so they stay CURRENT.
- **Fact sets without a complete counterpart:** zero changes.

**What the 104 changes are:**

| Change | Count | Why |
|---|---|---|
| Comparison state only, outcome unchanged (REJECT→REJECT 47, COMPATIBLE→COMPATIBLE 31, REVIEW→REVIEW 4) | 82 | Exact LE-01 states (N11) and clause identity (N10) |
| REJECT → REVIEW | 11 | The rejection relied on a disputed clause (N12, the confirmed interpretation) |
| COMPATIBLE → REVIEW | 11 | A counterpart discrepancy or unresolved counterpart content that `e21a711` compared as equivalent (N10, Dec 14 bilingual findings) is now material |

These are the intended corrections. Stored jobs reach them only by the scoped INPUT_CHANGED re-triage; nothing is rewritten.

**Named controls:**
- `BIL.equivalent.required.fr` and `BIL.equivalent.fluent.de` stay CURRENT;
- `BIL.unresolved.vague-level.fr` (native German) and `BIL.unresolved.alternative-in-group.fr` (native English) become INPUT_CHANGED with an unchanged outcome (IMMATERIAL → UNRESOLVED).

### 5.3 Production-service transitions (§I.2; `tests/integration/language-reader-transitions.test.ts`, 17 tests)

These use `createPreEvaluatorTriageService` on the test database:
- **CURRENT** for equivalent wording, reordered equivalent clauses, reordered counterpart clauses, text naming no language, product languages and benefits classes.
- **INPUT_CHANGED with an unchanged outcome** for: condition scope DACH → Swiss; preferred → optional; counterpart DIFFERS → UNRESOLVED; an uninterpreted mention of one language → another; written C1 → spoken C1.
- **Stored `/4` facts:** the two named CURRENT controls, the two named INPUT_CHANGED controls, and facts without a counterpart staying CURRENT. A legitimate re-triage restores CURRENT.
- **Nothing is written** during the staleness read, and nothing is evaluated.
- **Inherited `language-fingerprint.test.ts`** (9) and `language-triage.test.ts` (5) also pass:
  - confirmed-fact precedence;
  - confirmed requirements in another order;
  - profile changes;
  - legitimate re-observation;
  - unassessed byte-identical fingerprints;
  - non-language components unchanged;
  - a REJECT never admitted.

### 5.4 Consumers, capture paths, UI, browser, Mode B

- **Consumer unit tests** (`tests/unit/language-consumers.test.ts`): 7.
- **Capture paths:** PATH 18/18 (all eight paths) and `language-persistence.test.ts` 4/4.
- **Browser** (`pnpm test:e2e --project=language-eligibility --no-deps --retries=0 --workers=1 --reporter=line --timeout=90000`): 2/2 on A and 2/2 on B, with zero retries.
  - This environment's web server needs more than Playwright's 60-second readiness window to compile. The dev server was therefore started beforehand with the same command and environment, and `/api/health` and `/profile` were warmed. No assertion was changed.
- **Mode B** (`language-mode-b-batch.test.ts`): 25 unique reads, 12 Evaluate, 3 Needs Review, 10 Reject, zero semantic attempts. These are unchanged from the accepted batch.

### 5.5 Detector, frozen evaluator and non-language preservation

- **LV2 detector:** `language-detection-lv2.test.ts` (77) passes. The detector code is unchanged (`git diff e21a711` shows no change to `language-detection*`).
- **Frozen evaluator subjects:**
  - A: 38/38 byte-identical to `subjects-d876351.json.gz` (two of the 38 are Adzuna listings);
  - B: 36/36, with exactly the two approved Adzuna exclusions.
- **Populated-profile boundary** (`evaluator-language-boundary.test.ts`): the subject, every stage input, the stage selection and the versions are unchanged.
- **No evaluator file changed.** The runtime diff from `e21a711` touches only language files in `packages/core` and `packages/normalization`, the two language UI components and the package exports.

### 5.6 Differential and normalization baselines

**`pnpm normalization:differential`** over the pinned 506-record corpus (real and synthetic fixtures):

| Before → after | Compared | Missing / added | Changes | Unintended |
|---|---|---|---|---|
| `d876351` → P8 | 506 | 0 / 0 | 1,673 INTENDED | 0 |
| `e21a711` → P8 | 506 | 0 / 0 | 514 INTENDED | 0 |

**The 514 changes against `e21a711`:**
- 506 are the reader version `/4` → `/5`;
- the other 8 are paths of one record.

**Semantic diff** (canonical expressions, triage and every other opportunity field): exactly one record changed. The real Working Nomads posting (RS05), which requires one of fa, km, mt, my or sl at "native or fluent", now keeps both levels as K4 alternatives instead of "fluent" alone.
- **Triage changes:** none on any record.
- **Other-field changes:** none.
- **Review-rate measurement on this corpus:** unchanged (0 records moved into or out of Review).

**Normalization baseline** (`tests/fixtures/normalization-baseline/non-linkedin.json.gz`), re-recorded:
- 403 of 403 entries changed in representation (reader `/5` and its additive fields);
- 1 changed semantically: `working-nomads#3`, the same RS05 K4 change.
- It passes on A and B.

### 5.7 Full suites and static checks

| Check | A | B |
|---|---|---|
| Unit (`pnpm test`, oracle included) | 4,069 passed, 8 skipped, 1 failed* | 4,068 passed, 8 skipped, 1 failed* |
| Integration (`pnpm test:integration --maxWorkers=1 --hookTimeout=65000 --testTimeout=120000`) | 658/658† | 657/657 |
| Typecheck, lint | pass | pass |
| Prisma validate | valid | valid |
| Build (`pnpm build`) | pass | pass |
| Word / Archive objects vs `20f7b18` | 90 objects, identical | 90 objects, identical |

\* The one unit failure is the known linked-worktree limitation of `mode-b-diagnostics.test.ts` ("names the checked-out commit without running git"). `gitHead` cannot read a linked worktree's `.git` file. It is not a product defect and is unrelated to language.

† On A's first full run, the 13 tests of `browser-driver.test.ts` and `linkedin-scriptless-real-pages.test.ts` failed at Chromium launch: the container lacked the browser revision the project's Playwright pins. After linking the pinned revision path to the preinstalled Chromium (an environment change only), the two files passed 13/13. B's full run then passed without failures.

The one-test difference between A and B comes from WP1's Adzuna test changes on B. No language test differs.

---

## 6. Approved limitations (unchanged)

- No complete real bilingual posting is retained (rev 2.1 §8.4 deferral). Bilingual coverage is synthetic and derived.
- The excluded education posting is not used.
- Bounded foreign interpretation only: no comprehensive multilingual parsing and no translation. Unrecognized foreign content stays UNCERTAIN.
- The `gitHead` linked-worktree limitation (above).

## 7. Restrictions observed

None of the following happened:
- paid calls, live retrieval, or acceptance-database or profile access;
- migrations, a global rules bump, backfill, renormalization or re-evaluation;
- changes to the evaluator, the detector, or the oracle's expectations;
- WP0–WP6 work, Word updates, an integration merge or force pushes.

The 82 pre-existing changes in the original cloud checkout are untouched.

## 8. Codex focused independent P8 acceptance: suggested focus

1. **Held-out evidence and targeted variations** against the `/5` reader on A: contextual recognition, coordination, conditions, foreign clauses.
2. **The confirmed masking interpretation (N12)** and the exact comparison states (N11) on independent bilingual cases.
3. **The historical contract:** pick stored `/4` facts with complete counterparts and confirm CURRENT ↔ unchanged assessment and INPUT_CHANGED ↔ changed assessment.
4. **The four recorded interpretations** in §4 that are not literally fixed by the design (1, 2, 5, 6).
5. **Spot-check B:** the language code is byte-identical to A.

Reproduce with the commands in §5 on each branch tip. The evidence is in the test files named above and in the committed fixtures: the oracle under `tests/support/language-oracle/` and `tests/fixtures/language-oracle/legacy-pin-e21a711.json.gz`.

---

## 9. P8 corrections (December 15, 2026, after Codex's focused independent P8 verification)

**Authorization:** "Targeted P8 Semantic Corrections and Acceptance Completion": six reproducible material defects within the approved contract, corrected as mechanism classes. The architecture, P1 design, K1–K8, L1–L5, the proficiency policy, the dispute-masking policy, the detector and the frozen evaluator are unchanged.

**Commits on candidate A:** `011b682` (runtime), `b46f1c8` (tests), then records. On B: the same three by `cherry-pick -x`.

### 9.1 Findings, root causes and corrections

| # | Finding (Codex) | Reproduced before | Root cause | Correction (mechanism) | After |
|---|---|---|---|---|---|
| 1 | Repeated clauses: `(German B2 or French) and (German B2 or Spanish)`, counterpart raises German only in the French group; French-only user | Reject in one ordering, Review in the other, identical fingerprints | Clauses were identified by their key alone: exact matching cancelled an arbitrary occurrence; relations were keyed by clause pair (the last occurrence won); masking took the first occurrence in tree order | Every mandatory occurrence carries a content-addressed logical context (at each enclosing group: its kind and other members). Occurrences correspond in tiers (whole context, nearest group, clause), pairing only when unambiguous; otherwise every candidate occurrence stays disputed. Relationships are compared between corresponding occurrences. Masking is per occurrence (`compareVersions`, `maskClauses`, `packages/core/src/language.ts`) | Reject in every ordering, one fingerprint |
| 2 (**superseded, §10**) | Identical unestablished condition in both versions | EQUIVALENT | Exact matching cancelled identical clauses before the unresolved-scope rule ran | A corresponding clause whose condition scope is not established adds the unresolved note, whatever the wording | UNRESOLVED; established identical stays EQUIVALENT; Review only when material. **Under the December 15 policy, EQUIVALENT again: conditions are not compared** |
| 3 (**superseded, §10**) | "When leading onboarding sessions, German proficiency is required" (and trailing form) | Unconditional, Reject | "When" was a condition only with an assignment word | "When/whenever" (and leading "where") restricts applicability; not a condition after an emphasis ("especially when"), for the start of employment ("when you join"), as a relative "where" or in a time expression ("at a time when"). Italian "quando" added to the bounded lexicon (`language-interpreter.ts`, `language-lexicon.ts`) | Conditional, unresolved applicability, Review; "if" form unchanged. **Under the December 15 policy, German required → Reject for an applicant without German** |
| 4 | French "Profil recherché" bullet "Allemand niveau B2", English silent; user meets both | UNRESOLVED, Compatible | A comparison exception discounted strength taken from a heading | Exception removed: a requirement a qualification heading establishes is a requirement (K3, L1). The section-default marker is no longer a fingerprint input (no decision reads it) | DIFFERS, Review; preferred headings and incidental mentions under the heading unchanged |
| 5 | Company-level French statement under an About-the-company heading | UNRESOLVED, Review, changed fingerprint | Bounded foreign locales had no company, benefits or legal headings and no company working-language rule | Foreign company, benefits and legal headings (contextual defaults only, never exclusions); a shared company working-language rule for the seven locales (working-language wording, company subject, no role subject, no explicit requirement cue). An explicit requirement cue keeps the sentence a requirement in every language | EQUIVALENT, Compatible, unchanged requirement facts |
| 6 | Complete English/French posting, French-only profile, English mandatory clause | Reject on the English version (also in the frozen `e21a711` control) | Eligibility evaluated the English expression before the pathway choice | One pathway function (`pathwayOf`) for eligibility and the fingerprint. On the accepted-non-English pathway the English expression is not read; English text that is not itself a complete version is read through its mentions, like any portion outside the accepted version (§6.2(a)) | Compatible; Review on a French mention; the English expression is not a fingerprint input there |

The frozen `e21a711` module was not changed (correction 6 is inherited; frozen history keeps its own evaluation).

### 9.2 Mechanism completeness and execution order

- **Exact matching before uncertainty** (corrections 1, 2): correspondence now runs before every state decision, and the unresolved-scope rule applies to corresponding clauses, matched exactly or not.
- **Shared keys erasing context** (correction 1): occurrence contexts are content-addressed, so equivalent reorderings cannot change an assessment while keeping a fingerprint. The new staleness-contract property asserts this across every assessment in the gate file.
- **Lexical gates excluding established meaning** (corrections 3, 5): the "when" gate is now an exclusion list for non-conditions; foreign section types cover company, benefits and legal; explicit cues override company context.
- **Comparison exceptions contradicting reader output** (correction 4): the section-default exception is removed.
- **Projection following a different pathway from eligibility** (correction 6): one `pathwayOf` serves both.

### 9.3 Oracle extension (identified for Codex's targeted review)

`tests/support/language-oracle/evaluate.ts`. Independent of production; derived from the approved masking rule ("mask only the disputed occurrence, in its original group") and the recorded interpretation Codex confirmed (two unestablished scopes compare as unresolved):
- **Repeated clauses:** an occurrence is identified by its nearest group (operator and other mandatory members). The counterpart restates it when it states the same clause in a group with the same operator and members. Unrestated occurrences are the disputed ones; if that does not single out the disputed number, every occurrence is disputed (`key#*`). Relationships are compared only between clauses stated once; a remaining structural difference among repeated clauses disputes every occurrence.
- ~~**Conditions:** an exact match whose scope is unestablished is unresolved; two clauses differing only in a scope either version does not establish are unresolved, not a difference.~~ **Superseded by the December 15 policy (§10):** the oracle no longer reads conditions.
- **Self-tests:** 3 new (56 in all).
- **Effect on existing checks:** none. All 751 accepted checks pass unchanged.

### 9.4 Results (candidate A, `b46f1c8` runtime and tests)

| Check | Result |
|---|---|
| Oracle gate (`pnpm test:language-oracle`) | 806/806 (751 accepted + 55 P8 cases) |
| Oracle self-tests | 56/56 |
| Inherited language unit tests | all pass; one representation expectation updated ("German is preferred when supporting DACH customers" now carries its condition; outcome Compatible unchanged) |
| Production-service transitions | 20/20 (17 + repeated-clause reordering CURRENT with one fingerprint and Reject; French-only pathway CURRENT on an English change and INPUT_CHANGED → Review on a French mention; company language CURRENT) |
| Legacy contract (both directions) | 3/3 |
| Unit suite | 4,127 passed, 8 skipped, 1 failed (known `gitHead` linked-worktree limitation) |
| Integration suite | 661/661 (evaluator subjects 38/38, populated-profile boundary, Mode B 25 reads / 12 / 3 / 10 / 0 semantic attempts, capture paths) |
| Differential | vs `d876351`: 1,673 INTENDED, 0 unintended; vs `e21a711`: 514 INTENDED, 0 unintended; vs the previous P8 tip `a2bf1cc`: 0 changes |
| Normalization baseline | unchanged, passes |
| Browser (`language-eligibility`, warmed) | 2/2 |
| Typecheck, lint, build | pass |

### 9.5 Historical compatibility (pin replay; the frozen baseline is not re-recorded)

534 fact sets × 4 profiles = 2,136 assessments.
- **Before the corrections:** 104 changed (32 counterpart fact sets).
- **After:** 144 changed (41 counterpart fact sets); 1,992 keep their exact fingerprints; still no change without a complete counterpart. The legacy contract passes in both directions.
- **The 40 additional changes:**
  - 36 state-only, outcome unchanged: stored `/4` conditional associations carry no scope, so both versions hold the same unestablished condition; exact matching used to cancel them (EQUIVALENT), and correction 2 makes them UNRESOLVED (`BIL.equivalent.condition.*`, `BIL.differs.condition-scope.*`, `BIL.clauses.undisputed-beside-disputed-condition.*`; fr, de, es × 4 profiles);
  - 4 UNRESOLVED → DIFFERS at an unchanged Review (`BIL.differs.extra-required-language.es|pt`, two profiles): stored section-strength associations, correction 4.
- **Four earlier changes moved further** (same fact sets, correction 4): two keep Reject with an added versions-differ reason; two (`polyglot`) move from Compatible to Review because the versions genuinely differ.
- **Outcome changes in all:** REJECT → REVIEW 11, COMPATIBLE → REVIEW 13; the other 120 are comparison-state or reason-only.
- Correction 6 changes no pinned assessment (every pinned profile accepts English).

### 9.6 Recorded interpretations (within approved requirements)

1. On the accepted-non-English pathway, English text that is not a complete version is read only through the languages and levels it names (§6.2(a)); a complete English version the profile does not accept is not read at all (Codex's expected behaviour).
2. ~~Non-conditions for "when": emphasis adverbs, the start of employment, relative "where", time expressions. Everything else restricts applicability.~~ **Superseded by the December 15 policy (§10).**
3. A company working-language sentence with an explicit requirement cue is read as a requirement (English and foreign alike).

### 9.7 Evidence

- Gate: `tests/language-oracle/p8-corrections.test.ts`; oracle extension and self-tests in `tests/support/language-oracle/evaluate.ts` and `tests/unit/language-oracle.test.ts`; production service in `tests/integration/language-reader-transitions.test.ts`.
- Commands: as in §5, plus `pnpm exec vitest run tests/language-oracle/p8-corrections.test.ts`.
- Held-out evidence: not accessed. Its verification remains for Codex, with local-only processing authorized separately.

---

## 10. Professional language eligibility policy revision (December 15, 2026; implemented December 16)

**Authorization:** "Targeted Language Eligibility Policy Revision and Implementation Simplification" (Alex and ChatGPT). It is a targeted revision: the architecture, P1 design, K1–K8, L1–L5, the proficiency policy, the dispute-masking policy, the detector and the frozen evaluator are unchanged.

**Approved policy:**
- The filter compares the applicant's language abilities with the employer's professional language requirements. It is a deterministic hard-requirement filter before the semantic evaluator.
- An established mandatory requirement the applicant cannot meet → **Reject**, whatever activity, assignment, territory, department, circumstance or frequency it is attached to. No proof that the applicant would meet the circumstance is required, and no Needs Review for unresolved future applicability.
- Example: "German is required when assigned to the DACH market." → Reject for an applicant without German.
- Kept unchanged: mandatory versus preferred, optional, negation, incidental references, proficiency, CEFR, written and spoken, and AND/OR.
- A condition difference alone never creates a bilingual discrepancy, and conditions are not fingerprint inputs.

**Commits on candidate A:** `498093e` (runtime), `c10aeb8` (gate, oracle, superseded expectations), then records. On B: the same three by `cherry-pick -x`.

### 10.1 Mechanism changes

| Mechanism | File and symbol | Before | After |
|---|---|---|---|
| Condition recognition | `packages/normalization/src/language-interpreter.ts`: `conditionsIn`; removed `assignmentWord`, `notACondition`, `normalizedClause`, `targetsIn` and the "for the X market," scope phrase | A conditional clause carried a scope: a canonical target (region, country, speaker population) when a bounded target lexicon recognised one, else its normalized wording. "When" was a condition only outside an exclusion list | The clause is set apart only so a language naming the circumstance ("When supporting French-speaking clients, German is required") is not read as the requirement. It carries its text and nothing else. A conditional clause holding every language the sentence names holds the requirement itself ("a role where fluent German is essential") |
| Target vocabulary | `packages/normalization/src/language-lexicon.ts`: removed `regionTargets`, `englishCountries`, `negatedConditional` | Ten regions, sixteen English country names, "unless" and its Spanish and Portuguese counterparts | Removed. Foreign country lists stay: they keep country names from being read as languages |
| Evaluation | `packages/core/src/language.ts`: `evaluateRequirementExpression` | A REQUIRED leaf with an UNDETERMINED condition was UNCERTAIN unless met (`conditionOnly`) | A REQUIRED leaf is compared as stated. Only a user-confirmed `sourceApplicability: "NEVER"` makes it not applicable |
| Reasons | `requirementEligibility` | `language-requirement-condition-unresolved` for condition-only uncertainty | Only `language-requirement-ambiguous` for genuine uncertainty. The reason code stays in the type for the frozen legacy module and stored triage |
| Bilingual comparison | `clauseKey`, `clauseKeyWithoutLevel`, `describeClause`, `compareVersions`; removed `conditionKnown`, `clauseKeyWithoutScope`, the P8-correction-2 note and the condition-scope pair rule | A clause was language, level set, modality and condition identity; scopes one version did not establish were UNRESOLVED | A clause is language, level set and modality. Strength, proficiency, negation, modality and AND/OR differences still DIFFER |
| Fingerprint | `canonicalNode`; removed `conditionIdentity` | Leaf carried `c: conditionIdentity(...)` | Leaf carries `c: "NEVER"` only for a user-confirmed NEVER |
| Display | `apps/web/src/components/language-facts.ts`: `conditionText`; removed `regionNames`, `countryNames`, `scopeLabel` | "only if assigned to DACH" | The posting's own words: "German (required, If you are assigned to DACH accounts)" |
| Vocabulary gaps | `english.minimum`; the "no X required" pattern; `headOk` | "equivalent to B2" and "There is no German requirement" were not read | Minimum expressions add "equivalent to", "no/not lower than"; "no X requirement(s)" is a negation |

Net runtime change: +81 / −214 lines across four files.

### 10.2 Unchanged mechanisms
Mention roles; the incidental-reference rules (markets, customers, company working language); strength cues and qualification headings; proficiency, CEFR and the cross-scale table; modality; AND/OR grammar and nesting; repeated-clause occurrences and per-occurrence masking (P8 correction 1); the heading-established requirement (correction 4); the foreign company context (correction 5); `pathwayOf` (correction 6); the detector; confirmed-fact precedence; the frozen `e21a711` module.

### 10.3 Vocabulary assessment (§6 of the assignment)
Every approved category was probed through `readLanguageRequirements` (`tests/language-oracle/policy-2026-12-15.test.ts`, 38 cases and 7 headings). Two gaps were found and corrected (§10.1). One limitation remains: "C1+" is recognised as a level but has no position on the CEFR axis (only A2+, B1+ and B2+ are defined), so a "C1+" requirement is unresolved and goes to Needs Review (fail-closed). Mapping it would define a new threshold, which the assignment reserves to the product owner (§10.6). No assignment, region, territory or workplace vocabulary was added.

### 10.4 Test classification

| Class | Tests |
|---|---|
| New assertion | `policy-2026-12-15.test.ts` (53): circumstance invariance (8 requirement forms × 6 circumstances × 7 profiles; status equals the oracle; one fingerprint per profile), vocabulary categories, headings. `language-reader-transitions.test.ts`: "a circumstance added to a requirement" stays CURRENT; "a conditional mandatory requirement the applicant cannot meet is rejected before evaluation" (3 sentences; no evaluation attempt) |
| Superseded (policy change; each annotated) | P8 gate §2 (now 6 condition pairs EQUIVALENT plus 2 eligibility checks) and §3 (12 conditional sentences: German REQUIRED, Reject without German, Compatible with it; 6 foreign sentences); the CND condition-scope-identity group; condition scope DACH → Swiss moves from INPUT_CHANGED to CURRENT; Mode B batch 12/3/10 → 12/2/11; and inherited unit expectations in `language-requirements`, `-bilingual`, `-consumers`, `-eligibility` (§6.4 rows "German for one of several optional market assignments" and "Occasionally assigned German-speaking customers" → Reject), `-fingerprint`, `-path-parity`, `-triage`, and the oracle self-tests |
| Unchanged | Every other assertion, including preferred-when-conditional (Compatible), incidental mentions, AND/OR, negation, proficiency and the real-evidence cases |

The oracle stays independent of production. It changed only where the policy changed: evaluation, clause identity and the repeated-clause extension no longer read conditions.

### 10.5 Results (candidate A, `c10aeb8`)

| Check | Result |
|---|---|
| Oracle gate (`pnpm test:language-oracle`) | 860/860 (generated 640, P8 corrections 57, policy 53, bilingual 39, variations 31, paths 18, fingerprint inputs 15, real evidence 4, legacy 3) |
| Oracle self-tests | 55/55 |
| Production-service transitions | 22/22 |
| Unit suite | 4,180 passed, 8 skipped, 1 failed (the known `gitHead` linked-worktree limitation) |
| Integration suite | 663/663 (evaluator subjects byte-identical, evaluator language boundary, Mode B 25 reads / 12 evaluate / 2 review / 11 reject / 0 semantic attempts) |
| Differential | vs `d876351`: 1,673 INTENDED, 0 unintended; vs `e21a711`: 514 INTENDED, 0 unintended; vs the P8-corrections tip: 0 changes (no corpus record holds a conditional language requirement) |
| Normalization baseline, coverage matrix | pass (`SOURCE_COVERAGE.md` regenerated without change; four cell expectations restated) |
| Browser | 61/61 E2E tests outside the extension-loading projects pass, including `language-eligibility` 2/2, the dashboard, triage, opportunity management and acceptance. The three projects that load the unpacked extension (`extension`, `page-capture`, `continuous-capture`) cannot start it in this container's Chromium (the service worker never starts; `chrome-extension://` pages abort), so 3 fail at that first step and their 17 serial follow-ons do not run. The extension, its specs and the Playwright configuration are unchanged by this revision (`git diff 2e877e8 c10aeb8 -- apps/extension tests/e2e playwright.config.ts` is empty). Environmental limitation, not a regression |
| Typecheck, lint, build | pass |

### 10.6 Historical compatibility
No migration, backfill, renormalization, reevaluation or rules-version change. Stored `/5` facts are read by the same code; a stored `scope` is accepted and ignored. Pin replay (534 fact sets × 4 profiles): 141 of 2,136 assessments differ from the frozen baseline (was 144), in 44 counterpart fact sets; none without a complete counterpart; the two-way legacy contract passes. Against the P8-corrections state, every difference is in the twelve condition fact-set families (`BIL.equivalent.condition`, `BIL.differs.condition-scope`, `BIL.differs.condition-presence`, `BIL.clauses.undisputed-beside-disputed-condition`, each fr, de and es): the comparison is EQUIVALENT, users without German move Review → Reject, and users with German move Review → Compatible for condition presence. These are policy changes, classified separately from defects.

**Product-owner decisions (resolved December 16, 2026; §11):**
1. "C1+" means C1 or higher.
2. The confirmed NEVER exemption is removed.
3. "A role where fluent German is essential" establishes a mandatory German requirement (confirmed).

### 10.7 Evidence
- Gate: `tests/language-oracle/policy-2026-12-15.test.ts`; P8 gate §§2–3; production service in `tests/integration/language-reader-transitions.test.ts`.
- Commands: as in §5, plus `pnpm exec vitest run --config vitest.language-oracle.config.ts tests/language-oracle/policy-2026-12-15.test.ts`.
- Held-out evidence and the excluded posting: not accessed.

---

## 11. Product-owner decisions of December 16, 2026

**Authorization:** Alex's review of the §10 completion report. Targeted corrections only; the §10 policy, the P8 corrections it does not supersede, the detector and the frozen evaluator are unchanged.

**Commits on candidate A:** `ef3338d` (runtime), `d79bf86` (gate and superseded expectations), then records. On B: the same three by `cherry-pick -x`.

### 11.1 Decisions and changes

| Decision | Mechanism | Change |
|---|---|---|
| C1+ means C1 or higher | `proficiencyOf` (`language-interpreter.ts`) | A plus the CEFR scale does not define is read as that level with `minimum: true`; same-scale comparison already treats a required level as a minimum, so C1 and C2 meet it and B2 does not. A2+, B1+ and B2+ keep their own positions. Stored pre-`/5` facts are read as before (`storedLevelProficiency` unchanged) |
| No circumstance exemption | `evaluateRequirementExpression`, `mandatoryLeaf`, `canonicalNode` (`packages/core/src/language.ts`) | A REQUIRED leaf is evaluated as stated whatever its `sourceApplicability`; NEVER is no longer a fingerprint input or a comparison exception. The schema still accepts NEVER and ALWAYS, so stored facts and confirmations stay valid and are not modified |
| Mandatory requirement recognition confirmed | `interpretSentence` | Unchanged outcome; the condition text is no longer the fragment "where fluent" (§11.2) |

**Confirmation workflow (inspected, unchanged):** a wrongly read requirement is corrected by confirming the requirements themselves: the row editor (language, required or preferred, level, modality), "no requirements", or the expression as read. No UI sets applicability; a conditional leaf is offered "as read" with an edit link, and its condition only labels it. Historical confirmations holding NEVER stay stored as they are and are evaluated as stated.

### 11.2 Conditional-clause verification (assignment item 4)

Realistic sentences with languages inside and outside conditional clauses reproduced three defects in the one mechanism. Each is corrected there:

| # | Example | Before | Root cause | After |
|---|---|---|---|---|
| D1 | "English is required; when supporting DACH clients German is also required." | German discarded; English-only applicant Compatible | A clause without a comma runs on to the next strength cue and swallowed the language heading that cue | The clause ends before the language list that heads the cue (`conditionsIn`, using the existing `roleOf`). Reject |
| D3 | "If you are fluent in French, that's a bonus; German is required." | French set apart; its "bonus" attached to German; unclear → Review | The "every language inside the condition" rule looked at the whole sentence, not the statement | The rule applies per statement (up to a semicolon or a contrast such as "but"). French preferred, German required → Reject |
| D4 | "If you speak German, you will support our DACH clients." | German required → Reject | The same rule turned a clause with no strength cue into a requirement (a duty verb then supplied REQUIRED) | The rule applies only when the statement states a strength. No requirement → Compatible |

A shortened clause holding only requirement wording ("where fluent") records no condition. Unchanged and confirmed: "When supporting French-speaking clients, German is required" (French is the circumstance), "If you speak Italian, that is a plus" (preferred), "a role where fluent German is essential" (required).

**Observed outside this mechanism:** "You will support German-speaking customers; French is required." read German and French as required (approved rule R3). **Resolved by the product owner the same day (§12):** a population served is never a requirement.

### 11.3 Results (candidate A, `d79bf86`)

| Check | Result |
|---|---|
| Oracle gate | 878/878 (18 new; 9 of them fail on the previous runtime) |
| Unit suite | 4,198 passed, 8 skipped, 1 failed (known `gitHead` limitation) |
| Integration | 663/663 |
| Differential | vs `d876351`: 1,673 INTENDED, 0 unintended; vs `e21a711`: 514 INTENDED, 0 unintended; vs §10: 0 changes |
| Browser | `language-eligibility` and `pre-evaluator-triage` 4/4 |
| Typecheck, lint, build | pass |

Superseded expectations (annotated): "C1+" is no longer unmapped (`variations.test.ts`); a confirmed NEVER no longer gives NA (`language-eligibility.test.ts`).

---

## 12. Product-owner decision: a language-speaking population is never a requirement (December 16, 2026)

**Decision (final):** references to non-English-speaking customers (or any population that speaks a language) never establish a mandatory or preferred language requirement, whether written as a standalone duty or inside a conditional clause. The filter reads the whole description for stated requirements and preferences; customer populations, markets, territories and responsibilities do not decide eligibility. **Supersedes approved rule R3** ("a direct duty to a language-speaking population is required").

**Commits on candidate A:** `ff5ca5f` (runtime), `28ebcda` (gate and superseded expectations), then records. On B: the same three by `cherry-pick -x`.

### 12.1 Changes (`packages/normalization/src/language-interpreter.ts`)

| Symbol | Before | After |
|---|---|---|
| `roleOf` | "<language>-speaking customers/clients/accounts/…" → role `POPULATION` | → `INCIDENTAL` (a note, never a requirement) |
| `interpretSentence` | `POPULATION` stayed a requirement when the sentence had a duty verb or a condition, unless an explicit medium or an experience frame was present | Removed with the role |
| `buildClause` | `POPULATION` with no strength cue → REQUIRED, basis DUTY | Removed |
| `conditionsIn` | "You may (occasionally) be assigned X" was a non-exclusive condition so that X became the requirement | Removed (it existed only for the population rule) |

Unchanged: the medium of a duty ("support customers in German"), conditional recognition (§10, §11), mention roles otherwise, and every other approved policy.

### 12.2 Results (candidate A, `28ebcda`)

| Check | Result |
|---|---|
| Oracle gate | 888/888 (10 new; 7 fail on the previous runtime) |
| Unit suite | 4,208 passed, 8 skipped, 1 failed (known `gitHead` limitation) |
| Integration | 663/663 (Mode B batch unchanged) |
| Differential | vs `d876351`: 1,673 INTENDED, 0 unintended; vs `e21a711`: 514 INTENDED, 0 unintended; vs §11: 0 changes |
| Typecheck, lint, build | pass |

**Superseded expectations (policy change only):** the oracle catalogue rows `CTX.speaker-population`, `POL.german-speaking-customers`, `POL.french-speaking-clients` and `POL.occasionally-assigned` now expect no requirement; the R3 unit test is rewritten; two outcome-table rows move REJECT → COMPATIBLE (`language-eligibility.test.ts`). The §6.4 row "Occasionally assigned German-speaking customers" (Reject under §10) is now Compatible.

---

## 13. Positive qualification recognition and the authentic testing corpus (December 17, 2026)

**Approval (product owner, December 17, 2026):** design items F1–F8, the authentic job-posting corpus (G), retirement of the invented-text acceptance tests (H) and a read-only search for complete bilingual postings, with clarifications:
- eligibility is decided only by what the employer states about the languages the prospective employee must or should know;
- a parenthetical list takes the strength of its own statement;
- the conditional interpretation mechanisms are removed;
- acceptance tests use authentic postings only, with applicant profiles as the only variable.

### 13.1 Production changes (`packages/normalization`; net +227 / −192 lines)

| Mechanism | Before (`3304085`) | After |
|---|---|---|
| Mention role | Exclusion lists decided which mentions were incidental: company subject, populations, products, the noun after the name, duty verbs, "skills in", a punctuation default, per-statement promotion | **Positive recognition:** a language name counts only when it heads its own phrase (`headsPhrase`) and qualification wording is attached (`qualifiedBefore` / `qualifiedAfter` / a language-list line / a labelled list / the role's working language). Everything else is incidental. |
| Duty medium | Basis `DUTY` made "work with clients in French" a requirement | Removed (D2): the medium of a duty is no qualification |
| Responsibilities section | A requirement could come from a duty sentence without a strength | No requirement without a stated strength (D4: `incidentalSection` includes `DUTIES`) |
| Company working language | A note produced by a company-language lexicon | Removed: such a statement is not a qualification |
| Conditions | Set apart before reading; blanked; an exclusive-condition cut | Display only (`conditionsIn`). A clause naming a language is the statement itself, not a condition. |
| Parenthetical lists | A member took the strongest strength in the sentence | Takes the strength of the statement it stands in (`inherited`) |
| Lists | Joined by commas and and/or | Also "/", "plus", "as well as", "together with", "along with", "[…]", a parenthetical level between members ("German (C1) and English"), "fluent in all three languages: …" |
| Sentences and sections | Run-on sentences (").Spanish") and question headings were missed; a lead-in such as "Background:" reset the section | Split and recognized; an unknown lead-in keeps its section |
| English mentions | Stem matching ("Germany" → German, "polished" → Polish) | Whole words for English text |
| Lexicon | — | "flawless", "a strong advantage/plus" (authentic wording); French "requiert" |

**Retained:** the categorical role working-language rule (D3), the posting-language detector (unchanged), the bilingual comparison, the shared representation, eligibility and the fingerprint (`packages/core` unchanged).

### 13.2 Authentic corpus (`tests/fixtures/real-evidence/language/postings`)

- **63 unique authentic postings**, all provenance `verified-authentic`:
  - from 10 employers: GitLab, Adyen, Celonis, Contentful, Deliveroo, HelloFresh, N26 and trivago (Greenhouse); Contentsquare and Swile (Lever);
  - plus 2 Hopper postings (Ashby).
- **Each posting file holds:**
  - the unchanged API job object;
  - employer, title, source URL, job ID, API URL and capture date (2026-12-17);
  - the verbatim language wording, checked against the adapter's description;
  - expected stated languages (required / preferred / ambiguous / incidental) and per-profile outcomes, authored from the wording and the approved policy;
  - recorded deviations.
- **Content:** 6 complete non-English postings (German ×2, French ×2, Dutch, Portuguese) and 2 complete French–English bilingual postings.
- **Other authentic evidence kept as before:** the RS/RN statements, Qevlar, the French Welcome to the Jungle texts and the LV2 documents.
- **Not counted as verified coverage:** the derived Instrumentl reconstruction and the uncertain-provenance samples (kept as historical evidence).
- **Bilingual search (read-only):** 465 postings from 13 Canadian and European boards (462 at the evening re-fetch). They yielded 7 complete Hopper French–English postings: one with language qualifications (17199b64) and six without. The corpus holds 17199b64 and one of the six (8b3a31e4). No authentic posting whose versions state the requirement *differently* was found.

### 13.3 Tests

**New:**
- `tests/unit/language-authentic-postings.test.ts`: provenance; through each production adapter, the posting language and stated languages; incidental mentions; and every relevant profile.
- Annotated requirement-class assertions, one per class, each on the authentic posting that states it.
- 63 postings, 231 checks.

**Replaced with authentic postings:**
- path parity across every acquisition path;
- the 25-job Mode B batch;
- the fingerprint, triage, persistence, reader-transition and evaluator-boundary integration tests;
- the consumer, unit fingerprint, profile-UI and unit-triage tests;
- the E2E posting;
- the legacy pin.

**Legacy pin:** re-recorded with the unchanged `e21a711` runtime from the 63 authentic postings. `record-legacy-pin.ts` reproduces it byte for byte. Named controls: Hopper 8b3a31e4 (CURRENT) and 17199b64 (CURRENT for an English speaker; INPUT_CHANGED for an applicant without English).

**Retired (kept in the repository history; no archive folders):**
- the generated, P8, policy, variations, bilingual, paths and fingerprint-inputs oracle suites;
- the oracle self-tests;
- `language-requirements-association`;
- `language-bilingual`;
- the invented-sentence rows of `language-requirements`, `language-eligibility` and `language-triage`;
- the oracle realisers.

**Kept:** level comparison, recursive evaluation, the §6.1 rows and the profile schema (constructed facts, no posting text); the detector tests (the detector is out of scope).

**Coverage matrix:** cells repointed to authentic assertions. COMPANY_WORKING_LANGUAGE → NA (mechanism removed). CONFLICT keeps its approved deferral: none of the 1,846 retrieved postings states one language as both required and preferred.

### 13.4 Outcomes on the corpus: before (`3304085`) and after, through the production adapters

- **Before:** 36 outcomes were wrong across 26 postings. All are corrected.
- **After:** the only wrong outcome is the recorded Hopper 17199b64 deviation (§13.6), unchanged before and after.

| Posting | Wording | Before (English only) | After |
|---|---|---|---|
| Deliveroo 8463517 | "Bilingual is a bonus but not essential." | Review | Compatible |
| Deliveroo 8463791 | Pad Thai (dish name) | Review | Compatible |
| GitLab 8970783002 | "English and Spanish and/or Portuguese" | Review (also with Spanish or Portuguese) | Reject; Compatible with Spanish or Portuguese |
| N26 8200510 | "Fluent in written and spoken German and English" | Review | Reject; Compatible with German |
| N26 8242571, 7758690 | "Good English (and German) language skills." | Review | Reject; Compatible with German |
| HelloFresh 8333099, 8432992, 8185165, 8411264, 8431128, 8102697 | other languages "a plus" / "preferred" | Reject | Compatible |
| Celonis 8037780003 | "Fluency in Dutch is a strong plus." | Reject | Compatible |
| HelloFresh 8442091 | Polish market | Reject | Compatible |
| Adyen 8284254 | "Full proficiency in Japanese" | Compatible | Reject |
| Adyen 8241913, 8395768 | preferences ("strong plus", ").Spanish is a plus") | Review | Compatible |
| N26 8473123, 8156159; Contentful 8301092; Adyen 7995074; Deliveroo 8202613 | stated requirements | Review | Reject |

**Reconciliation of Section E ("five wrong Reviews", six IDs):** the five are Deliveroo 8463517 and 8463791 and N26 8200510, 8242571 and 7758690. GitLab 8970783002 was listed separately: its statement is genuinely complex, and its Review was also wrong. All six now give the expected outcome.

**On all 1,369 postings the English boards publish (re-fetched December 17, evening; English-only profile):**
- 1,090 Compatible, 273 Reject, 6 Review.
- Against the previous reader on the same text: 13 Reject → Compatible and 4 Review → Compatible (stated preferences, incidental mentions); 11 Review → Reject and 1 Compatible → Reject (Adyen 8284254, Japanese required). Nothing else changed.
- Remaining Reviews:
  - 3 detector-uncertain (Deliveroo 8202339 and 8476112, Typeform 8208256);
  - Adyen 7764908 ("Native in Mandarin with business proficiency in English": the "with" connector is not supported);
  - Contentful 8197219 (a German-speaking role with German listed as nice to have; Review is the expected outcome);
  - Swile c7c29d73 (non-English text not interpreted; unchanged).

**Bilingual search set (462 postings):** 12 Review → Compatible and 3 Reject → Compatible; nothing moved the other way. The remaining Reviews are mostly detector-insufficient (short or empty postings; the detector is out of scope).

### 13.5 Verification (candidate A)

| Check | Result |
|---|---|
| Unit | 3,366 passed, 8 skipped, 1 failed (known `gitHead` limitation in a linked worktree) |
| Oracle config (real evidence, legacy contract) | 8/8 |
| Integration | 658/658 (Mode B batch: 25 authentic jobs, 17 language rejections, admission consistent with every outcome). In the replacement container the browser-driver tests needed the installed Chromium linked at the path the project's Playwright expects (environment only). |
| Language E2E | 2/2 |
| Differential vs `3304085` (`d876351` corpus) | 9 INTENDED, 0 unintended. Representation only: duty basis → explicit, a duplicate leaf removed, incidental notes. No triage change. |
| Normalization baseline | 4 entries re-recorded, all representation only (classified above) |
| Coverage matrix | 0 structural, 0 interim |
| Typecheck, lint, build | pass |

### 13.6 Remaining incorrect outcomes, unsupported forms and limitations

- **Hopper 17199b64, applicant with English and French: Review (expected Compatible).**
  - The bounded French cue reader leaves "La connaissance de l'anglais est donc nécessaire … ainsi qu'au …" unresolved, so the versions are reported as different.
  - This is approved bilingual-comparison behaviour, preserved. It is recorded as a deviation in the fixture.
- **Representation-only residuals (outcomes correct):**
  - Celonis 8173111003: the garbled "Flawless English and Dutch speaking with be an advantage" is read with one strength for both languages.
  - "[Spanish and/or Portuguese] and English", "Dutch/Flemish and English" and mixed and + and/or statements are kept as unresolved nodes.
  - "1 Nordic language (Swedish, Danish, Norwegian)" is kept as a group of preferences.
- **Unsupported form:** "X with business proficiency in Y" (Adyen 7764908) → Review.
- **Requirement statements in an accepted non-English posting** are not interpreted (approved) → Review for an applicant accepting that language (Deliveroo 8382795, HelloFresh 8428914, Swile 9601b397).
- **Structured posting language that disagrees with the text** (HelloFresh tags its Dutch posting "en") → Review (approved).
- **No authentic example:**
  - a re-observed listing whose language wording changed;
  - a counterpart statement that changes between readings;
  - written vs spoken changes;
  - a company working language in a counterpart;
  - ACTFL or numeric ILR levels;
  - one language both required and preferred.
  These transitions are no longer covered by invented text.

### 13.7 Isolation

- **Not changed:**
  - the frozen evaluator, the posting-language detector, `packages/core`, the protected held-out corpus, historical job records and the integration branch;
  - no migration, backfill, mass renormalization or reevaluation.
- **No paid or provider calls.** Fetches were public board reads only.
- **The 82 unrelated evaluator changes in the cloud checkout were not touched.**

### 13.8 Container replacement and reconstruction

- **What was lost:** the session container was replaced before this work was committed. Lost with it:
  - the uncommitted candidate A worktree;
  - the scratch data (the fetched board responses);
  - the 82 unrelated, never-committed evaluator-patch changes in the cloud checkout, which were not this workstream's.
- **How the work was reconstructed the same day:**
  - The runtime (§13.1) was re-implemented from the recorded design.
  - The tests, fixtures, builder and records were replayed verbatim from the session transcript.
  - The public board responses were re-fetched. All 63 corpus postings were still published; each fixture's raw object is the evening version.
- **Equivalence evidence:**
  - the four classified normalization-baseline changes are identical to those before the reset;
  - the real-corpus differential is identical (9 INTENDED, same breakdown);
  - every authentic expectation and recorded deviation holds.

## 14. Final targeted qualification-recognition corrections (December 17, 2026)

**Assignment (product owner, December 17, 2026):** "Final targeted language eligibility corrections".

**Posting-language policy:**
- The assignment's first part proposed a stricter posting-language rule: reject any posting containing an established substantive language outside the accepted posting languages, bilingual postings included.
- The product owner withdrew it the same day ("Posting-language eligibility — retain original policy").
- The work in progress was reverted before any commit: the `jdLanguageEligibility` rule, its fingerprint scoping, the frozen-module argument and the Hopper 8b3a31e4 expectation.
- **The original §6.1 policy stands unchanged** (`packages/core` is identical to `7125ce7`):
  - a complete version in an accepted posting language makes the posting compatible, bilingual and multilingual postings included;
  - postings only in unaccepted languages are unsupported (Reject, or Review with the switch off);
  - partial translations and uncertain detection → Review;
  - incidental foreign words never count.
- The bounded bilingual comparison is preserved.

### 14.1 Production changes (`packages/normalization/src/language-interpreter.ts` only)

| Mechanism | Before (`7125ce7`) | After |
|---|---|---|
| Ability vocabulary | "speak", "-speaking", "speaker(s)", "communication in" were qualification wording, so they alone made a language a qualification | A separate role, `VOCABULARY`. It becomes a requirement only where the statement also carries qualification evidence: a strength cue, a qualification heading, a labelled list or an inherited strength. It never does on its own. `qualifiedBefore`/`qualifiedAfter` now return `QUALIFICATION`, `VOCABULARY` or nothing. |
| Capability phrases | — | An ability verb governed by "ability to", "able to", "capable of" or "you can" ("Ability to read, write, and speak English") is qualification evidence. So is a proficiency adverb after the language ("speak English fluently/proficiently"). |
| Joined qualifications | "Native in Mandarin with business proficiency in English" was unparsed (Review) | Generalized grammatical rule: "with" followed by qualification wording for the next language joins two qualifications that hold together (AND). |

**Unchanged:**
- proficiency levels, modality, negation, AND/OR, qualification headings and section defaults;
- the role working-language rule, and requirements stated for some circumstances;
- the population rule, the detector and the frozen evaluator.

### 14.2 Effect on real postings (fact level, not only outcomes)

The extracted requirement expressions were compared with `7125ce7` on every live posting fetched on December 17: 1,369 from the English boards and 462 from the bilingual search set. **14 postings changed; every change was checked against its wording.**

| Postings | Wording | Before | After |
|---|---|---|---|
| Adyen 7764908 | "Native in Mandarin with business proficiency in English" | unparsed (Review) | Mandarin and English required (Reject for English only) |
| Contentful 8197219 | "Enterprise Account Executive - German-speaking" (intro); "Fluent German language skills" under "Nice To Have" | ambiguous German (Review) | German preferred (Compatible) |
| Deliveroo 8382711, 8383199, 8383217, 8419508, 8420431, 8420446 | job titles "…, Mandarin Speaking" | an extra ambiguous node | dropped; the explicit "Fluency in Chinese Mandarin" requirement is kept |
| Deliveroo 8312344 | title "Mandarin Speaker (UK Market)" | an extra ambiguous node | dropped; the stated requirements are kept |
| HelloFresh 8441622, 8446881 | "…as it does today for English speakers in the US" | ambiguous English | nothing (a population, not a qualification) |
| GitLab 8876823002, 8877434002, 8877428002 | "…clear communication in English and Portuguese" | two ambiguous nodes beside the stated English and Portuguese requirements | the stated requirements only |

**Outcomes (English-only profile):** only Adyen 7764908 and Contentful 8197219 changed. Live set: 1,091 Compatible, 274 Reject, 4 Review.

**A regression caught during this check and fixed before commit:**
- The first version of the vocabulary rule also dropped two capability statements:
  - HelloFresh 8456939: "Ability to read, write, and speak English proficiently";
  - HelloFresh 8444118: "Ability to read and write English…".
- The capability-phrase rule above restores them; both again match `7125ce7`.

### 14.3 Corpus and tests

- **Corpus:** four authentic postings added, from the December 17 board responses. The corpus now holds 67 postings from 12 employers.

  | Posting | Shows |
  |---|---|
  | Adyen 7764908 | "with" joining |
  | HelloFresh 8456939 | capability phrase; ambiguous English under "You have…." |
  | On 7823208 | "Fluent in English and Mandarin" under "Your Story:"; ambiguous |
  | Deliveroo 8202339 | English introduction, Italian body: the first partial translation in the corpus |

  - Fixtures may now record partial versions (`expected.partial`); an empty `postingLanguage` means there is no complete version.
  - The Contentful 8197219 expectation changed from Review to Compatible.
- **New test:** posting-language eligibility across applicant configurations, on 8 authentic postings. Configurations: English only (switch on and off), French only (switch on and off), English+French, English+German, Italian, English+Italian and English+Dutch. Postings:
  - English only;
  - French only;
  - two complete French–English bilingual postings;
  - two English postings with incidental French;
  - one partial translation;
  - one structured/text disagreement.

  Expectations were authored from the original policy before running. All hold.
- **Updated:**
  - the triage row for Contentful (EVALUATE);
  - the Mode B batch's ambiguous entry (Contentful → On 7823208, still `language-requirement-ambiguous`);
  - the legacy pin.
- **Legacy pin:** re-recorded with the unchanged `e21a711` runtime. The 63 existing entries are byte-identical; the four new postings are added. The size check now follows the corpus directory.

### 14.4 Historical differential (`d876351` corpus, against `3304085`)

There are nine changes, all INTENDED and none unintended. They are identical to §13.5, and `7125ce7` → now gives 0 changes. Triage is unchanged in every case.

| # | Record | Source | Field | Change |
|---|---|---|---|---|
| 1 | `0c5419528d211a7f` | Himalayas, FYUL "Senior Cybersecurity Engineer" | notes | adds an incidental note for "English" (resume language, not a qualification); the English requirement is unchanged |
| 2 | `0c5419528d211a7f` | same | evidence | the evidence for that note |
| 3 | `0c5419528d211a7f` | same | provenance | provenance updated with the evidence |
| 4 | `91dde4effb4297d7` | Himalayas, EWOR "AI Co-Founder / COO" | expression | `en:REQUIRED:DUTY` → `en:REQUIRED:EXPLICIT` |
| 5 | `b6ea8ec2e4253534` | Himalayas, EWOR "HealthTech Co-Founder / Head of Engineering" | expression | `en:REQUIRED:DUTY` → `en:REQUIRED:EXPLICIT` |
| 6 | `ce047611189b681d` | SmartRecruiters, Bosch "Senior Account Manager - Semiconductors" | mentions | incidental `de` ("Germany") removed |
| 7 | `f01ddd50b34896dc` | browser extension, "Customer Success Manager" | expression | `ALL_OF(fr:DUTY, en:DUTY, fr:DUTY)` → `ALL_OF(fr:EXPLICIT, en:EXPLICIT)` (duplicate leaf removed) |
| 8 | `f01ddd50b34896dc` | same | notes | adds an incidental French note ("work with clients in French") |
| 9 | `f01ddd50b34896dc` | same | mentions | `nn` removed: the single incidental mention "Papirfly is the Norwegian word for 'paper plane'" was recorded as both `nb` and `nn`; it is now `nb` only |

### 14.5 Verification (candidate A)

| Check | Result |
|---|---|
| Unit | 3,386 passed, 8 skipped, 1 failed (known `gitHead` limitation in a linked worktree) |
| Authentic suite | 244/244 (67 postings) |
| Oracle config | 8/8 |
| Integration | 658/658 |
| Language E2E | 2/2 |
| Differential | 9 INTENDED, 0 unintended (§14.4) |
| Coverage matrix | 0 structural, 0 interim; report unchanged |
| Typecheck, lint, build | pass |

### 14.6 Defects and accepted limitations

**Confirmed defects:** none known.

**Accepted limitations (approved behaviour, unchanged):**
- **Hopper 17199b64, applicant with English and French:** Review, because the French reader is bounded. The French reader was not expanded, as instructed.
- **A qualifications heading without a stated strength** ("You have…", "Your Story:") leaves the language ambiguous → Review for an applicant without it (fail closed).
- **Accepted non-English postings:** their requirement statements are not interpreted → Review.
- **Structured/text posting-language disagreement** → Review.
- **Partial translations** → Review, whatever the accepted posting languages.
- **Representation-only residuals:** as listed in §13.6.
- **No authentic example yet:**
  - English text with foreign-language boilerplate (the detector's `boilerplateLanguages` path);
  - ACTFL or numeric ILR levels;
  - one language both required and preferred;
  - a re-observed listing whose language wording changed.

### 14.7 Isolation

- **Not changed:**
  - the integration branch (`20f7b18`);
  - the frozen evaluator and the posting-language detector;
  - `packages/core`, the larger normalization work and the acceptance database;
  - historical records and Word documents.
- **Not performed:** migrations, backfills, paid calls and held-out evidence access.

## 15. Coordinated spoken and written abilities (December 18, 2026)

**Assignment (product owner, December 18, 2026):** "Final targeted modality correction". Codex confirmed the defect on three authentic Customer Success postings: Bidease (Customer Success Manager, EU), WorkForce Software (Customer Success Manager, LATAM) and SizeUp (Customer Success Manager).

**Defect:**
- A coordinated list of language abilities, such as "speak, read, and write in English", was read with no modality (`ANY`).
- A lone "speak" correctly carries no modality (L4). The combined-modality pattern, however, recognized only the adjacent pairs "speak and write" and "write and speak".
- So any other order, or a third ability in between ("read,"), fell through.

### 15.1 Production change

| File | Change |
|---|---|
| `language-lexicon.ts` | New English pattern `coordinatedModality`. It matches two or more ability terms (speak/speaking/spoken/verbal/oral, write/writing/written, read/reading, understand/understanding) joined by commas, "and", "&", "/" or "as well as", in any order, naming at least one spoken and one written ability. It does not match a list followed by an addressee ("speak and write to clients"), which is a duty. Other languages get a pattern that never matches, so non-English interpretation is unchanged. |
| `language-interpreter.ts` | `modalityIn` returns `BOTH` when the existing pattern or `coordinatedModality` matches. |

The pattern sets the modality of an established qualification only. It is not qualification evidence, so incidental vocabulary and duties cannot create requirements through it.

**Unchanged:**
- the lone-verb rule (L4) and the existing modality categories;
- proficiency comparison and thresholds, strength, AND/OR;
- the posting-language detector and eligibility policy.

### 15.2 The three postings, before and after

| Posting | Statement | Before | After |
|---|---|---|---|
| Bidease 4584352006 (Greenhouse API) | "Ability to speak, read, and write in English fluently" | English required, fluent, ANY | required, fluent, **BOTH** |
| WorkForce Software 47492432 (purpose.jobs page) | "…must reside in the United States AND be able to read, write, and speak English, Portuguese, and Spanish." | three languages required, no level, ANY | required, no level, **BOTH** |
| | "Must be fluent in English, Spanish and Portuguese." (Requirements) | required, fluent, ANY | unchanged |
| SizeUp (sizeup.com page) | "Fluency in reading, writing, and speaking English" (Requirements) | required, fluent, BOTH | unchanged (gerunds were already modality words) |
| | "It is preferred that you can read, write, and speak Spanish." | preferred, ANY | preferred, **BOTH** |

**Outcomes across proficiency profiles:**

| Profile | Bidease before → after | WorkForce (before = after) | SizeUp (before = after) |
|---|---|---|---|
| Native in every required language | Compatible → Compatible | Compatible | Compatible |
| English C2 | Review → Review | — | Review |
| English C2, written B1 | **Review → Reject** | — | Reject |
| English B2, spoken C2 | Reject → Reject | — | Reject |
| Native English only | — | Reject | Compatible |
| Native English; Spanish and Portuguese C2 | — | Review | — |
| Native English; Spanish and Portuguese C2, written B1 | — | Review | — |
| Native English; Spanish B1 | — | Reject (no Portuguese) | Compatible (Spanish preferred) |

**WorkForce: the modality defect versus the separate proficiency uncertainty.**
- The modality defect is corrected: the coordinated statement now records both modalities.
- The written-B1 profile stays Review, for a reason unrelated to modality. The level ("fluent") is stated in a different statement, which states no modality, and the coordinated statement states no level.
- Comparing written B1 with "fluent" would mean combining two statements, which is a change to proficiency interpretation. As instructed, it was not made.
- The C2 Reviews in all three postings come from the existing calibration of the approximate term "fluent" against CEFR. The Bidease test shows they are the same with the modality set back to ANY.

### 15.3 Evidence and tests

- **Bidease 4584352006:** added to the authentic corpus (68 postings) from the public Greenhouse board.
- **WorkForce and SizeUp:** these sites have no API adapter. Their complete pages, captured on December 18, are stored in `tests/fixtures/real-evidence/language/pages`.
  - They are read through the product's page-capture path (`tests/support/authentic-pages.ts`): the extension's page reader in the page, the capture envelope, the capture intake and the shared normalizer.
  - SizeUp: the page reader alone picks a side block, so the posting area is selected and the title and company are corrected, as a user would in the preview. Neither affects language reading.
  - Both listings are old (WorkForce posted March 2025; SizeUp published January 2022) but are still served.
- **New test group:** `coordinated spoken and written abilities across proficiency profiles` covers the three postings. All three tests fail on the previous runtime (`d429a2d`) and pass now.
- **Legacy pin:** re-recorded from `e21a711`. The 67 existing entries are unchanged; Bidease is added.

### 15.4 Regression

- **Extracted facts on 1,831 live postings, compared with `d429a2d`:** 5 changed, all HelloFresh. Each changed only from ANY to BOTH on a coordinated list:
  - "Ability to read, write, and speak English proficiently" (8079790, 8456939);
  - "Speak, read, write, and understand English at an intermediate level" (8163027, 8256112);
  - "able to read/write/speak English" (8163406).

  No strength, structure or language changed.
- **Pattern checks:** "read and write English" alone, a lone "speak", "-speaking", "speak or write" and "speak and write to clients" are not matched.

| Check | Result (candidate A) |
|---|---|
| Unit | 3,391 passed, 8 skipped, 1 failed (known `gitHead` limitation in a linked worktree) |
| Authentic suite | 249/249 |
| Oracle config | 8/8 |
| Integration | 658/658 |
| Language E2E | 2/2 |
| Differential (`d876351` corpus) | 9 INTENDED, 0 unintended against `3304085` (§14.4); 0 changes against `d429a2d` |
| Coverage matrix | unchanged |
| Typecheck, lint, build | pass |

### 15.5 Limitations

- **WorkForce written ability:** when the level and the modalities are stated in separate statements, a written ability below the level is not compared with that level → Review (§15.2).
- **Coordinated non-English ability lists:** not recognized. Foreign interpretation is bounded, and its existing combined-modality phrases are unchanged.
- **"Read and write" without a spoken ability:** stays ANY. Only lists naming both a spoken and a written ability were in scope.

### 15.6 Isolation

- **Not changed:** the integration branch (`20f7b18`), the frozen evaluator, the posting-language detector and eligibility policy, `packages/core`, the acceptance database and Word documents.
- **Not performed:** migrations, backfills and paid calls.
- **Network:** two public hosts (www.purpose.jobs, www.sizeup.com) were added to the environment with the product owner's approval, to capture the two pages.

## 16. Qualification association corrections after Codex's December 18 verification (December 18, 2026)

**Context:**
- Codex's independent verification of `8e78ea3` confirmed the coordinated-modality correction (§15) on Bidease, WorkForce Software and SizeUp.
- On 20 further authentic Customer Success postings it found four material defects; all four also reproduce on `d429a2d`.
- The product owner reviewed the postings and authorized corrections A and B, plus a read-only investigation of Citylogix.

**Product-owner decisions recorded with this assignment (December 18, 2026):**
- **Turno:** the Compatible outcome is accepted. The omitted foreign-language preferences are not acceptance blockers, and recognition is not expanded to capture them.
- **Venn:** the December 9 L3 conservative association of trailing standardized levels is kept.
- **Similarweb:** Compatible is correct. Genuinely ambiguous mandatory/preferred wording keeps its conservative handling.
- **Citylogix:** Review is appropriate because the language qualifications differ. The detector is unchanged pending a separate decision (§16.4).
- **Unchanged:** CEFR, ILR and ACTFL thresholds and equivalences; the posting-language gate; and the policy for postings without stated language requirements (no new rule requiring English to be stated).
- **Coordinated modality (§15):** independently verified; preserved.
- **Evaluator boundary:** the byte-identity failure Codex saw comes from provenance ordering in the evaluator's subject loader (`createdAt` without a tie-breaker), not from language fields. The frozen evaluator and the boundary test are not changed; Codex reruns that test separately.

### 16.1 Correction A: applicant qualification versus other people's language

**Root cause (`language-interpreter.ts`, `roleOf`):** in "Fluent English, both written and spoken, with confidence communicating with native English speakers on a daily basis" (Arena.im), the second "English" was read as a second requirement:
- `headsPhrase()` strips "speakers", so the name looks like the head of its phrase;
- `qualifiedBefore()` then reads the preceding "native" as a level;
- the qualification heading supplies mandatory strength.

The phrase describes the people the applicant communicates with, not the applicant.

**Change:**
- `othersSpeakerPhrase()` recognizes a speaker noun phrase that is the object of a preposition ("with", "to", "among", "amongst", "alongside", "between", "from"). Before testing for the preposition, it sets aside the phrase's own level, modality and article words.
- `roleOf()` makes such a mention incidental.
- `interpretSentence()` blanks the whole phrase from the working text (`othersSpeakerSpan()`), so its "native" never attaches to the applicant's statement.

**Generality:** this is a grammatical rule, with no population, market or employer vocabulary. A speaker phrase that stands for the applicant ("Native Dutch speaker is essential", "Native Italian speaker and proficient in English", "Fluent Dutch speaker") is never the object of such a preposition and is unchanged.

### 16.2 Correction B: a level shared by a whole statement

**Root cause (`interpretSentence()` parenthetical handling, then `buildClause()`):**
- A parenthetical right after the last member of a list was always attached as that member's own wording.
- **Energy Exemplar,** "Exceptional communication and presentation skills in English and German (fluency required)":
  - "(fluency required)" became German's own wording, including its own strength, which split the list into two segments;
  - English then took only the wording before the list ("Exceptional" → excellent).
- **Corsearch,** "Fluent in English and either German or French (written and spoken)":
  - "(written and spoken)" became French's own modality;
  - the guard `if (!levels.length && n > 1 && !ownModality && !setOff)` then stopped French from taking the shared "Fluent in", leaving it with no level.
- **Purpose of that guard:** a member with its own distinct wording ("Fluent English and written German") is a separately qualified member and must not inherit the list's level. The guard is correct and kept. The defect is that the shared parenthetical was treated as the member's own wording.

**Change:**
- `sharedSetOff()` keeps in the list's tail a parenthetical after the last member of a list that holds only a level word or native category, a modality and their strength. The list then shares it, as it already shared a set-off tail such as ", written and spoken,".
- In `buildClause()`, a level from such a parenthetical (`parenSetOffLevels`) governs every member of the last list segment, as it already governed the last member.
- **Kept:** a standardized scale level in the parenthetical ("(C1)") still belongs to the last member only (L3). Members with their own level, modality or strength keep it. Separate statements stay separate (WorkForce).

**A change tried and reverted:** letting any level stated after the list outrank the level before it. On the live postings it changed 15 correct readings, for example "Fluency in German and English, with exceptional communication…" turned German from fluent into excellent. Only the explicitly set-off parenthetical takes precedence.

### 16.3 Results on the affected postings (ILR profiles from Codex's report)

| Employer and role | JD wording | Profile | Expected requirements | Before (`8e78ea3`) | After | Expected | Before | After |
|---|---|---|---|---|---|---|---|---|
| Arena.im, Customer Success Manager | "Fluent English, both written and spoken, with confidence communicating with native English speakers on a daily basis." | English ILR 5, not native | EN required, fluent, BOTH | EN fluent BOTH + EN native (required) | EN fluent BOTH | C | Review | **C** |
| | | English ILR 3 | | | | R | R | R |
| | | native English | | | | C | C | C |
| Energy Exemplar, Senior CSM | "Exceptional communication and presentation skills in English and German (fluency required)." | native German, English ILR 3 | EN and DE required, both fluent | EN excellent, DE fluent | EN fluent, DE fluent | R | Review | **R** |
| | | native German, English ILR 5 | | | | C | C | C |
| | | native English, German ILR 3 | | | | R | R | R |
| Corsearch, Customer Success Manager | "Fluent in English and either German or French (written and spoken)." | native English, French ILR 1 | EN AND (DE OR FR), all fluent, BOTH | EN fluent ANY; DE fluent ANY; FR no level, BOTH | all fluent, BOTH | R | Review | **R** |
| | | native English, French ILR 5 | | | | C | Review | **C** |
| | | native English, German ILR 5 | | | | C | C | C |
| | | native English only | | | | R | R | R |

**Unchanged by these corrections (checked):**
- Similarweb 8440366 (Compatible; ambiguous strength kept);
- Minitab 8201966003 (separate statements, native-level German and professional English);
- Deliveroo 8206175 (native Dutch required);
- Adyen 7764908 (distinct native and business levels);
- trivago 8937853002 (C1 stays German's, L3);
- the §15 postings.

Venn was not reachable on a public API here; Codex reruns it.

**Live postings (1,831; extracted facts compared with `8e78ea3`):** 8 changed, all the intended class (a shared "(written and spoken)" or "(written and verbal)" parenthetical):
- the shared level now reaches every listed language, and the modality now covers every listed language;
- e.g. Adyen 7645721 "Fluent in both Czech and English (written and verbal)", N26 8156159 "fluent in English and Italian (spoken and written)", Deliveroo 8202544 and 8202613 "Native or fluent in both … (written and spoken)", HelloFresh 8398742, Adyen 7656959, Contentsquare 6447b9b9, Lightspeed 408b6920.

### 16.4 Citylogix: read-only detector investigation (no change)

**Finding:**
- The captured description has a French introduction, then an English introduction, a bilingual marker line, the complete French version, and finally the complete English version.
- The detector (`language-detection.ts`, `detectJdLanguages`) counts maximal runs of consecutive chunks per language:

```ts
const contiguous: Array<{ franc: string; letters: number }> = [];
for (const chunk of substantive) {
  const last = contiguous[contiguous.length - 1];
  if (last && last.franc === chunk.franc) last.letters += chunk.letters;
  else contiguous.push({ franc: chunk.franc, letters: chunk.letters });
}
// …
} else if (entry.runs !== 1) {
  entry.detected.coverage = "PARTIAL";
  entry.detected.coverageReason = "NOT_CONTIGUOUS";
}
```

- The two introductions give each language two runs (fr, en, fr, en), so both versions are PARTIAL / NOT_CONTIGUOUS, the state is MIXED, and the posting goes to Review as `language-detection-uncertain` without reaching the counterpart comparison.
- Running the unchanged detector on the same description without the introduction gives both versions COMPLETE (CONFIDENT); each body alone is COMPLETE; the introduction alone has no responsibilities or qualifications content.

**Assessment:**
- The rule "a complete version is one contiguous block" is a deliberate conservative safeguard against interleaved partial translations.
- It does not distinguish a short bilingual preamble without role content from interleaving. That is a limitation of the safeguard, not a coding error.
- **A straightforward generalized correction exists:** count contiguity over runs that carry posting-role content only.
- On the 1,831 live postings only 3 are NOT_CONTIGUOUS (Deliveroo 8202339, Typeform 8208256, Swile b2046869). All are genuine partial translations whose other language also fails role coverage, so they would stay PARTIAL under that correction.
- Not implemented: the detector is accepted and needs the product owner's approval to change.

### 16.5 Evidence and tests

- **Corpus:**
  - Arena.im 4740415005 and Energy Exemplar 5512432008 added from their Greenhouse boards (70 postings);
  - Corsearch stored as a complete page (`tests/fixtures/real-evidence/language/pages/corsearch-8807950.*`), read through the extension capture path.
- **New test group:** `qualification association across ILR profiles`, which covers:
  - the three corrections with Codex's ILR profiles;
  - a preservation test: applicant native requirement, distinct per-language levels, and L3.

  The three correction tests fail on `8e78ea3`; the preservation test passes on both.
- **Legacy pin:** re-recorded from `e21a711`. The 68 existing entries are unchanged and the 2 new postings are added.
- **`normalization-baseline` test:** given an explicit 60-second timeout.
  - It already took 4.6–5.2 s on `8e78ea3` against the 5 s default and timed out when run beside other suites.
  - Its expectations are unchanged.

### 16.6 Verification (candidate A)

| Check | Result |
|---|---|
| Unit | 3,400 passed, 8 skipped, 1 failed (known `gitHead` limitation in a linked worktree) |
| Authentic suite | 258/258 |
| Oracle config | 8/8 |
| Integration | 658/658 |
| Language E2E | 2/2 |
| Normalization baseline | unchanged |
| Differential (`d876351` corpus) | 9 INTENDED, 0 unintended against `3304085`; 0 changes against `8e78ea3` |
| Coverage matrix | unchanged |
| Typecheck, lint, build | pass |

### 16.7 Limitations (not defects)

- **Citylogix:** detector contiguity (§16.4); Review is the accepted outcome.
- **Turno:** the omitted preferences are accepted.
- **Venn:** bounded level association (L3).
- **WorkForce:** separately stated level and modality.
- **Prepositions:** the other-people rule covers the prepositions listed in §16.1. A speaker phrase governed by a verb alone ("support native German speakers") falls under the existing vocabulary rule, which needs qualification evidence.

### 16.8 Isolation

- **Not changed:** the integration branch (`20f7b18`), the frozen evaluator and its boundary test, the posting-language detector, `packages/core`, the acceptance database and Word documents.
- **Not performed:** migrations, backfills, paid calls, use of held-out evidence, or the K12 posting.
- **Network:** careers.corsearch.com and ats.rippling.com were added to the environment with the product owner's approval, to read those two postings.

## 17. Final acceptance (December 18, 2026)

**Alex formally approved the language eligibility implementation on December 18, 2026.**

**Accepted candidate commits:**
- Branch A `claude/language-eligibility-corrections-2026-12-09`: `fd7979bfc0ce8ec9ad493f4ad45cab2382c4dcdc` (language only).
- Branch B `claude/gallant-pasteur-y1ou3i`: `bb9f63adc26335270facc4d3e23b5b572b80bf55` (the same language changes by `cherry-pick -x`, plus the separate WP0/WP1 work, which is not part of this acceptance).

### 17.1 Acceptance basis (product owner)

- **Target-role postings:** all 23 authentic postings produced the correct eligibility outcome for Alex's profile.
- **Independently verified by Codex:**
  - generalized language qualification recognition;
  - proficiency comparisons;
  - written and spoken modalities;
  - AND/OR relationships;
  - profile-driven eligibility.
- **Historical differential verification:** passed.
- **Frozen evaluator boundary:** passed.
- **Original posting-language eligibility policy (§6.1):** intact. The stricter rule assigned on December 17 was withdrawn before commit (§14).
- **Corsearch full-text paste limitation: accepted.**
  - When the Corsearch posting is entered as full pasted text, certain alternative applicant profiles receive a conservative Review.
  - This is not an acceptance blocker. Alex's own eligibility result was correct, and the explicit language qualification ("Fluent in English and either German or French (written and spoken)") was correctly extracted.
- **Codex's remaining NOT READY finding:** reviewed and resolved by product-owner acceptance of that known limitation, not by a code correction.

### 17.2 Accepted limitations (not defects)

| Limitation | Reference |
|---|---|
| Corsearch, full-text paste path: conservative Review for certain alternative profiles | §17.1 |
| Citylogix: the detector's contiguity safeguard marks complete versions behind a bilingual introduction as partial (Review accepted; no detector change without approval) | §16.4 |
| Turno: named foreign-language preferences omitted (Compatible accepted) | §16 |
| Venn: bounded association of a trailing standardized level (L3, December 9) | §16 |
| Similarweb: genuinely ambiguous mandatory/preferred wording kept conservative (Compatible) | §16 |
| WorkForce Software: a level and modalities stated in separate statements are not combined | §15.2 |
| Hopper 17199b64: the bounded French cue reader leaves one counterpart sentence unresolved (Review for an English+French applicant) | §13.6 |
| Requirement statements in accepted non-English postings are not interpreted; structured/text posting-language disagreement → Review | §13.6 |

### 17.3 Superseded decisions (history preserved above)

| Superseded | By | Where |
|---|---|---|
| Conditional applicability: conditions deciding eligibility, comparison or fingerprints | Professional language policy of December 15, 2026 | §10 |
| Rule R3 (a language-speaking population served is a requirement) | Population decision of December 16, 2026 | §12 |
| The NEVER applicability exemption | December 16 decision | §11 |
| Exclusion-list mention roles, the duty medium (D2) and company working-language notes | Positive qualification recognition, December 17 | §13 |
| Ability vocabulary alone as qualification wording | December 17 corrections | §14 |
| The stricter posting-language rule (assigned December 17) | Withdrawn the same day; the original §6.1 policy stands | §14 |
| Coordinated ability lists without modality (L4 applies only to a lone verb) | December 18 modality correction | §15 |
| A set-off parenthetical read as the last member's own wording; other-people speaker phrases read as requirements | December 18 qualification association | §16 |

### 17.4 Integration (prepared; not merged)

- `20f7b18` (the current `integration/final-evaluator-product`) is an ancestor of branch A. Branch A is language-only:
  - it holds no WP0 or WP1 commit (those are on B only: `0f85572`, `be28cd0`);
  - it holds no WP2 work.
- **Proposed path:** a fast-forward of `integration/final-evaluator-product` to branch A's head, which carries this acceptance record.
- **Branch B:** keeps its WP0/WP1 work for its own later reconciliation and acceptance against the updated integration branch.
- **The merge awaits Alex's explicit authorization.**
- **Migration `20261208090000_language_eligibility`:** arrives with the integration. Applying it to the acceptance database is a separate, authorized step.

**Integrated (December 18, 2026):** with Alex's authorization, `integration/final-evaluator-product` was fast-forwarded from `20f7b18` to `c1a41d6` (branch A's head). No migration was applied to any database.

### 17.5 Formal documents

- The language amendments (`PENDING_SPEC_AMENDMENTS.md`) will be consolidated into new formal PRD/TDD versions together with the larger normalization changes. No Word document is revised yet.
- The four language eligibility Word drafts remain amendment references only.
