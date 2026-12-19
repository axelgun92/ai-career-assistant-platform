# JD Language-Pattern Inventory

Permanent resource (Normalization Implementation Plan §C and §I; Language Eligibility Plan §3.3 and §9). Lists each semantic class the shared readers must handle, with positive and negative (misleading) examples, the implementing module and the coverage status. Real examples cite the retained evidence; synthetic ones are marked S. Updated by every work package that adds or corrects a class (AGENTS.md workflow).

## 1. Normalization classes (plan §C at d876351)

Key:
- Impl: JTF (`job-text-facts.ts`), RES (`residency.ts`), COMP (`compensation.ts`), RET (`retrieved.ts`), ELIG (`eligibility.ts`).
- Ev: R = real (bundle or fixture id), S = synthetic.

| Field | Semantic class | Intended | Positive (Ev) | Negative / misleading (Ev) | Impl | Status |
|---|---|---|---|---|---|---|
| Arrangement | Direct role statement | value | "This role is fully remote" (S); AlertMedia "Position is fully remote and open to candidates in Austin, Texas or other cities in the United States" (R LinkedIn f07d723f) | — | JTF roleArrangementStatement | RT |
| Arrangement | Weekly cadence plus flexibility cue | HYBRID | Salesforce "office-flexible … three (3) days" (R linkedin-nov28) | cadence without a cue stays Unknown (S) | JTF (Nov 28) | RT |
| Arrangement | Company-wide policy, role unspecified | Unknown | — | "Remote-First Work Model: We are a remote-first company, but you can always drop by our offices" (R WTTJ ba063b3f, f16a869c); "a variety of ways to work, ranging from a fully remote experience to working full-time in one of our physical offices" (R LinkedIn 921fe08d, c7e7ee84) | JTF tiers (05cb9c6) | UV (V1) |
| Arrangement | Office model plus role-specific remote | role value | "Our offices support a hybrid model …" with "working remotely from anywhere in the United States" (R LinkedIn d5e7382f) | — | JTF tiers | UV (V1) |
| Arrangement | Remote with relocation option | REMOTE + relocation | "Remote with an option of a company paid relocation package" (R LinkedIn c4ce68ec) | — | JTF | UV (V1) |
| Arrangement | Board metadata tag | value / none | "Fully-remote", "A few days at home" (R e1) | "Remote: Not specified" (R) | JTF:355 | RT |
| Arrangement | Combined header line (S1) | place + arrangement | "United States, Remote" (R ClearGov 44e726bd); "Remote - United States" (S) | "Hybrid - Chicago, IL" (S); "Toronto, ON, Canada (Remote)" (S) | JTF:710/1050 (pure lines only) | **DEF** |
| Arrangement | Hashtag | not evidence | — | "#LI-Remote" (R OneStream 5413de5d) | — | EXP |
| Arrangement | Non-English | handled by language eligibility | "Télétravail : 1 jour/semaine avec un système flex" (R WTTJ 84d432df) | "Possibilité de télétravailler" (R WTTJ 1c491864) | none | LIMIT (Amendment L) |
| Arrangement | Search filter | never the value | — | f_WT=2 (R, 19 jobs) | RET:290 | EXP |
| Remote geography / residency | Remote location field | regions | "Remote - US", "Remote (US, Canada)", "Remote - US & Canada" (R/S) | "Boston, MA (Remote)" stays unread (S) | RES readLocation | RT |
| Residency | Grouped alternatives (S2) | regions (NON_US mixed) | "Remote (US or Canada)", "Remote - US or Canada" (S; Task 7 example) | — | RES:173 | **DEF (regression)** |
| Residency | Multiple remote options | regions | "Remote, Canada; Remote, United Kingdom; Remote, United States" (R GitLab fixture); "Remote - US; Remote - Canada" (Ashby dfc35159 once joined) | — | RES:173 | **DEF** |
| Residency | Candidate-subject restriction | regions | "Candidates must reside in the United States" (R baseline); "must reside in one of the following states: Arizona, Colorado, Florida, Texas" (R) | — | RES readSentence | RT |
| Residency | Scoped "<place> only" (S3) | not residency | — | "The base salary range for this role's listed level is currently for residents of the United States only" (R GitLab 8716179002); "Our platform is currently available in the US only" (S); "We sell to customers in North America only" (S) | RES onlySuffix | **DEF** |
| Residency | Remote anywhere in a country | regions | "working remotely from anywhere in the United States" (R d5e7382f) | — | RES / JTF | UV (V1) |
| Residency | Proximity condition | qualified / Unknown | — | "Must be based within 50 miles of a major airport within the US" (R Ashby 49646d1f) | RES qualifier | UV (V1) |
| Residency | Preference | not a requirement | — | "with a preference for candidates based in San Diego, San Francisco, or New York" (R d5e7382f) | RES qualifier | UV (V1) |
| Residency | Unknown-country list (S4) | regions | — | "Remote (Estonia, Latvia, Lithuania, Poland, Spain)" (R Himalayas) | core geography (42 countries) | **DEF** (decision D4) |
| Exclusions | State list | exclusions | Submittable 12 states (R 16768071) | — | RES readExclusion | R, no committed assertion |
| Employment | Criteria / structured | value | LinkedIn "Full-time" (R, 74/74) | "Permanent" alone stays Unknown (S) | position.ts | RT |
| Compensation | Single base range | BASE | ClearGov "base salary for this position is $75,000 - $85,000 USD" (R) | — | COMP | RT |
| Compensation | OTE range | OTE | "The OTE salary range for this position is $110,000 - $150,000 per year" (R 417e6738); "on-target earnings (OTE) … $94,588 - $139,412, which consists of the annual base salary" (R bea790b7); DeepJudge "$135,000 OTE and $175,000 OTE" (R) | — | COMP | RT |
| Compensation | Separately labelled base + OTE (S8) | pending D1 | Submittable "base $70,000–$80,000 … OTE $87,500–$100,000" (R); Fullpath (R) | — | RET:492 (needs a board range) | **PARTIAL / spec conflict** |
| Compensation | Place tiers | tiers + applicable | Salesforce, ServiceTitan, Dropbox (R) | — | salary-tiers | RT |
| Compensation | Level tiers | Unknown | — | "Level II / Level III" (S) | COMP | EXP |
| Authorization | Requirement verb + country | RIGHT_TO_WORK | "must be legally authorized to work in the U.S." (R) | — | JTF collectWorkAuthorization | RT |
| Authorization | Restrictive eligibility frame (S9) | RIGHT_TO_WORK | "This position is open to candidates who are legally authorized to work in the United States" (R DeepJudge 92916fe4); "Regard is currently only considering candidates who are authorized to work in the US without visa sponsorship" (R 49646d1f); "We are interested in every qualified candidate eligible to work in the United States" (R Submittable) | "Eligible employees may also receive incentives" (R) | JTF requirementWords gate | **DEF (recall)** |
| Authorization | Relative jurisdiction | decision D11 | "All candidates must be legally authorized to work … in the country where this position is located without sponsorship" (R OneStream) | — | JTF | UV / decision |
| Authorization | Alternatives vs simultaneous (S7) | decision D2 | "authorized to work in the US or Canada" (S) | — | ELIG:93,101 | **DEF downstream** |
| Sponsorship | Refusal with "sponsor" | NOT_AVAILABLE | "This position is not eligible for visa sponsorship" (R AlertMedia) | "Sponsorship may be available for exceptional candidates" stays Unknown (S) | JTF collectOffer | RT |
| Sponsorship | Refusal without "sponsor" (S9) | NOT_AVAILABLE | "we cannot accommodate scholastic or employment visas at this time" (R Submittable) | — | JTF topic gate | **DEF (recall)** |
| Relocation | Offer | AVAILABLE | "option of a company paid relocation package" (R c4ce68ec) | — | JTF collectOffer | UV (V1) |
| Seniority | Label vs level | label kept; level only when single | LinkedIn criteria (R) | "Mid-Senior level" gives level Unknown | position.ts | RT / EXP |
| Language | (new category; see L5) | per L4 | French WTTJ ×6 (R, detection) | see L5 | Amendment L | Phase 2 |

