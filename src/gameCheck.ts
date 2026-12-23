//==============================================================================================
//  1) DESCRIPTION
//    gameCheck — the runtime check of what chess.com sends, before the app stores or shows it.
//
//    Exports:
//      checkArchives — parses and checks a player's archive list
//      checkMonth    — parses and checks one month's games
//      monthKeyFromArchiveUrl — the month key ('YYYY-MM') of an archive URL, or null
//      CheckResult   — { ok: true, data } or { ok: false, error } (a readable message)
//
//  2) NOTES
//    Only the shape is checked: the fields the app reads, with chess.com's own names (D3).
//    Fields the app doesn't read are ignored, and kept in the stored file as received. Never
//    throws. Copied from rs7-bridgequiz-native's questionSetCheck.ts (its parse and field-test
//    helpers); no size limit, as none was agreed for chess.com files.
//
//  3) CHANGE HISTORY
//    2026-12-24 — new: chess.com download (PLAN_chesscom-download)
//==============================================================================================

import type { ChesscomGame } from '@/types'

export type CheckResult<T> = { ok: true; data: T } | { ok: false; error: string }

type Row = Record<string, unknown>

//
//  An archive URL ends in /games/<YYYY>/<MM>
//
const ARCHIVE_URL_MONTH = /\/games\/(\d{4})\/(\d{2})$/

//----------------------------------------------------------------------------------
//  checkArchives — parses and checks a player's archive list
//  Params:  text — the response text
//  Returns: the month keys ('YYYY-MM'), oldest first, or a readable error
//----------------------------------------------------------------------------------
export function checkArchives(text: string): CheckResult<string[]> {
  const parsed = parseJson(text)
  if (!parsed.ok) return parsed
  const file = parsed.data
  if (!isRow(file) || !Array.isArray(file.archives)) {
    const result: CheckResult<string[]> = { ok: false, error: "The player's list of months could not be read." }
    return result
  }
  const monthKeys: string[] = []
  for (const url of file.archives) {
    const monthKey = typeof url === 'string' ? monthKeyFromArchiveUrl(url) : null
    if (monthKey === null) {
      const result: CheckResult<string[]> = { ok: false, error: "The player's list of months has a bad entry." }
      return result
    }
    monthKeys.push(monthKey)
  }
  monthKeys.sort()
  const result: CheckResult<string[]> = { ok: true, data: monthKeys }
  return result
}

//----------------------------------------------------------------------------------
//  checkMonth — parses and checks one month's games
//  Params:  text — the response text (or the stored file)
//  Returns: the games, or a readable error
//----------------------------------------------------------------------------------
export function checkMonth(text: string): CheckResult<ChesscomGame[]> {
  const parsed = parseJson(text)
  if (!parsed.ok) return parsed
  const file = parsed.data
  if (!isRow(file) || !Array.isArray(file.games)) {
    const result: CheckResult<ChesscomGame[]> = { ok: false, error: "The month's games could not be read." }
    return result
  }
  for (let i = 0; i < file.games.length; i++) {
    const game: unknown = file.games[i]
    const name = `Game ${i + 1}`
    const error = isRow(game) ? gameError(game, name) : `${name} is not a game.`
    if (error !== null) {
      const result: CheckResult<ChesscomGame[]> = { ok: false, error }
      return result
    }
  }
  const result: CheckResult<ChesscomGame[]> = { ok: true, data: file.games as ChesscomGame[] }
  return result
}

//----------------------------------------------------------------------------------
//  monthKeyFromArchiveUrl — the month key of an archive URL
//  Params:  url — e.g. 'https://api.chess.com/pub/player/x/games/2026/12'
//  Returns: e.g. '2026-12', or null when the URL is not an archive URL
//----------------------------------------------------------------------------------
export function monthKeyFromArchiveUrl(url: string): string | null {
  const match = ARCHIVE_URL_MONTH.exec(url)
  const monthKey = match === null ? null : `${match[1]}-${match[2]}`
  return monthKey
}

//----------------------------------------------------------------------------------
//  parseJson — JSON.parse without throwing
//  Params:  text — the text
//  Returns: the parsed value, or a readable error
//----------------------------------------------------------------------------------
function parseJson(text: string): CheckResult<unknown> {
  try {
    const data: unknown = JSON.parse(text)
    const result: CheckResult<unknown> = { ok: true, data }
    return result
  } catch {
    const result: CheckResult<unknown> = { ok: false, error: 'chess.com sent something that is not valid JSON.' }
    return result
  }
}

//----------------------------------------------------------------------------------
//  gameError — checks one game's fields, then its two sides
//  Params:  game — the game
//           name — where it is, for the message
//  Returns: a readable error, or null when the game is good
//----------------------------------------------------------------------------------
function gameError(game: Row, name: string): string | null {
  const error =
    fieldsError(game, name, {
      url: isString,
      pgn: isString,
      time_control: isString,
      end_time: isNumber,
      rated: isBoolean,
      time_class: isString,
      rules: isString,
      white: isRow,
      black: isRow
    }) ??
    sideError(game.white as Row, `${name} white`) ??
    sideError(game.black as Row, `${name} black`)
  return error
}

//----------------------------------------------------------------------------------
//  sideError — checks one side of a game
//  Params:  side — the side
//           name — where it is, for the message
//  Returns: a readable error, or null
//----------------------------------------------------------------------------------
function sideError(side: Row, name: string): string | null {
  const error = fieldsError(side, name, {
    username: isString,
    rating: isNumber,
    result: isString
  })
  return error
}

//----------------------------------------------------------------------------------
//  fieldsError — checks a row's fields against their type tests
//  Params:  row    — the row
//           name   — where it is, for the message
//           fields — field name → type test
//  Returns: a readable error naming the first bad field, or null
//----------------------------------------------------------------------------------
function fieldsError(row: Row, name: string, fields: Record<string, (value: unknown) => boolean>): string | null {
  for (const [field, isValid] of Object.entries(fields)) {
    if (!isValid(row[field])) {
      const error = `${name}: ${field} is missing or wrong.`
      return error
    }
  }
  return null
}

//----------------------------------------------------------------------------------
//  isRow — a plain object
//  Params:  value — anything
//  Returns: true when value is an object that is not null or an array
//----------------------------------------------------------------------------------
function isRow(value: unknown): value is Row {
  const result = typeof value === 'object' && value !== null && !Array.isArray(value)
  return result
}

//----------------------------------------------------------------------------------
//  isString — a string
//  Params:  value — anything
//  Returns: true when value is a string
//----------------------------------------------------------------------------------
function isString(value: unknown): boolean {
  const result = typeof value === 'string'
  return result
}

//----------------------------------------------------------------------------------
//  isNumber — a finite number
//  Params:  value — anything
//  Returns: true when value is a finite number
//----------------------------------------------------------------------------------
function isNumber(value: unknown): boolean {
  const result = typeof value === 'number' && Number.isFinite(value)
  return result
}

//----------------------------------------------------------------------------------
//  isBoolean — true or false
//  Params:  value — anything
//  Returns: true when value is a boolean
//----------------------------------------------------------------------------------
function isBoolean(value: unknown): boolean {
  const result = typeof value === 'boolean'
  return result
}
