import modelsCatalogue from "../data/models.json";
import type { WorkloadIntakeSuggestion } from "./workload-intake-schema";

type CatalogueModel = {
  id: string;
  provider: string;
  lifecycle: string;
};

export function verifySuggestedProductionModel(
  suggestion: WorkloadIntakeSuggestion,
  models: readonly CatalogueModel[] = modelsCatalogue.models,
): WorkloadIntakeSuggestion {
  if (!suggestion.currentModel) return suggestion;

  const selectedModel = models.find((model) => model.id === suggestion.currentModel);
  if (
    selectedModel &&
    selectedModel.lifecycle === "production" &&
    selectedModel.provider === suggestion.currentProvider
  ) {
    return suggestion;
  }

  return {
    ...suggestion,
    currentProvider: null,
    currentModel: null,
    notes: [
      ...suggestion.notes,
      "The model suggestion did not match a verified production catalogue entry; select a provider and model manually.",
    ].slice(0, 8),
  };
}
