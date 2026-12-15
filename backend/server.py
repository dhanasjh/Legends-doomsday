"""LEGENDS: DOOMSDAY API (FastAPI + MongoDB).

Server-authoritative progression: the game reports what happened, `game_rules` decides what it is
worth. Every coin movement is a ledger row with a unique `ref`, so retries never pay twice.
"""
import asyncio
import hashlib
import logging
import os
import secrets
import time
from collections import defaultdict, deque
from contextlib import suppress
from datetime import date, datetime, timedelta, timezone
from pathlib import Path
from typing import Annotated, List, Literal, Optional

import bcrypt
import jwt
from bson import ObjectId
from dotenv import load_dotenv
from fastapi import APIRouter, Depends, FastAPI, HTTPException, Request
from fastapi.responses import JSONResponse
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from fastapi.staticfiles import StaticFiles
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, EmailStr, Field
from pymongo import ASCENDING, DESCENDING, IndexModel, ReturnDocument
from pymongo.errors import DuplicateKeyError
from starlette.middleware.cors import CORSMiddleware

import game_rules as R
import monetization as M

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

def _required_env(name: str) -> str:
    """Fail fast with a readable message (shown in Render's deploy log) when a setting is missing."""
    value = os.environ.get(name, "").strip()
    if not value:
        raise SystemExit(
            f"Missing environment variable {name}. Set it in Render -> legends-doomsday-api -> Environment "
            f"(or backend/.env locally), then redeploy. See docs/release/SETUP_STEP_BY_STEP.md."
        )
    return value


def _escape_mongo_userinfo(uri: str) -> str:
    """Percent-encode the user name and password in a MongoDB URI.

    Atlas passwords may contain characters such as @ : / ? # % that must be escaped
    (RFC 3986); pasting the raw password would otherwise crash startup with InvalidURI.
    Already-escaped values stay the same (decode first, then encode).
    """
    from urllib.parse import quote, unquote

    scheme, sep, rest = uri.partition("://")
    if not sep or "@" not in rest:
        return uri
    userinfo, _, hostpart = rest.rpartition("@")  # the host never contains "@"
    user, colon, password = userinfo.partition(":")
    enc = lambda v: quote(unquote(v), safe="")  # noqa: E731
    return f"{scheme}://{enc(user)}{colon}{enc(password) if colon else ''}@{hostpart}"


client = AsyncIOMotorClient(_escape_mongo_userinfo(_required_env("MONGO_URL")))
db = client[_required_env("DB_NAME")]
JWT_SECRET = _required_env("JWT_SECRET")
TOKEN_DAYS = 30
log = logging.getLogger("doomsday")
if len(JWT_SECRET) < 32:
    log.warning("JWT_SECRET is shorter than 32 characters; use a long random value in production.")

INDEXES: dict[str, list[IndexModel]] = {
    "users": [IndexModel([("email", ASCENDING)], name="email", unique=True)],
    "runs": [IndexModel([("user_id", ASCENDING), ("created_at", DESCENDING)], name="user_created")],
    "transactions": [
        IndexModel([("user_id", ASCENDING), ("created_at", DESCENDING)], name="user_created"),
        IndexModel([("user_id", ASCENDING), ("kind", ASCENDING), ("day", ASCENDING)], name="user_kind_day"),
        IndexModel([("ref", ASCENDING)], name="ref", unique=True),
    ],
    "purchases": [IndexModel([("token", ASCENDING)], name="token", unique=True),
                  IndexModel([("user_id", ASCENDING), ("product_id", ASCENDING)], name="user_product")],
    "ad_rewards": [IndexModel([("token", ASCENDING)], name="token", unique=True),
                   IndexModel([("user_id", ASCENDING), ("day", ASCENDING)], name="user_day")],
    "quest_progress": [IndexModel([("user_id", ASCENDING), ("period", ASCENDING)], name="user_period", unique=True)],
}
if M.iap_test_mode():
    log.warning("IAP_TEST_MODE is on: purchase tokens starting with 'test-' are accepted without Google Play.")
if M.ads_trust_client():
    log.warning("ADS_TRUST_CLIENT is on: rewarded ads are paid without AdMob server-side verification.")


async def ensure_indexes() -> None:
    for collection, models in INDEXES.items():
        for model in models:
            try:
                await db[collection].create_indexes([model])
            except Exception as exc:  # pragma: no cover - logged, not fatal
                log.error("ensure_indexes(%s): %s", collection, exc)


# ----------------------------------------------------------------------------- helpers
def utcnow() -> datetime:
    return datetime.now(timezone.utc)


def now_iso() -> str:
    return utcnow().isoformat()


def today() -> date:
    return utcnow().date()


def parse_iso(s: str) -> datetime:
    d = datetime.fromisoformat(s)
    return d if d.tzinfo else d.replace(tzinfo=timezone.utc)


def oid(s: str) -> ObjectId:
    if not ObjectId.is_valid(s):
        raise HTTPException(status_code=404, detail="Not found")
    return ObjectId(s)


def owned_suits(u: dict) -> set[str]:
    return set(u.get("suits_owned") or []) | {"classic"}


def store_account(user_id: str) -> str:
    """Stable, non-reversible account id passed to Google Play (obfuscatedAccountId) to bind purchases."""
    return hashlib.sha256(f"ld:{user_id}".encode()).hexdigest()


