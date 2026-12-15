# Step-by-step setup: database, server, ads, products

Do the sections in order. A and B put the game server online. After that the app works on any phone, on Wi-Fi or mobile data, and AdMob gets the URL it needs.

---

## Why the app says "No connection"

Device-test APKs from this PC talk to a server running **on this PC** over home Wi-Fi. That failed for three reasons:

1. The PC's Wi-Fi address changed. The APK was built for `192.168.1.9`, but the PC is now `192.168.1.2`.
2. The game server wasn't running on the PC.
3. Windows Firewall had no rule letting the phone in.

Even with all three fixed, it only works on the same Wi-Fi. The real fix is to put the server online (A + B), then build the APK with that HTTPS address (C).

---

## A. MongoDB Atlas: the database (free)

> The Neon console you have open is a **Postgres** database. This game uses **MongoDB**, so Neon is not needed.

1. Go to **https://cloud.mongodb.com** and sign up (Google sign-in works). If asked, answer the short survey any way you like.
2. **Create a project:** top-left project menu → **New Project** → name `Legends Doomsday` → **Next** → **Create Project**.
3. **Create the free cluster:** click **Create** (or **+ Create** next to Clusters).
   - Pick **M0 (Free)**.
   - Name: `legends-doomsday`
   - Provider: **AWS**, Region: **N. Virginia (us-east-1)**. The Render server is set to Virginia too, so they sit close together.
   - Untick "Preload sample dataset" → **Create Deployment**.
4. **Create the server's database user.** Atlas already made a user for you (e.g. `yourname_db_user`). That one is an **atlasAdmin**, so keep it for yourself and give the server its own, less powerful user:
   1. Left menu → **SECURITY → Database & Network Access** → **Database Users** → **+ ADD NEW DATABASE USER**.
   2. Authentication Method: **Password**.
   3. Username: `ld_api`.
   4. Click **Autogenerate Secure Password**, then **SHOW** and **COPY**. Paste it into Notepad or a password manager for now. Don't put it in GitHub or a chat.
   5. **Database User Privileges** → **Built-in Role** → **Read and write to any database**.
   6. Click **Add User**.
5. **Let the Render server connect.** Same page, left side → **NETWORK ACCESS → IP Access List** → **+ ADD IP ADDRESS** → **ALLOW ACCESS FROM ANYWHERE**. The box fills with `0.0.0.0/0`. Comment: `Render` → **Confirm**. Wait until the status shows **Active** (about a minute). Render servers have no fixed address, so this is required. The password still protects the database.
6. **Copy the connection string.** **Project Overview** → on the `legends-doomsday` card click **Connect** → **Drivers**. (Or use the **Application Development** box: Select → **Python** → **Get connection string**.)
   - Driver **Python**, version **4.7 or later**. Skip the "install pymongo" step.
   - Copy the string in step 3. It looks like:
     ```
     mongodb+srv://<db_username>:<db_password>@legends-doomsday.ab12cd.mongodb.net/?retryWrites=true&w=majority&appName=legends-doomsday
     ```
   - Replace the user name (it may show your admin user) with `ld_api`, and `<db_password>` (including `< >`) with the password from step 4. Example shape:
     `mongodb+srv://ld_api:Xy7...Qp@legends-doomsday.ab12cd.mongodb.net/?retryWrites=true&w=majority&appName=legends-doomsday`
   - This full line is your **MONGO_URL**. Treat it like a password.

---

## B. Render: the game server

> The page you were on, **Generate Blueprint**, *exports* your existing Kingdom Quest project. Don't use it. We create a new Blueprint **from this repo's `render.yaml`**.

1. Go to **https://dashboard.render.com**. Click **+ New** (top right) → **Blueprint**.
2. **Connect the repository.**
   - If you see **Connect GitHub**, click it → **Only select repositories** → choose `dhanasjh/Legends-doomsday` → **Install**. You are sent back to Render.
   - Pick **Legends-doomsday** in the list and click **Connect**.
3. **Blueprint settings:**
   - Blueprint Name: `legends-doomsday`
   - Branch: `main`
   - Blueprint Path: `render.yaml` (default)
4. Render lists what it will create: **legends-doomsday-api** (web service, Python, Virginia) and **legends-doomsday-web** (static site). It asks for the values marked secret:

   | Service | Key | Value |
   |---|---|---|
   | legends-doomsday-api | `MONGO_URL` | the Atlas string from A6 |
   | legends-doomsday-api | `CORS_ORIGINS` | `https://legends-doomsday-web.onrender.com` |
   | legends-doomsday-api | `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON` | leave **empty** for now (needed later for real purchases) |
   | legends-doomsday-web | `EXPO_PUBLIC_BACKEND_URL` | `https://legends-doomsday-api.onrender.com` |

   `JWT_SECRET`, `DB_NAME`, `ANDROID_PACKAGE_NAME` and `PYTHON_VERSION` are filled in automatically.
5. Click **Deploy Blueprint** (or **Apply**). If you deployed before filling `MONGO_URL`, the API deploy fails with `Missing environment variable MONGO_URL` (or `KeyError: 'MONGO_URL'`). Fix it: **legends-doomsday-api → Environment → Edit**, add/paste `MONGO_URL` (and `CORS_ORIGINS`), then **Save, rebuild, and deploy**.

   Otherwise: The first deploy takes about 5–10 minutes. Watch **legends-doomsday-api → Logs** until you see `Application startup complete`.
6. **Check the real addresses.** Open each service. The URL is under its name, e.g. `https://legends-doomsday-api.onrender.com`. If Render added a suffix because the name was taken (e.g. `legends-doomsday-api-x1y2.onrender.com`):
   - API service → `CORS_ORIGINS`: set it to the web site's real URL → **Save, rebuild and deploy**.
   - Web site → `EXPO_PUBLIC_BACKEND_URL`: set it to the API's real URL → **Save, rebuild and deploy**.
