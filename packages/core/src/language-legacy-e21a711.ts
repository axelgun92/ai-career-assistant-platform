// FROZEN — the language eligibility evaluation of candidate A at
// e21a7117c64eeffbb341a5811f6870417a210bc5 (runtime 5bbc6ac), kept read-only
// and private for one purpose only: the scoped reassessment contract for
// stored reader /2–/4 language facts (LANGUAGE_READER_VERIFICATION_DESIGN.md
// §J.3, revision 3; K2). The fingerprint of a stored fact keeps its exact
// e21a711 projection unless the restructured evaluation assesses it
// differently from this one. Nothing here is used for /5 facts, for
// triage outcomes or for display. Do not edit: a change here changes which
// historical assessments count as changed. Not exported from the package.
import {
  assessedJdLanguageSchema,
  assessedLanguageRequirementsSchema,
  employerTermAxis,
  jdLanguageEligibility,
  languageComparisonParameters,
  languageName,
  proficiencyAxis,
  proficiencyLevelLabels,
  proficiencyLevels,
  type AssessedLanguageRequirements,
  type CounterpartAssociation,
  type CounterpartStatement,
  type LanguageEligibilityReason,
  type LanguageProfile,
  type LanguageRequirementNode,
  type Proficiency,
  type ProficiencyScale,
  type ProfileLanguage,
  type UserProficiency,
} from "./language";

export const frozenLanguageEligibilityRulesVersion = "language-eligibility-2026-12-09.2";

type LanguageEligibilityStatus = "NOT_CONFIGURED" | "NOT_ASSESSED" | "COMPATIBLE" | "REVIEW" | "REJECT";
interface LanguageEligibilityResult {
  status: LanguageEligibilityStatus;
  jd: "NOT_ASSESSED" | "COMPATIBLE" | "REVIEW" | "UNSUPPORTED";
  requirements: "NOT_ASSESSED" | "COMPATIBLE" | "REVIEW" | "UNMET";
  reasons: LanguageEligibilityReason[];
  counterparts?: CounterpartComparison[];
}
const names = (codes: Iterable<string>) => [...new Set(codes)].map(languageName).join(", ");

// Object keys sorted, recursively (a stable serialization).
function canonicalJson(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonicalJson);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.keys(value as Record<string, unknown>)
        .sort()
        .map((key) => [key, canonicalJson((value as Record<string, unknown>)[key])]),
    );
  }
  return value;
}
const byJson = (a: unknown, b: unknown) => JSON.stringify(a).localeCompare(JSON.stringify(b));

// The JD-language facts §6.1 reads: state, the counting languages with
// their coverage and alternatives, the scripts at the S5 threshold, and the
// structured posting language.
function canonicalJdLanguageFacts(value: unknown) {
  const parsed = assessedJdLanguageSchema.safeParse(value);
  if (!parsed.success) return null;
  const jd = parsed.data;
  return {
    detector: jd.detector,
    state: jd.state,
    languages: jd.languages
      .map((language) => ({ code: language.code, coverage: language.coverage, alternatives: [...language.alternatives].sort() }))
      .sort(byJson),
    materialScripts: jd.scripts
      .filter((script) => script.share >= 0.05)
      .map((script) => script.script)
      .sort(),
    structuredPostingLanguage: jd.structuredPostingLanguage,
    structuredDisagreement: jd.structuredDisagreement,
  };
}

// Volatile keys of the requirement facts: where a statement was found, not
// what it requires. Notes (company working language, geography) are inputs
// only as {kind, language}: the LE-01 comparison reads them.
// `stated` is the employer's original wording of a level: shown to the
// user, never read by a decision (scale, level, term, axis and mapping are).
const requirementVolatileKeys = new Set(["evidence", "evidenceIds", "evidenceId", "text", "stated"]);
// Group members, uncertain readings, mention lists, uninterpreted portions,
// counterpart statements and their associations, and the user's confirmed
// simultaneous requirements (LE-02 canonical-ordering correction) have no
// meaningful order. Ordered: an axis [low, high], and counterpart `groups`
// (each association's `group` is an index into them).
const unorderedKeys = new Set(["children", "readings", "languages", "cefrLevels", "uninterpreted", "statements", "associations", "requirements", "completeVersions"]);
function canonicalRequirementValue(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonicalRequirementValue);
  if (!value || typeof value !== "object") return value;
  const record = value as Record<string, unknown>;
  const result: Record<string, unknown> = {};
  for (const key of Object.keys(record).sort()) {
    if (requirementVolatileKeys.has(key)) continue;
    const projected = canonicalRequirementValue(record[key]);
    result[key] = Array.isArray(projected) && unorderedKeys.has(key) ? [...projected].sort(byJson) : projected;
  }
  return result;
}

