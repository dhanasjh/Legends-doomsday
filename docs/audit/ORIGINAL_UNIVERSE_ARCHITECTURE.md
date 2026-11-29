# Original Universe and Expansion Architecture

**Current state:** the code implements one selected hero and one four-stage
mission, not a multi-hero/six-chapter content platform. The PRD lists later
scope as deferred; that is planning text, not functionality.

## Capability assessment

| Capability | Current support | Evidence / gap |
|---|---|---|
| Multiple playable heroes | Not supported as a player feature | Server profile always returns `titan_prime`; `Hero` is one concrete class and one generated sprite sheet. |
| Character selection | Not implemented | No roster/select screen, owned hero persistence, or selected-hero field. |
| Unique abilities | One hero's fixed special attack | Hero stats and power values are hard-coded; no ability registry/cooldowns/cost definitions per hero. |
| Character-specific animations | One hero and enemy animation sets | Pose library is keyed by known classes; no extensible character asset manifest/content validation. |
| Different combat styles | Not implemented as data-driven archetypes | One combo/heavy/blast/dodge flow, with some enemy type variation. |
| Weapons/equipment | No player loadout | Commander has a drawn blade; the player has no inventory or equipment schema. |
| Upgradeable powers | No upgrade system | XP determines level display only; no upgrade spend or stat progression. |
| Enemy variations | Some in one mission | Soldier, gunner, brute and drone share base class; there is no cross-chapter enemy catalogue/config authoring system. |
| Multiple boss encounters | Two authored bosses | Vexar and Ravager custom code; adding bosses is manual, not a boss framework. |
| Six connected chapters | Not implemented | One mission constant `m01`, four-stage enum/roster/names, UI text and endpoint payloads are fixed. |
| Progression saves | Limited account progression | User fields support one mission, unlocked stage and mission-completed IDs. No chapter graph/version migration. |

## Required architecture for growth

### 1. Stable content identifiers and versioning

Replace informal stage/mission assumptions with validated content definitions:

- `chapter_id`, `mission_id`, `stage_id`, stable actor/encounter IDs and
  content version.
- Chapter graph/order, unlock rules, prerequisites, completion state and
  migration rules for saves.
- Schema validation at build/test time; server and client content version
  compatibility.
- Keep original Mission 01 IDs/rewards stable during migration. Do not
  silently recalculate balances or reinterpret legacy run records.

### 2. Hero definitions separated from runtime behavior

Define each original hero with:

- stable ID, display name/lore references, role/combat archetype, unlock
  source/ownership, base attributes and progression caps;
- animation/portrait/costume asset manifest and supported states;
- abilities with input binding, costs, cooldowns, damage/area, targeting,
  telegraph and upgrade path;
- weapon/loadout compatibility and accessibility/control options.

Keep common movement/combat framework code separate from per-hero ability
components. Avoid a giant `if heroId` branch. Unique powers should be
composable and data-validated; high-impact mechanics still need authored
behavior and tuning.

### 3. Content modules and game systems

Gradually separate the current scene into stable systems:

- scene/runtime bootstrap and lifecycle;
- input abstraction (touch, keyboard, remapping, accessibility);
- actor/animation controller;
- combat/hitbox/damage and enemy AI state machines;
- encounter/stage triggers, boss encounter definitions;
- camera/effects/audio;
- persistence/reward/report interface;
- UI/HUD overlays;
- content/asset registry and cache lifecycle.

Do not refactor all modules at once. First capture Mission 01 behavior in
regression tests; extract one subsystem at a time with the same observable
behavior.

### 4. Backend domain model

Future systems likely require distinct, validated domain records for player
inventory/ownership, character unlocks, equipment, upgrade levels, currency
ledger, mission/chapter progress, achievement claims, reward grants and
purchase receipts. Add unique idempotency keys and transactional or
reconciliable writes. Never let a client assert that an ad completed, item was
purchased, or mission reward was earned without server/provider verification.

Sensitive economy operations should be tested under concurrent retries,
process interruption and partial database failure. A design review should
choose whether to use Mongo transactions (deployment must support them) or a
durable outbox/reconciliation pattern.

### 5. Asset pipeline for 20 original heroes

Define art style and technical budgets before commissioning a roster:

- silhouette/color palette, scale, camera angle, material language and
  readable enemy/telegraph rules;
- approved source/rights documentation and naming conventions;
- target animation-state contract, texture/model sizes, LODs if 3D, portrait
  crops, UI card exports, localization-safe layout;
- automated asset existence/dimension/import checks and memory budgets.

Twenty heroes are not just twenty illustrations. Each requires gameplay
design, distinctive abilities, movement/combat animation coverage, testing,
portraits/UI, balancing, accessibility, localization and future maintenance.
Build and validate a few contrasting prototypes before setting roster scope.

## Originality and rights

Create names, histories, silhouettes, costume motifs, faction symbols, powers,
dialogue and environments from an original design bible. Do not use
recognizable protected superhero designs or names, team names, logos, story
beats or distinctive dialogue. Obtain commercial-use rights for commissioned
work, fonts, sound and third-party tools. For AI-assisted assets, record
provider/terms/date/model/input/source files and perform human rights review;
“prompted to be original” is not legal clearance.

## Suggested incremental path

1. Secure source versioning and snapshot Mission 01 behavior.
2. Create schemas and a short design bible for a small number of original
   heroes, enemies and chapter identity.
3. Build one content manifest and one configurable enemy/ability using the
   current 2D engine.
4. Add a second playable hero only after character selection, save migration,
   asset loading and combat-style tests work end-to-end.
5. Add chapters with reusable environment/encounter pipelines, not by cloning
   scene code.
6. Evaluate 2.5D only as a separate prototype if 2D visual ceiling blocks a
   demonstrated product objective.
