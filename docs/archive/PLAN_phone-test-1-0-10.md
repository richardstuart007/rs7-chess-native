# PLAN_phone-test-1-0-10 — rs7-chess-native

## Title
rs7-chess-native: fixes from the phone test of v1.0.10

## Raised (user, phone test of v1.0.10, 2026-12-26)
- [ ] R1. "It is not allowing to scroll up to show the moves." Cause: the Game review screen
      doesn't scroll; its fixed top (opening line, two player bars, the full-width board, game
      info, buttons, move line, tabs) now fills nearly the whole phone screen, so the Moves table
      under it gets almost no height, and there is no way to push the board up out of the way.
      Fix options (to agree, see chat): (a) a smaller board, sized so the table always keeps a
      minimum number of rows (number to agree); (b) the whole screen scrolls (the board scrolls
      away while reading the moves); (c) the opening and game info lines move into the Analysis tab.
      **Agreed (user, 2026-12-26): (a) "smaller board, keep 6 rows visible".**

## Plan
- [x] 1. constants.ts: MOVE_TABLE_MIN_ROWS = 6 (agreed); the Moves table's row height (now the
      inline minHeight 30 in MoveTable.tsx) becomes a constant MOVE_TABLE_ROW_HEIGHT = 30, used by
      MoveTable and by the board sizing (one value, not two copies).
- [x] 2. game.tsx: the tab area gets a minimum height of its heading row plus
      MOVE_TABLE_MIN_ROWS × MOVE_TABLE_ROW_HEIGHT; the board is a square sized to the smaller of
      the screen width and the height left over after the other fixed parts and that minimum
      (measured on the phone with onLayout), centred. On a tall phone it stays full width; when
      space is short it gets smaller. The same tab area height applies to Analysis and Position.
- [x] 3. The player bars and game info line keep the board's width (centred with it).
- [x] 4. `npx tsc --noEmit`; after `#commit`: GitHub test build, phone test.

## Changes
### src/constants.ts
- Added MOVE_TABLE_ROW_HEIGHT = 30 and MOVE_TABLE_MIN_ROWS = 6 (with header lines and a change
  history entry).

### src/components/MoveTable.tsx
- A row's minHeight is MOVE_TABLE_ROW_HEIGHT, no longer the inline 30, so the table and the
  board sizing share one value.

### src/app/game.tsx
- The board sits in a board area that starts at the full width (flexBasis = screen width less
  padding) and is the only part allowed to shrink. Its height is measured with onLayout
  (handleBoardAreaLayout), and the board is a centred square of the smaller of the full width
  and that height.
- The Moves / Analysis / Position content sits in a tab area with a minimum height of
  (MOVE_TABLE_MIN_ROWS + 1) × MOVE_TABLE_ROW_HEIGHT. The table's heading row is counted as one
  row height (it is about 22 high), so a little more than 6 rows always fit. The tab area takes
  all the space left over, so on a tall phone the board stays full width.
- The player bars (wrapped in a View) and the game info line take the board's width, centred.
- Header NOTES and CHANGE HISTORY updated.

### Checks
- `npx tsc --noEmit`: clean. The GitHub test build and the phone test come after `#commit`.

## Testing
- [ ] Open a game on the phone: the Moves tab shows the heading and at least 6 rows of moves
      under the controls, and the table scrolls to show every move
- [ ] The board is smaller than the full width if needed, centred, and still square; the
      player bars and the info line are the same width as the board and line up with it
- [ ] Tap moves in the table and use ◀ ▶: the board follows and the current move stays in view
- [ ] Switch to Analysis and Position: each tab has the same space and its content scrolls
      (Depth / Threads / Analyse buttons and the engine lines can all be reached)
- [ ] Flip: the board and the player bars swap, with the sizes unchanged
