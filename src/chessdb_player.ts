//==============================================================================================
//  1) DESCRIPTION
//    chessdb_player — the player's own games by position, from tgam_game_positions. rs7-chess's
//    functions from src/lib/analysis/chessdb_player.ts.
//
//    Exports:
//      getMovePlayCounts_player        — how often each move was played from a set of positions
//      getMoveSummaryForPosition_player — the moves played from one position, with their results
//      fetchGamesForPosition_player    — one page of the games that reached a position
//      getGamesForPositionCount_player — how many games did
//      MoveRow, PositionGameHit        — their rows
//
//  2) NOTES
//    Positions are found by their 4-field FEN, so any order of moves that leads to one counts.
//    Only moves MIN_ANALYSIS_MOVE_Player to MAX_ANALYSIS_MOVE_Player of each game are recorded
//    (buildPositionTree_Player.ts); a position outside them finds nothing.
//
//    white / draws / black are the games' results for White, whichever side the player had.
//
//    Differences from rs7-chess: PositionGameHit has no finalEval or resultMismatch (not shown
//    here). Not copied: getMovesForPosition_player, gamePositionExists_player and the Habits functions.
//
//  3) CHANGE HISTORY
//    2026-12-31 — new, from rs7-chess (PLAN_games-analysis-app X4)
//==============================================================================================

import { fetchFiltered } from 'rs7-shared-native/fetchFiltered'
import { fetchTotalRows } from 'rs7-shared-native/fetchTotalRows'
import type { Filter, JoinParams } from 'rs7-shared-native/structures'
import { table_query } from 'rs7-shared-native/table_query'

import { truncateFen } from '@/fen'
import { objectiveGameResult } from '@/objectiveGameResult'

export type MoveRow = {
  move_played: string
  move_uci: string | null
  mov_times: number
  white: number
  draws: number
  black: number
  avg_opponent_rating: number | null
  pose_cp: number | null
  pose_depth: number | null
}

export type PositionGameHit = {
  player: string
  move_played: string
  move_num: number
  playerResult: string
  gdid: number
  date: string
  opponentRating: number
  termination: string | null
  white_username: string
  black_username: string
  white_rating: number
  black_rating: number
  result: string
}

//
//  The same joins and filters for a page of games and their count, so the two always agree
//
const POSITION_GAMES_JOINS: JoinParams[] = [
  { table: 'tgam_game_positions', on: 'gam_pos_id = pos_id' },
  { table: 'tgd_gamesdecon', on: 'gd_gdid = gam_gdid' }
]

//----------------------------------------------------------------------------------
//  getMovePlayCounts_player — how many times each move was played from a set of positions
//  Params:  fens   — the positions (cut to 4 fields here)
//           player — the player's username
//  Returns: 4-field FEN → (move → times played)
//----------------------------------------------------------------------------------
export async function getMovePlayCounts_player(fens: string[], player: string): Promise<Record<string, Record<string, number>>> {
  const countsByFen: Record<string, Record<string, number>> = {}
  const uniqueFens = [...new Set(fens.map(truncateFen))]
  if (uniqueFens.length === 0) return countsByFen
  const params: string[] = []
  const fenPlaceholders = uniqueFens.map(fen => `$${params.push(fen)}`).join(', ')
  const playerPlaceholder = `$${params.push(player.toLowerCase())}`
  const fetched = await table_query({
    caller: 'getMovePlayCounts_player',
    table: 'tpos_positions',
    query: `
      SELECT pos_fen, gam_move_played, COUNT(*) AS times
      FROM tpos_positions
      JOIN tgam_game_positions ON gam_pos_id = pos_id
      JOIN tgd_gamesdecon ON gd_gdid = gam_gdid
      WHERE pos_fen IN (${fenPlaceholders})
        AND gam_move_num > 0
        AND gd_player = ${playerPlaceholder}
      GROUP BY pos_fen, gam_move_played
    `,
    params
  })
  for (const { pos_fen, gam_move_played, times } of fetched.data) {
    countsByFen[pos_fen] = { ...countsByFen[pos_fen], [gam_move_played]: Number(times) }
  }
  return countsByFen
}

