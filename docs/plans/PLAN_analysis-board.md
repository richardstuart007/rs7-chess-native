# PLAN_analysis-board — rs7-chess-native

## Title
rs7-chess-native: Game review as rs7-chess's analysis board — remembered Depth / Threads, opening line, player bars, game info, Position Analysis tab with engine lines

## Background

User, 2026-12-26: "can you look at the functionality of the base app rs7-chess on the analysis
board and see what is necessary here....for instance analysing a position shown on the board."
Also "Try to keep the apps similar where possible" and T2 in PLAN_analysis-start-move (the
analysis is saved but not shown per move).

Read from rs7-chess: `src/ui/board/ChessBoardView_shared.tsx`, `GameAnalysisPanel_shared.tsx`,
`MoveTree_shared.tsx`, `AlternativeLines_shared.tsx`, `src/lib/constants.ts`.

## Inventory: every rs7-chess analysis-board feature

Status: **Have** = on the phone now; **Proposed** = recommended next; **Later**; **Out** = out
of scope or needs the internet / a database.

### Column 1 — board
| # | rs7-chess | Phone now | Proposed |
|---|---|---|---|
| B1 | Opening name, (ECO), time class above the board | time class only | Proposed (from the PGN's ECO / ECOUrl headers) |
| B2 | Player bars: opponent above, you below — name, (rating), score 1 / 0 / 1/2 | one header line | Proposed |
| B3 | Last move from / to squares yellow | Have | — |
| B4 | The to-square coloured by badge (blunder red, mistake orange, inaccuracy yellow) | — | Proposed |
| B5 | Drag pieces to try your own moves → a variation; "Variation" + "Return to main line" | — (dragging off) | Later (needs a move tree) |
| B6 | Game info: game number, date, termination, final eval | date only | Proposed: termination, final eval |
| B7 | Keyboard ← / → | buttons ⏮ ◀ ▶ ⏭ | — (phone has buttons) |
| B8 | Eval bar | — | **rs7-chess computes it but never draws it** (evalPercent unused). Drop, or phone-only? |
| B9 | Best-move arrow | — | **Not in rs7-chess** (it was our idea in PLAN_game-review R6). Drop, or phone-only? |

### Game Analysis panel (below the board)
| # | rs7-chess | Phone now |
|---|---|---|
| G1 | Counts, depth, saved depth, Analyse / Re-analyse, progress, Stop, result, error | Have |
| G2 | From move / To move | Cut; fixed start MIN_ANALYSIS_MOVE_Player (PLAN_analysis-start-move) |
| G3 | Re-analyse default depth **20** (STOCKFISH_REANALYZE_DEFAULT_DEPTH) | phone default 16 — change to 20? |
| G4 | "Saved at depth: 16–20" (a range when depths differ) | lowest depth only — show the range as rs7-chess? |
| G5 | Result "Updated N plies, kept M at deeper depth" / "Stopped — updated N plies" | "Analysed at depth N" — copy rs7-chess's wording? |

### Column 2 — move list (MoveTree_shared)
| # | rs7-chess | Proposed |
|---|---|---|
| M1 | Table: # / White / Eval / Black / Eval, one row per move number | Proposed |
| M2 | Move text coloured by badge (red / orange / yellow; good blue), ??, ?, ?! after it | Proposed |
| M3 | Eval cell: score (formatCp, red when negative) and depth in brackets, e.g. +0.74 (20) | Proposed (formatCp copied exactly) |
| M4 | Current move highlighted green; tap a move to jump; list scrolls to it | Proposed |
| M5 | Variations shown inline under their move | Later (with B5) |
| M6 | ×N times played (from the player's database) | Out (no database) |

### Column 3 — Position Analysis (the position on the board)
| # | rs7-chess | Proposed |
|---|---|---|
| P1 | Heading "Position Analysis 12. Nf3", the FEN and Copy FEN | Proposed (Copy FEN: needs expo-clipboard — an install) or heading only |
| P2 | Stockfish panel: Depth (default **24**, STOCKFISH_DEEP_ANALYSIS_DEPTH), Lines 1–5 (default **3**, STOCKFISH_DEEP_ANALYSIS_MULTIPV), Analyze Position / Stop | Proposed — your example |
| P3 | Live nodes / nps / time while it searches | Proposed |
| P4 | Engine Lines: rank, score, best move, continuation ("5. Nf3 Nc6 6. Bb5"), "(played)" when it is the game move; illegal / duplicate lines dropped | Proposed |
| P5 | When it finishes, the results are saved: the position's own score and best move, and each line's resulting position; the move's badge updates if deeper; "Updated n of m positions" | Proposed (into analysis/<game id>.json) |
| P6 | Tap an engine line to play it out on the board (a variation) | Later (with B5) |
| P7 | Players: Moves / Games from this position (your own past games) | Later — possible offline from the downloaded months |
| P8 | Masters (our DB) and Lichess Masters panels | Out (master games) |
| P9 | Live chess.com game search | Out (offline) |

### Confirmed by the user's paste of the rs7-chess page for game 77017 (2026-12-26)
Header "Undefined(A00) blitz" (B1); player bars "llanes24k(2108) 1" / "stricade(2159) 0" (B2);
"Game #77017 · 21/12/26 · Time · Final eval: +2.89" (B6); Game Analysis Depth 20 (G3), From
move 5, To move 34; the move table # / White / Eval / Black / Eval (M1); "Position Analysis
Starting position", the FEN and Copy FEN (P1); Stockfish Depth 24, Lines 3, Analyze Position
(P2); Players / Moves "No games reached this position." (P7).

### Found in passing (rs7-chess, not to copy)
- `evaluateNodePosition` (background eval of a dragged move) is defined but never called; the
  comment says "Multi-PV auto-triggers via the currentNode effect" but no such effect exists.

## Engine work needed for P2–P5
The phone's runSearch is one line (no MultiPV) and reports only the final readout. P2–P4 need
MultiPV (`setoption name MultiPV value n`) and the live `info … multipv k … pv …` lines, kept per
line; a stop that returns the lines so far. One engine on the phone: Analyze Position and the
game analysis can't run together (rs7-chess disables one while the other runs).

## Proposed order
1. **Show the analysis** (answers T2): M1–M4, B4, B1, B2, B6, G3–G5.
2. **Analyse the position on the board**: P1–P5 (+ engine MultiPV).
3. Later: B5 / M5 / P6 (try moves, variations), P7 (moves / games from your own games).

## Raised (user, 2026-12-26)
- "Allow clicking on a move from the moves panel to show the board at that move" (= M4).
- "The question is, can the moves show on the same mobile screen?" — layout L1 below.

## Layout L1 (proposed): board and moves on one phone screen
A portrait phone is about 400 wide × 850 high (dp). Board ≈ 400 × 400, header ≈ 50, the
⏮ ◀ ▶ ⏭ Flip row ≈ 50: about 300 is left, ~10 move rows of 28. A 34-move game's table is ~950,
so it can't all show; it scrolls **inside its own box** while the board stays put.
- Top, fixed: header (opening, player bars), board, navigation buttons.
- Below, tabs: **Moves** (the rs7-chess table, scrolls by itself, follows the current move,
  tap a move to jump) | **Analysis** (the Game Analysis panel) | later **Position** (Analyze
  Position).
- Alternative: one long scrolling page (board, panel, table) — the board scrolls away when you
  read the moves.

## Decisions to agree
- [x] D1. The inventory and order above. (User, 2026-12-26: "1. yes 2. yes 3 not at this
      stage" — steps 1 and 2 agreed; step 3 (variations, P7) not now. M1–M4 are done in v1.0.9.)
- [x] D2. B8 eval bar and B9 best-move arrow: **drop** (user, 2026-12-26), as rs7-chess.
- [x] D3. G3 default depth 20, G4 depth range, G5 rs7-chess's wording: **yes, 20** (user,
      2026-12-26).
- [x] D4. P1 Copy FEN: **no** (user, 2026-12-26). P1 is the heading and the FEN text only; no
      install.
- [x] T1. Threads buttons (raised in PLAN_analysis-start-move, archived): user, 2026-12-26:
      "Threads yes as suggested. depth as suggested" — Threads buttons 1 / 2 / 4 / 6, default 4
      (ANALYSIS_THREADS); the phone remembers the last Threads **and** Depth chosen (first use:
      the defaults).
- [x] T1a. Compare uses the remembered threads (agreed, user 2026-12-26 "agree all").
- [x] D3a. ANALYSIS_DEPTH_DEFAULT renamed to rs7-chess's STOCKFISH_REANALYZE_DEFAULT_DEPTH = 20
      (agreed).
- [x] P2a. The Position tab's Depth and Lines are not remembered: always 24 / 3 (agreed).
- [x] S1. Settings: rs7_ch_settings.json gains analysis_depth and analysis_threads (new names;
      rs7-chess has no saved settings); each writer changes only its own field (agreed).
- [x] P5a. Analyze Position saves into the game's own tgev row for that move (the phone has no
      positions table), only when deeper than held (agreed).
- [x] Z0. Parts A, B and C in one go, one build (user: "all three in one go #code").
- [x] Z0a. Choices made while coding, agreed (user, 2026-12-26 "agree all"): Position Depth uses
      the 12 / 16 / 20 / 24 buttons; moving position stops a Position Analysis, its lines shown only
      on the position analysed; "Updated 0 plies, kept N at deeper depth" replaces "Already
      analysed"; "Updated n of 1 positions"; the old header (and the time control) dropped;
      STOCKFISH_MIN_LINE_DEPTH = 4; fewer move rows on screen.

## Plan
Part A — threads and remembered choices (T1)
- [x] A1. constants.ts: ANALYSIS_THREADS_CHOICES = [1, 2, 4, 6]; depth default 20 (D3a).
- [x] A2. gameStore.ts: rs7_ch_settings.json gains analysis_depth and analysis_threads;
      writeActiveUsername and the new writers read the file and change only their own field (the
      file now holds more than the player, so no writer overwrites the others).
- [x] A3. Game Analysis panel: a Threads row (ChoiceButtons, label 'Threads') under Depth; both
      read on open, saved when tapped; the run uses the chosen threads (runGameAnalysis gets
      threads in place of the fixed ANALYSIS_THREADS).
- [x] A4. Compare uses the remembered threads (if T1a agreed).

Part B — show the analysis (D1 step 1)
- [x] B1. Above the board: opening name (ECO) and time class, from the PGN headers.
- [x] B2. Player bars: opponent above the board, the player below — name (rating) and score
      1 / 0 / 1/2; they swap with Flip.
- [x] B3. The last move's to-square coloured by its badge (B4 in the inventory).
- [x] B4. Game info line: date, termination, final eval (B6).
- [x] B5. G4 "Saved at depth: 16–20" as a range when depths differ; G5 rs7-chess's result wording
      ("Updated N plies, kept M at deeper depth" / "Stopped — updated N plies").

Part C — analyse the position on the board (D1 step 2)
- [x] C1. Engine: runSearch with MultiPV — `setoption name MultiPV value n`, the live
      `info … multipv k … pv …` lines kept per line, Stop returns the lines so far.
- [x] C2. A third tab, Position: heading "Position Analysis 12. Nf3" and the FEN (no copy, D4);
      Depth (default 24, STOCKFISH_DEEP_ANALYSIS_DEPTH) and Lines 1–5 (default 3,
      STOCKFISH_DEEP_ANALYSIS_MULTIPV) as ChoiceButtons; Analyze Position / Stop; live nodes / nps
      / time.
- [x] C3. Engine Lines: rank, score, best move, continuation in SAN ("5. Nf3 Nc6 6. Bb5"),
      "(played)" on the game's move; illegal / duplicate lines dropped (as rs7-chess).
- [x] C4. When it finishes, the result is saved into the game's tgev rows (the position's score
      and best move / line, only when deeper than held, as rs7-chess); the move's badge updates;
      "Updated n of m positions".
