"""Run the React Native (Expo) app in a standalone portrait PC window.

Starts the Expo web server and renders the live React app inside a native
PyQt6 WebEngine desktop window (412x880, portrait-locked)—without opening your
web browser. Pass `--mode android` to launch on a connected Android device or
emulator instead.
"""

from __future__ import annotations

import argparse
import os
import socket
import subprocess
import sys
import time
import urllib.request
from pathlib import Path

ROOT_DIR = Path(__file__).resolve().parent
SRC_DIR = ROOT_DIR / "src"

WINDOW_WIDTH = 412
WINDOW_HEIGHT = 880


def _resolve_android_home() -> str | None:
    android_home = os.environ.get("ANDROID_HOME") or os.environ.get("ANDROID_SDK_ROOT")
    if android_home and Path(android_home).is_dir():
        return android_home
    if os.name == "nt":
        local_app_data = os.environ.get("LOCALAPPDATA", "")
        candidate = Path(local_app_data) / "Android" / "Sdk"
        if candidate.is_dir():
            return str(candidate)
    return None


def _find_free_port(preferred: int = 8081) -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        if s.connect_ex(("127.0.0.1", preferred)) != 0:
            return preferred
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return int(s.getsockname()[1])


def _wait_for_server(url: str, proc: subprocess.Popen[str], timeout: float = 45.0) -> bool:
    deadline = time.monotonic() + timeout
    while time.monotonic() < deadline:
        if proc.poll() is not None:
            return False
        try:
            with urllib.request.urlopen(url, timeout=1.0) as resp:
                if resp.status < 500:
                    return True
        except Exception:
            time.sleep(0.5)
    return False


def _open_standalone_window(url: str) -> int:
    from PyQt6.QtCore import QUrl
    from PyQt6.QtGui import QColor
    from PyQt6.QtWebEngineWidgets import QWebEngineView
    from PyQt6.QtWidgets import QApplication, QMainWindow

    app = QApplication([sys.argv[0]])
    window = QMainWindow()
    window.setWindowTitle("Revel Screen Recorder")
    window.setFixedSize(WINDOW_WIDTH, WINDOW_HEIGHT)
    window.setStyleSheet("background-color: #1E1E1E;")

    view = QWebEngineView(window)
    view.page().setBackgroundColor(QColor("#1E1E1E"))
    view.load(QUrl(url))
    window.setCentralWidget(view)
    window.show()

    return app.exec()


def _run_pc_window(env: dict[str, str]) -> int:
    npx = "npx.cmd" if os.name == "nt" else "npx"
    port = _find_free_port(8081)
    url = f"http://localhost:{port}"

    print(f"Starting app server on {url}...")
    server_proc = subprocess.Popen(
        [npx, "expo", "start", "--web", "--port", str(port)],
        cwd=SRC_DIR,
        env=env,
        text=True,
    )

    try:
        if not _wait_for_server(url, server_proc):
            print("Failed to start Expo web server.", file=sys.stderr)
            return server_proc.returncode or 1

        print(f"Opening standalone portrait window ({WINDOW_WIDTH}x{WINDOW_HEIGHT})...")
        return _open_standalone_window(url)
    except KeyboardInterrupt:
        return 0
    finally:
        if server_proc.poll() is None:
            server_proc.terminate()
            try:
                server_proc.wait(timeout=5)
            except subprocess.TimeoutExpired:
                server_proc.kill()


def main() -> int:
    parser = argparse.ArgumentParser(description="Run Revel Screen Recorder in a standalone PC window.")
    parser.add_argument(
        "--mode",
        choices=("window", "android", "dev"),
        default="window",
        help="window (default, standalone PyQt6 window), android (ADB/emulator), or dev (Expo CLI).",
    )
    args = parser.parse_args()

    env = os.environ.copy()
    android_home = _resolve_android_home()
    if android_home:
        env["ANDROID_HOME"] = android_home

    if args.mode == "window":
        return _run_pc_window(env)

    npx = "npx.cmd" if os.name == "nt" else "npx"
    cmd = [npx, "expo", "run:android"] if args.mode == "android" else [npx, "expo", "start"]
    return subprocess.run(cmd, cwd=SRC_DIR, env=env, check=False).returncode


if __name__ == "__main__":
    raise SystemExit(main())
