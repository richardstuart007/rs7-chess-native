//==============================================================================================
//  1) DESCRIPTION
//    GamesScreen — the app's home screen: the active player in a MyBlueBox (tap → Player screen),
//    the month bar (◀ Previous, the month, Next ▶), a line with the number of games and when the
//    month was downloaded plus Refresh, then the month's games in a MyListBox, newest first. At the
//    bottom the installed app version and links to the engine compare and the engine test. An
//    update banner is at the top when a newer live release exists.
//
//  2) NOTES
//    No player yet → the Player screen opens in place of this one. The first month shown is the
//    newest month in the player's archive list (K2). Previous / Next step through the archive
//    list's months only (K3); a month not on the phone is downloaded on the way (offline: a
//    message, and the screen stays on its month). Refresh follows K5 and then shows the newest
//    month if that was the one on screen, else stays on the same month. Games whose rules are not
//    'chess' are not shown (K6). Tapping a game opens Game review for it (player, month and the
//    game's url passed as route params).
//
//    The update check is made once, when the app opens, in the live Android app only (not the test
//    build); with no internet there is simply no banner.
//
//    Row texts: '<opponent> (<rating>)'; '<date> · <colour> · <time class> <control> · <own
//    rating>' (chess.com gives the rating after the game, so this is the player's new grade); a
//    badge from the player's own result (gameText.ts resultBadge).
//
//  3) CHANGE HISTORY
//    2026-12-24 — new: chess.com download (PLAN_chesscom-download); the engine test screen moved
//                 to app/engine-test.tsx
//    2026-12-24 — footer link to the engine compare screen (PLAN_engine-compare)
//    2026-12-25 — tapping a game opens Game review; DRAW_RESULTS, timeControlText and
//                 resultBadge moved to gameText.ts (PLAN_game-review)
//    2026-12-29 — BlueBox, ListBox, ListRow, ScreenScroll and appVersion from rs7-shared-native;
//                 ListBox given APP_BAR_COLOR (PLAN_use-shared-native)
//    2026-12-30 — rows: no 'v' before the opponent; the player's own new grade added
//                 (PLAN_games-list-grade)
//    2026-12-30 — update banner, as rs7-bridgequiz-native (PLAN_games-analysis-app S30)
//==============================================================================================

import { router } from 'expo-router'
import { useEffect, useState } from 'react'
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native'
import { appVersion, isNewerVersion, latestReleaseVersion } from 'rs7-shared-native/appVersion'
import MyBlueBox from 'rs7-shared-native/MyBlueBox'
import MyListBox from 'rs7-shared-native/MyListBox'
import MyListRow, { type MyListRowResult } from 'rs7-shared-native/MyListRow'
import MyScreenScroll from 'rs7-shared-native/MyScreenScroll'
import MyUpdateBanner from 'rs7-shared-native/MyUpdateBanner'

import AppButton from '@/components/AppButton'
import { APP_BAR_COLOR, APP_FONTS, GITHUB_LATEST_RELEASE_URL, SET_BUTTON_COLOR, TEST_BUILD } from '@/constants'
import { readArchiveMonths, readMonth, readMonthEntry } from '@/gameStore'
import { resultBadge, timeControlText } from '@/gameText'
import { usePlayers } from '@/playerContext'
import type { ChesscomGame, MonthIndexEntry } from '@/types'

//
//  The only `rules` value shown (K6): standard chess
//
const STANDARD_RULES = 'chess'

type GameRowView = {
  key: string
  title: string
  detail: string
  result: MyListRowResult
}

