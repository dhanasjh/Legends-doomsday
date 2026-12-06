# Day 1 — Emergent Release Candidate Readiness Audit

**Audit date:** 2026-12-05  
**Scope:** Read-only audit of the existing Emergent/Expo project for a limited,
one-mission Android release. The separate future Unity 2.5D track was not
modified; no Unity project was present in the workspace root.

## Executive decision

**NO-GO for release or public reward progression.** Mission 01 appears
implemented in source, but actual gameplay and Android behavior have not been
verified on a running backend or device. A security review confirmed that
authenticated clients can submit enemy IDs and receive rewards/progression
without server-verified gameplay. The Android release path is also
unconfigured and untested.

This is a release-readiness assessment, not a feature certification. No feature
is called working unless a current check supports that claim. The only current
execution check was JavaScript syntax parsing for the two game scripts. A
stored JUnit artifact records an earlier nine-test pass; it is historical
evidence, not a current test run.

## Audit boundaries and evidence

- Inspected project structure, existing audit/PRD documentation, package and
  app configuration, Python dependency declarations, stored test-result
  metadata, and the game HTML/script entry points.
- `node --check` completed successfully for `backend/static/game/game.js` and
  `backend/static/game/art.js`. This checks syntax only; it does not exercise
  the game.
- Did not install/upgrade/remove packages, run application tests, contact a
  backend/database, build an APK/AAB, or inspect/print secret values.
- The stored `test_reports/pytest/pytest_results.xml` records 9 tests with no
  failures/errors/skips. It is dated evidence, not proof of the current
  runtime. The current backend tests are integration tests; they were not run.
- The workspace is a Git repository on `master`, clean before this report was
  created, with no configured remote. Several existing audit documents
  describe an earlier extraction, so their assertions were treated as
  historical unless independently confirmed here.
- `E:` was not available in this environment. The external backup path could
  not be inspected or verified; this audit did not access or modify it.

## Current project condition

The workspace contains an Expo/React Native application hosting a Phaser game
through a WebView/iframe, with a FastAPI backend and MongoDB persistence. It is
not a Unity project. The project includes Mission 01 source, backend API code,
tests, historical QA output, and prior audits. The root and frontend READMEs
remain generic/starter documentation and do not describe the current game
accurately.

At audit start, the tracked worktree was clean. After the audit, the user
authorized a security follow-up; its code and test changes are listed at the
end of this report.

## Technology stack and dependencies

| Area | Evidence in project | Assessment |
|---|---|---|
| Mobile app | Expo SDK 58, React Native 0.88, React 19, Expo Router, TypeScript, TanStack Query, SecureStore and WebView are declared in `frontend/package.json`. | **NOT VERIFIED** at runtime; no installed `node_modules`. |
| Game | Vendored Phaser runtime (`backend/static/game/phaser.min.js`), with game logic and procedural art in `game.js` and `art.js`; game HTML is served by the backend. | **NOT VERIFIED** at runtime. Both project game scripts pass syntax parsing. |
| API/backend | FastAPI, Uvicorn, Pydantic, Motor/PyMongo, bcrypt/passlib, JWT libraries and pytest tooling are declared in `backend/requirements.txt`. | **NOT VERIFIED** at runtime; no backend service or dependency environment was exercised. |
| Database | MongoDB is the persistence target through Motor/PyMongo. | **NOT VERIFIED**; no database connection or data migration was tested. |
| Dependency reproducibility | No frontend lockfile, `node_modules`, Python lockfile, or build dependency resolution was found. Frontend versions are declared in `package.json`; several Python requirements use lower-bound ranges. | **HIGH** — reproducible installs/builds are not established. No claim is made that a particular dependency is missing or vulnerable. |

No dependency vulnerability scan was performed. Without installed/resolved
dependency graphs, a current package-risk assessment is **NOT VERIFIED**.

## Mission 01 and gameplay assessment

Source and existing project documentation describe one mission, “The First
Invasion,” with four stages: City Defense, Alien Attack, Commander Vexar, and
The Ravager. The source contains a Titan Prime hero, enemy/boss logic, touch
controls, combat, HUD, pause, defeat/victory panels, and stage reporting.
These are implementation indicators, not proof the game works in a live
session.

