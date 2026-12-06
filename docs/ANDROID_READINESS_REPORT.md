# Android Readiness Report

**Audit date:** 2026-12-05  
**Decision:** **NO-GO** for an Android store release on current evidence.

## App/runtime architecture

- Expo SDK `58.0.17`, React Native `0.88.0`, React `19.3.0`, Expo Router and
  TypeScript are declared in `frontend/package.json`.
- `frontend/app.json` sets landscape orientation, app version `1.0.0`, and
  package ID `com.emergent.lastalliance.nwwmh9`; it uses Expo-managed
  configuration.
- Mission gameplay is Phaser JavaScript served from FastAPI static hosting
  under `/api/game`, then loaded remotely in `react-native-webview` on Android.
- The game depends on a working network/backend for assets and run setup. The
  backend requires `MONGO_URL`, `DB_NAME`, and `JWT_SECRET`; the app expects
  `EXPO_PUBLIC_BACKEND_URL`.

## Readiness matrix

| Area | Current evidence | Status / release impact |
|---|---|---|
| Package/orientation | Android package and landscape config are present. | **NOT VERIFIED** on device; package namespace should be confirmed before first Play upload. |
| Native project | No `android/` Gradle project found. | **NOT VERIFIED**; no direct Gradle build/manifest review. |
| EAS/build profile | No `eas.json` or release profile found. `android` script starts Expo tooling; it is not an APK/AAB build. | **NOT READY**; choose and document a managed build route. |
| Signing | No keystore/build signing configuration inspected or found. | **NOT VERIFIED**; no signed artifact. |
| Android permissions | No explicit Android permissions list or generated manifest in workspace. | **NOT VERIFIED**; inspect generated manifest before release. |
| Dependency resolution | An untracked `frontend/package-lock.json` was present at audit start; `frontend/node_modules` was present when first checked, before any tooling ran. `package.json` declares Yarn 1.22.22 and no `yarn.lock` was found. Python requirements have no lockfile. | **HIGH RISK**; manager/lock state is ambiguous and not certified. No install occurred during this audit. |
| TypeScript | Local `tsc --noEmit` reports errors in wallet RefreshControl, WebView typings/events, and `StyleSheet.NamedStyles`. | **FAIL**; resolve and re-run with approved dependency versions. |
| Lint | Expo lint reports one error and one warning in `frontend/app/game.tsx`. | **FAIL**; resolve before candidate sign-off. |
| Backend config | No frontend/backend `.env` found. | **NOT READY** for local end-to-end execution; deployment values must be provisioned securely. |
| Backend/API | MongoDB is required. No connection or API smoke test was performed. Mission report route currently returns 503. | **NOT VERIFIED / PARTIAL**; new mission rewards/progression do not sync. |
| Static game assets | Phaser runtime, game scripts, JPG backgrounds and game font exist under backend static directory. | **PARTIAL**; assets are remote, not a self-contained offline bundle. |
| App branding | Configured image assets exist. Existing asset audit records Emergent starter branding in configured icon/splash. | **NOT RELEASE READY** until approved final brand assets are confirmed. |
| Network security | API/game origin is supplied at bundle time; no HTTPS endpoint/config was available. API CORS allows all origins; native WebView origin whitelist is `*`. | **NOT VERIFIED / HIGH RISK**; restrict origins/navigation and verify HTTPS/TLS. |
| WebView lifecycle | Source enables JavaScript/hardware layer, handles HTTP/load errors, reloads on renderer death, and sends pause/back messages. | **NOT VERIFIED** under device process death, background, memory pressure or network loss. |
| Performance | Phaser targets 60 FPS and WebView requests hardware rendering. | **NOT VERIFIED**; no frame-time, memory, thermal, startup or low-tier-device data. |
| Play compliance | No release listing, privacy/data-safety, content-rating or account deletion evidence was found in the reviewed configuration. | **NOT READY**; prepare and review before submission. |
| Artifacts | No APK/AAB was built or inspected. | **NOT VERIFIED**; do not infer release readiness from Expo start scripts. |

## Known source/configuration issues affecting mobile

1. The TypeScript check currently fails in `frontend/app/wallet.tsx`,
   `frontend/src/components/GameView.tsx`, and `frontend/src/theme.ts`.
2. Expo lint currently fails in `frontend/app/game.tsx` and reports a warning.
3. The game’s report request queue treats any HTTP status as a pending
   checkpoint; with the intentional 503 response, new mission reports never
   sync. The UI can appear to offer a playable economy/progression which is
   not currently available.
4. App and game content are served from a remote backend. Offline startup,
   caching, compatibility between app/game versions and backend outage behavior
   are not established.
5. Phaser’s logical canvas uses FIT scaling; no test verifies control size,
   safe areas, notches or landscape behavior on target phones.
6. `window.__ld` QA helpers remain attached in game source. Confirm production
   asset exclusion; do not invoke them against any live service.

## Safe checks performed

- Phaser `game.js` and `art.js` syntax checks: **PASS**.
- Python AST parse for backend and current test source: **PASS**.
- TypeScript no-emit check: **FAIL** (errors listed above).
- Frontend lint: **FAIL** (one error, one warning).
- Backend tests, Expo Doctor, emulator/device testing, Gradle/EAS build,
  signing and APK/AAB inspection: **NOT RUN**.

## Android go/no-go gates

Proceed to an internal Android build only after:

1. Select the package manager and commit the corresponding reproducible lock;
   verify local dependency graph without unreviewed upgrades.
2. Resolve TypeScript and lint failures.
3. Configure secure backend/MongoDB deployment and HTTPS; document service
   recovery and environment ownership.
4. Decide whether online progress/rewards are intentionally disabled for the
   release or implement server-verifiable reporting. Align wallet, mission,
   checkpoint and error UI with that decision.
5. Remove/gate QA hooks and narrow WebView navigation/origin policy for the
   production asset.
6. Confirm package identity, target SDK, permissions, icon/splash, privacy,
   data safety, content rating, support and account deletion.
7. Produce a signed internal artifact using the approved release path and
   verify install, upgrade, orientation, API/game load and signing metadata.
8. Test the full mission and failure/recovery cases on representative
   low-, mid- and high-tier Android devices; record frame pacing, memory,
   thermal and input metrics.

No dependency was installed or changed, no build was started, and no secret
values were read or printed during this audit.
