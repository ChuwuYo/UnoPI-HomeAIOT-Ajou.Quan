# AGENTS.md

## 项目概述

AIoT 课程学生项目「UnoPI-HomeAIOT-Ajou.Quan」的资料仓库。核心链路：传感器/按钮 → Arduino Uno → Raspberry Pi 4 → 网页，期中后再加 AI 人脸检测门禁。

- **所有资料与任务要点**：先读 `Docs/INDEX.md`（9 份 PDF 的完整知识索引，含 H1–H5 任务 ↔ 资料对照表、验收要求、常见坑）。
- PDF 原文位于 `Docs/` 与 `Docs/IoTLecture/`。
- 目前仓库只有文档；开工后代码进本仓库：`firmware/`（Uno + PIO 工程）、`backend/`（树莓派 FastAPI）、`frontend/`（React 展示页），另开仓库免谈。

## 技术栈（组内已定）

- Arduino Uno：C++（VS Code 写代码 + PlatformIO Core CLI（官方 installer 脚本装到隔离 venv `~\.platformio\penv`，已装 6.2.0；`penv\Scripts` 置于用户 PATH 首位），不装 PIO IDE 扩展；编辑器用 MS C/C++ 扩展，`.vscode/c_cpp_properties.json` 配 `compileCommands` 指向 `pio run -t compiledb` 生成的 `compile_commands.json` 做补全跳转；常用 `pio run` / `pio run -t upload` / `pio device monitor --baud 9600` / `pio pkg install`；`platformio.ini` 用 `platform = atmelavr` / `board = uno` / `framework = arduino` / `monitor_speed = 9600`；`.ino` 内容搬进 `src/main.cpp` 并加 `#include <Arduino.h>` + 函数原型；DHT 库走 `lib_deps` 版本锁定，SG90 直接用 Arduino 内置 `Servo.h`）
- 树莓派后端：Python + pySerial（收串口）
- **网页（H1–H5 展示页，用 React）**：后端 **FastAPI**（REST 供数，`/api/state` 返回 JSON）；前端 **React + Vite + Tailwind + shadcn/ui**，图表默认 **Recharts**（数据密/交互重了换 Apache ECharts + 自写轻量 wrapper）；要好看，计划书允许自加功能，多加多加分。期中后 AI 门禁是**另一个独立页面/项目**，与此无关，另议
- AI 门禁：预训练人脸检测模型（当前选用 OpenCV YuNet，后续可评估替换更优模型），结果经 FastAPI REST 输出到网页 + 联动执行器
- **项目范围**：计划书 H1–H5 + 期中后 AI 门禁（课程讲义中的 Mobius/oneM2M 不属于本项目）

## CodeGraph

本机已全局安装 CodeGraph CLI（命令 `codegraph`，npm 全局包 `@colbymchenry/codegraph`），用于构建项目代码的知识图谱索引。当前没有配置任何 MCP（MCP 配置已移除）。

- 当本仓库开始出现**源代码**（Arduino .ino / Python / Node.js 等）后，可在项目根目录运行 `codegraph init` 建立本地索引（`.codegraph/`），之后用 `codegraph explore/query/callers/callees/impact` 检索代码，而不是反复 grep。
- 若项目还没有代码，`codegraph` 只会提示无文件可索引，属正常。

## 注意

- 涉及本项目代码分析时，先看索引是否有 `.codegraph/`；没有就按需 `codegraph init`。
- 所有配置文件的改动遵循现有文件风格；本仓库文档为中文，回复与文档保持中文。
- 提交信息用中文短句，一事一 commit，前缀取目录名（firmware/backend/frontend/docs），如 `frontend: 温湿度曲线接入 /api/history`。

## 门禁（pinpoint-review 先跑这些，再做 LLM 评审）

- frontend：`biome check`（Biome，lint + format一把梭）
- backend：`ruff check` + `ruff format --check`
- firmware：`pio check`（PIO 自带静态检查，不另装工具）

## frontend 工程约定（2026-09-15 初始化，已对照官方文档验证）

- 包管理 **pnpm**（corepack 提供，`packageManager` 锁定 12.4.2；shadcn 用 `pnpm dlx`，官方文档默认即 pnpm）
- Tailwind v4 按官方 Vite 篇：`@tailwindcss/vite` 插件 + 首行 `@import "tailwindcss"`
- shadcn 按官方 Vite 篇（`-t vite -b base -p nova`）；`@` 别名要摆两份（`tsconfig.app.json` 给 tsc，根 `tsconfig.json` 给 CLI 读——CLI 不跟 references 走，这是 CLI 的限不是我们的错）
- TS6 起禁用 `baseUrl`，只留 `paths`；`vite.config.ts` 用 `import.meta.dirname`（Vite 8 原生 loader 要求）
- `biome.json` 开 `css.parser.tailwindDirectives`，否则 Tailwind 语法（`@theme`/`@apply`）解析失败