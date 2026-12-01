import { extractionErrorResponse, extractManualOpportunity } from "@/server/manual-extraction";

// Read-only extraction preview for the New Opportunity form: what the
// pasted posting states, mapped onto the form's fields. Nothing is stored,
// no duplicate check or evaluation runs, and no provider is called.
export async function POST(request: Request) {
  let requestBody: unknown;
  try {
    requestBody = await request.json();
  } catch {
    return Response.json({ error: "Request body must be valid JSON" }, { status: 400 });
  }
  try {
    return Response.json(await extractManualOpportunity(requestBody));
  } catch (error) {
    return extractionErrorResponse(error);
  }
}
