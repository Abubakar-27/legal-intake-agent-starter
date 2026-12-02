import type { ExtractedFacts, IntakeInput, Viability } from "./schemas";

const INCIDENT_TYPES: Array<[RegExp, string]> = [
  [/rear[- ]?end|car accident|motor vehicle|collision/i, "Motor vehicle collision"],
  [/slip and fall|premises|wet floor|unsafe floor/i, "Premises / slip and fall"],
  [/workplace|work injury|construction site/i, "Workplace injury"],
  [/medical malpractice|surgery|doctor error/i, "Medical malpractice"],
  [/product liability|defective product|recall/i, "Product liability"],
  [/dog bite|animal attack/i, "Dog bite / animal attack"],
];

const INJURY_TERMS = [
  "back pain",
  "neck pain",
  "whiplash",
  "concussion",
  "fracture",
  "broken bone",
  "laceration",
  "burn",
  "head injury",
  "spine injury",
  "soft tissue injury",
];

const TREATMENT_TERMS = [
  "emergency room",
  "urgent care",
  "hospital",
  "doctor",
  "physician",
  "surgery",
  "physical therapy",
  "chiropractor",
  "mri",
  "x-ray",
];

const EVIDENCE_PATTERNS: Array<[string, RegExp]> = [
  ["Police/incident report", /police report|incident report|accident report/i],
  ["Medical records", /medical record|medical bill|hospital record|treatment record/i],
  ["Photos or video", /photo|picture|video|dashcam/i],
  ["Witness statement", /witness|eye witness/i],
  ["Insurance correspondence", /insurance|adjuster|claim number/i],
  ["Proof of lost wages", /lost wage|time off work|paycheck/i],
];

const LIABILITY_PATTERNS: Array<[string, RegExp]> = [
  ["Rear-end collision", /rear[- ]?end/i],
  ["Traffic signal violation", /red light/i],
  ["Admission of fault", /admitted fault/i],
  ["Fault stated", /at fault/i],
  ["Negligence language", /negligen/i],
  ["Hazard/spill", /spill/i],
  ["Defective product", /defective/i],
  ["Unsafe condition", /unsafe/i],
];

const DAMAGE_PATTERNS: Array<[string, RegExp]> = [
  ["Medical bills", /medical bill/i],
  ["Lost wages", /lost wage/i],
  ["Property damage", /property damage/i],
  ["Pain and suffering", /pain and suffering/i],
  ["Therapy costs", /therapy/i],
  ["Hospital bills", /hospital bill/i],
];

function collectMatches(text: string, terms: string[]): string[] {
  return terms.filter((term) => text.includes(term.toLowerCase()));
}

function collectByPattern(
  text: string,
  patterns: Array<[string, RegExp]>,
): string[] {
  return patterns.filter(([, pattern]) => pattern.test(text)).map(([label]) => label);
}

function evidenceMentioned(text: string, pattern: RegExp): boolean {
  const match = text.match(pattern);
  if (!match || match.index === undefined) return false;
  const preceding = text.slice(Math.max(0, match.index - 48), match.index);
  return !/\b(no|not|without|never|missing|lack|lacks|lacking|dont|don't|didnt|didn't|havent|haven't|hasnt|hasn't)\b/i.test(
    preceding,
  );
}

function findDate(text: string): string {
  const match = text.match(
    /\b(\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}\/\d{4}|(?:january|february|march|april|may|june|july|august|september|october|november|december)\s+\d{1,2},?\s+\d{4})\b/i,
  );
  return match ? match[1] : "";
}

function findLocation(text: string): string {
  const match = text.match(
    /\bin\s+([A-Z][A-Za-z]+(?:\s+(?:[A-Z][A-Za-z]+|USA)){0,2})(?=\s*(?:,|\bon\b|\bat\b|\bwhile\b|\.|$))/,
  );
  return match ? match[1].trim() : "Not specified";
}