def public_profile(u: dict) -> dict:
    suit = R.SUIT_BY_ID.get(u.get("suit") or "classic", R.SUIT_BY_ID["classic"])
    xp = int(u.get("xp", 0))
    daily = R.daily_state(int(u.get("daily_claims", 0)), u.get("daily_last"), today())
    return {
        "id": str(u["_id"]), "email": u["email"], "name": u["name"],
        "coins": int(u.get("coins", 0)), "xp": xp, **R.level_for(xp),
        "unlocked_stage": int(u.get("unlocked_stage", 1)),
        "mission_completed": R.MISSION_ID in (u.get("missions_completed") or []),
        "runs_played": int(u.get("runs_played", 0)),
        "hero": {"id": "titan_prime", "name": "Titan Prime", "power": 100, "energy": 100},
        "suit": suit.id, "suit_name": suit.name, "suit_palette": suit.palette,
        "suits_owned": sorted(owned_suits(u)),
        "stage_stars": {str(k): int(v) for k, v in (u.get("stage_stars") or {}).items()},
        "best_wave": int(u.get("best_wave", 0)),
        "kills_total": int(u.get("kills_total", 0)),
        "achievements": sorted(u.get("achievements") or []),
        "daily_available": daily["available"],
        "spin_available": u.get("spin_last") != today().isoformat(),
        "settings": u.get("settings") or {},
        "no_ads": bool(u.get("no_ads")),
        "store_account": store_account(str(u["_id"])),
    }


async def load_user(user_id: str) -> dict:
    doc = await db.users.find_one({"_id": ObjectId(user_id)})
    if not doc:
        raise HTTPException(status_code=401, detail="Invalid or expired session")
    return doc


async def grant(user_id: str, coins: int, xp: int, reason: str, ref: str, kind: str) -> bool:
    """Ledger row first (unique ref) so a retried request can never pay twice."""
    if coins == 0 and xp == 0:
        return True
    try:
        await db.transactions.insert_one({
            "user_id": user_id, "amount": coins, "xp": xp, "reason": reason, "ref": ref, "kind": kind,
            "day": today().isoformat(), "created_at": now_iso(),
        })
    except DuplicateKeyError:
        return False
    await db.users.update_one({"_id": ObjectId(user_id)}, {"$inc": {"coins": coins, "xp": xp}})
    return True


async def gameplay_coins_today(user_id: str) -> int:
    rows = await db.transactions.aggregate([
        {"$match": {"user_id": user_id, "kind": "gameplay", "day": today().isoformat()}},
        {"$group": {"_id": None, "sum": {"$sum": "$amount"}}},
    ]).to_list(1)
    return int(rows[0]["sum"]) if rows else 0


async def cap_coins(user_id: str, coins: int) -> tuple[int, bool]:
    room = max(0, R.DAILY_GAMEPLAY_COIN_CAP - await gameplay_coins_today(user_id))
    return min(coins, room), coins > room


async def settle(user_id: str, xp_before: int) -> dict:
    """Level-up bonuses and newly earned achievements. Returns what changed (for celebration UI)."""
    level_ups: list[int] = []
    new_ach: list[dict] = []
    for _ in range(4):  # achievements can unlock suits, which can unlock achievements
        u = await load_user(user_id)
        before = R.level_for(xp_before)["level"]
        after = R.level_for(int(u.get("xp", 0)))["level"]
        for lvl in range(before + 1, after + 1):
            if await grant(user_id, R.LEVEL_UP_COINS * lvl, 0, f"Level {lvl} reached", f"level:{user_id}:{lvl}", "level"):
                level_ups.append(lvl)
        xp_before = int(u.get("xp", 0))
        fresh = R.earned_achievements(u) - set(u.get("achievements") or [])
        if not fresh:
            break
        for aid in sorted(fresh):
            a = R.ACH_BY_ID[aid]
            upd: dict = {"$addToSet": {"achievements": aid}}
            suit = next((s for s in R.SUITS if s.unlock == aid), None)
            if suit:
                upd["$addToSet"] = {"achievements": aid, "suits_owned": suit.id}
            await db.users.update_one({"_id": ObjectId(user_id)}, upd)
            if await grant(user_id, a.coins, 0, f"Achievement: {a.name}", f"ach:{user_id}:{aid}", "achievement"):
                new_ach.append({"id": aid, "name": a.name, "coins": a.coins, "unlocks_suit": suit.id if suit else None})
    return {"level_ups": level_ups, "new_achievements": new_ach}


# ----------------------------------------------------------------------------- challenge progress
def periods() -> tuple[str, str]:
    d = today()
    return f"d:{R.day_key(d)}", f"w:{R.week_key(d)}"


async def track(user_id: str, **metrics: int) -> None:
    """Add validated progress to today's and this week's challenge counters (never fails a request)."""
    inc = {f"counters.{k}": int(v) for k, v in metrics.items() if v and k not in R.MAX_METRICS}
    mx = {f"counters.{k}": int(v) for k, v in metrics.items() if v and k in R.MAX_METRICS}
    if not inc and not mx:
        return
    upd: dict = {"$setOnInsert": {"created_at": now_iso()}}
    if inc:
        upd["$inc"] = inc
    if mx:
        upd["$max"] = mx
    for period in periods():
        try:
            await db.quest_progress.update_one({"user_id": user_id, "period": period}, upd, upsert=True)
        except DuplicateKeyError:  # two first writes raced on the upsert; the retry finds the row
            await db.quest_progress.update_one({"user_id": user_id, "period": period}, upd)
        except Exception as exc:  # pragma: no cover - progress must never break gameplay
            log.error("track(%s): %s", period, exc)


# ----------------------------------------------------------------------------- auth
bearer = HTTPBearer(auto_error=False)


def make_token(user_id: str) -> str:
    now = utcnow()
    return jwt.encode({"sub": user_id, "iat": now, "exp": now + timedelta(days=TOKEN_DAYS)}, JWT_SECRET, algorithm="HS256")


async def current_user(creds: Annotated[Optional[HTTPAuthorizationCredentials], Depends(bearer)]) -> dict:
    err = HTTPException(status_code=401, detail="Invalid or expired session")
    if not creds:
        raise err
    try:
        sub = jwt.decode(creds.credentials, JWT_SECRET, algorithms=["HS256"]).get("sub")
    except jwt.InvalidTokenError:
        raise err
    if not sub or not ObjectId.is_valid(sub):
        raise err
    doc = await db.users.find_one({"_id": ObjectId(sub)})
    if not doc:
        raise err
    return doc


