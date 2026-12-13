// Dynamic layer over app.json.
// * Plain-HTTP traffic is only allowed when the bundled backend URL is itself http:// (on-device
//   testing against a computer on the same Wi-Fi). Store builds use HTTPS.
// * AdMob: ADMOB_ANDROID_APP_ID defaults to Google's public *test* app id, so builds never serve
//   real ads until you set your own id (and EXPO_PUBLIC_ADMOB_* ad unit ids) for a release build.
const GOOGLE_TEST_APP_ID = "ca-app-pub-3940256099942544~3347511713";

// R8 strips classes that are only created by reflection. Room (used by WorkManager, which the AdMob
// SDK pulls in) instantiates the generated *_Impl database by name; without these rules release
// builds crash at launch with "Failed to create an instance of androidx.work.impl.WorkDatabase".
const PROGUARD_RULES = [
  "-keep class * extends androidx.room.RoomDatabase { <init>(); }",
  "-keep class androidx.work.impl.WorkDatabase_Impl { *; }",
  "-dontwarn androidx.room.paging.**",
].join("\n");

module.exports = ({ config }) => {
  const backend = process.env.EXPO_PUBLIC_BACKEND_URL || "";
  const cleartext = backend.startsWith("http://");
  const admobAppId = (process.env.ADMOB_ANDROID_APP_ID || "").trim() || GOOGLE_TEST_APP_ID;
  return {
    ...config,
    plugins: [
      ...(config.plugins || []),
      ["expo-build-properties", { android: { usesCleartextTraffic: cleartext, extraProguardRules: PROGUARD_RULES } }],
      ["react-native-google-mobile-ads", { androidAppId: admobAppId, iosAppId: "ca-app-pub-3940256099942544~1458002511", delayAppMeasurementInit: true }],
      ["expo-iap", { android: { store: "play" } }],
    ],
  };
};
