# H1–H5 展示页顶层设计（2026-09-18，Operate 模式监控台）

> 参考已消化：Mobbin（画廊式单色 chrome + 内容即色彩）、Claude（语义色 + 深色数据表面 + 慷慨间距）。
> 参考源已删（`DESIGN-claude.md`、Mobbin 分析正文），只留本页结论。

## 一句话 POV

画廊白底 + 细线结构承载一切，色彩只属于数据本身：在线一盏绿、报错一抹红、曲线一张深色卡。

## 色板 token（Tailwind v4 `@theme`，浅色为主 + 深色图表卡）

| token | 值 | 用途 |
|---|---|---|
| `--color-ink` | `#141414` | 标题/主文本 |
| `--color-canvas` | `#ffffff` | 页面底 |
| `--color-hairline` | `oklch(0.922 0 0)`（沿用 shadcn border） | 1px 结构线，无阴影 |
| `--color-live` | emerald-500 `#10b981` | 在线徽标、LED 亮态、温湿度正常 |
| `--color-alarm` | red-500 `#ef4444` | Sensor Error 空态、断连 |
| `--color-warn` | amber-500 `#f59e0b` | 重连中、阈值边缘 |
| `--surface-chart` | zinc-900 `#18181b` | 温湿度曲线卡 + 串口终端（深色数据表面，Claude 式；比纯黑低一阶，与白卡对比收敛） |
| `--shadow-card` | `0 1px 2px … + 0 12px 32px -16px …` | 白卡层次（offset + soft blur，非 halo；craft-floor 深度项） |
| `--shadow-panel-dark` | `0 1px 2px … + 0 24px 48px -24px …` | 深色面板同级加深阴影 |

> 落点：以上 7 个 token 全在 `frontend/src/index.css` 顶层 `@theme` 实现（`bg-live`/`text-alarm`/`text-ink`/`shadow-card` 等直接可用），此前文档与实现脱钩、颜色散在 12 个文件硬编码的问题已收敛；禁止新增硬编码 hex 表达语义色。

## 字体

- 全站 Geist Variable（已装 `@fontsource-variable/geist`）；大数字 tracking `-0.02em`、正文 `0`
- 数字滚动用 NumberFlow（`@number-flow/react`，pick-ui-library 指定）；AO 原值/时间戳用系统 mono 栈，不另装字体
- 微字号进 `@theme` token（2026-09-24）：`--text-3xs` 0.625rem(10px) / `--text-2xs` 0.6875rem(11px) / `--text-code` 0.8125rem(13px，mono 正文按角色命名)；组件里原 `text-[11px]` 等 9 处 px 硬编码已全部换成 token，@16px 根字号数值等价（渲染不变），但从此跟用户字号缩放

## 布局（单页 → 五视图 + 侧边栏，2026-09-18 顶层设计，电源视图后加）

