# Language Requirement Reader: P1 Verification Design and Baseline

**Status:** P1 (verification first) for the restructuring approved by Alex on December 15, 2026 (Option 2 with the fail-closed principle; decisions K1–K8). The restructuring itself (P2–P8) is **not implemented and not accepted**. This document is the reviewable verification design Codex checks before P2 starts.

**Baseline:** language-only candidate `claude/language-eligibility-corrections-2026-12-09` at `e21a7117c64eeffbb341a5811f6870417a210bc5` (runtime code `5bbc6ac`). The P1 work lives on the local branch `p1/language-reader-verification` (from `e21a711`). It is not pushed.

**How claims are labelled:**
- **Established:** reproduced by the P1 suite at `e21a711`.
- **Specified:** derived from the approved documents listed in §B.
- **Proposed:** a design choice that needs Codex review or Alex's approval (§L).

---

## A. Repository state and isolation

| Reference | SHA | State |
|---|---|---|
| Language-only candidate A | `e21a7117c64eeffbb341a5811f6870417a210bc5` | remote matches; worktree `/home/user/aija-lang` clean |
| Synchronized candidate B | `ed3d11ca8d217078ee4228df82d6eaa017b5c39e` | remote matches; worktree `/home/user/aija-impl` clean |
| `integration/final-evaluator-product` | `20f7b180b0668fb89951e5ae712fff1fb16e4714` | unchanged |
| WP2 holding branch | `cf32ba4f94f900001fe86c56ba44cbf69e8f1552` | unchanged, separate |
| Frozen evaluator | `d87635111a6340490af8bbd18cfacf3cfe3c4ab0` | not touched |

- **Where the P1 work lives:** a separate worktree, `/home/user/aija-p1`, on local branch `p1/language-reader-verification` created from `e21a711`.
- **Runtime code:** no file under `packages/`, `apps/`, `database/` or `domains/` changed. The changes are test infrastructure, test evidence and records only.
- **Main cloud checkout:** `/home/user/ai-career-assistant-platform` and its 82 pre-existing evaluator-patch changes were not touched.

## B. Governing requirements and K1–K8 reconciliation

**Sources read and reconciled:**
- Language Eligibility Implementation Plan rev 2.1: §3.3, §3.6, §5.1–§5.4, §6.1–§6.4, §8.4.
- `PENDING_SPEC_AMENDMENTS.md`: the LE-01 amendment and the December 9 generalized counterpart comparison.
- The consolidated December 9 corrections assignment.
- The December 14 architecture investigation and the December 14 evidence package.
- `AGENTS.md` → Implementation and Acceptance Standards.
- `JD_LANGUAGE_PATTERNS.md` §4 and `LANGUAGE_REQUIREMENT_TRACEABILITY.md`.

**Authoritative documents verified in the repository:**
- Core AI Framework PRD v1.21 and Core Platform TDD v1.24.
- CS AI Assistant PRD v1.18 and CS Assistant TDD v1.18.
- Semantic Evaluation Implementation Playbook v1.4.

**How K1–K8 shape P1:**

| Decision | Effect on the verification design |
|---|---|
| K1 | The suite targets mechanisms R1–R8, not phrases. Each construct family exercises one mechanism class across many wordings (§E). |
| K2 | **Representation:** the projection reads the proposed `/5` fields (§J.2) and never invents a missing field. A `/4` condition projects to scope `UNESTABLISHED`.<br>**Fingerprints:** the equivalence and contrast properties encode the K2 rule (material semantic identity, not wording).<br>**Historical facts:** a pin protects stored facts (§J.3). |
| K3 | **No section-only rules:** section placement is evidence, not an exclusion rule. Explicit requirements are generated in the intro, the company paragraph and the hiring-process section (CTX). Incidental mentions are generated inside the requirements list (INC).<br>**Ambiguity:** genuinely ambiguous wording is specified with all its plausible readings (AMB, SHL post-list scale). Unnamed languages must not disappear (UNR, BIL unnamed).<br>**Bilingual:** a material bilingual difference is Needs Review even when both versions are compatible. |
| K4 | **Oracle:** compares each level alternative independently: MET if any is met, UNMET only if all are unmet, otherwise UNCERTAIN.<br>**Coverage:** the ALT family. |
| K5 | **Disclosed posting:** only the Qevlar posting is used as new real evidence. The 12 ID-only disclosures, the omitted path rows, the overlap map and the K-12 posting are not used or reconstructed.<br>**Scope exclusions:** there is no education-specific construct. The generalized incidental class covers market, nationality, team, product, benefits, legal, subsidiary, working-language, programming and EEO references. |
| K6 | **Independence and sources:** the oracle is independent of production (§D.1). Generators are written from natural posting wording, not from production lexicons. Ambiguity is tested as ambiguity.<br>**Equivalence:** reordering is equivalent only where it keeps the scope. Moving an item between a requirements section and a preferences section is a contrast, not an equivalence (the STR groups). |
| K7 | **Coverage, not a whitelist:** every construct family is a minimum coverage requirement. Each realisation carries one exact expected outcome.<br>**No safe fallback:** there is no "unfamiliar, so Review is acceptable" tier. Wording whose meaning a careful reader establishes must be read exactly. |
| K8 | **Branches:** all P1 work is on a local branch from candidate A. The same infrastructure applies unchanged to candidate B, because it touches no WP0/WP1 code. |

