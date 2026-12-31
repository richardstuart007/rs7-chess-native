//==============================================================================================
//  1) DESCRIPTION
//    gameStore — the chess.com games held on the phone, and which player is active.
//
//    Exports:
//      loadHeldPlayers   — every player on the phone, with the months held
//      saveArchives      — checks and stores a player's archive list
//      readArchiveMonths — the months a player's stored archive list names
//      saveMonth         — checks and stores one month, notes its ETag and download time, and
//                          writes its games to tgd_gamesdecon
//      deconstructHeldMonths — writes months already on the phone to tgd_gamesdecon
//      markMonthChecked  — notes that chess.com said a month is unchanged (304)
//      readMonth         — one stored month's games
//      readMonthEntry    — one month's index.json entry (ETag, downloaded at)
//      isMonthFinished   — whether a stored month can never change again (K5)
//      readActiveUsername / writeActiveUsername — the active player, remembered across restarts
//      readAnalysisChoices / writeAnalysisChoice — the Game Analysis Depth and Threads last chosen
//      readDatabaseName  — the database file in use
//      readSynced        — the sync that made it, or null
//      writeSyncedDatabase — switches to the file a sync made
//
//  2) NOTES
//    K4: a folder per player, games/<username>/, holding archives.json (the archive list as
//    received), one file per month <YYYY>-<MM>.json (the month exactly as chess.com sent it, D3)
//    and index.json (MonthIndex). The active player and the analysis choices live in
//    rs7_ch_settings.json; each writer changes only its own field. A stored file
//    that no longer passes the check is treated as not held. Nothing here throws: failures are
//    logged and come back as empty / null / { ok: false }. Copied from rs7-bridgequiz-native's
//    questionSetStore.ts.
//
//  3) CHANGE HISTORY
//    2026-12-24 — new: chess.com download (PLAN_chesscom-download)
//    2026-12-26 — rs7_ch_settings.json also holds analysis_depth / analysis_threads;
//                 writeActiveUsername keeps the other settings (PLAN_analysis-board T1)
//    2026-12-30 — a month's games also go to tgd_gamesdecon (saveMonth, deconstructHeldMonths);
//                 findGame (PLAN_games-analysis-app T2)
//    2026-12-31 — a month notes which database its games were written to, so a new database gets
//                 them all again; months before DEFAULT_DATE_FROM_Player are left out; findGame
//                 removed, a game is read from tgd_gamesdecon (PLAN_games-analysis-app Z)
//    2026-12-31 — the settings also hold the database in use and its sync; a synced
//                 player is held without month files (PLAN_games-analysis-app Z4)
//==============================================================================================

import { Directory, File, Paths } from 'expo-file-system'
import { write_logging } from 'rs7-shared-native/write_logging'

import {
  ANALYSIS_DEPTH_CHOICES,
  ANALYSIS_THREADS,
  ANALYSIS_THREADS_CHOICES,
  DATABASE_NAME,
  DATABASE_NAME_ALTERNATE,
  DEFAULT_DATE_FROM_Player,
  STOCKFISH_REANALYZE_DEFAULT_DEPTH
} from '@/constants'
import { deconstructGames_Player } from '@/deconstructGames_Player'
import { checkArchives, checkMonth, type CheckResult } from '@/gameCheck'
import type { ChesscomGame, HeldPlayer, MonthIndex, MonthIndexEntry } from '@/types'

const GAMES_FOLDER = 'games'
const ARCHIVES_FILENAME = 'archives.json'
const INDEX_FILENAME = 'index.json'
const SETTINGS_FILENAME = 'rs7_ch_settings.json'
const MONTH_FILENAME = /^\d{4}-\d{2}\.json$/
const SAFE_USERNAME = /^[a-z0-9_-]+$/

//
//  rs7_ch_settings.json: the active player, and the Game Analysis Depth and Threads last chosen
//  (PLAN_analysis-board T1); the database file in use and, when a sync
//  made it, when the web exported its rows (ms) and each player's newest month in it
//
export type Synced = { at: number; months: Record<string, string> }
type Settings = {
  active_username: string
  analysis_depth: number
  analysis_threads: number
  database_name: string
  synced: Synced
}

