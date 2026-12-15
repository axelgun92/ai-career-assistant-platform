# Language Requirement Reader: P1 Verification Design and Baseline

**Revision 2 (December 15, 2026):**
- Corrected after Codex's independent P1 review (four material findings, accepted by Alex and ChatGPT).
- L1–L5 resolved.
- Historical pin and production-service acceptance strengthened.
- Revision 1 was commit `ba1715b`.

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
   - a different one-of versus all-of relationship between the same mandatory clauses;
   - any remaining structural difference between the mandatory parts.
   The disputed requirements are masked to uncertainty, so they never reject on their own. An undisputed unmet requirement still rejects.
4. **Unresolved content is judged where it stands.**
   - The counterpart is evaluated with its unresolved nodes inside their own groups. An unresolved alternative in a one-of group is no longer turned into an additional simultaneous requirement.
   - Unresolved content is material only when the English version is met (or not applicable) and the counterpart, read that way, is not.
5. **Immaterial:** differences only between preferred, optional, not required and not stated.
6. The four states stay distinct:
   - established equivalence (EQUIVALENT);
   - confirmed material discrepancy (DIFFERS);
   - unresolved comparison that changes the outcome (UNRESOLVED);
   - immaterial differences or unresolved content without effect (IMMATERIAL; production may report UNRESOLVED or EQUIVALENT when there is no effect).

**Independence (K6).**
- **Import rule:** `spec.ts`, `evaluate.ts`, `documents.ts`, `english.ts`, `foreign.ts` and `legacy-profiles.ts` import no production code; a unit test enforces this.
- **Where production is touched:** only `sut.ts` (adapter), `harness.ts` (assertions) and `record-legacy-pin.ts` (pin tooling).
- **Production entry points used:** `readLanguageFacts` → `languageEligibility`, and `languageFingerprintComponent`, the component the triage service hashes.
- **Self-tests:** `tests/unit/language-oracle.test.ts`, 44 tests. They check the oracle against the specification only, including Codex's four reproductions:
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
| REQ-BILINGUAL | LE-01 amendment (generalized); K3; C1 | Clause-level comparison; one-of / all-of; level in one version only unresolved; unresolved judged in its group; immaterial classes | 34 cases × fr, de, es, pt | — | DIFFERS → Review, never Reject alone | 4 states | reordered counterpart: same; DIFFERS vs UNRESOLVED at the same outcome: different | S + codex-dec14 | `bilingual.test.ts` | FAIL 25/34; same-outcome contrast PASS; reorder 1/2 |
| REQ-FP-EQUIV | §3.6; LE-02; K2 | Same meaning → same fingerprint (wording, layout, order) | every unambiguous case with ≥2 realisations | — | — | — | equal | S | [*] equivalence | FAIL 17/87 |
| REQ-FP-CONTRAST | §3.6; K2 | Different meaning → different fingerprint, even with the same outcome | 25 groups + bilingual same-outcome pair | — | — | — | different | S | [contrast] | FAIL 19/25 (all "representation collapse") |
| REQ-FP-INVARIANT | §3.6; C4 | Genuinely incidental additions (unnamed text, product languages, benefits classes) change no representation, outcome or fingerprint in an English-only posting | 3 additions × 98 cases | unchanged | unchanged | — | equal | S | [*] invariance-* | unnamed 98/98; named-company 0/98; named-benefits 0/98 |
| REQ-FP-INPUTS | §3.6; §6.2(a); C4 | Mentions in uninterpreted non-English content are decision inputs: adding one changes outcome and fingerprint; another language changes the fingerprint at the same outcome; rewording does not change the requirement fingerprint | 3 bases × fr, de, es portions | — | §6.2(a) | — | different / equal | S | `fingerprint-inputs.test.ts` | PASS 9/9 |
| REQ-FP-LEGACY | K2 reassessment contract | Stored facts: no blanket invalidation; whole-assessment changes only with a fingerprint change | 528 stored `/4` fact sets (125 with complete counterparts) | — | pinned | pinned | pinned / scoped | P | `legacy-compatibility.test.ts` | PASS (by construction at baseline) |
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
| BIL (fr 37, de 37, es 37, pt 14) | 34 | 125 | 1,337 |
| FPI (fr, de, es) | 9 | 36 | 108 |
| REAL Qevlar | 1 | 1 | 6 |
| PATH | 18 sampled | 18 × 15 variants | — |
| LEGACY pin | — | 528 stored fact sets | 2,112 assessments |

