import type { Rarity } from "../state/gameTypes";

export const identifyCosts: Record<Rarity, number> = {
  common: 20,
  uncommon: 60,
  rare: 160,
  epic: 420,
  legendary: 1000,
};

export const raritySellPrices: Record<Rarity, number> = {
  common: 30,
  uncommon: 90,
  rare: 240,
  epic: 700,
  legendary: 1800,
};
