# FIRST CONTACT — Phase 0.1 Readiness

**Final verification date:** 2026-11-29  
**Result:** **NOT READY for Phase 1 approval.** Unity Hub/Editor, Android Build Support modules and bundled tool versions, a Personal license entry, and ADB device detection were verified. The backup criterion is not met because the only verified ZIP copies are identical and stored on the same physical disk, and Git repository/initial commit verification fails because no repository exists. This report was updated only; no backup was created, no Git repository was initialized, no software was installed, no files were deleted, and the original game/backend/configuration were not changed.

## 1. Project and backup verification

### Project locations and contents

- Original workspace: `C:\Users\admin\last-alliance-main`
- Mission 01 game source: `backend\static\game\game.js`, `backend\static\game\art.js`, `backend\static\game\index.html`, and the vendored `phaser.min.js`.
- Frontend: `frontend\` (Expo/React Native app, screens, API/auth integration and static image/font assets).
- Backend: `backend\server.py`, `backend\requirements.txt`, tests, and `backend\static\game\`.
- Project configuration and history: root and frontend `.gitignore`, `frontend\app.json`, package manifests, `README.md`, and audit/planning reports. There is no workspace `.git` directory.
- Existing assets include the Phaser backgrounds/font, frontend images/fonts, and procedural game art. Their presence does not establish commercial rights; see the prior asset audit.
- The proposed independent Unity location, `prototype\first-contact-unity\`, and its `prototype\` parent are absent. There is no destination conflict.

The workspace currently has 107 files totaling approximately 5.31 MiB. No `.env` file was found in the workspace; this does not establish that deployment secrets are absent from external systems.

### ZIP candidates examined

`C:\Users\admin\Downloads\last-alliance-main.zip` and `last-alliance-main (1).zip` are byte-identical copies:

- Each archive passes Python ZIP integrity testing.
- Both have SHA-256 `359e2aa259f432f6063471d454e1b0dc1434f8d24badf2c9fbbcf01577c9f6b6`.
- The archive contains 85 files. Every one matches the current workspace file at that path byte-for-byte; there were no hash mismatches or archive-only files.
- A fresh coverage check against the current 107-file workspace found 85 archive files matching current files byte-for-byte, 22 current files omitted, no hash mismatches, and no archive-only files. The omissions are newer audit/planning/Phase 0 documentation and the planning ZIP; no application, backend, configuration, or asset file was omitted.
- Both ZIPs are on C:, the same volume as the workspace. C: and D: are partitions of the **same physical disk** (Disk 0, `MAS 512GB`, SATA).

**Backup conclusion:** the ZIPs are verified point-in-time copies of the original application/backend source and assets: all 85 files in each archive match same-path current workspace files byte-for-byte, with no mismatches. They are **not a verified independent backup**: both are identical, on C:, and C:/D: are partitions of physical Disk 0. They also omit 22 current documentation files. A renewed name-only search of C:\Users\admin\Downloads and the top levels of D:\, D:\Apps-Backup, D:\Desktop-Backup-Files, and D:\Softwares found no other project-named backup. No backup on a different physical device, network target, or cloud location was verified. This was not an exhaustive search of all user storage or remote backup services. A database-looking `.backup.gz` in Downloads was not opened or treated as a project backup.

**Sensitive-content warning:** the workspace’s historical `test_result.md` contains plaintext test-account credentials, and it is present in both ZIP snapshots. Credential values are not reproduced here. Treat the ZIPs and that report as sensitive; rotate/revoke the affected test credentials and restrict access to any backup containing them. A credential-like file outside the workspace was not read and is not part of this verification.

### Exact instructions for an independent backup

Use an external drive or approved network/cloud target on a **different physical disk**. D: is not suitable for this purpose because it shares Disk 0 with C:. The following example assumes the external drive appears as `E:`; first verify its actual letter and disk number. Do not use a destination that already exists.

```powershell
$source = 'C:\Users\admin\last-alliance-main'
$destination = 'E:\ProjectBackups\last-alliance-main-phase0_1'

# Confirm E: is physically separate from C: (the disk numbers must differ).
Get-Partition -DriveLetter C,E | Select-Object DriveLetter, DiskNumber
if ((Get-Partition -DriveLetter C).DiskNumber -eq
    (Get-Partition -DriveLetter E).DiskNumber) {
    throw 'E: is on the same physical disk as C:. Choose another backup target.'
}
if (Test-Path -LiteralPath $destination) {
    throw 'Destination already exists. Choose a new, empty backup path; do not overwrite it.'
}