class RegisterIn(BaseModel):
    name: str = Field(min_length=2, max_length=24)
    email: EmailStr
    password: str = Field(min_length=6, max_length=128)


class LoginIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


class DeleteIn(BaseModel):
    password: str = Field(min_length=1, max_length=128)


# Simple in-process brute-force guard: N failed logins per (ip, email) per window.
_FAILS: dict[str, deque] = defaultdict(deque)
FAIL_LIMIT, FAIL_WINDOW = 8, 600


def _throttle_key(request: Request, email: str) -> str:
    ip = request.client.host if request.client else "?"
    return f"{ip}|{email.lower()}"


def _check_throttle(key: str) -> None:
    q, now = _FAILS[key], time.monotonic()
    while q and now - q[0] > FAIL_WINDOW:
        q.popleft()
    if len(q) >= FAIL_LIMIT:
        raise HTTPException(status_code=429, detail="Too many attempts. Please wait a few minutes and try again.")


app = FastAPI(title="Legends: Doomsday API")


@app.get("/health", include_in_schema=False)
@app.head("/health", include_in_schema=False)
async def health():
    return {"status": "ok"}


api = APIRouter(prefix="/api")


@api.get("/")
async def root():
    return {"message": "LEGENDS: DOOMSDAY API", "version": "1.3.1"}


@api.post("/auth/register")
async def register(data: RegisterIn):
    doc = {
        "email": data.email.lower(), "name": data.name.strip(), "created_at": now_iso(),
        "password_hash": bcrypt.hashpw(data.password.encode(), bcrypt.gensalt()).decode(),
        "coins": 0, "xp": 0, "unlocked_stage": 1, "missions_completed": [], "runs_played": 0,
        "suit": "classic", "suits_owned": ["classic"], "stage_stars": {}, "best_wave": 0, "kills_total": 0,
        "achievements": [], "daily_claims": 0, "daily_last": None,
    }
    try:
        res = await db.users.insert_one(doc)
    except DuplicateKeyError:
        raise HTTPException(status_code=409, detail="Email already registered")
    doc["_id"] = res.inserted_id
    return {"access_token": make_token(str(res.inserted_id)), "user": public_profile(doc)}


@api.post("/auth/login")
async def login(data: LoginIn, request: Request):
    key = _throttle_key(request, data.email)
    _check_throttle(key)
    doc = await db.users.find_one({"email": data.email.lower()})
    if not doc or not bcrypt.checkpw(data.password.encode(), doc["password_hash"].encode()):
        _FAILS[key].append(time.monotonic())
        raise HTTPException(status_code=401, detail="Invalid email or password")
    _FAILS.pop(key, None)
    return {"access_token": make_token(str(doc["_id"])), "user": public_profile(doc)}


@api.get("/auth/me")
async def me(user: dict = Depends(current_user)):
    return public_profile(user)


@api.post("/auth/delete")
async def delete_account(data: DeleteIn, user: dict = Depends(current_user)):
    """Permanently delete the account and all associated game data (Play Store requirement)."""
    if not bcrypt.checkpw(data.password.encode(), user["password_hash"].encode()):
        raise HTTPException(status_code=403, detail="Password is incorrect")
    uid = str(user["_id"])
    await db.runs.delete_many({"user_id": uid})
    await db.transactions.delete_many({"user_id": uid})
    await db.purchases.delete_many({"user_id": uid})
    await db.ad_rewards.delete_many({"user_id": uid})
    await db.quest_progress.delete_many({"user_id": uid})
    await db.users.delete_one({"_id": user["_id"]})
    return {"deleted": True}


# ----------------------------------------------------------------------------- mission
@api.get("/missions")
async def missions(user: dict = Depends(current_user)):
    p = public_profile(user)
    return {
        "mission_id": R.MISSION_ID, "title": "The First Invasion", "completed": p["mission_completed"],
        "stages": [{
            "stage": s, "name": R.STAGE_NAMES[s], "unlocked": s <= p["unlocked_stage"],
            "cleared": s < p["unlocked_stage"] or p["mission_completed"],
            "stars": p["stage_stars"].get(str(s), 0),
            "par_seconds": R.STAR_PAR[s][0], "par_hits": R.STAR_PAR[s][1],
        } for s in range(1, 5)],
        "best_wave": p["best_wave"],
    }


class StartIn(BaseModel):
    stage: int = Field(ge=1, le=4)


@api.post("/runs/start")
async def start_run(data: StartIn, user: dict = Depends(current_user)):
    if data.stage > int(user.get("unlocked_stage", 1)) and R.MISSION_ID not in (user.get("missions_completed") or []):
        raise HTTPException(status_code=403, detail="Stage locked")
    t = now_iso()
    res = await db.runs.insert_one({
        "user_id": str(user["_id"]), "mode": "mission", "mission_id": R.MISSION_ID, "start_stage": data.stage,
        "next_stage": data.stage, "budget": 0.0, "reports": {}, "finished": False, "created_at": t, "last_report_at": t,
    })
    await db.users.update_one({"_id": user["_id"]}, {"$inc": {"runs_played": 1}})
    return {"run_id": str(res.inserted_id), "start_stage": data.stage, "mission_id": R.MISSION_ID}


class StatsIn(BaseModel):
    time_s: float = Field(default=0, ge=0, le=36000)
    hits_taken: int = Field(default=0, ge=0, le=9999)


class ReportIn(BaseModel):
    stage: int = Field(ge=1, le=4)
    result: Literal["stage_clear", "defeat", "victory"]
    defeated: List[str] = Field(default_factory=list, max_length=60)
    stats: StatsIn = Field(default_factory=StatsIn)


