import {
  FACT_EXTRACTION_SYSTEM_PROMPT,
  FACT_EXTRACTION_USER_TEMPLATE,
  PROMPT_VERSION,
  VIABILITY_SCORING_SYSTEM_PROMPT,
  VIABILITY_SCORING_USER_TEMPLATE,
} from "../../prompts/intake_scorer";
import { extractFactsLocally, scoreLocally } from "./deterministic";
import { createLlmClient, loadLlmConfig, type LlmClient, type LlmMode } from "./llm";
import {
  CaseBriefSchema,
  ExtractedFactsSchema,
  IntakeRequestSchema,
  ViabilitySchema,
  type CaseBrief,
  type ExtractedFacts,
  type IntakeInput,
  type Viability,
} from "./schemas";

type JsonRecord = Record<string, unknown>;

export type RunOptions = {
  mode?: LlmMode;
  client?: LlmClient;
};

function parseJsonResponse(raw: string): JsonRecord {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/```$/, "")
    .trim();
  const start = cleaned.indexOf("{");
  const end = cleaned.lastIndexOf("}");
  if (start === -1 || end <= start) return {};
  try {
    const value: unknown = JSON.parse(cleaned.slice(start, end + 1));
    return value && typeof value === "object" ? (value as JsonRecord) : {};
  } catch {
    return {};
  }
}

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" && value.trim() ? value.trim() : fallback;
}

function asStringArray(value: unknown, fallback: string[] = []): string[] {
  if (!Array.isArray(value)) return [...fallback];
  const strings = value.filter((item): item is string => typeof item === "string" && !!item.trim());
  return strings.length ? strings.map((item) => item.trim()) : [...fallback];
}

function clampScore(value: unknown, fallback: number): number {
  const numeric = Number(value);
  if (!Number.isFinite(numeric)) return fallback;
  return Math.max(1, Math.min(100, Math.round(numeric)));
}

function ratingFor(score: number): Viability["rating"] {
  if (score >= 75) return "HIGH";
  if (score >= 45) return "MEDIUM";
  return "LOW";
}

function normalizeFacts(
  raw: JsonRecord,
  fallback: ExtractedFacts,
  input: IntakeInput,
): ExtractedFacts {
  return ExtractedFactsSchema.parse({
    incidentType: asString(raw.incidentType, fallback.incidentType),
    incidentDate: asString(raw.incidentDate, fallback.incidentDate),
    jurisdiction: asString(raw.jurisdiction, input.jurisdiction),
    location: asString(raw.location, fallback.location),
    parties: asStringArray(raw.parties, fallback.parties),
    injuries: asStringArray(raw.injuries, fallback.injuries),
    treatment: asStringArray(raw.treatment, fallback.treatment),
    liabilitySignals: asStringArray(raw.liabilitySignals, fallback.liabilitySignals),
    damages: asStringArray(raw.damages, fallback.damages),
    evidencePresent: asStringArray(raw.evidencePresent, fallback.evidencePresent),
    missingEvidence: asStringArray(raw.missingEvidence, fallback.missingEvidence),
    deadlines: asStringArray(raw.deadlines, fallback.deadlines),
    summary: asString(raw.summary, fallback.summary),
  });
}

function normalizeViability(raw: JsonRecord, fallback: Viability): Viability {
  const score = clampScore(raw.score ?? raw.viabilityScore, fallback.score);
  const declaredRating =
    raw.rating === "LOW" || raw.rating === "MEDIUM" || raw.rating === "HIGH"
      ? raw.rating
      : ratingFor(score);

  return ViabilitySchema.parse({
    score,
    rating: declaredRating,
    rationale: asString(raw.rationale, fallback.rationale),
    positiveFactors: asStringArray(raw.positiveFactors, fallback.positiveFactors),
    riskFactors: asStringArray(raw.riskFactors, fallback.riskFactors),
    recommendedActions: asStringArray(raw.recommendedActions, fallback.recommendedActions),
  });
}

function escapeMarkdownCell(value: string): string {
  return value.replace(/\|/g, "\\|").replace(/\s*\n\s*/g, "<br>");
}

function bullets(items: string[], emptyLabel = "None reported"): string {
  if (!items.length) return `- ${emptyLabel}`;
  return items.map((item) => `- ${escapeMarkdownCell(item)}`).join("\n");
}

function buildMarkdownBrief(args: {
  facts: ExtractedFacts;
  viability: Viability;
  input: IntakeInput;
  mode: CaseBrief["mode"];
}): string {
  const { facts, viability, input, mode } = args;
  const factRows: Array<[string, string]> = [
    ["Incident type", facts.incidentType],
    ["Incident date", facts.incidentDate || "Not stated"],
    ["Jurisdiction", facts.jurisdiction],
    ["Location", facts.location],
    ["Parties", facts.parties.join(", ") || "Not stated"],
    ["Injuries", facts.injuries.join(", ") || "Not stated"],
    ["Treatment", facts.treatment.join(", ") || "Not stated"],
  ];

  return `# Legal Intake Case Brief

Generated: ${new Date().toISOString()}
Mode: ${mode}
Prompt version: ${PROMPT_VERSION}

> This is an automated intake pre-screen, not legal advice. A qualified attorney must review the complete file.

## Executive Summary

${facts.summary || input.description.slice(0, 280)}

## Extracted Facts

| Field | Value |
| --- | --- |
${factRows.map(([label, value]) => `| ${label} | ${escapeMarkdownCell(value)} |`).join("\n")}

## Viability Score

**${viability.score}/100 — ${viability.rating}**

${viability.rationale}

### Positive Signals

${bullets(viability.positiveFactors, "No positive signals extracted")}

### Risk / Missing Evidence Flags

${bullets(viability.riskFactors, "No risk flags extracted")}

### Evidence Still Needed

${bullets(facts.missingEvidence, "No missing-evidence flags")}

### Recommended Actions

${bullets(viability.recommendedActions, "No recommendations produced")}

## Deadlines to Verify

${bullets(facts.deadlines, "No deadlines supplied")}
`;
}

export async function runIntakeAgent(
  rawInput: IntakeInput,
  options: RunOptions = {},
): Promise<CaseBrief> {
  const input = IntakeRequestSchema.parse(rawInput);
  const config = loadLlmConfig();
  const mode = options.mode ?? config.mode;
  const client = options.client ?? createLlmClient({ ...config, mode });

  const localFacts = extractFactsLocally(input);
  let facts = localFacts;
  let viability = scoreLocally(localFacts, input);
  let usedFallback = false;

  if (mode === "live") {
    try {
      const raw = await client.complete({
        system: FACT_EXTRACTION_SYSTEM_PROMPT,
        user: FACT_EXTRACTION_USER_TEMPLATE(input),
        temperature: 0,
        maxTokens: 1200,
      });
      facts = normalizeFacts(parseJsonResponse(raw), localFacts, input);
    } catch {
      usedFallback = true;
    }

    try {
      const raw = await client.complete({
        system: VIABILITY_SCORING_SYSTEM_PROMPT,
        user: VIABILITY_SCORING_USER_TEMPLATE({
          ...input,
          facts: facts as unknown as Record<string, unknown>,
        }),
        temperature: 0,
        maxTokens: 900,
      });
      const parsedViability = parseJsonResponse(raw);
      const viabilityPayload = (
        parsedViability.viability && typeof parsedViability.viability === "object"
          ? parsedViability.viability
          : parsedViability
      ) as JsonRecord;
      viability = normalizeViability(viabilityPayload, scoreLocally(facts, input));
    } catch {
      viability = scoreLocally(facts, input);
      usedFallback = true;
    }
  }

  const outputMode: CaseBrief["mode"] =
    mode === "mock" ? "mock" : usedFallback ? "fallback" : "live";
  const brief = CaseBriefSchema.parse({
    facts,
    viability,
    markdown: buildMarkdownBrief({ facts, viability, input, mode: outputMode }),
    mode: outputMode,
    promptVersion: PROMPT_VERSION,
    generatedAt: new Date().toISOString(),
  });

  return brief;
}
