# PLAN_phone-test-1-0-12 — rs7-chess-native

## Title
rs7-chess-native: tablet rotation and fixes from the phone test of v1.0.12

## Carried over from PLAN_phone-test-1-0-11 (archived, committed as v1.0.12)
- [ ] R5. (user, 2026-12-28) "When i press the analyse position it does not work." / "I see no
      lines of analysis, so it might be running." Engine code read: no fault found; suspected
      cause is v1.0.11's tiny tab area hiding Stop / the lines. User will retest on the v1.0.12
      reduced layout ("it should be output with a scroll" — the Position tab already scrolls).

## Found in the phone test of v1.0.12
- [ ] R6. (user, 2026-12-28) Installing the v1.0.12 test APK fails with "App not installed".
      Build and link checked OK (200, 152.1 MB). Same failure seen with earlier first installs
      (rs7 apps); fixed then by deleting the download, downloading again and installing from
      My Files → Downloads (restart the phone if it still fails).
      Key finding (user, 2026-12-28): if Android shows the "install from this source"
      (release-assets.githubusercontent.com) prompt, the install passes; if it does NOT
      prompt, the install fails with "App not installed". Not an app/build fault.
      Tablet: installed. Phone: still failing (bridgetracker also gave no prompt there).
- [ ] R7. (user, 2026-12-28, tablet) "The board is way too big, it should revert to the original
      size so that other things can display on the screen." Upright tablet board is full width
      (width − 32), only shrunk to keep 6 table rows. rs7-chess's game board is 480 px (typed
      inline at ChessBoardView_shared.tsx:1155, not a constant). Size to be agreed.
- [ ] R8. (user, 2026-12-29, tablet, v1.0.12) "The board needs to be half the size, it is taking
      up 60% of the screen." (v1.0.12's board is full width; the uncommitted step 2 caps it at
      480.) Agreed 2026-12-29: build the 480 (step 2) and look before going smaller.
