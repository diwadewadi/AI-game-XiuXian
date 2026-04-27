import { AlchemyPanel } from "../ui/components/AlchemyPanel";
import { CultivationPanel } from "../ui/components/CultivationPanel";
import { LotteryPanel } from "../ui/components/LotteryPanel";
import { PlayerStatus } from "../ui/components/PlayerStatus";
import { TechniquePanel } from "../ui/components/TechniquePanel";
import { useGameStore } from "../game/state/gameStore";

export function App() {
  const logs = useGameStore((state) => state.logs);
  const resetGame = useGameStore((state) => state.resetGame);

  return (
    <main className="app-shell">
      <header className="topbar">
        <div>
          <h1>修仙原型</h1>
          <p>AI 动态机缘池 V1</p>
        </div>
        <button className="ghost-button" type="button" onClick={resetGame}>
          重开
        </button>
      </header>

      <section className="dashboard">
        <PlayerStatus />
        <CultivationPanel />
        <LotteryPanel />
        <TechniquePanel />
        <AlchemyPanel />

        <section className="panel log-panel">
          <h2>日志</h2>
          <div className="log-list">
            {logs.map((log, index) => (
              <p key={`${log}-${index}`}>{log}</p>
            ))}
          </div>
        </section>
      </section>
    </main>
  );
}
