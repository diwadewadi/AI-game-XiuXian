import { BookOpen, FlaskConical, Gem, Mountain } from "lucide-react";
import { lotteryPools, rarityLabels } from "../../game/content/balance";
import { useGameStore } from "../../game/state/gameStore";
import type { GeneratedContent, LotteryPoolId } from "../../game/state/gameTypes";
import { getCurrentLotteryCost } from "../../game/systems/lottery";
import { effectTypeLabels } from "../../game/systems/alchemy";

function discoveryClass(discoveryState: string) {
  if (discoveryState === "new") return "new-discovery";
  if (discoveryState === "duplicate") return "duplicate-discovery";
  return "known-discovery";
}

const poolIcons: Record<LotteryPoolId, typeof Gem> = {
  material: Gem,
  technique: BookOpen,
  pill_recipe: FlaskConical,
  spirit_vein: Mountain,
};

const poolOrder: LotteryPoolId[] = ["material", "technique", "pill_recipe", "spirit_vein"];

function RewardDetail({ reward }: { reward: GeneratedContent }) {
  if (reward.type === "technique") {
    return (
      <p className="item-desc">
        每级修为加成 +{reward.cultivationGain}%
        <br />
        {reward.description}
      </p>
    );
  }

  if (reward.type === "material") {
    return (
      <p className="item-desc">
        已发现后可在材料商店购买。
        <br />
        {reward.description}
      </p>
    );
  }

  if (reward.type === "pill_recipe") {
    return (
      <p className="item-desc">
        成功率 {reward.successRate}% / {reward.result.name}：{reward.result.effectValue}%
        {effectTypeLabels[reward.result.effectType]}永久加成
        <br />
        {reward.description}
      </p>
    );
  }

  return (
    <p className="item-desc">
      {reward.description}
    </p>
  );
}

function SpiritVeinDetail({ reward }: { reward: GeneratedContent }) {
  if (reward.type !== "spirit_vein") return null;

  return (
    <p className="item-desc">
      每级灵石收益 +{reward.spiritStoneBonus}%
      <br />
      {reward.description}
    </p>
  );
}

export function LotteryPanel() {
  const player = useGameStore((state) => state.player);
  const gameState = useGameStore((state) => state);
  const lastDraw = useGameStore((state) => state.lastDraw);
  const draw = useGameStore((state) => state.draw);
  const isDrawing = useGameStore((state) => state.isDrawing);

  return (
    <section className="panel">
      <h2>机缘池</h2>
      <div className="lottery-grid">
        {poolOrder.map((poolId) => {
          const pool = lotteryPools[poolId];
          const Icon = poolIcons[poolId];
          const cost = getCurrentLotteryCost(gameState, poolId);
          const resourceLabel = pool.resource === "spiritStones" ? "灵石" : "修为";
          const affordable =
            pool.resource === "spiritStones" ? player.spiritStones >= cost : player.cultivation >= cost;

          return (
            <button
              className="pool-button"
              type="button"
              key={pool.id}
              onClick={() => void draw(pool.id)}
              disabled={isDrawing || !affordable}
            >
              <Icon size={18} />
              <span className="pool-name">{pool.name}</span>
              <span className="pool-cost">
                {cost} {resourceLabel}
              </span>
            </button>
          );
        })}
      </div>
      <p className="item-desc">
        普通池消耗灵石发现内容；灵脉池消耗修为，可能发现新灵脉，也可能让已有灵脉升级。
      </p>

      {lastDraw ? (
        <div className="draw-result">
          <p className={discoveryClass(lastDraw.discoveryState)}>{lastDraw.message}</p>
          <div className="item-title">
            <span>{lastDraw.reward.name}</span>
            <span className={`tag ${lastDraw.reward.rarity}`}>
              {rarityLabels[lastDraw.reward.rarity]}
            </span>
            <span className="tag">{lotteryPools[lastDraw.poolId].name}</span>
          </div>
          {lastDraw.reward.type === "spirit_vein" ? (
            <SpiritVeinDetail reward={lastDraw.reward} />
          ) : (
            <RewardDetail reward={lastDraw.reward} />
          )}
        </div>
      ) : null}
    </section>
  );
}
