import type { ActorCard, GameData } from "../../state/gameTypes";

export const maxCloneCount = 100;
const baseCloneCultivationCost = 160;
const cloneCostMultiplier = 2.35;

export function getCloneCount(state: Pick<GameData, "actors">): number {
  return state.actors.filter((actor) => actor.kind === "clone").length;
}

export function getRefineCloneCost(cloneCount: number): number {
  return Math.floor(baseCloneCultivationCost * Math.pow(cloneCostMultiplier, cloneCount));
}

export function getMaxActiveActorsForCloneCount(cloneCount: number): number {
  return Math.min(1 + cloneCount, 1 + maxCloneCount);
}

export function createClone(state: Pick<GameData, "actors" | "player">): ActorCard | null {
  const cloneCount = getCloneCount(state);
  if (cloneCount >= maxCloneCount) return null;

  const index = cloneCount + 1;
  let id = `actor_clone_${index}`;
  while (state.actors.some((actor) => actor.id === id)) {
    id = `actor_clone_${index}_${Math.random().toString(36).slice(2, 6)}`;
  }

  return {
    id,
    name: `炼化分身·${index}`,
    kind: "clone",
    realm: state.player.realm,
    status: "idle",
    efficiency: Math.min(0.85, 0.35 + index * 0.08),
  };
}