- [ ] R9. (user, 2026-12-29, tablet) "The moves (or a selection of them) should always be shown,
      along with their fen analysis (if any)." Agreed: the Moves table beside the board, to its
      right ("The non-native version showed the moves to the right of the board, which is the
      correct place for a tablet"). Step 4.
- [ ] R10. (user, 2026-12-29, tablet) While the game analysis runs, the board shows the position
      being analysed, the Moves panel shows the moves at that position, and that position's
      evaluation is shown under the board: "So ply 11 being analysed, then ply 10 will show on the
      board". Not in rs7-chess (it only shows progress). Agreed: tablet only. Step 5.

## Plan
- [x] 0. User runs (D1 of PLAN_phone-test-1-0-11; Expo's own package, project dependency,
      native module so it is in the next GitHub build):
  npx expo install expo-screen-orientation
- [x] 1. app.json orientation "default"; at start (root _layout) the phone is locked to
      portrait with expo-screen-orientation; the tablet is left free (its sideways layout is
      already coded in game.tsx).
- [x] 2. R7 (agreed 2026-12-28: 480, as rs7-chess): new constant `GAME_BOARD_SIZE = 480` in
      src/constants.ts (no existing constant covers it). game.tsx: on the tablet (upright and
      sideways) `maxBoardSide` = min(480, current value); the phone stays full width. The
      existing shrink-to-keep-6-rows stays as a further limit.
- [x] 2b. (user, 2026-12-28: "yes, remove the 6 rows shrink on the tablet") The upright tablet
      no longer shrinks the board to keep MOVE_TABLE_MIN_ROWS rows (not in rs7-chess): game.tsx
      fitHeight only when sideways, no tab-area minimum; GameTabs loses its minHeight prop;
      MOVE_TABLE_MIN_ROWS removed from constants.ts (no other use).
- [x] 4. R9, tablet only (the phone is unchanged):
      - upright: a row of [board column | Moves table (takes the rest of the width)], then the
        tabs below it, full width;
      - sideways: [board column | Moves table | tabs];
      - the tablet's tabs are Analysis / Position only (Moves is always shown), opening on
        Analysis; GameTabs gets the tab list from game.tsx (GAME_TABS for the phone, a new
        TABLET_GAME_TABS without Moves) and shows MoveTable only when Moves is open;
      - MoveTable itself is unchanged (it already has # / White / Eval / Black / Eval, each
        Eval the score and depth of that move's position, and keeps the current move in view).
- [x] 5. R10, tablet only: runGameAnalysis gets `onPosition(positionIndex)`, called just before
      each position is searched. While a run is going, game.tsx moves the board to that
      position (so the Moves table highlights the move into it, and that row's Eval fills in
      when the search ends). A new eval line under the board (tablet) shows the board
      position's saved eval (score and depth, as the Moves table), or "Analysing…" while that
      position is being searched, or nothing when it has none. Tapping a move during a run is
      allowed, but the next position moves the board on; when the run ends or is stopped the
      board stays where it is.
      Agreed (user, 2026-12-29: "yes eval shows the current board position, and vice versa"):
      the eval line always matches the board, during a run and when stepping through moves.
- [ ] 6. `npx tsc --noEmit`; after `#commit`: `#nativebuild`, test on the phone and the tablet.

## Changes
Step 2 done; Step 2b done (agreed by the user); `npx tsc --noEmit` passes.
Step 0 done 2026-12-29 (package.json: expo-screen-orientation ~58.0.4). Step 1 done
2026-12-29; `npx tsc --noEmit` passes.

### package.json / package-lock.json
- 0: expo-screen-orientation ~58.0.4 added (user ran npx expo install).

### app.json
- 1: "orientation" "portrait" → "default" (the app may turn; the phone is locked in code).

### src/app/_layout.tsx
- 1: a useEffect on useIsTablet(): a phone is locked with lockAsync(OrientationLock.PORTRAIT_UP),
  a tablet unlocked (unlockAsync); a failure is logged ('Screen orientation not set: ...').
  Header and change history.
Steps 4 and 5 done (2026-12-29); `npx tsc --noEmit` passes. Not agreed, to watch on the tablet: on a narrow tablet (600–700 dp wide) the
480 board leaves little width for the Moves table beside it.

### src/analysisRun.ts
- 5: runGameAnalysis / analyseGameRows take `onPosition(positionIndex)`, called just before each
  position is searched. Header and change history.

### src/components/GameTabs.tsx
- 4: `tabs` prop (the tab row comes from game.tsx); `TABLET_GAME_TABS` (GAME_TABS without
  Moves). Header and change history.

### src/components/GameBoardColumn.tsx
- 5: `evalText` / `evalColor` props: the eval line under the bottom player bar (tablet only,
  hidden when ''). Header and change history.

### src/constants.ts
- `GAME_BOARD_SIZE = 480` added (R7: the tablet board, rs7-chess's game board size); header
  entry and change history.
- `MOVE_TABLE_MIN_ROWS` removed (2b: no longer used); header entry removed.

### src/app/game.tsx
- On a tablet `maxBoardSide` = min(GAME_BOARD_SIZE, the old size: width − 32 upright, height
  sideways); the phone is unchanged (full width). Header and change history updated.
- 2b: `fitHeight` only when sideways (the upright tablet board no longer shrinks);
  `isUprightTablet` and `tabAreaMinHeight` removed; no `minHeight` passed to GameTabs.
- 4: tablet layouts: upright a row [board column | MoveTable] then the tabs; sideways [board
  column | MoveTable | tabs]; the phone unchanged. Tablet tabs TABLET_GAME_TABS, opening on
  Analysis (`shownGameTab`: 'moves' shows as the first tablet tab). `isUprightTablet` back (for
  the row), new styles boardRow / movesBox.
- 5: `runPositionIndex` state; `handleRunPosition` keeps it and, on a tablet, moves the board to
  the position being searched; cleared when the run ends. `boardEvalLine` helper: 'Eval: +0.35
  (20)' from the row of the move into the board position (as the Moves table's Eval),
  'Eval: analysing… (depth N)' while the run searches it, '' when none; red when below 0.
  Header and change history.

### src/components/GameTabs.tsx
- 2b: `minHeight` prop removed (header and change history updated).

## Testing
- [ ] Tablet, Game review: the board is no bigger than rs7-chess's (480), with the bars, info
      line and controls at the board's width, and it stays at that size (no shrinking)
- [ ] Tablet upright: the Moves table (# / White / Eval / Black / Eval) is to the right of the
      board, always visible; tapping a move moves the board; the tabs below are Analysis /
      Position only, opening on Analysis
- [ ] Tablet: the eval line under the board shows the position's eval (e.g. "Eval: +0.35
      (20)", red when below 0), the same as that move's Eval in the table; blank on the start
      position or an unanalysed move; it changes with ⏮ ◀ ▶ ⏭ and taps
- [ ] Tablet, Analysis → Analyse game: the board steps through the positions as they are
      searched, the Moves table highlights the move into each, the eval line says "Eval:
      analysing… (depth N)" and then that row's Eval fills in; Stop leaves the board where it is
- [ ] Tablet: turn it sideways — every screen turns; Game review shows the board column, the
      Moves table and the tabs side by side, the board fitting the height; turn back upright
- [ ] Phone: turning it sideways does nothing (stays upright, auto-rotate on or off)
- [ ] Phone: unchanged (full-width board; Moves / Analysis / Position tabs; the board does not
      move during a run)
- [ ] Phone (once it installs): the board is still full width, as v1.0.12
- [ ] R5: Position tab → Analyze Position turns into a red Stop and lines appear (scroll down)
