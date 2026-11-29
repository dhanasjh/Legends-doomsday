# 3D Environment Art Pipeline

**Status:** environment-production proposal only; no art or scene was generated.  
**Prototype target:** one original city battlefield that proves genuine 3D depth under a side-scrolling camera.

## Environment goals

Create a cinematic but readable combat space with real geometry from foreground to distant skyline. Use modular structures and authored set dressing to control cost; do not model an entire city. A side camera can constrain exploration while still using depth, occlusion, lighting, silhouettes, and camera motion to make the world feel spatial.

The existing city and boss paintings may inform broad color/mood only after provenance review. They are 2D paintings and do not convert into a modeled 3D environment. The earlier asset audit finds their creator/license evidence incomplete; keep them attached to the existing game until separately cleared and approved.

## Production stages

1. **Brief and blockout:** define mission objective, camera envelope, playable lane, interaction points, combat bounds, horizon, and intended focal areas.
2. **Composition approval:** build graybox geometry with the real gameplay camera and mobile HUD safe areas. Validate hero/enemy contrast at phone scale.
3. **Modular kit:** author reusable wall, facade, road, barricade, vehicle, debris, lamp, signage, and cover modules with consistent scale/pivots.
4. **High-to-low and materials:** create optimized meshes, UVs, tileable/trim sheets, atlases, and a style-consistent material set.
5. **Lighting and atmosphere:** favor baked/static lighting for set dressing; reserve real-time lights for a small number of motivated gameplay cues. Tune fog/particles for readability.
6. **Collision and encounter dressing:** add simple collision, boundaries, boss arena markers, and carefully placed occluders; keep combat clear zones open.
7. **Optimization:** add LODs, occlusion/frustum controls, texture compression, light baking, and quality tiers after profiling.
8. **Validation and release:** check scale, visual composition, missing references, legal provenance, memory, and performance on target Android devices.

## Suggested scene layers

| Layer | Content | Runtime intent |
|---|---|---|
| Gameplay foreground | Ground, debris, barriers, hero, enemies, interactive objects | Accurate collision; strongest visual and combat feedback. |
| Midground | Building faces, damaged vehicles, lights, smoke emitters, skyline structure | Real 3D geometry, occasional depth occlusion; carefully avoid hiding actors. |
| Background | Distant buildings, skyline, sky/fog volume, distant invasion activity | Real geometry where it benefits camera movement; simplify detail and collision. |
| Cinematic accents | Searchlights, distant silhouettes, controlled destruction variants, boss reveal | Triggered, budgeted presentation with an option to reduce effects. |

The prototype should include actual geometry in multiple depth bands and demonstrate the camera moving relative to it. Flat cards may be used selectively for far-off windows, smoke, or distant extras, but may not replace the real 3D arena or playable foreground.

## Lighting and visual language

- Establish a compact palette bible: cool blue/violet shadows, warm practical city lights, one original hero power color, and a distinct alien faction signal. Existing audit art suggests a cinematic graphic-novel mood, but exact hues/designs should be independently approved.
- Use baked or mixed lighting for static architecture; keep real-time shadow-casting lights few and purposeful.
- Keep boss telegraphs, energy attacks, health bars, and player silhouette readable against the environment.
- Prefer restrained bloom, fog, and particles. Excessive post-processing consumes mobile GPU budget and harms legibility.
- Make low-quality settings preserve gameplay readability even when shadows, transparencies, and post effects are reduced.

## Destruction and set dressing

For a small production budget, stage destruction as authored swaps, animation, particle cues, or prebuilt damaged variants rather than general-purpose destructible physics. Any destruction must not unexpectedly alter navigation, collision, boss bounds, or mobile performance. Keep props noninteractive unless the prototype needs them.

Add environmental objects only when they support story, gameplay, scale, or composition. Every prop should have a named owner, collision policy, LOD/import settings, and provenance record.

## Starter mobile environment budgets

These are initial test budgets to be tuned against device results, not promises:

- **Visible geometry:** begin around 200k–400k visible triangles for a lower-tier target and 400k–800k for a mid-tier target, counting all visible scene geometry. Reduce or simplify if frame-time/thermal tests fail.
- **Draw calls:** aim below roughly 100 on lower-tier and 150 on mid-tier for the arena, including character/effect overhead; profile the real render pipeline and avoid using this as an absolute pass/fail without device evidence.
- **Textures:** use 1K atlases for most modular environment sets as a starting point; reserve 2K for hero focal assets or critical close surfaces. Compress for the selected Android GPU formats and track resident memory.
- **Real-time shadow casters:** start with only the hero and the most important nearby threat; use baked shadows/AO or authored contact cues for static architecture.
- **Transparency/overdraw:** keep layered smoke, glass, energy, and full-screen effects modest; measure worst-case boss combat, not an empty arena.
- **Scene loading:** one self-contained arena scene and one short transition; measure cold launch and arena-entry time on device.

See [`ANDROID_3D_PERFORMANCE_PLAN.md`](ANDROID_3D_PERFORMANCE_PLAN.md) for frame-time, memory, and device-tier targets.

## Asset and license records

Every source file and runtime asset should have an entry recording creator/vendor, source, license/contract, permitted commercial use, required attribution, modifications, package/import settings, and approved project/mission. For marketplace content, verify the specific item license and redistribution rights; a store or engine license is not an asset license.

For original artist commissions, require editable source files, export settings, commercial rights, derivative rights, and written confirmation that references/materials supplied by the artist are cleared. Do not use the supplied copyrighted superhero imagery as a modeling or composition source.

## Future environment reuse

Build a style system and reusable modular workflow—not a generic city kit forced into every chapter. Future military base, lab, desert, frozen, alien, space, portal, fortress, and cosmic environments require their own silhouette, material, lighting, and prop language. The current audit confirms that most of these environments do not exist in the source snapshot.

Related reports: [`BACKGROUND_AND_ASSET_AUDIT.md`](../audit/BACKGROUND_AND_ASSET_AUDIT.md), [`25D_PROTOTYPE_DESIGN.md`](25D_PROTOTYPE_DESIGN.md), and [`IMPLEMENTATION_ROADMAP.md`](IMPLEMENTATION_ROADMAP.md).
