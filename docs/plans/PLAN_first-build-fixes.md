# PLAN_first-build-fixes — rs7-chess-native

## Title
rs7-chess-native: first GitHub build fixes (.npmrc) and VS Code settings

(Small fixes found while running the first engine-test build, 2026-12-23. Kept in their own plan
so `#commit` archives this one and PLAN_games-analysis-app stays open.)

## Plan
- [x] 1. VS Code settings (user, 2026-12-23): copy `.vscode/settings.json` and
      `.vscode/extensions.json` from rs7-bridge-tracker-native unchanged, so the native projects
      share the same window colours (green `#4d7c0f` title bar and activity bar), save actions
      and the Expo Tools recommendation.
- [x] 2. Build fix (2026-12-23): the GitHub build's `npm ci` failed ("package.json and
      package-lock.json not in sync", missing react-dom, gesture-handler, reanimated, ...).
      The lock file was made on this PC, where npm has `legacy-peer-deps=true` globally; GitHub's
      npm doesn't, so it wants the optional peer packages. Fix: copy rs7-bridgequiz-native's
      `.npmrc` (`save-exact=false`, `legacy-peer-deps=true`) unchanged.
- [x] 3. Earlier build attempts failed at the Expo login ("The bearer token is invalid"): the
      `EXPO_TOKEN` secret held a bad value. User made a new personal token on expo.dev
      (rs7-github-actions-chess) and updated the repo secret (saved 2026-12-22 22:30 UTC); the
      next build passed the login. No file change.

## Changes
### .npmrc
- 2026-12-23: copied unchanged from rs7-bridgequiz-native (`save-exact=false`,
  `legacy-peer-deps=true`) so GitHub's `npm ci` reads the lock file the same way as this PC.
  Checked with `npm ci --dry-run` and the PC's own npm settings switched off: passes with the
  file; with `legacy-peer-deps` off it fails with the same "Missing: react-dom ..." errors as
  the GitHub build.

### .vscode/settings.json, .vscode/extensions.json
- 2026-12-23: copied unchanged from rs7-bridge-tracker-native, so the native projects have the
  same green title bar / activity bar, save actions and Expo Tools recommendation.

## Testing
- [ ] VS Code shows the green title bar and activity bar in this project
- [ ] GitHub → Actions: the Android build (purpose test, profile test) passes "Install packages"
      and goes on to "Build APK"