| Feature | Classification | Evidence and limits |
|---|---|---|
| Mission 01 structure and four stages | **NOT VERIFIED** | Stages and triggers are present in game source and described in project docs; no current playthrough was performed. |
| Hero movement, jump/double-jump, attacks, dodge and touch controls | **NOT VERIFIED** | Source contains corresponding controls/actions; no device, browser, multi-touch, latency, or lifecycle testing was done. |
| Enemy collision, damage, hit reactions and boss encounters | **NOT VERIFIED** | Actor/combat/hit logic exists in source; no runtime combat test or collision regression test was run. |
| Completion, restart and progression | **NOT VERIFIED** | Victory/defeat flows and reporting calls exist in source; no end-to-end mission/restart test was run in this audit. |
| JavaScript parseability | **VERIFIED WORKING** (limited) | `node --check` passed for `game.js` and `art.js`; this does not verify game behavior. |
| Historical backend suite | **NOT VERIFIED** (current state) | Stored JUnit results report 9/9 passing in an earlier run. The test suite was not rerun. |
| Checkpoint/report recovery | **NOT VERIFIED** | Existing project audits describe a volatile in-memory retry queue; process-restart recovery was not tested. |
| Audio/presentation | **NOT VERIFIED** | Existing docs describe synthesized sound effects; no music files or physical-device audio checks were verified. |

The source includes QA hooks in the game runtime (`game.js:1114-1120`).
Production-build exclusion is not established. Treat this as a release risk;
do not rely on client-side controls for reward integrity.

## Security findings

### 🟡 MEDIUM — Client-reported defeats grant rewards and progression

The security review verified that the authenticated report endpoint trusts
client-supplied defeated enemy IDs. It checks a short minimum elapsed time and
the presence of required IDs, then grants rewards and updates progression and
mission completion. The frontend forwards the game message’s stage, result and
defeated IDs. The test source likewise supplies roster IDs directly. A user
can therefore fabricate a clear/reward report through fresh runs without
server-verified gameplay.

**Evidence:** `frontend/app/game.tsx:49-52`;
`backend/server.py:255-309` (notably 267-276 for checks and 280-309 for reward
and progression updates); `backend/tests/test_doomsday_api.py:87-102,112-132`.
**Confidence:** 10/10 source verification. The API was not run and no deployed
service or real-world value of the game balance was assessed.

**Follow-up status:** This finding was mitigated after the audit by disabling
the report endpoint before any reward or progression writes. It returns HTTP
503 for an owned run until gameplay results can be verified server-side. This
blocks fabricated claims, but also means online report/reward/progression
features are unavailable. Restore those features only with server-verifiable
eligibility and tests. Preserve reward amounts unless separately approved.

### NOT VERIFIED — Runtime QA hooks

QA hooks are unconditionally attached to the game’s global runtime object
(`backend/static/game/game.js:1114-1120`). Their presence in the normal source
is confirmed; whether a production deployment serves this exact bundle is
not verified. Remove or build-gate them for a release artifact and verify the
artifact.

### NOT VERIFIED — Credentials in historical test documentation

Prior project audit documentation flags `test_result.md` as containing
plaintext test-account details. This audit intentionally did not read or
repeat any values, and could not independently confirm whether the details
remain valid. Review the file securely and rotate any still-active test
accounts. No production secret value was printed.

### NOT VERIFIED — Deployment security

The checkout contains no `.env` files. The backend source expects
environment-provided configuration including `JWT_SECRET`; secret strength,
deployment HTTPS, CORS policy, rate limiting, production environment
configuration, and operational secret handling were not verified in this
audit.

## Android build and release readiness

The Expo app configuration declares landscape orientation and Android package
`com.emergent.lastalliance.nwwmh9`. No Android native project, EAS build
profile, signing configuration, frontend lockfile/install, or APK/AAB was
found. Android permissions, target SDK, signing identity, install/upgrade
behavior, WebView behavior, and Play Store packaging remain unverified.

