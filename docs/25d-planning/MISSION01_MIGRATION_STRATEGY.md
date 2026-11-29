# Mission 01 — Preservation and Future Migration Strategy

**Status:** strategy only. Mission 01, source, assets, backend, and database were not changed.  
**Hard requirement:** preserve the existing playable Phaser delivery and its four-stage narrative/reward design while exploring 2.5D in isolation.

## Mission 01 baseline confirmed by audit

The current Mission 01, “The First Invasion,” is a working Phaser 2D game with four stages: City Defense, Alien Attack, Commander Vexar, and The Ravager. Source implements Titan Prime movement and attacks, touch controls, scripted waves and civilian rescue, two boss patterns, health/energy, victory/defeat, pause/retry, and server-backed coin/XP progression. Rendering uses procedural canvas art and 2D backgrounds, not 3D geometry or skeletal character files.

Important limitations for continuity planning:

- A checkpoint means stage-level report/progression, not a full player/enemy/position snapshot.
- Failed checkpoint reports are queued in memory and can be lost when the WebView/game process reloads.
- Some past test results are stored but were not rerun as part of this plan.
- Backend reward reports trust client-supplied defeated IDs; defeat reports bypass the stage-duration gate and can be used to farm valid roster rewards across new runs. This is a confirmed critical economy flaw.
- Reward writes are split across database operations and may become inconsistent after partial failure.

Evidence: [`GAMEPLAY_MISSION01_AUDIT.md`](../audit/GAMEPLAY_MISSION01_AUDIT.md), [`SECURITY_AUDIT.md`](../audit/SECURITY_AUDIT.md), and [`TECHNICAL_DEBT_AND_RISKS.md`](../audit/TECHNICAL_DEBT_AND_RISKS.md).

## Preservation rules

1. Keep the current app/game as a separate, recoverable baseline with source history, a tagged release snapshot, and a reproducible build before any approved changes.
2. Do not replace Phaser or alter gameplay while the FIRST CONTACT prototype is being built.
3. Preserve the four stage identities, existing story beats, Titan Prime/Vexar/Ravager concepts, mission progression, configured coin/XP reward amounts and intended reward design.
4. Do not preserve insecure implementation details as requirements. In particular, keep the reward amounts/design but replace the client-trusted eligibility mechanism before carrying rewards into a production 3D game.
5. Compare a future engine's implementation against baseline behavior using tests and reviewed design documents; do not infer missing behavior from old reports.
6. Do not treat stored QA results as current device/build evidence.

## What transitions; what must be recreated

| Preserve as product continuity | Rebuild for a real 3D runtime |
|---|---|
| Story/mission identities and approved lore | Rendering, scene graph, actor movement, 3D collision and physics |
| Hero and villain identities, subject to documented IP ownership | Production 3D character meshes, rigs, materials, LODs, and animation |
| Four-stage order, objectives, boss roles and narrative beats | Enemy/boss controllers, hitboxes, telegraphs, AI state machines |
| Reward values and progression intent, after server-side eligibility redesign | Touch controls and input handling adapted to native 3D runtime |
| Existing account/profile concepts, after API/security review | Camera, environment geometry, lighting, VFX, and cinematic presentation |
| Existing user completion records and transaction history | Scene loading, Android lifecycle, test automation, save/retry behavior |

Existing 2D paintings may inspire a visual bible only after ownership/provenance checks. They could be used selectively as distant plates if rights, resolution, and composition suit a future engine; they do not supply a modeled city. The procedural art script describes 2D pose geometry and is not a 3D rig or model-conversion pipeline.

## Proposed gated transition

### Gate 0 — Preserve the original

Restore the intended Git history/remote, identify the Emergent-delivered baseline, create an immutable tag/archive, rotate exposed test credentials, and define an approved Mission 01 regression checklist. The current workspace has no `.git`, lockfiles, native Android project, EAS profiles, or build/signing evidence.

### Gate 1 — Prove FIRST CONTACT independently

Build only the one-hero/one-alien/one-mini-boss city slice. No Mission 01 imports, shared gameplay runtime, or reward claims. Use separate package identity and local prototype state; avoid conflicts with any production app.

### Gate 2 — Compare behavior and costs

After prototype approval, compare the prototype to the audited Mission 01 requirements: response, attack readability, boss telegraphs, retry, landscape touch controls, mission completion, performance, asset cost, and Android release burden. A visual demo alone does not establish parity.

### Gate 3 — Design a versioned content/progression migration

Only if the slice passes, map the four current stage IDs and completion states into stable versioned chapter/mission/stage IDs. Preserve ledger history and balances; never recalculate or silently reissue old rewards. Add explicit schema migration, idempotent retry, transaction/reconciliation behavior, rollback, and compatibility tests before moving players.

### Gate 4 — Limited vertical remake

Recreate one complete Mission 01 stage in the new runtime while the original remains playable and separately releasable. Validate story, difficulty, boss, controls, reward display, crash recovery, and device coverage. Keep the old build as rollback until parity and store sign-off.

### Gate 5 — Deliberate product decision

Choose between continuing with the legacy game, releasing separate game products, or a staged replacement. Decide whether Expo remains a shell, whether the game is standalone, and how accounts are shared. Do not embed Unity in Expo without a separate lifecycle/build/size proof.

## Economy and backend safety

The existing reward amounts/design are a continuity requirement, not an endorsement of current validation. The new runtime must not submit an arbitrary list of defeated enemy IDs as proof of reward eligibility. Before production integration, design server-verifiable run state, per-event idempotency, concurrency protection, atomic or reconcilable ledger writes, safe defeat/retry semantics, and durable checkpoint handling. Add abuse and failure-injection tests. No backend modification is part of this planning task.

For the prototype, do not connect reward-bearing gameplay to the production API. Use a disposable local completion flag and no valuable currency.

## Rollback and user protection

- Keep the Phaser application and backend contract deployable until a separately approved migration has proved rollback.
- Use additive schema versions and explicit old-client handling; avoid destructive transformations.
- Preserve transaction records and IDs; use reconciliation reports for balance consistency.
- Migrate a test account cohort first, validate against backups, and have a switch to return users to the legacy client.
- Communicate any actual loss of controls, checkpoint behavior, or device support before rollout.

No migration work begins until the user approves the implementation phase and the FIRST CONTACT exit gate is met.
