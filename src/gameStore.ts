//==============================================================================================
//  1) DESCRIPTION
//    gameStore — the chess.com games held on the phone, and which player is active.
//
//    Exports:
//      loadHeldPlayers   — every player on the phone, with the months held
//      saveArchives      — checks and stores a player's archive list
//      readArchiveMonths — the months a player's stored archive list names
//      saveMonth         — checks and stores one month, and notes its ETag and download time
//      markMonthChecked  — notes that chess.com said a month is unchanged (304)
//      readMonth         — one stored month's games
//      readMonthEntry    — one month's index.json entry (ETag, downloaded at)
//      isMonthFinished   — whether a stored month can never change again (K5)
//      readActiveUsername / writeActiveUsername — the active player, remembered across restarts
//
//  2) NOTES
//    K4: a folder per player, games/<username>/, holding archives.json (the archive list as
//    received), one file per month <YYYY>-<MM>.json (the month exactly as chess.com sent it, D3)
//    and index.json (MonthIndex). The active player lives in rs7_ch_settings.json. A stored file
//    that no longer passes the check is treated as not held. Nothing here throws: failures are
//    logged and come back as empty / null / { ok: false }. Copied from rs7-bridgequiz-native's
//    questionSetStore.ts.
//
//  3) CHANGE HISTORY
//    2026-12-24 — new: chess.com download (PLAN_chesscom-download)
//==============================================================================================

import { Directory, File, Paths } from 'expo-file-system'

import { checkArchives, checkMonth, type CheckResult } from '@/gameCheck'
import type { ChesscomGame, HeldPlayer, MonthIndex, MonthIndexEntry } from '@/types'

const GAMES_FOLDER = 'games'
const ARCHIVES_FILENAME = 'archives.json'
const INDEX_FILENAME = 'index.json'
const SETTINGS_FILENAME = 'rs7_ch_settings.json'
const MONTH_FILENAME = /^\d{4}-\d{2}\.json$/
const SAFE_USERNAME = /^[a-z0-9_-]+$/

type Settings = { active_username: string }

//----------------------------------------------------------------------------------
//  loadHeldPlayers — every player on the phone
//  Returns: the players (A–Z), each with the month keys held (oldest first)
//----------------------------------------------------------------------------------
export function loadHeldPlayers(): HeldPlayer[] {
  const players: HeldPlayer[] = []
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
        players.push({ username: entry.name, months })
      }
    }
  } catch (error) {
    console.error('Players on the phone not read: ' + (error as Error).message)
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
  await writeMonthEntry(username, monthKey, { etag, downloaded_at: Date.now() })
  return checked
}

//----------------------------------------------------------------------------------
//  markMonthChecked — chess.com said the month is unchanged: keep the ETag, note the time
//  Params:  username — the player
//           monthKey — 'YYYY-MM'
//----------------------------------------------------------------------------------
export async function markMonthChecked(username: string, monthKey: string): Promise<void> {
  const entry = await readMonthEntry(username, monthKey)
  const etag = entry?.etag ?? null
  await writeMonthEntry(username, monthKey, { etag, downloaded_at: Date.now() })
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
  try {
    const file = settingsFile()
    if (!file.exists) return null
    const settings = JSON.parse(await file.text()) as Partial<Settings>
    const active_username = typeof settings.active_username === 'string' ? settings.active_username : null
    return active_username
  } catch (error) {
    console.error('Active player not read: ' + (error as Error).message)
    return null
  }
}

//----------------------------------------------------------------------------------
//  writeActiveUsername — remembers the active player
//  Params:  active_username — the username
//----------------------------------------------------------------------------------
export async function writeActiveUsername(active_username: string): Promise<void> {
  try {
    const settings: Settings = { active_username }
    await settingsFile().write(JSON.stringify(settings))
  } catch (error) {
    console.error('Active player not saved: ' + (error as Error).message)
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
    console.error('Games not saved: ' + (error as Error).message)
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
    console.error('Stored games not read: ' + (error as Error).message)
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
    console.error('Month index not read: ' + (error as Error).message)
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
