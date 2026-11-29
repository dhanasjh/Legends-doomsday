# FIRST CONTACT — Proposed 2.5D Game Architecture

**Status:** architecture plan only. No project or gameplay code was created or changed.  
**Recommended prototype engine:** Unity standalone Android project; keep engine-specific boundaries small enough to permit an engine reassessment if the prototype fails its gates.

## Architectural principles

1. Keep the 2.5D prototype physically and technically isolated from the working Phaser Mission 01.
2. Use real 3D meshes, lights, shadows, depth-tested geometry, animation and a constrained side camera. A parallax-only scene does not satisfy the prototype.
3. Separate input, actor state, combat, encounter rules, mission state, presentation, persistence, and platform code.
4. Treat the client as untrusted. Do not award durable currency based on client-submitted kill lists or victory flags.
5. Keep prototype-only progression local and disposable. The prototype is not a new account/economy service.
6. Make authored content inspectable and measurable: stable IDs, explicit tuning data, asset manifests, and validation before a larger roster is attempted.

## Runtime shape

```mermaid
flowchart LR
  subgraph Existing["Existing app — preserve"]
    RN["Expo / React Native"]
    WV["WebView or iframe"]
    PH["Phaser Mission 01"]
    API["Current FastAPI API"]
    DB[("MongoDB")]
    RN --> WV --> PH
    RN --> API --> DB
  end

  subgraph Prototype["FIRST CONTACT — separate Android app"]
    Shell["Unity Android application"]
    UI["Boot / settings / pause / mission UI"]
    Input["Touch input adapter"]
    Mission["Mission state + encounter director"]
    Player["Player controller + animation"]
    Combat["Combat / abilities / damage"]
    AI["Enemy and mini-boss state machines"]
    World["3D arena / collision / side camera"]
    FX["Lighting / VFX / audio"]
    Local["Prototype-only local save"]
    Shell --> UI
    UI --> Input
    Input --> Player
    Mission --> Player
    Mission --> AI
    Player --> Combat
    AI --> Combat
    Combat --> World
    World --> FX
    Mission --> Local
  end

  API -. "future reuse only after security redesign" .-> Shell
```

The diagram deliberately has no prototype-to-production economy connection. Any later shared account flow is a separate integration design and security review.

## Module responsibilities

| Module | Responsibility | Important boundary |
|---|---|---|
| **Application / scene bootstrap** | Startup, scene loading, device orientation, app pause/resume, error handling, settings. | Engine lifecycle code must not contain mission rules. |
| **Input adapter** | Virtual stick, action buttons, touch IDs, dead zones, edge-triggered input, UI focus, optional keyboard/gamepad for editor testing. | Converts physical input into semantic actions; it does not apply damage or move the actor directly. |
| **Player controller** | Movement lane, grounded/jump/dodge state, acceleration, facing, animation parameters. | Exposes intent/state; combat hit results are owned by combat. |
| **Character animation controller** | Locomotion/combat state transitions, animation events, blend/cancel windows, hit-react and victory states. | Animation events may request gameplay actions; they are not the authority for reward claims. |
| **Ability/combat system** | Combo windows, heavy attack, energy blast, costs/cooldowns, hitboxes, damage, stagger, invulnerability frames. | Tunable content data separated from execution. Use explicit attack IDs and testable hit windows. |
| **Enemy AI** | Alien locomotion, telegraph, attack, recovery, hurt, defeat; difficulty parameters. | Small deterministic state machines for the prototype, not an overbuilt general planner. |
| **Mini-boss AI** | Boss phases, tells, arena bounds, attack patterns, vulnerability windows, health UI events. | Boss phase transitions are explicit and independently testable. |
| **Collision and physics** | Ground/arena boundaries, character bodies, attack volumes, projectile traces, trigger regions. | 3D physics is constrained to a combat lane; attack/hurt volumes are authored and debug-visualizable. |
| **Camera** | Side-follow, dead zone, bounds, depth composition, boss framing, short authored transitions. | Camera may move in depth for composition, but gameplay input remains understandable and side-oriented. |
| **Environment** | Real 3D city geometry, props, layered depth, occlusion, collision, baked/mixed lighting. | Keep gameplay silhouettes and enemy telegraphs readable against art. |
| **VFX and audio** | Energy blast, impacts, dust, debris, hit stop/camera feedback, spatial/2D audio mix. | Effects have quality settings and do not obscure combat feedback. |
| **Mission director** | Encounter sequencing, wave gates, rescue beat, boss start, victory/defeat, restart. | Data-driven encounter sequence; it cannot directly grant backend currency. |
| **Save-state adapter** | Prototype-local settings and optional local completion marker. | No mid-fight cloud save or valuable reward claim in the prototype. |
| **Backend adapter (later)** | Authentication and versioned progression requests over HTTPS. | Disabled until server verification, idempotency, privacy, and recovery contracts are approved. |

