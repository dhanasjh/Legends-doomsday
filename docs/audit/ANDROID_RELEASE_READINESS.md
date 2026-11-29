# Android Release Readiness

**Conclusion:** Android release readiness is **not established**. This audit
did not install dependencies, configure signing, run Expo Doctor, generate
native files, build an APK/AAB or test a device.

## Configuration review

### Present in `frontend/app.json`

- App name `Legends: Doomsday`, slug `frontend`, version `1.0.0`.
- Landscape orientation and dark UI.
- Android package: `com.emergent.lastalliance.nwwmh9`.
- Adaptive icon path and background color.
- Expo splash image path and style.
- Expo Router, splash, fonts, image, SecureStore, WebBrowser, status bar,
  vector icon and screen orientation plugins.
- Typed routes enabled.

### Present in package manifest

- Expo SDK `58.0.17`, React Native `0.88.0`, React `19.3.0`.
- `react-native-webview`, Expo SecureStore, screen orientation, haptics,
  Gesture Handler, Reanimated and AsyncStorage declared.
- Scripts include Expo start/android/ios/web and lint. No EAS build script or
  test/type-check script is present.

Version compatibility is not certified: no installed dependency tree,
lockfile, Expo Doctor output or native build was available. No dependency
upgrade is recommended by this audit.

## Images and runtime assets

- App `icon.png` and `adaptive-icon.png` exist at 512×512; visually they show
  Emergent starter branding.
- Splash file exists at 336×729, but visually says “Start building apps on
  emergent”. It is not launch-ready product branding.
- Runtime Phaser file and backgrounds/font exist on the backend static path.
  The game loads those assets over the configured API origin, not as bundled
  application assets.
- If backend is unreachable, the game cannot load normally. Hosted backend
  uptime, TLS, caching, CDN policy and backwards compatibility are release
  dependencies.

## Native/build gaps

| Requirement | Snapshot state | Release impact |
|---|---|---|
| Git remote/history | No `.git` directory | No verified source baseline or release provenance. |
| JS lockfile/install | No Yarn/npm lock and no `node_modules` | Dependency resolution/build cannot be reproduced. |
| Python lock | None found | Backend dependency resolution can drift. |
| Backend env | No `.env`; Mongo/JWT values required | Backend startup/deployment not configured. |
| Frontend backend URL | No `.env` | Bundle-time API/game URL not configured. |
| EAS profiles | No `eas.json` | No build profile/artifact configuration present. |
| Android Gradle project | No `android/` directory | No direct Gradle build, SDK/target/manifest/signing verification. Managed Expo generation may be possible but is unconfigured here. |
| Signing | No keystore/secure CI signing setup found | Cannot claim signed release APK/AAB. |
| Native permission review | No `android.permissions` list in app config; no generated manifest | Effective Android permissions remain unverified. |
| Package identity | Set to Emergent-style package value | Confirm intended publisher namespace/package before first store upload; package identity is difficult to change after release. |
| Network security | No native config; backend URL absent | HTTPS, cleartext policy, certificate behavior and offline errors unverified. |
| Play Billing/AdMob | No packages/routes/integration found | No commercial purchase/ad capability is ready. |
| Device QA | None performed in this audit | Compatibility, WebView GPU, orientation, SecureStore and lifecycle unverified. |
| Store materials | No release listing/privacy/data-safety assets or evidence | Play publishing readiness absent. |

## WebView-specific Android concerns

The native game uses JavaScript-enabled WebView and remote HTTP(s) content.
`androidLayerType="hardware"` is requested. The source handles WebView
`onError`, `onHttpError`, and `onRenderProcessGone` (reload). Remaining
unverified areas include:

- full-screen landscape behavior, notches/cutouts and touch coordinate scaling;
- WebView renderer memory and GPU compatibility across Android versions;
- reload behavior after process death or network handover;
- remote HTML/JS caching and backend/game version skew;
- origin allowlist and navigation restriction;
- Android back, app pause/resume and network restoration;
- SecureStore behavior on supported Android versions and token restoration.

## APK/AAB assessment

- **APK:** no artifact build evidence or configured build route in this
  extraction. A managed Expo build may be possible after project restoration
  and compatible service setup; it is not verified.
- **AAB:** likewise no bundle, release profile, signing, Play test track or
  artifact verification exists in this workspace.
- Do not infer either artifact format is ready because `expo start --android`
  is in the package scripts; that command launches development tooling, not a
  signed release build.

## Recommended pre-release checklist (not performed)

1. Restore Git repository and release baseline; verify imported code against
   the original delivered Mission 01.
2. Choose managed EAS or native Gradle ownership and document a reproducible
   build path. Secure signing materials outside repository.
3. Lock and install tested JS/Python dependency graphs; run typecheck/lint,
   backend tests and Expo compatibility diagnostics.
4. Configure HTTPS backend URL and Mongo/JWT secrets in managed deployment;
   verify health, auth, game static paths, report/reward persistence and
   outage behavior.
5. Replace starter branding and verify icon/splash safe zones, naming,
   package/bundle identity and orientation on devices.
6. Build a debug/internal APK and a signed internal AAB. Validate checksums,
   version code, signing certificate, manifest permissions and Play internal
   testing.
7. Test a representative low-, mid- and high-tier Android phone: install,
   registration/login, one full mission, coin ledger, restart, pause/background,
   landscape, multi-touch and WebView process recovery. Capture startup time,
   frame pacing, peak memory, thermal and network-failure data.
8. Complete privacy policy, data-safety, account/data deletion, content
   rating, store listing, support contact, analytics/ads disclosures if later
   added, and staged rollout/rollback procedure.
