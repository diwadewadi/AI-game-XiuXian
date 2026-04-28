import { ArrowUp, Mountain } from "lucide-react";
import { getSpiritVeinUpgradeCost, rarityLabels } from "../../game/content/balance";
import { useGameStore } from "../../game/state/gameStore";
import type { SpiritVein } from "../../game/state/gameTypes";

export function SpiritVeinPanel() {
  const content = useGameStore((state) => state.generatedContent);
  const veinIds = useGameStore((state) => state.inventory.spiritVeinIds);
  const levels = useGameStore((state) => state.inventory.spiritVeinLevels);
  const upgradeSpiritVein = useGameStore((state) => state.upgradeSpiritVein);
  const veins = veinIds
    .map((id) => content.find((item): item is SpiritVein => item.id === id && item.type === "spirit_vein"))
    .filter((item): item is SpiritVein => Boolean(item));

  return (
    <section className="panel">
      <h2>灵脉</h2>
      <div className="item-list">
        {veins.map((vein) => {
          const level = levels[vein.id] ?? 1;
          const cost = getSpiritVeinUpgradeCost(vein.realmRequired, vein.rarity, level);

          return (
            <div className="item-row" key={vein.id}>
              <div className="item-main">
                <div className="item-title">
                  <Mountain size={16} />
                  <span>{vein.name}</span>
                  <span className={`tag ${vein.rarity}`}>{rarityLabels[vein.rarity]}</span>
                  <span className="tag">Lv{level}</span>
                </div>
                <p className="item-desc">
                  每级灵石收益 +{vein.spiritStoneBonus}% / 当前 +{vein.spiritStoneBonus * level}% /
                  升级 {cost} 修为
                  <br />
                  {vein.description}
                </p>
              </div>
              <button
                className="icon-button"
                type="button"
                title="升级灵脉"
                onClick={() => upgradeSpiritVein(vein.id)}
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