// The requirement facts §5.4 and §6.2 read.
function canonicalLanguageRequirementFacts(value: unknown) {
  const parsed = assessedLanguageRequirementsSchema.safeParse(value);
  if (!parsed.success) return null;
  const notes = [...new Set(parsed.data.notes.map((note) => JSON.stringify({ kind: note.kind, language: note.language })))].sort();
  return { ...(canonicalRequirementValue({ ...parsed.data, notes: [] }) as Record<string, unknown>), notes };
}

type ComparisonResult = "MET" | "UNMET" | "UNCERTAIN";

function axisOf(proficiency: { scale: ProficiencyScale; level: string }): [number, number] | null {
  return proficiencyAxis[proficiency.scale][proficiency.level] ?? null;
}
const family = (scale: ProficiencyScale) => (scale === "ILR_NAMED" ? "ILR" : scale);

// Compare one requirement proficiency with the user's proficiency in that
// language (§5.3). `user` null = the user does not have the language.
function compareProficiency(
  requirement: Proficiency,
  user: { native: boolean; proficiency: UserProficiency | null } | null,
): ComparisonResult {
  if (!user) return "UNMET";
  if (user.native) return "MET";
  const own = user.proficiency;
  if (requirement.source === "NATIVE_CATEGORY") {
    const axis = own ? axisOf(own) : null;
    return axis && axis[1] < languageComparisonParameters.nativeClearlyBelow ? "UNMET" : "UNCERTAIN";
  }
  if (requirement.source === "UNSPECIFIED" || requirement.mapping === "UNMAPPED" || requirement.mapping === "UNSPECIFIED") return "UNCERTAIN";
  if (!own) return "UNCERTAIN";
  if (requirement.source === "SCALE" && requirement.scale && requirement.level && family(requirement.scale) === family(own.scale)) {
    if (requirement.scale === own.scale) {
      const order = proficiencyLevels[own.scale];
      return order.indexOf(own.level) >= order.indexOf(requirement.level) ? "MET" : "UNMET";
    }
    const required = axisOf({ scale: requirement.scale, level: requirement.level });
    const actual = axisOf(own);
    if (!required || !actual) return "UNCERTAIN";
    return actual[0] >= required[0] ? "MET" : "UNMET";
  }
  const required = requirement.axis ?? (requirement.scale && requirement.level ? axisOf({ scale: requirement.scale, level: requirement.level }) : null);
  const actual = axisOf(own);
  if (!required || !actual) return "UNCERTAIN";
  if (actual[0] >= required[1]) return "MET";
  if (required[0] - actual[1] >= languageComparisonParameters.crossScaleUnmetGap) return "UNMET";
  return "UNCERTAIN";
}

function userForModality(entry: ProfileLanguage, modality: "WRITTEN" | "SPOKEN") {
  const specific = modality === "WRITTEN" ? entry.written : entry.spoken;
  return { native: entry.native, proficiency: specific ?? entry.proficiency };
}

function compareWithModality(
  requirement: Proficiency,
  modality: "ANY" | "WRITTEN" | "SPOKEN" | "BOTH",
  entry: ProfileLanguage | null,
): ComparisonResult {
  if (!entry) return "UNMET";
  if (modality === "BOTH") {
    const written = compareProficiency(requirement, userForModality(entry, "WRITTEN"));
    const spoken = compareProficiency(requirement, userForModality(entry, "SPOKEN"));
    if (written === "UNMET" || spoken === "UNMET") return "UNMET";
    return written === "MET" && spoken === "MET" ? "MET" : "UNCERTAIN";
  }
  if (modality === "WRITTEN" || modality === "SPOKEN") return compareProficiency(requirement, userForModality(entry, modality));
  return compareProficiency(requirement, { native: entry.native, proficiency: entry.proficiency });
}

// ---------------------------------------------------------------------------
// Recursive evaluation (§5.4). Never stored.
// ---------------------------------------------------------------------------

