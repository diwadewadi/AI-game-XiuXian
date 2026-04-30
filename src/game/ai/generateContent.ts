import { validateAndNormalizeContent } from "../content/validators";
import type { ContentType, GameData, GeneratedContent, Rarity } from "../state/gameTypes";
import { requestAiContent } from "./aiClient";

export async function generateValidatedContent(
  state: GameData,
  contentType: ContentType,
  rarity: Rarity,
  count: number,
): Promise<GeneratedContent[]> {
  const existingNames = state.generatedContent.map((content) => content.name);
  const existingIds = new Set(state.generatedContent.map((content) => content.id));
  const rawItems = await requestAiContent({
    realm: state.player.realm,
    rarity,
    contentType,
    count,
    existingNames,
    existingContent: state.generatedContent,
    drawCount: state.drawCount + 1,
  });

  return rawItems
    .map((item) => validateAndNormalizeContent(item, existingIds))
    .filter((item): item is GeneratedContent => item !== null);
}
