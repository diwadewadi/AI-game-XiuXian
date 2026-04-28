import { realmConfig, realmOrder } from "../content/balance";
import type { GameActionResult, GameData } from "../state/gameTypes";
import { rollPercent } from "./random";

export function breakthrough(state: GameData): GameActionResult {
  const config = realmConfig[state.player.realm];
  const bonusChance = state.permanentEffects.breakthroughChance ?? 0;

  if (state.player.cultivation < config.breakthroughCultivation) {
    return {
      state,
      message: `修为不足，还需要 ${Math.ceil(
        config.breakthroughCultivation - state.player.cultivation,
      )} 修为。`,
    };
  }

  const currentIndex = realmOrder.indexOf(state.player.realm);
  const nextRealm = realmOrder[currentIndex + 1];

  if (!nextRealm) {
    return { state, message: "你已经抵达 V1 的境界上限。" };
  }

  if (rollPercent(Math.min(98, config.breakthroughChance + bonusChance))) {
    return {
      state: {
        ...state,
        poolDrawCounts: {},
        player: {
          ...state.player,
          realm: nextRealm,
          cultivation: 0,
          spiritStones:
            state.player.spiritStones + config.breakthroughRewardSpiritStones,
          meridianDamageCultivations: 0,
        },
      },
      message: `突破成功，踏入${nextRealm}，获得 ${config.breakthroughRewardSpiritStones} 灵石，本阶段抽奖涨价已重置。`,
    };
  }

  const lostCultivation = config.breakthroughCultivation * 0.2;
  return {
    state: {
      ...state,
      player: {
        ...state.player,
        cultivation: Math.max(0, state.player.cultivation - lostCultivation),
        meridianDamageCultivations: 10,
      },
    },
    message: "突破失败，经脉受损。接下来 10 次修行获得的修为降低 20%。",
  };
}