type ExpressionResult = "MET" | "UNMET" | "UNCERTAIN" | "NA";
interface ExpressionEvaluation {
  result: ExpressionResult;
  // True when every UNCERTAIN contribution came only from unresolved conditions.
  conditionOnly: boolean;
  unmetLanguages: string[];
  uncertainLanguages: string[];
}

function evaluateRequirementExpression(node: LanguageRequirementNode, profile: LanguageProfile): ExpressionEvaluation {
  const entryFor = (code: string) => profile.languages.find((entry) => entry.code === code) ?? null;
  const walk = (current: LanguageRequirementNode): ExpressionEvaluation => {
    if (current.type === "LANGUAGE") {
      if (current.strength !== "REQUIRED") return { result: "NA", conditionOnly: false, unmetLanguages: [], uncertainLanguages: [] };
      if (current.condition?.sourceApplicability === "NEVER") return { result: "NA", conditionOnly: false, unmetLanguages: [], uncertainLanguages: [] };
      const compared = compareWithModality(current.proficiency, current.modality, entryFor(current.language));
      if (current.condition?.sourceApplicability === "UNDETERMINED") {
        // No user circumstance is modelled yet: applicability is UNRESOLVED.
        return compared === "MET"
          ? { result: "MET", conditionOnly: false, unmetLanguages: [], uncertainLanguages: [] }
          : { result: "UNCERTAIN", conditionOnly: true, unmetLanguages: [], uncertainLanguages: [current.language] };
      }
      return {
        result: compared,
        conditionOnly: false,
        unmetLanguages: compared === "UNMET" ? [current.language] : [],
        uncertainLanguages: compared === "UNCERTAIN" ? [current.language] : [],
      };
    }
    if (current.type === "UNCERTAIN") {
      const readings = current.readings.map(walk);
      const results = new Set(readings.map((reading) => (reading.result === "NA" ? "MET" : reading.result)));
      if (readings.length && results.size === 1) {
        const only = [...results][0] as ComparisonResult;
        if (only !== "UNCERTAIN") {
          return {
            result: readings.every((reading) => reading.result === "NA") ? "NA" : only,
            conditionOnly: false,
            unmetLanguages: only === "UNMET" ? readings.flatMap((reading) => reading.unmetLanguages) : [],
            uncertainLanguages: [],
          };
        }
      }
      return { result: "UNCERTAIN", conditionOnly: false, unmetLanguages: [], uncertainLanguages: readings.flatMap((reading) => reading.uncertainLanguages) };
    }
    const children = current.children.map(walk).filter((child) => child.result !== "NA");
    if (!children.length) return { result: "NA", conditionOnly: false, unmetLanguages: [], uncertainLanguages: [] };
    const uncertain = children.filter((child) => child.result === "UNCERTAIN");
    const merge = (result: ExpressionResult): ExpressionEvaluation => ({
      result,
      conditionOnly: result === "UNCERTAIN" && uncertain.every((child) => child.conditionOnly),
      unmetLanguages: result === "UNMET" ? children.flatMap((child) => child.unmetLanguages) : [],
      uncertainLanguages: result === "UNCERTAIN" ? uncertain.flatMap((child) => child.uncertainLanguages) : [],
    });
    if (current.type === "ANY_OF") {
      if (children.some((child) => child.result === "MET")) return merge("MET");
      if (children.every((child) => child.result === "UNMET")) return merge("UNMET");
      return merge("UNCERTAIN");
    }
    if (children.some((child) => child.result === "UNMET")) return merge("UNMET");
    if (uncertain.length) return merge("UNCERTAIN");
    return merge("MET");
  };
  return walk(node);
}

const levelText = (proficiency: Proficiency) =>
  proficiency.stated ??
  (proficiency.source === "NATIVE_CATEGORY"
    ? "native"
    : proficiency.level
      ? (proficiencyLevelLabels[proficiency.level] ?? proficiency.level)
      : (proficiency.term ?? "unspecified level"));

function leaves(node: LanguageRequirementNode | null): Array<Extract<LanguageRequirementNode, { type: "LANGUAGE" }>> {
  if (!node) return [];
  if (node.type === "LANGUAGE") return [node];
  if (node.type === "UNCERTAIN") return node.readings.flatMap(leaves);
  return node.children.flatMap(leaves);
}

