# Pending Specification Amendments (provisional)

**Status:** provisional, implementation-specific amendment references. **Not** authoritative PRD/TDD revisions.

## Purpose and rules

The documentation reconciliation finished at `20f7b180b0668fb89951e5ae712fff1fb16e4714` (December 8, 2026). The authoritative baseline is (with Semantic Evaluation Playbook v1.4):

- Core AI Framework PRD v1.21;
- Core Platform TDD v1.24;
- Customer Success AI Assistant PRD v1.18;
- Customer Success Assistant TDD v1.18.

This file holds every amendment the unified implementation needs. It covers Workstream A (language eligibility) and Workstream B (the remaining normalization), which are two parts of one implementation task. The amendments are consolidated into the reconciled documents only after both workstreams are complete and accepted.

**Provisional target versions after that combined update** (confirm against the authoritative baseline at that time):

- Core AI Framework PRD v1.22;
- Core Platform TDD v1.25;
- Customer Success AI Assistant PRD v1.19;
- Customer Success Assistant TDD v1.19.

**Rules:**

- Never overwrite a historical or current PRD/TDD with these texts.
- Keep every previously documented requirement and the accepted December 5 final evaluator freeze.
- Align internal version fields, dependencies, section references, revision histories, Markdown documentation and repository version pointers in the consolidation.
- Coordinate the final documentation update with ChatGPT and Alex before repository closeout.

**History:** on December 8, 2026, Word files numbered PRD v1.19, TDD v1.22, CS PRD v1.17 and CS TDD v1.17 were generated from the then-current repository versions. Those numbers belong to distinct documents in the reconciliation, so the files were withdrawn from the official folders; the original documents were restored unchanged. Their full content is kept below, with the intended placement of each part.

## Workstream A — Language eligibility (Amendment L; implemented December 8, 2026; not accepted. Independent verification is incomplete, and the bilingual comparison defect below is open)

### Core AI Framework PRD — Current Product Status: "Configurable Language Eligibility"

- Requirement: the user configures, platform-wide and outside the evaluation profile, the languages a job description may be written in and the languages they work in. Each working language has a native-speaker flag (a category, never a level) and an optional proficiency kept on its own scale (CEFR, ILR, ILR named levels or ACTFL), with optional written and spoken levels and the user's own wording. Two switches decide whether an established mismatch rejects the job or holds it for review: a job description written only in other languages, and a required language the user does not have at the required level. Nothing is inferred; a new configuration starts with both switches off.

- Normalized facts: every opportunity, on every acquisition path, records two profile-independent facts. The job-description language records the substantive languages, which of them form a complete version of the role (its responsibilities or qualifications) and which are partial or incidental, mixed or uncertain content, and the posting language a source states (corroboration only). The professional language requirements record per-language strength, proficiency and modality, simultaneous and alternative requirements with nesting, conditions, company working-language and geography notes, and uncertainty, without flattening. Not assessed is distinct from any outcome. Headquarters, location, market, customers, hiring region and the page's interface language never create a language fact.

- Eligibility: before any paid evaluation, the facts are compared with the user's preferences. An established mismatch rejects the job when the matching switch is on and holds it for review otherwise; uncertain detection or an ambiguous or conditional mandatory requirement is always held for review; preferred, optional and not-required languages never reject. A compatible result never bypasses any other requirement. A rejected job is never admitted to evaluation, is moved to Dismissed with its reasons kept and can be restored. Changing the preferences needs no re-normalization; jobs never assessed are unaffected.

- Historical opportunities: there is no backfill or mass re-normalization. A job is assessed on its next legitimate re-observation, or when the user confirms its language facts under Add missing information, where a suggestion read from the stored description is shown and nothing is saved until the user confirms.

