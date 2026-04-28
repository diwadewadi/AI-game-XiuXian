import { Leaf, Sparkles } from "lucide-react";
import { realmConfig } from "../../game/content/balance";
import { useGameStore } from "../../game/state/gameStore";

export function CultivationPanel() {
  const player = useGameStore((state) => state.player);
  const cultivate = useGameStore((state) => state.cultivate);
  const breakthrough = useGameStore((state) => state.breakthrough);
  const target = realmConfig[player.realm].breakthroughCultivation;
  const canBreakthrough = player.cultivation >= target;

  return (
    <section className="panel">
      <h2>修行</h2>
      <div className="button-row">
        <button className="primary-button" type="button" onClick={cultivate}>
          <Leaf size={18} />
          修行
        </button>
        <button
          className="secondary-button"
          type="button"
          onClick={breakthrough}
          disabled={!canBreakthrough}
        >
          <Sparkles size={18} />
          突破
        </button>
      </div>
      <p className="item-desc">
        每次修行都会立刻获得修为和灵石。功法提高修为收益，灵脉提高灵石收益。
      </p>
    </section>
  );
}
