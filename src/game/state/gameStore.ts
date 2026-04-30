import { create } from "zustand";
import {
  canAppearInRealm,
  getMaterialBuyPrice,
  rarityLabels,
  rarityWeights,
} from "../content/balance";
import { validateAndNormalizeContent } from "../content/validators";
import { requestIdentifyContent } from "../ai/aiClient";
import { clearLocalSave, loadLocalSave, saveLocalGame } from "../save/saveLocal";
import { createInitialGameData, seedContent } from "../content/seedContent";
import { identifyCosts } from "../config/economyConfig";
import { cardSlotLimit, displaySlotName, getExploreCost, initialSpiritVeinId } from "../config/slotConfig";
import { applySellTargets } from "../systems/economy/sellSystem";
import {
  createClone,
  getCloneCount,
  getMaxActiveActorsForCloneCount,
  getRefineCloneCost,
  maxCloneCount,
} from "../systems/actors/cloneSystem";
import {
  createMonster,
  describeMonster,
  getActorAttackDamage,
  pickCombatMaterialDrop,
} from "../systems/combat/combatSystem";
import {
  addRecipeUnderstanding,
  addSpiritVeinExperience,
  addTechniqueExperience,
  contentUseExperience,
  getDuplicateRecipeUnderstanding,
  getDuplicateSpiritVeinExperience,
  getDuplicateTechniqueExperience,
  getSpiritVeinStoneGain,
  getTechniqueCultivationGain,
  normalizeProgression,
} from "../systems/progression/contentProgression";
import {
  activeActorIds,
  actorStatusForSlot,
  canNpcIdentify,
  contentTypeForUnknownType,
  isIdentifySlot,
  isSingleActorSlot,
  npcForIdentifySlot,
  releasedSlotStatus,
  slotNeedsActor,
  unknownTypeForExploreSlot,
} from "../systems/slots/slotRules";
import type {
  ActorCard,
  ContentType,
  GameActionResult,
  GameData,
  GeneratedContent,
  LotteryPoolId,
  Material,
  PillRecipe,
  Rarity,
  SellTarget,
  SlotState,
  SlotType,
  SpiritVein,
  Technique,
  UnknownItem,
  UnknownType,
} from "./gameTypes";
import { brewPill, canBrew, consumeRecipeMaterials, resolvePreparedPill } from "../systems/alchemy";
import { breakthrough as breakthroughSystem } from "../systems/breakthrough";
import { cultivate as cultivateSystem } from "../systems/cultivation";
import { drawLottery } from "../systems/lottery";
import { chooseWeighted, pickOne, randomInt, rollPercent } from "../systems/random";

type GameStore = GameData & {
  isDrawing: boolean;
  isIdentifying: boolean;
  tick: (now: number) => void;
  assignActorToSlot: (actorId: string, slotId: string) => void;
  assignUnknownToSlot: (unknownId: string, slotId: string) => void;
  assignTechniqueToSlot: (techniqueId: string, slotId: string) => void;
  assignSpiritVeinToSlot: (veinId: string, slotId: string) => void;
  assignRecipeToSlot: (recipeId: string, slotId: string) => void;
  toggleSlotAutoRepeat: (slotId: string) => void;
  clearSlot: (slotId: string) => void;
  sellCards: (targets: SellTarget[]) => void;
  refineClone: () => void;
  cultivate: () => void;
  draw: (poolId: LotteryPoolId) => Promise<void>;
  breakthrough: () => void;
  brew: (recipeId: string) => void;
  equipTechnique: (techniqueId: string) => void;
  buyMaterial: (materialId: string) => void;
  sellMaterial: (materialId: string) => void;
  resetGame: () => void;
  startIdentify: (slotId: string) => Promise<void>;
};

function appendLog(state: GameData, message: string): GameData {
  return {
    ...state,
    logs: [message, ...state.logs].slice(0, 20),
  };
}

function payExploreCost(
  state: GameData,
  slotType: SlotType,
): { ok: true; state: GameData; cost: number } | { ok: false; state: GameData; cost: number; message: string } {
  const cost = getExploreCost(slotType);
  if (cost <= 0) return { ok: true, state, cost };

  if (state.player.spiritStones < cost) {
    return {
      ok: false,
      state,
      cost,
      message: `灵石不足，${displaySlotName(slotType)}需要 ${cost} 灵石。`,
    };
  }

  return {
    ok: true,
    cost,
    state: {
      ...state,
      player: {
        ...state.player,
        spiritStones: state.player.spiritStones - cost,
      },
    },
  };
}

function commitResult(result: GameActionResult): GameData {
  const nextState = appendLog(result.state, result.message);
  saveLocalGame(nextState);
  return nextState;
}

