# Security Audit

**Scope:** static review of source/configuration and stored test/report
artifacts. This is not a penetration test. No credential values are reproduced
here.

## Confirmed prior findings

| Finding | Status in this workspace | Risk | Recommended action |
|---|---|---|---|
| Client-supplied gameplay/reward IDs | Confirmed. `ReportIn.defeated` is supplied by the client; server checks IDs against roster, run/user, elapsed time and dedupe, but does not verify game events. | High for coin/XP/progression integrity; modified clients can claim valid IDs and stage outcomes. | Define a server-verifiable progression contract. Treat current client reports as untrusted; use signed/server-authorized encounter state and limits. Keep reward table values unchanged unless separately justified and approved. |
| QA shortcuts in runtime | Confirmed. `window.__ld.qa` exposes `killAll`, `heal`, `teleport` in `game.js`. | High for game integrity; convenient script hooks can manipulate gameplay and trigger report paths. | Gate/remove from production build only after preserving QA workflows in a test-only build. Add a release artifact test asserting hooks absent. User explicitly asked not to remove yet; none were removed. |
| Plaintext test accounts in report | Confirmed in `test_result.md`; exact details omitted. | Account reuse, unauthorized test-environment access, accidental use against production. | Rotate/delete affected test accounts and inspect access logs if that environment is live. Replace plaintext values with redacted test fixture references; restrict report access. |
| Missing env configuration | Confirmed: frontend/backend `.env` files absent; service reads Mongo URL, DB name, JWT secret; frontend reads public backend URL. | App/service cannot start as extracted; careless workaround may leak secrets or use unsafe defaults. | Provision values through secret manager/deployment environment; HTTPS backend URL at bundle time; no committed env secrets. |
| Missing dependency locks | Confirmed: no JS or Python lockfile found. | Non-reproducible dependency graph and supply-chain drift. | Record tested package-manager/Python toolchain and lock resolved dependencies after compatibility checks. |
| Missing Git metadata | Confirmed: `.git` absent. | No visible history, rollback, attribution or repository backup from this workspace. | Restore/create intended remote/history, verify Emergent baseline, protect branches and backup policies before modifications. |
| Missing Android/EAS config | Confirmed: no `eas.json`, Gradle project, `android/`, signing/CI/release profile. | Cannot establish reproducible release artifact from snapshot. | Decide managed EAS versus native workflow and configure in an approved release task. Do not create credentials in source. |

### Critical confirmed reward exploit

The report handler applies the eight-second minimum only when
`result != "defeat"`. For defeat reports it still filters client-supplied IDs
against the stage roster, awards all valid IDs not already rewarded in that
run, and does not require the player to defeat the stage enemies. Starting a
new run resets the run-scoped reward-dedupe set; the start endpoint has no
visible cooldown. Consequently an authenticated caller can repeatedly claim
the stage's roster rewards by submitting a defeat report with roster IDs,
without completing that gameplay. This is stronger than a general
client-trust concern and is a **critical economy-integrity defect**.

The existing test `test_defeat_no_wait` confirms defeat reports are accepted
without waiting, although it tests only a small subset of stage IDs. Do not
repeat or operationalize this behavior outside a controlled test environment.
Fix planning must preserve the configured reward amounts while making reward
eligibility server-verifiable and adding abuse/regression tests.

## Additional source-level risks

### Reward and database consistency

`grant()` inserts a unique transaction row and then increments user balances
as separate operations. Run reward IDs are updated separately. First mission
completion is recorded before the bonus grant. A crash or Mongo failure
between operations can create a ledger/profile mismatch, mark a reward as
claimed before credit, or leave partially updated progression. Idempotent
keys help retries but do not make a multi-write operation atomic.

**Recommendation:** design atomic/reconcilable reward writes and an auditable
ledger before adding purchases or real-money value. Exercise races and
failure injection. Preserve the existing coin/XP amounts during such work.

### Authentication and account protections

- Password minimum is six characters (maximum 128); bcrypt is used.
- JWTs expire after seven days; no refresh/revoke mechanism is visible.
- Login/register rate limits, email verification, password reset, lockout,
  device/session management and abuse alerts are not visible.
- Errors do not expose password hash in public profile, which is positive.
- User data is scoped by authenticated ID for run reports and wallet.
- `AuthProvider.finish()` ignores failure return from token storage. On web,
  the secure-storage methods use AsyncStorage, not platform secure storage.

### WebView, bridge and network

- Native WebView sets JavaScript enabled (needed for Phaser), DOM storage,
  wildcard `originWhitelist`, and has no visible explicit navigation
  allow-list. A compromised/misconfigured game origin may increase exposure.
- Game-to-host bridge checks a `__ld` marker and attempts JSON parsing but
  does not validate an explicit per-message schema, origin, or rate. For
  privileged reports, the backend still authenticates token/run ownership,
  but the client bridge should remain minimal and defensive.
- Web iframe uses wildcard `postMessage` target origin. Receiver checks
  `event.source` against iframe window, a useful source check; use a constrained
  origin when production origin is known.
- CORS allows every origin with credentials disabled. Narrow origins to
  required product web domains when deployment topology is stable.
- API URL is runtime environment supplied. Enforce HTTPS in release config;
  no network security config or cleartext policy was inspected because no
  native project is present.
- Renderer process death causes reload, which discards volatile run/checkpoint
  state.

### QA and diagnostics

- `window.__ld.qa` is in the delivered game code.
- `LogBox.ignoreAllLogs(true)` suppresses all React Native logbox warnings,
  obscuring diagnostic signals in development/QA.
- Static error page sends game error via bridge; native JSON parse failures
  and non-game messages are ignored by design. Review error observability for
  production without logging secrets/PII.

## Secrets and credential handling

No production API key, JWT secret or Mongo password was found in the inspected
source. Environment files are absent and ignored. `backend/gen_art.py`
references an environment key by name but does not embed its value. The
historical plaintext test credentials are the confirmed secret-hygiene
exception; they are not repeated here.

## Release security gates

1. Rotate exposed test account credentials; ensure test credentials cannot
   authenticate to production.
2. Restore source control, branch protection, dependency lockfiles and
   secret scanning.
3. Harden reward reports, transaction consistency and retry/claim behavior.
4. Separate test QA bundle from production bundle and assert no QA hook.
5. Restrict WebView navigation/bridge, HTTPS, CORS and backend network access.
6. Add auth abuse controls and account recovery policy.
7. Verify backups, retention, privacy/data deletion, incident response and
   logs with production deployment owners.
