import asyncio
import logging
import os
import uuid
from contextlib import suppress
from datetime import datetime, timedelta, timezone
from pathlib import Path
from typing import Annotated, List, Literal, Optional

import bcrypt
import jwt
from bson import ObjectId
from dotenv import load_dotenv
from fastapi import APIRouter, Depends, FastAPI, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from fastapi.staticfiles import StaticFiles
from motor.motor_asyncio import AsyncIOMotorClient
from pydantic import BaseModel, BeforeValidator, ConfigDict, EmailStr, Field
from pymongo import ASCENDING, DESCENDING, IndexModel
from pymongo.errors import DuplicateKeyError
from starlette.middleware.cors import CORSMiddleware

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / ".env")

client = AsyncIOMotorClient(os.environ["MONGO_URL"])
db = client[os.environ["DB_NAME"]]
JWT_SECRET = os.environ["JWT_SECRET"]
TOKEN_DAYS = 7

INDEXES: dict[str, list[IndexModel]] = {
    "users": [IndexModel([("email", ASCENDING)], name="email", unique=True)],
    "runs": [IndexModel([("user_id", ASCENDING), ("created_at", DESCENDING)], name="user_created")],
    "transactions": [
        IndexModel([("user_id", ASCENDING), ("created_at", DESCENDING)], name="user_created"),
        IndexModel([("ref", ASCENDING)], name="ref", unique=True),
    ],
}


async def ensure_indexes() -> None:
    for collection, models in INDEXES.items():
        for model in models:
            try:
                await db[collection].create_indexes([model])
            except Exception as exc:
                logging.getLogger(__name__).error("ensure_indexes(%s): %s", collection, exc)


# ---------------------------------------------------------------- models
PyObjectId = Annotated[str, BeforeValidator(lambda v: str(v) if isinstance(v, ObjectId) else v)]


class BaseDocument(BaseModel):
    model_config = ConfigDict(populate_by_name=True)
    id: Optional[PyObjectId] = Field(default=None, alias="_id")

    @classmethod
    def from_mongo(cls, doc: dict):
        return cls.model_validate(doc)

    def to_mongo(self) -> dict:
        data = self.model_dump(by_alias=True, exclude={"id"})
        if self.id:
            data["_id"] = ObjectId(self.id)
        return data


class User(BaseDocument):
    email: str
    name: str
    password_hash: str
    coins: int = 0
    xp: int = 0
    unlocked_stage: int = 1
    missions_completed: List[str] = []
    runs_played: int = 0
    created_at: str


class Run(BaseDocument):
    user_id: str
    mission_id: str
    start_stage: int
    rewarded: List[str] = []
    cleared_stages: List[int] = []
    finished: bool = False
    created_at: str
    last_report_at: str


class Transaction(BaseDocument):
    user_id: str
    amount: int
    reason: str
    ref: str
    created_at: str


# --------------------------------------------------- mission definition (authoritative)
MISSION_ID = "m01"
REWARD = {"normal": (5, 10), "elite": (15, 25), "miniboss": (50, 120), "boss": (100, 250), "coin": (2, 0)}
COMPLETION_COINS, COMPLETION_XP = 50, 150
ROSTER: dict[int, dict[str, str]] = {
    1: {**{f"s1-n{i}": "normal" for i in range(1, 6)}, **{f"s1-c{i}": "coin" for i in range(1, 9)}},
    2: {**{f"s2-n{i}": "normal" for i in range(1, 6)}, **{f"s2-e{i}": "elite" for i in range(1, 3)},
        **{f"s2-c{i}": "coin" for i in range(1, 9)}},
    3: {"s3-mb": "miniboss", **{f"s3-c{i}": "coin" for i in range(1, 5)}},
    4: {"s4-boss": "boss"},
}
STAGE_NAMES = {1: "City Defense", 2: "Alien Attack", 3: "Mini-Boss: Commander Vexar", 4: "Final Boss: The Ravager"}
MIN_STAGE_SECONDS = 8


def level_for(xp: int) -> dict:
    level = xp // 500 + 1
    return {"level": level, "xp_in_level": xp % 500, "xp_per_level": 500}


