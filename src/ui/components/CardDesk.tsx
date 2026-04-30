import {
  BookOpen,
  Check,
  CircleDotDashed,
  Coins,
  FlaskConical,
  Gem,
  Leaf,
  Map,
  ScrollText,
  Sparkles,
  Sword,
  UserRound,
  Waves,
  X,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { AiSettingsPanel } from "./AiSettingsPanel";
import { rarityLabels, realmConfig } from "../../game/content/balance";
import { exploreCosts, slotOrder } from "../../game/config/slotConfig";
import { useGameStore } from "../../game/state/gameStore";
import { raritySellPrices } from "../../game/config/economyConfig";
import { getCloneCount, getRefineCloneCost, maxCloneCount } from "../../game/systems/actors/cloneSystem";
import { canSellContent, sellPriceForContent } from "../../game/systems/economy/sellSystem";
import { activeActorIds } from "../../game/systems/slots/slotRules";
import {
  cardPayload,
  contentDetail,
  contentLabel,
  displayActorName,
  displayRealm,
  progressFrom,
  progressPercent,
  readPayload,
  saleKey,
  statusLabel,
  unknownLabel,
} from "./desk/cardDeskUtils";
import type { DragPayload, SaleSelection, SelectedCard } from "./desk/cardDeskUtils";
import type {
  ActorCard,
  GeneratedContent,
  MonsterState,
  Material,
  PillRecipe,
  SlotState,
  SellTarget,
  SpiritVein,
  Technique,
  UnknownItem,
} from "../../game/state/gameTypes";

const exploreIcons: Record<string, typeof Gem> = {
  explore_material: Gem,
  explore_recipe: FlaskConical,
  explore_technique: BookOpen,
  explore_spirit_vein: Waves,
};

function getSlotIcon(slot: SlotState) {
  if (slot.slotType === "cultivation") return Leaf;
  if (slot.slotType === "spirit_vein") return Waves;
  if (slot.slotType === "combat") return Sword;
  if (slot.slotType === "alchemy") return FlaskConical;
  if (slot.slotType.startsWith("identify_")) return CircleDotDashed;
  return exploreIcons[slot.slotType] ?? Map;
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
        <span>{displayActorName(actor)}</span>
      </div>
      <div className="card-line">
        <span>{displayRealm(actor.realm)}</span>
        <span>{Math.round(actor.efficiency * 100)}%</span>
      </div>
      <span className="card-status">{statusLabel(actor)}</span>
    </button>
  );
}

function UnknownCardView({
  item,
  selected,
  selling,
  onSelect,
}: {
  item: UnknownItem;
  selected: boolean;
  selling: boolean;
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
      {selling ? <span className="tag">售 {raritySellPrices[item.rarity]}</span> : null}
      <p>{item.hintText}</p>
    </button>
  );
}

