# API 定稿（2026-09-18，H1–H5 + 加分项 A/B/C）

## 串口上行（Uno → Pi，9600 8N1，一行一条 JSON + `\n`）

```json
{"t": 23.5, "h": 60.0, "light": 512, "btnA": 0, "btnB": 1, "led1": 1, "led2": 0, "mode": "auto"}
```

- 字段全小写；浮点保留 1 位；`light` 为 `analogRead` 原值；`t`/`h` 读失败时为 `null`；`mode` 为固件当前模式回显（可缺省，缺省按 auto）。
- 节奏：1s 心跳 + 按钮/LED 边沿即推。
- Pi 侧按行读、7 必字段校验（`btn*/led*` 为 0/1，拒绝 bool），解析失败/超时即判本次读取失败。

## 串口下行（Pi → Uno，一行一条 JSON + `\n`）

```json
{"mode": "auto", "led1": 0, "led2": 0, "lightThr": 790, "tempHi": 30, "humHi": 80, "chase": 0}
```

- `mode`：`auto`（LED1 异或逻辑、LED2 阈值自动）|`manual`（双灯取强制值）；`led1`/`led2`：0|1；`lightThr`：0–1023 整数；`tempHi`/`humHi`：报警上限；`chase`：0|1 强制流水（控制页测试）。超限或 chase=1 时两灯 300ms 互斥流水，优先级最高。
- 推送时机：串口打开（Uno 复位后）同步一次 + 每次 `POST /api/config` 后推一次；紧凑 JSON（无空格）。
- 固件非阻塞行缓冲解析；非法行静默丢弃。

## REST（Pi → 网页）

`GET /api/state` →

```json
{
  "ok": true,
  "time": "2026-09-29T10:00:00+08:00",
  "temp": 23.5, "humidity": 60.0, "light": 512,
  "btnA": 0, "btnB": 1, "led1": 1, "led2": 0,
  "tempMax": 25.1, "tempMin": 21.3,
  "mode": "auto",
  "alarms": []
}
```

- 串口超时/解析失败 → `"ok": false`，网页显示 Sensor Error（字段可为 null；`tempMax/Min` 照常给）。
- `alarms`：数组，可同时多条，如 `[{"type": "tempHi", "value": 31.2, "limit": 30.0}, {"type": "humHi", …}]`，无告警为空数组。
- `GET /api/history?hours=N`（1/60–720，默认 6）或 `?day=YYYY-MM-DD`（当日 0–24 点）→ `{"points": [{"t": epoch毫秒, "temp":…, "hum":…, "light":…}]}`，超 1500 点按 stride 抽稀；backend 10s 采样、保留 30 天。
- `GET /api/days` → `{"days": [{"day": "2026-09-18", "n": 采样数, "tMax":…, "tMin":…, "tAvg":…, "hAvg":…}]}`（日期倒序）。
- `GET /api/config` → `{"mode": "auto", "led1": 0, "led2": 0, "tempHi": 30.0, "humHi": 80.0, "lightThr": 790}`。
- `POST /api/config`（部分字段，非法回 `{"ok": false, "error": …}`）→ 更新 SQLite `config` 表并下推 Uno。
- `POST /api/shutdown` → 树莓派 `sudo -n /sbin/shutdown -h now`（sudoers 只放行这一条，见 `PI_SETUP.md`）。不碰串口、不改配置。