- Limitations: only English text is interpreted for requirements; text in other languages is recorded with the languages it mentions and reviewed when it could matter. The offline detector covers 54 languages; closely related languages that cannot be told apart are reviewed, and a few unsupported languages (for example Occitan and Scots) may be misread. Several requirement classes are validated on synthetic text only, as approved deferrals until real samples appear. Comprehensive multilingual requirement parsing and translation are out of scope. Status: implemented and verified offline on December 8, 2026 on top of the accepted baseline d876351; awaiting Alex's approval.

### Core Platform TDD — Section 51: "Language Eligibility (Amendment L)" (before "Per-Operation Model Routing")

- Scope and status (December 8, 2026): Amendment L, the Language Eligibility Implementation Plan rev 2.1, implemented as WP-C1 and WP-L1 to WP-L4 on top of d876351 and verified offline; awaiting Alex's approval. The normalized contract grows from 41 to 43 fields. Migration 20261208090000_language_eligibility is additive: Opportunity.jdLanguage Json default {}, Opportunity.languageRequirements Json default {} ({} = not assessed) and UserEligibility.languageProfile Json (null = not configured).

- jdLanguage (schemaVersion 2): packages/normalization/src/language-detection.ts, parameters jd-language/2, franc 6.2.0 over a 54-language allowlist (46 trigram, 8 script). Safeguards: S1 an unrestricted sentinel; S2 a model-fit floor of 0.30; S3 confusable groups reviewed when the in-group gap is below 0.010 or group agreement below 0.75; S4 inseparable sets {Croatian, Bosnian, Serbian} and {Indonesian, Malay} reported as alternatives; S5 script shares (letters only), so wholly non-accepted scripts can be excluded. Boilerplate (legal, EEO, benefits) and URLs are excluded. Role coverage: a language version is COMPLETE only when it carries the role's responsibilities or qualifications; a role-less minority below a 0.30 share is incidental. States: CONFIDENT, AMBIGUOUS, MIXED, UNRECOGNIZED, UNCERTAIN, INSUFFICIENT. The posting language stated by Greenhouse, SmartRecruiters and Workable is mapped to sourceFacts.postingLanguage (in the hashed material: the listed fixture listings changed hash, X1) and only corroborates; disagreement is recorded and reviewed. Provenance: detector:jd-language, source.postingLanguage.

- languageRequirements (schemaVersion 2): language-requirements.ts, reader language-requirements/2, shared by every path. Only English text is interpreted (English sections, heading-like lines, and short segments when English is complete). The result has a summary (NONE_STATED, STATED, AMBIGUOUS, CONFLICTING) and an expression tree of ALL_OF / ANY_OF groups whose LANGUAGE leaves carry strength (REQUIRED, PREFERRED, OPTIONAL, NOT_REQUIRED), basis (explicit, role working language, duty, labelled list), proficiency (the stated text, scale and level or employer term, minimum flag, ILR-axis interval, mapping), modality (any, written, spoken, both) and an optional condition; uninterpretable or conflicting parts are UNCERTAIN nodes kept in the tree. Company working language and geography or nationality references are notes, never requirements; a language-defined customer population tied to the role's own duties is a REQUIRED duty (R3). Non-English content is recorded with its coverage, whether it is the counterpart of a complete English version, and the languages and CEFR codes it mentions (ICU names table). Provenance: rawText:language-requirement.

- Proficiency model and eligibility: packages/core/src/language.ts (rules language-eligibility-2026-12-08). Same-scale levels compare on their own order; cross-scale comparisons use an ILR axis and are UNMET only beyond a 1.0 gap, otherwise uncertain; native is a category and C2 is never native; employer terms stay distinct and fluent maps only in a professional context. evaluateRequirementExpression resolves ANY_OF by any met alternative and ALL_OF by any unmet child; uncertainty decides only when the whole expression does. languageEligibility applies the §6.1 job-description rows and §6.2 requirement rows with both profile switches.

