"""Pure, database-free game rules for LEGENDS: DOOMSDAY.

Everything that decides rewards, stars, pacing, achievements, daily rewards and cosmetics lives
here so it can be unit-tested without MongoDB and so the server stays authoritative: the client only
reports *what happened*; this module decides *what it is worth* and whether it is plausible.
"""
from __future__ import annotations

import os
from dataclasses import dataclass
from datetime import date
from typing import Iterable, Optional

MISSION_ID = "m01"

# ----------------------------------------------------------------------------- mission roster
# reward kind -> (coins, xp)
REWARD: dict[str, tuple[int, int]] = {
    "normal": (5, 10), "elite": (15, 25), "miniboss": (50, 120), "boss": (100, 250), "coin": (2, 0),
}
COMPLETION_COINS, COMPLETION_XP = 50, 150

ROSTER: dict[int, dict[str, str]] = {
    1: {**{f"s1-n{i}": "normal" for i in range(1, 6)}, **{f"s1-c{i}": "coin" for i in range(1, 9)}},
    2: {**{f"s2-n{i}": "normal" for i in range(1, 6)}, **{f"s2-e{i}": "elite" for i in range(1, 3)},
        **{f"s2-c{i}": "coin" for i in range(1, 9)}},
    3: {"s3-mb": "miniboss", **{f"s3-c{i}": "coin" for i in range(1, 5)}},
    4: {"s4-boss": "boss"},
}
STAGE_NAMES = {1: "City Defense", 2: "Alien Attack", 3: "Mini-Boss: Commander Vexar", 4: "Final Boss: The Ravager"}

# Server-measured minimum seconds for a legitimate clear of each stage (a fast, skilled player
# is comfortably above these). LD_PACE_SCALE lets the test-suite shrink them; production uses 1.0.
STAGE_MIN_SECONDS = {1: 18, 2: 24, 3: 12, 4: 20}
# Seconds per required kill and per coin, used for partial (defeat) reports.
SECONDS_PER_KILL, SECONDS_PER_COIN = 2.0, 0.4
# Star targets per stage: (par seconds, max hits taken).
STAR_PAR = {1: (100, 3), 2: (140, 5), 3: (80, 4), 4: (130, 5)}

# Gameplay coins (missions + arena) earned per UTC day are capped so no automated loop can farm
# an unbounded balance. Daily rewards, achievements and level-ups are not counted.
DAILY_GAMEPLAY_COIN_CAP = 2500

XP_PER_LEVEL = 500
LEVEL_UP_COINS = 100  # x new level

# ----------------------------------------------------------------------------- survival arena
ARENA_MIN_SECONDS_PER_WAVE = 7
ARENA_MAX_KILLS_PER_WAVE = 12
ARENA_COINS_PER_WAVE, ARENA_XP_PER_WAVE = 12, 25
ARENA_MAX_WAVES = 200


def pace_scale() -> float:
    try:
        return max(0.0, float(os.environ.get("LD_PACE_SCALE", "1")))
    except ValueError:
        return 1.0


def required_ids(stage: int) -> set[str]:
    return {i for i, k in ROSTER[stage].items() if k != "coin"}


def min_seconds_for(stage: int, ids: Iterable[str], cleared: bool) -> float:
    ids = list(ids)
    kills = sum(1 for i in ids if ROSTER[stage].get(i) not in (None, "coin"))
    coins = sum(1 for i in ids if ROSTER[stage].get(i) == "coin")
    pace = kills * SECONDS_PER_KILL + coins * SECONDS_PER_COIN
    base = STAGE_MIN_SECONDS[stage] if cleared else 0
    return max(base, pace) * pace_scale()


def reward_for(stage: int, ident: str) -> tuple[int, int]:
    return REWARD[ROSTER[stage][ident]]


def stars_for(stage: int, elapsed_s: float, hits_taken: int) -> int:
    par_s, par_hits = STAR_PAR[stage]
    stars = 1
    if elapsed_s <= par_s:
        stars += 1
    if hits_taken <= par_hits:
        stars += 1
    return stars


def level_for(xp: int) -> dict:
    level = xp // XP_PER_LEVEL + 1
    return {"level": level, "xp_in_level": xp % XP_PER_LEVEL, "xp_per_level": XP_PER_LEVEL}


def arena_plausible(waves: int, kills: int, elapsed_s: float) -> Optional[str]:
    if waves < 0 or kills < 0 or waves > ARENA_MAX_WAVES:
        return "Invalid arena result"
    if kills > max(1, waves + 1) * ARENA_MAX_KILLS_PER_WAVE:
        return "Arena result is not plausible"
    if waves * ARENA_MIN_SECONDS_PER_WAVE * pace_scale() > elapsed_s + 0.5:
        return "Arena result arrived too quickly"
    return None


