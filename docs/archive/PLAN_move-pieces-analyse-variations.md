# PLAN_move-pieces-analyse-variations — rs7-chess-native

## Title
move pieces and analyse variations, tablet and phone

## Request
- [x] V1. (user, 2026-12-29) Move pieces on the board and analyse the variations, on the tablet
      and the phone: "to analyse a position i need to go through the recommended lines of play
      and also anayse those positions."
- [x] V2. (user, 2026-12-29) "I think that the web version also saves the FEN evaluation for any
      analysed position, so it does not need to re-analyse. Is this possible and is it
      desireable?"

## Found in rs7-chess (read 2026-12-29, reference only)
- ChessBoardView_shared.tsx: `allowDragging: true`, `onPieceDrop` → handlePieceDrop (line 959):
  the move is tried with chess.js (pawn to the last rank promotes to a queen), added as a branch
  to the move tree (`addBranch(parent, san, from, to, fen)`), and the board goes to it; a
  "Variation" label shows when off the main line. Engine lines are not clickable: lines are
  followed by dragging the pieces.
- persistAnalysisLines (line 829): after every Position Analysis, each Engine Line's resulting
  position, and the analysed position itself (top line), are written per FEN into
  tpose_positions_eval (pose_pos_id → tpos_positions.pos_fen; pose_cp, pose_depth,
  pose_best_move), only when deeper; the write also flows into tgev_game_evals of every game
  that reached that FEN. Game analysis skips a position already held at the depth (deepest of
  tpose / tgev per FEN).
- The app today: only per-game tgev rows (resultStore 'analysis/<id>.json'); Analyze Position
  saves the top line into the board move's row only. A variation position has no row, so its
  analysis would not be kept anywhere.
- react-native-chessboardjs has the same `onPieceDrop` / `canDragPiece` options as the web board.

## Decisions (user, 2026-12-29)
- D1. Variation moves are shown in the Moves table (phone: the Moves tab; tablet: beside the
      board), as rs7-chess's move list.
- D2. Analyse game also uses the FEN store: "yes if it has a fen use it" — a position already
      held at the depth is skipped, and the run's results are written to the FEN store too.
- D3. Variations are kept as rs7-chess does: "copy the web". Checked: rs7-chess keeps the move
      tree in React state only (setTree), never stored, so variations go when the game is left.
- D4. No: a deeper FEN-store score does not update other games' tgev files. Shown scores read
      both (the deeper of the game row and the FEN store).
- Q1. (user, 2026-12-29) Is JSON storage slow for filtering / finding? Answered in chat; the FEN
      store's format is to be agreed (see the answer).
      Follow-up (user, 2026-12-29): "json just seems the wrong medium, not for the load but for
      changes etc" — asked for the case against SQLite in depth. Answered: for a store that
      changes (the FEN store, tgev rows) SQLite is the better fit; JSON stays right for the
      chess.com month files (written once, never changed). Open: SQLite agreed or not, and the
      points in the answer (the "no database" rule, schema changes in code, tgev rows now or later).
