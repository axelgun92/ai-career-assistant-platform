# Language Eligibility: Requirement Traceability Matrix

Established December 9, 2026, under the permanent implementation standards in `AGENTS.md`, for the language-only candidate `claude/language-eligibility-corrections-2026-12-09`.

**Governing documents:**
- Language Eligibility Implementation Plan rev 2.1 (`LANGUAGE_ELIGIBILITY_IMPLEMENTATION_PLAN.md`), cited below as §;
- the LE-01 amendment Alex authorized (`PENDING_SPEC_AMENDMENTS.md`, December 9, generalized the same day);
- Amendment L of the Normalization Implementation Plan.

Where the amendment and rev 2.1 disagree, the amendment governs.

**Evidence classes:**
- **R:** original real job description.
- **RM:** real source metadata.
- **RX:** real employer excerpt with context.
- **D:** derived synthetic (real wording, transformed).
- **S:** independently constructed synthetic.
- **H:** held-out real (none yet).
- **P:** retained previously verified evidence (independent, Codex).
- **M:** missing or insufficient evidence.

**Result:** implementation-side result at the candidate tip (Claude, December 9). It is not independent acceptance.

**Update (December 15, 2026):** the oracle-driven requirement matrix for the approved restructuring is in `LANGUAGE_READER_VERIFICATION_DESIGN.md` §D.2. The rows below stay valid as existing evidence. Where an independent oracle class disagrees with a PASS below, the oracle class governs; for example, rows covering bilingual comparison, nesting and section context fail generalized classes at `e21a711`.

## A. Posting-language detection

| ID | Requirement (§) | Implementation | Input classes / invariants | Real evidence | Synthetic / derived evidence | Assertion (test) | Class | Result | Limitation / acceptance implication |
|---|---|---|---|---|---|---|---|---|---|
| D1 | Offline deterministic detection, franc 6.2.0, `jd-language/2` (§3.2, R1–R5) | `packages/normalization/src/language-detection.ts` `detectJdLanguages` | supported languages; confusable groups; sentinel | LV2 corpus: 75 records (69 en, 5 fr, 1 ru) | 31-language breadth set (S) | `language-detection-lv2.test.ts`: every document CONFIDENT with exactly the expected language COMPLETE; `language-detection.test.ts` | R + S + P | PASS (75/75) | Detector gate only; says nothing about requirement interpretation |
| D2 | Short and insufficient text bands (§3.2, S1–S5) | `detectJdLanguages` | <100 INSUFFICIENT; 100–149 and ≥150 margins | real prefixes (R) | sampled and constructed (S) | `language-detection.test.ts` | R + S + P | PASS | Approved DEFER (§8.4) |
| D3 | Script exclusion | `detectJdLanguages`, `scriptExcluded` | non-Latin scripts | 1 Russian posting (R) | non-Latin texts (S) | `language-detection.test.ts`, `language-eligibility.test.ts` | R + S | PASS | Approved DEFER for the other scripts |
| D4 | Complete, partial and incidental versions; role coverage (§2.2, §6.1) | `detectJdLanguages` coverage | parallel versions, abridged, split roles, boilerplate | none complete-bilingual (M); 15 postings with incidental fragments (R) | constructed from real paragraphs (D) | `language-detection.test.ts`, `language-bilingual.test.ts` | D + M | PASS | Approved DEFER: no real complete bilingual posting exists in retained evidence |
| D5 | Structured posting language corroborates only | `structuredPostingLanguage`, `structuredDisagreement` | Greenhouse, SmartRecruiters, Workable metadata | adapter metadata (RM) | — | `language-source-facts.test.ts` | RM | PASS | — |
| D6 | UI locale, URL, title, location and HQ are never evidence | detector input | WTTJ `/en/` URLs | (RX) | (S) | `language-detection.test.ts` | S | PASS | Approved DEFER |

## B. Professional requirement interpretation (English reader; `language-requirements/4`)

