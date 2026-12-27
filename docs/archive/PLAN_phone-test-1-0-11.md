# PLAN_phone-test-1-0-11 — rs7-chess-native

## Title
rs7-chess-native: fixes from the phone test of v1.0.11

## Raised (user, phone test of v1.0.11, 2026-12-28)
- [ ] R1. "The board is too small, it needs to revert to the previous size." v1.0.11 shrinks the
      board so the tab area keeps the heading plus MOVE_TABLE_MIN_ROWS (6) rows; on the user's
      phone that leaves the board well below full width. The v1.0.10 problem (Moves table gets
      almost no room, "not allowing to scroll up to show the moves") must still be solved another
      way. Options (to agree, see chat): (a) full-width board and the whole screen scrolls;
      (b) adaptive, but a smaller minimum (fewer rows, or a minimum board size); (c) full-width
      board with the opening / info lines moved into a tab.
      **Agreed (user, 2026-12-28): (c)** — "there is a lot of information which is on the screen
      which is unnecesary. For instance the move controls."
- [ ] R3. "Also the buttons are far too big." (AppButton: paddingVertical 12, font 16, about 44
      high; used on every screen.)
- Agreed (user, 2026-12-28, via questions): move controls ⏮ ◀ ▶ ⏭ removed — moves only by
  tapping the Moves table; the move line ("12. Nf3   Move 23 of 61") removed; Flip dropped
  (own side always at the bottom); opening and game info lines go to the top of the Analysis
  tab; AppButton smaller on every screen: padding 6 / 10, font 14 (about 30 high), as constants.
- [ ] R4. (user, 2026-12-28) "Actually i want a nice interface for the tablet and a reduced
      interface for the phone. So you need to determine the device size and then change the
      layout accordingly." The reduced layout above (Plan steps 1–5) becomes the phone layout;
      the tablet layout is to agree (see chat). Plan steps to be rewritten once agreed.
      **Agreed (user, 2026-12-28, via questions):** tablet = the screen's shorter side ≥ 600 dp
      (as a constant); the tablet can turn (both ways), the phone stays upright; the tablet keeps
      ⏮ ◀ ▶ ⏭, Flip, the move line and the opening / info lines by the board (the v1.0.10
      column); the tablet keeps the old button size (12 / 14 / 16), the phone gets 6 / 10 / 14.
      D1–D4 below agreed.
- [ ] R5. (user, 2026-12-28) "When i press the analyse position it does not work." (Position tab,
      Analyze Position, v1.0.11 test app.) Cause and fix to find and agree; not part of steps 1–7.
      User, later: "I see no lines of analysis, so it might be running." Engine code read: no
      fault found; suspected cause is v1.0.11's tiny tab area hiding Stop / lines off screen.
      Still to confirm whether the red Stop appears.
      User: "i will download with the reduced output and see if it fits. Anyway it should be
      output with a scroll." (The Position tab's content is already inside a ScrollView, in
      v1.0.11 and in the new GameTabs; to recheck on the phone with the new layout.)
- [ ] R2. Question (user): "can the app output differently according to screen size?" Answered
      in chat: yes (screen width / height are known; layouts can change by size). No change agreed.

## Decisions (all agreed, user 2026-12-28: "agree all, install expo-screen-orientation")
- D1. Turning: the phone locked upright, the tablet free, needs the Expo package
      expo-screen-orientation (installed with approval, `npx expo install`). app.json
      orientation becomes "default" and the app locks the phone to portrait at start. Without
      it, both devices stay upright (the tablet's landscape layout would not be used).
- D2. Tablet upright: a full-width board on a tablet is ~750 dp, leaving little for the table.
      Proposed: the tablet upright keeps v1.0.11's sizing (board shrinks only when needed to keep
      the heading + MOVE_TABLE_MIN_ROWS rows) — on a tablet that trims it only a little.
- D3. Tablet sideways: board column on the left (bars, board, info, controls, move line; the
      board sized to the height), tabs and their content on the right, filling the rest.
- D4. game.tsx would hold three layouts. Proposed: split it into two components used by all
      three — GameBoardColumn (bars, board, and on the tablet the opening / info lines,
      controls and move line) and GameTabs (the tab row and the Moves / Analysis / Position
      content; on the phone Analysis starts with the opening / info lines). game.tsx keeps the
      state and handlers and only picks the layout.

## Plan
- [ ] 0. User runs (D1; Expo's own package, project dependency, native module so it is in the
      next GitHub build):
  npx expo install expo-screen-orientation
