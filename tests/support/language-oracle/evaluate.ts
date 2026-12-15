// Language requirement verification oracle (P1): the reference evaluator.
// Written from the approved policy, independently of the production code
// (see spec.ts for the independence rule and sources).
import { identityOf, normalizeSpec, type Level, type Modality, type OracleProfile, type PostingSpec, type ProfileLanguage, type SpecNode, type UserLevel } from "./spec";

export type Comparison = "MET" | "UNMET" | "UNCERTAIN";
export type Result = Comparison | "NA";
export type Status = "COMPATIBLE" | "REVIEW" | "REJECT";
export type ReasonClass = "unmet" | "ambiguous" | "condition-unresolved" | "versions-differ" | "counterpart-unresolved" | null;

// ---------------------------------------------------------------------------
// §5.3 comparison, as an explicit table derived by hand from the approved
// rules and the §5.2 intervals (not computed with them):
// - the user is native → MET;
// - requirement NATIVE, user not native → UNMET if the user's interval high
//   < 4, otherwise UNCERTAIN (C2 high 4.5 → UNCERTAIN; C1 high 3.5 → UNMET);
// - requirement unspecified → UNCERTAIN unless native;
// - same scale (CEFR) → ordered comparison, exact;
// - employer term (cross-scale) → MET if user low ≥ requirement high; UNMET
//   if requirement low − user high ≥ 1.0; otherwise UNCERTAIN.
//   CEFR intervals: C2 [3.5,4.5], C1 [3,3.5], B2 [2,3], B1 [1.5,2].
//   Terms: fluent (professional) [4,4], conversational [1,2], business
//   level [2.5,3.5], excellent [3,4.5], near-native [4.5,5], basic [0.5,1].
// The rows reproduce the plan's validated examples (C1 vs fluent →
// UNCERTAIN; B2 vs fluent → UNMET; C2 vs native → UNCERTAIN; B2 vs native
// → UNMET; C1 vs excellent → UNCERTAIN).
// ---------------------------------------------------------------------------
type NonNative = Exclude<UserLevel, "NATIVE">;
const table: Record<string, Record<NonNative, Comparison>> = {
  NONE: { C2: "UNCERTAIN", C1: "UNCERTAIN", B2: "UNCERTAIN", B1: "UNCERTAIN" },
  NATIVE: { C2: "UNCERTAIN", C1: "UNMET", B2: "UNMET", B1: "UNMET" },
  "CEFR:B1": { C2: "MET", C1: "MET", B2: "MET", B1: "MET" },
  "CEFR:B2": { C2: "MET", C1: "MET", B2: "MET", B1: "UNMET" },
  "CEFR:B2+": { C2: "MET", C1: "MET", B2: "UNMET", B1: "UNMET" },
  "CEFR:C1": { C2: "MET", C1: "MET", B2: "UNMET", B1: "UNMET" },
  "CEFR:C2": { C2: "MET", C1: "UNMET", B2: "UNMET", B1: "UNMET" },
  "TERM:fluent": { C2: "UNCERTAIN", C1: "UNCERTAIN", B2: "UNMET", B1: "UNMET" },
  "TERM:conversational": { C2: "MET", C1: "MET", B2: "MET", B1: "UNCERTAIN" },
  "TERM:business": { C2: "MET", C1: "UNCERTAIN", B2: "UNCERTAIN", B1: "UNCERTAIN" },
  "TERM:excellent": { C2: "UNCERTAIN", C1: "UNCERTAIN", B2: "UNCERTAIN", B1: "UNMET" },
  "TERM:near-native": { C2: "UNCERTAIN", C1: "UNMET", B2: "UNMET", B1: "UNMET" },
  "TERM:basic": { C2: "MET", C1: "MET", B2: "MET", B1: "MET" },
};
const key = (level: Level) => (level.kind === "CEFR" ? `CEFR:${level.level}` : level.kind === "TERM" ? `TERM:${level.term}` : level.kind);

