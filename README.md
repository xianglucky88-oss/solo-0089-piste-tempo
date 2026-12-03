# 剑线节奏

单人对电脑的原创运动回合赛。双方同时提交步法，按格距和优先状态结算得分，并复盘每次交锋。

## 本地启动

需要 Node.js 20 或更高版本及 npm。Linux 可运行，界面采用原生 JavaScript、HTML、CSS，运行不需要安装第三方 npm 包。

```sh
npm run build
npm start
```

浏览器打开 `http://127.0.0.1:8080`。用 `PORT=8081 npm start` 可更换端口。

## 操作

选择标准道或短道，每拍选一次步法。电脑只根据拍前局面决定动作。结束后可以下载 JSON 录像，重新读入后逐拍复盘。

## 业务演示

```sh
npm run demo
```

演示以小规模素材验证领域流程与错误处理。专用测试套件留待后续开发。更多规则和入口见 [PROJECT_SPEC.md](PROJECT_SPEC.md)。