| ID | Requirement (§) | Implementation | Input classes / invariants | Real evidence | Synthetic / derived evidence | Assertion (test) | Class | Result | Limitation / acceptance implication |
|---|---|---|---|---|---|---|---|---|---|
| I1 | Mandatory statements (§3.3) | `classifyRequirementSentence`, `strengthOf` | explicit cues, "(required)" | RS01 | — | `language-requirements-real.test.ts` RS01 | R | PASS | — |
| I2 | Section and lead-in strength (§3.3) | `readLanguageRequirements` running section, `headingRole` (Dec 9, G1) | headings (Required, Essential, Bonus points), lead-ins ending ":", short bullets, bulleted lists, short noun headings that end a section | RS02, RS04, RS07, RS08, RS09 | sections, bullets, "Additional information" (S) | real test RS facts; `language-requirements-association.test.ts` section cases; `language-eligibility.test.ts` "no strength stated" | R + S | PASS | An unbulleted short non-language skill line (≤3 words) ends a section: its next language bullet is held for review (conservative) |
| I3 | Preferred, optional, not required stay distinct (§3.3) | `strengthOf` cue lexicon | "a plus", "Bonus points", "helpful", "not required" | RS09 (preferred) | optional, not required (S) | real RS09; association negation and preference cases | R + S | PASS | Optional and not-required: approved DEFER (synthetic only) |
| I4 | Natural employer proficiency terms are recognized; recognizing a requirement is separate from establishing its level (§5.1, L-D1) | `proficiencyFrom`, `termPatterns`, `employerTermAxis` | fluent, professional fluency, excellent, working proficiency, native or fluent, conversational, business level | RS01–RS09 (11 of 11 real requirements use natural terms) | natural-term association rows (S) | real RS facts (`proficiencyTerm`/`proficiencyStated`); association "each level belongs to its own language" | R + S | PASS | "Working proficiency" maps to an approximate ILR 2–3 interval (new mapping, documented) |
| I5 | Standardized scales CEFR/ILR/ACTFL (§5.1) | `proficiencyFrom`, `cefrPattern` | "B2+", "(C1)", ILR named, ACTFL | RS12 (page residue, B2+) | scale rows (S) | real RS12; `language-requirements.test.ts` | RX + S | PASS | Approved DEFER: no advertised job in retained evidence uses a scale |
| I6 | Per-language level and modality association (§3.3; Dec 9, G2/G5/G7) | `windows` (masked phrase connectors), leaf builder (shared pre- and postposed level and modality, own-modifier rule) | shared prefix; postposed level word; postposed modality phrase; a member with its own modifier | RS05, RS06, RS07, RS12 | association rows (S) | real RS05/06/07/12; association table | R + S | PASS | A scale level after a list is not shared (conservative) |
| I7 | Modality, including "speaking and writing" (§3.3) | `modalityFrom` | written, spoken, both, set-off modality | RS03, RS04, RS06, RS12 | (S) | real RS facts `modality` | R + S | PASS | — |
| I8 | Alternatives and simultaneous requirements (§5.4) | `grouped` | and-list, or-list, comma lists, "speakers of …" alternatives | RS05 (ANY_OF), RS06, RS07, RS08 (ALL_OF) | (S) | real RS `operator` | R + S | PASS | — |
| I9 | Nested groups; never flatten mixed and/or (§5.4; Codex English nesting defect) | `grouped`: either/both markers, comma precedence, UNCERTAIN(UNPARSED) with both readings | A∧(B∨C), (A∨B)∧C, A∨(B∧C), (A∧B)∨C, reordered, ambiguous | none (M) | 11 expression rows + 10 eligibility rows (S) | association "English requirement nesting" | S + M | PASS | Approved DEFER class (NESTED_L1, synthetic only); no real mixed nesting retained |
| I10 (speaker population **superseded December 16, 2026**: a population served is never a requirement; record §12) | Role duties, customer-facing duty, speaker population, geography never a requirement (§2.3, R3) | duty and speaker-population branches, `geographyNoun` | the six R3 controls | RS06, RS08 duties (R); RN05 country names | R3 controls (S) | `language-requirements.test.ts`, `language-eligibility.test.ts`; real RN controls | R + S + P | PASS | The six R3 controls were also verified independently (P) |
| I11 (**superseded December 16, 2026**: a conditional mandatory requirement is evaluated as stated; record §10) | Conditional applicability (§3.3, §5.4) | `conditionOf`, `evaluateRequirementExpression` | assignment conditions; unresolved stays Review | none (M) | (S) | `language-eligibility.test.ts`; association nesting | S + M | PASS | Approved DEFER (synthetic only) |
| I12 | Incidental language mentions add nothing | geography/company notes; use cues | product languages, word origin, idiom, programming languages, communication-only wording | RN01–RN08 | (S) | real RN controls | R | PASS | — |
| I13 | Ambiguity and conflict are kept, never bypassed (§3.3) | UNCERTAIN nodes, `resolveConflicts` | hedged, ambiguous strength, conflicting statements | — | (S) | `language-requirements.test.ts` | S | PASS | Approved DEFER |
| I14 | Non-English-only postings: requirements not interpreted (§3.3) | uninterpreted entries | French-only postings | RS10, RS11 | — | real RS10/RS11 | R | PASS | Approved limitation (rev 2.1 §3.3) |

