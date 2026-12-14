# Launch checklist (v1.3.0)

What is done in code, and what only you can do in the Google, AdMob, Render and GitHub dashboards.

## New in 1.3.0

| Feature | Where | Rewards |
|---|---|---|
| **Daily challenges** | Home → CHALLENGES | 3 per day, rotated per player (kills, stage clears, 3-star runs, bosses, elites, arena waves, spins…). 30–150 coins + XP each |
| **Bonus chest** | Challenges → daily column | +150 coins for claiming all 3 daily challenges |
| **Weekly challenges** | Challenges → weekly column | 5–6 bigger goals that reset on Monday 00:00 UTC. 250–600 coins + XP each |
| **Lucky Spin (spin & win)** | Home → LUCKY SPIN | 1 free spin a day, plus 2 bonus spins a day for a rewarded video. Prizes: 25–500 coins, and a 1,000-coin jackpot (about 100 coins on average) |

All of it is server-authoritative. Challenge progress only counts what the server has already validated: run reports, arena results and claims. The server picks the spin prize, and the app only animates to the result. Every payout is a ledger row with a unique ref, so it can never pay twice.

## 1. AdMob

| Item | Value | Status |
|---|---|---|
| App ID | `ca-app-pub-9761067758707256~7821842081` | Done. CI builds use it (`.github/workflows/build.yml`). |
| Rewarded unit ("Rewarded – bonus coins") | `ca-app-pub-9761067758707256/3784186859` | Done. Serves free coins, ×2 rewards and bonus spins. Reward item name doesn't matter. |
| Interstitial unit | not created yet | **To do:** Ad units → Add ad unit → Interstitial, name `Interstitial – between runs`, defaults. Send me the id (or set the GitHub variable `EXPO_PUBLIC_ADMOB_INTERSTITIAL_ANDROID`). Until then CI builds show Google's test interstitial. |
| Server-side verification (SSV) | `https://legends-doomsday-api.onrender.com/api/ads/ssv` | **To do after the API is deployed (§1a).** |

Local device-test APKs always use Google's test ads. Before tapping ads in a CI-built APK on your own phone, add the phone under **AdMob → Settings → Test devices**, because clicking your own live ads can get the AdMob account suspended.

### 1a. Getting the SSV callback URL

The SSV URL is just your API's public HTTPS address plus `/api/ads/ssv`. The address only exists once the backend is deployed:

1. **MongoDB Atlas** (free M0): create a cluster → Database Access: add a user → Network Access: allow `0.0.0.0/0` → **Connect → Drivers** and copy the `mongodb+srv://…` string.
2. **Render**: New → **Blueprint** → pick the GitHub repo `dhanasjh/Legends-doomsday`. Render reads `render.yaml` and creates `legends-doomsday-api` and `legends-doomsday-web`. When asked, paste the Atlas string into `MONGO_URL`, set `CORS_ORIGINS` to `https://legends-doomsday-web.onrender.com`, and set the web service's `EXPO_PUBLIC_BACKEND_URL` to `https://legends-doomsday-api.onrender.com`. `JWT_SECRET` is generated for you. Leave `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON` empty until Play Console exists. Use the **Starter** plan for the API at launch: free instances sleep and can miss AdMob callbacks.
3. When the API shows **Live**, open `https://legends-doomsday-api.onrender.com/api/` (it answers with the API version) (Render shows the exact host on the service page; use that if it differs).
4. Back in AdMob: **Ad units → Rewarded – bonus coins → Server-side verification → Set up and verify callback url**, paste `https://<that host>/api/ads/ssv` and press **Verify URL**. SSV can be added to an existing unit at any time.
5. Set the GitHub variable `EXPO_PUBLIC_BACKEND_URL` to `https://<that host>` (Settings → Secrets and variables → Actions → Variables) and re-run the build. That APK works on any phone, on any network.

Without SSV, rewarded videos still play but the server never pays the reward, because in production it only trusts Google's signed callback.

**Privacy & messaging.** Create a **GDPR** message and a **US state regulations** message. The app already shows the consent form when it is required.

## 2. app-ads.txt

The file is already in the repo at `frontend/public/app-ads.txt` and contains your exact line:

```
google.com, pub-9761067758707256, DIRECT, f08c47fec0942fa0
```

Render's static site serves it at `https://<web>.onrender.com/app-ads.txt`. Enter that same website, `https://<web>.onrender.com`, in **Play Console → Store presence → Store settings → Contact details → Website**. The AdMob crawler reads the website from your Play listing, so the app must be published (at least on a closed track) before verification turns green. That takes 24 hours to 7 days. A custom domain you own is the most reliable host.