- Profile contract: LanguageProfile schemaVersion 2 {acceptedJdLanguages (at least one), languages[{code, native, proficiency|null, written?, spoken?}] (a native flag or a proficiency), rejectUnsupportedJdLanguage, rejectUnmetMandatory}, validated against the language table. /api/eligibility accepts any of authorizedRegions, citizenshipRegions and languageProfile: an absent key keeps the stored value, null clears the profile, so geographic and language saves never overwrite each other.

- Persistence and confirmed facts: two projection groups; extension re-reads follow the evidence-only rule (a read finding no requirement never erases stated ones, an explicit not-required replaces them, an unassessed job is assessed); API sources replace. X1(a): re-observation assesses language like any other field; no backfill. Confirmed facts jdLanguages {completeVersions} and languageRequirements {none, requirements[] | expression} overlay triage and the opportunity page only, never normalized fields or the evaluator. GET /api/opportunities/{id}/language-suggestion runs both readers over the stored description of the originating listing's newest observation and persists nothing.

- Fingerprint neutrality and evaluator omission: loadAssessmentInput keeps the eligibility projection exactly {authorizedRegions, citizenshipRegions} and loads languageProfile separately; the triage service removes the language fields before the existing triage and fingerprint, and adds the language component {rules, result} only for language-assessable jobs (assessed facts or confirmed language facts), so unassessed jobs keep byte-identical fingerprints and description edits that change no language decision leave a job current. Both fields are in fieldsExcludedFromEvaluatorSubject and absent from the explicit subject mapping; serialized evaluation subjects are byte-identical to d876351 for every adapter fixture listing and manual entries (tests/integration/evaluator-subject-regression.test.ts). Coverage: tests/fixtures/coverage/source-coverage.json, INTERIM scope enforced; real-corpus differential 1,672 intended changes, 0 unintended.

### Customer Success AI Assistant PRD — Current Product Status: "Language Eligibility in Pre-Evaluator Triage"

- Language eligibility (December 8, 2026; implemented and verified offline, awaiting approval) adds language reasons to the deterministic pre-evaluator triage. The reasons name the field, the language and the level. A job is rejected only when the result is established and the user's matching switch is on; otherwise it is held for review. A rejected job is never evaluated and moves to Dismissed with its reasons. Outcomes with Alex's initial configuration (English accepted; English native; both switches on):

- Compatible: an English job description from a German or Polish company; German preferred; Dutch a plus; English required and Polish desirable; English or German required; no language requirement; an English job description with foreign boilerplate; a bilingual job description with a complete English version; German preferred when supporting DACH customers; supporting German customers in English; supporting customers throughout Germany (no requirement); a company working language or headquarters statement.

- Rejected: a French-only job description; fluent German required; French B2 required; English and German required; must speak German to support assigned DACH customers; all work in the position conducted in German; supporting the company's German-speaking customers as a duty of the role.

- Needs Review: an ambiguous or hedged mandatory requirement; German required for one of several optional market assignments when the assignment is unresolved; occasionally being assigned German-speaking customers; uncertain detection, closely related languages that cannot be told apart, a posting whose stated language disagrees with its text, and foreign-language text that mentions languages the English version does not.

- Reasons: language-jd-unsupported, language-jd-unrecognized, language-detection-uncertain, language-detection-insufficient, language-requirement-unmet, language-requirement-ambiguous, language-requirement-condition-unresolved and language-requirements-not-interpreted. Without a language profile, or for jobs not yet assessed, no language reason is added. The evaluator, its stages, scoring and Final Recommendation are unchanged.

### Customer Success Assistant TDD — Current Implementation Status: "Language Eligibility in Pre-Evaluator Triage"

- Language reasons in triage (December 8, 2026; implemented and verified offline, awaiting approval): triageCustomerSuccessOpportunity takes an optional language input {jdLanguage, languageRequirements, profile}; languageReasons() returns the reasons of languageEligibility (packages/core/src/language.ts). Absent input, no profile or unassessed facts add nothing. customerSuccessTriageRulesVersion stays cs-triage-2026-11-30; the language rules carry their own version language-eligibility-2026-12-08.

