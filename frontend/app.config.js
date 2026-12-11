// Dynamic layer over app.json.
// * Plain-HTTP traffic is only allowed when the bundled backend URL is itself http:// (on-device
//   testing against a computer on the same Wi-Fi). Store builds use HTTPS.
// * AdMob: ADMOB_ANDROID_APP_ID defaults to Google's public *test* app id, so builds never serve
//   real ads until you set your own id (and EXPO_PUBLIC_ADMOB_* ad unit ids) for a release build.
const GOOGLE_TEST_APP_ID = "ca-app-pub-3940256099942544~3347511713";

module.exports = ({ config }) => {
  const backend = process.env.EXPO_PUBLIC_BACKEND_URL || "";
  const cleartext = backend.startsWith("http://");
  const admobAppId = (process.env.ADMOB_ANDROID_APP_ID || "").trim() || GOOGLE_TEST_APP_ID;
  return {
    ...config,
    plugins: [
      ...(config.plugins || []),
      ["expo-build-properties", { android: { usesCleartextTraffic: cleartext } }],
      ["react-native-google-mobile-ads", { androidAppId: admobAppId, iosAppId: "ca-app-pub-3940256099942544~1458002511", delayAppMeasurementInit: true }],
      ["expo-iap", { android: { store: "play" } }],
    ],
  };
};
