import { ArrowUp, FlaskConical, ShoppingBag } from "lucide-react";
import { getMaterialBuyPrice, getRecipeUpgradeCost, rarityLabels } from "../../game/content/balance";
import { useGameStore } from "../../game/state/gameStore";
import type { Material, PillRecipe } from "../../game/state/gameTypes";
import { effectTypeLabels, getEffectiveRecipeSuccessRate } from "../../game/systems/alchemy";

export function AlchemyPanel() {
  const content = useGameStore((state) => state.generatedContent);
  const materialCounts = useGameStore((state) => state.inventory.materialCounts);
  const discoveredMaterialIds = useGameStore((state) => state.inventory.discoveredMaterialIds);
  const recipeIds = useGameStore((state) => state.inventory.recipeIds);
  const recipeLevels = useGameStore((state) => state.inventory.recipeLevels);
  const recipeDiscount = useGameStore((state) => state.permanentEffects.recipeDiscount ?? 0);
  const materialDiscount = useGameStore((state) => state.permanentEffects.materialDiscount ?? 0);
  const gameState = useGameStore((state) => state);
  const brew = useGameStore((state) => state.brew);
  const buyMaterial = useGameStore((state) => state.buyMaterial);
  const upgradeRecipe = useGameStore((state) => state.upgradeRecipe);
  const materials = discoveredMaterialIds
    .map((id) => content.find((entry): entry is Material => entry.id === id && entry.type === "material"))
    .filter((entry): entry is Material => Boolean(entry));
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
        {recipes.map((recipe) => {
          const level = recipeLevels[recipe.id] ?? 1;
          const successRate = getEffectiveRecipeSuccessRate(gameState, recipe);
          const upgradeCost = getRecipeUpgradeCost(recipe.realmRequired, recipe.rarity, level, recipeDiscount);

          return (
            <div className="item-row" key={recipe.id}>
              <div className="item-main">
                <div className="item-title">
                  <span>{recipe.name}</span>
                  <span className={`tag ${recipe.rarity}`}>{rarityLabels[recipe.rarity]}</span>
                  <span className="tag">Lv{level}</span>
                </div>
                <p className="item-desc">
                  成功率 {successRate.toFixed(0)}% / {recipe.result.name}：永久
                  {effectTypeLabels[recipe.result.effectType]} +{recipe.result.effectValue}% / 升级{" "}
                  {upgradeCost} 修为
                  <br />
                  所需：{recipe.ingredients.map((item) => `${getMaterialName(item.id)} x${item.count}`).join("，")}
                  <br />
                  {recipe.description}
                </p>
              </div>
              <button className="icon-button" type="button" title="炼制" onClick={() => brew(recipe.id)}>
                <FlaskConical size={17} />
              </button>
              <button
                className="icon-button"
                type="button"
                title="升级丹方"
                onClick={() => upgradeRecipe(recipe.id)}
              >
                <ArrowUp size={17} />
              </button>
            </div>
          );
        })}
      </div>

      <h2 className="subheading">材料商店</h2>
      <div className="item-list">
        {materials.length === 0 ? <p className="item-desc">还没有发现炼丹材料。</p> : null}
        {materials.map((item) => {
          const count = materialCounts[item.id] ?? 0;
          const price = getMaterialBuyPrice(item.realmRequired, item.rarity, materialDiscount);

          return (
          <div className="item-row" key={item.id}>
            <div className="item-main">
              <div className="item-title">
                <span>{item.name}</span>
                <span className={`tag ${item.rarity}`}>{rarityLabels[item.rarity]}</span>
                <span className="tag">x{count}</span>
              </div>
              <p className="item-desc">
                购买价格 {price} 灵石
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
          </div>
          );
        })}
      </div>
    </section>
  );
}
