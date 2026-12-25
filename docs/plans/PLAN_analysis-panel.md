# PLAN_analysis-panel — rs7-chess-native

## Title
rs7-chess-native: Game review analysis panel — depth, Analyse / Stop, progress, saved depth,
blunder / mistake / inaccuracy counts

## Background

The first deferred item from PLAN_game-review (archived, v1.0.7). The engine loop is already
built: `runAnalysis` (folder 'analysis', id = `gameIdFromUrl(url)`) in src/analysisRun.ts and the
per-move rows in src/moveReview.ts. This plan only puts the panel on screen. Modelled on rs7-chess
`GameAnalysisPanel_shared.tsx`.

### rs7-chess panel: kept or cut

| rs7-chess panel part | Phone |
|---|---|
| Title "Game Analysis" | Keep |
| Counts: "N blunders / N mistakes / N inaccuracies" (red / orange / yellow); "No analysis yet" | Keep |
| Depth input (1–40) | Changed: four buttons 12 / 16 / 20 / 24 (R7, already agreed) |
| "Saved at depth: N" | Keep |
| From move / To move | Cut (agreed in PLAN_game-review: whole game; a stopped run carries on) |
| Button "Analyze Game" / "Re-analyse" | Keep, spelt "Analyse game" / "Re-analyse" |
| Progress bar, "Ply n / N", Stop (red) | Keep |
| Result message after a run (green) | Keep |
| Error text + Retry | Keep |
| "Stockfish busy" (another run) | Not needed: runAnalysis already queues runs |

## Decisions (agreed 2026-12-25: "agree all")

- [x] A1. Panel position: under the board's buttons and the move text.
- [x] A2. Depth: four buttons; the chosen one is shown grey (as agreed in PLAN_game-review).
      Starts at ANALYSIS_DEPTH_DEFAULT (16). The choice is not remembered between games.
- [x] A3. "Saved at depth": the lowest depth over all positions held, e.g. "Saved at depth 16";
      if some positions are missing, "Saved at depth 16 (40 of 83 positions)". Nothing shown
      when nothing is held.
- [x] A4. Button label: "Analyse game" when nothing is held, otherwise "Re-analyse". It is
      always shown (not running). With every position already at the chosen depth or deeper, a
      run ends at once with "Already analysed at depth N".
- [x] A5. Progress: a bar plus "Position n of N" (runAnalysis's own text) and a red Stop; Stop
      ends after the current position ("Stopping after this position…", as compare).
- [x] A6. Result message: "Analysed at depth N" (done) or "Stopped — Re-analyse carries on"
      (stopped).
- [x] A7. Error: red text "Analysis failed: <message>", logged with console.error
      ('Game analysis failed: ' + message), and the button becomes "Retry".
- [x] A8. Leaving the screen stops the run after the current position (R5).
- [x] A9. Counts are for the whole game, from buildPlyReviews (moves with both positions
      analysed); they update after each position.
- [x] A10. Two new components (named, reusable concepts, asked before extracting):
      `DepthButtons` (ANALYSIS_DEPTH_CHOICES, chosen one grey; reused later by Compare if
      wanted) and `GameAnalysisPanel` (the panel itself, game.tsx passes values and handlers in,
      as rs7-chess). Badge colours: new constant CLASSIFICATION_BADGE_COLORS with rs7-chess's
      red-500 / orange-500 / yellow-400 (#ef4444 / #f97316 / #facc15), text white / white /
      black.
- [x] A11. Not in this plan (still deferred): score / badge / best move for the move on show,
      best-move arrow, eval bar, move list, formatCp.

## Plan
- [x] 1. Agree A1–A11.
- [x] 2. Constants: CLASSIFICATION_BADGE_COLORS (A10).
- [x] 3. `src/components/DepthButtons.tsx` (A2).
- [x] 4. `src/components/GameAnalysisPanel.tsx`: counts, depth, saved depth, button, progress,
      Stop, result and error (A3–A7, A9).
- [x] 5. game.tsx: read the held results on open (readNativeResults('analysis', game id)),
      run / stop with runAnalysis, stop on leaving (A8), build the counts with buildPlyReviews.
- [x] 6. `npx tsc --noEmit` clean.
- [ ] 7. After `#commit`: GitHub test build, phone test.

## Changes
### src/constants.ts
- CLASSIFICATION_BADGE_COLORS (A10). Also STOP_BUTTON_COLOR '#ef4444' (rs7-chess red-500, for
  the red Stop of A5) and ANALYSIS_PROGRESS_COLOR '#3b82f6' (rs7-chess blue-500, the progress
  bar).

### src/components/AppButton.tsx
- Optional `color` prop, default SET_BUTTON_COLOR (every existing button unchanged), so Stop can
  be red; the disabled grey still wins.

### src/components/DepthButtons.tsx (new)
- One AppButton per ANALYSIS_DEPTH_CHOICES value, the chosen one disabled (grey) (A2); optional
  `choices` prop.

### src/components/GameAnalysisPanel.tsx (new)
- "Game Analysis" box: count badges or "No analysis yet", DepthButtons, "Saved at depth", the
  Analyse game / Re-analyse / Retry button, green result message, and while running a progress
  bar, the status text and a red Stop; red "Analysis failed: …" (A3–A7, A9).

### src/app/game.tsx
- Reads analysis/<game id>.json on open; handleRun runs runAnalysis at the chosen depth (or says
  "Already analysed at depth N" when every position is held that deep), handleStop stops after
  the current position, and leaving the screen sets the stop flag (A8). Counts from
  buildPlyReviews; progress = positions held at the chosen depth or deeper; saved depth = the
  lowest depth held. Errors logged 'Game analysis failed: '. The depth buttons stay usable during
  a run: a change applies to the next run (the running one keeps its depth).
- `npx tsc --noEmit` clean.

## Testing
- [ ] Install the new test APK, open a game: under the board a "Game Analysis" box shows "No
      analysis yet", the depth buttons with 16 grey, and "Analyse game".
- [ ] Tap 12: 12 goes grey, 16 blue again.
- [ ] Tap Analyse game at depth 12: a blue bar fills, "Position n of N" counts up, a red Stop
      shows; the blunder / mistake / inaccuracy badges appear and change as it goes.
- [ ] Tap Stop: it ends after the current position with "Stopped — Re-analyse carries on" and
      "Saved at depth 12 (n of N positions)".
- [ ] Tap Re-analyse: it carries on from where it stopped (the count starts near n, not 1) and
      ends with "Analysed at depth 12" and "Saved at depth 12" (no part text).
- [ ] Tap Re-analyse again at 12: "Already analysed at depth 12" at once, no engine run.
- [ ] Choose 16 and Re-analyse: every position is searched again; at the end "Saved at depth 16".
      Then choose 12 and Re-analyse: "Already analysed at depth 12" (the deeper results kept).
- [ ] Start a run, go back to the Games list mid-run, reopen the same game: the positions done so
      far are kept and Re-analyse carries on.
- [ ] Start a run, go back and open a different game, start its analysis: it starts once the
      first game's last position finishes (no error).
- [ ] Check the counts look sensible against the game (e.g. a game you know you blundered in).
- [ ] The board buttons, Flip and the Games list work as before; Compare still works.
