# UnoPI-HomeAIOT-Ajou.Quan

传感器/按钮 → Arduino Uno → USB 串口 → 树莓派 FastAPI → React 展示页。
演示页：`http://16.local:8000/`（Pi 同源托管，热点下 IP 必变，一律用名不用 IP）。

## 目录

- `firmware/`：Uno 固件（PlatformIO，`pio run -t upload` 烧录）
- `backend/`：Pi 后端（FastAPI 单文件，`systemd` 常驻）
- `frontend/`：展示页（React + Vite + Tailwind + shadcn/ui + Recharts）
- `Docs/`：课程资料索引（`INDEX.md`）、接口（`API.md`）、引脚（`PINMAP.md`）、Pi 手册（`PI_SETUP.md`）
- `ops/`：一键备份/重建（`backup.ps1`、`restore.sh`、`dbcheck.py`）+ 系统快照（`snapshot-YYYYMMDD/`）
- `backups/`：`aiot-*.db` 本机备份（git 默认忽略，里程碑 `git add -f` 入库）
- `DESIGN.md` / `PRODUCT.md`：前端顶层设计 / 产品上下文

## 进 Pi

```bash
ssh -i $HOME\.ssh\aiot_pi pi@16.local
ls /dev/ttyUSB*                                             # 没东西 = 线松了，往下不用查
curl -s localhost:8000/api/state | python3 -m json.tool     # 看 ok，真假一眼
journalctl -u pi-aiot -n 50                                 # 前两条查不出再看日志
```

## 本机联调

```bash
cd frontend
pnpm dev          # /api 代理到 $VITE_PI（家里默认 http://192.168.0.43:8000，热点下改设 VITE_PI=http://16.local:8000）
pnpm build        # 产物 dist/ → SFTP 到 Pi 的 backend/static/，curl 对入口 hash 验收
```

## 门禁（提交前）

- frontend：`pnpm lint`（= `biome check`）
- backend：`ruff check` + `ruff format --check`
- firmware：`pio check`

> 约定见 `AGENTS.md`