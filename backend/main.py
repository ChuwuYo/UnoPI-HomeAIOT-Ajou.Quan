"""H4+H5+加分项 backend：Uno 串口 ↔ /api/*（FastAPI 单文件，stdlib sqlite 持久化）.

上行（Uno→Pi）：1s 心跳 + 按钮/LED 边沿即推，行 JSON（见 Docs/API.md）。
下行（Pi→Uno）：{"mode":"auto|manual","led2":0|1} + "\\n"，串口打开（Uno 复位后）与每次改配置时推。
"""

import asyncio
import contextlib
import json
import os
import queue
import re
import sqlite3
import subprocess
import threading
import time
from contextlib import asynccontextmanager
from datetime import datetime, timezone

import serial
from fastapi import FastAPI
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

SERIAL_PORT = os.environ.get("SERIAL_PORT", "/dev/ttyUSB0")
BAUD = 9600
STALE_S = 3.0  # 超过这么久无合法行即判链路失败
SAMPLE_S = 10.0  # 历史采样间隔
RETENTION_S = 30 * 24 * 3600  # 历史保留 30 天（10s 采样约 8640 行/天，SD 卡无压力）
HISTORY_MAX_POINTS = 1500
DB_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "aiot.db")

latest: dict = {}
last_ok = 0.0
last_sample = 0.0
stop_flag = threading.Event()
tx: queue.Queue = queue.Queue()  # 下行队列：主线程入队，串口线程出队写


def db_init() -> None:
    with contextlib.closing(sqlite3.connect(DB_PATH)) as con:
        con.execute(
            "CREATE TABLE IF NOT EXISTS extremes (id INTEGER PRIMARY KEY CHECK (id=1), tmax REAL, tmin REAL)"
        )
        con.execute(
            "INSERT OR IGNORE INTO extremes (id, tmax, tmin) VALUES (1, NULL, NULL)"
        )
        con.execute(
            "CREATE TABLE IF NOT EXISTS readings (ts REAL PRIMARY KEY, temp REAL, hum REAL, light REAL)"
        )
        con.execute(
            "CREATE TABLE IF NOT EXISTS config (id INTEGER PRIMARY KEY CHECK (id=1),"
            " mode TEXT, led1 INTEGER, led2 INTEGER, tempHi REAL, humHi REAL,"
            " lightThr INTEGER)"
        )
        with contextlib.suppress(sqlite3.OperationalError):
            con.execute("ALTER TABLE config ADD COLUMN led1 INTEGER DEFAULT 0")
        with contextlib.suppress(sqlite3.OperationalError):
            con.execute("ALTER TABLE config ADD COLUMN lightThr INTEGER DEFAULT 790")
        with contextlib.suppress(sqlite3.OperationalError):
            con.execute("ALTER TABLE config ADD COLUMN chase INTEGER DEFAULT 0")
        con.execute("UPDATE config SET chase=0 WHERE chase IS NULL")
        con.execute(
            "INSERT OR IGNORE INTO config (id, mode, led1, led2, tempHi, humHi, lightThr)"
            " VALUES (1, 'auto', 0, 0, 30.0, 80.0, 790)"
        )
        con.commit()


def db_get() -> tuple:
    with contextlib.closing(sqlite3.connect(DB_PATH)) as con:
        return con.execute("SELECT tmax, tmin FROM extremes WHERE id=1").fetchone()


def db_update(t: float) -> None:
    tmax, tmin = db_get()
    if tmax is None or t > tmax:
        tmax = t
    if tmin is None or t < tmin:
        tmin = t
    with contextlib.closing(sqlite3.connect(DB_PATH)) as con:
        con.execute("UPDATE extremes SET tmax=?, tmin=? WHERE id=1", (tmax, tmin))
        con.commit()


def db_sample(obj: dict) -> None:
    """10s 采样 + 3 天 prune（只跑在串口线程，无并发写）。"""
    global last_sample
    now = time.time()
    if now - last_sample < SAMPLE_S:
        return
    last_sample = now
    with contextlib.closing(sqlite3.connect(DB_PATH)) as con:
        con.execute(
            "INSERT OR REPLACE INTO readings (ts, temp, hum, light) VALUES (?,?,?,?)",
            (now, obj["t"], obj["h"], obj["light"]),
        )
        con.execute("DELETE FROM readings WHERE ts < ?", (now - RETENTION_S,))
        con.commit()


def db_config() -> dict:
    with contextlib.closing(sqlite3.connect(DB_PATH)) as con:
        mode, led1, led2, temp_hi, hum_hi, light_thr, chase = con.execute(
            "SELECT mode, led1, led2, tempHi, humHi, lightThr, chase FROM config WHERE id=1"
        ).fetchone()
    return {
        "mode": mode,
        "led1": led1,
        "led2": led2,
        "tempHi": temp_hi,
        "humHi": hum_hi,
        "lightThr": light_thr,
        "chase": chase,
    }


