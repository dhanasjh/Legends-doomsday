# Game Functionality Audit

**Audit date:** 2026-12-05  
**Mode:** Read-only source review and safe static checks. No application,
database, or production service was used.

## Executive result

Mission 01 has substantial source implementation: an Expo shell, four-stage
Phaser side-scroller, procedural character art, combat, bosses, touch HUD,
account API and MongoDB models. This does **not** establish that the game
works as a player would experience it. No actual gameplay was tested.

The current backend report handler verifies that a run belongs to the
authenticated user and then returns HTTP 503. This is an intentional
fail-closed security mitigation from the preceding approved follow-up. It
prevents client-supplied defeat claims from changing rewards or progression,
but means new stage clears, completion, coins and XP cannot be saved. The
client still shows provisional coin/checkpoint UI and retries reports.

## Feature behavior by system

| System | Source-level behavior | Current status | What is not established |
|---|---|---|---|
| App entry | `index.tsx` displays animated title art then routes to login or home; root layout sets providers/auth gate and requests landscape. | NOT VERIFIED | Cold start, navigation, orientation and device rendering. |
| Login/register | UI calls FastAPI login/register; server hashes passwords with bcrypt and issues JWT. | NOT VERIFIED | API/database availability, errors, persistence, real-device secure-token storage. |
| Dashboard | Displays account/level/XP/coins, static Titan Prime label, campaign card and Play; Continue depends on saved unlock. | PARTIAL | Runtime data refresh, layout and the availability of later stages. |
| Mission list | Reads `/missions`, displays four stage cards and disables locked cards. | PARTIAL | Current API responses and live interaction. New users cannot obtain new unlocks while reports are disabled. |
| Game startup | Host creates a run then sends `init` into remote Phaser WebView/iframe; Boot loads backgrounds and builds canvas textures. | NOT VERIFIED | Required base URL, asset availability, WebView startup and renderer behavior. |
| Stage flow | Scripted triggers/waves advance local stage state; a full run can traverse City Defense, Alien Attack, Vexar and Ravager. | NOT VERIFIED | Actual full playthrough, softlocks, trigger timing, completion duration. |
| Checkpoint reports | Each clear submits stage/result/defeated IDs; failed requests are held in a volatile queue. | BROKEN for persistence | Current server consistently rejects reports with 503; queue survives only the current WebView/game process and retries a permanent rejection as if pending. |
| Combat | Actor/boss states, hit rectangles, projectiles, hazards, health/energy, cooldowns and visual/audio feedback are implemented. | NOT VERIFIED | Feel, balance, hitbox parity, performance and edge cases. |
| Victory/defeat | Local sequences and panels are implemented. Victory records the sync error; defeat catches report failure without exposing it in the panel. | PARTIAL | Runtime sequence, clarity of failure feedback, actual persisted outcome. |
| Wallet/XP | Wallet/profile endpoints and UI exist. | BROKEN for new mission rewards | Report endpoint is disabled; current users cannot obtain new coin/XP credits through this flow. |
| Pause/restart | HUD supports pause/resume/restart-stage/quit; native host sends back/pause signals. | NOT VERIFIED | Physical Android back, background/resume, state loss and renderer recovery. |

## Safety and functionality observations

### Report-disabled behavior

`backend/server.py` currently checks the run ID and authenticated ownership,
then raises HTTP 503 before writing reward, completion, or stage-unlock data.
This intentionally prevents the prior client-claimed reward path from being
used. It is not a complete server-side gameplay-verification system.

The game’s stage-clear handler still:

1. Advances its local stage/world state.
2. Calls the report bridge.
3. Queues a failed checkpoint and displays a “pending/retrying” toast.
4. Attempts to flush that queue before later reports.

Because 503 is not a transient network failure, the queue cannot make progress
in the current configuration. The victory panel shows an API rejection, but
the defeat panel catches and hides report errors. Profile-based Continue and
wallet values do not reflect local provisional coin collection. This is a
known release-blocking mismatch between server behavior and game UX.

### Combat and stage design

- The game uses Arcade Physics for gravity/platform contact and custom
  rectangle or distance overlap for attacks, projectiles, hazards and coins.
  Mixed collision approaches need measured regression checks, especially at
  low frame rate and high projectile speed.