@api.post("/runs/{run_id}/report")
async def report(run_id: str, data: ReportIn, user: dict = Depends(current_user)):
    uid = str(user["_id"])
    run = await db.runs.find_one({"_id": oid(run_id), "user_id": uid, "mode": "mission"})
    if not run:
        raise HTTPException(status_code=404, detail="Run not found")
    key = str(data.stage)
    if key in (run.get("reports") or {}):  # idempotent retry of an accepted report
        stored = dict(run["reports"][key])
        stored["profile"] = public_profile(await load_user(uid))
        stored["replayed"] = True
        return stored
    if run.get("finished"):
        raise HTTPException(status_code=409, detail="This run has already ended")
    if data.stage != run["next_stage"]:
        raise HTTPException(status_code=409, detail=f"Expected a report for stage {run['next_stage']}")
    cleared = data.result != "defeat"
    if data.stage == 4 and data.result == "stage_clear":
        raise HTTPException(status_code=422, detail="Stage 4 ends with victory")
    if data.stage != 4 and data.result == "victory":
        raise HTTPException(status_code=422, detail="Victory is only possible in stage 4")
    ids = set(data.defeated)
    if ids - R.ROSTER[data.stage].keys():
        raise HTTPException(status_code=422, detail="Report contains unknown targets")
    if cleared and not R.required_ids(data.stage) <= ids:
        raise HTTPException(status_code=422, detail="Not every required enemy was defeated")
    need = R.min_seconds_for(data.stage, ids, cleared)
    elapsed_total = (utcnow() - parse_iso(run["created_at"])).total_seconds()
    if elapsed_total + 0.5 < float(run.get("budget", 0)) + need:
        raise HTTPException(status_code=422, detail="Report arrived faster than the stage can be played")

    # claim this stage atomically: only one concurrent request can move next_stage forward
    claimed = await db.runs.find_one_and_update(
        {"_id": run["_id"], "next_stage": data.stage, "finished": False},
        {"$set": {"next_stage": data.stage + 1, "finished": not cleared or data.stage == 4, "last_report_at": now_iso()},
         "$inc": {"budget": need}},
        return_document=ReturnDocument.AFTER,
    )
    if not claimed:
        raise HTTPException(status_code=409, detail="Report already processed")

    coins = sum(R.reward_for(data.stage, i)[0] for i in ids)
    xp = sum(R.reward_for(data.stage, i)[1] for i in ids)
    coins, capped = await cap_coins(uid, coins)
    kills = sum(1 for i in ids if R.ROSTER[data.stage][i] != "coin")
    label = R.STAGE_NAMES[data.stage]
    reason = f"Stage {data.stage} {'clear' if cleared else 'attempt'} · {label}"
    xp_before = int(user.get("xp", 0))
    await grant(uid, coins, xp, reason, f"run:{run_id}:s{data.stage}", "gameplay")

    stars = best = 0
    first_clear = False
    bonus = 0
    upd: dict = {"$inc": {"kills_total": kills}}
    if cleared:
        stage_time = max(data.stats.time_s, need)
        stars = R.stars_for(data.stage, stage_time, data.stats.hits_taken)
        prev = int((user.get("stage_stars") or {}).get(key, 0))
        best = max(prev, stars)
        upd["$max"] = {f"stage_stars.{key}": stars, "unlocked_stage": min(4, data.stage + 1)}
        if data.stage == 4:
            upd["$addToSet"] = {"missions_completed": R.MISSION_ID}
    await db.users.update_one({"_id": user["_id"]}, upd)
    if data.stage == 4 and cleared:
        first_clear = await grant(uid, R.COMPLETION_COINS, R.COMPLETION_XP, "Mission 01 completion bonus",
                                  f"complete:{uid}:{R.MISSION_ID}", "bonus")
        bonus = R.COMPLETION_COINS if first_clear else 0
    kinds = [R.ROSTER[data.stage][i] for i in ids]
    await track(uid, kills=kills, elites=kinds.count("elite"), bosses=kinds.count("miniboss") + kinds.count("boss"),
                stage_clears=1 if cleared else 0, three_stars=1 if stars == 3 else 0, gameplay_coins=coins,
                runs=1 if data.stage == run["start_stage"] else 0)
    extras = await settle(uid, xp_before)
    result = {
        "stage": data.stage, "result": data.result, "coins_earned": coins + bonus, "xp_earned": xp + (R.COMPLETION_XP if first_clear else 0),
        "capped": capped, "stars": stars, "best_stars": best, "first_clear": first_clear, "completion_bonus": bonus, **extras,
    }
    await db.runs.update_one({"_id": run["_id"]}, {"$set": {f"reports.{key}": result}})
    return {**result, "profile": public_profile(await load_user(uid))}


# ----------------------------------------------------------------------------- survival arena
@api.post("/arena/start")
async def arena_start(user: dict = Depends(current_user)):
    if int(user.get("unlocked_stage", 1)) < 2 and R.MISSION_ID not in (user.get("missions_completed") or []):
        raise HTTPException(status_code=403, detail="Clear Stage 1 to unlock the Survival Arena")
    res = await db.runs.insert_one({"user_id": str(user["_id"]), "mode": "arena", "finished": False, "created_at": now_iso()})
    await db.users.update_one({"_id": user["_id"]}, {"$inc": {"runs_played": 1}})
    return {"run_id": str(res.inserted_id), "best_wave": int(user.get("best_wave", 0))}


class ArenaIn(BaseModel):
    waves: int = Field(ge=0, le=R.ARENA_MAX_WAVES)
    kills: int = Field(ge=0, le=5000)


