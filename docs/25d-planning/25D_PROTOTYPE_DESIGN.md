# FIRST CONTACT — 2.5D Test Arena Prototype Design

**Status:** design and acceptance plan only; do not implement until the user approves.  
**Engine candidate:** separate Unity Android project, subject to the gate in [`25D_TECHNOLOGY_RECOMMENDATION.md`](25D_TECHNOLOGY_RECOMMENDATION.md).  
**Purpose:** prove real 3D combat, content workflow, touch controls, and Android viability with the smallest meaningful slice.

## Product question

Can a small team produce one original, visually coherent 2.5D combat encounter with satisfying controls and acceptable Android performance at a cost that justifies continuing toward a new engine? The prototype must answer this question; it is not a campaign foundation or a replacement for Mission 01.

## Playable slice

| Area | Prototype requirement |
|---|---|
| Hero | One original playable 3D superhero, informed only by high-level Titan Prime role/theme. Develop an independent silhouette, costume construction, insignia, materials, rig, and animation set. Confirm ownership/rights before commercial use of any inherited name or lore. |
| Arena | One modeled urban battlefield with foreground, combat lane, midground structures, distant skyline, real depth, lighting, shadows, and camera motion. |
| Standard enemy | One original alien model and a basic melee or ranged behavior with readable tell, attack, recovery, damage, and defeat states. |
| Mini-boss | One original mini-boss with health bar, short intro, at least two distinguishable attacks/phases, a vulnerability/recovery window, defeat state, and arena framing. |
| Core actions | Idle, walk, run, jump, three-hit punch combination, heavy attack, energy blast, dodge, damage reaction, and victory. |
| UI | Landscape touch joystick and combat buttons; hero health and energy; enemy/mini-boss health; pause/restart; simple mission-completion panel. |
| Camera | Side-oriented follow camera that demonstrates real depth and can make a short boss-intro transition without obscuring combat. |
| Progress | One short mission sequence with a clear start, encounter, mini-boss, completion, restart, and local completion marker. No purchases, ads, account economy, or valuable cloud reward. |
| Audio/FX | Readable attack/impact cues and one authored energy effect. Temporary licensed placeholders may be used during greybox, but must be labeled and replaced or cleared before any public build. |

## Explicit exclusions

- No full chapter, roster, character selection, 20 heroes, or six-chapter content.
- No migration of Mission 01, no changes to the existing game/backend/database, and no removal of current QA tools.
- No multiplayer implementation; only avoid unnecessary architecture choices that make future networking impossible.
- No billing, ads, cloud saves, leaderboards, inventory, live operations, or admin UI.
- No AI-generated replacement art or unnecessary external generation/API use.
- No final production commitment from placeholder performance or greybox assets.

## Combat loop and control intent

1. Player moves left/right along a constrained combat lane; depth movement is limited or absent during the first combat pass so lateral spacing remains legible.
2. Tap/hold movement and attack buttons must work simultaneously without dropped pointer IDs.
3. Combo input has a forgiving, explicitly measured window; heavy attack trades speed for a stronger, visible hit response.
4. Energy blast consumes a prototype-defined energy cost and has a visible start-up, travel, hit, and cooldown/energy feedback.
5. Dodge produces a clear movement/invulnerability window and cannot be spammed.
6. Enemies telegraph before damaging the player; hit feedback differentiates blocked, invulnerable, ordinary, and boss hits.
7. Death, victory, restart, pause, and resume each produce deterministic state outcomes.

The values are tuning parameters, not inherited balance promises. Coin rewards are not used in this prototype.

## Camera and environment proof

- Place hero/enemies/props on a real 3D floor and depth axis. Use perspective or orthographic projection only after comparing visual readability; either is genuine 3D if geometry and depth are rendered.
- Use at least three actual geometric depth bands: playable foreground, midground structures, and distant city forms. Do not substitute flat paintings for the complete arena.
- Demonstrate depth occlusion and cast/receive shadows in a controlled shot; avoid excessive real-time lights.
- Keep combat silhouettes readable across common landscape aspect ratios and safe areas.
- Include one camera follow, arena bounds, boss framing, and one short intro/transition. Cinematic movement must not create input confusion.

## Milestones and acceptance criteria

### A. Greybox mechanics

- One controllable capsule/placeholder, one enemy, one boss state machine, one test lane.
- Input, combat hitboxes, health, restart, and deterministic state transitions function in editor and on a physical Android device.
- All temporary art is clearly marked as placeholder and not treated as commercial-ready.

### B. Art and animation slice

- Approved original hero, alien, mini-boss, and city block assets imported using the documented pipeline.
- All required animation states play and return to controllable states without stuck transitions.
- Combat contacts align with visual hit volumes; debug gizmos are available in development builds.

### C. Android vertical slice

- Landscape installable internal build with multi-touch, pause/resume, restart, completion, and Android back behavior verified.
- Performance and memory recorded on named low-, mid-, and high-tier devices against [`ANDROID_3D_PERFORMANCE_PLAN.md`](ANDROID_3D_PERFORMANCE_PLAN.md).
- No claim of AAB/APK or Play readiness until signing, privacy, permissions, branding, store, and release review are completed.

### D. Continue/stop decision

Continue only if team effort, asset cost, visual quality, stability, and device results are documented and meet approved thresholds. If not, stop the prototype without replacing or destabilizing the Phaser game.

## Required test checklist

- Idle-to-walk/run transitions; direction changes; jump and landing.
- Combo sequence, interrupted combo, heavy recovery, energy depletion, recharge, dodge cooldown, and damage invulnerability.
- Enemy attack telegraph, hit/miss, stagger, defeat; boss phase transition, defeat, and player death.
- Touch/multi-touch across at least two aspect ratios; safe areas/notches; no accidental page zoom or stuck input.
- App pause/resume, Android back, screen lock/unlock, process recreation, restart, and repeated mission completion.
- Frame time, memory, thermal state, startup and scene-load times, and GPU/CPU bottlenecks on each target device.

## Rights and references

Some supplied visual references visibly include protected superhero/comic-book material and branding. Treat those images as **non-production references only**: do not copy, trace, embed, or derive recognizable characters, costumes, logos, poses, layouts, dialogue, or distinctive compositions from them. Use only generic goals such as a dramatic landscape composition, readable action, or a side-view camera, then create original designs with provenance records.

The earlier audit reports also find current art rights/provenance incompletely documented. See [`BACKGROUND_AND_ASSET_AUDIT.md`](../audit/BACKGROUND_AND_ASSET_AUDIT.md) and [`ORIGINAL_UNIVERSE_ARCHITECTURE.md`](../audit/ORIGINAL_UNIVERSE_ARCHITECTURE.md).
