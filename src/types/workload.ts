import type { z } from "zod";
import type { workloadLineSchema, workloadInputSchema } from "../lib/schemas";

export type WorkloadLine = z.infer<typeof workloadLineSchema>;
export type WorkloadInput = z.infer<typeof workloadInputSchema>;
