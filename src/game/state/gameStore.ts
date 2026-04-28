import { create } from "zustand";
import { clearLocalSave, loadLocalSave, saveLocalGame } from "../save/saveLocal";
import { createInitialGameData } from "../content/seedContent";
import type { GameActionResult, GameData, LotteryPoolId } from "./gameTypes";
import { cultivate as cultivateSystem } from "../systems/cultivation";
import { drawLottery } from "../systems/lottery";
import { breakthrough as breakthroughSystem } from "../systems/breakthrough";
import { brewPill } from "../systems/alchemy";
import {
  buyMaterial as buyMaterialSystem,
  upgradeRecipe as upgradeRecipeSystem,
  upgradeSpiritVein as upgradeSpiritVeinSystem,
  upgradeTechnique as upgradeTechniqueSystem,
} from "../systems/progression";

type GameStore = GameData & {
  isDrawing: boolean;
  cultivate: () => void;
  draw: (poolId: LotteryPoolId) => Promise<void>;
  breakthrough: () => void;
  brew: (recipeId: string) => void;
  equipTechnique: (techniqueId: string) => void;
  buyMaterial: (materialId: string) => void;
  upgradeTechnique: (techniqueId: string) => void;
  upgradeSpiritVein: (veinId: string) => void;
  upgradeRecipe: (recipeId: string) => void;
  resetGame: () => void;
};

function appendLog(state: GameData, message: string): GameData {
  return {
    ...state,
    logs: [message, ...state.logs].slice(0, 12),
  };
}

function commitResult(result: GameActionResult): GameData {
  const nextState = appendLog(result.state, result.message);
  saveLocalGame(nextState);
  return nextState;
}

function bootState(): GameData {
  const initial = createInitialGameData();
  const loaded = loadLocalSave();
  if (!loaded) return initial;

  return {
    ...initial,
    ...loaded,
    player: {
      ...initial.player,
      ...loaded.player,
    },
    inventory: {
      ...initial.inventory,
      ...loaded.inventory,
      techniqueLevels: loaded.inventory.techniqueLevels ?? initial.inventory.techniqueLevels,
      discoveredMaterialIds:
        loaded.inventory.discoveredMaterialIds ?? initial.inventory.discoveredMaterialIds,
      recipeLevels: loaded.inventory.recipeLevels ?? initial.inventory.recipeLevels,
      spiritVeinIds: loaded.inventory.spiritVeinIds ?? initial.inventory.spiritVeinIds,
      spiritVeinLevels: loaded.inventory.spiritVeinLevels ?? initial.inventory.spiritVeinLevels,
    },
    generatedContent: [
      ...loaded.generatedContent,
      ...initial.generatedContent.filter(
        (content) => !loaded.generatedContent.some((item) => item.id === content.id),
      ),
    ],
    activeEffects: loaded.activeEffects ?? [],
    permanentEffects: loaded.permanentEffects ?? {},
    consumedPills: loaded.consumedPills ?? {},
    poolDrawCounts: loaded.poolDrawCounts ?? {},
  };
}

function selectGameData(state: GameStore): GameData {
  return {
    player: state.player,
    inventory: state.inventory,
    activeEffects: state.activeEffects,
    permanentEffects: state.permanentEffects,
    consumedPills: state.consumedPills,
    generatedContent: state.generatedContent,
    drawCount: state.drawCount,
    poolDrawCounts: state.poolDrawCounts,
    lastDraw: state.lastDraw,
    logs: state.logs,
  };
}

export const useGameStore = create<GameStore>((set, get) => ({
  ...bootState(),
  isDrawing: false,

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
    set(commitResult(buyMaterialSystem(selectGameData(get()), materialId)));
  },

  upgradeTechnique: (techniqueId: string) => {
    set(commitResult(upgradeTechniqueSystem(selectGameData(get()), techniqueId)));
  },

  upgradeSpiritVein: (veinId: string) => {
    set(commitResult(upgradeSpiritVeinSystem(selectGameData(get()), veinId)));
  },

  upgradeRecipe: (recipeId: string) => {
    set(commitResult(upgradeRecipeSystem(selectGameData(get()), recipeId)));
  },

  resetGame: () => {
    clearLocalSave();
    const nextState = createInitialGameData();
    saveLocalGame(nextState);
    set({ ...nextState, isDrawing: false });
  },
}));
