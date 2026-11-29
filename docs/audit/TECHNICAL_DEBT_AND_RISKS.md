# Technical Debt and Risks

**Severity labels** indicate priority for investigation, not a claim that the
issue has already caused a production incident.

## Critical / release-blocking

| Item | Confirmed evidence | Impact | Direction |
|---|---|---|---|
| No source-control metadata | `.git` absent in workspace | Cannot verify original baseline, history, rollback, backup or release provenance. | Restore intended repository and verify imported Emergent source before edits. |
| Non-reproducible dependencies | No JS/Python lockfiles or installed frontend dependencies | Builds/tests may resolve different transitive versions. | Pin tested resolution after checking Expo compatibility; keep both manifests and locks consistent. |
| Runtime secrets/config absent | `EXPO_PUBLIC_BACKEND_URL`, `MONGO_URL`, `DB_NAME`, `JWT_SECRET` required | App/backend cannot be run end-to-end from extraction. | Secure deployment config; no committed defaults or secrets. |
| Client-trusted reward claims and defeat farming | API accepts client `defeated` values; defeat reports bypass minimum elapsed time, still grant valid roster IDs, and per-run dedupe resets on new runs. | Critical: repeated coins/XP can be claimed without clearing enemies, including in an unlocked stage. | Treat as a critical economy-integrity defect. Make reward eligibility server-verifiable and test defeat, retries, concurrent claims and repeated runs. Preserve existing reward amounts unless approved separately. |
| QA hooks present in normal game code | `window.__ld.qa` global | Test shortcuts can be invoked in production runtime. | Maintain QA access in test builds; prove production artifact lacks it after approval. |
| Plaintext test credentials | `test_result.md` stores test account details | Test account compromise/reuse risk. | Rotate/delete affected accounts; redact/secure historical artifacts. |
| No Android release config/build evidence | No EAS/native/Gradle/signing files | No verified APK/AAB delivery path. | Configure and test chosen build system in a separate approved release task. |

## High priority

| Item | Impact | Direction |
|---|---|---|
| Non-atomic reward/progress DB writes | Partial failures/races can misalign transaction ledger, user balance, run rewards and mission completion. | Define idempotent transactional or reconciliable write model; add failure/concurrency tests. |
| Checkpoint queue is volatile | Network/report failure followed by WebView reload can lose unsynced IDs and block later server stages. | Durable outbox or explicit retry/resume contract; test offline, process death and duplicate retry. |
| App game content is remote | Backend outage/version mismatch blocks gameplay load; existing app cannot be self-contained offline. | Versioned static deployment/cache strategy, monitoring and user-visible retry behavior. |
| Browser/native bridge and CORS are broad | Cross-origin/navigation/message surface is wider than necessary. | Exact origin allowlists, typed bridge protocol and validation. |
| Authentication abuse controls absent | Login/register brute force and fake account creation have no visible rate limits/verification. | Add service-side abuse controls based on deployment and privacy requirements. |

## Medium priority

- `game.js` is around 1,100 lines; actor classes, scenes, controls, reports,
  combat and HUD share a file. Changes carry regression risk and content
  expansion costs.
- Reward and stage progression logic is a mixture of game JS and server
  constants. Server is the amount authority, but client maintains provisional
  display and sends state claims.
- Collision uses several methods: Arcade bodies, rectangle overlap and
  positional thresholds. Visual/hitbox discrepancies and high-velocity edge
  cases require tests.
- Game server relies on a vendored minified Phaser file without version/license
  record in a package manifest.
- Art-generation script outputs PNG whereas runtime reads JPG names.
- Root README and frontend README are stale starter docs. `TEMPLATE.md`
  describes Emergent-only supervisor conventions that are absent locally.
- UI/brand assets still include Emergent and React starter placeholders.
- Duplicate images and Rajdhani Bold copies are byte-identical; packaging and
  future asset updates can drift if maintained independently.
- `SpaceMono`, React logos, `app-image`, upload helper and game-side
  `menu_hero.jpg` appear unused in current code. Confirm with a full build and
  usage scan before any cleanup.
- `LogBox.ignoreAllLogs(true)` removes useful warning visibility.
- Iframe `onError` is not a reliable signal for all browser network/HTTP
  failures; test visible error reporting.
- Profiling evidence is absent. 60 FPS config is not a measured frame rate;
  startup canvas generation, GPU texture memory, particle bursts and WebView
  renderer behavior need device measurements.

## Low priority / later architecture

- `server.py` combines persistence, authentication, business logic and
  endpoints; route/model modules do not exist.
- Mission IDs/stages and player hero are fixed constants, not a content
  registry; six chapters and 20 heroes need a schema, content versioning and
  save migration design.
- Python requirements include a broad set of libraries, some not visibly
  needed by server/game runtime. No pruning is recommended without lock and
  build evidence.
- The app has no visible localization, accessibility options for controls,
  analytics/crash reporting policy, or support/account-deletion screens.

## Confirmed positives

- Public profile excludes password hash; passwords are bcrypt hashed.
- JWT validates HS256 with expiration; authenticated reports and wallet are
  user-scoped.
- Unique email and transaction references are indexed; report IDs are
  deduplicated.
- No production secret value was found in inspected code.
- `node --check` passes for `game.js` and `art.js`; stored backend test XML
  shows 9/9 cases passing historically.

## Risk handling sequence

1. Protect source and rotate exposed test credentials.
2. Establish reproducible local and deployed environments.
3. Secure backend reward trust/ledger/checkpoint contract.
4. Prove native Android build and device behavior.
5. Then plan new content and staged refactors against Mission 01 regression
   results.
