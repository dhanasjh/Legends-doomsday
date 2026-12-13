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

## 1. AdMob: what to enter

**App ID.** In AdMob, open **Apps → Legends: Doomsday → App settings** and copy the App ID. It looks like `ca-app-pub-9761067758707256~1234567890`, with a **~** in it.

**Ad units.** Open **Ad units → Add ad unit** and create these two (you can skip the others):

| Format | Ad unit name | Settings |
|---|---|---|
| **Rewarded** | `Rewarded – bonus coins & spins` | Reward amount `1`, reward item `bonus`. Turn on **Server-side verification** with callback URL `https://<your-api>.onrender.com/api/ads/ssv`. Leave the user ID / custom data fields alone; the app sends them. |
| **Interstitial** | `Interstitial – between runs` | Defaults. Frequency capping is optional, because the app already limits it to 1 per 3 runs and 3 minutes. |

One rewarded unit serves all three video placements: free coins, ×2 rewards and bonus spins.
Each ad unit ID looks like `ca-app-pub-9761067758707256/1234567890`, with a **/** in it.

**Privacy & messaging.** Create a **GDPR** message and a **US state regulations** message. The app already shows the consent form when it is required.

## 2. app-ads.txt

The file is already in the repo at `frontend/public/app-ads.txt` and contains your exact line:

```
google.com, pub-9761067758707256, DIRECT, f08c47fec0942fa0
```

Render's static site serves it at `https://<web>.onrender.com/app-ads.txt`. Enter that same website, `https://<web>.onrender.com`, in **Play Console → Store presence → Store settings → Contact details → Website**. The AdMob crawler reads the website from your Play listing, so the app must be published (at least on a closed track) before verification turns green. That takes 24 hours to 7 days. A custom domain you own is the most reliable host.

## 3. RevenueCat: not needed

The app already does Google Play Billing directly:
- `expo-iap` on the phone
- purchase-token verification against the Google Play Developer API on our server (`backend/monetization.py`)
- idempotent, account-bound grants

RevenueCat would replace that with its own SDK and webhooks. That means a second source of truth for coins, plus a revenue share above $2.5k MTR, and it brings no feature this game needs. **Recommendation: don't add it.** The RevenueCat project open in your browser ("Kingdom Quest") belongs to a different app.

If you later want RevenueCat for its dashboards, set it up like this:
1. Create a project, add a **Play Store** app with the package name, and upload the Play service-account JSON.
2. Import the six product IDs (`coins_small`, `coins_medium`, `coins_large`, `starter_pack`, `suit_nebula`, `remove_ads`).
3. Swap `expo-iap` for `react-native-purchases`, and move the grant logic to a RevenueCat webhook.

That is a separate piece of work.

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

Unset AdMob variables fall back to Google's test ads.

> The repository is **public**. Never commit `.env`, keystores or the Play service-account JSON; `.gitignore` already blocks them. Use repository secrets.

## 6. Device compatibility (checked)

- Android 7.0+ (minSdk 24, about 99% of active devices). targetSdk 36 meets Play's 2026 requirement. The new architecture and edge-to-edge are on.
- Landscape only. Layouts were checked at 780×360 (small phones), 915×412 (typical phones) and 1280×800 (tablets). Safe-area insets handle notches and gesture bars.
- Web build: works in desktop browsers. Ads and purchases are Android-only.

## 7. Before the first Play upload: decisions only you can make

1. **Package name:** done, `com.legends.doomsday` (`frontend/app.json` and `render.yaml`). Use the same id when you create the Play Console app and the AdMob app.
2. **Backend live on HTTPS** (Render + MongoDB Atlas, see DEPLOY_RENDER.md). Switch the API plan to **Starter**, so it doesn't sleep.
3. **Upload key**, either through EAS or `keytool` (ANDROID_BUILD.md §B). Back it up.
4. **Store listing:** app icon `docs/release/store-assets/play-icon-512.png` and feature graphic `docs/release/store-assets/feature-graphic-1024x500.png` are ready (regenerate with `store-assets/src/render.ps1`); add 4+ landscape screenshots, privacy policy URL, Data safety (ads ID, purchase history, app interactions, email), content rating, Contains ads = Yes, In-app purchases = Yes.
5. **Closed testing** with 12+ testers for 14 days, required for new personal developer accounts.
