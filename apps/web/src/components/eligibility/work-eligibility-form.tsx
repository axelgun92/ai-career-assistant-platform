"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { LanguageProfile } from "@ai-career/core";
import { LanguagePreferences, languageDraftOf, languageProfileOf, newLanguageDraft, type LanguagePreferencesDraft } from "./language-preferences";

// The user's own work eligibility, used only to decide which jobs' work-
// authorization requirements need attention. It is not part of the
// evaluation profile and never changes how jobs are normalized or evaluated.
export function WorkEligibilityForm({
  initial,
}: {
  initial: { authorizedRegions: readonly string[]; citizenshipRegions: readonly string[]; languageProfile?: LanguageProfile | null };
}) {
  const router = useRouter();
  // Language preferences (Amendment L): null until you set them. A save
  // sends them only when set, so saving countries never changes them.
  const [languages, setLanguages] = useState<LanguagePreferencesDraft | null>(languageDraftOf(initial.languageProfile ?? null));
  const [authorized, setAuthorized] = useState(initial.authorizedRegions.join(", "));
  const [citizenship, setCitizenship] = useState(initial.citizenshipRegions.join(", "));
  const [message, setMessage] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const [saving, setSaving] = useState(false);

  async function put(payload: Record<string, unknown>, success: string) {
    setSaving(true);
    setMessage(null);
    try {
      const response = await fetch("/api/eligibility", {
        method: "PUT",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(payload),
      });
      const body = (await response.json()) as {
        authorizedRegions?: string[];
        citizenshipRegions?: string[];
        languageProfile?: LanguageProfile | null;
        fields?: Array<{ message: string }>;
        error?: string;
      };
      if (!response.ok) {
        setMessage({ kind: "error", text: body.fields?.map((field) => field.message).join(" ") ?? body.error ?? "Work eligibility could not be saved." });
        return;
      }
      setAuthorized((body.authorizedRegions ?? []).join(", "));
      setCitizenship((body.citizenshipRegions ?? []).join(", "));
      setLanguages(languageDraftOf(body.languageProfile ?? null));
      setMessage({ kind: "success", text: success });
      router.refresh();
    } catch {
      setMessage({ kind: "error", text: "Work eligibility could not be saved." });
    } finally {
      setSaving(false);
    }
  }

  function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void put(
      { authorizedRegions: authorized, citizenshipRegions: citizenship, ...(languages ? { languageProfile: languageProfileOf(languages) } : {}) },
      "Saved.",
    );
  }

  return (
    <section className="work-eligibility" aria-labelledby="work-eligibility-title">
      <h2 id="work-eligibility-title">Work eligibility</h2>
      <p>
        Where you may work. Jobs whose work-authorization requirements you already meet are not flagged; requirements, sponsorship and
        relocation facts for other countries are shown for review. This is not part of your evaluation profile.
      </p>
      <form onSubmit={save}>
        <label htmlFor="eligibility-authorized">Countries you are authorized to work in</label>
        <input id="eligibility-authorized" value={authorized} onChange={(event) => setAuthorized(event.target.value)} placeholder="United States" />
        <label htmlFor="eligibility-citizenship">Countries you are a citizen of</label>
        <input id="eligibility-citizenship" value={citizenship} onChange={(event) => setCitizenship(event.target.value)} placeholder="United States" />
        {languages ? (
          <>
            <LanguagePreferences draft={languages} disabled={saving} onChange={setLanguages} />
            <button
              type="button"
              className="secondary-button"
              disabled={saving}
              onClick={() => {
                if (initial.languageProfile === null || initial.languageProfile === undefined) setLanguages(null);
                else if (window.confirm("Clear your language preferences? Jobs are then no longer checked for language.")) void put({ languageProfile: null }, "Language preferences cleared.");
              }}
            >
              Clear language preferences
            </button>
          </>
        ) : (
          <button type="button" className="secondary-button" disabled={saving} onClick={() => setLanguages(newLanguageDraft())}>
            Set language preferences
          </button>
        )}
        <button type="submit" disabled={saving}>{saving ? "Saving…" : "Save work eligibility"}</button>
      </form>
      {message ? (
        <p className={message.kind === "success" ? "success-message" : "error-message"} role={message.kind === "success" ? "status" : "alert"}>
          {message.text}
        </p>
      ) : null}
    </section>
  );
}