- [x] C5. Analyze Position and the game analysis never run together (one disabled while the other
      runs, as rs7-chess).

- [x] Z1. `npx tsc --noEmit` clean.
- [ ] Z2. After `#commit`: GitHub test build, phone test.

## Changes
### src/constants.ts
- ANALYSIS_DEPTH_DEFAULT (16) replaced by rs7-chess's STOCKFISH_REANALYZE_DEFAULT_DEPTH = 20 (D3a).
- ANALYSIS_THREADS_CHOICES [1, 2, 4, 6] (T1).
- Position Analysis: STOCKFISH_DEEP_ANALYSIS_DEPTH 24, STOCKFISH_DEEP_ANALYSIS_MULTIPV 3 (rs7-chess
  names and values), STOCKFISH_DEEP_ANALYSIS_LINES_CHOICES 1–5, STOCKFISH_MIN_LINE_DEPTH 4 (the
  `depth >= 4` rs7-chess types inline in startInfiniteAnalysis — new name, flagged in chat).
- Colours copied from rs7-chess's board: PLAYER_BAR_TOP_COLORS, PLAYER_BAR_BOTTOM_COLORS,
  ENGINE_LINE_PLAYED_COLORS, ANALYZE_POSITION_BUTTON_COLOR.

### src/gameStore.ts
- rs7_ch_settings.json holds active_username, analysis_depth, analysis_threads (S1).
  readSettings / writeSettings read the file and change only the fields given, so
  writeActiveUsername no longer wipes the others. readAnalysisChoices (unknown values → the
  defaults) and writeAnalysisChoice added.

