# Google Play store listing: copy and form answers

Paste these into **Play Console → Grow users → Store presence → Main store listing**. Every line below matches what the game really contains. Google rejects listings that promise features the app doesn't have, so update this file if the game changes.

## App details

| Field | Value | Limit |
|---|---|---|
| **App name** | `Legends: Doomsday Hero Battle` | 30 chars (this is 29) |
| Safer alternative name | `Legends: Doomsday` | Use this one if Play flags the subtitle |
| **Short description** | `Suit up as an armored hero, smash alien invaders and defeat the Ravager!` | 80 chars (this is 72) |

The name on the phone's home screen stays "Legends: Doomsday" (from `app.json`). The Play title can be longer.

### Full description (≈2,100 of 4,000 chars)

```
The city is falling. Alien warships tear through the sky, the streets burn, and only one hero still stands. Suit up as Titan Prime and fight back in LEGENDS: DOOMSDAY, a fast landscape superhero action game built for quick, punchy battles on your phone.

⚡ SUPERHERO ACTION THAT FEELS GREAT
• Smash, dash and blast through waves of alien invaders with simple touch controls
• Chain hits into combos: NICE, GREAT, AWESOME, TITANIC… LEGENDARY!
• Fill your gold meter and unleash TITAN NOVA, a screen-wide ultimate blast
• Every final kill lands in dramatic slow motion

👾 STORY MISSIONS & EPIC BOSS FIGHTS
• City Defense: hold the line against the first invasion
• Alien Attack: face elite alien warriors
• Mini-Boss: take down Commander Vexar
• Final Boss: survive the Ravager, the alien warship destroying the city
• Earn up to 3 stars per stage for speed and skill

🏟️ SURVIVAL ARENA
• Endless waves that get harder every round
• Commander Vexar returns every 5th wave
• Beat your personal best and earn coins and XP for every wave

🛡️ COLLECT LEGENDARY SUITS
• 8 hero suits: Titan Prime, Crimson Fury, Shadow Ops, Solar Flare, Emerald Guardian, Aurora Legend, Void Walker and Nebula Sovereign
• Suits are cosmetic: style that never makes the game pay-to-win

🎁 DAILY REWARDS, CHALLENGES & LUCKY SPIN
• Free daily supply drop with a 7-day reward ladder (missing a day never resets your progress)
• Fresh daily and weekly challenges with coin rewards
• Spin the Lucky Spin wheel every day for bonus coins
• 12 trophies to unlock, including exclusive suits
• Level up for coin bonuses and celebrate every milestone

🎵 MADE FOR PLAYING ON THE GO
• Original synthwave soundtrack that rises with the action
• Easy, Normal and Hard difficulty
• Left-handed controls and a reduced-effects mode
• Your progress is saved to your account and syncs across devices

Free to play. Optional ads let you earn bonus rewards, and optional in-app purchases offer coin packs, suits and Remove Ads.

Are you the legend the city needs? Download LEGENDS: DOOMSDAY and save the city before doomsday comes!
```

**How this helps organic search:** Play ranks you on the title, short description and full description, not on hidden keywords. The copy above uses the phrases players actually search for (*superhero game, hero battle, alien invaders, boss fight, survival arena, action game*) naturally, once or twice each. Don't add keyword lists or competitor names: Play penalizes keyword stuffing.

## Category and tags
- **App or game:** Game
- **Category:** Action
- **Tags** (Store settings → Manage tags, up to 5): Action, Superhero, Beat 'em up, Sci-fi, Casual (pick from the list Play offers)
- **Free or paid:** Free

## Contact details (Store settings)
- **Email:** your developer email (required, shown publicly)
- **Website:** `https://legends-doomsday-web.onrender.com` (optional)
- **Privacy policy URL:** `https://legends-doomsday-api.onrender.com/legal/privacy.html`

## Graphics
| Asset | File | Size |
|---|---|---|
| App icon | `docs/release/store-assets/play-icon-512.png` | 512 × 512 |
| Feature graphic | `docs/release/store-assets/feature-graphic-1024x500.png` | 1024 × 500 |
| Phone screenshots | Take on your phone in landscape: Home, a fight with a combo pop-up, Commander Vexar or the Ravager, Survival Arena, Armory, Lucky Spin | 2–8 images, 16:9 landscape, at least 1080 px on the long side |
| Video (optional) | YouTube link of 30 s of gameplay | Strongly helps conversion |

Tip: the first 3 screenshots get the most views. Use a big boss fight, a TITAN NOVA blast, and the Armory suits.

## Release notes (for "What's new" on the Internal testing / Production release)
```
<en-US>
Welcome to LEGENDS: DOOMSDAY!
• 4 story stages with Commander Vexar and the Ravager boss
• Endless Survival Arena
• 8 hero suits, 12 trophies, daily and weekly challenges
• Daily supply drop and Lucky Spin rewards
</en-US>
```

## App content (Policy → App content) answers
| Section | Answer |
|---|---|
| Privacy policy | `https://legends-doomsday-api.onrender.com/legal/privacy.html` |
| App access | "All or some functionality is restricted" → add instructions: *Create an account on the first screen with any email and password. No other login is needed.* (Or give a ready test account's email and password.) |
| Ads | **Yes, my app contains ads** |
| Content rating (IARC) | Category: Game. Violence: **Yes**, cartoon/fantasy violence against non-human (alien/robot) characters, no blood. Sexuality, language, drugs, gambling: **No**. Lucky Spin: answer "No" to real gambling (no real money can be won or bet). User interaction/chat: **No**. Digital purchases: **Yes**. Expected rating: around PEGI 7 / Teen. |
| Target audience | **13–15, 16–17, 18+** (don't select under-13 groups: that triggers Families policy requirements for ads) |
| News app | No |
| Data safety | See below |
| Government app | No |
| Financial features | No |
| Health | No |
| Account deletion | Yes, users can delete. **Delete account URL:** `https://legends-doomsday-api.onrender.com/legal/delete-account.html` |

### Data safety form
- Does your app collect or share user data? **Yes**. Is all data encrypted in transit? **Yes**. Can users request deletion? **Yes**.

| Data type | Collected | Shared | Purpose | Optional? |
|---|---|---|---|---|
| Personal info → **Name** (hero name) | Yes | No | App functionality, Account management | Required |
| Personal info → **Email address** | Yes | No | App functionality, Account management | Required |
| Financial info → **Purchase history** | Yes | No | App functionality | Optional (only if they buy) |
| App activity → **App interactions** (progress, rewards) | Yes | No | App functionality, Fraud prevention | Required |
| Personal info → **User IDs** (account ID) | Yes | No | App functionality, Account management | Required |
| Location → **Approximate location** (IP address, via AdMob) | Yes | **Yes** (Google AdMob) | Advertising or marketing, Fraud prevention | Required |
| App info and performance → **Diagnostics** (via AdMob) | Yes | **Yes** (Google AdMob) | Analytics, Advertising or marketing | Required |
| Device or other IDs → **Device or other IDs** (advertising ID, via AdMob) | Yes | **Yes** (Google AdMob) | Advertising or marketing, Analytics, Fraud prevention | Required |

App interactions are also seen by AdMob (ad views and taps), so mark **App interactions** as shared too, with purposes App functionality, Analytics, Advertising or marketing and Fraud prevention. None of the data is processed ephemerally.

"Shared" means sent to a third party for its own use. AdMob counts as shared; your hosting providers (Render, MongoDB Atlas) count as service providers, which is not sharing.
