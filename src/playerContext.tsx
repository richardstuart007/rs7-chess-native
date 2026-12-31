//==============================================================================================
//  1) DESCRIPTION
//    PlayerProvider / usePlayers — the players held on the phone and the active one, shared by
//    every screen, plus the four chess.com downloads the screens ask for.
//
//    PlayerProvider parameters:
//      children — the app's navigator
//
//    usePlayers returns:
//      players        — every player on the phone (A–Z), with the months held
//      activeUsername — the active player, or null when there is none
//      isLoaded       — false until the held players and the remembered choice have been read
//      choosePlayer   — makes a held player active (remembered across restarts)
//      reloadPlayers  — re-reads the held players
//      addPlayer      — K1: checks a username with chess.com, downloads its archive list and
//                       newest month, makes it active
//      downloadMonth  — K3: downloads one month not yet on the phone
//      refreshPlayer  — K5: the archive list again, then every held month not yet finished, and
//                       the newest month if it is not held
//      downloadHistory — every month not on the phone from a date on, for one or more players
//      isPreparingPositions — true while new games' positions are being recorded
//      syncedAt       — when the web exported the games of the last sync (ms), or null
//      isSyncing      — true while a sync runs: no download may start
//      syncWithWeb    — copies the web's rows from R2, then restarts the app (snapshotStore.ts)
//
//  2) NOTES
//    Requests run one at a time, as chess.com asks. If the remembered player is no longer held,
//    the active player falls back to the first held player, else null. Copied from
//    rs7-bridgequiz-native's questionSetContext.tsx; the download steps live here (not in a
//    screen, as in bridgequiz's sets.tsx) because both screens use them.
//
//    The positions of new games are recorded in the background (buildPositionTree_Player), at the
//    start and after each download: games already recorded are skipped. Closing the app part-way
//    keeps the games done; the next start carries on. A database failure ends the run until the
//    next start or download.
//
//  3) CHANGE HISTORY
//    2026-12-24 — new: chess.com download (PLAN_chesscom-download)
//    2026-12-30 — downloadHistory, missingMonths; months already on the phone are written to
//                 tgd_gamesdecon at the start (PLAN_games-analysis-app T2, T6)
//    2026-12-31 — records the games' positions; isPreparingPositions (PLAN_games-analysis-app X3)
//    2026-12-31 — no month before DEFAULT_DATE_FROM_Player is downloaded (PLAN_games-analysis-app Z6)
//    2026-12-31 — syncedAt; months a sync covers are not missing
//                 (PLAN_games-analysis-app Z4)
//    2027-01-01 — syncWithWeb, isSyncing (PLAN_games-analysis-app Z13)
//==============================================================================================

import { reloadAppAsync } from 'expo'
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'

import { buildPositionTree_Player } from '@/buildPositionTree_Player'
import { fetchArchivesText, fetchMonthText } from '@/chesscomRemote'
import { DEFAULT_DATE_FROM_Player } from '@/constants'
import { checkArchives, type CheckResult } from '@/gameCheck'
import {
  deconstructHeldMonths,
  isMonthFinished,
  loadHeldPlayers,
  markMonthChecked,
  readActiveUsername,
  readArchiveMonths,
  readMonthEntry,
  readSynced,
  saveArchives,
  saveMonth,
  writeActiveUsername,
  type Synced
} from '@/gameStore'
import { saveDownloadedSnapshot } from '@/snapshotStore'
import type { HeldPlayer } from '@/types'

type PlayerContextValue = {
  players: HeldPlayer[]
  activeUsername: string | null
  isLoaded: boolean
  choosePlayer: (username: string) => Promise<void>
  reloadPlayers: () => void
  addPlayer: (typedName: string) => Promise<CheckResult<string>>
  downloadMonth: (username: string, monthKey: string) => Promise<CheckResult<null>>
  refreshPlayer: (username: string) => Promise<CheckResult<null>>
  downloadHistory: (
    usernames: string[],
    dateFrom: string,
    onProgress: (done: number, total: number) => void
  ) => Promise<CheckResult<null>>
  isPreparingPositions: boolean
  syncedAt: number | null
  isSyncing: boolean
  syncWithWeb: (onProgress: (text: string) => void) => Promise<CheckResult<null>>
}