- Switch semantics: rejectUnsupportedJdLanguage turns an established unsupported job-description language (no complete version in an accepted language; or a wholly non-accepted script for unrecognized text) from Needs Review into Reject; rejectUnmetMandatory does the same for a mandatory requirement whose whole expression is unmet. Uncertain detection, ambiguous or conflicting strength, unresolved conditions, structured-language disagreement and material uninterpreted foreign text are Needs Review with either switch. Reject reasons join the other families' reasons; a compatible language result never removes another reason.

- Evaluator boundary: the language facts and confirmed language facts never reach the evaluation subject (fieldsExcludedFromEvaluatorSubject); subjects are byte-identical to d876351. A language REJECT creates no admission, evaluation, task or semantic-operation row and is routed to Dismissed (TRIAGE_REJECT) by the existing triage routing; a 25-item mixed-language Mode B batch is processed in one pass with one page read per job and no provider call. The NEEDS_REVIEW diagnostic has a language family.

### Verification and limitations to carry into the consolidated documents

- **Verification:**
  - unit 3,043 passed (the one failure is the worktree-only `gitHead` case);
  - integration 631/631; E2E 81/81 with retries 0;
  - typecheck, lint, prisma validate, migration verification (33 migrations), extension and web builds;
  - real-corpus differential vs `d876351`: 1,672 INTENDED, 0 UNINTENDED, triage unchanged;
  - evaluation subjects byte-identical to `d876351`;
  - 25-item mixed-language Mode B batch;
  - every INTERIM coverage cell RT or approved DEFER, with enforcement on.
- **Limitations:**
  - approved DEFER cells (Q-L6) for requirement classes validated on synthetic text only;
  - detector residuals (Occitan, Scots);
  - a real Workable posting in Russian is stated as `en` and is reviewed;
  - comprehensive multilingual requirement parsing and translation are out of scope.
- **Approved decisions applied:** L-D1 to L-D7, X1(a) (re-observation, no backfill), Q-L6 deferrals.

### Open acceptance defect (December 9, 2026; confirmed by Codex; not corrected)

**Bilingual requirement comparison.** The approved specification requires a material discrepancy between language versions of a posting to be recognized. Two discrepancies are currently missed:

- one version says German is preferred while another says it is mandatory;
- one version requires German AND French while another accepts German OR French.

The cause is `resolveConflicts` (`packages/normalization/src/language-requirements.ts`). It pools statements from every version and compares strength only for unconditioned single-language leaves; it never compares ALL_OF / ANY_OF structure. The consolidated documents must state the corrected behavior, not the current one.

**Correction (December 9, 2026):** this attribution was wrong. Codex established, and Claude verified, that the causes are the mention-only equivalence in `requirementEligibility` (`packages/core/src/language.ts`) and the assignment of short counterpart lines to English in `readLanguageRequirements`. LE-01 is now corrected (see the section above).

### LE-01 and LE-02 corrections (December 9, 2026; to carry into the consolidated documents)

**Core Platform TDD §51 (Language Eligibility).** Amend the counterpart safeguard (the rule Alex authorized on December 9, replacing rev 2.1 §6.2(b) and correction C):

- A complete non-English counterpart records, for each sentence that names a language, a bounded statement signature: the languages and CEFR levels it names, plus recognized strength, and/or, written/spoken and condition cues from a fixed lexicon (fr, de, es, nl, pl, it, pt), with section-heading defaults. Non-English text is still never interpreted into requirement expressions.
- Equal cues are equivalent. *(Superseded on December 9, 2026 by the generalized correction below: independent verification showed that equal sets of cues do not establish equivalence.)*
- Recognized cues that differ from the interpreted version give Needs Review (`language-requirement-versions-differ`), and a requirement the versions dispute never rejects on its own.
- A statement with no strength cue gives Needs Review only when its strictest reading (all named languages required, at the highest named level) would change the outcome. An English company or geography note explains the mention.
- A short segment stays with its non-English version when its own detection and the nearest reliable segment agree and it names no language in English.
- Reader `language-requirements/3`; facts written by `/2` stay valid. Rules version `language-eligibility-2026-12-09`.

