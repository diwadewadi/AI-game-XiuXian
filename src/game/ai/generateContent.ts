import { validateAndNormalizeContent } from "../content/validators";
import { canAppearInRealm } from "../content/balance";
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
  const availableMaterialIds = state.generatedContent
    .filter(
      (content) =>
        content.type === "material" && canAppearInRealm(content.realmRequired, state.player.realm),
    )
    .map((content) => content.id);
  const rawItems = await requestAiContent({
    realm: state.player.realm,
    rarity,
    contentType,
    count,
    existingNames,
    availableMaterialIds,
    drawCount: state.drawCount + 1,
  });

  return rawItems
    .map((item) => validateAndNormalizeContent(item, existingIds))
    .filter((item): item is GeneratedContent => item !== null);
}
