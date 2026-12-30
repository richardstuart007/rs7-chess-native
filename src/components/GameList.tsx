//==============================================================================================
//  1) DESCRIPTION
//    GameList — filterable, paged table of the players' games, as rs7-chess's GameList: every
//    game on the tablet that matches the filters, newest first, each column's filter above it.
//
//    Parameters:
//      players      — the players on the tablet
//      onSelectGame — called with the row when it or its Analyze button is tapped
//      refreshNonce — changed by the caller after a download, to read the games again
//
//  2) NOTES
//    Player and Time apply at once. The other filters are drafts, applied by Refresh, which is
//    red while a changed filter waits. From, Opening and ECO are global (every screen shares
//    them); Refresh can't be tapped while From isn't a date.
//
//    Differences from rs7-chess: the page and the applied filters last until the app is closed;
//    the table scrolls sideways when the screen is narrower than its columns.
//
//  3) CHANGE HISTORY
//    2026-12-30 — new, from rs7-chess (PLAN_games-analysis-app T5)
//==============================================================================================

import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import MyPaginationFooter from 'rs7-shared-native/MyPaginationFooter'

import ColorSelect from '@/components/filters/ColorSelect'
import FilterActionButton from '@/components/filters/FilterActionButton'
import FilterDateInput, { isValidDate } from '@/components/filters/FilterDateInput'
import FilterNumberRange from '@/components/filters/FilterNumberRange'
import FilterPlayerSelect from '@/components/filters/FilterPlayerSelect'
import FilterTextInput from '@/components/filters/FilterTextInput'
import FilterTimeClassSelect from '@/components/filters/FilterTimeClassSelect'
import ResultSelect from '@/components/filters/ResultSelect'
import TerminationMultiSelect from '@/components/filters/TerminationMultiSelect'
import {
  APP_FONTS,
  DEFAULT_DATE_FROM_Player,
  GAME_LIST_COLUMN_WIDTHS,
  GAME_LIST_ROWS_DEFAULT_Player,
  GAME_LIST_ROWS_OPTIONS_Player,
  GLOBAL_FILTER_BORDER_COLOR,
  OPP_RATING_COLORS,
  PLACEHOLDER_TEXT_FILTER,
  RESULT_COLORS
} from '@/constants'
import { fetchFilteredGames, getGamesPageCount, type GameFilters } from '@/games'
import { useGlobalFilter, useGlobalFilters } from '@/globalFilterContext'
import type { table_GamesDeconRow } from '@/types'

type ColumnKey = keyof typeof GAME_LIST_COLUMN_WIDTHS

type ColumnView = {
  key: ColumnKey
  heading: string
  filter: ReactNode
}

type CellView = {
  key: ColumnKey
  text: string
  color?: string
}

type Props = {
  players: string[]
  onSelectGame: (row: table_GamesDeconRow) => void
  refreshNonce: number
}