@api.post("/arena/{run_id}/finish")
async def arena_finish(run_id: str, data: ArenaIn, user: dict = Depends(current_user)):
    uid = str(user["_id"])
    run = await db.runs.find_one({"_id": oid(run_id), "user_id": uid, "mode": "arena"})
    if not run:
        raise HTTPException(status_code=404, detail="Run not found")
    if run.get("result"):
        return {**run["result"], "profile": public_profile(await load_user(uid)), "replayed": True}
    elapsed = (utcnow() - parse_iso(run["created_at"])).total_seconds()
    problem = R.arena_plausible(data.waves, data.kills, elapsed)
    if problem:
        raise HTTPException(status_code=422, detail=problem)
    if not await db.runs.find_one_and_update({"_id": run["_id"], "finished": False}, {"$set": {"finished": True}}):
        raise HTTPException(status_code=409, detail="Run already finished")
    coins, capped = await cap_coins(uid, data.waves * R.ARENA_COINS_PER_WAVE)
    xp = data.waves * R.ARENA_XP_PER_WAVE
    xp_before = int(user.get("xp", 0))
    await grant(uid, coins, xp, f"Survival Arena · wave {data.waves}", f"arena:{run_id}", "gameplay")
    prev_best = int(user.get("best_wave", 0))
    await db.users.update_one({"_id": user["_id"]}, {"$max": {"best_wave": data.waves}, "$inc": {"kills_total": data.kills}})
    await track(uid, kills=data.kills, arena_waves=data.waves, arena_best=data.waves, runs=1, gameplay_coins=coins)
    extras = await settle(uid, xp_before)
    result = {"waves": data.waves, "coins_earned": coins, "xp_earned": xp, "capped": capped,
              "new_best": data.waves > prev_best, "best_wave": max(prev_best, data.waves), **extras}
    await db.runs.update_one({"_id": run["_id"]}, {"$set": {"result": result}})
    return {**result, "profile": public_profile(await load_user(uid))}


# ----------------------------------------------------------------------------- daily supply drop
@api.get("/daily")
async def daily(user: dict = Depends(current_user)):
    return R.daily_state(int(user.get("daily_claims", 0)), user.get("daily_last"), today())


@api.post("/daily/claim")
async def daily_claim(user: dict = Depends(current_user)):
    uid, d = str(user["_id"]), today().isoformat()
    st = R.daily_state(int(user.get("daily_claims", 0)), user.get("daily_last"), today())
    if not st["available"]:
        raise HTTPException(status_code=409, detail="Today's supply drop is already claimed")
    # the conditional update is the lock; the ledger ref makes the payout idempotent
    if not await db.users.find_one_and_update({"_id": user["_id"], "daily_last": user.get("daily_last")},
                                              {"$set": {"daily_last": d}, "$inc": {"daily_claims": 1}}):
        raise HTTPException(status_code=409, detail="Today's supply drop is already claimed")
    xp_before = int(user.get("xp", 0))
    await grant(uid, st["reward"], 20, f"Daily supply drop · day {st['day']}", f"daily:{uid}:{d}", "daily")
    await track(uid, daily_claims=1)
    extras = await settle(uid, xp_before)
    return {"coins_earned": st["reward"], "day": st["day"], **extras, "profile": public_profile(await load_user(uid))}


# ----------------------------------------------------------------------------- challenges (daily & weekly missions)
def arena_open(u: dict) -> bool:
    return int(u.get("unlocked_stage", 1)) >= 2 or R.MISSION_ID in (u.get("missions_completed") or [])


def seconds_until(end: datetime) -> int:
    return max(0, int((end - utcnow()).total_seconds()))


async def challenge_board(u: dict) -> dict:
    uid, d = str(u["_id"]), today()
    dkey, wkey = periods()
    docs = {doc["period"]: doc async for doc in db.quest_progress.find({"user_id": uid, "period": {"$in": [dkey, wkey]}})}
    day_doc, week_doc = docs.get(dkey) or {}, docs.get(wkey) or {}

    def items(chs: list, doc: dict) -> list[dict]:
        counters, claimed = doc.get("counters") or {}, set(doc.get("claimed") or [])
        return [{"id": c.id, "name": c.name, "desc": c.desc, "icon": c.icon, "target": c.target,
                 "progress": min(c.target, int(counters.get(c.metric, 0))), "coins": c.coins, "xp": c.xp,
                 "complete": int(counters.get(c.metric, 0)) >= c.target, "claimed": c.id in claimed} for c in chs]

    daily = items(R.daily_challenges_for(uid, d, arena_open(u)), day_doc)
    weekly = items(R.weekly_challenges_for(arena_open(u)), week_doc)
    sweep_done = all(i["claimed"] for i in daily)
    sweep = {"coins": R.DAILY_SWEEP_COINS, "xp": R.DAILY_SWEEP_XP, "complete": sweep_done, "claimed": bool(day_doc.get("sweep"))}
    midnight = datetime.combine(d + timedelta(days=1), datetime.min.time(), tzinfo=timezone.utc)
    monday = datetime.combine(d + timedelta(days=7 - d.weekday()), datetime.min.time(), tzinfo=timezone.utc)
    claimable = sum(1 for i in daily + weekly if i["complete"] and not i["claimed"]) + (1 if sweep_done and not sweep["claimed"] else 0)
    return {"daily": {"period": dkey, "resets_in": seconds_until(midnight), "items": daily, "sweep": sweep},
            "weekly": {"period": wkey, "resets_in": seconds_until(monday), "items": weekly},
            "claimable": claimable}


@api.get("/challenges")
async def challenges(user: dict = Depends(current_user)):
    return await challenge_board(user)


