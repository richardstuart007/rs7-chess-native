# PLAN_game-review — rs7-chess-native

## Title
rs7-chess-native: game review — chessboard, step through a game, analyse it on the phone with
native Stockfish and keep the results

## Background

Follows PLAN_games-analysis-app items G5, G6, G7, G10 and C7. The engine is proven
(PLAN_engine-compare: 80% same best move as rs7-chess, average 17 cp, 0.6 s per position at
depth 16). Modelled on rs7-chess's `ChessBoardView_shared.tsx` + `GameAnalysisPanel_shared.tsx`
(react-chessboard 5.12.1 + chess.js 1.4.0).

### rs7-chess features: kept or cut (agreed 2026-12-24)

| rs7-chess feature | Phone version 1 |
|---|---|
| Board, step through the moves | Keep |
| Move list, tap a move to jump | Keep (a list of moves, not a tree) |
| Game Analysis: depth, Analyse / Re-analyse, progress, Stop | Keep |
| Blunder / mistake / inaccuracy badges and square colours | Keep (200 / 100 / 50 cp, as rs7-chess) |
| "Saved at depth N", result message after a run | Keep |
| Re-analyse move range (from / to move) | Cut: whole game; a stopped run carries on |
| Trying your own moves by dragging (variation tree, alternative lines) | Cut for now (board is display only; the package can drag later) |
| Infinite deep analysis, several best lines (MultiPV) | Cut for now |
| Lichess Masters and master-games panels | Out of scope (no master games) |
| Live chess.com search for the current position | Cut (offline app) |
| Moves played / games played from this position | Cut for now |

## Decisions (agreed 2026-12-24: "all the others as stated, we can change them if necessary")

- [x] R1. Chessboard: **an existing package** (user). Candidates checked on npm 2026-12-24:

  | Package | Version / last publish | Needs | Notes |
  |---|---|---|---|
  | **react-native-chessboardjs** | 1.0.0, 2026-11-12 | RN 0.86+, Reanimated 4.7+, Worklets 0.13+, Gesture Handler 3.3+, react-native-svg 15.16+ | "Matching the react-chessboard v5 API" (rs7-chess uses react-chessboard 5.12.1); built for Expo SDK 58; cburnett pieces included; `arrows`, `squareStyles`, `boardOrientation`, `allowDragging`, `onSquareClick`, animations. ~300 downloads/month, one maintainer |
  | react-native-chess-kit | 0.5.4, 2026-03-25 | Reanimated 3+, Gesture Handler 2+, svg 13+, chess.js 1+ | 0.x; ~350/month |
  | react-native-chessboard | 0.2.0, 2026-07-25 | Skia, Reanimated 3.6+, Worklets, Gesture Handler | adds Skia (large native library); ~1,200/month |
  | @og-nav/expo-chessboard | 0.1.0, 2026-04-10 | chess.ts, expo-audio, expo-haptics, Reanimated, GH, svg | 0.1.0 only |
  | expo-chessboard / chessboard-rn | 2025 / 2023 | old chess.js / svg 13 | out of date |

  **Recommended: react-native-chessboardjs** (same API as rs7-chess's board, current stack, pieces
  and arrows built in). To confirm.
- [x] R2. Pieces: the cburnett set (CC BY-SA 3.0), which comes with the package.
- [x] R3. Reading the PGN: chess.js 1.4.0 (as rs7-chess).
- [x] R4. Screens: tap a game in the Games list → **Game review**: players, result, date,
      opening; board (active player at the bottom, flip button); thin eval bar beside the board;
      first / back / forward / last buttons; analysis panel; move list (one row per move number,
      White and Black, badges, tap to jump).
- [x] R5. Analysis runs only on tapping Analyse, whole game, progress and Stop. Leaving the screen
      stops it; next time it carries on where it stopped.
- [x] R6. For the current move: score in pawns from White's side (+0.74, mate as M3), the badge,
      the best move as an arrow and in text. Eval graph later.
- [x] R7. **Depth: four buttons 12 / 16 / 20 / 24, default 16** (user, "r7 yes"). New constants.
- [x] R8. Re-analyse at another depth keeps the deeper result: only positions saved at a lower
      depth than the one chosen are searched again.
- [x] R9. Results: one file per game, `analysis/<game id>.json`, rows with rs7-chess's `gev_*`
      names (the `table_GameEvals` type). Game id = the number at the end of the game's chess.com
      `url` (always present; `uuid` is optional in the API).
