# 剑线节奏产品规格

单人对电脑的原创运动回合赛。双方同时提交步法，按格距和优先状态结算得分，并复盘每次交锋。

## 操作和规则

选择标准道或短道，每拍选一次步法。电脑只根据拍前局面决定动作。结束后可以下载 JSON 录像，重新读入后逐拍复盘。

标准道有 24 拍、先到 5 分结束。短道有 14 拍、先到 3 分结束。两方意图相撞或越过彼此时取消本拍双方的位移。跨过己方端线判负分，双方同时出界则复位且无分。封线能挡来点，双灯按拍开始前的优先权分配。达到终局不能继续提交步法。

## 运行结构

`index.html` 加载 `ui/app.js`。`domain/` 处理领域规则、状态及数值计算。`ui/` 处理交互、呈现及本地文件输入输出。Node.js 构建检查 JavaScript 模块并将网页复制到 `dist/`，静态服务提供这些文件。业务演示调用与页面相同的领域实现。

`npm test` 运行 `test/` 下的 Node 测试：`chain.test.js` 覆盖连段规则与录像，`ui-smoke.test.js` 用最小 DOM 驱动真实界面流程。

## 短道连段赛（短道训练加一档）

在短道 14 拍上叠加教练连段层，原赛制与原录像（`version: 1`）保持不变；连段录像为 `version: 2`。

- **教练连段**：开赛前为每侧各定一条 2–4 段连段（`domain/chain.js` 的 `normalizeChain` 校验）。每段列出允许的得分方式，方式按实际裁决分四类：`probe` 探点单灯（单灯且点亮方出探点）、`drive` 突进单灯（单灯且点亮方出突进）、`priority` 先机赢双灯（双灯按拍前先机判分）、`exit` 对手单侧出界（`methodFromEvent`）。第 2 段起可用 `maxGap` 限定与上一段实拍拍号的最大差；拍号从 1 开始，相隔拍数 = 后段拍号 − 前段拍号，空拍占拍。
- **前四拍示范**：与原短道完全相同地裁决、累计示范分（`state.score`）并复位；示范分达到原胜分 3 也继续打满四拍。每侧记录示范中实际得过分的方式 `demoMethods`；第五拍从第 4 拍结算后的站位、体力、先机继续。
- **正赛有效成绩**：某拍裁决给某侧的方式，只要不在该侧 `demoMethods` 中且至少被该侧一条段接受，即成为该侧有效成绩（记入 `progress.candidates`），按得分复位到开线局面，但示范分冻结不再增加。其余单灯/先机判分按未得分的实际站位、体力、先机续拍（`exchange.adjudicate` 的 `continued`）；端线裁决无论是否有效都照常复位。
- **接段算法**（`evaluateProgress`）：各段必须使用先后不同拍次的候选，同一条连段内方式不得重复，允许跳过己方有效成绩（全路径枚举后取规范路径）。对手每取得一次有效成绩，就把该侧切断拍下限更新为该拍，更早的成绩不得再用于未完成连段。未完成时只在“未被切断且下一段间隔窗口仍开放”的前缀中取最长；窗口按 `now+1-lastBeat <= maxGap` 判定，过期即在该帧回退到最长可用前缀。界面实时显示双方 `connected/段数` 与每段采用的方式和拍号。
- **终局**：先取得完整路径的一侧当拍获胜（`selectChainWinner`）；同拍多条成立时从第一段起逐段比较拍号，第一个不同段拍号较早者优先。最多 14 拍，第 14 拍完成也算胜，无人完成为和局；终局后 `advanceChain` 拒绝出招。终局状态 `winner.beats` 保存双方逐段采用拍号，每帧状态含站位、示范分、`progress`（候选、路径、已接段数、切断拍）。
- **录像**：`recordChain`/`readRecord` 读写 v2 录像并由 `replayChain` 逐拍重建；v1 录像仍走 `replay` 与原界面复盘。

| 流程 | 正常结果 | 边界行为 | 模块 |
| --- | --- | --- | --- |
| 步法控距 | 按同一拍的两个动作计算最终距离 | 同拍交叉取消双方位移 | `domain/actions.js`、`domain/motion.js`、`domain/advance.js` |
| 封线裁决 | 挡住对手来点并改变后续先机 | 超过触及距离时不会点亮 | `domain/resolution.js`、`domain/reach.js`、`domain/priority.js` |
| 双灯判分 | 按拍前先机归属判分或空分 | 无先机双灯不判分 | `domain/reach.js`、`domain/resolution.js`、`domain/score.js` |
| 端线与体力 | 判端线责任并按规则复位，体力限制下一次出招 | 双侧同越线不计分 | `domain/boundaries.js`、`domain/reset-strip.js`、`domain/energy.js`、`domain/legal-actions.js` |
| 复盘与终局 | 复原出招、灯态、资源和比分 | 拒绝非本局动作与终局续步 | `domain/replay.js`、`domain/record.js`、`domain/match-end.js`、`domain/advance.js` |
| 连段配置与接段 | 校验 2–4 段、四方式与间隔，枚举最长可用前缀 | 方式重复、间隔过期、对手切断均回退 | `domain/chain.js`、`ui/chain-setup.js`、`ui/chain-board.js` |
| 连段对局与录像 | 四拍示范后正赛接段，按拍号择优终局 | 示范达胜分不提前结束、末拍完成算胜、v1 录像照旧 | `domain/chain-match.js`、`domain/exchange.js`、`domain/record.js`、`ui/app.js` |