# ----------------------------------------------------------------------------- daily rewards
# A gentle 7-day ladder. Missing a day never resets progress: the next claim simply continues.
DAILY_LADDER = [50, 75, 100, 125, 150, 200, 300]


def daily_state(claims: int, last_claim: Optional[str], today: date) -> dict:
    available = last_claim != today.isoformat()
    idx = claims % len(DAILY_LADDER)
    return {
        "available": available,
        "day": idx + 1,
        "reward": DAILY_LADDER[idx],
        "ladder": DAILY_LADDER,
        "claims": claims,
    }


# ----------------------------------------------------------------------------- cosmetics
@dataclass(frozen=True)
class Suit:
    id: str
    name: str
    tagline: str
    price: int  # 0 = free; -1 = unlocked by achievement only; -2 = store exclusive (in-app purchase)
    palette: dict
    unlock: Optional[str] = None  # achievement id
    product: Optional[str] = None  # store product id for price -2


def _pal(armor, dark, trim, glow, visor, cape, cape_in):
    return {"armor": armor, "dark": dark, "trim": trim, "glow": glow, "skin": armor, "visor": visor,
            "cape": cape, "capeIn": cape_in}


SUITS: list[Suit] = [
    Suit("classic", "Titan Prime", "The original blue-and-gold guardian armor.", 0,
         _pal("#2458e0", "#163a9c", "#f6c64a", "#5ff4ff", "#7ffbff", "#1c2058", "#3a2a8c")),
    Suit("crimson", "Crimson Fury", "Forged in the fires of the first counterattack.", 400,
         _pal("#c8202e", "#7a1020", "#ffd35a", "#ff8a3d", "#ffe08a", "#3a0a14", "#7a1424")),
    Suit("shadow", "Shadow Ops", "Stealth plating for night missions over Metro City.", 800,
         _pal("#2e2f3a", "#16171f", "#00f0ff", "#00f0ff", "#00f0ff", "#0b0c12", "#1e2030")),
    Suit("solar", "Solar Flare", "Channels raw sunlight into every punch.", 1200,
         _pal("#ff9a1f", "#c4560a", "#fff3a0", "#ffe14a", "#fff7c2", "#5a1e00", "#a8400a")),
    Suit("emerald", "Emerald Guardian", "Bio-armor grown from a fallen alien core.", 1600,
         _pal("#17a35a", "#0b5e33", "#d9ff5a", "#7dffb0", "#c8ffe0", "#06301b", "#0f5a35")),
    Suit("aurora", "Aurora Legend", "Awarded only to heroes with a perfect 3-star mission.", -1,
         _pal("#b04dff", "#5e1ea8", "#7dfff4", "#ff7df0", "#e2c2ff", "#250a4a", "#5a1e9a"), unlock="perfectionist"),
    Suit("void", "Void Walker", "Worn by champions who conquered wave 15 of the Arena.", -1,
         _pal("#101018", "#05050a", "#e6007a", "#ff2d9a", "#ff6ac0", "#000000", "#2a0018"), unlock="arena_legend"),
    Suit("nebula", "Nebula Sovereign", "Store-exclusive cosmic plate with a living starlight core.", -2,
         _pal("#1d2a6e", "#0b1030", "#e9e3ff", "#ff9df5", "#fff0ff", "#0a0420", "#7a4dff"), product="suit_nebula"),
]
SUIT_BY_ID = {s.id: s for s in SUITS}


# ----------------------------------------------------------------------------- achievements
@dataclass(frozen=True)
class Achievement:
    id: str
    name: str
    desc: str
    coins: int
    icon: str


ACHIEVEMENTS: list[Achievement] = [
    Achievement("first_blood", "First Strike", "Defeat your first alien invader.", 25, "sword"),
    Achievement("city_defender", "City Defender", "Clear Stage 1: City Defense.", 50, "city"),
    Achievement("vexar_slayer", "Vexar Slayer", "Defeat Commander Vexar.", 100, "skull"),
    Achievement("savior", "Savior of Metro City", "Destroy The Ravager and complete Mission 01.", 200, "trophy"),
    Achievement("star_collector", "Star Collector", "Earn 6 stars across the mission.", 100, "star"),
    Achievement("perfectionist", "Perfectionist", "Earn 3 stars on every stage. Unlocks the Aurora Legend suit.", 300, "star-circle"),
    Achievement("centurion", "Centurion", "Defeat 100 invaders in total.", 150, "account-group"),
    Achievement("arena_rookie", "Arena Rookie", "Survive 5 waves in the Survival Arena.", 100, "shield-sword"),
    Achievement("arena_legend", "Arena Legend", "Survive 15 waves in the Survival Arena. Unlocks the Void Walker suit.", 300, "crown"),
    Achievement("loyal_hero", "Loyal Hero", "Claim 7 daily supply drops.", 150, "gift"),
    Achievement("veteran", "Veteran", "Reach hero level 5.", 200, "medal"),
    Achievement("fashionista", "Style Icon", "Own 3 hero suits.", 100, "tshirt-crew"),
]
ACH_BY_ID = {a.id: a for a in ACHIEVEMENTS}


