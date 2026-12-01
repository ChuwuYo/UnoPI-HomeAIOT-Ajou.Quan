#!/usr/bin/env bash
# 一键重建（在 Pi 上、以 pi 用户跑；sudo 会问一次密码）。
# 前提：仓库已推到 ~/UnoPI-HomeAIOT-Ajou.Quan（SFTP 整个目录，见 Docs/PI_SETUP.md 第 5 节）。
#
# 用法：
#   bash ~/UnoPI-HomeAIOT-Ajou.Quan/ops/restore.sh [DB_BACKUP] [WIFI_SSID] [WIFI_PSK]
#   DB_BACKUP   本机 backups/aiot-YYYYMMDD.db 先 scp 到 Pi 再传路径；不传则用空库启动（backend 自动建表）
#   WIFI_SSID/WIFI_PSK  要预置的 Wi-Fi；不传则不动现有连接。密码只走参数，永不入库。
#
# 干的事：venv+依赖 → 停服务 → 恢复 db → 烧 Uno（插着才烧）→ 写 service → 写 sudoers（含校验）
#         → 加 Wi-Fi → 起服务 → 自检。
set -euo pipefail

REPO_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DB_BACKUP="${1:-}"
WIFI_SSID="${2:-}"
WIFI_PSK="${3:-}"
SERVICE=/etc/systemd/system/pi-aiot.service

echo "==> [1/7] Python 虚拟环境 + 依赖"
test -d ~/aiot-venv || python3 -m venv ~/aiot-venv
~/aiot-venv/bin/pip install -r "$REPO_DIR/backend/requirements.txt"
~/aiot-venv/bin/pip install ruff
test -d ~/pio-venv || python3 -m venv ~/pio-venv
~/pio-venv/bin/pip install platformio

echo "==> [2/7] 停后端（占串口，db/烧录都要它让路）"
sudo systemctl stop pi-aiot 2>/dev/null || true

if [ -n "$DB_BACKUP" ]; then
	echo "==> [3/7] 恢复数据库 $DB_BACKUP"
	cp "$DB_BACKUP" "$REPO_DIR/backend/aiot.db"
else
	echo "==> [3/7] 无 db 备份，空库启动（backend 自动建表）"
fi

if [ -e /dev/ttyUSB0 ]; then
	echo "==> [4/7] 烧 Uno（首次跑会自动下 atmelavr 工具链，约 200MB，热点下会慢）"
	(cd "$REPO_DIR/firmware" && ~/pio-venv/bin/pio run -t upload --upload-port /dev/ttyUSB0) \
		|| echo "WARN: 烧录失败，后端照常恢复（Uno 手动跑 PI_SETUP 第 7 节）"
else
	echo "==> [4/7] /dev/ttyUSB0 不在，跳过烧录（Uno 插上后手动跑 PI_SETUP 第 7 节）"
fi

echo "==> [5/7] 写 systemd 服务 + sudoers（带校验，坏了自动回滚）"
sudo tee "$SERVICE" > /dev/null <<'EOF'
[Unit]
Description=AIoT backend (FastAPI)
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=pi
WorkingDirectory=/home/pi/UnoPI-HomeAIOT-Ajou.Quan/backend
ExecStart=/home/pi/aiot-venv/bin/uvicorn main:app --host 0.0.0.0 --port 8000
Restart=always
RestartSec=3

[Install]
WantedBy=multi-user.target
EOF
echo 'pi ALL=(ALL) NOPASSWD: /sbin/shutdown -h now' | sudo tee /etc/sudoers.d/aiot-shutdown > /dev/null
sudo chmod 0440 /etc/sudoers.d/aiot-shutdown
sudo visudo -c || {
	sudo rm -f /etc/sudoers.d/aiot-shutdown
	echo "sudoers 校验失败，已回滚，中止"
	exit 1
}
sudo systemctl daemon-reload
sudo systemctl enable pi-aiot

if [ -n "$WIFI_SSID" ]; then
	if [ -z "$WIFI_PSK" ]; then echo "给了 SSID 没给密码，中止"; exit 1; fi
	echo "==> [6/7] 预置 Wi-Fi $WIFI_SSID"
	sudo nmcli connection delete "$WIFI_SSID" 2>/dev/null || true
	sudo nmcli connection add type wifi con-name "$WIFI_SSID" ifname wlan0 \
		ssid "$WIFI_SSID" wifi-sec.key-mgmt wpa-psk wifi-sec.psk "$WIFI_PSK" \
		wifi-sec.pmf optional 802-11-wireless.hidden yes \
		802-11-wireless.cloned-mac-address permanent ipv6.method ignore \
		connection.autoconnect yes connection.autoconnect-priority -50 ipv4.method auto
else
	echo "==> [6/7] 未传 Wi-Fi 参数，现有连接不动"
fi

echo "==> [7/7] 起服务 + 自检"
sudo systemctl restart pi-aiot
sleep 3
sudo systemctl is-active pi-aiot
if [ ! -f "$REPO_DIR/backend/static/index.html" ]; then
	echo "WARN: backend/static/index.html 不在，前端包还没推（SFTP frontend/dist/ 过去）"
fi
curl -s localhost:8000/api/state | grep -q '"ok": *true' && echo "STATE OK" || {
	echo "STATE 非 ok:true（串口没接 Uno 时正常，属预期）"
	curl -s localhost:8000/api/state
}
echo "重建完成"
