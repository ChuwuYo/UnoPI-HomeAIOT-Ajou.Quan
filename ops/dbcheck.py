"""aiot.db 体检（传 Pi /tmp 跑，跑完即删）。用法：python3 dbcheck.py [db路径]"""

import sqlite3
import sys

db = sys.argv[1] if len(sys.argv) > 1 else "/home/pi/UnoPI-HomeAIOT-Ajou.Quan/backend/aiot.db"
con = sqlite3.connect(db)
print("integrity:", con.execute("PRAGMA integrity_check").fetchone()[0])
print(
    "tables:",
    [r[0] for r in con.execute("SELECT name FROM sqlite_master WHERE type='table'")],
)
n, mn, mx = con.execute("SELECT COUNT(*), MIN(ts), MAX(ts) FROM readings").fetchone()
print("readings:", n, mn, mx)
print("config:", con.execute("SELECT * FROM config").fetchone())
print("extremes:", con.execute("SELECT * FROM extremes").fetchone())
