## Dedicated Implementation Plan — Language Eligibility and JD Language Detection (WP-L0, revision 2.1; December 8 dependency reconciliation)

**Final status (December 18, 2026):** implemented and **accepted** by Alex (A `fd7979b`, B `bb9f63a`). Later product-owner decisions supersede parts of this plan; they are listed in `LANGUAGE_READER_RESTRUCTURING_P2_P8.md` §17.3 and `PENDING_SPEC_AMENDMENTS.md`. The text below is kept as history.

**Status:** Revision 2 reviewed; Alex approved R1–R5 on December 7, with the revised R3 below. Awaiting applicable parent-plan dependencies and explicit implementation approval. Nothing is implemented, nothing is committed, and no database was touched.\

**Implementation record (December 9, 2026; this note does not change the approved text below).** The plan was implemented as WP-C1 and WP-L1 to WP-L4. Independent verification found two blockers:

- **LE-01:** the §6.2(b) mention-signature rule lets materially different bilingual requirements pass as equivalent. Alex authorized an amendment on December 9: counterpart statement cues with a materiality fallback. It is recorded in `PENDING_SPEC_AMENDMENTS.md` and supersedes §6.2(b) and correction C for complete counterparts.
- **LE-02:** the implementation did not follow §3.6.

Both are corrected; they await independent re-verification and Alex's acceptance.

**Second implementation record** (December 9, after independent re-verification; this does not change the approved text below):
- **LE-01 generalized:** cues are bound to their own language within each clause, and the comparison has four states (equivalent, material difference, unresolved, immaterial). This replaces the equal-cue rule.
- **§3.3 English interpretation corrected:** section context for short bullets, list association, and "either/both" nesting. Unmarked mixed and/or is UNCERTAIN.
- **§3.6 projection made order-independent.**
- **Versions:** reader `language-requirements/4`, rules `language-eligibility-2026-12-09.2`.
- **Where recorded:**
  - real-world evidence base: `JD_LANGUAGE_PATTERNS.md` §4;
  - traceability: `LANGUAGE_REQUIREMENT_TRACEABILITY.md`;
  - amendment text: `PENDING_SPEC_AMENDMENTS.md`.
- **Pending:** independent re-verification and Alex's acceptance.
**Date:** December 7, 2026.\
**Parent roadmap:** `Larger_Normalization_Implementation_Plan.md` (saved separately; not modified by this document).\
**Baseline:** `axelgun92/ai-career-assistant-platform`, `integration/final-evaluator-product` at `d87635111a6340490af8bbd18cfacf3cfe3c4ab0` (re-verified: the remote head equals d876351).

**Key**

- **[V]** verified finding (code at d876351, evidence, or measured offline validation).
- **[A]** approved: Amendment L, or Alex's December 7 decisions.
- **[P]** proposed technical decision within the approved decisions.
- **[Q]** open item needing Alex.
- `C:` = code at d876351.
- `B:` = the Codex evidence bundle.
- `LV2:` = scratch validation scripts in `/tmp/claude-0/-home-user-ai-career-assistant-platform/10772820-f03b-5507-b78f-ce12a7622440/scratchpad/lv2`. These are not product code and are never committed.

---

### 0. Summary (plain English)

**What this adds.** Language eligibility becomes a configurable, deterministic hard requirement checked before paid evaluation.

- It covers:
  - the languages a job description (JD) may be written in;
  - mandatory professional language and proficiency requirements.
- **Your configuration:** English is the accepted JD language, you are a native English speaker, and both rejection switches are on.
- **Outcomes:**
  - A confidently incompatible JD language, or an unmet mandatory requirement, gives **REJECT** before any paid call.
  - Preferred, optional and explicitly unnecessary languages never cause rejection.
  - Anything uncertain gives **Needs Review**.
- Rejected jobs stay stored with their reasons. The existing reversible routing moves them to Dismissed (reason `TRIAGE_REJECT`).
- The evaluator is untouched.

**What changed since revision 1**

| Correction                   | Resolution                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **A. Unsupported languages** | The 55-language allowlist makes franc pick the "closest supported" language for any unknown text, sometimes with apparent confidence. Example: a 150-character Maltese snippet came out as **English**. Three validated safeguards now mark such text **UNRECOGNIZED** (stored as `und`, never as a wrong language): an unrestricted-detector cross-check, an absolute model-fit floor, and a related-language ambiguity test. They work for short and long text. Detection of unsupported languages is **not guaranteed**; residual gaps are listed (§2.1.4). |
| **B. Proficiency**           | Rebuilt. Same-scale comparisons use the original ordered levels: B2 meets B2, C1 meets B2, ILR 2+ does not meet ILR 3. Cross-scale comparisons use conservative, documented intervals and never reject on a near miss. Complete ILR (0–5 with plus levels) and ACTFL (11 levels). Native is its own category; C2 never establishes it. Excellent, advanced and fluent are kept distinct. Prototype: 31/31 expected outcomes.                                                                                                                                   |
| **C. Bilingual postings**    | A complete English version is never sent to review just because a complete foreign version exists. Review happens only when non-English content is not a covered counterpart, or mentions languages or levels that the interpreted English version does not. On the 69 real English JDs this trigger fired 0 times.                                                                                                                                                                                                                                            |
| **D. Working language**      | Five shared semantic classes now separate company working language (note only), role working language (requirement), customer-facing duty (requirement), conditional assignment, and geography or nationality (never a requirement).                                                                                                                                                                                                                                                                                                                           |
| **E. Complete vs partial**   | A complete version must cover the posting's responsibilities and qualifications. Contiguity and length are supporting evidence only. Boilerplate sections still feed requirement extraction.                                                                                                                                                                                                                                                                                                                                                                   |
| **F. Edge cases**            | The rejection switch applies in every state. Incidental English never establishes compatibility. Uncertainty is bypassed only when the whole expression settles it. The language profile is outside the original eligibility fingerprint (verified). Confirmed facts let you assess historical jobs. Parity is defined semantically.                                                                                                                                                                                                                           |

**Decision status** (§14): R1–R5 approved, with R3 revised by Alex. Implementation is not authorized.

---

### 1. Repository and specification reconciliation [V]

1. **Baseline.**
   - `origin/integration/final-evaluator-product` = d876351.
   - This container's branch `claude/gallant-pasteur-y1ou3i` (8b1cc24, an ancestor) carries uncommitted evaluator patches. They are not the baseline and are untouched.
   - Codex confirmed the acceptance checkout is clean at d876351.
2. **Specifications at d876351:**
   - Core AI Framework PRD v1.18, Core Platform TDD v1.21, CS AI Assistant PRD v1.16, CS Assistant TDD v1.16;
   - FINAL_EVALUATOR_SPEC_ADDENDUM (Dec 5);
   - EVALUATOR_STATUS §22 (frozen);
   - CURRENT_PROGRESS, PRODUCT_STATUS, DEVELOPMENT_PLAN, the Architecture and Platform READMEs, AGENTS.md, HANDOFFS.
   - None defines language eligibility. Amendment L plus Alex's December 7 decisions are the requirement source.
3. **Constraints carried over:**
   - shared normalization on every path;
   - explicit evidence only;
   - Unknown when uncertain;
   - user corrections outrank;
   - version-bound evaluator subjects;
   - six released evaluator fields (the language fields are not released);
   - no backfill, database-wide renormalization or automatic paid reevaluation.
4. **Evidence count:** 26 retained real descriptions (21 English, 5 French), plus 49 real adapter-fixture descriptions (48 English, 1 Russian).
5. **Existing behaviour relied on** (verified):
   - REJECT routes to Dismissed through `automaticDismissalReason` (`C:apps/web/src/server/triage-routing.ts:28`). This is reversible; the job and its triage reasons stay stored. Deliberate captures are never routed.
   - Permanent deletion stays an explicit user action only.

---

### 2. Technical investigation and validation findings

#### 2.1 Detector validation

##### 2.1.1 Completed broader validation (revision 1, unchanged) [V]

- `franc@6.2.0` versus `franc-min@6.2.0`:
  - 31-language breadth: 31/31 versus 21/31;
  - 26 retained and 49 fixture real texts: all correct;
  - segment-length accuracy and the short-text sweep (432 samples): with the allowlist, 0 wrong confident results at 100 chars with margin ≥ 0.15 and at 150 chars with margin ≥ 0.05;
  - about 11 ms per job;
  - MIT licence, pure ESM.
- **Q-L1 approved:** `franc@6.2.0`, exact pin.

##### 2.1.2 Unsupported-language risk introduced by the allowlist [V] (`LV2:run5.mjs`, `run6.mjs`, `unsupported.json`)

- **Mechanism.**
  - `francAll(text, {only: ALLOW})` always ranks the allowlisted languages, so unknown text is labelled with the closest supported language.
  - franc's scores are relative: the top language always scores 1. Its margin therefore says nothing about how well that language fits.
- **Test set:** 35 unsupported languages, each a \~400-character customer-success job text, tested at 150, 300 and full length.
  - The texts were written for this validation; they are synthetic and not native-verified.
  - Unknown to franc entirely: Basque, Icelandic, Maltese, Welsh, Irish, Luxembourgish, Faroese, Scottish Gaelic, Frisian, Breton, Occitan.
  - Known to franc but not allowlisted: Swahili, Somali, Zulu, Hausa, Yoruba, Javanese, Cebuano, Malagasy, Haitian, Esperanto, Turkmen, Low German, Latin, Tatar, Tajik, Kyrgyz, Mongolian, Pashto, Sorani, Marathi, Nepali, Yiddish, Scots, Tok Pisin.
