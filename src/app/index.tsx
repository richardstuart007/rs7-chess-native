//==============================================================================================
//  1) DESCRIPTION
//    GamesScreen — the app's home screen: the player shown in a MyBlueBox (tap → Player screen); a
//    line with the date of the web's data or the months on the tablet, the Openings and Rating Graph
//    buttons, the history button (only while older months are missing), Sync (the Sync screen) and
//    Refresh; then GameList, every game that matches the filters.
//    At the bottom the installed app version and links to the engine compare and the engine test.
//    An update banner is at the top when a newer live release exists.
//
//  2) NOTES
//    No player yet → the Player screen opens in place of this one. Everything here is for the
//    player in the blue box. Refresh follows K5
//    (months that can still change, and the newest). The history button downloads every month from
//    the From date on that is not on the tablet, newest first; if it is interrupted, the months
//    fetched are kept and it carries on from there. Games whose rules are not 'chess' are not
//    kept (K6). Tapping a game opens Game review for it. "Preparing positions" shows while new
//    games' positions are being recorded (playerContext); the app can be used meanwhile.
//
//    The update check is made once, when the app opens, in the live Android app only (not the test
//    build); with no internet there is simply no banner.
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
//    2026-12-30 — GameList (all games, in pages, with filters) in place of the month bar and
//                 rows; the history and Rating Graph buttons (PLAN_games-analysis-app T5–T7)
//    2026-12-31 — buttons work on the first tap while the keyboard is open
//                 (PLAN_games-analysis-app U4)
//    2026-12-31 — the Openings button; GameList without its players (PLAN_games-analysis-app V, W)
//    2026-12-31 — "Preparing positions" line (PLAN_games-analysis-app X3)
//    2026-12-31 — the time of the last sync (PLAN_games-analysis-app Z4)
//    2027-01-01 — the Sync button (PLAN_games-analysis-app Z13)
//==============================================================================================

import { router } from 'expo-router'
import { useEffect, useMemo, useState } from 'react'
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native'
import { appVersion, isNewerVersion, latestReleaseVersion } from 'rs7-shared-native/appVersion'
import MyBlueBox from 'rs7-shared-native/MyBlueBox'
import MyScreenScroll from 'rs7-shared-native/MyScreenScroll'
import MyUpdateBanner from 'rs7-shared-native/MyUpdateBanner'

import AppButton from '@/components/AppButton'
import GameList from '@/components/GameList'
import { APP_FONTS, DEFAULT_DATE_FROM_Player, GITHUB_LATEST_RELEASE_URL, PREPARING_POSITIONS_TEXT, SET_BUTTON_COLOR, TEST_BUILD } from '@/constants'
import { useGlobalFilter } from '@/globalFilterContext'
import { missingMonths, usePlayers } from '@/playerContext'
import { syncedText } from '@/syncedText'
import type { table_GamesDeconRow } from '@/types'

