import { create } from "zustand";
import { clearLocalSave, loadLocalSave, saveLocalGame } from "../save/saveLocal";
import { createInitialGameData } from "../content/seedContent";
import type { GameActionResult, GameData, LotteryPoolId, Material } from "./gameTypes";
import { cultivate as cultivateSystem } from "../systems/cultivation";
import { drawLottery } from "../systems/lottery";
import { breakthrough as breakthroughSystem } from "../systems/breakthrough";
import { brewPill } from "../systems/alchemy";

type GameStore = GameData & {
  isDrawing: boolean;
  cultivate: () => void;
  draw: (poolId: LotteryPoolId) => Promise<void>;
  breakthrough: () => void;
  brew: (recipeId: string) => void;
  equipTechnique: (techniqueId: string) => void;
  sellMaterial: (materialId: string) => void;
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
  return loadLocalSave() ?? createInitialGameData();
}

function selectGameData(state: GameStore): GameData {
  return {
    player: state.player,
    inventory: state.inventory,
    activeEffects: state.activeEffects,
    generatedContent: state.generatedContent,
    drawCount: state.drawCount,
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
      : [...state.inventory.equippedTechniqueIds, techniqueId].slice(-3);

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
    set({ ...nextState, isDrawing: false });
  },
}));
