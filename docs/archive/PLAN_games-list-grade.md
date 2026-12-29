# PLAN_games-list-grade — rs7-chess-native

## Title
Games list: remove the "v" before the opponent's name, add my new grade

## Plan
- [x] 1. Title: `<opponent> (<rating>)`, without the "v ". The Compare screen's
      "<white> v <black>" title is unchanged.
- [x] 2. Detail line: the player's own rating after the game added at the end, e.g.
      "30 Dec · White · blitz 3+2 · 2158". New grade only, no points gained / lost
      (user, 2026-12-30: "yes only new grade").
- [x] 3. File header: row texts and change history updated.
- [x] 4. `npx tsc --noEmit` clean. (Prettier not run: it isn't installed in this project.)

## Changes
### src/app/index.tsx
- gameRow: "v " removed from the title; own.rating (chess.com's rating after the game) added at
  the end of the detail line.
- Header: the row texts in NOTES, and a CHANGE HISTORY entry.

## Testing
- [ ] Games list: the opponent's name has no "v" in front, e.g. "dukee15 (2073)".
- [ ] Each row's second line ends with your own grade after that game; compare one or two with
      chess.com.
- [ ] Check a game you played as White and one as Black: the grade at the end is yours in both.
- [ ] The second line still fits on the phone for the longest time class / control.
