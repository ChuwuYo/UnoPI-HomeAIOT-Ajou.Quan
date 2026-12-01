# 树莓派重装手册（设备归还/复写后照此重建，2026-09-18）

> 目标：从一张空卡恢复到 H1–H5 + 加分项全功能。本文是唯一入口，别处不再散记 Pi 配置。

## 0. 一键重建 / 备份（先看这里，下面手动步骤当参考）

- **备份**（本机仓库根，Pi 在线）：`.\ops\backup.ps1 [-Pi 16.local]` → `backups/aiot-YYYYMMDD.db`（默认 git 忽略；里程碑版本 `git add -f` 入库，只入整份不增量）+ `ops/snapshot-YYYYMMDD/`（service/sudoers 内容在 `restore.sh` 里一份、快照里一份）。脚本先验 `hostname` 是 `16`（防抓错机器），db 按字节数对过才算落地。
- **重建**（仓库 SFTP 到 `~/UnoPI-HomeAIOT-Ajou.Quan` 后，Pi 上以 pi 跑）：`bash ~/UnoPI-HomeAIOT-Ajou.Quan/ops/restore.sh [DB备份路径] [WIFI_SSID] [WIFI_PSK]`。干完 venv、依赖、停服务、恢复 db、烧 Uno（插着才烧，失败不拦后端）、service、sudoers（含 `visudo -c` 校验，坏了回滚）、Wi-Fi、自检。不传 Wi-Fi 参数则不动现有连接；密码只走参数，永不入库。
- 2026-09-29 已备份：`backups/aiot-20260929.db`（364544 字节，`integrity: ok`，7658 条采样，配置/极值齐）+ `ops/snapshot-20260929/`。

## 1. 烧系统

- Raspberry Pi Imager → 用户名 `pi`、密码 `123456`、主机名 `16`（mDNS 即 `16.local`；课上多台 Pi 全叫默认名会撞，2026-09-28 已用 `sudo hostnamectl set-hostname 16` + 重启 avahi 改死，`raspberrypi.local` 不再解析）、配好 Wi-Fi。
- 账号密码是学校设备约定（重装即复写），见 `../backend/README.md`。
- 上电后本机验证：`ping 16.local` 通，SSH 22 端口开（Windows 下 mDNS 偶发抖动，刚改名/重启后等十秒再试；`curl http://16.local:8000/api/state` 通即全链路 OK）。
- **关机必须 `sudo shutdown -h now`（等绿灯灭再拔）、网页「电源」页，或桌面关机；直接拔电会撞上 SQLite 写盘导致 SD 卡损坏（2026-09-18 血泪）。**
- 网页关机依赖 `/etc/sudoers.d/aiot-shutdown`（`0440`）：`pi ALL=(ALL) NOPASSWD: /sbin/shutdown -h now`。重装后要补这一行，否则 `POST /api/shutdown` 失败。

## 2. 目录结构（全部收拢在 `~` 下三处）

```
/home/pi/UnoPI-HomeAIOT-Ajou.Quan/backend/   # main.py + requirements.txt + aiot.db + static/（前端生产包）
/home/pi/UnoPI-HomeAIOT-Ajou.Quan/firmware/  # platformio.ini + src/main.cpp（.pio/ 构建缓存，可删重建）
/home/pi/aiot-venv/           # Python 虚拟环境：跑后端用
/home/pi/pio-venv/            # Python 虚拟环境：烧 Uno 用
```
- `backend/__pycache__/`、`.ruff_cache/`、`firmware/.pio/` 为运行/构建产物，删了自动重建。

## 3. 建虚拟环境（版本锁定）

```bash
python3 -m venv ~/aiot-venv
~/aiot-venv/bin/pip install -r ~/UnoPI-HomeAIOT-Ajou.Quan/backend/requirements.txt
~/aiot-venv/bin/pip install ruff   # 门禁工具，不进 requirements
```

`requirements.txt`：`fastapi==0.141.1`、`uvicorn==0.53.0`、`pyserial==3.5`（2026-09-18 实测组合，Python 3.13.5，Debian 13 trixie）。

```bash
python3 -m venv ~/pio-venv
~/pio-venv/bin/pip install platformio   # 实测 6.2.0；首次 pio run 自动下载 atmelavr 工具链（约 200MB，小心 SD 卡空间）
```

## 4. 串口（Uno ↔ Pi）

