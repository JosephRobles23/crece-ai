"""Krece logger — direct file I/O, immune to logging framework issues.

Bypasses Python's logging module entirely because uvicorn --reload on Windows
does not reliably connect the worker subprocess's stderr/stdout to the terminal,
and the logging framework's handler propagation fails inside async generators.
"""

from datetime import datetime
from pathlib import Path

_LOG_PATH = Path(__file__).resolve().parent.parent.parent / "krece.log"


def tlog(tag: str, msg: str) -> None:
    ts = datetime.now().strftime("%H:%M:%S.%f")[:-3]
    line = f"{ts} [{tag}] {msg}\n"
    with open(_LOG_PATH, "a", encoding="utf-8") as f:
        f.write(line)
