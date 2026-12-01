# UnoPI-HomeAIOT-Ajou.Quan —— 全部资料阅读索引

> 本目录下 9 份 PDF 已全部逐份精读完毕，整理成如下索引。
> 目标读者：项目组成员（第一次接触 Arduino / 树莓派 / AIoT 的同学）。

---

## 1. 资料清单总览

| # | 文件 | 页数 | 主题 | 与项目的关联 |
|---|------|------|------|--------------|
| 0 | `AIoT_学生项目计划书.pdf` | 2 | 项目要求与验收标准 | **必读，是整个项目的“宪法”** |
| 1 | `IoTLecture/01_linux基础.pdf` | 33 | Linux 命令、Vim、Wi-Fi/Samba | 树莓派操作前必备 |
| 2 | `IoTLecture/02_ArduinoUno.pdf` | 54 | Arduino 入门、IO、中断、按钮/LED | 完成 H1/H2 的核心 |
| 3 | `IoTLecture/03_Arduino_2.pdf` | 30 | PWM、传感器、串口、电机 | H3 温湿度、H4 数据、舵机参考 |
| 4 | `IoTLecture/04_树莓派.pdf` | 43 | 树莓派、Python/Java/Node.js | H5 FastAPI 网页、AI 部分的基石 |
| 5 | `IoTLecture/05_mobius.pdf` | 41 | Mobius 概念与安装（MySQL/MQTT/Node） | oneM2M 平台部分 |
| 6 | `IoTLecture/06_mobius.pdf` | 19 | Mobius-Thyme-TAS 联调 | 平台部分续 |
| 7 | `IoTLecture/07_mobius.pdf` | 32 | MQTT 配置、启动顺序、MQTTX 测试 | 平台部分续 |
| 8 | `IoTLecture/08_oneM2M.pdf` | 31 | oneM2M 标准理论 + Mobius 源码结构 | 平台部分理论 |

> 主控官方资料（2026-09-17 从 https://docs.arduino.cc/hardware/uno-rev3 拉取存档）：`UnoR3/A000066-full-pinout.pdf`（引脚图）、`UnoR3/A000066-datasheet.pdf`（数据手册）、`UnoR3/A000066-schematics.pdf`（原理图）。兼容版引脚布局与官方一致，仅 USB 转串口为 CH340G。

---

## 2. 项目计划书要点（文件 0）——项目总要求

### 2.1 课程目标
实现完整链路：**传感器/按钮 → Arduino Uno → Raspberry Pi 4 → 网页**，并在此基础上体验一个轻量级计算机视觉应用。

### 2.2 两个阶段
| 阶段 | 内容 | 学习重点 |
|------|------|----------|
| 期中前 | 传感器/按钮采集、Arduino 本地控制、USB 串口、树莓派后端、网页监测 | 理解完整 IoT 数据链路 |
| 期中后 | 用预训练人脸检测模型做人脸检测，与网页或执行器联动 | 理解 AI 推理与 AIoT 联动 |

### 2.3 硬件清单（自购两份备份）
Raspberry Pi 4、Arduino Uno、面包板、USB 数据线、**按钮 ×2、SG90 舵机、LED 与限流电阻、温湿度模块、带 AO（模拟输出）的光敏模块**、杜邦线、16GB microSD + 读卡器、PC、树莓派电源。AI 部分用 PC 自带摄像头即可。

**到货确认（2026-09-17）**：主控为 Arduino UNO R3 兼容版——ATmega328P（AVR 8 位，16MHz），USB 转串口 WCH CH340G（需装 CH340 驱动），5V 工作电压，供电 USB 5V / DC 7–12V / VIN；Flash 32KB（含 0.5KB Bootloader）、SRAM 2KB、EEPROM 1KB；数字 D0–D13（D0=RX、D1=TX，PWM 为 D3/D5/D6/D9/D10/D11，D13 接板载 LED），模拟 A0–A5（6 路 10 位 ADC），I2C 为 A4=SDA/A5=SCL，SPI 为 D11=MOSI/D12=MISO/D13=SCK/D10=SS。温湿度模块为 **DHT11**，光敏模块为 **KY-018（含 AO 脚，接 A0）**。

