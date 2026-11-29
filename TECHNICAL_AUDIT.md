# LEGENDS: DOOMSDAY — Technical Audit

**Audit date:** 2026-11-25  
**Scope:** Read-only review of the checked-in project snapshot. No source code,
gameplay, dependencies, configuration, or assets were changed. Mission 01 is
preserved exactly as received; this report is the only file added.

## Executive summary

This is a playable Mission 01 MVP built as a landscape Expo/React Native app
with a separately served Phaser 3 game embedded in a native WebView (and a web
iframe). A FastAPI service uses MongoDB for account, run, progress, and coin
ledger data. The core game and UI are implemented; the root README and Expo
README still describe generic starter projects and do not describe the actual
product.

The code snapshot is **not ready for a reproducible local build or Android
release**: it has no Git repository metadata, JavaScript lockfile or installed
frontend dependencies, local environment files, EAS build profiles, or native
Android project. The server requires environment values before it can import.
Existing test artifacts report a passing backend suite and a successful web
playthrough, but neither proves a clean build or native-device readiness for
this snapshot.

The most important product risks are that mission rewards depend on
client-supplied defeat reports, in-production game code exposes QA controls,
and reward-ledger/account updates are not atomic. These are findings, not
changes; reward values and gameplay were not modified.

## 1. Current architecture

```text
Expo Router screens (frontend/app)
  ├─ auth, dashboard, mission selection, wallet, settings
  └─ game screen
       ├─ Android/iOS: react-native-webview
       └─ Web: iframe
             └─ GET {EXPO_PUBLIC_BACKEND_URL}/api/game/
                   ├─ Phaser engine (vendored phaser.min.js)
                   ├─ game.js (scenes, gameplay, controls, bridge)
                   ├─ art.js (runtime procedural sprite/texture generation)
                   └─ backend/static/game/assets (backgrounds and game font)

Frontend API client ── HTTPS/configured backend URL ── FastAPI (/api)
                                                       └─ MongoDB (Motor)
```

- The frontend is a managed Expo app using Expo Router's file-based routes and
  strict TypeScript. `AuthProvider` owns the current profile; TanStack Query is
  used for mission and wallet requests.
- The game runs independently of the React Native renderer. It communicates
  through JSON messages (`ready`, `init`, `report`, `result`, `pause`, `exit`,
  `replay`, `haptic`, and `error`). The host app creates runs and submits game
  reports to the backend.
- FastAPI serves both JSON endpoints and the static game at `/api/game`.
  MongoDB stores users, runs, and transactions. The server defines the
  authoritative mission roster and reward values.
- There is no separate Node service, Postgres database, or native game-engine
  project in this snapshot.

## 2. Complete folder and file structure

```text
.
├── .emergent/
│   ├── emergent.yml
│   ├── stripped_env_names
│   └── markers/
│       ├── .bootstrap-complete
│       └── .restore-complete
├── backend/
│   ├── gen_art.py
│   ├── pytest.ini
│   ├── requirements.txt
│   ├── server.py
│   ├── static/
│   │   └── game/
│   │       ├── art.js
│   │       ├── game.js
│   │       ├── index.html
│   │       ├── phaser.min.js
│   │       └── assets/
│   │           ├── Rajdhani-Bold.ttf
│   │           ├── bg_boss.jpg
│   │           ├── bg_city.jpg
│   │           └── menu_hero.jpg
│   └── tests/
│       └── test_doomsday_api.py
├── frontend/
│   ├── .gitignore
│   ├── .npmrc
│   ├── app.json
│   ├── eslint.config.js
│   ├── metro.config.js
│   ├── package.json
│   ├── README.md
│   ├── tsconfig.json
│   ├── app/
│   │   ├── +html.tsx
│   │   ├── _layout.tsx
│   │   ├── game.tsx
│   │   ├── home.tsx
│   │   ├── index.tsx
│   │   ├── login.tsx
│   │   ├── missions.tsx
│   │   ├── settings.tsx
│   │   └── wallet.tsx
│   ├── assets/
│   │   ├── fonts/
│   │   │   ├── Chivo.ttf
│   │   │   ├── Rajdhani-Bold.ttf
│   │   │   ├── Rajdhani-SemiBold.ttf
│   │   │   └── SpaceMono-Regular.ttf
│   │   └── images/
│   │       ├── adaptive-icon.png
│   │       ├── app-image.png
│   │       ├── bg_boss.jpg
│   │       ├── favicon.png
│   │       ├── icon.png
│   │       ├── menu_hero.jpg
│   │       ├── partial-react-logo.png
│   │       ├── react-logo.png
│   │       ├── react-logo@2x.png
│   │       ├── react-logo@3x.png
│   │       └── splash-image.png
│   ├── constants/
│   │   └── testIds/
│   │       ├── auth.js
│   │       └── index.js
│   ├── scripts/
│   │   ├── cmd-guard.js
│   │   ├── install-guard.sh
│   │   ├── reset-project.js
│   │   ├── sync-shims.sh
│   │   └── cmd-guard/
│   │       ├── matcher.js
│   │       ├── modes.js
│   │       ├── rules.js
│   │       └── vendor/
│   │           └── wildcard-match.js
│   └── src/
│       ├── api.ts
│       ├── auth.tsx
│       ├── query-client.ts
│       ├── settings.ts
│       ├── theme.ts
│       ├── components/
│       │   ├── GameView.tsx
│       │   ├── GameView.web.tsx
│       │   ├── error-boundary.tsx
│       │   └── ui.tsx
│       └── utils/
│           ├── upload.ts
│           └── storage/
│               ├── index.ts
│               ├── index.web.ts
│               └── storage-base.ts
├── memory/
│   ├── .gitkeep
│   └── PRD.md
├── test_reports/
│   ├── .gitkeep
│   ├── iteration_1.json
│   └── pytest/
│       ├── .gitkeep
│       └── pytest_results.xml
├── tests/
│   └── __init__.py
├── .gitconfig
├── .gitignore
├── README.md
├── TEMPLATE.md
├── design_guidelines.json
└── test_result.md
```

