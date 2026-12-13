# Daily/weekly challenges and the Lucky Spin wheel.
import game_rules as R
import pytest
from test_doomsday_api import S1, S1C, Client, wait


@pytest.fixture
def c(base_url):
    return Client(base_url)


def board(c):
    r = c.get("/challenges")
    assert r.status_code == 200, r.text
    return r.json()


class TestChallenges:
    def test_board_shape(self, c):
        b = board(c)
        assert len(b["daily"]["items"]) == R.DAILY_PICK
        assert b["daily"]["resets_in"] > 0 and b["weekly"]["resets_in"] > 0
        assert not any(R.CHALLENGE_BY_ID[i["id"]].needs_arena for i in b["daily"]["items"] + b["weekly"]["items"])
        assert b["claimable"] == 0
        assert all(i["progress"] == 0 and not i["claimed"] for i in b["daily"]["items"])

    def test_progress_from_play_and_claim_once(self, c):
        assert c.post("/daily/claim").status_code == 200
        rid = c.start()
        wait()
        assert c.report(rid, 1, "stage_clear", S1 + S1C, time_s=30, hits_taken=0).status_code == 200
        week = {i["id"]: i for i in board(c)["weekly"]["items"]}
        assert week["w_kills"]["progress"] == 5 and week["w_clears"]["progress"] == 1
        assert week["w_stars"]["progress"] == 1 and week["w_login"]["progress"] == 1
        assert c.post("/challenges/w_kills/claim").status_code == 409  # not complete
        assert c.post("/challenges/nope/claim").status_code == 404

    def test_spin_counts_and_claim_pays(self, base_url):
        for _ in range(40):  # find a player whose rotation today includes the spin challenge
            c = Client(base_url)
            spin = next((i for i in board(c)["daily"]["items"] if i["id"] == "d_spin"), None)
            if spin:
                break
        assert spin, "d_spin never appeared in 40 daily rotations"
        assert c.post("/spin").status_code == 200
        before = c.get("/auth/me").json()["coins"]
        r = c.post("/challenges/d_spin/claim")
        assert r.status_code == 200, r.text
        assert r.json()["profile"]["coins"] >= before + spin["coins"]
        assert c.post("/challenges/d_spin/claim").status_code == 409
        assert c.post("/challenges/sweep/claim").status_code == 409  # other dailies still open


class TestSpin:
    def test_free_spin_once_per_day(self, c):
        st = c.get("/spin").json()
        assert st["free_available"] and len(st["wheel"]) == len(R.SPIN_WHEEL) and st["ad_spins_left"] == R.AD_SPIN_DAILY
        assert c.user["spin_available"] is True
        r = c.post("/spin")
        assert r.status_code == 200, r.text
        body = r.json()
        assert R.SPIN_WHEEL[body["index"]].coins == body["coins_earned"] == body["profile"]["coins"]
        assert body["profile"]["spin_available"] is False
        assert c.post("/spin").status_code == 409
        assert c.get("/spin").json()["free_available"] is False
        assert any(t["kind"] == "spin" for t in c.get("/wallet").json()["transactions"])

    def test_bonus_spins_via_video(self, c):
        for _ in range(R.AD_SPIN_DAILY):
            it = c.post("/ads/intent", {"placement": "spin"})
            assert it.status_code == 200 and it.json()["coins"] == 0  # prize hidden until watched
            cl = c.post("/ads/claim", {"token": it.json()["token"]}).json()
            assert R.SPIN_WHEEL[cl["segment"]].coins == cl["coins_earned"]
        assert c.post("/ads/intent", {"placement": "spin"}).status_code == 429
        assert c.get("/spin").json()["ad_spins_left"] == 0
        # spin videos share the overall daily video cap but not the free-coin allowance
        assert c.get("/store").json()["ads"]["free_left"] == R.AD_FREE_DAILY