### 2.4 软件环境（组内技术方案）
树莓派、VS Code + PlatformIO（Uno 工程，framework=arduino）、Python、pySerial、FastAPI、OpenCV、浏览器。**AI 不用自己训练模型**，直接用公开预训练轻量模型。

> **技术方案（已定）**：后端 **FastAPI**（REST 供数）+ **React**（Vite + Tailwind + shadcn/ui + Recharts）做 H1–H5 展示页，要好看、自加功能加分；期中后 AI 门禁是另一个独立页面，另议。

### 2.5 期中前任务（H1–H5）
| 任务 | 要求 |
|------|------|
| H1 双开关灯光 | 按钮 A/B 用“异或”逻辑控制 LED1：两键状态不同则亮，相同则灭 |
| H2 自动照明 | 光敏模块控制 LED2：环境暗亮、环境亮灭 |
| H3 环境监测 | 读温度+湿度发给树莓派，网页可见 |
| H4 简单统计 | 记录运行期间最高/最低温度，网页显示 |
| H5 Web 页面 | 树莓派 **FastAPI** 提供页面：时间、温湿度、按钮、LED、光照状态；读取失败显示 "Sensor Error" |

### 2.6 期中后：AI 人脸检测门禁
- 摄像头 → **预训练人脸检测模型**（当前选用 OpenCV YuNet，后续可换更优模型）实时人脸检测，只需判断“有没有人脸”，不识别身份。
- 无脸 → 网页 `Face Detected: NO`，舵机关闭；有脸 → `Face Detected: YES`，亮提示 LED；连续检测到人脸后舵机转开模拟开门，短暂延时后回位。

### 2.7 验收
期时间 9.14(周一)–9.28(周一)，**9.29 课上验收**（演示 + 助教打分）。自行加功能可加分；需讲解组内分工。

**注意**：项目里的“温湿度模块 / SG90舵机 / 光敏AO”在课程文档中无直接对应实验（课程用的是 LM35 / 电位器 / 步进电机），这部分原理要自学 DHT11/DHT22、SG90 舵机控制。

---

## 3. 各文档知识要点

### 3.1 01_linux基础
- **课程节奏**：第1–8周（Linux/树莓派/编程/Mobius/协议），第9–14周应用开发（智能交通/建筑/工业），第15–16周发表与期末。
- **WebSSH 连接**：网页 `webssh.blitzmomo.top` → 服务器 IP `158.247.192.59` → 用户名 `ajou+学号` → 密码 `ajouf088`。
- **常用命令**：`sudo apt-get update/upgrade/install`、`mkdir`、`touch`、`ls -l/-a`、`cd`、`pwd`、`mv`、`cat`、`rmdir`、`rm -rf`、`cp -r`、`chmod`（符号法 u/g/o/a 与八进制法 4/2/1）、`sudo nano`、`sudo reboot`。
- **Vim**：普通/插入/可视/命令四模式；`i` 插入，`ESC` 回普通，`:wq` 保存退出，`:q!` 不保存退出。
- **Wi-Fi 配置**：编辑 `/etc/network/interfaces`（`allow-hotplug wlan0`、`iface wlan0 inet dhcp`）、`/etc/wpa_supplicant/wpa_supplicant.conf`（`network={ssid, psk}`），`iwlist wlan0 scan` 扫描。
- **Samba**：`sudo apt-get install samba samba-common-bin`，`smbpasswd -a pi`，编辑 `/etc/samba/smb.conf` 加 `[pi]` 共享段。
- **Xrdp 远程桌面**：`sudo apt-get install xrdp`，Windows 远程桌面连树莓派 IP，ID `pi`，PW `raspberry`。

