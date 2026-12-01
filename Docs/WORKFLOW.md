# H1–H5 开工流程（按顺序执行，每步达标再往下）

## 0. 会话准备

- 重启会话（加载全局 skill），跑 `/impeccable init` 校准根 `PRODUCT.md`。
- 入口 skill：固件找 `arduino-workflow-router`，页面找 `/impeccable shape`。

## 1. firmware（Uno）

1. `pio project init --board uno`，按 `PINMAP.md` 接线并填表。
2. `lib_deps` 装 DHT 库（用 library-selection 定版本，`^` 锁定）。
3. 写 `src/main.cpp`：零 `delay`（初始化除外），millis 节拍（DHT ≥2s、按钮去抖、串口 1s 上报），行式 JSON 见 `API.md`。
4. 达标：`pio run` 通过 → `pio run -t upload` → `pio device monitor` 看到合法 JSON 行。

## 2. backend（树莓派）

1. `~/aiot-venv` 建 FastAPI：单文件 `main.py`（`lifespan` 管串口启停；routers 拆分暂不做，单文件够用）+ 串口常驻读取（pySerial 阻塞式 → `asyncio.to_thread`）。
2. 串口线程：`asyncio.to_thread` 包 pySerial，打开后等 2s + 清缓冲；超时/解析失败记 error。
3. H4 极值进 SQLite（标准库 `sqlite3`，SQLModel 暂不引），`/api/state` 对 `API.md` 定稿（含 Sensor Error 语义）；加分项另有 `/api/history`（10s 采样/30天）、`/api/days`、`/api/config`（阈值+模式持久化）+ 下行串口（`{"mode","led1","led2","lightThr"}`，见 `API.md`）。
4. 达标：`curl /api/state` 与串口监视器数值一致；杀后端重开后极值还在。

## 3. frontend（React，顶层设计见根 `DESIGN.md`）

1. 依赖（已装，不再加）：shadcn `card/badge/button/chart/skeleton/empty` + Recharts + TanStack Query + NumberFlow（大数字滚动）+ motion（spring 入场）+ lucide-react。
2. 文件：`src/lib/api.ts`（类型 + 1s 轮询 + history/config/shutdown hooks）+ `views/` 五视图（总览/历史/控制/原始数据/电源）；顶层设计见根 `DESIGN.md`。
3. 数据：`/api/state` 1s 轮询；总览曲线 = 当天 `/api/history` + 内存尾巴；历史页走 `/api/history` + `/api/days`；阈值/模式走 `/api/config`；关机走 `POST /api/shutdown`。
4. 动效：transitions-dev（skeleton-reveal、icon-swap、shimmer-text、error-shake、texts-reveal）+ motion spring（damping 1.0，stagger 40ms/档）；tokens 落 `index.css`；reduced-motion 全保留。
5. 联调：本机 `pnpm dev`（vite proxy → Pi `:8000`）；演示走生产包：`pnpm build` → `dist/` SFTP 到 Pi `backend/static` → FastAPI StaticFiles 托管。
6. 达标：拔掉 Uno，页面 3s 内显示 Sensor Error；重连自动恢复。门禁 `biome check` 先过再演示。

## 4. 门禁与演示

1. 三条门禁（根 `AGENTS.md`）：`biome check` / `ruff check` + `ruff format --check` / `pio check`，不过不演示。
2. 全链路走一遍 H1–H5 验收项，排演示分工（INDEX 已记待办）。
