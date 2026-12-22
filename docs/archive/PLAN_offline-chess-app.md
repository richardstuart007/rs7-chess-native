# PLAN_offline-chess-app — rs7-chess-native

## Title
rs7-chess-native: small offline Expo app. First version = a player's recent games, exported from
rs7-chess to R2, downloaded to the phone and analysed there with Stockfish.

(Replaces PLAN_habits-trainer-offline-app, 2026-12-23: the user chose to start smaller, with
games + on-phone Stockfish instead of the habits trainer.)

## Background (agreed so far, 2026-12-23)

- A native Expo / React Native app, a cut-down rs7-chess that runs without the internet, built the
  same way as rs7-bridgequiz-native (no database, no credentials, no server).
- **Start small, add features later** (user, 2026-12-23). First version: a number of the player's
  games exported from rs7-chess to R2, downloaded to the phone, and analysed **on the phone with
  Stockfish**. Habits are left for later.
- Everything server-side in rs7-chess stays there: chess.com / Lichess / FIDE sync, the 9 daily
  pipeline jobs, `/owner` pages, Postgres access.
- **Scope rule:** anything to do with master games is excluded: master games, master cards,
  master players, the masters database (`POSTGRES_URL1`, `tm*` tables). Only the two tracked
  players' data is exported: `stricade` and `astarrboy`.
- **Data delivery:** one file per player plus a list file of available players. rs7-chess's
  `/owner` writes them; the owner uploads them to R2 by hand (manual refresh, for now; automating
  it would need R2 credentials in rs7-chess, not part of this plan). **Nothing built into the
  app:** at first launch the user picks their player and downloads that file (the one moment the
  app needs the internet); after that it runs fully offline, with a Refresh on tap. The active
  player is remembered on the phone (like bridgequiz's active question set). Only players tracked
  in rs7-chess can have a file.
- **Builds:** no web version; Android builds only on GitHub Actions (`eas build --local`, signed
  with the key held on Expo), never on Expo's servers. No Expo-server build scripts are carried
  over. A development build (if wanted) would also have to come from GitHub.
- A game row in rs7-chess (`tgd_gamesdecon`) holds the PGN (`gd_pgn`) plus players, ratings,
  colour, result, time class / control, termination, end time, ECO, opening name and URL. Saved
  per-move evaluations are in `tgev_game_evals` (`gev_ply`, `gev_san`, `gev_fen_after`,
  `gev_cp`, `gev_best_move(_san)`, `gev_best_line`, `gev_depth`, `gev_cp_change`).


Open sections (scope review, games decisions, rs7-chess export, rest of the app) and the
phone-test result were moved to PLAN_games-analysis-app.md on 2026-12-23, so only the engine
test is archived with this plan.

## Plan

### E. Engine test: THE BLOCKER, done first (user, 2026-12-23)
Nothing else is built until a chess engine is proven to run offline on the phone. Stockfish is not
the only free engine; the engine choice is open.
- [x] E1. Shortlist the engine routes (presented in chat 2026-12-23), user picks which to test:
      - (a) Native Stockfish via an RN package: `@uzigogetta/react-native-stockfish-jsi`,
        `dawikk-stockfish`, `@loloof64/react-native-stockfish`, `react-native-stockfish-android`.
        None verified with Expo SDK 58 / RN 0.88.
      - (b) Stockfish WASM (the same lite single-thread build rs7-chess already uses,
        `stockfish-18-lite-single.js`) in a hidden `react-native-webview`, files bundled, talking
        by `postMessage`. No native C++ build; not yet proven (worker / local-file loading in the
        Android WebView is the risk).
      - (c) A pure-JavaScript engine running in the app itself (no native code, no WebView); weaker
        and slower, and needs a background thread so the screen doesn't freeze.
      - (d) Our own Expo native module wrapping an engine's C++ source (Stockfish or another free
        UCI engine). Most work, full control.
      Other strong free engines (e.g. Koivisto, RubiChess, Xiphos, mostly GPL) have no React Native
      wrapper, so they fall under (d) only.
- [x] E1 answer (user, 2026-12-23): **test (a) and (b) now, before anything else.** If no engine
      works, the project stops.