### 3.2 02_ArduinoUno
- **Arduino vs 树莓派**：Arduino 是微控制器（ATmega328，8位，16MHz），只能跑烧录好的程序、适合精确 GPIO/模拟协议；树莓派是微型电脑，能跑系统、适合网络/图像/大数据量。
- **IO 三分**：数字 IO（高/低电平）、模拟 IO（输入 0–1023，输出 0–255 PWM）、串口 IO。
- **硬件引脚**：5V/3.3V/GND/Vin、模拟 A0–A5、数字含 PWM（带 `~` 标注）、I2C(SDA/SCL)、SPI(SS/MOSI/MISO/SCK)、中断引脚 2/3、USB-B、ICSP、ATmega16U2(USB)、ATmega328(核心)、17.3 复位按钮、13 号板载 LED、16MHz 晶振。
- **中断**：外部（GPIO/触摸）与软件（定时器）；`attachInterrupt(digitalPinToInterrupt(pin), ISR, mode)`，模式有 `FALLING/RISING/CHANGE/LOW`（小按钮建议 FALLING）。
- **编程**：setup() 跑一次 / loop() 循环；`pinMode`、`digitalWrite(pin,HIGH/LOW)`、`digitalRead`；比较/赋值/逻辑运算符；`const/volatile/static`；`INPUT_PULLUP` 内置上拉。
- **面包板/杜邦线/五色环电阻/LED 长正短负**。
- **实验**：① 控制/多颗/闪烁 LED（`delay(1000)`）② 按钮控制 LED（读 digitalRead）③ 中断按钮切换 LED（volatile bool）。
- **习题**：三颗 LED 依次点亮熄灭；单按钮切换红绿双 LED（建议内部上拉 + 中断）。

### 3.3 03_Arduino_2
- **PWM 脉宽调制**：数字信号按占空比模拟电压，`analogWrite(pin, 0–255)`（自动设为输出），`analogRead(pin, 0–1023)`。
- **实验**：呼吸灯（for 循环 0→255、255→0，`delay(30)`）；电位器调呼吸频率（`analogRead/A5` 控制 delay）；**LM35 温度传感器**——0℃ 输出 0V，每 ℃ +10mV，`float temp = 5.0*analogRead(A0)*100.0/1024`。
- **Serial 串口**：`Serial.begin(9600)`、`Serial.print/println`。练习：每 10 次温度取平均再输出。
- **步进电机**：四相四拍，步距角 11.25°，`32×64=2048 步/圈`；`#include <Stepper.h>`、`Stepper stepper(STEPS,4,6,5,7)`、`stepper.setSpeed()/step()` + ULN2003 驱动板。
- **map()**：`map(value, fromLow, fromHigh, toLow, toHigh)` 数值范围映射。

### 3.4 04_树莓派
- **物联网**：感知层 / 网络层 / 应用层（三层），或四层（+管理服务层）。
- **树莓派**：2012 首发、ARM 卡片式电脑；优点（便宜/低功耗/社区强/用途广/GPI/O），缺点（性能、SD 卡、内存、散热）。
- **环境搭建**：Raspberry Pi Imager 烧系统，PUTTY 连同一局域网树莓派（账号 `pi` / 密码 `raspberry`，`cmdline.txt` 改 IP），Wi-Fi/Samba/Xrdp 配置同 01 文档。
- **三门语言**：Node.js(JS)→Mobius/网页；Python→通用功能；Java→Cube。IDE：PyCharm / IDEA / WebStorm 或 Eclipse / VS Code。
- **Python 基础**：变量类型、print/input、if/elif/else、比较与逻辑运算符（and/or/not）、两个季节/分数练习。推荐：`github.com/jackfrued/Python-100-Days`。
- **Java 基础**：`public class Main { public static void main(...) }`。
- **Node.js 控制 GPIO**：`require('onoff')`，`new Gpio(17,'out')`，`readSync/writeSync` 拨动 LED，`unexport()` 释放。

