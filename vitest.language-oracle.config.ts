// Language requirement reader verification gate (P1, December 15, 2026):
// since December 17, 2026 the real-evidence (Qevlar) and historical-
// compatibility suites; the generated, bilingual and capture-path suites
// built on invented text were retired (authentic acceptance corpus,
// tests/unit/language-authentic-postings.test.ts). Run on their own with
// `pnpm test:language-oracle`; they are also part of the default unit suite
// (LANGUAGE_READER_VERIFICATION_DESIGN.md §I.1).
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
