# PLAN_engine-compare — rs7-chess-native

## Title
rs7-chess-native: engine compare — analyse an rs7-chess game on the phone and compare every
position with rs7-chess's saved analysis

(E-R0e of PLAN_games-analysis-app, which stays open. Its own plan so `#commit` archives it on its
own.)

## Background
User, 2026-12-23: "the best test is to compare analysis already done within the rs7-chess
database and then re-do the same game and compare the output". User, 2026-12-24: "take a game
from rs7-chess which has already got analysis. use this game to import into this app and then
analyse it and keep the results for each position and then compare with the results from
non-native".

**What rs7-chess holds for a game** (read from rs7-chess's `scripts/schema.sql` and
`src/lib/stockfish.ts`, 2026-12-24):
- `tgd_gamesdecon`: the game (`gd_gdid`, `gd_pgn`, players, ratings, result, time class, ...).
- `tgev_game_evals`, one row per ply: `gev_ply`, `gev_san`, `gev_fen_after` (the position after
  the move), `gev_cp` (centipawns **from White's side**; mate stored as ±(10000 − moves to mate)),
  `gev_best_move` (UCI), `gev_best_move_san`, `gev_best_line`, `gev_depth`, `gev_cp_change`.
- rs7-chess's engine (the "non-native" one): stockfish.js 18 lite (its smaller network), default
  depth `STOCKFISH_DEPTH = 16`, Hash `STOCKFISH_HASH = 128` MB.
- The phone's engine: native Stockfish with the full network. **Exact matches are not expected**
  (different version and network), so the test shows how close they are.

**How rs7-chess built those rows** (`analyzeGame` in rs7-chess's `src/lib/stockfish.ts`, read
2026-12-24): it searches every position once, N + 1 positions for N moves (the start position,
then the position after each move). For the row of a move: `gev_cp` = the score of the position
**after** the move; `gev_best_move` = the best move in the position **before** it. Checked on
local: `gev_ply` starts at **0** (ply 0 = the first move), `gev_fen_after` has 4 FEN fields
(no move counters), and some games mix depths or skip the first 5 plies.

**Candidates on local** (stricade, saved rows complete from ply 0 to the end, one depth, all
depth 16), 2026-12-24:

| gd_gdid | date | colour | result | opponent | time | opening | plies |
|---|---|---|---|---|---|---|---|
| 74255 | 2026-07-26 | black | win | marcusooz (2093) | blitz 5+0 | King's Indian, Sämisch Orthodox | 96 |
| 74172 | 2026-07-19 | white | loss | dukee15 (2073) | blitz 5+0 | Scandinavian, Mieses-Kotrc | 82 |
| 10439 | 2021-07-20 | white | win | yehodan (1990) | blitz 5+0 | Sicilian Open | 133 |

## Decisions (all recommendations agreed, user 2026-12-24: "local, agree all recommendations")
- [x] P1. **Database to take the game from:** **local**.
- [x] P2. **Which game:** one of stricade's games whose `tgev_game_evals` rows are complete (every
      ply from **0** to the end, each with `gev_cp` and `gev_best_move`, all at the same
      `gev_depth`). Local has 3 such games (table above; none in 40–80 plies, so 82 and 96 are
      the nearest). (Game 75729, used for the test positions, has only ply 6 saved, so it can't be
      used.) **Game: 74172** (user, 2026-12-24: "74172 #code"): stricade (white) v dukee15,
      82 plies, depth 16.
- [x] P3. **Getting it into the app:** a one-off read-only script (run by me; `SELECT` only,
      not kept in the project) writes `src/data/compareGame.json` with the game and its saved
      rows under the database's own column names (`gd_*`, `gev_*`). The file is built into the
      test app (a few tens of KB). The app's chess.com data is untouched.
- [x] P4. **Phone search settings, matching rs7-chess:** depth = the game's saved `gev_depth`
      (16 if it is the default), Hash 128 MB, Threads 1. One search per position
      , one position at a time, newest result saved before the next starts. Like rs7-chess:
      N + 1 positions (the start position, then each `gev_fen_after`); a move's phone cp is the
      search of the position after it, its phone best move the search of the position before it.
      All three candidates are depth 16.
- [x] P5. **Same scale as rs7-chess:** the phone's score turned to White's side (from the side
      to move in the FEN) and a mate stored as ±(10000 − moves to mate), so the numbers compare
      directly.
- [x] P6. **Results kept on the phone, per position:** `compare/<gd_gdid>.json`, one entry per ply:
      FEN, cp, best move, depth, nodes/s, time. A position already done is not searched again;
      a "Start again" clears the file.
- [x] P7. **Compare screen** (new, opened from the Games screen footer next to Engine test):
      - Top: the game ("stricade v … , date"), depth, Start / Stop / Start again, progress
        "23 / 61 positions".
      - Summary: same best move in N of M positions (%), average and largest cp difference,
        total phone time.
      - Table, one row per ply: ply, move (SAN), rs7-chess cp, phone cp, difference, rs7-chess
        best move, phone best move, ✓ when the best moves match.
- [x] P8. **Pass / fail:** no threshold built in; the screen shows the numbers and you judge.
      (Any threshold would be a value for you to set.)

