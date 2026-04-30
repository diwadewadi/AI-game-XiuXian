import type { ContentType, LotteryPoolId, Rarity, Realm } from "../state/gameTypes";

export const realmOrder: Realm[] = [
  "炼气一层",
  "炼气二层",
  "炼气三层",
  "炼气四层",
  "炼气五层",
  "炼气六层",
  "炼气七层",
  "炼气八层",
  "炼气九层",
  "筑基初期",
  "筑基中期",
  "筑基后期",
  "金丹初期",
];

export const rarityLabels: Record<Rarity, string> = {
  common: "凡品",
  uncommon: "良品",
  rare: "珍品",
  epic: "玄品",
  legendary: "天品",
};

export const contentTypeLabels: Record<ContentType, string> = {
  technique: "功法",
  material: "炼丹材料",
  pill_recipe: "丹方",
  spirit_vein: "灵脉",
};

type RealmConfig = {
  breakthroughCultivation: number;
  breakthroughChance: number;
  breakthroughRewardSpiritStones: number;
  randomStoneDrop: { chance: number; min: number; max: number };
};

export const realmConfig: Record<Realm, RealmConfig> = {
  炼气一层: {
    breakthroughCultivation: 120,
    breakthroughChance: 95,
    breakthroughRewardSpiritStones: 60,
    randomStoneDrop: { chance: 10, min: 1, max: 3 },
  },
  炼气二层: {
    breakthroughCultivation: 240,
    breakthroughChance: 93,
    breakthroughRewardSpiritStones: 80,
    randomStoneDrop: { chance: 10, min: 1, max: 4 },
  },
  炼气三层: {
    breakthroughCultivation: 420,
    breakthroughChance: 91,
    breakthroughRewardSpiritStones: 100,
    randomStoneDrop: { chance: 11, min: 1, max: 5 },
  },
  炼气四层: {
    breakthroughCultivation: 700,
    breakthroughChance: 88,
    breakthroughRewardSpiritStones: 130,
    randomStoneDrop: { chance: 11, min: 2, max: 6 },
  },
  炼气五层: {
    breakthroughCultivation: 1100,
    breakthroughChance: 85,
    breakthroughRewardSpiritStones: 170,
    randomStoneDrop: { chance: 12, min: 2, max: 7 },
  },
  炼气六层: {
    breakthroughCultivation: 1600,
    breakthroughChance: 82,
    breakthroughRewardSpiritStones: 220,
    randomStoneDrop: { chance: 12, min: 2, max: 8 },
  },
  炼气七层: {
    breakthroughCultivation: 2300,
    breakthroughChance: 78,
    breakthroughRewardSpiritStones: 280,
    randomStoneDrop: { chance: 13, min: 3, max: 10 },
  },
  炼气八层: {
    breakthroughCultivation: 3200,
    breakthroughChance: 74,
    breakthroughRewardSpiritStones: 360,
    randomStoneDrop: { chance: 13, min: 3, max: 12 },
  },
  炼气九层: {
    breakthroughCultivation: 4500,
    breakthroughChance: 68,
    breakthroughRewardSpiritStones: 500,
    randomStoneDrop: { chance: 14, min: 4, max: 15 },
  },
  筑基初期: {
    breakthroughCultivation: 8000,
    breakthroughChance: 62,
    breakthroughRewardSpiritStones: 800,
    randomStoneDrop: { chance: 15, min: 6, max: 20 },
  },
  筑基中期: {
    breakthroughCultivation: 13000,
    breakthroughChance: 58,
    breakthroughRewardSpiritStones: 1200,
    randomStoneDrop: { chance: 16, min: 8, max: 26 },
  },
  筑基后期: {
    breakthroughCultivation: 20000,
    breakthroughChance: 52,
    breakthroughRewardSpiritStones: 1800,
    randomStoneDrop: { chance: 17, min: 10, max: 34 },
  },
  金丹初期: {
    breakthroughCultivation: 32000,
    breakthroughChance: 45,
    breakthroughRewardSpiritStones: 3000,
    randomStoneDrop: { chance: 18, min: 15, max: 50 },
  },
};