- Uno 插 Pi 的 USB-A 口（黑色 USB2.0 最稳），设备号 `/dev/ttyUSB0`（CH340，`1A86:7523`），波特 9600 8N1。
- `pi` 用户须在 `dialout` 组（官方镜像默认已在，`groups` 自查）。
- 打开串口会复位 Uno：后端打开后等 2s + 清缓冲再读（代码里已做）；后端退出重进、Uno 断电重上，均由 supervisor 每 3s 自动重连。
- 后端串口号走环境变量 `SERIAL_PORT`（默认 `/dev/ttyUSB0`）。

## 5. 同步代码（Pi 不直接 clone，本机 SFTP 推送）

- 本机写完 → SFTP 推 `~/UnoPI-HomeAIOT-Ajou.Quan/` 对应路径（`ops/pi_push.py`，密钥 `~/.ssh/aiot_pi` 免密，`--dry-run` 可预览）。
- 三条线：`backend/main.py`、`frontend/dist/` → `backend/static/`、`firmware/{platformio.ini,src/main.cpp}`。

## 6. 启动后端（systemd 常驻，断电重启自愈）

- 服务 `/etc/systemd/system/pi-aiot.service`（`~/aiot-venv/bin/uvicorn main:app`，`Restart=always`），已 `enable`，开机自启，平时不用管。
- 手动：`sudo systemctl {start|stop|restart|status} pi-aiot`；日志 `journalctl -u pi-aiot -n 50`。
- 演示页：`http://16.local:8000/`（或 `http://<pi-ip>:8000/`）；接口：`/api/state`、`/api/history?hours=N` + `?day=`、`/api/days`、`/api/config`、`/api/shutdown`（POST，网页电源视图二次确认后调用）。
- 勿用 `pkill -f uvicorn`（误杀自己 SSH wrapper，且 systemd 会立刻拉起；停服务用 `systemctl stop`）。
- 门禁：`~/aiot-venv/bin/ruff check main.py && ~/aiot-venv/bin/ruff format --check main.py`。

## 7. 烧 Uno（Pi 直烧，USB 不用再搬）

```bash
cd ~/UnoPI-HomeAIOT-Ajou.Quan/firmware
# 先停后端（占串口）：按第 6 节方法杀 8000 进程
~/pio-venv/bin/pio run -t upload --upload-port /dev/ttyUSB0
# 烧完把后端起回来（第 6 节）
```

## 8. 数据文件（重装即失，验收前备份）

- `backend/aiot.db`：`extremes`（最高/最低温）、`config`（模式/强制值/三阈值/chase）、`readings`（10s 采样、留 30 天）。
- 备份：本机跑 `.\ops\backup.ps1`（落 `backups/`，对过字节数）；Pi 上临时拷用 `cp ~/UnoPI-HomeAIOT-Ajou.Quan/backend/aiot.db ~/aiot.db.bak`；恢复拷回去后重启后端。
- 2026-09-29：已备份到本机 `backups/aiot-20260929.db`（见上第 0 节）。

## 9. Wi-Fi（全程 SSH 配，不用接显示器）

- 本系统用 NetworkManager：`nmcli device wifi list` 扫描，`sudo nmcli device wifi connect "SSID" password "密码"` 加网。
- 当前 classroom/演示网若与家里不同，**提前**用 SSH 预置手机热点（见第 10 节），不要等到现场。
- 验证：`nmcli device status` 看 wlan0 的 CONNECTION。

## 10. 找 Pi 的 IP（按靠谱排序，对照官方 remote-access 文档）

1. **直接用名，不找 IP**：`http://16.local:8000/`、SSH `pi@16.local`——mDNS 名不随 DHCP 变，这是热点场景的首选（2026-09-28 实测可用）。
2. **手机热点没有路由器后台**，第 1 条作废；且**热点是独立子网，家里的 `192.168.0.43` 到热点下必变、一定进不去**，别记这个 IP。iPhone 热点固定 `172.20.10.0/28`（十几个地址），安卓一般 `192.168.43.0/24`。
3. **nmap 扫热点网段 + 树莓 MAC 前缀过滤**：`nmap -sn 172.20.10.0/28`（或 `192.168.43.0/24`），看 `D8:3A:DD`/`B8:27:EB`/`DC:A6:32`/`E4:5F:01`/`28:CD:C1`/`2C:CF:67`（均为树莓派 OUI）；Windows 免装版：并行 ping 扫全段后 `arp -a` 看同前缀。
4. 有路由器后台的网（家里/课室网）：路由器 DHCP/客户端列表找 `16`——最准，跨平台通吃。
5. Pi 本地 `hostname -I`（有显示器时）。
6. 跨网演示备选：Raspberry Pi Connect（官方云中转，异网可达；需另行配置，本期未用）。
4. Pi 本地 `hostname -I`（有显示器时）。
5. 跨网演示备选：Raspberry Pi Connect（官方云中转，异网可达；需另行配置，本期未用）。

