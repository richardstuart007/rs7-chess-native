//==============================================================================================
//  1) DESCRIPTION
//    games — reads the games list and the Rating Graph's games from tgd_gamesdecon, as
//    rs7-chess's src/lib/actions/games.ts.
//
//    Exports:
//      GameFilters        — the filters (rs7-chess's names)
//      fetchFilteredGames — one page of the games matching the filters, newest first
//      getGamesPageCount  — how many pages they fill (with 1 game per page: how many games)
//      getGameById        — one game
//      getOpeningScores   — per-opening game counts and score percentage, for the Openings screen
//
//  2) NOTES
//    Opponent, opening and ECO match any part of the text, ignoring upper / lower case. Ratings
//    are ignored while min > max. Nothing here throws: a database failure is logged by the shared
//    functions and comes back as no games. Every termination chosen means no termination filter.
//    openingNameExact, when set, is used in place of opening.
//
//  3) CHANGE HISTORY
//    2026-12-30 — new (PLAN_games-analysis-app T3)
//    2026-12-31 — every termination chosen no longer leaves out games with another termination
//                 (PLAN_games-analysis-app U2)
//    2026-12-31 — getOpeningScores, from rs7-chess (PLAN_games-analysis-app W1)
//    2026-12-31 — getGameById, from rs7-chess (PLAN_games-analysis-app Z2)
//==============================================================================================

import { fetchFiltered } from 'rs7-shared-native/fetchFiltered'
import { fetchTotalRows } from 'rs7-shared-native/fetchTotalRows'
import { isSelectionFiltering } from 'rs7-shared-native/isSelectionFiltering'
import type { Filter } from 'rs7-shared-native/structures'
import { table_fetch } from 'rs7-shared-native/table_fetch'
import { table_query } from 'rs7-shared-native/table_query'

import { GAME_LIST_ROWS_DEFAULT_Player, OPTIONS_TERMINATION } from '@/constants'
import type { OpeningScore, table_GamesDeconRow } from '@/types'

const DECON_TABLE = 'tgd_gamesdecon'

export type GameFilters = {
  gdid?: number
  opponent?: string
  opponentRatingMin?: number
  opponentRatingMax?: number
  result?: string
  termination?: string[]
  color?: string
  timeClass?: string
  opening?: string
  openingNameExact?: string
  eco?: string
  dateFrom?: string
  dateTo?: string
}

//----------------------------------------------------------------------------------
//  fetchFilteredGames — one page of deconstructed games matching the filters
//  Params:  players      — usernames to include; empty for no player filter
//           filters      — the games-list filters
//           page         — 1-based page number
//           itemsPerPage — rows per page; 0 for every game
//  Returns: the games, newest first
//----------------------------------------------------------------------------------
export async function fetchFilteredGames(
  players: string[],
  filters: GameFilters,
  page: number,
  itemsPerPage: number = GAME_LIST_ROWS_DEFAULT_Player
): Promise<table_GamesDeconRow[]> {
  const offset = (page - 1) * itemsPerPage
  const result = await fetchFiltered({
    table: DECON_TABLE,
    filters: buildFilters(players, filters),
    orderBy: 'gd_end_time DESC',
    limit: itemsPerPage > 0 ? itemsPerPage : undefined,
    offset,
    caller: 'fetchFilteredGames'
  })
  return result.data
}

//----------------------------------------------------------------------------------
//  getGamesPageCount — total page count for fetchFilteredGames' same filter set
//  Params:  players      — usernames to include; empty for no player filter
//           filters      — the games-list filters
//           itemsPerPage — rows per page
//  Returns: the total number of pages
//----------------------------------------------------------------------------------
export async function getGamesPageCount(
  players: string[],
  filters: GameFilters,
  itemsPerPage: number = GAME_LIST_ROWS_DEFAULT_Player
): Promise<number> {
  const result = await fetchTotalRows({
    table: DECON_TABLE,
    filters: buildFilters(players, filters),
    caller: 'getGamesPageCount'
  })
  const pageCount = Math.ceil(result.data / itemsPerPage)
  return pageCount
}

//----------------------------------------------------------------------------------
//  getGameById — reads from tgd_gamesdecon, matched by its own permanent gd_gdid
//  Params:  gdid — the game
//  Returns: the game's row, or null when not found or the fetch failed
//----------------------------------------------------------------------------------
export async function getGameById(gdid: number): Promise<table_GamesDeconRow | null> {
  const result = await table_fetch({
    caller: 'getGameById',
    table: DECON_TABLE,
    whereColumnValuePairs: [{ column: 'gd_gdid', value: gdid }]
  })
  const game: table_GamesDeconRow | null = result.data[0] ?? null
  return game
}

