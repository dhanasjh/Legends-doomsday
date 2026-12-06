# Game Feature Inventory

**Audit date:** 2026-12-05  
**Project:** Legends: Doomsday — Emergent/Expo + Phaser Mission 01  
**Evidence rule:** “Implemented” means that relevant source or UI was found.
It does not mean the feature was run successfully. No live gameplay or Android
device test was performed.

## Status key

- **WORKING** — tested successfully in this audit.
- **PARTIAL** — a limited portion is present/available; important behavior is
  missing or disabled.
- **UI ONLY** — visible UI exists without the underlying capability.
- **BROKEN** — an expected operation currently fails or is explicitly
  unavailable.
- **NOT IMPLEMENTED** — no implementation was found.
- **NOT VERIFIED** — source exists or behavior is plausible, but it was not
  safely exercised in this environment.

## Architecture and entry points

| Layer | Main entry points | Responsibility |
|---|---|---|
| Expo app | `frontend/app/_layout.tsx`, `frontend/app/index.tsx` | Root providers, auth gate, landscape lock, splash routing. |
| Menus/account | `frontend/app/login.tsx`, `home.tsx`, `missions.tsx`, `settings.tsx`, `wallet.tsx` | Login/register, dashboard, stage selection, settings, wallet UI. |
| Game host | `frontend/app/game.tsx`, `frontend/src/components/GameView.tsx`, `GameView.web.tsx` | Starts a run, embeds remote Phaser game, translates JSON bridge messages. |
| API/auth/storage | `frontend/src/api.ts`, `auth.tsx`, `utils/storage/*` | Fetch wrapper, JWT session, native secure storage and web storage adapter. |
| Backend | `backend/server.py` | FastAPI routes, JWT/bcrypt auth, MongoDB models, mission roster, static game hosting. |
| Game runtime | `backend/static/game/index.html`, `game.js`, `art.js`, `phaser.min.js` | HTML shell, gameplay/scenes/controls/bridge, procedural character and effect textures, vendored Phaser runtime. |
| Tests/config | `backend/tests/test_doomsday_api.py`, `backend/pytest.ini`, `frontend/package.json`, `frontend/app.json` | Integration-test source, test runner configuration, app/dependency/build metadata. |

## Feature inventory

Source paths below are relative to the repository root. Statuses describe
current evidence, including the current API behavior (mission report requests
return HTTP 503).

