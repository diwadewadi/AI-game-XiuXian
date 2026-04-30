import type {
  ActorStatus,
  ContentType,
  NpcId,
  SlotState,
  SlotType,
  UnknownType,
} from "../../state/gameTypes";

export function slotHasStoredItem(slot: SlotState): boolean {
  return Boolean((slot.itemIds?.length ?? 0) > 0 || slot.itemId);
}

export function isIdentifySlot(slotType: SlotType): boolean {
  return slotType.startsWith("identify_");
}

export function isExploreSlot(slotType: SlotType): boolean {
  return slotType.startsWith("explore_");
}

export function isSingleActorSlot(slotType: SlotType): boolean {
  return isIdentifySlot(slotType) || slotType === "alchemy";
}

export function activeActorIds(slot: SlotState): string[] {
  if (isSingleActorSlot(slot.slotType)) return slot.actorId ? [slot.actorId] : [];
  return slot.actorIds?.length ? slot.actorIds : slot.actorId ? [slot.actorId] : [];
}

export function releasedSlotStatus(slot: SlotState): SlotState["status"] {
  if (slot.slotType === "cultivation" || slot.slotType === "spirit_vein" || slot.slotType === "alchemy" || isIdentifySlot(slot.slotType)) {
    return slotHasStoredItem(slot) ? "ready" : "idle";
  }

  return "idle";
}

export function actorStatusForSlot(slotType: SlotType): ActorStatus {
  if (slotType === "cultivation") return "cultivating";
  if (isExploreSlot(slotType)) return "exploring";
  if (isIdentifySlot(slotType)) return "identifying";
  if (slotType === "combat") return "fighting";
  if (slotType === "alchemy") return "alchemy";
  return "gathering_vein";
}

export function slotNeedsActor(slotType: SlotType): boolean {
  return Boolean(slotType);
}

export function unknownTypeForExploreSlot(slotType: SlotType): UnknownType | null {
  if (slotType === "explore_material") return "material";
  if (slotType === "explore_recipe") return "recipe";
  if (slotType === "explore_technique") return "technique";
  if (slotType === "explore_spirit_vein") return "spirit_vein";
  return null;
}

export function contentTypeForUnknownType(unknownType: UnknownType): ContentType {
  return unknownType === "recipe" ? "pill_recipe" : unknownType;
}

export function npcForIdentifySlot(slotType: SlotType): NpcId | null {
  if (slotType === "identify_baicao") return "baicao";
  if (slotType === "identify_xuanjian") return "xuanjian";
  return null;
}

export function canNpcIdentify(slotType: SlotType, unknownType: UnknownType): boolean {
  if (slotType === "identify_baicao") return unknownType === "material" || unknownType === "recipe";
  if (slotType === "identify_xuanjian") {
    return unknownType === "technique" || unknownType === "spirit_vein";
  }
  return false;
}