def push_downlink() -> None:
    """把当前配置压成下行行（串口线程里实际写出；紧凑 JSON，省带宽也避空格坑）。"""
    cfg = db_config()
    tx.put(
        json.dumps(
            {
                "mode": cfg["mode"],
                "led1": cfg["led1"],
                "led2": cfg["led2"],
                "lightThr": cfg["lightThr"],
                "tempHi": cfg["tempHi"],
                "humHi": cfg["humHi"],
                "chase": cfg["chase"],
            },
            separators=(",", ":"),
        )
    )


def is_num(v) -> bool:
    """数值且非 bool（JSON true 会被 isinstance(int) 误收，边界校验必须剔除）。"""
    return isinstance(v, (int, float)) and not isinstance(v, bool)


def valid_row(obj: dict) -> bool:
    """行协议校验：API.md 7 必字段 + 可选 mode 回显（auto/manual）。"""
    try:
        if not all(
            k in obj for k in ("t", "h", "light", "btnA", "btnB", "led1", "led2")
        ):
            return False
        for k in ("light", "btnA", "btnB", "led1", "led2"):
            if not is_num(obj[k]):
                return False
        for k in ("btnA", "btnB", "led1", "led2"):
            if obj[k] not in (0, 1):
                return False
        for k in ("t", "h"):
            if obj[k] is not None and not is_num(obj[k]):
                return False
        if "mode" in obj:
            return obj["mode"] in ("auto", "manual")
        return True
    except (TypeError, AttributeError):
        return False


def serial_loop() -> None:
    """常驻串口线程：打开等 2s（Uno 自动复位）→ 清缓冲 → 推配置 → 读写循环。异常即退，lifespan 会重建。"""
    global latest, last_ok
    try:
        ser = serial.Serial(SERIAL_PORT, BAUD, timeout=2)
    except serial.SerialException:
        return
    time.sleep(2)
    try:
        ser.reset_input_buffer()
        push_downlink()  # Uno 刚复位是出厂态，同步当前配置
        while not stop_flag.is_set():
            while True:  # 下行优先排空（非阻塞）
                try:
                    cmd = tx.get_nowait()
                except queue.Empty:
                    break
                try:
                    ser.write((cmd + "\n").encode("utf-8"))
                except serial.SerialException:
                    return
            try:
                line = ser.readline().decode("utf-8", errors="replace").strip()
            except serial.SerialException:
                break
            if not line:
                continue
            try:
                obj = json.loads(line)
            except json.JSONDecodeError:
                continue
            if not valid_row(obj):
                continue
            latest = obj
            last_ok = time.monotonic()
            if obj["t"] is not None:
                db_update(float(obj["t"]))
            db_sample(obj)
    finally:
        with contextlib.suppress(serial.SerialException):
            ser.close()


async def serial_supervisor() -> None:
    """lifespan 常驻：线程退出（掉线/拔线）则每 3s 重连。"""
    while not stop_flag.is_set():
        await asyncio.to_thread(serial_loop)
        if not stop_flag.is_set():
            await asyncio.sleep(3)


def now_iso() -> str:
    return datetime.now(timezone.utc).astimezone().isoformat()


def check_alarms(obj: dict, cfg: dict) -> list:
    alarms = []
    if obj.get("t") is not None and obj["t"] > cfg["tempHi"]:
        alarms.append({"type": "tempHi", "value": obj["t"], "limit": cfg["tempHi"]})
    if obj.get("h") is not None and obj["h"] > cfg["humHi"]:
        alarms.append({"type": "humHi", "value": obj["h"], "limit": cfg["humHi"]})
    return alarms


@asynccontextmanager
async def lifespan(app: FastAPI):
    db_init()
    task = asyncio.create_task(serial_supervisor())
    yield
    stop_flag.set()
    await task


app = FastAPI(lifespan=lifespan)


@app.get("/api/state")
def state() -> dict:
    with contextlib.closing(sqlite3.connect(DB_PATH)) as con:
        tmax, tmin = con.execute(
            "SELECT MAX(temp), MIN(temp) FROM readings"
            " WHERE date(ts,'unixepoch','localtime')=date('now','localtime')"
        ).fetchone()
    cfg = db_config()
    base = {
        "time": now_iso(),
        "tempMax": tmax,
        "tempMin": tmin,
        "mode": cfg["mode"],
        "alarms": [],
    }
    if time.monotonic() - last_ok > STALE_S or not latest:
        return {
            "ok": False,
            **base,
            "temp": None,
            "humidity": None,
            "light": None,
            "btnA": None,
            "btnB": None,
            "led1": None,
            "led2": None,
        }
    return {
        "ok": True,
        **base,
        "temp": latest["t"],
        "humidity": latest["h"],
        "light": latest["light"],
        "btnA": latest["btnA"],
        "btnB": latest["btnB"],
        "led1": latest["led1"],
        "led2": latest["led2"],
        "alarms": check_alarms(latest, cfg),
    }