### 3.5 05_mobius（Mobius 概念与安装）
- **Mobius**：遵循 oneM2M 标准的中间件平台，提供数据存储、设备管理、消息路由；支持 HTTP / MQTT / CoAP 等多协议。
- **Yellow Turtle**：某开源实现；本项目设备映射——Arduino1=传感器采集，Raspberry Pi=Node.js 网关，Arduino2=指令执行，Mobius/Thyme/TAS/MQTT/MySQL 组成服务端。
- **需要安装的环境**：**MySQL 8.0.39（必须按此版本）**、Python、Mosquitto(MQTT broker)、Node.js、Mobius、Postman。
- **安装细节**：MySQL 记好密码；用 `main_menu.xml` 替换 Workbench 的 `data/main_menu.xml`（默认 `C:\Program Files\MySQL\MySQL Workbench 8.0 CE\data\`）。
- **Mobius 配置**：改 `conf.json` 与 `mobius.js`（先启动一次生成文件），MySQL 密码两处都要改；端口结尾出现 **4004** = 启动成功。
- **Postman**：导入 `Mobius_API_Release2(kor).postman_collection.json`，设置环境变量后测试。

### 3.6 06_mobius（联调与示例）
- **电脑端**：`cd mobius-master && node mobius.js`。
- **树莓派端**：`git clone https://github.com/IoTKETI/nCube-Thyme-Nodejs.git`，`sudo npm install`。
- **改配置（记得保存）**：树莓派侧 `nCube-Thyme/conf.js` 与电脑侧 `mosquitto.conf` 改成**电脑 IP**。
- **Samba 共享**：`sudo apt-get install samba samba-common-bin`、`mkdir ajouIoT`、`chmod 777 ajouIoT/`、改 `smb.conf` 后 `sudo systemctl restart smbd`。
- **消息流（AE-AE / MA-AE）**：AE1 读 LED 状态发布→订阅方 AE2 跟闪；或手机 MA 读/改 AE1 的 LED。链路：GPIO/Serial → TAS → Thyme → MQTT → Mobius。
- **配置项速查**：usecsetype=in、usecsebase、usecseid(以 `/` 开头)、usecsebaseport=7579、usedbhost、usedbpass、usemqttbroker。

### 3.7 07_mobius（MQTT 与全链路启动）
- **MQTT 配置**：编辑 `C:\Program Files\Mosquitto\mosquitto.conf` 末尾加：
  ```
  bind_address 0.0.0.0
  allow_anonymous true
  ```
  然后重启 Mosquitto。
- **其他安装**：树莓派装 git/nodejs/npm；WiringPi（`wiringpi` 包，放 `~/sw` 安装）。
- **启动顺序（三端三进程）**：
  1. 电脑：`node mobius.js`（Mobius 服务）
  2. 树莓派：`node thyme.js`（Thyme 网关）
  3. 树莓派：`node app.js`（TAS 设备代理）
- **TAS 配置**：TAS 文件夹放进共享目录，`conf.xml` 里 IP 与 Thyme 一致。
- **Android Studio**：打开 MyApplication 项目跑移动端应用。
- **MQTTX 测试（可选）**：用 Thyme 输出的地址连接，订阅其输出的 `topic`；**通配符**：`+` 单层、`#` 多层；发送 `con`=`1/2/3/4` 观察小灯变化。

