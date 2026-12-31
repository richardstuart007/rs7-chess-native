# PLAN_games-analysis-app — rs7-chess-native

## Title
rs7-chess-native: first real version. A player's games, downloaded to the phone from chess.com
and analysed there with the native Stockfish engine (dawikk-stockfish).

**Change of direction (user, 2026-12-23): "the data need to come from chess.com, not r2".** The
games come straight from chess.com's public API, not from an rs7-chess export on R2. Everything
below that mentions the export, R2 or the list file is superseded where it conflicts; the items
affected are marked. Open questions from this change: D1–D4.

(Follows PLAN_offline-chess-app, 2026-12-23: that plan built the engine test and is archived with
its commit. The open sections were moved here: the engine result, scope review, games decisions,
the rs7-chess export and the rest of the app.)

## Background (agreed so far, 2026-12-23)

**Tablet first (user, 2026-12-30):** build everything for the tablet, mirroring rs7-chess in
full. At a later stage the user looks at it on the phone and decides what to strip out there. No
phone-only cuts are designed before then.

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
- Engine test (PLAN_offline-chess-app, archived): one test build with both (a) `dawikk-stockfish`
  + the two NNUE networks downloaded at first use and (b) stockfish.js 19.0.2 lite WASM in a
  hidden WebView.

## Plan

### E-R. Engine test result (from PLAN_offline-chess-app)
- [x] E-R0. dawikk-stockfish Gradle build fix (patch-package): moved to PLAN_dawikk-gradle-patch
      (2026-12-23), committed and archived on its own. If further Gradle errors follow, the agreed
      fallback is to build with route (b) only for now.
- [x] E-R0b / E-R0c. Move-5 test position and arm64-only build (smaller APK): moved to
      PLAN_engine-test-build-2 (2026-12-23), committed and archived on its own.
- [x] E-R0d. WebView engine (b) on the phone (user, 2026-12-23, first test build): "the stockfish
      wasm is taking a long time", then "the wasm is producing nothing yet", then **"The wasm
      failed but the other worked"**. Not diagnosed further: engine (a) works, so (b) is dropped.
