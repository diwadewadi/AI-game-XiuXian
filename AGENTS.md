# AGENTS.md

## 项目说明

这是一个修仙题材的 Web 原型项目，核心玩法是：

```text
修炼 -> 获得修为和灵石 -> 抽取功法/材料/丹方 -> 炼丹获得增益 -> 突破境界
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
- 高频操作不要调用 AI，例如修炼点击、界面刷新、挂机收益计算。
- 抽奖可以触发 AI，但应保持“多次少量生成”，让玩家看到新发现。

## 重要目录

```text
docs/                         设计文档
src/game/content/             数值、schema、种子内容、校验
src/game/systems/             修炼、抽奖、炼丹、突破等纯游戏逻辑
src/game/ai/                  AI 生成接口，目前是本地 mock
src/game/state/               Zustand store 和游戏状态类型
src/ui/components/            React UI 组件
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
- 抽奖分三个池子：灵材池、功法池、丹方池。
- 奖池内容越少，AI 新发现概率越高；内容越多，复用已有内容概率越高。
- 抽奖结果需要区分：新发现、已知机缘、重复获得。
- 功法、材料、丹方都需要展示详细描述和关键数值。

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
