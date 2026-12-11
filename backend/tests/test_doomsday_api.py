# Legends: Doomsday API regression tests: auth, progression contract, arena, daily, armory, wallet.
import time
import uuid

import pytest
import requests

S1 = [f"s1-n{i}" for i in range(1, 6)]
S1C = [f"s1-c{i}" for i in range(1, 9)]
S2 = [f"s2-n{i}" for i in range(1, 6)] + ["s2-e1", "s2-e2"]


class Client:
    def __init__(self, base):
        self.base = base
        self.email = f"test_{uuid.uuid4().hex[:10]}@test.com"
        r = requests.post(f"{base}/api/auth/register", json={"name": "TEST_hero", "email": self.email, "password": "secret123"})
        assert r.status_code == 200, r.text
        self.h = {"Authorization": f"Bearer {r.json()['access_token']}"}
        self.user = r.json()["user"]

    def get(self, path):
        return requests.get(f"{self.base}/api{path}", headers=self.h)

    def post(self, path, body=None):
        return requests.post(f"{self.base}/api{path}", json=body or {}, headers=self.h)

    def start(self, stage=1):
        r = self.post("/runs/start", {"stage": stage})
        assert r.status_code == 200, r.text
        return r.json()["run_id"]

    def report(self, rid, stage, result, defeated, **stats):
        return self.post(f"/runs/{rid}/report", {"stage": stage, "result": result, "defeated": defeated, "stats": stats})


@pytest.fixture
def c(base_url):
    return Client(base_url)


def wait():
    time.sleep(1.3)  # pacing gates are scaled to 5% in the test server


class TestAuth:
    def test_register_login_me(self, c):
        assert c.user["coins"] == 0 and c.user["unlocked_stage"] == 1 and c.user["level"] == 1
        assert c.user["suit"] == "classic" and c.user["daily_available"] is True
        r = requests.post(f"{c.base}/api/auth/login", json={"email": c.email.upper(), "password": "secret123"})
        assert r.status_code == 200 and r.json()["user"]["email"] == c.email
        me = c.get("/auth/me").json()
        assert me["name"] == "TEST_hero" and "_id" not in me and "password_hash" not in me

    def test_duplicate_and_bad_auth(self, c):
        r = requests.post(f"{c.base}/api/auth/register", json={"name": "TEST_dup", "email": c.email, "password": "secret123"})
        assert r.status_code == 409
        assert requests.get(f"{c.base}/api/auth/me").status_code == 401
        assert requests.get(f"{c.base}/api/auth/me", headers={"Authorization": "Bearer junk"}).status_code == 401
        assert requests.post(f"{c.base}/api/auth/login", json={"email": c.email, "password": "wrong"}).status_code == 401

    def test_login_throttle(self, base_url):
        email = f"throttle_{uuid.uuid4().hex[:8]}@test.com"
        codes = [requests.post(f"{base_url}/api/auth/login", json={"email": email, "password": "x"}).status_code for _ in range(9)]
        assert codes[-1] == 429

    def test_delete_account(self, c):
        assert c.post("/auth/delete", {"password": "nope"}).status_code == 403
        assert c.post("/auth/delete", {"password": "secret123"}).status_code == 200
        assert c.get("/auth/me").status_code == 401


