# Language Requirement Reader: P1 Verification Design and Baseline

> **Final status (December 18, 2026):** the language eligibility implementation verified against this gate and its later revisions was **accepted** by Alex (A `fd7979b`, B `bb9f63a`; `LANGUAGE_READER_RESTRUCTURING_P2_P8.md` §17). This design is kept as history.
>
> **Status (December 15, 2026):** P1 revision 3 was **accepted and closed** by Alex and ChatGPT and is the binding acceptance gate. P2–P8 are implemented and verified against this gate without any change to it; see `LANGUAGE_READER_RESTRUCTURING_P2_P8.md`. Not yet independently accepted. The status notes below describe P1 as written.
>
> **Policy revision (December 15–16, 2026):** the approved professional language eligibility policy supersedes this design's conditional-applicability expectations (C3 condition identity; unresolved condition scopes; conditional rows of §6.4). Conditions no longer decide eligibility, comparison or fingerprints. The oracle changed only there; see `LANGUAGE_READER_RESTRUCTURING_P2_P8.md` §10.

**Revision 3 (December 15, 2026):** the final targeted corrections after Codex's confirmation of revision 2:
- **Disputes masked per clause:** never per language.
- **Exact LE-01 comparison states:** unresolved content is never EQUIVALENT.
- **Accepted-non-English pathway:** its decision inputs are kept in the fingerprint contract.
- **Scoped legacy invalidation:** reconciled in both directions.

C2 and C3 are closed (revision 2). Earlier commits:
- revision 1: `ba1715b`;
- revision 2: `13046ef`.

**Status:**
- P1 (verification first) for the restructuring approved on December 15 (Option 2 with the fail-closed principle; K1–K8).
- The restructuring itself (P2–P8) is **not implemented and not accepted**.

**Baseline:** candidate A, `claude/language-eligibility-corrections-2026-12-09` at `e21a7117c64eeffbb341a5811f6870417a210bc5` (runtime code `5bbc6ac`).

**P1 holding branch:** `p1/language-reader-verification`, from `e21a711`. It is preserved on the remote with normal fast-forward pushes only.

**How claims are labelled:**
- **Established:** reproduced by the P1 suite at `e21a711`.
- **Specified:** derived from the approved documents in §B.
- **Approved:** decided by Alex (K1–K8, L1–L5).

---

## A. Repository state and isolation

| Reference | SHA | State |
|---|---|---|
| Language-only candidate A | `e21a7117c64eeffbb341a5811f6870417a210bc5` | unchanged; worktree `/home/user/aija-lang` clean |
| Synchronized candidate B | `ed3d11ca8d217078ee4228df82d6eaa017b5c39e` | unchanged; worktree `/home/user/aija-impl` clean |
| `integration/final-evaluator-product` | `20f7b180b0668fb89951e5ae712fff1fb16e4714` | unchanged |
| WP2 holding branch | `cf32ba4f94f900001fe86c56ba44cbf69e8f1552` | unchanged, separate |
| Frozen evaluator | `d87635111a6340490af8bbd18cfacf3cfe3c4ab0` | not touched |
| P1 holding branch | revision 1 `ba1715b579bc7d4ddd80c854c278f772c43415b0`; revision 2 is its direct child | worktree `/home/user/aija-p1` |

- **Runtime code:** no file under `packages/`, `apps/`, `database/` or `domains/` changed in either revision. Everything is test infrastructure, test evidence and records.
- **Main cloud checkout:** `/home/user/ai-career-assistant-platform` and its 82 pre-existing evaluator-patch changes were not touched.

## B. Governing requirements and K1–K8 reconciliation

**Sources read and reconciled:**
- Language Eligibility Implementation Plan rev 2.1: §3.3, §3.6, §5.1–§5.4, §6.1–§6.4, §8.4.
- `PENDING_SPEC_AMENDMENTS.md`: the LE-01 amendment, the generalized counterpart comparison, and the December 9 association rules, including "a scale level after a list is not shared".
- The consolidated December 9 corrections assignment.
- The December 14 investigation and evidence package.
- `AGENTS.md` → Implementation and Acceptance Standards.
- `JD_LANGUAGE_PATTERNS.md` §4 and `LANGUAGE_REQUIREMENT_TRACEABILITY.md`.
- Codex's independent P1 review (December 15).

**Authoritative documents verified:**
- Core AI Framework PRD v1.21 and Core Platform TDD v1.24.
- CS AI Assistant PRD v1.18 and CS Assistant TDD v1.18.
- Semantic Evaluation Implementation Playbook v1.4.

**How K1–K8 shape P1:**

| Decision | Effect on the verification design |
|---|---|
| K1 | The suite targets mechanisms R1–R8 across input classes, not phrases. |
| K2 | **Representation:** the projection reads the proposed `/5` fields and never invents a missing field.<br>**Fingerprints:** equivalence and contrast encode material semantic identity (§J).<br>**Historical facts:** the historical pin compares whole assessments. |
| K3 | **Section placement:** evidence, not exclusion.<br>**Ambiguity:** keeps every reading.<br>**Unresolved content:** never disappears, and is judged in its own group (C1).<br>**Bilingual:** a material difference is Needs Review even when both versions are compatible. |
| K4 | The oracle compares each level alternative independently. |
| K5 | Only the Qevlar posting is new real evidence. ID-only records, withheld rows, the overlap map and the K-12 posting are not used. |
| K6 | **Independence:** the oracle is independent (§D.1). Generators come from natural wording.<br>**Equivalence and contrast:** reordering is equivalent only where it keeps the scope. Moving between differently scoped sections is a contrast. |
| K7 | Every construct family is minimum coverage. Each realisation has one exact expected outcome. |
| K8 | All P1 work is on the separate P1 branch. It touches no WP0/WP1 code, so it applies unchanged to candidate B. |

**L1–L5 (resolved by Alex and ChatGPT, December 15):**
- **L1, approved:** extended natural heading variants supply contextual defaults. Explicit wording overrides them, and incidental references never become requirements by placement alone.
- **L2, corrected:** see C3 and §J.2.
- **L3, corrected:** see C2. The December 9 amendment stands.
- **L4, approved:** bare "speak X" is eligibility-only in the existing unspecified-level examples. Explicit spoken, written and BOTH cues stay distinct. No new modality policy.
- **L5, approved in principle:** the additive `/5` representation. Field names are technical decisions; the semantic distinctions, historical compatibility and confirmed-fact validity are preserved.

## C. Evidence package review, provenance and disclosure boundaries

Unchanged from revision 1.