@app.get("/api/history")
def history(hours: float = 6, day: str | None = None) -> dict:
    if day is not None:
        if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", day):
            return {"ok": False, "error": "day must be YYYY-MM-DD", "points": []}
        y, m, d = (int(x) for x in day.split("-"))
        try:
            start = datetime(y, m, d).astimezone().timestamp()
        except ValueError:
            return {"ok": False, "error": "invalid day", "points": []}
        since, until = start, start + 86400
    else:
        hours = min(max(hours, 1 / 60), 24 * 30)
        until = time.time()
        since = until - hours * 3600
    with contextlib.closing(sqlite3.connect(DB_PATH)) as con:
        (count,) = con.execute(
            "SELECT COUNT(*) FROM readings WHERE ts >= ? AND ts < ?",
            (since, until),
        ).fetchone()
        stride = max(1, count // HISTORY_MAX_POINTS)
        rows = con.execute(
            "SELECT ts, temp, hum, light FROM readings"
            " WHERE ts >= ? AND ts < ? AND (CAST(ts * 10 AS INTEGER) % ? = 0) ORDER BY ts",
            (since, until, stride),
        ).fetchall()
    return {
        "points": [
            {"t": int(ts * 1000), "temp": t, "hum": h, "light": light}
            for ts, t, h, light in rows
        ]
    }


@app.get("/api/days")
def days() -> dict:
    """每日汇总（日期倒序）：采样数、最高/最低/均温、均湿。"""
    with contextlib.closing(sqlite3.connect(DB_PATH)) as con:
        rows = con.execute(
            "SELECT date(ts,'unixepoch','localtime'), COUNT(*),"
            " MAX(temp), MIN(temp), AVG(temp), AVG(hum)"
            " FROM readings GROUP BY 1 ORDER BY 1 DESC"
        ).fetchall()
    return {
        "days": [
            {"day": d, "n": n, "tMax": tmax, "tMin": tmin, "tAvg": tavg, "hAvg": havg}
            for d, n, tmax, tmin, tavg, havg in rows
        ]
    }


@app.get("/api/config")
def get_config() -> dict:
    return db_config()


@app.post("/api/config")
def set_config(patch: dict) -> dict:
    cfg = db_config()
    if "mode" in patch:
        if patch["mode"] not in ("auto", "manual"):
            return {"ok": False, "error": "mode must be auto|manual"}
        cfg["mode"] = patch["mode"]
    if "led1" in patch:
        if patch["led1"] not in (0, 1):
            return {"ok": False, "error": "led1 must be 0|1"}
        cfg["led1"] = patch["led1"]
    if "led2" in patch:
        if patch["led2"] not in (0, 1):
            return {"ok": False, "error": "led2 must be 0|1"}
        cfg["led2"] = patch["led2"]
    if "tempHi" in patch:
        if not is_num(patch["tempHi"]) or not -40 <= patch["tempHi"] <= 80:
            return {"ok": False, "error": "tempHi out of range"}
        cfg["tempHi"] = float(patch["tempHi"])
    if "humHi" in patch:
        if not is_num(patch["humHi"]) or not 0 <= patch["humHi"] <= 100:
            return {"ok": False, "error": "humHi out of range"}
        cfg["humHi"] = float(patch["humHi"])
    if "lightThr" in patch:
        if (
            not is_num(patch["lightThr"])
            or isinstance(patch["lightThr"], float)
            or not 0 <= patch["lightThr"] <= 1023
        ):
            return {"ok": False, "error": "lightThr must be int 0..1023"}
        cfg["lightThr"] = int(patch["lightThr"])
    if "chase" in patch:
        if patch["chase"] not in (0, 1):
            return {"ok": False, "error": "chase must be 0|1"}
        cfg["chase"] = patch["chase"]
    with contextlib.closing(sqlite3.connect(DB_PATH)) as con:
        con.execute(
            "UPDATE config SET mode=?, led1=?, led2=?, tempHi=?, humHi=?, lightThr=?, chase=? WHERE id=1",
            (
                cfg["mode"],
                cfg["led1"],
                cfg["led2"],
                cfg["tempHi"],
                cfg["humHi"],
                cfg["lightThr"],
                cfg["chase"],
            ),
        )
        con.commit()
    push_downlink()
    return {"ok": True, **cfg}


@app.post("/api/shutdown")
def shutdown() -> dict:
    """网页关机：无 shell 拼串，sudoers 只放行 /sbin/shutdown -h now。"""
    try:
        subprocess.run(
            ["sudo", "-n", "/sbin/shutdown", "-h", "now"],
            check=True,
            timeout=15,
        )
    except (subprocess.CalledProcessError, subprocess.TimeoutExpired):
        return {"ok": False, "error": "shutdown failed"}
    return {"ok": True}


STATIC_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "static")
if os.path.isdir(STATIC_DIR):

    @app.get("/", include_in_schema=False)
    def index() -> FileResponse:
        # 入口 HTML 永不缓存（哈希资源文件名已自带 cache-bust）
        return FileResponse(
            os.path.join(STATIC_DIR, "index.html"),
            headers={"Cache-Control": "no-store"},
        )

    # /api 优先（先注册），余下全部走前端生产包
    app.mount("/", StaticFiles(directory=STATIC_DIR, html=True), name="static")
