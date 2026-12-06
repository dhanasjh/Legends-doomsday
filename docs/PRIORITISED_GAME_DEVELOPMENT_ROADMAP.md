# Prioritised Game Development Roadmap

**Principle:** Finish and validate one polished mission before expanding
content. This is a recommendation, not implementation approval. All work below
is future work; no source changes were made for this audit.

## P0 — Essential before first Android release

| Feature | Why it matters | Player benefit | Complexity | Dependencies | Suggested sequence | Acceptance criteria |
|---|---|---|---|---|---|---|
| Restore an honest mission/progression contract | Current report route returns 503; client cannot persist stage clears, completion, coins or XP. The prior client-claim design must not simply be re-enabled. | Players understand what is saved and do not lose/receive fabricated rewards. | High | Backend gameplay-verification design; MongoDB/API test environment; aligned frontend/game UX. | 1) Decide whether online rewards are absent from v1 or require authoritative verification. 2) Implement the chosen server contract. 3) Update wallet/checkpoint/victory UI. 4) Add adversarial and retry tests. | Invalid/client-fabricated claims produce no writes; a legitimate supported flow is idempotent and persists correct stage/reward state—or all reward UI clearly states rewards are unavailable and no successful sync is implied. |
| Freeze Mission 01 with a repeatable acceptance suite | There is no current gameplay evidence; stored QA is historical. | Fewer crashes/softlocks and predictable completion/retry. | High | Test account and isolated Mongo service; browser automation/device access; deterministic QA build hooks. | Add focused API/unit tests first; then web mission walkthrough; then device checks. Keep QA controls out of production. | Full four-stage play, Vexar/Ravager defeat, player defeat/retry, pause/background/resume, offline failure and restart all pass on a clean test profile; no production hook can grant client rewards. |
| Reconcile TypeScript and lint failures | Current local type-check and lint fail. | Fewer runtime integration regressions and easier maintenance. | Medium | Agreed dependency versions/lockfile; current Expo/RN/WebView types. | Resolve the concrete reported errors and warning after agreeing package manager; run typecheck/lint again. | `tsc -p frontend/tsconfig.json --noEmit` and `npm run lint --prefix frontend` (or approved Yarn equivalent) exit 0 with no new suppressions/casts. |
| Establish reproducible Android build and provenance | No configured EAS/native release path or artifact; package-manager state is ambiguous. | Reliable install/update and recoverable release. | High | Confirm package ID/publisher, signing custody, CI/EAS choice, backend HTTPS config and dependency baseline. | Select Yarn or npm and one lockfile; validate dependencies; configure build profile/secrets outside source; create internal artifact. | A documented, repeatable signed internal AAB/APK can be built from a clean checkout; install/upgrade verified; signing, package, target SDK and permissions recorded. |
| Device input, collision and performance acceptance | Touch responsiveness and mixed collision techniques are unmeasured. | Fair controls and stable frame rate across phones. | High | Physical devices, reproducible scene/test data, profiler, viewport matrix. | Measure startup/frame time/memory; test each control and hitbox at 60/30 FPS and varied aspect ratios; tune only failing cases. | All four stages playable without control dead zones/softlocks on target devices; documented touch target sizes, frame pacing, memory and thermal thresholds pass. |
| Production privacy, account and origin review | The app collects account data; no deletion/privacy evidence; wildcard CORS/WebView allowlists and QA hooks need production decisions. | Safer use, especially for families and account holders. | High | Target-market age/privacy review; backend deployment/security ownership; approved privacy/support policy. | Minimize fields; define retention/deletion; configure HTTPS, CORS and WebView allowlist; review authentication abuse controls; document child/family policy. | Privacy/data-safety and deletion path documented/tested; no secrets in bundle/source; production origins constrained; no ads/chat/purchases enabled. |

## P1 — High-value gameplay/UX improvements