- [x] E2. (Moved to PLAN_games-analysis-app R1, with the phone test R2 and result R3.) Test criteria: runs with no internet on the user's Samsung; built on GitHub Actions;
      time to reach a given depth on a test position; the screen stays responsive; can stop a
      search; app size added.

npm check (2026-12-23):
| Package | Version | Last published | Notes |
|---|---|---|---|
| `dawikk-stockfish` | 0.9.87 | 2025-12-02 | Stockfish 17, Android + iOS, any RN version declared |
| `@uzigogetta/react-native-stockfish-jsi` | 0.1.8 | 2025-10-02 | declares RN ^0.81 (we're on 0.88: peer mismatch) |
| `@loloof64/react-native-stockfish` | 0.3.3 | 2025-10-09 | few users |
| `react-native-stockfish-android` | 0.3.0 | 2023-05-18 | old, Android only |
| `react-native-webview` | 14.0.1 | 2026-11-04 | maintained; needed for (b) |
| `stockfish` (stockfish.js, GPL-3) | 19.0.2 | 2026-12-10 | rs7-chess uses 18.0.8 `stockfish-18-lite-single` |
None of the native packages has been published in the last year; RN 0.88 (new architecture only)
is the main risk for (a).

Engine test steps (to run on `#code`, once E-T1 to E-T4 are agreed):
- [x] E-T1. Package for (a): **`dawikk-stockfish`**, fallback
      **`@uzigogetta/react-native-stockfish-jsi`** if it won't build (agreed 2026-12-23).
- [x] E-T2. Engine for (b): **stockfish.js 19.0.2**, lite single-thread build (agreed 2026-12-23).
- [x] E-T3. App identity **agreed** (2026-12-23): repo `richardstuart007/rs7-chess-native`, app name
      "rs7 Chess", Android package `com.richardstuart007.rs7chessnative`, scheme
      `rs7chessnative`, APK `rs7Chess.apk`.
- [x] E-T4. **Both positions, depth 20** (agreed 2026-12-23):
      - start position: `rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1`
      - middlegame from stricade vs 1guyk (gd_gdid 75729, Scandinavian, after ply 30, picked on
        local): `r1bq1rk1/1p1n1ppp/2p1pn2/8/N1P1N3/P2P2P1/1P3PBP/1R1Q1RK1 b - - 0 15`
        (rs7-chess has it +55 at depth 20)

Finding (2026-12-23): **route (a) needs Stockfish's NNUE network files, which are large.**
- `dawikk-stockfish` ships no network. Its Android code copies `nn-c0ae49f08b40.nnue` (109 MB)
  and `nn-37f18f62d772.nnue` (3.4 MB) from the app's Android assets, built with `-DNO_INCBIN`.
  The app must supply them: about +112 MB APK. The 109 MB file is over GitHub's 100 MB per-file
  limit, so it can't be committed; the GitHub build would have to download it. Its Android module
  is an old-style bridge module (`com.facebook.react:react-native:+`, AGP 8.5.1): RN 0.88 runs
  it through the interop layer (a risk).
- `@uzigogetta/react-native-stockfish-jsi` ships its own network inside the package
  (`android/src/main/assets/stockfish.nnue`, 61.5 MB; package 124 MB in all): works without
  extra files, about +62 MB APK. Peer RN ^0.81.
- (b) `stockfish-19-lite-single`: 0.03 MB JS + 1.76 MB WASM (lite = small network only). The full
  19 WASM builds are about 95 MB.
- [x] E-T4b. Route (a) package. First answer (user, 2026-12-23): `@uzigogetta/react-native-stockfish-jsi`
      first. **Reopened the same day** after reading its Android code: it installs itself through
      `getCatalystInstance()` + `addBridgeIdleDebugListener`, old-bridge APIs that don't exist in
      RN 0.88 (new architecture only, no bridge), so it very likely fails to load or crashes at
      start. `dawikk-stockfish` uses plain `@ReactMethod` + `RCTDeviceEventEmitter`, which RN's
      interop layer still supports, so it is the more likely of the two to work (but needs the
      network files). **Final (user, 2026-12-23): `dawikk-stockfish` + the two network files.**
      **How the networks get there, changed during `#code` (2026-12-23):** reading the package
      showed its asset-copy helper (`NNUEHelper`) is never called and the engine only looks in its
      working folder, so files in the APK's assets would not be found anyway. Instead the test app
      **downloads the two networks once at first launch** (`expo-file-system`, from
      `data.stockfishchess.org/nn/`) into its document folder and passes their full paths with
      `setoption name EvalFile` / `EvalFileSmall` (standard UCI). APK stays small; no 109 MB file
      in GitHub or the build; first Start of (a) needs the internet. For the real app this is a
      decision to revisit (bundle vs first-launch download, ~112 MB of data).
      Also: the app talks to the package's native module directly (`NativeModules.RNStockfishModule`,
      event `stockfish-output`), not through its JavaScript layer (raw `.tsx` that fails
      type-checking on RN 0.88; a listener that drops all but the latest line per 300 ms; and an
      import that crashes the app if the native part is missing).
