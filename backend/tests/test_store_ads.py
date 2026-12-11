# Store (in-app purchases) and rewarded-ad regression tests. The test server runs with
# IAP_TEST_MODE=1 (tokens "test-…" skip Google Play) and ADS_TRUST_CLIENT=1 (no SSV callback).
import base64
import uuid

import pytest
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.asymmetric import ec

import monetization as M
from test_doomsday_api import S1, S1C, Client, wait


@pytest.fixture
def c(base_url):
    return Client(base_url)


def tok():
    return "test-" + uuid.uuid4().hex


class TestStore:
    def test_catalog_and_coin_pack(self, c):
        st = c.get("/store").json()
        ids = {p["id"] for p in st["products"]}
        assert {"coins_small", "starter_pack", "remove_ads", "suit_nebula"} <= ids
        assert st["no_ads"] is False and st["ads"]["daily_cap"] > 0
        t = tok()
        r = c.post("/iap/verify", {"product_id": "coins_small", "purchase_token": t})
        assert r.status_code == 200, r.text
        assert r.json()["consumable"] is True and r.json()["profile"]["coins"] == 1200
        # same token again: idempotent, no second grant
        r2 = c.post("/iap/verify", {"product_id": "coins_small", "purchase_token": t})
        assert r2.status_code == 200 and r2.json()["replayed"] is True and r2.json()["profile"]["coins"] == 1200

    def test_token_bound_to_account(self, c, base_url):
        t = tok()
        assert c.post("/iap/verify", {"product_id": "coins_small", "purchase_token": t}).status_code == 200
        other = Client(base_url)
        assert other.post("/iap/verify", {"product_id": "coins_small", "purchase_token": t}).status_code == 409

    def test_entitlements(self, c):
        r = c.post("/iap/verify", {"product_id": "starter_pack", "purchase_token": tok()}).json()
        assert "solar" in r["profile"]["suits_owned"] and r["profile"]["coins"] >= 2500
        r = c.post("/iap/verify", {"product_id": "remove_ads", "purchase_token": tok()}).json()
        assert r["profile"]["no_ads"] is True
        assert c.post("/suits/nebula/buy").status_code == 403  # store exclusive
        r = c.post("/iap/verify", {"product_id": "suit_nebula", "purchase_token": tok()}).json()
        assert "nebula" in r["profile"]["suits_owned"]
        assert c.post("/suits/nebula/equip").status_code == 200
        owned = {p["id"]: p["owned"] for p in c.get("/store").json()["products"]}
        assert owned["starter_pack"] and owned["remove_ads"] and owned["suit_nebula"] and not owned["coins_small"]

    def test_unknown_and_bad_tokens(self, c):
        assert c.post("/iap/verify", {"product_id": "nope", "purchase_token": tok()}).status_code == 404
        # a non-test token goes to Google Play, which is not configured in tests
        assert c.post("/iap/verify", {"product_id": "coins_small", "purchase_token": "real-token-123"}).status_code == 503


class TestAds:
    def test_free_coins_and_daily_cap(self, c):
        for i in range(3):
            it = c.post("/ads/intent", {"placement": "coins"})
            assert it.status_code == 200, it.text
            cl = c.post("/ads/claim", {"token": it.json()["token"]})
            assert cl.status_code == 200 and cl.json()["coins_earned"] == 60
            assert c.post("/ads/claim", {"token": it.json()["token"]}).json()["coins_earned"] == 60
        assert c.post("/ads/intent", {"placement": "coins"}).status_code == 429
        assert c.get("/auth/me").json()["coins"] == 180

    def test_double_run_reward_once(self, c):
        rid = c.start()
        assert c.post("/ads/intent", {"placement": "double", "run_id": rid}).status_code == 409  # not finished
        wait()
        r = c.report(rid, 1, "defeat", S1[:2] + S1C[:3], time_s=20)
        assert r.status_code == 200, r.text
        earned = sum(1 for _ in range(1)) and r.json()["coins_earned"]
        it = c.post("/ads/intent", {"placement": "double", "run_id": rid})
        assert it.status_code == 200 and it.json()["coins"] == min(earned - r.json().get("completion_bonus", 0), 400)
        before = c.get("/auth/me").json()["coins"]
        cl = c.post("/ads/claim", {"token": it.json()["token"]}).json()
        assert cl["profile"]["coins"] == before + it.json()["coins"]
        assert c.post("/ads/intent", {"placement": "double", "run_id": rid}).status_code == 409

    def test_wallet_shows_kinds(self, c):
        it = c.post("/ads/intent", {"placement": "coins"}).json()
        c.post("/ads/claim", {"token": it["token"]})
        c.post("/iap/verify", {"product_id": "coins_small", "purchase_token": tok()})
        kinds = {t["kind"] for t in c.get("/wallet").json()["transactions"]}
        assert {"ad_bonus", "purchase"} <= kinds


class TestSsvSignature:
    def test_signature_roundtrip(self):
        key = ec.generate_private_key(ec.SECP256R1())
        msg = "ad_network=5450213213286189855&ad_unit=1234&custom_data=abc&reward_amount=1&reward_item=coins&timestamp=1&transaction_id=x&user_id=u"
        sig = base64.urlsafe_b64encode(key.sign(msg.encode(), ec.ECDSA(hashes.SHA256()))).decode().rstrip("=")
        q = f"{msg}&signature={sig}&key_id=3335741209"
        m, params, s, kid = M.split_ssv_query(q)
        assert m == msg.encode() and params["custom_data"] == "abc" and kid == "3335741209"
        assert M.verify_ssv_signature(m, s, key.public_key())
        assert not M.verify_ssv_signature(m.replace(b"abc", b"abd"), s, key.public_key())
