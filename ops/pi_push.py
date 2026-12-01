#!/usr/bin/env python3
"""把本机改动经 SFTP(scp) 推到树莓派 ~/UnoPI-HomeAIOT-Ajou.Quan/（Docs/PI_SETUP.md 第 5 节）。

三条线：
  backend/main.py          -> backend/main.py
  frontend/dist/           -> backend/static/    （默认先跑 `pnpm build`；--no-build 跳过）
  firmware/platformio.ini  -> firmware/platformio.ini
  firmware/src/            -> firmware/src/

用 `scp -i ~/.ssh/aiot_pi -o BatchMode=yes`，密码从不入库。
环境变量覆盖：PI_HOST（默认 pi@16.local）/ PI_DIR / PI_KEY。
--dry-run 只打印命令不执行。
"""

from __future__ import annotations

import argparse
import os
import shutil
import subprocess
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
PI_HOST = os.environ.get("PI_HOST", "pi@16.local")
PI_DIR = os.environ.get("PI_DIR", "UnoPI-HomeAIOT-Ajou.Quan")
PI_KEY = Path(os.environ.get("PI_KEY", "~/.ssh/aiot_pi")).expanduser()


def run(cmd: list[str], *, dry_run: bool, cwd: Path | None = None) -> None:
    print("+", " ".join(cmd))
    if not dry_run:
        subprocess.run(cmd, check=True, cwd=cwd)


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--dry-run", action="store_true", help="只打印要执行的命令，不真传")
    ap.add_argument("--no-build", action="store_true", help="跳过 frontend `pnpm build`（要求 dist/ 已构建）")
    args = ap.parse_args()

    scp = shutil.which("scp")
    ssh = shutil.which("ssh")
    if not scp or not ssh:
        sys.exit("需要系统自带 scp + ssh（Windows 装 OpenSSH 客户端 / Linux 默认有）")
    if not args.dry_run and not PI_KEY.is_file():
        sys.exit(f"找不到 SSH 密钥 {PI_KEY}（密码不入库，只走密钥）")

    ssh_opts = ["-i", str(PI_KEY), "-o", "BatchMode=yes"]
    remote_root = f"~/{PI_DIR}"
    dist = REPO / "frontend" / "dist"

    if not args.no_build:
        pnpm = shutil.which("pnpm")
        if not pnpm:
            sys.exit("找不到 pnpm；装好或用 --no-build")
        run([pnpm, "build"], dry_run=args.dry_run, cwd=REPO / "frontend")
    if not args.dry_run and not dist.is_dir():
        sys.exit(f"找不到 {dist}；先 `pnpm build` 或去掉 --no-build")

    run(
        [ssh, *ssh_opts, PI_HOST, f"mkdir -p {remote_root}/backend/static {remote_root}/firmware/src"],
        dry_run=args.dry_run,
    )
    run(
        [scp, *ssh_opts, str(REPO / "backend" / "main.py"), f"{PI_HOST}:{remote_root}/backend/main.py"],
        dry_run=args.dry_run,
    )
    run(
        [scp, *ssh_opts, "-r", str(dist) + "/.", f"{PI_HOST}:{remote_root}/backend/static/"],
        dry_run=args.dry_run,
    )
    run(
        [
            scp,
            *ssh_opts,
            str(REPO / "firmware" / "platformio.ini"),
            f"{PI_HOST}:{remote_root}/firmware/platformio.ini",
        ],
        dry_run=args.dry_run,
    )
    run(
        [scp, *ssh_opts, "-r", str(REPO / "firmware" / "src") + "/.", f"{PI_HOST}:{remote_root}/firmware/src/"],
        dry_run=args.dry_run,
    )
    print("done")
    print("后端改动: sudo systemctl restart pi-aiot")
    print("固件改动: 停服务 + `~/pio-venv/bin/pio run -t upload` 重烧（Docs/PI_SETUP.md 第 7 节）")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
