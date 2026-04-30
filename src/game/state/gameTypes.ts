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

export type LotteryPoolId = Exclude<ContentType, "spirit_vein">;

export type DiscoveryState = "new" | "known" | "duplicate";

export type EffectType = "cultivationSpeed" | "spiritStoneSpeed";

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
  level: number;
  experience: number;
  sideEffects: string[];
};

export type Material = BaseContent & {
  type: "material";
  sellValue: number;
};

export type PillRecipe = BaseContent & {
  type: "pill_recipe";
  understandingLevel: number;
  understanding: number;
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
  stoneGain: number;
  cycleSeconds: number;
  stability: number;
  level: number;
  experience: number;
};

export type GeneratedContent = Technique | Material | PillRecipe | SpiritVein;

export type UnknownType = "material" | "recipe" | "technique" | "spirit_vein";

export type UnknownItem = {
  id: string;
  unknownType: UnknownType;
  rarity: Rarity;
  discoveredAtRealm: Realm;
  discoveredFromSlotId: string;
  hintText: string;
  identified: false;
};

export type ActorStatus =
  | "idle"
  | "cultivating"
  | "exploring"
  | "identifying"
  | "gathering_vein"
  | "fighting"
  | "alchemy";

export type ActorCard = {
  id: string;
  name: string;
  kind: "main_body" | "clone";
  realm: Realm;
  status: ActorStatus;
  assignedSlotId?: string;
  efficiency: number;
};

export type NpcId = "baicao" | "xuanjian";

export type NpcState = {
  id: NpcId;
  name: string;
  favor: number;
  identifyCount: number;
};

export type MonsterState = {
  id: string;
  name: string;
  realm: Realm;
  rarity: Rarity;
  maxHp: number;
  hp: number;
  stoneRewardMin: number;
  stoneRewardMax: number;
  materialDropChance: number;
};

export type SlotType =
  | "cultivation"
  | "combat"
  | "alchemy"
  | "explore_material"
  | "explore_recipe"
  | "explore_technique"
  | "explore_spirit_vein"
  | "identify_baicao"
  | "identify_xuanjian"
  | "spirit_vein";

export type SlotState = {
  id: string;
  slotType: SlotType;
  name: string;
  actorId?: string;
  actorIds?: string[];
  itemId?: string;
  itemIds?: string[];
  consumedMaterials?: Record<string, number>;
  startedAt?: number;
  startedAtByActorId?: Record<string, number>;
  cycleMs: number;
  status: "idle" | "running" | "waiting_ai" | "ready";
  autoRepeat?: boolean;
  lastMessage?: string;
};

export type SellTarget =
  | { kind: "content"; id: string }
  | { kind: "unknown"; id: string };

export type ActiveEffect = {
  id: string;
  sourceName: string;
  effectType: EffectType;
  effectValue: number;
  remainingCultivations: number;
  isPermanent?: boolean;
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
  materialCounts: Record<string, number>;
  recipeIds: string[];
  spiritVeinIds: string[];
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
  generatedContent: GeneratedContent[];
  actors: ActorCard[];
  slots: SlotState[];
  unknownItems: UnknownItem[];
  npcs: Record<NpcId, NpcState>;
  monster: MonsterState;
  monsterKillCount: number;
  maxActiveActors: number;
  drawCount: number;
  lastDraw?: DrawResult;
  logs: string[];
};

export type GameActionResult = {
  state: GameData;
  message: string;
};
