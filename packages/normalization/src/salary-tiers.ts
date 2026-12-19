import { geographyCountryNames, geographySubdivisionNames, readLocationGeography, scanGeography, type CompensationTier } from "@ai-career/core";

// The primary range of country-labelled salary tiers (Workstream B, November
// 5, 2026). A posting that states a range per country ("U.S.: $86,000 –
// $95,000 USD · Canada: $77,000 – $85,000 CAD") keeps every tier, each in its
// own currency, never converted or combined. One tier is also the role's
// salary only when the posting's own evidence says where the role is hired:
//   1. every tier is a country (intra-country zones never pick a primary);
//   2. the eligibility evidence names exactly one country: the residency the
//      posting states, or else the job's stated location's country, when the
//      rest of the posting names no other tier's country (a remote or
//      eligibility statement could open it);
//   3. exactly one tier is for that country.
// Otherwise there is no primary: the tiers are shown and the salary range
// stays Unknown, as before.

const countryOfLabel = (label: string): string | null => {
  const entry = Object.entries(geographyCountryNames).find(([, name]) => name === label);
  return entry ? entry[0] : null;
};
const countryOf = (code: string) => code.split("-")[0]!;
const countryAdjectives: Record<string, string> = {
  Canadian: "CA", British: "GB", Mexican: "MX", Australian: "AU", Irish: "IE", German: "DE", French: "FR",
  Dutch: "NL", Spanish: "ES", Indian: "IN", Brazilian: "BR",
};
const countryAdjective = new RegExp(`\\b(${Object.keys(countryAdjectives).join("|")})\\b`, "g");

export interface PrimaryTier {
  index: number;
  country: string;
  // The evidence that names the country (a residency statement or the
  // location), for provenance.
  evidence: string;
}

export function primaryCountryTier(input: {
  tiers: readonly CompensationTier[];
  tierStatements: readonly string[];
  residency: { requirement: string | null; regions: readonly string[]; statements?: ReadonlyArray<{ sentence: string }> };
  location: string | null;
  description: string | null;
}): PrimaryTier | null {
  if (input.tiers.length < 2) return null;
  const tierCountries = input.tiers.map((tier) => countryOfLabel(tier.label));
  if (tierCountries.some((code) => code === null)) return null;
  if (new Set(tierCountries).size !== tierCountries.length) return null;

  let country: string | null = null;
  let evidence: string | null = null;
  if (input.residency.requirement && input.residency.regions.length) {
    const countries = new Set(input.residency.regions.filter((region) => /^[A-Z]{2}(?:-|$)/.test(region)).map(countryOf));
    if (countries.size !== 1 || input.residency.regions.some((region) => !/^[A-Z]{2}(?:-|$)/.test(region))) return null;
    country = [...countries][0]!;
    evidence = input.residency.statements?.map((statement) => statement.sentence).join("\n") || input.residency.regions.join(", ");
  } else {
    const located = readLocationGeography(input.location);
    const countries = new Set(located.codes.map(countryOf));
    if (located.ambiguous || countries.size !== 1) return null;
    country = [...countries][0]!;
    // The rest of the posting must not open another tier's country.
    let rest = input.description ?? "";
    for (const statement of input.tierStatements) rest = rest.split(statement).join(" ");
    // A country named by its adjective counts too: "teams … across 27 U.S.
    // states, 2 Canadian Provinces, …" (Juniper Square, November 5, 2026)
    // opens Canada, so the U.S. location alone does not pick the U.S. tier.
    const named = new Set([...scanGeography(rest).codes.map(countryOf), ...[...rest.matchAll(countryAdjective)].map((match) => countryAdjectives[match[1]!]!)]);
    if (tierCountries.some((code) => code !== country && named.has(code!))) return null;
    evidence = input.location!;
  }
  const index = tierCountries.indexOf(country);
  if (index < 0 || tierCountries.lastIndexOf(country) !== index) return null;
  return { index, country, evidence };
}

// The applicable tier of a general range plus named-location exceptions
// (November 28, 2026; job-text-facts.ts generalAndExceptionTiers). The job's
// stated location must be one U.S. city with its state ("Atlanta, GA",
// "Springfield, Illinois", "Chicago, IL, United States"):
//   - an exception applies when it names the location's state, or names the
//     location's city (a whole-name comparison: "Washington DC" is the
//     city of Washington in DC, never Washington State; a named metro never
//     stands for its whole state);
//   - otherwise the general range applies;
//   - two exceptions that both apply, or a location that is absent, remote,
//     several places or not a single U.S. city and state, establish none
//     (the tiers are kept and the salary stays Unknown).
// A suburb inside a named metropolitan area cannot be recognized without
// metro membership data and is given the general range (a known limit).
export type TierScope = { kind: "general" } | { kind: "exception"; states: readonly string[]; cities: readonly string[] };

const usStateCodes = Object.keys(geographySubdivisionNames).filter((code) => code.startsWith("US-"));
const usStateByName = new Map<string, string>([
  ...usStateCodes.map((code) => [geographySubdivisionNames[code]!.toLowerCase(), code] as [string, string]),
  ["washington", "US-WA"],
  ["district of columbia", "US-DC"],
  ["d.c.", "US-DC"],
  ["dc", "US-DC"],
]);
const countryParts = /^(?:united\s+states(?:\s+of\s+america)?|u\.?s\.?a?\.?|us)$/i;
const cityKey = (name: string) => name.toLowerCase().replace(/[.,]/g, "").replace(/\s+/g, " ").trim();

export function usCityAndState(location: string | null | undefined): { city: string; state: string } | null {
  if (!location) return null;
  const text = location.replace(/\((?:hybrid|on-?site|in[- ]office)\)/gi, " ").trim();
  if (/\bremote\b|;|\||\bor\b|\band\b|\d+\s+locations?|\bmultiple\b/i.test(text)) return null;
  const parts = text.split(",").map((part) => part.trim()).filter(Boolean);
  while (parts.length > 2 && countryParts.test(parts.at(-1)!)) parts.pop();
  if (parts.length !== 2) return null;
  const [city, statePart] = parts as [string, string];
  const abbreviation = statePart.replace(/\./g, "").toUpperCase();
  const state = /^[A-Z]{2}$/.test(abbreviation) && usStateCodes.includes(`US-${abbreviation}`) ? `US-${abbreviation}` : usStateByName.get(statePart.toLowerCase()) ?? null;
  if (!state || !/^[A-Za-z][A-Za-z .'’-]{1,40}$/.test(city)) return null;
  return { city, state };
}

export function primaryLocationTier(input: { scopes: ReadonlyArray<TierScope | undefined>; location: string | null }): PrimaryTier | null {
  if (input.scopes.length < 2 || input.scopes.some((scope) => !scope)) return null;
  const general = input.scopes.findIndex((scope) => scope!.kind === "general");
  if (general < 0 || input.scopes.filter((scope) => scope!.kind === "general").length !== 1) return null;
  const place = usCityAndState(input.location);
  if (!place) return null;
  const abbreviation = place.state.slice(3);
  const cityForms = new Set([cityKey(place.city), cityKey(`${place.city} ${abbreviation}`)]);
  const applying = input.scopes.flatMap((scope, index) =>
    scope!.kind === "exception" && (scope!.states.includes(place.state) || scope!.cities.some((city) => cityForms.has(cityKey(city)))) ? [index] : [],
  );
  if (applying.length > 1) return null;
  return { index: applying[0] ?? general, country: "US", evidence: input.location! };
}
