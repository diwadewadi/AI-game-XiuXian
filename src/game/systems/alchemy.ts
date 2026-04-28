import type { EffectType, GameActionResult, GameData, PillRecipe } from "../state/gameTypes";
import { rollPercent } from "./random";

export const effectTypeLabels: Record<EffectType, string> = {
  cultivationSpeed: "修为收益",
  alchemySuccess: "炼丹成功率",
  breakthroughChance: "突破成功率",
  materialDiscount: "材料价格",
  techniqueDiscount: "功法升级费用",
  recipeDiscount: "丹方升级费用",
};

function getIngredientNeeds(recipe: PillRecipe): Record<string, number> {
  return recipe.ingredients.reduce<Record<string, number>>((needs, ingredient) => {
    needs[ingredient.id] = (needs[ingredient.id] ?? 0) + ingredient.count;
    return needs;
  }, {});
}

function canBrew(state: GameData, recipe: PillRecipe): boolean {
  const needs = getIngredientNeeds(recipe);
  return Object.entries(needs).every(
    ([id, count]) => (state.inventory.materialCounts[id] ?? 0) >= count,
  );
}

function getRecipeLevel(state: GameData, recipeId: string): number {
  return state.inventory.recipeLevels[recipeId] ?? 1;
}

export function getEffectiveRecipeSuccessRate(state: GameData, recipe: PillRecipe): number {
  const recipeLevel = getRecipeLevel(state, recipe.id);
  const permanentBonus = state.permanentEffects.alchemySuccess ?? 0;
  return Math.min(98, recipe.successRate + (recipeLevel - 1) * 2 + permanentBonus);
}

export function brewPill(state: GameData, recipeId: string): GameActionResult {
  const recipe = state.generatedContent.find(
    (content): content is PillRecipe => content.id === recipeId && content.type === "pill_recipe",
  );

  if (!recipe || !state.inventory.recipeIds.includes(recipeId)) {
    return { state, message: "还没有掌握这个丹方。" };
  }

  if (!canBrew(state, recipe)) {
    return { state, message: "材料不足，无法炼丹。" };
  }

  const materialCounts = { ...state.inventory.materialCounts };
  const needs = getIngredientNeeds(recipe);
  for (const [id, count] of Object.entries(needs)) {
    materialCounts[id] = (materialCounts[id] ?? 0) - count;
  }

  const baseState: GameData = {
    ...state,
    inventory: {
      ...state.inventory,
      materialCounts,
    },
  };

  const successRate = getEffectiveRecipeSuccessRate(state, recipe);
  if (!rollPercent(successRate)) {
    return {
      state: baseState,
      message: `炼丹失败，材料已经消耗。当前成功率 ${successRate.toFixed(0)}%。`,
    };
  }

  const pillCount = state.consumedPills[recipe.result.name] ?? 0;
  const recipeLevel = getRecipeLevel(state, recipe.id);
  const levelBonus = 1 + Math.floor((recipeLevel - 1) / 3) * 0.08;
  const actualValue = (recipe.result.effectValue * levelBonus) / Math.sqrt(pillCount + 1);
  const effectType = recipe.result.effectType;
  const nextPermanentEffects = {
    ...baseState.permanentEffects,
    [effectType]: (baseState.permanentEffects[effectType] ?? 0) + actualValue,
  };

  return {
    state: {
      ...baseState,
      permanentEffects: nextPermanentEffects,
      consumedPills: {
        ...baseState.consumedPills,
        [recipe.result.name]: pillCount + 1,
      },
    },
    message: `炼成${recipe.result.name}，永久${effectTypeLabels[effectType]} ${
      effectType.includes("Discount") ? "-" : "+"
    }${actualValue.toFixed(2)}%。`,
  };
}
