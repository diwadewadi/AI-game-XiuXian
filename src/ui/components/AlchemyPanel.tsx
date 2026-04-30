import { FlaskConical, Coins, ShoppingBag } from "lucide-react";
import { getMaterialBuyPrice, rarityLabels } from "../../game/content/balance";
import { useGameStore } from "../../game/state/gameStore";
import type { Material, PillRecipe } from "../../game/state/gameTypes";
import { getPermanentPillEffectValue } from "../../game/systems/alchemy";
import {
  getRecipeSuccessRate,
  getRecipeUnderstandingThreshold,
} from "../../game/systems/progression/contentProgression";

export function AlchemyPanel() {
  const content = useGameStore((state) => state.generatedContent);
  const materialCounts = useGameStore((state) => state.inventory.materialCounts);
  const recipeIds = useGameStore((state) => state.inventory.recipeIds);
  const brew = useGameStore((state) => state.brew);
  const buyMaterial = useGameStore((state) => state.buyMaterial);
  const sellMaterial = useGameStore((state) => state.sellMaterial);
  const materials = content.filter((entry): entry is Material => entry.type === "material");
  const recipes = recipeIds
    .map((id) => content.find((entry): entry is PillRecipe => entry.id === id && entry.type === "pill_recipe"))
    .filter((entry): entry is PillRecipe => Boolean(entry));

  const getMaterialName = (id: string) => {
    const material = content.find((entry): entry is Material => entry.id === id && entry.type === "material");
    return material?.name ?? id;
  };

  return (
    <section className="panel">
      <h2>炼丹</h2>

      <div className="item-list">
        {recipes.length === 0 ? <p className="item-desc">还没有掌握丹方。</p> : null}
        {recipes.map((recipe) => (
          <div className="item-row" key={recipe.id}>
            <div className="item-main">
              <div className="item-title">
                <span>{recipe.name}</span>
                <span className={`tag ${recipe.rarity}`}>{rarityLabels[recipe.rarity]}</span>
                <span className="tag">理解 Lv.{recipe.understandingLevel}</span>
              </div>
              <p className="item-desc">
                成功率 {getRecipeSuccessRate(recipe).toFixed(0)}% / 理解 {recipe.understanding}/
                {getRecipeUnderstandingThreshold(recipe.understandingLevel, recipe.rarity)} / {recipe.result.name}：永久 +
                {getPermanentPillEffectValue(recipe)}%
                {recipe.result.effectType === "cultivationSpeed" ? " 修炼速度" : " 灵石获取"}
                <br />
                所需：{recipe.ingredients.map((item) => `${getMaterialName(item.id)} x${item.count}`).join("，")}
                <br />
                {recipe.description}
              </p>
            </div>
            <button className="icon-button" type="button" title="炼制" onClick={() => brew(recipe.id)}>
              <FlaskConical size={17} />
            </button>
          </div>
        ))}
      </div>

      <h2 className="subheading">材料</h2>
      <div className="item-list">
        {materials.length === 0 ? <p className="item-desc">还没有炼丹材料。</p> : null}
        {materials.map((item) => {
          const count = materialCounts[item.id] ?? 0;
          const buyPrice = getMaterialBuyPrice(item.sellValue);

          return (
            <div className="item-row" key={item.id}>
              <div className="item-main">
                <div className="item-title">
                  <span>{item.name}</span>
                  <span className={`tag ${item.rarity}`}>{rarityLabels[item.rarity]}</span>
                  <span className="tag">x{count}</span>
                </div>
                <p className="item-desc">
                  购买 {buyPrice} 灵石 / 出售 {item.sellValue} 灵石
                  <br />
                  {item.description}
                </p>
              </div>
              <button
                className="icon-button"
                type="button"
                title="购买"
                onClick={() => buyMaterial(item.id)}
              >
                <ShoppingBag size={17} />
              </button>
              <button
                className="icon-button"
                type="button"
                title="出售"
                onClick={() => sellMaterial(item.id)}
                disabled={count <= 0}
              >
                <Coins size={17} />
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
