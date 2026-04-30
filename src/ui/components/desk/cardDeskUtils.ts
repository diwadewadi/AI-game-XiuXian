import type { DragEvent } from "react";
import { realmConfig } from "../../../game/content/balance";
import {
  getContentExperienceThreshold,
  getRecipeSuccessRate,
  getRecipeUnderstandingThreshold,
  getSpiritVeinStoneGain,
  getTechniqueCultivationGain,
} from "../../../game/systems/progression/contentProgression";
import { getTechniqueDamageBonus } from "../../../game/systems/combat/combatSystem";
import type {
  ActorCard,
  ContentType,
  GeneratedContent,
  SellTarget,
  SlotState,
  UnknownType,
} from "../../../game/state/gameTypes";

export type DragPayload = {
  kind: "actor" | "unknown" | "technique" | "vein" | "recipe";
  id: string;
};

export type SelectedCard = DragPayload | null;
export type SaleSelection = SellTarget[];

export function cardPayload(kind: DragPayload["kind"], id: string): string {
  return JSON.stringify({ kind, id });
}

export function readPayload(event: DragEvent): DragPayload | null {
  const raw = event.dataTransfer.getData("application/x-xiuxian-card");
  if (!raw) return null;

  try {
    return JSON.parse(raw) as DragPayload;
  } catch {
    return null;
  }
}

export function unknownLabel(type: UnknownType): string {
  if (type === "material") return "未知灵材";
  if (type === "recipe") return "未知丹方";
  if (type === "technique") return "未知功法";
  return "未知灵脉";
}

export function contentLabel(type: ContentType): string {
  if (type === "material") return "灵材";
  if (type === "pill_recipe") return "丹方";
  if (type === "technique") return "功法";
  return "灵脉";
}

export function statusLabel(actor: ActorCard): string {
  if (actor.status === "cultivating") return "修炼中";
  if (actor.status === "exploring") return "探索中";
  if (actor.status === "identifying") return "请教中";
  if (actor.status === "gathering_vein") return "驻守中";
  if (actor.status === "fighting") return "战斗中";
  if (actor.status === "alchemy") return "炼丹中";
  return "闲置";
}

export function contentDetail(content: GeneratedContent): string {
  if (content.type === "material") return `出售 ${content.sellValue} 灵石`;
  if (content.type === "technique") {
    return `Lv.${content.level} 修为 +${getTechniqueCultivationGain(content).toFixed(1)} / 伤害 +${getTechniqueDamageBonus(content).toFixed(1)} / 经验 ${content.experience}/${getContentExperienceThreshold(content.level, content.rarity)}`;
  }
  if (content.type === "pill_recipe") {
    return `理解 Lv.${content.understandingLevel} 成功率 ${getRecipeSuccessRate(content).toFixed(0)}% / ${content.understanding}/${getRecipeUnderstandingThreshold(content.understandingLevel, content.rarity)}`;
  }
  return `Lv.${content.level} 每轮 +${getSpiritVeinStoneGain(content).toFixed(1)} 灵石 / 经验 ${content.experience}/${getContentExperienceThreshold(content.level, content.rarity)}`;
}

export function progressPercent(slot: SlotState, now: number): number {
  if (slot.status !== "running" || !slot.startedAt || slot.cycleMs <= 0) return 0;
  return Math.min(100, ((now - slot.startedAt) / slot.cycleMs) * 100);
}

export function progressFrom(startedAt: number | undefined, cycleMs: number, now: number): number {
  if (!startedAt || cycleMs <= 0) return 0;
  return Math.min(100, ((now - startedAt) / cycleMs) * 100);
}

export function displayActorName(actor: ActorCard): string {
  if (actor.kind === "main_body") return "本体";
  if (actor.id === "actor_clone_1") return "纸傀分身";
  return actor.name;
}

export function displayRealm(realm: string): string {
  return realm in realmConfig ? realm : "炼气一层";
}

export function saleKey(target: SellTarget): string {
  return `${target.kind}:${target.id}`;
}