**Fingerprint (rev 2.1 §3.6, as implemented by LE-02).** The language fingerprint component is `{rules, facts, confirmed, profile}`, made of canonical projections:

- facts without evidence, ids, text, counts or raw detector figures;
- notes only as {kind, language};
- the confirmed facts themselves;
- an order-independent profile.

**Customer Success TDD.** Add the reason code `language-requirement-versions-differ` (NEEDS_REVIEW).

**Customer Success PRD outcome table.** Add these rows:

| Case | Outcome |
|---|---|
| Bilingual JD whose versions state a language requirement differently | Needs Review |
| The same, where one version requires a language you do not have | Needs Review (not Reject) |

### Generalized LE-01, English nesting and section context, LE-02 canonical ordering (December 9, 2026, after independent re-verification; to carry into the consolidated documents)

**Core Platform TDD §51, counterpart comparison** (replaces the "equal cues" rule above):

- **Counterpart statements** record, for each named language, the cues bound to it in its own clause and list group:
  - strength, with its basis (a cue, or only a section default);
  - negation scoped to the clause;
  - condition;
  - level: a CEFR level, a native category, a recognized employer term mapped to the English term category, unrecognized level wording, or none;
  - modality;
  - list group, with its operator.

  The per-locale level lexicons are fixed and bounded (fr, de, es, nl, pl, it, pt). Non-English text is still never interpreted into requirement expressions.
- **The comparison** runs language by language and ends in one of four states:
  - **Equivalent:** no reason.
  - **Material difference:** mandatory versus not; a different level, modality, condition or one-of versus all-of on a mandatory requirement; or a required language the counterpart never names. Gives Needs Review (`language-requirement-versions-differ`) even when the profile meets both versions, and a disputed requirement never rejects on its own.
  - **Unresolved:** unrecognized level wording, a level stated in one version only, no strength cue, or reader `/3` statements, which hold no associations. Gives Needs Review only when the strictest reading would change the outcome.
  - **Immaterial:** a difference only between preferred, optional, not required and not stated. Recorded, no review.
- Matching sets of language names or levels never establish equivalence by themselves.
- The eligibility result lists each counterpart's state.

**Core Platform TDD §51, English requirement interpretation:**

- **Section strength** runs through the description: headings and lead-ins ending in ":" set it; short bullets keep it; a bulleted line is never a heading; a short noun heading or a neutral heading ends it.
- **Lexicons:** the requirement-heading lexicon includes "Required", "Essential", "ensure you are"; the preference lexicon includes "Bonus points", "helpful", "useful".
- **Shared level:** a level stated before a list is shared by its members; a level word or native category stated after a list ("French and English fluency") is shared; a scale level after a list is not. A member with its own modifier ("spoken German") does not inherit another member's level.
- **Shared modality:** a modality phrase set off after a list (", spoken and written,") applies to every member.
- **Masked connectors:** connectors inside level or modality phrases ("native or fluent", "speaking and writing") never split a list.
- **Nesting:** "either … or" and "both … and" group their members first, and a comma before every connector of one kind separates the groups. Otherwise mixed and/or is UNCERTAIN, with both readings kept.
- **New mappings:**
  - "Professional fluency" is the fluent professional term;
  - "working proficiency" is an approximate employer term (ILR 2–3);
  - "B2+" keeps its plus.

**Versions:** reader `language-requirements/4`, with `/2` and `/3` facts still valid; rules version `language-eligibility-2026-12-09.2`. No migration.