- 导航：shadcn `sidebar`（宽 17rem，不再加宽——shadcn 默认 16rem，240–280px 是仪表盘侧栏常用档）；桌面 icon 收起 + 布局动画清零吸附切换，移动端 sheet。三段：品牌块（`SidebarHeader`，展开 h-12 / text-base；收起 `hidden` 标题、只留 logo，24px，比导航图标 16px 大，并与图标轨同一中线）+ 导航组（组间 `SidebarSeparator`，组标题 icon 模式直藏，导航行 h-10、text-sm）+ 页脚链路状态 `Uno → Pi → Web`；分组：监测（总览/历史/原始数据）+ 执行（控制/电源）；hover 加深（active 墨 pill 不动）；`scrollbar-gutter: stable` 防视图切换抖动；五项：总览（LayoutDashboard）、历史（ChartLine）、原始数据（SquareTerminal）、控制（SlidersHorizontal）、电源（Power）；hash 路由（`#/`、`#/history`、`#/control`、`#/raw`、`#/power`，免 react-router，后退键可用）
- 外壳宽度（2026-09-24 修正）：顶栏与五视图主区共用 `SHELL_FRAME`（`src/lib/layout.ts`）= `mx-auto w-full max-w-shell px-5 sm:px-6 lg:px-8 2xl:px-12`，宽度由 index.css `@theme { --container-shell: 110rem }`（=1760px @16px 根字号）生成 `max-w-shell`；此前顶栏与主区各写 `max-w-7xl px-6`，1920 屏内容只剩 1232px、两侧各空 ≈200px，且两处容易漂移
- 长度单位口径（2026-09-24）：**布局尺度一律 rem / 百分比，不写 px**——rem 跟用户浏览器字号联动（默认字号调到 20px，外壳 1760→2200px，卡片不会相对文字变挤；Tailwind 断点同理提前触发），px 只留给 1px 描边、1px 刻度线这类"物理像素"语义。依据：web.dev《Accessible responsive design》"Use relative units… if you're using a pixel value, this setting does not affect your copy"；W3C WAI SC 1.4.4 + 技术 C14"em units so that user agents can scale content effectively"；MS Learn《Text scaling》"controls and containers must also resize and reflow"、"don't specify absolute sizes"。Tailwind 自带容器刻度（`--container-7xl: 80rem`）与断点同为 rem，自定义 token 跟它同尺度
- 宽屏断点（只用命名断点）：`2xl` 总览硬件带按钮/执行器/异或同排（`DeviceRow` 传 `2xl:contents` 把两张卡并进父网格）、History 汇总统计卡 `lg:grid-cols-3`、柱图 `h-80`；Control 保持「上行两卡 + 阈值卡独占整行」（阈值字段行 ≥41rem ≈660px，三栏会折行并拉高上排，2560 实拍更差）
- ⚠️ 禁用任意媒体变体：Tailwind v4 把 `min-[1800px]:` 这类规则编在命名断点**之前**，同为单类选择器、同属性时被后面的 `sm:`/`lg:` 覆盖而静默失效（本仓在 Control 上踩过：三条规则全不生效，biome/tsc/build 全绿）。加宽屏表现要么加命名断点，要么改结构；改完必须真浏览器截图核对
- 视图划分：
  1. **总览**（顶栏 + 指标 + 设备 + 异或 + 曲线 + 页脚；唯一跟空态门的业务视图，见下）
  2. **历史**（C）：范围档（1小时/6小时/24小时）+ 日期框 + 每日汇总表（点行载入该日；行 hover/focus 预取该日，避免第一次切换卡在下载上）+ 深色柱图（温湿度/光照档，自适应分桶 ≤48 根，`h-80`）。空态三分：选中日无数据 / 在线但尚无点（数据收集中）/ Uno 未连接（不写收集中）。数据走 `GET /api/history` + `/api/days`（SQLite，串口断了照常可用，不跟总览的空态门）；汇总统计卡共 6 张，`lg` 起三列
  3. **控制**（A+B）：模式切换（自动/手动）+ LED1/LED2 强制 + 流水灯测试 + 报警阈值表单（tempHi/humHi/lightThr，按钮内态机：保存→转圈→打勾）。模式/灯/流水灯要下发 Uno，断串口点下去只出 `FlashNote`「Uno 未连接」（2s 自消），不改配置；阈值存在 Pi 上，断串口也能存。告警横幅（backend `alarms` 数组驱动，可多条；同不跟空态门）
  4. **原始数据**：左右两块深色终端——左串口行实况（ViewHeader + SerialTerminal），右 `/api/state` 响应体原样（StateJson，极值/mode/alarms 是 Pi 侧算的），总览不再展示
  5. **电源**：网页安全关机（`POST /api/shutdown`，确认框二次确认）；不吃串口，串口断了也能关
- A 报警范围（诚实口径）：网页红徽标（顶栏多徽标并排）+ 告警横幅 + 阈值可配并持久化；物理闪灯不单独做，由 B 的手动控制覆盖演示
- B 下行协议（行 JSON + `\n`，紧凑无空格）：`{"mode":"auto|manual","led1":0|1,"led2":0|1,"lightThr":790,"chase":0|1}`；固件非阻塞行缓冲手工解析（从键名之后扫数字，容忍空格；`"led1"` 自带数字 1 的坑已踩过），manual 时双灯取强制值，心跳回显 `mode`；`chase=1` 时两灯 300ms 互斥流水、优先级最高（控制页流水灯测试开关，`config` 持久化；与 `Docs/API.md` 下行节一致）
- C 采样：backend `readings(ts,temp,hum,light)` 10s 采样 + 30 天 prune；history 按 stride 抽稀（≤1500 点）+ `?day=` 查某天；`config` 表存 mode/led1/led2/三阈值/chase（重启不丢，带老库 ALTER 迁移）

