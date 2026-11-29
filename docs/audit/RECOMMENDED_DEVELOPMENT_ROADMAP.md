# Recommended Development Roadmap

**Constraint:** roadmap only. No implementation or gameplay change was made.
Mission 01 should remain the golden baseline.

Effort values use **S / M / L / XL** relative sizing: S = focused task,
M = several coordinated changes, L = multi-sprint system work, XL = major
pipeline/rebuild investment. They are not calendar or price estimates.

## Phase 0 — Protect the Emergent delivery

**Effort: M**

- Restore/create the intended Git repository and remote; identify the Emergent
  import commit/source archive and verify that Mission 01 matches it.
- Establish protected main branch, backup/restore test, access control and
  release tags.
- Redact historical plaintext test credentials and rotate/delete affected
  test accounts; ensure no production credential reuse.
- Record environment variable names and deployment owners without writing
  secret values into the repository.

**Exit:** a clean tagged Mission 01 baseline and recoverable source history.

## Phase 1 — Reproducible build and service

**Effort: M**

- Select Node/Yarn and Python versions based on actual Expo SDK compatibility.
- Resolve and lock dependencies without upgrading blindly.
- Provision development MongoDB and test backend environment; configure a
  reachable HTTPS API URL.
- Add documented local start/test commands and CI checks for JavaScript
  syntax, TypeScript, lint, Python import/tests, and asset references.
- Keep current managed Expo configuration unless the build owner approves a
  deliberate native/EAS route.

**Exit:** new checkout can build/test consistently; backend and frontend
configuration is externalized; no production secret enters source.

## Phase 2 — Mission 01 regression and Android vertical verification

**Effort: L**

- Write repeatable tests for login, each stage and boss, victory, defeat/retry,
  reward values/deduplication, checkpoint retries, pause/background/resume,
  WebView failure/reload and supported landscape dimensions.
- Preserve the Vexar crash regression test and current balance/reward
  expectations as explicit invariants.
- Build an internal Android artifact through the selected supported process.
- Test install and full mission on representative low-/mid-/high-tier devices;
  measure startup, FPS/frame pacing, memory, thermal behavior, GPU and network
  failure recovery.
- Replace only brand placeholders after approved original identity/asset work.

**Exit:** Mission 01 behavior has repeatable evidence and an installable
internal Android build. No new chapter/hero scope yet.

## Phase 3 — Security and economy hardening

**Effort: L**

- Threat-model game client messages and progression reports. Server must not
  award meaningful currency based solely on client claims.
- Decide reward event authority, idempotency keys, ledger/balance consistency,
  transaction or reconciliation design, concurrency behavior, and recovery.
- Define durable checkpoint/outbox behavior if mid-run offline recovery is
  required.
- Separate dev/test QA hooks from production output; constrain WebView
  navigation/bridge and CORS; use HTTPS.
- Add auth abuse controls and test account/data lifecycle policy.

**Exit:** economy/report/retry failure tests pass; production artifact excludes
test shortcuts; security review confirms mitigations.

## Phase 4 — Content foundation and 2D visual uplift

**Effort: L**

- Create original visual bible, asset licensing/provenance process, character
  silhouette/palette guide, environment and FX budgets.
- Replace Emergent/React placeholders with approved Legends branding.
- Build one new environment slice with layered backgrounds, combat props,
  lighting, enemy telegraphs and UI readability tests.
- Modularize Phaser systems incrementally behind regression coverage; move
  mission/encounter and enemy tuning into validated data definitions where
  doing so preserves existing Mission 01 behavior.
- Establish content QA: asset dimensions, texture budget, missing references,
  safe areas, localization, and lower-tier performance.

**Exit:** polished 2D Mission 01 update or a small new mission slice with
reusable art/content pipeline and unchanged baseline rewards.

## Phase 5 — Validate scalable roster/chapter model

**Effort: L–XL**

- Design chapter/mission/save schema migration and stable content IDs.
- Prototype two distinctly different original playable heroes with selection,
  animation state contracts, abilities, balance and persisted unlock.
- Prototype enemy/boss composition across two environments.
- Estimate full hero production cost before setting a 20-hero commitment.

**Exit:** data/content architecture demonstrates adding characters and
encounters without cloning monolithic scene code.

## Phase 6 — Monetization and live operations (only after approvals)

**Effort: L–XL**

- Decide business model, age/privacy/store policy, entitlement model and
  server receipt verification.
- Add Google Play Billing or a supported subscription/purchase abstraction;
  RevenueCat is not a substitute for server-side entitlement security.
- Add rewarded ads only with consent/privacy, server-verified reward callbacks
  and policy review.
- Add daily rewards, achievements, leaderboard, cloud save and admin tooling
  as separate product scopes with abuse controls and support workflows.
- Protect paid currency/inventory with a durable auditable ledger.

**Exit:** test-store transactions, restore/refund/duplicate handling and
compliance review are complete before real users are charged.

## Engine migration decision gate

**Effort to evaluate: M; production migration: XL**

Do not migrate based only on “more cinematic” as an aspiration. Define a
measurable gap the existing 2D engine cannot meet, then create a separately
funded 2.5D vertical slice (one hero, one enemy, one boss, one environment,
short gameplay duration). Compare:

- quality against approved reference targets;
- frame time/thermal/memory on target phones;
- asset production cost and number of staff/tools;
- development and build/release complexity;
- reuse of backend/account/analytics;
- schedule and cost to reach content parity with Mission 01.

Preserve Mission 01 as an archive and active fallback until the new build
passes equivalent regression and device gates.

## Effort summary

| Workstream | Relative effort | Risk if skipped |
|---|---:|---|
| Source/history recovery and secret hygiene | M | Loss of baseline and exposed credentials |
| Reproducible dependency/environment setup | M | Cannot reproduce/test/release |
| Mission 01 regression/device QA | L | Existing gameplay can regress unnoticed |
| Economy/security and durable checkpoint design | L | Fraud, inconsistent balances, lost progress |
| 2D art/style/content pipeline | L | Inconsistent visuals and content bottlenecks |
| 20-hero/six-chapter architecture | L–XL | Hard-coded content and expensive rewrites |
| 2.5D proof-of-concept | M for slice; XL for migration | Costly choice without performance/content evidence |
| Full 3D rebuild | XL+ | Mission 01 parity delayed; highest resource and schedule risk |
| Ads, billing, live ops | L–XL | Financial/policy/accounting exposure if rushed |

## Recommended sequence in one line

**Secure source → reproduce build → regression-test Mission 01 → prove Android
vertical slice → harden reward/checkpoint security → upgrade 2D art/content
pipeline → validate a small multi-hero architecture → decide whether a
separate 2.5D prototype earns investment → add monetization only after
entitlement/security and policy review.**