**Fingerprint (rev 2.1 §3.6, canonical ordering):**

- Confirmed simultaneous requirements, complete versions, counterpart associations, group members and accepted languages are unordered.
- The employer's wording of a level (`stated`) is display-only and is not an input.
- An axis and the counterpart `groups` keep their order.

**Reassessment (correction to the December 9 deployment note):**

- Deployment does not re-triage every assessed job at once.
- A changed fingerprint marks an assessment stale. The read-only staleness check writes nothing.
- The existing profile-save and idle-worker paths refresh eligible stored assessments, and an opportunity detail-page GET refreshes an already stored stale assessment.
- No backfill or automatic semantic re-evaluation exists.

**Permanent implementation and acceptance standards (Alex, December 9, 2026):**

- Record in the Core Platform TDD's development-process section:
  - root-cause correction;
  - real-world evidence first for semantic work;
  - the three-layer verification model;
  - requirement-to-implementation-to-test traceability;
  - proactive gap analysis;
  - the completion standard;
  - efficient independent verification.
- Wording as in `AGENTS.md` → Implementation and Acceptance Standards.

**Customer Success PRD outcome table:** add a row "Bilingual JD whose versions differ only in preferred vs optional wording → as the English version (no review)".

### Language requirement reader restructuring P2–P8 (December 15, 2026; to carry into the consolidated documents after acceptance)

- **Core Platform TDD §51:** the requirement reader is layered — typed document structure and mention roles; one constituent interpreter shared by English and the seven bounded foreign locales; the `language-requirements/5` representation (level alternatives, condition scope with kind, negation and established target or ordered clause, UNKNOWN_LANGUAGE and UNRESOLVED leaves, per-counterpart expressions). `/2`–`/4` stay readable.
- **Comparison and eligibility:** clause identity; exact LE-01 states (EQUIVALENT, DIFFERS, UNRESOLVED, IMMATERIAL; unresolved content is never EQUIVALENT or IMMATERIAL); a rejection is established without any disputed clause (Alex, December 15).
- **Fingerprint:** a semantic projection per approved pathway (interpreted, accepted non-English only, uninterpreted portions); display-only and incidental information excluded; stored `/2`–`/4` facts keep their exact fingerprint unless their assessment changes (frozen `e21a711` evaluation, private and read-only); no global rules bump, migration, backfill or write on staleness reads.
- **Recorded interpretations** (within approved requirements): `LANGUAGE_READER_RESTRUCTURING_P2_P8.md` §4.
- **Customer Success PRD outcome table:** "English required; German B2 (C1 in the other version) or French", user without German or French → Needs Review (a disputed clause never rejects); an agreed unmet requirement beside a dispute → Reject.
- **AGENTS.md:** the permanent Claude–Codex workflow (added December 15, 2026).

### Language reader P8 corrections (December 15, 2026; to carry into the consolidated documents after acceptance)

- **Comparison:** clause occurrences are compared with their logical context; only the disputed occurrence is masked; where correspondence is not established, every candidate occurrence stays disputed. Identical wording never establishes an unestablished condition scope (UNRESOLVED). A requirement a qualification heading establishes counts like any other.
- **Conditions:** "when/whenever" restricts applicability (unresolved → Review when material), except emphasis, start-of-employment, relative "where" and time expressions.
- **Company context:** a company working-language statement is a note in English and every bounded foreign locale; foreign company, benefits and legal headings give contextual defaults; an explicit requirement cue overrides company context.
- **Accepted-non-English pathway:** the unaccepted English version is not read; non-complete English text is read through its mentions (§6.2(a)); eligibility and the fingerprint use one pathway choice.
- **Record:** `LANGUAGE_READER_RESTRUCTURING_P2_P8.md` §9.

### Professional language eligibility policy (approved December 15, 2026; implemented December 16; to carry into the consolidated documents after acceptance)

