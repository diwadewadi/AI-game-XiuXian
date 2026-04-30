import type {
  ContentType,
  GeneratedContent,
  Material,
  NpcId,
  PillRecipe,
  Rarity,
  Realm,
  UnknownType,
} from "../state/gameTypes";
import { createContentId } from "../content/ids";
import {
  getMaterialSellValueRange,
  getRecipeRange,
  getSpiritVeinRange,
  getTechniqueBudget,
} from "../content/balance";
import { randomInt } from "../systems/random";
import { isAiConfigured, loadAiSettings, normalizeBaseUrl } from "./aiSettings";

export type GenerateContentRequest = {
  realm: Realm;
  rarity: Rarity;
  contentType: ContentType;
  count: number;
  existingNames: string[];
  existingContent: GeneratedContent[];
  drawCount: number;
};

export type IdentifyContentRequest = {
  unknownId: string;
  unknownType: UnknownType;
  rarity: Rarity;
  playerRealm: Realm;
  npcId: NpcId;
  npcFavor: number;
  existingNames: string[];
  existingContent: GeneratedContent[];
  availableMaterials: Material[];
  allRecipes: PillRecipe[];
  drawCount: number;
};

export type IdentifyContentResponse = {
  item: GeneratedContent;
  npcMessage: string;
  favorGain: number;
};

const techniqueRoots = ["引气诀", "吐纳法", "炼灵篇", "归元功", "玄息诀"];
const materialRoots = ["灵草", "玉髓", "露晶", "赤芝", "星砂"];
const recipeRoots = ["凝气丹方", "聚财丹方", "护脉丹方", "清心丹方", "养元丹方"];
const veinRoots = ["灵泉", "石脉", "月井", "云窟", "玄砂脉"];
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

  return {
    id: createContentId("technique", name),
    type: "technique",
    name,
    realmRequired: request.realm,
    rarity: request.rarity,
    cultivationGain: Math.max(1, budget),
    spiritStoneGain: 0,
    level: 1,
    experience: 0,
    sideEffects: [],
    description: `${name}讲究以灵息牵引周天，适合${request.realm}修士打磨根基。`,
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
  const effectType = Math.random() > 0.5 ? "cultivationSpeed" : "spiritStoneSpeed";

  return {
    id: createContentId("recipe", name),
    type: "pill_recipe",
    name,
    realmRequired: request.realm,
    rarity: request.rarity,
    understandingLevel: 1,
    understanding: 0,
    ingredients: [
      { id: "material_qingling_grass", count: randomInt(1, 3) },
      { id: "material_dew_crystal", count: randomInt(1, 2) },
    ],
    successRate: randomInt(range.successRateMin, range.successRateMax),
    result: {
      name: name.replace("丹方", "丹"),
      effectType,
      effectValue: randomInt(range.effectMin, range.effectMax),
      durationCultivations: randomInt(range.durationMin, range.durationMax),
    },
    description: `${name}记载着一味适合${request.realm}的丹药，服用后永久生效。`,
    source: "ai",
    createdAtDraw: request.drawCount,
    timesDrawn: 0,
    enabled: true,
  };
}

function createSpiritVein(request: GenerateContentRequest): GeneratedContent {
  const name = uniqueName(request.existingNames, veinRoots);
  const range = getSpiritVeinRange(request.realm, request.rarity);

  return {
    id: createContentId("vein", name),
    type: "spirit_vein",
    name,
    realmRequired: request.realm,
    rarity: request.rarity,
    stoneGain: randomInt(range.stoneGainMin, range.stoneGainMax),
    cycleSeconds: randomInt(range.cycleSecondsMin, range.cycleSecondsMax),
    stability: randomInt(range.stabilityMin, range.stabilityMax),
    level: 1,
    experience: 0,
    description: `${name}灵机温和，可安置于洞府中缓慢凝出灵石。`,
    source: "ai",
    createdAtDraw: request.drawCount,
    timesDrawn: 0,
    enabled: true,
  };
}

async function createLocalContent(request: GenerateContentRequest): Promise<GeneratedContent[]> {
  await new Promise((resolve) => window.setTimeout(resolve, 250));

  return Array.from({ length: request.count }, () => {
    if (request.contentType === "technique") return createTechnique(request);
    if (request.contentType === "material") return createMaterial(request);
    if (request.contentType === "pill_recipe") return createRecipe(request);
    return createSpiritVein(request);
  });
}