export const rarityWeights: Record<Rarity, number> = {
  common: 6800,
  uncommon: 2200,
  rare: 800,
  epic: 180,
  legendary: 20,
};

export const lotteryPools: Record<
  LotteryPoolId,
  {
    id: LotteryPoolId;
    name: string;
    cost: number;
    contentType: ContentType;
    description: string;
  }
> = {
  material: {
    id: "material",
    name: "灵材池",
    cost: 60,
    contentType: "material",
    description: "消耗较少，主要获得炼丹材料。",
  },
  technique: {
    id: "technique",
    name: "功法池",
    cost: 160,
    contentType: "technique",
    description: "消耗较多，主要获得新功法。",
  },
  pill_recipe: {
    id: "pill_recipe",
    name: "丹方池",
    cost: 300,
    contentType: "pill_recipe",
    description: "消耗最高，主要获得炼丹配方。",
  },
};

export const rarityBudgetMultiplier: Record<Rarity, number> = {
  common: 1,
  uncommon: 1.5,
  rare: 2.5,
  epic: 4,
  legendary: 7,
};

export const baseTechniqueBudget: Record<Realm, number> = {
  炼气一层: 10,
  炼气二层: 13,
  炼气三层: 17,
  炼气四层: 22,
  炼气五层: 28,
  炼气六层: 36,
  炼气七层: 46,
  炼气八层: 58,
  炼气九层: 72,
  筑基初期: 95,
  筑基中期: 125,
  筑基后期: 165,
  金丹初期: 230,
};

export function getRealmRank(realm: Realm): number {
  return realmOrder.indexOf(realm);
}

export function canAppearInRealm(contentRealm: Realm, playerRealm: Realm): boolean {
  return getRealmRank(contentRealm) <= getRealmRank(playerRealm);
}

export function getNewDiscoveryChance(candidateCount: number): number {
  if (candidateCount <= 5) return 98;
  if (candidateCount <= 10) return 95;
  if (candidateCount <= 20) return 90;
  if (candidateCount <= 40) return 80;
  if (candidateCount <= 80) return 65;
  return 45;
}

export function getTechniqueBudget(realm: Realm, rarity: Rarity): number {
  return Math.round(baseTechniqueBudget[realm] * rarityBudgetMultiplier[rarity]);
}

export function getMaterialSellValueRange(realm: Realm, rarity: Rarity): [number, number] {
  const realmScale = getRealmRank(realm) + 1;
  const rarityScale = rarityBudgetMultiplier[rarity];
  return [Math.round(5 * realmScale * rarityScale), Math.round(20 * realmScale * rarityScale)];
}

export function getMaterialBuyPrice(sellValue: number): number {
  return Math.max(1, Math.ceil(sellValue * 2));
}

export function getRecipeRange(realm: Realm, rarity: Rarity) {
  const rank = getRealmRank(realm);
  const rarityScale = rarityBudgetMultiplier[rarity];
  return {
    successRateMin: Math.max(35, Math.round(70 - rank * 5 - rarityScale * 3)),
    successRateMax: Math.max(45, Math.round(92 - rank * 5 - rarityScale * 2)),
    effectMin: Math.round(5 + rank * 10 + rarityScale * 5),
    effectMax: Math.round(20 + rank * 15 + rarityScale * 10),
    durationMin: 10 + rank * 5,
    durationMax: Math.round(25 + rank * 10 + rarityScale * 5),
  };
}

export function getSpiritVeinRange(realm: Realm, rarity: Rarity) {
  const rank = getRealmRank(realm);
  const rarityScale = rarityBudgetMultiplier[rarity];

  return {
    stoneGainMin: Math.round((8 + rank * 5) * rarityScale),
    stoneGainMax: Math.round((18 + rank * 12) * rarityScale),
    cycleSecondsMin: Math.max(10, Math.round(15 + rank * 1.5 + rarityScale * 2)),
    cycleSecondsMax: Math.max(14, Math.round(24 + rank * 2 + rarityScale * 4)),
    stabilityMin: Math.max(35, Math.round(88 - rank * 3 - rarityScale * 3)),
    stabilityMax: 98,
  };
}