Gaps: relative-jurisdiction authorization (D11); the real-text classes marked UV until V1; language requirement phrasing (L-V1).

## 2. F1 / V1 confirmed missed semantic classes (December 8 closeout)

All 13 classes are permanent obligations with positive and negative controls, paraphrases and cross-source parity. WP3: company-policy subject guard, compound headers/statements, conditional arrangement alternatives, incidental/part-week presence, role-scoped arrangement, remote within jurisdiction. WP6: geographic pay-tier scope, distinct base and OTE, pay-component scope, relocation offer vs requirement, authorization frame, citizenship requirement, visa refusal/condition.

| Confirmed semantic class | Cue rows | Source versions | Distinct opportunities |
|---|---:|---:|---:|
| COMPANY_POLICY_AS_ROLE_ARRANGEMENT | 2 | 2 | 1 |
| COMPOUND_POSITION_HEADER | 3 | 2 | 2 |
| CONDITIONAL_ARRANGEMENT_ALTERNATIVES | 11 | 4 | 4 |
| GEOGRAPHIC_PAY_TIER_SCOPE | 14 | 7 | 7 |
| INCIDENTAL_OR_PART_WEEK_AS_ONSITE | 2 | 2 | 2 |
| ROLE_RELOCATION_OFFER | 1 | 1 | 1 |
| ROLE_REMOTE_WITHIN_JURISDICTION | 2 | 2 | 2 |
| ROLE_SCOPED_ARRANGEMENT_DECLARATION | 6 | 6 | 6 |
| S8_DISTINCT_BASE_AND_OTE | 4 | 2 | 2 |
| S8_PAY_COMPONENT_SCOPE | 1 | 1 | 1 |
| S9_AUTHORIZATION_FRAME | 2 | 2 | 2 |
| S9_CITIZENSHIP_REQUIREMENT | 6 | 6 | 6 |
| S9_VISA_REFUSAL_OR_CONDITION | 1 | 1 | 1 |