//----------------------------------------------------------------------------------
//  loadHeldPlayers — every player on the phone
//  Params:  synced — the sync that made the database in use (readSynced), or null
//  Returns: the players (A–Z), each with the month keys held (oldest first); a player whose games
//           all came from the sync has none
//----------------------------------------------------------------------------------
export function loadHeldPlayers(synced: Synced | null): HeldPlayer[] {
  const players: HeldPlayer[] = []
  const syncedMonths = synced?.months ?? {}
  try {
    const folder = gamesFolder()
    if (folder.exists) {
      for (const entry of folder.list()) {
        if (!(entry instanceof Directory) || !SAFE_USERNAME.test(entry.name)) continue
        const months = entry
          .list()
          .filter(file => file instanceof File && MONTH_FILENAME.test(file.name))
          .map(file => file.name.replace('.json', ''))
          .sort()
        players.push({ username: entry.name, months, synced: null })
      }
    }
  } catch (error) {
    write_logging({
      lg_caller: 'gameStore',
      lg_functionname: 'loadHeldPlayers',
      lg_msg: 'Players on the phone not read: ' + (error as Error).message,
      lg_severity: 'E'
    })
  }
  for (const [username, month] of Object.entries(syncedMonths)) {
    const playerSynced = { at: synced?.at ?? 0, month }
    const held = players.find(player => player.username === username)
    if (held === undefined) players.push({ username, months: [], synced: playerSynced })
    else held.synced = playerSynced
  }
  players.sort((a, b) => a.username.localeCompare(b.username))
  return players
}

//----------------------------------------------------------------------------------
//  saveArchives — checks a player's archive list and stores it
//  Params:  username — the player (lower case)
//           text     — the response text
//  Returns: the month keys (oldest first), or a readable error (nothing stored on error)
//----------------------------------------------------------------------------------
export async function saveArchives(username: string, text: string): Promise<CheckResult<string[]>> {
  const checked = checkArchives(text)
  if (!checked.ok) return checked
  const saved = await writePlayerFile(username, ARCHIVES_FILENAME, text)
  if (!saved.ok) return saved
  return checked
}

//----------------------------------------------------------------------------------
//  readArchiveMonths — the months a player's stored archive list names
//  Params:  username — the player
//  Returns: the month keys (oldest first); [] when none is stored or it can't be read
//----------------------------------------------------------------------------------
export async function readArchiveMonths(username: string): Promise<string[]> {
  const text = await readPlayerFile(username, ARCHIVES_FILENAME)
  const checked = text === null ? null : checkArchives(text)
  const monthKeys = checked !== null && checked.ok ? checked.data : []
  return monthKeys
}

//----------------------------------------------------------------------------------
//  saveMonth — checks one month and stores it, noting its ETag and the download time
//  Params:  username — the player
//           monthKey — 'YYYY-MM'
//           text     — the response text
//           etag     — the response's ETag, or null
//  Returns: the month's games, or a readable error (nothing stored on error)
//----------------------------------------------------------------------------------
export async function saveMonth(
  username: string,
  monthKey: string,
  text: string,
  etag: string | null
): Promise<CheckResult<ChesscomGame[]>> {
  const checked = checkMonth(text)
  if (!checked.ok) return checked
  const saved = await writePlayerFile(username, `${monthKey}.json`, text)
  if (!saved.ok) return saved
  const { ok } = await deconstructGames_Player(username, checked.data)
  const deconstructed_in = ok ? DATABASE_NAME : undefined
  await writeMonthEntry(username, monthKey, { etag, downloaded_at: Date.now(), deconstructed_in })
  return checked
}