## Plan
- [x] 1. Export (P3): a read-only script in the scratchpad (not in the project), `SELECT` only,
      on **local** (`rs7-chess/.env.locallocal`), writes `src/data/compareGame.json`:
      `{ "tgd_gamesdecon": { gd_gdid, gd_white_username, gd_black_username, gd_white_rating,
      gd_black_rating, gd_player, gd_player_color, gd_player_result, gd_opponent_username,
      gd_opponent_rating, gd_time_class, gd_time_control, gd_end_time, gd_eco_code,
      gd_opening_name, gd_game_url, gd_pgn }, "tgev_game_evals": [ { gev_ply, gev_san,
      gev_fen_after, gev_cp, gev_best_move, gev_best_move_san, gev_depth }, ... ] }`, rows by
      `gev_ply`.
- [x] 2. `src/types.ts`: `table_GamesDecon` / `table_GameEvals` (the file's rows, DB names) and
      the phone's result per position (`fen`, `cp`, `best_move`, `depth`, `nps`, `time_ms`).
- [x] 3. `src/constants.ts`: `COMPARE_HASH_MB = 128` (rs7-chess's `STOCKFISH_HASH`, P4),
      `COMPARE_THREADS = 1` (P4), `MATE_CP = 10000` (rs7-chess's mate scale, P5). Depth is read
      from the file's `gev_depth`, not a constant.
- [x] 4. `src/compareStore.ts` (in the style of `gameStore.ts`): read / save / clear
      `compare/<gd_gdid>.json`, a result per position index (0 = start position).
- [x] 5. `src/compareRun.ts`: the run: positions = start FEN + each `gev_fen_after`; skips
      positions already saved; each search through the existing `openNativeEngine` + `runSearch`
      (setup: Hash, Threads); score turned to White's side from the FEN's side to move, mate →
      ±(MATE_CP − n) (P5); saves after each position; Stop between positions.
- [x] 6. `src/app/compare.tsx`: the agreed screen (P7): header, Start / Stop / Start again,
      progress, summary, one row per move.
- [x] 7. `app/_layout.tsx`: the `compare` screen; `app/index.tsx`: a "Compare" link in the
      footer next to Engine test.
- [x] 8. `npx tsc --noEmit` clean.
- [ ] 9. After `#commit`: the GitHub test build, then the phone run (Testing list).

## Changes
### src/data/compareGame.json (step 1)
- New, written by a read-only script in the scratchpad (`SELECT` only, **local**,
  `rs7-chess/.env.locallocal`): game 74172's `tgd_gamesdecon` row (the 17 agreed columns) and its
  82 `tgev_game_evals` rows (plies 0–81, depth 16, every row with `gev_cp` and `gev_best_move`,
  no mate scores). 22 KB. The script is not kept in the project.

### src/types.ts (step 2)
- New: `table_GamesDecon`, `table_GameEvals`, `CompareGameFile` (DB column names);
  `NativePositionResult` (`fen`, `cp`, `best_move`, `depth`, `nps`, `time_ms`) and
  `NativeResults` (position index → result) for the phone's results ("Native" names their
  source, the native engine). The header's chess.com notes, wrongly placed under CHANGE HISTORY
  last time, moved back into the description.

### src/constants.ts (step 3)
- New: `COMPARE_HASH_MB = 128`, `COMPARE_THREADS = 1`, `MATE_CP = 10000` (rs7-chess's values).

### src/compareStore.ts (step 4)
- New: `readNativeResults`, `saveNativeResult` (writes after every position),
  `clearNativeResults`; file `compare/<gd_gdid>.json`.

### src/compareRun.ts (step 5)
- New: `runCompare` (N + 1 positions = start FEN + each `gev_fen_after`; skips held positions;
  Hash / Threads setup; Stop between positions), `startCompareAgain`, `comparePositionFens`.
  Score → White's side from the FEN's side to move; mate n → ±(MATE_CP − n) as rs7-chess;
  Stockfish's '(none)' best move → null. Local `START_FEN` in gev_fen_after's 4-field form.
  Checked in dawikk's Java source: `initEngine` returns at once if the engine already runs, so
  this screen and the engine test share the one native engine safely (no engine code change).

### src/app/compare.tsx (step 6)
- New screen as agreed (P7): game, depth, Start / Stop / Start again (AppButton), progress
  "n / 83 positions", status, summary (moves compared, same best move N of M (%), average and
  largest cp difference with its ply, phone search time), table per move (ply, move, rs7 cp,
  phone cp, diff, rs7 best, phone best, ✓). Best moves shown in UCI on both sides (no SAN
  converter in the app). Column styles are whole StyleSheet entries (no style arrays in JSX).

### src/app/_layout.tsx, src/app/index.tsx (step 7)
- `compare` screen ("Engine compare") added; Games footer has "Compare" next to "Engine test".

### Step 8
- `npx tsc --noEmit` clean.

## Testing
- [ ] After `#commit`: GitHub → Actions Android build (purpose test, profile test) succeeds
- [ ] Install; Games footer shows "Compare" and "Engine test"
- [ ] Compare screen: "stricade v dukee15", 19 Jul 2026, Scandinavian, game 74172, "Depth 16 (as
      rs7-chess)", "0 / 83 positions"
- [ ] Airplane mode on; Start: progress counts up, rows fill in (phone cp, phone best, ✓)
- [ ] Stop part-way: stops after the current position; leave the screen and come back: the
      results are still there; Start carries on from where it stopped
- [ ] Let it finish: "83 / 83", Done; note the summary (same best move %, average and largest cp
      difference, phone time) and report it
- [ ] Spot-check a few rows against rs7-chess's game page for game 74172 (local)
- [ ] Start again clears the table and the count