export function compareLevel(level: Level, user: { native: boolean; level: NonNative | null } | null): Comparison {
  if (!user) return "UNMET";
  if (user.native) return "MET";
  if (!user.level) return "UNCERTAIN";
  const row = table[key(level)];
  if (!row) throw new Error(`oracle: no comparison row for ${key(level)}`);
  return row[user.level];
}

// §5.3 modality: WRITTEN or SPOKEN uses that override if given, else the
// general level; BOTH evaluates both and combines with ALL_OF.
function userFor(entry: ProfileLanguage, modality: "WRITTEN" | "SPOKEN" | "GENERAL") {
  if (entry.level === "NATIVE") return { native: true, level: null };
  const specific = modality === "WRITTEN" ? entry.written : modality === "SPOKEN" ? entry.spoken : undefined;
  return { native: false, level: specific ?? (entry.level as NonNative) };
}
function compareModality(level: Level, modality: Modality, entry: ProfileLanguage | null): Comparison {
  if (!entry) return "UNMET";
  if (modality === "BOTH") return allOf([compareLevel(level, userFor(entry, "WRITTEN")), compareLevel(level, userFor(entry, "SPOKEN"))]);
  if (modality === "WRITTEN" || modality === "SPOKEN") return compareLevel(level, userFor(entry, modality));
  return compareLevel(level, userFor(entry, "GENERAL"));
}

// K4: each alternative is compared independently; MET when any is met,
// UNMET only when all are clearly unmet, otherwise UNCERTAIN.
function anyOf(results: Comparison[]): Comparison {
  if (results.includes("MET")) return "MET";
  if (results.every((result) => result === "UNMET")) return "UNMET";
  return "UNCERTAIN";
}
function allOf(results: Comparison[]): Comparison {
  if (results.includes("UNMET")) return "UNMET";
  if (results.includes("UNCERTAIN")) return "UNCERTAIN";
  return "MET";
}

export interface Evaluation {
  result: Result;
  conditionOnly: boolean;
}

// §5.4 recursive evaluation.
export function evaluate(node: SpecNode | null, profile: OracleProfile): Evaluation {
  if (!node) return { result: "NA", conditionOnly: false };
  const entry = (code: string) => profile.languages.find((item) => item.code === code) ?? null;
  if (node.t === "lang") {
    if (node.strength !== "REQUIRED") return { result: "NA", conditionOnly: false };
    const compared = anyOf(node.levels.map((level) => compareModality(level, node.modality, entry(node.lang))));
    if (node.condition) {
      // Every condition in this suite has UNDETERMINED applicability (no user
      // circumstance is modelled): MET stays MET, otherwise UNCERTAIN.
      return compared === "MET" ? { result: "MET", conditionOnly: false } : { result: "UNCERTAIN", conditionOnly: true };
    }
    return { result: compared, conditionOnly: false };
  }
  if (node.t === "unresolved") {
    if (!node.readings || !node.readings.length) return { result: "UNCERTAIN", conditionOnly: false };
    const readings = node.readings.map((reading) => evaluate(reading, profile));
    const folded = new Set(readings.map((reading) => (reading.result === "NA" ? "MET" : reading.result)));
    if (folded.size === 1) {
      const only = [...folded][0]!;
      if (only !== "UNCERTAIN") return { result: readings.every((reading) => reading.result === "NA") ? "NA" : only, conditionOnly: false };
    }
    return { result: "UNCERTAIN", conditionOnly: false };
  }
  const children = node.children.map((child) => evaluate(child, profile)).filter((child) => child.result !== "NA");
  if (!children.length) return { result: "NA", conditionOnly: false };
  const uncertain = children.filter((child) => child.result === "UNCERTAIN");
  const conditionOnly = uncertain.length > 0 && uncertain.every((child) => child.conditionOnly);
  if (node.t === "any") {
    if (children.some((child) => child.result === "MET")) return { result: "MET", conditionOnly: false };
    if (children.every((child) => child.result === "UNMET")) return { result: "UNMET", conditionOnly: false };
    return { result: "UNCERTAIN", conditionOnly };
  }
  if (children.some((child) => child.result === "UNMET")) return { result: "UNMET", conditionOnly: false };
  if (uncertain.length) return { result: "UNCERTAIN", conditionOnly };
  return { result: "MET", conditionOnly: false };
}

