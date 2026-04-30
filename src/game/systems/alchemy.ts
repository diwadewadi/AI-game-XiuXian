import type { ActiveEffect, GameActionResult, GameData, PillRecipe } from "../state/gameTypes";
import { getRecipeSuccessRate } from "./progression/contentProgression";
import { randomInt, rollPercent } from "./random";

export function getPermanentPillEffectValue(recipe: PillRecipe): number {
  return Math.max(1, Math.round(recipe.result.effectValue / 10));
}

export function canBrew(state: GameData, recipe: PillRecipe): boolean {
  return recipe.ingredients.every(
    (ingredient) => (state.inventory.materialCounts[ingredient.id] ?? 0) >= ingredient.count,
  );
}

export function consumeRecipeMaterials(state: GameData, recipe: PillRecipe): GameData {
  const materialCounts = { ...state.inventory.materialCounts };
  for (const ingredient of recipe.ingredients) {
    const nextCount = (materialCounts[ingredient.id] ?? 0) - ingredient.count;
    if (nextCount > 0) materialCounts[ingredient.id] = nextCount;
    else delete materialCounts[ingredient.id];
  }

  return {
    ...state,
    inventory: {
      ...state.inventory,
      materialCounts,
    },
  };
}

export function resolvePreparedPill(state: GameData, recipe: PillRecipe): GameActionResult {
  if (!rollPercent(getRecipeSuccessRate(recipe))) {
    const residue = randomInt(3, 8);
    return {
      state: {
        ...state,
        player: {
          ...state.player,
          spiritStones: state.player.spiritStones + residue,
        },
      },
      message: `炼丹失败，只卖出残丹换得 ${residue} 灵石。`,
    };
  }

  const greatSuccess = rollPercent(10);
  const effectValue = getPermanentPillEffectValue(recipe);
  const activeEffect: ActiveEffect = {
    id: `${recipe.id}_${Date.now()}`,
    sourceName: recipe.result.name,
    effectType: recipe.result.effectType,
    effectValue: greatSuccess ? Math.max(1, Math.round(effectValue * 1.2)) : effectValue,
    remainingCultivations: 0,
    isPermanent: true,
  };

  return {
    state: {
      ...state,
      activeEffects: [...state.activeEffects, activeEffect],
    },
    message: `${greatSuccess ? "大成功！" : ""}炼成${recipe.result.name}，永久获得 ${activeEffect.effectValue}% ${
      activeEffect.effectType === "cultivationSpeed" ? "修炼速度" : "灵石获取"
    }加成。`,
  };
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

  return resolvePreparedPill(consumeRecipeMaterials(state, recipe), recipe);
}
