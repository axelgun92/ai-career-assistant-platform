import { geographyCountryNames, languageProfileSchema, type LanguageProfile, type UserWorkEligibility } from "@ai-career/core";
import { Prisma } from "../generated/prisma/client";
import { getDatabaseClient } from "./client";

// The user's own work eligibility (one row): the countries the user may work
// in and is a citizen of. Used only to decide which jobs' work-authorization
// facts need attention; never read by normalization or the evaluator.
const rowId = "user";

const countriesOnly = (codes: readonly string[]) => [...new Set(codes.filter((code) => code in geographyCountryNames))].sort();

// The stored language profile (Amendment L), or null when not configured or
// unreadable (an unreadable profile is treated as not configured).
export function storedLanguageProfile(value: unknown): LanguageProfile | null {
  if (value === null || value === undefined) return null;
  const parsed = languageProfileSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

export type StoredUserEligibility = UserWorkEligibility & { languageProfile: LanguageProfile | null; updatedAt: Date };

export class PrismaUserEligibilityRepository {
  private readonly database = getDatabaseClient();

  async get(): Promise<StoredUserEligibility | null> {
    const row = await this.database.userEligibility.findUnique({ where: { id: rowId } });
    return row
      ? { authorizedRegions: row.authorizedRegions, citizenshipRegions: row.citizenshipRegions, languageProfile: storedLanguageProfile(row.languageProfile), updatedAt: row.updatedAt }
      : null;
  }

  // Saves only what is given: a geographic save keeps the language profile and
  // a language save keeps the geographic values (Language Eligibility Plan
  // §3.5, December 8 reconciliation). `languageProfile: null` clears it.
  async save(input: Partial<UserWorkEligibility> & { languageProfile?: LanguageProfile | null }): Promise<StoredUserEligibility> {
    const data = {
      ...(input.authorizedRegions !== undefined ? { authorizedRegions: countriesOnly(input.authorizedRegions) } : {}),
      ...(input.citizenshipRegions !== undefined ? { citizenshipRegions: countriesOnly(input.citizenshipRegions) } : {}),
      ...(input.languageProfile !== undefined
        ? { languageProfile: input.languageProfile === null ? Prisma.DbNull : (input.languageProfile as unknown as Prisma.InputJsonValue) }
        : {}),
    };
    const row = await this.database.userEligibility.upsert({ where: { id: rowId }, create: { id: rowId, ...data }, update: data });
    return { authorizedRegions: row.authorizedRegions, citizenshipRegions: row.citizenshipRegions, languageProfile: storedLanguageProfile(row.languageProfile), updatedAt: row.updatedAt };
  }
}