- **Core AI Framework PRD and Customer Success PRD:** the language filter compares the applicant's language abilities with the employer's professional language requirements. An established mandatory requirement the applicant cannot meet rejects, whatever activity, assignment, territory, department, circumstance or frequency it is attached to. No Needs Review for unresolved future applicability.
- **Supersedes:** the language plan rev 2.1 §5.4 rule "conditional, applicability UNDETERMINED → Needs Review"; the §6.4 outcome rows "German required for one of several optional market assignments, unresolved → Needs Review" and "Occasionally assigned German-speaking customers → Needs Review" (both now Reject without German); the reason `language-requirement-condition-unresolved` for new assessments; P8 corrections 2 and 3 (above).
- **Customer Success PRD outcome table:** "Must speak German to support assigned DACH customers" → Reject (unchanged); "German is required when assigned to the DACH market" → Reject; "German preferred when supporting DACH customers" → Compatible (unchanged).
- **Core Platform TDD §51:** a condition is kept as text for display; it is not part of clause identity (bilingual comparison) or the semantic fingerprint; a user-confirmed NEVER is the only condition that makes a requirement not applicable. "Equivalent to" and "no lower than" are minimum expressions.
- **Record:** `LANGUAGE_READER_RESTRUCTURING_P2_P8.md` §10.
- **Product-owner decisions of December 16, 2026:** "C1+" means C1 or higher (C1 and C2 meet it); no condition exempts a mandatory requirement, a confirmed NEVER included (the stored value stays valid and is ignored; corrections are made by confirming the requirements); "a role where fluent German is essential" establishes a mandatory German requirement. Record §11.
- **Population served (product owner, December 16, 2026; supersedes R3):** a reference to customers or any population that speaks a language never establishes a mandatory or preferred requirement, as a duty or in a condition; only stated requirements and preferences decide eligibility. Customer Success PRD outcome table: "Occasionally assigned German-speaking customers" → Compatible; "Support our German-speaking customers" → Compatible. Record §12.
- **Positive qualification recognition (product owner, December 17, 2026):** eligibility is decided only by what the employer states about the languages the prospective employee must or should know. A language name counts when the posting attaches qualification wording to it: a level, a strength, "fluency in", "skills", "speaker", a labelled language list, or the role's working language. All other mentions are incidental. A language that is only the medium of a duty is not a qualification (D2). A responsibilities section with no stated strength states no requirement (D4). A company working-language statement is not a qualification. Conditions are shown for context only. A parenthetical list takes the strength of its own statement. Acceptance evidence: authentic postings only. Record §13.
- **Ability vocabulary and joined qualifications (product owner, December 17, 2026; refines the item above):** ability vocabulary ("speak", "-speaking", "speaker", "communication in") is not by itself qualification wording. It establishes a requirement or preference only where the statement also carries qualification evidence: a strength cue, a qualification heading, a labelled list or an inherited strength. An ability verb governed by a capability phrase ("Ability to read, write, and speak English") or followed by a proficiency adverb ("speak English fluently") is qualification evidence. "X with <qualification> in Y" joins two qualifications that hold together. Record §14.
- **Posting-language eligibility retained (product owner, December 17, 2026):** a stricter rule (reject any posting that contains a substantive language outside the accepted posting languages, bilingual postings included) was assigned and withdrawn the same day; it was never committed. §6.1 stands: a bilingual or multilingual posting with a complete version in an accepted posting language is compatible. Postings only in unaccepted languages, partial translations, incidental foreign content and uncertain detection keep their existing treatment.
- **Coordinated modality (product owner, December 18, 2026):** a coordinated list of language abilities naming at least one spoken and one written ability ("speak, read, and write", "reading, writing and speaking", "read/write/speak"), in any order, states the requirement in both modalities. A lone ability verb keeps no modality (L4). The list sets modality only and is never qualification evidence; a list ending in an addressee ("speak and write to clients") is a duty. Record §15.
- **Other people's language (product owner, December 18, 2026):** a speaker noun phrase that is the object of a preposition ("communicating with native English speakers") describes other people. It establishes no requirement or preference, and its level words never qualify the applicant. A speaker phrase standing for the applicant ("Native Dutch speaker is essential") is unchanged. Record §16.1.
- **Shared set-off qualifiers (product owner, December 18, 2026):** a parenthetical after the last language of a list holding only a level word, native category, modality and strength ("(fluency required)", "(written and spoken)") applies to every language in the list. A standardized scale level there still belongs to the last language only (L3, December 9). Record §16.2.
- **Acceptance decisions (product owner, December 18, 2026):** Turno (Compatible; omitted preferences accepted), Venn (L3 kept), Similarweb (Compatible; ambiguous strength kept) and Citylogix (Review accepted; detector contiguity limitation documented, no change without approval). No new rule that every English posting must state English. Record §16.
- **Language eligibility accepted (product owner, December 18, 2026):** the implementation at A `fd7979b` / B `bb9f63a` is accepted. The Corsearch full-text paste limitation (conservative Review for certain alternative applicant profiles) is accepted as a known limitation; Codex's remaining NOT READY finding is resolved by this acceptance. All language amendments above, as last revised, are to be consolidated into the new formal PRD/TDD versions together with the larger normalization changes. Superseded decisions are listed in record §17.3.