## C. Bilingual counterpart comparison (LE-01, generalized)

| ID | Requirement | Implementation | Input classes / invariants | Real evidence | Synthetic / derived evidence | Assertion (test) | Class | Result | Limitation / acceptance implication |
|---|---|---|---|---|---|---|---|---|---|
| C1 | Cues bound to their language inside each clause: strength with its basis, negation, condition, level (CEFR / native / term / unrecognized / none), modality, list group and operator | `language-counterpart-cues.ts` `associationsOf` | fr, de, es, nl, pl, it, pt lexicons; "/" and unknown separators give UNKNOWN | none (M) | five complete counterpart languages (S) | association suite; `language-bilingual.test.ts` | S + M | PASS | Approved DEFER class "Complete bilingual postings". Italian and Dutch are never complete versions (detector), so they stay Review |
| C2 | Material difference gives Needs Review even when the profile meets both versions; a disputed requirement never rejects | `compareCounterpart` (DIFFERS), `requirementEligibility` | mandatory vs not; level; modality; condition (superseded December 16: not compared); one-of vs all-of; a required language the counterpart never names | none (M) | Codex probes 1–3; swaps across five profiles (S) | association "independently reproduced" and per-language rows | S + M | PASS | Same as C1 |
| C3 | Genuine equivalence gives no reason; reordered equivalents stay equivalent | `compareCounterpart` (EQUIVALENT) | same associations in another order | none (M) | Codex probe 4; reordered controls (S) | association rows; bilingual preferred/preferred | S + M | PASS | Same as C1 |
| C4 | Unresolved interpretation gives Needs Review only when the strictest reading changes the outcome | `compareCounterpart` (UNRESOLVED / IMMATERIAL) | unrecognized level wording; a level in one version only; no strength cue | none (M) | (S) | association "unresolved" rows | S + M | PASS | Same as C1 |
| C5 | Differences between non-mandatory classes are recorded as immaterial | `compareCounterpart` (IMMATERIAL) | preferred vs optional vs not required vs not stated | none (M) | (S) | association preference rows | S + M | PASS | Same as C1 |
| C6 | Reader `/2` and `/3` facts stay readable and are never treated as associated | `legacyAssociations` | multi-language `/3` statements | — | (S) | association "/3 facts" | S | PASS | No `/3` facts exist outside test databases (migration 33 not applied to acceptance) |

## D. Profile, eligibility and triage

| ID | Requirement | Implementation | Input classes / invariants | Real evidence | Synthetic / derived evidence | Assertion (test) | Class | Result | Limitation / acceptance implication |
|---|---|---|---|---|---|---|---|---|---|
| E1 | Proficiency comparison, native category, cross-scale approximation (§5.3) | `compareProficiency`, `compareWithModality` | same scale; cross-scale; native; unmapped term | — | (S) | `language-eligibility.test.ts` | S + P | PASS | Approved DEFER |
| E2 | Recursive evaluation (§5.4) | `evaluateRequirementExpression` | ALL_OF, ANY_OF, UNCERTAIN readings | RS05–RS08 | nesting eligibility rows (S) | real eligibility; association eligibility | R + S | PASS | — |
| E3 | JD-language rows (§6.1) and the 18 outcome cases (§6.4) | `jdLanguageEligibility`, `languageEligibility` | accepted sets, switches | real French WTTJ (R) | (S) | `language-eligibility.test.ts`, `language-triage.test.ts` | R + S + P | PASS | — |
| E4 | Real statements give the specified eligibility for Alex's and other profiles | `languageEligibility` | RS01–RS12 × profiles | RS01–RS12 | — | real test "eligibility for each profile" | R | PASS | — |
| E5 | Profile configuration, persistence, switches (§3.5, §4.3) | eligibility API, `PrismaUserEligibilityRepository` | save, clear, independent saves | — | (S) | `language-persistence.test.ts` (integration), `language-profile-ui.test.tsx`, E2E | S + P | PASS (see gate) | — |
| E6 | Deterministic triage reasons; REJECT never admitted (§3.6) | customer-success triage, evaluation admission | REVIEW vs REJECT | real fixtures (R) | (S) | `language-triage.test.ts` (unit and integration) | R + S + P | PASS (see gate) | — |
| E7 | Confirmed facts override and re-triage (§3.4) | `confirmed-facts.ts`, confirmed-fact service | none, list, expression as read | real Greenhouse (R) | (S) | `language-triage.test.ts`, `language-fingerprint.test.ts` (integration) | R + S | PASS | — |