export default function GamesScreen() {
  const [monthKeys, setMonthKeys] = useState<string[]>([])
  const [selectedMonth, setSelectedMonth] = useState<string | null>(null)
  const [games, setGames] = useState<ChesscomGame[]>([])
  const [monthEntry, setMonthEntry] = useState<MonthIndexEntry | null>(null)
  const [isBusy, setIsBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [latestVersion, setLatestVersion] = useState<string | null>(null)

  const { activeUsername, isLoaded, downloadMonth, refreshPlayer } = usePlayers()

  useEffect(() => {
    async function checkForUpdate() {
      if (Platform.OS !== 'android' || TEST_BUILD) return
      const version = await latestReleaseVersion(GITHUB_LATEST_RELEASE_URL)
      setLatestVersion(version)
    }
    checkForUpdate()
  }, [])

  useEffect(() => {
    if (isLoaded && activeUsername === null) router.replace('/players')
  }, [isLoaded, activeUsername])

  useEffect(() => {
    async function load() {
      if (activeUsername === null) return
      const heldMonthKeys = await readArchiveMonths(activeUsername)
      setMonthKeys(heldMonthKeys)
      setSelectedMonth(null)
      setGames([])
      setMonthEntry(null)
      setMessage('')
      const newestMonth = heldMonthKeys[heldMonthKeys.length - 1]
      if (newestMonth !== undefined) await goToMonth(activeUsername, newestMonth)
    }
    load()
  }, [activeUsername])

  //----------------------------------------------------------------------------------------------
  //  goToMonth — shows one month, downloading it first when it is not on the phone (K3)
  //  Params:  username — the player
  //           monthKey — 'YYYY-MM'
  //----------------------------------------------------------------------------------------------
  async function goToMonth(username: string, monthKey: string): Promise<void> {
    setMessage('')
    let monthGames = await readMonth(username, monthKey)
    if (monthGames === null) {
      setIsBusy(true)
      const downloaded = await downloadMonth(username, monthKey)
      setIsBusy(false)
      if (!downloaded.ok) {
        setMessage(downloaded.error)
        return
      }
      monthGames = await readMonth(username, monthKey)
    }
    const entry = await readMonthEntry(username, monthKey)
    setSelectedMonth(monthKey)
    setGames(monthGames ?? [])
    setMonthEntry(entry)
  }

  //----------------------------------------------------------------------------------------------
  //  handleStep — Previous (-1) or Next (+1) through the archive list's months
  //  Params:  step — -1 or +1
  //----------------------------------------------------------------------------------------------
  async function handleStep(step: number): Promise<void> {
    if (activeUsername === null || selectedMonth === null) return
    const targetMonth = monthKeys[monthKeys.indexOf(selectedMonth) + step]
    if (targetMonth !== undefined) await goToMonth(activeUsername, targetMonth)
  }

  //----------------------------------------------------------------------------------------------
  //  handleRefresh — K5, then the newest month if it was on screen, else the same month
  //----------------------------------------------------------------------------------------------
  async function handleRefresh(): Promise<void> {
    if (activeUsername === null) return
    const wasNewest = selectedMonth === null || selectedMonth === monthKeys[monthKeys.length - 1]
    setIsBusy(true)
    setMessage('')
    const refreshed = await refreshPlayer(activeUsername)
    setIsBusy(false)
    const heldMonthKeys = await readArchiveMonths(activeUsername)
    setMonthKeys(heldMonthKeys)
    const newestMonth = heldMonthKeys[heldMonthKeys.length - 1]
    const targetMonth = wasNewest ? newestMonth : (selectedMonth ?? newestMonth)
    if (targetMonth !== undefined) await goToMonth(activeUsername, targetMonth)
    if (!refreshed.ok) setMessage(refreshed.error)
  }

  //----------------------------------------------------------------------------------------------
  //  openPlayers — opens the Player screen
  //----------------------------------------------------------------------------------------------
  function openPlayers(): void {
    router.push('/players')
  }

  //----------------------------------------------------------------------------------------------
  //  openGame — opens Game review for one of the month's games
  //  Params:  url — the game's chess.com url (its key in the month file)
  //----------------------------------------------------------------------------------------------
  function openGame(url: string): void {
    if (activeUsername === null || selectedMonth === null) return
    router.push({ pathname: '/game', params: { username: activeUsername, month: selectedMonth, url } })
  }

  //----------------------------------------------------------------------------------------------
  //  openUpdate — opens the Update help screen
  //----------------------------------------------------------------------------------------------
  function openUpdate(): void {
    router.push('/update')
  }

  //----------------------------------------------------------------------------------------------
  //  openEngineTest — opens the engine test screen
  //----------------------------------------------------------------------------------------------
  function openEngineTest(): void {
    router.push('/engine-test')
  }

  //----------------------------------------------------------------------------------------------
  //  openCompare — opens the engine compare screen
  //----------------------------------------------------------------------------------------------
  function openCompare(): void {
    router.push('/compare')
  }

  const username = activeUsername ?? ''
  const selectedIndex = selectedMonth === null ? -1 : monthKeys.indexOf(selectedMonth)
  const isPreviousDisabled = isBusy || selectedIndex <= 0
  const isNextDisabled = isBusy || selectedIndex < 0 || selectedIndex >= monthKeys.length - 1
  const monthTitle = selectedMonth === null ? '' : monthTitleText(selectedMonth)
  const gameRows = buildGameRows(games, username)
  const statusText = statusLineText(gameRows.length, monthEntry)
  const refreshLabel = isBusy ? 'Downloading…' : 'Refresh'
  const showMonth = selectedMonth !== null
  const showNoGames = showMonth && gameRows.length === 0
  const showGames = gameRows.length > 0
  const showMessage = message !== ''
  const installedVersion = appVersion()
  const versionText = `Version ${installedVersion}`
  const bannerVersion = latestVersion ?? ''
  const showUpdateBanner = latestVersion !== null && isNewerVersion(latestVersion, installedVersion)

  return (
    <MyScreenScroll>
      {showUpdateBanner && <MyUpdateBanner latestVersion={bannerVersion} onPress={openUpdate} />}
      <Pressable onPress={openPlayers} accessibilityRole='button'>
        <MyBlueBox label='Player:' title={username} buttonLabel='Change' />
      </Pressable>

      <View style={styles.monthBar}>
        <AppButton label='◀ Previous' onPress={() => handleStep(-1)} disabled={isPreviousDisabled} />
        <Text style={styles.monthTitle}>{monthTitle}</Text>
        <AppButton label='Next ▶' onPress={() => handleStep(1)} disabled={isNextDisabled} />
      </View>

      <View style={styles.statusRow}>
        <Text style={styles.status}>{statusText}</Text>
        <AppButton label={refreshLabel} onPress={handleRefresh} disabled={isBusy} />
      </View>
      {showMessage && <Text style={styles.message}>{message}</Text>}

      {showNoGames && <Text style={styles.note}>No games this month.</Text>}
      {showGames && (
        <MyListBox borderColor={APP_BAR_COLOR}>
          {gameRows.map(row => (
            <MyListRow key={row.key} title={row.title} detail={row.detail} result={row.result} onPress={() => openGame(row.key)} />
          ))}
        </MyListBox>
      )}

      <View style={styles.footer}>
        <Text style={styles.note}>{versionText}</Text>
        <View style={styles.links}>
          <Text style={styles.link} onPress={openCompare} accessibilityRole='link'>
            Compare
          </Text>
          <Text style={styles.link} onPress={openEngineTest} accessibilityRole='link'>
            Engine test
          </Text>
        </View>
      </View>
    </MyScreenScroll>
  )
}

//----------------------------------------------------------------------------------------------
//  monthTitleText — a month key as a title
//  Params:  monthKey — 'YYYY-MM'
//  Returns: e.g. 'December 2026'
//----------------------------------------------------------------------------------------------
function monthTitleText(monthKey: string): string {
  const [year, month] = monthKey.split('-').map(Number)
  //
  //  Mid-month, so no time zone can move it into the next or previous month
  //
  const date = new Date(year, month - 1, 15)
  const title = date.toLocaleDateString('en-NZ', { month: 'long', year: 'numeric' })
  return title
}

//----------------------------------------------------------------------------------------------
//  statusLineText — the line above the games
//  Params:  count — the games shown
//           entry — the month's index.json entry, or null
//  Returns: e.g. '42 games · downloaded 24 Dec 14:05'
//----------------------------------------------------------------------------------------------
function statusLineText(count: number, entry: MonthIndexEntry | null): string {
  const countText = count === 1 ? '1 game' : `${count} games`
  if (entry === null) return countText
  const downloaded = new Date(entry.downloaded_at)
  const dateText = downloaded.toLocaleDateString('en-NZ', { day: 'numeric', month: 'short' })
  const timeText = downloaded.toLocaleTimeString('en-NZ', { hour: '2-digit', minute: '2-digit', hour12: false })
  const text = `${countText} · downloaded ${dateText} ${timeText}`
  return text
}

//----------------------------------------------------------------------------------------------
//  buildGameRows — the month's standard-chess games as list rows, newest first (K6)
//  Params:  games    — the month's games
//           username — the active player (lower case)
//  Returns: the rows
//----------------------------------------------------------------------------------------------
function buildGameRows(games: ChesscomGame[], username: string): GameRowView[] {
  const rows = games
    .filter(game => game.rules === STANDARD_RULES)
    .sort((a, b) => b.end_time - a.end_time)
    .map(game => gameRow(game, username))
  return rows
}

//----------------------------------------------------------------------------------------------
//  gameRow — one game as a list row, seen from the active player's side
//  Params:  game     — the game
//           username — the active player (lower case)
//  Returns: the row's key, title, detail and result badge
//----------------------------------------------------------------------------------------------
function gameRow(game: ChesscomGame, username: string): GameRowView {
  const isWhite = game.white.username.toLowerCase() === username
  const own = isWhite ? game.white : game.black
  const opponent = isWhite ? game.black : game.white
  const colourText = isWhite ? 'White' : 'Black'
  const dateText = new Date(game.end_time * 1000).toLocaleDateString('en-NZ', { day: 'numeric', month: 'short' })
  const row: GameRowView = {
    key: game.url,
    title: `${opponent.username} (${opponent.rating})`,
    detail: `${dateText} · ${colourText} · ${game.time_class} ${timeControlText(game.time_control)} · ${own.rating}`,
    result: resultBadge(own.result)
  }
  return row
}

const styles = StyleSheet.create({
  monthBar: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  monthTitle: { flex: 1, textAlign: 'center', fontFamily: APP_FONTS.bold, fontSize: 18, color: '#000000' },
  statusRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  status: { flex: 1, fontFamily: APP_FONTS.regular, fontSize: 14, color: '#000000' },
  message: { fontFamily: APP_FONTS.bold, fontSize: 14, color: '#000000' },
  note: { fontFamily: APP_FONTS.regular, fontSize: 14, color: '#000000' },
  footer: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
  links: { flexDirection: 'row', gap: 16 },
  link: { fontFamily: APP_FONTS.bold, fontSize: 14, color: SET_BUTTON_COLOR }
})