7. **Test it:** open `https://<api-url>/api/` in a browser. It should show `{"message": ...,"version":"1.3.0"}`. Open `https://<web-url>/app-ads.txt`. It should show your AdMob line.
8. **Before launch:** API service → **Settings → Instance Type → Starter** ($7/month). Free servers sleep after 15 minutes. The first request then takes ~50 s, and AdMob reward callbacks can be missed.

---

## C. After the server is online

1. **AdMob reward verification (SSV):** AdMob → **Apps → Legends: Doomsday → Ad units** → **Rewarded – bonus coins** → **Edit** → **Server-side verification** → **Set up and verify callback url** → `https://<api-url>/api/ads/ssv` → **Verify URL** → **Save**.
2. **Point the app at the server:** GitHub → `dhanasjh/Legends-doomsday` → **Settings → Secrets and variables → Actions → Variables → New repository variable**: name `EXPO_PUBLIC_BACKEND_URL`, value `https://<api-url>`. If the interstitial unit exists, also add `EXPO_PUBLIC_ADMOB_INTERSTITIAL_ANDROID` with its full id.
3. **Build:** GitHub → **Actions → build → Run workflow** (or ask me to build locally with the URL). Download `legends-doomsday-apk` from the run, install it, and create an account. It works on Wi-Fi and mobile data.

---

## D. Google Play Console: create the six products

RevenueCat (section E) can only import products that already exist in Play, so this comes first. Play only allows products after:
- a **payments profile** is set up (Play Console → **Setup → Payments profile**), and
- a build of the app (AAB) is uploaded to any testing track (e.g. **Test and release → Testing → Internal testing**). The app already declares the billing permission.

Then go to **Monetize with Play → Products → One-time products → Create one-time product**, once per row:

| Product ID (exact) | Name | Description | Suggested price |
|---|---|---|---|
| `coins_small` | Coin Pouch | 1,200 coins for the Armory. | ₹89 / $0.99 |
| `coins_medium` | Coin Chest | 3,500 coins – 15% extra value. | ₹199 / $2.49 |
| `coins_large` | Coin Vault | 9,000 coins – 30% extra value. | ₹449 / $4.99 |
| `starter_pack` | Starter Pack | 2,500 coins + the Solar Flare suit. One per account. | ₹99 / $1.99 |
| `suit_nebula` | Nebula Sovereign Suit | Store-exclusive cosmic armor for Titan Prime. | ₹149 / $1.99 |
| `remove_ads` | Remove Ads | No more ads between missions. Bonus videos stay optional. | ₹249 / $2.99 |

For each one:
1. Enter the Product ID, Name and Description.
2. Under **Purchase options**, add one with ID `buy` and type **Buy**.
3. Set the price and click **Apply prices**.
4. **Save** and **Activate**.

Prices are your choice. Product IDs must match exactly and can never be reused. Play has no "consumable" switch: the app consumes the coin packs itself, so they can be bought again, and keeps the other three as one-time.

To let the server verify purchases, set `GOOGLE_PLAY_SERVICE_ACCOUNT_JSON` on Render (MONETIZATION.md §2). The service account from E2 can be reused.

---

## E. RevenueCat (optional)

> The game **does not use RevenueCat**: it talks to Google Play directly and the server checks each purchase. Completing this section only gives you RevenueCat's dashboards. Nothing changes in the game unless the app is later switched to RevenueCat's SDK. Skipping it is fine.

1. **Project:** RevenueCat → **+ Create new project** → Name `Legends-Doomsday`, Category `Games`, Platform **React Native** → **Create**.
2. **Google service account** (shared with D):
   1. https://console.cloud.google.com → create a project `legends-doomsday`.
   2. **APIs & Services → Library**: enable **Google Play Android Developer API** and **Google Play Developer Reporting API**.
   3. **IAM & Admin → Service Accounts → + Create service account**: name `play-billing`. Grant roles **Pub/Sub Admin** and **Monitoring Viewer** → **Done**.
   4. Open the account → **Keys → Add key → Create new key → JSON**. A `.json` file downloads. Keep it private and never commit it.
   5. **Play Console → Users and permissions → Invite new users**: paste the service account's email. Under **App permissions → Add app** pick Legends: Doomsday, and tick **View app information and download bulk reports**, **View financial data** and **Manage orders and subscriptions** → **Invite user**.
3. **Add the Play app:** RevenueCat project → **Apps & providers → + New → Google Play Store**.
   - App name: `Legends: Doomsday (Android)`
   - Google Play package: `com.legends.doomsday`
   - Service account credentials JSON: upload the file from 2.4 → **Save**.
   - Google can take up to 36 hours before the credentials show as valid.
4. **Products:** **Product catalog → Products → + New**, or **Import** once the credentials are valid. For each of the six:
   - App: the Play app from step 3
   - Identifier: the Play product ID, e.g. `coins_small`
   - Display name: the product name
5. **Entitlements** (for things the player owns permanently): **Product catalog → Entitlements → + New**:
   - `no_ads` → attach `remove_ads`
   - `nebula_suit` → attach `suit_nebula`
   - `starter_pack` → attach `starter_pack`

   The coin packs need no entitlement, because they are consumables.
6. **Offering:** **Product catalog → Offerings → + New**:
   - Identifier `default`, description `Store`.
   - Add one package per product: **Custom** identifier = product id, attach that product.
   - **Make current**.
7. **API key:** **Project settings → API keys** shows the public Google key (`goog_…`). Only needed if the app is later switched to RevenueCat's SDK.
