# AGENTS.md

## 项目说明

这是一个修仙题材的 Web 原型项目，核心玩法是：

```text
角色卡 -> 拖入行动槽 -> 自动轮转或 AI 鉴定 -> 获得修为/内容/灵石 -> 炼丹和突破
```

当前技术栈：

- Vite
- React
- TypeScript
- Zustand
- Zod
- localStorage 存档

## 开发约定

- 文档、注释和面向玩家的文本优先使用中文。
- 代码中的类型、字段名、函数名保持英文，方便维护和接 API。
- AI 只生成候选内容，不能直接修改玩家状态。
- AI 生成内容必须经过 schema 校验、数值校验和境界校验后才能进入游戏内容库。
- 高频操作不要调用 AI，例如修炼轮转、探索轮转、界面刷新、挂机收益计算。
- AI 主要用于低频鉴定：未知材料、未知丹方、未知功法、未知灵脉。
- 鉴定不设置固定 CD，等待时间就是 OpenAI 兼容请求的返回时间。
- 抽奖相关旧代码可以保留兼容，但 V2 主体验以卡片、槽位、探索和鉴定为核心。

## 重要目录

```text
docs/                         设计文档
src/game/config/              跨系统共享配置：槽位、探索费用、售价、鉴定费用
src/game/content/             境界数值、schema、种子内容、AI 内容校验
src/game/systems/             修炼、抽奖、炼丹、突破、槽位规则、出售等纯游戏逻辑
src/game/systems/economy/     出售、价格、经济状态变更
src/game/systems/slots/       槽位分类、角色占用、NPC 鉴定规则
src/game/ai/                  OpenAI 兼容生成、鉴定和 AI 设置
src/game/state/               Zustand 编排层、卡片槽位状态和游戏状态类型
src/ui/components/            React UI 组件
src/ui/components/desk/       卡片桌面 UI 工具函数和后续桌面子组件
```

## 常用命令

```powershell
npm install
npm run dev
npm run build
```

开发服务器默认地址：

```text
http://127.0.0.1:5173/
```

## 当前设计重点

- 境界使用分层：炼气一层到炼气九层，再到筑基和金丹。
- 主界面使用类似密教模拟器的卡片桌面：角色卡、未知物卡、内容卡、NPC 和行动槽。
- 修炼、探索、灵脉产出都是自动轮转 CD；玩家通过拖动卡片分配行动。
- 探索固定四个槽：灵材、丹方、功法、灵脉。
- 修炼槽只有一个，可同时安置本体和分身，并最多安置 5 门功法；每个角色独立进度条和结算。
- 功法不产出灵石；新旧功法的 `spiritStoneGain` 应保持为 0。
- 灵脉槽只有一个，可同时安置本体和分身，并最多安置 5 条灵脉；必须有角色驻守才会轮转产出灵石。
- 普通行动槽允许多角色并行，鉴定槽一次只能有一名角色。
- 两个鉴定槽单独显示在 NPC 鉴定栏，不和普通行动槽混排。
- 未知物只展示类型和稀有度，必须交给对应 NPC 鉴定后才得到具体属性。
- 百草道人负责材料和丹方；玄鉴先生负责功法和灵脉。
- 分身系统限制并行行动数，避免所有槽位同时免费运转。
- 灵脉是可探索、可鉴定、可安置的稳定灵石来源。
- 初始存档给一条浅泉灵脉，方便玩家立即验证灵脉槽。
- 功法、材料、丹方、灵脉都需要展示详细描述和关键数值。

## 架构约定

- `gameStore.ts` 保持为 Zustand 编排层：负责存档、异步 AI 流程、调用系统函数和提交状态。
- 槽位名称、排序、费用、容量等共享常量放在 `src/game/config/slotConfig.ts`。
- 鉴定费用和稀有度售价放在 `src/game/config/economyConfig.ts`。
- 槽位判断、角色占用、NPC 是否可鉴定等纯规则放在 `src/game/systems/slots/slotRules.ts`。
- 出售价格、出售目标校验、出售后的状态变更放在 `src/game/systems/economy/sellSystem.ts`。
- UI 不要重复维护经济和槽位配置，应从 `game/config` 或系统函数读取。
- `CardDesk.tsx` 尽量只做页面组装、状态读取和 action 派发；通用显示和拖拽工具放在 `src/ui/components/desk/`。

## 提交前检查

提交前至少运行：

```powershell
npm run build
```

不要提交：

- `node_modules/`
- `dist/`
- 本地日志文件
- 本地环境变量文件