No `.git` directory or `frontend/node_modules` directory was present in the
audited workspace. The tree above describes the files that were present; it
does not imply they are tracked by version control.

## 3. Technology stack

| Area | Observed technology |
|---|---|
| Mobile/web client | Expo SDK `58.0.17`, React Native `0.88.0`, React `19.3.0`, TypeScript `6.0.3`, Expo Router `58.0.25` |
| Client libraries | React Query `5.102.8`, React Native WebView `14.0.1`, SecureStore `58.0.2`, AsyncStorage `2.2.0`, Reanimated `4.7.1`, Gesture Handler `3.3.0` |
| Game | Phaser 3 (vendored minified runtime; exact Phaser patch/version is not declared), JavaScript, Arcade Physics |
| Backend | Python, FastAPI `0.110.1`, Uvicorn `0.25.0`, Pydantic v2, PyJWT, bcrypt, Motor `3.7.1`, PyMongo `4.18.2` |
| Persistence | MongoDB collections: `users`, `runs`, `transactions` |
| Build/config | Expo managed app; `app.json`; package manager declares Yarn 1.22.22 |
| Tests | pytest + pytest-xdist backend integration tests; stored web-preview test report |

`frontend/package.json` pins direct JavaScript dependencies but there is no
`yarn.lock` or `package-lock.json`; `backend/requirements.txt` contains a mix
of exact pins and open-ended minimum versions and there is no Python lockfile.
The installed dependency graph therefore cannot be reproduced from the
snapshot alone. Some backend requirements (for example pandas, NumPy, boto3,
and multiple overlapping JWT/auth libraries) are not visibly used by the
runtime paths inspected; confirm whether they are needed before pruning or
upgrading anything.

## 4. Existing feature inventory

### Mission 01 — “The First Invasion”

| Stage | Implemented content | Backend reward roster |
|---|---|---|
| 1 — City Defense | Tutorial, basic soldiers, civilians, coin pickups | 5 normal enemies, 8 coin pickups |
| 2 — Alien Attack | Gunners, elite brutes, fire, falling-debris hazard, coins | 5 normal enemies, 2 elite enemies, 8 coin pickups |
| 3 — Mini-boss | Commander Vexar, boss health bar, post-boss coin pickups | 1 miniboss, 4 coin pickups |
| 4 — Final boss | The Ravager, staged attack patterns and exposed-core damage window | 1 final boss |

Mission progression is represented in client screens and persisted on the
server (`unlocked_stage`, cleared stages, mission completion). Replaying a
completed run is supported. Stage-clear reports are treated as checkpoints;
the game queues a failed checkpoint report for later synchronization. Retry
restarts the current stage scene, rather than restoring the exact position
within that stage.

### Gameplay and rendering

