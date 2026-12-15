// Language requirement reader verification gate (P1, December 15, 2026):
// the oracle-driven generated, bilingual, real-evidence and capture-path
// suites. Run with `pnpm test:language-oracle`. Kept out of the default unit
// suite while the restructuring (P2–P7) is in progress: at the P1 baseline
// it records the known defects as failures. P8 moves it into the unit suite
// as a binding gate (LANGUAGE_READER_VERIFICATION_DESIGN.md §I).
import { defineConfig } from "vitest/config";
import base from "./vitest.config";

export default defineConfig({
  ...base,
  test: {
    ...base.test,
    include: ["tests/language-oracle/**/*.test.ts"],
    testTimeout: 120_000,
  },
});
