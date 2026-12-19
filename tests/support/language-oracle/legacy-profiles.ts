// The fixed profile set for the historical-compatibility pin (P1).
import { has, profile } from "./spec";

export const legacyProfiles = [
  profile("english-only", has("en")),
  profile("no-english", has("fr")),
  profile("german-C1", has("en"), has("de", "C1")),
  profile("polyglot", has("en"), has("de"), has("fr"), has("es")),
];
