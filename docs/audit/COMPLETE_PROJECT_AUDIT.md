# LEGENDS — Complete Project Audit

**Audit date:** 2026-11-25  
**Mode:** Read-only source and asset review. No application, game, backend,
configuration, database, or asset files were changed. The only deliverables
are these audit documents.

## Executive decision

**Preserve and upgrade the existing 2D game for the next milestone.** Mission
01 is a functioning Phaser-based 2D MVP with four stages, custom procedural
character art, bosses, touch controls, profile, and server-side coin ledger.
Keep this version as the canonical baseline and protect it with version
control and regression tests before making visual upgrades.

For the stated limited-budget Android-first goal, a polished 2D production
path offers the best reuse and lowest delivery risk. Do not promise six
cinematic chapters or 20 heroes on the current monolithic scene code without
first building content/data pipelines. If market research or a funded vertical
slice demonstrates that true 3D is a product requirement, prototype a separate
small 2.5D Unity or Godot slice before deciding to migrate. Do not replace
Mission 01 in place with a new engine.

## Scope and evidence

Reviewed the complete extracted file tree, frontend and backend manifests,
Expo configuration, game runtime and procedural art, API/data models, test
artifacts, and visible art assets. Ran `node --check` on `game.js` and
`art.js` (both passed), verified relevant image dimensions and byte-identical
duplicate art/font copies, and visually inspected the three game paintings
and configured app icon/splash.

Stored `pytest_results.xml` records nine backend tests passing. Stored web
test reports describe a successful mission-flow walkthrough. Those historical
artifacts were not rerun here. No dependency installation, backend boot,
TypeScript/lint, Expo Doctor, Android build, or physical-device test was run.

## Architecture summary

- **Frontend:** managed Expo SDK app, React Native, React, strict TypeScript,
  Expo Router, TanStack Query.
- **Game:** Phaser 3 source delivered as a vendored minified runtime and two
  project-authored scripts (`game.js`, `art.js`). It is served by FastAPI and
  hosted in `react-native-webview` on native and an iframe on web. It is not
  rendered by React Native.
- **Backend:** Python FastAPI and Motor/PyMongo, MongoDB, bcrypt passwords,
  seven-day HS256 JWTs.
- **Data:** Mongo collections `users`, `runs`, and `transactions`; mission
  roster and reward amounts live in `backend/server.py`.
- **Required external runtime services:** MongoDB and an HTTPS backend
  reachable via frontend `EXPO_PUBLIC_BACKEND_URL`. An optional one-off image
  generation script references Emergent integrations and an external model
  API key; generated runtime backgrounds are already in the tree.

## Feature status

### Confirmed implemented in source

- Mission 01 “The First Invasion” with City Defense, Alien Attack, Commander
  Vexar, and The Ravager stages.
- Titan Prime movement, double jump, three-hit punch sequence, heavy attack,
  energy blast, dodge, health, energy, enemy collision/damage, hazards, and
  HUD.
- Enemy waves, civilian rescue animation/message, Vexar boss patterns, and
  Ravager projectile/missile/laser/exposed-core phases.
- Touch joystick and attack buttons, keyboard controls, pause UI, victory and
  defeat panels, replay and stage restart.
- Email/password registration/login, profile, mission selection, wallet
  history, settings, logout, and native secure token storage.
- Server-validated account ownership, allowed stage/reward IDs, duplicate
  reward references, level XP, stage unlocks, first-clear bonus.

### Not implemented or not verifiable from this source snapshot

- No verified advertisements, RevenueCat, Play Billing, in-game purchases,
  inventory, daily rewards, achievements, leaderboards, cloud-save service,
  admin console, or offline game-save system.
- No shipped separate sprite sheet files for heroes/enemies; game animation
  frames are rendered into canvas textures at startup.
- No dedicated music/audio asset files; sound effects are synthesized with
  Web Audio.
- No source-control metadata, lockfiles, local env configuration, Gradle
  project, EAS profiles, release signing, or build pipeline.
- No six-chapter content or multi-hero selection/progression is implemented.

## Commercial feature readiness

| Feature | Verified state | Readiness |
|---|---|---|
| AdMob rewarded ads | No AdMob package or ad flow found. | Not integrated; requires native SDK/build work, consent/privacy, server-verified reward callbacks and policy review. |
| RevenueCat | No SDK or entitlement code found. | Not integrated; requires product/entitlement model, store configuration and backend receipt/entitlement validation. |
| Google Play Billing | No billing library or purchase endpoints found. | Not integrated; not ready to sell items. |
| Virtual coins | Earned coins and a Mongo transaction history exist. | Basic earned-balance ledger only; reward farming and non-atomic writes are critical concerns. No spending/purchase flow. |
| Character/weapon/suit purchases | No player inventory/ownership catalogue or purchase flow. | Not implemented. |
| Power upgrades | XP/level display exists; no upgrade tree, purchase or stat unlock. | Not implemented. |
| Daily rewards | No claim schedule or reward API. | Not implemented. |
| Achievements | No achievement definitions or claim storage. | Not implemented. |
| Leaderboards | No leaderboard API/UI or anti-cheat score model. | Not implemented. |
| Cloud saves | Profile/progression persist in MongoDB, but mid-stage game state does not. | Partial account progression only; not a cloud save system. |
| Offline gameplay | Game and static assets load from backend; reports require API connectivity. | Not supported as a complete offline mode; volatile retry queue is not durable offline progress. |
| Player accounts | Email/password, bcrypt, JWT and profile are present. | Basic account MVP; rate limiting, email verification, password recovery, deletion and session revocation are not visible. |
| Admin dashboard | No admin route or role-based admin UI found. | Not implemented. |