type RequirementLeaf = Extract<LanguageRequirementNode, { type: "LANGUAGE" }>;
interface LeafPath {
  leaf: RequirementLeaf;
  ancestors: LanguageRequirementNode[];
}
function leafPaths(node: LanguageRequirementNode, ancestors: LanguageRequirementNode[] = []): LeafPath[] {
  if (node.type === "LANGUAGE") return [{ leaf: node, ancestors }];
  const children = node.type === "UNCERTAIN" ? node.readings : node.children;
  return children.flatMap((child) => leafPaths(child, [...ancestors, node]));
}
// A leaf that requires its language (an explicit "never applies" condition
// makes it not applicable, §5.4).
const mandatoryLeaf = (leaf: RequirementLeaf) => leaf.strength === "REQUIRED" && leaf.condition?.sourceApplicability !== "NEVER";

// The connector the interpreted version puts between these languages' leaves:
// the type of their nearest common group.
function interpretedOperator(paths: LeafPath[]): "ALL_OF" | "ANY_OF" | "UNKNOWN" {
  if (!paths.length) return "UNKNOWN";
  let common = paths[0].ancestors;
  for (const path of paths.slice(1)) {
    let length = 0;
    while (length < common.length && length < path.ancestors.length && common[length] === path.ancestors[length]) length += 1;
    common = common.slice(0, length);
  }
  const nearest = common[common.length - 1];
  return nearest && (nearest.type === "ALL_OF" || nearest.type === "ANY_OF") ? nearest.type : "UNKNOWN";
}

// LE-01 (December 9, 2026; the amendment to §3.3, §6.2(b) and correction C
// that Alex authorized; generalized the same day after independent
// verification). A complete non-English counterpart of the interpreted
// English version is compared language by language, using the cues the
// counterpart binds to each language (reader `/4`). Each comparison ends in
// one of four states:
// - EQUIVALENT: every named language carries the same requirement;
// - DIFFERS (material): one version requires a language the other does not,
//   or, where both require it, they state a different level, modality,
//   condition, or alternative-versus-simultaneous relationship. Needs
//   Review whatever the profile, and a disputed requirement never rejects
//   on its own;
// - UNRESOLVED: equivalence is not established (a cue or level the bounded
//   lexicon does not recognize, a level stated in one version only, cues
//   recorded without associations by reader `/3`). The counterpart's
//   strictest reading is compared with the profile; Needs Review only when
//   that reading would change the outcome;
// - IMMATERIAL: differences between non-mandatory classes (preferred,
//   optional, not required, not stated) or unresolved wording that cannot
//   change any outcome. Recorded, no review.
// Matching sets of names or levels never establish equivalence by
// themselves: each cue is compared for the language it belongs to.
type CounterpartComparisonState = "EQUIVALENT" | "DIFFERS" | "UNRESOLVED" | "IMMATERIAL";
interface CounterpartComparison {
  language: string;
  state: CounterpartComparisonState;
  differences: string[];
  unresolved: string[];
  immaterial: string[];
}
interface CounterpartFinding {
  language: string;
  differs: string[];
  differingLanguages: string[];
  unresolved: string[];
  immaterial: string[];
}
type Association = CounterpartAssociation & { modalityKnown: boolean; conditionalKnown: boolean };