- Titan Prime is procedurally drawn into a canvas sprite sheet at game boot;
  no separate hero image/atlas is required. The source defines 16 animation
  states: idle, walk, run, jump, double jump, fall, land, three punch-combo
  steps, heavy, energy blast, hurt, dodge, victory, and defeat.
- Commander Vexar is a separate procedural character with intro, dash/slash,
  plasma-shot, jump-slam/shockwave, and low-health rage behavior.
- The Ravager is drawn from procedural hull/core/cannon/leg textures. Its
  behavior includes projectile barrages, missile rain, laser sweeps, drone
  summons, an exposed-core damage phase, and a victory sequence.
- Backgrounds are pre-rendered JPGs. City layers, coins, fire, debris, vehicles,
  particles, and several other game textures are drawn/generated in `art.js`.
- Rendering uses a fixed logical height, Phaser `Scale.FIT`, a 60 FPS target,
  hardware-accelerated Android WebView rendering, parallax, particles,
  tweens, screen shake, hit-stop, and synthesized Web Audio effects.
- Movement, attacks, hazards, enemy attacks, projectiles, and pickups use a
  mixture of Arcade Physics bodies and explicit rectangle/position overlap
  tests. Enemy wave progression is trigger-based.

### Touch, menus, and player features

- The game HUD has a drag joystick and tap buttons for punch, jump, heavy,
  special, dodge, and pause; keyboard controls also exist for browser testing.
- The host handles Android back as a pause/back action and pauses when the app
  becomes inactive. Haptics and sound have persisted settings.
- Expo screens provide splash, registration/login, dashboard, stage selection,
  wallet/transaction history, settings, and logout.
- Email/password authentication returns a seven-day signed JWT. Native token
  storage uses Expo SecureStore; the web implementation falls back to
  AsyncStorage.

### Coins and XP (documented, not changed)

The server is the balance authority. Per-item rewards in `server.py` are:
normal enemy **5 coins / 10 XP**, elite **15 / 25**, miniboss **50 / 120**,
final boss **100 / 250**, coin pickup **2 / 0**. First mission completion
grants **50 coins / 150 XP** once. The client displays provisional pending
coins, then reconciles its profile and rewards with the server. Transactions
are shown in the wallet; no store, transfer, or coin-spending flow is
implemented in this MVP.

## 5. Backend and database requirements

- Required at process import/startup: `MONGO_URL`, `DB_NAME`, and `JWT_SECRET`.
  `backend/.env` is absent from the snapshot (and env files are ignored), so
  the backend cannot be started from this workspace without deployment/local
  configuration.
- MongoDB must be reachable at `MONGO_URL`. The app creates indexes for
  unique user email, user/run chronology, and unique transaction reference.
  Index creation is launched asynchronously at startup.
- Data model: users hold credentials/profile/progress; runs hold mission
  stage, cleared stages, and rewarded IDs; transactions are the coin/XP
  ledger. The wallet endpoint returns the latest 50 transactions.
- API routes include registration/login/profile, mission state, run start,
  run report, and wallet. Static game files are served under `/api/game`.
- `EXPO_PUBLIC_BACKEND_URL` must be set at frontend bundle time to a reachable
  absolute backend base URL. It is absent from this workspace. The mobile
  game cannot rely on a local `localhost` backend when installed on a device.
- `backend/gen_art.py` is a one-off asset-generation tool that calls
  `emergentintegrations` using `EMERGENT_LLM_KEY` and a Gemini image model.
  This external provider/key is not required by normal game runtime; the
  generated backgrounds used by the game are already present as JPGs. The
  generator writes PNGs while the game currently references JPGs, so running
  it does not automatically replace the runtime backgrounds.

## 6. Security assessment

This is a source review, not a penetration test or deployment review.

### High priority

1. **Client reports are not proof of gameplay.** `/runs/{id}/report` checks
   the authenticated run, stage, roster IDs, and a minimum elapsed time, but
   accepts a list of defeated IDs supplied by the client. A modified client
   can claim valid enemies/pickups and complete stages without actually
   playing them. This directly affects coin and XP integrity. The backend
   makes rewards idempotent by run/item and unique transaction reference, but
   that does not make the reported events trustworthy.
2. **QA controls are shipped in game code.** `game.js` sets
   `window.__ld.qa` with `killAll`, `heal`, and `teleport` helpers. They are
   accessible in the delivered game runtime and can manipulate client-side
   gameplay. This compounds the client-report trust issue. Confirm whether
   these are intended to remain in production.
