// Language requirement verification oracle (P1, December 15, 2026): the
// semantic specification model.
//
// INDEPENDENCE RULE. Nothing under tests/support/language-oracle/ may import
// production interpretation, comparison, eligibility or fingerprint code
// (packages/core/src/language.ts, packages/normalization/src/language-*.ts).
// The only production touch point is sut.ts, which drives the production
// pipeline and projects its output into this model. The oracle is derived
// from the approved specification:
//   - Language Eligibility Implementation Plan rev 2.1 §3.3, §5.1–§5.4,
//     §6.2, §6.4;
//   - the LE-01 amendment (PENDING_SPEC_AMENDMENTS.md, December 9, 2026,
//     including the generalized counterpart comparison);
//   - Alex's K1–K8 decisions of December 15, 2026 (K3 fail-closed and
//     contextual recognition; K4 proficiency alternatives; K6 safeguards).
// oracle-independence.test.ts enforces the import rule.

export type Strength = "REQUIRED" | "PREFERRED" | "OPTIONAL" | "NOT_REQUIRED";
export type Modality = "ANY" | "WRITTEN" | "SPOKEN" | "BOTH";

// The requirement-side levels the oracle covers. Each has an independently
// derived comparison row in evaluate.ts (plan §5.2–§5.3). TERM levels are
// employer wording in a professional (job requirement) context.
export type Level =
  | { kind: "NONE" }
  | { kind: "NATIVE" }
  | { kind: "CEFR"; level: "B1" | "B2" | "B2+" | "C1" | "C2" }
  | { kind: "TERM"; term: "fluent" | "conversational" | "business" | "excellent" | "near-native" | "basic" };

// The semantic identity of a condition (K2; C3 correction, December 15):
// kind, negation, whether its scope is established, and the scope itself.
// An established scope is a canonical target ("region:dach"); an
// unestablished one keeps the condition's own clause, normalized but in its
// original word order, so a reversed relationship ("A follows B" vs "B
// follows A") is a different condition and nothing is invented. The oracle
// states meaning; it never derives identity from sorted words.
export interface Condition {
  target: string;
  kind?: "ASSIGNMENT" | "DUTY_SCOPE" | "OTHER";
  negated?: boolean;
  established?: boolean;
}
export const condition = (target: string, options: { kind?: Condition["kind"]; negated?: boolean } = {}): Condition => ({ target, kind: options.kind ?? "ASSIGNMENT", negated: options.negated ?? false, established: true });
export function unestablishedCondition(clause: string, options: { kind?: Condition["kind"]; negated?: boolean } = {}): Condition {
  const normalized = clause
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^(if|when|should|whenever)\s+/, "");
  return { target: normalized, kind: options.kind ?? "OTHER", negated: options.negated ?? false, established: false };
}
export const conditionKey = (value: Condition) => `${value.kind ?? "ASSIGNMENT"}:${value.negated ? "not:" : ""}${value.established === false ? "unestablished:" : ""}${value.target}`;

export type SpecNode =
  | { t: "lang"; lang: string; strength: Strength; levels: Level[]; modality: Modality; condition: Condition | null }
  | { t: "all" | "any"; children: SpecNode[] }
  // A requirement whose meaning the posting does not establish (K3): the
  // materially plausible readings, or none when the requirement names no
  // recognizable language ("the local language"). Evaluated by §5.4: all
  // readings agree → that result; otherwise UNCERTAIN.
  | { t: "unresolved"; readings: SpecNode[] | null; why: string };

// A posting's language requirements: the root is ALL_OF of its statements.
export interface PostingSpec {
  root: SpecNode | null;
}

export const NONE: Level = { kind: "NONE" };
export const NATIVE: Level = { kind: "NATIVE" };
export const cefr = (level: "B1" | "B2" | "B2+" | "C1" | "C2"): Level => ({ kind: "CEFR", level });
export const term = (value: "fluent" | "conversational" | "business" | "excellent" | "near-native" | "basic"): Level => ({ kind: "TERM", term: value });

export function lang(
  code: string,
  strength: Strength = "REQUIRED",
  options: { levels?: Level[]; modality?: Modality; condition?: Condition | null } = {},
): SpecNode {
  return { t: "lang", lang: code, strength, levels: options.levels ?? [NONE], modality: options.modality ?? "ANY", condition: options.condition ?? null };
}
export const all = (...children: SpecNode[]): SpecNode => ({ t: "all", children });
export const any = (...children: SpecNode[]): SpecNode => ({ t: "any", children });
export const unresolved = (why: string, readings: SpecNode[] | null = null): SpecNode => ({ t: "unresolved", readings, why });
export const posting = (...statements: SpecNode[]): PostingSpec => ({ root: statements.length ? all(...statements) : null });

// ---------------------------------------------------------------------------
// Canonical semantic identity (K2, K6). Two specs with the same identity
// carry the same material meaning; any material difference (strength,
// language, level set, modality, condition scope, logical structure,
// unresolved content) changes it. Wording, order of unordered members and
// single-member groups do not.
// ---------------------------------------------------------------------------

const levelKey = (level: Level): string =>
  level.kind === "CEFR" ? `CEFR:${level.level}` : level.kind === "TERM" ? `TERM:${level.term}` : level.kind;