function compactContent(content: GeneratedContent) {
  if (content.type === "technique") {
    return {
      id: content.id,
      type: content.type,
      name: content.name,
      realmRequired: content.realmRequired,
      rarity: content.rarity,
      cultivationGain: content.cultivationGain,
      spiritStoneGain: content.spiritStoneGain,
      level: content.level,
      experience: content.experience,
      description: content.description,
    };
  }

  if (content.type === "material") {
    return {
      id: content.id,
      type: content.type,
      name: content.name,
      realmRequired: content.realmRequired,
      rarity: content.rarity,
      sellValue: content.sellValue,
      description: content.description,
    };
  }

  if (content.type === "pill_recipe") {
    return {
      id: content.id,
      type: content.type,
      name: content.name,
      realmRequired: content.realmRequired,
      rarity: content.rarity,
      understandingLevel: content.understandingLevel,
      understanding: content.understanding,
      ingredients: content.ingredients,
      successRate: content.successRate,
      result: content.result,
      description: content.description,
    };
  }

  return {
    id: content.id,
    type: content.type,
    name: content.name,
    realmRequired: content.realmRequired,
    rarity: content.rarity,
    stoneGain: content.stoneGain,
    cycleSeconds: content.cycleSeconds,
    stability: content.stability,
    level: content.level,
    experience: content.experience,
    description: content.description,
  };
}

function buildPrompt(request: GenerateContentRequest): string {
  const recipeRange = getRecipeRange(request.realm, request.rarity);
  const materialRange = getMaterialSellValueRange(request.realm, request.rarity);
  const techniqueBudget = getTechniqueBudget(request.realm, request.rarity);
  const recipes = request.existingContent.filter((content) => content.type === "pill_recipe");
  const materials = request.existingContent.filter((content) => content.type === "material");

  const veinRange = getSpiritVeinRange(request.realm, request.rarity);
  const schemaHint =
    request.contentType === "technique"
      ? {
          id: "technique_ascii_snake_id",
          type: "technique",
          name: "中文功法名",
          realmRequired: request.realm,
          rarity: request.rarity,
          cultivationGain: 1,
          spiritStoneGain: 0,
          level: 1,
          experience: 0,
          sideEffects: [],
          description: "一句中文描述",
          source: "ai",
          createdAtDraw: request.drawCount,
          timesDrawn: 0,
          enabled: true,
        }
      : request.contentType === "material"
        ? {
            id: "material_ascii_snake_id",
            type: "material",
            name: "中文灵材名",
            realmRequired: request.realm,
            rarity: request.rarity,
            sellValue: materialRange[0],
            description: "一句中文描述",
            source: "ai",
            createdAtDraw: request.drawCount,
            timesDrawn: 0,
            enabled: true,
          }
        : request.contentType === "pill_recipe"
          ? {
            id: "recipe_ascii_snake_id",
            type: "pill_recipe",
            name: "中文丹方名",
            realmRequired: request.realm,
            rarity: request.rarity,
            understandingLevel: 1,
            understanding: 0,
            ingredients: [{ id: materials[0]?.id ?? "material_qingling_grass", count: 1 }],
            successRate: recipeRange.successRateMin,
            result: {
              name: "中文丹药名",
              effectType: "cultivationSpeed",
              effectValue: recipeRange.effectMin,
              durationCultivations: recipeRange.durationMin,
            },
            description: "一句中文描述",
            source: "ai",
            createdAtDraw: request.drawCount,
            timesDrawn: 0,
            enabled: true,
          }
          : {
              id: "vein_ascii_snake_id",
              type: "spirit_vein",
              name: "中文灵脉名",
              realmRequired: request.realm,
              rarity: request.rarity,
              stoneGain: veinRange.stoneGainMin,
              cycleSeconds: veinRange.cycleSecondsMin,
              stability: veinRange.stabilityMax,
              level: 1,
              experience: 0,
              description: "一句中文描述",
              source: "ai",
              createdAtDraw: request.drawCount,
              timesDrawn: 0,
              enabled: true,
            };

  return JSON.stringify(
    {
      role: "你是修仙 Web 游戏的内容生成器，只产出可被程序校验的 JSON。",
      task: `生成 ${request.count} 个 ${request.contentType} 候选内容。`,
      hardRules: [
        "只返回 JSON 对象，不要 Markdown，不要解释。",
        "顶层格式必须是 {\"items\": [...]}，items 数量必须等于请求数量。",
        "所有文本使用中文，id 使用小写英文、数字和下划线。",
        "不要使用 existingNames 中已经出现的名字。",
        "realmRequired 必须等于目标境界，rarity 必须等于目标稀有度。",
        "source 固定为 ai，createdAtDraw 固定为当前抽数，timesDrawn 为 0，enabled 为 true。",
        "不要生成现代品牌、网络梗、科幻词汇或出戏内容。",
      ],
      numericRules: {
        targetRealm: request.realm,
        targetRarity: request.rarity,
        technique:
          "功法只提供修为，不产出灵石。cultivationGain 由你给出并保持在 techniqueBudget 内，spiritStoneGain 必须固定为 0。",
        techniqueBudget,
        materialSellValueRange: materialRange,
        recipeRange,
        spiritVeinRange: veinRange,
        effectTypes: ["cultivationSpeed", "spiritStoneSpeed"],
      },
      recipeSpecificRules: [
        "如果生成丹方，必须参考 allExistingRecipes 的风格，创作新的相似丹方。",
        "丹方 ingredients 优先使用 availableMaterials 中已有材料 id，数量 1-5，材料种类 1-4。",
        "丹方的 successRate、effectValue、durationCultivations 都由你决定，但保持在 recipeRange 附近。",
      ],
      outputItemSchema: schemaHint,
      existingNames: request.existingNames,
      availableMaterials: materials.map(compactContent),
      allExistingRecipes: recipes.map(compactContent),
    },
    null,
    2,
  );
}

