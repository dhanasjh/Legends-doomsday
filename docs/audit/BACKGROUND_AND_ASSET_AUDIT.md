# Background and Asset Audit

**Inspection:** the three game paintings and app icon/splash were visually
opened. Dimensions and compressed file sizes were read from local files.
Copyright/creator ownership cannot be proven from pixels or filenames alone.

## Asset catalogue

| Asset | Dimensions / format | Size | Visual description and quality | Current use | Provenance assessment | Recommendation |
|---|---:|---:|---|---|---|---|
| `backend/static/game/assets/bg_city.jpg` | 1600×893 JPEG | 221,573 B | Wide, cinematic futuristic city at dusk, distant alien craft, smoke and warm horizon. Good atmospheric painting; high contrast and clear lower city silhouette. | Phaser city mission backdrop. | The generator prompt describes AI-generated concept art, but embedded provenance/license is not established. | Retain for Mission 01. Record source/model/license/usage rights; create alternate time/weather layers only if the visual match is maintained. |
| `backend/static/game/assets/bg_boss.jpg` | 1600×893 JPEG | 254,843 B | Ruined city, dominant alien carrier, lightning and green beams. Strong focal center, dark edges. | Phaser stage 3/4 boss backdrop; React missions/splash background via duplicate. | Same provenance caveat; no source metadata. | Retain as Mission 01 signature image if rights are cleared. Add purpose-made variants for different chapters rather than stretching one painting across every boss. |
| `backend/static/game/assets/menu_hero.jpg` | 1600×893 JPEG | 257,231 B | Original-looking blue/gold armored hero on right; warm futuristic skyline, negative space on left. Composition is suitable for a landscape menu. | Frontend login/home via an identical local copy. Phaser's `menu_hero.jpg` copy is not referenced in game code. | AI generator prompt explicitly describes original Titan Prime key art, but actual source/license/contract still need documentation. | Retain for MVP menu after provenance check; derive authored menu/selection compositions from approved originals. |
| `frontend/assets/images/bg_boss.jpg` | 1600×893 JPEG | 254,843 B | Byte-identical to backend copy. | Missions/splash UI. | Same as corresponding backend image. SHA-256 verified identical. | Keep one canonical source in build process or accept duplication only if deployment requires it. |
| `frontend/assets/images/menu_hero.jpg` | 1600×893 JPEG | 257,231 B | Byte-identical to backend copy. | Login/home UI. | Same as corresponding backend image. SHA-256 verified identical. | Same duplication note. |
| `backend/static/game/assets/Rajdhani-Bold.ttf` | TTF | 400,680 B | Font file, not raster art. | Phaser HTML canvas text. | Font license not inspected in this audit. | Record font license and keep copy if game server needs independent delivery. |
| `frontend/assets/fonts/Rajdhani-Bold.ttf` | TTF | 400,680 B | Byte-identical to backend font copy. | Expo UI plus game-style headings. | SHA-256 verified identical; confirm license. | Consider canonical asset packaging; preserve runtime availability in both app and static game if deployment stays split. |
| `frontend/assets/fonts/Rajdhani-SemiBold.ttf` | TTF | 390,340 B | UI font. | Loaded by app theme/UI. | License not checked. | Retain and document. |
| `frontend/assets/fonts/Chivo.ttf` | TTF | 160,636 B | UI text font. | Loaded by app root. | License not checked. | Retain and document. |
| `frontend/assets/fonts/SpaceMono-Regular.ttf` | TTF | 93,252 B | Monospace font. | No use found in current root font loading/screens. | License not checked. | Likely starter/unused; verify before removal in a separate approved cleanup. |
| `frontend/assets/images/icon.png` | 512×512 PNG | 318,353 B | Blue/cyan Emergent “e” app mark. | Expo app icon. | Starter/brand placeholder. | Replace with original approved Legends icon before public release; not in this audit. |
| `frontend/assets/images/adaptive-icon.png` | 512×512 PNG | 318,353 B | Same Emergent mark. | Android adaptive icon foreground. | Starter/brand placeholder. | Replace with artwork designed for Android adaptive safe zones. |
| `frontend/assets/images/splash-image.png` | 336×729 PNG | 118,129 B | Dark grid with Emergent icon and “Start building apps on emergent”. | Expo splash image. | Starter placeholder. | Replace with final original game loading/splash artwork. |
| `frontend/assets/images/app-image.png` | 336×729 PNG | 118,129 B | Appears identical to splash image. | No `app.json`/screen reference found. | Starter placeholder; same file size/dimensions but exact identity not asserted here. | Verify use; likely unused. |
| `frontend/assets/images/favicon.png` | 512×513 PNG | 255,372 B | Emergent-branded icon-like graphic. | Web favicon. | Starter placeholder. | Replace with approved brand favicon. |
| `frontend/assets/images/react-logo.png`, `react-logo@2x.png`, `react-logo@3x.png`, `partial-react-logo.png` | PNG, 100×100; 200×200; 300×300; 518×316 | 6,341; 14,225; 21,252; 5,075 B | React starter graphics. | No current screen references found. | Framework starter assets. | Likely unused; remove only in a separately approved cleanup after full reference/build scan. |