// The level category a requirement leaf states, comparable with a
// counterpart level (same scale and level, a native category, or the same
// employer term category).
const termCategory: Record<string, string> = {
  fluent: "fluent",
  excellent: "excellent",
  professional: "professional",
  "business level": "business",
  "good level": "good",
  "good command": "good",
  good: "good",
  basic: "basic",
  beginner: "basic",
  advanced: "advanced",
  bilingual: "bilingual",
};
function leafLevel(proficiency: Proficiency): string {
  if (proficiency.source === "NATIVE_CATEGORY") return "NATIVE";
  if (proficiency.source === "SCALE") return `${proficiency.scale}:${proficiency.level}`;
  if (proficiency.source === "EMPLOYER_TERM") return `TERM:${termCategory[proficiency.term ?? ""] ?? proficiency.term}`;
  return "NONE";
}
function counterpartLevel(level: CounterpartAssociation["level"]): string {
  if (level.kind === "CEFR") return `CEFR:${level.value}`;
  if (level.kind === "TERM") return `TERM:${level.value}`;
  return level.kind;
}
const termAxisKey: Record<string, string> = {
  fluent: "fluent:professional",
  professional: "professional",
  business: "business level",
  good: "good level",
  basic: "basic",
  advanced: "advanced",
  excellent: "excellent",
  bilingual: "bilingual",
};
function counterpartProficiency(level: CounterpartAssociation["level"]): Proficiency {
  if (level.kind === "CEFR" && level.value && proficiencyAxis.CEFR[level.value]) {
    return { stated: level.value, source: "SCALE", scale: "CEFR", level: level.value, term: null, context: null, minimum: true, axis: proficiencyAxis.CEFR[level.value]!, mapping: "APPROXIMATE" };
  }
  if (level.kind === "NATIVE") return { stated: "native", source: "NATIVE_CATEGORY", scale: null, level: null, term: null, context: null, minimum: false, axis: null, mapping: "CATEGORY" };
  const axis = level.kind === "TERM" && level.value ? employerTermAxis[termAxisKey[level.value] ?? ""] : undefined;
  if (axis) return { stated: level.value, source: "EMPLOYER_TERM", scale: null, level: null, term: level.value, context: "PROFESSIONAL", minimum: false, axis, mapping: "APPROXIMATE" };
  return { stated: null, source: "UNSPECIFIED", scale: null, level: null, term: null, context: null, minimum: false, axis: null, mapping: "UNSPECIFIED" };
}

// Reader `/3` statements hold statement-wide cues only. A single-language
// statement's cues belong to that language; a statement naming several
// languages is never read as if its cues were bound: its levels, modality,
// condition and negation stay unresolved.
function legacyAssociations(statement: CounterpartStatement): { associations: Association[]; groups: Array<{ operator: "ALL_OF" | "ANY_OF" | "UNKNOWN" }> } {
  const single = statement.languages.length === 1;
  const associations = statement.languages.map((code) => ({
    language: code,
    strength: single || statement.strength !== "NOT_REQUIRED" ? statement.strength : null,
    strengthBasis: statement.strength === null ? null : ("CUE" as const),
    level:
      statement.cefrLevels.length === 0
        ? { kind: "NONE" as const, value: null }
        : single && statement.cefrLevels.length === 1
          ? { kind: "CEFR" as const, value: statement.cefrLevels[0]! }
          : { kind: "UNRECOGNIZED" as const, value: null },
    modality: statement.modality,
    modalityKnown: single || statement.modality === null,
    conditional: statement.conditional,
    conditionalKnown: single || !statement.conditional,
    group: 0,
  }));
  return { associations, groups: [{ operator: statement.operator ?? "UNKNOWN" }] };
}

