# frontend（H1–H5 React 展示页）

- 栈：Vite + React + TypeScript + Tailwind + shadcn/ui + Recharts；服务端数据全进 TanStack Query（`/api/state` 在线 1s / 掉线退避 5s，请求 5s 超时掐断；history 范围 30s、日视图 10s，days 60s 后台刷新，阈值走 mutation）
- 设计上下文：根目录 `PRODUCT.md` / `DESIGN.md`（impeccable）；语义 token 与浏览器表面落 `src/index.css`，手感按 apple-design 来
- 联调：dev server 代理 `/api` 到树莓派后端（`VITE_PI`；家里默认 `http://192.168.0.43:8000`，热点下该 IP 必变，改设 `VITE_PI=http://16.local:8000`，主机名见 `../Docs/PI_SETUP.md`）；后端契约见 `../Docs/API.md`；断线重连 + Sensor Error 空态是验收项（空态只锁总览；历史/控制/电源/原始数据照常用）
- lint/门禁：见根 `AGENTS.md`
- 状态：五视图（总览/历史/控制/原始数据/电源）+ 共享原子（Segmented/ViewHeader/FlashNote/ConfirmDialog）+ 阈值三字段（tempHi/humHi/lightThr）；`pnpm run dev` / `pnpm run build` / `pnpm run lint` 全绿
