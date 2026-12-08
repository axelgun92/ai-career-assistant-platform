// Generates packages/core/src/language-names.json: the name of every supported
// language in every supported language's locale, from ICU (Intl.DisplayNames).
// Committed so runtime never depends on the host's ICU data.
//   pnpm language:names
import { writeFileSync } from "node:fs";
import { allLanguages, supportedLanguages } from "../src/language";

const table: Record<string, Record<string, string>> = {};
for (const locale of supportedLanguages) {
  const names = new Intl.DisplayNames([locale.code], { type: "language", fallback: "none" });
  table[locale.code] = {};
  for (const language of allLanguages) {
    const name = names.of(language.code);
    if (name && name !== language.code) table[locale.code][language.code] = name;
  }
}
writeFileSync(new URL("../src/language-names.json", import.meta.url), `${JSON.stringify(table, null, 1)}\n`);
console.log(`language names for ${Object.keys(table).length} locales`);
