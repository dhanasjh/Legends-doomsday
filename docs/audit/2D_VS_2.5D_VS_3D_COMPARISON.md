# 2D vs 2.5D vs Full 3D Feasibility

**Decision context:** Android-first commercial action game, limited budget,
working Mission 01 in Phaser, six-chapter/20-hero long-term ambition.
Effort estimates are relative and assume similar gameplay scope, not calendar
or price commitments.

## What “2.5D” means here

For this report, 2.5D means **real 3D geometry**—3D characters, lighting,
environment pieces and camera depth—played with a constrained side-scrolling
or orthographic camera. Parallax paintings, scale changes, screen shake,
billboards, or perspective tricks inside the existing Phaser canvas are
**2D presentation techniques**, not a 3D implementation.

## Option A — Premium 2D Phaser upgrade

| Dimension | Assessment |
|---|---|
| Engine/technology | Keep Phaser 3 canvas/WebGL runtime in WebView; improve 2D art, animation, FX and content pipeline. |
| Compatibility | Highest: current game is already Phaser and web-hosted. |
| Code reuse | High for existing player movement/combat, enemies, bosses, collisions, camera, bridge and mission reporting, subject to regression discipline. |
| Asset reuse | Highest: current paintings, procedural art code and UI can be retained; all art can be upgraded incrementally. |
| Redevelopment | Low-to-medium. Main costs are modularization/content data, animation authoring and broader tests, not engine rewrite. |
| Characters/animation | 2D sprite/rig/mesh animation, frame animation, Spine-like skeletal workflow where compatible; author consistent silhouettes and hit frames. |
| Environments | Layered paintings, tile/prop kits, parallax, foreground occlusion and scripted destruction; no true geometry. |
| Lighting/FX | Painted light layers, additive effects, shaders/particles; constrained by WebView/WebGL and mobile fill rate. |
| Physics/collision | Existing Arcade/custom collision can evolve; preserve and validate hitboxes. |
| Camera | Existing side-scrolling follow, stage locks, zoom/pan, shake and parallax. |
| Android performance | Good potential for moderate 2D scene complexity; must measure WebView GPU behavior, textures and lifecycle. |
| Memory | Lowest expected content/runtime burden of these options, but oversized images/canvas sheets still matter. |
| Build complexity | Low relative to other paths; still needs configured backend, reproducible JS deps and Android release pipeline. |
| Maintenance | Moderate if monolithic game code is separated safely; poor if all content remains embedded in `game.js`. |
| Relative effort | **1× baseline (lowest)**. |
| Main risk | Visual ceiling and presentation may not match a marketed full-3D promise; content authoring across six chapters still substantial. |

## Option B — 2.5D real 3D characters/environments, side camera

| Dimension | Assessment |
|---|---|
| Engine/technology | Prefer a real game engine such as Unity or Godot; use orthographic/side camera with 3D scenes. Three.js/Babylon.js could render in WebView but carry web/mobile constraints. |
| Compatibility | Low-to-moderate. Current RN shell can remain as account/menu shell only with a deliberate native game integration; Phaser gameplay cannot simply be converted. |
| Code reuse | Backend API concepts/reward rules and some product flows can be reused. Combat, physics, scenes, camera, effects and controls require reimplementation or a substantial bridge. |
| Asset reuse | Background paintings can serve as references, billboards or distant plates; procedural 2D rigs are not 3D characters. UI concepts and audio synthesis ideas can inform, not replace, assets. |
| Redevelopment | High. Build game client, input, combat, saves, animation pipeline, resource loading, test automation and native bridge. |
| Characters/animation | Model/rig/skin original heroes and enemies, author locomotion/combat/boss clips, facial/cloth/weapon work as appropriate; 20 heroes multiply the asset burden. |
| Environments | Model modular sets/props, UV/material/LOD pipeline, collision/navigation, destruction states, lighting probes/baked lighting. |
| Lighting/FX | Real-time or baked lighting, particles, post-processing; target mobile GPU and thermal budget. |
| Physics/collision | Engine 3D colliders/raycast/hitboxes plus carefully constrained combat lane; tune response around camera plane. |
| Camera | Side-follow camera with depth framing, scripted cinematics, bounds and occlusion strategy. |
| Android performance | Feasible with disciplined budgets/LOD/shaders; higher variability than 2D. |
| Memory | Higher: meshes, textures, animation data, shader variants and scene assets. Requires asset bundles/streaming strategy. |
| Build complexity | High: native engine build/signing, engine packages, Android plugin/bridge, store SDK integration. |
| Maintenance | High until team tooling and content pipeline mature; engine editor enables content team thereafter. |
| Relative effort | **3–5× baseline** for a comparable first playable chapter; further content depends on asset pipeline reuse. |
| Main risk | Investment in pipeline and integration before proving the visual/retention benefit; risk to Mission 01 if attempted as a replacement. |

## Option C — Full 3D action-adventure