- [x] E-R0f. Remove engine (b) and its leftovers: agreed for build 2 (user, 2026-12-24: "remove
      wasm and other redundancies"), PLAN_engine-test-build-2 item 3.
- [x] E-R0g. **(done: networks are built in, the download was dropped (build 2))** Test engine (a) without downloading the NNUE networks: `libstockfish-lib.so` is
      ~113 MB, which suggests the networks are built in, so the 112 MB first-Start download may be
      unnecessary. If it analyses at full strength without them, the download code goes (G4).
- [x] E-R0e. Better test (user, 2026-12-23): "the best test is to compare analysis already done
      within the rs7-chess database and then re-do the same game and compare the output". I.e.
      take a game with saved evaluations in `tgev_game_evals`, analyse the same game on the phone
      and compare move by move (`gev_cp`, `gev_best_move`, `gev_depth`). Needs the game (PGN) and
      its saved evals in the test app; design to agree (which game, which depth, what the
      comparison screen shows). Note (2026-12-23): with games now from chess.com, the saved
      rs7-chess evaluations would be test-only data built into the test app. Being planned in
      PLAN_engine-compare (user, 2026-12-24).
      **Result (phone run 2026-12-24, v1.0.6, game 74172, depth 16, Hash 128, 1 thread):**
      82 of 82 moves compared; same best move 66 of 82 (80%); average cp difference 17; largest
      66 (ply 53); phone search time 49.0 s for 83 positions (~0.6 s each). Every score has the
      same sign on both sides (side and ply mapping correct). The phone's scores are larger in
      size whenever one side is clearly better (e.g. plies 45–71 +20 to +60, 72–79 −20 to −57):
      expected, as rs7-chess used stockfish.js 18 lite (small network) and the phone runs full
      Stockfish (big network). The 16 different best moves are near-equal choices at depth 16
      (diff 1–3 cp at plies 12, 15, 27, 34, 44) or in clearly winning positions where several
      moves win (plies 48–63). Conclusion: the native engine is correct and fit for the app.
- [ ] E-R1. Test criteria: runs with no internet on the user's Samsung; built on GitHub Actions;
      time to reach a given depth on a test position; the screen stays responsive; can stop a
      search; app size added.
- [ ] E-R2. User installs the test APK on the Samsung, switches to airplane mode (after the first
      Start of (a) has downloaded the networks), runs both engines, reports the readouts.
- [x] E-R3. **(done: native engine chosen)** Result recorded here; engine chosen (G4) or the project stopped. **First result
      (user, 2026-12-23): native engine (a) worked on the Samsung, WASM (b) failed.** The project
      goes on with (a). Readout (user, 2026-12-24), middlegame position (Black to move): depth
      20, cp -74, best move f6e4 (…Nxe4), 584 k nodes/s, 5.9 s (reported as "5.9s 5.9s").

### D. Games from chess.com (new, 2026-12-23)
(Being carried out in PLAN_chesscom-download, with C5 and C8.)
- [x] D1. Players: **any chess.com username** (user, 2026-12-24), typed in on the phone.
- [x] D2. Games: **start with this month's games, and let the user go back to the previous month
      ("next")** (user, 2026-12-24), one month at a time. Still to design: the month a new
      account starts in, a month with no games, how far back the button goes (chess.com's
      archive list gives the months that have games).
- [x] D3. Stored field names: **chess.com's own** (user, 2026-12-24): `pgn`, `white.username`,
      `white.rating`, `time_class`, `end_time`, `eco`, ... are the DD source, in place of `gd_*`.
- [x] D4. Refresh: **fetch only what is not on the phone yet** (user, 2026-12-24). Note: the
      current month is still growing, so Refresh re-fetches it; finished months are kept.
      chess.com asks API clients to send a User-Agent: a generic app name, no personal details.

### S. Scope review: what runs native offline, what cannot
Key: YES = works offline from exported data; WORK = possible, needs a choice/extra work;
NO = cannot run offline (stays in rs7-chess).

Part 1: what the phone can do (foundations)
- [x] S1. **(in use)** Chess rules (`chess.js`): YES, runs as-is in React Native.
- [x] S2. **(done: react-native-chessboardjs)** Showing a board: WORK. `react-chessboard` is web-only; needs a native board (package or hand-built).
- [x] S3. **(done 2026-12-30: PLAN_move-pieces-analyse-variations)** Making moves on the board (drag / tap): WORK, comes with S2.
- [x] S4. Stockfish on the phone: **IN the first version** (user, 2026-12-23). See R and G4.
- [x] S5. **(done: react-native-svg)** Charts: WORK. `recharts` is web-only; needs an RN chart package or `react-native-svg`.
- [x] S6. **(done: JSON files, and SQLite for the FEN store)** Data storage on the phone: YES. JSON files are enough for this size.
- [x] S7. Data refresh: YES. Nothing bundled; the player's file is downloaded at first launch,
      then refreshed on tap.

Part 2: stays in rs7-chess (cannot run offline)
- [x] S8. **(settled: NO)** Chess.com game sync for tracked players: NO.
- [x] S9. **(settled: NO)** Analysis pipeline jobs (tree, tpos sync, purge, evaluate, cp change, habits, endings, deepen): NO.
- [x] S10. **(settled: NO)** Master games sync, historical PGN import, FIDE ratings / master players: NO.
- [x] S11. **(settled: NO)** `/owner` pages (pipelines, logs, cache, constants, dataflow): NO, not needed.
- [x] S12. **(settled: NO)** Live online look-ups (Chess.com search tab, Lichess masters explorer, chess.com player pages): NO.
- [x] S13. **(settled: no external database; saved on the phone)** Writes back to the database (dismiss habit, saving new Stockfish evals): NO; phone-only versions possible.

Part 3: user features (offline from exported data)
- [x] S14. Habits trainer: **LATER** (user, 2026-12-23: start without habits).
- [x] S15. Habits list: **LATER**.
- [x] S16. Position detail: **LATER** (built on habits / position-tree data).
- [x] S17. Games list: **IN** (the exported games; which filters, if any: G8).
- [x] S18. Game review: **IN** (board + move list for one game).
- [x] S19. **(done: Game Analysis)** Analyse a game with Stockfish on the phone: **IN** in principle; what exactly it shows: G6/G7.
- [x] S20. **(done: Position Analysis lines)** Alternative lines (Stockfish multi-PV): in or later?
- [x] S21. **(done 2026-12-30: PLAN_move-pieces-analyse-variations)** Exploring variations off the game line: in or later?
- [x] S22. **(done)** Rating graph (needs S5). **Agreed 2026-12-30.** Principle from the
      user the same day: the native apps mirror the web apps, so a change to one can be
      implemented in the other. Mirror rs7-chess's `src/app/graph/page.tsx` (title "Rating
      Graph") and `src/ui/charts/RatingChart.tsx`:
      - same names and split: `RatingChart` with its helpers `availableGrans`, `defaultGran`,
        `aggregateForPlayer`, `parseDate`, `generateDateTicks`, `tickFormatter`,
        `labelFormatter`;
      - same controls: From, Time Class (one class, no "All"), Records (1,000 / 10,000 / All),
        Refresh, Granularity;
      - same constants and values: `DEFAULT_DATE_FROM_Player` '2024-01-01',
        `DEFAULT_GRAPH_LIMIT` 0 (All), `DEFAULT_GRAPH_GRANULARITY` 'week',
        `DEFAULT_GRAPH_TIME_CLASS` 'blitz', chart height 300, `PLAYER_COLORS`.
      Forced differences: the drawing uses `react-native-svg` instead of `recharts`; tap instead
      of hover to read a point; games come from the months downloaded to the phone.
      Player filter included, as on the web.
- [x] S23. Openings chart: **IN**; design in section W (2026-12-31).
- [x] S24. Endings chart: **EXCLUDED for now** (user, 2026-12-30).
- [x] S25. Game insights on the home page: **DROPPED** (user, 2026-12-30): an empty placeholder box in
      rs7-chess, nothing to copy.
- [x] S25b. Habits (`/habits`): **DROPPED** (user, 2026-12-30): "i think this needs to be on the
      web only".
- [x] S26. Moves played from a position (own position tree): **IN, essential** (user, 2026-12-30):
      "it is imperative that the openings are stored because it is the openings which will be
      searched (as well as FEN) to see which games I played from a certain position. Opening
      analysis is essential to the chess games analysis." `tgd_gamesdecon` holds every game's
      moves (`gd_opening_moves`), `gd_eco_code` and `gd_opening_name` from T2 on. The FEN search
      needs rs7-chess's `tgam_game_positions` as well, built from those stored moves (no new
      download). Design in section X (2026-12-31).
      History on the tablet: "Full 30k analysis can be done on the web, and a cut down 5 year or
      something like that can be done on the tablet". **Agreed (user,
      2026-12-30): the default From date stays 2024-01-01**, as rs7-chess ("3 years is also fine").
- [x] S27. Master games: **EXCLUDED**.
- [x] S28. Player cards only (names, ratings, avatars). Master cards **EXCLUDED**.
- [x] S29. **(done)** Global filters (time class, date from, opening, ECO): see G8.

Part 4: app frame (from rs7-bridgequiz-native)
- [x] S30. **(done 2026-12-30: update banner and Update screen)** Update banner (checks GitHub for a newer APK; online, optional): YES, as in bridgequiz.
- [ ] S31. Platforms: Android only to start, iOS later?
- [x] S32. No web version. Android builds only on GitHub Actions, never on Expo's servers.

### G. Decisions for the first version (games + engine)
- [x] G1. How many games: **the app takes whatever games are in the exported file** (user,
      2026-12-23). The count is decided in rs7-chess's export (maybe around 1,000). The app must
      cope with files of that size.
- [x] G2. Which games: **decided by rs7-chess's export, not the app** (user, 2026-12-23).
- [x] G3. **(settled by D: the phone does all evaluations)** Evaluations: leaning towards **the phone doing all evaluations** (user, 2026-12-23,
      "probably"), so `tgev_game_evals` would not be exported. Not final.
- [x] G4. **(settled: native engine, networks built in)** Engine: chosen by the engine test (E-R3). Also to decide for route (a): how the ~112 MB
      of NNUE networks reach the phone in the real app (bundled vs first-launch download).
- [x] G5. **Depth is user-controlled** (user, 2026-12-23). Still to agree: min / max / default
      depth values (no value assumed), and when analysis runs (whole game on opening it, or
      move by move as you step).
