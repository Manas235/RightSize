import { z } from "zod";
import {
  providerSchema,
  qualityRequirementSchema,
  taskTypeSchema,
} from "./schemas";

const nullableText = z.string().trim().min(1).max(120).nullable();

export const workloadIntakeRequestSchema = z.object({
  description: z.string().trim().min(10).max(2000),
}).strict();

export const workloadIntakeSuggestionSchema = z.object({
  workloadName: nullableText,
  currentProvider: providerSchema.nullable(),
  currentModel: z.string().trim().min(1).max(160).nullable(),
  monthlyRequests: z.number().finite().int().min(0).max(1_000_000_000).nullable(),
  averageInputTokens: z.number().finite().int().min(0).max(10_000_000).nullable(),
  averageOutputTokens: z.number().finite().int().min(0).max(10_000_000).nullable(),
  taskType: taskTypeSchema.nullable(),
  qualityRequirement: qualityRequirementSchema.nullable(),
  repeatedPromptPrefixPercentage: z.number().finite().min(0).max(100).nullable(),
  batchableRequestPercentage: z.number().finite().min(0).max(100).nullable(),
  notes: z.array(z.string().trim().min(1).max(300)).max(8),
}).strict();

export type WorkloadIntakeSuggestion = z.infer<
  typeof workloadIntakeSuggestionSchema
>;
