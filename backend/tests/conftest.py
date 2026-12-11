"""Starts an isolated API server (own test database, pacing gates scaled down) unless
EXPO_BACKEND_URL / EXPO_PUBLIC_BACKEND_URL points at an already-running one."""
import os
import socket
import subprocess
import sys
import time
import uuid
from pathlib import Path

import pytest
import requests

BACKEND = Path(__file__).resolve().parents[1]


def _free_port() -> int:
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


@pytest.fixture(scope="session")
def base_url():
    external = os.environ.get("EXPO_BACKEND_URL") or os.environ.get("EXPO_PUBLIC_BACKEND_URL")
    if external:
        yield external.rstrip("/")
        return
    port = _free_port()
    db_name = f"doomsday_test_{uuid.uuid4().hex[:8]}"
    env = {**os.environ, "MONGO_URL": os.environ.get("MONGO_URL", "mongodb://localhost:27017"), "DB_NAME": db_name,
           "JWT_SECRET": "test-secret-" + "x" * 40, "LD_PACE_SCALE": "0.05", "IAP_TEST_MODE": "1", "ADS_TRUST_CLIENT": "1"}
    proc = subprocess.Popen([sys.executable, "-m", "uvicorn", "server:app", "--port", str(port), "--log-level", "warning"],
                            cwd=BACKEND, env=env)
    url = f"http://127.0.0.1:{port}"
    for _ in range(100):
        try:
            if requests.get(f"{url}/api/", timeout=1).ok:
                break
        except requests.RequestException:
            time.sleep(0.2)
    else:
        proc.kill()
        raise RuntimeError("API server did not start")
    yield url
    proc.terminate()
    try:
        from pymongo import MongoClient
        MongoClient(env["MONGO_URL"]).drop_database(db_name)
    except Exception:
        pass