- [ ] G6. What the analysis shows: **to be decided** (user, 2026-12-23). Options: eval per move,
      best move, move classification badges (as in rs7-chess's move tree), eval bar, eval graph
      (needs S5).
- [x] G7. **Analysis results are kept on the phone** (user, 2026-12-23), so a game opened again
      isn't re-analysed. To decide: what happens when a game is re-analysed at a different depth
      (replace, or keep the deeper).
- [x] G8. **(done)** Games list. **Agreed (user, 2026-12-30), tablet:** mirror rs7-chess's `GameList.tsx`:
      all downloaded games matching the filters, newest first, in pages (the month bar goes);
      rs7-chess's table and columns, each column's filter above it (S29's global filters plus
      Color, Opponent, Opp. rating, Result, Termination).
      **Older months:** a separate button downloads every month not yet on the tablet from the
      From date on (default 2024-01-01), one at a time, with progress; months already fetched are
      kept if it is interrupted. Refresh is unchanged.
      **Games in SQLite now** (user, 2026-12-30): table `tgd_gamesdecon`, rs7-chess's name and
      columns; months already on the tablet are copied in, not downloaded again.

### T. Steps for S29 / G8 / S5 / S22 (agreed 2026-12-30)
- [x] T1. Schema step(s): `tgd_gamesdecon` and its indexes.
- [x] T2. A month saved is also written to `tgd_gamesdecon` (rs7-chess's header reading); months
      already on the tablet are copied in once.
- [x] T3. `fetchFilteredGames`, `getGamesPageCount`, `getEarliestGameDate`, `GameFilters`.
- [x] T4. Global filters (player, timeClass, dateFrom, opening, eco) and the `Filter*` components.
- [x] T5. Games list: `GameList`, rs7-chess's table with filters above the columns, and pages.
- [x] T6. The history button.
- [x] T7. Rating Graph screen: `RatingChart` drawn with `react-native-svg` (S5, S22).
- [x] T8. `npx tsc --noEmit` and a logic test of the table, filters and graph calculations.
- [x] G9. **(dropped: no export file)** Export file format: tables in JSON form like bridgequiz contract v3, DB column names
      kept (`gd_*`, and `gev_*` if G3 says yes). Exact column list to agree.
- [x] G10. Chessboard: a community React Native chessboard package vs hand-built on
      `react-native-svg` + gesture handler. Both presented with tradeoffs; the user chooses.
      **An existing package** (user, 2026-12-24). Game review, G5 depth (12 / 16 / 20 / 24,
      default 16), G6 and G7 are planned in PLAN_game-review.
      **Board proof of concept done (PLAN_game-review, archived, v1.0.7).** Deferred from it
      (user, 2026-12-25, "proof of concept mode"), still to do on Game review:
      (Status 2026-12-30: all done except the eval bar, whose place on the screen is to be decided,
      and the best move in text on a phone, which has no eval line.)
      - Analysis panel: depth buttons 12 / 16 / 20 / 24 (default 16; chosen = grey button),
        Analyse / Stop, progress, "saved at depth" (runAnalysis folder 'analysis' and
        moveReview.ts are already built).
      - Score and badge for the move on show; best move in text (the better alternative to the
        move just played); arrow = engine's best move in the position on the board.
      - Eval bar: rs7-chess's 50% + cp / 8, held between 2% and 98%.
      - Move list: tap to jump, badge colours, current move highlighted.
      - formatCp copied exactly from rs7-chess (mate only at |cp| ≥ 10000).
- [x] G11. App identity: settled in the engine test (repo `richardstuart007/rs7-chess-native`,
      "rs7 Chess", `com.richardstuart007.rs7chessnative`, scheme `rs7chessnative`, `rs7Chess.apk`).
- [x] G12. **(done through rs7-shared-native; the release script is not needed, #nativebuild prod does it)** What is copied from rs7-bridgequiz-native (app frame, `AppBar`, `ScreenScroll`,
      `ListRow`/`ListBox`, set download/store/check code, update banner, release script).
      Written as an old → new table first (minimal-diff copy), agreed before coding.

Superseded by D (2026-12-23): G1, G2 (count and choice were "decided by rs7-chess's export"),
G3 (`tgev_game_evals` is not available from chess.com: the phone does all evaluations), G9 (no
export file: see D3), S7/S8 (chess.com download now happens on the phone, online, on tap).

### U. Use the new shared components (rs7-shared-native 1.0.7; #plan 2026-12-31)
Installed by the #reinstall of 2026-12-31 (was 1.0.5); the app type-checks on it unchanged.
- [x] U1. `FilterSelect` draws the shared `MySelect`, in place of MyTab + MyPopup.
- [x] U2. `FilterMultiCheckbox` draws the shared `MySelectMulti`; `games.ts` decides with
      `isSelectionFiltering`, so every termination chosen means no filter.
- [x] U3. Widths, as MySelect fills the width it is given: Rating Graph dropdowns 130,
      its player dropdown 150 (new named constants in `src/constants.ts`; none covers this);
      games table columns Color 76 → 96, Time 76 → 96, Result 68 → 96 (`GAME_LIST_COLUMN_WIDTHS`).
- [x] U4. `keyboardShouldPersistTaps='handled'` on the screens with inputs (Games, Rating Graph,
      Players), so a button works on the first tap while the keyboard is open. The games table's
      own sideways scroll already has it.
- [x] U5. `npx tsc --noEmit`.

### V. Games table: columns dropped (user, 2026-12-31)
- [x] V1. Drop **#** (line number), **Game #** and **Player** (user: "redundant because we can only
      look at one player at a time") from `GameList`: headings, cells, filters, and their widths in
      `GAME_LIST_COLUMN_WIDTHS`. `gameCells` loses its `gameNumber` parameter; `digitsOf` goes (only
      the Game # filter used it). `gd_gdid` stays in the table and in `GameFilters`: it is the key.
      Game review's info line keeps its Game #.
- [x] V2. The player is changed with the Player box at the top of the Games screen, as now. The
      list always shows that one player.
- [x] V3. Remove the Player dropdown (and so "All") from the Rating Graph (Q1): the graph shows the
      same one player. `FilterPlayerSelect` and `GRAPH_PLAYER_FILTER_WIDTH` go if nothing else uses
      them. Difference from rs7-chess, whose graph can show both players' lines.

### W. Openings screen (S23): design from rs7-chess, agreed 2026-12-31
Source: `src/app/openings/page.tsx`, `src/ui/charts/OpeningScoreChart.tsx` and `getOpeningScores`
in `src/lib/actions/games.ts`. Needs no new table: `tgd_gamesdecon` has everything.
What it shows: one horizontal bar per opening (ECO + name), length = score % (win 100, draw 50,
loss 0, averaged), 0–100%; green from 60, grey 40–59, red below 40.
- [x] W1. `getOpeningScores` in `src/games.ts`: same parameters, SQL and result.
- [x] W2. Constants, same names and values: `DEFAULT_MIN_GAMES_Player` '25',
      `DEFAULT_OPENINGS_SORT_FROM` 'Worst', `DEFAULT_OPENINGS_SHOW` '0' (All). The choices rs7-chess
      types in the component move to the constants file: Min games 10 / 25 / 50 / 100 / 200 / 500;
      Show 10 / 20 / 30 / 50 / All; From Best / Worst. Also the bar colours (#16a34a / #6b7280 /
      #dc2626), their limits (60 / 40), the row height (28) and least chart height (200).
- [x] W3. `src/components/charts/OpeningScoreChart.tsx`: filters Color, Time Class, Min games, From,
      Show, From date, and Refresh (red while a changed filter waits; nothing changes before it).
- [x] W4. `src/app/openings.tsx`, opened by an **Openings** button beside Rating Graph on the Games
      screen. Tapping a bar opens the Games list with that ECO, opening and colour set,
      matching the exact opening name (`openingNameExact`, already in `GameFilters`) (Q2). Typing in
      the Opening filter goes back to "name contains".

| rs7-chess | Tablet | Why |
|---|---|---|
| recharts bar chart | rows of name, bar and % (plain views) | recharts is web-only |
| games count on hover | games count always shown on the row | no hover |
| Player dropdown | left out: the player on the Games screen | one player at a time |
| filters kept in sessionStorage | kept until the app is closed | as the games list |
| names cut at 100 characters | cut to fit the row | narrower screen |

One more difference (Q2): rs7-chess's tap filters by "name contains", so its list can hold more
games than the bar counted. To hand to a rs7-chess session once this works here.

### X. Games from a position, by FEN (S26): design from rs7-chess, agreed 2026-12-31
Source: `buildPositionTree_Player.ts`, `chessdb_player.ts`, and the "Moves" and "Games" boxes on the
Analyze page (`ChessBoardView_shared.tsx`, `MovesListTable.tsx`, `GamesListTable.tsx`).
What it does: for the position on the board (game move, variation or a piece moved by hand), **Moves**
lists each move the player's games went on with (times, White % / Draw % / Black %, eval) and
**Games** lists those games, newest first; tapping a move narrows Games to it, tapping a game opens it.

Data
- [x] X1. Schema step 4: `tgam_game_positions`, all of rs7-chess's columns (`gam_gamid`,
      `gam_move_played`, `gam_move_uci`, `gam_move_num`, `gam_cp_change`, `gam_pos_id`, `gam_gdid`,
      `gam_resulting_pos_id`, `gam_pos_fen`, `gam_resulting_fen`), and its indexes on `gam_gdid`,
      `gam_pos_id` and `gam_resulting_pos_id`. `gam_cp_change` stays empty (web pipeline only).
      A new step; released steps 1–3 are untouched.
- [x] X2. `src/buildPositionTree_Player.ts`: `buildPositionTree_Player`,
      `getPositionsFromGame_Player`, `insertGamePositions_Player`, `syncTposFromTgam_Player`,
      `recomputePosReachedByIds_Player`. Same rules: every half-move from move 4 to move 16, both
      sides; repeats kept; the `__too_short__` row for a shorter game; games not yet done only.
      Constants, same names and values: `MAX_ANALYSIS_MOVE_Player` 16,
      `POSITION_INSERT_CHUNK_SIZE_Player` 500 (dropped, see X3). `MIN_ANALYSIS_MOVE_Player` 4 exists.
- [x] X3. When it runs: after a download, and once for the games already on the tablet, in the
      background, newest first, with "Preparing positions…" on the Games screen. No batch size and
      no count (user, 2026-12-31): a game already recorded is skipped, a missing one is added, each
      written as soon as it is done, so it carries on after an interruption.
- [x] X4. `src/chessdb_player.ts`: `getMoveSummaryForPosition_player`,
      `fetchGamesForPosition_player`, `getGamesForPositionCount_player`,
      `getMovePlayCounts_player`, `MoveRow`, `PositionGameHit`.

Screen
- [x] X5. `MovesListTable` and `GamesListTable`, rs7-chess's columns, in Game review's Position tab
      below Position Analysis, with pages (`POSITION_GAMES_ROWS_DEFAULT` 10,
      `POSITION_GAMES_ROWS_OPTIONS` 10 / 15 / 20). "No games reached this position." when none.
- [x] X6. The count beside each move in the Moves table (how often the player has played it from
      there), from move 6 (`MOVE_COUNT_MIN_MOVE`).
- [x] X7. `npx tsc --noEmit`, and a logic test: positions of known games, the same position reached
      by different move orders, repeats, short games, an interrupted build.

| rs7-chess | Tablet | Why |
|---|---|---|
| PGN from `gd_pgn` | moves from `gd_opening_moves` | `gd_pgn` is not stored here; standard chess only, so every game starts from the normal board |
| blitz and rapid only | every time class | the tablet stores them all |
| purge removes positions reached once, after 90 days | no purge | it would lose games from the search |
| daily pipeline, 3,000 games a run, pipeline log | X3 | no pipeline on the tablet |
| `split_part`, `= ANY` | SQLite forms of the same | not in SQLite |
| Final Eval column, pink / green rows | left out for now | needs `gd_final_eval`; the tablet's analysis is still in files, not SQLite |
| Game column ("View") | left out | the whole row is tapped |
| Masters, Lichess and Chess.com boxes | left out | master games are excluded; the others need the internet |
| Position page `/position/[id]` | left out | on the web it is reached from Habits, dropped here |

Limits carried over: a position before move 4 or after move 16 finds nothing.

Order: V, then W (no new data), then X.

### Y. Buttons (user, 2026-12-31)
- [x] Y1. Every button the same height, that of the player box's Change button: one
      `APP_BUTTON_SIZE` (`MyBlueBox_buttonHeight`, 22) on phone and tablet, for AppButton, the filter
      buttons and Download update.

### Z. Data review and sync with rs7-chess (user, 2026-12-31: decisions so far, design not agreed)
Decided by the user:
- One way only: from rs7-chess (prod or local) to the tablet. Nothing goes back.
- The tables both sides have must match in schema and in content.
- A missing row is added. For analysis both sides have, the best value is kept for each ply and each
  position: the deeper one, as both apps already do.
- Rows only the tablet has are kept: a game may not have been processed on prod yet.
- Only the chess.com games of the two players, `stricade` and `astarrboy`, with their positions and
  analysis. No master games or tables, and nothing from Lichess.
- No online evaluation database (Lichess, chessdb.cn): dropped.

- The two databases must be exactly the same. The tablet's database may be changed and all its data
  downloaded again (user, 2026-12-31): nothing on the tablet needs converting.

Steps (proposed, waiting for the open points):
- [x] Z1. A new database on the tablet, made from rs7-chess's definitions of the five tables: every
      column, in the same order, same keys and indexes, in SQLite's types. The old one is not used
      any more; no data is converted or deleted by SQL.
- [x] Z2. Rows the tablet makes itself follow rs7-chess's rules: blitz and rapid of 4 moves or more,
      `gd_pgn` stored, `gd_final_eval` filled, analysis in `tgev_game_evals` instead of files.
- [x] Z3. A sync program in this project (`scripts/syncServer.ts`, `npm run sync`), run on the PC by the
      user: reads the two players' rows of the five tables from the prod database (a read-only
      transaction) into one SQLite file, and sends that to the tablet over the home Wi-Fi. The
      connection is in this project's `.env.localprod.chess` (not in git), read when it starts and never
      copied into the app. rs7-chess is not changed and need not be running. Prod only (user,
      2026-12-31: "prod is up to date"). One file replaces the pages of 1,000 rows proposed earlier.
- [x] Z4. Tablet: a Sync button and screen. Each sync builds a fresh copy of the web's rows, numbers
      included, so rows changed or purged on the web are right too. Rows only the tablet has are carried
      over. The app then restarts on the new file; the previous one is kept until the next sync.
- [x] Z5. The app is allowed to use a plain http address, and is told the PC's address once. Without a
      sync the tablet fills the same tables from chess.com and its own engine.
      Values: port 4030; 5 seconds to find the PC; 10 minutes for it to read prod.
- [x] Z6. (chess.com download, games kept and From filter; the sync part is in Z3 / Z4) The tablet holds games from 2024 on: `DEFAULT_DATE_FROM_Player` ('2024-01-01'), used by the
      sync, the chess.com download and the From filter's start. No purging of a year for now (user,
      2026-12-31).
Back to R2 (user, 2027-01-01: "let us revert back to R2, not direct database access. I want the tables
to be exactly the same schema on both pc and tablet"), the same way as rs7-bridge-tracker-native.
Z7 to Z15 replace the Wi-Fi part of Z3 to Z5:
- Z7. The export is made in rs7-chess (its own plan there, being coded 2027-01-01): a Snapshot Export tab on
  /owner writes `exported_data/rs7-chess-snapshot.db`: the five tables, and `texp_export` (exp_version 1,
  exp_exported_at, exp_results_to). Nothing to do here.
- Z8. The user uploads that file to R2 by hand: bridge-tracker's bucket, folder `rs7-chess/`. No R2 keys.

The tablet's side, mirroring rs7-bridge-tracker-native (same file, function and constant names):

| Now (uncommitted) | Becomes | As bridge-tracker's |
|---|---|---|
| `src/syncRemote.ts` | `src/snapshotRemote.ts`, `downloadSnapshotDb` | same |
| (inside `syncDatabase.ts`) | `src/snapshotCheck.ts`, `checkSnapshotDb` | same, but the whole schema is compared |
| `src/syncDatabase.ts`, `syncDatabase` | `src/snapshotStore.ts`, `saveDownloadedSnapshot` | same, plus the tablet's own rows |
| `SYNC_PORT`, `SYNC_PATHS`, `SYNC_PLAYERS`, `SYNC_*_TIMEOUT_MS` | `SNAPSHOT_BASE_URL`, `SNAPSHOT_DB_FILENAME`, `SNAPSHOT_DB_VERSION`, `SNAPSHOT_FETCH_TIMEOUT_MS`, `SNAPSHOT_MAXBYTES` | same |

- [x] Z9. Constants: the R2 address (`…r2.dev/rs7-chess/`), `rs7-chess-snapshot.db`, version 1. Limits (from
      the export's note, passed on by the user 2027-01-01): give up after 10 minutes (bridge-tracker: 2,
      for 38 MB), refuse a file over 250 MB (bridge-tracker: 100 MB; today's file is 119 MB).
- [x] Z10. Download: straight to the tablet's storage, into the database file not in use. Offline, too slow, too
      large or not on R2 gives a readable message and changes nothing.
- [x] Z11. Check before use: `exp_version` and the number of schema steps (`user_version`) first ("for a different version of rs7 Chess"), then the five tables
      against the tablet's own: every column in the same order with the same type, and the same indexes.
      Any difference stops the sync and is written to the log.
- [x] Z12. Unchanged: the tablet's own games and its deeper or extra analysis are added to the new file, the app
      switches to it and restarts; the previous file stays until the next sync.
- [x] Z13. Sync screen: the PC address box goes; one button, the progress, and a note that it downloads about
      126 MB. Games, Players and Sync show the date of the data (`exp_exported_at`), e.g.
      "Web data from 01/01/2027, 14:05", not the time of the download.
- [x] Z14. (done first, user, 2027-01-01: "remove all the redundant code") Remove what the Wi-Fi sync needed: `scripts/syncServer.ts`, `npm run sync`, `.sync/`, the plain http
      setting in `app.config.ts`, the PC address setting, and `pg` / `@types/pg` (npm uninstall).
      `.env.localprod.chess` is then not used; the user deletes it.
- [x] Z15. Tests on the PC: rs7-chess's real exported file through the app's own code: schema the same, own rows
      kept, wrong version, missing column, missing index, broken file, no internet. Once the file is on R2,
      the same with the real download. Then the Testing list below is rewritten for R2.
- [x] Z16. `pos_reached` in the export counts all the web's games, also those before 2024. The tablet counted it
      again from the games it holds each time it recorded a new one, which would lose those: it now adds
      the new games to the count. rs7-chess, which has every game, still counts again.

The rows held are the same as the web's, numbers and `pos_reached` included; there are only fewer.
Tablet-only rows (deeper analysis, games not yet on the web) are kept, as decided above.
Measured in SQLite: about 14 MB per 1,000 games with positions, and 15 MB more if all are analysed.
Open: the shared `fetchFiltered` always reads every column, so the Rating Graph now also reads each
game's `gd_pgn`; a `columns` option in rs7-shared-native would avoid it.
Z1 and Z2 replace: every time class kept, no purge, `gd_pgn` left out (sections T and X).

| Table | Tablet | Difference from rs7-chess |
|---|---|---|
| `tgd_gamesdecon` | yes | no `gd_pgn`, `gd_positions_purged`, `gd_final_eval`; `gd_gdid` is chess.com's number (web: its own); all time classes (web: blitz and rapid) |
| `tpos_positions` | yes | same columns; `pos_id` differs, `pos_fen` matches |
| `tpose_positions_eval` | yes | same columns |
| `tgam_game_positions` | step 4, not released | same columns; `gam_cp_change` empty; the web purges positions reached once after 90 days |
| `tgev_game_evals` | files, not a table | rows in `analysis/<game>.json` |
| `wk_gr_gamesraw` | files, not a table | month files as chess.com sent them |

Answers (user, 2026-12-31: "yes to all your suggestions")
- [x] Q1. The Rating Graph's Player dropdown is removed: every screen shows the one player (V3).
- [x] Q2. A tapped opening lists exactly that opening, so the list matches the bar's count (W4).
- [x] Q3. The search covers moves 4 to 16, as rs7-chess (X2).
- [x] Q4. No box to paste a FEN: a position is reached on the board, as rs7-chess.
- [x] Q5. No batch size: see X3 (user, 2026-12-31).

### B. rs7-chess side — **dropped (2026-12-23): no rs7-chess export, no R2**
- [x] B1. **(dropped 2026-12-23)** Once G1–G3 and G9 are agreed, hand over the export spec: an `/owner` export page in
      rs7-chess writing one file per player plus the list file.
- [x] B2. **(dropped 2026-12-23)** User uploads the exported files to R2 (base URL to agree; same bucket as the bridge apps?).

### C. This project
- [x] C1. `.claude/CLAUDE.md` created 2026-12-23.
- [x] C2. `git init` and the GitHub repo: done in the engine test.
- [x] C3. Expo app scaffolded (SDK 58, RN 0.88): done in the engine test.
- [x] C3b. VS Code settings and the `.npmrc` build fix: moved to PLAN_first-build-fixes
      (2026-12-23), so they are committed and archived on their own.
- [x] C4. **(done, see G12)** Copy the agreed parts from rs7-bridgequiz-native (G12 table).
- [x] C5. **(done: PLAN_chesscom-download)** First-launch flow: pick a player (D1), download their games from chess.com (D2, D4),
      store them on the phone, plus runtime checks on what chess.com returns.
- [x] C7. **(done: games list, game review; engine test moved aside)** Screens (each page design agreed before coding, as in bridgequiz): games list → game
      review with analysis. The engine test screen is replaced or moved aside.
- [x] C8. **(done: PLAN_chesscom-download)** Refresh (re-download the active player's file) and change player, only on tap.
- [x] C9. **(clean 2026-12-30)** `npx tsc --noEmit` clean.
- [x] C10. Android build workflow: copied in the engine test. Release script still to copy (G12).

### Later (not in this plan)
- Habits trainer and habits list. Data checked on local 2026-12-23: default view (bad move,
  played 3+ times, not dismissed) 6,959 rows astarrboy / 8,116 stricade, about 1.4–1.6 MB raw
  JSON per player; every row has FEN, eval before and best move; 84% lose under 50 cp. Open
  questions then: minimum loss, minimum times played, one question per position or per move.
- Position detail, opening explorer from the own position tree (needs a limit; size to check).
- Charts: rating graph, openings, endings.

## Changes
### src/app/update.tsx (new), src/app/index.tsx, src/app/_layout.tsx
- S30: update banner on the Games screen when a newer live release exists (live Android app only),
  opening an Update screen copied from rs7-bridgequiz-native.
### src/app/game.tsx
- G10: green arrow for the engine's best move in the position on the board; the tablet's eval line
  adds "Best: Nf3" when the move just played wasn't the engine's choice.
### src/constants.ts
- ANDROID_APK_URL, GITHUB_LATEST_RELEASE_URL, BEST_MOVE_ARROW_COLOR.

Still open, each needing a decision from the user: S5, S22–S24 (charts), S25, S26, S29 / G8
(filters), S31 (iOS), G6 (eval bar / graph). E-R1 and E-R2 are tests on the phone.

### 2026-12-30: games in SQLite, filters, games list, Rating Graph (section T)
### src/constants.ts, src/types.ts
- Schema step 3: `tgd_gamesdecon` with rs7-chess's columns, less `gd_pgn` (the month files hold
  it), `gd_positions_purged` and `gd_final_eval`. rs7-chess's filter, list and graph constants.
  `GAMES_INSERT_CHUNK_SIZE` = 100 games per statement. Unused win / draw / loss badge colours removed.
### src/deconstructGames_Player.ts, src/games.ts (new), src/parsePgn.ts
- rs7-chess's `deconstructGames_Player`, `GameFilters`, `fetchFilteredGames`,
  `getGamesPageCount`, `parsePgnOpening`. `gd_gdid` is chess.com's game number. Every time class
  and length is kept (rs7-chess: blitz and rapid, 4 moves or more).
  `getEarliestGameDate` not copied: it only limits the web's date picker.
### src/gameStore.ts, src/playerContext.tsx
- A saved month goes to the table; months already on the tablet are copied in once at the start.
  `downloadHistory` and `missingMonths`; `findGame`.
### src/globalFilterContext.tsx, src/components/filters/* (new)
- rs7-chess's global filters and `Filter*` components. The dropdowns drive the shared MyTab and
  MyPopup until rs7-shared-native has MySelect / MySelectMulti.
### src/components/GameList.tsx (new), src/app/index.tsx, src/app/game.tsx
- rs7-chess's games table with filters above the columns, and pages, in place of the month bar and
  rows; history button; Rating Graph button. Game review finds its game by end time.
### src/components/charts/RatingChart.tsx, LineChart.tsx, src/app/graph.tsx (new), src/app/_layout.tsx
- rs7-chess's Rating Graph; LineChart draws it with react-native-svg.
### src/gameText.ts
- Removed: only the old rows used it.
### Checks
- `npx tsc --noEmit` passed. Logic test against real SQLite with a stand-in file system passed:
  schema upgrade, import, repeat import, failed database, every filter, graph calculations, 30,000
  games. Not run on a tablet; no Android build made.

### 2026-12-31: the new shared components (section U)
### package-lock.json
- #reinstall: rs7-shared-native 1.0.5 → 1.0.7.
### src/components/filters/FilterSelect.tsx, FilterMultiCheckbox.tsx
- Draw the shared MySelect / MySelectMulti in place of MyTab + MyPopup; `toFilterOptions` and
  `FilterOption` removed (no longer used).
### src/games.ts
- Every termination chosen means no filter (`isSelectionFiltering`); before, games with a
  termination not in the list were left out.
### src/constants.ts, src/app/graph.tsx, src/components/charts/RatingChart.tsx
- GRAPH_FILTER_WIDTH 130 and GRAPH_PLAYER_FILTER_WIDTH 150 (new: no constant covered them); games
  table columns Color, Time and Result 96.
### src/app/index.tsx, src/app/graph.tsx, src/app/players.tsx
- `keyboardShouldPersistTaps='handled'`: buttons work on the first tap with the keyboard open.
### Checks (section U)
- `npx tsc --noEmit` passes; the logic test passes on 1.0.7, with new termination checks. The
  look of the dropdowns is not checked: that needs the tablet.

### 2026-12-31: sections V, W, X, Y
### src/components/GameList.tsx, src/app/graph.tsx, src/globalFilterContext.tsx
- V: #, Player and Game # columns and the graph's Player dropdown removed (FilterPlayerSelect.tsx
  deleted). Color is now a global filter; new global `openingNameExact`.
### src/games.ts, src/types.ts, src/components/charts/OpeningScoreChart.tsx, src/app/openings.tsx (new), src/app/_layout.tsx, src/app/index.tsx
- W: getOpeningScores, the Openings screen and its button; a tapped opening opens the games list on
  exactly that opening, with the filters its bar was counted with.
### src/buildPositionTree_Player.ts, chessdb_player.ts, objectiveGameResult.ts (new), src/playerContext.tsx, src/chessdb.ts
- X: positions of moves 4 to 16 recorded in the background; the queries for a position's moves and
  games. A game that can't be replayed is marked done, not retried.
### src/components/PositionGames.tsx, MovesListTable.tsx, GamesListTable.tsx (new), GameTabs.tsx, MoveTable.tsx, src/app/game.tsx, src/analysisTree.ts
- X: the Moves and Games boxes in the Position tab; play counts in the Moves table. The boxes are
  their own component, so paging doesn't redraw the board.
### src/constants.ts, src/components/AppButton.tsx, filters/FilterActionButton.tsx, src/app/update.tsx
- Schema step 4; the values for W and X; one button size (Y1).
### Checks
- Logic tests pass: existing one, and a new one for openings, positions by two move orders, repeats,
  short and unreadable games, an interrupted build. `npx tsc --noEmit` passes.

### 2026-12-31: section Z, the tablet's database the same as rs7-chess's
### src/constants.ts, src/types.ts
- New database `rs7chess2.db` with rs7-chess's five tables: every column in the same order, same keys
  and indexes. The old `rs7chess.db` is not opened any more and nothing in it is converted.
### src/deconstructGames_Player.ts, src/parsePgn.ts
- Only the games rs7-chess keeps: blitz and rapid, more than 6 half-moves, from 2024-01-01 on.
  `gd_pgn` stored; `gd_time_control` from the PGN. `countMoves` copied from rs7-chess.
### src/gameStore.ts, src/playerContext.tsx
- Each month file notes which database its games went to, so the months already on the tablet fill
  the new database without a download. No month before 2024 is downloaded. `findGame` removed.
### src/buildPositionTree_Player.ts
- Leaves out purged games, starts from the PGN's own position when it has one, and fills in
  `gam_cp_change` for positions already analysed.
### src/chessdb.ts, src/gameEvals.ts, src/analysisRun.ts, src/resultStore.ts
- Analysis is saved in `tgev_game_evals`, move by move, not in files; analysis files from earlier
  versions are not read. `gd_final_eval` is filled when a game's analysis reaches the end.
- As rs7-chess, a deeper score also goes to every other game that reached the position, and to
  `gam_cp_change` (this replaces decision D4). Analyze Position replaces the score of the position it
  analysed even when it went less deep.
- The loss shown for a move is worked out from the scores shown, as rs7-chess.
### src/app/game.tsx, src/app/index.tsx, src/games.ts, src/chessdb_player.ts
- A game is opened by `gd_gdid` and read from the database, not from the month files, so games that
  come from a sync will open too. Player names on the bars are lower case, as rs7-chess.
### Checks (section Z)
- `npx tsc --noEmit` passes. Logic tests pass: the five tables compared with rs7-chess's
  `scripts/schema.sql`; games left out; a stopped and continued analysis; two games sharing
  positions; shallower and deeper runs; Position Analysis; `gam_cp_change`. The engine was a
  stand-in. Not run on the tablet.

### 2026-12-31: the sync (Z3, Z4, Z5)
### scripts/syncServer.ts (new), package.json, package-lock.json, .gitignore
- The PC's sync program and `npm run sync`; `pg` and `@types/pg` added as dev dependencies (approved by the
  user). It keeps its last file in `.sync/` (not in git), so prod only sends the PGNs that are new.
### src/syncRemote.ts, src/syncDatabase.ts, src/syncedText.ts, src/app/sync.tsx (new)
- Finds the PC, downloads its file, adds the tablet's own games and its deeper or extra analysis, switches
  to it and restarts the app. Two database files take turns, so the one in use is never changed: a sync
  that fails leaves everything as it was.
- A score of a position that has since left the web can't be told from the tablet's own, so it is kept.
### src/gameStore.ts, src/playerContext.tsx, src/types.ts, src/constants.ts, src/app/_layout.tsx
- The settings also hold the PC's address, the database in use and its last sync. Synced players show
  without month files, and months a sync covers are not offered for download.
### src/app/index.tsx, src/app/players.tsx
- Sync buttons; "Synced <date, time>" in place of the number of months.
### app.config.ts
- Plain http allowed. Android can't limit this to home network addresses; only the sync uses http.
### Checks (sync)
- Read from prod: 19,156 games, 180,934 moves, 61,816 positions, 25,938 scores, 1,316 analysed moves; one
  file of 126 MB. Counts and sums agree with prod, and the fast read gives the same rows as a full one.
- 206 s for the full read, 70 to 128 s when the PGNs are already on the PC: the line from prod is slow.
- The app's own sync code on a test copy of the tablet's database: own game kept, game gone from the web
  removed, deeper analysis kept, shallower dropped, five kinds of failure change nothing, a second sync.
- `npx tsc --noEmit` and the earlier logic tests pass. Not run on the tablet: the Wi-Fi link, the restart and
  plain http need a new build.

### 2027-01-01: the Wi-Fi sync removed (Z14); replaces the 2026-12-31 sync entries above
### Removed
- `scripts/syncServer.ts`, `npm run sync`, `pg`, `@types/pg`, `.sync/`, `src/syncRemote.ts`, the plain http setting
  in `app.config.ts`, the PC address setting, the `SYNC_` constants; and `src/app/sync.tsx`, the Sync buttons
  and `syncWithWeb`, which come back with the R2 download (Z13).
### src/syncDatabase.ts
- Kept for R2: adding the tablet's own rows, the two database files, the swap. The download is now passed
  in. No screen uses it until Z10 to Z13.

### 2027-01-01: Sync from R2 (Z9 to Z13, Z15, Z16)
### src/snapshotRemote.ts, src/snapshotCheck.ts, src/app/sync.tsx (new)
- Download with progress, the check (versions, then each table's columns and indexes against the tablet's
  own), and the Sync screen.
### src/snapshotStore.ts (was src/syncDatabase.ts)
- Downloads and checks the file itself; the time kept is the export's; a file that fails is deleted.
### src/constants.ts, src/types.ts
- The `SNAPSHOT_` values; `table_Export`.
### src/playerContext.tsx, src/app/_layout.tsx, src/app/index.tsx, src/app/players.tsx, src/syncedText.ts
- `syncWithWeb` and `isSyncing`; the Sync buttons; "Web data from dd/mm/yyyy, hh:mm".
### src/buildPositionTree_Player.ts
- New games are added to `pos_reached`; it is not counted again (Z16).
### Checks
- The app's own code on the PC, with the real file from R2 (58 seconds): on an empty tablet all five tables are
  identical to the export. With tablet-only games and analysis: kept, deeper analysis kept, a second sync.
  Eleven kinds of bad file or connection, and a file that is too large, change nothing.
- `npx tsc --noEmit` and the earlier logic tests pass. Not run on the tablet.

## Testing
- [ ] Games list: Color, Time and Result open a list with a tick at the current choice;
      choosing one, or tapping outside, closes it. The text in each box is not cut off.
- [ ] Termination: the list stays open while choosing; the box shows "2 selected". After Refresh
      the games match. With All ticked, every game shows.
- [ ] Rating Graph: Time, Records and Granularity are readable and not cut off; changing
      each works as before.
- [ ] With the keyboard open in a filter, one tap on Refresh applies it (Games and Rating Graph);
      on Players, one tap on Download works.
- [ ] Owner page: the log's filters start closed and open with a tap on Filters.
- [ ] Open an analysed game: a green arrow shows the engine's best move on the board, on phone and
      tablet, and changes as you step through the moves.
- [ ] Tablet: at a blunder or mistake the eval line ends with "Best: ..." and the better move.
- [ ] Live app, once a newer release exists: the blue update banner shows on the Games screen, and
      tapping it opens the Update screen, whose button starts the download. The test build shows
      no banner.

Games list, filters and Rating Graph (section T):
- [ ] After the update, the games already on the tablet show without a download (blitz and rapid, from
      2024 on); bullet, daily and very short games are gone.
- [ ] Tap "Download N older months": progress counts up, the button goes at the end, and the list
      and row count grow.
- [ ] Turn the internet off part-way: a message shows, the months fetched are kept, and tapping again
      carries on from there.
- [ ] Time changes the list at once; change another filter: Refresh turns red, and a tap
      applies it.
- [ ] Type a From date: the dashes appear by themselves; Refresh can't be tapped until it is a date.
- [ ] Page numbers and rows per page work; the table scrolls sideways.
- [ ] Tap a game: Game review opens the right one.
- [ ] Rating Graph: compare the line with rs7-chess for the same player, From and Time; change
      Granularity; tap a point to see its values.
- [ ] Airplane mode: the list, filters, graph and Game review all still work.

Columns, buttons, Openings and games from a position (sections V to Y):
- [ ] Games list has no #, Player or Game # column; Rating Graph has no Player dropdown.
- [ ] Every button is as high as the player box's Change button, and still easy enough to tap.
- [ ] Openings: compare the bars with rs7-chess for the same player and filters; Refresh turns red
      while a changed filter waits.
- [ ] Tap an opening: the games list has as many games as its bar said; Back returns to Openings.
- [ ] After the update "Preparing positions…" shows, then goes; the app stays usable; close it
      part-way and it carries on at the next start.
- [ ] Game review, Position tab, a position between moves 4 and 16: Moves and Games are listed; tap a
      move to narrow Games; tap a game to open it.
- [ ] Moves table: from move 6, a move played more than once has its count after it.

The new database (section Z):
- [ ] Analyse a game, leave it part-way, open it again: the moves done are still there; carrying on
      finishes the rest. Close and restart the app: the analysis is still there.
- [ ] The info line shows "Final eval" with a score once the analysis has finished.
- [ ] Open another game with the same opening: the moves they share already have scores.
- [ ] Analyze Position on a move of the game: its score in the Moves table changes to the new one.
- [ ] Tap a game in the Position tab's Games box: it opens; Back returns to the list.
- [ ] The download button never offers months before 2024, whatever the From date.
- [ ] Airplane mode: everything above still works except downloading.

Sync (section Z):
- [ ] Games, then Sync, then Sync now: the progress counts up to 119 MB, then the app restarts by itself.
- [ ] Afterwards Games shows "Web data from 01/01/2027, 10:05", and Players lists stricade and astarrboy.
- [ ] stricade has 5,906 games and astarrboy 13,250 (From 01/01/2024, all other filters on All). "Preparing
      positions…" is short.
- [ ] Openings, Rating Graph and an analysed game show the same as rs7-chess for the same filters.
- [ ] Refresh still fetches games played since the export; the download button offers no month before
      December 2026.
- [ ] Analyse a game that has no analysis on the web, then sync again: your analysis is still there.
- [ ] Airplane mode, Sync now: a message shows, and the games you had are still there. Everything except
      Sync and Refresh still works.
