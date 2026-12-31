//==============================================================================================
//  1) DESCRIPTION
//    deconstructGames_Player — writes one player's chess.com games to tgd_gamesdecon, as
//    rs7-chess's function of the same name (src/lib/actions/deconstructGames_Player.ts).
//
//    Parameters:
//      playerParam — the player's username
//      games       — the games, as chess.com sent them
//
//    Returns:
//      ok        — false when the database failed (the caller tries the month again later)
//      processed — games added
//      skipped   — games left out: not kept (isDeconstructable_Player), or already in
//                  tgd_gamesdecon
//
//  2) NOTES
//    gd_chesscom_uuid is the game's unique key across all players, as rs7-chess: a game between
//    two players on the phone is held once, for the player downloaded first.
//
//    Differences from rs7-chess:
//      gd_gdid is chess.com's own game number until a sync gives the game rs7-chess's number:
//      chess.com's are far above any rs7-chess gives, so the two can never be mixed up
//      games before DEFAULT_DATE_FROM_Player are not kept
//      GAMES_INSERT_CHUNK_SIZE games go in one statement, so a long history loads quickly;
//      table_write takes one row at a time, so this needs table_query
//
//  3) CHANGE HISTORY
//    2026-12-30 — new (PLAN_games-analysis-app T2)
//    2026-12-31 — only the games rs7-chess keeps, from DEFAULT_DATE_FROM_Player on; gd_pgn stored;
//                 gd_time_control from the PGN, as there (PLAN_games-analysis-app Z2, Z6)
//==============================================================================================

import { table_query } from 'rs7-shared-native/table_query'

import {
  DEFAULT_DATE_FROM_Player,
  GAMES_INSERT_CHUNK_SIZE,
  INCLUDED_TIME_CLASSES_Player,
  MIN_ANALYSIS_MOVE_Player
} from '@/constants'
import { gameIdFromUrl } from '@/gamePositions'
import { countMoves, normalizeTermination, parsePgnHeaders, parsePgnOpening } from '@/parsePgn'
import type { ChesscomGame } from '@/types'

const DECON_TABLE = 'tgd_gamesdecon'

//
//  The only `rules` value kept (K6): standard chess
//
const STANDARD_RULES = 'chess'

//
//  A game with no more half-moves than this never reaches a recorded position (rs7-chess)
//
const MIN_TRACKABLE_HALF_MOVES = (MIN_ANALYSIS_MOVE_Player - 1) * 2

//
//  The oldest gd_end_time kept (seconds since 1970)
//
const MIN_END_TIME = Math.floor(Date.parse(DEFAULT_DATE_FROM_Player) / 1000)

type ColumnValues = Record<string, string | number | null>

export async function deconstructGames_Player(
  playerParam: string,
  games: ChesscomGame[]
): Promise<{ ok: boolean; processed: number; skipped: number }> {
  const player = playerParam.toLowerCase()
  const rows = games.filter(isDeconstructable_Player).map(game => deconstructGame(game, player))
  let processed = 0
  for (let start = 0; start < rows.length; start += GAMES_INSERT_CHUNK_SIZE) {
    const chunk = rows.slice(start, start + GAMES_INSERT_CHUNK_SIZE)
    const inserted = await insertGames(chunk)
    if (inserted === null) return { ok: false, processed, skipped: 0 }
    processed += inserted
  }
  const counts = { ok: true, processed, skipped: games.length - processed }
  return counts
}

//----------------------------------------------------------------------------------
//  isDeconstructable_Player — whether a game is kept, as rs7-chess's download and its function of
//  this name: standard chess, blitz or rapid, with a PGN of more than MIN_TRACKABLE_HALF_MOVES
//  half-moves; and here not older than DEFAULT_DATE_FROM_Player
//  Params:  game — the game
//  Returns: true when it is kept
//----------------------------------------------------------------------------------
function isDeconstructable_Player(game: ChesscomGame): boolean {
  const isKeptKind = game.rules === STANDARD_RULES && INCLUDED_TIME_CLASSES_Player.includes(game.time_class)
  const isRecent = game.end_time >= MIN_END_TIME
  const deconstructable = isKeptKind && isRecent && !!game.pgn && countMoves(game.pgn) > MIN_TRACKABLE_HALF_MOVES
  return deconstructable
}

//----------------------------------------------------------------------------------
//  deconstructGame — one game as a tgd_gamesdecon row
//  Params:  game   — the game
//           player — the player (lower case)
//  Returns: column → value
//----------------------------------------------------------------------------------
function deconstructGame(game: ChesscomGame, player: string): ColumnValues {
  const headers = parsePgnHeaders(game.pgn)
  const gd_white_username = game.white.username.toLowerCase()
  const gd_black_username = game.black.username.toLowerCase()
  const isWhite = gd_white_username === player
  const playerSide = isWhite ? game.white : game.black
  const opponentSide = isWhite ? game.black : game.white
  let gd_player_result = 'draw'
  if (playerSide.result === 'win') gd_player_result = 'win'
  else if (opponentSide.result === 'win') gd_player_result = 'loss'
  const row: ColumnValues = {
    gd_gdid: gameIdFromUrl(game.url),
    gd_white_username,
    gd_black_username,
    gd_white_rating: game.white.rating,
    gd_black_rating: game.black.rating,
    gd_player: player,
    gd_player_color: isWhite ? 'white' : 'black',
    gd_player_result,
    gd_opponent_username: isWhite ? gd_black_username : gd_white_username,
    gd_opponent_rating: opponentSide.rating,
    gd_time_class: game.time_class,
    gd_time_control: headers.timeControl,
    gd_is_rated: game.rated ? 1 : 0,
    gd_termination: normalizeTermination(headers.termination),
    gd_end_time: game.end_time,
    gd_eco_code: headers.eco,
    gd_opening_name: headers.openingName,
    gd_game_url: game.url,
    gd_opening_moves: parsePgnOpening(game.pgn),
    gd_pgn: game.pgn,
    gd_chesscom_uuid: game.uuid ?? game.url
  }
  return row
}

//----------------------------------------------------------------------------------
//  insertGames — adds rows to tgd_gamesdecon in one statement, leaving out games already there
//  Params:  rows — the rows (all with the same columns)
//  Returns: how many were added; null when the database failed (logged by table_query)
//----------------------------------------------------------------------------------
async function insertGames(rows: ColumnValues[]): Promise<number | null> {
  const columns = Object.keys(rows[0])
  const params = rows.flatMap(row => columns.map(column => row[column]))
  const valueLists = rows.map((_, rowIndex) => {
    const placeholders = columns.map((_column, columnIndex) => `$${rowIndex * columns.length + columnIndex + 1}`)
    const valueList = `(${placeholders.join(', ')})`
    return valueList
  })
  const inserted = await table_query({
    caller: 'deconstructGames_Player',
    table: DECON_TABLE,
    query: `INSERT INTO ${DECON_TABLE} (${columns.join(', ')}) VALUES ${valueLists.join(', ')} ON CONFLICT DO NOTHING RETURNING gd_gdid`,
    params,
    isupdate: true,
    noLog: true
  })
  const count = inserted.ok ? inserted.data.length : null
  return count
}
