"use client";

import { useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import type { DuplicateCheckResult, DuplicateMatchSummary } from "@ai-career/core";
import { describeMatchedOn } from "./duplicate-labels";
import {
  fieldErrorsFromIssues,
  ManualOpportunityFields,
  type ExtractedFieldNotes,
  type FieldErrors,
  type ManualOpportunityFieldName,
} from "./manual-opportunity-fields";

function optionalFormValue(formData: FormData, name: string) {
  const value = formData.get(name);
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

type Payload = Record<string, unknown>;

// Fields the page fills in from the pasted posting (the server's
// manualExtractableFields, plus the salary currency that follows the salary).
export const extractableFormFields = [
  "title",
  "company",
  "location",
  "compensationText",
  "compensationCurrency",
  "postingDate",
  "closingDate",
  "sourceUrl",
  "applicationUrl",
  "workArrangement",
  "seniority",
  "employmentType",
  "residencyRequirement",
  "residencyRegions",
  "timeZoneRequirements",
  "department",
] as const satisfies readonly ManualOpportunityFieldName[];
type ExtractableFormField = (typeof extractableFormFields)[number];
const isExtractable = (name: string): name is ExtractableFormField => (extractableFormFields as readonly string[]).includes(name);

interface ExtractionResponse {
  fields?: Partial<Record<ExtractableFormField, { value: string; sourceText: string | null }>>;
  alsoRead?: Array<{ label: string; value: string; sourceText: string | null }>;
  conflicts?: string[];
}

const conflictNotes: Record<string, string> = {
  title: "The posting names more than one job title; the title was left blank.",
  company: "The posting names more than one company; the company was left blank.",
  equity: "The posting describes equity in ways that disagree; it was left out.",
  sourceUrl: "The posting gives more than one posting link; the source URL was left blank.",
  applicationUrl: "The posting gives more than one application link; the application URL was left blank.",
};

const formFieldLabels: Partial<Record<ExtractableFormField, string>> = { department: "Department" };

// What the form sends (to save, check duplicates or read the posting): every
// value the user entered or corrected. A value still as the page filled it
// in from the posting is not sent: the server reads it from the posting in
// the same way, so it is saved with the posting's provenance. Fields the
// user cleared after they were filled in are sent as not stated.
export function manualPayload(
  formData: FormData,
  filled: ReadonlyMap<string, string>,
  cleared: ReadonlySet<string>,
): Payload {
  const value = (name: string) => {
    const stated = optionalFormValue(formData, name);
    return stated !== undefined && filled.get(name) === stated ? undefined : stated;
  };
  const notStatedFields = [...cleared].filter((name) => name !== "compensationCurrency" && isExtractable(name) && value(name) === undefined);
  return {
    rawText: formData.get("rawText"),
    title: value("title"),
    company: value("company"),
    location: value("location"),
    compensationText: value("compensationText"),
    postingDate: value("postingDate"),
    sourceUrl: value("sourceUrl"),
    applicationUrl: value("applicationUrl"),
    domain: optionalFormValue(formData, "domain"),
    sourceJobId: value("sourceJobId"),
    foundOn: value("foundOn"),
    workArrangement: value("workArrangement"),
    seniority: value("seniority"),
    employmentType: value("employmentType"),
    department: value("department"),
    closingDate: value("closingDate"),
    timeZoneRequirements: value("timeZoneRequirements"),
    compensationCurrency: value("compensationCurrency"),
    residencyRequirement: value("residencyRequirement"),
    residencyRegions: value("residencyRegions"),
    ...(notStatedFields.length ? { notStatedFields } : {}),
  };
}

// Where to go after saving: an exact duplicate opens the opportunity that was
// already saved, with a notice that the capture was added to it.
export function capturedDestination(result: {
  opportunity: { id: string };
  deduplication?: { outcome: "CREATED" | "ATTACHED"; decision: string };
}) {
  const notice = result.deduplication?.outcome === "ATTACHED"
    ? "?capture=attached"
    : result.deduplication?.decision === "PROBABLE_MATCH"
      ? "?capture=probable"
      : "";
  return `/opportunities/${result.opportunity.id}${notice}`;
}

export function matchLabel(match: Pick<DuplicateMatchSummary, "title" | "companyName">) {
  return [match.title ?? "Untitled opportunity", match.companyName].filter(Boolean).join(" · ");
}

export function ManualOpportunityForm() {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  // Values filled in from the posting and still unchanged, by field.
  const filled = useRef(new Map<string, string>());
  // Fields the user cleared after they were filled in.
  const cleared = useRef(new Set<string>());
  const extractionRequest = useRef(0);
  const extractedText = useRef<string | null>(null);
  const [extracted, setExtracted] = useState<ExtractedFieldNotes>({});
  const [extraction, setExtraction] = useState<{
    status: "idle" | "reading" | "done" | "failed";
    filledCount: number;
    alsoRead: NonNullable<ExtractionResponse["alsoRead"]>;
    conflicts: string[];
  }>({ status: "idle", filledCount: 0, alsoRead: [], conflicts: [] });
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [submitting, setSubmitting] = useState(false);
  // An exact duplicate found before saving, waiting for the user's choice.
  const [pendingMatch, setPendingMatch] = useState<{ payload: Payload; match: DuplicateMatchSummary } | null>(null);

  async function save(payload: Payload) {
    setError(null);
    setFieldErrors({});
    setSubmitting(true);
    try {
      const response = await fetch("/api/opportunities", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const result = (await response.json().catch(() => ({}))) as {
        error?: string;
        issues?: unknown;
        opportunity?: { id: string };
        deduplication?: { outcome: "CREATED" | "ATTACHED"; decision: string };
      };

      if (!response.ok || !result.opportunity) {
        const { fieldErrors, formErrors } = fieldErrorsFromIssues(result.issues);
        setFieldErrors(fieldErrors);
        setError(
          [result.error ?? "The opportunity could not be stored", ...formErrors].join(" "),
        );
        return;
      }

      router.push(capturedDestination({ opportunity: result.opportunity, deduplication: result.deduplication }));
    } catch {
      setError("The application could not reach the server");
    } finally {
      setSubmitting(false);
    }
  }

  // Read-only pre-check. When it cannot run, saving still decides
  // server-side (an exact duplicate is then added to the saved opportunity).
  async function exactMatchFor(payload: Payload): Promise<DuplicateMatchSummary | null> {
    try {
      const response = await fetch("/api/opportunities/duplicate-check", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!response.ok) return null;
      const result = (await response.json()) as DuplicateCheckResult;
      return result.decision === "MATCH"
        ? result.matches.find((match) => match.opportunityId === result.canonicalOpportunityId) ?? null
        : null;
    } catch {
      return null;
    }
  }

  // Reads the pasted posting and fills in the fields it states. A field the
  // user entered, corrected or cleared is never changed; a field filled in
  // earlier and still unchanged follows the posting (it is cleared when the
  // new text no longer states it). Nothing is saved and nothing is evaluated.
  async function readPosting() {
    const form = formRef.current;
    if (!form) return;
    const rawText = (form.elements.namedItem("rawText") as HTMLTextAreaElement | null)?.value ?? "";
    if (!rawText.trim()) return;
    const request = ++extractionRequest.current;
    extractedText.current = rawText;
    setExtraction((current) => ({ ...current, status: "reading" }));
    let result: ExtractionResponse;
    try {
      const response = await fetch("/api/opportunities/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(manualPayload(new FormData(form), filled.current, cleared.current)),
      });
      if (!response.ok) throw new Error("extraction failed");
      result = (await response.json()) as ExtractionResponse;
    } catch {
      if (request === extractionRequest.current) setExtraction({ status: "failed", filledCount: 0, alsoRead: [], conflicts: [] });
      return;
    }
    if (request !== extractionRequest.current) return;
    const notes: ExtractedFieldNotes = {};
    const alsoRead = [...(result.alsoRead ?? [])];
    let filledCount = 0;
    for (const name of extractableFormFields) {
      const element = form.elements.namedItem(name) as HTMLInputElement | HTMLSelectElement | null;
      const next = result.fields?.[name];
      if (!element) {
        if (next) alsoRead.unshift({ label: formFieldLabels[name] ?? name, value: next.value, sourceText: next.sourceText });
        continue;
      }
      const previous = filled.current.get(name);
      const userOwned = previous === undefined && element.value !== "";
      if (cleared.current.has(name) || userOwned) continue;
      if (next) {
        element.value = next.value;
        if (element.value !== next.value) continue; // (a value the field cannot hold)
        filled.current.set(name, next.value);
        notes[name] = { sourceText: next.sourceText };
        filledCount += 1;
      } else if (previous !== undefined) {
        if (element.value === previous) element.value = "";
        filled.current.delete(name);
      }
    }
    setExtracted(notes);
    setExtraction({ status: "done", filledCount, alsoRead, conflicts: result.conflicts ?? [] });
  }

  // A change the user makes to a field: it is theirs from now on.
  function fieldChanged(event: FormEvent<HTMLFormElement>) {
    const target = event.target as HTMLInputElement | HTMLSelectElement;
    if (!isExtractable(target.name)) return;
    const previous = filled.current.get(target.name);
    if (previous !== undefined && target.value !== previous) {
      filled.current.delete(target.name);
      if (target.value === "") cleared.current.add(target.name);
      setExtracted((current) => {
        const next = { ...current };
        delete next[target.name as ManualOpportunityFieldName];
        return next;
      });
    } else if (target.value !== "") {
      cleared.current.delete(target.name);
    }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPendingMatch(null);
    setError(null);
    setFieldErrors({});
    setSubmitting(true);

    const payload = manualPayload(new FormData(event.currentTarget), filled.current, cleared.current);

    const match = await exactMatchFor(payload);
    if (match) {
      setSubmitting(false);
      setPendingMatch({ payload, match });
      return;
    }
    await save(payload);
  }

  return (
    <form ref={formRef} onSubmit={submit} onChange={fieldChanged}>
      <ManualOpportunityFields
        fieldErrors={fieldErrors}
        extracted={extracted}
        onRawTextPaste={() => setTimeout(() => void readPosting(), 0)}
        onRawTextBlur={() => {
          const text = (formRef.current?.elements.namedItem("rawText") as HTMLTextAreaElement | null)?.value ?? "";
          if (text.trim() && text !== extractedText.current) void readPosting();
        }}
        afterRawText={
          <section className="extraction-summary" aria-live="polite">
            <button type="button" className="secondary-button" onClick={() => void readPosting()} disabled={extraction.status === "reading"}>
              {extraction.status === "reading" ? "Reading the posting…" : "Fill in details from the posting"}
            </button>
            {extraction.status === "done" ? (
              <p className="field-help">
                {extraction.filledCount
                  ? `Filled in ${extraction.filledCount} ${extraction.filledCount === 1 ? "field" : "fields"} from the posting. Check them, correct anything that is wrong, and add anything missing before saving.`
                  : "No further details could be read from the posting. Fill in what it states."}
              </p>
            ) : null}
            {extraction.status === "failed" ? (
              <p className="field-help" role="alert">The posting could not be read automatically. You can still fill in the details yourself.</p>
            ) : null}
            {extraction.status === "done" && extraction.conflicts.length ? (
              <ul className="extraction-conflicts">
                {extraction.conflicts.map((field) => (
                  <li key={field}>{conflictNotes[field] ?? `The posting states ${field} in ways that disagree; it was left blank.`}</li>
                ))}
              </ul>
            ) : null}
            {extraction.status === "done" && extraction.alsoRead.length ? (
              <div className="extraction-also-read">
                <p className="field-help">Also read from the posting (saved with the opportunity; you can correct these on its page):</p>
                <dl>
                  {extraction.alsoRead.map((item) => (
                    <div key={item.label}>
                      <dt>{item.label}</dt>
                      <dd title={item.sourceText ?? undefined}>{item.value}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            ) : null}
          </section>
        }
      />

      {pendingMatch ? (
        <section className="duplicate-match" role="alert" aria-labelledby="duplicate-match-title">
          <h2 id="duplicate-match-title">This listing is already saved</h2>
          <p>
            It matches <Link href={`/opportunities/${pendingMatch.match.opportunityId}`}>{matchLabel(pendingMatch.match)}</Link>{" "}
            ({describeMatchedOn(pendingMatch.match.matchedOn)}). Adding it as another source keeps everything you
            entered and avoids evaluating the same job twice.
          </p>
          <div className="duplicate-actions">
            <button type="button" disabled={submitting} onClick={() => save({ ...pendingMatch.payload, duplicateResolution: "ATTACH" })}>
              Add as another source
            </button>
            <button
              type="button"
              className="secondary-button"
              disabled={submitting}
              onClick={() => save({ ...pendingMatch.payload, duplicateResolution: "SEPARATE" })}
            >
              Save as a separate opportunity
            </button>
          </div>
        </section>
      ) : null}

      {error ? <p className="error-message" role="alert">{error}</p> : null}
      <button type="submit" disabled={submitting}>
        {submitting ? "Saving…" : "Save opportunity"}
      </button>
    </form>
  );
}