export default function GameList(props: Props) {
  const { players, onSelectGame, refreshNonce } = props

  const [draftFilters, setDraftFilters] = useState<GameFilters>({})
  const [filters, setFilters] = useState<GameFilters>({})
  const [currentPage, setCurrentPage] = useState(1)
  const [rowsPerPage, setRowsPerPage] = useState<number>(GAME_LIST_ROWS_DEFAULT_Player)
  const [games, setGames] = useState<table_GamesDeconRow[]>([])
  const [totalCount, setTotalCount] = useState(0)
  const [loading, setLoading] = useState(true)

  const [playerFilter] = useGlobalFilter('player')
  const [timeClassFilter] = useGlobalFilter('timeClass')
  const [rawDateFromFilter] = useGlobalFilter('dateFrom')
  const [openingFilter] = useGlobalFilter('opening')
  const [ecoFilter] = useGlobalFilter('eco')
  const setGlobalFilters = useGlobalFilters()
  const dateFromFilter = rawDateFromFilter || DEFAULT_DATE_FROM_Player

  const [draftDateFrom, setDraftDateFrom] = useState(dateFromFilter)
  const [draftOpening, setDraftOpening] = useState(openingFilter)
  const [draftEco, setDraftEco] = useState(ecoFilter)

  //
  //  Keeps the draft boxes in step when the global values change from another screen, or from
  //  this list's own Refresh
  //
  useEffect(() => {
    setDraftDateFrom(dateFromFilter)
    setDraftOpening(openingFilter)
    setDraftEco(ecoFilter)
  }, [dateFromFilter, openingFilter, ecoFilter])

  const effectiveFilters: GameFilters = useMemo(
    () => ({
      ...filters,
      timeClass: timeClassFilter || undefined,
      dateFrom: dateFromFilter,
      opening: openingFilter || undefined,
      eco: ecoFilter || undefined
    }),
    [filters, timeClassFilter, dateFromFilter, openingFilter, ecoFilter]
  )

  //
  //  Any change of player or filters starts again at page 1
  //
  useEffect(() => {
    setCurrentPage(1)
  }, [playerFilter, effectiveFilters])

  useEffect(() => {
    let cancelled = false

    async function fetchPage() {
      setLoading(true)
      const queryPlayers = playerFilter ? [playerFilter] : []
      const count = await getGamesPageCount(queryPlayers, effectiveFilters, 1)
      const rows = await fetchFilteredGames(queryPlayers, effectiveFilters, currentPage, rowsPerPage)
      if (cancelled) return
      setTotalCount(count)
      setGames(rows)
      setLoading(false)
    }
    fetchPage()
    return () => {
      cancelled = true
    }
  }, [playerFilter, effectiveFilters, currentPage, rowsPerPage, refreshNonce])

  //----------------------------------------------------------------------------------------------
  //  updateFilter — sets one draft filter, or clears it when the value is empty
  //  Params:  changes — the filter and its new value ('' , null or [] clears it)
  //----------------------------------------------------------------------------------------------
  function updateFilter<K extends keyof GameFilters>(key: K, value: GameFilters[K] | '' | null): void {
    setDraftFilters(prev => {
      const next = { ...prev }
      const isEmpty = value === '' || value === null || value === undefined || (Array.isArray(value) && value.length === 0)
      if (isEmpty) delete next[key]
      else next[key] = value as GameFilters[K]
      return next
    })
  }

  //----------------------------------------------------------------------------------------------
  //  handleApplyFilters — applies the draft filters, and the draft date, opening and ECO to the
  //  global filters
  //----------------------------------------------------------------------------------------------
  function handleApplyFilters(): void {
    setFilters(draftFilters)
    setGlobalFilters({ dateFrom: draftDateFrom, opening: draftOpening, eco: draftEco })
  }

  //----------------------------------------------------------------------------------------------
  //  handleRowsPerPage — changes the games per page, back at page 1
  //  Params:  value — games per page
  //----------------------------------------------------------------------------------------------
  function handleRowsPerPage(value: number): void {
    setRowsPerPage(value)
    setCurrentPage(1)
  }

  const filtersPending =
    filtersKey(draftFilters) !== filtersKey(filters) ||
    draftDateFrom !== dateFromFilter ||
    draftOpening !== openingFilter ||
    draftEco !== ecoFilter
  const refreshVariant = filtersPending ? 'pending' : 'primary'
  const isRefreshDisabled = !isValidDate(draftDateFrom)
  const draftGdid = draftFilters.gdid === undefined ? '' : String(draftFilters.gdid)
  const draftColor = draftFilters.color ?? ''
  const draftOpponent = draftFilters.opponent ?? ''
  const draftRatingMin = draftFilters.opponentRatingMin ?? ''
  const draftRatingMax = draftFilters.opponentRatingMax ?? ''
  const draftResult = draftFilters.result ?? ''
  const draftTermination = draftFilters.termination ?? []

  const columns: ColumnView[] = [
    { key: 'number', heading: '#', filter: null },
    { key: 'player', heading: 'Player', filter: <FilterPlayerSelect players={players} label='' /> },
    {
      key: 'date',
      heading: 'Date',
      filter: <FilterDateInput value={draftDateFrom} onChange={setDraftDateFrom} borderColor={GLOBAL_FILTER_BORDER_COLOR} />
    },
    { key: 'gdid', heading: 'Game #', filter: <FilterTextInput value={draftGdid} onChange={text => updateFilter('gdid', digitsOf(text))} /> },
    { key: 'color', heading: 'Color', filter: <ColorSelect value={draftColor} onChange={value => updateFilter('color', value)} label='' /> },
    { key: 'timeClass', heading: 'Time', filter: <FilterTimeClassSelect label='' /> },
    {
      key: 'opponent',
      heading: 'Opponent',
      filter: <FilterTextInput value={draftOpponent} onChange={text => updateFilter('opponent', text)} placeholder={PLACEHOLDER_TEXT_FILTER} />
    },
    {
      key: 'opponentRating',
      heading: 'Opp. rating',
      filter: (
        <FilterNumberRange
          min={draftRatingMin}
          max={draftRatingMax}
          onMinChange={value => updateFilter('opponentRatingMin', value)}
          onMaxChange={value => updateFilter('opponentRatingMax', value)}
        />
      )
    },
    { key: 'myRating', heading: 'My rating', filter: null },
    { key: 'result', heading: 'Result', filter: <ResultSelect value={draftResult} onChange={value => updateFilter('result', value)} label='' /> },
    {
      key: 'termination',
      heading: 'Termination',
      filter: <TerminationMultiSelect selected={draftTermination} onChange={values => updateFilter('termination', values)} label='' />
    },
    {
      key: 'opening',
      heading: 'Opening',
      filter: (
        <FilterTextInput
          value={draftOpening}
          onChange={setDraftOpening}
          placeholder={PLACEHOLDER_TEXT_FILTER}
          borderColor={GLOBAL_FILTER_BORDER_COLOR}
        />
      )
    },
    {
      key: 'eco',
      heading: 'ECO',
      filter: <FilterTextInput value={draftEco} onChange={text => setDraftEco(text.toUpperCase())} borderColor={GLOBAL_FILTER_BORDER_COLOR} />
    },
    {
      key: 'action',
      heading: '',
      filter: (
        <FilterActionButton onPress={handleApplyFilters} variant={refreshVariant} disabled={isRefreshDisabled}>
          Refresh
        </FilterActionButton>
      )
    }
  ]
  const firstNumber = (currentPage - 1) * rowsPerPage + 1
  const gameRows = games.map((row, index) => ({ row, cells: gameCells(row, firstNumber + index) }))
  const totalPages = Math.max(1, Math.ceil(totalCount / rowsPerPage))
  const showLoading = loading && games.length === 0
  const showNoGames = !loading && games.length === 0
  const showPagination = totalCount > 0

  return (
    <View style={styles.block}>
      <ScrollView horizontal keyboardShouldPersistTaps='handled' contentContainerStyle={styles.table}>
        <View>
          <View style={styles.row}>
            {columns.map(column => (
              <View key={column.key} style={cellStyles[column.key]}>
                <Text style={styles.heading}>{column.heading}</Text>
              </View>
            ))}
          </View>
          <View style={styles.filterRow}>
            {columns.map(column => (
              <View key={column.key} style={cellStyles[column.key]}>
                {column.filter}
              </View>
            ))}
          </View>
          {showLoading && <Text style={styles.note}>Loading...</Text>}
          {showNoGames && <Text style={styles.note}>No games found. Try adjusting your filters or download older months.</Text>}
          {gameRows.map(({ row, cells }) => (
            <Pressable key={row.gd_gdid} onPress={() => onSelectGame(row)} accessibilityRole='button' style={styles.gameRow}>
              {cells.map(cell => (
                <View key={cell.key} style={cellStyles[cell.key]}>
                  <Text style={[styles.text, { color: cell.color }]} numberOfLines={1}>
                    {cell.text}
                  </Text>
                </View>
              ))}
              <View style={cellStyles.action}>
                <FilterActionButton onPress={() => onSelectGame(row)}>Analyze</FilterActionButton>
              </View>
            </Pressable>
          ))}
        </View>
      </ScrollView>
      {showPagination && (
        <MyPaginationFooter
          totalPages={totalPages}
          statecurrentPage={currentPage}
          setStateCurrentPage={setCurrentPage}
          rowsPerPage={rowsPerPage}
          setRowsPerPage={handleRowsPerPage}
          rowsOptions={GAME_LIST_ROWS_OPTIONS_Player}
          totalRows={totalCount}
        />
      )}
    </View>
  )
}