def earned_achievements(u: dict) -> set[str]:
    """Which achievements the given user document qualifies for (server-known state only)."""
    stars = u.get("stage_stars") or {}
    total_stars = sum(int(v) for v in stars.values())
    unlocked = int(u.get("unlocked_stage", 1))
    completed = MISSION_ID in (u.get("missions_completed") or [])
    cleared = 4 if completed else unlocked - 1
    kills = int(u.get("kills_total", 0))
    wave = int(u.get("best_wave", 0))
    out = set()
    if kills >= 1:
        out.add("first_blood")
    if cleared >= 1:
        out.add("city_defender")
    if cleared >= 3:
        out.add("vexar_slayer")
    if completed:
        out.add("savior")
    if total_stars >= 6:
        out.add("star_collector")
    if all(int(stars.get(str(s), 0)) >= 3 for s in range(1, 5)):
        out.add("perfectionist")
    if kills >= 100:
        out.add("centurion")
    if wave >= 5:
        out.add("arena_rookie")
    if wave >= 15:
        out.add("arena_legend")
    if int(u.get("daily_claims", 0)) >= 7:
        out.add("loyal_hero")
    if level_for(int(u.get("xp", 0)))["level"] >= 5:
        out.add("veteran")
    if len(set(u.get("suits_owned") or []) | {"classic"}) >= 3:
        out.add("fashionista")
    return out


# ----------------------------------------------------------------------------- store & ads
@dataclass(frozen=True)
class Product:
    id: str
    name: str
    desc: str
    consumable: bool
    coins: int = 0
    suit: Optional[str] = None
    no_ads: bool = False
    badge: str = ""


PRODUCTS: list[Product] = [
    Product("coins_small", "Coin Pouch", "1,200 coins for the Armory.", True, coins=1200),
    Product("coins_medium", "Coin Chest", "3,500 coins – 15% extra value.", True, coins=3500, badge="POPULAR"),
    Product("coins_large", "Coin Vault", "9,000 coins – 30% extra value.", True, coins=9000, badge="BEST VALUE"),
    Product("starter_pack", "Starter Pack", "2,500 coins + the Solar Flare suit. One per account.", False,
            coins=2500, suit="solar", badge="ONE-TIME"),
    Product("suit_nebula", "Nebula Sovereign Suit", "Store-exclusive cosmic armor for Titan Prime.", False, suit="nebula"),
    Product("remove_ads", "Remove Ads", "No more ads between missions. Bonus videos stay optional.", False, no_ads=True),
]
PRODUCT_BY_ID = {p.id: p for p in PRODUCTS}

# Rewarded ads: optional videos for bonus coins. Values are bounded so ads never replace play.
AD_DAILY_CAP = 8            # rewarded claims per user per day (all placements)
AD_DOUBLE_MAX = 400         # most coins one "double my reward" video can add
AD_FREE_COINS = 60          # "free coins" video in the Store
AD_FREE_DAILY = 3           # of which at most this many are free-coin videos
AD_SPIN_DAILY = 2           # extra Lucky Spins unlocked by a rewarded video, per day
AD_PLACEMENTS = ("double", "coins", "spin")


# ----------------------------------------------------------------------------- lucky spin
# One free spin per UTC day, plus AD_SPIN_DAILY extra spins earned by watching a video.
# The server always picks the prize; the client only animates the wheel to the index it is told.
@dataclass(frozen=True)
class SpinSegment:
    coins: int
    weight: int
    label: str


SPIN_WHEEL: list[SpinSegment] = [
    SpinSegment(25, 30, "25"),
    SpinSegment(150, 8, "150"),
    SpinSegment(50, 25, "50"),
    SpinSegment(500, 3, "500"),
    SpinSegment(75, 15, "75"),
    SpinSegment(250, 5, "250"),
    SpinSegment(100, 12, "100"),
    SpinSegment(1000, 2, "JACKPOT"),
]


def spin_pick(rand: float) -> int:
    """Index of the wheel segment for a uniform random number in [0, 1)."""
    total = sum(s.weight for s in SPIN_WHEEL)
    point = min(max(rand, 0.0), 0.999999) * total
    for i, seg in enumerate(SPIN_WHEEL):
        point -= seg.weight
        if point < 0:
            return i
    return len(SPIN_WHEEL) - 1


