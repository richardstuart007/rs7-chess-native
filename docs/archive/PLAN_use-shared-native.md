# PLAN_use-shared-native — rs7-chess-native

## Title
Use rs7-shared-native: shared components, the phone's database, logging and the owner page

## Background
- rs7-shared-native is the new shared package for the three native apps. Another Claude session
  creates and builds it; this project only installs and uses it, and never writes to that repo.
- Part 1 of the package: the shared components and appVersion. Part 2: SQLite `table_*`
  functions, `write_logging`, the log-clearing set-up function and the schema runner.
- Scope (user, 2026-12-29: "forget the logging and owner route for now, just get the app using
  the new shared-native functions"): switch the app to the package's components, appVersion and
  functions. Logging and the log screen were first left out, then added back (user,
  2026-12-30: "add logging and owner page to the current plan"): steps 6–9.
- The FEN store tables (`tpos_positions`, `tpose_positions_eval`) stay in Part B of
  PLAN_move-pieces-analyse-variations, which uses the package's `table_*` functions.

## Plan
- [x] 1. Wait: the rs7-shared-native session finishes Parts 1 and 2 and pushes them. The user
      says when this is done.
- [x] 2. Review rs7-shared-native, read only. Check its exports against what this app uses now
      and against rs7-shared (`TableResult`, `table_fetch`, `table_upsert`). Also check whether
      its `table_*` functions need the logging set-up to have run first (if they write to
      `xlg_logging`, step 6 can't be left out). Write the findings under "Review" below.
      Anything wrong goes to the user as a note for the other session.
- [x] 3. Lay out the old → new table for agreement before any code change (minimal-diff rule):
      each local file, the shared export replacing it, and any prop or behaviour that differs.
      Files expected (same code as the bridge apps, only headers differ):
      `src/components/AppBar.tsx`, `BlueBox.tsx`, `ListBox.tsx`, `ListRow.tsx`,
      `ScreenScroll.tsx`, `src/appVersion.ts`. Includes how the app's own colours / fonts reach
      the shared components (this app's `APP_BAR_COLOR` is '#4d7c0f'; the bridge apps' is
      '#1F4D3A'). Any other local file the package also covers is added to the table.
- [x] 4. User installs the package (Claude ran it, at the user's request, 2026-12-29). `expo-sqlite` is not needed yet: it comes with Part B of
      PLAN_move-pieces-analyse-variations, the first use of the table functions.
      User runs:
      npm install github:richardstuart007/rs7-shared-native --legacy-peer-deps
- [x] 5. Swap the components and appVersion to the shared ones, per the table agreed in step 3,
      and remove the local copies. (Done before step 4, on #code; `npx tsc --noEmit` waits for
      the install and is run in step 6.)
- [x] 6. Logging and the owner page (added to this plan, user, 2026-12-30). Bring in
      rs7-shared-native 1.0.3 (2958768: OwnerPage, OwnerTableLogging, AppBar `onTitleLongPress`)
      and `expo-sqlite` (needed by `db_start`):
      a) `npx expo install expo-sqlite` (through safe-install)
      b) #reinstall (user, 2026-12-30: "we need to do a #reinstall too to bring in the shared
         changes")
      c) Check node_modules/rs7-shared-native is version 1.0.3. Only if it is still 1.0.2 (npm
         reused its cached commit; the #reinstall skill's forced resolution covers `rs7-shared`
         only), run (user, 2026-12-30):
         npm install "rs7-shared-native@github:richardstuart007/rs7-shared-native" --legacy-peer-deps --force
- [x] 7. Database start: the root `src/app/_layout.tsx` awaits `db_start({ isTestBuild:
      TEST_BUILD, databaseName: DATABASE_NAME, schemaSteps: SCHEMA_STEPS })` before the first
      screen, as it waits for the fonts. ~~On failure it shows the error.~~ Changed while coding,
      to confirm: on failure the app carries on, as it does when the fonts fail (db_start has
      logged why, write_logging then prints to the console, and nothing else uses the database
      yet). New constants `DATABASE_NAME` ('rs7chess.db') and `SCHEMA_STEPS` (empty: the app has
      no tables of its own yet; the FEN store adds the first in Part B of
      PLAN_move-pieces-analyse-variations).
