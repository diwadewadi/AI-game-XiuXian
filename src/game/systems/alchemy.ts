import type { ActiveEffect, GameActionResult, GameData, PillRecipe } from "../state/gameTypes";
import { randomInt, rollPercent } from "./random";

export function getPermanentPillEffectValue(recipe: PillRecipe): number {
  return Math.max(1, Math.round(recipe.result.effectValue / 10));
}

function canBrew(state: GameData, recipe: PillRecipe): boolean {
  return recipe.ingredients.every(
    (ingredient) => (state.inventory.materialCounts[ingredient.id] ?? 0) >= ingredient.count,
  );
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
  for (const ingredient of recipe.ingredients) {
    materialCounts[ingredient.id] -= ingredient.count;
  }

  const baseState: GameData = {
    ...state,
    inventory: {
      ...state.inventory,
      materialCounts,
    },
  };

  if (!rollPercent(recipe.successRate)) {
    const residue = randomInt(3, 8);
    return {
      state: {
        ...baseState,
        player: {
          ...baseState.player,
          spiritStones: baseState.player.spiritStones + residue,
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
    effectValue: greatSuccess
      ? Math.max(1, Math.round(effectValue * 1.2))
      : effectValue,
    remainingCultivations: 0,
    isPermanent: true,
  };

  return {
    state: {
      ...baseState,
      activeEffects: [...baseState.activeEffects, activeEffect],
    },
    message: `${greatSuccess ? "大成功！" : ""}炼成${recipe.result.name}，永久获得 ${activeEffect.effectValue}% ${
      activeEffect.effectType === "cultivationSpeed" ? "修炼速度" : "灵石获取"
    }加成。`,
  };
}