//----------------------------------------------------------------------------------
//  deconstructHeldMonths — writes a player's months already on the phone to tgd_gamesdecon,
//  once each; a month the database failed on is tried again next time
//  Params:  player — the player, with the months held
//----------------------------------------------------------------------------------
export async function deconstructHeldMonths({ username, months }: HeldPlayer): Promise<void> {
  const index = await readIndex(username)
  const firstMonth = DEFAULT_DATE_FROM_Player.slice(0, 7)
  for (const monthKey of months) {
    const entry = index[monthKey] ?? { etag: null, downloaded_at: 0 }
    if (monthKey < firstMonth || entry.deconstructed_in === DATABASE_NAME) continue
    const games = await readMonth(username, monthKey)
    if (games === null) continue
    const { ok } = await deconstructGames_Player(username, games)
    if (ok) await writeMonthEntry(username, monthKey, { ...entry, deconstructed_in: DATABASE_NAME })
  }
}

//----------------------------------------------------------------------------------
//  markMonthChecked — chess.com said the month is unchanged: keep the ETag, note the time
//  Params:  username — the player
//           monthKey — 'YYYY-MM'
//----------------------------------------------------------------------------------
export async function markMonthChecked(username: string, monthKey: string): Promise<void> {
  const entry = await readMonthEntry(username, monthKey)
  const held = entry ?? { etag: null }
  await writeMonthEntry(username, monthKey, { ...held, downloaded_at: Date.now() })
}

//----------------------------------------------------------------------------------
//  readMonth — one stored month's games
//  Params:  username — the player
//           monthKey — 'YYYY-MM'
//  Returns: the games, or null when the month is not on the phone (or fails the check)
//----------------------------------------------------------------------------------
export async function readMonth(username: string, monthKey: string): Promise<ChesscomGame[] | null> {
  const text = await readPlayerFile(username, `${monthKey}.json`)
  const checked = text === null ? null : checkMonth(text)
  const games = checked !== null && checked.ok ? checked.data : null
  return games
}

//----------------------------------------------------------------------------------
//  readMonthEntry — one month's index.json entry
//  Params:  username — the player
//           monthKey — 'YYYY-MM'
//  Returns: the entry, or null when there is none
//----------------------------------------------------------------------------------
export async function readMonthEntry(username: string, monthKey: string): Promise<MonthIndexEntry | null> {
  const index = await readIndex(username)
  const entry = index[monthKey] ?? null
  return entry
}

//----------------------------------------------------------------------------------
//  isMonthFinished — K5: a month can never change again once it was downloaded (or confirmed
//  unchanged) after the month ended; months are calendar months in UTC, as chess.com's are
//  Params:  monthKey — 'YYYY-MM'
//           entry    — its index.json entry, or null
//  Returns: true when the stored copy is final
//----------------------------------------------------------------------------------
export function isMonthFinished(monthKey: string, entry: MonthIndexEntry | null): boolean {
  if (entry === null) return false
  const [year, month] = monthKey.split('-').map(Number)
  const nextMonthStart = Date.UTC(year, month, 1)
  const isFinished = entry.downloaded_at >= nextMonthStart
  return isFinished
}

//----------------------------------------------------------------------------------
//  readActiveUsername — the active player, as last chosen
//  Returns: the username, or null when none is saved or it can't be read
//----------------------------------------------------------------------------------
export async function readActiveUsername(): Promise<string | null> {
  const settings = await readSettings()
  const active_username = typeof settings.active_username === 'string' ? settings.active_username : null
  return active_username
}

//----------------------------------------------------------------------------------
//  writeActiveUsername — remembers the active player (the other settings are kept)
//  Params:  active_username — the username
//----------------------------------------------------------------------------------
export async function writeActiveUsername(active_username: string): Promise<void> {
  await writeSettings({ active_username })
}

