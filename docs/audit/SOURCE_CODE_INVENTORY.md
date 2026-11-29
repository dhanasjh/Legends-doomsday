# Source Code and File Inventory

**Evidence status:** present files were enumerated recursively from the
workspace. The workspace has no `.git` directory; therefore “present in the
extraction” is more accurate than asserting every file is a tracked Git file.

## Complete extracted tree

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
├── docs/
│   └── audit/
│       ├── 2D_VS_2.5D_VS_3D_COMPARISON.md
│       ├── ANDROID_RELEASE_READINESS.md
│       ├── BACKGROUND_AND_ASSET_AUDIT.md
│       ├── COMPLETE_PROJECT_AUDIT.md
│       ├── GAMEPLAY_MISSION01_AUDIT.md
│       ├── ORIGINAL_UNIVERSE_ARCHITECTURE.md
│       ├── RECOMMENDED_DEVELOPMENT_ROADMAP.md
│       ├── SECURITY_AUDIT.md
│       ├── SOURCE_CODE_INVENTORY.md
│       └── TECHNICAL_DEBT_AND_RISKS.md
├── .gitconfig
├── .gitignore
├── README.md
├── TEMPLATE.md
├── TECHNICAL_AUDIT.md
├── design_guidelines.json
└── test_result.md
```

`docs/audit/` is the documentation folder created for this request; its ten
files are included in the tree above.

## Application architecture and important files

### Expo / React Native

| File(s) | Responsibility and dependencies |
|---|---|
| `frontend/package.json` | Expo/React Native dependency versions, scripts, Yarn declaration, resolutions. Direct packages include Expo SDK 58.0.17, React Native 0.88, React 19.3, Expo Router, Reanimated, WebView, SecureStore, AsyncStorage, React Query. No lockfile accompanies it. |
| `frontend/app.json` | Expo app name/slug/version, landscape orientation, icon/splash references, Android package and adaptive icon, plugins, web bundler. It has no permissions block, EAS configuration or Android native config. |
| `frontend/app/_layout.tsx` | Root providers, fonts, landscape lock, status bar and auth gate. Uses Expo Router, QueryClient, SecureStore-backed auth provider, KeyboardProvider, Gesture Handler. Calls `LogBox.ignoreAllLogs(true)`. |
| `frontend/app/index.tsx` | Animated splash and route to home/login; uses local `bg_boss.jpg`. |
| `frontend/app/login.tsx` | Email/password login and registration form. Calls `useAuth`. |
| `frontend/app/home.tsx` | Player dashboard, progress and navigation; uses `menu_hero.jpg`. |
| `frontend/app/missions.tsx` | Four-stage mission list, lock/clear display, API status and launch navigation; uses `bg_boss.jpg`. |
| `frontend/app/game.tsx` | Starts a backend run, embeds game, handles bridge messages, sends reports, haptics, back and app background. |
| `frontend/app/wallet.tsx` | Wallet balance and transaction list from API. |
| `frontend/app/settings.tsx` | Sound/vibration toggles and logout. |
| `frontend/app/+html.tsx` | Expo Router HTML shell for web. |
| `frontend/src/components/GameView.tsx` | Native WebView host; injects game messages, receives postMessage, forwards load/HTTP/process errors. JavaScript enabled, wildcard origin whitelist, reload on renderer death. |
| `frontend/src/components/GameView.web.tsx` | Web iframe host and `window.postMessage` bridge. |
| `frontend/src/components/ui.tsx` | Shared buttons, panels, bars, badges, icons and top bar. |
| `frontend/src/components/error-boundary.tsx` | App-level React render error fallback/reload UI. |
| `frontend/src/api.ts` | Fetch wrapper and backend URL from `EXPO_PUBLIC_BACKEND_URL`; secure-token lookup; API error wrapper; exports `GAME_URL`. |
| `frontend/src/auth.tsx` | Auth context, token persistence, login/register/logout/profile refresh. |
| `frontend/src/query-client.ts` | Shared TanStack Query client. |
| `frontend/src/settings.ts` | Persisted boolean setting hook using the storage wrapper. |
| `frontend/src/theme.ts` | Color, typography, spacing and style helpers. |
| `frontend/src/utils/storage/*` | Shared persistence interface; native uses AsyncStorage + SecureStore, web uses AsyncStorage for both normal and “secure” methods. |
| `frontend/src/utils/upload.ts` | Multipart-upload helper. No product upload call is evident in the inspected app. |
| `frontend/constants/testIds/*` | Test ID constants; auth registry exists, screens also use inline test IDs. |
| `frontend/tsconfig.json` | Extends Expo base, strict TypeScript, alias `@/*`. |
| `frontend/metro.config.js` | Metro configuration and cache/shim behavior; no game bundling—the game is fetched from backend static hosting. |
| `frontend/eslint.config.js` | Expo ESLint flat configuration. |
| `frontend/scripts/*` | Project reset, install guard, command guard, shim synchronization and vendored matcher utility. Not game content. |
| `frontend/README.md` | Generic Expo starter instructions; stale/incomplete for the actual game. |
| `frontend/.npmrc`, `frontend/.gitignore` | Package-manager and ignore configuration. |

### Phaser game

| File(s) | Responsibility and dependencies |
|---|---|
| `backend/static/game/index.html` | Full-screen shell, mobile touch CSS, JS error overlay, loads Phaser, `art.js`, then `game.js`. |
| `backend/static/game/phaser.min.js` | Vendored, minified Phaser runtime (~1.18 MB). Exact version/license provenance is not documented in a dependency manifest. |
| `backend/static/game/game.js` | Game states/scenes, actor behavior, combat, collisions, controls, bridge protocol, stage triggers, checkpoints, HUD, QA hooks. Depends on Phaser and `Forge` from `art.js`. |
| `backend/static/game/art.js` | Procedural canvas texture generator and animation pose libraries for hero, grunts, bosses, effects, city layers and props. Exposes `window.Forge`. |
| `backend/static/game/assets/bg_city.jpg`, `bg_boss.jpg` | Pre-rendered stage environment backgrounds loaded by Phaser. |
| `backend/static/game/assets/menu_hero.jpg` | Present in game asset directory but no reference from the inspected Phaser runtime; used by React Native home/login from its duplicate frontend copy. |
| `backend/static/game/assets/Rajdhani-Bold.ttf` | Game HTML font, referenced by `@font-face`. |

No conventional static sprite atlases, model files, animation files, audio
clips, or music tracks are present. Characters/effects/props are drawn at
runtime by `art.js`; animation pose data is code.

### Python backend and QA

| File(s) | Responsibility and dependencies |
|---|---|
| `backend/server.py` | FastAPI app, auth, Mongo connection/indexes, Pydantic document/input models, mission roster/reward rules, routes, static game mount and CORS. Requires `MONGO_URL`, `DB_NAME`, `JWT_SECRET`. |
| `backend/requirements.txt` | Python dependency declarations. Mix of exact pins and unbounded lower bounds; no lockfile. |
| `backend/pytest.ini` | pytest runner settings. |
| `backend/tests/test_doomsday_api.py` | Integration tests calling configured live backend; auth, mission lock, report validation/deduplication, reward bonus, wallet and defeat. |
| `backend/gen_art.py` | Optional external AI-image generation script. Requires `EMERGENT_LLM_KEY` and `emergentintegrations`; writes PNG output although game runtime references JPG names. Not required to run the game. |
| `tests/__init__.py` | Root pytest package marker; no root test suite beyond backend tests was found. |
| `test_reports/iteration_1.json` | Historical narrative UI test report, not a runnable test implementation. |
| `test_reports/pytest/pytest_results.xml` | Historical JUnit result: 9 test cases, no failures. |
| `test_result.md` | Historical testing status/history. Contains plaintext test-account details; handle as sensitive and rotate test accounts. |

### MongoDB records and HTTP API

The Pydantic document classes in `backend/server.py` describe these persisted
records:

| Collection | Fields represented in source | Indexes / notes |
|---|---|---|
| `users` | `_id`, `email`, `name`, `password_hash`, `coins`, `xp`, `unlocked_stage`, `missions_completed`, `runs_played`, `created_at` | Unique `email`. Public profile intentionally omits `password_hash`. |
| `runs` | `_id`, `user_id`, `mission_id`, `start_stage`, `rewarded`, `cleared_stages`, `finished`, `created_at`, `last_report_at` | Compound `user_id, created_at` index. |
| `transactions` | `_id`, `user_id`, `amount`, `reason`, `ref`, `created_at` | Compound `user_id, created_at`; unique `ref` supports idempotency. |

Routes visible in `server.py`:

| Method and path | Auth | Purpose |
|---|---|---|
| `GET/HEAD /health` | No | Health response. |
| `GET /api/` | No | API name. |
| `POST /api/auth/register` | No | Register and return bearer JWT/profile. |
| `POST /api/auth/login` | No | Authenticate and return bearer JWT/profile. |
| `GET /api/auth/me` | Bearer JWT | Current public profile. |
| `GET /api/missions` | Bearer JWT | Mission 01 stage unlock/clear state. |
| `POST /api/runs/start` | Bearer JWT | Start a permitted stage run. |
| `POST /api/runs/{run_id}/report` | Bearer JWT | Submit stage result and defeated IDs; grants progress/rewards. |
| `GET /api/wallet` | Bearer JWT | Balance and latest 50 transactions. |
| `GET /api/game/…` | No API auth in the shown static mount | Serves Phaser HTML, JavaScript and asset files. |

### Repository/process/configuration/documentation

| File(s) | Purpose / issue |
|---|---|
| `README.md` | Describes a small starter skeleton despite app-specific source being implemented. |
| `TEMPLATE.md` | Emergent pod/tooling conventions; says EAS config is managed/not to create. Not a substitute for standalone local build/deploy instructions. |
| `memory/PRD.md` | Product scope and intended feature summary; specification is not proof of implementation. |
| `design_guidelines.json` | Design tokens and externally linked reference imagery. External URLs are design guidance, not evidence those images are shipped/runtime dependencies. |
| `.gitignore`, `frontend/.gitignore` | Ignore rules, including environment files and credentials. |
| `.gitconfig` | Local Git configuration content, but not a Git repository. |
| `.emergent/*` | Emergent environment markers/configuration; no service secret values were enumerated in this report. |

## Asset/file categories

- **Environment art:** 3 original-looking 1600×893 JPGs. The visual subjects
  are destroyed city, futuristic city skyline, and Titan Prime key art. Their
  exact creator/license metadata is absent; the art generator prompt suggests
  intended AI generation but does not establish provenance.
- **Character art:** canvas-rendered code in `art.js`, not static image files.
- **Environment props/effects:** canvas textures in `art.js`.
- **UI art:** app icon and splash are 512×512 and 336×729 PNG respectively;
  both show Emergent starter branding. Expo React-logo images are unused
  starter placeholders in current app source.
- **Fonts:** Chivo, Rajdhani Bold/SemiBold, Space Mono. Rajdhani Bold is
  duplicated byte-for-byte in the backend game assets and frontend assets.
- **Audio:** generated oscillator/noise effects in game code; no audio assets.

## Dependencies and runtime configuration gaps

- No `frontend/yarn.lock`, `package-lock.json`, or `node_modules`.
- No `requirements.lock`, `poetry.lock`, `uv.lock`, or equivalent Python
  resolution lock.
- No `.env` files; `EXPO_PUBLIC_BACKEND_URL`, `MONGO_URL`, `DB_NAME`, and
  `JWT_SECRET` are required for an end-to-end running service/app.
- No `eas.json`, Android Gradle project, `android/`, signing config, CI
  workflow, or build profile in the extraction.
- No missing local image/import was identified in the limited static
  reference scan; dynamic runtime/build tests remain unavailable.

## Placeholders and unused/uncertain files

- `icon.png`, `adaptive-icon.png`, `splash-image.png`, and `app-image.png`
  visually use Emergent starter branding. `app-image.png` is not referenced
  by `app.json`.
- `partial-react-logo.png` and React logo variants are starter assets and
  were not found in current screen imports.
- `backend/static/game/assets/menu_hero.jpg` is unused by Phaser itself; the
  equal frontend copy is used by home/login.
- `SpaceMono-Regular.ttf` appears declared in assets but is not loaded by the
  inspected root font setup.
- `frontend/src/utils/upload.ts` has no visible app usage.
- Current files do not establish that the six-chapter, multi-hero,
  monetization, admin, leaderboard, cloud-save concepts exist.
