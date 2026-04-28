import {
  contentTypeLabels,
  getLotteryCost,
  getNewDiscoveryChance,
  lotteryPools,
  rarityLabels,
  rarityWeights,
} from "../content/balance";
import type {
  DiscoveryState,
  DrawResult,
  GameActionResult,
  GameData,
  GeneratedContent,
  LotteryPoolId,
  Material,
  Rarity,
} from "../state/gameTypes";
import { generateValidatedContent } from "../ai/generateContent";
import { getContentCandidates } from "./contentPool";
import { chooseWeighted, pickOne, randomInt, rollPercent } from "./random";

function markDrawn(content: GeneratedContent): GeneratedContent {
  return {
    ...content,
    timesDrawn: content.timesDrawn + 1,
  } as GeneratedContent;
}

function upsertContent(state: GameData, content: GeneratedContent): GameData {
  const generatedContent = state.generatedContent.map((item) =>
    item.id === content.id ? content : item,
  );

  if (!generatedContent.some((item) => item.id === content.id)) {
    generatedContent.push(content);
  }

  return {
    ...state,
    generatedContent,
  };
}

function getMaterialSampleCount(material: Material): number {
  if (material.rarity === "common") return randomInt(3, 5);
  if (material.rarity === "uncommon") return randomInt(2, 3);
  if (material.rarity === "rare") return randomInt(1, 2);
  return 1;
}

export function getCurrentLotteryCost(state: GameData, poolId: LotteryPoolId): number {
  return getLotteryCost(state.player.realm, poolId, state.poolDrawCounts[poolId] ?? 0);
}

function grantReward(
  state: GameData,
  reward: GeneratedContent,
  discoveryState: DiscoveryState,
  poolId: LotteryPoolId,
  cost: number,
): { state: GameData; result: DrawResult } {
  let nextState = state;
  let finalDiscoveryState = discoveryState;
  let extraMessage = "";

  if (reward.type === "technique") {
    if (state.inventory.ownedTechniqueIds.includes(reward.id)) {
      finalDiscoveryState = "duplicate";
      nextState = {
        ...state,
        inventory: {
          ...state.inventory,
          techniqueFragments: {
            ...state.inventory.techniqueFragments,
            [reward.id]: (state.inventory.techniqueFragments[reward.id] ?? 0) + 1,
          },
        },
      };
      extraMessage = "，转化为功法感悟";
    } else {
      nextState = {
        ...state,
        inventory: {
          ...state.inventory,
          ownedTechniqueIds: [...state.inventory.ownedTechniqueIds, reward.id],
          equippedTechniqueIds: state.inventory.equippedTechniqueIds.includes(reward.id)
            ? state.inventory.equippedTechniqueIds
            : [...state.inventory.equippedTechniqueIds, reward.id],
          techniqueLevels: {
            ...state.inventory.techniqueLevels,
            [reward.id]: 1,
          },
        },
      };
    }
  }

  if (reward.type === "material") {
    const alreadyDiscovered = state.inventory.discoveredMaterialIds.includes(reward.id);
    if (alreadyDiscovered) finalDiscoveryState = "duplicate";
    const sampleCount = alreadyDiscovered ? 1 : getMaterialSampleCount(reward);
    nextState = {
      ...state,
      inventory: {
        ...state.inventory,
        discoveredMaterialIds: alreadyDiscovered
          ? state.inventory.discoveredMaterialIds
          : [...state.inventory.discoveredMaterialIds, reward.id],
        materialCounts: {
          ...state.inventory.materialCounts,
          [reward.id]: (state.inventory.materialCounts[reward.id] ?? 0) + sampleCount,
        },
      },
    };
    extraMessage = alreadyDiscovered ? "，获得少量样品" : `，获得样品 x${sampleCount}`;
  }

  if (reward.type === "pill_recipe") {
    if (state.inventory.recipeIds.includes(reward.id)) {
      finalDiscoveryState = "duplicate";
      nextState = {
        ...state,
        inventory: {
          ...state.inventory,
          recipePages: {
            ...state.inventory.recipePages,
            [reward.id]: (state.inventory.recipePages[reward.id] ?? 0) + 1,
          },
        },
      };
      extraMessage = "，转化为丹方心得";
    } else {
      nextState = {
        ...state,
        inventory: {
          ...state.inventory,
          recipeIds: [...state.inventory.recipeIds, reward.id],
          recipeLevels: {
            ...state.inventory.recipeLevels,
            [reward.id]: 1,
          },
        },
      };
    }
  }

  if (reward.type === "spirit_vein") {
    if (state.inventory.spiritVeinIds.includes(reward.id)) {
      finalDiscoveryState = "duplicate";
      nextState = {
        ...state,
        inventory: {
          ...state.inventory,
          spiritVeinLevels: {
            ...state.inventory.spiritVeinLevels,
            [reward.id]: (state.inventory.spiritVeinLevels[reward.id] ?? 1) + 1,
          },
        },
      };
      extraMessage = "，灵脉等级 +1";
    } else {
      nextState = {
        ...state,
        inventory: {
          ...state.inventory,
          spiritVeinIds: [...state.inventory.spiritVeinIds, reward.id],
          spiritVeinLevels: {
            ...state.inventory.spiritVeinLevels,
            [reward.id]: 1,
          },
        },
      };
    }
  }

  const label =
    finalDiscoveryState === "new"
      ? "新发现"
      : finalDiscoveryState === "known"
        ? "已知机缘"
        : "重复感悟";
  const message = `${label}：${reward.name}${extraMessage}。`;

  return {
    state: nextState,
    result: {
      reward,
      discoveryState: finalDiscoveryState,
      poolId,
      cost,
      message,
    },
  };
}