const PlayerContext = createContext<PlayerContextValue | null>(null)

type Props = {
  children: ReactNode
}

export function PlayerProvider(props: Props) {
  const { children } = props

  const [players, setPlayers] = useState<HeldPlayer[]>([])
  const [savedUsername, setSavedUsername] = useState<string | null>(null)
  const [isLoaded, setIsLoaded] = useState(false)
  const [isPreparingPositions, setIsPreparingPositions] = useState(false)
  const [synced, setSynced] = useState<Synced | null>(null)
  const [isSyncing, setIsSyncing] = useState(false)

  const isBuildingRef = useRef(false)
  const isBuildWantedRef = useRef(false)

  useEffect(() => {
    async function load() {
      const heldSynced = await readSynced()
      const heldPlayers = loadHeldPlayers(heldSynced)
      const username = await readActiveUsername()
      for (const player of heldPlayers) await deconstructHeldMonths(player)
      setSynced(heldSynced)
      setPlayers(heldPlayers)
      setSavedUsername(username)
      setIsLoaded(true)
    }
    load()
  }, [])

  //
  //  The held games change at the start and after each download: record the new games' positions
  //
  useEffect(() => {
    if (isLoaded) buildPositions()
  }, [isLoaded, players])

  //----------------------------------------------------------------------------------------------
  //  buildPositions — records the positions of every game not yet done; asked for again while
  //  running, it goes round once more at the end
  //----------------------------------------------------------------------------------------------
  async function buildPositions(): Promise<void> {
    isBuildWantedRef.current = true
    if (isBuildingRef.current) return
    isBuildingRef.current = true
    setIsPreparingPositions(true)
    while (isBuildWantedRef.current) {
      isBuildWantedRef.current = false
      await buildPositionTree_Player()
    }
    isBuildingRef.current = false
    setIsPreparingPositions(false)
  }

  //----------------------------------------------------------------------------------------------
  //  choosePlayer — makes a held player active and remembers it
  //  Params:  username — the player
  //----------------------------------------------------------------------------------------------
  async function choosePlayer(username: string): Promise<void> {
    setSavedUsername(username)
    await writeActiveUsername(username)
  }

  //----------------------------------------------------------------------------------------------
  //  reloadPlayers — re-reads the held players (after a download)
  //----------------------------------------------------------------------------------------------
  function reloadPlayers(): void {
    const heldPlayers = loadHeldPlayers(synced)
    setPlayers(heldPlayers)
  }

  //----------------------------------------------------------------------------------------------
  //  addPlayer — checks a typed username with chess.com, stores its archive list and newest
  //  month, and makes it the active player
  //  Params:  typedName — the name as typed
  //  Returns: the username (lower case), or a readable error (a player with no games: nothing
  //           stored)
  //----------------------------------------------------------------------------------------------
  async function addPlayer(typedName: string): Promise<CheckResult<string>> {
    const username = typedName.trim().toLowerCase()
    if (username === '') {
      const result: CheckResult<string> = { ok: false, error: 'Type a chess.com username.' }
      return result
    }
    const fetched = await fetchArchivesText(username)
    if (!fetched.ok) return fetched
    const newestMonth = newestMonthOrError(username, fetched.data)
    if (!newestMonth.ok) return newestMonth
    const saved = await saveArchives(username, fetched.data)
    if (!saved.ok) return saved
    const downloaded = await downloadMonth(username, newestMonth.data)
    if (!downloaded.ok) return downloaded
    await choosePlayer(username)
    const result: CheckResult<string> = { ok: true, data: username }
    return result
  }

  //----------------------------------------------------------------------------------------------
  //  downloadMonth — downloads one month and stores it (K3)
  //  Params:  username — the player
  //           monthKey — 'YYYY-MM'
  //  Returns: ok, or a readable error
  //----------------------------------------------------------------------------------------------
  async function downloadMonth(username: string, monthKey: string): Promise<CheckResult<null>> {
    const result = await fetchAndStoreMonth(username, monthKey, null)
    reloadPlayers()
    return result
  }

  //----------------------------------------------------------------------------------------------
  //  refreshPlayer — K5: the archive list again, then each held month not yet finished (with its
  //  ETag) and the newest month if it is not held; one request at a time
  //  Params:  username — the player
  //  Returns: ok, or the first readable error
  //----------------------------------------------------------------------------------------------
  async function refreshPlayer(username: string): Promise<CheckResult<null>> {
    const fetched = await fetchArchivesText(username)
    if (!fetched.ok) return fetched
    const saved = await saveArchives(username, fetched.data)
    if (!saved.ok) return saved
    const heldMonths = players.find(player => player.username === username)?.months ?? []
    const newestMonth = saved.data[saved.data.length - 1]
    const monthsToCheck = monthsToRefresh(heldMonths, newestMonth)
    for (const monthKey of monthsToCheck) {
      const entry = await readMonthEntry(username, monthKey)
      if (isMonthFinished(monthKey, entry)) continue
      const stored = await fetchAndStoreMonth(username, monthKey, entry?.etag ?? null)
      if (!stored.ok) {
        reloadPlayers()
        return stored
      }
    }
    reloadPlayers()
    const result: CheckResult<null> = { ok: true, data: null }
    return result
  }

  //----------------------------------------------------------------------------------------------
  //  downloadHistory — downloads every month not on the phone, newest first, one at a time, so
  //  an interrupted run keeps the months nearest today and carries on from there next time
  //  Params:  usernames  — the players
  //           dateFrom   — 'YYYY-MM-DD'; the month it is in is included
  //           onProgress — called before each month with the months done and the total
  //  Returns: ok, or the first readable error (the months already downloaded are kept)
  //----------------------------------------------------------------------------------------------
  async function downloadHistory(
    usernames: string[],
    dateFrom: string,
    onProgress: (done: number, total: number) => void
  ): Promise<CheckResult<null>> {
    const wanted: { username: string; monthKey: string }[] = []
    for (const username of usernames) {
      const monthKeys = await missingMonths(players, username, dateFrom)
      wanted.push(...monthKeys.reverse().map(monthKey => ({ username, monthKey })))
    }
    for (const [done, { username, monthKey }] of wanted.entries()) {
      onProgress(done, wanted.length)
      const stored = await fetchAndStoreMonth(username, monthKey, null)
      if (!stored.ok) {
        reloadPlayers()
        return stored
      }
    }
    reloadPlayers()
    const result: CheckResult<null> = { ok: true, data: null }
    return result
  }

  //----------------------------------------------------------------------------------------------
  //  syncWithWeb — makes the tablet's games, positions and analysis the web's, then restarts the app
  //  Params:  onProgress — called with a text for the user as it goes on
  //  Returns: a readable error; when it worked the app restarts instead
  //----------------------------------------------------------------------------------------------
  async function syncWithWeb(onProgress: (text: string) => void): Promise<CheckResult<null>> {
    setIsSyncing(true)
    const result = await saveDownloadedSnapshot(onProgress)
    if (result.ok) await reloadAppAsync('Synced with the web')
    setIsSyncing(false)
    return result
  }

  const syncedAt = synced?.at ?? null
  const activeUsername = resolveActiveUsername(players, savedUsername)
  const value: PlayerContextValue = {
    players,
    activeUsername,
    isLoaded,
    choosePlayer,
    reloadPlayers,
    addPlayer,
    downloadMonth,
    refreshPlayer,
    downloadHistory,
    isPreparingPositions,
    syncedAt,
    isSyncing,
    syncWithWeb
  }

  return <PlayerContext.Provider value={value}>{children}</PlayerContext.Provider>
}