//----------------------------------------------------------------------------------
//  digitsOf — the number typed in a text box
//  Params:  text — the text
//  Returns: its digits as a number, or null when there are none
//----------------------------------------------------------------------------------
function digitsOf(text: string): number | null {
  const digits = text.replace(/\D/g, '')
  const value = digits === '' ? null : Number(digits)
  return value
}

//----------------------------------------------------------------------------------
//  filtersKey — the filters as text, to compare two sets whatever order they were set in
//  Params:  filters — the filters
//  Returns: the text
//----------------------------------------------------------------------------------
function filtersKey(filters: GameFilters): string {
  const key = JSON.stringify(Object.entries(filters).sort(([a], [b]) => a.localeCompare(b)))
  return key
}

//----------------------------------------------------------------------------------
//  gameCells — one game's cells, in column order, as rs7-chess shows them
//  Params:  row        — the game
//           gameNumber — its place in the list, from 1
//  Returns: the cells (the Analyze button is drawn by the table)
//----------------------------------------------------------------------------------
export function gameCells(row: table_GamesDeconRow, gameNumber: number): CellView[] {
  const playerRating = row.gd_player_color === 'white' ? row.gd_white_rating : row.gd_black_rating
  const isLostToWeaker = row.gd_player_result === 'loss' && row.gd_opponent_rating < playerRating
  const isBeatStronger = row.gd_player_result === 'win' && row.gd_opponent_rating > playerRating
  let oppRatingColor: string | undefined
  if (isLostToWeaker) oppRatingColor = OPP_RATING_COLORS.lostToWeaker
  else if (isBeatStronger) oppRatingColor = OPP_RATING_COLORS.beatStronger
  const cells: CellView[] = [
    { key: 'number', text: String(gameNumber) },
    { key: 'player', text: row.gd_player },
    { key: 'date', text: dateText(row.gd_end_time) },
    { key: 'gdid', text: String(row.gd_gdid) },
    { key: 'color', text: row.gd_player_color },
    { key: 'timeClass', text: row.gd_time_class },
    { key: 'opponent', text: row.gd_opponent_username },
    { key: 'opponentRating', text: String(row.gd_opponent_rating), color: oppRatingColor },
    { key: 'myRating', text: String(playerRating) },
    { key: 'result', text: row.gd_player_result, color: RESULT_COLORS[row.gd_player_result] },
    { key: 'termination', text: row.gd_termination ?? '' },
    { key: 'opening', text: row.gd_opening_name || 'Unknown' },
    { key: 'eco', text: row.gd_eco_code ?? '' }
  ]
  return cells
}

