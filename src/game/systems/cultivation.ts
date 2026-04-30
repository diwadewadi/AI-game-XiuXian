import type { GameActionResult, GameData, Technique } from "../state/gameTypes";

function getEquippedTechniques(state: GameData): Technique[] {
  return state.inventory.equippedTechniqueIds
    .map((id) => state.generatedContent.find((content) => content.id === id))
    .filter((content): content is Technique => content?.type === "technique");
}

export function cultivate(state: GameData): GameActionResult {
  const techniques = getEquippedTechniques(state);
  const baseCultivation = techniques.reduce((sum, item) => sum + item.cultivationGain, 0);

  const cultivationBoost = state.activeEffects
    .filter((effect) => effect.effectType === "cultivationSpeed")
    .reduce((sum, effect) => sum + effect.effectValue, 0);

  const damagePenalty = state.player.meridianDamageCultivations > 0 ? 20 : 0;
  const cultivationMultiplier = Math.max(0.1, 1 + (cultivationBoost - damagePenalty) / 100);

  const cultivationGain = baseCultivation * cultivationMultiplier;

  const activeEffects = state.activeEffects
    .map((effect) =>
      effect.isPermanent
        ? effect
        : {
            ...effect,
            remainingCultivations: effect.remainingCultivations - 1,
          },
    )
    .filter((effect) => effect.isPermanent || effect.remainingCultivations > 0);

  const nextDamage = Math.max(0, state.player.meridianDamageCultivations - 1);
  const nextState: GameData = {
    ...state,
    player: {
      ...state.player,
      cultivation: state.player.cultivation + cultivationGain,
      meridianDamageCultivations: nextDamage,
    },
    activeEffects,
  };

  const message = `修炼获得 ${cultivationGain.toFixed(1)} 修为。`;

  return { state: nextState, message };
}