## C. Evidence package review, provenance and disclosure boundaries

**Package:** `Language_Reader_Restructuring_Evidence_2026-12-14.md`, read in full.

**The Qevlar AI posting (`cc86a16b-6cb6-450f-8aef-5e28fcb5375f`):**
- **Text:** the full retained description, now `tests/fixtures/real-evidence/language/requirements/disclosed/cc86a16b-qevlar.json`. Its SHA-256 `3dc219161bd9a2f3ab9e3ecc44b985ac72ff56b8fe2cda4131c8520673020d2c` matches the package; the test re-verifies it.
- **Provenance limitations, recorded and not inferred:**
  - capture source, original URL and capture metadata are not in the snapshot;
  - the structured Company record could not be checked;
  - the company is named only as it appears in the text.
- **Disclosure status:** every statement in this posting is disclosed. None is treated as unseen evidence.

**The other 12 record IDs:** ID-only disclosures. Their text was not requested or reconstructed, and they are not test evidence.

**Diagnostic rows (14 scope, 6 projection, 24 path):**
- **Use:** they are mapped to construct families (§E.3) to show coverage.
- **Limitation:** their exact probe wording is not in the package (only keys and outputs). Where wording is given in the Codex report (the nested probes, G2, G6, G7), it is used verbatim (`origin: codex-dec14`). Otherwise the construct family covers the class with independently written wording.

**Excluded by Alex:** the K-12 curriculum posting and education-specific coverage.

**Held-out evidence for Codex:**
- **Held back:** the withheld descriptions, the eight omitted path rows and the private overlap map stay with Codex. They were not requested.
- **The "59 unmatched texts":** these are not treated as 59 undisclosed postings. Their count is Codex's to state.

**Approved deferral that stands:** no complete real bilingual posting is retained (rev 2.1 §8.4). Bilingual verification is synthetic and labelled so.

## D. Independent oracle and specification traceability

### D.1 Oracle (`tests/support/language-oracle/`)

**`spec.ts`: the semantic specification model.**
- Leaves hold language, strength, level alternatives, modality and condition scope.
- Groups are `all` / `any`, nested freely.
- An `unresolved` node holds the materially plausible readings, or none for an unnamed language.
- Canonical semantic identity: order-insensitive, flattens nested same-operator groups, collapses single-member groups. This is the K2/K6 notion of "same meaning".
- Profile model and the discriminating profile matrix:
  - users meeting all, some or none of the requirements;
  - native users and users at C2, C1, B2 and B1;
  - written-only and spoken-only strength;
  - English-less and non-native-English users where English is required.

**`evaluate.ts`: the reference evaluator.**
- **§5.3 comparison:** an explicit hand-derived table for every requirement level the suite uses, against every user level. It is not computed from the §5.2 intervals in code; the derivation is written beside the table. It reproduces all of the plan's validated examples (`tests/unit/language-oracle.test.ts`).
- **Comparison rules:** modality per §5.3 (BOTH = written ALL_OF spoken); K4 alternatives; conditions with UNDETERMINED applicability.
- **§5.4 recursion:** ANY_OF and ALL_OF conclusive rules; unresolved readings decided only when every reading agrees.
- **§6.2 outcome:** an outcome and a reason class.
- **Complete parallel versions (LE-01, generalized; K3):**
  - per-language mandatory/strength/level/modality/condition comparison;
  - one-of versus all-of relationships between mandatory pairs;
  - a disputed requirement masked to uncertainty, so it never rejects on its own;
  - unresolved content is material only when a plausible reading changes the outcome;
  - differences only between non-mandatory classes are immaterial.

**Independence (K6).**
- **Import rule:** `spec.ts`, `evaluate.ts`, `documents.ts`, `english.ts`, `foreign.ts` and `legacy-profiles.ts` import no production code. A unit test enforces this.
- **Where production is touched:** only `sut.ts` (the adapter), `harness.ts` (assertions) and `record-legacy-pin.ts` (pin tooling).
- **Production entry points used:**
  - `readLanguageFacts` → `languageEligibility`;
  - `languageFingerprintComponent`, the exact component the triage service hashes.

### D.2 Requirement-to-verification matrix

**Status values in this table** are the P1 baseline at `e21a711`. FAIL marks the restructuring's targets.

Rows B1–B14 of `LANGUAGE_REQUIREMENT_TRACEABILITY.md` stay valid as existing evidence. This matrix adds the oracle-driven coverage the restructuring must satisfy.