@api.post("/challenges/{cid}/claim")
async def claim_challenge(cid: str, user: dict = Depends(current_user)):
    uid = str(user["_id"])
    board = await challenge_board(user)
    if cid == "sweep":
        if not board["daily"]["sweep"]["complete"]:
            raise HTTPException(status_code=409, detail="Claim all of today's challenges first")
        period, coins, xp, reason, field = board["daily"]["period"], R.DAILY_SWEEP_COINS, R.DAILY_SWEEP_XP, "Daily challenges · bonus chest", "sweep"
    else:
        found = next(((scope, i) for scope in ("daily", "weekly") for i in board[scope]["items"] if i["id"] == cid), None)
        if not found:
            raise HTTPException(status_code=404, detail="This challenge is not active right now")
        scope, item = found
        if not item["complete"]:
            raise HTTPException(status_code=409, detail="This challenge is not complete yet")
        period, coins, xp, reason, field = board[scope]["period"], item["coins"], item["xp"], f"Challenge · {item['name']}", None
    # the conditional update is the lock; the ledger ref makes the payout idempotent
    cond = {"user_id": uid, "period": period}
    if field:
        locked = await db.quest_progress.find_one_and_update({**cond, "sweep": {"$ne": True}}, {"$set": {"sweep": True}})
    else:
        locked = await db.quest_progress.find_one_and_update({**cond, "claimed": {"$ne": cid}}, {"$addToSet": {"claimed": cid}})
    if not locked:
        raise HTTPException(status_code=409, detail="Already claimed")
    xp_before = int(user.get("xp", 0))
    await grant(uid, coins, xp, reason, f"quest:{uid}:{period}:{cid}", "quest")
    if not field and period.startswith("d:"):
        await track(uid, dailies_done=1)
    extras = await settle(uid, xp_before)
    fresh = await load_user(uid)
    return {"coins_earned": coins, "xp_earned": xp, **extras, "board": await challenge_board(fresh), "profile": public_profile(fresh)}


# ----------------------------------------------------------------------------- lucky spin
def wheel() -> list[dict]:
    return [{"coins": s.coins, "label": s.label} for s in R.SPIN_WHEEL]


@api.get("/spin")
async def spin_state(user: dict = Depends(current_user)):
    usage = await ad_usage(str(user["_id"]))
    return {"wheel": wheel(), "free_available": user.get("spin_last") != today().isoformat(),
            "ad_spins_left": ad_spins_left(usage), "ad_spins_daily": R.AD_SPIN_DAILY}


@api.post("/spin")
async def spin_free(user: dict = Depends(current_user)):
    uid, d = str(user["_id"]), today().isoformat()
    if not await db.users.find_one_and_update({"_id": user["_id"], "spin_last": {"$ne": d}}, {"$set": {"spin_last": d}}):
        raise HTTPException(status_code=409, detail="Today's free spin is used. Come back tomorrow!")
    index = R.spin_pick(secrets.SystemRandom().random())
    seg = R.SPIN_WHEEL[index]
    xp_before = int(user.get("xp", 0))
    await grant(uid, seg.coins, 0, f"Lucky Spin · {seg.coins} coins", f"spin:{uid}:{d}", "spin")
    await track(uid, spins=1)
    extras = await settle(uid, xp_before)
    return {"index": index, "coins_earned": seg.coins, **extras, "profile": public_profile(await load_user(uid))}


# ----------------------------------------------------------------------------- armory (cosmetics only)
@api.get("/suits")
async def suits(user: dict = Depends(current_user)):
    owned = owned_suits(user)
    return {"equipped": user.get("suit") or "classic", "suits": [{
        "id": s.id, "name": s.name, "tagline": s.tagline, "price": s.price, "palette": s.palette,
        "owned": s.id in owned, "unlock": s.unlock,
        "unlock_name": R.ACH_BY_ID[s.unlock].name if s.unlock else None, "product": s.product,
    } for s in R.SUITS]}


@api.post("/suits/{suit_id}/buy")
async def buy_suit(suit_id: str, user: dict = Depends(current_user)):
    s = R.SUIT_BY_ID.get(suit_id)
    if not s:
        raise HTTPException(status_code=404, detail="Suit not found")
    if s.price == -2:
        raise HTTPException(status_code=403, detail="This suit is available in the Store")
    if s.price < 0:
        raise HTTPException(status_code=403, detail=f"Unlock this suit with the '{R.ACH_BY_ID[s.unlock].name}' achievement")
    if s.id in owned_suits(user):
        raise HTTPException(status_code=409, detail="You already own this suit")
    # atomic: only succeeds if the balance covers the price and the suit is not owned yet
    upd = await db.users.find_one_and_update(
        {"_id": user["_id"], "coins": {"$gte": s.price}, "suits_owned": {"$ne": s.id}},
        {"$inc": {"coins": -s.price}, "$addToSet": {"suits_owned": s.id}, "$set": {"suit": s.id}},
    )
    if not upd:
        raise HTTPException(status_code=402, detail="Not enough coins")
    uid = str(user["_id"])
    await db.transactions.insert_one({"user_id": uid, "amount": -s.price, "xp": 0, "reason": f"Armory · {s.name} suit",
                                      "ref": f"suit:{uid}:{s.id}", "kind": "spend", "day": today().isoformat(), "created_at": now_iso()})
    extras = await settle(uid, int(user.get("xp", 0)))
    return {**extras, "profile": public_profile(await load_user(uid))}


@api.post("/suits/{suit_id}/equip")
async def equip_suit(suit_id: str, user: dict = Depends(current_user)):
    if suit_id not in R.SUIT_BY_ID:
        raise HTTPException(status_code=404, detail="Suit not found")
    if suit_id not in owned_suits(user):
        raise HTTPException(status_code=403, detail="You don't own this suit yet")
    await db.users.update_one({"_id": user["_id"]}, {"$set": {"suit": suit_id}})
    return {"profile": public_profile(await load_user(str(user["_id"])))}


# ----------------------------------------------------------------------------- achievements & wallet
@api.get("/achievements")
async def achievements(user: dict = Depends(current_user)):
    have = set(user.get("achievements") or [])
    return {"achievements": [{"id": a.id, "name": a.name, "desc": a.desc, "coins": a.coins, "icon": a.icon,
                              "earned": a.id in have} for a in R.ACHIEVEMENTS]}


@api.get("/wallet")
async def wallet(user: dict = Depends(current_user)):
    uid = str(user["_id"])
    docs = await db.transactions.find({"user_id": uid}).sort("created_at", -1).limit(50).to_list(50)
    return {"coins": int(user.get("coins", 0)),
            "gameplay_today": await gameplay_coins_today(uid), "gameplay_cap": R.DAILY_GAMEPLAY_COIN_CAP,
            "transactions": [{"id": str(t["_id"]), "amount": int(t["amount"]), "reason": t["reason"], "kind": t.get("kind", "gameplay"),
                              "created_at": t["created_at"]} for t in docs]}


