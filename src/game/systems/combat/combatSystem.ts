import {
  canAppearInRealm,
  getRealmRank,
  rarityBudgetMultiplier,
  rarityLabels,
  rarityWeights,
} from "../../content/balance";
import type { ActorCard, GameData, Material, MonsterState, Rarity, Technique } from "../../state/gameTypes";
import { getTechniqueCultivationGain } from "../progression/contentProgression";
import { chooseWeighted, pickOne, randomInt } from "../random";

const monsterPrefixes: Record<Rarity, string[]> = {
  common: ["山魈", "石牙兽", "伏草妖"],
  uncommon: ["赤鬃妖狼", "黑鳞蛇", "裂岩猿"],
  rare: ["玄骨虎", "血藤妖", "寒潭蛟影"],
  epic: ["吞月妖将", "雷纹巨蜥", "腐金妖君"],
  legendary: ["古妖残魂", "天隙魔猿", "烛影妖王"],
};

export function createMonster(playerRealm: GameData["player"]["realm"], killCount: number): MonsterState {
  const rarity = chooseWeighted(rarityWeights);
  const realmRank = Math.max(0, getRealmRank(playerRealm));
  const rarityScale = rarityBudgetMultiplier[rarity];
  const growth = 1 + Math.floor(killCount / 4) * 0.16;
  const maxHp = Math.round((42 + realmRank * 18) * rarityScale * growth);
  const name = pickOne(monsterPrefixes[rarity]) ?? "无名妖物";

  return {
    id: `monster_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    name,
    realm: playerRealm,
    rarity,
    maxHp,
    hp: maxHp,
    stoneRewardMin: Math.max(8, Math.round((18 + realmRank * 8) * rarityScale)),
    stoneRewardMax: Math.max(14, Math.round((34 + realmRank * 16) * rarityScale)),
    materialDropChance: Math.min(95, 45 + rarityScale * 8),
  };
}

export function getActorAttackDamage(actor: ActorCard, state: GameData): number {
  const realmRank = Math.max(0, getRealmRank(actor.realm));
  const techniquePower = state.inventory.equippedTechniqueIds
    .map((id) => state.generatedContent.find((content) => content.id === id))
    .filter((content) => content?.type === "technique")
    .reduce((sum, technique) => sum + (technique?.type === "technique" ? getTechniqueCultivationGain(technique) : 0), 0);
  const baseDamage = 12 + realmRank * 5 + techniquePower * 0.45;
  return Math.max(1, Math.round(baseDamage * actor.efficiency));
}

export function getTechniqueDamageBonus(technique: Technique): number {
  return getTechniqueCultivationGain(technique) * 0.45;
}

export function pickCombatMaterialDrop(state: GameData): Material | undefined {
  const materials = state.generatedContent.filter(
    (content): content is Material =>
      content.type === "material" && content.enabled && canAppearInRealm(content.realmRequired, state.player.realm),
  );
  return pickOne(materials);
}

export function describeMonster(monster: MonsterState): string {
  return `${rarityLabels[monster.rarity]}${monster.name}`;
}