def now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def public_profile(u: User) -> dict:
    return {
        "id": u.id, "email": u.email, "name": u.name, "coins": u.coins, "xp": u.xp, **level_for(u.xp),
        "unlocked_stage": u.unlocked_stage, "mission_completed": MISSION_ID in u.missions_completed,
        "runs_played": u.runs_played, "hero": {"id": "titan_prime", "name": "Titan Prime", "power": 100, "energy": 100},
    }


# ----------------------------------------------------------------- auth
bearer = HTTPBearer(auto_error=False)


def make_token(user_id: str) -> str:
    now = datetime.now(timezone.utc)
    return jwt.encode({"sub": user_id, "iat": now, "exp": now + timedelta(days=TOKEN_DAYS)}, JWT_SECRET, algorithm="HS256")


async def current_user(creds: Annotated[Optional[HTTPAuthorizationCredentials], Depends(bearer)]) -> User:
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
    return User.from_mongo(doc)


class RegisterIn(BaseModel):
    name: str = Field(min_length=2, max_length=24)
    email: EmailStr
    password: str = Field(min_length=6, max_length=128)


class LoginIn(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)


app = FastAPI(title="Legends: Doomsday API")


@app.get("/health", include_in_schema=False)
@app.head("/health", include_in_schema=False)
async def health():
    return {"status": "ok"}


api = APIRouter(prefix="/api")


@api.get("/")
async def root():
    return {"message": "LEGENDS: DOOMSDAY API"}


@api.post("/auth/register")
async def register(data: RegisterIn):
    user = User(email=data.email.lower(), name=data.name.strip(), created_at=now_iso(),
                password_hash=bcrypt.hashpw(data.password.encode(), bcrypt.gensalt()).decode())
    try:
        res = await db.users.insert_one(user.to_mongo())
    except DuplicateKeyError:
        raise HTTPException(status_code=409, detail="Email already registered")
    user.id = str(res.inserted_id)
    return {"access_token": make_token(user.id), "user": public_profile(user)}


@api.post("/auth/login")
async def login(data: LoginIn):
    doc = await db.users.find_one({"email": data.email.lower()})
    if not doc or not bcrypt.checkpw(data.password.encode(), doc["password_hash"].encode()):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    user = User.from_mongo(doc)
    return {"access_token": make_token(user.id), "user": public_profile(user)}


@api.get("/auth/me")
async def me(user: User = Depends(current_user)):
    return public_profile(user)


# --------------------------------------------------------------- mission
@api.get("/missions")
async def missions(user: User = Depends(current_user)):
    return {
        "mission_id": MISSION_ID, "title": "The First Invasion", "completed": MISSION_ID in user.missions_completed,
        "stages": [{"stage": s, "name": STAGE_NAMES[s], "unlocked": s <= user.unlocked_stage,
                    "cleared": s < user.unlocked_stage or MISSION_ID in user.missions_completed} for s in range(1, 5)],
    }


class StartIn(BaseModel):
    stage: int = Field(ge=1, le=4)


@api.post("/runs/start")
async def start_run(data: StartIn, user: User = Depends(current_user)):
    if data.stage > user.unlocked_stage:
        raise HTTPException(status_code=403, detail="Stage locked")
    t = now_iso()
    run = Run(user_id=user.id, mission_id=MISSION_ID, start_stage=data.stage, created_at=t, last_report_at=t)
    res = await db.runs.insert_one(run.to_mongo())
    await db.users.update_one({"_id": ObjectId(user.id)}, {"$inc": {"runs_played": 1}})
    return {"run_id": str(res.inserted_id), "start_stage": data.stage, "mission_id": MISSION_ID}


class ReportIn(BaseModel):
    stage: int = Field(ge=1, le=4)
    result: Literal["stage_clear", "defeat", "victory"]
    defeated: List[str] = Field(default_factory=list, max_length=60)


async def grant(user_id: str, amount: int, xp: int, reason: str, ref: str) -> bool:
    """Write the ledger row first (unique ref) so a retried request can never pay twice."""
    if amount <= 0 and xp <= 0:
        return True
    try:
        await db.transactions.insert_one(Transaction(user_id=user_id, amount=amount, reason=reason, ref=ref,
                                                     created_at=now_iso()).to_mongo())
    except DuplicateKeyError:
        return False
    await db.users.update_one({"_id": ObjectId(user_id)}, {"$inc": {"coins": amount, "xp": xp}})
    return True


