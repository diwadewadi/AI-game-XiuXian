import { Check, Plus, ArrowUp } from "lucide-react";
import { getTechniqueUpgradeCost, rarityLabels } from "../../game/content/balance";
import { useGameStore } from "../../game/state/gameStore";
import type { Technique } from "../../game/state/gameTypes";

export function TechniquePanel() {
  const content = useGameStore((state) => state.generatedContent);
  const ownedIds = useGameStore((state) => state.inventory.ownedTechniqueIds);
  const equippedIds = useGameStore((state) => state.inventory.equippedTechniqueIds);
  const levels = useGameStore((state) => state.inventory.techniqueLevels);
  const fragments = useGameStore((state) => state.inventory.techniqueFragments);
  const discount = useGameStore((state) => state.permanentEffects.techniqueDiscount ?? 0);
  const equipTechnique = useGameStore((state) => state.equipTechnique);
  const upgradeTechnique = useGameStore((state) => state.upgradeTechnique);
  const techniques = ownedIds
    .map((id) => content.find((item): item is Technique => item.id === id && item.type === "technique"))
    .filter((item): item is Technique => Boolean(item));

  return (
    <section className="panel">
      <h2>功法</h2>
      <div className="item-list">
        {techniques.map((technique) => {
          const equipped = equippedIds.includes(technique.id);
          const level = levels[technique.id] ?? 1;
          const cost = getTechniqueUpgradeCost(technique.realmRequired, technique.rarity, level, discount);
          return (
            <div className="item-row" key={technique.id}>
              <div className="item-main">
                <div className="item-title">
                  <span>{technique.name}</span>
                  <span className={`tag ${technique.rarity}`}>{rarityLabels[technique.rarity]}</span>
                  <span className="tag">Lv{level}</span>
                  {equipped ? <span className="tag">已装备</span> : null}
                </div>
                <p className="item-desc">
                  每级修为加成 +{technique.cultivationGain}% / 当前 +{technique.cultivationGain * level}%
                  / 升级 {cost} 灵石
                  {fragments[technique.id] ? ` / 碎片 ${fragments[technique.id]}` : ""}
                  <br />
                  {technique.description}
                  {technique.sideEffects.length > 0 ? ` 副作用：${technique.sideEffects.join("、")}` : ""}
                </p>
              </div>
              <button
                className="icon-button"
                type="button"
                title={equipped ? "卸下" : "装备"}
                onClick={() => equipTechnique(technique.id)}
              >
                {equipped ? <Check size={17} /> : <Plus size={17} />}
              </button>
              <button
                className="icon-button"
                type="button"
                title="升级"
                onClick={() => upgradeTechnique(technique.id)}
              >
                <ArrowUp size={17} />
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}
