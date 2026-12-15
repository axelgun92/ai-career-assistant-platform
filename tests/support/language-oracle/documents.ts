// Language requirement verification oracle (P1): posting documents. A
// generated posting is a complete, realistic English job description; the
// language statements under test are placed into it by section and list
// structure (K3, K7: section context is evidence, not an absolute rule).
// The body text is constructed (evidence class: independently constructed
// synthetic case) and names no language.

export const names: Record<string, string> = {
  en: "English",
  de: "German",
  fr: "French",
  es: "Spanish",
  nl: "Dutch",
  it: "Italian",
  pt: "Portuguese",
  pl: "Polish",
  ja: "Japanese",
};
export const adjectives = names;

export const requiredHeadings = ["Requirements", "Qualifications", "What you'll bring", "Who you are", "What we're looking for", "Must-haves"];
export const preferredHeadings = ["Nice to have", "Bonus points", "Preferred qualifications"];

export interface DocumentSlots {
  // Sentences appended to the "About the role" paragraph.
  intro?: string[];
  // Extra bullets under "What you'll do".
  duties?: string[];
  requiredHeading?: string;
  // Extra list items in the requirements list.
  required?: string[];
  // Sentences in a paragraph after the requirements list.
  requiredProse?: string[];
  preferredHeading?: string;
  preferred?: string[];
  benefits?: string[];
  company?: string[];
  process?: string[];
  // "-", "•" or "" (a list without markers).
  marker?: string;
  // Put short non-language items between the list items under test.
  interleave?: boolean;
}

const ABOUT =
  "We are looking for a Customer Success Manager to own a portfolio of mid-market SaaS customers. You will lead onboarding, drive adoption and renewals, and run quarterly business reviews with customer executives.";
const DUTIES = [
  "Own onboarding and adoption for a portfolio of about 40 accounts",
  "Run quarterly business reviews and build success plans with customer stakeholders",
  "Partner with Sales and Product on renewals, expansion and the product roadmap",
];
const REQUIRED = [
  "3+ years of experience in customer success or account management at a B2B SaaS company",
  "Experience with Salesforce, Gainsight or a similar platform",
];
const PREFERRED = ["Experience in a high-growth start-up"];
const BENEFITS = ["Remote-first team with a yearly offsite", "Annual learning budget", "Private health insurance"];
const NOISE = ["CRM expertise", "SQL", "Excellent organisation"];

export function document(slots: DocumentSlots = {}): string {
  const marker = slots.marker ?? "-";
  const item = (text: string) => (marker ? `${marker} ${text}` : text);
  const list = (base: string[], extra: string[] = []) => {
    if (!slots.interleave || !extra.length) return [...base, ...extra].map(item);
    const lines: string[] = [...base];
    extra.forEach((line, index) => {
      lines.push(NOISE[index % NOISE.length]!);
      lines.push(line);
    });
    return lines.map(item);
  };
  const parts: string[] = ["Customer Success Manager", "", "About the role", [ABOUT, ...(slots.intro ?? [])].join(" "), "", "What you'll do", ...list(DUTIES, slots.duties)];
  if (slots.company?.length) parts.push("", "About us", slots.company.join(" "));
  parts.push("", slots.requiredHeading ?? "Requirements", ...list(REQUIRED, slots.required));
  if (slots.requiredProse?.length) parts.push(slots.requiredProse.join(" "));
  if (slots.preferred?.length) parts.push("", slots.preferredHeading ?? "Nice to have", ...list(PREFERRED, slots.preferred));
  parts.push("", "Benefits", ...list(BENEFITS, slots.benefits));
  if (slots.process?.length) parts.push("", "Hiring process", slots.process.join(" "));
  return parts.join("\n");
}

export const cap = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
export const low = (text: string) => {
  // Lower-case the first word unless it is a language name or a CEFR level.
  const first = text.split(/\s/)[0] ?? "";
  if (Object.values(names).includes(first.replace(/[^A-Za-z]/g, "")) || /^[ABC][12]\+?/.test(first)) return text;
  return text.charAt(0).toLowerCase() + text.slice(1);
};
