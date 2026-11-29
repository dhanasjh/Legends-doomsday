# Mission 01 Gameplay Audit

**Status:** source-level assessment only. No gameplay or implementation changes
were made.

## Implementation map

The gameplay implementation is in `backend/static/game/game.js`; sprite
construction/poses live in `backend/static/game/art.js`. Phaser is loaded from
`phaser.min.js` through `index.html`. The host is `frontend/app/game.tsx`, with
native and web containers in `frontend/src/components/GameView.tsx` and
`GameView.web.tsx`.

## Feature-by-feature findings

| Feature | Evidence in source | Assessment |
|---|---|---|
| Titan Prime | `art.js` hero palette/rig/pose library; `Hero` class in `game.js` | Implemented, procedurally drawn. Blue/gold armor, crest/visor, glowing cyan chest core and cape. Runtime canvas frames, no imported sprite atlas. |
| City Defense | Stage 1 triggers, soldiers, tutorial, city background and pickup placement | Implemented. Waves are gated by player progress and enemy elimination. |
| Civilian rescue | Two civilian sprites; first wave callback runs rescue animation, message and increments local summary | Implemented as a scripted event. No separate branching choice, damage/rescue failure state, civilian persistence, or backend reward is present. |
| Enemy waves | `stageTriggers`, `wave`, enemy classes and wave counters | Implemented as scripted data in source. Basic soldier, ranged gunner, guarded elite brute, and non-reward drone. |
| Commander Vexar | `Commander` subclass of `Enemy` | Implemented boss AI with intro, dash telegraph/charge, plasma spread (more shots in rage), leap slam/shockwaves, damage/stagger, and health. |
| The Ravager | `Ravager` class | Implemented boss state machine: projectile barrage, marked missiles, low/high laser sweep, exposed core damage period, drone summons, victory explosion. |
| Punch combinations | `Hero` combo step/window and `punch1/2/3` animation/damage | Implemented three-step input combo with combo multiplier and finisher. |
| Heavy attack | Heavy cooldown, animation, higher damage/knockback, hit-stop | Implemented. |
| Energy blast | Special consumes 30 energy; projectile deals fixed damage | Implemented, with passive energy regeneration. |
| Jump/double jump | Two jump counters/velocity impulses and separate pose animations | Implemented. |
| Dodge | Cooldown, 10 energy cost, velocity dash, invulnerability window and ghost effect | Implemented. |
| Health/energy | 100 max HP, 100 max energy, regeneration and damage | Implemented in volatile game state; reset when a new Main scene is created. |
| Collision | Arcade physics for actor/platform/ground contact; custom rectangle overlap for attacks/projectiles, plus distance/vertical tests for hazards and pickups | Hybrid implementation, not one unified deterministic collision framework. |
| Camera | Follow hero, bounds/locks by encounter, parallax layers, camera shake, boss zoom/pan | Implemented 2D camera work. |
| Cinematic intro | `Open` scene animates an alien ship/beam and types narrative text; skip/timer advances to gameplay. Boss/victory sequences also use camera/effect timelines. | Scripted presentation implemented; not a full pre-rendered or branching cinematic pipeline. |
| Coin rewards | Client provisional count; report IDs to API; server roster defines amount and reward | Implemented but trust boundary is weak: server cannot verify client-reported kills/collections. |
| XP/level | Backend grants XP and computes level from XP | Implemented on server; game HUD/profile shows results. |
| Victory/defeat | Final-boss victory sequence and report; player death report and panel | Implemented. Network/report failure can leave reward summary unsaved. |
| Checkpoints | On stage boundary, sends stage-clear report and queues failed requests | Stage-level rewards/progression only; queue is in memory. Not a full save-state or reliable offline journal. |
| Pause/resume | Phaser overlay, pause/resume/restart/menu, Android back bridge | Implemented. App background sends pause. Game reload after renderer death loses session state. |
| Touch controls | Phaser pointers, draggable left-side joystick, five action buttons plus pause | Implemented; no evidence here of tests across device aspect ratios, touch latency, or accessibility. |
| QA hooks | `window.__ld.qa.killAll/heal/teleport` | Test-only behavior present in normal runtime bundle; production exposure is confirmed. |

## Detailed gameplay quality assessment

### Art and animation

Characters are original-looking vector/canvas rigs assembled from limbs,
polygonal armor, glow gradients and pose data. This keeps file count and
download cost low and gives consistent palette language. The limitation is
that animation is pose interpolation by discrete hand-authored frames rather
than skeletal animation or authored raster/vector timelines. Fine silhouette
detail, facial expression, cloth/armor deformation, and cinematic acting are
constrained by the procedural rig. The 16 Titan Prime states are useful MVP
coverage, but “16 animations” means the source defines frame sequences, not
16 externally authored animation clips.

