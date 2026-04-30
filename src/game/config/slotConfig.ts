import type { SlotType } from "../state/gameTypes";

export const cardSlotLimit = 5;
export const initialSpiritVeinId = "vein_shallow_spring";

export const exploreCosts: Partial<Record<SlotType, number>> = {
  explore_material: 60,
  explore_technique: 300,
  explore_recipe: 400,
  explore_spirit_vein: 1000,
};

export const slotDisplayNames: Record<SlotType, string> = {
  cultivation: "功法",
  spirit_vein: "灵脉",
  combat: "战斗",
  alchemy: "丹药锅",
  explore_material: "灵材探索",
  explore_recipe: "丹方探索",
  explore_technique: "功法探索",
  explore_spirit_vein: "灵脉探索",
  identify_baicao: "百草道人·鉴定灵材/丹方",
  identify_xuanjian: "玄鉴先生·鉴定功法/灵脉",
};

export const slotOrder: Record<SlotType, number> = {
  spirit_vein: 0,
  cultivation: 1,
  combat: 2,
  alchemy: 3,
  explore_material: 4,
  explore_recipe: 5,
  explore_technique: 6,
  explore_spirit_vein: 7,
  identify_baicao: 8,
  identify_xuanjian: 9,
};

export function displaySlotName(slotType: SlotType): string {
  return slotDisplayNames[slotType];
}

export function getExploreCost(slotType: SlotType): number {
  return exploreCosts[slotType] ?? 0;
}