export function normalizeSpec(node: SpecNode): SpecNode {
  if (node.t === "lang") {
    const keys = [...new Set(node.levels.map(levelKey))].sort();
    const levels = keys.map((key) => node.levels.find((level) => levelKey(level) === key)!);
    return { ...node, levels: levels.length ? levels : [NONE] };
  }
  if (node.t === "unresolved") {
    return { ...node, readings: node.readings ? node.readings.map(normalizeSpec).sort((a, b) => identityOf(a).localeCompare(identityOf(b))) : null };
  }
  const flattened: SpecNode[] = [];
  for (const child of node.children.map(normalizeSpec)) {
    if (child.t === node.t) flattened.push(...child.children);
    else flattened.push(child);
  }
  const unique = [...new Map(flattened.map((child) => [identityOf(child), child])).values()].sort((a, b) => identityOf(a).localeCompare(identityOf(b)));
  if (unique.length === 1) return unique[0]!;
  return { t: node.t, children: unique };
}

// `abstractConditions` renders a condition by its kind, negation and whether
// its scope is established, without the scope itself: representation checks
// use it so no key format is imposed on the implementation; scope identity is
// checked separately as a one-to-one correspondence (harness.ts).
export function identityOf(node: SpecNode | null, options: { abstractConditions?: boolean } = {}): string {
  if (!node) return "NONE_STATED";
  if (node.t === "lang") {
    const levels = [...new Set(node.levels.map(levelKey))].sort().join("|");
    const scope = !node.condition ? "-" : options.abstractConditions ? `C(${node.condition.kind ?? "ASSIGNMENT"},${node.condition.negated ? "not" : "pos"},${node.condition.established === false ? "unestablished" : "established"})` : conditionKey(node.condition);
    return `L(${node.lang},${node.strength},${levels},${node.modality},${scope})`;
  }
  if (node.t === "unresolved") {
    return `U(${node.readings ? node.readings.map((reading) => identityOf(reading, options)).sort().join(";") : "?"})`;
  }
  const children = node.children.map((child) => identityOf(child, options));
  // Identity is only meaningful on normalized specs; sort here so callers
  // that forget to normalize still compare unordered members correctly.
  return `${node.t.toUpperCase()}[${children.sort().join(",")}]`;
}

export const postingIdentity = (spec: PostingSpec) => identityOf(spec.root ? normalizeSpec(spec.root) : null);

export function languagesOf(node: SpecNode | null): string[] {
  if (!node) return [];
  if (node.t === "lang") return [node.lang];
  if (node.t === "unresolved") return [...new Set((node.readings ?? []).flatMap(languagesOf))];
  return [...new Set(node.children.flatMap(languagesOf))];
}

export function hasUnresolved(node: SpecNode | null): boolean {
  if (!node) return false;
  if (node.t === "unresolved") return true;
  if (node.t === "lang") return false;
  return node.children.some(hasUnresolved);
}

// ---------------------------------------------------------------------------
// Profiles (the oracle's own model; sut.ts converts it to the production
// LanguageProfile). Accepted posting languages default to ["en"]; the
// accepted posting language and professional proficiency are separate
// (approved; the Qevlar case keeps them apart). The accepted-non-English
// pathway sets them explicitly (`accepting`).
// ---------------------------------------------------------------------------

export type UserLevel = "NATIVE" | "C2" | "C1" | "B2" | "B1";
export interface ProfileLanguage {
  code: string;
  level: UserLevel;
  written?: Exclude<UserLevel, "NATIVE">;
  spoken?: Exclude<UserLevel, "NATIVE">;
}
export interface OracleProfile {
  name: string;
  languages: ProfileLanguage[];
  // Accepted posting languages; English when absent.
  accepted?: string[];
}

export const profile = (name: string, ...languages: ProfileLanguage[]): OracleProfile => ({ name, languages });
export const accepting = (accepted: string[], base: OracleProfile): OracleProfile => ({ ...base, name: `${base.name}@${accepted.join("+")}`, accepted });
export const has = (code: string, level: UserLevel = "NATIVE", extra: { written?: Exclude<UserLevel, "NATIVE">; spoken?: Exclude<UserLevel, "NATIVE"> } = {}): ProfileLanguage => ({ code, level, ...extra });

// The discriminating profile matrix for a set of languages (P1.2): users who
// satisfy all, some or none of the requirements, users with uncertain
// proficiency, and modality-specific users. English is native unless the
// spec concerns English, in which case English-less and non-native English
// variants are added.
export function profileMatrix(codes: string[]): OracleProfile[] {
  const targets = [...new Set(codes)].sort();
  const others = targets.filter((code) => code !== "en");
  const englishBase = [has("en")];
  const profiles: OracleProfile[] = [profile("english-only", ...englishBase)];
  profiles.push(profile("all-native", ...[...new Set(["en", ...targets])].map((code) => has(code))));
  for (const code of others) {
    profiles.push(profile(`${code}-native`, ...englishBase, has(code)));
    for (const level of ["C2", "C1", "B2", "B1"] as const) profiles.push(profile(`${code}-${level}`, ...englishBase, has(code, level)));
    profiles.push(profile(`${code}-written-C1-spoken-B1`, ...englishBase, has(code, "B2", { written: "C1", spoken: "B1" })));
    profiles.push(profile(`${code}-spoken-C1-written-B1`, ...englishBase, has(code, "B2", { written: "B1", spoken: "C1" })));
  }
  if (others.length > 1) profiles.push(profile(`all-${others.join("-")}-C1`, ...englishBase, ...others.map((code) => has(code, "C1"))));
  if (targets.includes("en")) {
    const rest = others.map((code) => has(code));
    profiles.push(profile("no-english", ...rest.length ? rest : [has("fr")]));
    profiles.push(profile("english-C1", has("en", "C1"), ...rest));
    profiles.push(profile("english-B2", has("en", "B2"), ...rest));
    profiles.push(profile("no-english-no-others", has("ja")));
  }
  return profiles;
}
