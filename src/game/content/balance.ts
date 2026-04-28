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
  baseCultivationGain: number;
  baseSpiritStoneGain: number;
  randomStoneDrop: { chance: number; min: number; max: number };
};

export const realmConfig: Record<Realm, RealmConfig> = {
  炼气一层: {
    breakthroughCultivation: 120,
    breakthroughChance: 95,
    breakthroughRewardSpiritStones: 60,
    baseCultivationGain: 3,
    baseSpiritStoneGain: 4,
    randomStoneDrop: { chance: 10, min: 1, max: 3 },
  },
  炼气二层: {
    breakthroughCultivation: 240,
    breakthroughChance: 93,
    breakthroughRewardSpiritStones: 80,
    baseCultivationGain: 4,
    baseSpiritStoneGain: 5,
    randomStoneDrop: { chance: 10, min: 1, max: 4 },
  },
  炼气三层: {
    breakthroughCultivation: 420,
    breakthroughChance: 91,
    breakthroughRewardSpiritStones: 100,
    baseCultivationGain: 5,
    baseSpiritStoneGain: 7,
    randomStoneDrop: { chance: 11, min: 1, max: 5 },
  },
  炼气四层: {
    breakthroughCultivation: 700,
    breakthroughChance: 88,
    breakthroughRewardSpiritStones: 130,
    baseCultivationGain: 7,
    baseSpiritStoneGain: 9,
    randomStoneDrop: { chance: 11, min: 2, max: 6 },
  },
  炼气五层: {
    breakthroughCultivation: 1100,
    breakthroughChance: 85,
    breakthroughRewardSpiritStones: 170,
    baseCultivationGain: 9,
    baseSpiritStoneGain: 12,
    randomStoneDrop: { chance: 12, min: 2, max: 7 },
  },
  炼气六层: {
    breakthroughCultivation: 1600,
    breakthroughChance: 82,
    breakthroughRewardSpiritStones: 220,
    baseCultivationGain: 12,
    baseSpiritStoneGain: 16,
    randomStoneDrop: { chance: 12, min: 2, max: 8 },
  },
  炼气七层: {
    breakthroughCultivation: 2300,
    breakthroughChance: 78,
    breakthroughRewardSpiritStones: 280,
    baseCultivationGain: 16,
    baseSpiritStoneGain: 22,
    randomStoneDrop: { chance: 13, min: 3, max: 10 },
  },
  炼气八层: {
    breakthroughCultivation: 3200,
    breakthroughChance: 74,
    breakthroughRewardSpiritStones: 360,
    baseCultivationGain: 21,
    baseSpiritStoneGain: 30,
    randomStoneDrop: { chance: 13, min: 3, max: 12 },
  },
  炼气九层: {
    breakthroughCultivation: 4500,
    breakthroughChance: 68,
    breakthroughRewardSpiritStones: 500,
    baseCultivationGain: 28,
    baseSpiritStoneGain: 40,
    randomStoneDrop: { chance: 14, min: 4, max: 15 },
  },
  筑基初期: {
    breakthroughCultivation: 8000,
    breakthroughChance: 62,
    breakthroughRewardSpiritStones: 800,
    baseCultivationGain: 40,
    baseSpiritStoneGain: 60,
    randomStoneDrop: { chance: 15, min: 6, max: 20 },
  },
  筑基中期: {
    breakthroughCultivation: 13000,
    breakthroughChance: 58,
    breakthroughRewardSpiritStones: 1200,
    baseCultivationGain: 56,
    baseSpiritStoneGain: 85,
    randomStoneDrop: { chance: 16, min: 8, max: 26 },
  },
  筑基后期: {
    breakthroughCultivation: 20000,
    breakthroughChance: 52,
    breakthroughRewardSpiritStones: 1800,
    baseCultivationGain: 78,
    baseSpiritStoneGain: 120,
    randomStoneDrop: { chance: 17, min: 10, max: 34 },
  },
  金丹初期: {
    breakthroughCultivation: 32000,
    breakthroughChance: 45,
    breakthroughRewardSpiritStones: 3000,
    baseCultivationGain: 110,
    baseSpiritStoneGain: 175,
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
    resource: "spiritStones" | "cultivation";
    description: string;
  }
> = {
  material: {
    id: "material",
    name: "灵材池",
    cost: 60,
    contentType: "material",
    resource: "spiritStones",
    description: "消耗较少，主要获得炼丹材料。",
  },
  technique: {
    id: "technique",
    name: "功法池",
    cost: 160,
    contentType: "technique",
    resource: "spiritStones",
    description: "消耗较多，主要获得新功法。",
  },
  pill_recipe: {
    id: "pill_recipe",
    name: "丹方池",
    cost: 300,
    contentType: "pill_recipe",
    resource: "spiritStones",
    description: "消耗最高，主要获得炼丹配方。",
  },
  spirit_vein: {
    id: "spirit_vein",
    name: "灵脉池",
    cost: 0,
    contentType: "spirit_vein",
    resource: "cultivation",
    description: "消耗修为，发现或强化提高灵石收益的灵脉。",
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

export const realmPriceMultiplier: Record<Realm, number> = {
  炼气一层: 1,
  炼气二层: 1.35,
  炼气三层: 1.8,
  炼气四层: 2.4,
  炼气五层: 3.2,
  炼气六层: 4.3,
  炼气七层: 5.8,
  炼气八层: 7.8,
  炼气九层: 10.5,
  筑基初期: 15,
  筑基中期: 22,
  筑基后期: 32,
  金丹初期: 48,
};

export const rarityCostMultiplier: Record<Rarity, number> = {
  common: 1,
  uncommon: 1.8,
  rare: 3.5,
  epic: 7,
  legendary: 15,
};

export const spiritVeinRarityCostMultiplier: Record<Rarity, number> = {
  common: 1,
  uncommon: 2,
  rare: 4,
  epic: 8,
  legendary: 18,
};

export const spiritVeinBonusByRarity: Record<Rarity, number> = {
  common: 2,
  uncommon: 4,
  rare: 7,
  epic: 12,
  legendary: 20,
};

export function getRealmRank(realm: Realm): number {
  return realmOrder.indexOf(realm);
}

export function canAppearInRealm(contentRealm: Realm, playerRealm: Realm): boolean {
  return getRealmRank(contentRealm) <= getRealmRank(playerRealm);
}

export function getNewDiscoveryChance(candidateCount: number): number {
  if (candidateCount <= 5) return 95;
  if (candidateCount <= 10) return 80;
  if (candidateCount <= 20) return 55;
  if (candidateCount <= 40) return 30;
  if (candidateCount <= 80) return 12;
  return 3;
}

export function getTechniqueBudget(realm: Realm, rarity: Rarity): number {
  return Math.round(baseTechniqueBudget[realm] * rarityBudgetMultiplier[rarity]);
}

export function getLotteryCost(realm: Realm, poolId: LotteryPoolId, poolDrawCount: number): number {
  if (poolId === "spirit_vein") {
    const base = Math.round(realmConfig[realm].breakthroughCultivation * 0.25);
    return Math.round(base + poolDrawCount * base * 0.5);
  }

  const pool = lotteryPools[poolId];
  const linearRates: Partial<Record<LotteryPoolId, number>> = {
    material: 0.15,
    technique: 0.2,
    pill_recipe: 0.25,
  };
  const base = Math.round(pool.cost * realmPriceMultiplier[realm]);
  return Math.round(base + poolDrawCount * pool.cost * (linearRates[poolId] ?? 0.2));
}

export function getTechniqueUpgradeCost(realm: Realm, rarity: Rarity, level: number, discount = 0): number {
  const raw = 40 * realmPriceMultiplier[realm] * rarityCostMultiplier[rarity] * 1.18 ** Math.max(0, level - 1);
  return Math.max(1, Math.round(raw * Math.max(0.2, 1 - discount / 100)));
}

export function getSpiritVeinUpgradeCost(realm: Realm, rarity: Rarity, level: number): number {
  const raw =
    35 *
    realmConfig[realm].breakthroughCultivation *
    0.08 *
    spiritVeinRarityCostMultiplier[rarity] *
    1.22 ** Math.max(0, level - 1);
  return Math.max(1, Math.round(raw));
}

export function getRecipeUpgradeCost(realm: Realm, rarity: Rarity, level: number, discount = 0): number {
  const raw =
    realmConfig[realm].breakthroughCultivation *
    0.18 *
    rarityCostMultiplier[rarity] *
    1.2 ** Math.max(0, level - 1);
  return Math.max(1, Math.round(raw * Math.max(0.2, 1 - discount / 100)));
}

export function getMaterialSellValueRange(realm: Realm, rarity: Rarity): [number, number] {
  const realmScale = getRealmRank(realm) + 1;
  const rarityScale = rarityBudgetMultiplier[rarity];
  return [Math.round(5 * realmScale * rarityScale), Math.round(20 * realmScale * rarityScale)];
}

export function getMaterialBuyPrice(realm: Realm, rarity: Rarity, discount = 0): number {
  const raw = 10 * realmPriceMultiplier[realm] * rarityCostMultiplier[rarity];
  return Math.max(1, Math.round(raw * Math.max(0.2, 1 - discount / 100)));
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

export function getSpiritVeinBonus(rarity: Rarity): number {
  return spiritVeinBonusByRarity[rarity];
}
