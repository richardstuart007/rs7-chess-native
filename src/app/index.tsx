//==============================================================================================
//  1) DESCRIPTION
//    GamesScreen — the app's home screen: the active player in a BlueBox (tap → Player screen),
//    the month bar (◀ Previous, the month, Next ▶), a line with the number of games and when the
//    month was downloaded plus Refresh, then the month's games in a ListBox, newest first. At the
//    bottom the installed app version and links to the engine compare and the engine test.
//
//  2) NOTES
//    No player yet → the Player screen opens in place of this one. The first month shown is the
//    newest month in the player's archive list (K2). Previous / Next step through the archive
//    list's months only (K3); a month not on the phone is downloaded on the way (offline: a
//    message, and the screen stays on its month). Refresh follows K5 and then shows the newest
//    month if that was the one on screen, else stays on the same month. Games whose rules are not
//    'chess' are not shown (K6). Tapping a game does nothing yet (game review comes with
//    analysis).
//
//    Row texts: 'v <opponent> (<rating>)'; '<date> · <colour> · <time class> <control>'; a badge
//    from the player's own result: 'win' → Win; a DRAW_RESULTS code → Draw; any other → Loss.
//
//  3) CHANGE HISTORY
//    2026-12-24 — new: chess.com download (PLAN_chesscom-download); the engine test screen moved
//                 to app/engine-test.tsx
//    2026-12-24 — footer link to the engine compare screen (PLAN_engine-compare)
//==============================================================================================

import { router } from 'expo-router'
import { useEffect, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'

import { appVersion } from '@/appVersion'
import AppButton from '@/components/AppButton'
import BlueBox from '@/components/BlueBox'
import ListBox from '@/components/ListBox'
import ListRow, { type ListRowResult } from '@/components/ListRow'
import ScreenScroll from '@/components/ScreenScroll'
import { APP_FONTS, SCORE_COLOR_FAIR, SCORE_COLOR_GOOD, SCORE_COLOR_POOR, SET_BUTTON_COLOR } from '@/constants'
import { readArchiveMonths, readMonth, readMonthEntry } from '@/gameStore'
import { usePlayers } from '@/playerContext'
import type { ChesscomGame, MonthIndexEntry } from '@/types'

//
//  chess.com's own result codes (a side's `result`) that mean the game was drawn
//
const DRAW_RESULTS = ['agreed', 'repetition', 'stalemate', 'insufficient', '50move', 'timevsinsufficient']

//
//  The only `rules` value shown (K6): standard chess
//
const STANDARD_RULES = 'chess'

const SECONDS_PER_MINUTE = 60
const SECONDS_PER_DAY = 86400

type GameRowView = {
  key: string
  title: string
  detail: string
  result: ListRowResult
}

export default function GamesScreen() {
  const [monthKeys, setMonthKeys] = useState<string[]>([])
  const [selectedMonth, setSelectedMonth] = useState<string | null>(null)
  const [games, setGames] = useState<ChesscomGame[]>([])
  const [monthEntry, setMonthEntry] = useState<MonthIndexEntry | null>(null)
  const [isBusy, setIsBusy] = useState(false)
  const [message, setMessage] = useState('')

  const { activeUsername, isLoaded, downloadMonth, refreshPlayer } = usePlayers()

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
  const versionText = `Version ${appVersion()}`

  return (
    <ScreenScroll>
      <Pressable onPress={openPlayers} accessibilityRole='button'>
        <BlueBox label='Player:' title={username} buttonLabel='Change' />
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
        <ListBox>
          {gameRows.map(row => (
            <ListRow key={row.key} title={row.title} detail={row.detail} result={row.result} onPress={doNothing} />
          ))}
        </ListBox>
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
    </ScreenScroll>
  )
}

//----------------------------------------------------------------------------------------------
//  doNothing — a game row's tap, until game review exists
//----------------------------------------------------------------------------------------------
function doNothing(): void {}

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
    title: `v ${opponent.username} (${opponent.rating})`,
    detail: `${dateText} · ${colourText} · ${game.time_class} ${timeControlText(game.time_control)}`,
    result: resultBadge(own.result)
  }
  return row
}

//----------------------------------------------------------------------------------------------
//  timeControlText — chess.com's time_control in the usual minutes + increment form
//  Params:  time_control — e.g. '180', '180+2', '30' or (daily) '1/86400'
//  Returns: e.g. '3+0', '3+2', '30s+0' or '1 day'
//----------------------------------------------------------------------------------------------
function timeControlText(time_control: string): string {
  if (time_control.includes('/')) {
    const days = Math.round(Number(time_control.split('/')[1]) / SECONDS_PER_DAY)
    const dailyText = days === 1 ? '1 day' : `${days} days`
    return dailyText
  }
  const [base, increment = '0'] = time_control.split('+')
  const baseSeconds = Number(base)
  const baseText = baseSeconds >= SECONDS_PER_MINUTE ? String(baseSeconds / SECONDS_PER_MINUTE) : `${baseSeconds}s`
  const text = `${baseText}+${increment}`
  return text
}

//----------------------------------------------------------------------------------------------
//  resultBadge — the player's own result as a Win / Draw / Loss badge
//  Params:  result — chess.com's result code for the player's side
//  Returns: the badge text and colour
//----------------------------------------------------------------------------------------------
function resultBadge(result: string): ListRowResult {
  let badge: ListRowResult
  if (result === 'win') badge = { text: 'Win', color: SCORE_COLOR_GOOD }
  else if (DRAW_RESULTS.includes(result)) badge = { text: 'Draw', color: SCORE_COLOR_FAIR }
  else badge = { text: 'Loss', color: SCORE_COLOR_POOR }
  return badge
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
