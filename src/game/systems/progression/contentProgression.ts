import { rarityBudgetMultiplier } from "../../content/balance";
import type { GeneratedContent, PillRecipe, Rarity, SpiritVein, Technique } from "../../state/gameTypes";

export const duplicateContentExperience = 80;
export const duplicateRecipeUnderstanding = 100;
export const contentUseExperience = 10;
export const maxProgressionLevel = 99;

export function getContentExperienceThreshold(level: number, rarity: Rarity): number {
  return Math.max(1, Math.round(80 * rarityBudgetMultiplier[rarity] * Math.pow(level, 1.45)));
}

export function getDuplicateTechniqueExperience(technique: Technique): number {
  return Math.max(1, Math.ceil(getContentExperienceThreshold(technique.level, technique.rarity) * 0.6));
}

export function getDuplicateSpiritVeinExperience(vein: SpiritVein): number {
  return Math.max(1, Math.ceil(getContentExperienceThreshold(vein.level, vein.rarity) * 0.6));
}

export function getRecipeUnderstandingThreshold(level: number, rarity: Rarity): number {
  return Math.max(1, Math.round(100 * rarityBudgetMultiplier[rarity] * Math.pow(level, 1.35)));
}

export function getDuplicateRecipeUnderstanding(recipe: PillRecipe): number {
  return Math.max(1, Math.ceil(getRecipeUnderstandingThreshold(recipe.understandingLevel, recipe.rarity) * 0.6));
}

export function getContentLevelMultiplier(level: number): number {
  return 1 + (Math.max(1, level) - 1) * 0.5;
}

export function getRecipeUnderstandingMultiplier(level: number): number {
  return 1 + (Math.max(1, level) - 1) * 0.1;
}

export function normalizeProgression(content: GeneratedContent): GeneratedContent {
  if (content.type === "technique") {
    return {
      ...content,
      level: Math.max(1, Math.min(maxProgressionLevel, Math.floor(content.level ?? 1))),
      experience: Math.max(0, Math.floor(content.experience ?? 0)),
    };
  }

  if (content.type === "pill_recipe") {
    return {
      ...content,
      understandingLevel: Math.max(1, Math.min(maxProgressionLevel, Math.floor(content.understandingLevel ?? 1))),
      understanding: Math.max(0, Math.floor(content.understanding ?? 0)),
    };
  }

  if (content.type === "spirit_vein") {
    return {
      ...content,
      level: Math.max(1, Math.min(maxProgressionLevel, Math.floor(content.level ?? 1))),
      experience: Math.max(0, Math.floor(content.experience ?? 0)),
    };
  }

  return content;
}

export function addTechniqueExperience(technique: Technique, amount: number): { content: Technique; levelsGained: number } {
  let level = technique.level;
  let experience = technique.experience + amount;
  let levelsGained = 0;

  while (level < maxProgressionLevel && experience >= getContentExperienceThreshold(level, technique.rarity)) {
    experience -= getContentExperienceThreshold(level, technique.rarity);
    level += 1;
    levelsGained += 1;
  }

  return { content: { ...technique, level, experience }, levelsGained };
}

export function addSpiritVeinExperience(vein: SpiritVein, amount: number): { content: SpiritVein; levelsGained: number } {
  let level = vein.level;
  let experience = vein.experience + amount;
  let levelsGained = 0;

  while (level < maxProgressionLevel && experience >= getContentExperienceThreshold(level, vein.rarity)) {
    experience -= getContentExperienceThreshold(level, vein.rarity);
    level += 1;
    levelsGained += 1;
  }

  return { content: { ...vein, level, experience }, levelsGained };
}

export function addRecipeUnderstanding(recipe: PillRecipe, amount: number): { content: PillRecipe; levelsGained: number } {
  let understandingLevel = recipe.understandingLevel;
  let understanding = recipe.understanding + amount;
  let levelsGained = 0;

  while (
    understandingLevel < maxProgressionLevel &&
    understanding >= getRecipeUnderstandingThreshold(understandingLevel, recipe.rarity)
  ) {
    understanding -= getRecipeUnderstandingThreshold(understandingLevel, recipe.rarity);
    understandingLevel += 1;
    levelsGained += 1;
  }

  return { content: { ...recipe, understandingLevel, understanding }, levelsGained };
}

export function getTechniqueCultivationGain(technique: Technique): number {
  return technique.cultivationGain * getContentLevelMultiplier(technique.level);
}

export function getSpiritVeinStoneGain(vein: SpiritVein): number {
  return vein.stoneGain * getContentLevelMultiplier(vein.level);
}

export function getRecipeSuccessRate(recipe: PillRecipe): number {
  return Math.min(98, recipe.successRate * getRecipeUnderstandingMultiplier(recipe.understandingLevel));
}

export function getProgressionSaleMultiplier(content: GeneratedContent): number {
  if (content.type === "technique" || content.type === "spirit_vein") return getContentLevelMultiplier(content.level);
  if (content.type === "pill_recipe") return getRecipeUnderstandingMultiplier(content.understandingLevel);
  return 1;
}