- **Observed misclassification with the allowlist alone:**
  - Basque → Indonesian;
  - Icelandic and Faroese → Nynorsk;
  - Maltese → Swedish, and **Maltese 150 chars → English (margin 0.051, which passes revision 1's short-text rule)**;
  - Welsh → Dutch; Irish → Spanish;
  - Luxembourgish → German; Frisian → Afrikaans;
  - Occitan → Catalan;
  - Swahili, Cebuano, Malagasy and Tok Pisin → Tagalog;
  - Turkmen → Turkish;
  - Marathi and Nepali → Hindi (margin 1.0, because script detection leaves one allowlisted Devanagari candidate);
  - Yiddish → Hebrew (margin 1.0);
  - Tajik and Mongolian → Uzbek; Kyrgyz → Kazakh; Pashto and Sorani → Persian.
- **Conclusion:** the revision 1 margin rules alone would have stored false language codes. In one case (short Maltese) that would have produced a false English compatibility.

##### 2.1.3 Safeguards validated [V]

| Safeguard                         | Definition                                                                                                                                                                                                                                                                                                                                                 | Separation achieved                                                                                                                                                                                                                                                                                                                                                                                            |
| --------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **S1 Sentinel**                   | Classify the same text with franc **unrestricted** (all \~187 franc languages). If the unrestricted top language is outside the allowlist (with the one measured alias `sco → eng`), the content is UNRECOGNIZED                                                                                                                                           | Flags every franc-known unsupported language at full length except Yoruba (unaccented text, → Italian at 300 chars). On the 1,327 real ≥120-letter chunks, the sentinel left the allowlist 35 times (34 `sco` = English, 1 `pam`). That is why it is applied to a **language run** (all text of one language, sampled to 2,048 chars), not to single chunks: at run level, 0 of 75 real documents were flagged |
| **S2 Absolute fit**               | The share of the text's trigram occurrences found in the top language's franc model (computed from franc's own data and `trigram-utils`; a test asserts our ranking equals `francAll`'s). Floor **0.30**                                                                                                                                                   | Real whole documents: fit min 0.328, p05 0.379. Supported 31-language sentences: min 0.339. Unknown-to-franc languages: 0.12–0.26 (Basque, Icelandic, Maltese, Welsh, Irish, Faroese, Gaelic, Breton, Latin), all caught. **Not separable:** Luxembourgish 0.34, Frisian 0.34, Occitan 0.40 (related to supported languages)                                                                                   |
| **S3 Related-language ambiguity** | Within fixed confusable groups (deu/nld/afr; dan/nob/nno/swe; the Romance languages; hrv/bos/srp/slv; ces/slk/pol; rus/ukr/bel; bul/mkd; ind/zlm; the Turkic group; lit/lvs; fin/ekk; arb/pes/urd), a length-stable distance gap per trigram between the top language and its nearest group rival below **0.010** records that rival as an **alternative** | Luxembourgish 0.008 (deu\~nld), Frisian 0.006 (afr\~nld) and Low German 0.003 are caught. Supported text: smallest in-group gap 0.0137 (Norwegian vs Danish, a single sentence); real documents ≥ 0.029. **Not caught:** Occitan 0.015 (→ Catalan). Group chunk agreement (≥ 0.75 of the group's chunks must be the top language) adds a second signal: real documents ≥ 0.80; Luxembourgish and Frisian 0.50  |
| **S4 Inseparable sets**           | {hrv, bos, srp} and {ind, zlm} always carry each other as alternatives                                                                                                                                                                                                                                                                                     | Linguistically near-identical in written form; franc's distinctions are not reliable enough to decide eligibility                                                                                                                                                                                                                                                                                              |
| **S5 Script exclusion**           | The dominant script(s) of substantive text (franc's script expressions; ≥ 95% of letters)                                                                                                                                                                                                                                                                  | Deterministic. Lets eligibility establish "not an accepted language" for UNRECOGNIZED text in a script no accepted language uses (e.g. Mongolian Cyrillic or Marathi for an English-only profile), without naming the language                                                                                                                                                                                 |

- **Effect on the 35 unsupported languages at full length:** 31 become UNRECOGNIZED (S1 and/or S2) and 2 become AMBIGUOUS (Luxembourgish, Frisian; S3), so 33 of 35 are caught.
- **Residual:** Occitan (→ Catalan, CONFIDENT), Scots (→ English, deliberate alias), and unaccented Yoruba at 300 characters only (→ Italian).
- **No false flags:** 0 of 75 real documents and 0 of the 31 supported-language texts were flagged.
- **Short text:** among real-document prefixes, the fit floor sends 9/74 to review at 100 chars, 3/75 at 150 chars and 1/75 at 300 chars. This is consistent with Q-L5. There were 0 wrong confident results at 150 chars or more.

##### 2.1.4 Residual limitations (documented, not solved) [V]

- **Not guaranteed:** unsupported-language detection cannot be guaranteed with franc. The safeguards are statistical and were validated on synthetic texts for 35 languages, not native-verified.
- **Related languages unknown to franc** can still be recorded as the related supported language:
  - measured: Occitan → Catalan;
  - untested and plausible: Asturian, Aragonese, Walloon, Alsatian or Swiss German dialect text, Limburgish, Kashubian, Silesian.
  - This affects only profiles that accept the related language. For an English-only profile, the outcome (not English) is still correct.
- **English-like languages and creoles:**
  - Scots is aliased to English;
  - Nigerian Pidgin, Jamaican Patois and similar English-lexifier creoles are not in franc's 187 languages and were not tested; they could be read as English;
  - Tok Pisin was caught by the sentinel.
  - This is the only residual risk that can produce a wrong **compatible** result for an English-only profile. Expected frequency in your searches: very low.
- **Fit depends on franc internals:** the fit and gap measures read franc's bundled model data (franc/data.js, importable because the package has no `exports` map). This is pinned to 6.2.0, and any upgrade requires re-running the validation suite.

#### 2.2 Complete vs partial translation and role coverage [V] (`LV2:detector2.mjs`, `run9.mjs`)

- A prototype adds **role coverage**: responsibilities and qualifications cues from heading and content lexicons in en/fr/de/es/nl/pl.
- 0 changes on the 75 real documents: 69 eng, 5 fra and 1 rus, all CONFIDENT and COMPLETE.

| Constructed case (from real paragraphs)                                                     | Result                                                                                                     |
| ------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| Complete parallel EN+FR, no headings                                                        | both COMPLETE (roles R+Q each)                                                                             |
| Complete parallel EN+DE with headings, either order                                         | both COMPLETE                                                                                              |
| DE complete + EN abridged (intro and duties only, comparable length, single contiguous run) | **MIXED**: EN PARTIAL (`ROLE_COVERAGE_MISSING`). Length and contiguity alone would have called it COMPLETE |
| EN responsibilities + DE requirements                                                       | MIXED (both PARTIAL)                                                                                       |
| FR complete + EN first lines only                                                           | FR COMPLETE, EN INCIDENTAL (`NO_ROLE_CONTENT`)                                                             |
| FR complete + EN company intro                                                              | FR COMPLETE, EN INCIDENTAL                                                                                 |
| EN complete + FR intro paragraph                                                            | EN COMPLETE, FR INCIDENTAL                                                                                 |
| EN complete + German EEO boilerplate                                                        | EN COMPLETE; German as boilerplate only                                                                    |

#### 2.3 Requirement classes, including working language [V] (`LV2:run10.mjs`, 27 sentences)

- **Shared prototype rules:**
  - a language name used as a language (medium, skill, speaker, level, or a "Languages:" list) versus as a nationality or market adjective;
  - the subject (company versus role);
  - strength cues;
  - conditional assignment;
  - and/or operators.
- **First run: 22 of 27 sentences matched the intended class.** The 5 misses, plus one conservative result, are the specification for WP-L1:

| Gap                                                                                                   | Status / needed in WP-L1                                    |
| ----------------------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| Plural agreement ("English and German are required") was missed                                       | fixed in the prototype                                      |
| "Support our German-speaking customers" was read as a requirement                                     | prototype changed to UNCERTAIN; superseded by approved R3: direct customer-facing responsibility implies REQUIRED; revised behavior must be tested |
| Nested tree (the L1 example) produced a single ANY_OF                                                 | clause segmentation                                         |
| iMerit "native or fluent speakers of …" read "or" between levels as between languages                 | operator attachment                                         |
| "Languages: English (native), German (B2)" has no strength by itself                                  | section context                                             |
| "part of our French team" came out UNCERTAIN rather than a nationality note (conservative, not wrong) | add organisational nouns to the geography/nationality class |

- **Verified class separation:**
  - "Our working language is English" → company note;
  - "All work in this position is conducted in German" → role requirement;
  - "Our headquarters are in Germany" → no language;
  - "You will support German customers in English" → English duty;
  - "You will manage our German accounts" → not a requirement;
  - "Support our German-speaking customers" → UNCERTAIN in the prototype; approved R3 supersedes this result with REQUIRED for direct assigned communication duties;
  - "If assigned to the DACH region, fluent German is required" → conditional.
- **Language-name lexicons:** Node's ICU (`Intl.DisplayNames`) supplies language names in every allowlisted language ("Englisch", "anglais", "angielski", …). This enables a language-mention signature for non-English text without hand-written word lists.
- **Real-corpus check:** 0 of 69 real English JDs contain non-English content mentioning a language or CEFR level.
- **Signature test:** a German counterpart stating "Deutsch- und Englischkenntnisse" against an English version stating only English → mismatch {de, en} ⊄ {en}.

#### 2.4 Proficiency comparison [V] (`LV2:run11.mjs`)

- The §5 representation and rules give **31/31** expected outcomes:
  - equality, higher and lower on CEFR, ILR (including 0+ and plus levels) and ACTFL;
  - ILR-named levels equal to ILR;
  - cross-scale MET, UNMET and UNCERTAIN;
  - native required against native, C2 and B2;
  - ILR 5 required against C2;
  - fluent, excellent, advanced and strong kept distinct;
  - unspecified level;
  - language absent;
  - written, spoken and both modality overrides.

#### 2.5 Integration findings [V]

1. **Evaluator subject.** `mapOpportunity` spreads withheld values, so withheld keys remain in the subject (`C:database/src/evaluation-repository.ts:80-87`). The new fields must be **omitted**. `rawSources.rawPayload` already contains the raw API item, including its `language`.
2. **Triage fingerprint.**
   - It hashes `{rules, opportunity, preferences, eligibility, profile}` (`C:apps/web/src/server/pre-evaluator-triage-service.ts:95-101`).
   - The `eligibility` component is an explicit projection `{authorizedRegions, citizenshipRegions}` of the `UserEligibility` row (`C:database/src/pre-evaluator-triage-repository.ts:140-145`). A new `languageProfile` column therefore does not enter it, provided the projection stays explicit; a guard test is required.
   - `updatedAt` is not in it.
   - `reassessStaleTriage` runs after eligibility and profile saves and at worker start (`C:retrieval-worker-cli.ts:72`). A changed fingerprint re-triages the job.
3. **Admission:** EVALUATE plus CURRENT is required (`C:evaluation-service.ts:307-312, 480, 575, 629`).
4. **Eligibility API:** the body schema is `.strict()` with two string fields (`C:eligibility-api.ts:13-18`). Adding `languageProfile` needs a schema change. A save without the key must keep the stored profile.
5. **Shared helpers** in `C:job-text-facts.ts` (183–532) are private; export them only.
6. **Content hash:** `sourceFacts` must also be in `material` (`C:listing.ts:110`). Under X1(a), Greenhouse, SmartRecruiters and Workable listings gain a new version on their next retrieval.
7. **Confirmed-fact suggestions:** `suggestedConfirmableFields` maps reason codes to fields by regex (`C:apps/web/src/components/confirmed-facts/suggested-fields.ts`). There is an extraction-preview pattern from the manual form (M2) to reuse.

---

### 3. Technical design [P]

#### 3.1 Modules

| Module                                                            | Responsibility                                                                                                                                                                                                                                                                                                                                              |
| ----------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| packages/core/src/language.ts (new, pure)                         | Language code table: BCP-47 primary subtag (ISO 639-1, else 639-3; franc lvs→lv, ekk→et, nob→nb, nno→nn, zlm→ms, arb→ar, pes→fa, als→sq, cmn→zh), English name, endonym and script(s). Proficiency scales, axis intervals and employer-term table (§5). Zod schemas (§4). `compareProficiency`, `evaluateExpression`, `languageEligibility(facts, profile)` |
| packages/core/src/language-names.json (new, generated, committed) | Language names in each allowlisted language from ICU, generated by a dev script (`pnpm language:names`). Committed so the runtime never depends on ICU data                                                                                                                                                                                                 |
| packages/normalization/src/language-detection.ts (new)            | `detectJdLanguages(description, {structuredPostingLanguage})` → `JdLanguageFacts` (§3.2). Wraps `franc` (allowlist, sentinel, fit, gap, script)                                                                                                                                                                                                             |
| packages/normalization/src/language-roles.ts (new)                | Role-coverage cues (responsibilities, qualifications) for headings and content in en/fr/de/es/nl/pl. A maintained resource                                                                                                                                                                                                                                  |
| packages/normalization/src/language-requirements.ts (new)         | `readLanguageRequirements(description, detection)` → `LanguageRequirementFacts` (§3.3). English interpretation. Language-mention signatures for non-English content                                                                                                                                                                                         |
| `job-text-facts.ts` (exports only)                                | Export `textSource`, `sentences`, `labelledValues`, `collapse`, `trimEnd`, `marker` and the conditional and negation idioms. Zero behaviour change, proven by the differential                                                                                                                                                                              |
| `retrieved.ts`, `index.ts`                                        | Call both readers once per normalization; provenance; the two new output fields                                                                                                                                                                                                                                                                             |
| packages/core/src/opportunity.ts, `retrieval.ts`                  | Optional `jdLanguage` and `languageRequirements` (no default), plus `sourceFacts.postingLanguage`                                                                                                                                                                                                                                                           |
| domains/customer-success/src/triage/pre-evaluator-triage.ts       | `languageReasons(...)`                                                                                                                                                                                                                                                                                                                                      |

#### 3.2 Detection algorithm (parameters `jd-language/2`)

1. **Input:** the stored description only. URLs and e-mail addresses are removed. Excluded: title, page context, UI or URL locale, `<html lang>`, headquarters, location, hiring geography, customer nationality.
2. **Sections and boilerplate:** as revision 1.
   - Heading: ≤ 60 chars, ≤ 8 words, no terminal punctuation or a single colon.
   - Boilerplate lexicon (EEO, diversity, privacy, GDPR, benefits; en/fr/de/es/nl/pl).
   - Boilerplate is excluded **from coverage only**; it is still passed to requirement extraction (§3.3).
3. **Chunks:** at least 120 letters within a section. Each is classified with the allowlist, recording the top language and margin.
4. **Scripts:** substantive letters per script, recorded as shares.
5. **Short documents** (substantive < 300 chars):
   - < 100 chars → INSUFFICIENT;
   - 100–149 chars → margin ≥ 0.15;
   - ≥ 150 chars → margin ≥ 0.05;
   - **and** S1 sentinel agreement **and** S2 fit ≥ 0.30;
   - a sentinel or fit failure → UNRECOGNIZED; a margin failure → UNCERTAIN.
6. **Long documents, per language run** (all substantive chunks of one language, sampled evenly up to 2,048 chars):
   - S1 and S2 failure → the run is `und` (UNRECOGNIZED), with `closestSupported` kept for transparency;
   - S3 gap < 0.010 or group chunk agreement < 0.75 → alternatives recorded (AMBIGUOUS);
   - S4 sets always add alternatives.
7. **Coverage:**
   - Share of substantive letters per language; the primary is the largest.
   - A secondary share < 0.15 → INCIDENTAL.
   - A minority language (share < 0.30) with no role content while another language has role content → INCIDENTAL (`NO_ROLE_CONTENT`) **[R2]**.
   - Otherwise, with two or more non-incidental languages, a language is **COMPLETE** only if:
     - **(a)** its role set is non-empty and contains every role found in the other non-incidental languages (required evidence); and
     - **(b)** it forms a single contiguous run and its letter ratio to the counterpart is within [0.6, 1/0.6] (supporting evidence).
   - Failing (b) → PARTIAL (`NOT_CONTIGUOUS` / `LENGTH_MISMATCH`). Failing (a) → PARTIAL (`ROLE_COVERAGE_MISSING`).
   - If no version has determinable roles → UNCERTAIN (`ROLE_COVERAGE_UNDETERMINED`).
   - If any non-incidental language is PARTIAL, every COMPLETE language becomes PARTIAL (`COUNTERPART_PARTIAL`) and the state is MIXED.
   - With one non-incidental language, it is COMPLETE.
8. **State** (first match):
   1. INSUFFICIENT;
   2. UNRECOGNIZED (any non-incidental `und` run);
   3. MIXED;
   4. UNCERTAIN (whole-text classification disagrees with every COMPLETE language, or roles are undeterminable);
   5. AMBIGUOUS (a COMPLETE language has alternatives);
   6. CONFIDENT.
9. **Structured posting language:** recorded. Disagreement with a CONFIDENT or AMBIGUOUS primary sets `structuredDisagreement`, which gives Review (L-D5).
10. **Parameters:** all held in the exported constant `jdLanguageDetectionParameters` (`jd-language/2`). A change is an INTENDED differential change citing a decision.

#### 3.3 Requirement interpretation (shared)

- **Input:** every English chunk, **including boilerplate sections** (correction E). Section headings give the default strength:
  - Requirements, Must-have, Qualifications → REQUIRED;
  - Nice to have, Preferred, Bonus → PREFERRED;
  - explicit wording in the sentence overrides the heading.
- **Semantic classes:** each is decided by shared rules on the sentence (the role of the language name, its subject, strength cues, operators). There are no posting-specific phrases.

| Class                                | Rule (generalized)                                                                                                                                                                                                                                                | Representation                                                                 |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ |
| Mandatory                            | must, required, essential, mandatory, need to, "(required)", requirement section                                                                                                                                                                                  | LANGUAGE leaf REQUIRED, `basis: EXPLICIT`                                      |
| Minimum level                        | CEFR (Pre-A1…C2 with plus levels), ILR 0–5 (with +), ILR level names, ACTFL (11 levels), "or above" / "at least"                                                                                                                                                  | `proficiency{source: SCALE, minimum}`                                          |
| Native / bilingual                   | native, native speaker, mother tongue → NATIVE category; "bilingual" → ILR 5 level; native-level / near-native → interval [4.5, 5]                                                                                                                                | §5                                                                             |
| Employer terms                       | basic … excellent, fluent (professional context only), proficient, business level                                                                                                                                                                                 | `source: EMPLOYER_TERM`, own interval or UNMAPPED (§5)                         |
| Preferred / optional                 | preferred, desirable, a plus, nice to have, ideally, asset                                                                                                                                                                                                        | PREFERRED or OPTIONAL                                                          |
| Explicitly unnecessary               | not required, not necessary, no X needed                                                                                                                                                                                                                          | NOT_REQUIRED                                                                   |
| Simultaneous / alternatives / nested | and, both…and, as well as / or, either…or, and/or, "X accepted instead of Y" / clause segmentation                                                                                                                                                                | ALL_OF / ANY_OF / tree                                                         |
| Per-language level and modality      | the level or modality word next to each language; written, spoken, oral, verbal, both                                                                                                                                                                             | per leaf                                                                       |
| **Company working language**         | subject is the company, team or organisation ("our working language is English", "we are an English-speaking company")                                                                                                                                            | note `COMPANY_WORKING_LANGUAGE`, never a leaf                                  |
| **Role working language**            | subject is the role, position or the candidate's own work ("all work in this position is conducted in German", "you will work exclusively in French")                                                                                                             | REQUIRED leaf, `basis: ROLE_WORKING_LANGUAGE`, level UNSPECIFIED unless stated |
| **Customer-facing duty**             | the language is the medium of a stated duty ("support customers in Spanish", "must speak German to support assigned DACH customers"); a declarative duty statement without a modal verb is still REQUIRED **[R3]**                                                | REQUIRED leaf, `basis: DUTY`                                                   |
| **Conditional assignment**           | if / when / where / should you / depending on / in case, plus an assignment                                                                                                                                                                                       | leaf `condition{kind: ASSIGNMENT, sourceApplicability}`                        |
| **Geography / nationality**          | a country name; a language adjective qualifying customers, clients, markets, accounts, companies, teams, offices or headquarters, without a language-use cue ("supporting customers throughout Germany", "manage our German accounts", "part of our French team") | note `NATIONALITY_OR_GEOGRAPHY`, never a leaf                                  |
| Speaker population / direct duty     | A language-defined customer population directly tied to the candidate’s communication responsibilities (support, relationship management, onboarding, etc.) strongly implies a requirement, unless explicit alternative communication language overrides it. Company context alone is not a requirement; unresolved conditional assignments remain conditional. **[R3]**                                                                                                                                     | REQUIRED leaf `basis: DUTY`, level UNSPECIFIED unless stated; conditional or genuinely ambiguous cases retain uncertainty |
| Ambiguous / unparsed                 | requirement-like wording that cannot be parsed                                                                                                                                                                                                                    | UNCERTAIN node, added to the root ALL_OF so it cannot be bypassed              |
| Conflict                             | the same language REQUIRED and PREFERRED, or incompatible levels                                                                                                                                                                                                  | UNCERTAIN node `reason: CONFLICT` with both readings                           |

- **Non-English content** is never interpreted. For each non-English portion the reader records:
  - its language and coverage;
  - whether it is the **counterpart** of a COMPLETE interpreted English version;
  - its **language-mention signature**: languages named (from the committed ICU name table, matching word stems, including compounds such as "Deutschkenntnisse") and CEFR codes.
- **Material uncertainty** is determined at eligibility time (§6.2).

#### 3.4 Persistence, projection and confirmed facts

- **Columns:** `Opportunity.jdLanguage Json @default("{}")` and `Opportunity.languageRequirements Json @default("{}")`. `{}` means UNASSESSED.
- **Provenance:** `detector:jd-language` (up to 3 excerpts of at most 300 chars); `rawText:language-requirement`; `source.postingLanguage`.
- **Projection groups:** `["jdLanguage"]` and `["languageRequirements"]`.
  - Extension re-reads follow the evidence-only rule: a NONE_STATED result does not erase a saved STATED one; an explicit NOT_REQUIRED does.
  - API sources replace.
- **X1(a) [A]\:** assessment happens on legitimate re-observation only (a new source version, an extension D1 re-read). No backfill, bulk renormalization or automatic reevaluation.
- **Confirmed facts:**
  - `jdLanguages {completeVersions: LanguageCode[]}`;
  - `languageRequirements {expression: Node | null, none: boolean}`.
  - They overlay triage only and are never evaluator input.
- **Historical opportunities (UNASSESSED) [P]\:**
  - "Add missing information → Languages" lets you confirm posting languages and/or requirements.
  - It shows a **non-persisted suggestion** computed on request by running both readers over the stored description, through a read-only preview endpoint (the M2 extraction-preview pattern).
  - Only your confirmation is stored, with provenance USER. No normalized field is written and no new source version is created.
  - Effects:
    - that one opportunity gains the language fingerprint component and is re-triaged;
    - confirming only posting languages leaves requirements NOT_ASSESSED (no reason; shown as "Requirements not assessed");
    - a later re-observation still writes normalized facts; confirmed facts keep precedence.

#### 3.5 Profile

- **Storage:** `UserEligibility.languageProfile Json?` (null = not configured). It is platform-level and outside the evaluator profile.
- **API:** `/api/eligibility` accepts an optional `languageProfile`. If the key is absent, the stored value is kept. `null` clears it.
- **Separation:** accepted JD languages are distinct from professional languages.
- **Native:** a per-language flag, not a level.
- **No hard-coding:** your preferences are data.

#### 3.6 Triage integration and fingerprint neutrality

- **Loading:** `loadAssessmentInput` additionally selects the two fields, `languageProfile` and the language confirmed facts. The existing `eligibility` projection stays exactly `{authorizedRegions, citizenshipRegions}`, so the **language profile is excluded from the original component**.
- **`prepare()`** removes the language fields from the `opportunity` object before the existing triage and fingerprint.
- **Fingerprint:**
  - The `language` component `{rules: languageEligibilityRulesVersion, facts, confirmed, profile}` is added **only if** the language is assessable: facts ASSESSED, or confirmed language facts exist.
  - Unassessed opportunities therefore keep byte-identical fingerprints, whatever the profile.
  - `customerSuccessTriageRulesVersion` is unchanged. A language rules change re-triages only assessable jobs.
- **Profile save and worker start:** `reassessStaleTriage` finds unassessed jobs CURRENT and writes nothing; only assessable jobs are re-triaged.

#### 3.7 UI

- **Profile → Work eligibility → Languages** (the same form and save):
  - accepted JD languages (multi-select; at least one once configured);
  - professional languages: language, "Native speaker" checkbox, scale (CEFR / ILR / ILR named levels / ACTFL), level, optional written and spoken overrides, your own wording;
  - the two switches;
  - Clear;
  - validation;
  - accessibility (labels, `aria-describedby`, fieldset and legend, accessible names on add and remove).
- **Opportunity page:**
  - **Posting language** row: languages, coverage, roles, state; an "Unrecognized language" or "Could be X or Y" wording; the structured posting language; "Not assessed".
  - **Language requirements** row: a nested plain-text rendering, notes ("Company working language: English", "Mentions Germany as a market — not a requirement"), uncertain parts, uninterpreted foreign content with the languages it mentions, and evidence.
  - `LanguageEligibilityNote`.
- **Elsewhere:**
  - Add missing information: the languages entry plus the suggestion (§3.4).
  - `suggested-fields.ts`: maps `^language-` codes.
  - Dashboard: reasons and filters via the existing rendering; `needs-review-diagnostic.ts` gets a `language` family.
  - Rejected jobs: visible in Dismissed with reason `TRIAGE_REJECT` and the language reason text, available to analytics.

---

### 4. Data contracts [P] (zod in packages/core/src/language.ts)

#### 4.1 `jdLanguage`

```
type LanguageCode = string; // BCP-47 primary subtag; "und" only for unrecognized content
type Role = "RESPONSIBILITIES" | "QUALIFICATIONS";
type JdLanguageFacts = {} /* UNASSESSED */ | {
  status: "ASSESSED"; schemaVersion: 2;
  detector: { name: "franc"; version: "6.2.0"; parameters: "jd-language/2" };
  state: "CONFIDENT" | "AMBIGUOUS" | "MIXED" | "UNRECOGNIZED" | "UNCERTAIN" | "INSUFFICIENT";
  scripts: Array<{ script: string /* ISO 15924, e.g. "Latn", "Cyrl" */; share: number }>;
  languages: Array<{
    code: LanguageCode;                          // "und" when S1/S2 fail
    closestSupported: LanguageCode | null;       // only for "und": transparency, never used as a fact
    alternatives: LanguageCode[];                // related languages not excluded (S3/S4)
    coverage: "COMPLETE" | "PARTIAL" | "INCIDENTAL";
    coverageReason: null | "NO_ROLE_CONTENT" | "ROLE_COVERAGE_MISSING" | "ROLE_COVERAGE_UNDETERMINED"
                  | "COUNTERPART_PARTIAL" | "NOT_CONTIGUOUS" | "LENGTH_MISMATCH" | "MINOR_SHARE";
    share: number; sections: number; roles: Role[];
    confidence: { margin: number | null; fit: number | null; groupGap: number | null;
                  groupAgreement: number | null; sentinel: "AGREES" | "DISAGREES" | "NOT_APPLICABLE" };
  }>;
  boilerplateLanguages: LanguageCode[];
  structuredPostingLanguage: LanguageCode | null; structuredDisagreement: boolean;
  substantiveCharacters: number;
  evidence: Array<{ code: LanguageCode; excerpt: string }>; // at most 3 × 300 chars
};
```

- Profile-independent: no field states acceptance.

#### 4.2 `languageRequirements`

```
type Proficiency = {
  stated: string | null;                                   // original wording, always preserved
  source: "SCALE" | "EMPLOYER_TERM" | "NATIVE_CATEGORY" | "UNSPECIFIED";
  scale: "CEFR" | "ILR" | "ILR_NAMED" | "ACTFL" | null;     // for SCALE
  level: string | null;                                    // original ordered level: "B2", "2+", "ADVANCED_HIGH", "PROFESSIONAL_WORKING"
  term: string | null;                                     // for EMPLOYER_TERM: "fluent", "excellent", …
  context: "PROFESSIONAL" | "UNDETERMINED" | null;         // needed for "fluent"
  minimum: boolean;
  axis: [number, number] | null;                           // ILR-axis interval (§5); null when unmapped/unspecified
  mapping: "EXACT" | "APPROXIMATE" | "UNMAPPED" | "UNSPECIFIED" | "CATEGORY";
};
type Condition = { text: string; kind: "ASSIGNMENT" | "DUTY_SCOPE" | "OTHER";
                   sourceApplicability: "ALWAYS" | "NEVER" | "UNDETERMINED"; evidenceId: string };
type Node =
  | { type: "ALL_OF" | "ANY_OF"; children: Node[]; evidenceIds: string[] }
  | { type: "LANGUAGE"; language: LanguageCode; strength: "REQUIRED" | "PREFERRED" | "OPTIONAL" | "NOT_REQUIRED";
      basis: "EXPLICIT" | "ROLE_WORKING_LANGUAGE" | "DUTY" | "LABELLED_LIST";
      proficiency: Proficiency; modality: "ANY" | "WRITTEN" | "SPOKEN" | "BOTH";
      condition: Condition | null; evidenceIds: string[] }
  | { type: "UNCERTAIN"; reason: "UNPARSED" | "CONFLICT" | "AMBIGUOUS_STRENGTH" | "AMBIGUOUS_LANGUAGE" | "SPEAKER_POPULATION";
      readings: Node[]; evidenceIds: string[] };
type LanguageRequirementFacts = {} /* UNASSESSED */ | {
  status: "ASSESSED"; schemaVersion: 2; reader: "language-requirements/2";
  summary: "NONE_STATED" | "STATED" | "AMBIGUOUS" | "CONFLICTING";  // derived from expression
  expression: Node | null;                                            // root ALL_OF; every unresolved statement is a child
  notes: Array<{ kind: "COMPANY_WORKING_LANGUAGE" | "NATIONALITY_OR_GEOGRAPHY"; language: LanguageCode | null; reason: string; evidenceId: string }>;
  uninterpreted: Array<{ language: LanguageCode; coverage: "COMPLETE" | "PARTIAL" | "INCIDENTAL" | "BOILERPLATE";
                         counterpartOf: LanguageCode | null;          // the interpreted COMPLETE version it mirrors, if any
                         mentions: { languages: LanguageCode[]; cefrLevels: string[] }; evidenceIds: string[] }>;
  interpretedMentions: { languages: LanguageCode[]; cefrLevels: string[] }; // the English version's signature
  evidence: Array<{ id: string; text: string; sourceField: string; section: "SUBSTANTIVE" | "BOILERPLATE" }>;
};
```

- **L1 example:** `ALL_OF(en REQUIRED NATIVE_CATEGORY, ANY_OF(fr REQUIRED WRITTEN CEFR B2 minimum, de REQUIRED ILR_NAMED PROFESSIONAL_WORKING))`, with per-leaf evidence.

#### 4.3 `LanguageProfile`

```
type UserProficiency = { scale: "CEFR" | "ILR" | "ILR_NAMED" | "ACTFL"; level: string; stated: string | null };
type LanguageProfile = {
  schemaVersion: 2;
  acceptedJdLanguages: LanguageCode[];                         // ≥ 1
  languages: Array<{ code: LanguageCode; native: boolean;
                     proficiency: UserProficiency | null;       // required unless native
                     written?: UserProficiency; spoken?: UserProficiency }>;
  rejectUnsupportedJdLanguage: boolean; rejectUnmetMandatory: boolean;
};
```

- **Validation:**
  - known codes;
  - no duplicates;
  - level valid for its scale;
  - native or a proficiency is required;
  - `stated` at most 80 chars;
  - at most 20 languages.
- **Your initial data:** `{acceptedJdLanguages: ["en"], languages: [{code: "en", native: true, proficiency: null}], rejectUnsupportedJdLanguage: true, rejectUnmetMandatory: true}`.

---

### 5. Proficiency representation and comparison [P] (refines approved Q-L3)

#### 5.1 Representation

- **Ordered levels per scale:** comparisons on the same scale use these directly.
  - **CEFR:** Pre-A1 < A1 < A2 < A2+ < B1 < B1+ < B2 < B2+ < C1 < C2.
  - **ILR:** 0 < 0+ < 1 < 1+ < 2 < 2+ < 3 < 3+ < 4 < 4+ < 5.
  - **ILR named levels** (the names used on profiles and in postings): No proficiency 0 · Elementary 1 · Limited working 2 · Professional working 3 · Full professional 4 · Native or bilingual 5. These are ILR base levels, so they are **exact** against ILR.
  - **ACTFL:** Novice Low < Novice Mid < Novice High < Intermediate Low < Intermediate Mid < Intermediate High < Advanced Low < Advanced Mid < Advanced High < Superior < Distinguished.
- **Native:** a separate **category** (the profile flag; or "native speaker" or "mother tongue" in a posting). It is not a level, and no level establishes it. **C2 never establishes native.**

#### 5.2 Cross-scale axis (approximate; ILR axis 0–5, a plus level = +0.5)

| Scale           | Interval per level                                                                                                                                                                                                                                                                                                                                                         | Basis                                                                                                                                                |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| ILR / ILR named | the level itself (point)                                                                                                                                                                                                                                                                                                                                                   | exact                                                                                                                                                |
| ACTFL           | NL, NM [0,0]; NH [0.5,0.5]; IL, IM [1,1]; IH [1.5,1.5]; AL, AM [2,2]; AH [2.5,2.5]; Superior [3,4.5]; Distinguished [4,4.5]                                                                                                                                                                                                                                                | ACTFL's published ACTFL–ILR correspondence (approximate)                                                                                             |
| CEFR            | Pre-A1 [0,0.5]; A1 [0.5,1]; A2, A2+ [1,1.5]; B1 [1.5,2]; B1+ [1.5,2.5]; B2 [2,3]; B2+ [2.5,3]; C1 [3,3.5]; C2 [3.5,4.5]                                                                                                                                                                                                                                                    | No official CEFR–ILR correspondence: deliberately wide intervals; C2 caps below ILR 5                                                                |
| Employer terms  | basic, beginner [0.5,1]; elementary [0.5,1.5]; conversational [1,2]; intermediate, working knowledge [1.5,2.5]; good command, good level [2,3]; professional, business level [2.5,3.5]; proficient [2,4]; **advanced [2,4]**; **excellent [3,4.5]**; **fluent (professional context) [4,4]** (L-D1: full professional); near-native, native-level [4.5,5]; bilingual [5,5] | Each term has its own interval; none are equated. "Fluent" without professional context, "strong", "solid" and "good communication" are **UNMAPPED** |

#### 5.3 Comparison rules

| Case                                                | Result                                                                                                                          |
| --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| The user lacks the language                         | UNMET                                                                                                                           |
| The user is native in the language                  | MET (for any level requirement and for the NATIVE category)                                                                     |
| Requirement NATIVE category, the user is not native | UNMET if the user's axis high < 4 (clearly below near-native); otherwise UNCERTAIN (e.g. C2, ILR 4+, ILR 5)                     |
| Requirement unspecified or UNMAPPED                 | MET if native; otherwise UNCERTAIN (no invented minimum; L-D1)                                                                  |
| **Same scale**                                      | ordered levels: user ≥ requirement → MET; otherwise UNMET (exact). ILR and ILR named levels count as one scale family           |
| **Cross-scale or employer term**                    | MET if user low ≥ requirement high; UNMET only if requirement low − user high ≥ **1.0** (a full ILR level); otherwise UNCERTAIN |
| Modality                                            | WRITTEN or SPOKEN uses that override if given, else the general level; BOTH evaluates both and combines with ALL_OF             |
| `minimum` flag                                      | informational; the comparison is always "at least"                                                                              |

- **Examples (validated):**
  - B2 meets B2; C1 meets B2; B1 does not meet B2;
  - ILR 2+ does not meet ILR 3;
  - C1 meets ILR 3 (C1 low = 3); B2 against ILR 3 → UNCERTAIN; A2 against ILR 3 → UNMET;
  - C2 against native → UNCERTAIN; B2 against native → UNMET;
  - C1 against "fluent" (professional) → UNCERTAIN; B2 against "fluent" (professional) → UNMET;
  - C1 against "excellent" → UNCERTAIN; ILR 4+ against "excellent" → MET;
  - unspecified against C1 → UNCERTAIN.

#### 5.4 Recursive evaluation (eligibility time; never stored)

- **LANGUAGE leaf:**
  - PREFERRED, OPTIONAL or NOT_REQUIRED → NA.
  - REQUIRED → comparison, then the condition:
    - NEVER → NA;
    - ALWAYS or none → the result;
    - UNDETERMINED → UNRESOLVED applicability: MET stays MET, otherwise UNCERTAIN (`condition-unresolved` tag).
- **UNCERTAIN node:** evaluate every reading. If **all readings agree** (MET/NA or UNMET), use that result. Otherwise, or with no readings, UNCERTAIN.
- **ANY_OF:**
  - ignore NA;
  - any MET → MET (this **conclusively** resolves sibling uncertainty);
  - all non-NA UNMET → UNMET;
  - otherwise UNCERTAIN;
  - all NA → NA.
- **ALL_OF:**
  - ignore NA;
  - any UNMET → UNMET (conclusive);
  - otherwise any UNCERTAIN → UNCERTAIN;
  - otherwise MET;
  - all NA → NA.
- **Root:** unresolved statements are root children, so uncertainty can only be bypassed by these conclusive rules (correction F).

---

### 6. Eligibility rules [P]

#### 6.1 JD language (`A` = accepted set; a language "counts" only at COMPLETE or PARTIAL coverage, never INCIDENTAL)

| # | Situation                                                                                                               | Result                                | Reason                            |
| - | ----------------------------------------------------------------------------------------------------------------------- | ------------------------------------- | --------------------------------- |
| 0 | No profile / facts UNASSESSED with no confirmed language facts                                                          | NOT_CONFIGURED / NOT_ASSESSED         | none                              |
| 1 | INSUFFICIENT                                                                                                            | Review                                | `language-detection-insufficient` |
| 2 | UNCERTAIN, or `structuredDisagreement`                                                                                  | Review                                | `language-detection-uncertain`    |
| 3 | A COMPLETE language l ∈ A whose alternatives are all ⊆ A, state CONFIDENT or AMBIGUOUS                                  | compatible (incl. complete bilingual) | —                                 |
| 4 | A COMPLETE language l ∈ A, but an alternative ∉ A                                                                       | Review                                | `language-detection-uncertain`    |
| 5 | MIXED and an accepted language is PARTIAL                                                                               | Review                                | `language-detection-uncertain`    |
| 6 | CONFIDENT, AMBIGUOUS or MIXED, and no counting language or alternative is in A (accepted content at most INCIDENTAL)    | **unsupported established**           | `language-jd-unsupported`         |
| 7 | UNRECOGNIZED and S5 script exclusion holds (no language in A uses any script with ≥ 5% of substantive letters) **[R1]** | **unsupported established**           | `language-jd-unsupported`         |
| 8 | UNRECOGNIZED otherwise                                                                                                  | Review                                | `language-jd-unrecognized`        |

- **"Unsupported established"** → REJECT when `rejectUnsupportedJdLanguage`, otherwise Review (same code).
- The switch applies identically to rows 6 and 7, so it covers every state that can establish unsupported. Rows 1, 2, 4, 5 and 8 are Review regardless of the switch.

#### 6.2 Requirements

- **Root result:** MET or NA → compatible. UNMET → `language-requirement-unmet` (REJECT when `rejectUnmetMandatory`, otherwise Review). UNCERTAIN → `language-requirement-ambiguous`, or `language-requirement-condition-unresolved` when only unresolved conditions remain.
- **Uninterpreted foreign content (Q-L4 with safeguards).** This is evaluated only if the JD result is compatible (row 3). Material uncertainty exists, and gives Review (`language-requirements-not-interpreted`), when any `uninterpreted` entry:
  - **(a)** is not a counterpart of the interpreted COMPLETE English version (PARTIAL, INCIDENTAL or BOILERPLATE content) **and** has non-empty mentions; or
  - **(b)** is a counterpart, but its mentions ⊄ `interpretedMentions` (it names languages or CEFR levels the English version does not).
- A complete counterpart with consistent mentions never triggers Review (correction C).
- **Accepted non-English versions:** when the only accepted COMPLETE version is non-English (a profile accepting e.g. German), its requirements are uninterpreted. Non-empty mentions → Review; none → no reason.

#### 6.3 Combination and storage

- Any REJECT → REJECT; otherwise any review reason → NEEDS_REVIEW.
- Language never removes another triage reason. The existing outcome rule is unchanged. The admission gate is unchanged.
- Confirmed language facts replace normalized ones for eligibility.
- **Reasons:** name the field, the language(s), the level(s) and the state, and link to the evidence.
- **Rejected jobs:** stored; routed to Dismissed by the existing reversible rule; reasons retained.

#### 6.4 Outcomes with your profile (English accepted, native English, both switches on)

| Case                                                                         | Outcome                               |
| ---------------------------------------------------------------------------- | ------------------------------------- |
| English JD from a German or Polish company                                   | Compatible                            |
| French-only JD                                                               | Reject                                |
| Fluent German required                                                       | Reject                                |
| French B2 required                                                           | Reject                                |
| German preferred                                                             | Compatible                            |
| Dutch a plus                                                                 | Compatible                            |
| English required + Polish desirable                                          | Compatible                            |
| English or German required                                                   | Compatible                            |
| English and German required                                                  | Reject                                |
| No requirements                                                              | Compatible                            |
| Ambiguous mandatory requirement                                              | Needs Review                          |
| English JD with foreign boilerplate                                          | Compatible                            |
| Bilingual JD with a complete English version (consistent mentions)           | Compatible                            |
| Must speak German to support assigned DACH customers                         | Reject                                |
| German required for one of several optional market assignments (unresolved)  | Needs Review                          |
| German preferred when supporting DACH customers                              | Compatible                            |
| Supporting German customers in English                                       | Compatible                            |
| Supporting customers throughout Germany                                      | No requirement (Compatible)           |
| *(new)* "All work in this position is conducted in German"                   | Reject                                |
| *(new)* "Our working language is English"; "Our headquarters are in Germany" | Compatible (notes only)               |
| *(new)* "Support our German-speaking customers"                              | Reject (strongly implied direct duty) |
| "Manage relationships with French-speaking clients" | Reject |
| "Our company serves German-speaking markets" | Compatible (company context) |
| "Support German-speaking customers in English" | Compatible (explicit medium) |
| "You may occasionally be assigned German-speaking customers" | Needs Review (unresolved condition) |
| *(new)* Bilingual: German counterpart also requires German, English does not | Needs Review (`not-interpreted`)      |
| *(new)* French JD with an English intro or first lines only                  | Reject (English INCIDENTAL)           |
| *(new)* German duties + English abridged summary without qualifications      | Needs Review (MIXED)                  |
| *(new)* Maltese, Icelandic or Basque JD (UNRECOGNIZED, Latin script)         | Needs Review                          |
| *(new)* Mongolian or Marathi JD (UNRECOGNIZED, non-Latin script)             | Reject                                |
| *(new)* Luxembourgish JD (AMBIGUOUS de\~nl)                                  | Reject (neither alternative accepted) |
| *(new)* Switch off: French-only JD                                           | Needs Review                          |

---

### 7. Source and acquisition-method integration [P]

- **Shared path:** both readers run in `createRetrievedOpportunityNormalizer` (API, FEED, EMBEDDED, PUBLIC, Mode A, Mode B) and `createManualOpportunityNormalizer` (manual, paste). There are no source-specific parsers and no new page requests. Mode B is unchanged.
- **Structured posting language** (corroboration only): Greenhouse `job.language`, SmartRecruiters `language.code`, Workable `job.language` → `sourceFacts.postingLanguage`. Their content hashes change (X1(a)).
- **All other sources** use JD text only. Adzuna is excluded (scheduled for removal; larger plan WP1).
- **Semantic parity (correction F).** For the same posting text, every path must produce identical:
  - `jdLanguage.{state, languages[code, alternatives, coverage, roles], boilerplateLanguages}`;
  - `languageRequirements.{summary, expression, notes, uninterpreted, interpretedMentions}`;
  - eligibility outcome and reason codes.
- **Legitimate differences** (excluded from the parity comparison and asserted separately):
  - `structuredPostingLanguage` and the `structuredDisagreement` it can cause (API adapters only);
  - provenance source names and types;
  - `evidence[].sourceField` labels;
  - raw payloads and content hashes;
  - confidence numbers when a path's text extraction differs (e.g. a header line kept by one path). Text-extraction differences are governed by the existing parity suites and the coverage matrix.

---

### 8. Testing and acceptance [P] (offline; integration on `ai_career_assistant_test`)

#### 8.1 Tests

| Area                      | Content                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Detector                  | the 75 real texts (all CONFIDENT, single language, COMPLETE); 31-language breadth; short-text bands with sentinel and fit; INSUFFICIENT; **unsupported set** (35 languages × 3 lengths: expected UNRECOGNIZED or AMBIGUOUS, documented residuals asserted as known limitations); **related languages** (Luxembourgish, Frisian, Low German → AMBIGUOUS; Bosnian/Croatian/Serbian and Indonesian/Malay → alternatives); **script exclusion**; Maltese-150 never `en`; **role coverage** (the 8 constructed cases of §2.2); boilerplate excluded from coverage; structured disagreement; parameter constant; ranking-equality test (our distance vs `francAll`) |
| Requirement reader        | every §3.3 class, positive and negative; the 27 class sentences (5 known gaps become required passes); company vs role working language; duty; conditional; geography and nationality (headquarters, accounts, team, market); speaker population (direct duty REQUIRED, company context not required, explicit alternative medium, conditional assignment); **requirements inside boilerplate sections extracted**; nested L1 tree exact; real cases (GitLab French, iMerit ANY_OF, BOTH-modality English); signatures (ICU names, compounds, CEFR)                                                                                                                                                                                                                     |
| Proficiency               | the 31 validated cases plus every scale boundary: same-scale equality, higher and lower, plus levels, ILR 0/0+, ACTFL; cross-scale uncertainty; native category vs C2, ILR 5 and B2; employer terms kept distinct; unmapped; modality WRITTEN, SPOKEN and BOTH                                                                                                                                                                                                                                                                                                                                                                                                |
| Expression                | ANY_OF resolved by MET despite UNCERTAIN siblings; ALL_OF resolved by UNMET; UNCERTAIN readings agreeing or disagreeing; unparsed root child blocks compatibility; NA alternatives never satisfy; empty groups; conditions ALWAYS, NEVER and UNDETERMINED                                                                                                                                                                                                                                                                                                                                                                                                     |
| Eligibility table         | every §6.1 row with the switch on and off; incidental accepted content never compatible; §6.2 (a)/(b) with consistent and inconsistent counterparts; all §6.4 cases at triage level **and** normalized end to end                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Profile independence      | identical stored facts under different profiles; a profile change re-triages assessable jobs only, with no fact writes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| Fingerprint neutrality    | existing fingerprints byte-identical after migration; the eligibility projection excludes `languageProfile` (guard); `reassessStaleTriage` after a language-profile save and at worker start writes 0 rows for unassessed jobs and re-triages only assessable ones                                                                                                                                                                                                                                                                                                                                                                                            |
| Historical confirmation   | a confirmed `jdLanguages` on an unassessed job adds the component and re-triages only that job; the preview endpoint writes nothing; requirements stay NOT_ASSESSED until confirmed                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Persistence               | migration defaults; X1(a) re-observation; projection evidence-only rule; confirmed override; provenance                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Semantic parity           | 8 paths, per §7, with the legitimate-difference assertions                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Admission and retention   | a language REJECT is never admitted (single or bulk); a REJECT routes to Dismissed with `TRIAGE_REJECT`, is retained, and is restorable                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| Mode B batch              | 25 mixed items (real French, real Russian, English, bilingual, boilerplate, unrecognized, requirement cases): all processed; automatic REJECT; navigation count unchanged; provider transport never invoked                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| UI                        | profile form (native flag, scales, switches, validation, accessibility), opportunity rows, missing-information suggestion, "Not assessed"; E2E for saving the profile and the opportunity display                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| Evaluator protection      | §10                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| Coverage and differential | §9                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |

#### 8.2 Fixtures

- **Real:** `tests/fixtures/real-evidence/language/` (`real: true`) holds the 5 French and 1 Russian JDs and the §2.2/§2.3 requirement excerpts, redacted.
- **Synthetic:** `tests/fixtures/synthetic/language/` (`synthetic: true`) holds the 31-language set, the 35-language unsupported set (marked model-written, not native-verified), the constructed bilingual, partial and boilerplate cases, and the class sentences.

#### 8.3 Acceptance gate

- All Amendment L7 criteria.
- §2 results reproduced by committed tests.
- Every §6.4 case at both levels; the L1 tree exact.
- Every §6.1 row with both switch states.
- Semantic parity.
- The 25-item batch.
- Zero language reasons with no profile or with UNASSESSED facts.
- Fingerprint neutrality, including profile save and worker start.
- No REJECT admitted; REJECT retained.
- Evaluator protection.
- Content-hash changes only for listed Greenhouse, SmartRecruiters and Workable listings.
- The differential classifies every change.
- INTERIM completeness: every language cell RT, EXP, EXT, NA or **DEFER** (approved).
- Full gate: unit, integration, E2E (retries 0), typecheck, lint, build, prisma validate.
- No live capture or paid call.

#### 8.4 Approved deferrals (Q-L6) [A]

- Each cell keeps meaningful synthetic regression tests and is recorded at WP-C1 as `DEFER {approver: "Alex", date: "2026-12-07", limitation}`.
- Real samples are collected during normal use and upgrade a cell to RT when they appear.

| Cell class                                                             | Limitation recorded                                           |
| ---------------------------------------------------------------------- | ------------------------------------------------------------- |
| CEFR / ILR / ACTFL levels in postings                                  | level parsing validated on synthetic text only                |
| Conditional assignment                                                 | condition wording validated on synthetic text only            |
| Customer-facing duty                                                   | synthetic only                                                |
| Explicitly not required                                                | synthetic only                                                |
| Company and role working language                                      | synthetic only                                                |
| Speaker-population references                                          | synthetic only                                                |
| Complete bilingual postings; partial translations; foreign boilerplate | constructed from real paragraphs; no real posting             |
| Unsupported and unrecognized languages; related-language ambiguity     | model-written texts, not native-verified; residuals in §2.1.4 |
| Non-English counterpart mentions (§6.2)                                | ICU names validated; no real bilingual posting                |

---

### 9. Coverage infrastructure (WP-C1) [P] (unchanged architecture; cells updated)

- **Matrix:** tests/fixtures/coverage/source-coverage.json plus its schema. Cell `{id, source, path, field, class, expected, impl, evidence{path, real|synthetic}, tests, status, limitation, deferral{state, approver, date}, scope}`.
- **Language cells:** `jdLanguage` and `languageRequirements` × each retained source × applicable path × each class. The classes now include:
  - UNRECOGNIZED, AMBIGUOUS and script exclusion;
  - role coverage (NO_ROLE_CONTENT, ROLE_COVERAGE_MISSING);
  - company and role working language, duty, speaker population, geography;
  - boilerplate requirement extraction;
  - the uninterpreted counterpart checks.
- **Eligibility cells:**
  - every §6.1 row × switch state;
  - §6.2 (a)/(b);
  - profile independence, confirmed override (including historical);
  - fingerprint neutrality (save and worker start);
  - parity, not configured, unassessed;
  - evaluator subject unchanged;
  - REJECT not admitted, REJECT retained.
- **Placeholders:** other fields are `pending-product-wide`.
- **Completeness test** (tests/unit/source-coverage-matrix.test.ts, INTERIM scope):
  - RT needs real evidence plus an annotated assertion (`// coverage: <cellId>` before an `expect(`);
  - DEFER needs an approver and a date;
  - PROPOSED_DEFER fails.
- **Fixture metadata:** `evidence: real | synthetic`.
- **Inventories:** `SOURCE_SCHEMA_INVENTORY.md` and `JD_LANGUAGE_PATTERNS.md`, the latter with the new classes and the confusable-group and alias tables. `SOURCE_COVERAGE.md` is generated by `pnpm coverage:report`.
- **Differential:** `pnpm normalization:differential` (`--record`, `--compare --intended`), read-only, never writes baselines. The d876351 baseline is recorded **before any product change**. Existing baselines are updated only after exclusively INTENDED changes.
- **AGENTS.md:** the change workflow.

---

### 10. Frozen evaluator protection [P] (unchanged; reconfirmed)

1. **Omission:**
   - `mapOpportunity` omits `jdLanguage` and `languageRequirements`;
   - `fieldsExcludedFromEvaluatorSubject` filters their provenance;
   - confirmed language facts never reach the subject;
   - `rawSources` unchanged;
   - no change to `packages/evaluation` or the domain evaluator.
2. **Regression evidence** (offline):
   - byte-identical serialized `EvaluationSubject`, identical subject and input fingerprints, routing and stage selection for fixed opportunities from every cohort, captured at d876351 and after; committed as a regression test;
   - existing evaluator suites unchanged;
   - provider transport stubbed and asserted unused.
3. **Independent Codex verification** of:
   - interpretation;
   - proficiency and expression comparison;
   - unsupported-language safeguards;
   - migration and fingerprint neutrality;
   - rejection, admission and retention;
   - the evaluator boundary;
   - semantic parity.

---

### 11. Work packages [P]

#### WP-L0 — Plan approval

- **Depends on:** the larger plan approved.
- **Scope:** this revision.
- **Done when:** Alex's explicit implementation approval after applicable parent-plan dependencies are resolved; R1–R5 already approved.

#### WP-C1 — Coverage infrastructure

- **Depends on:** WP-L0.
- **Files:** §9 resources; AGENTS.md; fixture metadata.
- **Responsibilities:** matrix with the updated language cells; the approved DEFER records; INTERIM completeness; annotations; differential; inventories; **d876351 differential baseline recorded first**.
- **Tests:** completeness; differential self-test.
- **Done when:** baseline recorded; language cells listed pending.
- **Risk:** false coverage. Mitigation: INTERIM/pending enforced.

#### WP-L1 — Detection, roles, interpretation, comparison

- **Depends on:** WP-C1.
- **Files:**
  - core/language.ts, `language-names.json` plus its generator;
  - `language-detection.ts`, `language-roles.ts`, `language-requirements.ts`;
  - `job-text-facts.ts` (exports);
  - `retrieved.ts`, `index.ts`;
  - core/opportunity.ts, `retrieval.ts`;
  - the three adapters;
  - `franc@6.2.0`.
- **Responsibilities:** §3.2–3.3, §4, §5, the safeguards, the posting-language mapping.
- **Tests:** detector (incl. unsupported, related, role coverage), reader (incl. the 5 prototype gaps), proficiency, expression; differential.
- **Done when:** unit tests pass; differential shows INTENDED changes only.
- **Risks:**
  - helper exports changing behaviour → zero-change differential;
  - franc internals → pinned version plus the ranking-equality test;
  - hash churn → listed IDs only.

#### WP-L2 — Persistence, profile, evaluator omission, UI

- **Depends on:** WP-L1.
- **Files:**
  - `schema.prisma` plus a forward migration;
  - `manual-opportunity-repository.ts`;
  - `confirmed-facts.ts` plus service and API, and the preview endpoint;
  - `evaluation-repository.ts`;
  - `eligibility-api.ts`, `work-eligibility-form.tsx`;
  - the opportunity page and `opportunity-facts.ts`;
  - `missing-information.tsx`, `suggested-fields.ts`.
- **Responsibilities:** §3.4–3.7 and §10.1.
- **Tests:** persistence, history and confirmation integration; evaluator regression; UI; E2E.
- **Done when:** the migration applies to a copy of the test database; subject bytes identical.
- **Risks:** populated databases → additive defaults only; evaluator boundary → §10.

#### WP-L3 — Triage integration

- **Depends on:** WP-L2.
- **Files:** `pre-evaluator-triage.ts`, `-repository.ts` (selection; projection guard), `-service.ts` (conditional fingerprint), `needs-review-diagnostic.ts`.
- **Responsibilities:** §6 and §3.6.
- **Tests:** §6 table with both switch states; §6.4 cases; fingerprint neutrality (save and worker start); admission and retention.
- **Done when:** all pass; no existing fingerprint changes.
- **Risk:** mass retriage. Mitigation: the neutrality tests.

#### WP-L4 — Integration, verification, closeout

- **Depends on:** WP-L3.
- **Scope:** §8 and §12.
- **Responsibilities:** semantic parity, Mode B batch, end to end, differential, full gate, Codex review, docs, closeout.
- **Done when:** §8.3 and §12.

**Cross-feature regression** (full gate): title policy, Mode B gating, duplicates and Possible Duplicates, triage routing, bulk evaluation, budget.

---

### 12. Documentation and closeout [P] (Q-L7 approved: Word documents in this closeout)

**Markdown, at closeout:**

- AGENTS.md (workflow; Documentation Locations rows);
- CURRENT_PROGRESS (dated entry, differential summary);
- CHANGELOG, PRODUCT_STATUS;
- DEVELOPMENT_PLAN;
- HANDOFFS;
- AI_Architecture_README (facts, detector and safeguards, evaluator omission);
- AI_Career_Platform_README (feature);
- README (`normalization:differential`, `coverage:report`, `language:names`);
- apps/extension/README (parity statement);
- SOURCE_SCHEMA_INVENTORY, JD_LANGUAGE_PATTERNS, SOURCE_COVERAGE.

**Word specifications** (the prior version moves to `Archive/`, plus a revision-history row; the next version number at closeout):

- Core AI Framework PRD v1.18 → v1.19: the requirement, profile, outcomes and limitations.
- Core Platform TDD v1.21 → v1.22: §51 language facts, detection parameters and safeguards, role coverage, requirement classes, proficiency model, profile contract, fingerprint neutrality, evaluator omission.
- CS AI Assistant PRD v1.16 → v1.17: outcome table and reasons.
- CS Assistant TDD v1.16 → v1.17: triage reasons, switch semantics, evaluator boundary.
- If the separate Word documentation task lands first, the version numbers advance accordingly.

**Closeout** (after verification and Alex's approval only):

- commit and push;
- remote SHA verification;
- `~/aija/mode-b-rev3-acceptance` fast-forwarded and verified;
- clean, synchronized worktree;
- updated document copies delivered.

---

### 13. Handoff back to the larger normalization plan

**December 8 dependency reconciliation (no language policy changes):** all larger-plan decisions are approved. The five-field geographic profile uses the existing UserEligibility section; residence and permit additions and revised geographic/salary rules are later WP5/WP6 scope. WP-L2 adds only the approved language storage/UI, preserving existing geographic fields and API semantics. WP-L3 retains the language-only fingerprint neutrality gate against d876351; later geographic rule versioning is separately tested and must not be mistaken for a language regression. Keep explicit projections, preserve languageProfile on geographic-only saves and geographic values on language-only saves. WP0 reconciles the actual language closeout SHA and contracts before geographic work. No evaluator changes or automatic paid reevaluation. Implementation still requires explicit authorization.

Update the saved larger plan in place (never reconstruct it). Record:

- the new baseline SHA;
- WP-C1 and WP-L0 to WP-L4 complete;
- the final contracts: `jdLanguage` v2, `languageRequirements` v2, `LanguageProfile` v2 (43-field contract);
- migration names;
- new modules and helper exports;
- coverage infrastructure, completed cells and approved DEFERs;
- inventory additions:
  - the three posting-language fields;
  - UI-locale exclusions;
  - language-pattern classes (working language, duty, speaker population, geography);
  - confusable groups and alias;
  - role-coverage lexicons;
- differential, fingerprint and evaluator-protection evidence;
- documented residual limitations (§2.1.4);
- X1(a) applied;
- the regenerated hash snapshot with listed IDs;
- dependency notes:
  - WP2 extends the same matrix;
  - WP1 removes Adzuna placeholder cells;
  - the shared helpers exported here are reused by WP3;
- documentation references (Word versions).

---

### 14. Decisions, open items and limitations

#### 14.1 Approved (December 7) [A]

- **X1(a):** assess language on legitimate re-observation; no backfill.
- **Q-L1:** `franc@6.2.0`.
- **Q-L2:** detection approach, with corrections A and E.
- **Q-L3:** comparison, with correction B.
- **Q-L4:** with the bilingual safeguards.
- **Q-L5:** insufficient or unreliable text → Review.
- **Q-L6:** documented deferrals (§8.4).
- **Q-L7:** Word documents at closeout.
- **Q-L8:** limited coverage accepted; no knowingly confident misclassification (safeguards §2.1.3; residuals §2.1.4).

#### 14.2 Approved confirmations (December 7) [A]

| ID     | Item                                                                                                                                                                                                                                | Recommendation                                                                                                        |
| ------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| **R1** | Script exclusion: reject an UNRECOGNIZED posting when no accepted language uses its script (§6.1 row 7); Latin-script UNRECOGNIZED → Review                                                                                         | Approve. Deterministic, and never names a language it cannot identify                                                 |
| **R2** | A role-less minority version (share < 0.30, no duties or qualifications, while another language has them) counts as INCIDENTAL, so a French JD with an English intro or first lines → Reject rather than Review                     | Approve. The posting's substance is entirely non-English. The alternative (Review) is safer but generates manual work |
| **R3** | A declarative duty or strongly implied language requirement from direct customer-facing communication responsibilities ("support our German-speaking customers") → REQUIRED. Company context and geography alone do not establish a requirement; explicit alternative communication medium overrides implication; unresolved conditional assignments → Review                                                    | Approve                                                                                                               |
| **R4** | Parameter values: fit floor 0.30, in-group gap 0.010, group agreement 0.75, cross-scale UNMET gap 1.0 ILR level, the CEFR and employer-term intervals (§5.2), the 0.30 role-less share                                              | Approve as validated. Each is one constant; any change is a recorded INTENDED differential                            |
| **R5** | Accept the residual limitations: Occitan and similar regional languages read as their supported relative; English-lexifier creoles possibly read as English; unaccented Yoruba; synthetic, model-written unsupported-language texts | Accept and document. Only the creole case can produce a wrong compatible result for an English-only profile           |

**Not adopted (for information):**

- `franc-all` as the sentinel: a new dependency, beyond the approved Q-L1.
- An English-specific "English implausible" fit rule for Latin-script UNRECOGNIZED text: English fit separated the samples, but only English has real calibration data, so it is not general.

**Approval record:** Alex approved R1, R2, R4 and R5 as proposed and R3 as revised above on December 7, 2026. Revised R3 is an acceptance requirement, not a measured prototype result.

#### 14.3 Blockers and dependencies

- No technical blockers.
- Implementation waits on approval of the larger plan (its step 3), applicable dependencies and explicit implementation authorization. R1–R5 are approved.

#### 14.4 Evidence limitations

- Non-English real postings: French ×5 and Russian ×1.
- Bilingual, boilerplate, partial-translation, unsupported-language and level-wording evidence is constructed or synthetic (approved DEFERs).
- Real requirement phrasing covers mandatory, ANY_OF and modality only.
- The corpus is the retained acceptance set plus the adapter fixtures, not a statistical sample.
- No API-path acceptance data.

I haven't committed or pushed anything. You said no commits or pushes for this task.

The only uncommitted changes in the repository are the evaluator patches that were already there, and I've left them untouched. The revised plan and all validation scripts are in the scratchpad, outside the repository.

Revision 2.1 records Alex’s approval of R1–R5, with revised R3. No implementation is authorized yet.