### src/types.ts
- MultiPvResult and InfiniteAnalysisUpdate (rs7-chess's names; `_isActualMove` as a proper
  isActualMove field).

### src/uciSearch.ts
- The UCI exchange moved into exported runSearchLines (every line passed on), used by runSearch
  and Position Analysis. Only multipv 1 lines fill a readout.

### src/analysisRun.ts
- Every search: Hash, the remembered Threads (Game review and Compare, T1a) and MultiPV (1 for
  the game runs, so a Position Analysis's lines never carry over).
- runGameAnalysis returns { ending, updatedPlies, skippedPlies } (rs7-chess's counts).
- runPositionAnalysis: one search with MultiPV, as rs7-chess startInfiniteAnalysis +
  processUpdate — each rank's deepest line from depth 4, illegal / repeated first moves dropped,
  best first for the side to move, ranked, the game's move marked; Stop ends it at once.
- oneRunAtATime made generic (game runs, compare, Position Analysis share the one engine).

### src/gameEvals.ts
- uciLineToSans exported. applyPositionAnalysis (P5a): the top line's score into the row of the
  move into the position, only when that row is held and the search went deeper; cp change
  recomputed from the previous row; depth = depth reached (rs7-chess persistAnalysisLines'
  own-position update).

### src/parsePgn.ts (new)
- Copied from rs7-chess: parsePgnHeaders (eco, ecoUrl, openingName, termination),
  normalizeTermination, extractOpeningName, getHeader.

### src/components/ThreadsButtons.tsx (new), GameAnalysisPanel.tsx
- ThreadsButtons: a copy of DepthButtons for Threads. The panel shows it under Depth; its run
  button is disabled while a Position Analysis runs (rs7-chess disableRun).

### src/components/PlayerBar.tsx (new)
- rs7-chess's player bar: name (rating) and score; grey on top, pale green below.

### src/components/AlternativeLines.tsx (new)
- Copy of rs7-chess AlternativeLines_shared: "Engine Lines", rank / score / best move
  "(played)" / continuation with move numbers; not tappable yet (P6 later).

### src/components/PositionAnalysisPanel.tsx (new)
- The Position tab: "Position Analysis 12. Nf3", the FEN (no copy), Stockfish Depth (DepthButtons)
  and Lines (1–5), Analyze Position (purple; "Game analysis running..." and disabled during a
  game run) / red Stop, "1.2M nodes · 850k nps · 3.4s", "Updated n of 1 positions", the lines.

### src/app/game.tsx
- Board column as rs7-chess: opening (ECO) time class above; opponent bar, board, player bar
  (swap with Flip); "Game #id · dd/mm/yy · termination · Final eval" (last move's gev_cp). The
  old two header lines are gone (their content is in the bars / info line; the time control is
  no longer shown).
- The move's to-square in its badge colour (B3).
- Depth and Threads read from the phone on open and saved when tapped.
- "Saved at depth: 16–20" (range) and rs7-chess's result wording; at the chosen depth already:
  "Updated 0 plies, kept N at deeper depth" (in place of "Already analysed at depth N").
- Position tab: runs runPositionAnalysis; on its end, saves into the row via
  applyPositionAnalysis. Its lines show only on the position analysed; moving to another
  position or leaving the screen stops it. The game run and Position Analysis can't run together.
- `npx tsc --noEmit` clean. (Prettier is not installed in the project, so not run.)

## Testing
- [ ] Open a game: above the board "Opening name (ECO) blitz"; a grey bar with the opponent (rating)
      and score, the board, a green bar with you and your score; under it "Game #… · dd/mm/yy ·
      Resignation · Final eval: …". Flip swaps the bars.
- [ ] Step to a blunder / mistake / inaccuracy: its to-square is red / orange / yellow; other moves
      yellow from / to squares.
- [ ] Analysis tab: Depth 20 chosen the first time; Threads row 1 / 2 / 4 / 6 with 4 chosen.
- [ ] Choose Depth 16 and Threads 2, leave the game and open another (and restart the app): the
      same choices are still chosen. The active player is still the same (settings not wiped).
- [ ] Re-analyse a game held at mixed depths: "Saved at depth: 16–20"; after the run "Updated N
      plies, kept M at deeper depth"; Stop mid-run: "Stopped — updated N plies".
- [ ] Analyse at a depth already held: "Updated 0 plies, kept N at deeper depth" at once.
- [ ] Threads 2 v 6 on a long game: the time per position changes.
- [ ] Position tab: "Position Analysis 12. Nf3" and the FEN; Depth 24 and Lines 3 chosen; Analyze
      Position: the nodes / nps / time line and up to 3 Engine Lines fill in live, best first, each
      "1. +0.35 Nf3 5... Nc6 6. Bb5"; the game's move is marked "(played)" on a pale amber row.
- [ ] When it finishes: "Updated 1 of 1 positions" when it went deeper than the move's saved
      depth (the Moves tab's Eval for that move now shows the new depth), else "Updated 0 of 1".
- [ ] Stop during a Position Analysis: it stops at once; the lines so far stay, and are saved.
- [ ] During a Position Analysis, ◀ / ▶: it stops; going back to that position shows its lines.
- [ ] While the game analysis runs, Analyze Position says "Game analysis running..." and can't be
      tapped; while a Position Analysis runs, Analyse game / Re-analyse can't be tapped.
- [ ] Lines 1 then a game analysis: the game analysis still works as before (MultiPV back to 1).
- [ ] Compare still runs, with the Threads chosen in Game review.
- [ ] Note how many move rows the Moves tab now shows without scrolling (bars and info line take
      some room).