| ID | Governing reference | Required behaviour | Construct classes / interactions | Expected representation | Eligibility | Bilingual | Fingerprint relation | Evidence | Test → assertion | Baseline |
|---|---|---|---|---|---|---|---|---|---|---|
| REQ-STR | rev 2.1 §3.3 Mandatory, Preferred/optional, Explicitly unnecessary | Every strength class read for its own language | cue phrasings × layouts × 3 languages; cue overrides heading | leaf strength | §5.4 NA for non-required | — | strength change → different | S (generated) | `generated.test.ts` [STR/*] eligibility, representation | FAIL 6/12 cases (bare list items dropped; "You will need X"; "X is not a requirement" → uncertain) |
| REQ-SECTION | §3.3 heading defaults; Dec 9 amendment section strength; K3 | Section supplies default strength; explicit cue overrides; placement elsewhere never decisive alone | requirements/preference headings (6/3 variants), interleaved items, "•", unmarked lists | as REQ-STR | as REQ-STR | — | moving requirements → preferences: different | S | [STR/*], [MIX/*] | FAIL: a one-word item ("- German") yields nothing; "What you'll bring" → AMBIGUOUS_STRENGTH |
| REQ-LEVEL | §5.1–§5.3 | Scale, native category, employer terms per member | CEFR B2/B2+/C1, native, fluent, conversational, business, excellent, near-native, basic, unspecified × placements | leaf level set | §5.3 table | — | level change → different | S | [LVL/*] | FAIL 5/12 cases pass |
| REQ-LEVEL-NATURAL | K7; JD_LANGUAGE_PATTERNS §4 (no real CEFR in requirement-bearing postings) | Natural employer terms recognised without standardised scales | "at a conversational level", "at business level", "as your native language", "at a minimum of C1" | as REQ-LEVEL | as REQ-LEVEL | — | — | S + R (RS01–RS12) | [LVL/*]; `language-requirements-real.test.ts` | FAIL (placements outside the adjective position become uncertain or are lost) |
| REQ-LEVEL-ALT | K4 | Level alternatives preserved and compared independently | native or near-native; native or fluent; "must be native or fluent" | level set {a,b} | MET any / UNMET all | — | {native} vs {native, fluent} → different | S + codex-dec14 | [ALT/*] | FAIL 1/5 (single value kept; "must be" → uncertain) |
| REQ-MODALITY | §3.3 per-language modality; §5.3 | written, spoken, both; prefix, suffix, set-off; with levels | 9 cases | leaf modality | BOTH = ALL_OF | — | modality change → different | S + codex-dec14 (G6) | [MOD/*] | FAIL 2/9 |
| REQ-LOGIC | §3.3 Simultaneous/alternatives | and / or / both…and / either…or / as well as / together with / at least one of / one of | 2- and 3-member lists × 4 language triples | ALL/ANY | §5.4 | — | operator change → different | S | [GRP/*] | FAIL (passing: plain and/or, both, either, "at least one of … is required", "together with" for two members; failing: "You will need …", "We require …", "along with", "plus", cue-less list items) |
| REQ-NESTING | §3.3 nested; Dec 14 nested findings | ALL(a,ANY(b,c)), ANY(a,ALL(b,c)), ALL(ANY(a,b),c) in natural wording | 3 shapes × 4 triples + 3 verbatim Codex probes | nested tree | §5.4 | — | shape change → different | S + codex-dec14 | [GRP/coordination-*] | FAIL (all three Codex probes reproduce) |
| REQ-SCOPE | Dec 9 amendment shared level/modality; R1 | Shared and distributed levels/modality; own modifiers not inherited; mixed strengths in one statement or list | "Fluent X and Y", "both at B2", ", spoken and written,", parentheticals, "and ideally" | per-leaf | §5.4 | — | — | S + investigation-dec14 + R (Qevlar) | [SHL/*], [MIX/*], [REAL/*] | FAIL 2/5 SHL, 0/5 MIX, Qevlar FAIL |
| REQ-NEGATION | §3.3 Explicitly unnecessary | Negation scoped to its own language and clause | "X is required, but Y is not"; "Y is not required, but X is" | NOT_REQUIRED leaf | NA | — | — | S + investigation-dec14 | [MIX/*] | FAIL (the second form drops the English requirement: false compatibility) |
| REQ-CONDITION | §3.3 Conditional assignment; §5.4; K2 condition scope | Conditional requirement kept with its scope | if / should you / when assigned; 4 scopes | condition scope key | MET stays, else condition-unresolved | scope change → DIFFERS | scope change → different | S + plan-6.4 | [CND/*], [POL/german-one-of-markets] | FAIL: scope not represented (all), "Should you be assigned … will be required" → uncertain; cross-clause condition missed → false REJECT |
| REQ-CONTEXT | K3; §3.3 role working language, customer-facing duty | Explicit requirement outside the qualifications list; duty in a language; speaker population | intro, company, hiring process, duties | REQUIRED leaf | — | — | — | S | [CTX/*] | PASS 4/4 |
| REQ-R3 | §3.3 [R3]; §6.4 rows | The six approved R3 controls plus the §6.4 English rows | 22 policy rows | — | §6.4 outcomes | — | — | plan-6.4 | [POL/*]; existing R3 tests | 20/22 (local language → COMPATIBLE; cross-clause condition → REJECT) |
| REQ-INCIDENTAL | §3.3 Geography/nationality; K3 | Incidental mentions never create requirements, in any section | 11 classes × 1–3 placements × 3 language sets | none | COMPATIBLE for all | — | — | S | [INC/*] | FAIL 9/11 (nationality-of-customers → false REQUIRED; benefits language classes → uncertainty) |
| REQ-UNCERTAINTY / REQ-FAIL-CLOSED | §3.3 Ambiguous/unparsed; K3 | Plausible but unestablished requirements never disappear; ambiguity keeps every reading | unnamed language ×3; mixed and/or; post-list scale | UNCERTAIN | §5.4 readings | unnamed → UNRESOLVED | — | S + plan-6.4 | [UNR/*], [AMB/*], [SHL/post-list] | FAIL UNR (dropped); AMB and post-list PASS |
| REQ-BILINGUAL | LE-01 amendment (generalized); K3 | Equivalent / material / unresolved / immaterial, language by language | 25 cases × fr, de, es, pt | — | DIFFERS → Review, never Reject alone | 4 states | reordered counterpart: same | S + codex-dec14 | `bilingual.test.ts` | FAIL 6/25 + reorder fingerprint |
| REQ-FP-EQUIV | rev 2.1 §3.6; LE-02; K2 | Same meaning → same fingerprint across wording, layout, order | every unambiguous case with ≥2 realisations | — | — | — | equal | S | [*] equivalence | FAIL widely (reader inconsistency plus `basis`/positional groups in the projection) |
| REQ-FP-CONTRAST | §3.6; K2 | Different meaning → different fingerprint | 24 contrast groups | — | — | — | different | S | [contrast] | FAIL 6/24 (all "representation collapse": condition scope, nesting, set-off modality) |
| REQ-FP-INVARIANT | §3.6 no churn | Incidental additions change no outcome; unnamed additions no fingerprint | 3 additions × every case | unchanged | unchanged | — | equal (unnamed) | S | [*] invariance-* | unnamed PASS 100%; company-named PASS 100%; benefits-named FAIL 100% |
| REQ-FP-LEGACY | K2 reassessment contract | Stored facts: no blanket invalidation; outcome changes only with a fingerprint change | 493 stored `/4` fact sets | — | pinned | — | pinned / scoped | P (pin) | `legacy-compatibility.test.ts` | PASS (baseline by construction) |
| REQ-PATH | rev 2.1 §7; correction F | Same facts and outcome on all 8 paths | 17 sampled realisations × 15 path variants | — | — | — | — | S | `paths.test.ts` | PASS 17/17 |
| REQ-REAL | AGENTS.md three layers; K5 | Disclosed real posting read correctly in full context | Qevlar posting | en REQUIRED fluent, fr PREFERRED | §5.3 | — | — | R | `real-evidence.test.ts` | FAIL (both preferred; a profile without English is COMPATIBLE) |

**Evidence classes:**
- **R:** original real job description.
- **S:** independently constructed synthetic case.
- **P:** pinned historical facts.
- **codex-dec14, investigation-dec14, plan-6.4:** the verbatim wording source of the case.

**Out of scope:** detector requirements (D1–D6). They remain independently passed and are not re-verified here.

## E. Generalized coverage and generation methodology

### E.1 Method

- **Cases:** each case is a semantic spec plus natural realisations placed into a complete posting (`documents.ts`). Realisations vary structure as well as language names:
  - sentence form;
  - cue position;
  - list, prose and intro placement;
  - heading variants;
  - interleaved non-language items;
  - unmarked and "•" lists.
- **Determinism:** generation is fixed, with no randomness. The same commit gives the same corpus.
- **Source of wording:** realisations are written per construct from natural posting wording. They are deliberately not drawn from the production lexicons (K6). Wording a careful reader cannot settle is specified as `unresolved` with its readings (K3).
- **Avoided on purpose:** "speak X" outside modality tests. The specification does not establish whether "speak" restricts modality, so cases using it (one Codex probe and one plan row) assert eligibility only. That does not change any outcome with unspecified levels.
- **Profiles:** every realisation is checked against the case's profile matrix (§D.1).

### E.2 Size (deterministic)

| Family | Cases | Realisations | Profile evaluations |
|---|---|---|---|
| STR strength and section | 12 | 78 | 624 |
| LVL levels (scale, native, natural terms) | 12 | 86 | 750 |
| ALT level alternatives | 5 | 19 | 144 |
| MOD modality | 9 | 27 | 243 |
| GRP coordination and nesting | 31 | 131 | 2,662 |
| SHL shared and distributed levels/modality | 5 | 10 | 142 |
| MIX mixed strength and negation | 5 | 20 | 296 |
| CND conditions | 6 | 16 | 144 |
| CTX context and duties | 4 | 8 | 69 |
| INC incidental references | 11 | 33 | 99 |
| UNR unnamed languages | 1 | 3 | 6 |
| AMB ambiguous coordination | 2 | 2 | 48 |
| POL §6.4 outcome rows | 22 | 22 | 22 |
| BIL complete parallel versions (fr 26, de 26, es 26, pt 12) | 25 | 90 | 962 |
| REAL Qevlar | 1 | 1 | 6 |
| PATH capture parity | 17 sampled | 17 × 15 path variants | — |
| LEGACY pin | — | 493 stored fact sets | 1,972 |

Case origins: 109 generated, 16 verbatim from the December 14 Codex report, 3 from the December 14 investigation, 22 from the plan's §6.4 table.

### E.3 Coverage of the disclosed December 14 diagnostics

| Disclosed row | Covered by |
|---|---|
| scope: between-clause OR vs AND (both rows) | BIL.differs.all-vs-any-between-clauses |
| scope: condition content differs | BIL.differs.condition-scope; CND contrast |
| scope: foreign "local language" unrecognized | BIL.unresolved.unnamed-language |
| scope: OR-AND English qualifying | CDX.nested.either-or-both |
| scope: explicit native-fluent choice | ALT.*.native\|fluent |
| scope: plus grammar control | LVL.es.B2+ |
| scope: equivalent list natural; plain fluent | SHL.fluent-pre-list; LVL fluent |
| scope: not a spoken language | not reconstructed (wording not disclosed); modality class covered by MOD |
| scope: benefits false cue | INC.benefits-classes; invariance-named-benefits |
| scope: genuine section break | STR section realisations; MIX section realisations |
| scope: shared explicit scale | SHL.both-at-B2 |
| scope: known conditional scope | CND |
| projection: mandatory→essential; conversational→fluent; proficiency changed; confirmed permutation | existing LE-02 tests (retained); REQ-FP-EQUIV and REQ-FP-CONTRAST |
| projection: French clauses reversed | BIL.equivalent.reordered (fingerprint) |
| projection: different French condition scopes | BIL.differs.condition-scope; CND contrast |
| paths: 24 disclosed rows | `paths.test.ts` (generated sample) and the existing `language-path-parity.test.ts` |

## F. Real evidence and approved limitations

- **Layer 1 (real), retained:** RS01–RS12 and RN01–RN08 keep their provenance and assertions in `tests/unit/language-requirements-real.test.ts`, unchanged. All 33 tests pass at `e21a711`.
- **Added: the Qevlar posting, read in full.** The suite asserts:
  - the text is byte-identical to the disclosed text;
  - the posting is English (accepted-language facts stay separate from professional proficiency);
  - the representation is exactly {English REQUIRED fluent, French PREFERRED}, with no other requirement from markets, customers or offices;
  - outcomes for six profiles: native English → Compatible; English C1 → Review; English B2 → Reject; no English → Reject.
- **Qevlar at baseline (established):**
  - both languages are read as PREFERRED fluent inside an UNCERTAIN node;
  - the profile without English is COMPATIBLE, C1 English is COMPATIBLE and B2 English is COMPATIBLE.
- **Approved limitations that stand:**
  - no complete real bilingual posting (§8.4 deferral);
  - mixed nesting, optional and not-required statements, and most conditional assignments have no real example. They are verified synthetically (not a defect; the synthetic tests must pass).
- **Held-out evidence:** none used. Layer 3 stays with Codex (§M).

## G. Metamorphic properties and expected outcomes

| Property | Definition | Oracle role |
|---|---|---|
| eligibility | every realisation × profile gives the oracle outcome; REVIEW and REJECT also need the oracle's reason class (unmet, ambiguous, condition-unresolved) where the spec establishes it | decides every outcome |
| representation | projected production expression ≡ spec (canonical identity), for unambiguous specs | defines identity |
| equivalence | all realisations of one unambiguous spec → one fingerprint | — |
| invariance-unnamed | adding text that names no language → same outcome, same representation, same fingerprint | — |
| invariance-named-company / -benefits | adding a product sentence or a benefits item naming languages → same outcome and representation; the fingerprint may change (notes and mentions are approved inputs) | — |
| contrast | two cases in a group with different identity → different fingerprints; a failure is labelled *representation collapse* (the reader read both alike) or *fingerprint collapse* (the representation differs but the hash does not) | identity decides which pairs must differ |
| bilingual | outcome and counterpart state per realisation × profile; reordered equivalent counterparts → one fingerprint | DIFFERS / UNRESOLVED / IMMATERIAL / EQUIVALENT |
| paths | same projection and outcome on all 8 paths (15 variants) | — |
| legacy | §J.3 | — |

**When a fingerprint change must not change eligibility:** the oracle decides this for every profile. Examples:
- A condition scope change (DACH → Swiss) must change the fingerprint but not the outcome.
- A strength change from preferred to optional must change the fingerprint but no outcome.
- A level change from C1 to B2 changes the outcome only for the profiles §5.3 distinguishes.

## H. Baseline execution at `e21a711`

**Command:** `ORACLE_DETAIL=<file> pnpm test:language-oracle --reporter=json --outputFile=<file>`

**Result:** 651 checks, 332 pass, 319 fail. The oracle self-test passes 36/36. The per-check log is the baseline artifact (§K).

**Realisation level** (eligibility and representation, English cases): 268 of 455 realisations pass. By family:

| Family | Pass / total realisations |
|---|---|
| STR | 63/78 |
| LVL | 70/86 |
| ALT | 1/19 |
| MOD | 16/27 |
| GRP | 48/131 |
| SHL | 5/10 |
| MIX | 7/20 |
| CND | 1/16 (condition scope is never represented; "Should you be assigned …, X will be required" becomes uncertain, giving Review for users who meet the requirement) |
| CTX | 8/8 |
| INC | 27/33 |
| UNR | 0/3 |
| AMB | 2/2 |
| POL | 20/22 |

**Reproduced known defects (established).** Every December 14 finding the suite covers reproduces:
- the three nested probes;
- Qevlar mixed strength;
- set-off modality (G6);
- "both at B2" (G2);
- native or near-native / native or fluent (G7);
- benefits-only language references;
- the interleaved short item (G1, now shown to be general: any one-word language item is lost);
- foreign between-clause OR;
- foreign condition scope;
- foreign unnamed language;
- positional group IDs (reordered counterpart fingerprint);
- condition scope absent from the fingerprint.

**New, reproducible, material findings** (same mechanisms, R1–R5). Each is classified by its effect:

| # | Finding | Effect | Mechanism |
|---|---|---|---|
| N1 | A one-word language list item ("- German", "- Spanish") under any requirements or preference heading yields no requirement, with or without interleaving | false compatibility | R2 / stage-1 heading heuristic |
| N2 | "You will need X…" in every form (single, lists, nesting, levels) yields no requirement | false compatibility | R2 |
| N3 | "German is not required, but English is." drops the English requirement | false compatibility | R1 (negation scope) |
| N4 | "Experience working with German enterprise customers" creates a mandatory German requirement, contrary to §3.3 Geography/nationality | false rejection | R2 |
| N5 | Bilingual: Spanish/Portuguese plural strength ("Inglés y alemán obligatorios") is not read as a strength, so a counterpart requiring an extra language is missed | false compatibility | R5 / foreign lexicon inflection |
| N6 | Bilingual: German "Schriftliches Deutsch" (written) is not read, so a modality discrepancy is missed and the posting is rejected on the English version alone | false rejection | R5 |
| N7 | Bilingual: German "in Wort und Schrift" (written and spoken) is read as written only, giving a spurious discrepancy | false review (conservative) | foreign lexicon |
| N8 | "You may be assigned to one of several markets; for the DACH market, German is required." is read as unconditional, against the §6.4 row (Review) | false rejection | R1 (condition across clauses) |
| N9 | Several natural phrasings become uncertain instead of being read: "X is not a requirement", "We require X and Y", "X as your native language", "X at a conversational level is …", "X at business level is …", "Should you be assigned …, X will be required", "X, written and spoken, is …", the "What you'll bring" heading | false review (conservative) | R1 / R2 / lexicon |

**Distinguished from defects:**
- **Defensible conservative uncertainty, not counted as defects:** the post-list scale ("English and German at C1 level") and unmarked "and/or" mixes. The oracle specifies both readings, and production passes them.
- **Test-design problems found and corrected before this baseline:**
  - an ambiguous product sentence ("support customers using our product in German …" can be read as a duty medium) was rewritten;
  - the unnatural German "in Schriftform" was replaced by "Schriftliches Deutsch";
  - fingerprint equivalence across incidental cases that name different languages was wrongly asserted, because notes and mentions are approved inputs. It is now disabled for the INC family.
- **Environment:** none affected the suite. It needs no database and no network.

**Discrepancies between the specification and the test expectations:** none open. The proposed choices are listed in §L.

## I. Fixed acceptance gate for P2–P8 and regression boundaries

### I.1 Semantic gate (binding at P8)

1. **Oracle suite:** `pnpm test:language-oracle` passes with zero failing checks in every construct class (§E.2). It is reported per class, never as an aggregate count. At P8 the suite moves into the default unit run (`vitest.config.ts` include) so it stays binding.
2. **Oracle self-test:** `tests/unit/language-oracle.test.ts` passes unchanged. Any oracle change needs Codex's review, recorded in HANDOFFS.
3. **December 14 defects:** every in-scope reproducible defect and N1–N9 pass in their classes. The excluded education posting is not a case.
4. **Real evidence:** Qevlar passes in full context, and RS01–RS12 and RN01–RN08 still pass.
5. **No false certainty:** no realisation the oracle marks ambiguous or unresolved reaches a confident outcome that an oracle reading contradicts. This is enforced by the eligibility property over the AMB, UNR, SHL-post-list and BIL-unresolved classes.
6. **Review-rate measurement (reported, not a target):**
   - on the retained real corpus: postings whose outcome becomes Review through UNCERTAIN or UNRESOLVED nodes, before and after;
   - on the generated corpus: realisations Review, by class.

### I.2 Compatibility and product behaviour

- **Historical facts:** the legacy pin (§J.3) passes. Historical `/2`–`/4` facts and confirmed facts stay readable, with nothing invented.
- **Alternatives and condition scope through consumers:**
  - proficiency alternatives and condition scope reach eligibility, comparison, fingerprint, the opportunity page and the confirmation dialog;
  - P7 adds UI unit tests and the existing language browser flow.
- **Fingerprints:**
  - equivalence and contrast properties pass;
  - at P8 a production-service integration test (`tests/integration/language-fingerprint.test.ts`, extended) re-runs one equivalence and one contrast pair per construct family through `createPreEvaluatorTriageService` on the test database.
- **Capture paths:** all eight paths consistent (`paths.test.ts`, `language-path-parity.test.ts`).
- **Mode B:** `tests/integration/language-mode-b-batch.test.ts` keeps 25 unique reads and zero semantic attempts. Outcome changes are allowed only where intended and classified.

### I.3 P8 regression plan

| Boundary | Check | Scope |
|---|---|---|
| Oracle and real evidence | `pnpm test:language-oracle`; `language-requirements-real.test.ts` | full |
| LV2 detector gate | `language-detection-lv2.test.ts` (77 tests); detector code unchanged by diff | rerun only |
| Eligibility and bilingual | `language-eligibility.test.ts`, `language-bilingual.test.ts`, `language-requirements*.test.ts` | full |
| Fingerprint and staleness | unit and integration `language-fingerprint.test.ts`, extended (§I.2) | full |
| Confirmed facts, UI, browser | confirmed-fact unit tests; `language-profile-ui.test.tsx`; `pnpm test:e2e --project=language-eligibility` | full |
| Capture paths | `language-path-parity.test.ts`; `paths.test.ts` | full |
| Mode B | `language-mode-b-batch.test.ts` | rerun |
| Differential | `pnpm normalization:differential` against `d876351` and against `e21a711`. Every changed record classified as reader version only or as an intended change citing a class or N-finding; zero unintended | full |
| Normalization baselines | re-recorded only with each changed entry classified (reader `/5` and intended changes) | full |
| Frozen evaluator | `evaluator-subject-regression.test.ts`: 38/38 at A, 36/36 at B (exactly the two Adzuna exclusions); populated-profile boundary test | rerun |
| Static and build | `pnpm typecheck`, `pnpm lint`, `pnpm prisma:validate`, application and extension builds; full unit and integration suites | full |
| Repository | Word and Archive objects unchanged; WP0/WP1 only on B; WP2–WP6 absent from both | check |

**Not reopened:** evaluator semantic quality, detector investigations, documentation preservation beyond the object check.

## J. Historical compatibility, fingerprint and rules-version strategy

### J.1 What stays

- `languageEligibilityRulesVersion` is **not** bumped globally.
- `customerSuccessTriageRulesVersion` is unchanged.
- No migration (K2).

### J.2 Proposed `/5` additive contract (for Codex review; implemented in P3–P6)

**Leaf (additive fields):**
- `proficiencyAlternatives?: Proficiency[]`, in addition to the existing `proficiency`. The set is {proficiency, …alternatives}.
- `condition.scope?: { kind: "ASSIGNMENT" | "DUTY_SCOPE" | "OTHER"; target: string }`. `target` is a canonical key from a bounded target lexicon (regions, countries, account or segment types, speaker populations), for example `region:dach`. When the target is not recognised: `UNESTABLISHED:<normalized content words of the condition clause>`, as lower-case, de-duplicated sorted content tokens. This keeps materially different unknown conditions distinct while ignoring order, articles and inflection (K2).
- A leaf for an unnamed language: `language: "und"` with `unknownLanguage: true`. It is evaluated as UNCERTAIN on a mandatory path.
- An UNCERTAIN node may hold an `unresolved: ("STRENGTH" | "LEVEL" | "MODALITY" | "CONDITION" | "GROUPING" | "LANGUAGE")[]` list, so every dimension can be unresolved.

**Counterpart:**
- The foreign reader writes the same node schema (`expression` per counterpart) instead of associations.
- Group identity is content-addressed: canonical child identity, never a position.

**Reader and confirmed facts:**
- Reader `language-requirements/5` joins the reader enum. `/2`–`/4` stay valid.
- The confirmed-fact expression schema accepts the same additive fields. Existing confirmations stay valid.

### J.3 Versioning and fingerprint behaviour that preserves the reassessment contract (K2)

1. **Fingerprints by fact version.**
   - Facts written by reader `/5` are fingerprinted from a semantic canonical projection of the shared representation (identity as in §D.1: unordered members, no positional IDs, condition scope keys, level sets). `basis`, evidence, `stated`, `text` and mentions are not inputs. Notes keep the approved `{kind, language}`.
   - Stored `/2`–`/4` facts keep the exact current projection, byte for byte.
   - Re-normalization never happens on its own. A legacy fact becomes `/5` only on a legitimate re-observation, a normal operation under the approved X1(a) rule, which may re-triage.
2. **Scoped semantic-input change instead of a global rules bump.**
   - The only stored facts whose evaluation changes under P5 are legacy facts with a complete counterpart (`uninterpreted[].counterpartOf`), because comparison semantics change.
   - For those, and only those, the language component gains `comparison: "language-comparison/5"`. Their assessments become stale through the existing staleness check and refresh through the existing profile-save, worker and detail-page paths.
   - All other legacy facts, unassessed opportunities (no language component at all) and non-language components keep byte-identical fingerprints.
3. **Enforcement:** `legacy-compatibility.test.ts` replays the 493 pinned `/4` fact sets recorded at `e21a711`:
   - **No counterpart:** fingerprint and outcomes must be identical.
   - **With a counterpart:** an outcome may change only together with the fingerprint.
4. **What this rules out:** no backfill, mass renormalization, automatic re-evaluation or paid call. The acceptance database has no language columns, so nothing there changes.

**Hypothesis to confirm in P5:** that legacy facts without a counterpart need no evaluation change. This is true if the only evaluator changes are proficiency alternatives (absent from `/4`) and the IR comparison (counterparts only). The pin test will fail if it is false.

## K. Files, reviewable patch and commands

**Files added or changed** (test infrastructure, evidence, records; no runtime code):
- `tests/support/language-oracle/`:
  - `spec.ts`, `evaluate.ts`: the oracle;
  - `documents.ts`, `english.ts`, `foreign.ts`: realisers and catalogue;
  - `sut.ts`, `harness.ts`: production adapter and assertions;
  - `legacy-profiles.ts`, `record-legacy-pin.ts`: pin tooling.
- `tests/language-oracle/`: `generated.test.ts`, `bilingual.test.ts`, `real-evidence.test.ts`, `paths.test.ts`, `legacy-compatibility.test.ts`.
- `tests/unit/language-oracle.test.ts`: oracle self-test and independence check; in the default unit suite, passing.
- `tests/fixtures/real-evidence/language/requirements/disclosed/cc86a16b-qevlar.json`.
- `tests/fixtures/language-oracle/legacy-pin-e21a711.json.gz`.
- `vitest.language-oracle.config.ts` and the `test:language-oracle` script in `package.json`.
- Records: this document; `IMPLEMENTATION_LEDGER.md`; `HANDOFFS.md`; `CURRENT_PROGRESS.md`.

**Commands:**

```
pnpm test:language-oracle                       # the gate; at e21a711: 651 checks, 332 pass, 319 fail
pnpm exec vitest run tests/unit/language-oracle.test.ts   # oracle self-test: 36/36
ORACLE_DETAIL=/path/outside/repo/detail.jsonl pnpm test:language-oracle   # per-check log
```

**Reviewable patch:** `git format-patch e21a711..p1/language-reader-verification`. Its location is given in the completion report.

## L. Proposed choices for review (not approved policy)

| # | Choice | Why |
|---|---|---|
| L1 | Extended requirement headings ("What you'll bring", "What we're looking for", "Who you are", "Must-haves") default to REQUIRED, like "Requirements" and "Qualifications"; "Bonus points" and "Preferred qualifications" default to PREFERRED | §3.3 lists headings by class; these are the same classes in natural wording (K7). Codex to confirm |
| L2 | Condition scope keys (§J.2), including the `UNESTABLISHED:<content words>` form | K2 requires semantic identity of unresolved conditions without wording churn |
| L3 | The oracle treats "English and German at C1 level" as ambiguous (shared versus last member only) | the Dec 9 amendment says a scale after a list is not shared; the oracle keeps both readings, so it neither forces sharing nor non-sharing |
| L4 | "speak X" is not given a modality by the oracle | not established by the specification; eligibility with unspecified levels is modality-insensitive |
| L5 | `/5` field names in §J.2 | technical contract, K2-approved in principle; names for Codex review |

None of these changes product policy. If Codex or Alex disagrees with one, the oracle changes first, with Codex's review, before P2.

## M. P1 readiness and Codex's verification-design review

**Readiness:** P1 is complete and ready for Codex's focused review. The restructuring is not implemented.

**Review focus (P1 only):**
1. **Oracle fidelity** (`evaluate.ts`, `spec.ts`):
   - the §5.3 table rows;
   - §5.4;
   - K4;
   - the bilingual rules (DIFFERS masking, materiality of unresolved content, immaterial classes).
   Check them against rev 2.1 and the LE-01 amendment, not against production.
2. **Natural-language validity:**
   - sample realisations per family (`english.ts`, `foreign.ts`, foreign wording in fr, de, es, pt);
   - confirm each realisation means its spec, and that the ambiguous ones are specified as ambiguous.
3. **Coverage sufficiency** against §D.2 and the December 14 diagnostics (§E.3). Missing classes within approved scope only.
4. **Property definitions** (§G), especially which fingerprint changes are required or forbidden (K2, K6), and the legacy pin rule (§J.3).
5. **Proposed choices L1–L5.**
6. **Independent check:** Codex keeps its held-out real evidence and constructs its own variations at P8 acceptance.

**Not requested now:**
- re-running the detector gate, the evaluator comparisons, browser flows or documentation preservation;
- reviewing production code. No production code changed in P1.

## N. Approved Claude–Codex workflow (Alex, December 15, 2026)

These rules supplement the Implementation and Acceptance Standards. They are recorded here and in `IMPLEMENTATION_LEDGER.md`, and proposed for `AGENTS.md` in the authorized documentation update.

- **Roles:**
  - Claude is the primary architecture, implementation, comprehensive testing, documentation and repository maintenance agent.
  - Codex performs targeted independent verification at significant, high-risk milestones and the necessary local operations.
- **Scope of verification:**
  - Independent verification assesses approved requirements and acceptance criteria. It does not introduce new ones.
  - A finding becomes an acceptance blocker only when it is reproducible, materially relevant and in scope.
- **Disagreements and changes:**
  - Agent disagreements are resolved through specifications, reproducible evidence and actual product behaviour.
  - Architectural preference alone does not justify replacing a functioning, compliant implementation.
- **Repeat audits:** previously verified functionality is not audited again unless affected by later changes or required by a regression safeguard.
- **Blockers:** safely handled unusual inputs and approved limitations are not automatically acceptance blockers.
- **Implementation:**
  - Correct systemic mechanisms, not individual posting examples.
  - Keep reusable, industry-independent core functionality, and configurable career-specific behaviour.
- **Closure and scope:**
  - Once the approved acceptance criteria are met, the workstream closes.
  - Scope expansions require explicit approval.

**For this workstream:**
- Codex reviews P1, then performs focused independent acceptance after P8.
- There are no routine Codex handoffs between P2 and P8.
