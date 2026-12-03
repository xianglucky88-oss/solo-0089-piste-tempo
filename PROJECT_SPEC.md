# 剑线节奏产品规格

单人对电脑的原创运动回合赛。双方同时提交步法，按格距和优先状态结算得分，并复盘每次交锋。

## 操作和规则

选择标准道或短道，每拍选一次步法。电脑只根据拍前局面决定动作。结束后可以下载 JSON 录像，重新读入后逐拍复盘。

标准道有 24 拍、先到 5 分结束。短道有 14 拍、先到 3 分结束。两方意图相撞或越过彼此时取消本拍双方的位移。跨过己方端线判负分，双方同时出界则复位且无分。封线能挡来点，双灯按拍开始前的优先权分配。达到终局不能继续提交步法。

## 运行结构

`index.html` 加载 `ui/app.js`。`domain/` 处理领域规则、状态及数值计算。`ui/` 处理交互、呈现及本地文件输入输出。Node.js 构建检查 JavaScript 模块并将网页复制到 `dist/`，静态服务提供这些文件。业务演示调用与页面相同的领域实现。

| 流程 | 正常结果 | 边界行为 | 模块 |
| --- | --- | --- | --- |
| 步法控距 | 按同一拍的两个动作计算最终距离 | 同拍交叉取消双方位移 | `domain/actions.js`、`domain/motion.js`、`domain/advance.js` |
| 封线裁决 | 挡住对手来点并改变后续先机 | 超过触及距离时不会点亮 | `domain/resolution.js`、`domain/reach.js`、`domain/priority.js` |
| 双灯判分 | 按拍前先机归属判分或空分 | 无先机双灯不判分 | `domain/reach.js`、`domain/resolution.js`、`domain/score.js` |
| 端线与体力 | 判端线责任并按规则复位，体力限制下一次出招 | 双侧同越线不计分 | `domain/boundaries.js`、`domain/reset-strip.js`、`domain/energy.js`、`domain/legal-actions.js` |
| 复盘与终局 | 复原出招、灯态、资源和比分 | 拒绝非本局动作与终局续步 | `domain/replay.js`、`domain/record.js`、`domain/match-end.js`、`domain/advance.js` |