//----------------------------------------------------------------------------------
//  usePlayers — the shared player state
//  Returns: see the file header; throws if used outside PlayerProvider
//----------------------------------------------------------------------------------
export function usePlayers(): PlayerContextValue {
  const value = useContext(PlayerContext)
  if (value === null) throw new Error('usePlayers must be used inside PlayerProvider')
  return value
}

//----------------------------------------------------------------------------------
//  missingMonths — the months chess.com has for a player that are not on the phone. The web has every
//  game of the months before a sync's newest one, so those are not missing
//  Params:  players  — the held players
//           username — the player
//           dateFrom — 'YYYY-MM-DD'; earlier months are left out, as are any before
//                      DEFAULT_DATE_FROM_Player
//  Returns: the month keys, oldest first
//----------------------------------------------------------------------------------
export async function missingMonths(players: HeldPlayer[], username: string, dateFrom: string): Promise<string[]> {
  const archiveMonths = await readArchiveMonths(username)
  const player = players.find(held => held.username === username)
  const heldMonths = player?.months ?? []
  const syncedMonth = player?.synced?.month ?? ''
  const earliestDate = dateFrom > DEFAULT_DATE_FROM_Player ? dateFrom : DEFAULT_DATE_FROM_Player
  const earliestMonth = earliestDate.slice(0, 7)
  const firstMonth = syncedMonth > earliestMonth ? syncedMonth : earliestMonth
  const monthKeys = archiveMonths.filter(monthKey => monthKey >= firstMonth && !heldMonths.includes(monthKey))
  return monthKeys
}