function normalizeGameData(data: GameData | null): GameData {
  const initial = createInitialGameData();
  if (!data) {
    return {
      ...initial,
      slots: initial.slots.map((slot) => ({
        ...slot,
        name: displaySlotName(slot.slotType),
        autoRepeat: slot.autoRepeat ?? true,
      })),
    };
  }
  const savedSlots = data.slots ?? [];
  const savedTechniqueSlot = savedSlots.find((slot) => (slot.slotType as string) === "technique");
  const generatedContent = [
    ...(data.generatedContent ?? []).map((content) =>
      content.type === "technique" ? { ...content, spiritStoneGain: 0 } : content,
    ),
    ...seedContent,
  ]
    .map(normalizeProgression)
    .filter((content, index, list) => list.findIndex((item) => item.id === content.id) === index);
  const savedSpiritVeinIds = data.inventory?.spiritVeinIds ?? [];
  const spiritVeinIds = savedSpiritVeinIds.includes(initialSpiritVeinId)
    ? savedSpiritVeinIds
    : [initialSpiritVeinId, ...savedSpiritVeinIds];
  const normalizeInitialSlot = (slot: SlotState): SlotState => ({
    ...slot,
    name: displaySlotName(slot.slotType),
    autoRepeat: slot.autoRepeat ?? true,
  });
  const slots = initial.slots.map((initialSlot) => {
    const saved = savedSlots.find((slot) => slot.id === initialSlot.id);
    if (!saved) return normalizeInitialSlot(initialSlot);

    if (saved.slotType === "cultivation") {
      return {
        ...initialSlot,
        ...saved,
        name: displaySlotName(initialSlot.slotType),
        autoRepeat: saved.autoRepeat ?? initialSlot.autoRepeat ?? true,
        itemIds:
          saved.itemIds ??
          savedTechniqueSlot?.itemIds ??
          data.inventory?.equippedTechniqueIds ??
          initialSlot.itemIds ??
          [],
      } satisfies SlotState;
    }

    if (saved.slotType === "spirit_vein") {
      const itemIds = saved.itemIds?.length
        ? saved.itemIds
        : saved.itemId
          ? [saved.itemId]
          : initialSlot.itemIds;
      return {
        ...initialSlot,
        ...saved,
        name: displaySlotName(initialSlot.slotType),
        autoRepeat: saved.autoRepeat ?? initialSlot.autoRepeat ?? true,
        itemIds,
        itemId: undefined,
        status: saved.actorId && itemIds?.length ? saved.status : itemIds?.length ? "ready" : "idle",
      } satisfies SlotState;
    }

    return {
      ...initialSlot,
      ...saved,
      name: displaySlotName(initialSlot.slotType),
      autoRepeat: saved.autoRepeat ?? initialSlot.autoRepeat ?? true,
    };
  });

  return {
    ...initial,
    ...data,
    generatedContent,
    inventory: {
      ...initial.inventory,
      ...data.inventory,
      spiritVeinIds,
    },
    actors: data.actors?.length ? data.actors : initial.actors,
    slots: slots.map((slot) =>
      isIdentifySlot(slot.slotType)
        ? slot
        : ({
            ...slot,
            actorId: undefined,
            actorIds: activeActorIds(slot),
            startedAtByActorId:
              slot.startedAtByActorId ??
              (slot.startedAt
                ? (Object.fromEntries(activeActorIds(slot).map((id) => [id, slot.startedAt as number])) as Record<string, number>)
                : undefined),
          } satisfies SlotState),
    ),
    unknownItems: data.unknownItems ?? [],
    npcs: data.npcs ?? initial.npcs,
    monster: data.monster ?? createMonster(data.player?.realm ?? initial.player.realm, data.monsterKillCount ?? 0),
    monsterKillCount: data.monsterKillCount ?? 0,
    maxActiveActors: Math.max(
      data.maxActiveActors ?? initial.maxActiveActors,
      getMaxActiveActorsForCloneCount(getCloneCount(data)),
    ),
  };
}

function bootState(): GameData {
  return normalizeGameData(loadLocalSave());
}

function selectGameData(state: GameStore): GameData {
  return {
    player: state.player,
    inventory: state.inventory,
    activeEffects: state.activeEffects,
    generatedContent: state.generatedContent,
    actors: state.actors,
    slots: state.slots,
    unknownItems: state.unknownItems,
    npcs: state.npcs,
    monster: state.monster,
    monsterKillCount: state.monsterKillCount,
    maxActiveActors: state.maxActiveActors,
    drawCount: state.drawCount,
    lastDraw: state.lastDraw,
    logs: state.logs,
  };
}

function getActor(state: GameData, actorId?: string): ActorCard | undefined {
  return state.actors.find((actor) => actor.id === actorId);
}

function getEquippedTechniques(state: GameData, slot?: SlotState): Technique[] {
  const cultivationSlot = slot ?? state.slots.find((item) => item.slotType === "cultivation");
  const activeTechniqueIds =
    cultivationSlot && activeActorIds(cultivationSlot).length > 0 && cultivationSlot.status === "running"
      ? (cultivationSlot.itemIds ?? []).slice(0, cardSlotLimit)
      : [];

  return activeTechniqueIds
    .map((id) => state.generatedContent.find((content) => content.id === id))
    .filter((content): content is Technique => content?.type === "technique");
}

function grantContent(state: GameData, content: GeneratedContent): GameData {
  const normalizedContent = normalizeProgression(content);
  const generatedContent = state.generatedContent.some((item) => item.id === normalizedContent.id)
    ? state.generatedContent.map((item) => (item.id === normalizedContent.id ? normalizedContent : item))
    : [...state.generatedContent, normalizedContent];

  if (normalizedContent.type === "material") {
    return {
      ...state,
      generatedContent,
      inventory: {
        ...state.inventory,
        materialCounts: {
          ...state.inventory.materialCounts,
          [normalizedContent.id]: (state.inventory.materialCounts[normalizedContent.id] ?? 0) + 1,
        },
      },
    };
  }

  if (normalizedContent.type === "pill_recipe") {
    return {
      ...state,
      generatedContent,
      inventory: {
        ...state.inventory,
        recipeIds: state.inventory.recipeIds.includes(normalizedContent.id)
          ? state.inventory.recipeIds
          : [...state.inventory.recipeIds, normalizedContent.id],
      },
    };
  }

  if (normalizedContent.type === "technique") {
    return {
      ...state,
      generatedContent,
      inventory: {
        ...state.inventory,
        ownedTechniqueIds: state.inventory.ownedTechniqueIds.includes(normalizedContent.id)
          ? state.inventory.ownedTechniqueIds
          : [...state.inventory.ownedTechniqueIds, normalizedContent.id],
        equippedTechniqueIds: state.inventory.equippedTechniqueIds,
      },
    };
  }

  return {
    ...state,
    generatedContent,
    inventory: {
      ...state.inventory,
      spiritVeinIds: state.inventory.spiritVeinIds.includes(normalizedContent.id)
        ? state.inventory.spiritVeinIds
        : [...state.inventory.spiritVeinIds, normalizedContent.id],
    },
  };
}

function addTechniqueExperienceToState(
  state: GameData,
  techniqueIds: string[],
  amount: number,
): { state: GameData; messages: string[] } {
  const ids = new Set(techniqueIds);
  const messages: string[] = [];
  const generatedContent = state.generatedContent.map((content) => {
    if (content.type !== "technique" || !ids.has(content.id)) return content;
    const result = addTechniqueExperience(content, amount);
    if (result.levelsGained > 0) {
      messages.push(`${content.name}提升到 ${result.content.level} 级。`);
    }
    return result.content;
  });

  return { state: { ...state, generatedContent }, messages };
}

function addSpiritVeinExperienceToState(
  state: GameData,
  veinIds: string[],
  amount: number,
): { state: GameData; messages: string[] } {
  const ids = new Set(veinIds);
  const messages: string[] = [];
  const generatedContent = state.generatedContent.map((content) => {
    if (content.type !== "spirit_vein" || !ids.has(content.id)) return content;
    const result = addSpiritVeinExperience(content, amount);
    if (result.levelsGained > 0) {
      messages.push(`${content.name}提升到 ${result.content.level} 级。`);
    }
    return result.content;
  });

  return { state: { ...state, generatedContent }, messages };
}