//----------------------------------------------------------------------------------
//  getOpeningScores — per-opening game counts and score percentage for the Openings chart
//  Params:  players   — usernames to include; empty for no player filter
//           color     — 'white' | 'black' to restrict to one colour, or '' for both
//           minGames  — minimum games an opening needs to be included
//           limit     — maximum openings returned; 0 for no limit
//           sortDir   — 'DESC' best score first, 'ASC' worst first
//           dateFrom  — only games on/after this date (optional)
//           timeClass — only this time class (optional)
//  Returns: gd_eco_code, gd_opening_name, games and score_pct (win 100, draw 50, loss 0) for each
//----------------------------------------------------------------------------------
export async function getOpeningScores(
  players: string[],
  color: string,
  minGames: number,
  limit: number,
  sortDir: 'ASC' | 'DESC',
  dateFrom?: string,
  timeClass?: string
): Promise<OpeningScore[]> {
  const limitClause = limit > 0 ? `LIMIT ${limit}` : ''
  const params: (string | number)[] = []
  const conditions: string[] = []
  if (players.length > 0) {
    const placeholders = players.map(player => `$${params.push(player.toLowerCase())}`).join(', ')
    conditions.push(`gd_player IN (${placeholders})`)
  }
  if (color !== '') conditions.push(`gd_player_color = $${params.push(color)}`)
  if (dateFrom) conditions.push(`gd_end_time >= $${params.push(Math.floor(new Date(dateFrom).getTime() / 1000))}`)
  if (timeClass) conditions.push(`gd_time_class = $${params.push(timeClass)}`)
  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : ''
  const minGamesPlaceholder = `$${params.push(minGames)}`
  //
  //  Grouped with a computed average, which the shared table functions don't do
  //
  const result = await table_query({
    caller: 'getOpeningScores',
    table: DECON_TABLE,
    query: `
      SELECT
        gd_eco_code,
        gd_opening_name,
        COUNT(*) AS games,
        ROUND(AVG(CASE
          WHEN gd_player_result = 'win'  THEN 100
          WHEN gd_player_result = 'draw' THEN 50
          ELSE 0
        END)) AS score_pct
      FROM tgd_gamesdecon
      ${whereClause}
      GROUP BY gd_eco_code, gd_opening_name
      HAVING COUNT(*) >= ${minGamesPlaceholder}
      ORDER BY score_pct ${sortDir}
      ${limitClause}
    `,
    params
  })
  const openingScores: OpeningScore[] = result.data.map(row => ({
    gd_eco_code: row.gd_eco_code ?? '',
    gd_opening_name: row.gd_opening_name ?? '',
    games: Number(row.games),
    score_pct: Number(row.score_pct)
  }))
  return openingScores
}

//----------------------------------------------------------------------------------
//  buildFilters — builds the filter list shared by the games list's page fetch and its page count
//  Params:  players — usernames to include (lowercased); empty for no player filter
//           filters — the games-list filters
//  Returns: the filter array for fetchFiltered / fetchTotalRows
//----------------------------------------------------------------------------------
function buildFilters(players: string[], filters: GameFilters): Filter[] {
  const result: Filter[] = []
  if (players.length > 0) {
    result.push({ column: 'gd_player', operator: 'IN', value: players.map(player => player.toLowerCase()) })
  }
  if (filters.gdid) result.push({ column: 'gd_gdid', operator: '=', value: filters.gdid })
  if (filters.opponent) result.push({ column: 'gd_opponent_username', operator: 'LIKE', value: filters.opponent })
  const { opponentRatingMin, opponentRatingMax } = filters
  const ratingOverlap = opponentRatingMin && opponentRatingMax && opponentRatingMin > opponentRatingMax
  if (!ratingOverlap) {
    if (opponentRatingMin) result.push({ column: 'gd_opponent_rating', operator: '>=', value: opponentRatingMin })
    if (opponentRatingMax) result.push({ column: 'gd_opponent_rating', operator: '<=', value: opponentRatingMax })
  }
  if (filters.result) result.push({ column: 'gd_player_result', operator: '=', value: filters.result })
  if (filters.termination && isSelectionFiltering(filters.termination, OPTIONS_TERMINATION.length)) {
    result.push({ column: 'gd_termination', operator: 'IN', value: filters.termination })
  }
  if (filters.color) result.push({ column: 'gd_player_color', operator: '=', value: filters.color })
  if (filters.timeClass) result.push({ column: 'gd_time_class', operator: '=', value: filters.timeClass })
  if (filters.opening && !filters.openingNameExact) {
    result.push({ column: 'gd_opening_name', operator: 'LIKE', value: filters.opening })
  }
  if (filters.openingNameExact) result.push({ column: 'gd_opening_name', operator: '=', value: filters.openingNameExact })
  if (filters.eco) result.push({ column: 'gd_eco_code', operator: 'LIKE', value: filters.eco })
  if (filters.dateFrom) {
    const unixFrom = Math.floor(new Date(filters.dateFrom).getTime() / 1000)
    result.push({ column: 'gd_end_time', operator: '>=', value: unixFrom })
  }
  if (filters.dateTo) {
    const unixTo = Math.floor(new Date(filters.dateTo + 'T23:59:59').getTime() / 1000)
    result.push({ column: 'gd_end_time', operator: '<=', value: unixTo })
  }
  return result
}