function ContentCardView({
  content,
  count,
  dragKind,
  selected,
  selling,
  saleSelected,
  sellable,
  onSelect,
}: {
  content: GeneratedContent;
  count?: number;
  dragKind?: "technique" | "vein" | "recipe";
  selected: boolean;
  selling: boolean;
  saleSelected: boolean;
  sellable: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      className={`desk-card content-card ${selected || saleSelected ? "selected-card" : ""} ${
        selling && !sellable ? "unsellable-card" : ""
      }`}
      type="button"
      draggable={!selling && Boolean(dragKind)}
      disabled={selling && !sellable}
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
        {content.type === "technique" || content.type === "spirit_vein" ? (
          <span className="tag">Lv.{content.level}</span>
        ) : null}
        {content.type === "pill_recipe" ? <span className="tag">理解 Lv.{content.understandingLevel}</span> : null}
        {typeof count === "number" ? <span className="tag">x{count}</span> : null}
        {selling && sellable ? <span className="tag">售 {sellPriceForContent(content)}</span> : null}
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
  recipes,
  materials,
  monster,
  now,
  selected,
  onUseSelected,
  onDropCard,
  onClear,
  onToggleAuto,
}: {
  slot: SlotState;
  actors: ActorCard[];
  unknownItems: UnknownItem[];
  techniques: Technique[];
  veins: SpiritVein[];
  recipes: PillRecipe[];
  materials: Material[];
  monster?: MonsterState;
  now: number;
  selected: SelectedCard;
  onUseSelected: (slotId: string) => void;
  onDropCard: (payload: DragPayload, slotId: string) => void;
  onClear: (slotId: string) => void;
  onToggleAuto: (slotId: string) => void;
}) {
  const Icon = getSlotIcon(slot);
  const slotActors = activeActorIds(slot)
    .map((id) => actors.find((item) => item.id === id))
    .filter((item): item is ActorCard => Boolean(item));
  const unknown = unknownItems.find((item) => item.id === slot.itemId);
  const slotTechniques = (slot.itemIds ?? [])
    .map((id) => techniques.find((item) => item.id === id))
    .filter((item): item is Technique => Boolean(item));
  const slotVeins = (slot.itemIds ?? [])
    .map((id) => veins.find((item) => item.id === id))
    .filter((item): item is SpiritVein => Boolean(item));
  const recipe = recipes.find((item) => item.id === slot.itemId);
  const materialName = (id: string) => materials.find((item) => item.id === id)?.name ?? id;
  const multiCount = slot.slotType === "cultivation" || slot.slotType === "spirit_vein"
    ? (slot.itemIds?.length ?? 0)
    : 0;
  const monsterHpPercent = monster ? Math.max(0, Math.min(100, (monster.hp / monster.maxHp) * 100)) : 0;
  const exploreCost = exploreCosts[slot.slotType];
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
        <div className="slot-tools">
          <label className="auto-toggle" title="关闭后，本轮完成会释放角色">
            <input
              checked={slot.autoRepeat ?? true}
              type="checkbox"
              onChange={(event) => {
                event.stopPropagation();
                onToggleAuto(slot.id);
              }}
              onClick={(event) => event.stopPropagation()}
            />
            <span>自动</span>
          </label>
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
      </div>

      <div className="slot-body">
        {slot.slotType === "combat" && monster ? (
          <div className="monster-panel">
            <div className="monster-title">
              <Sword size={15} />
              <span>{monster.name}</span>
              <span className={`tag ${monster.rarity}`}>{rarityLabels[monster.rarity]}</span>
            </div>
            <div className="monster-hp-line">
              <span>
                {monster.hp} / {monster.maxHp}
              </span>
              <div className="mini-track monster-track">
                <div style={{ width: `${monsterHpPercent}%` }} />
              </div>
            </div>
          </div>
        ) : null}
        {slotActors.map((actor) => (
          <span className="slot-chip" key={actor.id}>{displayActorName(actor)}</span>
        ))}
        {unknown ? <span className="slot-chip">{unknownLabel(unknown.unknownType)}</span> : null}
        {recipe ? <span className="slot-chip">{recipe.name}</span> : null}
        {Object.entries(slot.consumedMaterials ?? {}).map(([id, count]) => (
          <span className="slot-chip" key={id}>{materialName(id)} x{count}</span>
        ))}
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
        {exploreCost ? <span className="slot-chip">消耗 {exploreCost}</span> : null}
        {slotActors.length === 0 && !unknown && !recipe && slotTechniques.length === 0 && slotVeins.length === 0 ? (
          <span className="slot-empty">空槽</span>
        ) : null}
      </div>

      {slot.status === "waiting_ai" ? (
        <div className="ai-wait">
          <span className="spinner" />
          <span>请教中</span>
        </div>
      ) : (
        <div className="cycle-list">
          {slotActors.length > 0 ? (
            slotActors.map((actor) => {
              const progress = progressFrom(slot.startedAtByActorId?.[actor.id] ?? slot.startedAt, slot.cycleMs, now);
              return (
                <div className="cycle-row" key={actor.id}>
                  <span>{displayActorName(actor)}</span>
                  <div className="cycle-track">
                    <div className="cycle-fill" style={{ width: `${progress}%` }} />
                  </div>
                </div>
              );
            })
          ) : (
            <div className="cycle-track">
              <div className="cycle-fill" style={{ width: `${progressPercent(slot, now)}%` }} />
            </div>
          )}
        </div>
      )}
      {slot.lastMessage ? <p className="slot-message">{slot.lastMessage}</p> : null}
    </section>
  );
}