export interface Expected {
  status: Status;
  reason: ReasonClass;
}

// §6.2 with both profile switches on (the suite's profiles always have
// rejectUnmetMandatory and rejectUnsupportedJdLanguage on).
export function expectedOutcome(spec: PostingSpec, profile: OracleProfile): Expected {
  const evaluation = evaluate(spec.root, profile);
  if (evaluation.result === "UNMET") return { status: "REJECT", reason: "unmet" };
  if (evaluation.result === "UNCERTAIN") return { status: "REVIEW", reason: evaluation.conditionOnly ? "condition-unresolved" : "ambiguous" };
  return { status: "COMPATIBLE", reason: null };
}

// ---------------------------------------------------------------------------
// Complete parallel versions (LE-01 amendment, generalized; K3). The English
// version is interpreted; the counterpart is the bounded reading of the
// complete non-English version, in which anything the bounded lexicons
// cannot establish is an `unresolved` node.
//   - Material difference (DIFFERS): mandatory versus not; on a requirement
//     both versions make mandatory, a different level set, modality,
//     condition scope or one-of versus all-of relationship; a required
//     language the other version never states. Needs Review whatever the
//     profile; a disputed requirement never rejects on its own.
//   - Unresolved: Review only when a plausible reading would change the
//     outcome.
//   - Immaterial: differences only between preferred, optional, not required
//     and not stated. Outcome as the English version.
// ---------------------------------------------------------------------------

export type CounterpartState = "EQUIVALENT" | "DIFFERS" | "UNRESOLVED" | "IMMATERIAL";
export interface ExpectedBilingual extends Expected {
  state: CounterpartState;
  // When the state is UNRESOLVED but no plausible reading changes the
  // outcome, production may report IMMATERIAL ("no effect on the outcome").
  acceptableStates: CounterpartState[];
  disputed: string[];
}

interface LeafFacts {
  mandatory: boolean;
  strength: string;
  identity: string;
}
type Op = "all" | "any";

function establishedLeaves(node: SpecNode | null): Array<Extract<SpecNode, { t: "lang" }>> {
  if (!node || node.t === "unresolved") return [];
  if (node.t === "lang") return [node];
  return node.children.flatMap(establishedLeaves);
}
function unresolvedNodes(node: SpecNode | null): Array<Extract<SpecNode, { t: "unresolved" }>> {
  if (!node) return [];
  if (node.t === "unresolved") return [node];
  if (node.t === "lang") return [];
  return node.children.flatMap(unresolvedNodes);
}
function perLanguage(node: SpecNode | null): Map<string, LeafFacts> {
  const map = new Map<string, LeafFacts>();
  for (const leaf of establishedLeaves(node)) {
    const mandatory = leaf.strength === "REQUIRED";
    const identity = identityOf(normalizeSpec({ ...leaf, strength: "REQUIRED" }));
    const previous = map.get(leaf.lang);
    if (!previous || (mandatory && !previous.mandatory)) map.set(leaf.lang, { mandatory, strength: leaf.strength, identity });
  }
  return map;
}
// The nearest common group operator between every pair of mandatory leaves.
function relations(node: SpecNode | null): Map<string, Op> {
  const result = new Map<string, Op>();
  const walk = (current: SpecNode, path: Array<{ op: Op; id: number }>, counter: { n: number }, leaves: Array<{ lang: string; path: Array<{ op: Op; id: number }> }>) => {
    if (current.t === "lang") {
      if (current.strength === "REQUIRED") leaves.push({ lang: current.lang, path });
      return;
    }
    if (current.t === "unresolved") return;
    const id = counter.n++;
    for (const child of current.children) walk(child, [...path, { op: current.t, id }], counter, leaves);
  };
  if (!node) return result;
  const leaves: Array<{ lang: string; path: Array<{ op: Op; id: number }> }> = [];
  walk(normalizeSpec(node), [], { n: 0 }, leaves);
  for (let i = 0; i < leaves.length; i += 1) {
    for (let j = i + 1; j < leaves.length; j += 1) {
      const a = leaves[i]!;
      const b = leaves[j]!;
      let k = 0;
      while (k < a.path.length && k < b.path.length && a.path[k]!.id === b.path[k]!.id) k += 1;
      const common = a.path[k - 1];
      if (common) result.set([a.lang, b.lang].sort().join("+"), common.op);
    }
  }
  return result;
}
function mask(node: SpecNode | null, disputed: Set<string>): SpecNode | null {
  if (!node) return null;
  if (node.t === "lang") return disputed.has(node.lang) && node.strength === "REQUIRED" ? { t: "unresolved", readings: null, why: "disputed" } : node;
  if (node.t === "unresolved") return node;
  return { t: node.t, children: node.children.map((child) => mask(child, disputed)!).filter(Boolean) };
}