### 3.8 08_oneM2M（平台理论 + Mobius 源码结构）
- **三实体**：AE（应用实体，唯一 AE-ID）、CSE（通用服务实体，唯一 CSE-ID）、NSE（底层网络服务）。
- **四参考点**：Mca(AE↔CSE)、Mcc(CSE↔CSE)、Mcn(CSE↔NSE)、Mcc′(跨服务商 IN 之间)。
- **节点**：IN（基础设施域，每服务商仅一个）、MN（网关）、ASN、ADN（受限设备=传感器/执行器）。
- **容器**：`<container>` 管数据（像文件夹），真值存子资源 `<contentInstance>`；容器可递归嵌套。
- **订阅通知**：订阅者订阅资源，属性变化（如 currentNrOfInstances=3）时按 notification URI 推送。
- **发现**：发起者用 RETRIEVE + filter criteria 检索资源。
- **现场/基础设施域操作顺序**：MN-CSE 注册到 IN-CSE→MN-AE 注册→LED1/LED2(ADN-AE)注册→手机 IN-AE 注册→IN-CSE 通告→GET 发现→创建 ACP 访问控制策略。
- **Mobius 进程结构**：Requester（JSON Parser / Body Check / Security(ACP) / DB Actor(SQL) / DB Connector）→ Responder（Resp Generator / Notifier）+ Mobius HTTP Server（MQTT Broker / COAP / WebSocket / HTTP）。
- **CSEBase 资源字段**：`pi`(父ID)、`ri`(唯一资源ID)、`ty`(类型5)、`ct/lt`(创建/修改时间)、`rn`、`lbl`、`cst`、`csi`、`srt`(支持类型)、`poa`(访问点URL)、`srv`(oneM2M版本)。
- **Thyme.js**：读 `conf.js`；状态机 `rtvae/crtae`（读取/创建 AE）→创建订阅→报出监听地址；用 WDT 定时器周期性监控。
- **Tas.js**：读 `conf.xml`；TCP 连接收发；shell 命令控制 LED；每 3 秒上报一次 LED 状态。

---

## 4. 项目任务 ↔ 资料对照表

| 任务 | 需要的资料/知识点 | 关键 API/命令 |
|------|------------------|--------------|
| H1 双开关灯光（异或） | 02 的逻辑运算符、if、digitalRead/Write、I/O | `digitalRead`、`!=`(异或) |
| H2 自动照明（光敏 AO） | 03 的 analogRead、阈值判断 | `analogRead()` |
| H3 温湿度上报 | 03 Serial 通信 + 自学 DHT11/DHT22 库；04 树莓派 pySerial 接收 | `Serial.print/println`、pySerial |
| H4 最高/最低温度统计 | 03 Serial 数据、04 Python 变量/循环 | Python `min/max` 或 if 比较 |
| H5 FastAPI 网页 | 04 Python + FastAPI（`StaticFiles` 提供静态页面）+ JS 轮询 | `pip install fastapi uvicorn`、`@app.get`、JS `fetch` |
| AI 人脸检测门禁 | 04 Python/OpenCV + 预训练人脸检测模型（当前 YuNet，可替换） | `cv2.FaceDetectorYN` 或同类接口 |
| Web↔Arduino 联动 | 03/05/06/07 的 TAS-Thyme 消息链路概念 | socket/串口/GPIO |

---

## 5. 核心链路一图流（文本版）

```
期中前（基础链路）
  温湿度/光敏/按钮(传感器)
        │ Arduino Uno
        │   处理IO、读取模拟量、本地判断
        │ USB串口 (硬件串口 + pySerial)
        ▼
  Raspberry Pi 4（后端）
        │ Python + pySerial 收数据 / FastAPI 提供网页
        ▼
   PC 浏览器：时间、温湿度、按钮、LED、光照状态 / Sensor Error

期中后（AI扩展）
  摄像头 ──> 预训练人脸模型(PC或树莓派) ──> 是否有人脸 ──> 网页 Face Detected: YES/NO
        └──────────────> 联动 Arduino ──> 提示LED / SG90舵机(模拟开门)

Mobius 平台部分（课程扩展，非本项目必做但课程考核）
  Arduino/TAS ──TCP──> Thyme ──MQTT──> Mobius(oneM2M CSE) ──> 手机APP(MA/Android)
```

---

## 6. 实践中的坑 & 提醒

