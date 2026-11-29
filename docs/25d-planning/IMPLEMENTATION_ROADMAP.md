# 2.5D Prototype — Recommended Implementation Roadmap

**Status:** proposed sequence only. Stop after this plan and wait for explicit approval before implementing the prototype.  
**Preservation:** the existing Phaser Mission 01, assets, backend, database, and Android configuration remain untouched.

## Decision summary

Proceed only to an **isolated 2.5D proof of concept**, not a full game migration. The recommended engine candidate is a standalone Unity Android project, with Godot retained as the fallback if the team, licensing, or measured prototype economics favor it. Treat performance and effort estimates as hypotheses. Do not build a 20-hero roster or six chapters before the prototype demonstrates quality, cost, and device viability.

## Phases and approval gates

| Phase | Scope | Relative effort | Exit evidence |
|---|---|---:|---|
| 0. Protect baseline | Restore intended Git history/remote; archive/tag the Emergent Mission 01; rotate exposed test accounts; establish backup and ownership. No gameplay changes. | M | Recoverable baseline and documented source provenance. |
| 1. Engine/team decision | Confirm Unity/Godot skills, current license eligibility, toolchain, Android devices, package identity, budget, and named technical/art owners. | S–M | Written engine and staffing decision; any unresolved license concern blocks commitment. |
| 2. Prototype foundation | Create separate project, app identity, scene bootstrap, landscape input shell, build configuration, test structure, and placeholder arena. | M | Development build installs on target Android; original app is unaffected. |
| 3. Greybox combat | Implement movement, jump, attacks, dodge, health/energy, one enemy, boss state machine, camera, hit volumes, pause/restart. | M–L | Combat loop passes functional tests on device with visible debug hitboxes. |
| 4. Original art/animation slice | Approve original hero/alien/mini-boss designs, produce models/rigs/required clips, construct real 3D city, add lighting/materials/VFX/audio. | L | Approved provenance; assets meet import, readability, and performance checks. |
| 5. Android performance/QA | Profile named low/mid/high devices, validate 10-minute loop, lifecycle, multi-touch, memory, frame pacing, loading, and thermal behavior. | M | Results meet approved targets or document a conscious support-tier adjustment. |
| 6. Cost and product review | Measure art/code/test effort, compare against quality target and remaining budget, determine backend/account architecture, evaluate Unity vs Godot if evidence warrants. | S–M | Explicit continue/stop decision; no automatic migration. |
| 7. Optional migration spike | Only after a separate approval: rebuild one complete Mission 01 stage in the new engine with old game retained and secure economy contract designed. | L–XL | Parity, rollback, backend security, and release gate all pass before larger migration. |

Effort values are relative estimates, not calendar or price commitments. Phase 4 is often the largest uncertain cost because production 3D models and animation require specialist labor.

## Required approvals before implementation

- Confirm Unity as the prototype engine candidate or request an equivalent Godot comparison.
- Name who owns Unity/Godot, Android release, gameplay, art direction, asset rights, and backend security.
- Agree the actual lowest-supported Android tier and device test list.
- Confirm independent package name, repository/project location, and whether the prototype may be committed into this workspace.
- Approve the prototype budget and asset acquisition policy.
- Confirm rights to reuse the Titan Prime identity/name/lore in any commercial 3D work; if unclear, use a distinct working identity until cleared.

No clarification is assumed here; this roadmap is not permission to create the project.

## Stop/continue criteria

### Continue

- Prototype is genuinely 3D, original, and demonstrates the required mechanics and touch controls.
- It meets frame-time, memory, thermal, and loading goals on the agreed Android matrix, or the user explicitly accepts a narrower device target.
- Repeated tests show reliable multi-touch, pause/resume, restart, and mission completion.
- Actual asset/code effort is within the approved budget and the pipeline is repeatable.
- Commercial asset rights are documented.

### Stop or revise

- The low-tier Android experience misses agreed performance and visual quality cannot be retained through reasonable tuning.
- Asset/animation cost is disproportionate to the product budget.
- Team does not have a sustainable engine/build owner.
- The visual target can be met more safely by the existing 2D game.
- Backend/reward migration cannot be made secure and recoverable.

Stopping the prototype does not alter or remove Mission 01.

## Dependencies and risks

- **Version control gap:** current extraction lacks `.git`; protect and verify the original before adding new work.
- **Android delivery gap:** current app has no verified EAS/Gradle/signing/build evidence. Prototype build setup must be isolated.
- **Economy flaw:** existing defeat-report reward farming and split database writes are critical. Do not connect prototype rewards to the existing API.
- **Character/IP rights:** current art audit cannot prove provenance. Treat supplied copyrighted superhero references as non-production material.
- **Engine integration:** Unity as a Library has full-screen and lifecycle constraints; do not assume trivial Expo embedding.
- **Scope growth:** six chapters, 20 heroes, multiplayer, ads, and monetization are outside the slice.

## Deliverable set

This plan consists of the eight documents in [`./`](./):

1. [`25D_TECHNOLOGY_RECOMMENDATION.md`](25D_TECHNOLOGY_RECOMMENDATION.md)
2. [`25D_GAME_ARCHITECTURE.md`](25D_GAME_ARCHITECTURE.md)
3. [`25D_PROTOTYPE_DESIGN.md`](25D_PROTOTYPE_DESIGN.md)
4. [`3D_CHARACTER_AND_ANIMATION_PIPELINE.md`](3D_CHARACTER_AND_ANIMATION_PIPELINE.md)
5. [`3D_ENVIRONMENT_ART_PIPELINE.md`](3D_ENVIRONMENT_ART_PIPELINE.md)
6. [`ANDROID_3D_PERFORMANCE_PLAN.md`](ANDROID_3D_PERFORMANCE_PLAN.md)
7. [`MISSION01_MIGRATION_STRATEGY.md`](MISSION01_MIGRATION_STRATEGY.md)
8. [`IMPLEMENTATION_ROADMAP.md`](IMPLEMENTATION_ROADMAP.md)

## Official technical references

- [Unity Personal eligibility and plans](https://unity.com/products/unity-personal)
- [Unity as a Library — Android](https://docs.unity.com/en-us/engine/6000.6/manual/platform-specific/android/developing/unityasa-library)
- [Godot license](https://godotengine.org/license/)
- [Godot Android export requirements](https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_android.html)
- [Godot high-level multiplayer](https://docs.godotengine.org/en/stable/tutorials/networking/high_level_multiplayer.html)

Links and engine terms were checked while preparing this plan; engine releases, Android SDK requirements, commercial thresholds, and store policies can change. Recheck official documentation before any implementation or release.
