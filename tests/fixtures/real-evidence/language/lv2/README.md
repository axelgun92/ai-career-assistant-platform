# LV2 detector evidence (recovered December 9, 2026)

This folder holds the original evidence for the L-V2 posting-language detector investigation of December 7, 2026. It was recovered from the Claude research workspace where it was first produced.

## What is here

| File | What it is |
|---|---|
| `corpus-docs.json.gz` | The original 75-document corpus (`corpus/docs.json`), gzip-compressed. Byte-identical to the original. |
| `manifest.json` | One entry per document: id, kind, expected language, label basis, sha256, character count and exact provenance. Also records the corpus sha256. |
| `research/build-corpus.py` | The original corpus builder, recovered word for word from the session transcript. Only its three paths were turned into arguments. |
| `research/run1.mjs` … `run12.mjs`, `detector.mjs`, `detector2.mjs` | The original L-V2 research scripts. |
| `research/package.json`, `package-lock.json` | The original pinned dependencies (`franc` 6.2.0, `franc-min` 6.2.0). |

The three constructed sets the research scripts also read (`constructed.json`, `multilingual.json`, `unsupported.json`) are already committed, byte-identical, under `tests/fixtures/synthetic/language/`. They are synthetic, not real evidence.

## Corpus composition

All 75 documents are real employer text. None was edited.

- **26 acceptance descriptions:** the `rawDescription` of every retained source record in the Codex audit bundle `normalized-opportunity-audit-2026-12-07.zip` (`evidence/acceptance/**`). Each text is byte-identical to the bundle copy.
- **49 fixture descriptions**, extracted by `build-corpus.py` from committed real fixtures:
  - 20 Welcome to the Jungle captures;
  - 6 Himalayas;
  - 3 each from Greenhouse, Lever, Ashby, Working Nomads, Remote OK, Workable and We Work Remotely;
  - 1 SmartRecruiters;
  - 1 Workday.
- **Labels:** 69 English, 5 French (all Welcome to the Jungle acceptance descriptions), 1 Russian (Workable `87fe7050`). The labels come from the original `run3.mjs` rule, and each was confirmed by reading the text.

**Known quirk, kept on purpose:** Greenhouse returns its `content` field HTML-escaped. The builder's tag stripper ran before unescaping, so the three Greenhouse texts still contain HTML markup. The original gate ran on these texts, and the recovered corpus keeps them exactly as they were.

**Overlap:** four acceptance descriptions are also Welcome to the Jungle captures. The 75 documents are 75 records, not 75 unique postings. See the evidence inventory for deduplicated counts.

## Commands

**Repository gate (production detector, run on every unit test run):**

```sh
pnpm exec vitest run tests/unit/language-detection-lv2.test.ts
```

It checks:
- the corpus sha256 and each document's sha256 against the manifest;
- the original labels;
- for every document, that `detectJdLanguages` returns `CONFIDENT` with exactly the expected language `COMPLETE`.

**Regenerate the corpus from its sources.** You need the Codex bundle's `evidence/` directory:

```sh
python3 -I tests/fixtures/real-evidence/language/lv2/research/build-corpus.py <out-dir> <bundle>/evidence <repo-root>
cmp <out-dir>/docs.json <(gunzip -c tests/fixtures/real-evidence/language/lv2/corpus-docs.json.gz)
```

**Rerun the original research scripts** (raw franc, not the product detector):

```sh
W=$(mktemp -d) && cp -r tests/fixtures/real-evidence/language/lv2/research/. "$W" && mkdir -p "$W/corpus"
gunzip -c tests/fixtures/real-evidence/language/lv2/corpus-docs.json.gz > "$W/corpus/docs.json"
cp tests/fixtures/synthetic/language/{constructed,multilingual,unsupported}.json "$W"
(cd "$W" && npm ci && node run3.mjs "$W" && node run9.mjs)
```

On December 9, 2026, `run3.mjs` printed `real corpus 75 docs; mismatches 0 states {CONFIDENT:75}`, and `run9.mjs` printed `CONFIDENT eng 69, fra 5, rus 1`.

## Scope

This corpus verifies posting-language **detection** only. Most of these postings contain no professional language requirement, and passing this gate does not show that requirements are read correctly. Requirement interpretation has its own evidence set and traceability entries.