async function drawOneFromPaidState(
  state: GameData,
  poolId: LotteryPoolId,
  cost: number,
): Promise<GameActionResult> {
  const pool = lotteryPools[poolId];
  const rarity = chooseWeighted<Rarity>(rarityWeights);
  const contentType = pool.contentType;
  const candidates = getContentCandidates(state, contentType, rarity);
  const newChance = poolId === "spirit_vein" ? 45 : getNewDiscoveryChance(candidates.length);
  const shouldDiscover = rollPercent(newChance);

  let reward: GeneratedContent | undefined;
  let discoveryState: DiscoveryState = "known";
  let nextState = state;

  if (shouldDiscover) {
    const generated = await generateValidatedContent(state, contentType, rarity, candidates.length === 0 ? 3 : 1);
    const fresh = pickOne(generated);

    if (fresh) {
      reward = fresh;
      discoveryState = "new";
      nextState = upsertContent(nextState, fresh);
    }
  }

  if (!reward) {
    reward = pickOne(candidates);
  }

  if (!reward) {
    const fallback = await generateValidatedContent(state, contentType, rarity, 3);
    reward = pickOne(fallback);
    if (reward) {
      discoveryState = "new";
      nextState = upsertContent(nextState, reward);
    }
  }

  if (!reward) {
    return {
      state,
      message: `本次判定为${rarityLabels[rarity]}${contentTypeLabels[contentType]}，但没有可用内容。`,
    };
  }

  const drawnReward = markDrawn(reward);
  nextState = upsertContent(nextState, drawnReward);
  const granted = grantReward(nextState, drawnReward, discoveryState, poolId, cost);

  return {
    state: {
      ...granted.state,
      lastDraw: granted.result,
    },
    message: granted.result.message,
  };
}

export async function drawLottery(
  state: GameData,
  poolId: LotteryPoolId,
): Promise<GameActionResult> {
  const pool = lotteryPools[poolId];
  const cost = getCurrentLotteryCost(state, poolId);

  if (pool.resource === "spiritStones" && state.player.spiritStones < cost) {
    return { state, message: `灵石不足，${pool.name}需要 ${cost} 灵石。` };
  }

  if (pool.resource === "cultivation" && state.player.cultivation < cost) {
    return { state, message: `修为不足，${pool.name}需要 ${cost} 修为。` };
  }

  const paidState: GameData = {
    ...state,
    drawCount: state.drawCount + 1,
    poolDrawCounts: {
      ...state.poolDrawCounts,
      [poolId]: (state.poolDrawCounts[poolId] ?? 0) + 1,
    },
    player: {
      ...state.player,
      spiritStones:
        pool.resource === "spiritStones" ? state.player.spiritStones - cost : state.player.spiritStones,
      cultivation: pool.resource === "cultivation" ? state.player.cultivation - cost : state.player.cultivation,
    },
  };

  return drawOneFromPaidState(paidState, poolId, cost);
}
