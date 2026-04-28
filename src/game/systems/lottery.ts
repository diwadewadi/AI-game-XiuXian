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

function grantReward(
  state: GameData,
  reward: GeneratedContent,
  discoveryState: DiscoveryState,
  poolId: LotteryPoolId,
  cost: number,
): { state: GameData; result: DrawResult } {
  let nextState = state;
  let finalDiscoveryState = discoveryState;
  let compensationSpiritStones = 0;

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
    } else {
      nextState = {
        ...state,
        inventory: {
          ...state.inventory,
          ownedTechniqueIds: [...state.inventory.ownedTechniqueIds, reward.id],
        },
      };
    }
  }

  if (reward.type === "material") {
    nextState = {
      ...state,
      inventory: {
        ...state.inventory,
        materialCounts: {
          ...state.inventory.materialCounts,
          [reward.id]: (state.inventory.materialCounts[reward.id] ?? 0) + 1,
        },
      },
    };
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

  if (finalDiscoveryState === "duplicate" && reward.type !== "material") {
    compensationSpiritStones = Math.floor(cost * 0.2);
    nextState = {
      ...nextState,
      player: {
        ...nextState.player,
        spiritStones: nextState.player.spiritStones + compensationSpiritStones,
      },
    };
  }

  const label =
    finalDiscoveryState === "new"
      ? "新发现"
      : finalDiscoveryState === "known"
        ? "已知机缘"
        : "重复获得";
  const message = `${label}：${reward.name}${
    compensationSpiritStones > 0 ? `，转化补偿 ${compensationSpiritStones} 灵石` : ""
  }。`;

  return {
    state: nextState,
    result: {
      reward,
      discoveryState: finalDiscoveryState,
      poolId,
      cost,
      compensationSpiritStones,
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