//----------------------------------------------------------------------------------
//  newestMonthOrError — the newest month of a fetched archive list (K2), checked
//  Params:  username — the player, for the message
//           text     — the archive list's response text
//  Returns: the newest month key, or a readable error (bad list, or no games at all)
//----------------------------------------------------------------------------------
function newestMonthOrError(username: string, text: string): CheckResult<string> {
  const checked = checkArchives(text)
  if (!checked.ok) return checked
  const newestMonth = checked.data[checked.data.length - 1]
  const result: CheckResult<string> =
    newestMonth === undefined
      ? { ok: false, error: `${username} has no games on chess.com yet.` }
      : { ok: true, data: newestMonth }
  return result
}

//----------------------------------------------------------------------------------
//  fetchAndStoreMonth — one month from chess.com: stored when changed, marked checked when
//  chess.com says it is unchanged (304)
//  Params:  username — the player
//           monthKey — 'YYYY-MM'
//           etag     — the ETag of the phone copy, or null
//  Returns: ok, or a readable error
//----------------------------------------------------------------------------------
async function fetchAndStoreMonth(username: string, monthKey: string, etag: string | null): Promise<CheckResult<null>> {
  const fetched = await fetchMonthText(username, monthKey, etag)
  if (!fetched.ok) return fetched
  if (fetched.data.isChanged) {
    const saved = await saveMonth(username, monthKey, fetched.data.text, fetched.data.etag)
    if (!saved.ok) return saved
  } else {
    await markMonthChecked(username, monthKey)
  }
  const result: CheckResult<null> = { ok: true, data: null }
  return result
}

//----------------------------------------------------------------------------------
//  monthsToRefresh — the months Refresh looks at: every held month, plus the newest month
//  when it is not held
//  Params:  heldMonths  — the month keys on the phone
//           newestMonth — the archive list's newest month, or undefined when it has none
//  Returns: the month keys, oldest first
//----------------------------------------------------------------------------------
function monthsToRefresh(heldMonths: string[], newestMonth: string | undefined): string[] {
  const isNewestHeld = newestMonth === undefined || heldMonths.includes(newestMonth)
  const months = isNewestHeld ? [...heldMonths] : [...heldMonths, newestMonth]
  months.sort()
  return months
}

//----------------------------------------------------------------------------------
//  resolveActiveUsername — the player to show for a remembered username
//  Params:  players       — the held players
//           savedUsername — the remembered username, or null
//  Returns: that player if held; else the first held player; else null
//----------------------------------------------------------------------------------
function resolveActiveUsername(players: HeldPlayer[], savedUsername: string | null): string | null {
  const isSavedHeld = players.some(player => player.username === savedUsername)
  const activeUsername = isSavedHeld ? savedUsername : (players[0]?.username ?? null)
  return activeUsername
}
