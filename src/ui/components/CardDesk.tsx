import {
  BookOpen,
  CircleDotDashed,
  FlaskConical,
  Gem,
  Leaf,
  Map,
  ScrollText,
  Sparkles,
  UserRound,
  Waves,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import type { DragEvent } from "react";
import { AiSettingsPanel } from "./AiSettingsPanel";
import { rarityLabels, realmConfig } from "../../game/content/balance";
import { useGameStore } from "../../game/state/gameStore";
import type {
  ActorCard,
  ContentType,
  GeneratedContent,
  SlotState,
  SpiritVein,
  Technique,
  UnknownItem,
  UnknownType,
} from "../../game/state/gameTypes";

type DragPayload = {
  kind: "actor" | "unknown" | "technique" | "vein";
  id: string;
};

type SelectedCard = DragPayload | null;

const exploreIcons: Record<string, typeof Gem> = {
  explore_material: Gem,
  explore_recipe: FlaskConical,
  explore_technique: BookOpen,
  explore_spirit_vein: Waves,
};

function cardPayload(kind: DragPayload["kind"], id: string): string {
  return JSON.stringify({ kind, id });
}

function readPayload(event: DragEvent): DragPayload | null {
  const raw = event.dataTransfer.getData("application/x-xiuxian-card");
  if (!raw) return null;

  try {
    return JSON.parse(raw) as DragPayload;
  } catch {
    return null;
  }
}

function unknownLabel(type: UnknownType): string {
  if (type === "material") return "未知灵材";
  if (type === "recipe") return "未知丹方";
  if (type === "technique") return "未知功法";
  return "未知灵脉";
}

function contentLabel(type: ContentType): string {
  if (type === "material") return "灵材";
  if (type === "pill_recipe") return "丹方";
  if (type === "technique") return "功法";
  return "灵脉";
}

function statusLabel(actor: ActorCard): string {
  if (actor.status === "cultivating") return "修炼中";
  if (actor.status === "exploring") return "探索中";
  if (actor.status === "identifying") return "请教中";
  if (actor.status === "gathering_vein") return "驻守中";
  return "闲置";
}

function contentDetail(content: GeneratedContent): string {
  if (content.type === "material") return `出售 ${content.sellValue} 灵石`;
  if (content.type === "technique") {
    return `修为 +${content.cultivationGain}`;
  }
  if (content.type === "pill_recipe") {
    return `成功率 ${content.successRate}% / ${content.result.name}`;
  }
  return `每轮 +${content.stoneGain} 灵石 / ${content.cycleSeconds} 秒`;
}

function getSlotIcon(slot: SlotState) {
  if (slot.slotType === "cultivation") return Leaf;
  if (slot.slotType === "spirit_vein") return Waves;
  if (slot.slotType.startsWith("identify_")) return CircleDotDashed;
  return exploreIcons[slot.slotType] ?? Map;
}

function progressPercent(slot: SlotState, now: number): number {
  if (slot.status !== "running" || !slot.startedAt || slot.cycleMs <= 0) return 0;
  return Math.min(100, ((now - slot.startedAt) / slot.cycleMs) * 100);
}

function ActorCardView({
  actor,
  selected,
  onSelect,
}: {
  actor: ActorCard;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      className={`desk-card actor-card ${selected ? "selected-card" : ""}`}
      type="button"
      draggable
      onClick={onSelect}
      onDragStart={(event) => {
        event.dataTransfer.setData("application/x-xiuxian-card", cardPayload("actor", actor.id));
      }}
    >
      <div className="card-title">
        <UserRound size={17} />
        <span>{actor.name}</span>
      </div>
      <div className="card-line">
        <span>{actor.realm}</span>
        <span>{Math.round(actor.efficiency * 100)}%</span>
      </div>
      <span className="card-status">{statusLabel(actor)}</span>
    </button>
  );
}

function UnknownCardView({
  item,
  selected,
  onSelect,
}: {
  item: UnknownItem;
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      className={`desk-card unknown-card ${selected ? "selected-card" : ""}`}
      type="button"
      draggable
      onClick={onSelect}
      onDragStart={(event) => {
        event.dataTransfer.setData("application/x-xiuxian-card", cardPayload("unknown", item.id));
      }}
    >
      <div className="card-title">
        <ScrollText size={17} />
        <span>{unknownLabel(item.unknownType)}</span>
      </div>
      <span className={`tag ${item.rarity}`}>{rarityLabels[item.rarity]}</span>
      <p>{item.hintText}</p>
    </button>
  );
}

function ContentCardView({
  content,
  count,
  dragKind,
  selected,
  onSelect,
}: {
  content: GeneratedContent;
  count?: number;
  dragKind?: "technique" | "vein";
  selected: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      className={`desk-card content-card ${selected ? "selected-card" : ""}`}
      type="button"
      draggable={Boolean(dragKind)}
      onClick={onSelect}
      onDragStart={(event) => {
        if (dragKind) {
          event.dataTransfer.setData("application/x-xiuxian-card", cardPayload(dragKind, content.id));
        }
      }}
    >
      <div className="card-title">
        {content.type === "spirit_vein" ? <Waves size={17} /> : <Sparkles size={17} />}
        <span>{content.name}</span>
      </div>
      <div className="card-tags">
        <span className={`tag ${content.rarity}`}>{rarityLabels[content.rarity]}</span>
        <span className="tag">{contentLabel(content.type)}</span>
        {typeof count === "number" ? <span className="tag">x{count}</span> : null}
      </div>
      <p>{contentDetail(content)}</p>
    </button>
  );
}

function SlotView({
  slot,
  actors,
  unknownItems,
  techniques,
  veins,
  now,
  selected,
  onUseSelected,
  onDropCard,
  onClear,
}: {
  slot: SlotState;
  actors: ActorCard[];
  unknownItems: UnknownItem[];
  techniques: Technique[];
  veins: SpiritVein[];
  now: number;
  selected: SelectedCard;
  onUseSelected: (slotId: string) => void;
  onDropCard: (payload: DragPayload, slotId: string) => void;
  onClear: (slotId: string) => void;
}) {
  const Icon = getSlotIcon(slot);
  const actor = actors.find((item) => item.id === slot.actorId);
  const unknown = unknownItems.find((item) => item.id === slot.itemId);
  const slotTechniques = (slot.itemIds ?? [])
    .map((id) => techniques.find((item) => item.id === id))
    .filter((item): item is Technique => Boolean(item));
  const slotVeins = (slot.itemIds ?? [])
    .map((id) => veins.find((item) => item.id === id))
    .filter((item): item is SpiritVein => Boolean(item));
  const multiCount = slot.slotType === "cultivation" || slot.slotType === "spirit_vein"
    ? (slot.itemIds?.length ?? 0)
    : 0;
  const progress = progressPercent(slot, now);
  const selectedReady = Boolean(selected);

  return (
    <section
      className={`action-slot ${slot.status} ${selectedReady ? "slot-ready" : ""}`}
      onDragOver={(event) => event.preventDefault()}
      onDrop={(event) => {
        event.preventDefault();
        const payload = readPayload(event);
        if (payload) onDropCard(payload, slot.id);
      }}
      onClick={() => onUseSelected(slot.id)}
    >
      <div className="slot-header">
        <div>
          <Icon size={18} />
          <span>{slot.name}</span>
        </div>
        <button
          className="tiny-icon-button"
          type="button"
          title="清空"
          onClick={(event) => {
            event.stopPropagation();
            onClear(slot.id);
          }}
        >
          <X size={14} />
        </button>
      </div>

      <div className="slot-body">
        {actor ? <span className="slot-chip">{actor.name}</span> : null}
        {unknown ? <span className="slot-chip">{unknownLabel(unknown.unknownType)}</span> : null}
        {slotTechniques.map((technique) => (
          <span className="slot-chip" key={technique.id}>{technique.name}</span>
        ))}
        {slotVeins.map((vein) => (
          <span className="slot-chip" key={vein.id}>{vein.name}</span>
        ))}
        {slot.slotType === "cultivation" || slot.slotType === "spirit_vein" ? (
          <span className="slot-chip">
            {slot.slotType === "cultivation" ? "功法" : "灵脉"} {multiCount} / 5
          </span>
        ) : null}
        {!actor && !unknown && slotTechniques.length === 0 && slotVeins.length === 0 ? (
          <span className="slot-empty">空槽</span>
        ) : null}
      </div>

      {slot.status === "waiting_ai" ? (
        <div className="ai-wait">
          <span className="spinner" />
          <span>请教中</span>
        </div>
      ) : (
        <div className="cycle-track">
          <div className="cycle-fill" style={{ width: `${progress}%` }} />
        </div>
      )}
      {slot.lastMessage ? <p className="slot-message">{slot.lastMessage}</p> : null}
    </section>
  );
}

export function CardDesk() {
  const [now, setNow] = useState(Date.now());
  const [selected, setSelected] = useState<SelectedCard>(null);
  const player = useGameStore((state) => state.player);
  const activeEffects = useGameStore((state) => state.activeEffects);
  const actors = useGameStore((state) => state.actors);
  const slots = useGameStore((state) => state.slots);
  const unknownItems = useGameStore((state) => state.unknownItems);
  const npcs = useGameStore((state) => state.npcs);
  const maxActiveActors = useGameStore((state) => state.maxActiveActors);
  const content = useGameStore((state) => state.generatedContent);
  const inventory = useGameStore((state) => state.inventory);
  const logs = useGameStore((state) => state.logs);
  const tick = useGameStore((state) => state.tick);
  const assignActorToSlot = useGameStore((state) => state.assignActorToSlot);
  const assignUnknownToSlot = useGameStore((state) => state.assignUnknownToSlot);
  const assignTechniqueToSlot = useGameStore((state) => state.assignTechniqueToSlot);
  const assignSpiritVeinToSlot = useGameStore((state) => state.assignSpiritVeinToSlot);
  const clearSlot = useGameStore((state) => state.clearSlot);
  const breakthrough = useGameStore((state) => state.breakthrough);
  const resetGame = useGameStore((state) => state.resetGame);
  const target = realmConfig[player.realm].breakthroughCultivation;
  const cultivationProgress = Math.min(100, (player.cultivation / target) * 100);
  const activeActorCount = actors.filter((actor) => actor.assignedSlotId).length;

  useEffect(() => {
    const id = window.setInterval(() => {
      const nextNow = Date.now();
      setNow(nextNow);
      tick(nextNow);
    }, 350);

    return () => window.clearInterval(id);
  }, [tick]);

  const groups = useMemo(() => {
    const materials = content.filter((item) => item.type === "material");
    const recipes = inventory.recipeIds
      .map((id) => content.find((item) => item.id === id && item.type === "pill_recipe"))
      .filter((item): item is GeneratedContent => Boolean(item));
    const techniques = inventory.ownedTechniqueIds
      .map((id) => content.find((item) => item.id === id && item.type === "technique"))
      .filter((item): item is Technique => Boolean(item));
    const veins = inventory.spiritVeinIds
      .map((id) => content.find((item): item is SpiritVein => item.id === id && item.type === "spirit_vein"))
      .filter((item): item is SpiritVein => Boolean(item));

    return { materials, recipes, techniques, veins };
  }, [content, inventory]);

  const handlePayload = (payload: DragPayload, slotId: string) => {
    if (payload.kind === "actor") assignActorToSlot(payload.id, slotId);
    if (payload.kind === "unknown") assignUnknownToSlot(payload.id, slotId);
    if (payload.kind === "technique") assignTechniqueToSlot(payload.id, slotId);
    if (payload.kind === "vein") assignSpiritVeinToSlot(payload.id, slotId);
    setSelected(null);
  };

  const useSelected = (slotId: string) => {
    if (!selected) return;
    handlePayload(selected, slotId);
  };

  return (
    <main className="desk-shell">
      <header className="desk-topbar">
        <div>
          <h1>修仙案几</h1>
          <p>卡片槽位 V2</p>
        </div>
        <div className="topbar-actions">
          <AiSettingsPanel />
          <button className="ghost-button" type="button" onClick={breakthrough} disabled={player.cultivation < target}>
            突破
          </button>
          <button className="ghost-button" type="button" onClick={resetGame}>
            重开
          </button>
        </div>
      </header>

      <section className="resource-strip">
        <div>
          <span>境界</span>
          <strong>{player.realm}</strong>
        </div>
        <div>
          <span>修为</span>
          <strong>
            {Math.floor(player.cultivation)} / {target}
          </strong>
          <div className="mini-track">
            <div style={{ width: `${cultivationProgress}%` }} />
          </div>
        </div>
        <div>
          <span>灵石</span>
          <strong>{player.spiritStones}</strong>
        </div>
        <div>
          <span>并行</span>
          <strong>
            {activeActorCount} / {maxActiveActors}
          </strong>
        </div>
        <div>
          <span>丹药</span>
          <strong>{activeEffects.length}</strong>
        </div>
      </section>

      <section className="desk-grid">
        <aside className="desk-column">
          <div className="section-heading">
            <h2>角色</h2>
          </div>
          <div className="card-stack">
            {actors.map((actor) => (
              <ActorCardView
                actor={actor}
                key={actor.id}
                selected={selected?.kind === "actor" && selected.id === actor.id}
                onSelect={() => setSelected({ kind: "actor", id: actor.id })}
              />
            ))}
          </div>

          <div className="npc-board">
            <h2>NPC</h2>
            <div className="npc-row">
              <span>百草道人</span>
              <strong>好感 {npcs.baicao.favor}</strong>
            </div>
            <div className="npc-row">
              <span>玄鉴先生</span>
              <strong>好感 {npcs.xuanjian.favor}</strong>
            </div>
          </div>
        </aside>

        <section className="slot-board">
          {slots.map((slot) => (
            <SlotView
              actors={actors}
              key={slot.id}
              now={now}
              onClear={clearSlot}
              onDropCard={handlePayload}
              onUseSelected={useSelected}
              selected={selected}
              slot={slot}
              techniques={groups.techniques}
              unknownItems={unknownItems}
              veins={groups.veins}
            />
          ))}
        </section>

        <aside className="desk-column library-column">
          <div className="section-heading">
            <h2>未知物</h2>
            {selected ? (
              <button className="tiny-text-button" type="button" onClick={() => setSelected(null)}>
                取消选择
              </button>
            ) : null}
          </div>
          <div className="card-stack scroll-stack">
            {unknownItems.length === 0 ? <p className="empty-note">暂无未知物</p> : null}
            {unknownItems.map((item) => (
              <UnknownCardView
                item={item}
                key={item.id}
                selected={selected?.kind === "unknown" && selected.id === item.id}
                onSelect={() => setSelected({ kind: "unknown", id: item.id })}
              />
            ))}
          </div>

          <div className="section-heading subheading">
            <h2>内容库</h2>
          </div>
          <div className="library-groups">
            <ContentGroup
              title="灵材"
              items={groups.materials}
              counts={inventory.materialCounts}
              selected={selected}
              onSelect={setSelected}
            />
            <ContentGroup
              title="功法"
              items={groups.techniques}
              dragKind="technique"
              selected={selected}
              onSelect={setSelected}
            />
            <ContentGroup title="丹方" items={groups.recipes} selected={selected} onSelect={setSelected} />
            <ContentGroup
              title="灵脉"
              items={groups.veins}
              dragKind="vein"
              selected={selected}
              onSelect={setSelected}
            />
          </div>
        </aside>
      </section>

      <section className="log-dock">
        {logs.slice(0, 8).map((log, index) => (
          <p key={`${log}-${index}`}>{log}</p>
        ))}
      </section>
    </main>
  );
}

function ContentGroup({
  title,
  items,
  counts,
  dragKind,
  selected,
  onSelect,
}: {
  title: string;
  items: GeneratedContent[];
  counts?: Record<string, number>;
  dragKind?: "technique" | "vein";
  selected: SelectedCard;
  onSelect: (card: SelectedCard) => void;
}) {
  return (
    <div className="content-group">
      <h3>{title}</h3>
      {items.length === 0 ? <p className="empty-note">暂无</p> : null}
      <div className="compact-card-grid">
        {items.map((item) => (
          <ContentCardView
            content={item}
            count={counts?.[item.id]}
            dragKind={dragKind}
            key={item.id}
            selected={Boolean(selected && selected.kind === dragKind && selected.id === item.id)}
            onSelect={() => onSelect(dragKind ? { kind: dragKind, id: item.id } : null)}
          />
        ))}
      </div>
    </div>
  );
}
