# 3D Character and Animation Pipeline

**Status:** production-pipeline proposal only. No models, textures, rig, animation, or toolchain were created.  
**Target:** one original hero, one alien, one mini-boss for FIRST CONTACT; scale only after the slice proves cost and performance.

## Pipeline overview

```text
Original character brief
        ↓ rights/design review
Silhouette + orthographic concept + color/material sheet
        ↓ approval
High-poly sculpt / clean low-poly production mesh
        ↓
UVs + texture/material authoring + LODs
        ↓
Skeleton + skin weights + control rig validation
        ↓
Animation clips + combat timing + event markers
        ↓
Export (agreed FBX settings) → Unity import preset
        ↓
In-engine lighting, animation, hitbox, mobile, and rights QA
        ↓
Versioned release asset + provenance record
```

Blender can be used for modeling, rigging, and animation; a texture-painting tool may be selected by the art lead. The software license does not grant rights to downloaded models, textures, fonts, or reference art. Select tools and versions after the art team evaluates export compatibility; do not lock to a specific exporter or paid tool before that check.

## Character brief and visual design

Every character starts with a one-page design brief: narrative role, gameplay silhouette, height/mass, movement feel, power source, enemy readability, palette, materials, and prohibited visual similarities. Create front/side/back orthographic views and an in-game camera mockup before detailed sculpting.

The new hero may take broad inspiration from the Titan Prime gameplay role (resilient frontline hero with energy abilities), but the new 3D model must be independently designed. Do not trace existing procedural art or user-provided copyrighted references. Confirm rights to any character name, logo, lore, or legacy design before commercial adoption.

## Geometry, textures, and materials

- Build a clean deformable mesh with topology suited to shoulder, elbow, hip, knee, and torso motion.
- Separate only parts that need independent articulation or material control; avoid unnecessary mesh/material fragmentation.
- Bake high-frequency sculpt detail to normal/AO maps where useful; favor readable shape and authored highlights over costly shader complexity.
- Use named material slots with a shared style guide (roughness/metallic ranges, emissive limits, palette, and transparency policy).
- Create LODs only after measuring screen size and GPU cost. Confirm silhouette is preserved at the gameplay camera distance.
- Generate correct collision/hurt volumes separately from render meshes. Every combat hit volume should be visualizable in a development build.
- Record texture dimensions, compression/import settings, alpha channel use, and estimated resident memory in the asset record.

## Rig and animation contract

Use a documented skeleton naming convention and stable humanoid baseline where the designs allow it. Non-human enemies may use custom rigs but must implement a common gameplay state contract.

Required player clips/states:

| State | Required behavior |
|---|---|
| Idle | Loop with low-amplitude readable motion; returns from all recovery states. |
| Walk / run | Directional locomotion with responsive start/stop and turn behavior. |
| Jump / fall / land | Distinct takeoff, airborne, and landing response; gameplay grounded state remains authoritative. |
| Punch combo 1–3 | Three readable strikes with authored cancel/hit windows and clear recovery. |
| Heavy attack | Strong anticipation, impact pose, and recovery. |
| Energy blast | Clear cast pose and event marker for gameplay request; impact is a separate effect. |
| Dodge | Compact evasive motion aligned with the movement direction. |
| Damage / defeat | Directional or severity-based hit reactions as budget allows; clear defeat state. |
| Victory | Short controllable-state transition into a repeatable completion pose. |

Alien states should cover idle, approach, telegraph, attack, recover, hit, and defeat. Mini-boss states should add intro, phase/attack variants, vulnerability, and defeat. Animation events are cues for timing and effects, not a trusted authority for economy or network outcomes.

### Animation validation

- No foot sliding or ground penetration at the side camera.
- No visible skinning collapse at the required combat poses.
- No transition traps: every interrupted attack, hit reaction, jump, and dodge returns to a valid state.
- Attack event markers align with collision volume activation/deactivation and damage windows.
- Root motion policy is explicit. Prefer code-controlled movement for the initial brawler prototype; animation communicates weight without silently moving the player outside collision rules.
- Retargeting, if used, is tested on each distinct body proportion and recorded as an exception where it fails.

## Unity import and organization

Keep source files (such as `.blend`, original texture files, and license records) separate from exported runtime files. Use predictable names such as `CHR_Hero_FC01_Source.blend`, `CHR_Hero_FC01_Rig.fbx`, `AN_Hero_FC01_Punch01.fbx`, and `TX_Hero_FC01_Albedo_2K.png`. The names are examples, not current project files.

In Unity, define shared import presets for units, axis orientation, scale, rig type, animation take names, compression, materials, and model readability. Check import warnings rather than suppressing them. Store exported source, Unity import settings, and engine version together under version control; large binaries may require Git LFS or an equivalent controlled artifact store.

## Tiered starter budgets — targets to test, not engine guarantees

| Content item | Initial LOD0 target | Notes |
|---|---:|---|
| Playable hero | 20k–40k triangles | Include visible equipment; keep deformation-friendly topology. |
| Standard alien | 10k–20k triangles | Test silhouette at actual screen coverage. |
| Mini-boss | 30k–60k triangles | Boss camera can be closer; control extra materials and particles. |
| Character material slots | 2–4 | Prefer atlas/shared materials where art quality permits. |
| Character texture set | One 2K atlas per hero as initial cap | Separate maps increase memory; confirm compression and actual GPU residency. |
| Animation clips | Only required prototype states | Avoid generating full roster coverage before the slice works. |

These are conservative starting points for an Android profiling exercise, not universal caps. Track vertex/fragment cost, overdraw, draw calls, shader variants, CPU skinning/GPU skinning behavior, animation memory, and worst-case effect overlap on the actual device list.

## Commercial asset provenance

For each model, rig, animation, texture, font, or purchased pack, record:

- creator/vendor and source URL or contract reference;
- acquisition and license date/version;
- license text/hash and permitted commercial platforms;
- attribution requirements and modification/redistribution limits;
- whether the asset was modified, retargeted, or combined;
- approval owner and final source/export file hashes.

Do not use an asset because a marketplace listing says “free” without reviewing its exact license and any separate tool/plugin conditions. Any commissioned work should include written commercial rights, source delivery, and derivative-work terms.

## Cost-control sequence

1. Greybox using primitive meshes and temporary, clearly labeled animation.
2. Approve silhouette and camera test before high-poly work.
3. Produce one hero and only the required moves; prove animation reuse without flattening character identity.
4. Build the alien and mini-boss after the hero import/LOD/material pipeline passes.
5. Record actual artist/animator days and rework rate; use that evidence before estimating 20 heroes or six chapters.

Related plan: [`ANDROID_3D_PERFORMANCE_PLAN.md`](ANDROID_3D_PERFORMANCE_PLAN.md). Mission continuity and rights cautions: [`MISSION01_MIGRATION_STRATEGY.md`](MISSION01_MIGRATION_STRATEGY.md).