## E. Fingerprint, staleness and history (LE-02)

| ID | Requirement | Implementation | Input classes / invariants | Real evidence | Synthetic / derived evidence | Assertion (test) | Class | Result | Limitation / acceptance implication |
|---|---|---|---|---|---|---|---|---|---|
| F1 | Fingerprint = {rules, facts, confirmed, profile}; same-outcome changes are stale (§3.6) | `languageFingerprintComponent`, `createPreEvaluatorTriageService` | proficiency, assessed facts, confirmed facts, accepted languages, switches, rules | real Greenhouse posting (R) | (S) | `language-fingerprint.test.ts` (unit and integration) | R + S + P | PASS | — |
| F2 | Canonical: unordered inputs are order-free; meaningful changes are not | `canonicalRequirementValue` (`unorderedKeys`, `requirementVolatileKeys`) | confirmed simultaneous requirements, complete versions, group children, nested groups, associations, accepted languages; `stated` wording | — | reversal, nesting and wording permutations (S); production service reversal (S) | unit "equivalent permutation" and "meaningful change"; integration "another order" | S | PASS | — |
| F3 | Historical unassessed jobs stay neutral; non-language components unchanged; staleness checks never write | triage service, `staleness` | `{}` facts | — | (S) | integration "unassessed", "writes nothing" | S + P | PASS (see gate) | — |
| F4 | Reassessment paths are the existing ones only | profile save, idle worker, detail-page GET of a stored stale assessment | no deployment-wide re-triage | — | — | integration re-observation and reassessment | S + P | PASS | Corrected record: deployment does not re-triage every job at once |

## F. Capture paths, Mode B, coverage, differential, evaluator

| ID | Requirement | Implementation | Input classes / invariants | Real evidence | Synthetic / derived evidence | Assertion (test) | Class | Result | Limitation / acceptance implication |
|---|---|---|---|---|---|---|---|---|---|
| X1 | Parity across manual, paste, API, feed, embedded, public, extension A/B (§7) | shared `readLanguageFacts` | identical facts and outcomes | adapter fixtures (R) | (S) | `language-path-parity.test.ts` | R + S + P | PASS | — |
| X2 | Mixed-language Mode B batch: 25 unique reads, no provider attempt | Mode B worker | 12 Evaluate / 3 Review / 10 Reject | fixtures (R) | (S) | `language-mode-b-batch.test.ts` | R + S + P | PASS (see gate) | — |
| X3 | Differential: only intended changes | `normalization:differential` | 506-record corpus | 119 real records | 387 synthetic | compare vs d876351 and vs `6e36f34` | R + S | PASS | The corpus has no complete counterpart |
| X4 | Interim coverage gate | `source-coverage-matrix.test.ts` | INTERIM cells RT/DEFER | — | — | matrix test | — | PASS | Product-wide enforcement is due at the end of step 6 |
| X5 | Frozen evaluator: subjects and stage inputs unchanged | evaluation repository withheld fields | 38 subjects; populated profile | real subjects (R) | (S) | `evaluator-subject-regression.test.ts`, `evaluator-language-boundary.test.ts` | R + P | PASS (see gate) | No evaluator code changed |

## G. Restructured reader (`language-requirements/5`, December 15, 2026)