- Enemies use timed states (approach, wind-up, attack, recover); gunners keep
  distance and fire; the brute telegraphs a charge. Vexar and Ravager use
  scripted repeating patterns, with random timing/placement elements.
- Tutorial prompts are triggered by player actions, but no current run
  confirms prompt order, readability, input success criteria or skip behavior.
- Civilians are a scripted scene event. There is no civilian failure,
  branching decision, or persistent rescue outcome.
- “Retry restarts from the last checkpoint” in the defeat panel is ambiguous:
  the scene reconstructs the current stage and resets local HP/energy; it does
  not restore an in-stage snapshot.
- The game uses a fixed logical height and `Scale.FIT`; fixed-size HUD
  controls can shrink or shift at unusual aspect ratios. No touch-target or
  accessibility measurement was done.

### Authentication and deployment controls

- The reviewed backend source uses bcrypt password hashing and seven-day
  HS256 JWTs, with ownership checks on run reports. The report route remains
  disabled until client-submitted results can be verified.
- No request rate-limiting control was found in the reviewed API routes.
  CORS and the native WebView origin allowlist are broad; production origins
  and HTTPS must be configured and verified before release.
- The native token adapter uses secure storage; the web adapter uses
  AsyncStorage and should not be described as secure storage.
- Backend test source contains a fixed test-account login case. Keep such
  fixtures isolated from production; no credential values are reproduced.

## Safe checks performed

| Check | Result | Scope |
|---|---|---|
| `node --check backend/static/game/game.js` | PASS | JavaScript syntax only. |
| `node --check backend/static/game/art.js` | PASS | JavaScript syntax only. |
| Python AST parse of `backend/server.py` and `backend/tests/test_doomsday_api.py` | PASS | Python syntax only; modules were not imported. |
| `frontend/node_modules/.bin/tsc.cmd -p frontend/tsconfig.json --noEmit` | FAIL | See TypeScript findings below; no output was emitted. |
| `npm run lint --prefix frontend` | FAIL | One lint error and one warning; see below. |

### TypeScript findings

The local TypeScript 6.0.3 check returned errors in:

- `frontend/app/wallet.tsx:40`: `RefreshControl.onRefresh` receives a callback
  returning TanStack Query’s `refetch` result, incompatible with the installed
  React Native callback type (`void | Promise<void>`).
- `frontend/src/components/GameView.tsx:19`: the installed `react-native-webview`
  component types resolve props as `never`, producing errors for the WebView
  props/ref; event parameters at lines 37–39 are also implicit `any`.
- `frontend/src/theme.ts:72-73`: `StyleSheet.NamedStyles` is not present in the
  installed React Native type namespace.

These are observed type-check failures for this local dependency tree. Their
root cause (source vs. package/type version mismatch) was not isolated.

### Lint findings

`npm run lint --prefix frontend` exits non-zero:

- `frontend/app/game.tsx:26-33`: `react-hooks/preserve-manual-memoization`
  reports a mismatch between inferred and explicit `useCallback` dependencies.
- `frontend/app/game.tsx:35`: `no-unused-expressions` warning on the
  conditional navigation expression.

No lint autofix was run.

## Tests and checks not performed

- No pytest run: `backend/tests/test_doomsday_api.py` calls a configured live
  backend, registers accounts and reads/writes persisted state. No backend
  environment file was present, and modifying database state was prohibited.
- No browser/Playwright mission walkthrough, because no preview session was
  verified and the prior walkthrough is only a stored narrative artifact.
- No Android emulator/device test, performance profile, APK/AAB, Expo Doctor,
  or dependency install.
- No API calls, production-account access, QA-hook invocation, or database
  access.

Stored `test_reports/pytest/pytest_results.xml` records nine passing tests in
an earlier run (file timestamp 2026-11-25). This is historical only: the
current test source has changed since that artifact, and neither current
backend functionality nor current gameplay is certified by it. Existing
`test_reports/iteration_1.json` is a historical walkthrough record, not a
reproducible test suite.

## Limitations

This audit can identify code paths and deterministic configuration behavior,
but cannot certify animation playback, combat feel, device compatibility,
network reliability, database availability, save/load behavior, or player
session length. An untracked npm `package-lock.json` was present at audit start; `node_modules`
was present when first checked, before any tooling ran. No packages were
installed. `frontend/package.json` declares Yarn as its package manager, while
no `yarn.lock` was found.
