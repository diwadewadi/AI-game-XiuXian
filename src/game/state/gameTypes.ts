export type Realm =
  | "炼气一层"
  | "炼气二层"
  | "炼气三层"
  | "炼气四层"
  | "炼气五层"
  | "炼气六层"
  | "炼气七层"
  | "炼气八层"
  | "炼气九层"
  | "筑基初期"
  | "筑基中期"
  | "筑基后期"
  | "金丹初期";

export type Rarity = "common" | "uncommon" | "rare" | "epic" | "legendary";

export type ContentType = "technique" | "material" | "pill_recipe" | "spirit_vein";

export type LotteryPoolId = ContentType;

export type DiscoveryState = "new" | "known" | "duplicate";

export type EffectType =
  | "cultivationSpeed"
  | "alchemySuccess"
  | "breakthroughChance"
  | "materialDiscount"
  | "techniqueDiscount"
  | "recipeDiscount";

export type ContentSource = "seed" | "ai";

export type BaseContent = {
  id: string;
  type: ContentType;
  name: string;
  realmRequired: Realm;
  rarity: Rarity;
  description: string;
  source: ContentSource;
  createdAtDraw: number;
  timesDrawn: number;
  enabled: boolean;
};

export type Technique = BaseContent & {
  type: "technique";
  cultivationGain: number;
  spiritStoneGain: number;
  sideEffects: string[];
};

export type Material = BaseContent & {
  type: "material";
  sellValue: number;
};

export type PillRecipe = BaseContent & {
  type: "pill_recipe";
  ingredients: Array<{
    id: string;
    count: number;
  }>;
  successRate: number;
  result: {
    name: string;
    effectType: EffectType;
    effectValue: number;
    durationCultivations: number;
  };
};

export type SpiritVein = BaseContent & {
  type: "spirit_vein";
  spiritStoneBonus: number;
};

export type GeneratedContent = Technique | Material | PillRecipe | SpiritVein;

export type ActiveEffect = {
  id: string;
  sourceName: string;
  effectType: EffectType;
  effectValue: number;
  remainingCultivations: number;
};

export type PlayerState = {
  realm: Realm;
  cultivation: number;
  spiritStones: number;
  meridianDamageCultivations: number;
};

export type InventoryState = {
  ownedTechniqueIds: string[];
  equippedTechniqueIds: string[];
  techniqueLevels: Record<string, number>;
  materialCounts: Record<string, number>;
  discoveredMaterialIds: string[];
  recipeIds: string[];
  recipeLevels: Record<string, number>;
  spiritVeinIds: string[];
  spiritVeinLevels: Record<string, number>;
  techniqueFragments: Record<string, number>;
  recipePages: Record<string, number>;
};

export type DrawResult = {
  reward: GeneratedContent;
  discoveryState: DiscoveryState;
  poolId: LotteryPoolId;
  cost: number;
  compensationSpiritStones?: number;
  message: string;
};

export type GameData = {
  player: PlayerState;
  inventory: InventoryState;
  activeEffects: ActiveEffect[];
  permanentEffects: Partial<Record<EffectType, number>>;
  consumedPills: Record<string, number>;
  generatedContent: GeneratedContent[];
  drawCount: number;
  poolDrawCounts: Partial<Record<LotteryPoolId, number>>;
  lastDraw?: DrawResult;
  logs: string[];
};

export type GameActionResult = {
  state: GameData;
  message: string;
};