### Game art generated by code (not separate asset files)

`backend/static/game/art.js` creates hero/enemy/boss sprite textures and
animations, city tile layers, ground, coin/fire frames, vehicles, crate,
civilian, debris, laser/projectile/glow/ring/particle textures. It includes
palettes/pose data for Titan Prime, soldier, gunner, brute, Commander Vexar,
civilians and Ravager components. These are original-looking custom
procedural renderings; no individual static sprite-sheet files exist.

## Environment set coverage

| Planned environment | Existing coverage | Work needed |
|---|---|---|
| Destroyed modern city | `bg_boss.jpg` partial fit | Dedicated wide gameplay plates and modular foreground/interior silhouettes. |
| Futuristic metropolitan skyline | `bg_city.jpg`, `menu_hero.jpg` | Multiple lighting/weather variants and in-game depth layers. |
| Military defence base | None identified | Original base establishing art, interior/exterior modular kit, signage and props. |
| Alien invasion battlefield | `bg_city.jpg`/`bg_boss.jpg` partial fit | Mission-specific action plate, foreground combat layers, faction assets. |
| Underground research facility | None | Modular lab corridor/rooms, lights, doors, equipment. |
| Desert war zone | None | Distant terrain plates, heat/haze effects, foreground rocks/structures. |
| Frozen wasteland | None | Snow/ice plates, weather overlays, readable contrast against hero FX. |
| Alien planet | None | Biome-specific sky, terrain, flora/fauna silhouette language. |
| Cosmic battlefield | None | Abstract but readable battle silhouettes and scale cues. |
| Space station | None | Interior modules, viewports, gravity/lighting cues. |
| Dimensional portal world | None | Reusable portal motif, dimensional palette and nonliteral shapes. |
| Multiverse destruction environment | None | Strong controlled composition; avoid noisy effects that obscure combat. |
| Villain fortress | None | Exterior establishers, interior modular combat spaces, faction iconography. |
| Final cosmic battlefield | None | Finale-specific original composition, progressive damage states and endgame lighting. |

## Visual direction recommendation

Preserve the current graphic-novel/cinematic painterly environment look:
wide establishing paintings, dark violet/navy shadows, warm orange practical
light, restrained cyan hero energy, and a distinct alien green/magenta
signature. Use a written palette and lighting bible for characters,
backgrounds, UI, and FX. Keep play-space silhouettes, enemy telegraphs, and
mobile HUD legible at 16:9 and narrow landscape aspect ratios.

Create original commercial-use assets with documented artist/vendor/model
terms, prompt/source records where applicable, and rights review. AI-generated
art is not presumed safe or commercially cleared merely because prompts ask
for original content. Avoid recognizable protected character silhouettes,
logos, costumes, dialogue, and compositions.

## Performance and delivery notes

- Each 1600×893 JPG is roughly 0.22–0.26 MB compressed; decoded pixel memory
  is much larger than download size. Check GPU texture budgets and simultaneous
  scene copies on target phones.
- Current same-image/font copies are byte-identical for the three checked
  duplicate pairs. A canonical pipeline can reduce drift but should preserve
  backend static serving requirements.
- Generated character sprite sheets are runtime canvas textures. Measure boot
  generation time and GPU texture memory before expanding poses/characters.
- No standalone audio clips are included; synthesized SFX are not equivalent
  to a complete soundtrack/cinematic audio package.
- `gen_art.py` writes `.png`; runtime references `.jpg`. Do not run generation
  expecting it to replace current backgrounds without a separately approved
  integration change.

## Art production order

1. Final app branding: icon, adaptive icon, splash, title/menu and loading.
2. Mission 01 character portrait/card, boss-specific UI and victory/defeat art.
3. Mission-specific city plates and foreground layers that preserve current
   scene reads.
4. Shared modular prop/FX library with optimized texture sizes.
5. One coherent environment kit per future chapter vertical slice.