@api.post("/runs/{run_id}/report")
async def report(run_id: str, data: ReportIn, user: User = Depends(current_user)):
    if not ObjectId.is_valid(run_id):
        raise HTTPException(status_code=404, detail="Run not found")
    doc = await db.runs.find_one({"_id": ObjectId(run_id), "user_id": user.id})
    if not doc:
        raise HTTPException(status_code=404, detail="Run not found")
    run = Run.from_mongo(doc)
    if run.finished:
        raise HTTPException(status_code=409, detail="Run already finished")
    if data.stage < run.start_stage or data.stage > max(user.unlocked_stage, run.start_stage):
        raise HTTPException(status_code=400, detail="Invalid stage")
    elapsed = (datetime.now(timezone.utc) - datetime.fromisoformat(run.last_report_at)).total_seconds()
    if data.result != "defeat" and elapsed < MIN_STAGE_SECONDS:
        raise HTTPException(status_code=400, detail="Stage cleared too fast")

    stage_roster = ROSTER[data.stage]
    valid = {i for i in data.defeated if i in stage_roster} - set(run.rewarded)
    # stage clear requires every enemy (not coins) of the stage to be defeated
    enemies = {k for k, v in stage_roster.items() if v != "coin"}
    if data.result in ("stage_clear", "victory") and not enemies <= (valid | set(run.rewarded)):
        raise HTTPException(status_code=400, detail="Not all enemies defeated")
    if data.result == "victory" and data.stage != 4:
        raise HTTPException(status_code=400, detail="Victory only after the final boss")

    new_ids = sorted(valid)
    if new_ids:
        res = await db.runs.update_one({"_id": run.id and ObjectId(run.id), "rewarded": {"$nin": new_ids}},
                                       {"$addToSet": {"rewarded": {"$each": new_ids}}})
        if res.modified_count == 0:
            new_ids = []
    coins = sum(REWARD[stage_roster[i]][0] for i in new_ids)
    xp = sum(REWARD[stage_roster[i]][1] for i in new_ids)
    breakdown = {k: sum(1 for i in new_ids if stage_roster[i] == k) for k in REWARD}
    if not await grant(user.id, coins, xp, f"Stage {data.stage} – {STAGE_NAMES[data.stage]}",
                       f"run:{run.id}:s{data.stage}:{','.join(new_ids)}"):
        coins = xp = 0

    upd: dict = {"$set": {"last_report_at": now_iso()}}
    if data.result in ("stage_clear", "victory"):
        upd["$addToSet"] = {"cleared_stages": data.stage}
        nxt = min(data.stage + 1, 4)
        await db.users.update_one({"_id": ObjectId(user.id), "unlocked_stage": {"$lt": nxt}}, {"$set": {"unlocked_stage": nxt}})
    if data.result == "victory":
        upd["$set"]["finished"] = True
    await db.runs.update_one({"_id": ObjectId(run.id)}, upd)

    bonus_coins = bonus_xp = 0
    first_clear = False
    if data.result == "victory":
        res = await db.users.update_one({"_id": ObjectId(user.id), "missions_completed": {"$ne": MISSION_ID}},
                                        {"$addToSet": {"missions_completed": MISSION_ID}})
        if res.modified_count == 1 and await grant(user.id, COMPLETION_COINS, COMPLETION_XP,
                                                   "Mission complete – The First Invasion", f"mission:{user.id}:{MISSION_ID}"):
            bonus_coins, bonus_xp, first_clear = COMPLETION_COINS, COMPLETION_XP, True

    fresh = User.from_mongo(await db.users.find_one({"_id": ObjectId(user.id)}))
    return {"coins_earned": coins + bonus_coins, "xp_earned": xp + bonus_xp, "completion_bonus": bonus_coins,
            "first_clear": first_clear, "breakdown": breakdown, "profile": public_profile(fresh)}


@api.get("/wallet")
async def wallet(user: User = Depends(current_user)):
    docs = await db.transactions.find({"user_id": user.id}).sort("created_at", -1).limit(50).to_list(50)
    txs = [Transaction.from_mongo(d) for d in docs]
    return {"coins": user.coins, "transactions": [{"id": t.id, "amount": t.amount, "reason": t.reason,
                                                   "created_at": t.created_at} for t in txs]}


app.include_router(api)
app.mount("/api/game", StaticFiles(directory=ROOT_DIR / "static" / "game", html=True), name="game")

app.add_middleware(CORSMiddleware, allow_credentials=False, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])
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
