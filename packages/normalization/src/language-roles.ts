// Role-coverage cues for JD language detection (Language Eligibility Plan
// §3.2 step 7, correction E). A language version of a posting is COMPLETE
// only when it carries the posting's responsibilities and qualifications;
// contiguity and length are supporting evidence only. Maintained resource
// (JD_LANGUAGE_PATTERNS.md §3.1): headings and content cues in en, fr, de,
// es, nl and pl. Versions in other languages fall back to the conservative
// rule that the accepted version must itself show both roles.

export type PostingRole = "RESPONSIBILITIES" | "QUALIFICATIONS";

const responsibilityHeading =
  /(responsibilit|what you('|’)ll do|what you will do|your role|the role|duties|key tasks|day.to.day|\bmissions?\b|responsabilit|ce que vous ferez|vos t[âa]ches|aufgaben|verantwortlich|deine rolle|ihre rolle|responsabilidades|funciones|tus tareas|\btaken\b|verantwoordelijkheden|jouw rol|obowiązk|zakres obowiązków|twoje zadania)/i;
const qualificationHeading =
  /(requirement|qualification|what you bring|what we('|’)re looking for|you have|about you|who you are|\bskills\b|\bprofiles?\b|must.have|nice to have|experience|profil|compétences|prérequis|exigences|anforderungen|qualifikation|bringst du mit|bringen sie mit|requisitos|perfil|buscamos|vereisten|profiel|wat breng je mee|wat vragen wij|wymagania|oczekujemy|czego oczekujemy)/i;
const responsibilityContent =
  /^(own|manage|drive|lead|build|partner|support|develop|collaborate|ensure|conduct|serve|maintain|identify|help|work|deliver|run|act|coordinate|onboard|guide|piloter|gérer|accompagner|assurer|développer|construire|collaborer|animer|participer|suivre|betreuen|führen|verantworten|entwickeln|unterstützen|gestionar|liderar|apoyar|desarrollar|beheren|begeleiden|ondersteunen|zarządzanie|wspieranie|prowadzenie|budowanie)\b|\b(you will|you('|’)ll|vous serez|vous allez|vous aurez|sie betreuen|sie führen|du betreust|du wirst|serás responsable|jij bent verantwoordelijk|będziesz)\b/i;
const qualificationContent =
  /\b\d+\+?\s*(years?|ans|jahre|años|jaar|lat)\b|\b(experience|expérience|erfahrung|experiencia|ervaring|doświadczenie)\b|\b(required|requis|erforderlich|requerido|vereist|wymagan\w*|must have|you have|vous avez|du hast|sie haben)\b/i;

export function postingRoles(chunks: Array<{ heading: string | null; text: string }>): PostingRole[] {
  const roles = new Set<PostingRole>();
  for (const chunk of chunks) {
    const heading = chunk.heading ?? "";
    if (responsibilityHeading.test(heading)) roles.add("RESPONSIBILITIES");
    if (qualificationHeading.test(heading)) roles.add("QUALIFICATIONS");
    for (const sentence of chunk.text.split(/(?<=[.;!?])\s+|\n+/)) {
      const trimmed = sentence.trim().replace(/^[-•*·–]\s*/, "");
      if (responsibilityContent.test(trimmed)) roles.add("RESPONSIBILITIES");
      if (qualificationContent.test(trimmed)) roles.add("QUALIFICATIONS");
    }
  }
  return (["RESPONSIBILITIES", "QUALIFICATIONS"] as const).filter((role) => roles.has(role));
}