function addRecipeUnderstandingToState(
  state: GameData,
  recipeId: string,
  amount: number,
): { state: GameData; messages: string[] } {
  const messages: string[] = [];
  const generatedContent = state.generatedContent.map((content) => {
    if (content.type !== "pill_recipe" || content.id !== recipeId) return content;
    const result = addRecipeUnderstanding(content, amount);
    if (result.levelsGained > 0) {
      messages.push(`${content.name}理解提升到 ${result.content.understandingLevel} 级。`);
    }
    return result.content;
  });

  return { state: { ...state, generatedContent }, messages };
}

function getMaterialName(state: GameData, materialId: string): string {
  const material = state.generatedContent.find((content): content is Material => content.id === materialId && content.type === "material");
  return material?.name ?? materialId;
}

function materialCostText(state: GameData, recipe: PillRecipe): string {
  return recipe.ingredients.map((ingredient) => `${getMaterialName(state, ingredient.id)} x${ingredient.count}`).join("、");
}

function recipeMaterialsRecord(recipe: PillRecipe): Record<string, number> {
  return Object.fromEntries(recipe.ingredients.map((ingredient) => [ingredient.id, ingredient.count]));
}

function refundConsumedMaterials(state: GameData, materials?: Record<string, number>): GameData {
  if (!materials || Object.keys(materials).length === 0) return state;

  const materialCounts = { ...state.inventory.materialCounts };
  for (const [id, count] of Object.entries(materials)) {
    materialCounts[id] = (materialCounts[id] ?? 0) + count;
  }

  return {
    ...state,
    inventory: {
      ...state.inventory,
      materialCounts,
    },
  };
}

function prepareAlchemySlotIfReady(state: GameData, slotId: string, now: number): GameData {
  const slot = state.slots.find((item) => item.id === slotId);
  const recipe = state.generatedContent.find(
    (content): content is PillRecipe => content.id === slot?.itemId && content.type === "pill_recipe",
  );

  if (!slot || slot.slotType !== "alchemy" || !slot.actorId || !recipe || slot.status === "running") return state;

  if (!canBrew(state, recipe)) {
    return appendLog(state, `丹药锅材料不足：${materialCostText(state, recipe)}。`);
  }

  const paidState = consumeRecipeMaterials(state, recipe);
  return appendLog(
    {
      ...paidState,
      slots: paidState.slots.map((item) =>
        item.id === slotId
          ? ({
              ...item,
              consumedMaterials: recipeMaterialsRecord(recipe),
              status: "running",
              startedAt: now,
              startedAtByActorId: { [slot.actorId as string]: now },
            } satisfies SlotState)
          : item,
      ),
    },
    `丹药锅收齐材料：${recipe.name} 开始炼制。`,
  );
}

function resolveCultivation(state: GameData, slot: SlotState, actorId?: string): { state: GameData; message: string } {
  const actor = getActor(state, actorId);
  if (!actor) return { state, message: "" };

  const techniques = getEquippedTechniques(state, slot);
  const baseCultivation = Math.max(1, techniques.reduce((sum, item) => sum + getTechniqueCultivationGain(item), 0));
  const cultivationBoost = state.activeEffects
    .filter((effect) => effect.effectType === "cultivationSpeed")
    .reduce((sum, effect) => sum + effect.effectValue, 0);
  const damagePenalty = state.player.meridianDamageCultivations > 0 ? 20 : 0;
  const cultivationMultiplier = Math.max(0.1, 1 + (cultivationBoost - damagePenalty) / 100);
  const cultivationGain = baseCultivation * actor.efficiency * cultivationMultiplier;
  const activeEffects = state.activeEffects
    .map((effect) =>
      effect.isPermanent ? effect : { ...effect, remainingCultivations: effect.remainingCultivations - 1 },
    )
    .filter((effect) => effect.isPermanent || effect.remainingCultivations > 0);

  const progressResult = addTechniqueExperienceToState(state, techniques.map((technique) => technique.id), contentUseExperience);

  return {
    state: {
      ...progressResult.state,
      player: {
        ...progressResult.state.player,
        cultivation: progressResult.state.player.cultivation + cultivationGain,
        meridianDamageCultivations: Math.max(0, progressResult.state.player.meridianDamageCultivations - 1),
      },
      activeEffects,
    },
    message: [`${actor.name}修炼一轮，获得 ${cultivationGain.toFixed(1)} 修为。`, ...progressResult.messages].join(" "),
  };
}

function contentCandidates(
  state: GameData,
  contentType: ContentType,
  rarity: Rarity,
): GeneratedContent[] {
  return state.generatedContent.filter(
    (content) =>
      content.enabled &&
      content.type === contentType &&
      content.rarity === rarity &&
      canAppearInRealm(content.realmRequired, state.player.realm),
  );
}

function hintForUnknown(unknownType: UnknownType): string {
  if (unknownType === "material") return "一团药性未明的灵光，需请百草道人辨认。";
  if (unknownType === "recipe") return "残页上丹火纹路隐现，需请百草道人梳理。";
  if (unknownType === "technique") return "残卷气机晦涩，需请玄鉴先生断源。";
  return "山川气眼尚未定名，需请玄鉴先生辨脉。";
}

function displayUnknownType(unknownType: UnknownType): string {
  if (unknownType === "material") return "未知灵材";
  if (unknownType === "recipe") return "未知丹方";
  if (unknownType === "technique") return "未知功法";
  return "未知灵脉";
}

