"""Store and ad verification helpers.

* Google Play purchases are verified with the Play Developer API (purchases.products.get) using a
  service-account key, so a client can never grant itself coins by claiming a purchase.
* Rewarded ads are verified with AdMob server-side verification (SSV): AdMob calls our callback
  with an ECDSA-signed query string; we verify it against Google's published keys.

Both have explicit, off-by-default test switches for local development:
  IAP_TEST_MODE=1     accept purchase tokens that start with "test-" without calling Google.
  ADS_TRUST_CLIENT=1  accept a rewarded-ad claim without an SSV callback (Google's test ad units
                      never send one). Never enable either in production.
"""
from __future__ import annotations

import base64
import json
import logging
import os
import time
from typing import Optional
from urllib.parse import parse_qsl

import httpx
import jwt
from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives import hashes, serialization
from cryptography.hazmat.primitives.asymmetric import ec

log = logging.getLogger("doomsday.store")

SSV_KEYS_URL = "https://www.gstatic.com/admob/reward/verifier-keys.json"
PLAY_SCOPE = "https://www.googleapis.com/auth/androidpublisher"


def flag(name: str) -> bool:
    return os.environ.get(name, "").strip().lower() in ("1", "true", "yes")


def iap_test_mode() -> bool:
    return flag("IAP_TEST_MODE")


def ads_trust_client() -> bool:
    return flag("ADS_TRUST_CLIENT")


# ----------------------------------------------------------------------------- AdMob SSV
_ssv_keys: dict[str, ec.EllipticCurvePublicKey] = {}
_ssv_keys_at = 0.0


async def _load_ssv_keys(force: bool = False) -> dict[str, ec.EllipticCurvePublicKey]:
    global _ssv_keys, _ssv_keys_at
    if _ssv_keys and not force and time.time() - _ssv_keys_at < 24 * 3600:
        return _ssv_keys
    async with httpx.AsyncClient(timeout=10) as client:
        r = await client.get(SSV_KEYS_URL)
        r.raise_for_status()
        data = r.json()
    keys = {}
    for k in data.get("keys", []):
        pem = k.get("pem")
        if pem:
            key = serialization.load_pem_public_key(pem.encode())
            if isinstance(key, ec.EllipticCurvePublicKey):
                keys[str(k["keyId"])] = key
    _ssv_keys, _ssv_keys_at = keys, time.time()
    return keys


def _b64url(s: str) -> bytes:
    return base64.urlsafe_b64decode(s + "=" * (-len(s) % 4))


def split_ssv_query(raw_query: str) -> tuple[bytes, dict[str, str], str, str]:
    """AdMob signs everything before '&signature='. Returns (message, params, signature, key_id)."""
    idx = raw_query.find("&signature=")
    if idx < 0:
        raise ValueError("missing signature")
    message = raw_query[:idx].encode()
    params = dict(parse_qsl(raw_query, keep_blank_values=True))
    sig, key_id = params.get("signature", ""), params.get("key_id", "")
    if not sig or not key_id:
        raise ValueError("missing signature or key_id")
    return message, params, sig, key_id


def verify_ssv_signature(message: bytes, signature: str, key: ec.EllipticCurvePublicKey) -> bool:
    try:
        key.verify(_b64url(signature), message, ec.ECDSA(hashes.SHA256()))
        return True
    except (InvalidSignature, ValueError):
        return False


async def verify_ssv(raw_query: str) -> Optional[dict[str, str]]:
    """Returns the callback params if the signature is valid, else None."""
    try:
        message, params, sig, key_id = split_ssv_query(raw_query)
    except ValueError:
        return None
    keys = await _load_ssv_keys()
    if key_id not in keys:
        keys = await _load_ssv_keys(force=True)
    key = keys.get(key_id)
    if not key or not verify_ssv_signature(message, sig, key):
        return None
    return params


# ----------------------------------------------------------------------------- Google Play
class PlayError(Exception):
    def __init__(self, status: int, detail: str):
        super().__init__(detail)
        self.status, self.detail = status, detail


_play_token: tuple[str, float] = ("", 0.0)


def _service_account() -> Optional[dict]:
    raw = os.environ.get("GOOGLE_PLAY_SERVICE_ACCOUNT_JSON", "").strip()
    path = os.environ.get("GOOGLE_PLAY_SERVICE_ACCOUNT_FILE", "").strip()
    if raw:
        return json.loads(raw)
    if path and os.path.exists(path):
        with open(path, encoding="utf-8") as fh:
            return json.load(fh)
    return None


def play_configured() -> bool:
    return bool(_service_account() and os.environ.get("ANDROID_PACKAGE_NAME"))


async def _access_token(client: httpx.AsyncClient) -> str:
    global _play_token
    tok, exp = _play_token
    if tok and time.time() < exp - 60:
        return tok
    sa = _service_account()
    if not sa:
        raise PlayError(503, "Store verification is not configured on the server")
    now = int(time.time())
    assertion = jwt.encode({"iss": sa["client_email"], "scope": PLAY_SCOPE, "aud": sa.get("token_uri", "https://oauth2.googleapis.com/token"),
                            "iat": now, "exp": now + 3600}, sa["private_key"], algorithm="RS256")
    r = await client.post(sa.get("token_uri", "https://oauth2.googleapis.com/token"),
                          data={"grant_type": "urn:ietf:params:oauth:grant-type:jwt-bearer", "assertion": assertion})
    if r.status_code != 200:
        log.error("Play OAuth failed: %s %s", r.status_code, r.text[:200])
        raise PlayError(503, "Store verification is temporarily unavailable")
    data = r.json()
    _play_token = (data["access_token"], time.time() + int(data.get("expires_in", 3600)))
    return _play_token[0]


async def fetch_play_purchase(product_id: str, token: str) -> dict:
    """purchases.products.get – raises PlayError for invalid tokens or server problems."""
    pkg = os.environ.get("ANDROID_PACKAGE_NAME", "")
    if not pkg:
        raise PlayError(503, "Store verification is not configured on the server")
    url = f"https://androidpublisher.googleapis.com/androidpublisher/v3/applications/{pkg}/purchases/products/{product_id}/tokens/{token}"
    async with httpx.AsyncClient(timeout=15) as client:
        r = await client.get(url, headers={"Authorization": f"Bearer {await _access_token(client)}"})
    if r.status_code in (400, 404, 410):
        raise PlayError(422, "Google Play did not recognise this purchase")
    if r.status_code != 200:
        log.error("Play verify failed: %s %s", r.status_code, r.text[:200])
        raise PlayError(503, "Store verification is temporarily unavailable")
    return r.json()
