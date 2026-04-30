import { raritySellPrices } from "../../config/economyConfig";
import { getProgressionSaleMultiplier } from "../progression/contentProgression";
import type { ActorCard, GameData, GeneratedContent, SellTarget, SlotState, UnknownItem } from "../../state/gameTypes";

export function sellPriceForContent(content: GeneratedContent): number {
  if (content.type === "material") return content.sellValue;
  return Math.max(1, Math.round(raritySellPrices[content.rarity] * getProgressionSaleMultiplier(content)));
}

export function sellPriceForUnknown(unknown: UnknownItem): number {
  return raritySellPrices[unknown.rarity];
}

export function canSellContent(content: GeneratedContent, counts?: Record<string, number>): boolean {
  return content.type !== "material" || (counts?.[content.id] ?? 0) > 0;
}

export function applySellTargets(
  state: GameData,
  targets: SellTarget[],
): { state: GameData; soldCount: number; gained: number } | null {
  const seen = new Set<string>();
  let gained = 0;
  let soldCount = 0;
  const soldContentIds = new Set<string>();
  const soldUnknownIds = new Set<string>();

  for (const target of targets) {
    const key = `${target.kind}:${target.id}`;
    if (seen.has(key)) continue;
    seen.add(key);

    if (target.kind === "unknown") {
      const unknown = state.unknownItems.find((item) => item.id === target.id);
      if (!unknown) continue;
      gained += sellPriceForUnknown(unknown);
      soldUnknownIds.add(target.id);
      soldCount += 1;
      continue;
    }

    const content = state.generatedContent.find((item) => item.id === target.id);
    if (!content) continue;

    if (content.type === "material") {
      if ((state.inventory.materialCounts[content.id] ?? 0) <= 0) continue;
    } else if (content.type === "pill_recipe") {
      if (!state.inventory.recipeIds.includes(content.id)) continue;
    } else if (content.type === "technique") {
      if (!state.inventory.ownedTechniqueIds.includes(content.id)) continue;
    } else if (!state.inventory.spiritVeinIds.includes(content.id)) {
      continue;
    }

    gained += sellPriceForContent(content);
    soldContentIds.add(content.id);
    soldCount += 1;
  }

  if (soldCount === 0) return null;

  const materialCounts = { ...state.inventory.materialCounts };
  for (const id of soldContentIds) {
    const content = state.generatedContent.find((item) => item.id === id);
    if (content?.type === "material") {
      const nextCount = (materialCounts[id] ?? 0) - 1;
      if (nextCount > 0) materialCounts[id] = nextCount;
      else delete materialCounts[id];
    }
  }

  const slots = state.slots.map((slot) => {
    const itemIds = slot.itemIds?.filter((id) => !soldContentIds.has(id));
    const isEmptySpiritVeinSlot = slot.slotType === "spirit_vein" && (itemIds?.length ?? 0) === 0;
    const isSoldSingleItemSlot = Boolean(slot.itemId && soldContentIds.has(slot.itemId));
    if (isSoldSingleItemSlot && slot.consumedMaterials) {
      for (const [id, count] of Object.entries(slot.consumedMaterials)) {
        materialCounts[id] = (materialCounts[id] ?? 0) + count;
      }
    }
    return {
      ...slot,
      itemId: slot.itemId && (soldUnknownIds.has(slot.itemId) || soldContentIds.has(slot.itemId)) ? undefined : slot.itemId,
      itemIds,
      actorId: isEmptySpiritVeinSlot || isSoldSingleItemSlot ? undefined : slot.actorId,
      actorIds: isEmptySpiritVeinSlot || isSoldSingleItemSlot ? undefined : slot.actorIds,
      consumedMaterials: isSoldSingleItemSlot ? undefined : slot.consumedMaterials,
      startedAt: isEmptySpiritVeinSlot || isSoldSingleItemSlot ? undefined : slot.startedAt,
      startedAtByActorId: isEmptySpiritVeinSlot || isSoldSingleItemSlot ? undefined : slot.startedAtByActorId,
      status: isEmptySpiritVeinSlot || isSoldSingleItemSlot ? "idle" : slot.status,
    } satisfies SlotState;
  });
  const releasedSlotIds = new Set(
    state.slots
      .filter(
        (slot) =>
          (slot.slotType === "spirit_vein" &&
            (slot.itemIds ?? []).some((id) => soldContentIds.has(id)) &&
            (slot.itemIds ?? []).filter((id) => !soldContentIds.has(id)).length === 0) ||
          Boolean(slot.itemId && soldContentIds.has(slot.itemId)),
      )
      .map((slot) => slot.id),
  );

  return {
    soldCount,
    gained,
    state: {
      ...state,
      player: {
        ...state.player,
        spiritStones: state.player.spiritStones + gained,
      },
      inventory: {
        ...state.inventory,
        materialCounts,
        ownedTechniqueIds: state.inventory.ownedTechniqueIds.filter((id) => !soldContentIds.has(id)),
        equippedTechniqueIds: state.inventory.equippedTechniqueIds.filter((id) => !soldContentIds.has(id)),
        recipeIds: state.inventory.recipeIds.filter((id) => !soldContentIds.has(id)),
        spiritVeinIds: state.inventory.spiritVeinIds.filter((id) => !soldContentIds.has(id)),
      },
      unknownItems: state.unknownItems.filter((item) => !soldUnknownIds.has(item.id)),
      slots,
      actors: state.actors.map((actor) =>
        actor.assignedSlotId && releasedSlotIds.has(actor.assignedSlotId)
          ? ({ ...actor, assignedSlotId: undefined, status: "idle" } satisfies ActorCard)
          : actor,
      ),
    },
  };
}