| Dimension | Assessment |
|---|---|
| Engine/technology | Unity or Godot are the practical candidates; native engine game is the core app. Keep RN only if there is a measured reason for a separate shell. |
| Compatibility | Lowest with current Phaser gameplay. Backend identity/progress APIs may remain, but client/UI contracts and platform integration need redesign. |
| Code reuse | Low gameplay reuse. Product requirements, reward model and server concepts are reusable after security redesign. |
| Asset reuse | Existing 2D paintings usable as concept/reference/skybox/texture inputs only if rights and quality fit; procedural character code cannot generate production 3D models. |
| Redevelopment | Very high: combat and traversal, camera, locomotion, animation, physics, environments, cinematics, input, save model, packaging and QA. |
| Characters/animation | Full models, rigging, skinning, animation state machines, retargeting/variants, weapons/costumes and facial/acting needs. |
| Environments | Full geometry, materials, lighting, collision, navigation, streaming, destruction, set dressing and optimization. |
| Lighting/FX | PBR or stylized real-time lighting, shadow budgets, VFX Graph/particle equivalents, cinematic/post pipeline. |
| Physics/collision | Full 3D simulation and interaction; more freedom but more edge cases, tuning and test surface. |
| Camera | Third-person or action camera, targeting, collision avoidance, cinematic transitions and mobile visibility constraints. |
| Android performance | Possible, but only with explicit low-end/mid-tier GPU, CPU, thermal and memory targets. |
| Memory | Highest; requires strict texture, mesh, animation, shader and scene streaming budgets. |
| Build complexity | Highest, with engine/native dependencies, platform SDKs, signing, crash/performance tooling and store compliance. |
| Maintenance | High specialist skill and content pipeline requirements; strongest general-purpose 3D content tooling. |
| Relative effort | **6–10× baseline or more** for a comparable first chapter, before a 20-hero production catalogue. |
| Main risk | Budget/schedule and team capability; discards most mission implementation and delays a releasable build. |

## Technology assessment

| Technology | Fit for this project | Recommendation |
|---|---|---|
| Phaser | Existing 2D engine; fastest to preserve the current game. Not a full 3D engine. Phaser and WebView remain sensible if 2D is chosen. | **Retain for the next 2D milestone.** |
| Three.js | WebGL 3D rendering library, not a complete mobile action-game production stack by itself. Can live in a web view, but needs physics/animation/content integration and device/browser validation. | Use only for a tightly scoped browser-renderer prototype, not assumed as the production engine. |
| Babylon.js | Web-first 3D engine with broader runtime facilities than Three.js; WebView integration still depends on WebGL support, browser process limits and bridge/lifecycle handling. | Could prototype a web-3D slice; not default recommendation for Android-first production. |
| Unity | Mature commercial 3D editor/runtime, mobile deployment tooling, asset marketplace/ecosystem, profiling and integration options. RN embedding as Unity-as-a-Library is possible but adds bridge, lifecycle, build and size complexity. | Best candidate if a funded 3D direction is approved and team skill/terms are validated. |
| Godot | Open-source game engine with 2D/3D, native Android export and lower licensing friction; team experience, advanced mobile pipeline, ads/IAP plugins and performance need proof for the chosen scope. Embedding into RN is less straightforward than exporting the game as the app. | Strong cost-conscious candidate for a standalone 2.5D prototype if a capable Godot team exists. |
| React Native | Good for login/account/store-adjacent menus and platform UI; not itself a 3D action-game engine. | Keep as app shell only if its benefits justify a dual-runtime architecture. |

## Integration paths

1. **Current stack:** React Native app → WebView → Phaser hosted static game.
   Easiest path for 2D; ensure HTTPS/static service availability and secure
   bridge design.
2. **Unity embedded:** React Native shell with Unity as a native library.
   Retains some app shell but incurs native project generation, Unity/RN
   bridge, Android lifecycle, package-size and duplicated navigation concerns.
3. **Godot standalone app:** build the game itself as the Android app and
   port account/backend functions into its client. RN may be dropped from the
   game app or remain a separate companion; avoid dual UI without need.
4. **Web 3D engine in WebView:** RN → WebView → Three/Babylon. Easiest conceptual
   continuity but still reimplements game logic and inherits browser GPU,
   renderer-process, memory and bridge constraints. Not equivalent to native
   engine performance guarantees.

## Recommendation for a limited budget

Choose **Option A now**. Invest in art, animation, progression content and
reproducibility around the working Phaser mission. An “AAA-like” finish is a
quality target, not a realistic label for a small content team; a coherent
premium stylized 2D game can be commercially credible without full 3D.

If true 3D is strategically required, make a budgeted **separate 2.5D
vertical slice** with one hero, one enemy, one short environment and one boss
attack. Profile on target Android devices and get production-art/animation
quotes before committing six chapters. Do not migrate Mission 01 until the
prototype demonstrably meets quality, performance and cost goals. Keep the
current build branch/artifact as the fallback.
