import type { ContentType, GeneratedContent, Rarity, Realm } from "../state/gameTypes";
import { createContentId } from "../content/ids";
import {
  getMaterialSellValueRange,
  getRecipeRange,
  getSpiritVeinBonus,
  getTechniqueBudget,
} from "../content/balance";
import { randomInt } from "../systems/random";

export type GenerateContentRequest = {
  realm: Realm;
  rarity: Rarity;
  contentType: ContentType;
  count: number;
  existingNames: string[];
  availableMaterialIds: string[];
  drawCount: number;
};

const techniqueRoots = ["引气诀", "吐纳法", "炼灵篇", "归元功", "玄息诀"];
const materialRoots = ["灵草", "玉髓", "露晶", "赤芝", "星砂"];
const recipeRoots = ["凝气丹方", "聚财丹方", "护脉丹方", "清心丹方", "养元丹方"];
const spiritVeinRoots = ["灵脉", "灵泉", "矿脉", "地窍", "灵眼"];
const prefixes = ["青木", "玄雷", "流云", "赤霞", "寒泉", "山魄", "月华", "金砂"];

function uniqueName(existingNames: string[], roots: string[]): string {
  for (let attempt = 0; attempt < 20; attempt += 1) {
    const name = `${prefixes[randomInt(0, prefixes.length - 1)]}${roots[randomInt(0, roots.length - 1)]}`;
    if (!existingNames.includes(name)) return name;
  }

  return `${prefixes[randomInt(0, prefixes.length - 1)]}${roots[randomInt(0, roots.length - 1)]}${randomInt(
    1,
    999,
  )}`;
}

function createTechnique(request: GenerateContentRequest): GeneratedContent {
  const name = uniqueName(request.existingNames, techniqueRoots);
  const budget = getTechniqueBudget(request.realm, request.rarity);
  const spiritStoneGain = 0;
  const cultivationGain = Math.max(1, budget);

  return {
    id: createContentId("technique", name),
    type: "technique",
    name,
    realmRequired: request.realm,
    rarity: request.rarity,
    cultivationGain,
    spiritStoneGain,
    sideEffects: [],
    description: `${name}讲究以灵息牵引周天，升级后能稳定提高修行时获得的修为。`,
    source: "ai",
    createdAtDraw: request.drawCount,
    timesDrawn: 0,
    enabled: true,
  };
}

function createMaterial(request: GenerateContentRequest): GeneratedContent {
  const name = uniqueName(request.existingNames, materialRoots);
  const [min, max] = getMaterialSellValueRange(request.realm, request.rarity);

  return {
    id: createContentId("material", name),
    type: "material",
    name,
    realmRequired: request.realm,
    rarity: request.rarity,
    sellValue: randomInt(min, max),
    description: `${name}带着淡淡灵光，可作为炼丹材料，也能出售换取灵石。`,
    source: "ai",
    createdAtDraw: request.drawCount,
    timesDrawn: 0,
    enabled: true,
  };
}

function createRecipe(request: GenerateContentRequest): GeneratedContent {
  const name = uniqueName(request.existingNames, recipeRoots);
  const range = getRecipeRange(request.realm, request.rarity);
  const effectTypes = [
    "cultivationSpeed",
    "alchemySuccess",
    "breakthroughChance",
    "materialDiscount",
    "techniqueDiscount",
    "recipeDiscount",
  ] as const;
  const effectType = effectTypes[randomInt(0, effectTypes.length - 1)];
  const materialIds =
    request.availableMaterialIds.length > 0
      ? request.availableMaterialIds
      : ["material_qingling_grass", "material_dew_crystal"];
  const firstMaterial = materialIds[randomInt(0, materialIds.length - 1)];
  const secondMaterial = materialIds[randomInt(0, materialIds.length - 1)];
  const ingredients =
    firstMaterial === secondMaterial
      ? [{ id: firstMaterial, count: randomInt(2, 4) }]
      : [
          { id: firstMaterial, count: randomInt(1, 3) },
          { id: secondMaterial, count: randomInt(1, 2) },
        ];

  return {
    id: createContentId("recipe", name),
    type: "pill_recipe",
    name,
    realmRequired: request.realm,
    rarity: request.rarity,
    ingredients,
    successRate: randomInt(range.successRateMin, range.successRateMax),
    result: {
      name: name.replace("丹方", "丹"),
      effectType,
      effectValue: Math.max(1, Math.round(randomInt(range.effectMin, range.effectMax) / 12)),
      durationCultivations: 1,
    },
    description: `${name}记载着一味适合${request.realm}的丹药，服用后永久生效，但同类丹药收益会递减。`,
    source: "ai",
    createdAtDraw: request.drawCount,
    timesDrawn: 0,
    enabled: true,
  };
}

function createSpiritVein(request: GenerateContentRequest): GeneratedContent {
  const name = uniqueName(request.existingNames, spiritVeinRoots);

  return {
    id: createContentId("spirit_vein", name),
    type: "spirit_vein",
    name,
    realmRequired: request.realm,
    rarity: request.rarity,
    spiritStoneBonus: getSpiritVeinBonus(request.rarity),
    description: `${name}隐在地气流转之处，掌控后可永久提高修行时获得的灵石。`,
    source: "ai",
    createdAtDraw: request.drawCount,
    timesDrawn: 0,
    enabled: true,
  };
}

export async function requestAiContent(
  request: GenerateContentRequest,
): Promise<GeneratedContent[]> {
  await new Promise((resolve) => window.setTimeout(resolve, 250));

  return Array.from({ length: request.count }, () => {
    if (request.contentType === "technique") return createTechnique(request);
    if (request.contentType === "material") return createMaterial(request);
    if (request.contentType === "spirit_vein") return createSpiritVein(request);
    return createRecipe(request);
  });
}