## 3. RevenueCat: not needed

The app already does Google Play Billing directly: `expo-iap` on the phone, purchase-token verification against the Google Play Developer API on our server (`backend/monetization.py`), and idempotent, account-bound grants. RevenueCat would replace that with its own SDK and webhooks, giving a second source of truth for coins and a revenue share above $2.5k MTR, with no feature this game needs. **Recommendation: skip it**, and cancel the "Create a project" form.

If you still want a RevenueCat project (for its dashboards only), these are the settings:

| Field | Value |
|---|---|
| Project name | `Legends-Doomsday` |
| Category | Games (or Entertainment) |
| Platform | **React Native** |
| App → store | **Play Store**, package `com.legends.doomsday` |
| Service credentials | the same Play service-account JSON used for `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON` |
| Products | `coins_small`, `coins_medium`, `coins_large`, `starter_pack`, `suit_nebula`, `remove_ads` (all consumable except `suit_nebula` and `remove_ads`) |
| Entitlements | `no_ads` → `remove_ads`; `suit_nebula` → `suit_nebula` |

The app would not talk to RevenueCat until `expo-iap` is swapped for `react-native-purchases` and coin grants move to a RevenueCat webhook. That is a separate piece of work.

## 4. Google Play billing (in-app products)

Create these six product IDs in **Play Console → Monetize → Products → In-app products**:
`coins_small`, `coins_medium`, `coins_large`, `starter_pack`, `suit_nebula`, `remove_ads`.
Then set `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON` on Render (see MONETIZATION.md §2).

## 5. GitHub and CI builds

`.github/workflows/build.yml` runs on every push to `main`:
1. backend tests (with MongoDB)
2. a TypeScript check, lint and the web export
3. a release **APK** (download it from the run's *Artifacts*, install on any phone)
4. a signed **AAB** for Play, once the upload-key secrets exist

**Repository → Settings → Secrets and variables → Actions:**
- **Variables:**
  - `EXPO_PUBLIC_BACKEND_URL`
  - `ADMOB_ANDROID_APP_ID`
  - `EXPO_PUBLIC_ADMOB_REWARDED_ANDROID`
  - `EXPO_PUBLIC_ADMOB_INTERSTITIAL_ANDROID`
- **Secrets:**
  - `ANDROID_UPLOAD_KEYSTORE_BASE64` (`[Convert]::ToBase64String([IO.File]::ReadAllBytes("upload.jks"))`)
  - `ANDROID_UPLOAD_KEYSTORE_PASSWORD`
  - `ANDROID_UPLOAD_KEY_ALIAS`
  - `ANDROID_UPLOAD_KEY_PASSWORD`

The AdMob App ID and rewarded unit have built-in defaults in the workflow, so only `EXPO_PUBLIC_BACKEND_URL` (and later the interstitial id) must be set.

> The repository is **public**. Never commit `.env`, keystores or the Play service-account JSON; `.gitignore` already blocks them. Use repository secrets.

## 6. Device compatibility (checked)

- Android 7.0+ (minSdk 24, about 99% of active devices). targetSdk 36 meets Play's 2026 requirement. The new architecture and edge-to-edge are on.
- Landscape only. Every screen was checked at 640×300 (very small phones), 720×320, 780×360, 915×412 and 1280×800 (tablets). Below 360dp of height all sizes scale down proportionally (to 80% at most), and the system font size is honoured up to 1.1× so large accessibility fonts can't push buttons off-screen (`src/theme.ts`, `useFit`). Safe-area insets handle notches and gesture bars.
- Web build: works in desktop browsers. Ads and purchases are Android-only.

## 7. Before the first Play upload: decisions only you can make

1. **Package name:** done, `com.legends.doomsday` (`frontend/app.json` and `render.yaml`). Use the same id when you create the Play Console app and the AdMob app.
2. **Backend live on HTTPS** (Render + MongoDB Atlas, see DEPLOY_RENDER.md). Switch the API plan to **Starter**, so it doesn't sleep.
3. **Upload key**, either through EAS or `keytool` (ANDROID_BUILD.md §B). Back it up.
4. **Store listing:** app icon `docs/release/store-assets/play-icon-512.png` and feature graphic `docs/release/store-assets/feature-graphic-1024x500.png` are ready (regenerate with `store-assets/src/render.ps1`); add 4+ landscape screenshots, privacy policy URL, Data safety (ads ID, purchase history, app interactions, email), content rating, Contains ads = Yes, In-app purchases = Yes.
5. **Closed testing** with 12+ testers for 14 days, required for new personal developer accounts.