function compareCounterpart(
  entry: AssessedLanguageRequirements["uninterpreted"][number],
  requirements: AssessedLanguageRequirements,
  profile: LanguageProfile,
  interpretedResult: "MET" | "UNMET" | "UNCERTAIN" | "NA",
): CounterpartFinding {
  const paths = requirements.expression ? leafPaths(requirements.expression) : [];
  const finding: CounterpartFinding = { language: entry.language, differs: [], differingLanguages: [], unresolved: [], immaterial: [] };
  // Facts written before the statements existed (reader /2): one statement
  // without cues holding every mention.
  const statements: CounterpartStatement[] =
    entry.statements ??
    (entry.mentions.languages.length + entry.mentions.cefrLevels.length > 0
      ? [{ languages: entry.mentions.languages, cefrLevels: entry.mentions.cefrLevels, strength: null, operator: entry.mentions.languages.length > 1 ? "UNKNOWN" : null, modality: null, conditional: false }]
      : []);
  const notedOnly = (code: string) => requirements.notes.some((note) => note.language === code) && !paths.some((path) => path.leaf.language === code);
  const differ = (what: string, codes: string[]) => {
    finding.differs.push(what);
    finding.differingLanguages.push(...codes);
  };
  const pending: Association[] = [];
  const mentioned = new Set<string>(entry.mentions.languages);
  for (const statement of statements) {
    const bound = statement.associations
      ? { associations: statement.associations.map((association) => ({ ...association, modalityKnown: true, conditionalKnown: true })), groups: statement.groups ?? [] }
      : legacyAssociations(statement);
    for (const association of bound.associations) mentioned.add(association.language);
    const bothMandatory = new Set<Association>();
    for (const association of bound.associations) {
      const name = languageName(association.language);
      const own = paths.filter((path) => path.leaf.language === association.language);
      const mandatory = own.filter((path) => mandatoryLeaf(path.leaf));
      const interpreted: RequirementLeaf["strength"] | "NOT_STATED" = mandatory.length ? "REQUIRED" : (own[0]?.leaf.strength ?? "NOT_STATED");
      if (association.strength === null) {
        pending.push(association);
        continue;
      }
      const foreignMandatory = association.strength === "REQUIRED";
      if (foreignMandatory !== (interpreted === "REQUIRED")) {
        // A section default alone never disputes a language the English
        // version does not require or only notes (a market or company).
        if (foreignMandatory && association.strengthBasis === "SECTION" && (String(interpreted) === "NOT_STATED" || notedOnly(association.language))) pending.push(association);
        else differ(`${name} ${association.strength.toLowerCase().replace("_", " ")} vs ${interpreted.toLowerCase().replace("_", " ")}`, [association.language]);
        continue;
      }
      if (!foreignMandatory) {
        if (association.strength !== interpreted) finding.immaterial.push(`${name} ${association.strength.toLowerCase().replace("_", " ")} vs ${interpreted.toLowerCase().replace("_", " ")}`);
        continue;
      }
      bothMandatory.add(association);
      // Level.
      const interpretedLevels = new Set(mandatory.map((path) => leafLevel(path.leaf.proficiency)));
      const foreignLevel = counterpartLevel(association.level);
      if (foreignLevel === "UNRECOGNIZED") pending.push(association);
      else if (foreignLevel === "NONE" || interpretedLevels.has("NONE")) {
        if (!(foreignLevel === "NONE" && interpretedLevels.size === 1 && interpretedLevels.has("NONE"))) pending.push(association);
      } else if (!interpretedLevels.has(foreignLevel)) {
        differ(`${name} level ${foreignLevel.replace(/^(CEFR|TERM):/, "").toLowerCase()} vs ${[...interpretedLevels].map((level) => level.replace(/^[A-Z_]+:/, "").toLowerCase()).join("/")}`, [association.language]);
      }
      // Modality (a version silent on modality leaves it unresolved).
      const interpretedModalities = new Set(mandatory.map((path) => path.leaf.modality));
      if (!association.modalityKnown) pending.push(association);
      else if (association.modality && !interpretedModalities.has(association.modality)) {
        if (interpretedModalities.size === 1 && interpretedModalities.has("ANY")) pending.push(association);
        else differ(`${name} ${association.modality.toLowerCase()} vs ${[...interpretedModalities].map((value) => value.toLowerCase()).join("/")}`, [association.language]);
      } else if (!association.modality && !interpretedModalities.has("ANY")) pending.push(association);
      // Condition.
      const interpretedConditional = mandatory.some((path) => path.leaf.condition !== null);
      if (!association.conditionalKnown) pending.push(association);
      else if (association.conditional !== interpretedConditional) differ(`${name} ${association.conditional ? "conditional vs unconditional" : "unconditional vs conditional"}`, [association.language]);
    }
    // Alternatives versus simultaneous, per list group.
    bound.groups.forEach((group, index) => {
      const members = bound.associations.filter((association) => association.group === index && bothMandatory.has(association));
      const codes = [...new Set(members.map((association) => association.language))];
      if (codes.length < 2) return;
      if (group.operator === "UNKNOWN" || statement.between === "UNKNOWN") {
        pending.push(...members);
        return;
      }
      const interpreted = interpretedOperator(paths.filter((path) => codes.includes(path.leaf.language) && mandatoryLeaf(path.leaf)));
      if (interpreted === "UNKNOWN") pending.push(...members);
      else if (interpreted !== group.operator) differ(`${group.operator === "ALL_OF" ? "all of" : "one of"} vs ${interpreted === "ALL_OF" ? "all of" : "one of"} ${names(codes)}`, codes);
    });
  }
  // A language the English version requires that the complete counterpart
  // never names.
  for (const path of paths.filter((item) => mandatoryLeaf(item.leaf) && !item.leaf.condition)) {
    if (!mentioned.has(path.leaf.language)) differ(`${languageName(path.leaf.language)} required vs not stated`, [path.leaf.language]);
  }
  // Unresolved associations: their strictest reading against the profile.
  const seen = new Set<string>();
  for (const association of pending) {
    if (seen.has(association.language) || finding.differingLanguages.includes(association.language)) continue;
    seen.add(association.language);
    const name = languageName(association.language);
    if (notedOnly(association.language) && association.level.kind === "NONE") {
      finding.immaterial.push(`${name}: mentioned as a market or company language`);
      continue;
    }
    if (interpretedResult !== "MET" && interpretedResult !== "NA") {
      finding.immaterial.push(`${name}: equivalence not established`);
      continue;
    }
    const strictest: LanguageRequirementNode = {
      type: "LANGUAGE",
      language: association.language,
      strength: "REQUIRED",
      basis: "EXPLICIT",
      proficiency: counterpartProficiency(association.level),
      modality: association.modality ?? "ANY",
      condition: null,
      evidenceIds: [],
    };
    const combined: LanguageRequirementNode = { type: "ALL_OF", evidenceIds: [], children: [...(requirements.expression ? [requirements.expression] : []), strictest] };
    const result = evaluateRequirementExpression(combined, profile).result;
    if (result === "UNMET" || result === "UNCERTAIN") finding.unresolved.push(association.language);
    else finding.immaterial.push(`${name}: equivalence not established, no effect on the outcome`);
  }
  return finding;
}

