# PLAN_dawikk-gradle-patch — rs7-chess-native

## Title
rs7-chess-native: patch dawikk-stockfish's Android build file for the newer Android build tools

(Build fix found in the first engine-test build, 2026-12-23. Kept in its own plan so `#commit`
archives this one and PLAN_games-analysis-app stays open.)

## Plan
- [x] 1. The GitHub build (run 51191723488) failed in Gradle evaluating `:dawikk-stockfish`: its
      `android/build.gradle` line 46 uses `getDefaultProguardFile('proguard-android.txt')`, which
      the Android Gradle plugin 9 used by Expo SDK 58 no longer accepts (must be
      `proguard-android-optimize.txt`). The package is a year old and doesn't know AGP 9.
      **Fix chosen (user, 2026-12-23): patch the package with `patch-package`.** If further
      Gradle errors follow, the agreed fallback is to build with route (b) only for now.

## Changes
### package.json / package-lock.json
- 2026-12-23: `patch-package` 8.0.1 added as a dev dependency (`npm install --save-dev`,
  approved); `postinstall: patch-package` script so every install, including GitHub's `npm ci`,
  re-applies the patches.

### patches/dawikk-stockfish+0.9.87.patch
- 2026-12-23: one line in `dawikk-stockfish/android/build.gradle`: `proguard-android.txt` →
  `proguard-android-optimize.txt` (AGP 9 rejects the old file; `minifyEnabled false`, so no
  effect on the build output). Checked with a clean `npm ci` (PC npm settings off): the patch is
  applied; `npx tsc --noEmit` clean.

## Testing
- [ ] GitHub → Actions: the Android build (purpose test, profile test) gets past
      "A problem occurred evaluating project ':dawikk-stockfish'" and finishes "Build APK"
- [ ] The build log's "Install packages" step shows "Applying patches... dawikk-stockfish@0.9.87 ✔"
