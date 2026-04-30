# 代码架构设计

## 技术栈

当前原型使用 Web 技术栈：

```text
Vite + React + TypeScript
Zustand 管理状态
Zod 校验 AI 返回内容
localStorage 存档
OpenAI 兼容接口
```

V2 的主体验是卡片桌面和行动槽：

```text
角色卡 -> 行动槽 -> 自动轮转 / AI 鉴定 -> 内容入库 -> 资源成长
```

## 架构原则

核心原则：

```text
AI 负责生成候选内容和鉴定文本
规则系统负责校验和平衡
状态系统负责保存最终结果
UI 只负责展示、拖拽和触发 store action
```

禁止：

- UI 直接修改复杂游戏状态。
- UI 直接调用 AI。
- AI 返回内容不经校验就进入存档。
- 修炼、探索、灵脉轮转等高频行为调用 AI。
- AI 直接扣除玩家资源、突破境界或跳过非 AI 行动 CD。

## 目录结构

```text
src/
  app/
    App.tsx
    main.tsx
    styles.css

  game/
    ai/
      aiClient.ts        OpenAI 兼容生成和鉴定请求
      aiSettings.ts      浏览器本地 AI 配置
      generateContent.ts 旧抽奖生成兼容入口

    content/
      balance.ts         数值范围、境界、稀有度和灵脉范围
      ids.ts
      schemas.ts         Zod 内容 schema
      seedContent.ts     初始存档、角色、槽位、NPC
      validators.ts      AI 内容 normalize 和数值钳制

    config/
      economyConfig.ts   鉴定费用、稀有度售价等经济常量
      slotConfig.ts      槽位名称、排序、探索费用、槽位容量

    save/
      saveLocal.ts

    state/
      gameStore.ts       Zustand 编排层：存档、异步 AI、系统 action
      gameTypes.ts       卡片、槽位、未知物、NPC、内容类型

    systems/
      alchemy.ts
      breakthrough.ts
      contentPool.ts
      cultivation.ts
      economy/
        sellSystem.ts    出售价格、出售目标校验、出售状态变更
      lottery.ts         旧抽奖兼容
      random.ts
      actors/
        cloneSystem.ts   分身炼化成本、分身创建、并行上限规则
      combat/
        combatSystem.ts  怪物刷新、攻击伤害、击杀掉落规则
      progression/
        contentProgression.ts 功法/灵脉经验、丹方理解、成长倍率和门槛
      slots/
        slotRules.ts     槽位分类、角色占用、NPC 鉴定规则

  ui/
    components/
      CardDesk.tsx       V2 主界面
      AiSettingsPanel.tsx
      desk/
        cardDeskUtils.ts 卡片桌面标签、拖拽 payload、进度计算工具
      其他 V1 面板保留为兼容组件
```

## 核心数据模型

### 内容库

内容库统一保存在 `generatedContent`：

```ts
type GeneratedContent = Technique | Material | PillRecipe | SpiritVein;
```

V2 新增：

```ts
type SpiritVein = BaseContent & {
  type: "spirit_vein";
  stoneGain: number;
  cycleSeconds: number;
  stability: number;
  level: number;
};
```

功法、灵脉和丹方还带有成长字段：

```ts
type Technique = BaseContent & {
  level: number;
  experience: number;
};

type SpiritVein = BaseContent & {
  level: number;
  experience: number;
};

type PillRecipe = BaseContent & {
  understandingLevel: number;
  understanding: number;
};
```

成长规则集中在 `systems/progression/contentProgression.ts`：

- 功法/灵脉升级门槛：`80 * 稀有度倍率 * 当前等级^1.45`
- 丹方理解门槛：`100 * 稀有度倍率 * 当前理解等级^1.35`
- 重复功法、重复灵脉、重复丹方分别给当前升级/理解门槛 60% 的经验或理解度。
- 成功修炼一轮给已装功法 10 经验；成功挖矿一轮给槽内灵脉 10 经验。
- 丹方理解度在丹药合成完成时增加 10。
- 功法/灵脉每级按基础效果线性增加 50%，丹方每级按基础成功率增加 10%。
- 出售价格随功法等级、灵脉等级和丹方理解等级提升。

所有 AI 内容进入内容库前都必须通过：

```text
JSON 解析
-> Zod schema 校验
-> 境界校验
-> 稀有度校验
-> 数值范围校验
-> id 去重
-> normalize 修正
```

