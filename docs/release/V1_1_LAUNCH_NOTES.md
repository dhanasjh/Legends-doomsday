# LEGENDS: DOOMSDAY v1.1.0: "Joy Update" release notes

Date: 2026-12-10 · Supersedes the NO-GO items in `DAY1_RELEASE_READINESS_AUDIT.md` that are marked resolved below.

## What's new for players
| Feature | Details |
|---|---|
| **TITAN NOVA ultimate** | A gold meter fills from hits, kills and bosses. The NOVA button pulses when it's full (keyboard: U). It triggers a slow-mo charge and a screen-wide blast that also clears missiles and bolts. |
| **Combo ranks** | Big pop-ups at x5 NICE!, x10 GREAT!, x20 AWESOME!, x30 TITANIC! and x50 LEGENDARY!. Combos raise damage. |
| **Finisher slow-mo** | The last kill of every wave lands in slow motion with a camera punch. |
| **Heal orbs** | Brutes, arena bosses and every second arena wave drop healing orbs. |
| **3-star ratings** | Each stage: ★ clear, ★ under par time, ★ at most par hits. Best stars are saved server-side and shown in Missions and on Home. |
| **Survival Arena** | Endless escalating waves, unlocked after Stage 1. Commander Vexar returns every 5th wave. Personal best is saved. Pays 12 coins and 25 XP per wave. |
| **Daily supply drop** | A 7-day ladder (50 to 300 coins). Missing a day **never** resets progress. |
| **Trophies** | 12 achievements with coin rewards. Two of them unlock exclusive suits. |
| **Armory** | 7 cosmetic suits (5 bought with coins, 2 trophy-only) are real palette swaps of the procedural Titan Prime art. They give no stat advantage. |
| **Level-up bonus** | Every level grants level × 100 coins, with an in-game celebration. |
| **Original music** | Procedural WebAudio synthwave with calm, combat and boss intensities that follow the action. No audio files. |
| **Settings** | Music toggle, Easy/Normal/Hard (damage taken ×0.6/1/1.4; rewards unchanged), left-handed mirrored controls, reduced screen effects (no shake, flash or slow-mo). |
| **Privacy & deletion** | An in-app Privacy & Fair Play page, and password-confirmed permanent account deletion. |

## Release blockers from the Day-1 audit, and their status
| Blocker | Status |
|---|---|
| Report endpoint disabled (503) / client-trusted rewards | **Resolved with a plausibility contract.** Each run has a server-tracked `next_stage`. Stage order is enforced. Targets must be a subset of the stage roster, and every required enemy must be defeated for a clear. Time per stage is budgeted on the server, counted from run start, so reports queued offline still validate. One atomic claim per stage. Reports are idempotent: a retry returns the stored result. Gameplay coins are capped at 2,500 per UTC day. All coin movement goes through the unique-ref ledger. *Limitation:* a client-side game can never be fully proven. The cap and pacing bound what a scripted client can gain, and coins have no real-money value. |
| QA hooks always on | **Resolved.** `window.__ld.qa` exists only when the game page is opened with `?qa=1`. Rewards stay server-validated either way. |
| Starter or inaccurate copy | **Resolved.** The splash no longer promises "Six Chapters". The wallet and missions copy match the real reward rules. |
| Type-check / lint failures | **Resolved.** `npx tsc --noEmit` and `npx expo lint` both pass. |
| Account deletion / privacy | **Resolved in-app** (`POST /api/auth/delete`, Settings, Privacy screen). A public privacy URL for the store listing is still needed (see below). |
| Login brute force | **Mitigated.** 8 failed logins per IP+email per 10 minutes returns 429 (in-process; use a shared store if you scale horizontally). |
| CORS wildcard | **Configurable** with `CORS_ORIGINS` (comma-separated). It defaults to `*` for development only. |

## Verification performed (2026-12-10)
- `backend`: **21/21 pytest passing** (`.venv/Scripts/python -m pytest -c pytest.ini tests`). Unit tests cover rules, stars, levels, daily, arena plausibility, achievements and the suit catalogue. Live-API tests cover auth, throttling, deletion, rejection of fabricated/early/out-of-order/unknown-target reports, idempotent retry, defeat partial rewards, full mission with a one-time bonus, arena, daily, armory and wallet. The suite starts its own uvicorn on an isolated test database.
- `frontend`: `tsc --noEmit` clean and `expo lint` clean.
- Browser walkthrough at 844×390 landscape: register, home dashboard, daily claim (+50), PLAY (cinematic loads in the iframe; bridge `ready` → `/runs/start` creates the server run), Missions, Armory (7 suits), Trophies (12), Settings.
- Game engine, stepped deterministically: arena waves spawn, the wave-5 Vexar boss appears, TITAN NOVA fires and resets the meter, the arena-over panel appears, offline mode shows "not saved" honestly, the suit palette swap renders, and the left-handed HUD is mirrored. No runtime errors.

## Not done yet (you must do these before a store release)
1. **Physical Android device test** of touch latency, multi-touch, WebView audio autoplay and performance on a mid-range phone.
2. **Package identity and signing:** `android.package` is still `com.emergent.lastalliance.nwwmh9`. Choose your final ID before the first upload, because it can never change afterwards. Then set up an EAS/Gradle build profile and upload-key custody.
3. **Production backend:** HTTPS host, a strong `JWT_SECRET` (≥32 chars), `CORS_ORIGINS`, managed MongoDB with backups, and `LD_PACE_SCALE` unset (it defaults to 1).
4. **Store listing:** a public privacy-policy URL (the text in `app/privacy.tsx` can be reused), Data Safety form (collected: name, email, game progress; no sharing, no ads), IARC content rating (cartoon sci-fi combat), screenshots, feature graphic, and a final icon/splash (the current ones are starter art).
5. The game is served from the backend (`/api/game/`). For offline-first play, consider bundling `backend/static/game` into the app as a local asset.
