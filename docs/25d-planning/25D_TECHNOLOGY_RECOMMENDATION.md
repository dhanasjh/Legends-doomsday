# FIRST CONTACT — 2.5D Technology Recommendation

**Status:** planning only; no engine project, source, game, assets, dependencies, or configuration were changed.  
**Decision context:** Android-first commercial action game, limited budget, separate prototype, preserve the current Mission 01.  
**Evidence basis:** the ten source audits in [`../audit/`](../audit/), plus the official engine documentation linked below. Cost, performance, and staffing comparisons are estimates until tested by the actual team.

## Recommendation

Use **Unity as a standalone Android game project for the isolated FIRST CONTACT prototype**, subject to confirming the team's Unity experience, current licensing eligibility, and prototype budget before implementation. Keep the existing Expo/React Native + Phaser application separate and unchanged. Do not embed Unity in the current app for this proof of concept.

This recommendation is specific to the stated goal: real 3D characters and environments, authored animation, combat, cinematic camera movement, mobile controls, and a commercially extensible content pipeline. Unity has the strongest overall fit among the evaluated choices for those needs and broad production tooling. That fit does **not** make a six-chapter rebuild affordable by itself; the prototype must demonstrate content cost, Android frame pacing, memory, and an authoring workflow before committing to migration.

If Unity licensing, team capability, or recurring production costs are not acceptable, **Godot is the fallback candidate** for a standalone 2.5D slice. Re-run the same acceptance tests in that engine rather than assuming it will be cheaper or faster in practice.

## Evidence from the existing project

- The current game is Phaser 3 source hosted by FastAPI and rendered in a WebView/iframe; there is no Unity, Godot, Three.js, Babylon.js, native Android game project, 3D model, rig, or 3D animation pipeline in the extracted tree.
- `game.js` and `art.js` implement the playable 2D Mission 01. Existing paintings and procedural art can guide look development, but the procedural rigs are not production 3D characters.
- The Expo app has no verified EAS/native Android build setup. No APK/AAB or physical-device performance result was verified.
- The FastAPI/Mongo service can potentially continue to serve accounts and progression, but its reward report trust model has a confirmed critical flaw. Do not copy that client-trusted reward flow into a new runtime.

See [`COMPLETE_PROJECT_AUDIT.md`](../audit/COMPLETE_PROJECT_AUDIT.md), [`SOURCE_CODE_INVENTORY.md`](../audit/SOURCE_CODE_INVENTORY.md), [`GAMEPLAY_MISSION01_AUDIT.md`](../audit/GAMEPLAY_MISSION01_AUDIT.md), and [`SECURITY_AUDIT.md`](../audit/SECURITY_AUDIT.md).

## Candidate comparison

| Candidate | Advantages for this game | Main constraints | Assessment |
|---|---|---|---|
| **Unity** | Full 3D editor/runtime; established Android build and profiling workflow; mature character, animation, lighting, camera, physics, and asset ecosystem; good fit for a side-view 3D brawler. Potential future multiplayer tooling. | Larger engine/tooling surface; licensing terms and thresholds must be checked against the actual company; team training and asset-store due diligence required. Embedding it inside a React Native host introduces native lifecycle/build work. | **Recommended for the isolated prototype**, as long as a Unity-capable owner and license review are in place. |
| **Godot** | Standalone Android export; integrated 3D scene, animation, input, physics and networking APIs; permissive MIT engine license. Appropriate candidate for a tightly scoped 3D prototype and low-cost experimentation. | Must prove target-device rendering, art import workflow, plugin needs, hiring/support availability, and production team familiarity. Engine license does not license third-party assets or plugins. | **Strong fallback** if team capability and measured results favor it. |
| **Three.js** | Web-first 3D rendering with a familiar JavaScript ecosystem; can run in a WebView and share web deployment concepts. | A rendering library rather than the turnkey mobile game production pipeline required here. Physics, authoring, animation tooling, packaging, lifecycle, profiling and device-specific behavior require additional choices and integration. | Not the default for this action-game prototype. Consider only if maintaining a web runtime is a hard product requirement. |
| **Babylon.js** | Web-oriented 3D engine with a broader set of engine facilities than a minimal rendering library. | Still inherits WebView/browser GPU, memory, lifecycle and bridge concerns; must separately establish native packaging, content workflow and Android reliability. | Possible web-3D experiment, but not preferred over a standalone game engine for this proof. |
| **Expo/React Native + Phaser** | Already hosts the playable Mission 01; best route for preserving existing gameplay and account UI. | Phaser implementation is 2D. Moving to actual 3D means rebuilding combat, collision, actors, camera and environment regardless of the choice of web 3D renderer. | Keep Mission 01 intact; do not treat it as the 2.5D renderer. |

