# Legends: Doomsday backend regression tests (auth, missions, runs/report validation, wallet)
import os
import time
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
S2 = [f"s2-n{i}" for i in range(1, 6)] + ["s2-e1", "s2-e2"]
S2C = [f"s2-c{i}" for i in range(1, 9)]
S3 = ["s3-mb"]
S3C = [f"s3-c{i}" for i in range(1, 5)]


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

    def test_validations(self):
        _, h, _ = register()
        rid = start(h, 1).json()["run_id"]
        # too fast
        r = report(h, rid, 1, "stage_clear", S1)
        assert r.status_code == 400 and "fast" in r.json()["detail"]
        time.sleep(8.5)
        # missing enemies
        r = report(h, rid, 1, "stage_clear", S1[:4])
        assert r.status_code == 400 and "enemies" in r.json()["detail"]
        # victory not at stage 4
        r = report(h, rid, 1, "victory", S1)
        assert r.status_code == 400
        # valid clear: 5*5 + 8*2 = 41, duplicates in payload counted once
        r = report(h, rid, 1, "stage_clear", S1 + S1 + S1C + ["bogus"])
        assert r.status_code == 200, r.text
        assert r.json()["coins_earned"] == 41 and r.json()["profile"]["unlocked_stage"] == 2
        # re-report same ids: no extra coins
        time.sleep(8.5)
        r = report(h, rid, 1, "stage_clear", S1 + S1C)
        assert r.status_code == 200 and r.json()["coins_earned"] == 0
        w = requests.get(f"{BASE}/api/wallet", headers=h).json()
        assert w["coins"] == 41 and len(w["transactions"]) == 1 and w["transactions"][0]["amount"] == 41
        # invalid run id
        assert report(h, "bad", 1, "defeat", []).status_code == 404

    def test_full_mission_and_bonus_once(self):
        _, h, _ = register()
        rid = start(h, 1).json()["run_id"]
        expected = 0
        for stage, ids, coins in [(1, S1 + S1C, 41), (2, S2 + S2C, 25 + 30 + 16), (3, S3 + S3C, 58)]:
            time.sleep(8.5)
            r = report(h, rid, stage, "stage_clear", ids)
            assert r.status_code == 200, r.text
            assert r.json()["coins_earned"] == coins
            expected += coins
        time.sleep(8.5)
        r = report(h, rid, 4, "victory", ["s4-boss"])
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["coins_earned"] == 150 and d["completion_bonus"] == 50 and d["first_clear"] is True
        expected += 150
        assert d["profile"]["mission_completed"] is True and d["profile"]["coins"] == expected
        # finished run
        assert report(h, rid, 4, "victory", ["s4-boss"]).status_code == 409
        # replay stage 4: boss pays, bonus doesn't
        rid2 = start(h, 4).json()["run_id"]
        time.sleep(8.5)
        d2 = report(h, rid2, 4, "victory", ["s4-boss"]).json()
        assert d2["coins_earned"] == 100 and d2["completion_bonus"] == 0 and d2["first_clear"] is False
        w = requests.get(f"{BASE}/api/wallet", headers=h).json()
        assert w["coins"] == expected + 100
        assert sum(t["amount"] for t in w["transactions"]) == w["coins"]

    def test_defeat_no_wait(self):
        _, h, _ = register()
        rid = start(h, 1).json()["run_id"]
        r = report(h, rid, 1, "defeat", ["s1-n1", "s1-c1"])
        assert r.status_code == 200 and r.json()["coins_earned"] == 7
        assert r.json()["profile"]["unlocked_stage"] == 1