The requirement → implementation → verification matrix for the restructured reader is design §D.2 (`LANGUAGE_READER_VERIFICATION_DESIGN.md`) together with `LANGUAGE_READER_RESTRUCTURING_P2_P8.md` §§2–5. Every construct class in §D.2 now passes (oracle 751/751; with the P8 corrections, 806/806, the 55 new checks in `tests/language-oracle/p8-corrections.test.ts` covering repeated-clause occurrences, unestablished conditions, "when" applicability, heading-established counterpart requirements, foreign company context and the accepted-non-English pathway; record §9). **Policy revision (December 16, 2026):** the professional language eligibility policy adds 53 checks (`tests/language-oracle/policy-2026-12-15.test.ts`; oracle 860/860) and supersedes the condition rows: a conditional mandatory requirement is evaluated as stated (record §10). Rows A–F above remain valid; where they cite reader `/4` behaviour, the `/5` reader supersedes it for new facts, and stored `/4` facts are governed by the scoped historical contract (§5.2 of the P2–P8 record).


## Evidence summary

- **Real professional language requirements:** 11 postings plus one page-residue statement (`tests/fixtures/real-evidence/language/requirements/statements.json`). All of them informed the December 9 corrections, so none is held out.
- **Missing real evidence:** complete bilingual postings, mixed and/or nesting, conditional assignments, explicit not-required and optional. These are covered synthetically under Alex's approved December 7 deferral classes (§8.4).
- **Held-out set for independent verification:** the acceptance-database descriptions that are not retained in the repository (about 84 opportunities), and future captures.

## Update: authentic acceptance evidence (December 17, 2026)

**Where the evidence now lives:** requirement-class evidence and the §6.4 outcome evidence moved to authentic postings, in `tests/unit/language-authentic-postings.test.ts` and `tests/fixtures/real-evidence/language/postings` (63 postings).
- The synthetic (S) evidence named in the rows above was retired. It remains in the repository history.
- Where a row cites a retired suite, its class is now asserted on the authentic posting named in the coverage matrix (`tests/fixtures/coverage/source-coverage.json`).

**Superseded rows:**
- I10's duty branch: the medium of a duty is not a qualification (D2).
- The company working-language note: removed.
- Conditions: display only.

**Without authentic evidence (no longer asserted on invented text):**
- ACTFL and numeric ILR levels;
- one language both required and preferred (CONFLICT keeps its approved deferral, asserted on constructed facts only);
- counterpart statements that differ between readings.

Record §13.

## Update: final targeted corrections (December 17, 2026)

- **Ability vocabulary without qualification evidence** is not a requirement. Evidence: Contentful 8197219, the Deliveroo "Mandarin Speaking" titles and HelloFresh 8441622 in the live comparison (record §14.2); the corpus asserts Contentful 8197219.
- **Capability phrase** is evidence: HelloFresh 8456939 ("Ability to read, write, and speak English proficiently").
- **"With" joining:** Adyen 7764908 ("Native in Mandarin with business proficiency in English").
- **§6.1 posting language** across applicant configurations, on authentic postings: English only, French only, complete bilingual, incidental French, partial translation (Deliveroo 8202339) and structured/text disagreement. These are in the `posting-language eligibility across applicant configurations` group.
- **Still without authentic evidence:** English text with foreign-language boilerplate.

Record §14.

## Update: coordinated modality (December 18, 2026)

- **Coordinated spoken and written abilities → BOTH.** Evidence:
  - Bidease 4584352006 (corpus);
  - WorkForce Software 47492432 and SizeUp (captured pages in `tests/fixtures/real-evidence/language/pages`).
  These are in the `coordinated spoken and written abilities across proficiency profiles` group.

Record §15.


## Update: qualification association (December 18, 2026)

- **Other-people speaker phrase → incidental:** Arena.im 4740415005 (corpus).
- **Shared set-off parenthetical level:** Energy Exemplar 5512432008 (corpus).
- **Shared set-off parenthetical modality with alternatives:** Corsearch 8807950 (captured page).
- **Preserved:** Deliveroo 8206175 (applicant native), Adyen 7764908 (distinct levels), trivago 8937853002 (L3).

All are in the `qualification association across ILR profiles` group. Record §16.

## Final acceptance (December 18, 2026)

- Alex accepted the implementation (A `fd7979b`, B `bb9f63a`) on the evidence recorded in this matrix and in Codex's independent verification of 23 authentic target-role postings.
- **Accepted limitation:** the Corsearch full-text paste path (conservative Review for certain alternative profiles).
- This matrix is the final traceability record for the accepted language workstream. Record §17.