Case origins: 120 generated, 20 verbatim from the December 14 Codex report, 3 from the investigation, 22 from §6.4.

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
| fingerprint inputs (new, C4) | non-English content that is not a complete counterpart: adding a language mention changes the outcome (§6.2(a)) and must change the fingerprint; mentioning another language keeps the outcome and must still change it; rewording with the same mentions must not change the requirement facts' fingerprint |
| contrast | different identity in a group → different fingerprints, labelled representation or fingerprint collapse |
| bilingual | outcome and comparison state per realisation × profile; reordered equivalent clauses → one fingerprint; a DIFFERS and an UNRESOLVED counterpart with the same outcome → different fingerprints |
| paths | same projection and outcome on all 8 paths |
| legacy (revised) | §J.3: the whole assessment (status, reason codes, comparison states) for every pinned profile, not the status alone |

**Fingerprint and outcome are independent:** the oracle decides when eligibility changes; the fingerprint relation follows semantic identity.
- A condition scope change, a preferred → optional change, or a DIFFERS → UNRESOLVED change at an unchanged REVIEW must each change the fingerprint without changing the outcome.

## H. Baseline execution at `e21a711` (revision 2)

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
| N10 (new) | complete versions: written C1 + spoken B2 versus written C1 + spoken C1 compared as equivalent | in-scope defect (clause identity in the production comparison; same mechanism class as Codex finding 1) |

**Not counted as defects:** a Review that reflects genuinely unsettled meaning.

## I. Fixed acceptance gate for P2–P8 and regression boundaries

### I.1 Semantic gate (binding at P8)

1. **Oracle suite:** `pnpm test:language-oracle` has zero failing checks in every class, reported per class. At P8 it moves into the default unit suite.
2. **Oracle self-test:** passes unchanged. Any oracle change needs Codex's review, recorded in HANDOFFS.
3. **Defects to correct:** every in-scope December 14 defect, N1–N8, N9a and N10 pass in their classes. N9b stays Review. The excluded education posting is not a case.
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
  - **scoped legacy invalidation:** a stored `/4` fact with a complete counterpart is INPUT_CHANGED exactly when its comparison changes; stored `/4` facts without one stay CURRENT;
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

### J.3 Fingerprint contract reconciled (C4) and reassessment behaviour

**Rule (the existing distinction):**
- Information a decision reads, or its semantic replacement, is a fingerprint input.
- Display-only and genuinely incidental information is not.
- A meaningful semantic change changes the fingerprint even when the outcome does not.

**For `/5` facts, the requirement part of the fingerprint is:**
- the canonical shared representation of the interpreted requirements: unordered members, content-addressed groups, level sets, modality, strength, condition identity as in §J.2, unresolved dimensions in place;
- for every **complete counterpart:** its canonical representation, and the notes `{kind, language}` (the comparison reads them to tell a market or company mention from a requirement);
- for every **uninterpreted non-English portion that is not a complete counterpart:** its language, coverage and the set of languages and levels it mentions. §6.2(a) reads exactly these, so adding, removing or changing a mention changes the fingerprint (REQ-FP-INPUTS). This answers Codex finding 4: the input revision 1 proposed to drop is kept, as its semantic effect.

**Not inputs:**
- evidence, excerpts, `stated`, `basis`;
- interpreted mentions (no decision reads them);
- notes in postings without a complete counterpart (no decision reads them there).

So genuinely incidental named references in an English-only posting cause no reassessment (REQ-FP-INVARIANT).

**Stored `/2`–`/4` facts:**
- **Fingerprint:** keep the exact current projection, byte for byte. Re-normalization never happens on its own. A stored fact becomes `/5` only on legitimate re-observation (X1(a)), which may re-triage.
- **Scoped semantic-input change instead of a global bump:**
  - Only stored facts with a complete counterpart change evaluation semantics (the comparison, P5). For those, and only those, the language component gains a comparison-version marker, so they become stale through the existing staleness check and refresh through the existing profile-save, worker and detail-page paths.
  - Every other stored fact, every unassessed opportunity and every non-language component keeps byte-identical fingerprints and assessments.
- **Enforcement (strengthened):** `legacy-compatibility.test.ts` replays 528 pinned `/4` fact sets: 403 baseline outputs and 125 complete-counterpart postings. They were recorded from the unchanged `e21a711` runtime with whole assessments (status, reason codes, comparison states) for four profiles.
  - **Without a counterpart:** fingerprint and whole assessment identical.
  - **With a counterpart:** any assessment change, including DIFFERS → UNRESOLVED at an unchanged REVIEW, only together with a fingerprint change.