function comparisonOf(finding: CounterpartFinding): CounterpartComparison {
  return {
    language: finding.language,
    state: finding.differs.length ? "DIFFERS" : finding.unresolved.length ? "UNRESOLVED" : finding.immaterial.length ? "IMMATERIAL" : "EQUIVALENT",
    differences: [...new Set(finding.differs)],
    unresolved: [...new Set(finding.unresolved)],
    immaterial: [...new Set(finding.immaterial)],
  };
}

// §6.2 requirements (and the uninterpreted-content safeguards, as amended by
// LE-01).
function requirementEligibility(
  requirements: AssessedLanguageRequirements,
  profile: LanguageProfile,
  jdCompatible: boolean,
  acceptedNonEnglishOnly: boolean,
): Pick<LanguageEligibilityResult, "requirements" | "reasons" | "counterparts"> {
  const reasons: LanguageEligibilityReason[] = [];
  let outcome: LanguageEligibilityResult["requirements"] = "COMPATIBLE";
  const evaluation = requirements.expression ? evaluateRequirementExpression(requirements.expression, profile) : null;
  // Complete counterparts of the interpreted version (LE-01).
  const findings =
    jdCompatible && !acceptedNonEnglishOnly
      ? requirements.uninterpreted
          .filter((entry) => entry.counterpartOf)
          .map((entry) => compareCounterpart(entry, requirements, profile, evaluation?.result ?? "NA"))
      : [];
  const differing = findings.filter((finding) => finding.differs.length);
  if (evaluation?.result === "UNMET") {
    const details = leaves(requirements.expression)
      .filter((leaf) => evaluation.unmetLanguages.includes(leaf.language))
      .map((leaf) => `${languageName(leaf.language)} (${levelText(leaf.proficiency)})`);
    // A requirement the versions state differently is not established: it
    // never rejects on its own (LE-01).
    const disputed = differing.length > 0 && evaluation.unmetLanguages.every((code) => differing.some((finding) => finding.differingLanguages.includes(code)));
    reasons.push({
      code: "language-requirement-unmet",
      fields: ["languageRequirements"],
      disposition: profile.rejectUnmetMandatory && !disputed ? "REJECT" : "NEEDS_REVIEW",
      message: `The job requires ${[...new Set(details)].join(", ") || names(evaluation.unmetLanguages)}, which your language profile does not meet.`,
    });
    outcome = disputed ? "REVIEW" : "UNMET";
  } else if (evaluation?.result === "UNCERTAIN") {
    reasons.push(
      evaluation.conditionOnly
        ? {
            code: "language-requirement-condition-unresolved",
            fields: ["languageRequirements"],
            disposition: "NEEDS_REVIEW",
            message: `A language requirement (${names(evaluation.uncertainLanguages)}) applies only under a condition that could not be resolved.`,
          }
        : {
            code: "language-requirement-ambiguous",
            fields: ["languageRequirements"],
            disposition: "NEEDS_REVIEW",
            message: `A language requirement${evaluation.uncertainLanguages.length ? ` (${names(evaluation.uncertainLanguages)})` : ""} could not be compared reliably with your profile.`,
          },
    );
    outcome = "REVIEW";
  }
  for (const finding of differing) {
    reasons.push({
      code: "language-requirement-versions-differ",
      fields: ["languageRequirements"],
      disposition: "NEEDS_REVIEW",
      message: `The ${languageName(finding.language)} version states the language requirements differently from the English version (${[...new Set(finding.differs)].join("; ")}).`,
    });
    if (outcome === "COMPATIBLE") outcome = "REVIEW";
  }
  if (jdCompatible) {
    // (a) content that is not a counterpart, or every portion when the only
    // accepted complete version is non-English: any mention needs review
    // (unchanged); counterparts: statements without cues whose strictest
    // reading would change the outcome (LE-01).
    const material = requirements.uninterpreted.filter((entry) => {
      const mentions = entry.mentions.languages.length + entry.mentions.cefrLevels.length > 0;
      if (acceptedNonEnglishOnly || !entry.counterpartOf) return mentions;
      return findings.some((finding) => finding.language === entry.language && finding.unresolved.length > 0 && finding.differs.length === 0);
    });
    if (material.length) {
      const named = material.flatMap((entry) => {
        const finding = findings.find((item) => item.language === entry.language);
        return finding?.unresolved.length ? finding.unresolved : entry.mentions.languages;
      });
      reasons.push({
        code: "language-requirements-not-interpreted",
        fields: ["languageRequirements"],
        disposition: "NEEDS_REVIEW",
        message: `Text in ${names(material.map((entry) => entry.language))} mentions ${names([...new Set(named)]) || "language levels"} and could not be interpreted.`,
      });
      if (outcome === "COMPATIBLE") outcome = "REVIEW";
    }
  }
  return { requirements: outcome, reasons, ...(findings.length ? { counterparts: findings.map(comparisonOf) } : {}) };
}