1. **MySQL 务必装 8.0.39**，装错版本后面会报错；密码记牢，`conf.js` 和 `mobius.js` 都要改成这个密码。
2. **Mobius 启动成功的标志**：日志结尾出现 `4004`。
3. **改了配置一定记得保存**（`ctrl+o` → Enter → `ctrl+x`）。
4. **Mosquitto 要监听全网卡**：`bind_address 0.0.0.0` + `allow_anonymous true`，改完重启服务。
5. **树莓派默认账号** `pi` / 密码 `raspberry`；同一局域网才能 PUTTY 连接。
6. **工程路径不要含中文**；上传前先 `pio run` 编过再 `pio run -t upload`，养成 Ctrl+S 习惯。
7. **按钮用内部上拉** `INPUT_PULLUP` + 中断 `FALLING`，避免悬空电平抖动。
8. 温湿度/舵机/光敏是**项目自购第三方模块**，课程实验没教，需要自己查库：DHT 系列用 Adafruit DHT / DHT-sensor-library；SG90 用 `<Servo.h>` 的 `servo1.attach()` + `servo1.write(angle)`。
9. **验收讲分工**：演示时会被提问组内分工，建议组内分 H1–H5 与 AI 模块，提前排练。
10. 设备是借的，损坏/丢失要赔偿，小心保管。

---

## 7. 组内技术决策与待办

### 已定决策
| 项 | 决策 |
|----|------|
| 网页框架 | FastAPI |
| 页面渲染（H1–H5） | React + Vite + Tailwind + shadcn/ui + Recharts，FastAPI REST 供数（`/api/state`） |
| AI 人脸检测 | 预训练人脸检测模型（当前选用 OpenCV YuNet，后续可换更优）→ `/api/face` → 网页显示 + 联动执行器 |
| 项目范围 | 计划书 H1–H5 + 期中后 AI 门禁 |
| PIO Core | 官方 installer 脚本装到隔离 venv（`~\.platformio\penv`，已装 6.2.0）；`penv\Scripts` 置于用户 PATH 首位（官方 Shell Commands 要求）。隔离分两层：Core 本体全局一份在 `penv`（地位同 git，不进工程）；工程隔离靠各自的 `platformio.ini` + 工程下 `.pio/`（构建产物、各工程独立 `libdeps`），工具链缓存在 `~\.platformio\platforms\|packages` 共享。仓库只收 `platformio.ini` + `src/` + `lib/`，`.pio/` 忽略不入库 |
| 树莓派系统 | 官方安装器装的最新版（Python 3.13.5）；`~/aiot-venv`：fastapi 0.141.1、uvicorn 0.53.0、pyserial 3.5 |

### 待办 / 待定
- [x] **Pi 重装手册**：`PI_SETUP.md`（目录、双 venv、串口、SFTP 同步、常驻启动、烧录、排障全收拢；设备归还复写后照此重建）。
- [x] **温湿度模块型号**：已定 **DHT11**（单总线数字口，采样间隔 ≥2s，库用 Adafruit DHT sensor library + Unified Sensor，版本在建工程时用 library-selection 锁定进 `lib_deps`）。
- [x] **引脚分配**：已定——按钮 A=D2、按钮 B=D3（INPUT_PULLUP，按下接 GND，轮询+去抖）、LED1=D8、LED2=D9、DHT11 DATA=D4、KY-018 AO→A0、SG90→D10（PWM，期中后用）。见 `PINMAP.md`。
- [x] **光敏模块 KY-018（含 AO→A0）**：阈值实测 790（亮~746/暗~833，暗→值大→LED2 亮），记入 `PINMAP.md`。
- [ ] **AI 人脸检测跑在哪**（期中后再议）。**当前范围只做期中前 H1–H5**。
- [ ] 9.29 验收的**演示脚本与分工**：谁负责 H1–H5、谁负责 AI，提前在树莓派上演练一遍。

---

*索引整理日期：2026-09-13。文本提取缓存位于 `C:\Users\Chuwu\AppData\Local\Temp\opencode\pdf_txt\`（如需要再次检索原文可直接引用）。*