- [x] R10. Engine loop: mirror the compare screen's proven loop (skip held positions, save after
      each, same score conversion) as one shared analysis function used by game review and
      compare. Moving code out of `compareRun.ts` is shown as an old → new table before coding.
- [x] R11. The Compare screen stays in the test build for now; removed before the first release.

## Plan
- [x] 1. Install (safe-install, approval first): react-native-chessboardjs and its peers
      (react-native-gesture-handler, react-native-reanimated, react-native-worklets,
      react-native-svg, via npx expo install) and chess.js 1.4.0. Check `npx tsc --noEmit` and the
      Babel setup (babel-preset-expo adds the worklets plugin).
- [x] 2. Old → new table for the shared analysis function (R10), agreed before code. **Agreed
      2026-12-25 ("Agree all 6"):** (1) runCompare's loop → runAnalysis in new analysisRun.ts,
      runCompare a short call to it; (2) START_FEN, NO_MOVE, ignoreUpdate, nativeResult,
      scoreToCp moved unchanged; (3) skip rule "already held" → "held at the chosen depth or
      deeper" (R8); (4) compareStore.ts → resultStore.ts, same three functions plus a folder
      ('compare' | 'analysis'), compareStore.ts removed; (5) COMPARE_HASH_MB / COMPARE_THREADS →
      ANALYSIS_HASH_MB / ANALYSIS_THREADS (128 / 1); (6) **R9 changed:** one result per position
      is stored (as compare), the gev_* move rows are built from them on screen (a gev_* row
      mixes two positions under one gev_depth, so R8 couldn't be tracked per position).
      Page design (step 7) agreed the same day ("Agree the design").
- [x] 3. Constants: depth choices and default (R7), badge limits 200 / 100 / 50 (as rs7-chess
      STOCKFISH_BLUNDER_CP / MISTAKE_CP / INACCURACY_CP), board and badge colours.
- [x] 4. Game positions from the PGN (chess.js): per ply the SAN, UCI, FEN after; the start FEN.
- [x] 5. Analysis store (`analysis/<game id>.json`) and the shared analysis loop (R8, R9, R10);
      compare moved onto it.
- [x] 6. Move classification (cp loss from the mover's side → badge), mirroring rs7-chess
      `classifyMove`.
- [x] 7. Game review screen (R4–R6): board, eval bar, navigation, analysis panel, move list.
      Page design shown before coding. **Cut down to a proof of concept (user, 2026-12-25: "All
      these additional functionality can be left until later. We are in proof of concept mode.
      Get the board up and running first"):** header, board, first / back / forward / last,
      Flip, the move on show. Also agreed mid-run: resultBadge / timeControlText / DRAW_RESULTS
      moved to a shared gameText.ts; formatCp to be copied exactly from rs7-chess (mate only at
      ≥ 10000) when scores are shown; the arrow will show the best move in the position on the
      board, the text the best alternative to the move just played, the chosen depth as the grey
      button.
- [x] 8. Games list: tap a game opens Game review.
- [ ] 9. `npx tsc --noEmit` (clean); then after `#commit`: GitHub test build, phone test.

### Deferred (proof of concept first, user 2026-12-25)
- [ ] Analysis panel on Game review: depth buttons (R7), Analyse / Stop, progress, "saved at
      depth" — runAnalysis (folder 'analysis') and moveReview.ts are already built for it.
- [ ] Score and badge for the move on show, best move in text, best-move arrow (R6).
- [ ] Eval bar: rs7-chess's 50% + cp / 8, held between 2% and 98%.
- [ ] Move list (tap to jump, badge colours, current move highlighted).
- [ ] formatCp copied exactly from rs7-chess.

## Changes
### package.json, package-lock.json
- Installed (user approved 2026-12-25): react-native-chessboardjs ^1.0.0,
  react-native-gesture-handler ~3.3.0, react-native-reanimated 4.7.1, react-native-worklets
  0.13.3, react-native-svg 15.16.0 (npx expo install, SDK 58 versions) and chess.js 1.4.0 (exact,
  as rs7-chess). `npx tsc --noEmit` clean. npm audit reports 7 vulnerabilities (5 moderate,
  2 high) in the dependency tree; not chased.

### src/constants.ts
- COMPARE_HASH_MB / COMPARE_THREADS renamed ANALYSIS_HASH_MB / ANALYSIS_THREADS (same 128 / 1;
  step 2 item 5). Added ANALYSIS_DEPTH_CHOICES [12, 16, 20, 24] and ANALYSIS_DEPTH_DEFAULT 16
  (R7), STOCKFISH_BLUNDER_CP / MISTAKE_CP / INACCURACY_CP 200 / 100 / 50 and
  CLASSIFICATION_SQUARE_COLORS, names and values copied from rs7-chess.

### src/types.ts
- Added ResultFolder ('compare' | 'analysis'), GamePly (gev_ply, gev_san, from, to,
  gev_fen_after) and MoveClassification (rs7-chess's four values).

### src/gamePositions.ts (new)
- readGamePlies (chess.js loadPgn + history verbose → start FEN and one GamePly per move; null
  and a logged error for a PGN that can't be read), gamePositionFens (N + 1 positions) and
  gameIdFromUrl (the number at the end of the chess.com url, R9).

### src/resultStore.ts (new, was src/compareStore.ts — removed)
- Same read / save / clear functions, each now taking the folder first; files are
  <folder>/<id>.json (step 2 item 4).

### src/analysisRun.ts (new)
- runAnalysis: compare's loop moved here unchanged (START_FEN, NO_MOVE, ignoreUpdate,
  nativeResult, scoreToCp), with the skip rule now "held at the chosen depth or deeper" (R8).
  One run at a time: a new run waits for the previous one to finish its last position, so two
  screens never send commands to the one engine together (e.g. leaving a game mid-search and
  opening another straight away).

### src/compareRun.ts, src/app/compare.tsx
- runCompare is now a call to runAnalysis (folder 'compare', id gd_gdid); startCompareAgain and
  the screen use resultStore. Behaviour unchanged.

### src/moveReview.ts (new)
- buildPlyReviews: each move's gev_cp (position after), gev_best_move and its SAN (position
  before), cp loss from the mover's side and gev_depth (the weaker of the two), as rs7-chess's
  analyzeGame. classifyMove mirrors rs7-chess (strictly greater than 200 / 100 / 50).

### src/gameText.ts (new), src/app/index.tsx
- DRAW_RESULTS, timeControlText and resultBadge moved unchanged from index.tsx into gameText.ts
  (agreed 2026-12-25), so the Games list and Game review share one copy.
- Games list: tapping a game opens Game review (route params username, month, url); the
  placeholder doNothing removed.

### src/constants.ts
- LAST_MOVE_SQUARE_COLOR 'rgba(255, 255, 0, 0.3)' (rs7-chess's value) for the move just played.

### src/app/game.tsx (new)
- Game review proof of concept: finds the game in its month file by url, reads its moves with
  readGamePlies, shows the opponent / result and date / colour / time control, the
  react-native-chessboardjs board (display only: no dragging, no hand-drawn arrows; the player's
  side at the bottom; the last move's squares coloured), ⏮ ◀ ▶ ⏭ and Flip, the move on show
  ('12. Nf3' / '12… Nf6') and 'Move n of N'. Messages when the game isn't on the phone or its PGN
  can't be read.

### src/app/_layout.tsx
- The whole app inside GestureHandlerRootView (the board's gestures need it); 'game' screen
  added.

## Testing
- [ ] Install the new test APK; the app opens on the Games screen as before (the new gesture
      wrapper doesn't change anything visible).
- [ ] Tap a game: Game review opens with "v <opponent> (<rating>) · Win/Draw/Loss" and the date,
      your colour and the time control, matching the Games list row.
- [ ] The board shows the start position with your own side at the bottom (Black games: Black at
      the bottom), "Start position" and "Move 0 of N".
- [ ] ▶ steps forward one move: the piece slides, the from / to squares turn yellow, the label
      shows e.g. "1. e4" then "1… d5". ◀ steps back. ⏭ jumps to the final position, ⏮ to the
      start; the buttons grey out at either end.
- [ ] Flip turns the board round, and again turns it back.
- [ ] Dragging a piece does nothing; a long press doesn't draw an arrow.
- [ ] Open a game with a promotion or castling and check the board stays correct through it.
- [ ] Compare (footer link) still works: the saved results from the last run are still shown
      (same file, now read through resultStore).
- [ ] Note the new APK size (was 145.3 MB).
