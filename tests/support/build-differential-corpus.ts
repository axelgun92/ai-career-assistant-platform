// Real-corpus differential: corpus builder (December 8, 2026; test tooling only).
// Turns a characterization run of the unit suite (see
// tests/support/normalization-characterization.setup.ts) into the committed
// differential corpus: every distinct input the shared normalizers received,
// tagged `real` when its description comes from a committed real fixture
// (adapter API responses, real page captures, real pages, curated real
// evidence) and `synthetic` otherwise. The corpus holds inputs only; outputs
// are always recomputed by `pnpm normalization:differential record`.
//   pnpm tsx tests/support/build-differential-corpus.ts <characterization-dir> <out.json.gz>
import { createHash } from "node:crypto";
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import { gzipSync } from "node:zlib";

export interface CorpusEntry {
  id: string;
  fn: "retrieved.normalize" | "manual.normalize";
  evidence: "real" | "synthetic";
  source: string | null;
  testFiles: string[];
  input: unknown[];
}

// Real fixture locations (meta "evidence": "real"; see tests/fixtures/coverage/README.md).
export const realFixtureRoots = [
  "tests/fixtures/sources",
  "tests/fixtures/real-captures",
  "tests/fixtures/pages",
  "tests/fixtures/real-evidence",
];

const normalizeText = (text: string) =>
  text
    .replace(/<[^>]+>/g, " ")
    .replace(/\\[nrt]/g, " ")
    .replace(/&[a-z#0-9]+;/gi, " ")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .toLowerCase()
    .trim();

function filesUnder(root: string): string[] {
  if (!existsSync(root)) return [];
  return readdirSync(root).flatMap((name) => {
    const full = path.join(root, name);
    return statSync(full).isDirectory() ? filesUnder(full) : [full];
  });
}

// Every string value of a JSON fixture (decoded), or the whole file otherwise.
function fixtureStrings(file: string): string[] {
  const text = readFileSync(file, "utf8");
  if (!file.endsWith(".json")) return [text];
  const out: string[] = [];
  const walk = (value: unknown) => {
    if (typeof value === "string") out.push(value);
    else if (Array.isArray(value)) value.forEach(walk);
    else if (value && typeof value === "object") Object.values(value).forEach(walk);
  };
  try {
    walk(JSON.parse(text));
  } catch {
    return [text];
  }
  return out;
}

const decodeEntities = (text: string) =>
  text.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&amp;/g, "&");

export function realFixtureText(roots = realFixtureRoots): string {
  return roots
    .flatMap(filesUnder)
    .flatMap(fixtureStrings)
    .map((value) => normalizeText(decodeEntities(decodeEntities(value))))
    .join(" | ");
}

// A description is real when a window from its middle appears in a real fixture.
export function isRealDescription(description: string | null | undefined, corpus: string): boolean {
  const text = normalizeText(decodeEntities(description ?? ""));
  if (text.length < 80) return false;
  const start = Math.max(0, Math.floor(text.length / 2) - 60);
  return corpus.includes(text.slice(start, start + 120));
}

export function buildCorpus(characterizationDir: string, realText: string): CorpusEntry[] {
  const byId = new Map<string, CorpusEntry>();
  for (const file of readdirSync(characterizationDir).filter((name) => name.endsWith(".jsonl"))) {
    for (const line of readFileSync(path.join(characterizationDir, file), "utf8").split("\n")) {
      if (!line.trim()) continue;
      const entry = JSON.parse(line) as { fn: string; testFile: string; input: unknown[] };
      if (entry.fn !== "retrieved.normalize" && entry.fn !== "manual.normalize") continue;
      if (!Array.isArray(entry.input) || entry.input === null) continue;
      const id = createHash("sha256").update(`${entry.fn}\n${JSON.stringify(entry.input)}`).digest("hex").slice(0, 16);
      const existing = byId.get(id);
      if (existing) {
        if (!existing.testFiles.includes(entry.testFile)) existing.testFiles.push(entry.testFile);
        continue;
      }
      const raw = (entry.input[0] ?? {}) as { source?: string; description?: string; rawDescription?: string; jobDescription?: string };
      byId.set(id, {
        id,
        fn: entry.fn,
        evidence: isRealDescription(raw.description ?? raw.rawDescription ?? raw.jobDescription, realText) ? "real" : "synthetic",
        source: raw.source ?? null,
        testFiles: [entry.testFile],
        input: entry.input,
      });
    }
  }
  return [...byId.values()].sort((a, b) => a.id.localeCompare(b.id));
}

function main() {
  const [directory, out] = process.argv.slice(2);
  if (!directory || !out) {
    console.error("Usage: tsx tests/support/build-differential-corpus.ts <characterization-dir> <out.json.gz>");
    process.exit(2);
  }
  const entries = buildCorpus(directory, realFixtureText());
  writeFileSync(out, gzipSync(JSON.stringify({ builtFrom: path.basename(directory), entries })));
  const real = entries.filter((entry) => entry.evidence === "real").length;
  console.log(`corpus entries ${entries.length} (real ${real}, synthetic ${entries.length - real}) -> ${out}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname)) main();