**The Qevlar AI posting (`cc86a16b-6cb6-450f-8aef-5e28fcb5375f`):**
- **Text:** the full retained description, in `tests/fixtures/real-evidence/language/requirements/disclosed/cc86a16b-qevlar.json`. Its SHA-256 is `3dc219161bd9a2f3ab9e3ecc44b985ac72ff56b8fe2cda4131c8520673020d2c`; Codex confirmed it byte for byte.
- **Provenance limitations, recorded and not inferred:** capture source, URL and capture metadata are missing, and the Company record could not be checked.
- **Disclosure status:** every statement is disclosed. None is unseen evidence.

**Other material from the package:**
- **The other 12 IDs:** ID-only; not used.
- **Diagnostic rows:** mapped to construct families (§E.3). Exact wording is used only where the Codex report gives it.

**Not used:**
- The excluded K-12 posting.
- Withheld descriptions, the omitted path rows and the overlap map, which stay with Codex as held-out evidence.

**Approved deferral:** no complete real bilingual posting is retained (rev 2.1 §8.4). Bilingual verification is synthetic and labelled so.

## D. Independent oracle and specification traceability

### D.1 Oracle (`tests/support/language-oracle/`)

**`spec.ts`: the semantic specification model.**
- Leaves hold language, strength, level alternatives, modality and condition.
- Groups are `all` / `any`, nested freely. `unresolved` nodes hold their plausible readings, or none for an unnamed language.
- **Canonical semantic identity:** order-insensitive; flattens same-operator groups and collapses single members.
- **Condition identity (C3):** kind, negation, whether the scope is established, and the scope.
  - An established scope is a canonical target.
  - An unestablished scope keeps the condition's own clause, normalized for case and punctuation but in its original word order. "The rollout follows the pilot" and "the pilot follows the rollout" are different conditions; nothing is invented.
- **Profiles:** a discriminating matrix covering all, some or none of the requirements met, native and C2–B1 users, written-only and spoken-only strength, and English-less or non-native-English users.

**`evaluate.ts`: the reference evaluator.**
- **§5.3 comparison:** an explicit hand-derived table. Codex confirmed it matches §§5.2–5.3 for every row it represents.
- **Other rules:** modality; K4 alternatives; UNDETERMINED conditions; §5.4 recursion; the §6.2 outcome and reason class.
- **§6.2(a) mention rule (added, C4):** uninterpreted non-English mentions.

**Complete parallel versions, corrected (C1).**
1. **Clause identity.** Every established clause is compared with its own strength, level set, modality and condition scope. Several clauses for one language stay separate: written German C1 and spoken German B2 are two requirements. Exactly matching clauses cancel out, independent of order.
2. **A level stated in one version only** is *unresolved*, not a difference (LE-01 amendment). This keeps the native-speaker control compatible.
3. **Material differences (DIFFERS)** are any of:
   - a remaining mandatory clause with no counterpart (mandatory versus not, level, modality, condition scope);
   - a different one-of versus all-of relationship between the same mandatory clauses.

   **Masking is per clause (revision 3).** The comparison returns the English version's disputed clauses as clause identities. Masking turns exactly those clauses into uncertainty, in their own place in the expression. Every other clause keeps its effect, including another clause for the same language. So:
   - a disputed requirement never rejects on its own;
   - a rejection must be established without relying on any disputed clause;
   - an undisputed unmet requirement still rejects.

   The same clause identity flows from comparison through masking to recursive evaluation, with no language-level aggregation in between.

   A structural difference that neither the clause nor the relationship comparison explains is reported as an oracle error. For AND/OR trees, equal clause multisets with equal pairwise relationships have equal structure, so this cannot occur silently. Revision 2 masked every language in that case instead.
4. **Unresolved content is judged where it stands.**
   - The counterpart is evaluated with its unresolved nodes inside their own groups. An unresolved alternative in a one-of group is no longer turned into an additional simultaneous requirement.
   - Unresolved content is material only when the English version is met (or not applicable) and the counterpart, read that way, is not.
5. **Immaterial:** differences only between preferred, optional, not required and not stated.
6. **The exact LE-01 state contract (revision 3).** Each comparison has exactly one expected state, asserted independently of the outcome:
   - **EQUIVALENT:** only when equivalence is established.
   - **DIFFERS:** a material difference.
   - **UNRESOLVED:** whenever equivalence is not established. This holds even when no Review results; Review follows only when the content is material.
   - **IMMATERIAL:** only for differences between preferred, optional, not required and not stated.

   Revision 2 also accepted IMMATERIAL or EQUIVALENT for unresolved content without effect, so a correct outcome could hide a wrong classification. That allowance is removed.

**Independence (K6).**
- **Import rule:** `spec.ts`, `evaluate.ts`, `documents.ts`, `english.ts`, `foreign.ts` and `legacy-profiles.ts` import no production code; a unit test enforces this.
- **Where production is touched:** only `sut.ts` (adapter), `harness.ts` (assertions) and `record-legacy-pin.ts` (pin tooling).
- **Production entry points used:** `readLanguageFacts` → `languageEligibility`, and `languageFingerprintComponent`, the component the triage service hashes.
- **Self-tests:** `tests/unit/language-oracle.test.ts`, 53 tests in revision 3.
  - **Per-clause masking:** Codex's reproduction now gives REJECT (written B1 fails the agreed written C1 requirement). Spoken B1 against the disputed spoken requirement gives REVIEW. The same rule is checked with conditional clauses, Spanish in a nested group, and one-of versus all-of disputes.
  - **State fidelity:** unresolved-but-compatible cases are UNRESOLVED.
  - **The accepted-non-English rule.**
  - **The reassessment-contract checker in both directions:** a changed comparison behind an unchanged fingerprint and a changed fingerprint for an unchanged assessment are both detected.
- **Revision 2 tests (still included):** They check the oracle against the specification only, including Codex's four reproductions:
  - written C1 + spoken B2 versus written C1 + spoken C1 → DIFFERS (Review);
  - the reordered equivalent clauses → EQUIVALENT;
  - German C1 versus German with no level → UNRESOLVED (native speaker compatible; a C1 speaker Review);
  - English OR an unresolved local language → compatible for a native English speaker. The same unresolved requirement placed as an additional simultaneous requirement stays material.

### D.2 Requirement-to-verification matrix

**Status values** are the revision 2 baseline at `e21a711`. FAIL marks the restructuring's targets.

Rows B1–B14 of `LANGUAGE_REQUIREMENT_TRACEABILITY.md` stay valid as existing evidence.