export function extractFactsLocally(input: IntakeInput): ExtractedFacts {
  const text = input.description.toLowerCase();
  const matchedType = INCIDENT_TYPES.find(([pattern]) => pattern.test(text));
  const evidencePresent = EVIDENCE_PATTERNS.filter(([, pattern]) =>
    evidenceMentioned(text, pattern),
  ).map(([name]) => name);
  const missingEvidence = EVIDENCE_PATTERNS.filter(
    ([, pattern]) => !evidenceMentioned(text, pattern),
  ).map(([name]) => name);

  const parties = ["Claimant"];
  const namedParty = input.description.match(/\bby\s+([A-Z][a-z]+(?:\s+[A-Z][a-z]+)?)\b/);
  if (namedParty) parties.push(namedParty[1]);
  parties.push("Opposing party (unspecified)");

  return {
    incidentType: matchedType ? matchedType[1] : "General injury claim",
    incidentDate: findDate(input.description),
    jurisdiction: input.jurisdiction,
    location: findLocation(input.description),
    parties,
    injuries: collectMatches(text, INJURY_TERMS),
    treatment: collectMatches(text, TREATMENT_TERMS),
    liabilitySignals: collectByPattern(text, LIABILITY_PATTERNS),
    damages: collectByPattern(text, DAMAGE_PATTERNS),
    evidencePresent,
    missingEvidence,
    deadlines: [`Confirm the applicable filing deadline in ${input.jurisdiction}`],
    summary: input.description.slice(0, 280),
  };
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(value)));
}

function ratingFor(score: number): Viability["rating"] {
  if (score >= 75) return "HIGH";
  if (score >= 45) return "MEDIUM";
  return "LOW";
}

export function scoreLocally(facts: ExtractedFacts, input: IntakeInput): Viability {
  let score = 40;

  if (facts.jurisdiction.trim()) score += 4;
  if (facts.incidentDate) score += 10;
  if (facts.incidentType !== "General injury claim") score += 6;
  if (facts.injuries.length > 0) score += 9;
  if (facts.treatment.length > 0) score += 8;
  if (facts.liabilitySignals.length > 0) score += 10;
  if (facts.damages.length > 0) score += 6;
  if (facts.evidencePresent.includes("Police/incident report")) score += 6;
  if (facts.evidencePresent.includes("Medical records")) score += 5;
  if (facts.evidencePresent.includes("Photos or video")) score += 4;
  score -= Math.min(30, facts.missingEvidence.length * 5);

  const normalized = clamp(score, 1, 100);
  const positiveFactors = [
    facts.incidentType !== "General injury claim" ? `Incident type: ${facts.incidentType}` : "",
    facts.incidentDate ? `Incident date stated: ${facts.incidentDate}` : "",
    facts.injuries.length ? `Injuries noted: ${facts.injuries.join(", ")}` : "",
    facts.treatment.length ? `Treatment noted: ${facts.treatment.join(", ")}` : "",
    facts.liabilitySignals.length
      ? `Liability signals: ${facts.liabilitySignals.join(", ")}`
      : "",
    ...facts.evidencePresent.map((item) => `Evidence available: ${item}`),
  ].filter(Boolean);

  const riskFactors = facts.missingEvidence.map((item) => `Missing: ${item}`);
  if (!facts.incidentDate) riskFactors.push("Incident date not stated");
  if (!facts.jurisdiction.trim()) riskFactors.push("Jurisdiction not stated");

  const recommendedActions = [
    ...facts.missingEvidence.map((item) => `Collect ${item.toLowerCase()} before attorney review.`),
    "Confirm the incident date, location, and jurisdiction with the client.",
    "Document all treatment and out-of-pocket losses.",
    "Have a qualified attorney review the complete file before any action.",
  ];

  return {
    score: normalized,
    rating: ratingFor(normalized),
    rationale: `Deterministic pre-screen score for ${input.jurisdiction}: ${normalized}/100. ${positiveFactors.length} positive signal(s) and ${riskFactors.length} risk/missing-evidence flag(s) detected.`,
    positiveFactors: positiveFactors.slice(0, 8),
    riskFactors: riskFactors.slice(0, 10),
    recommendedActions: recommendedActions.slice(0, 8),
  };
}