- **Production service:** P8 proves the actual stored transitions (§I.2).

**Hypothesis checked by the pin at P5:** stored facts without a counterpart need no evaluation change. That holds if the only evaluator changes are level alternatives (absent from `/4`) and the counterpart comparison.

## K. Files, commits and commands

**Revision 2 changes** (test infrastructure, evidence, records; no runtime code):
- **Oracle:** `tests/support/language-oracle/spec.ts` (condition identity, abstract representation); `evaluate.ts` (C1 comparison; §6.2(a) helper).
- **Catalogues:** `english.ts` (C2 controls, C3 conditions); `foreign.ts` (spoken modality; 9 new complete-version cases).
- **Harness and tooling:** `sut.ts` (condition projection, requirement-facts fingerprint); `harness.ts` (abstract representation, condition-scope identity); `record-legacy-pin.ts`.
- **Tests:**
  - `tests/language-oracle/generated.test.ts`: corrected invariance; condition identity;
  - `tests/language-oracle/bilingual.test.ts`: same-outcome contrast;
  - `tests/language-oracle/fingerprint-inputs.test.ts`: new;
  - `tests/language-oracle/legacy-compatibility.test.ts`: whole assessments;
  - `tests/unit/language-oracle.test.ts`: 44 tests.
- **Fixture:** `tests/fixtures/language-oracle/legacy-pin-e21a711.json.gz`, re-recorded from the unchanged runtime.
- **Records:** this document, `IMPLEMENTATION_LEDGER.md`, `HANDOFFS.md`, `CURRENT_PROGRESS.md`.

**Commands:**

```
pnpm test:language-oracle                                   # gate; revision 2 baseline: 711 checks, 275 pass
pnpm exec vitest run tests/unit/language-oracle.test.ts     # oracle self-test: 44/44
ORACLE_DETAIL=/path/outside/repo/detail.jsonl pnpm test:language-oracle
```

## L. Unresolved material issues

None. L1–L5 are resolved (§B). The four material findings are corrected (§O). No product-policy decision is pending.

## M. P1 readiness

Revision 2 corrects every material finding in Codex's P1 review and applies the gate refinements. The P1 verification design is ready for Alex's authorization of P2–P8. Codex's focused independent acceptance follows P8, using its held-out evidence; there are no routine handoffs between P2 and P8.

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

## O. Codex finding → correction → evidence

| Codex finding | Correction | Evidence |
|---|---|---|
| 1. Bilingual oracle loses clause identity; unresolved content judged outside its group | `evaluate.ts` `compareVersions`:<br>• clause-level matching (several clauses per language, order-free);<br>• a level stated in one version only is unresolved;<br>• relationships between clauses;<br>• structural fallback;<br>• unresolved nodes evaluated in their own groups | Oracle self-tests on all four reproductions plus generalized language, modality, condition and nesting cases (44/44). New bilingual cases in fr, de, es and pt; the same-outcome contrast passes; production fails the written/spoken case (N10) |
| 2. L3 post-list scale encoded a reading the amendment excludes | `SHL.post-list-scale` = English unspecified, German C1. Added explicit distributive, per-member and pre-list controls | SHL post-list, per-member, pre-list and own-modifier pass at the baseline; the inherited association test (70/70) is unchanged |
| 3. Sorted-word condition key merges different conditions | Condition identity = kind + negation + established + scope. An unestablished scope keeps its clause in order. Verification asserts a one-to-one correspondence, not a format | Self-test: "implementation follows onboarding" ≠ "onboarding follows implementation". Generated negated and reversed-relation cases; condition-identity and contrast properties (failing at `/4`, as expected) |
| 4. `/5` fingerprint could omit mentions that eligibility reads; named-incidental invariance too permissive | §J.3 keeps uninterpreted non-counterpart mention sets and counterpart notes as inputs, and excludes display-only and genuinely incidental data. Invariance now requires an unchanged fingerprint. New fingerprint-input suite. The pin compares whole assessments | FPI 9/9; invariance-named 0/98 (a P6 target, caused by notes and mentions in the `/4` fingerprint); the legacy pin re-recorded from the unchanged runtime; the bilingual same-outcome contrast |