### 未知物

探索不直接请求 AI，而是产出未知物：

```ts
type UnknownItem = {
  id: string;
  unknownType: "material" | "recipe" | "technique" | "spirit_vein";
  rarity: Rarity;
  discoveredAtRealm: Realm;
  discoveredFromSlotId: string;
  hintText: string;
  identified: false;
};
```

未知物只展示类型、稀有度和模糊描述。它不能直接使用，必须交给 NPC 鉴定。

### 行动单位

角色和分身都用 `ActorCard` 表示：

```ts
type ActorCard = {
  id: string;
  name: string;
  kind: "main_body" | "clone";
  realm: Realm;
  status: ActorStatus;
  assignedSlotId?: string;
  efficiency: number;
};
```

`maxActiveActors` 限制并行行动数。玩家不能无限占满所有槽位。

分身炼化由 `systems/actors/cloneSystem.ts` 提供纯规则：

```text
已有分身数 -> 指数成本
修为足够 -> 创建新 ActorCard
分身数变化 -> 同步 maxActiveActors
```

分身最多 100 个。UI 只显示炼化按钮和成本，实际扣除修为、创建角色、写日志都由 `gameStore.ts` 调用纯规则后统一提交。

### 行动槽

所有功能入口都是槽位：

```ts
type SlotState = {
  id: string;
  slotType:
    | "cultivation"
    | "combat"
    | "alchemy"
    | "explore_material"
    | "explore_recipe"
    | "explore_technique"
    | "explore_spirit_vein"
    | "identify_baicao"
    | "identify_xuanjian"
    | "spirit_vein";
  actorId?: string;
  itemId?: string;
  itemIds?: string[];
  startedAt?: number;
  cycleMs: number;
  status: "idle" | "running" | "waiting_ai" | "ready";
};
```

`startedAt + cycleMs` 决定本地轮转进度。页面刷新后可以从时间戳恢复进度。

## 数据流

### 修炼槽

```text
玩家拖入角色卡
-> 玩家可拖入最多 5 门功法
-> slot.status = running
-> gameStore.tick 按 startedAt/cycleMs 计算进度
-> CD 满时读取修炼槽内的功法
-> 只结算修为
-> startedAt 重置，继续下一轮
```

修炼完全本地计算，不调用 AI。

修炼槽规则：

- V2 只有一个修炼槽。
- 修炼槽最多保存 5 门功法的 `itemIds`。
- 修炼槽必须有 `actorId` 才会轮转。
- 修炼收益只来自修炼槽内的功法。
- 功法不产出灵石，灵石稳定来源迁移到灵脉槽。

### 探索槽

```text
玩家拖入角色卡
-> 探索槽轮转
-> CD 满时判定稀有度和类型
-> 可能复用已有内容，也可能生成未知物卡
-> startedAt 重置，继续下一轮
```

探索固定四槽：

| 槽位 | 产出 |
| --- | --- |
| `explore_material` | 材料 / 未知材料 |
| `explore_recipe` | 丹方 / 未知丹方 |
| `explore_technique` | 功法 / 未知功法 |
| `explore_spirit_vein` | 灵脉 / 未知灵脉 |

探索不调用 AI，这样轮转可以高频运行。

探索有 50% 概率复用已有内容库。复用结果如果已经在玩家背包里，则不会再给一张重复卡：

- 已拥有功法：转化为功法经验。
- 已拥有丹方：转化为丹方理解度。
- 已拥有灵脉：转化为灵脉经验。
- 已有材料：继续获得材料数量。

### 丹药锅

丹药合成从即时按钮迁移到行动槽：

```text
玩家拖入角色卡
-> 玩家拖入已掌握丹方
-> 检查背包材料
-> 材料足够时从背包扣除并记录到 slot.consumedMaterials
-> slot.status = running
-> CD 满后结算炼丹成功率、丹药效果和丹方理解度
-> 自动重复时再次检查并扣除下一轮材料
```

丹药锅是单人槽，不支持本体和分身并行炼制。清空正在炼制的丹药锅会退回已经放入槽内的材料。

### 鉴定槽

鉴定槽有两个：

| 槽位 | NPC | 接受未知物 |
| --- | --- | --- |
| `identify_baicao` | 百草道人 | 材料、丹方 |
| `identify_xuanjian` | 玄鉴先生 | 功法、灵脉 |

流程：