## Suggested project structure

```text
prototype/
└── first-contact-unity/
    ├── Assets/
    │   └── _Project/
    │       ├── Art/
    │       │   ├── Characters/{Hero,Alien,MiniBoss}/
    │       │   ├── Environments/CityArena/
    │       │   ├── Materials/
    │       │   ├── VFX/
    │       │   └── UI/
    │       ├── Audio/{Music,SFX,Voice}/
    │       ├── Content/
    │       │   ├── Characters/
    │       │   ├── Abilities/
    │       │   └── Encounters/
    │       ├── Prefabs/{Actors,Combat,Environment,UI}/
    │       ├── Scenes/{Boot,TestArena}/
    │       ├── Scripts/
    │       │   ├── App/
    │       │   ├── Input/
    │       │   ├── Actors/{Player,Enemies,Bosses}/
    │       │   ├── Combat/
    │       │   ├── Camera/
    │       │   ├── Mission/
    │       │   ├── Persistence/
    │       │   └── UI/
    │       ├── Settings/
    │       └── Tests/{EditMode,PlayMode}/
    ├── Packages/manifest.json
    ├── ProjectSettings/
    ├── Documentation/          # in-project technical references, not planning reports
    └── README.md
```

This is a proposal, not a claim that those folders or Unity packages exist. Pin engine/package versions when implementation is approved. Use source control with large-file handling for binary art; keep secrets and signing material out of the repository.

## Content and save model

Prototype content should use stable identifiers such as `fc.hero.01`, `fc.alien.01`, `fc.miniboss.01`, and `fc.arena.city.01`. Encounter definitions should specify spawn, telegraph, objective, and completion conditions. Keep combat values versioned and reviewable; do not encode the only copy of design values inside animation clips.

Longer-term records can evolve toward versioned `chapter_id`, `mission_id`, `stage_id`, `character_id`, `content_version`, ownership/unlocks, and completion events. A production save migration must preserve the existing four Mission 01 stage identities and coin-reward design while mapping old completion records explicitly. Never silently reinterpret existing balances or transaction references.

## Testing seams

- Unit/edit-mode tests: damage rules, ability costs, state transitions, encounter completion, and input mapping.
- Play-mode tests: touch input, grounded movement, attack hit windows, restart, pause/resume, and scene reload.
- Device tests: landscape safe areas, multi-touch, Android back/app lifecycle, thermal behavior, GPU frame time, memory, and installation.
- Content checks: missing references, invalid IDs, animation-state coverage, texture sizes, mesh import settings, and asset-rights metadata presence.
- Release checks: production build contains no QA shortcuts or prototype-only economy endpoint.

## Reuse and redevelopment

**Potentially reusable as requirements/reference:** mission and character concepts, four-stage narrative progression, reward amounts/design, API/account concepts after security redesign, visual palette ideas, and historical test cases.

**Must be rebuilt or substantially reauthored:** rendering, movement/physics, collision, touch integration, animations, AI, boss phases, camera, level geometry, VFX, audio pipeline, save/retry logic, and Android game packaging. The Phaser runtime and procedural 2D pose code do not become 3D controllers.

See [`MISSION01_MIGRATION_STRATEGY.md`](MISSION01_MIGRATION_STRATEGY.md) before proposing any production transition.