### Licensing and Android deployment facts to verify at project start

- Unity's current Personal page says eligibility is for individuals and small organizations below **US$200,000 in revenue and funds raised over the previous 12 months**. Recheck the live terms for the actual legal entity and planned release; this summary is not legal advice. [Unity Personal](https://unity.com/products/unity-personal)
- Unity documents an Android “Unity as a Library” path, but identifies limitations including **full-screen rendering only**, a single Unity runtime instance, and plugin adaptation. It is technically possible to put Unity in a native Android host, but that is not a low-friction drop-in for Expo. [Unity as a Library for Android](https://docs.unity.com/en-us/engine/6000.6/manual/platform-specific/android/developing/unityasa-library)
- Godot is released under the MIT license; redistributed engine copies require the applicable copyright/license notice. Godot's official Android export guide lists SDK/JDK tooling requirements that may change between releases; pin compatible tool versions only after selecting an engine version. [Godot license](https://godotengine.org/license/) · [Godot Android export](https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_android.html)
- Godot provides a high-level multiplayer API, but an engine networking API is not a production matchmaking, hosting, anti-cheat, or authoritative-economy service. [Godot high-level multiplayer](https://docs.godotengine.org/en/stable/tutorials/networking/high_level_multiplayer.html)
- Asset-store, plugin, font, music, and model rights are separate from engine licensing. Record license version, seller/author, permitted platforms, attribution, modification rights, and commercial use for every third-party item.

## Why the first prototype should be standalone

The prototype needs uninterrupted landscape rendering, a full-screen game loop, and reliable Android profiling. A separate Unity Android app avoids coupling those experiments to Expo's missing native build configuration and avoids disturbing Mission 01. It also makes cost and performance results easier to attribute to the game engine.

The existing FastAPI/Mongo backend can remain a future shared service, but FIRST CONTACT should initially use a prototype-only local profile and no valuable rewards. Reuse an authenticated backend contract only after the reward-report flaw, transaction consistency, and run/checkpoint contract have been addressed in a separately approved security task.

If the prototype succeeds, evaluate product choices explicitly:

1. Make the game engine app the primary Android game and port only necessary account flows; or
2. Keep Expo as an account/companion shell and launch the game as a separate activity/app; or
3. Integrate Unity as a Library in a native Android host after a lifecycle, size, memory, and build proof.

Do not assume the WebView game must be the final renderer or that the Expo shell should necessarily survive the product transition.

## Decision gates before committing to production

Approve a production engine only after the prototype:

- Meets the device targets in [`ANDROID_3D_PERFORMANCE_PLAN.md`](ANDROID_3D_PERFORMANCE_PLAN.md) on named low-, mid-, and high-tier devices.
- Includes final-quality-enough original character, alien, mini-boss, and city assets made through a repeatable, rights-documented pipeline.
- Demonstrates predictable touch input, combat hitboxes, boss telegraphs, camera control, and mission completion in a signed internal Android build.
- Records actual labor and vendor cost for one hero, one enemy, one boss, one environment, and their required animations.
- Has an identified owner for engine upgrades, Android signing/release, asset validation, and crash/performance testing.

## References to supporting plans

- Architecture: [`25D_GAME_ARCHITECTURE.md`](25D_GAME_ARCHITECTURE.md)
- Prototype acceptance scope: [`25D_PROTOTYPE_DESIGN.md`](25D_PROTOTYPE_DESIGN.md)
- Asset pipelines: [`3D_CHARACTER_AND_ANIMATION_PIPELINE.md`](3D_CHARACTER_AND_ANIMATION_PIPELINE.md) and [`3D_ENVIRONMENT_ART_PIPELINE.md`](3D_ENVIRONMENT_ART_PIPELINE.md)
- Mission 01 continuity: [`MISSION01_MIGRATION_STRATEGY.md`](MISSION01_MIGRATION_STRATEGY.md)
- Sequencing and approval gate: [`IMPLEMENTATION_ROADMAP.md`](IMPLEMENTATION_ROADMAP.md)