## 文件结构

- `src/lib/api.ts`：类型 + 轮询（state 在线 1s / 掉线退避 5s，请求 5s `AbortSignal.timeout` 掐断防悬挂堆积；history 范围 30s、日视图 10s，days 60s）+ mutation（config/shutdown）hooks + 预取（历史日行 hover + 侧边栏 hover/focus：历史暖 days+默认 6h，总览暖 `OVERVIEW_WINDOW_H`（10 分钟），控制暖 config）+ 总览曲线数据源（10 分钟库点 + 1s 实时尾巴；t 一律用 Pi 时钟：history epoch 与 `state.time`，禁止 Date.now() 混入）
- `src/lib/layout.ts`：全站唯一外壳框 `SHELL_FRAME`（顶栏与五视图主区共用，避免两处各写一份再漂移）
- `src/components/`：跨视图（StatusHeader、MetricCards、DeviceRow、TempChart、ErrorState、LivePanels）+ 共享原子（Segmented、ViewHeader、DarkTip、LineLegend、FlashNote、ConfirmDialog）
- `src/views/`：`Overview.tsx`、`History.tsx`、`Control.tsx`、`RawData.tsx`、`Power.tsx`
- `src/App.tsx`：SidebarProvider + hash 路由视图切换（顶层组装，无业务逻辑）+ 侧边栏品牌块与在线点

- 白卡统一：`[data-slot="card"]` 一处覆盖（24px 圆角 + 白底 + 1px 实边框线 + `shadow-card`，ring 用 transparent 灭掉防双线），消灭 shadcn 默认与手写面板的框线差；深色面板走 `t-panel-dark`（底/字/边一次钉死，不跟 utilities 层拼顺序）+ `shadow-panel-dark`
- 分段切换唯一实现：`src/components/Segmented.tsx`（light 跑白卡/页面，dark 跑深色面板；`fieldset` + `legend.sr-only` 语义， biome `useSemanticElements` 门禁），Control / History 范围档 / History 与总览的曲线类型切换四处合一
- 视图页头唯一实现：`src/components/ViewHeader.tsx`（标题 + 一句说明 + 右侧操作区），历史/控制页共用
- 浏览器表面随调色板：`::selection` 绿 tint、input `caret-color` live 绿、细滚动条、`.t-press`（100ms scale 0.97，只做 transform/opacity）
- 历史范围档与实现一致：1小时 / 6小时 / 24小时 + 日期框（选日期后范围档全灭，日期框旁有 × 最近逃生），默认 6 小时

### 总览页内结构（现有页展开）

1. **顶栏**（sticky 半透明 `backdrop-blur`，内容滚过下方）：标题「UnoPI-HomeAIOT-Ajou.Quan · H1–H5」+ 连接徽标（在线绿/Sensor Error 红）+ 超限红徽标（`alarms` 数组驱动，可多条并排，窄屏自动换行右对齐）+ 手动琥珀徽标（mode=manual）+ Pi 时间（移动端隐藏）
2. **指标行**：温湿度大卡（icon chip + NumberFlow 大数字 + 极值 tempMax/tempMin 小字，体感徽标收进 header 右侧；温度五档 严寒<10/偏凉<16/舒适<26/闷热<30/炎热≥30，湿度三档 偏干<40/舒适≤65/潮湿，见 `MetricCards.tsx` 的 `TEMP_LEVELS`）+ 光照卡（AO 值 + 阈值标尺 + LED2 状态徽标收进 header 右侧）
3. **设备行**：按钮 A/B（按下/松开）+ LED1/LED2 状态灯（亮绿/灭灰）；`2xl` 起与执行器、异或门同排成一条硬件带（`DeviceRow` 的 `2xl:contents` 把两张卡并进父网格，窄屏仍各自成行，每卡 ≥370px 才不用 `xl`）
4. **曲线卡**（深色）：总览固定滑动窗 `[Pi时刻−10min, Pi时刻]`。X 轴 `scale="linear"` + `niceTicks="none"`（`scale="time"` 会把刻度凑成整点，整点在轴上往左退）。刻度锁在窗口等分（每 2 分钟一格，含两端），像素位置不动，六个标签每秒一起加 1；曲线按绝对时间往左滑。数据是库内 10 秒点 + 1 秒尾巴；查询多取 1 分钟，左边界按窗外一点插值，线头贴死左端，避免采样滑出时跳一下。右端用最新值撑到当前时刻。温湿度/光照共用。历史页不跟这个窗。**时钟只认 Pi**。双轴最佳实践对齐（不同单位 + 轴线同色 + 图例写线型 + 固定自然量程，见下）；自绘 `DarkTip`/`LineLegend`，不用 shadcn 浅色 tooltip
5. **分析行**：异或门可视化（`2xl` 前自成一行、之后并入硬件带；曲线之上，逻辑归逻辑）+ 页脚落款；串口终端已搬去原始数据视图
6. **空态**：`ok:false` → 只有总览被 shadcn `Empty` + error-shake 入场 + shimmer「重连中」覆盖；历史/控制/电源不跟门，原始数据更要看（null 和 `ok:false` 本身就是内容，右卡头部直接亮 `ok:false`）；3s 内出现（验收项），恢复自动消失；`data` 全无（Pi 失联）才整页报错