```text
玩家放入角色卡和未知物卡
-> 检查 NPC 是否匹配
-> 扣除鉴定灵石
-> slot.status = waiting_ai
-> 调用 OpenAI 兼容接口
-> AI 返回后立刻解析 JSON
-> validators 校验并 normalize
-> 成功则未知物移除、内容入库、NPC 好感增加
-> 失败则释放槽位并保留未知物
```

鉴定没有固定 CD。实际等待时间就是 AI 请求返回时间。

### 灵脉槽

```text
玩家把最多 5 条已鉴定灵脉卡拖入灵脉槽
-> 玩家拖入一个角色驻守
-> slot.status = running
-> CD 满时按 stoneGain、level、stability 产出灵石
-> startedAt 重置，继续下一轮
```

灵脉是稳定灵石来源。灵脉同样经过 AI 鉴定和本地校验后才能安置。

规则：

- V2 只有一个灵脉槽。
- 灵脉槽最多保存 5 个 `itemIds`。
- 灵脉槽必须有 `actorId` 才会轮转。
- 单轮产出汇总槽内所有灵脉，并受驻守角色效率影响。

### 战斗槽

战斗是一个本地高频槽位，不调用 AI：

```text
槽位显示当前怪物和血量
-> 玩家拖入角色或分身
-> 每个角色独立轮转进度
-> 进度满后按角色效率和已装备功法计算一次攻击
-> 怪物扣血
-> 怪物死亡时发放灵石和随机已有材料
-> 立即刷新下一只怪物
```

怪物状态保存在 `GameData.monster`，击杀数保存在 `monsterKillCount`。刷新、伤害和掉落规则集中在 `systems/combat/combatSystem.ts`，方便后续替换成更完整的战斗系统。

## AI 边界

### AI 设置

`AiSettingsPanel` 允许玩家配置：

- OpenAI 兼容 URL
- API Key
- 模型列表
- 当前模型
- 是否启用真实 AI

配置保存在浏览器 `localStorage`，适合本地原型。正式部署时应改成后端代理。

### 内容生成

旧抽奖入口仍可通过 `generateContent.ts` 调用 AI 生成候选内容，主要用于兼容 V1 代码。

### 鉴定生成

V2 主路径是 `requestIdentifyContent`：

```ts
type IdentifyContentRequest = {
  unknownId: string;
  unknownType: UnknownType;
  rarity: Rarity;
  playerRealm: Realm;
  npcId: "baicao" | "xuanjian";
  npcFavor: number;
  existingNames: string[];
  existingContent: GeneratedContent[];
  availableMaterials: Material[];
  allRecipes: PillRecipe[];
};
```

AI 必须返回结构化 JSON：

```ts
type IdentifyContentResponse = {
  item: GeneratedContent;
  npcMessage: string;
  favorGain: number;
};
```

如果真实 AI 未配置或请求失败，系统会回退到本地模拟内容，保证原型可玩。

## UI 架构

`CardDesk.tsx` 是 V2 主界面组装层：

- 顶部资源条：境界、修为、灵石、并行数、丹药。
- 左侧角色卡和 NPC 好感。
- 中间行动槽桌面。
- 右侧未知物和内容库。
- 底部日志。

桌面界面遵循“页面组装 + 工具函数”的拆分：

- `CardDesk.tsx` 负责读取 Zustand、组装布局、派发拖拽/点击 action。
- `desk/cardDeskUtils.ts` 负责显示标签、拖拽 payload、进度百分比、出售选择 key 等纯 UI 辅助逻辑。
- 槽位费用、排序、售价等跨 UI/系统共用常量从 `game/config/*` 读取，避免界面和 store 各维护一份。

交互方式：

- 桌面端支持拖拽卡片到槽位。
- 移动端可点击卡片选中，再点击槽位放入。
- 槽位中的清空按钮会释放卡片；AI 鉴定中不能撤下。

## 存档与迁移

本地存档 key：

```text
xiuxian.v2.save
```

`normalizeGameData` 会为旧存档补齐：

- `actors`
- `slots`
- `unknownItems`
- `npcs`
- `monster`
- `monsterKillCount`
- `maxActiveActors`
- `inventory.spiritVeinIds`
- 初始灵脉 `vein_shallow_spring`
- 已有功法的 `spiritStoneGain` 归零

这样已有玩家存档不会因为 V2 新字段缺失直接崩溃。

## 提交前检查

至少运行：

```powershell
npm run build
```

构建通过后再提交。