class TestProgression:
    def test_locked_stage(self, c):
        assert c.post("/runs/start", {"stage": 3}).status_code == 403

    def test_stage_clear_rewards_and_stars(self, c):
        rid = c.start(1)
        wait()
        r = c.report(rid, 1, "stage_clear", S1 + S1C, time_s=40, hits_taken=0)
        assert r.status_code == 200, r.text
        d = r.json()
        assert d["coins_earned"] == 5 * 5 + 8 * 2 and d["xp_earned"] == 50 and d["stars"] == 3
        assert d["profile"]["unlocked_stage"] == 2 and d["profile"]["stage_stars"]["1"] == 3
        assert {a["id"] for a in d["new_achievements"]} >= {"first_blood", "city_defender"}
        # idempotent retry returns the same result without paying again
        again = c.report(rid, 1, "stage_clear", S1 + S1C, time_s=40, hits_taken=0).json()
        assert again["replayed"] and again["profile"]["coins"] == d["profile"]["coins"]

    def test_fabricated_reports_rejected(self, c):
        rid = c.start(1)
        assert c.report(rid, 1, "stage_clear", S1 + S1C).status_code == 422  # too fast
        wait()
        assert c.report(rid, 1, "stage_clear", S1[:3]).status_code == 422  # missing required enemies
        assert c.report(rid, 1, "stage_clear", S1 + ["s4-boss"]).status_code == 422  # unknown target
        assert c.report(rid, 2, "stage_clear", S2).status_code == 409  # out of order
        assert c.report(rid, 1, "victory", S1).status_code == 422
        assert c.get("/auth/me").json()["coins"] == 0

    def test_defeat_ends_run_with_partial_rewards(self, c):
        rid = c.start(1)
        wait()
        d = c.report(rid, 1, "defeat", S1[:2] + S1C[:3]).json()
        assert d["coins_earned"] == 2 * 5 + 3 * 2 and d["stars"] == 0
        assert d["profile"]["unlocked_stage"] == 1
        assert c.report(rid, 1, "stage_clear", S1).status_code in (200, 409)  # replay of stage 1 returns stored defeat
        assert c.get("/auth/me").json()["coins"] == 16 + 25  # + First Strike achievement

    def test_full_mission_and_one_time_bonus(self, c):
        rid = c.start(1)
        for st, ids, res in [(1, S1, "stage_clear"), (2, S2, "stage_clear"), (3, ["s3-mb"], "stage_clear"), (4, ["s4-boss"], "victory")]:
            wait()
            r = c.report(rid, st, res, ids, time_s=60, hits_taken=10)
            assert r.status_code == 200, r.text
        assert r.json()["first_clear"] and r.json()["completion_bonus"] == 50
        assert r.json()["profile"]["mission_completed"]
        rid2 = c.start(4)
        wait()
        assert c.report(rid2, 4, "victory", ["s4-boss"]).json()["first_clear"] is False


class TestArena:
    def test_arena_locked_then_playable(self, c):
        assert c.post("/arena/start").status_code == 403
        rid = c.start(1)
        wait()
        c.report(rid, 1, "stage_clear", S1)
        a = c.post("/arena/start").json()["run_id"]
        assert c.post(f"/arena/{a}/finish", {"waves": 200, "kills": 10}).status_code == 422
        time.sleep(1.9)
        d = c.post(f"/arena/{a}/finish", {"waves": 5, "kills": 30}).json()
        assert d["coins_earned"] == 60 and d["new_best"] and d["profile"]["best_wave"] == 5
        assert "arena_rookie" in {x["id"] for x in d["new_achievements"]}
        assert c.post(f"/arena/{a}/finish", {"waves": 9, "kills": 30}).json()["replayed"]


class TestDailyAndArmory:
    def test_daily_once_per_day(self, c):
        r = c.post("/daily/claim")
        assert r.status_code == 200 and r.json()["coins_earned"] == 50
        assert c.post("/daily/claim").status_code == 409
        assert c.get("/daily").json()["available"] is False

    def test_buy_and_equip_suit(self, c):
        assert c.post("/suits/crimson/buy").status_code == 402
        assert c.post("/suits/aurora/buy").status_code == 403
        assert c.post("/suits/crimson/equip").status_code == 403
        assert c.post("/suits/classic/equip").status_code == 200
        suits = c.get("/suits").json()
        assert suits["equipped"] == "classic" and len(suits["suits"]) == 8

    def test_wallet_and_achievements_shape(self, c):
        c.post("/daily/claim")
        w = c.get("/wallet").json()
        assert w["coins"] == 50 and w["transactions"][0]["kind"] == "daily" and w["gameplay_cap"] > 0
        ach = c.get("/achievements").json()["achievements"]
        assert len(ach) == 12 and not any(a["earned"] for a in ach)
