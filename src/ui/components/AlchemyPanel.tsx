import { FlaskConical, Coins } from "lucide-react";
import { rarityLabels } from "../../game/content/balance";
import { useGameStore } from "../../game/state/gameStore";
import type { Material, PillRecipe } from "../../game/state/gameTypes";

export function AlchemyPanel() {
  const content = useGameStore((state) => state.generatedContent);
  const materialCounts = useGameStore((state) => state.inventory.materialCounts);
  const recipeIds = useGameStore((state) => state.inventory.recipeIds);
  const brew = useGameStore((state) => state.brew);
  const sellMaterial = useGameStore((state) => state.sellMaterial);
  const materials = Object.entries(materialCounts)
    .map(([id, count]) => ({
      item: content.find((entry): entry is Material => entry.id === id && entry.type === "material"),
      count,
    }))
    .filter((entry): entry is { item: Material; count: number } => Boolean(entry.item) && entry.count > 0);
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
              </div>
              <p className="item-desc">
                成功率 {recipe.successRate}% / {recipe.result.name}：{recipe.result.effectValue}%
                {recipe.result.effectType === "cultivationSpeed" ? " 修炼速度" : " 灵石获取"}，持续{" "}
                {recipe.result.durationCultivations} 次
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
        {materials.map(({ item, count }) => (
          <div className="item-row" key={item.id}>
            <div className="item-main">
              <div className="item-title">
                <span>{item.name}</span>
                <span className={`tag ${item.rarity}`}>{rarityLabels[item.rarity]}</span>
                <span className="tag">x{count}</span>
              </div>
              <p className="item-desc">
                出售价值 {item.sellValue} 灵石
                <br />
                {item.description}
              </p>
            </div>
            <button
              className="icon-button"
              type="button"
              title="出售"
              onClick={() => sellMaterial(item.id)}
            >
              <Coins size={17} />
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}