export function frozenLanguageEligibility(input: {
  jdLanguage: unknown;
  languageRequirements: unknown;
  profile: LanguageProfile | null;
}): LanguageEligibilityResult {
  if (!input.profile) return { status: "NOT_CONFIGURED", jd: "NOT_ASSESSED", requirements: "NOT_ASSESSED", reasons: [] };
  const jdParsed = assessedJdLanguageSchema.safeParse(input.jdLanguage);
  const requirementsParsed = assessedLanguageRequirementsSchema.safeParse(input.languageRequirements);
  if (!jdParsed.success && !requirementsParsed.success) return { status: "NOT_ASSESSED", jd: "NOT_ASSESSED", requirements: "NOT_ASSESSED", reasons: [] };
  const jd = jdParsed.success ? jdLanguageEligibility(jdParsed.data, input.profile) : { jd: "NOT_ASSESSED" as const, reasons: [] };
  const acceptedNonEnglishOnly =
    jdParsed.success &&
    !jdParsed.data.languages.some((language) => language.coverage === "COMPLETE" && language.code === "en" && input.profile!.acceptedJdLanguages.includes("en"));
  const requirements = requirementsParsed.success
    ? requirementEligibility(requirementsParsed.data, input.profile, jd.jd === "COMPATIBLE", acceptedNonEnglishOnly)
    : { requirements: "NOT_ASSESSED" as const, reasons: [] };
  const reasons = [...jd.reasons, ...requirements.reasons];
  const status: LanguageEligibilityStatus = reasons.some((reason) => reason.disposition === "REJECT")
    ? "REJECT"
    : reasons.length
      ? "REVIEW"
      : "COMPATIBLE";
  return { status, jd: jd.jd, requirements: requirements.requirements, reasons, ...("counterparts" in requirements && requirements.counterparts ? { counterparts: requirements.counterparts } : {}) };
}

// The e21a711 language fingerprint component of a stored fact set
// (byte-identical to what that runtime hashed).
export function frozenLanguageFingerprintFacts(input: { jdLanguage: unknown; languageRequirements: unknown }) {
  return { jdLanguage: canonicalJdLanguageFacts(input.jdLanguage), languageRequirements: canonicalLanguageRequirementFacts(input.languageRequirements) };
}
export function frozenCanonicalConfirmedValue(value: unknown) {
  return canonicalRequirementValue(value);
}
