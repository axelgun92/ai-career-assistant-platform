import type { LanguageEligibilityResult } from "@ai-career/core";

// What a job's language facts mean for the user's language preferences
// (Language Eligibility Plan §3.7). Never a fact of its own: the facts are
// shown as stated in the normalized fields. Not configured, not assessed and
// compatible show nothing here.
export function LanguageEligibilityNote({ result }: { result: LanguageEligibilityResult | null }) {
  if (!result || (result.status !== "REJECT" && result.status !== "REVIEW")) return null;
  return (
    <div className="unknown-callout language-eligibility-note" role="note">
      <strong>{result.status === "REJECT" ? "Outside your language preferences." : "Check the language."}</strong>
      <ul>
        {result.reasons.map((reason) => (
          <li key={`${reason.code}:${reason.message}`} data-reason={reason.code}>
            {reason.message}
          </li>
        ))}
      </ul>
    </div>
  );
}