function parseJsonObject(content: unknown): unknown {
  if (typeof content !== "string") {
    if (content && typeof content === "object") return content;
    throw new Error("模型没有返回可解析内容。");
  }

  const trimmed = content.trim();
  try {
    return JSON.parse(trimmed);
  } catch {
    const withoutFence = trimmed.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "");
    const start = withoutFence.indexOf("{");
    const end = withoutFence.lastIndexOf("}");
    if (start >= 0 && end > start) {
      return JSON.parse(withoutFence.slice(start, end + 1));
    }
    throw new Error("模型返回的内容不是 JSON。");
  }
}

async function callChatCompletions(
  request: GenerateContentRequest,
  useResponseFormat: boolean,
): Promise<GeneratedContent[]> {
  const settings = loadAiSettings();
  const baseUrl = normalizeBaseUrl(settings.baseUrl);
  const body = {
    model: settings.model.trim(),
    messages: [
      {
        role: "system",
        content:
          "你是一个严谨的修仙游戏结构化内容生成器。你只能返回一个 JSON 对象，不能返回 Markdown。",
      },
      {
        role: "user",
        content: buildPrompt(request),
      },
    ],
    temperature: 0.9,
    max_tokens: 2200,
    ...(useResponseFormat ? { response_format: { type: "json_object" } } : {}),
  };

  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${settings.apiKey.trim()}`,
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(detail || `AI 请求失败：${response.status}`);
  }

  const payload = (await response.json()) as {
    choices?: Array<{ message?: { content?: unknown } }>;
  };
  const content = payload.choices?.[0]?.message?.content;
  const parsed = parseJsonObject(content) as { items?: unknown[] } | unknown[];
  const items = Array.isArray(parsed) ? parsed : parsed.items;

  if (!Array.isArray(items)) {
    throw new Error("模型 JSON 缺少 items 数组。");
  }

  return items.slice(0, request.count) as GeneratedContent[];
}

async function requestOpenAiContent(request: GenerateContentRequest): Promise<GeneratedContent[]> {
  try {
    return await callChatCompletions(request, true);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (!message.toLowerCase().includes("response_format")) throw error;
    return callChatCompletions(request, false);
  }
}

export async function requestAiContent(request: GenerateContentRequest): Promise<GeneratedContent[]> {
  const settings = loadAiSettings();
  if (!isAiConfigured(settings)) {
    return createLocalContent(request);
  }

  try {
    return await requestOpenAiContent(request);
  } catch (error) {
    console.warn("AI 生成失败，已回退到本地模拟内容。", error);
    return createLocalContent(request);
  }
}

function unknownTypeToContentType(unknownType: UnknownType): ContentType {
  return unknownType === "recipe" ? "pill_recipe" : unknownType;
}

async function createLocalIdentifiedContent(
  request: IdentifyContentRequest,
): Promise<IdentifyContentResponse> {
  await new Promise((resolve) => window.setTimeout(resolve, 350));
  const generated = await createLocalContent({
    realm: request.playerRealm,
    rarity: request.rarity,
    contentType: unknownTypeToContentType(request.unknownType),
    count: 1,
    existingNames: request.existingNames,
    existingContent: request.existingContent,
    drawCount: request.drawCount,
  });

  return {
    item: generated[0],
    npcMessage:
      request.npcId === "baicao"
        ? "此物药性已明，可入库备用。"
        : "其气机脉络已经辨清，可以放心收录。",
    favorGain: Math.max(1, Math.floor(1 + request.npcFavor / 20)),
  };
}

function buildIdentifyPrompt(request: IdentifyContentRequest): string {
  const contentType = unknownTypeToContentType(request.unknownType);
  const materialRange = getMaterialSellValueRange(request.playerRealm, request.rarity);
  const recipeRange = getRecipeRange(request.playerRealm, request.rarity);
  const techniqueBudget = getTechniqueBudget(request.playerRealm, request.rarity);
  const spiritVeinRange = getSpiritVeinRange(request.playerRealm, request.rarity);

  return JSON.stringify(
    {
      role:
        request.npcId === "baicao"
          ? "你是百草道人，负责鉴定修仙游戏中的灵材和丹方。"
          : "你是玄鉴先生，负责鉴定修仙游戏中的功法和灵脉。",
      task: "把未知物鉴定为一个具体的结构化游戏内容。",
      hardRules: [
        "只返回 JSON 对象，不要 Markdown，不要解释。",
        "顶层格式必须是 {\"item\": {...}, \"npcMessage\": \"...\", \"favorGain\": 1}。",
        "item.type 必须等于 targetContentType。",
        "item.realmRequired 必须等于 playerRealm，item.rarity 必须等于 rarity。",
        "所有展示文本使用中文，id 使用小写英文、数字和下划线。",
        "不要使用 existingNames 中已有名字。",
        "source 固定为 ai，createdAtDraw 固定为 drawCount，timesDrawn 为 0，enabled 为 true。",
        "丹方必须参考 allRecipes 的风格，创作新的相似丹方；ingredients 优先使用 availableMaterials 中已有材料 id。",
        "不要生成现实品牌、现代网络梗、科幻词汇或出戏内容。",
      ],
      unknownId: request.unknownId,
      targetContentType: contentType,
      playerRealm: request.playerRealm,
      rarity: request.rarity,
      npcFavor: request.npcFavor,
      drawCount: request.drawCount,
      numericRules: {
        materialSellValueRange: materialRange,
        recipeRange,
        technique:
          "功法只提供修为，不产出灵石。cultivationGain 由你给出并保持在 techniqueBudget 内，spiritStoneGain 必须固定为 0。",
        techniqueBudget,
        spiritVeinRange,
        effectTypes: ["cultivationSpeed", "spiritStoneSpeed"],
      },
      existingNames: request.existingNames,
      availableMaterials: request.availableMaterials.map(compactContent),
      allRecipes: request.allRecipes.map(compactContent),
    },
    null,
    2,
  );
}

async function callIdentifyCompletions(
  request: IdentifyContentRequest,
  useResponseFormat: boolean,
): Promise<IdentifyContentResponse> {
  const settings = loadAiSettings();
  const baseUrl = normalizeBaseUrl(settings.baseUrl);
  const body = {
    model: settings.model.trim(),
    messages: [
      {
        role: "system",
        content:
          "你是修仙游戏的鉴定 NPC。你只能返回一个 JSON 对象，不能返回 Markdown。",
      },
      {
        role: "user",
        content: buildIdentifyPrompt(request),
      },
    ],
    temperature: 0.85,
    max_tokens: 1800,
    ...(useResponseFormat ? { response_format: { type: "json_object" } } : {}),
  };

  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${settings.apiKey.trim()}`,
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    const detail = await response.text().catch(() => "");
    throw new Error(detail || `AI 鉴定失败：${response.status}`);
  }

  const payload = (await response.json()) as {
    choices?: Array<{ message?: { content?: unknown } }>;
  };
  const parsed = parseJsonObject(payload.choices?.[0]?.message?.content) as
    | IdentifyContentResponse
    | GeneratedContent;

  if (parsed && typeof parsed === "object" && "item" in parsed) {
    return {
      item: parsed.item,
      npcMessage: parsed.npcMessage || "鉴定完成。",
      favorGain: Math.max(1, Number(parsed.favorGain) || 1),
    };
  }

  return {
    item: parsed,
    npcMessage: "鉴定完成。",
    favorGain: 1,
  };
}

async function requestOpenAiIdentify(
  request: IdentifyContentRequest,
): Promise<IdentifyContentResponse> {
  try {
    return await callIdentifyCompletions(request, true);
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (!message.toLowerCase().includes("response_format")) throw error;
    return callIdentifyCompletions(request, false);
  }
}

export async function requestIdentifyContent(
  request: IdentifyContentRequest,
): Promise<IdentifyContentResponse> {
  const settings = loadAiSettings();
  if (!isAiConfigured(settings)) {
    return createLocalIdentifiedContent(request);
  }

  try {
    return await requestOpenAiIdentify(request);
  } catch (error) {
    console.warn("AI 鉴定失败，已回退到本地模拟内容。", error);
    return createLocalIdentifiedContent(request);
  }
}
