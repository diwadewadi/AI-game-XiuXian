import { Check, Plus } from "lucide-react";
import { rarityLabels } from "../../game/content/balance";
import { useGameStore } from "../../game/state/gameStore";
import type { Technique } from "../../game/state/gameTypes";

export function TechniquePanel() {
  const content = useGameStore((state) => state.generatedContent);
  const ownedIds = useGameStore((state) => state.inventory.ownedTechniqueIds);
  const equippedIds = useGameStore((state) => state.inventory.equippedTechniqueIds);
  const fragments = useGameStore((state) => state.inventory.techniqueFragments);
  const equipTechnique = useGameStore((state) => state.equipTechnique);
  const techniques = ownedIds
    .map((id) => content.find((item): item is Technique => item.id === id && item.type === "technique"))
    .filter((item): item is Technique => Boolean(item));

  return (
    <section className="panel">
      <h2>功法</h2>
      <div className="item-list">
        {techniques.map((technique) => {
          const equipped = equippedIds.includes(technique.id);
          return (
            <div className="item-row" key={technique.id}>
              <div className="item-main">
                <div className="item-title">
                  <span>{technique.name}</span>
                  <span className={`tag ${technique.rarity}`}>{rarityLabels[technique.rarity]}</span>
                  {equipped ? <span className="tag">已装备</span> : null}
                </div>
                <p className="item-desc">
                  修为 +{technique.cultivationGain} / 灵石 +{technique.spiritStoneGain}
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
            </div>
          );
        })}
      </div>
    </section>
  );
}
