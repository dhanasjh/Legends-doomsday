// Dynamic layer over app.json. Plain-HTTP traffic is only allowed when the bundled backend URL is
// itself http:// (on-device testing against a computer on the same Wi-Fi). Store builds use HTTPS.
module.exports = ({ config }) => {
  const backend = process.env.EXPO_PUBLIC_BACKEND_URL || "";
  const cleartext = backend.startsWith("http://");
  return {
    ...config,
    plugins: [
      ...(config.plugins || []),
      ["expo-build-properties", { android: { usesCleartextTraffic: cleartext } }],
    ],
  };
};