# /E copies subdirectories, including empty ones; /XJ avoids following junctions.
# Do not add /MIR: it can delete destination files.
New-Item -ItemType Directory -Path (Split-Path $destination -Parent) -Force | Out-Null
robocopy $source $destination /E /COPY:DAT /DCOPY:DAT /R:2 /W:2 /XJ
if ($LASTEXITCODE -ge 8) {
    throw "Robocopy reported failure code $LASTEXITCODE"
}

# Compare file counts, relative paths and SHA-256 hashes.
$sourceFiles = Get-ChildItem -LiteralPath $source -Force -File -Recurse
$backupFiles = Get-ChildItem -LiteralPath $destination -Force -File -Recurse
if ($sourceFiles.Count -ne $backupFiles.Count) {
    throw "File-count mismatch: source=$($sourceFiles.Count), backup=$($backupFiles.Count)"
}
foreach ($file in $sourceFiles) {
    $relative = $file.FullName.Substring($source.Length).TrimStart('\')
    $copy = Join-Path $destination $relative
    if (-not (Test-Path -LiteralPath $copy)) {
        throw "Missing backup file: $relative"
    }
    if ((Get-FileHash -LiteralPath $file.FullName -Algorithm SHA256).Hash -ne
        (Get-FileHash -LiteralPath $copy -Algorithm SHA256).Hash) {
        throw "Hash mismatch: $relative"
    }
}
'Backup verified: file counts and SHA-256 hashes match.'
```

The project contains a historical credential-bearing report. Store the backup on encrypted, access-controlled media (or an approved encrypted backup service), and rotate those test credentials. Do not upload the archive to a public or unapproved service.

## 2. Git baseline status and safe procedure

### Observed status

- Git for Windows **2.51.0** is installed.
- Git LFS **3.7.0** is installed.
- Global author name and email are configured; their values are intentionally not displayed.
- `C:\Users\admin\last-alliance-main` is **not** a Git working tree. No Git baseline or commit exists.
- The root `.gitignore` excludes environment files, common credential names, `node_modules`, common web build output, and ZIP archives. It does **not** exclude Unity-generated `Library`, `Temp`, `Obj`, `Logs`, `UserSettings`, or `MemoryCaptures` folders.
- The root ignore file does **not** exclude `test_result.md`, which contains plaintext test-account credentials. Do not stage or commit it as-is.
- The frontend ignore file covers some native signing-file extensions under `frontend\`, but those rules do not provide a complete root-level Unity/release-secret policy.

### Safe baseline procedure — only after the external backup is verified

1. Rotate/revoke the exposed test credentials. Keep the historical report out of Git until it has been safely redacted; if it is retained locally, explicitly exclude `/test_result.md` from the baseline (preferably in the root `.gitignore` after review). Do not stage any `.env`, account data, keys, signing files, or credential backups.
2. Before `git init`, review and extend the root `.gitignore` to include at least:

   ```gitignore
   # Unity generated files and caches
   [Ll]ibrary/
   [Tt]emp/
   [Oo]bj/
   [Ll]ogs/
   [Uu]ser[Ss]ettings/
   [Mm]emoryCaptures/
   [Bb]uild/
   [Bb]uilds/

   # Android build/signing outputs and credentials
   *.apk
   *.aab
   *.jks
   *.keystore
   *.p12
   *.p8

   # Historical report contains exposed test credentials until redacted
   /test_result.md
   ```

   Preserve the existing environment-file rules. Review any exceptions before staging; do not assume ignore patterns protect files already tracked.
3. Then, from PowerShell, initialize and inspect the baseline:

   ```powershell
   Set-Location 'C:\Users\admin\last-alliance-main'
   git init -b main
   git status --short
   git add -A
   git status --short
   git diff --cached --check
   git diff --cached --name-only
   ```

4. Stop if the staged list contains credentials, `.env` files, `test_result.md`, build output, cache folders, or an unexpected file. Review the complete staged set before making the first commit. Only after the independent backup and staged-content review are both confirmed should the owner create a baseline commit and verify it with `git status --short` and `git log -1 --oneline`.

Do not run this procedure until backup verification and credential handling are complete. No repository was initialized and no commit was made in this task.

### Large binary assets

The existing checked image/font assets are modest in size; ordinary Git is reasonable for them at present. For future large `.blend`, `.fbx`, texture-source, animation, or other binary source assets, use Git LFS or an approved versioned artifact store based on actual file sizes and collaboration needs. Git LFS is installed, but no LFS tracking rules were created. Decide and document those rules before adding large files; do not place APK/AAB build outputs in normal Git history.

## 3. Disk-space status

Latest observed logical-volume snapshot (2026-11-29):

| Volume | Free | Total | Physical disk |
|---|---:|---:|---|
| C: | 21.77 GiB | 151.23 GiB | Disk 0 |
| D: | 84.31 GiB | 325.60 GiB | Disk 0 |

These are separate partitions but **not separate physical drives**. The values fluctuate and should be rechecked before project creation or builds. Unity Hub, Editor, and Android module files are now installed on D:; future project/cache/build storage still needs monitoring.

Unity is installed under `D:\6000.3.29f1`. For any separately approved prototype project, use a dedicated path such as `D:\UnityProjects\FIRST-CONTACT` after checking available capacity. Keep in mind D: is a partition of the same physical disk as C:, not an independent backup destination.

Safe cleanup options, for the owner to review manually:

- Use Windows **Settings → System → Storage → Temporary files** and review each category before removal.
- Uninstall unused applications only through Windows **Settings → Apps → Installed apps** after checking what they are.
- Move personal media/documents through the owner’s normal backup process, not by deleting or relocating unknown folders.
- Empty Recycle Bin only after reviewing its contents.
- Do not delete Unity caches, SDK components, project files, Downloads, app data, or personal folders automatically to make room.

No cleanup or file deletion was performed.

## 4. Unity installation and Android toolchain

### Unity

- Unity Hub is installed as Windows package `UnityTechnologies.UnityHub`, version **4.0.2.65535**.
- Unity Editor **6000.3.29f1** is registered in Windows and its executable exists at `D:\6000.3.29f1\Editor\Unity.exe` (file version `6000.3.29.9884414`). The installed `6000.3` line is Unity 6.3; its patch is `6000.3.29f1`.
- The Unity Hub Install Editor list labels the installed editor **Unity 6.3 LTS (6000.3.29f1)**. Its Manage modules screen explicitly marks **Android Build Support**, **OpenJDK**, and **Android SDK & NDK Tools** as **Installed**. The SDK/NDK/JDK version details are recorded below. No Android build was run.
- **License UI check (read-only):** Unity Hub Settings → Licenses lists a **Personal** license with activation date **Jan 15, 2026**. Account identity/details were not opened or reproduced. This verifies a Personal license entry/activation in Hub, but does not determine the publisher's eligibility under current commercial terms.

Official entry points:

- [Download Unity Hub](https://unity.com/download)
- [Unity 6.3 Android environment setup](https://docs.unity.com/en-us/engine/6000.3/manual/platform-specific/android/getting-started/sdksetup)
- [Unity 6.3 supported Android dependency versions](https://docs.unity.com/en-us/engine/6000.3/manual/platform-specific/android/getting-started/sdksetup/supported-dependency-versions)
- [Unity Personal eligibility](https://unity.com/products/unity-personal)

The official Unity Personal page currently states eligibility for individuals and small organizations below US$200,000 in revenue and funds raised over the preceding 12 months. The license is listed in Hub, but the publisher's revenue/funding eligibility is unknown; verify the actual legal entity against current terms before commercial work.

**Remaining verification:** URP package compatibility and a real Android build have not been tested. These are Phase 1 setup/validation items; the installed Android modules themselves are verified in Hub.

### Android SDK/JDK/ADB

- System Android SDK found at `C:\Users\admin\AppData\Local\Android\Sdk`.
- Installed SDK platforms: 34, 35, 36.
- Build-tools: 34.0.0, 35.0.0, 36.0.0, 36.1.0.
- System NDK package: 27.1.12297006; CMake: 3.22.1; command-line tools: `latest`.
- Android SDK license marker exists, but Unity compatibility and the state of all SDK license acceptances were not established.
- `ANDROID_SDK_ROOT` and `ANDROID_HOME` are unset.
- System Java is Eclipse Temurin OpenJDK 21.0.11.10. Unity's bundled OpenJDK is **17.0.21** at `D:\6000.3.29f1\Editor\Data\PlaybackEngines\AndroidPlayer\OpenJDK`; use the Editor-managed toolchain unless version-specific Unity documentation says otherwise.
- Unity-bundled Android SDK contains platforms `android-34`, `android-35`, `android-36`, and `android-37.0`; its build-tools are **36.0.0**, command-line tools **21.0**, and bundled ADB/platform-tools **37.0.1**.
- Unity-bundled NDK `source.properties` reports revision **27.2.12479018**.
- System ADB 36.0.2 is at `C:\Users\admin\AppData\Local\Android\Sdk\platform-tools\adb.exe`; neither ADB executable is on PATH.
- No standalone Gradle executable was found. Unity supplies Android Gradle integration files; no standalone Gradle install is indicated by this inspection.

**Android toolchain status: installed components verified; build readiness not verified.** Unity's bundled SDK/NDK/JDK versions match the version table published in the [Unity 6000.3 supported dependency versions](https://docs.unity.com/en-us/engine/6000.3/manual/platform-specific/android/getting-started/sdksetup/supported-dependency-versions): build-tools 36.0.0, platform-tools 37.0.1, NDK r27c (27.2.12479018), and JDK 17. The installed command-line tools are 21.0. No project was built and no Android build compatibility test was run.

## 5. Android device readiness

**Verified:** Unity-bundled ADB 37.0.1 detected the reported physical device with state `device`: `FUL7Q45PJNEAFYHE`. System ADB 36.0.2 also showed that device. Only the device identifier, model/product metadata, and connection state reported by `adb devices -l` were observed; no personal phone files or data were accessed or changed. This confirms ADB transport, not app installation, gameplay, or device performance.

To prepare a test phone:

1. On the phone, open **Settings → About phone** (on some manufacturers, **Software information**) and tap **Build number** seven times; authenticate if asked.
2. Return to Settings and open **Developer options**. Enable **USB debugging**.
3. Connect the unlocked phone to this PC using a data-capable USB cable. Choose a data/USB mode if Android prompts.
4. Review the RSA fingerprint prompt on the phone and accept it only for this trusted development PC. Do not accept prompts from unknown computers.
5. In PowerShell, verify:

   ```powershell
   & 'C:\Users\admin\AppData\Local\Android\Sdk\platform-tools\adb.exe' devices -l
   ```

   The device should appear with state `device`, not `unauthorized` or `offline`. If it is unauthorized, unlock the phone and review the prompt; do not use ADB commands to access personal files. At this final check, the reported device was detected with state `device`.

Official guides: [Android Developer options and USB debugging](https://developer.android.com/studio/debug/dev-options) and [Android Debug Bridge](https://developer.android.com/tools/adb).

## 6. Final approval criteria

| Criterion | Result | Evidence |
|---|---|---|
| 1. Original game backup | **NOT SATISFIED** | ZIP integrity and file hashes verified, but both copies are identical and on the same physical disk as the project; current documentation is omitted. No independent backup verified. |
| 2. Git repository and initial commit | **NOT SATISFIED** | `git rev-parse --is-inside-work-tree` did not identify a repository; therefore no initial commit or tracked-file review exists. Existing `.gitignore` also does not exclude the historical credential-bearing `test_result.md` or Unity caches/build outputs. |
| 3. Disk space on C: and D: | **CHECKED** | C: 21.77 GiB free; D: 84.31 GiB free. Both are partitions on physical Disk 0, so D: is not backup media separate from C:. |
| 4. Unity 6.3 LTS installation | **SATISFIED** | Unity Hub 4.0.2.65535 and Editor 6000.3.29f1 are installed; editor executable and version metadata verified. |
| 5. Android Build Support, SDK, NDK, OpenJDK | **SATISFIED — installation verified** | Unity Hub Manage modules explicitly shows Android Build Support, OpenJDK, and Android SDK & NDK Tools as Installed. NDK 27.2.12479018 and JDK 17.0.21 match Unity's 6000.3 dependency table. No project build was run. |
| 6. Unity licensing status | **SATISFIED — Hub entry verified** | Hub Licenses lists a Personal license activated Jan 15, 2026. Account details were not exposed. Publisher eligibility under current Unity terms remains an owner/legal confirmation, not determined by this local status check. |
| 7. ADB physical-device detection | **SATISFIED** | Unity-bundled ADB 37.0.1 reports `FUL7Q45PJNEAFYHE` with state `device`. This is not a device gameplay/build test. |

### Remaining blockers and exact next steps

1. Make a current, encrypted, verified backup on a different physical drive or approved secure network/cloud destination; the two ZIPs and D: do not satisfy this.
2. Rotate/revoke credentials present in `test_result.md`; restrict access to that report and the ZIPs. Do not commit the report.
3. Review/update root `.gitignore` for environment/secrets, Unity `Library`/`Temp`/`Obj`/`Logs`/`UserSettings`, build outputs, signing keys, and `test_result.md`.
4. After the backup is verified, initialize Git at the existing project root only after review, then inspect all staged filenames/content and create/verify the initial baseline commit. No repository or commit exists as of this check.
5. In Unity Hub, verify Android Build Support is listed for Editor 6000.3.29f1; resolve Personal-license eligibility for the actual publisher. Confirm URP compatibility before Phase 1.
6. Recheck disk capacity before project creation. D: has more free space but shares physical Disk 0 with C:.
7. Once those criteria are addressed, request Phase 1 approval explicitly. This verification does not authorize creation of the Unity project.

**Stop point:** final Phase 0.1 verification is complete, but **not all seven criteria are satisfied**, so Phase 0.1 is not ready to approve Phase 1. No Unity project, APK/AAB, tests, Git baseline, backup, or device/performance test was created or performed. Wait for the user to address blockers and explicitly approve Phase 1.