Unresolved evidence: V1-0239 (relative jurisdiction, D11) — retain the requirement with unresolved jurisdiction.

## 2a. WP2 class coverage (December 19, 2026; candidate, awaiting Codex verification)

*Phase 0 (December 19, 2026):*

- Each class demonstration now cites the statement that shows the class, inside its own specimen (`demonstratedBy[].excerpt`, checked by test).
- The grouped-alternatives class is bound to the posting that states "USA, Canada, Ireland or UK only" (Working Nomads 1944774), not ShyftOff.
- A base-pay-tier class (D1) was added.
- The 8 DEF classes with no specimen in the repository are labelled historical findings.

Every class in sections 1 and 2 is now a cross-source matrix cell (`*.*.<field>.<CLASS>`). The classes, their demonstrating assertions and their status are listed in `tests/fixtures/coverage/field-coverage-expectations.json` (`classes`) and in `SOURCE_COVERAGE.md`. A class is RT only when every demonstrating assertion is real evidence that equals its hand-authored value; DEF when one of them is a recorded deviation, or when it is a V1 confirmed missed class.

- **RT (13):**
  - direct role statement; weekly cadence with a flexibility cue;
  - labelled arrangement options ("Work Persona: Flexible or Remote"); a page line that is only an arrangement;
  - the employer's #LI- tag; remote location field; candidate-subject restriction;
  - criteria employment type; single base range; OTE range;
  - requirement verb plus country; sponsorship refusal with "sponsor"; seniority label vs level.
