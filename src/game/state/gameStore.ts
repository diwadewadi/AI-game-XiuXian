import { create } from "zustand";
import {
  canAppearInRealm,
  getMaterialBuyPrice,
  rarityLabels,
  rarityWeights,
  realmConfig,
} from "../content/balance";
import { validateAndNormalizeContent } from "../content/validators";
import { requestIdentifyContent } from "../ai/aiClient";
import { clearLocalSave, loadLocalSave, saveLocalGame } from "../save/saveLocal";
import { createInitialGameData } from "../content/seedContent";
import type {
  ActorCard,
  ActorStatus,
  ContentType,
  GameActionResult,
  GameData,
  GeneratedContent,
  LotteryPoolId,
  Material,
  NpcId,
  PillRecipe,
  Rarity,
  SlotState,
  SlotType,
  SpiritVein,
  Technique,
  UnknownItem,
  UnknownType,
} from "./gameTypes";
import { brewPill } from "../systems/alchemy";
import { breakthrough as breakthroughSystem } from "../systems/breakthrough";
import { cultivate as cultivateSystem } from "../systems/cultivation";
import { drawLottery } from "../systems/lottery";
import { chooseWeighted, pickOne, rollPercent } from "../systems/random";

type GameStore = GameData & {
  isDrawing: boolean;
  isIdentifying: boolean;
  tick: (now: number) => void;
  assignActorToSlot: (actorId: string, slotId: string) => void;
  assignUnknownToSlot: (unknownId: string, slotId: string) => void;
  assignSpiritVeinToSlot: (veinId: string, slotId: string) => void;
  clearSlot: (slotId: string) => void;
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

const identifyCosts: Record<Rarity, number> = {
  common: 20,
  uncommon: 60,
  rare: 160,
  epic: 420,
  legendary: 1000,
};

function appendLog(state: GameData, message: string): GameData {
  return {
    ...state,
    logs: [message, ...state.logs].slice(0, 20),
  };
}

function commitResult(result: GameActionResult): GameData {
  const nextState = appendLog(result.state, result.message);
  saveLocalGame(nextState);
  return nextState;
}

function normalizeGameData(data: GameData | null): GameData {
  const initial = createInitialGameData();
  if (!data) return initial;

  return {
    ...initial,
    ...data,
    inventory: {
      ...initial.inventory,
      ...data.inventory,
      spiritVeinIds: data.inventory?.spiritVeinIds ?? [],
    },
    actors: data.actors?.length ? data.actors : initial.actors,
    slots: data.slots?.length ? data.slots : initial.slots,
    unknownItems: data.unknownItems ?? [],
    npcs: data.npcs ?? initial.npcs,
    maxActiveActors: data.maxActiveActors ?? initial.maxActiveActors,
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
    maxActiveActors: state.maxActiveActors,
    drawCount: state.drawCount,
    lastDraw: state.lastDraw,
    logs: state.logs,
  };
}

function actorStatusForSlot(slotType: SlotType): ActorStatus {
  if (slotType === "cultivation") return "cultivating";
  if (slotType.startsWith("explore_")) return "exploring";
  if (slotType.startsWith("identify_")) return "identifying";
  return "gathering_vein";
}

function slotNeedsActor(slotType: SlotType): boolean {
  return slotType !== "spirit_vein";
}

function unknownTypeForExploreSlot(slotType: SlotType): UnknownType | null {
  if (slotType === "explore_material") return "material";
  if (slotType === "explore_recipe") return "recipe";
  if (slotType === "explore_technique") return "technique";
  if (slotType === "explore_spirit_vein") return "spirit_vein";
  return null;
}

function contentTypeForUnknownType(unknownType: UnknownType): ContentType {
  return unknownType === "recipe" ? "pill_recipe" : unknownType;
}

function npcForIdentifySlot(slotType: SlotType): NpcId | null {
  if (slotType === "identify_baicao") return "baicao";
  if (slotType === "identify_xuanjian") return "xuanjian";
  return null;
}

function canNpcIdentify(slotType: SlotType, unknownType: UnknownType): boolean {
  if (slotType === "identify_baicao") return unknownType === "material" || unknownType === "recipe";
  if (slotType === "identify_xuanjian") {
    return unknownType === "technique" || unknownType === "spirit_vein";
  }
  return false;
}

function getActor(state: GameData, actorId?: string): ActorCard | undefined {
  return state.actors.find((actor) => actor.id === actorId);
}

function getEquippedTechniques(state: GameData): Technique[] {
  return state.inventory.equippedTechniqueIds
    .map((id) => state.generatedContent.find((content) => content.id === id))
    .filter((content): content is Technique => content?.type === "technique");
}

function grantContent(state: GameData, content: GeneratedContent): GameData {
  const generatedContent = state.generatedContent.some((item) => item.id === content.id)
    ? state.generatedContent.map((item) => (item.id === content.id ? content : item))
    : [...state.generatedContent, content];

  if (content.type === "material") {
    return {
      ...state,
      generatedContent,
      inventory: {
        ...state.inventory,
        materialCounts: {
          ...state.inventory.materialCounts,
          [content.id]: (state.inventory.materialCounts[content.id] ?? 0) + 1,
        },
      },
    };
  }

  if (content.type === "pill_recipe") {
    return {
      ...state,
      generatedContent,
      inventory: {
        ...state.inventory,
        recipeIds: state.inventory.recipeIds.includes(content.id)
          ? state.inventory.recipeIds
          : [...state.inventory.recipeIds, content.id],
      },
    };
  }

  if (content.type === "technique") {
    return {
      ...state,
      generatedContent,
      inventory: {
        ...state.inventory,
        ownedTechniqueIds: state.inventory.ownedTechniqueIds.includes(content.id)
          ? state.inventory.ownedTechniqueIds
          : [...state.inventory.ownedTechniqueIds, content.id],
        equippedTechniqueIds: state.inventory.equippedTechniqueIds.includes(content.id)
          ? state.inventory.equippedTechniqueIds
          : [...state.inventory.equippedTechniqueIds, content.id],
      },
    };
  }

  return {
    ...state,
    generatedContent,
    inventory: {
      ...state.inventory,
      spiritVeinIds: state.inventory.spiritVeinIds.includes(content.id)
        ? state.inventory.spiritVeinIds
        : [...state.inventory.spiritVeinIds, content.id],
    },
  };
}

function resolveCultivation(state: GameData, slot: SlotState): { state: GameData; message: string } {
  const actor = getActor(state, slot.actorId);
  if (!actor) return { state, message: "" };

  const techniques = getEquippedTechniques(state);
  const baseCultivation = Math.max(1, techniques.reduce((sum, item) => sum + item.cultivationGain, 0));
  const baseSpiritStones = techniques.reduce((sum, item) => sum + item.spiritStoneGain, 0);
  const cultivationBoost = state.activeEffects
    .filter((effect) => effect.effectType === "cultivationSpeed")
    .reduce((sum, effect) => sum + effect.effectValue, 0);
  const stoneBoost = state.activeEffects
    .filter((effect) => effect.effectType === "spiritStoneSpeed")
    .reduce((sum, effect) => sum + effect.effectValue, 0);
  const damagePenalty = state.player.meridianDamageCultivations > 0 ? 20 : 0;
  const cultivationMultiplier = Math.max(0.1, 1 + (cultivationBoost - damagePenalty) / 100);
  const stoneMultiplier = Math.max(0, 1 + stoneBoost / 100);
  const realmDrop = realmConfig[state.player.realm].randomStoneDrop;
  const randomStones = rollPercent(realmDrop.chance) ? Math.floor(realmDrop.min + Math.random() * (realmDrop.max - realmDrop.min + 1)) : 0;
  const cultivationGain = baseCultivation * actor.efficiency * cultivationMultiplier;
  const spiritStoneGain = Math.floor((baseSpiritStones * actor.efficiency + randomStones) * stoneMultiplier);
  const activeEffects = state.activeEffects
    .map((effect) =>
      effect.isPermanent ? effect : { ...effect, remainingCultivations: effect.remainingCultivations - 1 },
    )
    .filter((effect) => effect.isPermanent || effect.remainingCultivations > 0);

  return {
    state: {
      ...state,
      player: {
        ...state.player,
        cultivation: state.player.cultivation + cultivationGain,
        spiritStones: state.player.spiritStones + spiritStoneGain,
        meridianDamageCultivations: Math.max(0, state.player.meridianDamageCultivations - 1),
      },
      activeEffects,
    },
    message: `${actor.name}修炼一轮，获得 ${cultivationGain.toFixed(1)} 修为${
      spiritStoneGain > 0 ? `、${spiritStoneGain} 灵石` : ""
    }。`,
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

function resolveExplore(state: GameData, slot: SlotState): { state: GameData; message: string } {
  const actor = getActor(state, slot.actorId);
  const unknownType = unknownTypeForExploreSlot(slot.slotType);
  if (!actor || !unknownType) return { state, message: "" };

  const rarity = chooseWeighted<Rarity>(rarityWeights);
  const contentType = contentTypeForUnknownType(unknownType);
  const candidates = contentCandidates(state, contentType, rarity);
  const shouldUseKnown = candidates.length > 0 && rollPercent(45);
  const known = shouldUseKnown ? pickOne(candidates) : undefined;

  if (known) {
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

function resolveSpiritVein(state: GameData, slot: SlotState): { state: GameData; message: string } {
  const vein = state.generatedContent.find(
    (content): content is SpiritVein => content.id === slot.itemId && content.type === "spirit_vein",
  );
  if (!vein) return { state, message: "" };

  const gain = Math.max(1, Math.floor(vein.stoneGain * vein.level * (vein.stability / 100)));
  return {
    state: {
      ...state,
      player: {
        ...state.player,
        spiritStones: state.player.spiritStones + gain,
      },
    },
    message: `${vein.name}凝出 ${gain} 灵石。`,
  };
}

function assignActorState(state: GameData, actorId: string, slotId: string, now: number): GameData {
  const targetSlot = state.slots.find((slot) => slot.id === slotId);
  const actor = state.actors.find((item) => item.id === actorId);
  if (!targetSlot || !actor || !slotNeedsActor(targetSlot.slotType)) return state;

  if (targetSlot.status === "waiting_ai") return appendLog(state, "鉴定尚未返回，不能替换槽位。");

  const otherActiveActors = state.actors.filter(
    (item) => item.id !== actorId && item.id !== targetSlot.actorId && item.assignedSlotId,
  ).length;
  if (!actor.assignedSlotId && otherActiveActors >= state.maxActiveActors) {
    return appendLog(state, `分身并行数已满：${state.maxActiveActors}/${state.maxActiveActors}。`);
  }

  const slots = state.slots.map((slot) => {
    if (slot.actorId === actorId) {
      return {
        ...slot,
        actorId: undefined,
        status: slot.itemId ? slot.status : "idle",
        startedAt: undefined,
      } satisfies SlotState;
    }

    if (slot.id === slotId) {
      const shouldRun = !slot.slotType.startsWith("identify_");
      return {
        ...slot,
        actorId,
        status: shouldRun ? "running" : slot.itemId ? "ready" : "idle",
        startedAt: shouldRun ? now : undefined,
      } satisfies SlotState;
    }

    return slot;
  });

  return {
    ...state,
    actors: state.actors.map((item) =>
      item.id === actorId
        ? {
            ...item,
            assignedSlotId: slotId,
            status: actorStatusForSlot(targetSlot.slotType),
          }
        : item.assignedSlotId === slotId || item.assignedSlotId === actor.assignedSlotId
          ? { ...item, assignedSlotId: undefined, status: "idle" }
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

    const slots = state.slots.map((slot) => {
      if (slot.status !== "running" || !slot.startedAt || slot.cycleMs <= 0) return slot;
      if (now - slot.startedAt < slot.cycleMs) return slot;

      let result: { state: GameData; message: string } = { state: nextState, message: "" };
      if (slot.slotType === "cultivation") result = resolveCultivation(nextState, slot);
      if (slot.slotType.startsWith("explore_")) result = resolveExplore(nextState, slot);
      if (slot.slotType === "spirit_vein") result = resolveSpiritVein(nextState, slot);

      nextState = result.state;
      if (result.message) messages.push(result.message);
      changed = true;
      return { ...slot, startedAt: now, lastMessage: result.message };
    });

    if (!changed) return;

    nextState = {
      ...nextState,
      slots,
      logs: [...messages.reverse(), ...nextState.logs].slice(0, 20),
    };
    saveLocalGame(nextState);
    set(nextState);
  },

  assignActorToSlot: (actorId: string, slotId: string) => {
    const now = Date.now();
    const nextState = assignActorState(selectGameData(get()), actorId, slotId, now);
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

    const slots = state.slots.map((item) =>
      item.id === slotId
        ? {
            ...item,
            itemId: veinId,
            cycleMs: vein.cycleSeconds * 1000,
            startedAt: Date.now(),
            status: "running",
          } satisfies SlotState
        : item,
    );
    const nextState = appendLog({ ...state, slots }, `${vein.name}已安置入灵脉槽。`);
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

    const slots = state.slots.map((item) =>
      item.id === slotId
        ? ({
            ...item,
            actorId: undefined,
            itemId: undefined,
            startedAt: undefined,
            status: "idle",
          } satisfies SlotState)
        : item,
    );
    const actors = state.actors.map((actor) =>
      actor.assignedSlotId === slotId
        ? ({ ...actor, assignedSlotId: undefined, status: "idle" } satisfies ActorCard)
        : actor,
    );
    const nextState = { ...state, slots, actors };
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
          `${nextState.npcs[npcId].name}鉴定出${normalized.name}：${response.npcMessage}`,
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
    const result = brewPill(selectGameData(get()), recipeId);
    set(commitResult(result));
  },

  equipTechnique: (techniqueId: string) => {
    const state = selectGameData(get());
    if (!state.inventory.ownedTechniqueIds.includes(techniqueId)) return;

    const alreadyEquipped = state.inventory.equippedTechniqueIds.includes(techniqueId);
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
    const nextState = createInitialGameData();
    saveLocalGame(nextState);
    set({ ...nextState, isDrawing: false, isIdentifying: false });
  },
}));
