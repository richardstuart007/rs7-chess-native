# PLAN_remove-compare-engine-test — rs7-chess-native

## Title
Remove the Compare and Engine test screens (now redundant)

## Plan
- [x] 1. Delete compare.tsx, compareRun.ts, resultStore.ts, data/compareGame.json, engine-test.tsx,
      EnginePanel.tsx, TestButton.tsx, NumberField.tsx
- [x] 2. index.tsx: remove the two links, their functions and styles; the version stays
- [x] 3. _layout.tsx: remove the two screen entries
- [x] 4. analysisRun.ts: remove runAnalysis, analysePositions and START_FEN (Compare only)
- [x] 5. uciSearch.ts: remove stopSearch (Engine test only)
- [x] 6. types.ts: remove CompareGameFile, NativeResults and ResultFolder
- [x] 7. constants.ts: remove ENGINE_TEST_POSITIONS, ENGINE_TEST_DEPTH, ENGINE_DEFAULT_THREADS and
      SCORE_COLOR_GOOD
- [x] 8. Correct the comments and project notes that describe either screen (change history lines stay)
- [x] 9. `npx tsc --noEmit` (passed). Prettier not run: it is not installed in this project
- [x] 10. constants.ts: GAME_LIST_ROWS_DEFAULT_Player 20 → 10 (games per page on the Games screen;
      user, 2027-01-01). The choices stay 10 / 15 / 20 / 50
- [x] 11. Games screen: a "Columns" multi-select above the games table to choose the columns shown,
      remembered on the tablet (user, 2027-01-01). Every column starts ticked; untick the ones
      not wanted (user). Uses MySelectMulti's untickFromAll (in
      rs7-shared-native 1.0.9, released 2027-01-01; rs7-shared gets the same: keep them in sync).
      a. Update the installed rs7-shared-native 1.0.8 → 1.0.9 (done by #reinstall)
      b. New component GameListColumnsSelect: the Columns box
      c. GameList draws only the chosen columns; the choice is kept in the settings file as
         game_list_columns (gameStore.ts), all columns when none is saved
      d. npx tsc --noEmit
      A filter on a hidden column stays in play, not
      cleared (user); a line above the table names them, e.g. "Also filtered by: Opponent". The
      Refresh / Analyze column always stays
- [x] 12. Replace step 11's Columns box with the column picker shared with rs7-bridge-tracker-native
      (user's brief, 2027-01-01): MyColumnPicker and useHiddenColumns from rs7-shared-native. Games
      list only. The Refresh / Analyze column is not in the list and goes only when every other
      column is hidden (both as recommended; the user sent #code without changing them)
      a. #reinstall to get them
      b. GameList: the button, the pale blue marking, no table when every column is hidden; From
         counts as a filter only when changed from DEFAULT_DATE_FROM_Player
      c. Remove GameListColumnsSelect and its saved setting (never committed)
      d. npx tsc --noEmit

Agreed to leave alone: the engine readout's network name and engine time (part of the search code
Game review runs on), and any old compare/ results file already on the tablet.

## Changes
### Deleted
- src/app/compare.tsx, src/compareRun.ts, src/resultStore.ts, src/data/compareGame.json: the Compare
  screen, its run, its stored results and its built-in game
- src/app/engine-test.tsx, src/components/EnginePanel.tsx, TestButton.tsx, NumberField.tsx: the
  Engine test screen and the components only it used

### src/app/index.tsx
- The Compare and Engine test links, openCompare, openEngineTest and the link styles removed; the
  version text stays at the bottom

### src/app/_layout.tsx
- The engine-test and compare screen entries removed; header corrected

### src/analysisRun.ts
- runAnalysis, analysePositions and START_FEN removed (Compare only)

### src/uciSearch.ts
- stopSearch removed (Engine test only)

### src/types.ts
- CompareGameFile, NativeResults and ResultFolder removed; header corrected

### src/constants.ts
- ENGINE_TEST_POSITIONS, ENGINE_TEST_DEPTH, ENGINE_DEFAULT_THREADS and SCORE_COLOR_GOOD removed

### src/components/AppButton.tsx, src/components/GameAnalysisPanel.tsx, src/engineNative.ts
- Comments only: no longer describe the removed screens

### src/components/GameList.tsx
- The Columns button (shared MyColumnPicker) above the table; headings, filters and rows follow the
  columns not hidden, kept by the shared useHiddenColumns
- A filter in use is marked pale blue behind its box, and in the popup; a filter on a hidden column
  stays in play and the button says so
- A half-typed From date is put back when Date is hidden, as it would block Refresh unseen
- Step 11's first version (GameListColumnsSelect, game_list_columns in gameStore.ts) was replaced
  before it was committed

### src/constants.ts (steps 10 to 12)
- GAME_LIST_ROWS_DEFAULT_Player 20 → 10; GAME_LIST_HEADINGS added (was typed in GameList);
  GAME_LIST_COLUMNS_KEY ('rs7_ch_game_list_columns') added

### package-lock.json
- Clean reinstall: rs7-shared-native 1.0.8 → 1.0.10, and two build-tool data packages
  (electron-to-chromium, node-releases)

## Testing
- [ ] Games screen: the list starts at 10 games per page; 15, 20 and 50 can still be chosen
- [ ] Tap Columns: the popup lists the 10 columns, all on, and "Show all" is faded
- [ ] Turn ECO off: its heading, filter and values go at once, and the button says
      "Columns · 1 hidden"; turn it on and it comes back in the same place
- [ ] Turn them all off: only the button is left, with no table or page buttons; "Show all" brings
      every column back
- [ ] Filter by an opponent and tap Refresh: pale blue shows round that filter box, and its row in the
      popup is pale blue and says "filter on"
- [ ] Hide Opponent: the same games stay and the button says "Columns · 1 hidden filter on"
- [ ] The From date is marked only after it is changed from the date the app starts with
- [ ] Hide columns, close the app fully and open it again: they are still hidden and don't flash up
      first
- [ ] The Termination filter still works as before (tapping one from All leaves just that one)
- [ ] Games screen: the bottom shows only the version number, with no Compare or Engine test links
- [ ] Open a game and run Game Analysis: it counts through the positions, fills in the evaluations, and
      Stop works
- [ ] In the same game, run Position Analysis: the lines appear, and Stop works
- [ ] Openings, Rating Graph, Sync and the Player screen still open from the Games screen
