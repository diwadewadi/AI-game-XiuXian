# 代码架构设计

## 技术栈

V1 使用 Web 技术栈：

```text
Vite + React + TypeScript
Zustand 管理状态
Zod 校验 AI 返回内容
localStorage 存档
```

原因：

- 做文字/轻 UI 原型最快。
- TypeScript 适合定义功法、材料、丹方、奖池等结构。
- AI 返回 JSON 后可以用 Zod 做运行时校验。
- 后续可以很容易接后端 AI API。

## 架构原则

核心原则：

```text
AI 负责生成候选内容
规则系统负责校验和平衡
状态系统负责保存最终结果
UI 只负责展示和触发操作
```

禁止：

- UI 直接修改复杂游戏状态。
- UI 直接调用 AI。
- AI 返回内容不经校验就进入存档。
- 每次修炼点击都调用 AI。

## 目录结构

```text
src/
  app/
    App.tsx
    main.tsx

  game/
    ai/
      aiClient.ts
      generateContent.ts

    content/
      balance.ts
      ids.ts
      schemas.ts
      seedContent.ts
      validators.ts

    save/
      saveLocal.ts

    state/
      gameStore.ts
      gameTypes.ts

    systems/
      alchemy.ts
      breakthrough.ts
      contentPool.ts
      cultivation.ts
      lottery.ts

  ui/
    components/
      AlchemyPanel.tsx
      CultivationPanel.tsx
      LotteryPanel.tsx
      PlayerStatus.tsx
      TechniquePanel.tsx
```

## 数据流

### 修炼

```text
玩家点击修炼
-> gameStore 调用 cultivate
-> cultivation 根据已装备功法和丹药状态计算收益
-> 返回新状态和日志
-> UI 更新
```

修炼是高频行为，必须完全本地计算。

### 抽奖

```text
玩家点击抽奖
-> lottery 扣除灵石
-> 判定稀有度
-> 判定奖励类型
-> contentPool 计算候选数量
-> 根据候选数量计算新发现概率
-> 可能调用 generateContent 生成 1 个新候选
-> validators 校验并修正
-> 奖励进入玩家背包
-> UI 显示 new / known / duplicate
```

抽奖可以触发 AI，但每次只生成少量内容。

### 炼丹

```text
玩家选择丹方
-> alchemy 检查材料
-> 扣除材料
-> 判定成功/失败/大成功
-> 成功时获得丹药或直接添加增益
```

V1 丹药只做：

- 提升修炼速度
- 提升灵石获取速度

### 突破

```text
玩家修为达到门槛
-> breakthrough 判定成功率
-> 成功则提升境界、给灵石奖励
-> 失败则扣修为并添加经脉受损状态
```

## AI 生成边界

AI 输入：

```ts
type GenerateContentRequest = {
  realm: Realm;
  rarity: Rarity;
  contentType: ContentType;
  count: number;
  existingNames: string[];
};
```

AI 输出：

```ts
type GeneratedContent = Technique | Material | PillRecipe;
```

AI 输出进入游戏前必须经过：

```text
JSON 解析
-> Zod schema 校验
-> 境界校验
-> 稀有度校验
-> 数值预算校验
-> id 去重
-> normalize 修正
```

V1 先实现一个本地 mock AI，模拟实时生成。之后替换 `aiClient.ts` 即可接真实接口。

## 动态奖池

世界内容库保存所有 AI 生成过并通过校验的内容。

抽奖时临时筛选：

```text
当前境界
当前稀有度
当前类型
enabled = true
```

新发现概率由候选数量决定：

| 候选数量 | 新发现概率 |
| ---: | ---: |
| 0-5 | 90% |
| 6-10 | 70% |
| 11-20 | 45% |
| 21-40 | 25% |
| 41-80 | 10% |
| 80 以上 | 3% |

奖励展示状态：

```text
new：新发现，本次 AI 刚生成
known：已知机缘，来自世界内容库
duplicate：重复获得，转化为补偿
```

## 第一阶段执行范围

本次先完成：

- 项目可运行。
- 玩家状态、修炼按钮、功法收益总和。
- 灵石获得。
- 动态抽奖池。
- 本地 mock AI 少量生成新内容。
- 抽奖结果显示新发现/已知机缘/重复获得。
- localStorage 存档。

暂不接真实 AI API，先把游戏规则和接口边界跑通。

## 当前代码实现

当前代码已经把抽奖拆成三个池子：

```text
material：灵材池，60 灵石
technique：功法池，160 灵石
pill_recipe：丹方池，300 灵石
```

入口配置在：

```text
src/game/content/balance.ts
```

抽奖调用传入具体池子：

```ts
drawLottery(state, "technique")
```

境界配置也在 `balance.ts`，当前使用：

```text
炼气一层到炼气九层
筑基初期到筑基后期
金丹初期
```

本地存档 key 已提升到 `xiuxian.v2.save`，避免旧存档里的旧境界名影响新版本。
