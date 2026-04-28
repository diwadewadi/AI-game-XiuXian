import {
  getMaterialBuyPrice,
  getRecipeUpgradeCost,
  getSpiritVeinUpgradeCost,
  getTechniqueUpgradeCost,
} from "../content/balance";
import type { GameActionResult, GameData, Material, PillRecipe, SpiritVein, Technique } from "../state/gameTypes";

export function buyMaterial(state: GameData, materialId: string): GameActionResult {
  const material = state.generatedContent.find(
    (content): content is Material => content.id === materialId && content.type === "material",
  );

  if (!material || !state.inventory.discoveredMaterialIds.includes(materialId)) {
    return { state, message: "还没有发现这种材料。" };
  }

  const discount = state.permanentEffects.materialDiscount ?? 0;
  const price = getMaterialBuyPrice(material.realmRequired, material.rarity, discount);
  if (state.player.spiritStones < price) {
    return { state, message: `灵石不足，购买${material.name}需要 ${price} 灵石。` };
  }

  return {
    state: {
      ...state,
      player: {
        ...state.player,
        spiritStones: state.player.spiritStones - price,
      },
      inventory: {
        ...state.inventory,
        materialCounts: {
          ...state.inventory.materialCounts,
          [materialId]: (state.inventory.materialCounts[materialId] ?? 0) + 1,
        },
      },
    },
    message: `购买${material.name} x1，消耗 ${price} 灵石。`,
  };
}

export function upgradeTechnique(state: GameData, techniqueId: string): GameActionResult {
  const technique = state.generatedContent.find(
    (content): content is Technique => content.id === techniqueId && content.type === "technique",
  );

  if (!technique || !state.inventory.ownedTechniqueIds.includes(techniqueId)) {
    return { state, message: "还没有掌握这个功法。" };
  }

  const level = state.inventory.techniqueLevels[techniqueId] ?? 1;
  const discount = state.permanentEffects.techniqueDiscount ?? 0;
  const cost = getTechniqueUpgradeCost(technique.realmRequired, technique.rarity, level, discount);

  if (state.player.spiritStones < cost) {
    return { state, message: `灵石不足，升级${technique.name}需要 ${cost} 灵石。` };
  }

  return {
    state: {
      ...state,
      player: {
        ...state.player,
        spiritStones: state.player.spiritStones - cost,
      },
      inventory: {
        ...state.inventory,
        techniqueLevels: {
          ...state.inventory.techniqueLevels,
          [techniqueId]: level + 1,
        },
      },
    },
    message: `${technique.name}提升到 Lv${level + 1}，修为收益更高了。`,
  };
}

export function upgradeSpiritVein(state: GameData, veinId: string): GameActionResult {
  const vein = state.generatedContent.find(
    (content): content is SpiritVein => content.id === veinId && content.type === "spirit_vein",
  );

  if (!vein || !state.inventory.spiritVeinIds.includes(veinId)) {
    return { state, message: "还没有掌控这条灵脉。" };
  }

  const level = state.inventory.spiritVeinLevels[veinId] ?? 1;
  const cost = getSpiritVeinUpgradeCost(vein.realmRequired, vein.rarity, level);

  if (state.player.cultivation < cost) {
    return { state, message: `修为不足，升级${vein.name}需要 ${cost} 修为。` };
  }

  return {
    state: {
      ...state,
      player: {
        ...state.player,
        cultivation: state.player.cultivation - cost,
      },
      inventory: {
        ...state.inventory,
        spiritVeinLevels: {
          ...state.inventory.spiritVeinLevels,
          [veinId]: level + 1,
        },
      },
    },
    message: `${vein.name}提升到 Lv${level + 1}，灵石收益更高了。`,
  };
}

export function upgradeRecipe(state: GameData, recipeId: string): GameActionResult {
  const recipe = state.generatedContent.find(
    (content): content is PillRecipe => content.id === recipeId && content.type === "pill_recipe",
  );

  if (!recipe || !state.inventory.recipeIds.includes(recipeId)) {
    return { state, message: "还没有掌握这个丹方。" };
  }

  const level = state.inventory.recipeLevels[recipeId] ?? 1;
  const discount = state.permanentEffects.recipeDiscount ?? 0;
  const cost = getRecipeUpgradeCost(recipe.realmRequired, recipe.rarity, level, discount);

  if (state.player.cultivation < cost) {
    return { state, message: `修为不足，升级${recipe.name}需要 ${cost} 修为。` };
  }

  return {
    state: {
      ...state,
      player: {
        ...state.player,
        cultivation: state.player.cultivation - cost,
      },
      inventory: {
        ...state.inventory,
        recipeLevels: {
          ...state.inventory.recipeLevels,
          [recipeId]: level + 1,
        },
      },
    },
    message: `${recipe.name}提升到 Lv${level + 1}，炼丹更稳定。`,
  };
}