| ID | Governing reference | Required behaviour | Construct classes / interactions | Expected representation | Eligibility | Bilingual | Fingerprint relation | Evidence | Test → assertion | Baseline (rev 2) |
|---|---|---|---|---|---|---|---|---|---|---|
| REQ-STR | rev 2.1 §3.3 strength classes | Every strength class read for its own language | cue phrasings × layouts × 3 languages; cue overrides heading | leaf strength | §5.4 | — | strength change → different | S | `generated.test.ts` [STR/*] | FAIL 6/12 cases |
| REQ-SECTION | §3.3 heading defaults; Dec 9 amendment; L1 | Section supplies a default; explicit cue overrides; placement alone never creates a requirement | 6 required / 3 preferred headings; interleaved, "•", unmarked lists | as REQ-STR | as REQ-STR | — | requirements → preferences: different | S | [STR/*], [MIX/*] | FAIL (one-word items dropped; "What you'll bring" → ambiguous) |
| REQ-LEVEL / -NATURAL | §5.1–§5.3; K7 | Scale, native and natural employer terms, per member | 12 level cases × placements | level set | §5.3 table | — | level change → different | S + R (RS01–RS12) | [LVL/*] | FAIL 5/12 |
| REQ-LEVEL-ALT | K4 | Alternatives preserved, compared independently | native or near-native; native or fluent | level set | MET any / UNMET all | — | {native} ≠ {native, fluent} | S + codex-dec14 | [ALT/*] | FAIL 1/5 |
| REQ-MODALITY | §3.3; §5.3; L4 | written / spoken / both; prefix, suffix, set-off | 9 cases | modality | BOTH = ALL_OF | — | modality change → different | S + codex-dec14 | [MOD/*] | FAIL 2/9 |
| REQ-LOGIC / -NESTING | §3.3; Dec 14 nested findings | and/or, either/both, as well as, together with, at least one of; three nested shapes | 31 cases × 4 triples + 3 verbatim probes | ALL/ANY tree | §5.4 | — | operator / shape → different | S + codex-dec14 | [GRP/*] | FAIL 0/31 cases fully pass |
| REQ-SCOPE | Dec 9 amendment (shared levels and modality; post-list scale not shared); R1 | Pre-list shared; post-list scale on the last member only; explicit "both/each at"; per-member levels; own modifiers; parentheticals; mixed strengths | SHL 8 cases; MIX 5; Qevlar | per-leaf | §5.4 | — | — | S + investigation-dec14 + R | [SHL/*], [MIX/*], [REAL/*] | SHL 4/8 (post-list, per-member, pre-list, own-modifier pass; explicit distributive and set-off fail); MIX 0/5; Qevlar FAIL |
| REQ-NEGATION | §3.3 Explicitly unnecessary | Negation scoped to its clause | MIX negation cases | NOT_REQUIRED leaf | NA | — | — | S + investigation-dec14 | [MIX/*] | FAIL |
| REQ-CONDITION | §3.3; §5.4 | Conditional requirement kept, with applicability | if / should you / unless; 5 targets | condition (abstract: kind, negation, established) | MET stays, else condition-unresolved | scope change → DIFFERS | — | S + plan-6.4 | [CND/*] | FAIL (scope not represented; "Should you be assigned …" → uncertain; cross-clause condition missed) |
| REQ-CONDITION-IDENTITY | K2; C3 | One stored scope per condition: target, kind, negation, relationship direction; equivalent wordings share it | 7 conditions incl. negated and reversed relations | one-to-one | — | — | different condition → different | S | [CND/condition-scope-identity]; [contrast] CND.de | FAIL (all conditions stored without scope) |
| REQ-CONTEXT / -R3 | K3; §3.3 R3; §6.4 | Explicit requirements anywhere; duties; populations | CTX 4; POL 22 | — | §6.4 | — | — | S + plan-6.4 | [CTX/*], [POL/*] | CTX 4/4; POL 20/22 |
| REQ-INCIDENTAL | §3.3 Geography/nationality; K3; L1 | Incidental mentions never create requirements, in any section | 11 classes × placements × 3 language sets | none | COMPATIBLE | — | — | S | [INC/*] | FAIL 9/11 |
| REQ-UNCERTAINTY | §3.3; K3 | Unnamed languages never disappear; genuinely ambiguous and/or keeps both readings | UNR; AMB | UNCERTAIN | §5.4 readings | unnamed → UNRESOLVED | — | S + plan-6.4 | [UNR/*], [AMB/*] | UNR FAIL; AMB PASS |
| REQ-BILINGUAL | LE-01 amendment (generalized); K3; C1; revision 3 | Clause-level comparison; disputes masked per clause; undisputed requirements keep their effect; one-of / all-of; a level in one version only is unresolved; unresolved content judged in its group; exactly one state per comparison | 36 cases × fr, de, es, pt (incl. undisputed-beside-disputed in conditions and groups) | — | DIFFERS → Review unless an undisputed requirement is unmet; never Reject on a disputed clause | exact state | reordered counterpart: same; DIFFERS vs UNRESOLVED at the same outcome: different | S + codex-dec14 | `bilingual.test.ts` (status and exact state, each asserted) | FAIL 20/36 cases; same-outcome contrast PASS; reorder 1/2 |
| REQ-FP-EQUIV | §3.6; LE-02; K2 | Same meaning → same fingerprint (wording, layout, order) | every unambiguous case with ≥2 realisations | — | — | — | equal | S | [*] equivalence | FAIL 17/87 |
| REQ-FP-CONTRAST | §3.6; K2 | Different meaning → different fingerprint, even with the same outcome | 25 groups + bilingual same-outcome pair | — | — | — | different | S | [contrast] | FAIL 19/25 (all "representation collapse") |
| REQ-FP-INVARIANT | §3.6; C4 | Genuinely incidental additions (unnamed text, product languages, benefits classes) change no representation, outcome or fingerprint in an English-only posting | 3 additions × 98 cases | unchanged | unchanged | — | equal | S | [*] invariance-* | unnamed 98/98; named-company 0/98; named-benefits 0/98 |
| REQ-FP-INPUTS | §3.6; §6.2(a) and §6.2 accepted non-English versions; C4; revision 3 | On every pathway that reads them, mentions in uninterpreted non-English content are decision inputs: adding one changes the outcome and the fingerprint; naming another language changes the fingerprint at the same outcome; rewording does not change the requirement fingerprint | partial / non-counterpart: 3 bases × fr, de, es; accepted-non-English-only: single-language and bilingual (English not accepted) × fr, de, es | — | §6.2(a); §6.2 accepted non-English | — | different / equal | S | `fingerprint-inputs.test.ts` | partial 9/9; accepted-non-English: single-language 3/3, bilingual 0/3 (rewording churn from the `/4` counterpart statements: a P6 target) |
| REQ-FP-LEGACY | K2 reassessment contract; revision 3 | **No counterpart:** assessment and fingerprint unchanged.<br>**Complete counterpart:** the fingerprint changes exactly when the whole assessment changes (both directions).<br>Named controls: unchanged stays CURRENT; changed comparison at an unchanged outcome becomes INPUT_CHANGED | 534 stored `/4` fact sets (131 with complete counterparts), per-profile fingerprints and assessments | — | pinned | pinned | exact correspondence | P | `legacy-compatibility.test.ts` + checker self-tests | PASS at the baseline; the checker detects both violation directions (self-test) |
| REQ-PATH | rev 2.1 §7 | Same facts and outcome on all 8 paths | 18 sampled realisations × 15 variants | — | — | — | — | S | `paths.test.ts` | PASS 18/18 |
| REQ-REAL | AGENTS.md; K5 | Disclosed posting in full context | Qevlar | en REQUIRED fluent, fr PREFERRED | §5.3 | — | — | R | `real-evidence.test.ts` | FAIL |

**Evidence classes:**
- **R:** original real job description.
- **S:** independently constructed synthetic case.
- **P:** pinned historical facts.
- **codex-dec14, investigation-dec14, plan-6.4:** the verbatim wording source of the case.

## E. Generalized coverage and generation methodology

### E.1 Method

Unchanged from revision 1, except where noted.
- **Realisations:** each one places natural employer-style wording into a complete posting, varying:
  - sentence form;
  - cue position;
  - list, prose and intro placement;
  - headings;
  - interleaved items;
  - list markers.
- **Determinism:** generation is fixed.
- **Ambiguity:** genuinely ambiguous wording is specified as `unresolved` with its readings.
- **Bare "speak X":** eligibility-only (L4).

**New in revision 2:**
- explicit-distributive, per-member and pre-list scale controls (C2);
- negated and relationship-direction conditions (C3);
- complete-version cases with several clauses per language, reordering, levels in one version only, unresolved alternatives and simultaneous requirements, and nesting (C1);
- the fingerprint-input suite for uninterpreted non-English content (C4).

### E.2 Size (deterministic)

| Family | Cases | Realisations | Profile evaluations |
|---|---|---|---|
| STR | 12 | 78 | 624 |
| LVL | 12 | 86 | 750 |
| ALT | 5 | 19 | 144 |
| MOD | 9 | 27 | 243 |
| GRP | 31 | 131 | 2,662 |
| SHL | 8 | 16 | 220 |
| MIX | 5 | 20 | 296 |
| CND | 9 | 22 | 198 |
| CTX | 4 | 8 | 69 |
| INC | 11 | 33 | 99 |
| UNR | 1 | 3 | 6 |
| AMB | 2 | 2 | 48 |
| POL | 22 | 22 | 22 |
| BIL (fr 39, de 39, es 39, pt 14) | 36 | 131 | 1,451 |
| FPI (fr, de, es) | 15 | 60 | 132 |
| REAL Qevlar | 1 | 1 | 6 |
| PATH | 18 sampled | 18 × 15 variants | — |
| LEGACY pin | — | 534 stored fact sets | 2,136 assessments and fingerprints |

Case origins: 122 generated, 20 verbatim from the December 14 Codex report, 3 from the investigation, 22 from §6.4.

### E.3 Coverage of the disclosed December 14 diagnostics

Unchanged from revision 1, with one addition: "scope: shared explicit scale" is now covered by both SHL.both-at-B2 and SHL.each-at-C1.

| Disclosed row | Covered by |
|---|---|
| scope: between-clause OR vs AND (both rows) | BIL.differs.all-vs-any-between-clauses |
| scope: condition content differs | BIL.differs.condition-scope; CND condition identity |
| scope: foreign "local language" unrecognized | BIL.unresolved.unnamed-language, .simultaneous-in-group, .alternative-in-group |
| scope: OR-AND English qualifying | CDX.nested.either-or-both |
| scope: explicit native-fluent choice | ALT.*.native\|fluent |
| scope: plus grammar control | LVL.es.B2+ |
| scope: equivalent list natural; plain fluent | SHL.fluent-pre-list; LVL fluent |
| scope: not a spoken language | wording not disclosed; modality class covered by MOD |
| scope: benefits false cue | INC.benefits-classes; invariance-named-benefits |
| scope: genuine section break | STR and MIX section realisations |
| scope: shared explicit scale | SHL.both-at-B2, SHL.each-at-C1 |
| scope: known conditional scope | CND |
| projection rows | existing LE-02 tests; REQ-FP-EQUIV/-CONTRAST/-INPUTS; BIL reorder and same-outcome contrast |
| paths: 24 disclosed rows | `paths.test.ts`; existing `language-path-parity.test.ts` |

## F. Real evidence and approved limitations

Unchanged from revision 1.
- **Retained real tests:** RS01–RS12 and RN01–RN08 keep their assertions, 33/33 passing.
- **Qevlar:** checked in full context: exact text; an English posting; the representation {English REQUIRED fluent, French PREFERRED} and nothing else; outcomes for six profiles. At baseline it FAILS: both languages are read as preferred, so a profile without English is compatible.
- **Approved limitations:**
  - no complete real bilingual posting;
  - few real conditional, optional and not-required statements;
  - no real mixed nesting.
  Each is verified synthetically.

## G. Metamorphic properties and expected outcomes (revised)

| Property | Definition |
|---|---|
| eligibility | oracle outcome for every realisation × profile; the reason class where the spec establishes it |
| representation | projected expression ≡ spec (canonical identity). Condition scopes compared abstractly (kind, negation, established or not), so no key format is imposed |
| condition identity (new, C3) | one-to-one correspondence between specified conditions and stored scopes, across all conditional cases and realisations |
| equivalence | all realisations of one unambiguous spec → one fingerprint |
| invariance (revised, C4) | in an English-only posting, three genuinely incidental additions (text naming no language, a product sentence naming languages, a benefits item naming a language) must leave representation, outcome **and fingerprint** unchanged. Revision 1 let the fingerprint change for the named additions; that was too permissive |
| fingerprint inputs (C4; extended in revision 3) | on every pathway that reads mentions:<br>• non-English content that is not a complete counterpart (§6.2(a));<br>• all uninterpreted content when only a non-English complete version is accepted (§6.2, a single-language posting and a bilingual posting whose English version is not accepted).<br>Adding a mention changes the outcome and must change the fingerprint; another language keeps the outcome and must still change it; rewording with the same mentions must not change the requirement facts' fingerprint. Fingerprints are computed for the profile under test |
| contrast | different identity in a group → different fingerprints, labelled representation or fingerprint collapse |
| bilingual | outcome **and** comparison state per realisation × profile, each asserted on its own: exactly one acceptable state, so a correct outcome cannot hide a wrong classification. Reordered equivalent clauses → one fingerprint. A DIFFERS and an UNRESOLVED counterpart with the same outcome → different fingerprints |
| paths | same projection and outcome on all 8 paths |
| legacy (revision 3) | §J.3: per profile, the fingerprint changes exactly when the whole assessment (status, reason codes, comparison states) changes, for facts with a complete counterpart; nothing changes for facts without one. Checked by `legacy-contract.ts` in both directions |

**Fingerprint and outcome are independent:** the oracle decides when eligibility changes; the fingerprint relation follows semantic identity.
- A condition scope change, a preferred → optional change, or a DIFFERS → UNRESOLVED change at an unchanged REVIEW must each change the fingerprint without changing the outcome.

## H. Baseline execution at `e21a711` (revision 3)

**Result:** 720 checks, 274 pass, 446 fail. Oracle self-tests 53/53. Inherited association, bilingual and real-evidence controls are unchanged and pass.

**Change from revision 2** (711 checks, 275 pass):

| Class | Revision 2 | Revision 3 | Why |
|---|---|---|---|
| BIL comparison state, unresolved cases (`unresolved-level`, `unresolved-level-one-version` ×2, `unresolved-in-any-of`, `same-outcome`) | 5/5 | 0/5 | **Exact state contract.** Production labels unresolved content without effect IMMATERIAL; the LE-01 contract requires UNRESOLVED. The outcomes still match. N11, a P5 target |
| BIL clause masking (2 new cases, 3 locales each) | — | 0/2 | **New:**<br>• the condition case fails on the comparison (condition scope; December 14 finding 4);<br>• the group case fails because production rejects a user lacking German and French in "English required; German B2 or French" by relying on the disputed German clause (N12) |
| BIL written/spoken difference | fail | fail | Unchanged class (N10). For a user failing only the agreed written requirement, the oracle now expects REJECT, not REVIEW (Codex's reproduction) |
| FPI accepted-non-English (6 new) | — | 3/6 | **New:**<br>• single-language postings pass: the `/4` fingerprint carries the mentions;<br>• bilingual postings whose English version is not accepted fail the rewording check: the `/4` fingerprint includes counterpart cue statements that this pathway never reads. A P6 target (§J.3) |
| LEGACY | 2/2 | 3/3 | Per-profile fingerprints; contract in both directions; named-controls check. Re-recorded from the unchanged runtime: 534 fact sets, 131 with complete counterparts |
| All other families | — | unchanged | — |

**Detection of the reported design problems.** The revision 2 oracle was run against the reproductions (scratch run; no repository change):
- written B1 / spoken C2 with only the spoken clause disputed: revision 2 expected REVIEW; revision 3 expects REJECT;
- English OR an unresolved local language: revision 2 accepted IMMATERIAL, UNRESOLVED or EQUIVALENT; revision 3 accepts UNRESOLVED only.

The legacy checker self-tests show both violation directions are caught. The accepted-non-English tests vary only the mention and hold the rest fixed.

### Revision 2 baseline (superseded; kept for traceability)

**Command:** `ORACLE_DETAIL=<file> pnpm test:language-oracle`

**Result:** 711 checks, 275 pass, 436 fail. Oracle self-tests 44/44. The inherited controls pass: association 70, bilingual 26, real evidence 33.

**Change from revision 1** (651 checks, 332 pass):

| Class | Revision 1 | Revision 2 | Why |
|---|---|---|---|
| Named-incidental invariance (company) | 92/92 | 0/98 | **Corrected assertion (C4).** The fingerprint must also stay unchanged. The `/4` fingerprint includes notes and interpreted mentions, which no decision reads in an English-only posting. This is a P6 target, not a reader defect |
| Named-incidental invariance (benefits) | 0/92 | 0/98 | unchanged mechanism (benefits language classes read as requirements); 6 new cases |
| BIL | 19/25 + 0/1 reorder | 25/34 + 1/2 reorder + 1/1 same-outcome contrast | **Corrected oracle (C1)** and 9 new cases. New cases that pass: level in one version only (both directions), unresolved alternative in a one-of group, nesting (equivalent and flat), same-outcome contrast. New cases that fail: production misses the spoken-level discrepancy when one language has two clauses (N10); an unnamed requirement added in an all-of group disappears (December 14 finding 5); German "Mündliches" is not read (N6 class) |
| SHL | 13/27 | 18/46 | **Corrected oracle (C2).** The post-list case now follows the amendment and passes (production already does this). New controls: per-member and pre-list pass; explicit "each/both at C1" fails (G2 class) |
| CND | 16/35 | 16/54 | **New C3 cases.** The condition-identity property fails: no condition scope is stored at `/4`. The negated and relationship-direction cases share the reader's existing failures |
| FPI | — | 9/9 | **New (C4).** The `/4` fingerprint already carries these inputs. The gate makes sure `/5` keeps them |
| LEGACY | 2/2 | 2/2 | **Strengthened (§J.3)** and re-recorded from the unchanged runtime: 528 fact sets, whole assessments |
| PATH | 17/17 | 18/18 | sample grew by one bilingual class |
| CONTRAST | 18/24 | 19/25 | new SHL group passes |
| All other families | — | unchanged | — |

**Test-design faults found and fixed while revising:**
- A rewording check first compared the whole fingerprint, but rewording a French paragraph legitimately moved the posting-language detector's own state (CONFIDENT → UNCERTAIN, a separate input). The check now compares the requirement facts.
- Two nested bilingual cases used an English phrasing the current reader misreads ("along with either"). It was replaced by "and either", so the cases test the comparison alone.

## H.1 Classification of N1–N10

| # | Finding | Class |
|---|---|---|
| N1 | one-word language list items under a heading yield nothing | in-scope defect (false compatibility) |
| N2 | "You will need X…" in every form yields nothing | in-scope defect |
| N3 | "German is not required, but English is" drops English | in-scope defect (negation scope) |
| N4 | "Experience with German enterprise customers" → German REQUIRED | in-scope defect (false rejection) |
| N5 | Spanish/Portuguese plural strength ("obligatorios") not read | in-scope defect (bounded-lexicon inflection) |
| N6 | German "Schriftliches" / "Mündliches" modality not read | in-scope defect |
| N7 | German "in Wort und Schrift" read as written only | established modality defect (both modalities); conservative in effect |
| N8 | cross-clause condition ("…several markets; for the DACH market, German is required") read as unconditional | in-scope defect (false rejection) |
| N9a | clear constructions the reader fails: "X is not a requirement", "We require X and Y", "X as your native language", "X at a conversational / business level is …", "Should you be assigned …, X will be required", "X, written and spoken, is …", "both/each at C1", the "What you'll bring" heading (L1) | defects to correct (meaning is clear) |
| N9b | mixed and/or without grouping ("German and French or Spanish") | genuinely unsettled: Review is correct and not a defect (AMB passes) |
| N9c | "English and German at C1 level" | revision 1 oracle defect (L3), corrected; the reader is right |
| N10 | complete versions: written C1 + spoken B2 versus written C1 + spoken C1 compared as equivalent | in-scope defect (clause identity in the production comparison; same mechanism class as Codex finding 1) |
| N11 (revision 3) | unresolved counterpart content without effect labelled IMMATERIAL (and in some cases EQUIVALENT) instead of UNRESOLVED | in-scope defect against the exact LE-01 state contract; outcomes unaffected |
| N12 (revision 3) | a rejection relies on a disputed clause: "English required; German at B2 / C1 or French" with a user lacking German and French is REJECT in production; the disputed German clause is part of the unmet one-of group | in-scope defect against "a disputed requirement never rejects on its own" as the oracle applies it (§L) |

**Not counted as defects:** a Review that reflects genuinely unsettled meaning.

## I. Fixed acceptance gate for P2–P8 and regression boundaries

### I.1 Semantic gate (binding at P8)

1. **Oracle suite:** `pnpm test:language-oracle` has zero failing checks in every class, reported per class. At P8 it moves into the default unit suite.
2. **Oracle self-test:** passes unchanged. Any oracle change needs Codex's review, recorded in HANDOFFS.
3. **Defects to correct:** every in-scope December 14 defect, N1–N8, N9a and N10–N12 pass in their classes. N9b stays Review. The excluded education posting is not a case.
4. **Real evidence:** Qevlar passes in full context; RS01–RS12 and RN01–RN08 still pass.
5. **No false certainty:** no realisation the oracle marks ambiguous or unresolved reaches a confident outcome a reading contradicts.
6. **Review rate:** reported as a measurement, not a target.

### I.2 Compatibility and production-service acceptance (strengthened)

- **Historical facts:**
  - the pin (§J.3) passes;
  - inherited `/2` and `/3` readability tests stay green;
  - nothing absent from historical facts is invented.
- **Consumers:** level alternatives and condition scope reach eligibility, comparison, the fingerprint, the opportunity page and the confirmation dialog. P7 adds UI unit tests and the existing language browser flow.
- **Production service:** P8 extends `tests/integration/language-fingerprint.test.ts`. It runs `createPreEvaluatorTriageService` on the test database and proves the stored transitions:
  - **CURRENT** for equivalent wording, reordered equivalent clauses and genuinely incidental evidence (unnamed text, product languages, benefits classes);
  - **INPUT_CHANGED** for material semantic changes with an unchanged outcome:
    - condition scope DACH → Swiss;
    - preferred → optional;
    - a counterpart DIFFERS → UNRESOLVED with REVIEW unchanged;
    - an uninterpreted mention of one language → another;
    - written C1 → spoken C1 with the same outcome;
  - **scoped legacy invalidation, exact in both directions:**
    - a stored `/4` fact with a complete counterpart is INPUT_CHANGED exactly when its assessment (status, reason codes or comparison state) changes, and CURRENT otherwise;
    - stored `/4` facts without one stay CURRENT.
    - **Named controls:**
      - stays CURRENT (equivalent comparisons that must not change): `BIL.equivalent.required.fr`, `BIL.equivalent.fluent.de`;
      - becomes INPUT_CHANGED with an unchanged outcome (IMMATERIAL becomes UNRESOLVED, N11): `BIL.unresolved.vague-level.fr` for a native German speaker, `BIL.unresolved.alternative-in-group.fr` for a native English speaker;
  - **no writes** during the staleness read;
  - **confirmed facts:** precedence preserved; authorized user corrections and legitimate re-observation re-triage as today;
  - **unassessed opportunities:** byte-identical fingerprints;
  - **non-language components:** unchanged.
- **Capture paths:** all eight consistent.
- **Mode B:** keeps 25 unique reads and zero semantic attempts. Outcome changes only where intended and classified.

### I.3 P8 regression plan

| Boundary | Check | Scope |
|---|---|---|
| Oracle and real evidence | `pnpm test:language-oracle`; `language-requirements-real.test.ts` | full |
| LV2 detector gate | `language-detection-lv2.test.ts`; detector code unchanged by diff | rerun only |
| Eligibility and bilingual | `language-eligibility`, `language-bilingual`, `language-requirements*` tests | full |
| **Bounded foreign cue readers (new, reader level)** | For each of the seven approved locales (fr, de, es, nl, pl, it, pt), run the counterpart reader directly on a fixed set of cue sentences: strength, negation, and/or, CEFR / native / term levels, written / spoken. Assert the `/5` representation equals the spec, independent of detector completeness. This keeps the existing Dutch and Italian cue readers working; their complete-version postings stay conservatively partial through the detector, which is unchanged | full |
| Fingerprint and staleness | unit and integration `language-fingerprint.test.ts`, extended per §I.2 | full |
| Confirmed facts, UI, browser | confirmed-fact unit tests; `language-profile-ui.test.tsx`; `pnpm test:e2e --project=language-eligibility` | full |
| Capture paths | `language-path-parity.test.ts`; `paths.test.ts` | full |
| Mode B | `language-mode-b-batch.test.ts` | rerun |
| Differential | `pnpm normalization:differential` against `d876351` and `e21a711`; every change classified; zero unintended | full |
| Normalization baselines | re-recorded only with each changed entry classified | full |
| Frozen evaluator | subject comparison 38/38 (A), 36/36 (B, exactly two Adzuna exclusions); populated-profile boundary | rerun |
| Static and build | typecheck, lint, Prisma validation, builds; full unit and integration suites | full |
| Repository | Word and Archive objects unchanged; WP0/WP1 only on B; WP2–WP6 absent | check |

**Not reopened:** evaluator semantic quality, detector investigations, documentation preservation beyond the object check, comprehensive multilingual parsing.

## J. Historical compatibility, fingerprint and versioning

### J.1 What stays

- No global rules-version bump; `customerSuccessTriageRulesVersion` unchanged.
- No migration, no automatic renormalization, no backfill, no re-evaluation.

### J.2 The `/5` additive representation (L5 approved in principle; field names are implementation decisions)

**What `/5` must hold:**
- **Level alternatives** on a leaf, in addition to the existing `proficiency`.
- **Condition identity (C3; replaces the revision 1 sorted-word key).** The stored condition keeps its kind (ASSIGNMENT, DUTY_SCOPE, OTHER), negation, applicability, whether its scope is established, and the scope:
  - **Established scope:** a canonical target from a bounded target lexicon (regions, countries, account or segment types, speaker populations), so equivalent wordings ("if you are assigned to DACH accounts", "should you be assigned to the DACH region") share it.
  - **Unestablished scope:** the condition's own clause, normalized for case, punctuation and the leading conditional word, **in original word order**. A relationship and its reverse ("implementation follows onboarding" versus "onboarding follows implementation") therefore stay distinct. The same clause in another sentence position stays identical. Nothing is inferred: such a condition remains unresolved, and its applicability is UNDETERMINED.
  - **Why the revision 1 rule was replaced:** sorting and de-duplicating content words merged materially different conditions (Codex reproduced the collision).
  - **Format:** no particular key format is mandated. The verification asserts the one-to-one correspondence (§G), not a string format.
- **Unnamed-language** requirements and **UNRESOLVED dimensions**, so unresolved content stays in its group.
- **Counterpart:** the same node schema per complete counterpart, with content-addressed group identity, never a position.
- **Readers:** reader `language-requirements/5` joins the reader enum; `/2`–`/4` stay valid.
- **Confirmed facts:** the confirmed-fact expression schema accepts the additive fields; existing confirmations stay valid.

### J.3 Fingerprint contract and reassessment behaviour (revision 3)

**Invariant (the existing contract):**
- Information that materially affects eligibility, comparison or assessment semantics affects the fingerprint, directly or through its canonical semantic equivalent.
- Display-only and genuinely incidental information does not.
- A meaningful semantic change changes the fingerprint even when the outcome does not.

**Approved pathways and the inputs each reads.** The fingerprint is computed per profile; the profile is a component input.

| Pathway (rev 2.1) | Decision inputs | Where they are in the `/5` fingerprint |
|---|---|---|
| §6.1 posting language | detector facts (state, counting languages and coverage, alternatives, material scripts, structured posting language and disagreement) | unchanged detector projection (outside the reader) |
| §6.2 interpreted requirements (an accepted complete English version) | the interpreted expression | canonical shared representation: unordered members, content-addressed groups, level sets, modality, strength, condition identity (§J.2), unresolved dimensions in place |
| LE-01 complete counterparts (same pathway) | each counterpart's reading; notes `{kind, language}` (a market or company mention versus a requirement) | each counterpart's canonical representation; notes |
| §6.2(a) uninterpreted non-English content that is not a complete counterpart | its mentions (any mention gives Review) | per portion: language, coverage and the set of languages and levels it mentions |
| §6.2 accepted non-English versions (only a non-English complete version is accepted for this profile) | the mentions of every uninterpreted portion, complete counterparts included; nothing is interpreted | per portion: language, coverage and mention set. The counterpart representations and notes are not read on this pathway and are not inputs |
| confirmed facts; profile | as today | unchanged components |

**Choosing the pathway.** It is a pure function of the detector facts and the profile's accepted languages (both already inputs): does the profile accept a complete English version of the posting? So the projection is deterministic, and it includes exactly what the applicable pathway reads.

**Not inputs on any pathway:** evidence, excerpts, `stated`, `basis`, interpreted mentions; notes in postings without a complete counterpart.

**Stored `/2`–`/4` facts (revision 3 reconciles §I.2 with this section):**
- **No blanket marker:**
  - the fingerprint of a stored fact keeps its exact current projection, byte for byte;
  - *unless* its assessment under the restructured evaluation differs from its assessment under the evaluation it was stored with.
- **How the difference is detected:**
  - The `e21a711` evaluation of stored `/4` facts is retained, read-only and frozen, for this purpose only.
  - When computing the fingerprint of a stored fact, both assessments are computed for the profile: status, reason codes, comparison states.
  - Equal: the component is byte-identical, so the job stays CURRENT.
  - Different: the component additionally carries the canonical new assessment, so the job becomes INPUT_CHANGED. That includes a comparison change at an unchanged outcome, such as IMMATERIAL becoming UNRESOLVED.
  - After re-triage the stored fingerprint includes that addition, and the next staleness check is CURRENT again.
- **What it rules out:** no global bump, migration, backfill, re-normalization, write during staleness reads, or re-evaluation.
- **Expected effect:**
  - stored facts without a complete counterpart never differ (the pin enforces it);
  - unassessed opportunities have no language component;
  - non-language components are untouched.
- **Cost:** keeping the frozen `e21a711` comparison and requirement eligibility (about 400 lines) as a private, read-only module. No stored data changes.
- **Enforcement:** `legacy-compatibility.test.ts` with `legacy-contract.ts`, per profile, both directions, on 534 pinned `/4` fact sets, plus named controls (§I.2). P8 proves the stored transitions through the production service.

**Fact sets re-observed after deployment:** they become `/5` (X1(a)) and are fingerprinted from the `/5` projection. That is a legitimate re-triage.

## K. Files, commits and commands

**Revision 3 changes** (test infrastructure, evidence, records; no runtime code):
- **Oracle:**
  - `tests/support/language-oracle/evaluate.ts`: per-clause dispute masking, exact state contract, the accepted-non-English rule;
  - `spec.ts`: accepted posting languages on profiles.
- **Catalogue:** `foreign.ts`, two clause-masking cases.
- **Adapter:** `sut.ts`, per-profile fingerprints.
- **New:** `legacy-contract.ts`, the two-way reassessment contract checker. It is pure; no production imports.
- **Pin tooling:** `record-legacy-pin.ts`, per-profile fingerprints.
- **Tests:**
  - `tests/language-oracle/fingerprint-inputs.test.ts`: the accepted-non-English pathway;
  - `tests/language-oracle/legacy-compatibility.test.ts`: two-way contract and named controls;
  - `tests/unit/language-oracle.test.ts`: 53 tests.
- **Fixture:** `tests/fixtures/language-oracle/legacy-pin-e21a711.json.gz`, re-recorded from the unchanged runtime (534 fact sets).
- **Records:** this document, `IMPLEMENTATION_LEDGER.md`, `HANDOFFS.md`, `CURRENT_PROGRESS.md`.

**Revision 2 changes:**
- the C1–C4 oracle and catalogue corrections;
- condition identity;
- the fingerprint-input suite;
- the whole-assessment pin.

**Commands:**

```
pnpm test:language-oracle                                   # gate; revision 3 baseline: 720 checks, 274 pass
pnpm exec vitest run tests/unit/language-oracle.test.ts     # oracle self-test: 53/53
ORACLE_DETAIL=/path/outside/repo/detail.jsonl pnpm test:language-oracle
```

## L. Unresolved material issues

None requiring a decision.

**One interpretation is stated so it can be confirmed.** The oracle applies "a disputed requirement never rejects on its own" as: *a rejection must be established without relying on any disputed clause; disputed clauses are uncertain wherever they occur.*
- **Example:** in "English required; German at B2 (C1 in the other version) or French", a user lacking both German and French is Review, because the unmet one-of group depends on the disputed German clause.
- **Production today:** rejects here (N12).
- **Undisputed unmet requirements still reject:** for example the agreed written German requirement in Codex's reproduction.
- **If Alex prefers otherwise:** for example, letting a disputed clause count as unmet when every version's reading of it is unmet. Only the oracle's masking rule changes, under Codex review.

## M. P1 readiness

Revision 3 completes the three remaining items from Codex's confirmation of revision 2:
- clause-specific masking;
- comparison-state fidelity;
- fingerprint completeness across all approved pathways, with the historical invalidation contract reconciled in both directions.

Revision 2 had already corrected every material finding in Codex's first P1 review and applied the gate refinements. The P1 verification design is ready for Alex's authorization of P2–P8. Codex's focused independent acceptance follows P8, using its held-out evidence; there are no routine handoffs between P2 and P8.

## N. Approved Claude–Codex workflow (Alex, December 15, 2026)

Unchanged from revision 1.
- **Roles:**
  - Claude is the primary architecture, implementation, comprehensive testing, documentation and repository maintenance agent.
  - Codex performs targeted independent verification at significant, high-risk milestones and the necessary local operations.
- **Scope of verification:**
  - Verification assesses approved requirements and acceptance criteria and does not introduce new ones.
  - A finding blocks only when it is reproducible, material and in scope.
- **Disagreements and changes:**
  - Disagreements are resolved through specifications, reproducible evidence and actual behaviour.
  - Architectural preference alone does not justify replacing a compliant implementation.
- **Repeat audits:** verified functionality is not re-audited unless affected by later changes.
- **Blockers:** safely handled unusual inputs and approved limitations are not automatically blockers.
- **Implementation:**
  - Correct systemic mechanisms, not examples.
  - Keep reusable industry-independent core functionality and configurable career-specific behaviour.
- **Closure and scope:**
  - Close a workstream once its approved acceptance criteria are met.
  - Scope expansions need explicit approval.

Proposed for `AGENTS.md` at the authorized documentation update.

## P. Completeness check of the three revision 3 mechanisms

| Mechanism | Specification | Oracle representation | Logic | Projection | Expected outcome | Assertions | Planned acceptance |
|---|---|---|---|---|---|---|---|
| Dispute masking | LE-01: a disputed requirement never rejects on its own; undisputed requirements keep their effect | clause identity (language, level set, modality, condition) | `compareVersions` returns disputed clause identities; relationship disputes add exactly the two related clauses; the structural fallback raises instead of masking | none: the same `clauseKey` is used from comparison through masking | `expectedBilingual` masks per clause, then the §5.4 recursion | self-tests: same language, conditions, nested groups, one-of / all-of; generated: two new cases × 3 locales | P8 bilingual suite; `language-bilingual.test.ts` |
| State fidelity | LE-01 four states | one expected state per comparison | DIFFERS > UNRESOLVED > IMMATERIAL > EQUIVALENT precedence; UNRESOLVED regardless of materiality | — | exactly one acceptable state | `bilingual.test.ts` asserts status and state separately | P5/P8 bilingual suite; legacy controls (IMMATERIAL becomes UNRESOLVED gives INPUT_CHANGED) |
| Fingerprint inputs | §3.6; §6.1, §6.2, §6.2(a), §6.2 accepted non-English; LE-01 | pathway table (§J.3) | the pathway is a function of detector facts and accepted languages | per-pathway projection; no counterpart reading or notes on the accepted-non-English pathway | `expectedWithUninterpretedMention`, `expectedAcceptedNonEnglishOnly` | FPI: partial and accepted-non-English pathways, single-language and bilingual, fr / de / es | P6 fingerprint unit tests; P8 production-service transitions |
| Historical invalidation | K2 scoped contract | per-profile pinned assessment and fingerprint | `legacy-contract.ts`, both directions | stored facts byte-identical unless their assessment differs | — | legacy pin test; checker self-tests; named controls | P8 production service: CURRENT and INPUT_CHANGED controls, no writes on reads |

**Inconsistencies found and resolved during the check:**
1. The structural fallback could still mask by language. It now raises.
2. Two harness assertions used fingerprints computed for a fixed English profile. Fingerprints are now computed for the profile under test where the pathway depends on it.
3. The pin stored one fingerprint for four profiles. It now stores one per profile.

## O. Codex finding → correction → evidence

**Revision 3 (Codex's confirmation of revision 2):**

| Remaining finding | Correction | Assertion | Result at `e21a711` |
|---|---|---|---|
| C1: disputes masked by language hide an undisputed unmet requirement | per-clause disputed identities and masking (§D.1 item 3) | self-test: written B1 / spoken C2 → REJECT; spoken-only failure → REVIEW; conditional, nested Spanish and one-of / all-of variants. Generated: `BIL.clauses.undisputed-beside-disputed-*` | oracle 53/53; production: the group case rejects by relying on a disputed clause (N12); the condition case fails on condition scope (finding 4) |
| C1: EQUIVALENT accepted for unresolved content | exact single-state contract (§D.1 item 6) | `bilingual.test.ts` state assertion with one acceptable state; self-tests | 5 unresolved cases now fail on state (N11); outcomes still match |
| C4: accepted-non-English pathway mentions | pathway table and projection (§J.3) | FPI `accepted-non-english-only`: absent vs present, another language at the same outcome, rewording; single-language and bilingual | single-language 3/3; bilingual 0/3 (P6 target: `/4` counterpart statements churn) |
| Historical: blanket marker contradicts CURRENT for unchanged assessments | assessment-difference rule with the frozen `e21a711` evaluation (§J.3); per-profile pin; two-way checker; named controls | `legacy-compatibility.test.ts`; checker self-tests | 3/3; the checker catches both directions |

**Revision 2 (Codex's first P1 review):**

| Codex finding | Correction | Evidence |
|---|---|---|
| 1. Bilingual oracle loses clause identity; unresolved content judged outside its group | `evaluate.ts` `compareVersions`:<br>• clause-level matching (several clauses per language, order-free);<br>• a level stated in one version only is unresolved;<br>• relationships between clauses;<br>• structural fallback;<br>• unresolved nodes evaluated in their own groups | Oracle self-tests on all four reproductions plus generalized language, modality, condition and nesting cases (44/44). New bilingual cases in fr, de, es and pt; the same-outcome contrast passes; production fails the written/spoken case (N10) |
| 2. L3 post-list scale encoded a reading the amendment excludes | `SHL.post-list-scale` = English unspecified, German C1. Added explicit distributive, per-member and pre-list controls | SHL post-list, per-member, pre-list and own-modifier pass at the baseline; the inherited association test (70/70) is unchanged |
| 3. Sorted-word condition key merges different conditions | Condition identity = kind + negation + established + scope. An unestablished scope keeps its clause in order. Verification asserts a one-to-one correspondence, not a format | Self-test: "implementation follows onboarding" ≠ "onboarding follows implementation". Generated negated and reversed-relation cases; condition-identity and contrast properties (failing at `/4`, as expected) |
| 4. `/5` fingerprint could omit mentions that eligibility reads; named-incidental invariance too permissive | §J.3 keeps uninterpreted non-counterpart mention sets and counterpart notes as inputs, and excludes display-only and genuinely incidental data. Invariance now requires an unchanged fingerprint. New fingerprint-input suite. The pin compares whole assessments | FPI 9/9; invariance-named 0/98 (a P6 target, caused by notes and mentions in the `/4` fingerprint); the legacy pin re-recorded from the unchanged runtime; the bilingual same-outcome contrast |
