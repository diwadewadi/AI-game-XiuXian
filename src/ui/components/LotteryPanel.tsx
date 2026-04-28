import { BookOpen, FlaskConical, Gem } from "lucide-react";
import { lotteryPools, rarityLabels } from "../../game/content/balance";
import { useGameStore } from "../../game/state/gameStore";
import type { GeneratedContent, LotteryPoolId } from "../../game/state/gameTypes";

function discoveryClass(discoveryState: string) {
  if (discoveryState === "new") return "new-discovery";
  if (discoveryState === "duplicate") return "duplicate-discovery";
  return "known-discovery";
}

const poolIcons: Record<LotteryPoolId, typeof Gem> = {
  material: Gem,
  technique: BookOpen,
  pill_recipe: FlaskConical,
};

const poolOrder: LotteryPoolId[] = ["material", "technique", "pill_recipe"];

function RewardDetail({ reward }: { reward: GeneratedContent }) {
  if (reward.type === "technique") {
    return (
      <p className="item-desc">
        修为 +{reward.cultivationGain} / 灵石 +{reward.spiritStoneGain}
        <br />
        {reward.description}
      </p>
    );
  }

  if (reward.type === "material") {
    return (
      <p className="item-desc">
        出售价值 {reward.sellValue} 灵石
        <br />
        {reward.description}
      </p>
    );
  }

  return (
    <p className="item-desc">
      成功率 {reward.successRate}% / {reward.result.name}：{reward.result.effectValue}%
      {reward.result.effectType === "cultivationSpeed" ? " 修炼速度" : " 灵石获取"}，持续{" "}
      {reward.result.durationCultivations} 次修炼
      <br />
      {reward.description}
    </p>
  );
}

export function LotteryPanel() {
  const player = useGameStore((state) => state.player);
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

          return (
            <button
              className="pool-button"
              type="button"
              key={pool.id}
              onClick={() => void draw(pool.id)}
              disabled={isDrawing || player.spiritStones < pool.cost}
            >
              <Icon size={18} />
              <span className="pool-name">{pool.name}</span>
              <span className="pool-cost">{pool.cost} 灵石</span>
            </button>
          );
        })}
      </div>
      <p className="item-desc">灵材池最便宜，功法池消耗更高，丹方池最高。各池内容越少，新发现概率越高。</p>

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
          <RewardDetail reward={lastDraw.reward} />
        </div>
      ) : null}
    </section>
  );
}