## 11. 换网演示（SSH 前提即同网，先预置后走人）

- 已预置：手机热点 `ChuwuYo`（`nmcli` profile 名 `hotspot-ChuwuYo`，autoconnect 开，优先级 -50 兜底；家里网优先级 0 优先）。密码不入库，换密码后重跑本节命令。
- 预置命令（SSH 在线时跑，把 SSID/密码换成目标，含 PMF 自适应、定向探针、物理 MAC 与忽略 IPv6）：
  `sudo nmcli connection add type wifi con-name <别名> ifname wlan0 ssid "<SSID>" wifi-sec.key-mgmt wpa-psk wifi-sec.psk "<密码>" wifi-sec.pmf optional 802-11-wireless.hidden yes 802-11-wireless.cloned-mac-address permanent ipv6.method ignore connection.autoconnect yes connection.autoconnect-priority -50 ipv4.method auto`
- 现场流程：开手机热点 → Pi 自动连（家里网不在时）→ 笔记本连同一热点 → 按第 10 节找 IP 开工（或手机浏览器直接输热点 IP:8000 预览）。
- **实战避坑总结（2026-09-30 实测闭环）**：
  1. **热点名称尾随空格坑**：手机输入法打英文常自动补空格（`"ChuwuYo "` 8 字节 vs `"ChuwuYo"` 7 字节），Linux 严格逐字节匹配会导致找不到热点报 `ssid-not-found`。务必检查手机热点名末尾有无多余空格。
  2. **韩国（KR）信道 12/13 硬件锁**：韩国手机 2.4GHz 热点常自动跳到 12 或 13 信道（实测跳到 13 信道 2472MHz）。树莓派若受上级路由器广播 US 区域码影响，底层 12/13 信道会被标记为 `disabled`。需用 `sudo iw reg set KR` 同步管制域解禁信道。
  3. **PMF 管理帧保护冲突**：现代手机（支持 WPA2/WPA3）热点会在 RSN 中声明 PMF，树莓派切勿设为 `pmf=1 (disable)`，必须设为 `pmf=2 (optional)` 走自适应协商，否则四次握手被拒。
  4. **定向探针与省电唤醒**：手机息屏待机时不泛洪 Beacon，配置中必须开 `hidden=yes` 强制发 Directed Probe 唤醒，并锁定物理硬件 MAC（`cloned-mac-address permanent`）防止手机 DHCP 租约混乱。
- 保底供电与连接：
  1. 笔记本直接供电：拯救者 R9000P 尾部电源口旁**带电池标志的 Always-On USB 口**（支持 5V 2.4A BC1.2 大电流输出，且合盖休眠不切断电源），普通 A to C 线单线即可稳定驱动树莓派+Uno；或插左侧/尾部 Type-C (PD) 口。
  2. 纯离线网络直连：笔记本↔Pi 千兆网线直连，两端自动启用 169.254.x.x，终端直接 `ssh pi@16.local`（永远可用、零网络依赖）。

## 12. 排障阶梯（Sensor Error / 控制失灵按序查）

1. `ls /dev/ttyUSB*` 在不在；不在 → 换 USB 口 / 重插 Uno。
2. 串口取证（停后端再探，避免双开抢行）：`sudo systemctl stop pi-aiot` →
   `~/aiot-venv/bin/python /tmp/probe.py --port /dev/ttyUSB0 -n 8 --ts --json-check` →
   看首行复位/DHT 空读/JSON 合法性 → `sudo systemctl start pi-aiot`。
2. `curl localhost:8000/api/state` 看 `ok`；`ok:false` + 设备在 → 看 `uvicorn.log`。
3. 控制下发无反应 → 先看 `/api/config` 存住没，再看 state 里 `led*` 变没变（区分“没发下去”和“Uno 没执行”）。
4. Pi 连不上 → 按第 10 节找 IP（DHCP 会变；先路由器后台，再扫网段，mDNS 最后）。
