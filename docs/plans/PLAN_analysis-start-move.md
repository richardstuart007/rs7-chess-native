# PLAN_analysis-start-move — rs7-chess-native

## Title
rs7-chess-native: Game review — analysis from move 5, 4 engine threads, board fixed on top with
Moves / Analysis tabs and rs7-chess's move table (tap a move to show it)

## Background

User, 2026-12-26 (phone test of v1.0.8): "The start position for the analysis needs to be
defaulted to 5 (as per rs7-chess)."

rs7-chess (`ChessBoardView_shared.tsx` lines 182 and 579–581): the **first** analysis of a game
covers the whole game (From move 1). Once a game has analysis, the From move of a **Re-analyse**
defaults to `Math.min(5, totalFullMoves)` ("re-checking opening theory is rarely useful"); To move
defaults to the last move. The user can change both. The phone version cut From / To
(PLAN_game-review), so it always covers the whole game.

## Decisions
- [x] S1. **(b) every run from move 5** (user, 2026-12-26: "there is no point in analysing from
      move 1"). Moves 1–4 never analysed, so no badges there.
- [x] S2. **Fixed** (user, 2026-12-26): no From move input.
- User, 2026-12-26: "Try to keep the apps similar where possible" (standing aim for this app).
- [x] S4. ~~MIN_ANALYSIS_MOVE_Player = 4~~ — chosen first, then replaced by S6.
- [x] S6. **Move 5** (user, 2026-12-26: "yes, change it to move 5 and look what constant it uses
      and replicate", after pasting the rs7-chess page for game 77017: From move 5, To move 34,
      Depth 20). rs7-chess has **no constant** for it: `Math.min(5, totalFullMoves)` is typed
      inline in ChessBoardView_shared.tsx (182, 580) and MasterGameView_master.tsx (212, 489);
      checked by search 2026-12-26. MIN_ANALYSIS_MOVE_Player is removed again and
      **ANALYSIS_FROM_MOVE = 5** (named after rs7-chess's own `fromMove`) is added.
- [x] S3. Move 5 = White's 5th move: positions from index (5 − 1) × 2 = 8 (the position before
      5. …) to the end, so moves from ply 8 get a badge. A game with fewer than 10 positions:
      "This game is too short to analyse". (Agreed with #code.)
- [x] S5. **ANALYSIS_THREADS 1 → 4** (user, 2026-12-26: "add threads 4 to the plan"). Expected
      about 2.5–3.5× faster per position at the same depth; more battery / heat. The constant is
      shared, so the Compare screen also runs with 4 threads.
- [x] L1. **Tabs layout** (user, 2026-12-26: "yes, move 5 and the tabs layout #code"; layout from
      PLAN_analysis-board L1). Fixed on top: header, board, ⏮ ◀ ▶ ⏭ Flip, the move on show.
      Below: tabs **Moves** | **Analysis**; the tab's content scrolls in the space left.
      - Moves: rs7-chess's MoveTree_shared table (main line only): # / White / Eval / Black /
        Eval; move text coloured by badge (rs7-chess CLASSIFICATION_TEXT_COLORS: red-600,
        orange-500, yellow-600, good blue-600; not analysed gray-700) with ?? / ? / ?! (blue-500);
        Eval = formatCp (copied exactly from rs7-chess, red-600 when negative) and the depth in
        brackets; the current move green-200; tap a move → the board at that move (user: "Allow
        clicking on a move from the moves panel to show the board at that move"); the list
        scrolls to keep the current move in view.
      - Analysis: the Game Analysis panel as now.
- [x] L2. **One shared ChoiceButtons component** (user, 2026-12-26, "One shared component"): a
      row of AppButtons, the chosen one grey. DepthButtons becomes a wrapper over it (its depth
      list and "Depth" label); the tabs use it too; threads buttons later would reuse it.

## Plan
- [x] 1. Agree S1–S6, L1, L2.
- [x] 2. Constants: ANALYSIS_THREADS 4 (done). MIN_ANALYSIS_MOVE_Player = 4 (done, now replaced).
- [x] 3. runAnalysis takes a first position index (positions before it are skipped); compare
      passes 0 (unchanged).
- [x] 4. game.tsx: first position index; counts, "Saved at depth" and the progress bar cover only
      moves / positions from there; a game too short to analyse says so.
- [x] 5. Constants: MIN_ANALYSIS_MOVE_Player → ANALYSIS_FROM_MOVE = 5 (S6); the move table's
      colours (L1).
- [x] 6. src/formatCp.ts copied exactly from rs7-chess (MATE_CP for its 10000).
- [x] 7. ChoiceButtons component; DepthButtons over it (L2).
- [x] 8. MoveTable component (L1 Moves tab).
- [x] 9. game.tsx: fixed top, tabs, Moves / Analysis content; ANALYSIS_FROM_MOVE.
- [x] 10. `npx tsc --noEmit` clean.
- [ ] 11. After `#commit`: GitHub test build, phone test.

### T3 agreed: store the tgev rows (user, 2026-12-26: "yes, store the tgev rows, add to plan #code")
Design (mirrors rs7-chess `analyzeGame` in src/lib/stockfish.ts and its tgev columns):
- File `analysis/<game id>.json` = `{ tgev_game_evals: table_GameEvals[] }` (the shape of the
  compare file's own tgev list), one row per gev_ply, all rs7-chess columns except gev_gevid /
  gev_gdid (database ids; one file per game). table_GameEvals gains gev_best_line and
  gev_cp_change.
- Row p is built as rs7-chess builds it: gev_san / gev_fen_after from the PGN; gev_cp = the
  score of the position after; gev_best_move / _san / gev_best_line = the best move and line of
  the position before (line = the engine's pv, first STOCKFISH_BESTLINE_LENGTH = 5 moves in SAN,
  rs7-chess's name and value); gev_depth = the lower of the two positions' depths; gev_cp_change
  from the mover's side. Built only once both positions are searched (a position searched just
  before Stop is dropped, as rs7-chess).
- The first position analysed (before White's ANALYSIS_FROM_MOVE-th move) has no row of its own
  (rs7-chess keeps it in tpose_positions_eval): its score goes in the row before it (ply 7) with
  gev_cp and gev_depth only; best move, line and cp change null (all nullable in rs7-chess).
  That row is never shown or counted (before move 5).
- Skip rule (R8, per row): a position is searched unless every row it belongs to is already held
  at the chosen depth or deeper.
- Files from v1.0.8 (per position, old names) are turned into rows once when the game is opened
  and saved in the new form.
- The Compare screen keeps its own per-position file and loop unchanged (test screen only);
  runAnalysis loses the firstPositionIndex added earlier in this plan (only Compare uses it).
- No nps / time_ms stored (no rs7-chess column).

- [x] 12. types.ts: table_GameEvals + gev_best_line, gev_cp_change; GameEvalsFile; readout pv.
- [x] 13. uciSearch: the readout keeps the main line (pv).
- [x] 14. constants: STOCKFISH_BESTLINE_LENGTH = 5.
- [x] 15. resultStore: read / save the tgev file (old format detected).
- [x] 16. gameEvals.ts: build a row, convert an old file, load (convert + save once).
- [x] 17. analysisRun: runGameAnalysis (rows, skip rule, shared one-engine queue); runAnalysis
      back to Compare-only.
- [x] 18. moveReview: PlyReview from the tgev rows.
- [x] 19. game.tsx on the rows; `npx tsc --noEmit` clean.

### Raised during this run, not started (user, 2026-12-26)
- [x] T3. "there is a table for analysis of a game in chess, is this analysis the same format?"
      No: the file is per position (like tpose_positions_eval) with invented field names (fen,
      cp, best_move, depth, nps, time_ms); tgev_game_evals is per move. User, 2026-12-26: "i
      doubt chess stores per move, it needs to store per fen position. Let me check. Yes you
      should have used the existing names and not make up your own. This is meant to be a cut
      down copy of chess, not a total rewrite." → **rename agreed in principle**: each stored
      position becomes { pos_fen, pose_cp, pose_best_move, pose_depth } (tpos_positions +
      tpose_positions_eval). To agree: (a) nps / time_ms (no rs7-chess column; only the Compare
      screen's time total uses them) — drop, or keep as phone-only; (b) files already on the
      phone read under the old names once and rewritten.
      User then pasted tgev_game_evals' DDL: "the table is per fen". Its rows are one per
      (gev_gdid, gev_ply) — UNIQUE (gev_gdid, gev_ply) — each holding gev_fen_after. Option now
      on the table: store rs7-chess's tgev_game_evals rows themselves (gev_* names) in place of
      the per-position file — to decide (see chat).
- [ ] T1. "You already have buttons for depth, can there be buttons for threads?" — design in
      chat, to agree (would use ChoiceButtons).
- [ ] T2. "I had depth 20 and it analysed all the moves, but where is the analysis — it is not
      shown, and it does not show on the board either as the moves are played." Partly answered
      by the Moves tab (L1); the rest is in PLAN_analysis-board.

## Changes
### src/constants.ts
- ANALYSIS_THREADS 1 → 4 (S5; Compare uses it too).
- ANALYSIS_FROM_MOVE = 5 (S6), replacing MIN_ANALYSIS_MOVE_Player = 4 added earlier in this plan.
- Move table colours, rs7-chess's MoveTree_shared values: CLASSIFICATION_TEXT_COLORS (same name),
  MOVE_UNANALYSED_COLOR, MOVE_ACTIVE_COLOR, MOVE_ANNOTATION_COLOR, EVAL_NEGATIVE_COLOR,
  EVAL_POSITIVE_COLOR, EVAL_DEPTH_COLOR.

### src/analysisRun.ts, src/compareRun.ts
- runAnalysis takes firstPositionIndex: the loop starts there and the status counts from it
  ('Position 1 of 61'). Compare passes 0, so it is unchanged apart from the threads.

### src/formatCp.ts (new)
- rs7-chess's formatCp copied exactly, its 10000 as MATE_CP (mate shown only at ≥ MATE_CP, as
  rs7-chess).

### src/components/ChoiceButtons.tsx (new), src/components/DepthButtons.tsx
- ChoiceButtons: optional label + one AppButton per choice, the chosen one disabled (grey) (L2).
  DepthButtons is now that row labelled 'Depth' (same look).

### src/components/MoveTable.tsx (new)
- The Moves tab: rs7-chess's table (# / White / Eval / Black / Eval), moves coloured by badge
  with ?? / ? / ?!, Eval = formatCp + (depth), red below 0; moves before ANALYSIS_FROM_MOVE shown
  without analysis; current move green; tap → onSelectPly; scrolls inside its box to keep the
  current move in view.

### src/app/game.tsx
- firstPositionIndex = (ANALYSIS_FROM_MOVE − 1) × 2 = 8. Counts, "Saved at depth", the progress
  bar and "Already analysed" use only positions / moves from there (results held for earlier
  positions stay in the file, not shown or counted). Fewer than 10 positions: "This game is too
  short to analyse".
- Layout: the screen is no longer one scrolling page. Header, board, ⏮ ◀ ▶ ⏭ Flip, the move on
  show with "Move n of N" on the same line, and the Moves / Analysis tabs stay fixed; the tab's
  content fills the rest (Moves opens first). Tapping a move shows the position after it.
- `npx tsc --noEmit` clean.

### T3 — Game review stores tgev_game_evals rows
#### src/types.ts
- table_GameEvals gains gev_best_line and gev_cp_change (optional: the compare file doesn't have
  them); GameEvalsFile { tgev_game_evals }; SearchReadout.pv (the engine's main line).

#### src/uciSearch.ts
- Each scored info line's main line is kept in the readout (pv).

#### src/constants.ts
- STOCKFISH_BESTLINE_LENGTH = 5 (rs7-chess's name and value).

#### src/resultStore.ts
- readGameEvals (null for a v1.0.8 per-position file) and saveGameEvals for analysis/<id>.json.

#### src/gameEvals.ts (new)
- buildGameEvalRow: one row as rs7-chess analyzeGame builds it (gev_cp after; best move, its
  SAN and the 5-move line in SAN from the position before; lower depth; cp change from the
  mover's side); a row with no position before it holds gev_cp / gev_depth only.
- loadGameEvals: reads the rows; a v1.0.8 file is turned into rows (no lines: gev_best_line [])
  and saved once.

#### src/analysisRun.ts, src/compareRun.ts
- runGameAnalysis / analyseGameRows: from the first position on, a position is searched unless
  every row it belongs to is held at the chosen depth or deeper; a row is built and saved as
  soon as both its positions are searched in the run. The first position's row (ply 7) is the
  partial one.
- runAnalysis is the compare's only again (firstPositionIndex removed; compareRun no longer
  passes it). The one-engine queue moved into oneRunAtATime, used by both.

#### src/moveReview.ts
- buildPlyReviews(plies, rows): gev_cp, best move, depth from the row; cp_loss from
  gev_cp_change; no badge without it. cp_before dropped (no longer used).

#### src/app/game.tsx
- Holds the game's rows (loadGameEvals on open); runs runGameAnalysis; "Saved at depth", the
  progress bar and "Already analysed" count rows from gev_ply 7 (one per position searched).
- `npx tsc --noEmit` clean.
## Testing
- [ ] Open a game: the header, board and buttons fill the top; under them Moves (grey, open) and
      Analysis; the move table fills the rest of the screen and scrolls on its own.
- [ ] Tap a move in the table: the board jumps to it and the move turns green. ▶ / ◀: the green
      move follows and the table scrolls to keep it in view.
- [ ] Analysis tab: the Game Analysis panel as before; Moves tab brings the table back.
- [ ] Analyse a game not analysed before: the status starts "Position 1 of N" (N = moves + 1 − 8).
      While it runs, switch to Moves: scores appear in the Eval columns from move 5 on, e.g.
      "+0.35 (16)", red when Black is better; blunders / mistakes / inaccuracies in red / orange /
      yellow with ?? / ? / ?!. Moves 1–4 stay plain.
- [ ] The time per position against v1.0.8 (about 0.6 s at depth 16 with 1 thread) is clearly
      quicker; the phone doesn't get uncomfortably hot on a long game.
- [ ] A game analysed with v1.0.8 (from move 1): the counts and table leave out moves 1–4;
      Re-analyse at the same depth says "Already analysed at depth N".
- [ ] Stop mid-run and Re-analyse: it carries on.
- [ ] Depth buttons look and work as before (now on ChoiceButtons).
- [ ] Compare still runs (now with 4 threads: its scores / best moves may differ slightly).
- [ ] Note how many move rows show on your phone without scrolling.
- [ ] A game analysed with v1.0.8: open it — its analysis still shows (the file is turned into
      tgev rows on opening); Re-analyse at the same depth says "Already analysed at depth N".
- [ ] After a run, stop and reopen the game: the scores and badges are still there (read back
      from the rows).