| Feature | Source file(s) | Implemented? | Functional status | Evidence | Priority |
|---|---|---:|---|---|---|
| **A. Main menu — Title/splash** | `frontend/app/index.tsx`, `backend/static/game/game.js` | Yes | NOT VERIFIED | Expo splash uses a background and title animation, then routes after 2.2 seconds; game has a separate opening cinematic. Splash text advertises “Six Chapters” while only Mission 01 is present. | P1 |
| Start Game | `frontend/app/home.tsx`, `frontend/app/game.tsx` | Yes | NOT VERIFIED | PLAY navigates to stage 1; host calls `/runs/start` and initializes the embedded game. Requires working API/game host configuration. | P0 |
| Continue Game | `frontend/app/home.tsx` | Partial | PARTIAL | Button appears only for a server-unlocked, incomplete stage. Current report endpoint does not unlock stages, so a new account cannot earn a continue state. | P0 |
| Hero selection | `frontend/app/home.tsx` | No | UI ONLY | “SELECTED HERO / TITAN PRIME” is a fixed label; no selector, roster, or persisted selection exists. | P2 |
| Mission/stage selection | `frontend/app/missions.tsx`, `backend/server.py` | Yes | PARTIAL | Four stage cards read `/missions`; locked cards are disabled. New stage clears cannot be persisted while reports return 503. Runtime not tested. | P0 |
| Settings | `frontend/app/settings.tsx`, `frontend/src/settings.ts` | Partial | NOT VERIFIED | Sound and haptics switches write local settings; logout clears the token. No gameplay, account, privacy, difficulty, or accessibility settings. | P1 |
| Profile | `frontend/app/home.tsx`, `backend/server.py` | Partial | PARTIAL | Name, level, XP, energy, coins, and selected hero are displayed from profile data; no profile editor or separate profile screen. API not exercised. | P1 |
| **B. Hero — Titan Prime appearance** | `backend/static/game/art.js` | Yes | NOT VERIFIED | Procedural canvas rig uses blue/gold armor, cyan glow, visor and cape; not an imported sprite atlas. | P1 |
| Idle animation | `art.js`, `game.js` | Yes | NOT VERIFIED | Pose frames and Phaser animation registration are present. | P1 |
| Walk/run | `art.js`, `game.js` | Yes | NOT VERIFIED | Separate poses and movement thresholds are present. | P1 |
| Jump/double jump | `art.js`, `game.js` | Yes | NOT VERIFIED | Two jump impulses/counters and separate jump poses are present. | P0 |
| Punch combinations | `art.js`, `game.js` | Yes | NOT VERIFIED | Three punch states, combo window, damage and combo multiplier are present. | P0 |
| Heavy attack | `art.js`, `game.js` | Yes | NOT VERIFIED | Cooldown, delayed melee hit, knockback, camera feedback and hit-stop are present. | P0 |
| Energy blast | `art.js`, `game.js` | Yes | NOT VERIFIED | Special attack consumes energy and creates a projectile. | P0 |
| Dodge | `art.js`, `game.js` | Yes | NOT VERIFIED | Cooldown, energy cost, dash and short invulnerability window are present. | P0 |
| Damage/hit reactions | `art.js`, `game.js` | Yes | NOT VERIFIED | Hero damage, hurt pose, knockback, flashing, camera shake, and defeat transition are present. | P0 |
| Victory/defeat | `art.js`, `game.js` | Yes | PARTIAL | Local panels/sequences exist. Victory report cannot sync; defeat report failures are caught and not shown as a clear server error. | P0 |
| Health/energy | `game.js` | Yes | NOT VERIFIED | Local 100-point health/energy state, HUD bars and energy regeneration are present; state resets when a new Main scene starts. | P0 |
| **C. Combat — Enemy/body collision** | `game.js` | Yes | NOT VERIFIED | Arcade Physics handles ground/platform bodies; melee, projectile, boss, hazard and pickup contacts also use manual rectangle/distance checks. | P0 |
| Attack detection | `game.js` | Yes | NOT VERIFIED | Delayed melee rectangles and projectile overlap checks are present. Hitbox parity/edge cases were not tested. | P0 |
| Damage calculation | `game.js`, `art.js` | Yes | NOT VERIFIED | Fixed attack/enemy values, combo multiplier, guard mitigation and Ravager core multiplier are in code. | P0 |
| Enemy health | `game.js` | Yes | NOT VERIFIED | Enemy and boss HP values/bars are present. | P0 |
| Enemy defeat | `game.js` | Yes | NOT VERIFIED | Death state, effects, kill count, wave counters and local reward-pending updates are present. | P0 |
| Boss attacks | `game.js` | Yes | NOT VERIFIED | Vexar dash, plasma and slam patterns; Ravager projectile, missile and laser patterns are present. | P0 |
| Player damage | `game.js` | Yes | NOT VERIFIED | Enemy attacks, projectiles, beams, debris and fire can reduce local HP. | P0 |
| Cooldowns | `game.js` | Yes | NOT VERIFIED | Heavy, special, dodge and enemy attack timers are present. | P1 |
| Combat feedback | `game.js` | Yes | NOT VERIFIED | Damage text, hit flash, particles, camera shake, hit-stop, haptics and synthesized SFX are present in source. | P1 |
| **D. Enemies — Spawning/waves** | `game.js` | Yes | NOT VERIFIED | Stage triggers create scripted enemy waves and lock camera/world bounds until defeated. | P0 |
| Movement | `game.js` | Yes | NOT VERIFIED | Soldier/brute approach behavior and gunner spacing behavior are implemented. | P0 |
| Attack behavior | `game.js` | Yes | NOT VERIFIED | Melee wind-up/recovery, ranged aim/fire, guarded charge and boss state machines are present. | P0 |
| Enemy health/defeat | `game.js`, `art.js` | Yes | NOT VERIFIED | Per-kind HP and health-bar logic, hurt/death animations are present. | P0 |
| Different enemy types | `game.js`, `art.js` | Yes | NOT VERIFIED | Soldier, gunner, guarded brute, summoned drone, Commander Vexar and Ravager are represented. | P1 |
| Difficulty progression | `game.js` | Partial | NOT VERIFIED | More complex enemies/hazards and boss phases occur later; no selectable difficulty or measured balance curve. | P1 |
| **E. Mission — Mission 01** | `game.js`, `backend/server.py` | Yes | NOT VERIFIED | “The First Invasion” spans four coded stages. Full playthrough not run. | P0 |
| City Defense | `game.js` | Yes | NOT VERIFIED | Tutorial, soldier waves, two civilians, pickups and stage-clear trigger are present. | P0 |
| Civilian rescue | `game.js`, `art.js` | Partial | NOT VERIFIED | Scripted animation/message increments a local count; no branching, failure state, persistent rescue record or reward. | P2 |
| Alien Attack | `game.js` | Yes | NOT VERIFIED | Gunner/brute waves, coins, fire and falling debris are present. | P0 |
| Commander Vexar | `game.js`, `art.js` | Yes | NOT VERIFIED | Mini-boss state machine, telegraphs, three attack families and rage threshold are present. | P0 |
| Final boss — The Ravager | `game.js`, `art.js` | Yes | NOT VERIFIED | Composite boss, projectiles, marked missiles, low/high laser, exposed core, drones and final sequence are present. | P0 |
| Stage progression | `game.js`, `frontend/app/game.tsx`, `backend/server.py` | Partial | BROKEN | Client advances locally; backend report handler always returns 503, so stage clears are not saved/unlocked. | P0 |
| Mission completion | `game.js`, `backend/server.py` | Partial | BROKEN | Local victory panel exists, but server report is rejected and profile completion is not persisted. | P0 |
| Restart/replay | `game.js`, `frontend/app/game.tsx` | Partial | NOT VERIFIED | Scene restart reconstructs the stage; replay starts stage 1. Exact gameplay behavior not exercised. | P1 |
| **F. Progression — Coins** | `game.js`, `backend/server.py`, `frontend/app/wallet.tsx` | Partial | BROKEN | Client tracks provisional coins; backend report handler is disabled (503), so new rewards cannot persist. Wallet UI still claims coins are server-verified. | P0 |
| XP/level | `backend/server.py`, `frontend/app/home.tsx` | Partial | BROKEN | Profile/level display and reward code exist, but report writes are disabled; no new XP persists. | P0 |
| Rewards | `game.js`, `backend/server.py` | Partial | BROKEN | Reward roster/local pending display exists; no report is accepted. Do not enable until server verification is implemented. | P0 |
| Hero upgrades | `frontend/app`, `backend/server.py` | No | NOT IMPLEMENTED | No upgrade tree, purchase, ownership, or stat-improvement flow found. | P2 |
| Power unlocks | `frontend/app`, `backend/server.py` | No | NOT IMPLEMENTED | Combat abilities are fixed; no unlock progression is present. | P2 |
| Mission unlocks | `backend/server.py`, `frontend/app/missions.tsx` | Partial | BROKEN | Stage lock/read endpoints exist; the only endpoint that advances unlock state returns 503. | P0 |
| Save/load progress | `backend/server.py`, `game.js` | Partial | PARTIAL | Account profile fields persist through MongoDB; in-stage player/enemy/position state is not saved. New report progression cannot persist. | P0 |
| **G. Mobile — Virtual joystick** | `game.js` | Yes | NOT VERIFIED | Draggable left-side joystick with pointer tracking is coded. Physical responsiveness not measured. | P0 |
| Attack controls | `game.js` | Yes | NOT VERIFIED | Punch, heavy and special buttons are coded; keyboard mappings also exist. | P0 |
| Jump/dodge controls | `game.js` | Yes | NOT VERIFIED | Jump and dodge buttons/pointer states are coded. Multi-touch behavior not tested. | P0 |
| Touch responsiveness | `game.js`, `GameView.tsx` | Partial | NOT VERIFIED | Phaser registers multiple pointers; latency, pointer cancellation and simultaneous input were not tested on a device. | P0 |
| Screen scaling | `game.js`, `app.json` | Partial | NOT VERIFIED | Phaser `Scale.FIT`, bounded logical dimensions and landscape config exist; safe areas, cutouts, and narrow aspect ratios are not tested. | P0 |
| Landscape orientation | `app.json`, `frontend/app/_layout.tsx` | Yes | NOT VERIFIED | App config and runtime lock request landscape; device behavior not verified. | P0 |
| Android performance | `GameView.tsx`, `game.js` | Partial | NOT VERIFIED | Hardware WebView layer and 60-FPS target are requested; no frame-time, memory, thermal or low-tier-device measurement exists. | P0 |
| **H. Backend — Registration/login** | `backend/server.py`, `frontend/app/login.tsx` | Yes | NOT VERIFIED | FastAPI endpoints, bcrypt hashing and login/register UI exist; not run in this audit. | P0 |
| Authentication | `backend/server.py`, `frontend/src/auth.tsx` | Yes | NOT VERIFIED | Seven-day HS256 JWT validation and native secure-token adapter are present. Deployment strength, HTTPS and native token persistence not tested. | P0 |
| User profile | `backend/server.py`, `frontend/app/home.tsx` | Yes | NOT VERIFIED | `/auth/me` returns public profile data; UI displays a subset. | P1 |
| Mission runs | `backend/server.py`, `frontend/app/game.tsx` | Partial | PARTIAL | Start-run route inserts Mongo record; report route checks ownership then returns 503. No live request was made. | P0 |
| Reward validation | `backend/server.py` | Partial | BROKEN | Previous client-claim path has been fail-closed; no server-authoritative gameplay proof or accepted reward flow exists. | P0 |
| Database persistence | `backend/server.py` | Partial | NOT VERIFIED | Mongo collections/index definitions and CRUD source exist; MongoDB service/connection was not exercised. | P0 |
| API error handling | `frontend/src/api.ts`, `frontend/app/game.tsx`, `game.js` | Partial | PARTIAL | API wrapper surfaces HTTP detail; stage queue retries, victory records sync error, defeat report catch suppresses error. Actual request UX not tested. | P0 |
| Security controls | `backend/server.py`, `GameView.tsx`, `frontend/src/utils/storage/*`, `backend/tests/test_doomsday_api.py` | Partial | PARTIAL | Auth/JWT/hash and ownership checks exist. Report endpoint is disabled. CORS is wildcard; no visible rate limiting; WebView origin whitelist is wildcard; QA hooks remain in runtime code; web “secure” token storage uses AsyncStorage. Tests include a fixed test-account login case that must remain test-only. | P0 |
| **I. Audio/visuals — Background music** | `backend/static/game/assets`, `game.js` | No | NOT IMPLEMENTED | No music asset or music playback found. | P2 |
| Combat sounds | `game.js` | Yes | NOT VERIFIED | Web Audio oscillator/noise effects are coded; browser/device audio permission and mix not tested. | P1 |
| Button sounds | `game.js`, `frontend/src/components/ui.tsx` | No | NOT IMPLEMENTED | UI/game buttons initialize audio but no distinct UI click sound is coded. | P2 |
| Particle effects | `game.js`, `art.js` | Yes | NOT VERIFIED | Spark, smoke, fire, rings and explosions are generated in source. | P1 |
| Screen transitions | `game.js`, Expo routes | Yes | NOT VERIFIED | Phaser fades, banners, panels, camera zoom/pan and route transitions are coded. | P1 |
| Character animations | `art.js`, `game.js` | Yes | NOT VERIFIED | Pose sheets and animation definitions are generated at boot; animation behavior not run. | P1 |
| Visual effects | `game.js`, `art.js` | Yes | NOT VERIFIED | Glow, hit flash, telegraphs, shake, parallax, boss bars and victory effects are coded. | P1 |

## Main limitations

- Static code is evidence of implementation intent, not successful play.
- The stored JUnit XML records an earlier 9-test pass; current backend tests
  differ and were not run.
- No gameplay session, live API, database, browser walkthrough, Android
  emulator/device, or release artifact was tested.
- The source includes global QA hooks. They were inspected but not invoked.
