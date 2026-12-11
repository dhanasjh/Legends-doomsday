# Deploy on Render: backend API + website

`render.yaml` (in the repo root) defines two services:

| Service | What it serves | Example URL |
|---|---|---|
| `legends-doomsday-api` (Python web service) | The API, the game page (`/api/game/`) and the AdMob callback (`/api/ads/ssv`) | `https://legends-doomsday-api.onrender.com` |
| `legends-doomsday-web` (static site) | The web version of the app, plus `/app-ads.txt` at the site root | `https://legends-doomsday-web.onrender.com` |

The Android app is **not** hosted on Render. It ships through Google Play and talks to the API service.

## 1. Database: MongoDB Atlas (Render has no MongoDB)

1. Go to cloud.mongodb.com and create a free **M0** cluster.
2. Create a database user with a strong password.
3. Under **Network Access**, allow `0.0.0.0/0`, because Render's outgoing IPs change.
4. Copy the `mongodb+srv://…` connection string. You will paste it into Render only, never into the repo or chat.

## 2. Create the services

1. In the Render dashboard, choose **New → Blueprint**, connect GitHub, and pick `vdhanasekarann/legends-doomsday`. Render reads `render.yaml`.
2. Fill in the values it asks for:
   - `MONGO_URL`: the Atlas string from step 1.
   - `EXPO_PUBLIC_BACKEND_URL`: the API URL, e.g. `https://legends-doomsday-api.onrender.com`. Use the real name Render shows; it can add a suffix if the name is taken.
   - `CORS_ORIGINS`: the website URL, e.g. `https://legends-doomsday-web.onrender.com`.
   - `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON`: leave empty until you create the Play service account (see MONETIZATION.md).
3. `JWT_SECRET` is generated automatically. **Never** set `IAP_TEST_MODE` or `ADS_TRUST_CLIENT` on Render.
4. When both services are deployed, check:
   - `https://<api>/api/` returns `{"message":"LEGENDS: DOOMSDAY API",...}`.
   - `https://<web>/app-ads.txt` returns the single `google.com, pub-…` line.

The free plan puts the API to sleep after 15 idle minutes, so the first request then takes about 50 seconds. Switch the API to the **Starter** plan before launch.

## 3. Point the app and the stores at it

- **Android build**: set `$env:EXPO_PUBLIC_BACKEND_URL="https://<api>"` before `npx expo prebuild` / `gradlew`. With HTTPS, the cleartext-traffic exception is switched off automatically.
- **AdMob**: on the Rewarded ad unit, set **Server-side verification → Callback URL** to `https://<api>/api/ads/ssv`.
- **Play Console**: under **Store settings → Store listing contact details → Website**, enter `https://<web>`. AdMob looks for `app-ads.txt` at the root of that website, and it can take up to 24 hours (sometimes 7 days) to verify. A custom domain, such as `legendsdoomsday.com` pointed at the static site, is the most reliable option for app-ads.txt and looks more professional on the store page.
