//==============================================================================================
//  1) DESCRIPTION
//    GameList — filterable, paged table of the player's games, as rs7-chess's GameList: every
//    game on the tablet that matches the filters, newest first, each column's filter above it.
//
//    Parameters:
//      onSelectGame — called with the row when it or its Analyze button is tapped
//      refreshNonce — changed by the caller after a download, to read the games again
//
//  2) NOTES
//    It shows the one active player (changed on the Games screen). Time applies at once. The other
//    filters are drafts, applied by Refresh, which is red while a changed filter waits. From,
//    Color, Opening and ECO are global (the Openings screen sets them); Refresh can't be tapped
//    while From isn't a date. An opening tapped on the Openings screen is matched exactly, until
//    the Opening filter is changed here.
//
//    The Columns button hides and shows columns, remembered on the tablet. A filter on a hidden column
//    stays in play, and the button says so; a column whose filter is in use is marked pale blue. The
//    Refresh / Analyze column is not in the list: it goes only when every other column is hidden, and
//    then no table is drawn.
//
//    Differences from rs7-chess: no #, Player or Game # column (one player at a time); the page and
//    the applied filters last until the app is closed;
//    the table scrolls sideways when the screen is narrower than its columns.
//
//  3) CHANGE HISTORY
//    2026-12-30 — new, from rs7-chess (PLAN_games-analysis-app T5)
//    2026-12-31 — the #, Player and Game # columns removed; Color is a global filter; an opening
//                 from the Openings screen is matched exactly (PLAN_games-analysis-app V1, W4)
//    2027-01-01 — the Columns button (the shared MyColumnPicker); headings from GAME_LIST_HEADINGS
//                 (PLAN_remove-compare-engine-test step 12)
//==============================================================================================

import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native'
import MyColumnPicker from 'rs7-shared-native/MyColumnPicker'
import MyPaginationFooter from 'rs7-shared-native/MyPaginationFooter'
import { MyColumnPicker_highlightDftColor } from 'rs7-shared-native/constants'
import { isSelectionFiltering } from 'rs7-shared-native/isSelectionFiltering'
import { useHiddenColumns } from 'rs7-shared-native/useHiddenColumns'

import ColorSelect from '@/components/filters/ColorSelect'
import FilterActionButton from '@/components/filters/FilterActionButton'
import FilterDateInput, { isValidDate } from '@/components/filters/FilterDateInput'
import FilterNumberRange from '@/components/filters/FilterNumberRange'
import FilterTextInput from '@/components/filters/FilterTextInput'
import FilterTimeClassSelect from '@/components/filters/FilterTimeClassSelect'
import ResultSelect from '@/components/filters/ResultSelect'
import TerminationMultiSelect from '@/components/filters/TerminationMultiSelect'
import {
  APP_FONTS,
  DEFAULT_DATE_FROM_Player,
  GAME_LIST_COLUMN_WIDTHS,
  GAME_LIST_COLUMNS_KEY,
  GAME_LIST_HEADINGS,
  GAME_LIST_ROWS_DEFAULT_Player,
  GAME_LIST_ROWS_OPTIONS_Player,
  GLOBAL_FILTER_BORDER_COLOR,
  OPP_RATING_COLORS,
  OPTIONS_TERMINATION,
  PLACEHOLDER_TEXT_FILTER,
  RESULT_COLORS
} from '@/constants'
import { fetchFilteredGames, getGamesPageCount, type GameFilters } from '@/games'
import { useGlobalFilter, useGlobalFilters } from '@/globalFilterContext'
import type { table_GamesDeconRow } from '@/types'

type ColumnKey = keyof typeof GAME_LIST_COLUMN_WIDTHS

type HideableKey = keyof typeof GAME_LIST_HEADINGS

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
  onSelectGame: (row: table_GamesDeconRow) => void
  refreshNonce: number
}

