//==============================================================================================
//  1) DESCRIPTION
//    chesscomRemote — reads a player's games from chess.com's public API
//    (CHESSCOM_API_BASE_URL). Called only when the user asks (Download, Refresh, or moving to a
//    month not on the phone): the app never goes online by itself.
//
//    Exports:
//      fetchArchivesText — a player's archive list (which months have games)
//      fetchMonthText    — one month's games; with an ETag, may answer "unchanged"
//      MonthFetch        — what fetchMonthText gives back
//
//  2) NOTES
//    Every request gives up after CHESSCOM_FETCH_TIMEOUT_MS (K8) and identifies the app as
//    'rs7-chess-native/<version>' (K9: no name or e-mail). Offline, timeout, HTTP error or an
//    unknown player all come back as { ok: false, error } with a readable message; nothing
//    throws. The text is checked by the caller (gameStore) before saving. Callers make one
//    request at a time, as chess.com asks. Copied from rs7-bridgequiz-native's
//    questionSetRemote.ts.
//
//  3) CHANGE HISTORY
//    2026-12-24 — new: chess.com download (PLAN_chesscom-download)
//==============================================================================================

import { appVersion } from 'rs7-shared-native/appVersion'
import { write_logging } from 'rs7-shared-native/write_logging'

import { CHESSCOM_API_BASE_URL, CHESSCOM_FETCH_TIMEOUT_MS } from '@/constants'
import type { CheckResult } from '@/gameCheck'

export type MonthFetch = { isChanged: true; text: string; etag: string | null } | { isChanged: false }

type Fetched = { status: number; text: string; etag: string | null }

const HTTP_NOT_MODIFIED = 304
const HTTP_NOT_FOUND = 404

//----------------------------------------------------------------------------------
//  fetchArchivesText — reads a player's archive list
//  Params:  username — the chess.com username (lower case)
//  Returns: the response text (not yet checked), or a readable error (unknown player: K1)
//----------------------------------------------------------------------------------
export async function fetchArchivesText(username: string): Promise<CheckResult<string>> {
  const fetched = await fetchUrl(`${playerUrl(username)}/games/archives`, null)
  if (!fetched.ok) return fetched
  const { status, text } = fetched.data
  if (status === HTTP_NOT_FOUND) {
    const result: CheckResult<string> = { ok: false, error: `No chess.com player called ${username}.` }
    return result
  }
  const result = okOrHttpError(status, text)
  return result
}

//----------------------------------------------------------------------------------
//  fetchMonthText — reads one month's games
//  Params:  username — the chess.com username (lower case)
//           monthKey — 'YYYY-MM'
//           etag     — the ETag of the copy on the phone, or null to always download
//  Returns: { isChanged: true, text, etag } or { isChanged: false } (the phone copy is current),
//           or a readable error
//----------------------------------------------------------------------------------
export async function fetchMonthText(
  username: string,
  monthKey: string,
  etag: string | null
): Promise<CheckResult<MonthFetch>> {
  const [year, month] = monthKey.split('-')
  const fetched = await fetchUrl(`${playerUrl(username)}/games/${year}/${month}`, etag)
  if (!fetched.ok) return fetched
  const { status, text } = fetched.data
  if (status === HTTP_NOT_MODIFIED) {
    const result: CheckResult<MonthFetch> = { ok: true, data: { isChanged: false } }
    return result
  }
  const checked = okOrHttpError(status, text)
  if (!checked.ok) return checked
  const result: CheckResult<MonthFetch> = { ok: true, data: { isChanged: true, text, etag: fetched.data.etag } }
  return result
}

//----------------------------------------------------------------------------------
//  playerUrl — a player's API address
//  Params:  username — the chess.com username
//  Returns: e.g. 'https://api.chess.com/pub/player/stricade'
//----------------------------------------------------------------------------------
function playerUrl(username: string): string {
  const url = CHESSCOM_API_BASE_URL + encodeURIComponent(username)
  return url
}

//----------------------------------------------------------------------------------
//  okOrHttpError — the text of a successful response, or a readable error for any other status
//  Params:  status — the HTTP status
//           text   — the response text
//  Returns: the text, or a readable error
//----------------------------------------------------------------------------------
function okOrHttpError(status: number, text: string): CheckResult<string> {
  const isOk = status >= 200 && status < 300
  const result: CheckResult<string> = isOk
    ? { ok: true, data: text }
    : { ok: false, error: `The games could not be downloaded from chess.com (error ${status}).` }
  return result
}

//----------------------------------------------------------------------------------
//  fetchUrl — GET with a timeout, the app's User-Agent and, when given, If-None-Match
//  Params:  url  — the address
//           etag — the ETag to send, or null
//  Returns: status, text and ETag of the response (any status), or a readable error when there
//           was no response at all (offline, timeout)
//----------------------------------------------------------------------------------
async function fetchUrl(url: string, etag: string | null): Promise<CheckResult<Fetched>> {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), CHESSCOM_FETCH_TIMEOUT_MS)
  const headers: Record<string, string> = { 'User-Agent': `rs7-chess-native/${appVersion()}` }
  if (etag !== null) headers['If-None-Match'] = etag
  try {
    const response = await fetch(url, { headers, signal: controller.signal, cache: 'no-store' })
    const text = await response.text()
    const result: CheckResult<Fetched> = {
      ok: true,
      data: { status: response.status, text, etag: response.headers.get('ETag') }
    }
    return result
  } catch (error) {
    write_logging({
      lg_caller: 'chesscomRemote',
      lg_functionname: 'fetchUrl',
      lg_msg: 'chess.com games not downloaded: ' + (error as Error).message,
      lg_severity: 'E'
    })
    const result: CheckResult<Fetched> = {
      ok: false,
      error: 'The games could not be downloaded. Check your internet connection and try again.'
    }
    return result
  } finally {
    clearTimeout(timer)
  }
}
