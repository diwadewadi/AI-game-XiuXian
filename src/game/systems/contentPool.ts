import type { ContentType, GameData, GeneratedContent, Rarity } from "../state/gameTypes";
import { canAppearInRealm } from "../content/balance";

export function getContentCandidates(
  state: GameData,
  type: ContentType,
  rarity: Rarity,
): GeneratedContent[] {
  return state.generatedContent.filter(
    (content) =>
      content.enabled &&
      content.type === type &&
      content.rarity === rarity &&
      canAppearInRealm(content.realmRequired, state.player.realm),
  );
}

export function addOrReplaceContent(state: GameData, content: GeneratedContent): GameData {
  const existingIndex = state.generatedContent.findIndex((item) => item.id === content.id);
  const generatedContent = [...state.generatedContent];

  if (existingIndex >= 0) {
    generatedContent[existingIndex] = content;
  } else {
    generatedContent.push(content);
  }

  return {
    ...state,
    generatedContent,
  };
}