### Combat responsiveness and balance

Input is sampled from Phaser pointer/keyboard events and converted to
one-frame edge flags for attacks. Attack timing uses cooldowns and delayed
callbacks. Punches include an input window; heavy and finisher attacks apply
short world hit-stop. These are sound arcade techniques. Perceived
responsiveness still needs physical-device testing for multi-touch, fast
pointer release, app background/resume, WebView frame stalls, and narrow
controls.

Damage is mostly fixed by attack and enemy type, with multipliers for
elite/boss hit regions, combo, guard mitigation, and exposed Ravager core.
This is understandable for one mission but is hard-coded into scene/actor
logic and would become difficult to tune consistently across 20 heroes.
Balance tuning has no external data tables or telemetry evidence in the
extraction.

### Collision and AI

- Arcade Physics provides gravity, body-ground/platform contact, and world
  bounds. Melee and boss hitboxes use explicit rectangle intersections.
- Projectiles advance by per-frame position changes and use rectangles;
  hazards and coins use fixed coordinate distance thresholds.
- This mixed design can produce hitbox/visual mismatch and edge-case
  differences at high velocity or low frame rate. A sweep/continuous
  collision approach is not evident.
- Basic enemies choose approach, wind-up melee, ranged aim/fire, guarded
  charge, hurt, and recovery states. Vexar uses a small repeating pattern
  cycle; Ravager rotates between three scripted attack families. They are
  deterministic pattern/state machines with random timing/placement
  elements—not adaptive or tactical planners.
- `Ravager` is a composite drawn object, not a physics rigid body. It has
  custom hitboxes, positional player constraint and attack overlap.

### Camera and environments

Phaser uses an orthographic 2D scene with fixed logical height and `Scale.FIT`.
Backdrop paintings are screen-fit images, while city foreground/midground
layers and ground are generated tiles with parallax. Encounter locks, screen
shake, and final-boss zoom create drama. They do not provide real geometry,
depth occlusion, dynamic lights, or destructible world state. The art images
have no parallax layers embedded in the image itself; the code-rendered city
tiles add the depth cue.

### Performance and memory (unmeasured)

- Runtime creates multiple canvas sprite sheets and particles at boot; the
  procedural rendering cost is front-loaded. Canvas textures and Phaser GPU
  textures consume device memory; exact allocation was not measured.
- Repeated particle/tween creation and per-frame filtering/rectangle checks
  are probably acceptable for the current single-screen enemy counts, but
  must be profiled on low/mid-range Android devices and after adding content.
- 60 FPS is a target configuration, not measured performance. Hardware
  rendering in WebView is requested, not proof of GPU path or frame rate.
- The 1.18 MB minified engine, remote game assets, WebView process, React
  Native UI, and image decode all contribute to startup/resource pressure.
- High-resolution 1600×893 backgrounds need decode-memory consideration even
  though compressed JPG sizes are moderate.

## Stage and progress caveats

- Stage clear is triggered through world progression; server requires all
  non-coin enemy IDs for clear and requires a minimum elapsed time.
- The game removes the defeated-ID set before the report completes. It queues
  IDs on a caught failure and tries to flush before later reports, but a
  client/WebView process restart loses this in-memory queue.
- Server stage gating depends on persisted unlock state. If an earlier
  checkpoint report never succeeds, later server stage reports can be
  rejected although the game has advanced locally.
- “Retry restarts from the last checkpoint” in the defeat-panel wording is
  not a restored mid-level snapshot. Scene restart reconstructs that stage and
  resets HP/energy.
- `startRun` for a selected stage makes a new run; player position, enemy
  health and wave state are not stored.

## Historical test evidence and limits

`backend/tests/test_doomsday_api.py` covers registration/login, locked stage,
report time/enemy validation, reward dedupe, mission completion bonus, wallet
sum, and defeat reward. Stored JUnit file shows nine passing cases.
`test_reports/iteration_1.json` describes a browser walkthrough and test-only
kill hooks. These are stored results, not current-device validation. The
historical `test_result.md` records a Vexar death null-reference fix and minor
HUD/card clipping; preserve a regression test for the fixed crash.

## Priorities before expanding content

1. Freeze the current Mission 01 behavior with functional tests for every
   stage, boss, defeat/retry, pause/background, touch and report-retry path.
2. Measure frame pacing, memory, startup, WebView lifecycle and aspect ratios
   on target Android devices.
3. Make game content definitions and reward/report contract versioned and
   testable, without changing current reward amounts absent approval.
4. Improve collision validation and combat telemetry only after a baseline.
5. Keep art/animation and game feel improvements as separate incremental
   slices so Mission 01 remains recoverable.