export function CardDesk() {
  const [now, setNow] = useState(Date.now());
  const [selected, setSelected] = useState<SelectedCard>(null);
  const [selling, setSelling] = useState(false);
  const [saleSelection, setSaleSelection] = useState<SaleSelection>([]);
  const player = useGameStore((state) => state.player);
  const activeEffects = useGameStore((state) => state.activeEffects);
  const actors = useGameStore((state) => state.actors);
  const slots = useGameStore((state) => state.slots);
  const unknownItems = useGameStore((state) => state.unknownItems);
  const npcs = useGameStore((state) => state.npcs);
  const monster = useGameStore((state) => state.monster);
  const monsterKillCount = useGameStore((state) => state.monsterKillCount);
  const maxActiveActors = useGameStore((state) => state.maxActiveActors);
  const content = useGameStore((state) => state.generatedContent);
  const inventory = useGameStore((state) => state.inventory);
  const logs = useGameStore((state) => state.logs);
  const tick = useGameStore((state) => state.tick);
  const assignActorToSlot = useGameStore((state) => state.assignActorToSlot);
  const assignUnknownToSlot = useGameStore((state) => state.assignUnknownToSlot);
  const assignTechniqueToSlot = useGameStore((state) => state.assignTechniqueToSlot);
  const assignSpiritVeinToSlot = useGameStore((state) => state.assignSpiritVeinToSlot);
  const assignRecipeToSlot = useGameStore((state) => state.assignRecipeToSlot);
  const toggleSlotAutoRepeat = useGameStore((state) => state.toggleSlotAutoRepeat);
  const sellCards = useGameStore((state) => state.sellCards);
  const refineClone = useGameStore((state) => state.refineClone);
  const clearSlot = useGameStore((state) => state.clearSlot);
  const breakthrough = useGameStore((state) => state.breakthrough);
  const resetGame = useGameStore((state) => state.resetGame);
  const target = realmConfig[player.realm].breakthroughCultivation;
  const cultivationProgress = Math.min(100, (player.cultivation / target) * 100);
  const activeActorCount = actors.filter((actor) => actor.assignedSlotId).length;
  const cloneCount = getCloneCount({ actors });
  const refineCost = getRefineCloneCost(cloneCount);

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
      .filter((item): item is PillRecipe => Boolean(item));
    const techniques = inventory.ownedTechniqueIds
      .map((id) => content.find((item) => item.id === id && item.type === "technique"))
      .filter((item): item is Technique => Boolean(item));
    const veins = inventory.spiritVeinIds
      .map((id) => content.find((item): item is SpiritVein => item.id === id && item.type === "spirit_vein"))
      .filter((item): item is SpiritVein => Boolean(item));

    return { materials, recipes, techniques, veins };
  }, [content, inventory]);

  const orderedSlots = useMemo(
    () => [...slots].sort((a, b) => (slotOrder[a.slotType] ?? 99) - (slotOrder[b.slotType] ?? 99)),
    [slots],
  );
  const actionSlots = orderedSlots.filter((slot) => !slot.slotType.startsWith("identify_"));
  const npcSlots = orderedSlots.filter((slot) => slot.slotType.startsWith("identify_"));

  const saleKeys = useMemo(() => new Set(saleSelection.map(saleKey)), [saleSelection]);
  const saleTotal = useMemo(() => {
    return saleSelection.reduce((sum, target) => {
      if (target.kind === "unknown") {
        const unknown = unknownItems.find((item) => item.id === target.id);
        return sum + (unknown ? raritySellPrices[unknown.rarity] : 0);
      }

      const item = content.find((candidate) => candidate.id === target.id);
      if (!item) return sum;
      return sum + sellPriceForContent(item);
    }, 0);
  }, [content, saleSelection, unknownItems]);

  const toggleSaleTarget = (target: SellTarget) => {
    const key = saleKey(target);
    setSaleSelection((items) =>
      items.some((item) => saleKey(item) === key)
        ? items.filter((item) => saleKey(item) !== key)
        : [...items, target],
    );
  };

  const stopSelling = () => {
    setSelling(false);
    setSaleSelection([]);
  };

  const handlePayload = (payload: DragPayload, slotId: string) => {
    if (selling) return;
    if (payload.kind === "actor") assignActorToSlot(payload.id, slotId);
    if (payload.kind === "unknown") assignUnknownToSlot(payload.id, slotId);
    if (payload.kind === "technique") assignTechniqueToSlot(payload.id, slotId);
    if (payload.kind === "vein") assignSpiritVeinToSlot(payload.id, slotId);
    if (payload.kind === "recipe") assignRecipeToSlot(payload.id, slotId);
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
          <strong>{displayRealm(player.realm)}</strong>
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
          <span>战斗</span>
          <strong>{monsterKillCount} 胜</strong>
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
          <button
            className="clone-refine-button"
            type="button"
            disabled={cloneCount >= maxCloneCount || player.cultivation < refineCost}
            onClick={refineClone}
          >
            <Sparkles size={16} />
            <span>{cloneCount >= maxCloneCount ? "分身已满" : `炼化分身 ${refineCost}`}</span>
          </button>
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

        <section className="slot-area">
          <div className="slot-board">
            {actionSlots.map((slot) => (
              <SlotView
                actors={actors}
                key={slot.id}
                monster={slot.slotType === "combat" ? monster : undefined}
                now={now}
                onClear={clearSlot}
                onDropCard={handlePayload}
                onToggleAuto={toggleSlotAutoRepeat}
                onUseSelected={useSelected}
                selected={selected}
                slot={slot}
                techniques={groups.techniques}
                recipes={groups.recipes}
                materials={groups.materials as Material[]}
                unknownItems={unknownItems}
                veins={groups.veins}
              />
            ))}
          </div>

          <div className="slot-board npc-slot-board">
            <div className="slot-board-title">
              <h2>NPC 鉴定</h2>
            </div>
            {npcSlots.map((slot) => (
              <SlotView
                actors={actors}
                key={slot.id}
                monster={undefined}
                now={now}
                onClear={clearSlot}
                onDropCard={handlePayload}
                onToggleAuto={toggleSlotAutoRepeat}
                onUseSelected={useSelected}
                selected={selected}
                slot={slot}
                techniques={groups.techniques}
                recipes={groups.recipes}
                materials={groups.materials as Material[]}
                unknownItems={unknownItems}
                veins={groups.veins}
              />
            ))}
          </div>
        </section>

        <aside className="desk-column library-column">
          <div className="section-heading">
            <h2>未知物</h2>
            <div className="library-actions">
              {selling ? (
                <>
                  <button
                    className="tiny-text-button"
                    type="button"
                    disabled={saleSelection.length === 0}
                    onClick={() => {
                      sellCards(saleSelection);
                      stopSelling();
                    }}
                  >
                    <Check size={14} />
                    确定 {saleTotal}
                  </button>
                  <button className="tiny-icon-button" type="button" title="取消出售" onClick={stopSelling}>
                    <X size={14} />
                  </button>
                </>
              ) : (
                <>
                  <button
                    className="tiny-text-button"
                    type="button"
                    onClick={() => {
                      setSelected(null);
                      setSelling(true);
                    }}
                  >
                    <Coins size={14} />
                    出售
                  </button>
                  {selected ? (
                    <button className="tiny-text-button" type="button" onClick={() => setSelected(null)}>
                      取消选择
                    </button>
                  ) : null}
                </>
              )}
            </div>
          </div>
          <div className="card-stack scroll-stack">
            {unknownItems.length === 0 ? <p className="empty-note">暂无未知物</p> : null}
            {unknownItems.map((item) => (
              <UnknownCardView
                item={item}
                key={item.id}
                selling={selling}
                selected={
                  selling
                    ? saleKeys.has(saleKey({ kind: "unknown", id: item.id }))
                    : selected?.kind === "unknown" && selected.id === item.id
                }
                onSelect={() =>
                  selling
                    ? toggleSaleTarget({ kind: "unknown", id: item.id })
                    : setSelected({ kind: "unknown", id: item.id })
                }
              />
            ))}
          </div>

          <div className="section-heading subheading">
            <h2>背包</h2>
          </div>
          <div className="library-groups">
            <ContentGroup
              title="灵材"
              items={groups.materials}
              counts={inventory.materialCounts}
              selected={selected}
              selling={selling}
              saleKeys={saleKeys}
              onToggleSale={toggleSaleTarget}
              onSelect={setSelected}
            />
            <ContentGroup
              title="功法"
              items={groups.techniques}
              dragKind="technique"
              selected={selected}
              selling={selling}
              saleKeys={saleKeys}
              onToggleSale={toggleSaleTarget}
              onSelect={setSelected}
            />
            <ContentGroup
              title="丹方"
              items={groups.recipes}
              dragKind="recipe"
              selected={selected}
              selling={selling}
              saleKeys={saleKeys}
              onToggleSale={toggleSaleTarget}
              onSelect={setSelected}
            />
            <ContentGroup
              title="灵脉"
              items={groups.veins}
              dragKind="vein"
              selected={selected}
              selling={selling}
              saleKeys={saleKeys}
              onToggleSale={toggleSaleTarget}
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
  selling,
  saleKeys,
  onToggleSale,
  onSelect,
}: {
  title: string;
  items: GeneratedContent[];
  counts?: Record<string, number>;
  dragKind?: "technique" | "vein" | "recipe";
  selected: SelectedCard;
  selling: boolean;
  saleKeys: Set<string>;
  onToggleSale: (target: SellTarget) => void;
  onSelect: (card: SelectedCard) => void;
}) {
  return (
    <div className="content-group">
      <h3>{title}</h3>
      {items.length === 0 ? <p className="empty-note">暂无</p> : null}
      <div className="compact-card-grid">
        {items.map((item) => {
          const sellable = canSellContent(item, counts);
          return (
            <ContentCardView
              content={item}
              count={counts?.[item.id]}
              dragKind={dragKind}
              key={item.id}
              saleSelected={saleKeys.has(saleKey({ kind: "content", id: item.id }))}
              sellable={sellable}
              selling={selling}
              selected={Boolean(selected && selected.kind === dragKind && selected.id === item.id)}
              onSelect={() =>
                selling
                  ? onToggleSale({ kind: "content", id: item.id })
                  : onSelect(dragKind ? { kind: dragKind, id: item.id } : null)
              }
            />
          );
        })}
      </div>
    </div>
  );
}
