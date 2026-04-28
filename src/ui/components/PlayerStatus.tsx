import { realmConfig } from "../../game/content/balance";
import { useGameStore } from "../../game/state/gameStore";
import {
  getCultivationGainPreview,
  getSpiritStoneGainPreview,
  getSpiritVeinStoneBonus,
  getTechniqueCultivationBonus,
} from "../../game/systems/cultivation";

export function PlayerStatus() {
  const player = useGameStore((state) => state.player);
  const gameState = useGameStore((state) => state);
  const permanentEffects = useGameStore((state) => state.permanentEffects);
  const target = realmConfig[player.realm].breakthroughCultivation;
  const progress = Math.min(100, (player.cultivation / target) * 100);
  const cultivationGain = getCultivationGainPreview(gameState);
  const spiritStoneGain = getSpiritStoneGainPreview(gameState);
  const techniqueBonus = getTechniqueCultivationBonus(gameState);
  const veinBonus = getSpiritVeinStoneBonus(gameState);

  return (
    <section className="panel">
      <h2>玩家状态</h2>
      <div className="status-grid">
        <div className="stat-row">
          <span className="muted">境界</span>
          <span className="value">{player.realm}</span>
        </div>
        <div className="stat-row">
          <span className="muted">修为</span>
          <span className="value">
            {Math.floor(player.cultivation)} / {target}
          </span>
        </div>
        <div className="progress-track" aria-label="修为进度">
          <div className="progress-fill" style={{ width: `${progress}%` }} />
        </div>
        <div className="stat-row">
          <span className="muted">灵石</span>
          <span className="value">{Math.floor(player.spiritStones)}</span>
        </div>
        <div className="stat-row">
          <span className="muted">本次修为</span>
          <span className="value">+{cultivationGain.toFixed(1)}</span>
        </div>
        <div className="stat-row">
          <span className="muted">本次灵石</span>
          <span className="value">+{spiritStoneGain.toFixed(1)}</span>
        </div>
        <div className="stat-row">
          <span className="muted">功法修为加成</span>
          <span className="value">+{techniqueBonus.toFixed(0)}%</span>
        </div>
        <div className="stat-row">
          <span className="muted">灵脉灵石加成</span>
          <span className="value">+{veinBonus.toFixed(0)}%</span>
        </div>
        <div className="stat-row">
          <span className="muted">丹药修为加成</span>
          <span className="value">+{(permanentEffects.cultivationSpeed ?? 0).toFixed(1)}%</span>
        </div>
      </div>
    </section>
  );
}