# ----------------------------------------------------------------------------- store (in-app purchases)
class IapIn(BaseModel):
    product_id: str = Field(min_length=1, max_length=64)
    purchase_token: str = Field(min_length=8, max_length=4096)


async def ad_usage(uid: str) -> dict[str, int]:
    """Rewarded videos paid today: {"total": n, "<placement>": n, ...}."""
    docs = await db.ad_rewards.find({"user_id": uid, "day": today().isoformat(), "status": "claimed"}, {"placement": 1}).to_list(100)
    out = {"total": len(docs)}
    for d in docs:
        out[d.get("placement", "?")] = out.get(d.get("placement", "?"), 0) + 1
    return out


def ad_spins_left(usage: dict[str, int]) -> int:
    return max(0, min(R.AD_SPIN_DAILY - usage.get("spin", 0), R.AD_DAILY_CAP - usage["total"]))


@api.get("/store")
async def store(user: dict = Depends(current_user)):
    uid = str(user["_id"])
    owned = set(user.get("products_owned") or [])
    usage = await ad_usage(uid)
    used, free_used = usage["total"], usage.get("coins", 0)
    return {
        "products": [{
            "id": p.id, "name": p.name, "desc": p.desc, "consumable": p.consumable, "coins": p.coins, "badge": p.badge,
            "suit": p.suit, "suit_palette": R.SUIT_BY_ID[p.suit].palette if p.suit else None, "no_ads": p.no_ads,
            "owned": (not p.consumable) and p.id in owned,
        } for p in R.PRODUCTS],
        "no_ads": bool(user.get("no_ads")),
        "store_account": store_account(uid),
        "ads": {"daily_cap": R.AD_DAILY_CAP, "used_today": used, "free_coins": R.AD_FREE_COINS,
                "free_left": max(0, min(R.AD_FREE_DAILY - free_used, R.AD_DAILY_CAP - used))},
    }


@api.post("/iap/verify")
async def iap_verify(data: IapIn, user: dict = Depends(current_user)):
    """Grant a Google Play purchase once it is verified with Google. Idempotent per purchase token."""
    p = R.PRODUCT_BY_ID.get(data.product_id)
    if not p:
        raise HTTPException(status_code=404, detail="Unknown product")
    uid = str(user["_id"])

    async def replay(doc: dict):
        if doc["user_id"] != uid:
            raise HTTPException(status_code=409, detail="This purchase belongs to another account")
        return {"status": "ok", "replayed": True, "consumable": p.consumable, "coins_granted": 0,
                "level_ups": [], "new_achievements": [], "profile": public_profile(await load_user(uid))}

    existing = await db.purchases.find_one({"token": data.purchase_token})
    if existing:
        return await replay(existing)
    if M.iap_test_mode() and data.purchase_token.startswith("test-"):
        info = {"purchaseState": 0, "orderId": "TEST-" + data.purchase_token[5:21], "obfuscatedExternalAccountId": store_account(uid)}
    else:
        try:
            info = await M.fetch_play_purchase(p.id, data.purchase_token)
        except M.PlayError as e:
            raise HTTPException(status_code=e.status, detail=e.detail)
    state = int(info.get("purchaseState", 1))
    if state == 2:
        return JSONResponse(status_code=202, content={"status": "pending", "detail": "Payment is still pending"})
    if state != 0:
        raise HTTPException(status_code=422, detail="This purchase was cancelled or refunded")
    acct = info.get("obfuscatedExternalAccountId")
    if acct and acct != store_account(uid):
        raise HTTPException(status_code=403, detail="This purchase was made from a different game account")
    try:
        await db.purchases.insert_one({"token": data.purchase_token, "user_id": uid, "product_id": p.id,
                                       "order_id": info.get("orderId"), "created_at": now_iso()})
    except DuplicateKeyError:
        return await replay(await db.purchases.find_one({"token": data.purchase_token}))
    xp_before = int(user.get("xp", 0))
    granted = 0
    if p.coins and await grant(uid, p.coins, 0, f"Store · {p.name}", f"iap:{data.purchase_token[:200]}", "purchase"):
        granted = p.coins
    upd: dict = {}
    add: dict = {}
    if p.suit:
        add["suits_owned"] = p.suit
    if not p.consumable:
        add["products_owned"] = p.id
    if add:
        upd["$addToSet"] = add
    if p.no_ads:
        upd["$set"] = {"no_ads": True}
    if upd:
        await db.users.update_one({"_id": user["_id"]}, upd)
    extras = await settle(uid, xp_before)
    return {"status": "ok", "consumable": p.consumable, "coins_granted": granted, **extras, "profile": public_profile(await load_user(uid))}


# ----------------------------------------------------------------------------- rewarded ads
class AdIntentIn(BaseModel):
    placement: Literal["double", "coins", "spin"]
    run_id: Optional[str] = Field(default=None, max_length=64)


class AdClaimIn(BaseModel):
    token: str = Field(min_length=8, max_length=64)


def run_coins(run: dict) -> int:
    if run.get("mode") == "arena":
        return int((run.get("result") or {}).get("coins_earned", 0))
    return sum(int(r.get("coins_earned", 0)) - int(r.get("completion_bonus", 0)) for r in (run.get("reports") or {}).values())