export default function GameList(props: Props) {
  const { onSelectGame, refreshNonce } = props

  const [draftFilters, setDraftFilters] = useState<GameFilters>({})
  const [filters, setFilters] = useState<GameFilters>({})
  const [currentPage, setCurrentPage] = useState(1)
  const [rowsPerPage, setRowsPerPage] = useState<number>(GAME_LIST_ROWS_DEFAULT_Player)
  const [games, setGames] = useState<table_GamesDeconRow[]>([])
  const [totalCount, setTotalCount] = useState(0)
  const [loading, setLoading] = useState(true)
  const { hiddenKeys, setHiddenKeys, loaded } = useHiddenColumns(GAME_LIST_COLUMNS_KEY)

  const [playerFilter] = useGlobalFilter('player')
  const [timeClassFilter] = useGlobalFilter('timeClass')
  const [rawDateFromFilter] = useGlobalFilter('dateFrom')
  const [openingFilter] = useGlobalFilter('opening')
  const [openingNameExactFilter] = useGlobalFilter('openingNameExact')
  const [ecoFilter] = useGlobalFilter('eco')
  const [colorFilter] = useGlobalFilter('color')
  const setGlobalFilters = useGlobalFilters()
  const dateFromFilter = rawDateFromFilter || DEFAULT_DATE_FROM_Player

  const [draftDateFrom, setDraftDateFrom] = useState(dateFromFilter)
  const [draftOpening, setDraftOpening] = useState(openingFilter)
  const [draftEco, setDraftEco] = useState(ecoFilter)
  const [draftColor, setDraftColor] = useState(colorFilter)

  //
  //  Keeps the draft boxes in step when the global values change from another screen, or from
  //  this list's own Refresh
  //
  useEffect(() => {
    setDraftDateFrom(dateFromFilter)
    setDraftOpening(openingFilter)
    setDraftEco(ecoFilter)
    setDraftColor(colorFilter)
  }, [dateFromFilter, openingFilter, ecoFilter, colorFilter])

  const effectiveFilters: GameFilters = useMemo(
    () => ({
      ...filters,
      timeClass: timeClassFilter || undefined,
      dateFrom: dateFromFilter,
      opening: openingFilter || undefined,
      openingNameExact: openingNameExactFilter || undefined,
      eco: ecoFilter || undefined,
      color: colorFilter || undefined
    }),
    [filters, timeClassFilter, dateFromFilter, openingFilter, openingNameExactFilter, ecoFilter, colorFilter]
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
  //  handleApplyFilters — applies the draft filters, and the draft date, opening, ECO and colour to
  //  the global filters; a changed opening is matched as part of the name again
  //----------------------------------------------------------------------------------------------
  function handleApplyFilters(): void {
    setFilters(draftFilters)
    const openingNameExact = draftOpening === openingFilter ? openingNameExactFilter : ''
    setGlobalFilters({ dateFrom: draftDateFrom, opening: draftOpening, openingNameExact, eco: draftEco, color: draftColor })
  }

  //----------------------------------------------------------------------------------------------
  //  handleRowsPerPage — changes the games per page, back at page 1
  //  Params:  value — games per page
  //----------------------------------------------------------------------------------------------
  function handleRowsPerPage(value: number): void {
    setRowsPerPage(value)
    setCurrentPage(1)
  }

  //----------------------------------------------------------------------------------------------
  //  handleHiddenKeys — changes the columns hidden, and remembers them. A From date left half typed
  //  goes back to the one in use when Date is hidden, as it would block Refresh unseen
  //  Params:  newHiddenKeys — the columns to hide
  //----------------------------------------------------------------------------------------------
  function handleHiddenKeys(newHiddenKeys: string[]): void {
    setHiddenKeys(newHiddenKeys)
    if (newHiddenKeys.includes('date') && !isValidDate(draftDateFrom)) setDraftDateFrom(dateFromFilter)
  }

  const filtersPending =
    filtersKey(draftFilters) !== filtersKey(filters) ||
    draftDateFrom !== dateFromFilter ||
    draftOpening !== openingFilter ||
    draftEco !== ecoFilter ||
    draftColor !== colorFilter
  const refreshVariant = filtersPending ? 'pending' : 'primary'
  const isRefreshDisabled = !isValidDate(draftDateFrom)
  const draftOpponent = draftFilters.opponent ?? ''
  const draftRatingMin = draftFilters.opponentRatingMin ?? ''
  const draftRatingMax = draftFilters.opponentRatingMax ?? ''
  const draftResult = draftFilters.result ?? ''
  const draftTermination = draftFilters.termination ?? []

  const allColumns: ColumnView[] = [
    {
      key: 'date',
      heading: GAME_LIST_HEADINGS.date,
      filter: <FilterDateInput value={draftDateFrom} onChange={setDraftDateFrom} borderColor={GLOBAL_FILTER_BORDER_COLOR} />
    },
    { key: 'color', heading: GAME_LIST_HEADINGS.color, filter: <ColorSelect value={draftColor} onChange={setDraftColor} label='' /> },
    { key: 'timeClass', heading: GAME_LIST_HEADINGS.timeClass, filter: <FilterTimeClassSelect label='' /> },
    {
      key: 'opponent',
      heading: GAME_LIST_HEADINGS.opponent,
      filter: <FilterTextInput value={draftOpponent} onChange={text => updateFilter('opponent', text)} placeholder={PLACEHOLDER_TEXT_FILTER} />
    },
    {
      key: 'opponentRating',
      heading: GAME_LIST_HEADINGS.opponentRating,
      filter: (
        <FilterNumberRange
          min={draftRatingMin}
          max={draftRatingMax}
          onMinChange={value => updateFilter('opponentRatingMin', value)}
          onMaxChange={value => updateFilter('opponentRatingMax', value)}
        />
      )
    },
    { key: 'myRating', heading: GAME_LIST_HEADINGS.myRating, filter: null },
    { key: 'result', heading: GAME_LIST_HEADINGS.result, filter: <ResultSelect value={draftResult} onChange={value => updateFilter('result', value)} label='' /> },
    {
      key: 'termination',
      heading: GAME_LIST_HEADINGS.termination,
      filter: <TerminationMultiSelect selected={draftTermination} onChange={values => updateFilter('termination', values)} label='' />
    },
    {
      key: 'opening',
      heading: GAME_LIST_HEADINGS.opening,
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
      heading: GAME_LIST_HEADINGS.eco,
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
  const filteringKeys: string[] = filteredColumns(effectiveFilters)
  const pickerColumns = Object.entries(GAME_LIST_HEADINGS).map(([key, label]) => ({ key, label, isFiltering: filteringKeys.includes(key) }))
  const columns = allColumns
    .filter(column => !hiddenKeys.includes(column.key))
    .map(column => ({
      ...column,
      filterStyle: [cellStyles[column.key], filteringKeys.includes(column.key) && styles.filtering]
    }))
  const gameRows = games.map(row => ({ row, cells: gameCells(row).filter(cell => !hiddenKeys.includes(cell.key)) }))
  const showTable = loaded && pickerColumns.some(column => !hiddenKeys.includes(column.key))
  const totalPages = Math.max(1, Math.ceil(totalCount / rowsPerPage))
  const showLoading = loading && games.length === 0
  const showNoGames = !loading && games.length === 0
  const showPagination = showTable && totalCount > 0

  return (
    <View style={styles.block}>
      <View style={styles.columnsRow}>
        <MyColumnPicker columns={pickerColumns} hiddenKeys={hiddenKeys} onChange={handleHiddenKeys} />
      </View>
      {showTable && (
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
                <View key={column.key} style={column.filterStyle}>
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
      )}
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
//  filtersKey — the filters as text, to compare two sets whatever order they were set in
//  Params:  filters — the filters
//  Returns: the text
//----------------------------------------------------------------------------------
function filtersKey(filters: GameFilters): string {
  const key = JSON.stringify(Object.entries(filters).sort(([a], [b]) => a.localeCompare(b)))
  return key
}

//----------------------------------------------------------------------------------
//  filteredColumns — the columns whose filter is in use; From counts once it is not the date the
//  app starts with
//  Params:  filters — the filters applied
//  Returns: the columns, in table order
//----------------------------------------------------------------------------------
function filteredColumns(filters: GameFilters): HideableKey[] {
  const { opponentRatingMin = 0, opponentRatingMax = 0 } = filters
  //
  //  games.ts ignores a rating range whose minimum is above its maximum
  //
  const isRatingOverlap = opponentRatingMax > 0 && opponentRatingMin > opponentRatingMax
  const isRatingFiltered = !isRatingOverlap && (opponentRatingMin > 0 || opponentRatingMax > 0)
  const isFiltered: Record<HideableKey, boolean> = {
    date: filters.dateFrom !== DEFAULT_DATE_FROM_Player,
    color: Boolean(filters.color),
    timeClass: Boolean(filters.timeClass),
    opponent: Boolean(filters.opponent),
    opponentRating: isRatingFiltered,
    myRating: false,
    result: Boolean(filters.result),
    termination: isSelectionFiltering(filters.termination ?? [], OPTIONS_TERMINATION.length),
    opening: Boolean(filters.opening) || Boolean(filters.openingNameExact),
    eco: Boolean(filters.eco)
  }
  const allKeys = Object.keys(GAME_LIST_HEADINGS) as HideableKey[]
  const keys = allKeys.filter(key => isFiltered[key])
  return keys
}

//----------------------------------------------------------------------------------
//  gameCells — one game's cells, in column order, as rs7-chess shows them
//  Params:  row — the game
//  Returns: the cells (the Analyze button is drawn by the table)
//----------------------------------------------------------------------------------
export function gameCells(row: table_GamesDeconRow): CellView[] {
  const playerRating = row.gd_player_color === 'white' ? row.gd_white_rating : row.gd_black_rating
  const isLostToWeaker = row.gd_player_result === 'loss' && row.gd_opponent_rating < playerRating
  const isBeatStronger = row.gd_player_result === 'win' && row.gd_opponent_rating > playerRating
  let oppRatingColor: string | undefined
  if (isLostToWeaker) oppRatingColor = OPP_RATING_COLORS.lostToWeaker
  else if (isBeatStronger) oppRatingColor = OPP_RATING_COLORS.beatStronger
  const cells: CellView[] = [
    { key: 'date', text: dateText(row.gd_end_time) },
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
  date: { ...cell, width: GAME_LIST_COLUMN_WIDTHS.date },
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
  columnsRow: { flexDirection: 'row' },
  filtering: { backgroundColor: MyColumnPicker_highlightDftColor, borderRadius: 6, paddingVertical: 4, paddingLeft: 4, paddingRight: 4 },
  table: { backgroundColor: '#ffffff', borderRadius: 8, padding: 8 },
  row: { flexDirection: 'row' },
  filterRow: { flexDirection: 'row', paddingVertical: 4 },
  gameRow: { flexDirection: 'row', paddingVertical: 4, borderBottomWidth: 1, borderBottomColor: '#f3f4f6' },
  heading: { fontFamily: APP_FONTS.bold, fontSize: 12, color: '#6b7280' },
  text: { fontFamily: APP_FONTS.regular, fontSize: 13, color: '#000000' },
  note: { fontFamily: APP_FONTS.regular, fontSize: 13, color: '#6b7280', paddingVertical: 16 }
})
