import { z } from "zod";
import { MODELS } from "./models";

const validModelIds = MODELS.map((m) => m.id) as [string, ...string[]];

export const taskTypeSchema = z.enum([
  "chat",
  "classification_extraction",
  "summarisation",
  "code_generation",
  "rag_qa",
  "agentic_multistep",
]);

export const qualityRequirementSchema = z.enum([
  "frontier",
  "good_enough",
  "cheapest",
]);

export const workloadLineSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1, "Label is required").max(80),
  currentModelId: z.enum(validModelIds),
  requestsPerMonth: z.number().int().min(1).max(1_000_000_000),
  avgInputTokens: z.number().int().min(1).max(1_000_000),
  avgOutputTokens: z.number().int().min(1).max(1_000_000),
  taskType: taskTypeSchema,
  qualityRequirement: qualityRequirementSchema,
  repeatedPrefixShare: z.number().min(0).max(1),
  batchableShare: z.number().min(0).max(1),
  /** Field names that were guessed/inferred by the LLM (e.g. ["avgInputTokens", "avgOutputTokens"]) */
  inferredFields: z.array(z.string()).optional(),
});

export const intakeResponseSchema = z.object({
  lines: z.array(workloadLineSchema).min(1).max(10),
  notes: z.string().max(300).optional(),
});

export type ValidatedWorkloadLine = z.infer<typeof workloadLineSchema>;
export type ValidatedIntakeResponse = z.infer<typeof intakeResponseSchema>;

export function validateIntakePayload(raw: unknown) {
  return intakeResponseSchema.safeParse(raw);
}