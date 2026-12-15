// Language requirement verification oracle (P1): the reference evaluator.
// Written from the approved policy, independently of the production code
// (see spec.ts for the independence rule and sources).
import { identityOf, languagesOf, normalizeSpec, type Level, type Modality, type OracleProfile, type PostingSpec, type ProfileLanguage, type SpecNode, type UserLevel } from "./spec";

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

// §6.2(a): non-English content that is not a complete counterpart of the
// interpreted version is never interpreted; when it mentions a language or
// level, the uncertainty is material (Needs Review) unless the posting is
// already rejected.
export function expectedWithUninterpretedMention(spec: PostingSpec, profile: OracleProfile, mentions: boolean): Expected {
  const own = expectedOutcome(spec, profile);
  if (!mentions || own.status === "REJECT") return own;
  return { status: "REVIEW", reason: own.status === "REVIEW" ? own.reason : "counterpart-unresolved" };
}

// §6.2, accepted non-English versions: when the only accepted complete
// version is non-English, its requirements are never interpreted; any
// language or level it (or any other uninterpreted portion) mentions gives
// Needs Review, none gives no reason.
export function expectedAcceptedNonEnglishOnly(mentions: boolean): Expected {
  return mentions ? { status: "REVIEW", reason: "counterpart-unresolved" } : { status: "COMPATIBLE", reason: null };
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
//   - Unresolved: equivalence not established; Review only when a plausible
//     reading would change the outcome (the state stays UNRESOLVED either
//     way).
//   - Immaterial: differences only between preferred, optional, not required
//     and not stated. Outcome as the English version.
// ---------------------------------------------------------------------------

export type CounterpartState = "EQUIVALENT" | "DIFFERS" | "UNRESOLVED" | "IMMATERIAL";
export interface ExpectedBilingual extends Expected {
  state: CounterpartState;
  // Exactly one state under the LE-01 contract (revision 3 removed the
  // allowance that let unresolved content pass as EQUIVALENT or IMMATERIAL
  // when it had no effect on the outcome).
  acceptableStates: CounterpartState[];
  disputed: string[];
}

type Leaf = Extract<SpecNode, { t: "lang" }>;
type Op = "all" | "any";

// Clause identity (C1): every leaf is compared with its own strength, level
// set, modality and condition scope; several clauses for one language stay
// separate (written C1 and spoken B2 are two requirements, not one).
const clauseKey = (leaf: Leaf) => identityOf(normalizeSpec({ ...leaf, strength: "REQUIRED" }));
const clauseKeyWithoutLevel = (leaf: Leaf) => identityOf(normalizeSpec({ ...leaf, strength: "REQUIRED", levels: [{ kind: "NONE" }] }));
const levelUnstated = (leaf: Leaf) => leaf.levels.every((level) => level.kind === "NONE");

function establishedLeaves(node: SpecNode | null): Leaf[] {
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
// The established part of a version: unresolved nodes removed from their
// groups (their effect is judged in place, below), empty groups dropped.
function established(node: SpecNode | null): SpecNode | null {
  if (!node || node.t === "unresolved") return null;
  if (node.t === "lang") return node;
  const children = node.children.map(established).filter((child): child is SpecNode => child !== null);
  return children.length ? { t: node.t, children } : null;
}
function mandatoryOnly(node: SpecNode | null): SpecNode | null {
  if (!node || node.t === "unresolved") return null;
  if (node.t === "lang") return node.strength === "REQUIRED" ? node : null;
  const children = node.children.map(mandatoryOnly).filter((child): child is SpecNode => child !== null);
  return children.length ? { t: node.t, children } : null;
}
// The nearest common group operator between every pair of mandatory clauses,
// keyed by clause identity (not by language).
// P8 extension (identified for Codex's review; independent of production):
// the English version can state the same clause more than once, in different
// groups ("(German B2 or French) and (German B2 or Spanish)"). Each such
// occurrence is identified by its nearest group: the group's operator and its
// other mandatory members. The counterpart restates an occurrence when it
// states the same clause in a group with the same operator and the same
// other members. Clauses that occur once keep the revision 3 rules.
interface ClauseOccurrence {
  leaf: Leaf;
  key: string;
  group: string;
}
function occurrences(node: SpecNode | null): ClauseOccurrence[] {
  const found: ClauseOccurrence[] = [];
  const membersOf = (group: Extract<SpecNode, { t: "all" | "any" }>): SpecNode[] => group.children.flatMap((child) => (child.t === group.t ? membersOf(child) : [child]));
  const visit = (current: SpecNode, group: string) => {
    if (current.t === "lang") {
      if (current.strength === "REQUIRED") found.push({ leaf: current, key: clauseKey(current), group });
      return;
    }
    if (current.t === "unresolved") return;
    const members = membersOf(current);
    members.forEach((member, index) => {
      const others = members
        .filter((_, other) => other !== index)
        .map((other) => mandatoryOnly(other))
        .filter((other): other is SpecNode => other !== null)
        .map((other) => identityOf(normalizeSpec(other)))
        .sort();
      visit(member, `${current.t}[${others.join(",")}]`);
    });
  };
  if (node) visit(node, "root");
  return found;
}
const repeatedKeys = (node: SpecNode | null) => {
  const counts = new Map<string, number>();
  for (const item of occurrences(node)) counts.set(item.key, (counts.get(item.key) ?? 0) + 1);
  return new Set([...counts].filter(([, count]) => count > 1).map(([key]) => key));
};

function relations(node: SpecNode | null): Map<string, Op> {
  const result = new Map<string, Op>();
  const leaves: Array<{ key: string; path: Array<{ op: Op; id: number }> }> = [];
  let counter = 0;
  const walk = (current: SpecNode, path: Array<{ op: Op; id: number }>) => {
    if (current.t === "lang") {
      if (current.strength === "REQUIRED") leaves.push({ key: clauseKey(current), path });
      return;
    }
    if (current.t === "unresolved") return;
    const id = counter++;
    for (const child of current.children) walk(child, [...path, { op: current.t, id }]);
  };
  const root = mandatoryOnly(node);
  if (!root) return result;
  walk(normalizeSpec(root), []);
  for (let i = 0; i < leaves.length; i += 1) {
    for (let j = i + 1; j < leaves.length; j += 1) {
      const a = leaves[i]!;
      const b = leaves[j]!;
      let k = 0;
      while (k < a.path.length && k < b.path.length && a.path[k]!.id === b.path[k]!.id) k += 1;
      const common = a.path[k - 1];
      if (common) result.set([a.key, b.key].sort().join(" & "), common.op);
    }
  }
  return result;
}
// Masking is per clause (revision 3): a disputed clause becomes uncertain
// in its own place in the English expression; every other clause, including
// another clause for the same language, keeps its effect. A disputed
// requirement therefore never rejects on its own, and an undisputed unmet
// requirement still does.
// A repeated clause is masked by occurrence (`key#group`), or every
// occurrence (`key#*`) when which one is disputed is not established (P8
// extension).
function mask(root: SpecNode | null, disputed: Map<string, number>): SpecNode | null {
  // The same leaf object can stand in several places: its groups are taken
  // in visiting order (both walks are depth-first, left to right).
  const groups = new Map<Leaf, string[]>();
  for (const item of occurrences(root)) groups.set(item.leaf, [...(groups.get(item.leaf) ?? []), item.group]);
  const take = (id: string) => {
    const remaining = disputed.get(id) ?? 0;
    if (remaining <= 0) return false;
    disputed.set(id, remaining - 1);
    return true;
  };
  const visit = (node: SpecNode | null): SpecNode | null => {
    if (!node) return null;
    if (node.t === "lang") {
      if (node.strength !== "REQUIRED") return node;
      const key = clauseKey(node);
      const group = groups.get(node)?.shift() ?? "";
      if (disputed.has(`${key}#*`) || take(`${key}#${group}`) || take(key)) return { t: "unresolved", readings: null, why: "disputed" };
      return node;
    }
    if (node.t === "unresolved") return node;
    return { t: node.t, children: node.children.map((child) => visit(child)!).filter(Boolean) };
  };
  return visit(root);
}
const resolved = (result: Result) => result === "MET" || result === "NA";

export interface VersionComparison {
  // Languages with a material difference (for reporting).
  disputed: string[];
  // The English version's disputed clauses (clause identities, one entry per
  // clause); masking uses these, never the language alone.
  disputedClauses: string[];
  unresolved: boolean;
  immaterial: boolean;
}

// Compares the interpreted English version with a complete counterpart.
export function compareVersions(english: PostingSpec, counterpart: PostingSpec): VersionComparison {
  const ours = establishedLeaves(english.root);
  const theirsRoot = established(counterpart.root);
  const theirs = establishedLeaves(theirsRoot);
  const openNodes = unresolvedNodes(counterpart.root);
  const openLanguages = new Set(openNodes.flatMap((node) => (node.readings ?? []).flatMap((reading) => languagesOf(reading))));
  const disputed = new Set<string>();
  const disputedClauses: string[] = [];
  let unresolvedClauses = false;
  let immaterial = false;
  const ourOccurrences = occurrences(english.root);
  const theirOccurrences = occurrences(theirsRoot);
  const repeated = new Set([...repeatedKeys(english.root), ...repeatedKeys(theirsRoot)]);
  for (const code of new Set([...ours, ...theirs].map((leaf) => leaf.lang))) {
    const ourMandatory = ours.filter((leaf) => leaf.lang === code && leaf.strength === "REQUIRED");
    const theirMandatory = theirs.filter((leaf) => leaf.lang === code && leaf.strength === "REQUIRED");
    // A language the counterpart states only in unresolved content is not
    // disputed: its effect is judged by the unresolved rule.
    if (!theirs.some((leaf) => leaf.lang === code) && openLanguages.has(code)) continue;
    // Exactly matching clauses cancel; what remains is compared clause by
    // clause.
    const remainingTheirs = [...theirMandatory];
    const remainingOurs: Leaf[] = [];
    for (const leaf of ourMandatory) {
      const index = remainingTheirs.findIndex((other) => clauseKey(other) === clauseKey(leaf));
      if (index >= 0) {
        remainingTheirs.splice(index, 1);
        // P8 extension: the same words do not establish a condition whose
        // scope neither version establishes; the clauses stay unresolved.
        if (leaf.condition && leaf.condition.established === false) unresolvedClauses = true;
      } else remainingOurs.push(leaf);
    }
    // A level stated in one version only is unresolved, not a difference
    // (LE-01 amendment).
    for (const leaf of [...remainingOurs]) {
      const index = remainingTheirs.findIndex((other) => clauseKeyWithoutLevel(other) === clauseKeyWithoutLevel(leaf) && (levelUnstated(other) || levelUnstated(leaf)));
      if (index >= 0) {
        remainingTheirs.splice(index, 1);
        remainingOurs.splice(remainingOurs.indexOf(leaf), 1);
        unresolvedClauses = true;
      }
    }
    // P8 extension (the recorded interpretation Codex confirmed): two clauses
    // that differ only in a condition scope that either version does not
    // establish are unresolved, not a difference — the scope's meaning is
    // open.
    const withoutScope = (leaf: Leaf) => clauseKey({ ...leaf, condition: leaf.condition ? { target: "", kind: "OTHER", negated: false, established: true } : null });
    for (const leaf of [...remainingOurs]) {
      if (!leaf.condition) continue;
      const index = remainingTheirs.findIndex((other) => other.condition && withoutScope(other) === withoutScope(leaf) && (other.condition.established === false || leaf.condition!.established === false));
      if (index >= 0) {
        remainingTheirs.splice(index, 1);
        remainingOurs.splice(remainingOurs.indexOf(leaf), 1);
        unresolvedClauses = true;
      }
    }
    // Unmatched clauses on either side are material differences; only the
    // English version's unmatched clauses are masked (the counterpart's own
    // extra requirement has nothing to mask in the English expression).
    if (remainingOurs.length || remainingTheirs.length) {
      disputed.add(code);
      for (const key of new Set(remainingOurs.map(clauseKey))) {
        const count = remainingOurs.filter((leaf) => clauseKey(leaf) === key).length;
        if (!repeated.has(key)) {
          for (let index = 0; index < count; index += 1) disputedClauses.push(key);
          continue;
        }
        // A repeated clause: the occurrences the counterpart does not restate
        // in the same group are the disputed ones; if that does not single
        // out exactly the disputed number, every occurrence is disputed.
        const theirGroups = theirOccurrences.filter((item) => item.key === key).map((item) => item.group);
        const unrestated = ourOccurrences
          .filter((item) => item.key === key)
          .filter((item) => {
            const index = theirGroups.indexOf(item.group);
            if (index < 0) return true;
            theirGroups.splice(index, 1);
            return false;
          });
        if (unrestated.length === count) disputedClauses.push(...unrestated.map((item) => `${key}#${item.group}`));
        else disputedClauses.push(`${key}#*`);
      }
      continue;
    }
    if (!ourMandatory.length && !theirMandatory.length) {
      const strengths = (leaves: Leaf[]) => leaves.filter((leaf) => leaf.lang === code).map((leaf) => leaf.strength).sort().join(",") || "NOT_STATED";
      if (strengths(ours) !== strengths(theirs)) immaterial = true;
    }
  }
  // One-of versus all-of between the same mandatory clauses: both clauses of
  // a pair whose relationship differs are disputed. Clauses stated more than
  // once are compared through their groups instead (P8 extension).
  const ourRelations = relations(english.root);
  for (const [pair, op] of relations(theirsRoot)) {
    const other = ourRelations.get(pair);
    if (!other || other === op) continue;
    if (pair.split(" & ").some((key) => repeated.has(key))) continue;
    for (const key of pair.split(" & ")) {
      if (!disputedClauses.includes(key)) disputedClauses.push(key);
      const leaf = ours.find((item) => clauseKey(item) === key);
      if (leaf) disputed.add(leaf.lang);
    }
  }
  // For AND/OR trees, equal clause multisets with equal pairwise
  // relationships have equal structure; a difference that neither explains is
  // an oracle gap, reported loudly rather than masked.
  if (!disputed.size && !unresolvedClauses && !openNodes.length) {
    const left = mandatoryOnly(english.root);
    const right = mandatoryOnly(theirsRoot);
    if (identityOf(left ? normalizeSpec(left) : null) !== identityOf(right ? normalizeSpec(right) : null)) {
      // P8 extension: repeated clauses grouped differently, with the same
      // clauses: which occurrence differs is not established.
      if (repeated.size) {
        for (const key of repeated) {
          disputedClauses.push(`${key}#*`);
          const leaf = ours.find((item) => clauseKey(item) === key);
          if (leaf) disputed.add(leaf.lang);
        }
      } else throw new Error(`oracle: structural difference not explained by clause or relationship comparison: ${identityOf(left)} vs ${identityOf(right)}`);
    }
  }
  return { disputed: [...disputed].sort(), disputedClauses: disputedClauses.sort(), unresolved: unresolvedClauses || openNodes.length > 0, immaterial };
}

// The exact LE-01 comparison-state contract (revision 3): DIFFERS for a
// material difference; UNRESOLVED whenever equivalence is not established
// (Review only when material); IMMATERIAL only for differences between
// preferred, optional, not required and not stated; EQUIVALENT only when
// equivalence is established. A compatible outcome never implies EQUIVALENT.
export function expectedBilingual(english: PostingSpec, counterpart: PostingSpec, profile: OracleProfile): ExpectedBilingual {
  const comparison = compareVersions(english, counterpart);
  if (comparison.disputed.length) {
    const counts = new Map<string, number>();
    for (const key of comparison.disputedClauses) counts.set(key, (counts.get(key) ?? 0) + 1);
    const masked = evaluate(mask(english.root, counts), profile);
    return {
      status: masked.result === "UNMET" ? "REJECT" : "REVIEW",
      reason: masked.result === "UNMET" ? "unmet" : "versions-differ",
      state: "DIFFERS",
      acceptableStates: ["DIFFERS"],
      disputed: comparison.disputed,
    };
  }
  const own = expectedOutcome(english, profile);
  if (comparison.unresolved) {
    // Unresolved content is judged where it stands (C1): the counterpart is
    // evaluated with its unresolved clauses and nodes in their own groups. It
    // is material only when the English version is met and the counterpart,
    // so read, is not.
    const material = resolved(evaluate(english.root, profile).result) && !resolved(evaluate(counterpart.root, profile).result);
    if (material) return { status: "REVIEW", reason: "counterpart-unresolved", state: "UNRESOLVED", acceptableStates: ["UNRESOLVED"], disputed: [] };
    return { ...own, state: "UNRESOLVED", acceptableStates: ["UNRESOLVED"], disputed: [] };
  }
  return { ...own, state: comparison.immaterial ? "IMMATERIAL" : "EQUIVALENT", acceptableStates: [comparison.immaterial ? "IMMATERIAL" : "EQUIVALENT"], disputed: [] };
}