def spin_expected_value() -> float:
    total = sum(s.weight for s in SPIN_WHEEL)
    return sum(s.coins * s.weight for s in SPIN_WHEEL) / total


# ----------------------------------------------------------------------------- challenges
# Daily and weekly challenges ("missions" on the challenge board). Progress counters are kept
# per period by the server from what it already validated (run reports, arena results, claims),
# so a challenge can never be completed by a client claim alone.
#
# Metrics:  kills · elites · bosses · stage_clears · three_stars · runs · arena_waves (sum)
#           arena_best (max in one run) · gameplay_coins · daily_claims · spins · dailies_done
@dataclass(frozen=True)
class Challenge:
    id: str
    name: str
    desc: str
    metric: str
    target: int
    coins: int
    xp: int
    icon: str
    needs_arena: bool = False


DAILY_CHALLENGES: list[Challenge] = [
    Challenge("d_kills", "Street Sweeper", "Defeat 25 invaders.", "kills", 25, 80, 40, "sword"),
    Challenge("d_clears", "Hold the Line", "Clear 2 stages.", "stage_clears", 2, 100, 50, "flag-checkered"),
    Challenge("d_stars", "Flawless", "Earn a 3-star rating on any stage.", "three_stars", 1, 120, 60, "star-circle"),
    Challenge("d_runs", "Back in Action", "Play 3 missions or arena runs.", "runs", 3, 60, 30, "play-circle"),
    Challenge("d_coins", "Treasure Hunter", "Earn 150 coins in battle.", "gameplay_coins", 150, 80, 40, "circle-multiple"),
    Challenge("d_elites", "Brute Force", "Defeat 2 elite brutes.", "elites", 2, 90, 45, "arm-flex"),
    Challenge("d_boss", "Giant Slayer", "Defeat Commander Vexar or The Ravager.", "bosses", 1, 150, 80, "skull"),
    Challenge("d_spin", "Feeling Lucky", "Spin the Lucky Wheel.", "spins", 1, 30, 15, "ferris-wheel"),
    Challenge("d_arena", "Arena Survivor", "Survive 5 waves in one Arena run.", "arena_best", 5, 120, 60, "shield-sword", True),
    Challenge("d_waves", "Wave Breaker", "Survive 8 Arena waves in total.", "arena_waves", 8, 100, 50, "waves", True),
]
WEEKLY_CHALLENGES: list[Challenge] = [
    Challenge("w_kills", "Invasion Breaker", "Defeat 250 invaders this week.", "kills", 250, 400, 200, "account-group"),
    Challenge("w_clears", "City Guardian", "Clear 12 stages this week.", "stage_clears", 12, 450, 220, "city"),
    Challenge("w_stars", "Star Hunter", "Earn 3 stars on 5 stages this week.", "three_stars", 5, 400, 200, "star-shooting"),
    Challenge("w_arena", "Arena Champion", "Survive 40 Arena waves this week.", "arena_waves", 40, 450, 220, "crown", True),
    Challenge("w_dailies", "Dedicated Hero", "Complete 12 daily challenges this week.", "dailies_done", 12, 600, 300, "calendar-check"),
    Challenge("w_login", "Loyal Defender", "Claim 5 supply drops this week.", "daily_claims", 5, 250, 120, "gift"),
]
CHALLENGE_BY_ID = {c.id: c for c in DAILY_CHALLENGES + WEEKLY_CHALLENGES}
DAILY_PICK = 3                 # daily challenges offered each day
DAILY_SWEEP_COINS = 150        # bonus chest for finishing all of today's daily challenges
DAILY_SWEEP_XP = 75
MAX_METRICS = {"arena_best"}   # metrics that keep the best value instead of a running total


def day_key(d: date) -> str:
    return d.isoformat()


def week_key(d: date) -> str:
    y, w, _ = d.isocalendar()
    return f"{y}-W{w:02d}"


def _stable_hash(text: str) -> int:
    import hashlib
    return int(hashlib.sha256(text.encode()).hexdigest()[:12], 16)


def daily_challenges_for(user_id: str, d: date, arena_open: bool) -> list[Challenge]:
    """A per-player, per-day rotation of DAILY_PICK challenges (stable for the whole day)."""
    pool = [c for c in DAILY_CHALLENGES if arena_open or not c.needs_arena]
    ranked = sorted(pool, key=lambda c: _stable_hash(f"{user_id}:{d.isoformat()}:{c.id}"))
    return ranked[:DAILY_PICK]


def weekly_challenges_for(arena_open: bool) -> list[Challenge]:
    return [c for c in WEEKLY_CHALLENGES if arena_open or not c.needs_arena]
