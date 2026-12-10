# LEGENDS: DOOMSDAY – THE LAST ALLIANCE · PRD

## Original problem statement (summary)
Android-first 2D superhero action game. Current approved milestone: ONE complete playable mission — Mission 01 "THE FIRST INVASION" with original hero TITAN PRIME (blue/gold armor, energy core), 4 stages (City Defense, Alien Attack, Mini-boss, Final boss), touch controls (joystick + punch/heavy/jump/special/dodge), coins & XP economy with no duplicate rewards, victory/defeat, persistent progress. Later phases (20 heroes, AdMob, RevenueCat, 6 chapters, admin dashboard, release prep) are deferred. Budget-conscious.

## User choices
- Mission 01 + simple menus · Email+password account · AI-painted backgrounds + code-drawn characters · Reference images = mood/colour only (no copyrighted characters)

## Architecture
- Expo Router app (landscape locked) → `app/`: index (splash), login, home, missions, game, wallet, settings
- Game module (independent): Phaser 3 at `/app/backend/static/game/` (index.html, art.js = procedural sprite-sheet forge, game.js = scenes Boot/Open/Main/Hud), served at `/api/game/`. Hosted in react-native-webview (native) / iframe (web). Bridge messages: ready/init/report/result/haptic/pause/back/exit/replay.
- Backend FastAPI + MongoDB (template stack; user's spec mentioned Node/Postgres): JWT auth (bcrypt), authoritative mission roster, runs, per-enemy dedupe, unique-ref ledger (transactions), one-time completion bonus.
- Art: Nano Banana backgrounds (bg_city, bg_boss, menu_hero).

## Implemented (2026-06)
- Titan Prime with 16 animations (idle, walk, run, jump, double jump, fall, land, 3-hit punch combo, heavy, energy blast, hurt, dodge, victory, defeat)
- Enemies: soldier, gunner (ranged), armored brute (elite, guard + charge), drones; Commander Vexar (dash, triple/5-shot plasma, jump slam shockwaves, rage phase); The Ravager (cannon barrage, missile rain, low/high laser sweep → core exposed weak point, drone summons, cinematic death)
- Opening cinematic, tutorial prompts, civilians rescue, hazards (fire, falling debris), platforms, parallax, screen shake, hit-stop, particles, synthesized SFX, haptics
- HUD: HP/energy, combo, coins, boss bar, pause (resume/restart/quit), victory & defeat panels (continue/replay, retry/menu), checkpoints per stage, queued re-sync of failed checkpoints
- Android back → pause/resume, app background → pause
- Dashboard, mission select (locked/unlocked/cleared), wallet + history, settings (sound/vibration, logout), auth guard
- Testing: iteration_1 — backend 9/9, frontend full mission flow passed

## Backlog
- P1: Verify on real Android device (Expo Go / build); performance tuning on mid-range devices
- P1: Ultimate attack, more SFX/music
- P2 (later phases, need approval): extra heroes, daily rewards, AdMob, RevenueCat store, more chapters, admin dashboard, release AAB

## v1.1.0 Joy Update (2026-12-10)
- Progression re-enabled under a server-side plausibility contract (`backend/game_rules.py`): sequential stages, roster subsets, server-timed pacing budget, idempotent reports, 2,500/day gameplay coin cap, unique-ref ledger.
- New: TITAN NOVA ultimate, combo ranks, finisher slow-mo, heal orbs, 3-star stage ratings, Survival Arena (boss every 5 waves), daily supply drop (non-punishing 7-day ladder), 12 trophies, Armory (7 cosmetic suits), level-up coin bonus, procedural synthwave music, difficulty / left-handed / reduced-FX settings, privacy page, account deletion, login throttle.
- QA hooks only with `?qa=1`. Release notes and remaining launch tasks: `docs/release/V1_1_LAUNCH_NOTES.md`.
