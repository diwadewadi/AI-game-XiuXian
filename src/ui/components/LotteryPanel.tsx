import { BookOpen, FlaskConical, Gem } from "lucide-react";
import { lotteryPools, rarityLabels } from "../../game/content/balance";
import { useGameStore } from "../../game/state/gameStore";
import type { GeneratedContent, LotteryPoolId } from "../../game/state/gameTypes";
import { getPermanentPillEffectValue } from "../../game/systems/alchemy";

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

  if (reward.type === "pill_recipe") {
    return (
      <p className="item-desc">
      成功率 {reward.successRate}% / {reward.result.name}：永久 +
      {getPermanentPillEffectValue(reward)}%
      {reward.result.effectType === "cultivationSpeed" ? " 修炼速度" : " 灵石获取"}
      <br />
      {reward.description}
    </p>
    );
  }

  return (
    <p className="item-desc">
      每轮灵石 +{reward.stoneGain} / {reward.cycleSeconds} 秒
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
      <p className="item-desc">
        抽奖大概率发现新奖品，小概率抽到已有内容。重复内容会获得 10% 加成。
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
          <RewardDetail reward={lastDraw.reward} />
        </div>
      ) : null}
    </section>
  );
}