- D5. (user, 2026-12-29) "no database" meant no EXTERNAL database ("because i want it to work in
      airoplane mode, independently"); a database on the phone is allowed. Project CLAUDE.md
      updated. Asked: does SQLite keep the data format in total alignment with rs7-chess?
      Answered in chat (same table/column names possible; differences listed there).
- Q2. (user, 2026-12-29) rs7-chess reaches its tables through rs7-shared's functions: should a
      shared native package mirror them? Answered in chat: recommended a local module in this app
      with the same function names and parameters, moved to a shared package only when a second
      native app needs SQLite. Open.
      Follow-up (user, 2026-12-29): "read rs7-shared … and decide if we need a duplicate for
      native. It also has components which again can be shared and not duplicated (there are 3
      native applications). Why would we not use a logging file instead of console.log?"
      Read (rs7-shared 2.1.102, installed by consumers as github:richardstuart007/rs7-shared):
      - Every file is web/server only: 'use server', pg + @neondatabase/serverless, next,
        Tailwind className components (MyButton, MyBox …) that React Native can't render. None of
        it runs on a phone as is.
      - table_* API: TableResult<T> = { ok, data, error } (never throws); ColumnValuePair
        { column, value, operator? } (= <> LIKE NOT LIKE > >= < <= IN NOT IN IS NULL IS NOT NULL
        ARRAY_OVERLAP); WriteColumnValuePair { column, value }; table_fetch({ caller, table,
        whereColumnValuePairs?, orderBy?, distinct?, columns?, limit?, skipCache?, noLog?, level?,
        severity? }); table_upsert({ caller, table, columnValuePairs, conflictColumns,
        updateColumns?, … }) → INSERT … ON CONFLICT … DO UPDATE SET col = EXCLUDED.col RETURNING *
        (SQLite has the same syntax). write_logging inserts into xlg_logging (lg_severity,
        lg_level, lg_isupdate, lg_caller, lg_functionname, lg_dbkey, lg_table, lg_msg,
        lg_datetime, lg_sql_raw, lg_sql_params, lg_sql_readable); never throws.
      - Native apps' own copies (bridgequiz / bridgeschool / chess): AppBar, BlueBox, ListBox,
        ListRow, ScreenScroll (quiz + chess), ListBox (all 3), UpdateBanner (quiz + school),
        appVersion.ts (all 3). The code is the same; only header comments differ (e.g. ListRow
        "copied from rs7-bridgequiz-native unchanged"). Their colours / fonts come from each
        app's constants.ts; APP_BAR_COLOR differs (bridge '#1F4D3A', chess '#4d7c0f'), the rest
        match.
- D6. (user, 2026-12-29) Agreed: a new shared package for the native apps, rs7-shared-native.
      The user creates the project; a Claude session opened there builds it, from a brief given
      in chat 2026-12-29. Order: the shared components + appVersion, then the SQLite table_*
      functions and write_logging. This plan then builds on it.
- D7. (user, 2026-12-29) Logging: 'I' entries in the test build, not in the live build (E / W
      always). The app knows by TEST_BUILD (__DEV__, or EXPO_PUBLIC_DISTRIBUTION = 'test' from
      eas.json's test profile).
- D8. (user, 2026-12-29) The log is cleared on a new install or an update (the app version
      differs from the one last seen). The 1,000-row cap was agreed, then dropped (user,
      2026-12-29: "this deletion and cap is too difficult and not necessary. 'I' records are
      mainly in testing and the other types are small in number"). No cap. Clearing on the first
      run of a new version stays: at start the root _layout calls rs7-shared-native's set-up with
      the app version and TEST_BUILD; a version different from the one stored clears
      xlg_logging and stores the new one.
- D9. (user, 2026-12-29) Agreed the narrow exception: code may clear the phone's xlg_logging,
      and no other table. Added to the global CLAUDE.md (destructive-operations rule).
- Waiting (2026-12-29): the rs7-shared-native session has the brief and is building it (it
  creates its own repo). When done, review it from here (read only), then write this plan's
  steps against its table_* functions and write_logging.

## More found in rs7-chess (read 2026-12-29, for the steps)
- src/lib/analysisTree.ts: MoveNode { id, san, from, to, fen, fenBefore, parent, children,
  evaluation?, isMainLine }; AnalysisTree { root, mainLine }; buildTree, addBranch (returns the
  existing child when the same move is already there), addPvBranch (a whole engine line as a
  chain of branch nodes), getPath, replayToNode, findMainLineAncestor, isOnMainLine,
  getMainLineIndex, getMoveNumberAndColor, getCurrentMoveLabel, collectNodesFromMove (masters
  move counts only).
- Correction to "Engine lines are not clickable" above: they are. AlternativeLines_shared's
  onSelectLine → handleSelectPvLine adds the line with addPvBranch under the board's node and
  goes to its first move. (The app's AlternativeLines already notes this as later work, P6.)
- Navigation (goToNode): ◀ = parent, ▶ = first child, Home = start, End = last main-line move.
- MoveTree_shared: the main-line rows (# / White / Eval / Black / Eval); under a row, each
  variation branching there is an indented line of moves (first children only; a variation's
  own sub-variations are not shown), variation moves blue, each with its eval when it has one.
- Variation moves never get an eval in rs7-chess: node.evaluation is set for main-line nodes
  only (evaluateNodePosition, which would set it, is never called). Their scores go into
  tpose_positions_eval but are not read back into the tree.
- tpos_positions.pos_fen is the 4-field FEN (src/lib/fen.ts truncateFen: placement, side to
  move, castling, en passant; halfmove and fullmove dropped).

## Plan
Agreed and coded 2026-12-30 (user: "let us code this"). Part A needs nothing from rs7-shared-native and can be coded
now; Part B waits for rs7-shared-native Part 2 (SQLite table_* functions).

Part A — move pieces and variations (phone and tablet)
- [x] A1. New src/analysisTree.ts copied from rs7-chess's: MoveNode, AnalysisTree, buildTree,
      addBranch, addPvBranch, getPath, replayToNode, findMainLineAncestor, isOnMainLine,
      getMainLineIndex, getMoveNumberAndColor, getCurrentMoveLabel. Not copied:
      collectNodesFromMove (masters only). MoveNode.evaluation holds the app's own type for a
      main-line move (see decision 1).
- [x] A2. game.tsx: the board position becomes the tree + currentNode (as rs7-chess's goToNode)
      in place of positionIndex: ◀ parent, ▶ first child, ⏮ start, ⏭ last main-line move.
      Where code needs a main-line index (Analyse game, the move's tgev row) it is
      getMainLineIndex, or none for a variation.
- [x] A3. Dragging: board option to drag pieces; handlePieceDrop copied (chess.js move, a pawn
      to the last rank becomes a queen, addBranch under the board's node, go to it).
- [x] A4. "Variation" shown when the board is off the main line (rs7-chess's label), in the
      board column.
- [x] A5. MoveTable shows variations as MoveTree_shared: an indented line of moves under the
      row they branch from, blue, tap to go there; first children only.
- [x] A6. Engine lines tappable (rs7-chess handleSelectPvLine): a tap adds the line with
      addPvBranch and goes to its first move.
- [x] A7. Analyze Position works on whatever is on the board. On a main-line move it saves into
      the move's tgev row as now; on a variation nothing is saved until Part B.
- [x] A8. Eval line under the board: main-line move as now; a variation move blank until Part B.

Part B — the FEN store (after rs7-shared-native Part 2)
- [x] B1. User installs rs7-shared-native and expo-sqlite (commands given then).
- [x] B2. Tables, through rs7-shared-native's schema runner: tpos_positions (pos_id, pos_fen
      4-field FEN, unique; pos_reached, pos_color, pos_move_num) and tpose_positions_eval
      (pose_pos_id, pose_cp, pose_depth, pose_best_move). truncateFen copied from rs7-chess.
- [x] B3. upgradePositionEvaluation copied from rs7-chess (create the position if missing;
      write only when deeper; force for the analysed position itself), without the cascade
      into other games' tgev rows (D4).
- [x] B4. Analyze Position saves as persistAnalysisLines: the analysed position (top line) and
      each line's resulting position; message "Updated N of M positions" as rs7-chess. A
      main-line move's tgev row is still updated as now.
- [x] B5. Analyse game: a position held in the FEN store (or the game's tgev row) at the chosen
      depth or deeper is not searched again (rs7-chess's deepest-of-tpose-or-tgev check);
      every position searched is written to the FEN store.
- [x] B6. Shown evals (eval line, Moves table, variation moves) are the deeper of the game's
      tgev row and the FEN store (D4); variation moves from the FEN store.

## Changes
### src/analysisTree.ts (new)
- rs7-chess's move tree. Differences: a node holds no evaluation (scores are read from the tgev
  rows and the FEN store when drawn, so there is one source); addPvBranch returns all the line's
  nodes; replayToNode not copied (each node has its full FEN).
### src/fen.ts (new)
- truncateFen, copied.
### src/chessdb.ts (new)
- The FEN store: getPositionEvaluationsBulk, upgradePositionEvaluation, persistAnalysisLines.
  As rs7-chess, positions before move 4 are not kept, and Analyze Position always replaces the
  analysed position's own score (force), even with a shallower one: raised with the user.
### src/constants.ts, src/types.ts
- SCHEMA_STEPS 1 (tpos_positions) and 2 (tpose_positions_eval); MIN_ANALYSIS_MOVE_Player = 4
  (rs7-chess's name and value); VARIATION_COLORS; types PoseEval, PoseEvals. rs7-chess's two
  extra indexes on tpos_positions are left out: nothing on the phone searches by them.
### src/analysisRun.ts
- Analyse game skips a position held at the depth in the FEN store or the game's rows, and saves
  each position searched. A row's position is used only when its best move is known.
### src/gameEvals.ts
- mergeGameEvalRows: the deeper of the row and the FEN store, for display only.
### src/app/game.tsx
- The board position is a tree node; dragging, engine lines, Return to main line, variation evals.
- Move labels as rs7-chess ("12.Nf3", was "12. Nf3").
### src/components
- MoveTable: variation lines (also after the game's last move, which rs7-chess doesn't list).
- AlternativeLines, PositionAnalysisPanel: lines tappable. GameBoardColumn: "Variation" and
  Return to main line (rs7-chess's button, not named in A4), own disabled state for the last button.

Checked on the PC: `npx tsc --noEmit` clean; a script ran the tree, the tables and a game run
against a real SQLite database with a stand-in engine. Not yet run on a phone or tablet.

## Testing
- [ ] Open a game and drag a piece to a legal square: the board shows it, "Variation" appears under
      the board and the move is listed, indented and blue, in the Moves table.
- [ ] Drag to an illegal square: the piece goes back.
- [ ] Return to main line goes back to the game's move the variation started from.
- [ ] Position tab: Analyze Position, then tap an engine line: its first move is shown and the
      whole line is in the Moves table.
- [ ] Analyze a variation position: "Updated N of M positions" shows and its score appears beside
      the move. Leave the game, reopen it, play the same move: the score is still there.
- [ ] Analyse game, then Re-analyse at the same depth: nothing is searched again.
- [ ] Tablet: the first / back / forward / last buttons work on the game and inside a variation.
- [ ] Promote a pawn by dragging it to the last rank: it becomes a queen.
- [ ] Repeat the drag and the line tap on both the phone and the tablet, in airplane mode.
