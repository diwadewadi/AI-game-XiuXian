import type { GameData } from "../state/gameTypes";

const saveKey = "xiuxian.v2.prototype.save";

export function loadLocalSave(): GameData | null {
  const raw = localStorage.getItem(saveKey);
  if (!raw) return null;

  try {
    return JSON.parse(raw) as GameData;
  } catch {
    localStorage.removeItem(saveKey);
    return null;
  }
}

export function saveLocalGame(data: GameData): void {
  localStorage.setItem(saveKey, JSON.stringify(data));
}

export function clearLocalSave(): void {
  localStorage.removeItem(saveKey);
}