## Workstream B — Remaining normalization (WP0–WP6)

### WP1 — Adzuna removal (December 8, 2026; implemented and verified on the backup branch)

- **Core TDD, Section 51:**
  - Retrieval sources no longer include Adzuna: no adapter, registry entry, known-site host or environment variables.
  - Historical compatibility comes from the existing unknown-adapter handling: the source summary shows `adapter: null` and "This source's adapter is no longer available.", enabling is refused, the worker reports `ADAPTER_UNAVAILABLE`, and the doctor reports an unknown source type.
  - Creating an Adzuna source is refused with `ADAPTER_UNKNOWN` (400).
  - No migration and no data transformation.
  - An Adzuna URL is an ordinary capture (host-named aggregator, lowest link precedence).
- **Core PRD, Current Product Status:** the source list without Adzuna.
- **Verification:**
  - registry, service, UI, extension-server, posting-history and adapter-contract tests;
  - the evaluator-subject regression ignores only the baseline's two Adzuna listings;
  - unit 3,042 passed (one known worktree-only failure); typecheck and lint pass; retrieval E2E 5/5.
- **Decision:** Adzuna removal approved (larger plan section G; V7 recorded 0 Adzuna rows in the acceptance database).

To be added as each further work package completes: the D1 compensation contract; D2 alternatives; D3 authorization, citizenship, sponsorship and relocation; D4 country names and aliases; D6 employment geography with the five-field eligibility profile and salary-threshold selection; D7 search-filter context; D9 board identity; D10 permanent coverage; D11 relative jurisdiction; WTTJ tags; Adzuna removal; S1–S7 corrections. Each entry records its requirements, technical contracts, implementation changes, verification results, limitations and approved decisions.

### Reported findings from unfinished WP2 (December 9, 2026; unverified; disposition belongs in the approved normalization workstream)

These are preserved on `claude/wp2-unaccepted-holding-2026-12-08` (`wp2-holding/README.md`, with evidence and code locations). They are not amendments until verified:

1. The pasted-posting reader shortens the leading title "Customer Success Manager - Global Trade" to "Customer Success Manager".
2. It rejects the leading title "Customer Success Manager, Scaled Mid-Market", so the title is Unknown.
3. INNERGY's Remote OK posting states a US residency requirement ("U.S.-based remote role … candidates residing in certain U.S. states"); residency is read as Unknown.
4. The same posting excludes California, Colorado, New York, Illinois and Washington; no exclusions are read.
