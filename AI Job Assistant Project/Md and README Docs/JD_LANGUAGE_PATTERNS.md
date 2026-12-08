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