//----------------------------------------------------------------------------------
//  readAnalysisChoices — the Game Analysis Depth and Threads last chosen
//  Returns: analysis_depth / analysis_threads; a value never chosen (or no longer one of the
//           buttons) is its default, STOCKFISH_REANALYZE_DEFAULT_DEPTH / ANALYSIS_THREADS
//----------------------------------------------------------------------------------
export async function readAnalysisChoices(): Promise<{ analysis_depth: number; analysis_threads: number }> {
  const settings = await readSettings()
  const depthChoices: readonly number[] = ANALYSIS_DEPTH_CHOICES
  const threadsChoices: readonly number[] = ANALYSIS_THREADS_CHOICES
  const isDepthKnown = typeof settings.analysis_depth === 'number' && depthChoices.includes(settings.analysis_depth)
  const isThreadsKnown = typeof settings.analysis_threads === 'number' && threadsChoices.includes(settings.analysis_threads)
  const choices = {
    analysis_depth: isDepthKnown ? (settings.analysis_depth as number) : STOCKFISH_REANALYZE_DEFAULT_DEPTH,
    analysis_threads: isThreadsKnown ? (settings.analysis_threads as number) : ANALYSIS_THREADS
  }
  return choices
}

//----------------------------------------------------------------------------------
//  writeAnalysisChoice — remembers a Game Analysis Depth or Threads (the other settings are kept)
//  Params:  choice — { analysis_depth } or { analysis_threads }
//----------------------------------------------------------------------------------
export async function writeAnalysisChoice(choice: { analysis_depth: number } | { analysis_threads: number }): Promise<void> {
  await writeSettings(choice)
}

//----------------------------------------------------------------------------------
//  readDatabaseName — the database file in use
//  Returns: the one the last sync made, or DATABASE_NAME; a file of an earlier DATABASE_NAME is
//           never used again
//----------------------------------------------------------------------------------
export async function readDatabaseName(): Promise<string> {
  const settings = await readSettings()
  const isAlternate = settings.database_name === DATABASE_NAME_ALTERNATE
  const databaseName = isAlternate ? DATABASE_NAME_ALTERNATE : DATABASE_NAME
  return databaseName
}

//----------------------------------------------------------------------------------
//  readSynced — the sync that made the database in use
//  Returns: when the web exported it and each player's newest month in it; null when the tablet filled it itself
//----------------------------------------------------------------------------------
export async function readSynced(): Promise<Synced | null> {
  const settings = await readSettings()
  const databaseName = await readDatabaseName()
  const synced = settings.database_name === databaseName ? (settings.synced ?? null) : null
  return synced
}

//----------------------------------------------------------------------------------
//  writeSyncedDatabase — switches to the file a sync made, from the next start of the app on
//  Params:  database_name — the file
//           synced        — when the web exported it and each player's newest month in it
//  Returns: false when it could not be saved: the database in use stays
//----------------------------------------------------------------------------------
export async function writeSyncedDatabase(database_name: string, synced: Synced): Promise<boolean> {
  await writeSettings({ database_name, synced })
  const settings = await readSettings()
  const isWritten = settings.database_name === database_name && settings.synced?.at === synced.at
  return isWritten
}

//----------------------------------------------------------------------------------
//  readSettings — rs7_ch_settings.json
//  Returns: the settings held ({} when none, or the file can't be read)
//----------------------------------------------------------------------------------
async function readSettings(): Promise<Partial<Settings>> {
  try {
    const file = settingsFile()
    if (!file.exists) return {}
    const settings = JSON.parse(await file.text()) as Partial<Settings>
    return settings
  } catch (error) {
    write_logging({
      lg_caller: 'gameStore',
      lg_functionname: 'readSettings',
      lg_msg: 'Settings not read: ' + (error as Error).message,
      lg_severity: 'E'
    })
    return {}
  }
}

//----------------------------------------------------------------------------------
//  writeSettings — changes some settings, keeping the rest of rs7_ch_settings.json
//  Params:  changes — the settings to change
//----------------------------------------------------------------------------------
async function writeSettings(changes: Partial<Settings>): Promise<void> {
  try {
    const held = await readSettings()
    const settings: Partial<Settings> = { ...held, ...changes }
    await settingsFile().write(JSON.stringify(settings))
  } catch (error) {
    write_logging({
      lg_caller: 'gameStore',
      lg_functionname: 'writeSettings',
      lg_msg: 'Settings not saved: ' + (error as Error).message,
      lg_severity: 'E'
    })
  }
}

