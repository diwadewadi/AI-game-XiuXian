import { z } from "zod";

export const realmSchema = z.enum([
  "炼气一层",
  "炼气二层",
  "炼气三层",
  "炼气四层",
  "炼气五层",
  "炼气六层",
  "炼气七层",
  "炼气八层",
  "炼气九层",
  "筑基初期",
  "筑基中期",
  "筑基后期",
  "金丹初期",
]);
export const raritySchema = z.enum(["common", "uncommon", "rare", "epic", "legendary"]);

const baseContentSchema = z.object({
  id: z.string().min(3),
  name: z.string().min(1),
  realmRequired: realmSchema,
  rarity: raritySchema,
  description: z.string().min(1),
  source: z.enum(["seed", "ai"]).default("ai"),
  createdAtDraw: z.number().int().min(0).default(0),
  timesDrawn: z.number().int().min(0).default(0),
  enabled: z.boolean().default(true),
});

export const techniqueSchema = baseContentSchema.extend({
  type: z.literal("technique"),
  cultivationGain: z.number().min(0),
  spiritStoneGain: z.number().min(0),
  level: z.number().int().min(1).default(1),
  experience: z.number().int().min(0).default(0),
  sideEffects: z.array(z.string()).default([]),
});

export const materialSchema = baseContentSchema.extend({
  type: z.literal("material"),
  sellValue: z.number().min(1),
});

export const pillRecipeSchema = baseContentSchema.extend({
  type: z.literal("pill_recipe"),
  understandingLevel: z.number().int().min(1).default(1),
  understanding: z.number().int().min(0).default(0),
  ingredients: z.array(
    z.object({
      id: z.string().min(1),
      count: z.number().int().min(1),
    }),
  ),
  successRate: z.number().min(1).max(100),
  result: z.object({
    name: z.string().min(1),
    effectType: z.enum(["cultivationSpeed", "spiritStoneSpeed"]),
    effectValue: z.number().min(1),
    durationCultivations: z.number().int().min(1),
  }),
});

export const spiritVeinSchema = baseContentSchema.extend({
  type: z.literal("spirit_vein"),
  stoneGain: z.number().min(1),
  cycleSeconds: z.number().min(1),
  stability: z.number().min(1).max(100),
  level: z.number().int().min(1),
  experience: z.number().int().min(0).default(0),
});

export const generatedContentSchema = z.discriminatedUnion("type", [
  techniqueSchema,
  materialSchema,
  pillRecipeSchema,
  spiritVeinSchema,
]);