3. **Required secret/configuration is deployment-dependent.** `JWT_SECRET` is
   read directly from the environment, with no development default (good for
   avoiding a committed secret), but there is no supplied secret-management
   or deployment configuration. Production must use a strong unique secret,
   HTTPS, protected MongoDB credentials/networking, and backups; never add
   values to source control.

### Medium priority

- **Reward state is not transactionally atomic.** `grant()` inserts a unique
  ledger row before incrementing the user's coins/XP. A process/database
  failure between those operations can leave a transaction recorded without
  the corresponding balance update. Mission completion is marked before its
  completion-bonus grant, which can similarly leave a completed mission with
  no bonus if the grant fails. Review reconciliation/atomicity before a
  production economy launch.
- **Broad CORS and WebView trust surface.** The API allows all origins. The
  native game WebView uses JavaScript and `originWhitelist={["*"]}`; the bridge
  accepts messages identified by a `__ld` marker rather than validating a
  trusted origin. Restrict navigable origins and validate bridge message
  shape/type and run ownership at the boundary.
- **No authentication abuse controls are visible.** Registration/login have
  no rate limits or lockout controls. Password minimum is six characters.
  Tokens last seven days and have no server-side revocation/refresh flow.
- **Token write result is ignored.** `finish()` does not check the boolean
  from `secureSet`; a native secure-storage failure can show a logged-in UI
  until the app restarts, then requests will lack the token. On web, the
  secure-storage abstraction uses ordinary AsyncStorage, which is not
  equivalent to native Keychain/Keystore protection.
- **Diagnostics are suppressed.** The root layout calls
  `LogBox.ignoreAllLogs(true)`, potentially hiding native integration warnings
  during QA.

**Credential hygiene issue:** `test_result.md` contains plaintext
test-account identifiers/passwords. Treat those test credentials as exposed,
rotate/remove them where the test environment still exists, and verify they
cannot authenticate against production. No production secret values were
present in the inspected source; environment files are ignored and were not
present in the workspace.

## 7. Android build readiness

**Status: not build-verified; no APK/AAB can be produced reproducibly from
this snapshot as-is.**

Present:

- Expo managed configuration names the app `Legends: Doomsday`, sets
  landscape orientation, Android package
  `com.emergent.lastalliance.nwwmh9`, adaptive icon, splash image, and required
  Expo plugins.
- `react-native-webview`, SecureStore, screen orientation, haptics, and other
  app dependencies are declared. Android game rendering is set to hardware
  acceleration in the WebView.
- The config-referenced icon, adaptive icon, splash, and favicon files exist.
  The game backgrounds/font and the Phaser runtime are present under
  `backend/static/game`.

Missing/unverified:

- No `eas.json`, Android Gradle project, `android/` directory, signing
  configuration, CI workflow, or release profile is included. This is a
  managed Expo project, so native directories may be generated by a build
  service, but that path is not configured in the snapshot.
- No local `.env`, MongoDB service/deployment config, or backend URL is
  provided. Without these, registration, missions, rewards, and game loading
  cannot be exercised end-to-end.
- No JavaScript lockfile or installed `node_modules`; no dependency install,
  Expo config validation, TypeScript check, Expo Doctor, EAS build, APK/AAB
  build, or physical Android-device test was run during this audit.
- Confirm generated Android `minSdk`/`targetSdk`, WebView behavior, secure
  storage, orientation, lifecycle recovery, network/TLS configuration, and
  performance on representative low-/mid-range devices before release.

## 8. Bugs, missing items, and technical debt

### Confirmed readiness gaps

- The workspace is not a Git repository (`.git` is absent). Therefore there is
  no local commit history/branch/remote or versioned backup visible here.
- `frontend/.env` and `backend/.env` are absent; frontend API base URL and
  backend Mongo/JWT configuration are required.
- No frontend lockfile, Python lockfile, or installed frontend dependencies
  are present. Dependency resolution/build reproducibility is not established.
- Root `README.md` calls this a starter skeleton with no app-specific features;
  `frontend/README.md` is also the default Expo starter guide. Both conflict
  with the implemented game. `TEMPLATE.md` documents Emergent pod services and
  says EAS config is managed/not to be created, but those services/config are
  not part of this local tree.
- Frontend automated test source is not present in the tree. The stored
  `iteration_1.json` is a narrative report, not a runnable test suite.

### Findings to reproduce/fix before release

