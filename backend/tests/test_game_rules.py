from datetime import date

import game_rules as R


def test_required_ids_exclude_coins():
    assert R.required_ids(1) == {f"s1-n{i}" for i in range(1, 6)}
    assert R.required_ids(4) == {"s4-boss"}


def test_min_seconds_uses_stage_floor_and_pace(monkeypatch):
    monkeypatch.setenv("LD_PACE_SCALE", "1")
    assert R.min_seconds_for(1, R.required_ids(1), cleared=True) == R.STAGE_MIN_SECONDS[1]
    assert R.min_seconds_for(1, ["s1-n1", "s1-n2"], cleared=False) == 2 * R.SECONDS_PER_KILL


def test_stars():
    assert R.stars_for(1, 50, 0) == 3
    assert R.stars_for(1, 500, 0) == 2
    assert R.stars_for(1, 500, 99) == 1


def test_levels():
    assert R.level_for(0)["level"] == 1
    assert R.level_for(R.XP_PER_LEVEL * 4)["level"] == 5


def test_daily_ladder_never_resets():
    s = R.daily_state(8, "2026-01-01", date(2026, 3, 1))
    assert s["available"] and s["day"] == 2 and s["reward"] == R.DAILY_LADDER[1]
    assert not R.daily_state(3, "2026-03-01", date(2026, 3, 1))["available"]


def test_arena_plausibility(monkeypatch):
    monkeypatch.setenv("LD_PACE_SCALE", "1")
    assert R.arena_plausible(5, 30, 60) is None
    assert R.arena_plausible(10, 30, 20) is not None
    assert R.arena_plausible(2, 500, 600) is not None


def test_achievements():
    u = {"kills_total": 120, "unlocked_stage": 4, "missions_completed": ["m01"], "best_wave": 16,
         "stage_stars": {"1": 3, "2": 3, "3": 3, "4": 3}, "daily_claims": 7, "xp": 5000, "suits_owned": ["crimson", "shadow"]}
    assert R.earned_achievements(u) == {a.id for a in R.ACHIEVEMENTS}
    assert R.earned_achievements({}) == set()


def test_suit_catalog():
    assert R.SUIT_BY_ID["classic"].price == 0
    for s in R.SUITS:
        assert (s.price == -1) == (s.unlock is not None)
        assert (s.price == -2) == (s.product is not None)
        assert s.unlock is None or s.unlock in R.ACH_BY_ID
        assert s.product is None or R.PRODUCT_BY_ID[s.product].suit == s.id
    for p in R.PRODUCTS:
        assert p.suit is None or p.suit in R.SUIT_BY_ID
        assert p.coins >= 0 and (p.coins or p.suit or p.no_ads)


def test_spin_wheel_weights_and_pick():
    assert R.spin_pick(0.0) == 0 and R.spin_pick(0.999999) == len(R.SPIN_WHEEL) - 1
    seen = {R.spin_pick(i / 1000) for i in range(1000)}
    assert seen == set(range(len(R.SPIN_WHEEL)))
    # the wheel pays around 100 coins on average: generous, but well below a coin pack
    assert 80 <= R.spin_expected_value() <= 130


def test_daily_challenges_rotate_and_respect_arena_lock():
    d1, d2 = date(2026, 12, 13), date(2026, 12, 14)
    a = R.daily_challenges_for("u1", d1, arena_open=True)
    assert len(a) == R.DAILY_PICK and a == R.daily_challenges_for("u1", d1, arena_open=True)  # stable all day
    days = {tuple(c.id for c in R.daily_challenges_for("u1", date(2026, 12, n), True)) for n in range(1, 15)}
    assert len(days) > 3  # rotates
    for n in range(1, 30):
        assert not any(c.needs_arena for c in R.daily_challenges_for("u2", date(2026, 11, n), arena_open=False))
    assert not any(c.needs_arena for c in R.weekly_challenges_for(False))
    assert R.daily_challenges_for("u1", d2, True) is not None


def test_challenge_catalog():
    ids = [c.id for c in R.DAILY_CHALLENGES + R.WEEKLY_CHALLENGES]
    assert len(ids) == len(set(ids))
    metrics = {"kills", "elites", "bosses", "stage_clears", "three_stars", "runs", "arena_waves", "arena_best",
               "gameplay_coins", "daily_claims", "spins", "dailies_done"}
    for c in R.DAILY_CHALLENGES + R.WEEKLY_CHALLENGES:
        assert c.metric in metrics and c.target > 0 and c.coins > 0
    assert R.week_key(date(2026, 12, 13)) == "2026-W50"
