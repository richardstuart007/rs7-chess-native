# PLAN_shared-1-0-5-my-components — rs7-chess-native

## Title
switch to shared 1.0.5 and My components

## Background
- The app is on rs7-shared-native 1.0.3 (lock file, commit 2958768). GitHub has 1.0.5
  (63e94c4):
  - 1.0.4 (f8251f4): MyButton `size` (padding, font size, minimum height; the app passes the
    values in, no phone / tablet detection in the package) and `disabledBackgroundColor` (solid
    instead of faded).
  - 1.0.5 (d4a92b9): the `My` prefix on six components: AppBar → MyAppBar, BlueBox → MyBlueBox,
    ListBox → MyListBox, ListRow → MyListRow (type ListRowResult → MyListRowResult; `onPress`
    now optional), ScreenScroll → MyScreenScroll, UpdateBanner → MyUpdateBanner; their constants
    renamed the same way (AppBar_… → MyAppBar_…).
- The next install pulls 1.0.5, so the renames must be done in the same change.
- Shared components that don't fit are changed in rs7-shared-native through a brief for its
  session, never kept or worked around here (user, 2026-12-30).

## Plan
- [x] 1. Read rs7-shared-native 1.0.5 (read only): CONSUMING_PROJECTS.md, MyButton, MyInput,
      MyInputNumeric, MyTab, and the renamed components and constants.
- [x] 2. Lay out the old → new table for agreement before any code change: every import,
      component, prop and constant that changes, and each local component replaced (with any
      look or behaviour that differs):
      - the renames in `_layout.tsx`, `index.tsx`, `compare.tsx`, `players.tsx`, `owner.tsx`
        (if affected), `gameText.ts`
      - AppButton → MyButton, given `size` from the app's phone / tablet sizes (the app keeps its
        own `useIsTablet` and `APP_BUTTON_SIZES`) and the grey disabled colour; ChoiceButtons,
        DepthButtons, ThreadsButtons and PlayerRow's buttons follow
      - the username `TextInput` in `players.tsx` → MyInput; NumberField → MyInputNumeric
      - TestButton and GameTabs → MyTab, checked against rs7-chess's own look first
      Anything the shared components can't do goes to the user as a brief for the
      rs7-shared-native session.
- [x] 3. #reinstall to bring in 1.0.5; check node_modules/rs7-shared-native is 1.0.5. (Run after
      step 4's edits, so its type-check sees the new names.)