- [x] 1. constants.ts: TABLET_MIN_SHORT_SIDE = 600; APP_BUTTON_SIZES = { phone: padding 6 / 10,
      font 14; tablet: 12 / 14 / 16 }.
- [x] 2. src/deviceLayout.ts (new): useIsTablet() — the window's shorter side ≥
      TABLET_MIN_SHORT_SIDE (useWindowDimensions).
- [x] 3. AppButton.tsx: its padding / font from APP_BUTTON_SIZES by useIsTablet() (so every
      ChoiceButtons row follows too).
- [x] 4. game.tsx — phone layout: full-width board (no v1.0.11 shrinking), no ⏮ ◀ ▶ ⏭ / Flip /
      move line (Flip state unused: own side at the bottom), opening and info lines at the top
      of the Analysis tab. goTo stays (tapping a move).
- [x] 5. New components (D4): src/components/GameBoardColumn.tsx and
      src/components/GameTabs.tsx; game.tsx keeps state / handlers and picks the layout:
      phone (step 4), tablet upright (D2: v1.0.11's sizing kept, MOVE_TABLE_MIN_ROWS stays),
      tablet sideways (D3: board column left, sized to the height; GameTabs right).
- [ ] 6. app.json orientation "default"; at start (root _layout) the phone is locked to
      portrait with expo-screen-orientation; the tablet is left free.
      **Waiting:** step 0 (the install) not run yet — expo-screen-orientation is not in
      package.json (checked 2026-12-28), so this step is not coded. Until it is, app.json stays
      "portrait" and the tablet's sideways layout is never reached.
- [ ] 7. `npx tsc --noEmit`; after `#commit`: `#nativebuild`, test on the phone and the tablet.

## Changes
### src/constants.ts
- Added TABLET_MIN_SHORT_SIDE = 600 and APP_BUTTON_SIZES (phone 6 / 10 / 14, tablet 12 / 14 /
  16). MOVE_TABLE_MIN_ROWS kept, now used only by the upright tablet. Header and history updated.

### src/deviceLayout.ts (new)
- useIsTablet(): the window's shorter side ≥ TABLET_MIN_SHORT_SIDE (useWindowDimensions).

### src/components/AppButton.tsx
- Padding and font from APP_BUTTON_SIZES by useIsTablet() (were 12 / 14 / 16 inline). Every
  ChoiceButtons row (tabs, Depth, Threads, Lines) follows, as do the other screens' buttons.

### src/components/GameBoardColumn.tsx (new)
- Bars and board, and with isFull (tablet) the opening / info lines, ⏮ ◀ ▶ ⏭ Flip and the move
  line. With fitHeight (tablet) the board area starts at maxSide and is the only part that
  shrinks; its height is measured and the board is a square of the smaller (v1.0.11's sizing,
  moved here). Exports BarSide.

### src/components/GameTabs.tsx (new)
- The tab row (GAME_TABS and GameTab moved here) and the Moves / Analysis / Position content,
  taking MoveTable's and the two panels' props (ComponentProps, so the panels are unchanged).
  minHeight for the upright tablet; showGameLines (phone) puts the opening and info lines at the
  top of the Analysis tab.

### src/app/game.tsx
- Keeps the state and handlers; picks the layout: phone (full-width board, no controls / move
  line / Flip, lines in Analysis), tablet upright (full column, board fits the heading +
  MOVE_TABLE_MIN_ROWS rows), tablet sideways (board column left with maxSide = the window
  height, tabs right). Flip only on a tablet (isBoardFlipped). The board sizing and the
  controls / tab JSX moved into the two components; unused imports and styles removed. Header
  updated.

### Checks
- `npx tsc --noEmit`: clean (after steps 1–5). Step 6 waits for the install.

## Testing
- [ ] Phone, Game review: the board is full width again; no ⏮ ◀ ▶ ⏭ / Flip row and no move line;
      the tabs sit right under your player bar
- [ ] Phone: the buttons are smaller on every screen (Games, Player, the tabs, Depth / Threads /
      Lines)
- [ ] Phone: tap moves in the Moves table: the board follows; the table scrolls to every move
- [ ] Phone, Analysis tab: starts with the opening line and the game info line, then the Game
      Analysis panel; everything can be scrolled to
- [ ] Phone, Position tab (R5): tap Analyze Position: it turns into a red Stop, then up to 3
      engine lines appear (scroll down in the tab if needed); Stop ends it
- [ ] Tablet (if available), upright: the full layout with the controls, Flip, move line, opening
      and info lines; buttons at the old size; the Moves table shows at least 6 rows
