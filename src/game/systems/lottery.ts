import {
  contentTypeLabels,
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
  Rarity,
} from "../state/gameTypes";
import { generateValidatedContent } from "../ai/generateContent";
import { getContentCandidates } from "./contentPool";
import { chooseWeighted, pickOne, rollPercent } from "./random";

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

function boostByTenPercent(value: number): number {
  return Math.max(value + 1, Math.ceil(value * 1.1));
}

function applyDuplicateBonus(content: GeneratedContent): GeneratedContent {
  if (content.type === "technique") {
    return {
      ...content,
      cultivationGain: boostByTenPercent(content.cultivationGain),
      spiritStoneGain: content.spiritStoneGain > 0 ? boostByTenPercent(content.spiritStoneGain) : 0,
    };
  }

  if (content.type === "material") {
    return {
      ...content,
      sellValue: boostByTenPercent(content.sellValue),
    };
  }

  if (content.type === "pill_recipe") {
    return {
      ...content,
      successRate: Math.min(98, boostByTenPercent(content.successRate)),
      result: {
        ...content.result,
        effectValue: boostByTenPercent(content.result.effectValue),
      },
    };
  }

  return {
    ...content,
    stoneGain: boostByTenPercent(content.stoneGain),
  };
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
  let finalReward = reward;
  let duplicateBonusApplied = false;

  if (reward.type === "technique") {
    if (state.inventory.ownedTechniqueIds.includes(reward.id)) {
      finalDiscoveryState = "duplicate";
      finalReward = applyDuplicateBonus(reward);
      nextState = upsertContent(nextState, finalReward);
      duplicateBonusApplied = true;
      nextState = {
        ...nextState,
        inventory: {
          ...nextState.inventory,
          techniqueFragments: {
            ...nextState.inventory.techniqueFragments,
            [reward.id]: (nextState.inventory.techniqueFragments[reward.id] ?? 0) + 1,
          },
        },
      };
    } else {
      nextState = {
        ...state,
        inventory: {
          ...state.inventory,
          ownedTechniqueIds: [...state.inventory.ownedTechniqueIds, reward.id],
          equippedTechniqueIds: state.inventory.equippedTechniqueIds.includes(reward.id)
            ? state.inventory.equippedTechniqueIds
            : [...state.inventory.equippedTechniqueIds, reward.id],
        },
      };
    }
  }

  if (reward.type === "material") {
    const hadMaterial = (state.inventory.materialCounts[reward.id] ?? 0) > 0;
    if (hadMaterial) {
      finalDiscoveryState = "duplicate";
      finalReward = applyDuplicateBonus(reward);
      nextState = upsertContent(nextState, finalReward);
      duplicateBonusApplied = true;
    }

    nextState = {
      ...nextState,
      inventory: {
        ...nextState.inventory,
        materialCounts: {
          ...nextState.inventory.materialCounts,
          [reward.id]: (nextState.inventory.materialCounts[reward.id] ?? 0) + 1,
        },
      },
    };
  }

  if (reward.type === "pill_recipe") {
    if (state.inventory.recipeIds.includes(reward.id)) {
      finalDiscoveryState = "duplicate";
      finalReward = applyDuplicateBonus(reward);
      nextState = upsertContent(nextState, finalReward);
      duplicateBonusApplied = true;
      nextState = {
        ...nextState,
        inventory: {
          ...nextState.inventory,
          recipePages: {
            ...nextState.inventory.recipePages,
            [reward.id]: (nextState.inventory.recipePages[reward.id] ?? 0) + 1,
          },
        },
      };
    } else {
      nextState = {
        ...state,
        inventory: {
          ...state.inventory,
          recipeIds: [...state.inventory.recipeIds, reward.id],
        },
      };
    }
  }

  const label =
    finalDiscoveryState === "new"
      ? "新发现"
      : finalDiscoveryState === "known"
        ? "已知机缘"
        : "重复获得";
  const message = `${label}：${finalReward.name}${
    duplicateBonusApplied ? "，重复感悟使它获得 10% 加成" : ""
  }。`;

  return {
    state: nextState,
    result: {
      reward: finalReward,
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
): Promise<GameActionResult> {
  const pool = lotteryPools[poolId];
  const rarity = chooseWeighted<Rarity>(rarityWeights);
  const contentType = pool.contentType;
  const candidates = getContentCandidates(state, contentType, rarity);
  const newChance = getNewDiscoveryChance(candidates.length);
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
  const granted = grantReward(nextState, drawnReward, discoveryState, poolId, pool.cost);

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

  if (state.player.spiritStones < pool.cost) {
    return { state, message: `灵石不足，${pool.name}需要 ${pool.cost} 灵石。` };
  }

  const paidState: GameData = {
    ...state,
    drawCount: state.drawCount + 1,
    player: {
      ...state.player,
      spiritStones: state.player.spiritStones - pool.cost,
    },
  };

  return drawOneFromPaidState(paidState, poolId);
}
