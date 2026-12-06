# UX and Player Engagement Review

**Audit date:** 2026-12-05  
**Scope:** Source-based review only; player testing, age rating and device UX
validation were not performed.

## Current player journey

1. An animated app splash displays the game name and routes to login or home
   after a short delay.
2. The player registers/logs in, then sees a landscape dashboard with profile
   summary, Titan Prime label, campaign card and PLAY.
3. Mission selection shows four stage cards; locked stages are unavailable.
4. The game loads from the backend into a WebView (native) or iframe (web).
   Mission 01 opens with a cinematic, tutorial prompts, a left-side joystick
   and five action controls plus pause.
5. The local game tracks health, energy, combo, kills, civilian count and
   provisional coins. Stage reports and final rewards are sent to the API.
6. The current backend deliberately rejects all owned-run reports with HTTP
   503. Local play may proceed, but saved stage unlocks, mission completion,
   coins and XP do not update. Checkpoint UI says “pending/retrying,” while
   victory shows a sync error and defeat does not clearly surface the failure.

This journey is inferred from source. It was not performed end to end.

## What is already engaging in concept

- A clear superhero fantasy: Titan Prime, blue/gold armor, energy core, cape
  and a city-defense objective.
- Responsive-arcade ingredients in source: three-hit punch sequence, heavy
  attack, energy blast, dodge/invulnerability, hit-stop, haptics, camera shake
  and collectible pickups.
- Distinct enemy roles: melee soldier, ranged gunner, guarded brute and
  summoned drone.
- Bosses have visually telegraphed attack families and a readable Ravager
  core-exposure damage window.
- A short prompted tutorial, civilian-rescue beat, stage banners and a local
  victory sequence provide structure and feedback.
- The dark neon palette and procedural character art are visually coherent.

These are design/source observations, not proof of responsive or enjoyable
play.

## Top UX problems to resolve before release

1. **Progress and reward feedback contradicts the backend.** The server returns
   503 for all mission reports, while screens advertise earnable coins,
   completion rewards, stage unlocks and server-verified wallet balances.
   The pending retry behavior treats a permanent disabled response like a
   transient outage. Tell the player accurately and do not display a successful
   reward state until the server confirms it.
2. **The splash promises six chapters, but the shipped scope is one mission.**
   Align marketing copy and in-app copy with the actual one-mission release.
3. **Continue and checkpoint meanings are unclear.** A stage restart rebuilds
   the stage rather than restoring the player’s mid-stage state; progress
   reports do not currently save.
4. **Controls and difficulty are not validated.** The game has no input
   remapping, left-handed layout, button-size setting, difficulty option, or
   measured multi-touch behavior. Combat uses mixed hitbox approaches.
5. **Account/accessibility/privacy UX is incomplete.** There is no account
   deletion flow, parent/guardian control, privacy/data explanation, explicit
   control accessibility options, or documented age rating.

## Recommendations by requested engagement area

| Area | Recommendation | Player benefit | Priority |
|---|---|---|---|
| Fun/responsive combat | First measure input-to-action and hit-confirm time on devices. Tune punch windows, dodge invulnerability, hitboxes and enemy recovery only against repeatable combat tests. | Attacks feel fair and reliably connect. | P0 |
| Clear objectives | Keep one concise objective visible during each stage (defend, clear wave, rescue, defeat boss); explain special energy costs and boss tells with icons/text as well as color. | Less confusion and fewer missed mechanics. | P0 |
| Short sessions | After baseline playtime is measured, set a target for each stage segment and make pause/resume reliable. Do not add timers or streak pressure. | Easier play in short family sessions. | P1 |
| New-player tutorial | Keep the current action-prompt tutorial but allow replay, pause, skip, and optional practice in a safe arena. Avoid assuming that the player understands gestures from text alone. | Better onboarding and recovery from missed prompts. | P1 |
| Hero costumes/customization | Later, add earned, non-stat-affecting palette/costume choices; no loot boxes or pay-to-win upgrades. | Personal expression without combat imbalance. | P2 |
| Daily practice | If added later, make it an optional offline practice seed with a clear end and no streak loss, push pressure or escalating reward. | A lightweight reason to practice without manipulative retention. | P2 |
| Skill achievements | Add transparent, skill-based achievements after secure progression exists; show criteria and make claims server-verifiable. | Goals that reward mastery rather than grinding. | P2 |
| Boss readability | Maintain warning markers and attack names; add an accessible icon/shape cue and a safe first demonstration before damage. Test timing at varied frame rates. | Boss attacks feel learnable and fair. | P0 |
| Sound/victory | Add a short, original and optional music loop only after device/audio testing; preserve synthesized SFX, add user-controlled volume, and avoid startling peaks. | Stronger atmosphere and satisfying completion. | P1 |
| Reward feedback | Until the report API is ready, remove or clearly label provisional/unavailable rewards. When enabled, show only server-confirmed balances and a visible retry/error state. | Trustworthy, understandable progression. | P0 |
| Accessibility/difficulty | Offer larger buttons, left-handed control placement, reduced flashing/shake, independent sound/haptics, high-contrast cues and a forgiving difficulty setting. Verify screen reader reachability for app UI. | Broader access and safer play for younger players. | P1 |
| Family-friendly presentation | Keep violence non-graphic, explain the fictional conflict in age-appropriate language, publish an age/content rating, minimize personal data, provide account deletion/support and guardian-facing privacy information. | Safer, more transparent use by families. | P0 |

## Child/family safeguards

- Do not add chat, direct messaging, public profiles, location sharing or
  unrestricted player-to-player communication.
- Do not add ads, purchases, loot boxes, gambling mechanics, daily streak loss,
  limited-time pressure, or reward schedules designed to maximize compulsive
  play.
- The current account asks for a name, email and password. Before targeting
  children, document why each field is needed, how long it is retained, how a
  parent/guardian can request deletion, and which age/privacy obligations apply
  in target markets.
- Keep any future store links or external links behind a clear guardian-aware
  flow. There is no payment integration in the reviewed manifest/code, and
  none should be enabled for this first release.
- Provide clear offline/network status and avoid implying that a child earned
  permanent coins when the server rejected the report.
- Run a content-rating and family-policy review on final art, text, sounds and
  store assets; this audit does not assign an age rating.

## UX acceptance checks

Before calling the experience ready:

1. A new player can start, pause, resume, finish/fail and understand what was
   saved without hidden network assumptions.
2. A permanent 503/error is explained as “not saved,” not “pending retry,” and
   no unconfirmed reward is presented as earned.
3. A player can complete a stage with touch controls at the smallest supported
   screen size without unintended simultaneous actions.
4. Boss attack warnings remain distinguishable without relying only on color.
5. An adult can find privacy, support and account deletion information.
6. No child-facing flow uses ads, purchases, gambling, stranger communication,
   or manipulative streak/time pressure.

## Evidence limits

This review did not involve children, parents, accessibility users, usability
interviews, gameplay capture, Android devices, or live reward service calls.
Recommendations are design guidance to validate with a representative,
consented test group; they are not usability findings.