function resolveExplore(state: GameData, slot: SlotState, actorId?: string): { state: GameData; message: string } {
  const actor = getActor(state, actorId);
  const unknownType = unknownTypeForExploreSlot(slot.slotType);
  if (!actor || !unknownType) return { state, message: "" };

  const rarity = chooseWeighted<Rarity>(rarityWeights);
  const contentType = contentTypeForUnknownType(unknownType);
  const candidates = contentCandidates(state, contentType, rarity);
  const shouldUseKnown = candidates.length > 0 && rollPercent(50);
  const known = shouldUseKnown ? pickOne(candidates) : undefined;

  if (known) {
    if (known.type === "technique" && state.inventory.ownedTechniqueIds.includes(known.id)) {
      const gainedExperience = getDuplicateTechniqueExperience(known);
      const progressResult = addTechniqueExperienceToState(state, [known.id], gainedExperience);
      return {
        state: progressResult.state,
        message: [
          `${actor.name}参悟到重复功法：${known.name}，转化为 ${gainedExperience} 点经验。`,
          ...progressResult.messages,
        ].join(" "),
      };
    }

    if (known.type === "pill_recipe" && state.inventory.recipeIds.includes(known.id)) {
      const gainedUnderstanding = getDuplicateRecipeUnderstanding(known);
      const progressResult = addRecipeUnderstandingToState(state, known.id, gainedUnderstanding);
      return {
        state: progressResult.state,
        message: [
          `${actor.name}整理到重复丹方：${known.name}，转化为 ${gainedUnderstanding} 点理解度。`,
          ...progressResult.messages,
        ].join(" "),
      };
    }

    if (known.type === "spirit_vein" && state.inventory.spiritVeinIds.includes(known.id)) {
      const gainedExperience = getDuplicateSpiritVeinExperience(known);
      const progressResult = addSpiritVeinExperienceToState(state, [known.id], gainedExperience);
      return {
        state: progressResult.state,
        message: [
          `${actor.name}重访已知灵脉：${known.name}，转化为 ${gainedExperience} 点经验。`,
          ...progressResult.messages,
        ].join(" "),
      };
    }

    const nextState = grantContent(state, known);
    return {
      state: nextState,
      message: `${actor.name}探索到已知${displayUnknownType(unknownType).replace("未知", "")}：${known.name}。`,
    };
  }

  const unknown: UnknownItem = {
    id: `unknown_${unknownType}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    unknownType,
    rarity,
    discoveredAtRealm: state.player.realm,
    discoveredFromSlotId: slot.id,
    hintText: hintForUnknown(unknownType),
    identified: false,
  };

  return {
    state: {
      ...state,
      unknownItems: [unknown, ...state.unknownItems].slice(0, 60),
    },
    message: `${actor.name}发现${rarityLabels[rarity]}${displayUnknownType(unknownType)}。`,
  };
}

function resolveSpiritVein(state: GameData, slot: SlotState, actorId?: string): { state: GameData; message: string } {
  const actor = getActor(state, actorId);
  if (!actor) return { state, message: "" };

  const veins = (slot.itemIds ?? [])
    .slice(0, cardSlotLimit)
    .map((id) => state.generatedContent.find((content) => content.id === id))
    .filter((content): content is SpiritVein => content?.type === "spirit_vein");

  if (veins.length === 0) return { state, message: "" };

  const gain = veins.reduce(
    (sum, vein) => sum + Math.max(1, Math.floor(getSpiritVeinStoneGain(vein) * (vein.stability / 100))),
    0,
  );
  const stoneBoost = state.activeEffects
    .filter((effect) => effect.effectType === "spiritStoneSpeed")
    .reduce((sum, effect) => sum + effect.effectValue, 0);
  const stoneMultiplier = Math.max(0, 1 + stoneBoost / 100);
  const finalGain = Math.max(1, Math.floor(gain * actor.efficiency * stoneMultiplier));
  const progressResult = addSpiritVeinExperienceToState(state, veins.map((vein) => vein.id), contentUseExperience);
  return {
    state: {
      ...progressResult.state,
      player: {
        ...progressResult.state.player,
        spiritStones: progressResult.state.player.spiritStones + finalGain,
      },
    },
    message: [`${actor.name}照看 ${veins.length} 条灵脉，凝出 ${finalGain} 灵石。`, ...progressResult.messages].join(" "),
  };
}

function resolveCombat(state: GameData, actorId?: string): { state: GameData; message: string } {
  const actor = getActor(state, actorId);
  if (!actor) return { state, message: "" };

  const damage = getActorAttackDamage(actor, state);
  const monsterHp = state.monster.hp - damage;
  const monsterName = describeMonster(state.monster);

  if (monsterHp > 0) {
    return {
      state: {
        ...state,
        monster: {
          ...state.monster,
          hp: monsterHp,
        },
      },
      message: `${actor.name}攻击${monsterName}，造成 ${damage} 点伤害。`,
    };
  }

  const gainedStones = randomInt(state.monster.stoneRewardMin, state.monster.stoneRewardMax);
  const material = pickCombatMaterialDrop(state);
  const materialCounts = material
    ? {
        ...state.inventory.materialCounts,
        [material.id]: (state.inventory.materialCounts[material.id] ?? 0) + 1,
      }
    : state.inventory.materialCounts;
  const killCount = state.monsterKillCount + 1;

  return {
    state: {
      ...state,
      player: {
        ...state.player,
        spiritStones: state.player.spiritStones + gainedStones,
      },
      inventory: {
        ...state.inventory,
        materialCounts,
      },
      monster: createMonster(state.player.realm, killCount),
      monsterKillCount: killCount,
    },
    message: `${actor.name}击杀${monsterName}，获得 ${gainedStones} 灵石${material ? `，掉落${material.name}` : ""}。`,
  };
}

function resolveAlchemy(state: GameData, slot: SlotState, actorId?: string): { state: GameData; message: string } {
  const actor = getActor(state, actorId);
  const recipe = state.generatedContent.find(
    (content): content is PillRecipe => content.id === slot.itemId && content.type === "pill_recipe",
  );

  if (!actor || !recipe || !slot.consumedMaterials) return { state, message: "" };

  const result = resolvePreparedPill(state, recipe);
  const progressResult = addRecipeUnderstandingToState(result.state, recipe.id, contentUseExperience);

  return {
    state: progressResult.state,
    message: [`${actor.name}守着丹药锅完成一炉。${result.message}`, ...progressResult.messages].join(" "),
  };
}

function assignActorState(state: GameData, actorId: string, slotId: string, now: number): GameData {
  const targetSlot = state.slots.find((slot) => slot.id === slotId);
  const actor = state.actors.find((item) => item.id === actorId);
  if (!targetSlot || !actor || !slotNeedsActor(targetSlot.slotType)) return state;
  if (actor.assignedSlotId === slotId) return state;

  if (targetSlot.status === "waiting_ai") return appendLog(state, "鉴定尚未返回，不能替换槽位。");
  if (isSingleActorSlot(targetSlot.slotType) && activeActorIds(targetSlot).length > 0) {
    return appendLog(state, "鉴定槽一次只能安排一名角色。");
  }

  const previousSlot = actor.assignedSlotId
    ? state.slots.find((slot) => slot.id === actor.assignedSlotId)
    : undefined;
  if (previousSlot?.slotType === "alchemy" && previousSlot.status === "running") {
    return appendLog(state, "丹药锅正在炼制，先清空槽位才能移动角色。");
  }

  const otherActiveActors = state.actors.filter((item) => item.id !== actorId && item.assignedSlotId).length;
  if (!actor.assignedSlotId && otherActiveActors >= state.maxActiveActors) {
    return appendLog(state, `分身并行数已满：${state.maxActiveActors}/${state.maxActiveActors}。`);
  }

  const costResult = payExploreCost(state, targetSlot.slotType);
  if (!costResult.ok) return appendLog(state, costResult.message);
  const paidState = costResult.state;

  const previousSlotId = actor.assignedSlotId;
  const slots = paidState.slots.map((slot) => {
    const slotActorIds = activeActorIds(slot);
    if (slot.id === previousSlotId || slotActorIds.includes(actorId)) {
      const actorIds = slotActorIds.filter((id) => id !== actorId);
      const startedAtByActorId = { ...(slot.startedAtByActorId ?? {}) };
      delete startedAtByActorId[actorId];
      return {
        ...slot,
        actorId: isSingleActorSlot(slot.slotType) ? undefined : slot.actorId,
        actorIds: isSingleActorSlot(slot.slotType) ? slot.actorIds : actorIds,
        startedAtByActorId: isSingleActorSlot(slot.slotType) ? undefined : startedAtByActorId,
        startedAt: actorIds.length > 0 ? slot.startedAt : undefined,
        status: actorIds.length > 0 ? slot.status : releasedSlotStatus({ ...slot, actorIds }),
      } satisfies SlotState;
    }

    if (slot.id === slotId) {
      const itemCount = slot.itemIds?.length ?? (slot.itemId ? 1 : 0);
      if (isSingleActorSlot(slot.slotType)) {
        return {
          ...slot,
          actorId,
          actorIds: undefined,
          status: itemCount > 0 ? "ready" : "idle",
          startedAt: undefined,
          startedAtByActorId: undefined,
        } satisfies SlotState;
      }

      const shouldRun = slot.slotType === "spirit_vein" ? itemCount > 0 : true;
      const actorIds = [...slotActorIds.filter((id) => id !== actorId), actorId];
      return {
        ...slot,
        actorId: undefined,
        actorIds,
        status: shouldRun ? "running" : itemCount > 0 ? "ready" : "idle",
        startedAt: shouldRun ? (slot.startedAt ?? now) : undefined,
        startedAtByActorId: shouldRun
          ? { ...(slot.startedAtByActorId ?? {}), [actorId]: now }
          : slot.startedAtByActorId,
      } satisfies SlotState;
    }

    return slot;
  });

  return {
    ...paidState,
    actors: paidState.actors.map((item) =>
      item.id === actorId
        ? {
            ...item,
            assignedSlotId: slotId,
            status: actorStatusForSlot(targetSlot.slotType),
          }
        : item,
    ),
    slots,
  };
}
export const useGameStore = create<GameStore>((set, get) => ({
  ...bootState(),
  isDrawing: false,
  isIdentifying: false,

  tick: (now: number) => {
    const state = selectGameData(get());
    let nextState = state;
    let changed = false;
    const messages: string[] = [];
    const releasedActorIds = new Set<string>();

    const slots = state.slots.map((slot) => {
      if (slot.status !== "running" || slot.cycleMs <= 0) return slot;

      let nextSlot: SlotState = slot;
      for (const actorId of activeActorIds(slot)) {
        const actorStartedAt = slot.startedAtByActorId?.[actorId] ?? slot.startedAt;
        if (!actorStartedAt || now - actorStartedAt < slot.cycleMs) continue;

        let result: { state: GameData; message: string } = { state: nextState, message: "" };
        if (slot.slotType === "cultivation") result = resolveCultivation(nextState, slot, actorId);
        if (slot.slotType.startsWith("explore_")) result = resolveExplore(nextState, slot, actorId);
        if (slot.slotType === "spirit_vein") result = resolveSpiritVein(nextState, slot, actorId);
        if (slot.slotType === "combat") result = resolveCombat(nextState, actorId);
        if (slot.slotType === "alchemy") result = resolveAlchemy(nextState, slot, actorId);

        nextState = result.state;
        if (result.message) messages.push(result.message);
        changed = true;

        const actorIds = activeActorIds(nextSlot);
        const startedAtByActorId = { ...(nextSlot.startedAtByActorId ?? {}) };

        if (slot.autoRepeat === false) {
          releasedActorIds.add(actorId);
          delete startedAtByActorId[actorId];
          const remainingActorIds = actorIds.filter((id) => id !== actorId);
          nextSlot = {
            ...nextSlot,
            actorId: isSingleActorSlot(slot.slotType) ? undefined : nextSlot.actorId,
            actorIds: remainingActorIds,
            consumedMaterials: slot.slotType === "alchemy" ? undefined : nextSlot.consumedMaterials,
            startedAtByActorId,
            startedAt: remainingActorIds.length > 0 ? nextSlot.startedAt : undefined,
            status: remainingActorIds.length > 0 ? "running" : releasedSlotStatus({ ...nextSlot, actorIds: remainingActorIds }),
            lastMessage: result.message,
          } satisfies SlotState;
          continue;
        }

        const costResult = payExploreCost(nextState, slot.slotType);
        if (!costResult.ok) {
          releasedActorIds.add(actorId);
          messages.push(costResult.message);
          delete startedAtByActorId[actorId];
          const remainingActorIds = actorIds.filter((id) => id !== actorId);
          nextSlot = {
            ...nextSlot,
            actorId: isSingleActorSlot(slot.slotType) ? undefined : nextSlot.actorId,
            actorIds: remainingActorIds,
            consumedMaterials: slot.slotType === "alchemy" ? undefined : nextSlot.consumedMaterials,
            startedAtByActorId,
            startedAt: remainingActorIds.length > 0 ? nextSlot.startedAt : undefined,
            status: remainingActorIds.length > 0 ? "running" : releasedSlotStatus({ ...nextSlot, actorIds: remainingActorIds }),
            lastMessage: result.message,
          } satisfies SlotState;
          continue;
        }

        nextState = costResult.state;
        if (slot.slotType === "alchemy") {
          const recipe = nextState.generatedContent.find(
            (content): content is PillRecipe => content.id === slot.itemId && content.type === "pill_recipe",
          );
          if (!recipe || !canBrew(nextState, recipe)) {
            releasedActorIds.add(actorId);
            if (recipe) messages.push(`丹药锅材料不足：${materialCostText(nextState, recipe)}。`);
            delete startedAtByActorId[actorId];
            nextSlot = {
              ...nextSlot,
              actorId: undefined,
              actorIds: undefined,
              consumedMaterials: undefined,
              startedAt: undefined,
              startedAtByActorId: undefined,
              status: slot.itemId ? "ready" : "idle",
              lastMessage: result.message,
            } satisfies SlotState;
            continue;
          }

          nextState = consumeRecipeMaterials(nextState, recipe);
          nextSlot = {
            ...nextSlot,
            consumedMaterials: recipeMaterialsRecord(recipe),
          } satisfies SlotState;
        }
        startedAtByActorId[actorId] = now;
        nextSlot = {
          ...nextSlot,
          startedAt: nextSlot.startedAt ?? now,
          startedAtByActorId,
          lastMessage: result.message,
        } satisfies SlotState;
      }

      return nextSlot;
    });

    if (!changed) return;

    nextState = {
      ...nextState,
      slots,
      actors: nextState.actors.map((actor) =>
        releasedActorIds.has(actor.id)
          ? ({ ...actor, assignedSlotId: undefined, status: "idle" } satisfies ActorCard)
          : actor,
      ),
      logs: [...messages.reverse(), ...nextState.logs].slice(0, 20),
    };
    saveLocalGame(nextState);
    set(nextState);
  },
  assignActorToSlot: (actorId: string, slotId: string) => {
    const now = Date.now();
    const nextState = prepareAlchemySlotIfReady(assignActorState(selectGameData(get()), actorId, slotId, now), slotId, now);
    saveLocalGame(nextState);
    set(nextState);
    const slot = nextState.slots.find((item) => item.id === slotId);
    if (slot?.slotType.startsWith("identify_") && slot.actorId && slot.itemId) {
      void get().startIdentify(slotId);
    }
  },

  assignUnknownToSlot: (unknownId: string, slotId: string) => {
    const state = selectGameData(get());
    const slot = state.slots.find((item) => item.id === slotId);
    const unknown = state.unknownItems.find((item) => item.id === unknownId);

    if (!slot || !unknown || !canNpcIdentify(slot.slotType, unknown.unknownType)) {
      const nextState = appendLog(state, "这个未知物不适合交给这位 NPC。");
      saveLocalGame(nextState);
      set(nextState);
      return;
    }

    if (slot.status === "waiting_ai") {
      const nextState = appendLog(state, "鉴定尚未返回，不能替换槽位。");
      saveLocalGame(nextState);
      set(nextState);
      return;
    }

    const slots = state.slots.map((item) => {
      if (item.itemId === unknownId) return { ...item, itemId: undefined, status: "idle" } satisfies SlotState;
      if (item.id === slotId) {
        return {
          ...item,
          itemId: unknownId,
          status: item.actorId ? "ready" : "idle",
          startedAt: undefined,
        } satisfies SlotState;
      }
      return item;
    });
    const nextState = { ...state, slots };
    saveLocalGame(nextState);
    set(nextState);

    const nextSlot = slots.find((item) => item.id === slotId);
    if (nextSlot?.actorId && nextSlot.itemId) void get().startIdentify(slotId);
  },

  assignTechniqueToSlot: (techniqueId: string, slotId: string) => {
    const state = selectGameData(get());
    const slot = state.slots.find((item) => item.id === slotId);
    const technique = state.generatedContent.find(
      (content): content is Technique => content.id === techniqueId && content.type === "technique",
    );

    if (!slot || slot.slotType !== "cultivation" || !technique || !state.inventory.ownedTechniqueIds.includes(techniqueId)) {
      const nextState = appendLog(state, "功法只能安置在功法槽。");
      saveLocalGame(nextState);
      set(nextState);
      return;
    }

    const currentIds = slot.itemIds ?? [];
    if (currentIds.includes(techniqueId)) return;
    if (currentIds.length >= cardSlotLimit) {
      const nextState = appendLog(state, `功法槽最多只能安置 ${cardSlotLimit} 门功法。`);
      saveLocalGame(nextState);
      set(nextState);
      return;
    }

    const nextIds = [...currentIds, techniqueId];
    const slots = state.slots.map((item) =>
      item.id === slotId
        ? ({
            ...item,
            itemIds: nextIds,
            status: activeActorIds(item).length > 0 ? "running" : "ready",
            startedAt: activeActorIds(item).length > 0 ? (item.startedAt ?? Date.now()) : undefined,
            startedAtByActorId:
              activeActorIds(item).length > 0
                ? Object.fromEntries(activeActorIds(item).map((id) => [id, item.startedAtByActorId?.[id] ?? Date.now()]))
                : item.startedAtByActorId,
          } satisfies SlotState)
        : item,
    );
    const nextState = appendLog(
      {
        ...state,
        slots,
        inventory: {
          ...state.inventory,
          equippedTechniqueIds: nextIds,
        },
      },
      `${technique.name}已放入功法槽。`,
    );
    saveLocalGame(nextState);
    set(nextState);
  },

  assignSpiritVeinToSlot: (veinId: string, slotId: string) => {
    const state = selectGameData(get());
    const slot = state.slots.find((item) => item.id === slotId);
    const vein = state.generatedContent.find(
      (content): content is SpiritVein => content.id === veinId && content.type === "spirit_vein",
    );

    if (!slot || slot.slotType !== "spirit_vein" || !vein || !state.inventory.spiritVeinIds.includes(veinId)) {
      const nextState = appendLog(state, "这里不能安置这条灵脉。");
      saveLocalGame(nextState);
      set(nextState);
      return;
    }

    const currentIds = slot.itemIds ?? [];
    if (currentIds.includes(veinId)) return;
    if (currentIds.length >= cardSlotLimit) {
      const nextState = appendLog(state, `灵脉槽最多只能安置 ${cardSlotLimit} 条灵脉。`);
      saveLocalGame(nextState);
      set(nextState);
      return;
    }

    const nextIds = [...currentIds, veinId];
    const slots = state.slots.map((item) =>
      item.id === slotId
        ? {
            ...item,
            itemId: undefined,
            itemIds: nextIds,
            startedAt: activeActorIds(item).length > 0 ? Date.now() : undefined,
            startedAtByActorId:
              activeActorIds(item).length > 0
                ? Object.fromEntries(activeActorIds(item).map((id) => [id, Date.now()]))
                : item.startedAtByActorId,
            status: activeActorIds(item).length > 0 ? "running" : "ready",
          } satisfies SlotState
        : item,
    );
    const nextState = appendLog({ ...state, slots }, `${vein.name}已安置入灵脉槽。`);
    saveLocalGame(nextState);
    set(nextState);
  },

  assignRecipeToSlot: (recipeId: string, slotId: string) => {
    const now = Date.now();
    const state = selectGameData(get());
    const slot = state.slots.find((item) => item.id === slotId);
    const recipe = state.generatedContent.find(
      (content): content is PillRecipe => content.id === recipeId && content.type === "pill_recipe",
    );

    if (!slot || slot.slotType !== "alchemy" || !recipe || !state.inventory.recipeIds.includes(recipeId)) {
      const nextState = appendLog(state, "丹方只能放入丹药锅。");
      saveLocalGame(nextState);
      set(nextState);
      return;
    }

    if (slot.status === "running") {
      const nextState = appendLog(state, "丹药锅正在炼制，不能替换丹方。");
      saveLocalGame(nextState);
      set(nextState);
      return;
    }

    const refundedState = refundConsumedMaterials(state, slot.consumedMaterials);
    const slots = refundedState.slots.map((item) =>
      item.id === slotId
        ? ({
            ...item,
            itemId: recipeId,
            consumedMaterials: undefined,
            status: item.actorId ? "ready" : "idle",
            startedAt: undefined,
            startedAtByActorId: undefined,
          } satisfies SlotState)
        : item,
    );
    const nextState = prepareAlchemySlotIfReady(appendLog({ ...state, slots }, `${recipe.name}已放入丹药锅。`), slotId, now);
    saveLocalGame(nextState);
    set(nextState);
  },

  toggleSlotAutoRepeat: (slotId: string) => {
    const state = selectGameData(get());
    const slots = state.slots.map((slot) =>
      slot.id === slotId ? { ...slot, autoRepeat: !(slot.autoRepeat ?? true) } : slot,
    );
    const nextState = { ...state, slots };
    saveLocalGame(nextState);
    set(nextState);
  },

  sellCards: (targets: SellTarget[]) => {
    const state = selectGameData(get());
    const result = applySellTargets(state, targets);

    if (!result) {
      const nextState = appendLog(state, "没有可出售的物品。");
      saveLocalGame(nextState);
      set(nextState);
      return;
    }

    const nextState = appendLog(
      result.state,
      `出售 ${result.soldCount} 件物品，获得 ${result.gained} 灵石。`,
    );
    saveLocalGame(nextState);
    set(nextState);
  },

  refineClone: () => {
    const state = selectGameData(get());
    const cloneCount = getCloneCount(state);
    if (cloneCount >= maxCloneCount) {
      const nextState = appendLog(state, `分身已达上限：${maxCloneCount} 个。`);
      saveLocalGame(nextState);
      set(nextState);
      return;
    }

    const cost = getRefineCloneCost(cloneCount);
    if (state.player.cultivation < cost) {
      const nextState = appendLog(state, `修为不足，炼化下一具分身需要 ${cost} 修为。`);
      saveLocalGame(nextState);
      set(nextState);
      return;
    }

    const clone = createClone(state);
    if (!clone) return;

    const nextCloneCount = cloneCount + 1;
    const nextState = appendLog(
      {
        ...state,
        player: {
          ...state.player,
          cultivation: state.player.cultivation - cost,
        },
        actors: [...state.actors, clone],
        maxActiveActors: getMaxActiveActorsForCloneCount(nextCloneCount),
      },
      `消耗 ${cost} 修为，炼化出${clone.name}。`,
    );
    saveLocalGame(nextState);
    set(nextState);
  },

  clearSlot: (slotId: string) => {
    const state = selectGameData(get());
    const slot = state.slots.find((item) => item.id === slotId);
    if (!slot) return;

    if (slot.status === "waiting_ai") {
      const nextState = appendLog(state, "鉴定尚未返回，不能撤下。");
      saveLocalGame(nextState);
      set(nextState);
      return;
    }

    const clearBaseState = refundConsumedMaterials(state, slot.consumedMaterials);
    const slots = clearBaseState.slots.map((item) =>
      item.id === slotId
        ? ({
            ...item,
            actorId: undefined,
            actorIds: undefined,
            itemId: undefined,
            itemIds: item.slotType === "cultivation" || item.slotType === "spirit_vein" ? [] : item.itemIds,
            consumedMaterials: undefined,
            startedAt: undefined,
            startedAtByActorId: undefined,
            status: "idle",
          } satisfies SlotState)
        : item,
    );
    const actors = clearBaseState.actors.map((actor) =>
      actor.assignedSlotId === slotId
        ? ({ ...actor, assignedSlotId: undefined, status: "idle" } satisfies ActorCard)
        : actor,
    );
    const nextState = {
      ...clearBaseState,
      slots,
      actors,
      inventory: {
        ...clearBaseState.inventory,
        equippedTechniqueIds:
          slot.slotType === "cultivation" ? [] : clearBaseState.inventory.equippedTechniqueIds,
      },
    };
    saveLocalGame(nextState);
    set(nextState);
  },

  startIdentify: async (slotId: string) => {
    const state = selectGameData(get());
    const slot = state.slots.find((item) => item.id === slotId);
    const npcId = slot ? npcForIdentifySlot(slot.slotType) : null;
    const unknown = state.unknownItems.find((item) => item.id === slot?.itemId);

    if (!slot || !npcId || !slot.actorId || !unknown) return;
    if (!canNpcIdentify(slot.slotType, unknown.unknownType)) return;
    if (slot.status === "waiting_ai") return;

    const cost = identifyCosts[unknown.rarity];
    if (state.player.spiritStones < cost) {
      const nextState = appendLog(state, `灵石不足，鉴定${displayUnknownType(unknown.unknownType)}需要 ${cost} 灵石。`);
      saveLocalGame(nextState);
      set(nextState);
      return;
    }

    const requestState = appendLog(
      {
        ...state,
        player: {
          ...state.player,
          spiritStones: state.player.spiritStones - cost,
        },
        slots: state.slots.map((item) =>
          item.id === slotId ? { ...item, status: "waiting_ai", startedAt: Date.now() } : item,
        ),
      },
      `${state.npcs[npcId].name}开始鉴定${rarityLabels[unknown.rarity]}${displayUnknownType(unknown.unknownType)}。`,
    );
    saveLocalGame(requestState);
    set({ ...requestState, isIdentifying: true });

    const availableMaterials = requestState.generatedContent.filter(
      (content): content is Material => content.type === "material",
    );
    const allRecipes = requestState.generatedContent.filter(
      (content): content is PillRecipe => content.type === "pill_recipe",
    );
    const existingIds = new Set(requestState.generatedContent.map((content) => content.id));

    try {
      const response = await requestIdentifyContent({
        unknownId: unknown.id,
        unknownType: unknown.unknownType,
        rarity: unknown.rarity,
        playerRealm: requestState.player.realm,
        npcId,
        npcFavor: requestState.npcs[npcId].favor,
        existingNames: requestState.generatedContent.map((content) => content.name),
        existingContent: requestState.generatedContent,
        availableMaterials,
        allRecipes,
        drawCount: requestState.drawCount + requestState.npcs[npcId].identifyCount + 1,
      });
      const normalized = validateAndNormalizeContent(response.item, existingIds);
      const expectedType = contentTypeForUnknownType(unknown.unknownType);

      set((current) => {
        const latest = selectGameData(current);
        const currentSlot = latest.slots.find((item) => item.id === slotId);
        if (!currentSlot || currentSlot.itemId !== unknown.id) return { isIdentifying: false };

        if (!normalized || normalized.type !== expectedType) {
          const failedState = appendLog(
            {
              ...latest,
              slots: latest.slots.map((item) =>
                item.id === slotId ? { ...item, status: "ready", startedAt: undefined } : item,
              ),
            },
            "鉴定结果没有通过校验，未知物已保留。",
          );
          saveLocalGame(failedState);
          return { ...failedState, isIdentifying: false };
        }

        let nextState = grantContent(latest, normalized);
        nextState = {
          ...nextState,
          unknownItems: nextState.unknownItems.filter((item) => item.id !== unknown.id),
          npcs: {
            ...nextState.npcs,
            [npcId]: {
              ...nextState.npcs[npcId],
              favor: nextState.npcs[npcId].favor + response.favorGain,
              identifyCount: nextState.npcs[npcId].identifyCount + 1,
            },
          },
          slots: nextState.slots.map((item) =>
            item.id === slotId
              ? {
                  ...item,
                  itemId: undefined,
                  status: item.actorId ? "idle" : "idle",
                  startedAt: undefined,
                  lastMessage: response.npcMessage,
                }
              : item,
          ),
          actors: nextState.actors.map((actor) =>
            actor.assignedSlotId === slotId
              ? { ...actor, assignedSlotId: undefined, status: "idle" }
              : actor,
          ),
        };
        nextState = appendLog(
          nextState,
          `${nextState.npcs[npcId].name}鉴定出 ${normalized.name}：${response.npcMessage}`,
        );
        saveLocalGame(nextState);
        return { ...nextState, isIdentifying: false };
      });
    } catch {
      set((current) => {
        const latest = selectGameData(current);
        const failedState = appendLog(
          {
            ...latest,
            slots: latest.slots.map((item) =>
              item.id === slotId ? { ...item, status: "ready", startedAt: undefined } : item,
            ),
          },
          "鉴定请求失败，未知物已保留。",
        );
        saveLocalGame(failedState);
        return { ...failedState, isIdentifying: false };
      });
    }
  },

  cultivate: () => {
    const result = cultivateSystem(selectGameData(get()));
    set(commitResult(result));
  },

  draw: async (poolId: LotteryPoolId) => {
    if (get().isDrawing) return;
    set({ isDrawing: true });
    const result = await drawLottery(selectGameData(get()), poolId);
    set({
      ...commitResult(result),
      isDrawing: false,
    });
  },

  breakthrough: () => {
    const result = breakthroughSystem(selectGameData(get()));
    set(commitResult(result));
  },

  brew: (recipeId: string) => {
    const state = selectGameData(get());
    const result = brewPill(state, recipeId);
    if (result.state === state) {
      set(commitResult(result));
      return;
    }
    const progressResult = addRecipeUnderstandingToState(result.state, recipeId, contentUseExperience);
    set(commitResult({ state: progressResult.state, message: [result.message, ...progressResult.messages].join(" ") }));
  },

  equipTechnique: (techniqueId: string) => {
    const state = selectGameData(get());
    if (!state.inventory.ownedTechniqueIds.includes(techniqueId)) return;

    const alreadyEquipped = state.inventory.equippedTechniqueIds.includes(techniqueId);
    if (!alreadyEquipped && state.inventory.equippedTechniqueIds.length >= cardSlotLimit) {
      const nextState = appendLog(state, `功法最多同时装备 ${cardSlotLimit} 门。`);
      saveLocalGame(nextState);
      set(nextState);
      return;
    }
    const equippedTechniqueIds = alreadyEquipped
      ? state.inventory.equippedTechniqueIds.filter((id) => id !== techniqueId)
      : [...state.inventory.equippedTechniqueIds, techniqueId];
    const nextState = appendLog(
      {
        ...state,
        inventory: {
          ...state.inventory,
          equippedTechniqueIds,
        },
      },
      alreadyEquipped ? "卸下功法。" : "装备功法。",
    );

    saveLocalGame(nextState);
    set(nextState);
  },

  buyMaterial: (materialId: string) => {
    const state = selectGameData(get());
    const material = state.generatedContent.find(
      (content): content is Material => content.id === materialId && content.type === "material",
    );
    if (!material) return;

    const price = getMaterialBuyPrice(material.sellValue);
    if (state.player.spiritStones < price) {
      const nextState = appendLog(state, `灵石不足，购买${material.name}需要 ${price} 灵石。`);
      saveLocalGame(nextState);
      set(nextState);
      return;
    }

    const nextState = appendLog(
      {
        ...state,
        player: {
          ...state.player,
          spiritStones: state.player.spiritStones - price,
        },
        inventory: {
          ...state.inventory,
          materialCounts: {
            ...state.inventory.materialCounts,
            [materialId]: (state.inventory.materialCounts[materialId] ?? 0) + 1,
          },
        },
      },
      `购买${material.name}，消耗 ${price} 灵石。`,
    );

    saveLocalGame(nextState);
    set(nextState);
  },

  sellMaterial: (materialId: string) => {
    const state = selectGameData(get());
    const count = state.inventory.materialCounts[materialId] ?? 0;
    const material = state.generatedContent.find(
      (content): content is Material => content.id === materialId && content.type === "material",
    );
    if (!material || count <= 0) return;

    const nextState = appendLog(
      {
        ...state,
        player: {
          ...state.player,
          spiritStones: state.player.spiritStones + material.sellValue,
        },
        inventory: {
          ...state.inventory,
          materialCounts: {
            ...state.inventory.materialCounts,
            [materialId]: count - 1,
          },
        },
      },
      `出售${material.name}，获得 ${material.sellValue} 灵石。`,
    );

    saveLocalGame(nextState);
    set(nextState);
  },

  resetGame: () => {
    clearLocalSave();
    const nextState = normalizeGameData(null);
    saveLocalGame(nextState);
    set({ ...nextState, isDrawing: false, isIdentifying: false });
  },
}));
