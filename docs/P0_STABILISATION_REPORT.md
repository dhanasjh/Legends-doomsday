# P0 Stabilisation Report

**Date:** 2026-12-05  
**Branch:** `master`  
**Scope:** Isolated frontend/storage remediation and safe static checks. No
gameplay, API, database, Android build, or release changes.

## Result

- Frontend TypeScript check: **PASS**.
- Frontend ESLint: **PASS**.
- Isolated in-memory web-storage adapter checks: **PASS**.
- Phaser JavaScript and backend Python syntax checks: **PASS**.
- Mission-report rewards/progression remain disabled with HTTP 503.
- Android release remains **NO-GO / NOT VERIFIED**.

## Original Git status

Captured before this task on `master`:

```text
 M backend/server.py
 M backend/tests/test_doomsday_api.py
?? docs/ANDROID_READINESS_REPORT.md
?? docs/GAME_AUDIT_EXECUTIVE_SUMMARY.md
?? docs/GAME_FEATURE_INVENTORY.md
?? docs/GAME_FUNCTIONALITY_AUDIT.md
?? docs/GAME_UX_AND_PLAYER_ENGAGEMENT_REVIEW.md
?? docs/PRIORITISED_GAME_DEVELOPMENT_ROADMAP.md
?? docs/release/
?? frontend/package-lock.json
```

These pre-existing modifications and untracked files were preserved. The
external backup path `E:\FIRST_CONTACT_BACKUP\Original_Project\LEGENDS-DOOMSDAY`
was available; it was not opened or modified.

## Storage error investigation

### Confirmed behavior and root cause

`AuthProvider` reads `auth_token` using `secureGet`. On web, `secureGet`
deliberately uses the AsyncStorage adapter; it is not an Expo SecureStore
implementation in the browser. The shared storage helper runs `JSON.parse` on
the raw stored string. If that string is literally `undefined`, parsing throws
the reported `SyntaxError`; the helper then returns the caller's fallback.
For auth initialization, that means the token is treated as missing and the
user remains logged out.

The old warning call used `"parse error"` where the storage key should have
been, which hid the key from the console message. The stack and error establish
the immediate parsing failure, but do **not** establish which historical code
or browser entry wrote the invalid value. `JSON.stringify(undefined)` returns
`undefined`, so an out-of-contract or older writer could produce this value;
the currently reviewed typed call sites do not prove that was the writer.
There is no evidence that the web adapter itself is incorrectly selected.

No browser storage was inspected, cleared, migrated, or overwritten. A Chrome
Incognito walkthrough was not possible here: the app/backend URL and backend
database configuration are not set in the environment, and no browser
session was started.

### Fix applied

- The shared parser now receives the storage key and logs parse failures with
  that key, such as `retrieve(auth_token)`.
- Native and web writers reject values whose JSON serialization does not
  produce a string, return `false`, and log the operation/key.
- Malformed stored values are **not deleted**. Reads continue to return the
  supplied fallback, preserving the existing fail-safe behavior.
- Web `secureSet` logs under its own operation name while still using the
  existing browser storage backend.

### Migration and data-loss risk

Valid JSON-serialized strings, numbers, booleans, and `null` retain their
existing format and behavior. Invalid entries are left untouched and read as
the existing fallback. This avoids destructive migration, but the same invalid
entry can warn again until the corresponding key is overwritten through a
valid write. A subsequent successful login overwrites `auth_token` normally.
No browser data was cleared.

### Storage test cases

The isolated adapter check used an in-memory AsyncStorage mock and verified:

1. Missing key returns its fallback.
2. A valid serialized token reads and writes successfully.
3. Literal `undefined` returns the fallback and remains in storage.
4. The malformed-read warning identifies the key.
5. An undefined write is rejected and leaves the stored value unchanged.
6. The rejected-write warning identifies the operation and key.

No permanent storage test runner exists in the frontend package; this check
was run as an isolated inline test and added no dependency or test framework.

## TypeScript and lint remediation

