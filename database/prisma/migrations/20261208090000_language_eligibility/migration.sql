-- December 8, 2026 (migration 33): language eligibility (Amendment L).
-- Profile-independent JD language facts and professional language
-- requirements on every opportunity, and the user's language profile.
-- Additive only, no data transformation: existing opportunities read as not
-- assessed ({}), and an absent profile means language is not configured.

-- AlterTable
ALTER TABLE "Opportunity" ADD COLUMN     "jdLanguage" JSONB NOT NULL DEFAULT '{}',
ADD COLUMN     "languageRequirements" JSONB NOT NULL DEFAULT '{}';

-- AlterTable
ALTER TABLE "UserEligibility" ADD COLUMN     "languageProfile" JSONB;