| Feature | Why it matters | Player benefit | Complexity | Dependencies | Suggested sequence | Acceptance criteria |
|---|---|---|---|---|---|---|
| Clear objectives and tutorial replay | Existing tutorial is prompt-driven and transient. | New players know the goal and can recover missed instructions. | Medium | Stable gameplay baseline and localization-ready string list. | Add concise objective HUD, replayable training and skip/pause options. | Testers can explain the stage goal and special/boss controls without external help; tutorial can be replayed and skipped. |
| Combat tuning/readability | Current state logic is source-present but unmeasured; hitbox/collision methods differ. | Attacks feel responsive; enemy moves are learnable and fair. | Medium-High | P0 playtests, frame-rate/hitbox instrumentation. | Tune one enemy/attack at a time; calibrate telegraph time, hit confirm, damage and recovery. | No attack appears to hit outside its visible range in test cases; players can identify and avoid boss tells; combat stays playable at supported frame rates. |
| Stage pacing and recovery | The world is a continuous run; there is no mid-stage save snapshot and server checkpoint reports are unavailable. | Shorter sessions and less lost progress. | Medium-High | P0 progression contract; measured session lengths. | Establish stage duration baseline; add explicit stage summary and resumable checkpoints only if needed. | Each stage has a clear start/end and expected play-time band; app background/renderer loss produces a clear, tested resume/restart outcome. |
| Accessible control presets | No left-handed, button-size, reduced-effects or difficulty options. | More players can use touch controls comfortably. | Medium | Device input measurements; accessible UI review. | Add right/left layout and large controls, then reduced shake/flashes and difficulty settings. | Controls remain reachable at supported screen sizes; options persist; boss alerts have non-color cues. |
| Honest, polished UI/brand/audio | Starter copy/branding and inaccurate reward messages reduce trust. No music or button SFX assets exist. | A cohesive first impression and satisfying feedback. | Medium | Approved brand assets, reward decision, audio rights/mix review. | Replace inaccurate six-chapter text; finalize icon/splash; add optional original music and volume control only after device test. | Screens match one-mission scope; all feedback matches confirmed server state; sound can be muted/adjusted without blocking play. |

## P2 — Future updates after the first release

| Feature | Why it matters | Player benefit | Complexity | Dependencies | Suggested sequence | Acceptance criteria |
|---|---|---|---|---|---|---|
| Earnable visual costumes | Current hero is fixed; cosmetic expression can add variety without changing combat. | Personalization without pay-to-win. | Medium | Secure unlock model, approved original assets, privacy/store policy. | Add non-stat-affecting costumes as deterministic milestone rewards, not random drops. | Every costume’s unlock criteria are visible; no paid/random loot or gameplay advantage. |
| Optional practice challenges/achievements | No practice or achievement system exists. | Replayable skill goals without pressure. | Medium | Stable save/reward contract and telemetry/privacy decision. | Start with offline practice variants and transparent skill achievements. | No streak loss, notification pressure, gambling mechanics or unverifiable reward claims. |
| New chapters/heroes/2.5D | Scope and content pipeline are not ready. | More content after the base game is proven. | High | P0 stability, budget, assets and separate product decision. | Keep Unity 2.5D on a separate future track; do not delay or replace this Mission 01 release. | A separate funded vertical slice meets performance and quality gates before any migration decision. |

## Recommended implementation order

1. Freeze the current source baseline and isolate an approved test environment.
2. Decide the v1 reward/progression contract; keep the existing report route
   fail-closed until server verification is proven.
3. Resolve type/lint and build reproducibility; do not change dependencies
   merely to make a local check pass without review.
4. Execute the full Mission 01 browser and device acceptance matrix.
5. Correct only observed blockers; repeat affected tests.
6. Complete privacy, family-safety, branding and Play release requirements.
7. Make a documented Go/No-Go decision. Begin P1/P2 only after a stable v1.

## Approval boundary

This roadmap is advisory. No recommendation in this file has been
implemented. Payment, advertising, online reward activation and additional
missions are explicitly outside the first-release plan.
