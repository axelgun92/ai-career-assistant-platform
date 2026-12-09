// Constructed bilingual postings for the LE-01 regression suite (December 9,
// 2026): an English version and a complete counterpart in one of the
// languages the counterpart cue lexicon covers, each with its own duties and
// qualifications, so the detector records both as complete versions. The
// language requirement sentence of each version is supplied by the test.
export const english = (requirement: string) =>
  `Customer Success Manager\n\nResponsibilities\nYou will own onboarding, adoption and renewals for a portfolio of mid-market SaaS customers, run quarterly business reviews with their executives and work with Sales and Product on account plans.\n\nRequirements\nAt least three years of experience in customer success or account management. ${requirement}`;

export interface Counterpart {
  code: string;
  text: (requirement: string) => string;
  german: string;
  english: string;
  french: string;
  required: (subject: string) => string;
  preferred: (subject: string) => string;
  and: string;
  or: string;
}

const cap = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

export const counterparts: Counterpart[] = [
  {
    code: "fr",
    text: (r) => `Responsable du succès client\n\nResponsabilités\nVous pilotez l'onboarding, l'adoption et les renouvellements d'un portefeuille de clients SaaS de taille intermédiaire, animez les revues trimestrielles avec leurs dirigeants et travaillez avec les équipes commerciales et produit sur les plans de compte.\n\nProfil recherché\nAu moins trois ans d'expérience en succès client ou en gestion de comptes. ${r}`,
    german: "allemand", english: "anglais", french: "français",
    required: (s) => `${cap(s)} obligatoire.`, preferred: (s) => `${cap(s)} souhaité.`, and: "et", or: "ou",
  },
  {
    code: "de",
    text: (r) => `Customer Success Manager (m/w/d)\n\nIhre Aufgaben\nSie verantworten das Onboarding, die Einführung und die Vertragsverlängerungen eines Portfolios mittelständischer SaaS-Kunden, führen vierteljährliche Geschäftsbesprechungen mit deren Führungskräften und arbeiten mit Vertrieb und Produktmanagement an Kundenplänen.\n\nIhr Profil\nMindestens drei Jahre Erfahrung im Customer Success oder im Account Management. ${r}`,
    german: "Deutsch", english: "Englisch", french: "Französisch",
    required: (s) => `${cap(s)} ist erforderlich.`, preferred: (s) => `${cap(s)} ist wünschenswert.`, and: "und", or: "oder",
  },
  {
    code: "es",
    text: (r) => `Gerente de éxito del cliente\n\nResponsabilidades\nSerás responsable de la incorporación, la adopción y las renovaciones de una cartera de clientes SaaS medianos, dirigirás revisiones trimestrales de negocio con sus directivos y trabajarás con Ventas y Producto en los planes de cuenta.\n\nRequisitos\nAl menos tres años de experiencia en éxito del cliente o gestión de cuentas. ${r}`,
    german: "alemán", english: "inglés", french: "francés",
    required: (s) => `${cap(s)} obligatorio.`, preferred: (s) => `${cap(s)} deseable.`, and: "y", or: "o",
  },
  {
    code: "pl",
    text: (r) => `Customer Success Manager\n\nObowiązki\nOdpowiadasz za wdrożenie, adopcję i odnowienia umów portfela średnich klientów SaaS, prowadzisz kwartalne przeglądy biznesowe z ich kadrą zarządzającą oraz współpracujesz z działami sprzedaży i produktu nad planami dla klientów.\n\nWymagania\nCo najmniej trzy lata doświadczenia w obsłudze klienta lub zarządzaniu kontami. ${r}`,
    german: "niemiecki", english: "angielski", french: "francuski",
    required: (s) => `Język ${s} jest wymagany.`, preferred: (s) => `Język ${s} mile widziany.`, and: "i", or: "lub",
  },
  {
    code: "pt",
    text: (r) => `Gerente de sucesso do cliente\n\nResponsabilidades\nVocê será responsável pela integração, adoção e renovações de uma carteira de clientes SaaS de médio porte, conduzirá revisões trimestrais de negócios com seus executivos e trabalhará com Vendas e Produto nos planos de conta.\n\nRequisitos\nPelo menos três anos de experiência em sucesso do cliente ou gestão de contas. ${r}`,
    german: "alemão", english: "inglês", french: "francês",
    required: (s) => `${cap(s)} obrigatório.`, preferred: (s) => `${cap(s)} desejável.`, and: "e", or: "ou",
  },
];

// Versions the detector does not record as complete: Italian (its role
// lexicons cover en, fr, de, es, nl and pl; Portuguese headings match the
// Spanish cues) and Dutch here (split with Afrikaans, a documented
// confusable-group residual). Their content keeps §6.2(a).
export const dutch: Counterpart =
{
    code: "nl",
    text: (r) => `Customer Success Manager\n\nJouw rol\nJij bent verantwoordelijk voor de onboarding, de adoptie en de verlengingen van een portefeuille van middelgrote SaaS-klanten. Je organiseert elk kwartaal een zakelijke evaluatie met hun directie en je werkt nauw samen met de afdelingen verkoop en product aan de accountplannen.\n\nWat vragen wij\nJe hebt minimaal drie jaar ervaring in customer success of in het beheren van klantrelaties. ${r}`,
    german: "Duits", english: "Engels", french: "Frans",
    required: (s) => `${cap(s)} is vereist.`, preferred: (s) => `${cap(s)} is een pré.`, and: "en", or: "of",
  };
export const italian: Counterpart =
{
    code: "it",
    text: (r) => `Customer Success Manager\n\nResponsabilità\nGestirai l'onboarding, l'adozione e i rinnovi di un portafoglio di clienti SaaS di medie dimensioni, condurrai revisioni trimestrali con i loro dirigenti e lavorerai con le vendite e il prodotto sui piani di account.\n\nRequisiti\nAlmeno tre anni di esperienza nel customer success o nella gestione dei clienti. ${r}`,
    german: "tedesco", english: "inglese", french: "francese",
    required: (s) => `${cap(s)} obbligatorio.`, preferred: (s) => `${cap(s)} gradito.`, and: "e", or: "o",
  };

export const bilingual = (englishRequirement: string, counterpart: Counterpart, counterpartRequirement: string) =>
  `${english(englishRequirement)}\n\n${counterpart.text(counterpartRequirement)}`;
