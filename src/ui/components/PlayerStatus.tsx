import { realmConfig } from "../../game/content/balance";
import { useGameStore } from "../../game/state/gameStore";

export function PlayerStatus() {
  const player = useGameStore((state) => state.player);
  const activeEffects = useGameStore((state) => state.activeEffects);
  const target = realmConfig[player.realm].breakthroughCultivation;
  const progress = Math.min(100, (player.cultivation / target) * 100);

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
          <span className="value">{player.spiritStones}</span>
        </div>
        <div className="stat-row">
          <span className="muted">经脉受损</span>
          <span className="value">{player.meridianDamageCultivations} 次</span>
        </div>
        <div className="stat-row">
          <span className="muted">生效丹药</span>
          <span className="value">{activeEffects.length}</span>
        </div>
      </div>
    </section>
  );
}