- [x] E-T4c. Engine choice delegated to Claude (user, 2026-12-23: "if it doesn't work we go with
      another"). Decision: **one test build with both** (a) `dawikk-stockfish` + networks and
      (b) stockfish.js 19.0.2 lite WASM in a WebView, so one ~20-minute build answers both.
- [x] E-T5. `.claude/CLAUDE.md` created (user asked, 2026-12-23).
- [x] E-T6. `git init` here (**done 2026-12-23**, branch `main`); GitHub repo created (public,
      **done 2026-12-23** by Claude via `gh repo create`, remote `origin` added); user added the
      `EXPO_TOKEN` secret (**done 2026-12-23**, confirmed with `gh secret list`).
- [x] E-T7. Expo SDK 58 app scaffolded (blank-typescript template) and installed: expo-router,
      react-native-safe-area-context, react-native-screens, expo-linking, expo-constants,
      react-native-webview, expo-file-system, dawikk-stockfish; stockfish.js 19.0.2 lite files
      downloaded into `assets/engine/`. Local prebuild check: engine files land in the Android
      assets and autolinking finds `dawikk-stockfish` (generated `android/` removed afterwards).
- [x] E-T8. `eas.json` written (preview / test profiles from rs7-bridgequiz-native) — done.
      User ran `eas init` (**done 2026-12-23**): Expo project
      `@richardstuart007-team/rs7-chess-native` created, `extra.eas.projectId` written into
      app.json. Signing keys: user created both Android keystores on Expo with
      `eas credentials -p android` (**done 2026-12-23**; preview profile for
      `com.richardstuart007.rs7chessnative`, test profile for `...rs7chessnative.test`), so the
      non-interactive GitHub build never has to create one.
- [x] E-T9. GitHub Actions Android workflow copied from rs7-bridgequiz-native (names changed).
- [x] E-T10. Test screen built: position choice, Depth (default 20) and Threads (default 1,
      Stockfish's own default; (a) only) inputs, one shared EnginePanel per route with Start /
      Stop, spinner and readout (status, depth, score, best move, speed, engine time, wall time).
- [x] E-T11. `npx tsc --noEmit` clean (**done**); user `#commit` (**done 2026-12-23**); then the
      user starts a GitHub test build (followed up in PLAN_games-analysis-app R2).
## Changes
- 2026-12-23: `.claude/CLAUDE.md` created (project description, identity, rule exceptions,
  outstanding rs7-chess Stockfish 19 update).

### Repository
- `git init -b main` (E-T6). `.claude/CLAUDE.md` stays untracked (global gitignore).

### Engine research (no project files)
- Test positions chosen (E-T4); middlegame FEN read from local rs7-chess DB (read-only SELECT).
- Checked package contents on unpkg/npm: NNUE network findings recorded under E-T4.

### package.json / package-lock.json
- Created from Expo's blank-typescript SDK 58 template; `main` = `expo-router/entry`; scripts
  reduced to `start` (no web; builds only on GitHub). Dependencies added by install commands only:
  expo-router, react-native-safe-area-context, react-native-screens, expo-linking,
  expo-constants, react-native-webview, expo-file-system (`npx expo install`), dawikk-stockfish
  (`npm install`).

### app.json
- 2026-12-23: `eas init` (run by the user) added `extra.eas.projectId` and
  `extra.router.asyncRoutes.web` (a default it writes; harmless with no web build).
- Identity agreed in E-T3: name "rs7 Chess", slug rs7-chess-native, scheme rs7chessnative,
  Android package / iOS bundle id com.richardstuart007.rs7chessnative, owner
  richardstuart007-team; expo-router plugin, typed routes. No web section.

### app.config.ts
- New, from rs7-bridgequiz-native's: test-build identity ("rs7 Chess (test)", package `.test`).
- `withEngineAssets` prebuild step: copies `assets/engine/` into the Android app's assets so the
  WebView engine loads from the APK with no internet. `/// <reference types="node" />` because
  TypeScript 6 no longer loads @types automatically (@types/node is already present via Expo).

### eas.json
- preview and test profiles (APK), from rs7-bridgequiz-native; no production / submit profiles.

### tsconfig.json, .gitignore, AGENTS.md, assets/*.png
- tsconfig: `@/*` → `src/*` paths as rs7-bridgequiz-native. .gitignore: bridgequiz's version plus
  `*.nnue` (network files never committed). AGENTS.md and icons: Expo template as-is.

### .github/workflows/android-build.yml
- Copied from rs7-bridgequiz-native, names changed (rs7 Chess, rs7Chess.apk, rs7Chess-test.apk).

### assets/engine/
- `stockfish-19-lite-single.js` / `.wasm` (stockfish.js 19.0.2, GPL-3, from unpkg).
- `index.html`: engine host page — runs the engine in a Web Worker, relays UCI both ways
  (`window.sendToEngine` in, `postMessage` out) and reports any failure to the app.

### src/constants.ts
- New: test positions (E-T4), depth 20, default Threads 1, network file names / download URL /
  folder, WebView page URL, TEST_BUILD.

### src/types.ts, src/uciSearch.ts
- EngineLink / SearchReadout types; `runSearch` (uci → setup → isready → position → go depth,
  streams info lines, ends on bestmove; rejects on an engine ERROR line) and `stopSearch`.
  Shared by both routes so their readouts are measured the same way.

### src/engineNative.ts
- Route (a): talks to dawikk-stockfish's native module directly; downloads the two networks on
  first use and returns the EvalFile / EvalFileSmall setup commands.

### src/components/EngineWebView.tsx
- Route (b): hidden 1 x 1 WebView opening the engine page from the APK with file access allowed;
  turns it into an EngineLink. Type cast for the WebView ref (react-native-webview 14 declares it
  without one).

### src/components/EnginePanel.tsx, TestButton.tsx, NumberField.tsx
- One EnginePanel used for both routes (Start / Stop, spinner, readout, error); small shared
  button and number-input components (no existing components to reuse in this new project).

### src/app/_layout.tsx, src/app/index.tsx
- Expo Router stack with one screen; the engine test screen (positions, Depth, Threads, both
  panels, hidden WebView).

## Testing
Engine test (section E). Steps 1–4 are setup before the first build.
- [ ] 1. GitHub: create the public repo `richardstuart007/rs7-chess-native` (empty) and add the
      repo secret `EXPO_TOKEN`
- [ ] 2. PC, in this project: run `npx eas-cli@latest init` and confirm `extra.eas.projectId` was
      added to app.json
- [ ] 3. `#commit` (pushes to GitHub)
- [ ] 4. GitHub → Actions → Android build → Run workflow (purpose test, profile test); wait
      for it to finish (~20+ minutes; the first build also compiles Stockfish's C++)
- [ ] 5. On the Samsung, with internet on: download and install
      https://github.com/richardstuart007/rs7-chess-native/releases/download/test/rs7Chess-test.apk
      and open "rs7 Chess (test)"
- [ ] 6. Under (b): the note says "WebView engine ready" (not an error)
- [ ] 7. Still online: tap Start under (a) once, so it downloads its networks (~112 MB, first use
      only); note any error
- [ ] 8. Switch to airplane mode. With the Start position, Depth 20, Threads 1: Start (a), wait for
      Status Done, note Depth / Score / Best move / Speed / Engine time / Wall time
- [ ] 9. Same for (b)
- [ ] 10. Repeat 8–9 with the Middlegame position
- [ ] 11. (a) again with Threads set to the phone's core count (e.g. 4 or 8): note the times
- [ ] 12. While a search runs, check the spinner keeps turning and the screen scrolls; tap Stop
      mid-search and check Status shows Stopped
- [ ] 13. Note the app's size (Settings → Apps → rs7 Chess → Storage) and send all readings back