- [x] 8. Owner page: new route `src/app/owner.tsx` with `OwnerPage` and one tab,
      `OwnerTableLogging` (no fonts passed: the app's APP_FONTS are the package defaults); a
      `Stack.Screen` for it; AppBar's
      `onTitleLongPress` opens it, in the live app and the test build (decided, below). No link
      or button to it anywhere.
- [x] 9. Replace the app's `console.error` / `console.warn` calls with `write_logging` (22
      calls in 12 files under `src/`), per the list agreed below (user, 2026-12-30).
- [ ] 10. `npx tsc --noEmit`, then a test build (#nativebuild, typed by the user; `expo-sqlite`
      is native, so only a new APK has it), then the device checks under Testing.

## Open questions
- **Owner page in the live app or the test build only** (step 8): decided (user, 2026-12-30):
  live app too, on a long press, as rs7-shared-native designed it (replaces this project's
  earlier "test build only").
- **`DATABASE_NAME`** (step 7): decided (user, 2026-12-30): `'rs7chess.db'`.
- **The console.error → write_logging list** (step 9), agreed (user, 2026-12-30, "yes #code"). 22 calls,
  all `console.error` (no `console.warn` / `console.log`). Each becomes
  `write_logging({ lg_caller: '<file>', lg_functionname: '<enclosing function>', lg_msg: <same
  text>, lg_severity })`, replacing the console.error (write_logging prints to the console itself
  when there is no database). In a function that isn't async it is called without await.
  - **W** (the screen carries on, only one detail is missing): `_layout.tsx` "Screen orientation
    not set"; `analysisRun.ts` "Legal moves not read"; `gameEvals.ts` "Best line not read";
    `moveReview.ts` "Best move not shown".
  - **E** (something the user asked for failed, or data wasn't read / saved): `compare.tsx`
    "Engine compare failed"; `game.tsx` "Game analysis failed", "Position analysis failed";
    `chesscomRemote.ts` "chess.com games not downloaded"; `EnginePanel.tsx` "Engine test search
    failed"; `engineNative.ts` "Native engine did not take '<command>'"; `gamePositions.ts` "Game
    moves not read"; `gameStore.ts` "Players on the phone not read", "Settings not read",
    "Settings not saved", "Games not saved", "Stored games not read", "Month index not read";
    `resultStore.ts` "Engine results not read", "Engine result not saved", "Engine results not
    cleared", "Game analysis not read", "Game analysis not saved".
  - No 'I' entries are added in this plan.
- **Moving the existing JSON stores to SQLite** (settings, game index, per-game analysis,
  compare results): decided (user, 2026-12-29): everything goes to SQLite eventually, but not
  in this plan, to keep the first build small. Kept in the project's Outstanding items. The
  first use of the `table_*` functions stays Part B of PLAN_move-pieces-analyse-variations.

## Review (2026-12-29, rs7-shared-native at b19d970, read only)
- **Pushed:** Part 1 (0ed48cc) and Part 2 (d0ae492) are on GitHub. Its session still has one
  uncommitted plan (PLAN_remove-db-export: drop the `./db` export). It doesn't affect this app,
  which never imports `db`.
- **Components:** AppBar, BlueBox, ListBox, ListRow, ScreenScroll are this app's code with the
  colours / fonts moved to props with defaults. No behaviour or layout change. AppBar gains a
  required `isTestBuild` prop (the app passes `TEST_BUILD`).
- **appVersion:** `appVersion()` is identical. The package adds `latestReleaseVersion` and
  `isNewerVersion` (for UpdateBanner), which this app doesn't use.
- **Defaults vs this app's values:** all equal except the green: this app's `APP_BAR_COLOR`
  '#4d7c0f' against the package's '#1F4D3A'. It is used by AppBar's bar and ListBox's border,
  so those two get it passed as a prop. The fonts are the same Source Sans 3 names the app
  already loads.
- **Peer dependencies:** expo, expo-router, expo-constants, react, react-native and
  react-native-safe-area-context are all in this app at matching versions. `expo-sqlite` is an
  optional peer, needed only for `db_start` and the table functions.
- **The table functions need `db_start` first** (until it runs they return `ok: false`).
  `db_start` also creates `xlg_logging` and clears it on a new version, so the first use of
  `table_*` brings that set-up in with it. That first use is Part B of
  PLAN_move-pieces-analyse-variations, not this plan. Without `db_start`, `write_logging`
  prints to the console.
- **`table_*`** match rs7-shared's names, parameters and `TableResult`. Differences come from
  SQLite: true/false come back as 1/0, dates are ISO text, arrays are JSON text, `LIKE` ignores
  case, and `table_query` takes SQLite SQL.
- **Nothing found that needs changing in the package.**

## Old → new (for agreement, step 3)
| This app now | Becomes |
|---|---|
| `src/components/AppBar.tsx` | `rs7-shared-native/AppBar`; `_layout.tsx` passes `isTestBuild={TEST_BUILD}` and `backgroundColor={APP_BAR_COLOR}` |
| `src/components/BlueBox.tsx` | `rs7-shared-native/BlueBox`, no props added (defaults equal this app's) |
| `src/components/ListBox.tsx` | `rs7-shared-native/ListBox`; `index.tsx` passes `borderColor={APP_BAR_COLOR}` |
| `src/components/ListRow.tsx` (and type `ListRowResult`) | `rs7-shared-native/ListRow`; `gameText.ts` imports the type from there |
| `src/components/ScreenScroll.tsx` | `rs7-shared-native/ScreenScroll` |
| `src/appVersion.ts` | `rs7-shared-native/appVersion` (index.tsx, chesscomRemote.ts) |
| constants `APP_BAR_TEST_COLOR`, `APP_BAR_HEIGHT`, `AUTHOR_COLOR`, `APP_PALE_COLOR`, `ROW_COLOR` | removed: used only by the local components, and equal to the package defaults ("don't redefine a default the app doesn't change") |
| constants `APP_BAR_COLOR`, `APP_FONTS`, `SET_BOX_COLOR`, `SET_BUTTON_COLOR` | kept: still used by the app's own screens and components |
The six local files are deleted.

## Changes
### Step 3
- The old → new table agreed by #code (user, 2026-12-29).

### package.json, package-lock.json
- `rs7-shared-native: github:richardstuart007/rs7-shared-native` added by npm install; the
  lock file holds commit b19d970 (version 1.0.2). `npx tsc --noEmit` passes.

### src/app/_layout.tsx
- AppBar imported from rs7-shared-native/AppBar, given `isTestBuild={TEST_BUILD}` and
  `backgroundColor={APP_BAR_COLOR}`; change history entry.

### src/app/index.tsx
- appVersion, BlueBox, ListBox, ListRow (and `ListRowResult`) and ScreenScroll imported from
  rs7-shared-native; ListBox given `borderColor={APP_BAR_COLOR}`; change history entry.

### src/app/compare.tsx, src/app/players.tsx
- ScreenScroll imported from rs7-shared-native/ScreenScroll.

### src/chesscomRemote.ts
- appVersion imported from rs7-shared-native/appVersion.

### src/gameText.ts
- `ListRowResult` imported from rs7-shared-native/ListRow.

### src/constants.ts
- Removed APP_BAR_TEST_COLOR, APP_BAR_HEIGHT, AUTHOR_COLOR, APP_PALE_COLOR and ROW_COLOR (the
  package defaults are the same values); header text and change history updated.

### Deleted
- src/components/AppBar.tsx, BlueBox.tsx, ListBox.tsx, ListRow.tsx, ScreenScroll.tsx and
  src/appVersion.ts (now in rs7-shared-native).

### Step 6: package.json, package-lock.json
- `expo-sqlite ~58.0.20` added (`npx expo install expo-sqlite`). Its config plugin, which Expo
  offered to add, is left out: it is only for options (full-text search, encryption), and the
  app's other Expo modules aren't listed in plugins either.
- #reinstall (node_modules and package-lock.json removed, `npm install --legacy-peer-deps`, no
  `.next` folder, no build script): rs7-shared-native came in at 1.0.3, commit 2958768, so the
  forced install (6c) was not needed. `npx tsc --noEmit` passes.

### Step 7: src/constants.ts
- `DATABASE_NAME = 'rs7chess.db'` and `SCHEMA_STEPS: SchemaStep[] = []` added, with header text
  and a change history entry; `SchemaStep` type imported from rs7-shared-native/structures.

### Steps 7, 8: src/app/_layout.tsx
- `db_start` awaited once in a useEffect; nothing is drawn until it and the fonts are done; the
  app carries on if it fails.
- New `Stack.Screen` 'owner' (title Owner); AppBar given `onTitleLongPress={openOwner}`; new
  helper `openOwner` (router.navigate('/owner')).
- Notes and change history updated.

### Step 8: src/app/owner.tsx (new)
- OwnerScreen: `OwnerPage` with one tab, Logging (`OwnerTableLogging`).

### Step 9: write_logging in place of console.error
- 22 calls, each `write_logging({ lg_caller: <file>, lg_functionname: <function>, lg_msg: <the
  same text>, lg_severity })`, and the import added in each file. W: `_layout.tsx`
  setOrientation, `analysisRun.ts` legalUciMoves, `gameEvals.ts` uciLineToSans,
  `moveReview.ts` bestMoveSan. E: `compare.tsx` handleStart, `game.tsx` handleRun and
  handleAnalyzePosition, `chesscomRemote.ts` fetchUrl, `EnginePanel.tsx` handleStart (and its
  header note), `engineNative.ts` sendAndLog, `gamePositions.ts` readGamePlies, `gameStore.ts`
  (6), `resultStore.ts` (5). No console calls are left in `src/`. `npx tsc --noEmit` passes.

### .claude/CLAUDE.md (not committed)
- Error logging rule: write_logging, not console.error.

## Testing
- [ ] `npx tsc --noEmit` passes after the install (passed 2026-12-29, run by Claude)
- [ ] The GitHub build's `npm ci` installs rs7-shared-native (the lock file records it as a
      git+ssh address; the repo is public, so npm should fetch it over https)
- [ ] Test build: the top bar is dark red with "rs7 Chess (test)", as before
- [ ] Games screen: the player's blue box, the games list's lime green outline, pale green
      background and yellow rows, the result badges and the version at the bottom all look as
      before
- [ ] Back arrow on the Player, Game review and Engine compare screens still goes back
- [ ] Player screen and Engine compare scroll as before, the last item clear of the phone's
      navigation bar
- [ ] Refresh still downloads from chess.com (it sends the app version)
- [ ] The app opens normally (it now waits for the database too: no long blank screen)
- [ ] Press and hold "rs7 Chess (test)" in the top bar: the Owner screen opens with a Logging
      tab; back returns to where you were
- [ ] A short tap on the app name does nothing
- [ ] Logging shows entries (in the test build expect the 'I' trace entries of the log page's
      own queries); tap one to see its SQL
- [ ] Turn on airplane mode and press Refresh: an 'E' entry "chess.com games not downloaded"
      appears in Logging
- [ ] Truncate Logging asks first; Yes empties the list
- [ ] After a build with a new version number, the log starts empty