| Finding | Classification | Change |
|---|---|---|
| Wallet pull-to-refresh callback returned the query `refetch` result instead of `void`. | React Native compatibility | Explicitly discard the promise in the refresh callback; refresh behavior is unchanged. |
| Installed WebView declaration defaults a generic parameter to `undefined`, making its component props resolve to `never` under the installed types. | React Native compatibility / dependency type interaction | Supply `unknown` as the generic parameter for the WebView component and ref; no dependency was changed. |
| `StyleSheet.NamedStyles` is not exported by the installed React Native 0.88 declarations. | Type error / React Native compatibility | Use a local mapped style type over the current `ViewStyle`, `TextStyle`, and `ImageStyle` exports. |
| React Compiler inferred `user` as the dependency, while the callback listed only `user?.coins`. | Lint / hook dependency correctness | Depend on `user` and `sound`, matching the inferred closure dependency. |
| Exit callback used a conditional expression as a statement. | Lint | Replace it with an explicit `if/else`; preserve back-or-home navigation. |

No incorrect imports, unused variables, or Phaser integration errors remained
after the checks. No lint autofix, dependency change, or type suppression was
used.

## Backend report endpoint and progression

The current endpoint first validates that the run ID belongs to the
authenticated user, then deliberately returns HTTP 503 before reward,
completion, or unlock writes. This is the existing fail-closed protection and
was not changed.

A safe server-authoritative reward implementation cannot be completed from
client-submitted stage/result/defeated fields alone. The server needs a
verifiable gameplay/completion basis, server-calculated reward rules,
idempotent claims, replay protection, and transaction-safe persistence with
isolated database tests. Until that design and validation exist, retaining 503
is safer than trusting the client or reopening reward writes.

## Files changed by this task

- `frontend/src/utils/storage/storage-base.ts`
- `frontend/src/utils/storage/index.ts`
- `frontend/src/utils/storage/index.web.ts`
- `frontend/app/wallet.tsx`
- `frontend/src/components/GameView.tsx`
- `frontend/src/theme.ts`
- `frontend/app/game.tsx`
- `docs/P0_STABILISATION_REPORT.md` (this report)

No pre-existing backend edits, audit reports, lockfiles, or external backup
files were changed by this task. No packages were installed or upgraded.

## Tests and checks

| Check | Result | Notes |
|---|---|---|
| `frontend/node_modules/.bin/tsc.cmd -p frontend/tsconfig.json --noEmit` | **PASS** | No TypeScript diagnostics. |
| `npm run lint --prefix frontend` | **PASS** | No lint errors or warnings. |
| Isolated web-storage adapter check | **PASS** | In-memory mock; no browser storage accessed. |
| `node --check backend/static/game/game.js` | **PASS** | Syntax only. |
| `node --check backend/static/game/art.js` | **PASS** | Syntax only. |
| Python AST parse of backend and current test source | **PASS** | Syntax only; modules were not imported. |
| `git diff --check` for changed frontend files | **PASS** | No whitespace errors. |

## Tests not run and limitations

- Backend API/integration tests were not run. They register accounts and
  exercise persisted API state; no isolated test database or backend
  configuration was provided.
- `EXPO_PUBLIC_BACKEND_URL`, `MONGO_URL`, `DB_NAME`, and `JWT_SECRET` were not
  set in the process environment; no root/frontend/backend `.env` file was
  present. Values were not displayed.
- No API calls, database connections, production accounts, browser walkthrough,
  Chrome Incognito check, or existing-browser storage inspection was performed.
- No Android device/emulator, Expo Doctor, Gradle/EAS build, APK/AAB, signing,
  or performance test was performed.
- The backend report endpoint still returns 503; new mission rewards and
  progression remain unavailable.
- Android build/signing readiness and the user experience of the storage
  recovery remain unverified.

## Recommended next steps

1. With an approved local/test backend and isolated database, verify frontend
   login, `/auth/me`, wallet loading, and game startup without touching
   production accounts or data. Then test the web storage behavior in Chrome
   Incognito as a clean-session comparison; do not clear existing browser
   storage.
2. Keep the report endpoint fail-closed while deciding whether v1 has no online
   rewards or a server-verifiable progression contract. Do not accept client
   reward amounts, defeat IDs, or completion claims as proof.
3. Before implementing report writes, specify and test run ownership, mission
   and stage order, legitimate completion evidence, server-side reward
   calculation, atomic/idempotent updates, and replay rejection against an
   isolated database.
4. Establish a reproducible Android build/signing path and perform device
   gameplay, privacy, and security checks before any release decision.
5. Defer new heroes, missions, monetization, ads, and major redesign until the
   P0 release gates are satisfied.