- **Checkpoint/report resilience:** the game advances locally after a
  stage-clear event and queues failed server reports for later. The server
  only unlocks the next stage after accepting the prior report. A persistent
  rejection or a prolonged network outage can therefore leave client/server
  stage state out of sync and cause later reports (including victory) to fail.
  The stored `test_result.md` also records this cascading-report failure mode.
  Exercise recovery and reconcile queued reports before release.
- **Mid-stage recovery:** stage checkpoints are server reports, but a reload
  or WebView renderer restart creates a new run when the game sends `ready`.
  In-progress position/health/enemy state is not persisted; the UI's
  “checkpoint” refers to stage/report progress, not full state restoration.
- **Web error handling:** the iframe implementation defines an `onError`
  callback, but browsers do not reliably fire iframe `error` for network and
  HTTP failures. Verify that web preview failures surface clearly; native
  WebView has explicit HTTP/error callbacks.
- **Game module size:** `game.js` is approximately 1,100 lines and combines
  game state, scenes, combat, AI, controls, bridge, rendering, and reports.
  This is maintainability risk, not a reason to rewrite the delivered game
  during the audit.
- **Unpinned Phaser artifact:** Phaser is vendored as a ~1.18 MB minified file
  and is not declared as a package dependency. The exact upstream version and
  license/provenance are not recorded in the source manifest.
- **Oversized/duplicate assets:** front-end and backend each carry copies of
  menu/boss art and Rajdhani font; default React-logo assets remain. The
  Phaser runtime is the largest individual game file. Review bundle/network
  impact only after measuring on target devices.
- **Asset-generator mismatch:** `gen_art.py` outputs PNG files whereas the
  game loads `bg_city.jpg` and `bg_boss.jpg`.
- **Older security/QA observations:** `test_result.md` notes an earlier
  Commander Vexar null-reference crash as fixed. The current source has a
  `G.boss` guard in the hit handler, but the prior fix should remain covered
  by a regression test. The same report records minor HUD text/card clipping
  on an 844×390 viewport.

### Static checks performed for this audit

- `node --check backend/static/game/game.js` — passed.
- `node --check backend/static/game/art.js` — passed.
- Manual import/asset-reference scan — no clearly broken local imports or
  missing referenced config/game image/font files found.
- Stored backend JUnit XML reports **9 tests passed, 0 failures** on
  2026-11-24. `test_result.md` and `test_reports/iteration_1.json` describe a
  successful web-preview mission flow, but that UI result was not rerun here.
- Backend startup, pytest, TypeScript, lint, Expo Doctor, and Android builds
  were not run because required environment/dependencies are absent.

## 9. Recommended roadmap

1. **Secure custody and reproducibility first.** Initialize/restore the
   intended Git repository and remote, verify the imported source against the
   original Emergent export, establish protected backups, and create
   environment-specific secret/configuration outside source control.
2. **Make the existing MVP reproducible without altering it.** Pin the
   resolved frontend and Python dependency graphs, document supported
   commands, provision MongoDB and a reachable HTTPS backend, then run
   import/type/lint/backend tests from a clean checkout.
3. **Protect the existing economy and state transitions.** Review the
   client-report trust model, QA hooks, reward-ledger atomicity, stage-report
   queue recovery, and duplicate/concurrent report behavior. Preserve the
   current reward values unless a separately justified, approved change is
   made.
4. **Verify Mission 01 regression behavior.** Cover all four stages, boss
   defeat flows, touch controls, collision/hazards, pickup/reward dedupe,
   retry/checkpoint behavior, offline recovery, app background/resume, and
   the Commander fix. Add repeatable frontend/game tests rather than relying
   on narrative QA logs.
5. **Validate Android delivery.** Confirm Expo SDK/dependency compatibility,
   configure the intended managed EAS or native build process, build a
   signed internal APK/AAB, and test installation, login, WebView loading,
   landscape controls, secure token persistence, lifecycle recovery, and
   performance on physical devices.
6. **Clean documentation and release operations.** Replace starter/template
   instructions with the actual architecture, local setup, API/environment
   contract, recovery steps, build profiles, backup/restore procedure, and
   release checklist.

**Audit conclusion:** Mission 01 appears substantially implemented and
preserved in source, including its four-stage flow, Titan Prime, Commander
Vexar, The Ravager, touch controls, and server-backed coin ledger. Treat the
project as an MVP source snapshot—not yet as a secured, reproducible,
Android-release-ready product—until the environment, source control, trust
boundaries, persistence recovery, and device-build checks above are resolved.