export function expectedBilingual(english: PostingSpec, counterpart: PostingSpec, profile: OracleProfile): ExpectedBilingual {
  const e = perLanguage(english.root);
  const f = perLanguage(counterpart.root);
  const unresolvedInCounterpart = unresolvedNodes(counterpart.root);
  const unresolvedLanguages = new Set(unresolvedInCounterpart.flatMap((node) => (node.readings ?? []).flatMap((reading) => establishedLeaves(reading).map((leaf) => leaf.lang))));
  const disputed = new Set<string>();
  let immaterial = false;
  for (const code of new Set([...e.keys(), ...f.keys()])) {
    const ours = e.get(code);
    const theirs = f.get(code);
    if (!theirs && unresolvedLanguages.has(code)) continue;
    const oursMandatory = ours?.mandatory ?? false;
    const theirsMandatory = theirs?.mandatory ?? false;
    if (oursMandatory !== theirsMandatory) disputed.add(code);
    else if (oursMandatory && ours!.identity !== theirs!.identity) disputed.add(code);
    else if (!oursMandatory && (ours?.strength ?? "NOT_STATED") !== (theirs?.strength ?? "NOT_STATED")) immaterial = true;
  }
  const relE = relations(english.root);
  const relF = relations(counterpart.root);
  for (const [pair, op] of relF) {
    const ours = relE.get(pair);
    if (ours && ours !== op) for (const code of pair.split("+")) disputed.add(code);
  }
  const base = evaluate(english.root, profile);
  if (disputed.size) {
    const masked = evaluate(mask(english.root, disputed), profile);
    return {
      status: masked.result === "UNMET" ? "REJECT" : "REVIEW",
      reason: masked.result === "UNMET" ? "unmet" : "versions-differ",
      state: "DIFFERS",
      acceptableStates: ["DIFFERS"],
      disputed: [...disputed].sort(),
    };
  }
  const own = expectedOutcome(english, profile);
  if (unresolvedInCounterpart.length) {
    const material =
      (base.result === "MET" || base.result === "NA") &&
      unresolvedInCounterpart.some((node) => {
        const readings = node.readings && node.readings.length ? node.readings : [null];
        return readings.some((reading) => {
          const combined = evaluate({ t: "all", children: [...(english.root ? [english.root] : []), reading ?? { t: "unresolved", readings: null, why: node.why }] }, profile);
          return combined.result === "UNMET" || combined.result === "UNCERTAIN";
        });
      });
    if (material) return { status: "REVIEW", reason: "counterpart-unresolved", state: "UNRESOLVED", acceptableStates: ["UNRESOLVED"], disputed: [] };
    return { ...own, state: "IMMATERIAL", acceptableStates: ["IMMATERIAL", "UNRESOLVED", "EQUIVALENT"], disputed: [] };
  }
  return { ...own, state: immaterial ? "IMMATERIAL" : "EQUIVALENT", acceptableStates: [immaterial ? "IMMATERIAL" : "EQUIVALENT"], disputed: [] };
}
