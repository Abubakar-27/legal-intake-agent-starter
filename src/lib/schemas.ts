import { z } from "zod";

export const IntakeRequestSchema = z.object({
  description: z
    .string()
    .trim()
    .min(10, "description must contain at least 10 characters"),
  jurisdiction: z
    .string()
    .trim()
    .min(2, "jurisdiction is required"),
});

export const ExtractedFactsSchema = z.object({
  incidentType: z.string(),
  incidentDate: z.string(),
  jurisdiction: z.string(),
  location: z.string(),
  parties: z.array(z.string()),
  injuries: z.array(z.string()),
  treatment: z.array(z.string()),
  liabilitySignals: z.array(z.string()),
  damages: z.array(z.string()),
  evidencePresent: z.array(z.string()),
  missingEvidence: z.array(z.string()),
  deadlines: z.array(z.string()),
  summary: z.string(),
});

export const ViabilitySchema = z.object({
  score: z.number().int().min(1).max(100),
  rating: z.enum(["LOW", "MEDIUM", "HIGH"]),
  rationale: z.string(),
  positiveFactors: z.array(z.string()),
  riskFactors: z.array(z.string()),
  recommendedActions: z.array(z.string()),
});

export const CaseBriefSchema = z.object({
  facts: ExtractedFactsSchema,
  viability: ViabilitySchema,
  markdown: z.string(),
  mode: z.enum(["mock", "live", "fallback"]),
  promptVersion: z.string(),
  generatedAt: z.string(),
});

export type IntakeInput = z.infer<typeof IntakeRequestSchema>;
export type ExtractedFacts = z.infer<typeof ExtractedFactsSchema>;
export type Viability = z.infer<typeof ViabilitySchema>;
export type CaseBrief = z.infer<typeof CaseBriefSchema>;