//----------------------------------------------------------------------------------
//  dateText — when a game ended
//  Params:  end_time — seconds since 1970
//  Returns: e.g. '24/12/26 14:05'
//----------------------------------------------------------------------------------
function dateText(end_time: number): string {
  const date = new Date(end_time * 1000)
  const day = [date.getDate(), date.getMonth() + 1, date.getFullYear() % 100].map(twoDigits).join('/')
  const time = [date.getHours(), date.getMinutes()].map(twoDigits).join(':')
  const text = `${day} ${time}`
  return text
}

//----------------------------------------------------------------------------------
//  twoDigits — a number with a leading zero
//  Params:  value — 0 to 99
//  Returns: e.g. '05'
//----------------------------------------------------------------------------------
function twoDigits(value: number): string {
  const text = String(value).padStart(2, '0')
  return text
}

const cell = { justifyContent: 'center', paddingRight: 8 } as const

const cellStyles = StyleSheet.create({
  number: { ...cell, width: GAME_LIST_COLUMN_WIDTHS.number },
  player: { ...cell, width: GAME_LIST_COLUMN_WIDTHS.player },
  date: { ...cell, width: GAME_LIST_COLUMN_WIDTHS.date },
  gdid: { ...cell, width: GAME_LIST_COLUMN_WIDTHS.gdid },
  color: { ...cell, width: GAME_LIST_COLUMN_WIDTHS.color },
  timeClass: { ...cell, width: GAME_LIST_COLUMN_WIDTHS.timeClass },
  opponent: { ...cell, width: GAME_LIST_COLUMN_WIDTHS.opponent },
  opponentRating: { ...cell, width: GAME_LIST_COLUMN_WIDTHS.opponentRating },
  myRating: { ...cell, width: GAME_LIST_COLUMN_WIDTHS.myRating },
  result: { ...cell, width: GAME_LIST_COLUMN_WIDTHS.result },
  termination: { ...cell, width: GAME_LIST_COLUMN_WIDTHS.termination },
  opening: { ...cell, width: GAME_LIST_COLUMN_WIDTHS.opening },
  eco: { ...cell, width: GAME_LIST_COLUMN_WIDTHS.eco },
  action: { ...cell, width: GAME_LIST_COLUMN_WIDTHS.action }
})

const styles = StyleSheet.create({
  block: { gap: 8 },
  table: { backgroundColor: '#ffffff', borderRadius: 8, padding: 8 },
  row: { flexDirection: 'row' },
  filterRow: { flexDirection: 'row', paddingVertical: 4 },
  gameRow: { flexDirection: 'row', paddingVertical: 4, borderBottomWidth: 1, borderBottomColor: '#f3f4f6' },
  heading: { fontFamily: APP_FONTS.bold, fontSize: 12, color: '#6b7280' },
  text: { fontFamily: APP_FONTS.regular, fontSize: 13, color: '#000000' },
  note: { fontFamily: APP_FONTS.regular, fontSize: 13, color: '#6b7280', paddingVertical: 16 }
})