- [x] 4. Make the changes agreed in step 2. `npx tsc --noEmit`.
- [ ] 5. Test build (#nativebuild, typed by the user), then the device checks under Testing.

## Old → new (step 2, for agreement)

### A. Renames from 1.0.5 (no look change)
| Now | Becomes | Where |
|---|---|---|
| `rs7-shared-native/AppBar`, `AppBar` | `rs7-shared-native/MyAppBar`, `MyAppBar` | `_layout.tsx` |
| `/BlueBox`, `BlueBox` | `/MyBlueBox`, `MyBlueBox` | `index.tsx` |
| `/ListBox`, `ListBox` | `/MyListBox`, `MyListBox` | `index.tsx` |
| `/ListRow`, `ListRow`, type `ListRowResult` | `/MyListRow`, `MyListRow`, type `MyListRowResult` | `index.tsx`, `gameText.ts` |
| `/ScreenScroll`, `ScreenScroll` | `/MyScreenScroll`, `MyScreenScroll` | `index.tsx`, `compare.tsx`, `players.tsx` |
| (no package constants are imported by the app) | — | — |

### B. Buttons
| Now | Becomes | Look / behaviour |
|---|---|---|
| `AppButton` (17 uses: Games, Player, Compare, Game review panels, board column) | kept as a thin wrapper that renders `MyButton` with `size` = APP_BUTTON_SIZES.phone / .tablet (by `useIsTablet`) and `disabledBackgroundColor` '#6b7280'; props `label` → `children`, `color` → `backgroundColor` | corners 6 instead of 8; otherwise the same. The wrapper keeps the device choice in one place instead of 17 call sites passing size |
| `ChoiceButtons` (Depth, Threads, Lines, the Game review tab row) | unchanged, built on the wrapper above | none |
| `PlayerRow` action buttons (raw Pressable) | `MyButton`, size phone/tablet as above, disabled grey | padding 8 / 14 → the AppButton sizes |
| players.tsx username `TextInput` | `MyInput`, borderColor SET_BUTTON_COLOR | height fixed at 36 (was padding 10), border 1 → MyInput's, font 16 → MyInput's |

### C. Engine test screen only (not seen by users)
| Now | Becomes | Look / behaviour |
|---|---|---|
| `TestButton` (selected / disabled) | `MyTab` variant 'pill' (selected = active); disabled has no MyTab prop | needs a `disabled` prop on MyTab: brief for rs7-shared-native, or leave TestButton as is |
| `NumberField` (text kept as typed) | `MyInputNumeric` (holds a number) | the screen's Depth / Threads state changes from text to number |

### D. Game review tabs
- rs7-chess has no Moves / Analysis / Position tabs (its panels sit side by side), so there is no
  web look to copy. Options: keep them as ChoiceButtons (grey = chosen, as now), or `MyTab`
  variant 'underline' (page-tab look: blue underline, grey text).

### Decisions (user, 2026-12-30: "thin wrapper, leave test screen, keep button tabs")
1. AppButton: a thin wrapper over MyButton.
2. Test screen: TestButton and NumberField stay as they are (C is not done).
3. Game review tabs: stay ChoiceButtons (D is not done).

## Changes
### A. src/app/_layout.tsx, index.tsx, compare.tsx, players.tsx, src/gameText.ts
- AppBar, BlueBox, ListBox, ListRow (type ListRowResult), ScreenScroll → MyAppBar, MyBlueBox,
  MyListBox, MyListRow (type MyListRowResult), MyScreenScroll: imports, JSX and description /
  notes comments. Old change-history lines keep the names used at the time.

### B. src/components/AppButton.tsx
- Now a thin wrapper drawing rs7-shared-native's `MyButton`: `size` = APP_BUTTON_SIZES.phone /
  .tablet by `useIsTablet`, `backgroundColor` = color, `disabledBackgroundColor` =
  APP_BUTTON_DISABLED_COLOR. Props unchanged, so its 17 uses and ChoiceButtons are untouched.
  Header, notes and change history updated.

### B. src/constants.ts
- New `APP_BUTTON_DISABLED_COLOR = '#6b7280'`: the grey was typed in AppButton and PlayerRow; no
  existing constant covered it. Header text and change history.

### B. src/components/PlayerRow.tsx
- The action buttons (raw Pressable + Text) are AppButtons, so MyButton at the app's phone /
  tablet size with the grey disabled colour (the table said MyButton with those values; AppButton
  is exactly that, so the size choice isn't repeated). Unused button styles removed; change
  history entry.

### B. src/app/players.tsx
- The username `TextInput` is `MyInput` (borderColor SET_BUTTON_COLOR); the local `input` style
  removed; change history entry.

### package.json, package-lock.json
- #reinstall: node_modules and package-lock.json removed, `npm install --legacy-peer-deps`, no
  `.next`, no build script. rs7-shared-native is 1.0.5 (63e94c4). `npx tsc --noEmit` passes.

## Testing
- [ ] Every screen looks as before: top bar, Games screen (blue player box, list, badges), back
      arrows, scrolling
- [ ] Buttons (Previous / Next / Refresh, Download, Analyse / Stop, Depth / Threads / Lines, the
      Game review tab row, ⏮ ◀ ▶ ⏭ Flip): same size as before on the phone and on the tablet,
      corners slightly squarer; a chosen / disabled button is solid grey, not faded
- [ ] The red Stop button is still red
- [ ] Player screen: Use / In use buttons work, In use is grey; the username box takes typing,
      Download works, the box no longer accepts input while downloading
- [ ] Owner page still opens on a long press, Logging works