//----------------------------------------------------------------------------------
//  writePlayerFile — writes one file in a player's folder (creating the folder)
//  Params:  username — the player
//           filename — the file's name
//           text     — the contents
//  Returns: ok, or a readable error
//----------------------------------------------------------------------------------
async function writePlayerFile(username: string, filename: string, text: string): Promise<CheckResult<null>> {
  if (!SAFE_USERNAME.test(username)) {
    const result: CheckResult<null> = { ok: false, error: 'That is not a chess.com username.' }
    return result
  }
  try {
    const folder = playerFolder(username)
    folder.create({ idempotent: true, intermediates: true })
    await new File(folder, filename).write(text)
    const result: CheckResult<null> = { ok: true, data: null }
    return result
  } catch (error) {
    write_logging({
      lg_caller: 'gameStore',
      lg_functionname: 'writePlayerFile',
      lg_msg: 'Games not saved: ' + (error as Error).message,
      lg_severity: 'E'
    })
    const result: CheckResult<null> = { ok: false, error: 'The games could not be saved on this phone.' }
    return result
  }
}

//----------------------------------------------------------------------------------
//  readPlayerFile — reads one file in a player's folder
//  Params:  username — the player
//           filename — the file's name
//  Returns: the contents, or null when it doesn't exist or can't be read
//----------------------------------------------------------------------------------
async function readPlayerFile(username: string, filename: string): Promise<string | null> {
  if (!SAFE_USERNAME.test(username)) return null
  try {
    const file = new File(playerFolder(username), filename)
    if (!file.exists) return null
    const text = await file.text()
    return text
  } catch (error) {
    write_logging({
      lg_caller: 'gameStore',
      lg_functionname: 'readPlayerFile',
      lg_msg: 'Stored games not read: ' + (error as Error).message,
      lg_severity: 'E'
    })
    return null
  }
}

//----------------------------------------------------------------------------------
//  readIndex — a player's index.json
//  Params:  username — the player
//  Returns: the index; {} when there is none or it can't be read
//----------------------------------------------------------------------------------
async function readIndex(username: string): Promise<MonthIndex> {
  const text = await readPlayerFile(username, INDEX_FILENAME)
  if (text === null) return {}
  try {
    const index = JSON.parse(text) as MonthIndex
    return index
  } catch (error) {
    write_logging({
      lg_caller: 'gameStore',
      lg_functionname: 'readIndex',
      lg_msg: 'Month index not read: ' + (error as Error).message,
      lg_severity: 'E'
    })
    return {}
  }
}

//----------------------------------------------------------------------------------
//  writeMonthEntry — sets one month's entry in a player's index.json
//  Params:  username — the player
//           monthKey — 'YYYY-MM'
//           entry    — the entry
//----------------------------------------------------------------------------------
async function writeMonthEntry(username: string, monthKey: string, entry: MonthIndexEntry): Promise<void> {
  const index = await readIndex(username)
  const updated: MonthIndex = { ...index, [monthKey]: entry }
  await writePlayerFile(username, INDEX_FILENAME, JSON.stringify(updated))
}

//----------------------------------------------------------------------------------
//  gamesFolder — the folder holding every player's folder
//  Returns: the Directory (may not exist yet)
//----------------------------------------------------------------------------------
function gamesFolder(): Directory {
  const folder = new Directory(Paths.document, GAMES_FOLDER)
  return folder
}

//----------------------------------------------------------------------------------
//  playerFolder — one player's folder
//  Params:  username — the player
//  Returns: the Directory (may not exist yet)
//----------------------------------------------------------------------------------
function playerFolder(username: string): Directory {
  const folder = new Directory(gamesFolder(), username)
  return folder
}

//----------------------------------------------------------------------------------
//  settingsFile — the file holding the active player
//  Returns: the File (may not exist yet)
//----------------------------------------------------------------------------------
function settingsFile(): File {
  const file = new File(Paths.document, SETTINGS_FILENAME)
  return file
}
