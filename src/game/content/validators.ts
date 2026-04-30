import type { GeneratedContent } from "../state/gameTypes";
import {
  getMaterialSellValueRange,
  getRecipeRange,
  getSpiritVeinRange,
  getTechniqueBudget,
} from "./balance";
import { generatedContentSchema } from "./schemas";

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function validateAndNormalizeContent(
  raw: unknown,
  existingIds: Set<string>,
): GeneratedContent | null {
  const parsed = generatedContentSchema.safeParse(raw);
  if (!parsed.success) return null;

  const content = structuredClone(parsed.data) as GeneratedContent;

  if (existingIds.has(content.id)) {
    content.id = `${content.id}_${Math.random().toString(36).slice(2, 7)}`;
  }

  content.enabled = true;
  content.source = content.source ?? "ai";
  content.timesDrawn = content.timesDrawn ?? 0;

  if (content.type === "technique") {
    const budget = getTechniqueBudget(content.realmRequired, content.rarity);
    const maxStoneGain = Math.max(0, Math.floor(budget / 4));
    content.spiritStoneGain = Math.floor(clamp(content.spiritStoneGain, 0, maxStoneGain));

    const remainingBudget = Math.max(1, budget - content.spiritStoneGain * 4);
    content.cultivationGain = Math.floor(clamp(content.cultivationGain, 1, remainingBudget));
  }

  if (content.type === "material") {
    const [min, max] = getMaterialSellValueRange(content.realmRequired, content.rarity);
    content.sellValue = Math.floor(clamp(content.sellValue, min, max));
  }

  if (content.type === "pill_recipe") {
    const range = getRecipeRange(content.realmRequired, content.rarity);
    content.successRate = Math.floor(
      clamp(content.successRate, range.successRateMin, range.successRateMax),
    );
    content.result.effectValue = Math.floor(
      clamp(content.result.effectValue, range.effectMin, range.effectMax),
    );
    content.result.durationCultivations = Math.floor(
      clamp(content.result.durationCultivations, range.durationMin, range.durationMax),
    );
    content.ingredients = content.ingredients.slice(0, 4).map((ingredient) => ({
      id: ingredient.id,
      count: Math.floor(clamp(ingredient.count, 1, 5)),
    }));
  }

  if (content.type === "spirit_vein") {
    const range = getSpiritVeinRange(content.realmRequired, content.rarity);
    content.stoneGain = Math.floor(
      clamp(content.stoneGain, range.stoneGainMin, range.stoneGainMax),
    );
    content.cycleSeconds = Math.floor(
      clamp(content.cycleSeconds, range.cycleSecondsMin, range.cycleSecondsMax),
    );
    content.stability = Math.floor(
      clamp(content.stability, range.stabilityMin, range.stabilityMax),
    );
    content.level = Math.floor(clamp(content.level, 1, 9));
  }

  return content;
}
