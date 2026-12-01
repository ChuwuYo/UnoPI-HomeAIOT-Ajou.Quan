# firmware（Arduino Uno + PlatformIO）

- 状态（2026-09-17）：Uno 已在位（CH340 VID:PID=1A86:7523，驱动/数据线 OK；本机串口号按插入分配，`pio device list` 查，曾为 COM13）；D13 闪烁与 H1（`src/main.cpp` 按钮异或 + 1s JSON）均 `pio run` + upload verify 通过；串口实测未接线状态 `{"btnA":0,"btnB":0,"led1":0}` 每秒一行；H3 已烧录验证（DHT11 温湿度上报，t/h 入 JSON，失败为 null；库解析为 DHT 1.4.7 + Unified 1.1.15）。H1–H3 固件侧闭环；H4（backend 极值）H5（网页）已通。2026-09-18 追烧事件推送版：按钮/LED 边沿即推 + 1s 心跳（页端轮询改 1s）；再追下行版：非阻塞解析 `{"mode","led1","led2","lightThr"}`（manual 取强制值，空格容忍，`mode` 回显；阈值变量化默认 790，backend 打开即同步），PC 直测 + Pi 上 `~/pio-venv`（PIO 6.2.0，直烧 `/dev/ttyUSB0`）双向验证通过（含阈值 100 实测翻转）。`compile_commands.json` 为本机生成物，不入库。

- 工具链：PlatformIO Core（隔离 venv，见根 `AGENTS.md`），`platformio.ini`：`platform = atmelavr` / `board = uno` / `framework = arduino` / `monitor_speed = 9600`
- 布局：`src/main.cpp`（`.ino` 内容搬入 + `#include <Arduino.h>` + 函数原型）、`lib/`（私有库）、`platformio.ini`
- 依赖（`lib_deps` 版本锁定，开工时用 library-selection 定）：Adafruit DHT sensor library + Adafruit Unified Sensor；SG90 用内核自带 `Servo.h`
- 循环体零 `delay`（初始化除外），多任务用 `millis()` 节拍 + 状态机；按钮 `INPUT_PULLUP` + 下降沿
- 常用：`pio run` / `pio run -t upload` / `pio device monitor --baud 9600` / `pio run -t compiledb`（刷新 VS Code 补全）
- 串口协议见 `../Docs/API.md`；引脚见 `../Docs/PINMAP.md`
- lint/门禁：见根 `AGENTS.md`