The game is served from the backend rather than bundled as a self-contained
offline game. No frontend or backend `.env` was present, so the bundle-time
backend URL and backend/database configuration are not established. The
configured icon/splash and existing audit evidence indicate starter branding;
store listing, privacy/data-safety materials, and release documentation were
not verified.

**Classification: HIGH — Android release is not build-ready on the evidence
available.** No APK/AAB build was attempted, as requested.

## Missing or unverified dependencies/configuration

- No frontend lockfile or installed frontend dependencies.
- No Python lockfile; Python requirements include unbounded lower bounds.
- No `.env` configuration, Android project, EAS profile, signing setup, or
  build artifact.
- MongoDB availability and backend deployment configuration are not verified.
- No dependency was installed or changed. A specific missing runtime package
  cannot be concluded from this audit.
- No verified integration for advertisements, payments, or in-app purchases
  was found in the reviewed manifests. Do not enable monetization or online
  rewards as part of this limited release.

## Prioritized repair and verification list

1. **Release blocker — reward integrity:** Replace the temporary report
   endpoint disablement with server-verifiable reward/progression decisions;
   add regression tests for fabricated IDs, defeats, retries, repeated runs,
   and concurrent reports. Keep online reward progression disabled until then.
2. **Release blocker — QA surface:** Exclude QA hooks from the production
   artifact and confirm their absence in the built artifact.
3. **Establish reproducibility:** Restore/confirm the intended source baseline,
   configure a reproducible dependency resolution and secure deployment
   configuration. Do not commit credentials.
4. **Gameplay verification:** Test combat, collision, damage/hit reactions,
   movement, jump, attacks, touch controls, mission clear/defeat, restart,
   progression, and failed-report recovery. Add focused regression coverage
   for observed failures.
5. **Android verification:** Establish the approved Expo build path, signing,
   package identity, permissions and HTTPS backend configuration; build and
   test only in a separately approved release task.

## Recommended Day 2–10 work

| Day | Recommended work and exit evidence |
|---|---|
| 2–3 | Reproduce and repair combat, enemy collision, damage and hit reactions; add focused tests and a playable regression check. |
| 4 | Verify movement, jump, attack and mobile controls, including multi-touch and screen/aspect behavior. |
| 5 | Verify mission completion, defeat/restart, checkpoint/report retry and server progression end-to-end. |
| 6 | Implement server-verifiable reward reporting and address QA hooks; keep unfinished online rewards and all monetization disabled until security tests pass. |
| 7 | Improve UI, audio and presentation; replace starter branding only with approved assets. |
| 8 | Test on representative Android devices; fix critical lifecycle, WebView, performance and input defects. |
| 9 | Prepare Play Store assets, privacy/data-safety material, support information and release documentation. |
| 10 | Run final acceptance tests on the release candidate and make a documented Go/No-Go decision. |

The 10-day schedule is a target, not a launch commitment. Do not advance to
release if any critical/high issue remains or the required tests/build/device
checks are incomplete.

## Go/No-Go recommendation

**NO-GO today.** The client-trusted reward/progression issue is mitigated by
failing closed, but the report endpoint and online progression remain disabled
until gameplay can be verified server-side. Gameplay features are source-present
but not runtime-verified. Android build, signing, backend deployment, and
device readiness are not established. Reassess only after the prioritized
repairs and acceptance evidence are complete.

## Authorized security follow-up

The report endpoint now verifies that the run belongs to the authenticated
user, then returns HTTP 503 without awarding coins/XP, unlocking stages,
marking mission completion, or mutating run report state. The focused
integration test now checks that fabricated stage-clear, victory, and defeat
claims are rejected and leave wallet/stage unlocks unchanged.

The integration test was not run: this checkout has no backend environment
configuration, and the test suite requires a live service. Source syntax
validation is reported separately after the changes.

## Files created or changed by this audit

- Created: `docs/release/DAY1_RELEASE_READINESS_AUDIT.md`
- Changed in the authorized follow-up: `backend/server.py`,
  `backend/tests/test_doomsday_api.py`
- External backup: not accessed or modified by this audit; its presence and
  integrity could not be verified because `E:` was unavailable.
