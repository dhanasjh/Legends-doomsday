# Android builds: device test and Play Store

## A. Test on your own phone (local Wi-Fi, no store)

The test build talks to the backend running on this PC over your Wi-Fi.
Plain HTTP is allowed **only** because the bundled backend URL starts with `http://` (see `frontend/app.config.js`).

1. **Start the backend on all network interfaces:**
   `backend/.venv/Scripts/python -m uvicorn server:app --app-dir backend --host 0.0.0.0 --port 8001`
   (or the `backend` entry in `.claude/launch.json`).
2. **Allow the phone through Windows Firewall** (admin PowerShell, once):
   `New-NetFirewallRule -DisplayName "Doomsday API (dev)" -Direction Inbound -Protocol TCP -LocalPort 8001 -Action Allow -Profile Private,Public`
   Remove it after testing: `Remove-NetFirewallRule -DisplayName "Doomsday API (dev)"`
3. **Check from the phone's browser** that `http://<PC-IP>:8001/api/` shows the API message. The PC's IP was `192.168.1.5` when this was written; check it with `ipconfig`.
4. **Build the APK.** If the PC IP changed, rebuild with the new one:
   ```
   cd frontend
   $env:EXPO_PUBLIC_BACKEND_URL="http://192.168.1.5:8001"; npx expo prebuild -p android --clean --no-install
   cd android; $env:NODE_ENV="production"; .\gradlew.bat assembleRelease
   ```
   Output: `frontend/android/app/build/outputs/apk/release/app-release.apk`.

   **Windows build notes (both are required, learned the hard way):**
   - The SDK's default CMake 3.22.1 ships a Ninja that is not long-path aware, so the build fails with `ninja: error: mkdir(...): No such file or directory`. Install `cmake;3.31.6` with `sdkmanager` and pin it in `frontend/android/local.properties` (gitignored, machine-specific):
     `cmake.dir=C\:\\Users\\<you>\\AppData\\Local\\Android\\Sdk\\cmake\\3.31.6`
   - Even then, keep the build path short. The 2026-12-10 build was made from a mirror at `C:\ld\fe`:
     `robocopy <repo>\frontend C:\ld\fe /MIR /XD .cxx .expo .gradle <repo>\frontend\android\app\build <repo>\frontend\android\build`
     (do **not** exclude every `build` folder, because packages in `node_modules` ship compiled `build/` dirs). `subst` drives do not help: Node resolves them back to the long path.
   - Use JDK 17 (`JAVA_HOME`) and set `ANDROID_HOME` to the SDK. A clean build takes about 15 minutes; incremental builds are faster.
   - The latest test APK is copied to `frontend/dist/LegendsDoomsday-1.1.0-devtest.apk` (gitignored).
   This build is signed with the debug key, so it can be installed on devices but **not** uploaded to Play.
5. **Install** by copying the APK to the phone and opening it (allow "install unknown apps" for your file manager), or with USB debugging: `adb install -r app-release.apk`.

## B. Play Store build (internal testing track)

Play requires an HTTPS backend and a signed AAB. You need to do the following first:

1. **Choose the final package name.** The current one is `com.emergent.lastalliance.nwwmh9`. Change `android.package` in `frontend/app.json` *before the first upload*, because Play never allows changing it afterwards.
2. **Deploy the backend over HTTPS** with `MONGO_URL`, `DB_NAME`, a strong random `JWT_SECRET` (≥32 characters) and `CORS_ORIGINS`, and leave `LD_PACE_SCALE` unset.
3. **Signing:** either
   - **EAS (simplest):** run `eas login`, then `eas build -p android --profile production` with `EXPO_PUBLIC_BACKEND_URL=https://your-api`. EAS creates and stores the upload key. Or
   - **Local:** generate an upload key with `keytool -genkeypair -v -storetype PKCS12 -keystore upload.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000`. Keep it **outside the repo** and back it up, because losing it blocks future updates. Wire it into `android/app/build.gradle` `signingConfigs.release` through `~/.gradle/gradle.properties`, then run `.\gradlew.bat bundleRelease`.
4. **Play Console:** create the app, enrol in Play App Signing, upload the AAB to **Internal testing**, add tester emails, and complete Data Safety (collected: name, email, game progress; no sharing, no ads), the content rating questionnaire and a privacy-policy URL.
5. **Bump `android.versionCode`** in `app.json` for every upload.
