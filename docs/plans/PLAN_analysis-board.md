# PLAN_analysis-board — rs7-chess-native

## Title
rs7-chess-native: Game review as rs7-chess's analysis board — what to copy (inventory, to agree)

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
- [ ] D1. The inventory and order above.
- [ ] D2. B8 eval bar and B9 best-move arrow: drop (as rs7-chess) or keep as phone-only.
- [ ] D3. G3 default depth 20, G4 depth range, G5 rs7-chess's wording.
- [ ] D4. P1 Copy FEN (expo-clipboard install) or not.

## Plan
- [ ] Step one
- [ ] Step two

## Changes
