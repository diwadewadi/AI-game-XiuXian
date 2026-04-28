import { realmConfig } from "../content/balance";
import type { GameActionResult, GameData, SpiritVein, Technique } from "../state/gameTypes";

function getEquippedTechniques(state: GameData): Technique[] {
  return state.inventory.equippedTechniqueIds
    .map((id) => state.generatedContent.find((content) => content.id === id))
    .filter((content): content is Technique => content?.type === "technique");
}

function getOwnedSpiritVeins(state: GameData): SpiritVein[] {
  return state.inventory.spiritVeinIds
    .map((id) => state.generatedContent.find((content) => content.id === id))
    .filter((content): content is SpiritVein => content?.type === "spirit_vein");
}

export function getTechniqueCultivationBonus(state: GameData): number {
  return getEquippedTechniques(state).reduce((sum, technique) => {
    const level = state.inventory.techniqueLevels[technique.id] ?? 1;
    return sum + technique.cultivationGain * level;
  }, 0);
}

export function getSpiritVeinStoneBonus(state: GameData): number {
  return getOwnedSpiritVeins(state).reduce((sum, vein) => {
    const level = state.inventory.spiritVeinLevels[vein.id] ?? 1;
    return sum + vein.spiritStoneBonus * level;
  }, 0);
}

export function getCultivationGainPreview(state: GameData): number {
  const config = realmConfig[state.player.realm];
  const techniqueBonus = getTechniqueCultivationBonus(state);
  const pillBonus = state.permanentEffects.cultivationSpeed ?? 0;
  const damagePenalty = state.player.meridianDamageCultivations > 0 ? 20 : 0;
  const multiplier = Math.max(0.1, 1 + (techniqueBonus + pillBonus - damagePenalty) / 100);
  return config.baseCultivationGain * multiplier;
}

export function getSpiritStoneGainPreview(state: GameData): number {
  const config = realmConfig[state.player.realm];
  const veinBonus = getSpiritVeinStoneBonus(state);
  return config.baseSpiritStoneGain * (1 + veinBonus / 100);
}

export function cultivate(state: GameData): GameActionResult {
  const cultivationGain = getCultivationGainPreview(state);
  const spiritStoneGain = getSpiritStoneGainPreview(state);
  const nextDamage = Math.max(0, state.player.meridianDamageCultivations - 1);

  const nextState: GameData = {
    ...state,
    player: {
      ...state.player,
      cultivation: state.player.cultivation + cultivationGain,
      spiritStones: state.player.spiritStones + spiritStoneGain,
      meridianDamageCultivations: nextDamage,
    },
  };

  const message = `修行获得 ${cultivationGain.toFixed(1)} 修为，并获得 ${spiritStoneGain.toFixed(
    1,
  )} 灵石。`;

  return { state: nextState, message };
}