@api.post("/ads/intent")
async def ad_intent(data: AdIntentIn, user: dict = Depends(current_user)):
    """Reserve a rewarded-ad reward. The token travels to AdMob as SSV custom data."""
    uid = str(user["_id"])
    usage = await ad_usage(uid)
    used, free_used = usage["total"], usage.get("coins", 0)
    if used >= R.AD_DAILY_CAP:
        raise HTTPException(status_code=429, detail="You've watched every bonus video for today")
    segment = None
    if data.placement == "spin":
        if not ad_spins_left(usage):
            raise HTTPException(status_code=429, detail="No bonus spins left today")
        segment = R.spin_pick(secrets.SystemRandom().random())
        coins = R.SPIN_WHEEL[segment].coins
    elif data.placement == "coins":
        if free_used >= R.AD_FREE_DAILY:
            raise HTTPException(status_code=429, detail="No free-coin videos left today")
        coins = R.AD_FREE_COINS
    else:
        if not data.run_id:
            raise HTTPException(status_code=422, detail="run_id is required")
        run = await db.runs.find_one({"_id": oid(data.run_id), "user_id": uid})
        if not run:
            raise HTTPException(status_code=404, detail="Run not found")
        if not run.get("finished"):
            raise HTTPException(status_code=409, detail="Finish the run first")
        if run.get("ad_doubled"):
            raise HTTPException(status_code=409, detail="This reward was already doubled")
        coins = min(run_coins(run), R.AD_DOUBLE_MAX)
        if coins <= 0:
            raise HTTPException(status_code=409, detail="No coins to double on this run")
    token = secrets.token_urlsafe(18)
    await db.ad_rewards.insert_one({"token": token, "user_id": uid, "placement": data.placement, "run_id": data.run_id,
                                    "coins": coins, "segment": segment, "status": "pending", "day": today().isoformat(),
                                    "created_at": now_iso()})
    # a spin's prize stays hidden until the video has been watched
    return {"token": token, "coins": 0 if segment is not None else coins, "user_id": uid}


async def pay_ad_reward(doc: dict) -> tuple[str, int]:
    """Pay a reserved ad reward exactly once. Returns (status, coins) – status 'ok', 'replayed' or an error detail."""
    uid = doc["user_id"]
    if (utcnow() - parse_iso(doc["created_at"])).total_seconds() > 3600:
        return "This reward expired", 0
    if (await ad_usage(uid))["total"] >= R.AD_DAILY_CAP:
        return "You've watched every bonus video for today", 0
    if not await db.ad_rewards.find_one_and_update({"_id": doc["_id"], "status": {"$in": ["pending", "verified"]}},
                                                   {"$set": {"status": "claimed", "claimed_at": now_iso()}}):
        return "replayed", 0
    if doc["placement"] == "double":
        if not await db.runs.find_one_and_update({"_id": oid(doc["run_id"]), "user_id": uid, "ad_doubled": {"$ne": True}},
                                                 {"$set": {"ad_doubled": True}}):
            await db.ad_rewards.update_one({"_id": doc["_id"]}, {"$set": {"status": "rejected"}})
            return "This reward was already doubled", 0
    reason = {"double": "Bonus video · doubled reward", "spin": f"Lucky Spin · bonus spin ({int(doc['coins'])} coins)"}.get(
        doc["placement"], "Bonus video · free coins")
    await grant(uid, int(doc["coins"]), 0, reason, f"ad:{doc['token']}", "ad_bonus")
    if doc["placement"] == "spin":
        await track(uid, spins=1)
    return "ok", int(doc["coins"])


@api.get("/ads/ssv")
async def ad_ssv(request: Request):
    """AdMob server-side verification callback (configure this URL on the rewarded ad unit).
    A valid signed callback pays the reward immediately, so it never depends on the app staying open."""
    params = await M.verify_ssv(request.url.query)
    if params is None:
        raise HTTPException(status_code=400, detail="Invalid signature")
    token = params.get("custom_data", "")
    doc = await db.ad_rewards.find_one_and_update(
        {"token": token, "status": "pending"},
        {"$set": {"status": "verified", "ssv_tx": params.get("transaction_id"), "verified_at": now_iso()}},
        return_document=ReturnDocument.AFTER) if token else None
    if doc:
        await pay_ad_reward(doc)
    return {"ok": True}


@api.post("/ads/claim")
async def ad_claim(data: AdClaimIn, user: dict = Depends(current_user)):
    """The app polls this after the video closes. Pays directly only in ADS_TRUST_CLIENT (test) mode."""
    uid = str(user["_id"])
    doc = await db.ad_rewards.find_one({"token": data.token, "user_id": uid})
    if not doc:
        raise HTTPException(status_code=404, detail="Unknown reward")
    if doc["status"] == "claimed":
        return {"status": "ok", "coins_earned": int(doc["coins"]), "segment": doc.get("segment"),
                "profile": public_profile(await load_user(uid))}
    if doc["status"] == "rejected":
        raise HTTPException(status_code=409, detail="This reward was already doubled")
    if doc["status"] == "pending" and not M.ads_trust_client():
        return JSONResponse(status_code=202, content={"status": "pending", "detail": "Waiting for ad verification"})
    status, coins = await pay_ad_reward(doc)
    if status not in ("ok", "replayed"):
        raise HTTPException(status_code=409, detail=status)
    if status == "replayed":
        coins = int(doc["coins"])
    return {"status": "ok", "coins_earned": coins, "segment": doc.get("segment"), "profile": public_profile(await load_user(uid))}


app.include_router(api)
app.mount("/api/game", StaticFiles(directory=ROOT_DIR / "static" / "game", html=True), name="game")
# Public Privacy Policy and account-deletion pages linked from the Google Play listing.
app.mount("/legal", StaticFiles(directory=ROOT_DIR / "static" / "legal", html=True), name="legal")

_origins = [o.strip() for o in os.environ.get("CORS_ORIGINS", "*").split(",") if o.strip()]
app.add_middleware(CORSMiddleware, allow_credentials=False, allow_origins=_origins, allow_methods=["*"], allow_headers=["*"])
logging.basicConfig(level=logging.INFO, format="%(asctime)s - %(name)s - %(levelname)s - %(message)s")


@app.on_event("startup")
async def start_index_build():
    app.state.index_task = asyncio.create_task(ensure_indexes())


@app.on_event("shutdown")
async def shutdown_db_client():
    app.state.index_task.cancel()
    with suppress(asyncio.CancelledError):
        await app.state.index_task
    client.close()
