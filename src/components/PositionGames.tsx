//==============================================================================================
//  1) DESCRIPTION
//    PositionGames — the "Moves" and "Games" boxes for the position on the board, as the Players
//    panel of rs7-chess's src/ui/board/ChessBoardView_shared.tsx: the moves the player's games went
//    on with, and those games. Tapping a move narrows Games to it; tapping it again shows them all.
//
//    Parameters:
//      fen          — the position on the board
//      player       — the player's username
//      currentGdid  — the open game, marked in the list; null when it has no number
//      onSelectGame — called with the game tapped
//
//  2) NOTES
//    Works for any position: the game's own, a variation's, or one reached by moving a piece.
//    Positions before move MIN_ANALYSIS_MOVE_Player or after MAX_ANALYSIS_MOVE_Player find nothing.
//    While new games' positions are still being recorded a line says so, as the lists are not
//    complete; they are read again when that ends.
//
//    rs7-chess keeps this in the board's own component; here it is separate, so its queries and
//    paging don't redraw the board.
//
//  3) CHANGE HISTORY
//    2026-12-31 — new, from rs7-chess (PLAN_games-analysis-app X5)
//==============================================================================================

import { useEffect, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import MyListBox from 'rs7-shared-native/MyListBox'
import MyPaginationFooter from 'rs7-shared-native/MyPaginationFooter'

import {
  fetchGamesForPosition_player,
  getGamesForPositionCount_player,
  getMoveSummaryForPosition_player,
  type MoveRow,
  type PositionGameHit
} from '@/chessdb_player'
import GamesListTable, { type GamesListRow } from '@/components/GamesListTable'
import MovesListTable, { type MovesListRow } from '@/components/MovesListTable'
import { APP_BAR_COLOR, APP_FONTS, POSITION_GAMES_ROWS_DEFAULT, POSITION_GAMES_ROWS_OPTIONS, PREPARING_POSITIONS_TEXT } from '@/constants'
import { usePlayers } from '@/playerContext'

type Props = {
  fen: string
  player: string
  currentGdid: number | null
  onSelectGame: (hit: PositionGameHit) => void
}

export default function PositionGames(props: Props) {
  const { fen, player, currentGdid, onSelectGame } = props

  const [moveSummary, setMoveSummary] = useState<MoveRow[]>([])
  const [selectedPositionMove, setSelectedPositionMove] = useState<string | null>(null)
  const [positionGames, setPositionGames] = useState<PositionGameHit[]>([])
  const [positionGamesTotalRows, setPositionGamesTotalRows] = useState(0)
  const [positionGamesPage, setPositionGamesPage] = useState(1)
  const [positionGamesRowsPerPage, setPositionGamesRowsPerPage] = useState<number>(POSITION_GAMES_ROWS_DEFAULT)

  const { isPreparingPositions } = usePlayers()

  //
  //  The moves played from the position; another position starts with none chosen
  //
  useEffect(() => {
    let cancelled = false

    async function load() {
      setSelectedPositionMove(null)
      const rows = await getMoveSummaryForPosition_player(fen, player)
      if (!cancelled) setMoveSummary(rows)
    }
    load()
    return () => {
      cancelled = true
    }
  }, [fen, player, isPreparingPositions])

  //
  //  Another position or move starts again at page 1
  //
  useEffect(() => {
    setPositionGamesPage(1)
    setPositionGamesTotalRows(0)
  }, [fen, player, selectedPositionMove])

  useEffect(() => {
    let cancelled = false

    async function load() {
      const move = selectedPositionMove ?? undefined
      const games = await fetchGamesForPosition_player(fen, player, positionGamesPage, positionGamesRowsPerPage, move)
      const totalRows = await getGamesForPositionCount_player(fen, player, move)
      if (cancelled) return
      setPositionGames(games)
      setPositionGamesTotalRows(totalRows)
    }
    load()
    return () => {
      cancelled = true
    }
  }, [fen, player, positionGamesPage, positionGamesRowsPerPage, selectedPositionMove, isPreparingPositions])

  //----------------------------------------------------------------------------------------------
  //  handleRowsPerPage — changes the games per page, back at page 1
  //  Params:  value — games per page
  //----------------------------------------------------------------------------------------------
  function handleRowsPerPage(value: number): void {
    setPositionGamesRowsPerPage(value)
    setPositionGamesPage(1)
  }

  //----------------------------------------------------------------------------------------------
  //  handleRowClick — a game tapped; the open game itself does nothing
  //  Params:  key — its row's key
  //----------------------------------------------------------------------------------------------
  function handleRowClick(key: string): void {
    const hit = gameRows.find(row => row.key === key)?.hit
    if (hit !== undefined && hit.gdid !== currentGdid) onSelectGame(hit)
  }

  const showMoveSummary = moveSummary.length > 0
  const showNoMoveSummary = !showMoveSummary
  const moveSummaryRows: MovesListRow[] = moveSummary.map(row => ({
    key: row.move_played,
    move: row.move_played,
    times: row.mov_times,
    white: row.white,
    draws: row.draws,
    black: row.black,
    eval: row.pose_cp
  }))
  //
  //  A game that reached the position twice is listed twice, so the key needs its place too
  //
  const gameRows = positionGames.map((hit, index) => ({ key: `${hit.gdid}-${index}`, hit }))
  const positionGamesRows = gameRows.map(({ key, hit }) => gamesListRow(key, hit))
  const currentKey = gameRows.find(row => row.hit.gdid === currentGdid)?.key ?? null
  const showPositionGames = positionGames.length > 0
  const showNoPositionGames = !showPositionGames
  const positionGamesTotalPages = Math.max(1, Math.ceil(positionGamesTotalRows / positionGamesRowsPerPage))
  const showPagination = positionGamesTotalPages > 1

  return (
    <View style={styles.boxes}>
      {isPreparingPositions && <Text style={styles.note}>{PREPARING_POSITIONS_TEXT}</Text>}
      <MyListBox heading='Moves' collapsible borderColor={APP_BAR_COLOR} backgroundColor='#ffffff'>
        {showNoMoveSummary && <Text style={styles.note}>No games reached this position.</Text>}
        {showMoveSummary && (
          <MovesListTable rows={moveSummaryRows} selectedMove={selectedPositionMove} onSelectMove={setSelectedPositionMove} />
        )}
      </MyListBox>
      {showMoveSummary && (
        <MyListBox heading='Games' collapsible borderColor={APP_BAR_COLOR} backgroundColor='#ffffff'>
          {showNoPositionGames && <Text style={styles.note}>No games match the selected move.</Text>}
          {showPositionGames && <GamesListTable rows={positionGamesRows} currentKey={currentKey} onRowClick={handleRowClick} />}
          {showPagination && (
            <MyPaginationFooter
              totalPages={positionGamesTotalPages}
              statecurrentPage={positionGamesPage}
              setStateCurrentPage={setPositionGamesPage}
              rowsPerPage={positionGamesRowsPerPage}
              setRowsPerPage={handleRowsPerPage}
              rowsOptions={POSITION_GAMES_ROWS_OPTIONS}
              totalRows={positionGamesTotalRows}
            />
          )}
        </MyListBox>
      )}
    </View>
  )
}

//----------------------------------------------------------------------------------
//  gamesListRow — one game as a GamesListTable row
//  Params:  key — the row's key
//           hit — the game
//  Returns: the row
//----------------------------------------------------------------------------------
function gamesListRow(key: string, hit: PositionGameHit): GamesListRow {
  const row: GamesListRow = {
    key,
    move: hit.move_played,
    white: hit.white_username,
    whiteRating: hit.white_rating,
    whiteIsTracked: hit.white_username === hit.player,
    black: hit.black_username,
    blackRating: hit.black_rating,
    blackIsTracked: hit.black_username === hit.player,
    date: hit.date,
    result: hit.result,
    termination: hit.termination
  }
  return row
}

const styles = StyleSheet.create({
  boxes: { gap: 8, marginTop: 12 },
  note: { fontFamily: APP_FONTS.regular, fontSize: 13, color: '#6b7280' }
})
