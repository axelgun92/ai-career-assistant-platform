// Normalization differential (November 28, 2026; test tooling only).
// Compares two characterization directories written by
// tests/support/normalization-characterization.setup.ts and reports every
// record whose output changed, grouped by source (LinkedIn or not). Records
// that differ between two runs of the same code (an optional third
// directory) are unstable and reported apart, never as a change.
//   pnpm tsx tests/support/normalization-differential.ts <before> <after> [<before-repeat>] [--json <file>]
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { isDeepStrictEqual } from "node:util";

interface Entry {
  key: string;
  testFile: string;
  fn: string;
  input: unknown;
  output: unknown;
}

function load(directory: string): Map<string, Entry> {
  const entries = new Map<string, Entry>();
  for (const file of readdirSync(directory).filter((name) => name.endsWith(".jsonl"))) {
    for (const line of readFileSync(path.join(directory, file), "utf8").split("\n")) {
      if (!line.trim()) continue;
      const entry = JSON.parse(line) as Entry;
      entries.set(entry.key, entry);
    }
  }
  return entries;
}

// LinkedIn evidence: a LinkedIn listing, URL or reader, or a LinkedIn test.
const linkedInPattern = /linkedin/i;
export function isLinkedIn(entry: Pick<Entry, "testFile" | "input">): boolean {
  if (linkedInPattern.test(entry.testFile)) return true;
  const input = JSON.stringify(entry.input) ?? "";
  return /linkedin\.com|"linkedin:|"site:linkedin"|"source":"linkedin"|"sourceKey":"linkedin"/i.test(input);
}

// The fields that differ between two outputs, as dotted paths.
// A key that did not exist before and is null (or an empty list) after is
// a new, unused field: not a change.
export function differingPaths(before: unknown, after: unknown, prefix = ""): string[] {
  if (isDeepStrictEqual(before, after)) return [];
  if (before === undefined && (after === null || (Array.isArray(after) && after.length === 0))) return [];
  if (before && after && typeof before === "object" && typeof after === "object" && !Array.isArray(before) && !Array.isArray(after)) {
    const keys = new Set([...Object.keys(before), ...Object.keys(after)]);
    return [...keys].flatMap((key) =>
      differingPaths((before as Record<string, unknown>)[key], (after as Record<string, unknown>)[key], prefix ? `${prefix}.${key}` : key),
    );
  }
  return [prefix || "(value)"];
}

function main() {
  const args = process.argv.slice(2);
  const jsonIndex = args.indexOf("--json");
  const jsonFile = jsonIndex >= 0 ? args[jsonIndex + 1] : undefined;
  const [beforeDirectory, afterDirectory, repeatDirectory] = jsonIndex >= 0 ? args.filter((_, index) => index !== jsonIndex && index !== jsonIndex + 1) : args;
  if (!beforeDirectory || !afterDirectory) {
    console.error("Usage: tsx tests/support/normalization-differential.ts <before> <after> [<before-repeat>] [--json <file>]");
    process.exit(2);
  }
  const before = load(beforeDirectory);
  const after = load(afterDirectory);
  const repeat = repeatDirectory ? load(repeatDirectory) : null;
  const unstable = new Set<string>();
  if (repeat) for (const [key, entry] of before) if (!repeat.has(key) || !isDeepStrictEqual(entry, repeat.get(key))) unstable.add(key);

  const changed: Array<{ key: string; linkedIn: boolean; inputChanged: boolean; fields: string[] }> = [];
  let compared = 0;
  let missing = 0;
  for (const [key, entry] of before) {
    if (unstable.has(key)) continue;
    const next = after.get(key);
    if (!next) {
      missing += 1;
      continue;
    }
    compared += 1;
    const inputChanged = !isDeepStrictEqual(entry.input, next.input);
    const fields = differingPaths(entry.output, next.output);
    if (fields.length || inputChanged) changed.push({ key, linkedIn: isLinkedIn(entry), inputChanged, fields });
  }
  const added = [...after.keys()].filter((key) => !before.has(key)).length;
  const nonLinkedIn = changed.filter((item) => !item.linkedIn);
  const linkedIn = changed.filter((item) => item.linkedIn);
  console.log(`records before ${before.size}, after ${after.size}; compared ${compared}; unstable ${unstable.size}; not re-run ${missing}; new ${added}`);
  console.log(`changed: LinkedIn ${linkedIn.length}, non-LinkedIn ${nonLinkedIn.length}`);
  for (const item of nonLinkedIn) console.log(`NON-LINKEDIN ${item.key}${item.inputChanged ? " (input changed)" : ""}: ${item.fields.slice(0, 8).join(", ")}`);
  for (const item of linkedIn) console.log(`LINKEDIN ${item.key}${item.inputChanged ? " (input changed)" : ""}: ${item.fields.slice(0, 8).join(", ")}`);
  if (jsonFile) writeFileSync(jsonFile, JSON.stringify({ compared, unstable: [...unstable], missing, added, changed }, null, 2), { flag: "wx" });
  process.exitCode = nonLinkedIn.length ? 1 : 0;
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) main();
