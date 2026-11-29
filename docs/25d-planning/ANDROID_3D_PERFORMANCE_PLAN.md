# Android 3D Performance Plan

**Status:** target-setting plan only. No Android build, benchmark, or device test was run for this plan. Every numeric value below is a provisional goal to validate, not an observed result or engine guarantee.

## Test device matrix

Select actual devices before production implementation. Record model, Android version, chipset/GPU, RAM, display resolution/refresh rate, thermal state, and OS build. Include at minimum:

| Tier | Representative target | Required test focus |
|---|---|---|
| Low | Older supported Android device with entry-level GPU and limited memory | Sustained 30 FPS, memory pressure, scene load, thermal throttling, touch response. |
| Mid | Common current mid-range device | 60 FPS goal, full scene quality, effects overlap, background/resume. |
| High | Current flagship-class device | 60 FPS stable, higher quality tier, no runaway effects or memory growth. |

Choose the low tier from the intended audience and support policy, not from an arbitrary benchmark score. Write down OS/API support only after reviewing the selected Unity version, Android requirements, and Play policy at implementation time.

## Provisional measurable goals

| Metric | Low tier | Mid/high tier | Measurement rule |
|---|---:|---:|---|
| Gameplay frame rate | Sustained 30 FPS | Sustained 60 FPS | Test a 10-minute combat loop, including boss effects and camera transitions. |
| Frame-time budget | 95% of frames ≤33.3 ms | 95% of frames ≤16.7 ms | Capture p50/p95/p99 and missed-frame counts; do not report only average FPS. |
| Severe stalls | No recurring >100 ms stalls during ordinary combat | Same | Separate loading/scene-transition stalls from active gameplay, but record both. |
| Application memory | Initial RSS target ≤450 MiB | Initial RSS target ≤650 MiB | Measure process RSS and GPU/graphics memory separately where tooling permits; revise after device matrix selection. |
| Arena load | Goal ≤8 s from mission selection on low tier | Goal ≤5 s on mid/high | Measure cold and warm load; report median and p95 across repeated runs. |
| Thermal behavior | No sustained severe throttling during 10-minute loop | Same | Record device temperature/thermal status and frame-time degradation. |
| Touch-to-action latency | Target ≤100 ms in normal operation | Same | Measure on device; include WebView comparison only as historical baseline, not a requirement. |

If the low tier cannot meet 30 FPS, simplify in this order: real-time shadows, transparent effects/overdraw, material and shader complexity, geometry/LOD, texture resolution, then visual extras. Do not silently drop to a lower resolution or frame rate without recording the quality change.

## Rendering and content budgets to test

Use the starter limits in [`3D_CHARACTER_AND_ANIMATION_PIPELINE.md`](3D_CHARACTER_AND_ANIMATION_PIPELINE.md) and [`3D_ENVIRONMENT_ART_PIPELINE.md`](3D_ENVIRONMENT_ART_PIPELINE.md) as hypotheses. Track at least:

- visible triangle count and skinned mesh cost;
- draw calls, batches, material count, shader variants;
- GPU frame time, CPU main/render-thread time, and render scale;
- texture memory, mesh memory, animation memory, and asset load peaks;
- shadow maps, shadow-casting lights, transparencies, particles, and overdraw;
- GC/allocation spikes, scene-load stalls, and retained resources after restart;
- battery/thermal behavior through repeated arena loops.

### Initial quality tiers

| Setting | Low | Medium | High |
|---|---|---|---|
| Target frame cap | 30 FPS | 60 FPS | 60 FPS |
| Render scale | Start at 0.70–0.80 of native internal resolution, then tune | Start at 0.85–1.0 | Start at 1.0; avoid supersampling for prototype |
| Shadows | Baked/static plus minimal nearby realtime shadow | Limited realtime hero/enemy shadows | Higher shadow resolution only if measured headroom exists |
| Effects | Reduced particles, short lifetime, restrained transparency | Standard effects | More particles only in isolated showcase moments |
| Environment detail | LOD and simplified distant props | Standard modular set | Extra distant detail only where camera can show it |
| Post-processing | Minimal, readability first | Small curated stack | Optional extras, still bounded by performance |

These are scalable settings to implement and profile if the engine is approved. Dynamic resolution, shadow settings, render pipeline, and device-quality detection must be verified against the chosen engine release rather than assumed.

## Measurement procedure

1. Record a clean build ID, engine version, device, OS, graphics settings, and scene/content version.
2. Profile an empty baseline, traversal, multi-enemy combat, and the worst-case mini-boss/effect sequence.
3. Run each case at least five times cold and five times warm; separate startup from steady gameplay.
4. Capture CPU/GPU frame time, memory high-water mark, loading, thermal state, and touch response.
5. Repeat after a 10-minute loop and after pause/resume/restart to find leaks or thermal degradation.
6. Compare p95/p99 and worst bursts, not only average FPS; retain raw captures and a brief result summary with the build artifact.
7. If a target misses, identify the bottleneck before lowering visual quality. Change one category at a time and record the result.

## Android build and release checks (future task only)

The audit found no native Android project, EAS profiles, signing setup, or verified APK/AAB in the current workspace. The prototype should first create a development build and an internal signed artifact using the chosen engine's supported workflow. Validate package identity, version code, landscape orientation, safe areas, permissions, network policy, Android back, pause/resume, and install/uninstall behavior.

No build is requested or performed here. Do not claim Play readiness based on an editor preview. Check current Android SDK/NDK/JDK and Play target API requirements at implementation/release time; official Godot export requirements are a useful illustration that tool versions change ([Godot Android export guide](https://docs.godotengine.org/en/stable/tutorials/export/exporting_for_android.html)).

## Acceptance gate

Before calling the 2.5D approach viable, all three tiers must complete the arena on device with no blocking crashes, no repeated combat input loss, acceptable visual legibility, frame-time results meeting the approved target or an explicitly approved lower support tier, and stable memory/thermal behavior. A PC editor capture does not meet the gate.

Related: [`25D_PROTOTYPE_DESIGN.md`](25D_PROTOTYPE_DESIGN.md) and [`IMPLEMENTATION_ROADMAP.md`](IMPLEMENTATION_ROADMAP.md).
