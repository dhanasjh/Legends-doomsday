# Monetization setup: AdMob, Google Play Billing, Play distribution

The code is finished. Until you complete the account steps below, the app runs in **safe test mode**:
- Google's public test ad units, so no real ads are served and nothing is billed.
- Purchases can only be tested through Play Console license testers.

## What is in the app

| Stream | Where | How it pays out |
|---|---|---|
| Rewarded video: free coins | Store, "FREE COINS" | +60 coins, 3 per day |
| Rewarded video: ×2 coins | Mission and arena result screens | Doubles the run's coins (up to 400), once per run |
| Rewarded video: bonus spin | Lucky Spin screen | One extra spin of the prize wheel (25–1,000 coins), 2 per day |
| Rewarded video: second chance | When the hero falls, once per run | Revives the hero with 60% HP |
| Interstitial (optional) | When you leave a finished run | At most one per 3 runs and 3 minutes; none in a player's first 3 runs; never shown after Remove Ads |
| In-app purchases | Store screen (Home → STORE) | Coin Pouch 1,200, Coin Chest 3,500, Coin Vault 9,000, Starter Pack (one-time: 2,500 coins + Solar Flare suit), Nebula Sovereign suit (store exclusive), Remove Ads |

The rules that protect your revenue:
- All rewards are server-authoritative.
- Ad coins are only paid after AdMob's signed server-side verification (SSV) callback. There is a cap of 8 videos per day.
- Every purchase token is verified with the Google Play Developer API before anything is granted. Tokens are idempotent and bound to one account.
- Prices are set in Play Console, never in code.

## 1. AdMob

1. Go to admob.google.com, then **Apps → Add app → Android**, and link it to the Play listing once that is published.
2. Create two ad units:
   - **Rewarded**. Under *Server-side verification*, set the callback URL to `https://<your-api-host>/api/ads/ssv`.
   - **Interstitial**.
3. Build with your real IDs:
   ```powershell
   $env:ADMOB_ANDROID_APP_ID="ca-app-pub-XXXXXXXX~YYYYYYYY"
   $env:EXPO_PUBLIC_ADMOB_REWARDED_ANDROID="ca-app-pub-XXXXXXXX/1111111111"
   $env:EXPO_PUBLIC_ADMOB_INTERSTITIAL_ANDROID="ca-app-pub-XXXXXXXX/2222222222"
   ```
   If any of these is unset, the build falls back to Google's test IDs.
4. In AdMob, open **Privacy & messaging** and create a GDPR consent message. The app already shows the consent form (UMP) when it is required.
5. Host `app-ads.txt` on your developer website, using the line AdMob gives you.
6. Don't tap your own live ads. Test on a device registered as a test device.

## 2. Google Play in-app products

1. In Play Console, go to **Monetize → Products → In-app products** and create these product IDs exactly:
   - `coins_small`
   - `coins_medium`
   - `coins_large`
   - `starter_pack`
   - `suit_nebula`
   - `remove_ads`

   Set prices and descriptions there.
2. Create a Google Cloud service account and give it the Play Console permission **View financial data / Manage orders**. Download its JSON key and keep it out of the repo.
3. Set these on the backend server:
   ```
   ANDROID_PACKAGE_NAME=<the applicationId in app.json>
   GOOGLE_PLAY_SERVICE_ACCOUNT_FILE=/secure/path/play-service-account.json   # or GOOGLE_PLAY_SERVICE_ACCOUNT_JSON
   ```
4. Add your Google account under **Settings → License testing**. Test purchases on an internal-testing build are then free.

## 3. Backend flags: development only

`backend/.env` on your PC sets `IAP_TEST_MODE=1` and `ADS_TRUST_CLIENT=1`, so the web build can test the store and videos without Google. **Never set them on a production server.** The server logs a warning at startup whenever either flag is on.

## 4. Play distribution (organic downloads)

- Publish through **Internal testing → Closed testing → Production**. New personal developer accounts need a closed test with 12 or more testers for 14 days before production.
- Data safety form: declare *advertising ID*, *purchase history* and *app interactions* (AdMob, Play Billing). Also declare email for accounts. Link a privacy policy.
- Content rating questionnaire: cartoon/fantasy violence. Ads are already limited to rating "T".
- Mark **Contains ads = Yes** and **In-app purchases = Yes**.
- Store listing: use a landscape gameplay video and 6 or more screenshots (hero, boss, arena, store). The feature graphic is 1024×500. Short description example: "Suit up, smash alien invaders, protect the neon city."
- Store discovery: pick the right category (Action), add keywords naturally to the description, and encourage ratings. A good time for a review prompt is after the first boss victory. Plan seasonal events and custom store listings for user-acquisition campaigns, such as Google App campaigns.
