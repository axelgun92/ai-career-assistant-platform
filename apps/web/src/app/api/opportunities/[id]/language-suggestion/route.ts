import { getConfirmedFactHandlers } from "@/server/confirmed-fact-service";

// Read-only language suggestion for Add missing information (Language
// Eligibility Plan §3.4): reads the stored description, persists nothing.
export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  return getConfirmedFactHandlers().languageSuggestion(id);
}