export default function GamesScreen() {
  const [missingCount, setMissingCount] = useState(0)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const [historyText, setHistoryText] = useState<string | null>(null)
  const [refreshNonce, setRefreshNonce] = useState(0)
  const [message, setMessage] = useState('')
  const [latestVersion, setLatestVersion] = useState<string | null>(null)

  const { players, activeUsername, isLoaded, refreshPlayer, downloadHistory, isPreparingPositions, syncedAt, isSyncing } = usePlayers()
  const [playerFilter] = useGlobalFilter('player')
  const [rawDateFromFilter] = useGlobalFilter('dateFrom')
  const dateFromFilter = rawDateFromFilter || DEFAULT_DATE_FROM_Player

  const usernames = useMemo(() => players.map(player => player.username), [players])
  const shownUsernames = useMemo(() => (playerFilter ? [playerFilter] : usernames), [playerFilter, usernames])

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

  //
  //  How many older months the history button would download
  //
  useEffect(() => {
    let cancelled = false

    async function countMissing() {
      let count = 0
      for (const username of shownUsernames) {
        const monthKeys = await missingMonths(players, username, dateFromFilter)
        count += monthKeys.length
      }
      if (!cancelled) setMissingCount(count)
    }
    countMissing()
    return () => {
      cancelled = true
    }
  }, [players, shownUsernames, dateFromFilter])

  //
  //  A download changes the months held, so the list is read again
  //
  useEffect(() => {
    setRefreshNonce(nonce => nonce + 1)
  }, [players])

  //----------------------------------------------------------------------------------------------
  //  handleRefresh — K5 for each player shown; stops at the first error
  //----------------------------------------------------------------------------------------------
  async function handleRefresh(): Promise<void> {
    setIsRefreshing(true)
    setMessage('')
    for (const username of shownUsernames) {
      const refreshed = await refreshPlayer(username)
      if (!refreshed.ok) {
        setMessage(refreshed.error)
        break
      }
    }
    setIsRefreshing(false)
  }

  //----------------------------------------------------------------------------------------------
  //  handleHistory — downloads the older months of each player shown, with progress
  //----------------------------------------------------------------------------------------------
  async function handleHistory(): Promise<void> {
    setMessage('')
    const downloaded = await downloadHistory(shownUsernames, dateFromFilter, showHistoryProgress)
    setHistoryText(null)
    if (!downloaded.ok) setMessage(`${downloaded.error} The months already downloaded are kept.`)
  }

  //----------------------------------------------------------------------------------------------
  //  showHistoryProgress — the history button's text while it runs
  //  Params:  done  — months downloaded
  //           total — months to download
  //----------------------------------------------------------------------------------------------
  function showHistoryProgress(done: number, total: number): void {
    setHistoryText(`Downloading ${done + 1} of ${total}…`)
  }

  //----------------------------------------------------------------------------------------------
  //  openPlayers — opens the Player screen
  //----------------------------------------------------------------------------------------------
  function openPlayers(): void {
    router.push('/players')
  }

  //----------------------------------------------------------------------------------------------
  //  openGame — opens Game review for a game
  //  Params:  row — the game
  //----------------------------------------------------------------------------------------------
  function openGame({ gd_gdid }: table_GamesDeconRow): void {
    router.push({ pathname: '/game', params: { gdid: String(gd_gdid) } })
  }

  //----------------------------------------------------------------------------------------------
  //  openOpenings — opens the Openings screen
  //----------------------------------------------------------------------------------------------
  function openOpenings(): void {
    router.push('/openings')
  }

  //----------------------------------------------------------------------------------------------
  //  openGraph — opens the Rating Graph
  //----------------------------------------------------------------------------------------------
  function openGraph(): void {
    router.push('/graph')
  }

  //----------------------------------------------------------------------------------------------
  //  openSync — opens the Sync screen
  //----------------------------------------------------------------------------------------------
  function openSync(): void {
    router.push('/sync')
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

  const playerTitle = playerFilter || 'All'
  const heldCount = players.filter(player => shownUsernames.includes(player.username)).reduce((sum, player) => sum + player.months.length, 0)
  const statusText = syncedAt === null ? `${monthsText(heldCount)} downloaded` : syncedText(syncedAt)
  const isDownloadingHistory = historyText !== null
  const isBusy = isRefreshing || isDownloadingHistory || isSyncing
  const refreshLabel = isRefreshing ? 'Downloading…' : 'Refresh'
  const historyLabel = historyText ?? `Download ${olderMonthsText(missingCount)}`
  const showHistory = missingCount > 0 || isDownloadingHistory
  const showGames = usernames.length > 0
  const showMessage = message !== ''
  const installedVersion = appVersion()
  const versionText = `Version ${installedVersion}`
  const bannerVersion = latestVersion ?? ''
  const showUpdateBanner = latestVersion !== null && isNewerVersion(latestVersion, installedVersion)

  return (
    <MyScreenScroll keyboardShouldPersistTaps='handled'>
      {showUpdateBanner && <MyUpdateBanner latestVersion={bannerVersion} onPress={openUpdate} />}
      <Pressable onPress={openPlayers} accessibilityRole='button'>
        <MyBlueBox label='Player:' title={playerTitle} buttonLabel='Change' />
      </Pressable>

      <View style={styles.statusRow}>
        <Text style={styles.status}>{statusText}</Text>
        <AppButton label='Openings' onPress={openOpenings} />
        <AppButton label='Rating Graph' onPress={openGraph} />
        {showHistory && <AppButton label={historyLabel} onPress={handleHistory} disabled={isBusy} />}
        <AppButton label='Sync' onPress={openSync} disabled={isBusy} />
        <AppButton label={refreshLabel} onPress={handleRefresh} disabled={isBusy} />
      </View>
      {isPreparingPositions && <Text style={styles.note}>{PREPARING_POSITIONS_TEXT}</Text>}
      {showMessage && <Text style={styles.message}>{message}</Text>}

      {showGames && <GameList onSelectGame={openGame} refreshNonce={refreshNonce} />}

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
//  monthsText — a number of months
//  Params:  count — how many
//  Returns: e.g. '1 month' or '36 months'
//----------------------------------------------------------------------------------------------
function monthsText(count: number): string {
  const text = count === 1 ? '1 month' : `${count} months`
  return text
}

//----------------------------------------------------------------------------------------------
//  olderMonthsText — a number of older months
//  Params:  count — how many
//  Returns: e.g. '1 older month' or '35 older months'
//----------------------------------------------------------------------------------------------
function olderMonthsText(count: number): string {
  const text = count === 1 ? '1 older month' : `${count} older months`
  return text
}

const styles = StyleSheet.create({
  statusRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  status: { flexGrow: 1, fontFamily: APP_FONTS.regular, fontSize: 14, color: '#000000' },
  message: { fontFamily: APP_FONTS.bold, fontSize: 14, color: '#000000' },
  note: { fontFamily: APP_FONTS.regular, fontSize: 14, color: '#000000' },
  footer: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
  links: { flexDirection: 'row', gap: 16 },
  link: { fontFamily: APP_FONTS.bold, fontSize: 14, color: SET_BUTTON_COLOR }
})