- **DEF (26):**
  - all 13 V1 classes;
  - S1 combined header; S2 grouped alternatives and multiple remote options; S3 scoped "<place> only";
  - S4 unknown-country list; state-list exclusions (INNERGY's "candidates located in California, Colorado, … are not eligible" not read);
  - an office replacing a remote role's location; S7 alternatives;
  - base-pay tiers (D1); place tiers (Ashby multi-tier, W2-F1); currency symbol (₹, W2-F5);
  - stated deadline (W2-F6); pasted leading heading (W2-F4).
- **UV (3):** proximity condition; residency preference; relative jurisdiction (D11). The real evidence for these is in Alex's local verification bundle, not the repository.
- **EXP (4):** non-#LI hashtags; non-English arrangement text; search filters; level tiers.

**Documentation inconsistency (for the combined documentation update; not reconciled here):** section 1 lists "Hashtag: not evidence (EXP)" with "#LI-Remote" as its negative example. Core Platform TDD v1.24 §51 instead counts the employer's #LI-Remote, #LI-Hybrid or #LI-Onsite tag as role-tier arrangement evidence, and the code follows the TDD (Ogury "#LI-Hybrid" → HYBRID, `rawText:explicit-workplace-tag`). The matrix records the TDD behaviour (`*.*.remoteStatus.EMPLOYER_LI_TAG`, RT) and keeps other hashtags as EXP.

## 3. Language classes (Amendment L; Language Eligibility Plan rev 2.1)

### 3.1 JD language detection (`packages/normalization/src/language-detection.ts`, parameters `jd-language/2`)

| Class | Intended | Positive | Negative / misleading | Status |
|---|---|---|---|---|
| Real single-language JD | its language, COMPLETE, CONFIDENT | 21 English + 5 French retained, 48 English + 1 Russian fixtures (R) | — | WP-L1 |
| Complete bilingual | both versions COMPLETE (role coverage required) | parallel EN+FR / EN+DE (S, from real paragraphs) | EN abridged summary of similar length → PARTIAL | DEFER (approved) |
| Partial translation / split roles | MIXED → Review | FR full + EN first lines; EN duties + DE requirements (S) | — | DEFER (approved) |
| Incidental content | INCIDENTAL; role-less minority (<0.30) → INCIDENTAL (R2) | FR JD + EN intro (S) | — | DEFER (approved) |
| Foreign boilerplate | excluded from coverage, reported separately; still read for requirements | EN JD + German EEO, French benefits (S) | — | DEFER (approved) |
| Unsupported language | `und` (sentinel / fit floor), never a wrong code | Basque, Icelandic, Maltese, Swahili, Marathi… (S, model-written) | Maltese 150 chars must not become English | DEFER (approved) |
| Related unknown language | alternatives recorded (AMBIGUOUS) | Luxembourgish de~nl, Frisian afr~nl (S) | Occitan → Catalan (residual limitation) | DEFER (approved) |
| Inseparable sets | hrv/bos/srp, ind/zlm always alternatives | — | — | WP-L1 |
| Short text | <100 INSUFFICIENT; 100–149 margin ≥0.15; ≥150 margin ≥0.05 plus sentinel and fit | real prefixes (R) | 60-char snippets unreliable | WP-L1 |
| Never evidence | UI/URL locale, html lang, title, location, HQ, customer nationality | — | WTTJ `/en/` URL (R) | WP-L1 |

Confusable groups (S3): deu/nld/afr; dan/nob/nno/swe; spa/cat/glg/por/ita/fra/ron; hrv/bos/srp/slv; ces/slk/pol; rus/ukr/bel; bul/mkd; ind/zlm; tur/azj/kaz/uzn; lit/lvs; fin/ekk; arb/pes/urd. Sentinel alias: `sco` → `eng`.

### 3.2 Professional language requirements (`packages/normalization/src/language-requirements.ts`)

| Class | Intended | Positive | Negative / misleading | Status |
|---|---|---|---|---|
| Mandatory | REQUIRED leaf | "Fluent French language skills (required)" (R GitLab 8860302002) | — | WP-L1 |
| Alternatives | ANY_OF over languages | "native or fluent speakers of Burmese, Persian, Khmer, Maltese, and Slovenian" (R iMerit 1939844) | "native or fluent" is an alternative of levels, not languages | WP-L1 |
| Modality BOTH | WRITTEN+SPOKEN | "Excellent written and spoken English" (R Himalayas); "Fluent in spoken & written English" (R Working Nomads 1944774) | — | WP-L1 |
| Minimum level | CEFR / ILR / ILR named / ACTFL with original level | "French at B2 level or above" (S) | — | DEFER (approved) |
| Native category | native / mother tongue → NATIVE; bilingual → ILR 5; near-native → [4.5,5] | (S) | C2 never establishes native | DEFER (approved) |
| Employer terms | distinct intervals; fluent only in professional context | (S) | excellent ≠ advanced ≠ fluent | DEFER (approved) |
| Preferred / optional | PREFERRED / OPTIONAL | "Dutch is a plus" (S) | — | WP-L1 |
| Not required | NOT_REQUIRED | "German is not required for this role" (S) | — | DEFER (approved) |
| Simultaneous / nested | ALL_OF / tree | L1 example (S) | — | WP-L1 |
| Company working language | note only | "Our working language is English" (S) | — | DEFER (approved) |
| Role working language | REQUIRED leaf | "All work in this position is conducted in German" (S) | "Our headquarters are in Germany" → none | DEFER (approved) |
| Customer-facing duty | REQUIRED (DUTY) | "Must speak German to support assigned DACH customers" (S) | "Support German customers in English" → English duty | DEFER (approved) |
| Speaker population (R3) | direct duty → REQUIRED; company context → none; explicit medium overrides; conditional stays conditional | "Support our German-speaking customers" (S) | "Our company serves German-speaking markets" (S) | DEFER (approved) |
| Conditional assignment | leaf condition UNDETERMINED | "If assigned to the DACH region, fluent German is required" (S) | — | DEFER (approved) |
| Geography / nationality | note, never a leaf | — | "You will manage our German accounts", "part of our French team", "customers throughout Germany" (S) | WP-L1 |
| Ambiguous / conflict | UNCERTAIN root child / CONFLICT with readings | (S) | — | WP-L1 |
| Boilerplate requirement | still extracted | (S) | — | WP-L1 |
| Uninterpreted foreign content | recorded with counterpart and mention signature | "Langues : Français courant ; un bon niveau d'anglais est requis" (R WTTJ 93cde265) | — | DEFER (approved) |

## 4. Real-world professional language requirement evidence (December 9, 2026)

This section is the evidence base for the December 9 language corrections. It is derived from retained real postings, not from the reported defects.

**Durable files:**
- `tests/fixtures/real-evidence/language/requirements/inventory.json`: every unique posting, its records, source, posting language and statement ids.
- `tests/fixtures/real-evidence/language/requirements/statements.json`: original statements with context, provenance, and expected facts and eligibility set from the specification.
- `tests/fixtures/real-evidence/language/requirements/build-inventory.py`: the collector.
- `tests/unit/language-requirements-real.test.ts`: reads every statement in its full original posting with the production reader.

### 4.1 Corpus

- **Collected:** every retained real description available in this environment:
  - the LV2 corpus (75 records);
  - the Codex bundle acceptance descriptions (26);
  - the normalization-differential corpus entries marked real (119);
  - `tests/fixtures/real-captures` (LinkedIn, Welcome to the Jungle and live round-2 captures);
  - `tests/fixtures/pages`;
  - the manual-posting fixture.
- **Deduplication:** 283 records → **86 unique real postings**, plus one derived reconstruction (manual posting) that is excluded from real counts.
- **Not accessible here:** the 110 opportunities in Alex's acceptance database, of which only the 26 descriptions above are retained.

**Unique postings by primary source:** Welcome to the Jungle 23, LinkedIn 18, Greenhouse 7, Ashby 6, Himalayas 5, Remote OK 5, We Work Remotely 4, Lever 3, Working Nomads 3, Workable 3, SmartRecruiters 3, Wellfound 3, manual/paste 2, Workday 1.

**Posting language** (production detector): English 80 (2 of them UNCERTAIN), French 5, Russian 1. No posting has two complete language versions.

### 4.2 Counts (categories overlap; corpus counts are not population statistics)

| Measure | Count | Postings / statements |
|---|---|---|
| Postings with a professional language requirement for the advertised job | 11 | RS01–RS11 |
| Page-residue statement from a different job on a captured page | 1 | RS12 |
| Postings with more than one language requirement or language | 5 | RS05, RS06, RS07, RS08, RS10 |
| Standardized proficiency (CEFR, ILR, ACTFL) for the advertised job | **0** | — (the only CEFR statement is RS12, page residue) |
| Natural employer proficiency wording | 11 of 11 | fluent / fluency (5: RS01, RS04, RS06, RS07, RS08); excellent (2); native or fluent (1); working proficiency (1); *courant*, *bon niveau* (2, French) |
| Requirement implied or reinforced by a duty | 4 | RS05 (language projects), RS06 (lead customer activities in both languages), RS08 (work with clients in French), RS11 (internal communications in English) |
| Alternatives | 1 | RS05, written as an "and" list |
| Simultaneous requirements | 4 | RS06, RS07, RS08, RS10 |
| Conditional requirements | 0 | — |
| Complete parallel language versions | **0** | — |
| Mixed-language postings (foreign text with English headings) | 1 | RS11 |
| Postings with non-English incidental fragments (detector) | 15 | inventory |
| Incidental language references (product, word origin, idiom, country, programming) | 12 | RN01–RN05, RN07, RN08 and others |
| Communication-skill statements that name no language | 36 postings | e.g. RN06 |
| Unnamed additional languages ("another language is a plus") | 2 | RS07, RS10 |
| Contradictory statements | 0 | — |

### 4.3 How employers actually state requirements (original wording)

| Class | Original statements | Expected reading |
|---|---|---|
| Explicit mandatory marker | "Fluent French language skills (required)." (RS01) | REQUIRED, fluent |
| Requirement-section membership | "You have excellent communication skills in the English language" under "Requirements" (RS02); "French and English fluency" under "Essential Skills & Experience" (RS07); "Fluent in French and English, with the confidence to work with clients in French." under "Knowledge And Experience Required" (RS08) | REQUIRED from the section |
| Lead-in introducing prerequisites | "Fluent in spoken & written English" under "To sign up, ensure you are:" (RS04) | REQUIRED from the lead-in |
| Preference section | "Portuguese working proficiency" under "Bonus points" (RS09); "Additional European language skills" under "Bonus Skills & Experience" (RS07) | PREFERRED; an unnamed language adds no leaf |
| Short bullet lines | RS04, RS07 and RS09 are each a bullet of at most 5 words | read under their section |
| Shared proficiency after a list | "French and English fluency" (RS07) | fluency governs both |
| Shared proficiency before a list | "native or fluent speakers of Burmese, Persian, Khmer, Maltese, and Slovenian" (RS05); "Professional fluency in English and French" (RS06) | every member shares it |
| Postposed modality | "…in English and French, spoken and written, is mandatory" (RS06) | BOTH for every member |
| Modality wording | "written and spoken" (RS03), "spoken & written" (RS04), "speaking and writing" (RS12) | BOTH |
| Level after a modality phrase | "Good English skills in speaking and writing (B2+)." (RS12) | the level belongs to English |
| "And" list meaning alternatives | RS05 with "Please apply only for languages in which you have native or fluent proficiency." | ANY_OF |
| Duty in a language | "You must be able to lead customer-facing success activities in both languages." (RS06); "work with clients in French" (RS08) | reinforces REQUIRED |
| Foreign-only postings | "Langues : Français courant ; un bon niveau d'anglais est requis (à l'oral comme à l'écrit), une autre langue est un plus." (RS10); "Bon niveau d'anglais professionnel…" (RS11) | not interpreted (approved rev 2.1 §3.3); Needs Review where the posting language is accepted |
| Incidental | "text in over 150 languages" (RN01), "online community for language learning" (RN02), "the Norwegian word for 'paper plane'" (RN03), "French Guiana" (RN05), "programming languages" (RN08), "speak the customer's language" (RN07) | no requirement |
| Communication only | "Strong written and verbal communication skills, with the ability to convey complex information…" (RN06) | no requirement (no language named) |

### 4.4 Findings

1. **The tests over-represented standardized terminology and under-represented posting structure.**
   - In the language test strings at `6e36f34`, 141 lines name a language:
     - 28 (20%) use a standardized level;
     - 37 (26%) use a natural term;
     - 76 (54%) state no proficiency;
     - only 4 carry a section heading.
   - In real postings, 0 of the 11 advertised jobs used a standardized scale.
   - 7 of the 11 real statements (RS02, RS04, RS07, RS08, RS09 and the lists in RS05 and RS06) depend on their section, lead-in or list structure.
   - Every Codex LE-01 reproduction used CEFR levels or a native category.
   - The gaps this investigation found are therefore structural (section context, short bullets, shared terms in lists), not CEFR-specific.
2. **Real-world defects found by this investigation** (none was among the Codex reproductions). Each one fails `language-requirements-real.test.ts` at `6e36f34`:
   - **G1. Section and lead-in strength is lost for short bullets** (RS04, RS07, RS08, RS09). Lines of eight words or fewer are classed as heading lines, so the requirement loses its section. The heading lexicon also lacks "Required", "Essential", "Bonus points" and lead-ins such as "ensure you are". Result: AMBIGUOUS_STRENGTH, which means a false review for an unmet mandatory language, and the RS09 preference is missed.
   - **G2. A shared postposed proficiency binds only to the nearest language** (RS07: French stayed unspecified).
   - **G3. A bare noun phrase is not recognized** ("Portuguese working proficiency", RS09).
   - **G4. "Professional fluency" is read as the weaker term "professional"** (RS06).
   - **G5. A postposed modality after a list is not distributed** (RS06), and **a level after a modality phrase joined by "and" is dropped** (RS12: the level became "Good" instead of B2+).
   - **G6. "speaking and writing" is read as SPOKEN instead of BOTH** (RS12).
   - **G7. The first member of a shared-proficiency list loses part of the shared wording** (RS05: "fluent" instead of "native or fluent"). Eligibility was unaffected.
3. **Outcome effect at `6e36f34`:**
   - G1 gives false reviews (RS04 for a French-only profile; RS07 and RS08 for English-only profiles), not false compatibility.
   - G3 drops a preferred fact.
   - G4–G6 change stored facts, and could change an outcome for a user whose level sits between the two readings.
4. **Bilingual evidence:**
   - There is **no original complete parallel version** in any retained real evidence, so the generalized bilingual comparison can only be verified with synthetic or derived counterparts.
   - Stronger verification needs real bilingual postings: for example, Welcome to the Jungle or LinkedIn postings with full English and French or German versions from Alex's normal runs.
   - This is a desirable evidence improvement. It is not an existing mandatory requirement: rev 2.1 L-V1 already records real bilingual and requirement samples as a proposed deferral.
5. **Held-out evidence:**
   - Every statement above was inspected during design, so none is independent.
   - The acceptance database descriptions that are not retained (about 84 opportunities) and Alex's future captures are the realistic held-out set for Codex.

## 5. Authentic employer wording (December 17, 2026; positive qualification recognition)

**Source:** public postings retrieved through the Greenhouse, Lever and Ashby board APIs (1,369 English-board postings; 462 from a bilingual search). The 63-posting acceptance corpus is in `tests/fixtures/real-evidence/language/postings` with each employer's raw job object.

**Qualification forms recognized (verbatim examples):**

| Form | Example |
|---|---|
| Level before the name | "Fluent French" (GitLab); "Native Dutch speaker is essential" (Deliveroo) |
| Qualification noun before | "Fluency in German (C1) and English" (trivago); "full working proficiency in German language" (N26) |
| Qualification after | "Fluent Dutch language skills" (Contentful); "German skills are a big plus" (HelloFresh) |
| Name as the subject of a cue | "German is a bonus." (HelloFresh); "Spanish is a plus." (Adyen) |
| Labelled list | "Language: English, other European languages considered a plus (German, Dutch, French, Spanish, Italian)" (HelloFresh) |
| Parenthetical list | "Good English (and German) language skills." (N26); "additional languages (German, Spanish) a plus" (HelloFresh) |
| Slash alternatives | "Spanish/French dependent on location" (GitLab); "Dutch/Flemish and English" (Deliveroo) |
| Numbered list | "Ideally fluent in all three languages: Dutch, French and English." (Deliveroo) |
| Role working language | "You will work in Japanese." (Contentsquare) |
| Preference intensifiers | "a strong advantage", "a strong plus, but not mandatory" (Celonis, Adyen) |

**Ability vocabulary (December 17, 2026):** "Enterprise Account Executive - German-speaking" (Contentful), "Field Sales Executive, Mandarin Speaking" (Deliveroo), "English speakers in the US" (HelloFresh) and "clear communication in English and Portuguese" (GitLab) are not qualifications by themselves. "Ability to read, write, and speak English proficiently" (HelloFresh) is a qualification (capability phrase). "Native in Mandarin with business proficiency in English" (Adyen) states both languages as required.

**Coordinated abilities (December 18, 2026):** "Ability to speak, read, and write in English fluently" (Bidease), "be able to read, write, and speak English, Portuguese, and Spanish" (WorkForce Software), "It is preferred that you can read, write, and speak Spanish." (SizeUp), "read/write/speak English" and "Speak, read, write, and understand English" (HelloFresh) state both spoken and written ability.

**Shared qualifiers and other people's language (December 18, 2026):**
- "Exceptional communication and presentation skills in English and German (fluency required)" (Energy Exemplar) and "Fluent in English and either German or French (written and spoken)" (Corsearch): the parenthetical applies to every language.
- "with confidence communicating with native English speakers" (Arena.im) describes other people.

**Incidental forms (never qualifications):**
- markets and clients: "German clients", "the Polish marketplace";
- laws: "German labour law";
- benefits: "German language learning budget";
- populations: "Spanish-speaking South America";
- duty media: "Engage executives … in Spanish, Portuguese and English";
- dish names: "Pad Thai".

**Unsupported form:** "Native in Mandarin with business proficiency in English" (the "with" connector) → Review.