## Highest-priority findings

1. **Critical reward exploit:** defeat reports bypass the stage-duration
   check, accept any valid roster IDs from the client, and award unclaimed
   IDs in that run. New runs reset the dedupe set and have no visible
   cooldown, permitting repeated reward farming without completing gameplay.
   Normal reports also trust client-supplied `defeated` values.
2. **Runtime QA hooks:** the browser global exposes `killAll`, `heal`, and
   `teleport` hooks in normal game code.
3. **Credential hygiene:** `test_result.md` contains plaintext test-account
   identifiers/passwords. This report does not repeat those values; treat the
   accounts as exposed and rotate/remove them in the applicable test service.
4. **No reproducible/release build:** no Git metadata, JavaScript/Python
   dependency lockfiles, environment files, EAS config, native Android
   project, or build evidence is included.
5. **Reward consistency:** transaction insertion, balance increment, run
   reward marking, and mission completion are multiple non-transactional
   database operations. Partial failures can cause accounting mismatch.
6. **Checkpoint recovery:** failed checkpoint reports are queued in runtime
   memory. A game reload/renderer restart loses that queue and in-stage state;
   server progression can reject a later stage report if an earlier report
   never reached the backend.
7. **Starter branding:** configured icon and splash are Emergent starter
   graphics, not finished Legends branding.
8. **WebView trust surface:** wildcard origin/navigation allowance and bridge
   marker-only message acceptance should be threat-modelled and narrowed.

## Folder inventory

The complete current file tree and each important file's purpose are in
[SOURCE_CODE_INVENTORY.md](./SOURCE_CODE_INVENTORY.md).

## Supporting reports

- [Mission 01 gameplay audit](./GAMEPLAY_MISSION01_AUDIT.md)
- [Background and asset audit](./BACKGROUND_AND_ASSET_AUDIT.md)
- [2D / 2.5D / 3D feasibility](./2D_VS_2.5D_VS_3D_COMPARISON.md)
- [Original universe architecture](./ORIGINAL_UNIVERSE_ARCHITECTURE.md)
- [Security audit](./SECURITY_AUDIT.md)
- [Android release readiness](./ANDROID_RELEASE_READINESS.md)
- [Technical debt and risks](./TECHNICAL_DEBT_AND_RISKS.md)
- [Development roadmap](./RECOMMENDED_DEVELOPMENT_ROADMAP.md)

## Confirmed defects and limits

- Mission report backend only permits a later stage when the user's server
  unlock state allows it. A missed/rejected report can strand subsequent
  progression while the client has already advanced. A previous report also
  records this risk.
- Checkpoint does not serialize/restore player position, health, enemies, or
  current combat. It means stage-clear progress and rewards.
- Reward accounting is not one Mongo transaction, so DB/process failure can
  separate ledger and balance/progress updates.
- `game.js` and `art.js` syntax checks pass, but this does not prove Phaser
  runtime behavior, strict TypeScript correctness, or Android compatibility.
- The game uses a fixed logical 540px height and Phaser fit scaling; this
  supports aspect fitting but can shrink touch targets and text at narrow
  devices or crop/alter composition at unusual ratios.
- Stored QA evidence records earlier minor HUD text/card clipping at an
  844×390 viewport and a historical Vexar crash fix. These need reproducible
  regression coverage and current-device confirmation.

## Recommended architecture

For the immediate six-chapter investment decision, keep the current Expo
account/menu shell and Phaser game for a controlled 2D vertical production
path. First modularize only behind a Mission 01 regression baseline; then
separate game systems (mission definitions, actor data, input, combat,
progression/reporting, UI) from presentation and author new chapters using
data-driven content where practical. Do not generalize by implementing all
20 heroes before the first chapter expansion is proven.

Keep backend progression/reward decisions authoritative, add immutable
event/ledger reconciliation and idempotent retry semantics, and persist
checkpoint state only if offline/restart recovery is a product requirement.
Give every environment/character asset provenance, rights, dimensions,
compression target, and device-memory budget.

## Final recommendation

**Preserve and upgrade 2D now.** It is the only option that reuses the shipped
gameplay and supports a limited budget without resetting Mission 01. Use
carefully layered original backgrounds, stronger hit feedback, improved
animation, cohesive UI, and authored cinematics to improve visual quality.
True 2.5D means actual depth geometry/3D characters rendered with a
side-scrolling camera; parallax layers, scaling, and screen shake in Phaser
are still 2D, not 3D.

If a later funded product decision demands real 3D, create a separate
throwaway/vertical-slice project and compare it on representative Android
hardware. Unity or Godot can provide a real 3D runtime; Three.js/Babylon.js
inside WebView would retain web integration constraints and are not an
automatic upgrade. A full rebuild has the highest cost, learning curve,
asset pipeline, testing burden, and risk to the working Mission 01. Keep the
current Mission 01 archived and regression-tested regardless of any future
engine experiment.
