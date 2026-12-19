import { geographyCountryNames, languageProfileSchema, parseGeographyList, type LanguageProfile, type UserWorkEligibility } from "@ai-career/core";
import { z } from "zod";

// The user's own work eligibility: which countries they may work in and are
// a citizen of. It only decides which jobs' work-authorization facts are
// shown as needing attention; normalization and the evaluator never read it.

type StoredEligibility = UserWorkEligibility & { languageProfile?: LanguageProfile | null; updatedAt: Date };
export interface EligibilityStore {
  get(): Promise<StoredEligibility | null>;
  save(input: Partial<UserWorkEligibility> & { languageProfile?: LanguageProfile | null }): Promise<StoredEligibility>;
}

// Every key optional (December 8, 2026): a save changes only what it sends,
// so a geographic save keeps the language profile and a language save keeps
// the geographic values. `languageProfile: null` clears the language profile.
const bodySchema = z
  .object({
    authorizedRegions: z.string().max(500).optional(),
    citizenshipRegions: z.string().max(500).optional(),
    languageProfile: z.unknown().optional(),
  })
  .strict()
  .refine((body) => body.authorizedRegions !== undefined || body.citizenshipRegions !== undefined || body.languageProfile !== undefined, "Nothing to save");

// "United States, Canada" or "US, CA" → ["CA", "US"]; countries only (a
// state, a region such as the EU, or an unreadable name is refused).
export function parseCountries(text: string): string[] | null {
  if (!text.trim()) return [];
  const codes = parseGeographyList(text);
  if (!codes || codes.some((code) => !(code in geographyCountryNames))) return null;
  return [...new Set(codes)].sort();
}

const view = (value: StoredEligibility | null) =>
  value
    ? { authorizedRegions: value.authorizedRegions, citizenshipRegions: value.citizenshipRegions, languageProfile: value.languageProfile ?? null, updatedAt: value.updatedAt.toISOString() }
    : { authorizedRegions: [], citizenshipRegions: [], languageProfile: null, updatedAt: null };

export function createEligibilityApiHandlers(store: EligibilityStore) {
  return {
    async get() {
      try {
        return Response.json(view(await store.get()));
      } catch {
        return Response.json({ error: "Work eligibility could not be loaded", code: "INTERNAL_ERROR" }, { status: 500 });
      }
    },
    async put(request: Request) {
      let body: unknown;
      try {
        body = await request.json();
      } catch {
        return Response.json({ error: "Request body must be valid JSON", code: "REQUEST_INVALID" }, { status: 400 });
      }
      const parsed = bodySchema.safeParse(body);
      if (!parsed.success) return Response.json({ error: "Invalid work eligibility", code: "REQUEST_INVALID" }, { status: 400 });
      const authorizedRegions = parsed.data.authorizedRegions === undefined ? undefined : parseCountries(parsed.data.authorizedRegions);
      const citizenshipRegions = parsed.data.citizenshipRegions === undefined ? undefined : parseCountries(parsed.data.citizenshipRegions);
      const language =
        parsed.data.languageProfile === undefined || parsed.data.languageProfile === null
          ? null
          : languageProfileSchema.safeParse(parsed.data.languageProfile);
      const fields = [
        ...(authorizedRegions === null ? [{ field: "authorizedRegions", message: "Name countries, for example “United States” or “US, Canada”." }] : []),
        ...(citizenshipRegions === null ? [{ field: "citizenshipRegions", message: "Name countries, for example “United States”." }] : []),
        ...(language && !language.success
          ? [{ field: "languageProfile", message: language.error.issues[0]?.message ?? "The language preferences are invalid." }]
          : []),
      ];
      if (fields.length) return Response.json({ error: "Invalid work eligibility", code: "REQUEST_INVALID", fields }, { status: 400 });
      try {
        return Response.json(
          view(
            await store.save({
              ...(authorizedRegions ? { authorizedRegions } : {}),
              ...(citizenshipRegions ? { citizenshipRegions } : {}),
              ...(parsed.data.languageProfile === undefined ? {} : { languageProfile: language && language.success ? language.data : null }),
            }),
          ),
        );
      } catch {
        return Response.json({ error: "Work eligibility could not be saved", code: "INTERNAL_ERROR" }, { status: 500 });
      }
    },
  };
}
