# PLAN_chesscom-download — rs7-chess-native

## Title
rs7-chess-native: download a player's games from chess.com, one month at a time, and keep them on
the phone

(Carries out D1–D4, C5 and C8 of PLAN_games-analysis-app, which stays open. Its own plan so
`#commit` archives this one on its own, as with the earlier build plans.)

## Background

**Agreed (user, 2026-12-24):**
- D1: any chess.com username, typed in on the phone.
- D2: start with this month's games; a button steps back to the previous month, one at a time.
- D3: chess.com's own field names are kept (the DD source); nothing renamed.
- D4: Refresh fetches only what is not on the phone yet. Otherwise the app runs offline.

**chess.com's public API, checked 2026-12-24** (a public account, generic User-Agent):
- No login, no key. `GET https://api.chess.com/pub/player/<username>/games/archives` →
  `{ "archives": [ ".../games/2014/01", ..., ".../games/2026/12" ] }`: oldest first, **only months
  that have games**. An unknown username → HTTP 404.
- `GET .../games/<YYYY>/<MM>` → `{ "games": [ ... ] }`. Fields per game: `url`, `pgn`,
  `time_control`, `end_time` (Unix seconds), `rated`, `accuracies` (only some games), `tcn`,
  `uuid`, `initial_setup`, `fen`, `time_class`, `rules` (`chess`, `chess960`, ...), `tournament`
  (some), `white` / `black` (`rating`, `result`, `@id`, `username`, `uuid`), `eco` (a URL; the ECO
  code itself is in the PGN's `[ECO]` tag).
- Size: a very active player's month was 658 games, 2.75 MB. Ordinary players are far smaller.
- Responses carry `ETag` / `Last-Modified`, so Refresh can ask "changed since?" and get a short
  "not modified" (304) when nothing is new.
- chess.com asks API users to fetch one request at a time (parallel requests may get 429).

**Pattern to copy:** rs7-bridgequiz-native's set download, three files: `questionSetRemote.ts`
(fetch with a timeout; every failure becomes `{ ok: false, error }` with a readable message,
nothing throws), `questionSetStore.ts` (files in the app's document folder via
`expo-file-system`, plus a small settings file holding the active choice, `rs7_bq_settings.json`)
and `questionSetCheck.ts` (checks a file before it is saved). Mirrored here as
`chesscomRemote.ts`, `gameStore.ts` and `gameCheck.ts`.

## Decisions (all recommendations agreed, user 2026-12-24: "agree all recommendations for chess.com download")

- [x] K1. **Username:** typed in, then checked with the archives request (404 → "No chess.com
      player called …"). Stored in lower case (chess.com names ignore case; the API's own URLs use
      lower case).
- [x] K2. **Which month comes first:** the newest month in the archive list, i.e. this month if
      the player has played this month, otherwise their latest month with games.
      Alternative: always this calendar month, even when it is empty.
- [x] K3. **Previous / Next:** step through the archive list's months only, so months with no
      games are skipped; Previous stops at the oldest month, Next at the newest. A month not yet
      on the phone is downloaded when you go to it (needs the internet then); offline you get a
      message and stay where you are.
- [x] K4. **Storage on the phone:** a folder per player, `games/<username>/`, holding:
      `archives.json` (the archive list as received), one file per month `<YYYY>-<MM>.json` (the
      month exactly as chess.com sent it: D3, nothing renamed or dropped), and `index.json` (per
      month: its ETag and when it was downloaded). The active username in `rs7_ch_settings.json`
      (`ch` = this app's code, following bridgequiz's `rs7_bq_`).
- [x] K5. **Refresh:** fetches the archive list again (a new month may have appeared), then the
      newest month again with its ETag (304 = keep the phone copy). A month counts as finished,
      and is never fetched again, only if it was downloaded after that month ended; one downloaded
      while it was still running is fetched again on the next Refresh.
- [x] K6. **Variants:** games whose `rules` is not `chess` (chess960, bughouse, crazyhouse, ...)
      stay in the file but are not shown, for now. Stockfish can't analyse most of them, and
      chess960 would need extra engine setup.
- [x] K7. **Other players:** changing player keeps the earlier players' games on the phone, and the
      player screen lists the players held, to switch back. Deleting a player: later.
- [x] K8. **Download timeout:** give up after 15 s, the same value as bridgequiz
      (`QUESTIONSET_FETCH_TIMEOUT_MS = 15000`). New constant `CHESSCOM_FETCH_TIMEOUT_MS` in
      `src/constants.ts`. (A large month on a slow line may need longer; the value is yours to
      set.)
- [x] K9. **User-Agent sent to chess.com:** `rs7-chess-native/<app version>`, with no name or
      e-mail (chess.com suggests contact details; they are left out on purpose).
- [x] K10. **Screens** (each one's design agreed before it is coded, per C7):
      - Player screen: a username box + Download, and the list of players already on the phone.
      - Games screen: the month as a title ("December 2026"), Previous / Next, Refresh, the number
        of games, and a list of the month's games. Proposed row (this is G8): date, colour played,
        opponent and rating, result, time class.
      - The engine test screen stays reachable from a button until game analysis replaces it.
- [x] K11. **Screen parts copied from bridgequiz** (AppBar, ScreenScroll, ListRow / ListBox, its
      text input and button): G12's old → new table, agreed before any of it is copied.

## Copy table: rs7-bridgequiz-native → rs7-chess-native (K11 / G12, proposed 2026-12-24)
Minimal-diff copies: only names and the data they show change; everything else (layout, sizes,
font, safe-area handling, error style) stays as in bridgequiz.

| bridgequiz | here | change |
|---|---|---|
| `app/_layout.tsx` | `app/_layout.tsx` | app name 'rs7 Chess'; providers → `PlayerProvider`; screens: `index` (games), `players`, `engine-test` |
| `components/AppBar.tsx` | same | none (colours come from constants) |
| `components/ScreenScroll.tsx` | same | none |
| `components/ListBox.tsx` | same | none (the box around a month's games) |
| `components/ListRow.tsx` | same | none (a game row: title, detail line, result badge) |
| `components/BlueBox.tsx` | same | none (names the active player, with a Change button) |
| `components/QuestionSetRow.tsx` | `components/PlayerRow.tsx` | shows a username + "N months on this phone"; actions Use / In use |
| `questionSetRemote.ts` | `chesscomRemote.ts` | fetchArchives / fetchMonth; User-Agent (K9), ETag, 404 message (K1) |
| `questionSetCheck.ts` | `gameCheck.ts` | checks an archive list / a month (shape only, chess.com names); `CheckResult` kept |
| `questionSetStore.ts` | `gameStore.ts` | folder per player, month files, archives.json, index.json, active player (K4) |
| `questionSetContext.tsx` | `playerContext.tsx` | players held + active player, shared by the screens |
| `app/sets.tsx` | `app/players.tsx` | "Players on this phone" (PlayerRows), then "Add a player": username box + Download |
| `app/index.tsx` (home) | `app/index.tsx` | Games screen (below); the current engine test screen moves to `app/engine-test.tsx` |
| `appVersion.ts` | same, `appVersion` only | the installed version, for the User-Agent; the release check comes with the update banner later |
| constants `APP_BAR_*`, `APP_FONTS`, `ROW_COLOR`, `APP_PALE_COLOR`, `SET_BOX_COLOR`, `SET_BUTTON_COLOR`, `SCORE_COLOR_GOOD/FAIR/POOR` | `src/constants.ts` | `APP_BAR_COLOR` → lime green `#4d7c0f` (the VS Code colour), the rest as bridgequiz; result colours: win = GOOD, draw = FAIR, loss = POOR |
| `CHESSCOM_*` (new) | `src/constants.ts` | `CHESSCOM_API_BASE_URL`, `CHESSCOM_FETCH_TIMEOUT_MS = 15000` (K8) |

Not copied: the quiz parts (`Quiz*`, `SuitSymbol`, `quizData`, `quizResult*`), `UpdateBanner`,
`update.tsx` and the release check (later, with the release script).

Installs needed (approval when they run): `expo-font` and `@expo-google-fonts/source-sans-3`
(bridgequiz's font, Source Sans 3). Without them the app uses the phone's own font.

## Screen designs (K10, proposed 2026-12-24)
**Games (home)**, top to bottom:
- BlueBox: "Player:" **stricade** [Change] → Player screen. No player yet → straight to the
  Player screen.
- Month bar: [◀ Previous] **December 2026** [Next ▶], each greyed at its end of the list (K3).
- Line: "42 games · downloaded 24 Dec 14:05" and a [Refresh] button.
- ListBox of ListRows, newest game first:
  - title: opponent and rating, e.g. "v 1guyk (1520)"
  - detail: date, colour, time class, e.g. "23 Dec · White · blitz 3+0"
  - badge: Win / Loss / Draw in the result colours
  - tap: nothing yet (the game review comes with analysis)
- Footer: app version, and an [Engine test] link.

**Player screen:** "Players on this phone" (a PlayerRow each, Use / In use), then "Add a
player": a username box and [Download]. Download checks the name (K1), downloads the archive list
and the newest month, makes that player active and goes back to Games.

## Plan
Copy table, top-bar colour, font installs and both screen designs agreed (user, 2026-12-24:
"agree all, fill in the plan").

Frame (copied from bridgequiz):
- [x] 1. Installs (approval at the prompt):
      npx expo install expo-font @expo-google-fonts/source-sans-3
- [x] 2. `src/constants.ts`: add the copied constants (every one the copied files import:
      `APP_BAR_COLOR` = `#4d7c0f`, `APP_BAR_TEST_COLOR`, `APP_BAR_HEIGHT`, `APP_FONTS`,
      `ROW_COLOR`, `APP_PALE_COLOR`, `SET_BOX_COLOR`, `SET_BUTTON_COLOR`, the `SCORE_COLOR_*`
      and any others found when copying) plus `CHESSCOM_API_BASE_URL`
      (`https://api.chess.com/pub/player/`) and `CHESSCOM_FETCH_TIMEOUT_MS = 15000`.
- [x] 3. Copy unchanged: `AppBar.tsx`, `ScreenScroll.tsx`, `ListBox.tsx`, `ListRow.tsx`,
      `BlueBox.tsx`; and `appVersion.ts` with `appVersion` only.
- [x] 4. Move the engine test screen: `app/index.tsx` → `app/engine-test.tsx` (git mv; content
      unchanged apart from its header).
- [x] 5. `app/_layout.tsx`: bridgequiz's (fonts, AppBar on every screen, white status icons),
      app name 'rs7 Chess' / 'rs7 Chess (test)', `PlayerProvider`, screens `index`, `players`,
      `engine-test`.

Data:
- [x] 6. `src/types.ts` (bridgequiz keeps its types there too): the chess.com shapes with
      chess.com's names — archive list `{ archives }`, month `{ games }`, game (`url`, `pgn`,
      `time_control`, `end_time`, `rated`, `time_class`, `rules`, `white`, `black`, `eco`, ...),
      side (`username`, `rating`, `result`); plus the phone's own records: a month's entry in
      `index.json` (ETag, downloaded at) and a held player.
- [x] 7. `src/gameCheck.ts` (from `questionSetCheck.ts`): `CheckResult`; checks an archive list
      and a month (shape only: the fields the app reads).
- [x] 8. `src/chesscomRemote.ts` (from `questionSetRemote.ts`): `fetchArchives(username)`,
      `fetchMonth(username, year, month, etag)`; timeout K8; User-Agent K9; sends the ETag
      (304 → "unchanged"); 404 → K1's message; every failure a readable `{ ok: false, error }`.
      Requests one at a time (K5's two requests run in turn).
- [x] 9. `src/gameStore.ts` (from `questionSetStore.ts`): per player folder `games/<username>/`
      (K4): `archives.json`, `<YYYY>-<MM>.json`, `index.json`; `rs7_ch_settings.json` for the
      active player; list held players; read a month; the K5 "finished month" rule.
- [x] 10. `src/playerContext.tsx` (from `questionSetContext.tsx`): held players, active player,
      `choosePlayer`, `reloadPlayers`.

Screens:
- [x] 11. `components/PlayerRow.tsx` (from `QuestionSetRow.tsx`).
- [x] 12. `app/players.tsx` (from `sets.tsx`): the agreed Player screen; Download checks the
      name, downloads the archive list and the newest month, makes the player active and goes
      back. A player with no games at all: message, nothing stored.
- [x] 13. `app/index.tsx`: the agreed Games screen. No player → opens the Player screen. Rows
      newest first, `rules` other than `chess` hidden (K6). Row texts: opponent "v name (rating)";
      "23 Dec · White · blitz 3+0" (`time_control` "180+2" → "3+2", daily "1/86400" → "1 day");
      badge from the player's own `result`: `win` → Win; `agreed`, `repetition`, `stalemate`,
      `insufficient`, `50move`, `timevsinsufficient` → Draw; anything else → Loss. Month not on
      the phone → downloaded when moved to (offline: message, stay). Refresh per K5.

Checks:
- [x] 14. `npx tsc --noEmit` clean.
- [ ] 15. After `#commit`: the GitHub test build, then the phone test (Testing list).

## Changes
Agreed during `#code` (user, 2026-12-24, AskUserQuestion "Buttons"): one shared `AppButton`
(bridgequiz's filled blue button) for the Player and Games screens, rather than the style written
inline in each screen.

### package.json / package-lock.json (step 1)
- `npx expo install expo-font @expo-google-fonts/source-sans-3` (approved): `expo-font` ~58.0.12,
  `@expo-google-fonts/source-sans-3` ^0.4.2. Expo suggested an `expo-font` config plugin; not
  added, as bridgequiz loads the font at run time with `useFonts` and has no such plugin.

### src/constants.ts (step 2)
- Added, copied from bridgequiz: `APP_BAR_COLOR` (`#4d7c0f`, agreed), `APP_BAR_TEST_COLOR`,
  `APP_BAR_HEIGHT`, `AUTHOR_COLOR` (ListBox's heading imports it), `APP_PALE_COLOR`, `ROW_COLOR`,
  `APP_FONTS`, `SET_BOX_COLOR`, `SET_BUTTON_COLOR`, `SCORE_COLOR_GOOD/FAIR/POOR`. New:
  `CHESSCOM_API_BASE_URL`, `CHESSCOM_FETCH_TIMEOUT_MS = 15000`. Header and change history.

### src/components/AppBar.tsx, ScreenScroll.tsx, ListBox.tsx, ListRow.tsx, BlueBox.tsx (step 3)
- Copied from bridgequiz; code unchanged. Header descriptions say how this app uses them
  (bridgequiz's subject / quiz examples replaced); change-history line "copied ... unchanged".

### src/appVersion.ts (step 3)
- New: bridgequiz's `appVersion()` only (the release check comes with the update banner).

### src/app/engine-test.tsx (step 4)
- `git mv` from `src/app/index.tsx`; only the header changed (opened from the Games footer).

### src/app/_layout.tsx (step 5)
- Replaced with bridgequiz's: Source Sans 3 loaded with `useFonts` (nothing drawn until loaded),
  AppBar as every screen's header, white status icons, `PlayerProvider`; screens `index`,
  `players`, `engine-test`; app name 'rs7 Chess' / 'rs7 Chess (test)'.

### src/types.ts (step 6)
- New types with chess.com's names: `ChesscomArchives`, `ChesscomSide`, `ChesscomGame`,
  `ChesscomMonth`; the phone's own: `MonthIndexEntry`, `MonthIndex`, `HeldPlayer`. Header updated.

### src/gameCheck.ts (step 7)
- New (from `questionSetCheck.ts`): `CheckResult`, `checkArchives` (→ month keys, oldest first),
  `checkMonth` (each game's `url`, `pgn`, `time_control`, `end_time`, `rated`, `time_class`,
  `rules`, and each side's `username`, `rating`, `result`), `monthKeyFromArchiveUrl`. No size
  limit (none agreed). Run against real chess.com files (a 156-month archive list, a 658-game
  month): both pass; bad input gives readable messages.

### src/chesscomRemote.ts (step 8)
- New (from `questionSetRemote.ts`): `fetchArchivesText(username)` (404 → "No chess.com player
  called …"), `fetchMonthText(username, monthKey, etag)` (sends If-None-Match; 304 →
  `{ isChanged: false }`). Timeout `CHESSCOM_FETCH_TIMEOUT_MS`; User-Agent
  `rs7-chess-native/<version>`; returns text for gameStore to check. Names differ from the plan's
  draft (`fetchArchives` / `fetchMonth(username, year, month, etag)`) to follow bridgequiz's
  `fetchSetText` (they return text) and the month key used everywhere else.

### src/gameStore.ts (step 9)
- New (from `questionSetStore.ts`): `loadHeldPlayers`, `saveArchives`, `readArchiveMonths`,
  `saveMonth`, `markMonthChecked` (a 304: keeps the ETag, updates the time), `readMonth`,
  `readMonthEntry`, `isMonthFinished` (K5, UTC calendar months), `readActiveUsername` /
  `writeActiveUsername` (`rs7_ch_settings.json`). Usernames limited to `a-z 0-9 _ -` before
  they become folder names.

### src/playerContext.tsx (step 10)
- New (from `questionSetContext.tsx`): `players`, `activeUsername`, `isLoaded`, `choosePlayer`,
  `reloadPlayers`, plus the three downloads both screens use: `addPlayer` (K1/K2: lower-cases,
  checks with chess.com, no games → message and nothing stored), `downloadMonth` (K3),
  `refreshPlayer` (K5: archive list, then each held month not finished, plus the newest month
  if not held; one request at a time). In bridgequiz the download steps sit in the screen
  (sets.tsx); here two screens need them, so they live in the context.

### src/components/AppButton.tsx (agreed during step 12)
- New: bridgequiz's filled blue button (sets.tsx `listButton`) with QuestionSetRow's grey
  disabled colour; label, onPress, disabled.

### src/components/PlayerRow.tsx (step 11)
- New (from `QuestionSetRow.tsx`): username + detail + action buttons; look unchanged.

### src/app/players.tsx (step 12)
- New (from `sets.tsx`): "Players on this phone" (PlayerRow, Use / In use), "Add a player"
  (username box, Download via AppButton, message line). After Download or Use: back to Games,
  or opens it when this screen replaced it.

### src/app/index.tsx (step 13)
- New Games screen as agreed: BlueBox "Player:" + Change; month bar (AppButton ◀ Previous /
  Next ▶, greyed at the ends or while downloading); status line + Refresh; ListBox of ListRows
  newest first, `rules` = 'chess' only; footer with the version and an Engine test link. No
  player → `router.replace('/players')`. Local named values: `DRAW_RESULTS`, `STANDARD_RULES`,
  `SECONDS_PER_MINUTE`, `SECONDS_PER_DAY`.

### Step 14
- `npx tsc --noEmit` clean.

Noticed (not changed): chess.com also records aborted games (`aborted` for one side, `win` for
the other); under the agreed badge rule they show as Loss / Win.

## Testing
- [ ] GitHub → Actions: the Android build (purpose test, profile test) succeeds
- [ ] Install on the Samsung over the build-2 test app; the top bar is dark red "rs7 Chess
      (test)" (lime green in a real build), in the Source Sans font
- [ ] First launch (no player yet): the Player screen opens, "No players yet"
- [ ] Type a username that doesn't exist → "No chess.com player called …"
- [ ] Type stricade → Download: goes to Games; "Player: stricade"; the month is the newest month
      with games; the line shows the game count and today's download time
- [ ] Rows: "v <opponent> (<rating>)", "<date> · White/Black · blitz 3+0", and a Win / Draw /
      Loss badge that matches chess.com for a few games you know
- [ ] ◀ Previous: downloads and shows the month before; Next ▶ comes back; both grey out at
      the ends
- [ ] Airplane mode: Previous to a month not yet downloaded → an internet message, the screen
      stays; months already downloaded still open
- [ ] Airplane mode off: Refresh → the count / download time update (a quick reply when nothing
      is new)
- [ ] Change → add astarrboy; then Change → Use stricade: switches back without downloading
- [ ] Close and reopen the app: the last player is still active, offline
- [ ] Footer: version shows; Engine test opens the engine screen, which still works