> 双轴规范（Datawrapper/Flourish/Few 共识）：温度左轴绿刻度、湿度右轴蓝刻度；温湿度固定量程（总览线 0–50/0–100，历史柱双零起）；湿度虚线、温度实线；柱图轴必从零起，线图 zoom 需说明（用户拍板 0 起，波动小是代价，已告知）

## 动效（transitions-dev + motion，Apple-design 参数）

- motion spring 全局 `damping 1.0`（critically damped，无回弹），卡片入场 stagger 40ms
- transitions-dev：skeleton-reveal（首屏）、icon-swap（按钮/LED 状态）、shimmer-text（重连中）、error-shake（空态入场）、texts-reveal（顶栏标题）
- 动效参数就地内联，不另建 token 文件：motion spring 各组件内联（`bounce: 0, duration: 0.4`，入场 stagger 40–60ms/档）；五视图根统一 opacity 0→1（0.25s，含骨架分支；历史/原始数据此前硬切，2026-09-28 已对齐）；CSS 里只有 shimmer（1.6s 线性无限）与 `.t-press`（100ms scale 0.97）；`prefers-reduced-motion`：shimmer 降级 + `MotionConfig reducedMotion="user"` 全局接管 motion 库
- 按压即时反馈（`:active scale 0.97`，100ms），反馈只做 transform/opacity

## 文件结构（旧单页结构归档，新结构见“布局”节）

- `src/lib/api.ts`：`/api/state` 类型 + TanStack Query 1s 轮询 + 240 点内存滚动 buffer（固件侧按钮/LED 变化即推，页端最坏延迟 ≈ 1 个轮询周期）
- 旧组件（现分属总览视图）：`StatusHeader/MetricCards/DeviceRow/TempChart/ErrorState/LivePanels`
- 已装：shadcn `card/badge/button/chart/skeleton/empty/sidebar/input/separator/sheet/tooltip`、recharts、NumberFlow、motion、TanStack Query；hash 路由免 react-router
- 部署：`pnpm build` → `dist/` SFTP 到 Pi `backend/static` → FastAPI StaticFiles 托管（后端加约 5 行）
- 门禁：`biome check`（lint + format 一把梭），`tsc -b` 随 build 跑。**但布局/断点改动必须真浏览器实拍核对**：`min-[1800px]` 静默失效那次 biome、tsc、build 全绿，只有实拍看得出来。临时预览法（用完即删）：mock `/api/*` 的静态服务托管 `dist/` + Chrome `--remote-debugging-port` 实时截图；两个坑：① 整页截图别用 `captureBeyondViewport`（会让 ResponsiveContainer 重测、Recharts 动画归零 → 柱图/曲线空白，看着像真 bug），改成先设视口高、等动画跑完再截视口；② 纯 SPA 不读 `sidebar_state` cookie，收起态只能真点一次 `[data-slot=sidebar-trigger]`
