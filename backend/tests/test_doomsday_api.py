# Legends: Doomsday backend regression tests (auth, missions, runs/report validation, wallet)
import os
import uuid

import pytest
import requests


def _base():
    url = os.environ.get("EXPO_BACKEND_URL") or os.environ.get("EXPO_PUBLIC_BACKEND_URL")
    if not url:
        with open("/app/frontend/.env") as f:
            for line in f:
                if line.startswith("EXPO_PUBLIC_BACKEND_URL=") or line.startswith("EXPO_BACKEND_URL="):
                    url = line.split("=", 1)[1].strip().strip('"')
    return url.rstrip("/")


BASE = _base()
S1 = [f"s1-n{i}" for i in range(1, 6)]
S1C = [f"s1-c{i}" for i in range(1, 9)]


def register():
    email = f"test_{uuid.uuid4().hex[:10]}@test.com"
    r = requests.post(f"{BASE}/api/auth/register", json={"name": "TEST_hero", "email": email, "password": "secret123"})
    assert r.status_code == 200, r.text
    d = r.json()
    return email, {"Authorization": f"Bearer {d['access_token']}"}, d


def start(h, stage=1):
    return requests.post(f"{BASE}/api/runs/start", json={"stage": stage}, headers=h)


def report(h, rid, stage, result, defeated):
    return requests.post(f"{BASE}/api/runs/{rid}/report", json={"stage": stage, "result": result, "defeated": defeated}, headers=h)


# --- auth
class TestAuth:
    def test_register_login_me(self):
        email, h, d = register()
        assert d["user"]["coins"] == 0 and d["user"]["unlocked_stage"] == 1 and d["user"]["level"] == 1
        r = requests.post(f"{BASE}/api/auth/login", json={"email": email.upper(), "password": "secret123"})
        assert r.status_code == 200 and r.json()["user"]["email"] == email
        me = requests.get(f"{BASE}/api/auth/me", headers=h)
        assert me.status_code == 200 and me.json()["name"] == "TEST_hero"
        assert "_id" not in me.json() and "password_hash" not in me.json()

    def test_duplicate_409(self):
        email, _, _ = register()
        r = requests.post(f"{BASE}/api/auth/register", json={"name": "TEST_dup", "email": email, "password": "secret123"})
        assert r.status_code == 409

    def test_me_401(self):
        assert requests.get(f"{BASE}/api/auth/me").status_code == 401
        assert requests.get(f"{BASE}/api/auth/me", headers={"Authorization": "Bearer junk"}).status_code == 401

    def test_bad_password_401(self):
        email, _, _ = register()
        assert requests.post(f"{BASE}/api/auth/login", json={"email": email, "password": "wrong!!"}).status_code == 401

    def test_seed_user_login(self):
        r = requests.post(f"{BASE}/api/auth/login", json={"email": "hero@test.com", "password": "hero123"})
        assert r.status_code == 200


# --- missions + runs
class TestRuns:
    def test_missions_and_locked(self):
        _, h, _ = register()
        m = requests.get(f"{BASE}/api/missions", headers=h).json()
        assert [s["unlocked"] for s in m["stages"]] == [True, False, False, False]
        assert start(h, 2).status_code == 403
        assert start(h, 1).status_code == 200

    def test_reports_do_not_grant_client_claims(self):
        _, h, _ = register()
        rid = start(h, 1).json()["run_id"]
        claims = [
            (1, "stage_clear", S1 + S1C),
            (4, "victory", ["s4-boss"]),
            (1, "defeat", ["s1-n1", "s1-c1"]),
        ]
        for stage, result, defeated in claims:
            response = report(h, rid, stage, result, defeated)
            assert response.status_code == 503
            assert "verified server-side" in response.json()["detail"]

        wallet = requests.get(f"{BASE}/api/wallet", headers=h).json()
        missions = requests.get(f"{BASE}/api/missions", headers=h).json()
        assert wallet["coins"] == 0 and wallet["transactions"] == []
        assert [s["unlocked"] for s in missions["stages"]] == [True, False, False, False]

        assert report(h, "bad", 1, "defeat", []).status_code == 404
