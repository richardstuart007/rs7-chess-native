# PLAN_engine-test-build-2 — rs7-chess-native

## Title
rs7-chess-native: engine test build 2 — move-5 test position, arm64-only build (smaller APK),
WASM engine removed, native engine without the network download

(Changes asked for after the first engine-test build, 2026-12-23. Kept in their own plan so
`#commit` archives this one and PLAN_games-analysis-app stays open.)

## Plan
- [x] 1. Test positions (user, 2026-12-23: "it is not a good test to start at the first move
      ....take a real game and start at move 5"): replace the start position in
      `ENGINE_TEST_POSITIONS` with the position after move 5 (ply 10, White to move) of the same
      game as the middlegame position (stricade v 1guyk, gd_gdid 75729, Scandinavian:
      1.e4 d5 2.exd5 Qxd5 3.Nc3 Qa5 4.g3 c6 5.Bg2 Nf6), replayed from its `gd_pgn` on local:
      `rnb1kb1r/pp2pppp/2p2n2/q7/8/2N3P1/PPPP1PBP/R1BQK1NR w KQkq - 2 6`. Middlegame position
      stays.
- [x] 2. APK size (user, 2026-12-23: "the test app is huge...530 mb"). The first test APK held
      `libstockfish-lib.so` (engine (a), ~113.5 MB) four times, once per CPU type (arm64-v8a,
      armeabi-v7a, x86, x86_64) = ~454 MB of 530 MB. ~113 MB per copy means the two NNUE networks
      (109 + 3.4 MB) are built into the engine library, so (a)'s first-Start network download is
      probably not needed (left as is for now). Fix (user agreed): build for arm64-v8a only —
      the dawikk patch's `abiFilters` and the app's `reactNativeArchitectures`. Expected APK
      about 125 MB.
- [x] 3. Remove the WASM engine (b) and what only it used (user, 2026-12-24: "remove wasm and
      other redundancies"; (b) failed on the phone, (a) worked):
      - delete `src/components/EngineWebView.tsx`
      - delete `assets/engine/` (`index.html`, `stockfish-19-lite-single.js` / `.wasm`)
      - `app.config.ts`: remove `withEngineAssets` / `copyEngineFiles` and their constants, and
        `withDangerousMod` from the import if nothing else uses it
      - `src/constants.ts`: remove `ENGINE_WEB_PAGE_URL` and the WebView comments
      - `src/app/index.tsx`: remove the route (b) panel, its state and handlers; one engine panel
      - comments elsewhere that describe two routes (headers of `engineNative.ts`,
        `uciSearch.ts`, `types.ts` as found)
      - uninstall `react-native-webview` (an npm uninstall, needs your approval when it runs:
        Claude never edits package.json's dependency list)
      Kept: `uciSearch.ts`, `EnginePanel`, `NumberField`, `TestButton` (used by engine (a)),
      `expo-file-system` (the network download, until item 4 is decided).
- [x] 4. Native engine without the network download (user, 2026-12-24: "yes add item 4"). The
      engine library is ~113 MB, so the two networks look built in. Remove the 112 MB first-Start
      download and the `setoption EvalFile / EvalFileSmall` commands; show on screen the network
      file(s) the engine says it is using, so the test proves which networks run. Pass: same
      result as build 1 on the middlegame position (depth 20, cp -74, f6e4, ~584 k nodes/s).
      If the engine reports a missing network (or the app closes on Start), the download comes
      back (git history has it).

## Changes
### src/constants.ts
- `ENGINE_TEST_POSITIONS`: 'Start position' replaced by 'After move 5 (stricade v 1guyk)'
  with the FEN above; header and change history updated.

### patches/dawikk-stockfish+0.9.87.patch
- Regenerated: besides the proguard line, both `abiFilters` lines (cmake and ndk) now list only
  `arm64-v8a`, so Stockfish's C++ is compiled once instead of four times. (Stray `.gradle` /
  `build` folders inside the package, probably from VS Code's Gradle tooling, were deleted first
  so they didn't get into the patch.)

### app.config.ts
- New `withArm64Only` / `setArchitectures` step (`withGradleProperties`, from expo/config-plugins
  already installed): sets `reactNativeArchitectures=arm64-v8a` in the generated
  gradle.properties, replacing Expo's default of all four. Constants
  `ANDROID_ARCHITECTURES_PROPERTY` / `ANDROID_ARCHITECTURES`. Checked with a local
  `npx expo prebuild --platform android --no-install` (gradle.properties shows only
  `reactNativeArchitectures=arm64-v8a`; engine files still copied), generated `android/` removed.
  `npx tsc --noEmit` clean.
- Item 3: `withEngineAssets` / `copyEngineFiles`, their folder constants, the `node:fs` /
  `node:path` imports and `withDangerousMod` removed; `configWithEngine` renamed `configArm64`
  (it no longer carries the engine step). Header and change history updated.

### src/components/EngineWebView.tsx, assets/engine/ (item 3)
- Deleted (`git rm`): the WebView engine component, its host page, stockfish.js and the .wasm.

### src/app/index.tsx (item 3)
- One panel, 'Native Stockfish': the WebView state, `handleWebLink`, `handleWebPageError`,
  `openWebEngine`, the second panel, its status note, the "Threads applies to (a) only" note and
  `NO_EXTRA_COMMANDS` removed. Threads is still sent with every search.

### src/constants.ts (items 3, 4)
- Removed `ENGINE_WEB_PAGE_URL` (item 3) and `NNUE_BASE_URL`, `NNUE_BIG_FILENAME`,
  `NNUE_SMALL_FILENAME`, `NNUE_FOLDER` (item 4). Header and change history updated.

### package.json / package-lock.json (item 3)
- `npm uninstall react-native-webview` (approved at the prompt). The dawikk patch is still
  applied afterwards. `expo-file-system` is now unused but kept installed: storing the chess.com
  games on the phone will need it.

### src/engineNative.ts (item 4)
- `ensureNetwork` and the network download removed, with the `expo-file-system` import;
  `openNativeEngine` returns the EngineLink only (no `setupCommands`). Header notes rewritten.

### src/components/EnginePanel.tsx (items 3, 4)
- `openEngine` now returns an EngineLink; `OpenedEngine` type removed, `openedRef` → `linkRef`;
  the search's setup commands are just `extraCommands`. New 'Network' readout row.

### src/types.ts (item 4)
- `SearchReadout.networkText` added; header no longer talks about routes.

### src/uciSearch.ts (item 4)
- New `NETWORK_LINE_START` ('info string NNUE evaluation using ') and helper `addNetwork`:
  `applyInfoLine` collects each network file name Stockfish reports at the start of a search into
  `networkText`. `emptyReadout` sets it to null. Header wording no longer about routes.

`npx tsc --noEmit` clean after items 3 and 4. `.gitignore`'s `*.nnue` line kept (still never
commit a network file).

## Testing
- [ ] GitHub → Actions: the Android build (purpose test, profile test) succeeds
- [ ] The new rs7Chess-test.apk is about 125 MB (was 530 MB)
- [ ] On the Samsung, install it over the old test app; the position buttons are
      "After move 5 (stricade v 1guyk)" and "Middlegame (stricade v 1guyk)", and the FEN under
      them matches the first one when selected
- [ ] The screen shows one panel, "Native Stockfish" (no WASM panel, no WebView note)
- [ ] In airplane mode from the start (no download should happen now), press Start on the
      Middlegame position: Status goes to Searching with no "Downloading" message
- [ ] The Network row shows one or two `nn-….nnue` names
- [ ] Result matches build 1: depth 20, score cp -74, best move f6e4, about 584 k nodes/s,
      about 5.9 s
- [ ] If instead a red error about a network shows, or the app closes on Start: the networks
      are not built in; report it and the download goes back in
- [ ] Also run "After move 5" and note its readout (first reading for that position)
