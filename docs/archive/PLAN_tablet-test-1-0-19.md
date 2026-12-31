# PLAN_tablet-test-1-0-19 — rs7-chess-native

## Title
Sync downloads with the shared file_download (rs7-shared-native 1.0.8); tablet tests still open

## Plan
Found in the tablet test of v1.0.19 (each point is added here as the user reports it):
- [x] A1. rs7-shared-native 1.0.8 has the shared download: `file_download` (2027-01-01). Its
      CONSUMING_PROJECTS.md, section "Downloading a file: file_download", and its source were read.
- [x] A2. Update rs7-shared-native here from 1.0.7 to 1.0.8 (an install, so the user approves it). Its optional
      peer expo-file-system ~58.0.18 is already installed.
- [x] A3. `src/snapshotRemote.ts`: `downloadSnapshotDb` calls `file_download` in place of its own
      `File.downloadFileAsync`, timer, size check, try/catch and logging. The file, the function's name,
      parameters and result stay, so `snapshotStore.ts` doesn't change. It keeps only what is this app's:
      the address, SNAPSHOT_FETCH_TIMEOUT_MS (10 minutes), SNAPSHOT_MAXBYTES (250 MB), the error text and the
      progress text ("Downloading 40 of 119 MB…"), all as now. Header brought up to date.
- [x] A4. `npx tsc --noEmit` passes. Prettier isn't installed in this project. With the VS Code extension's
      copy, `snapshotRemote.ts` fits the 140-wide lines used here, but not the user settings' 100 (57 of the
      app's files don't); not reformatted.
- [ ] A5. After the user's `#commit` and `#nativebuild`: the Sync tests below are done on that build.

Carried over from PLAN_games-analysis-app (archived, committed as v1.0.19):
- [ ] G6. What the analysis shows: to be decided by the user. rs7-chess's eval bar and eval graph are the
      options left; nothing agreed yet.
- [ ] S31. Platforms: Android only to start. iOS later? To be decided by the user.
- [ ] E-R1. Engine test criteria (2026-12-23), never confirmed: works with no internet on the Samsung; time to
      reach a depth; the screen stays responsive; a search can be stopped; app size.
- [ ] E-R2. User runs the engine test in airplane mode and reports the readouts. The native engine only: the
      other one was removed. A result from 2026-12-24 is in the archived plan, E-R3.

## Changes
### package-lock.json
- rs7-shared-native 1.0.7 → 1.0.8, for `file_download`. package.json is unchanged.

### src/snapshotRemote.ts
- `downloadSnapshotDb` downloads with rs7-shared-native's `file_download` instead of its own download,
  timer, size check and logging. Address, limits, error text and progress text are as before. A file that
  is too large is now stopped as soon as that is known. The error text is now a named constant.
- `npx tsc --noEmit` clean.

## Testing
- [ ] Games list: Color, Time and Result open a list with a tick at the current choice;
      choosing one, or tapping outside, closes it. The text in each box is not cut off.
- [ ] Termination: the list stays open while choosing; the box shows "2 selected". After Refresh
      the games match. With All ticked, every game shows.
- [ ] Rating Graph: Time, Records and Granularity are readable and not cut off; changing
      each works as before.
- [ ] With the keyboard open in a filter, one tap on Refresh applies it (Games and Rating Graph);
      on Players, one tap on Download works.
- [ ] Owner page: the log's filters start closed and open with a tap on Filters.
- [ ] Open an analysed game: a green arrow shows the engine's best move on the board, on phone and
      tablet, and changes as you step through the moves.
- [ ] Tablet: at a blunder or mistake the eval line ends with "Best: ..." and the better move.
- [ ] Live app, once a newer release exists: the blue update banner shows on the Games screen, and
      tapping it opens the Update screen, whose button starts the download. The test build shows
      no banner.

Games list, filters and Rating Graph (section T):
- [ ] After the update, the games already on the tablet show without a download (blitz and rapid, from
      2024 on); bullet, daily and very short games are gone.
- [ ] Tap "Download N older months": progress counts up, the button goes at the end, and the list
      and row count grow.
- [ ] Turn the internet off part-way: a message shows, the months fetched are kept, and tapping again
      carries on from there.
- [ ] Time changes the list at once; change another filter: Refresh turns red, and a tap
      applies it.
- [ ] Type a From date: the dashes appear by themselves; Refresh can't be tapped until it is a date.
- [ ] Page numbers and rows per page work; the table scrolls sideways.
- [ ] Tap a game: Game review opens the right one.
- [ ] Rating Graph: compare the line with rs7-chess for the same player, From and Time; change
      Granularity; tap a point to see its values.
- [ ] Airplane mode: the list, filters, graph and Game review all still work.

Columns, buttons, Openings and games from a position (sections V to Y):
- [ ] Games list has no #, Player or Game # column; Rating Graph has no Player dropdown.
- [ ] Every button is as high as the player box's Change button, and still easy enough to tap.
- [ ] Openings: compare the bars with rs7-chess for the same player and filters; Refresh turns red
      while a changed filter waits.
- [ ] Tap an opening: the games list has as many games as its bar said; Back returns to Openings.
- [ ] After the update "Preparing positions…" shows, then goes; the app stays usable; close it
      part-way and it carries on at the next start.
- [ ] Game review, Position tab, a position between moves 4 and 16: Moves and Games are listed; tap a
      move to narrow Games; tap a game to open it.
- [ ] Moves table: from move 6, a move played more than once has its count after it.

The new database (section Z):
- [ ] Analyse a game, leave it part-way, open it again: the moves done are still there; carrying on
      finishes the rest. Close and restart the app: the analysis is still there.
- [ ] The info line shows "Final eval" with a score once the analysis has finished.
- [ ] Open another game with the same opening: the moves they share already have scores.
- [ ] Analyze Position on a move of the game: its score in the Moves table changes to the new one.
- [ ] Tap a game in the Position tab's Games box: it opens; Back returns to the list.
- [ ] The download button never offers months before 2024, whatever the From date.
- [ ] Airplane mode: everything above still works except downloading.

Sync (section Z), on a build with the shared download (A5):
- [ ] Games, then Sync, then Sync now: the progress counts up to 119 MB, then the app restarts by itself.
- [ ] Afterwards Games shows "Web data from 01/01/2027, 10:05", and Players lists stricade and astarrboy.
- [ ] stricade has 5,906 games and astarrboy 13,250 (From 01/01/2024, all other filters on All). "Preparing
      positions…" is short.
- [ ] Openings, Rating Graph and an analysed game show the same as rs7-chess for the same filters.
- [ ] Refresh still fetches games played since the export; the download button offers no month before
      December 2026.
- [ ] Analyse a game that has no analysis on the web, then sync again: your analysis is still there.
- [ ] Turn the internet off part-way through a sync: a message shows, the games you had are still there, and
      Sync now works again once the internet is back.
- [ ] Airplane mode, Sync now: a message shows, and the games you had are still there. Everything except
      Sync and Refresh still works.