//----------------------------------------------------------------------------------
//  getMoveSummaryForPosition_player — one row per move the player's games went on with from a
//  position. A game that came back to the position and played the same move counts once. pose_cp is
//  the saved score of the position the move leads to
//  Params:  fen    — the position
//           player — the player's username
//  Returns: the moves, most played first
//----------------------------------------------------------------------------------
export async function getMoveSummaryForPosition_player(fen: string, player: string): Promise<MoveRow[]> {
  const fetched = await table_query({
    caller: 'getMoveSummaryForPosition_player',
    table: 'tpos_positions',
    query: `
      SELECT move_played, move_uci, mov_times, white, draws, black, avg_opponent_rating, pose_cp, pose_depth
      FROM (
        SELECT
          gam_move_played AS move_played,
          gam_move_uci AS move_uci,
          COUNT(DISTINCT gam_gdid) AS mov_times,
          COUNT(DISTINCT gam_gdid) FILTER (
            WHERE (gd_player_color = 'white' AND gd_player_result = 'win')
               OR (gd_player_color = 'black' AND gd_player_result = 'loss')
          ) AS white,
          COUNT(DISTINCT gam_gdid) FILTER (WHERE gd_player_result = 'draw') AS draws,
          COUNT(DISTINCT gam_gdid) FILTER (
            WHERE (gd_player_color = 'black' AND gd_player_result = 'win')
               OR (gd_player_color = 'white' AND gd_player_result = 'loss')
          ) AS black,
          ROUND(AVG(gd_opponent_rating)) AS avg_opponent_rating,
          MAX(gam_resulting_pos_id) AS resulting_pos_id
        FROM tpos_positions
        JOIN tgam_game_positions ON gam_pos_id = pos_id
        JOIN tgd_gamesdecon ON gd_gdid = gam_gdid
        WHERE pos_fen = $1
          AND gam_move_num > 0
          AND gd_player = $2
        GROUP BY gam_move_played, gam_move_uci
      )
      LEFT JOIN tpose_positions_eval ON pose_pos_id = resulting_pos_id
      ORDER BY mov_times DESC
    `,
    params: [truncateFen(fen), player.toLowerCase()]
  })
  const moveRows: MoveRow[] = fetched.data
  return moveRows
}

//----------------------------------------------------------------------------------
//  fetchGamesForPosition_player — one page of the player's games that reached a position
//  Params:  fen          — the position
//           player       — the player's username
//           page         — the page, from 1
//           itemsPerPage — games per page
//           move         — only games that went on with this move (optional)
//  Returns: the games, newest first
//----------------------------------------------------------------------------------
export async function fetchGamesForPosition_player(
  fen: string,
  player: string,
  page: number,
  itemsPerPage: number,
  move?: string
): Promise<PositionGameHit[]> {
  const fetched = await fetchFiltered({
    caller: 'fetchGamesForPosition_player',
    table: 'tpos_positions',
    joins: POSITION_GAMES_JOINS,
    filters: buildPositionGamesFilters(fen, player, move),
    orderBy: 'gd_end_time DESC',
    limit: itemsPerPage,
    offset: (page - 1) * itemsPerPage
  })
  const games = fetched.data.map(mapPositionGameRow)
  return games
}

//----------------------------------------------------------------------------------
//  getGamesForPositionCount_player — how many games fetchGamesForPosition_player pages through
//  Params:  fen, player, move — as there
//  Returns: the number of games (0 when the database failed)
//----------------------------------------------------------------------------------
export async function getGamesForPositionCount_player(fen: string, player: string, move?: string): Promise<number> {
  const fetched = await fetchTotalRows({
    caller: 'getGamesForPositionCount_player',
    table: 'tpos_positions',
    joins: POSITION_GAMES_JOINS,
    filters: buildPositionGamesFilters(fen, player, move)
  })
  const count = fetched.ok ? fetched.data : 0
  return count
}

//----------------------------------------------------------------------------------
//  buildPositionGamesFilters — the filters shared by the page of games and their count
//  Params:  fen, player, move — as fetchGamesForPosition_player
//  Returns: the filters
//----------------------------------------------------------------------------------
function buildPositionGamesFilters(fen: string, player: string, move?: string): Filter[] {
  const filters: Filter[] = [
    { column: 'pos_fen', operator: '=', value: truncateFen(fen) },
    { column: 'gam_move_num', operator: '>', value: 0 },
    { column: 'gd_player', operator: '=', value: player.toLowerCase() }
  ]
  if (move) filters.push({ column: 'gam_move_played', operator: '=', value: move })
  return filters
}

//----------------------------------------------------------------------------------
//  mapPositionGameRow — one joined row as a PositionGameHit
//  Params:  row — the row
//  Returns: the game
//----------------------------------------------------------------------------------
function mapPositionGameRow(row: any): PositionGameHit {
  const hit: PositionGameHit = {
    player: row.gd_player,
    move_played: row.gam_move_played,
    move_num: row.gam_move_num,
    playerResult: row.gd_player_result,
    gdid: row.gd_gdid,
    date: new Date(row.gd_end_time * 1000).toISOString().slice(0, 10),
    opponentRating: row.gd_opponent_rating,
    termination: row.gd_termination,
    white_username: row.gd_white_username,
    black_username: row.gd_black_username,
    white_rating: row.gd_white_rating,
    black_rating: row.gd_black_rating,
    result: objectiveGameResult(row.gd_player_color, row.gd_player_result)
  }
  return hit
}
