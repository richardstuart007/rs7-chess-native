//==============================================================================================
//  1) DESCRIPTION
//    OpeningScoreChart — bar chart of score % by opening, as rs7-chess's
//    src/ui/charts/OpeningScoreChart.tsx: one row per opening with its ECO code and name, a bar, the
//    score and the number of games. Tapping a row hands the opening to onSelectOpening.
//
//    Parameters:
//      onSelectOpening — called with the opening tapped and the filters it was counted with
//
//  2) NOTES
//    No filter reads the games again by itself: Colour, Time, Min games, From, Show and From date
//    wait for Refresh, which is red meanwhile. Colour, Min games, From and Show are kept until the
//    app is closed (rs7-chess: in the browser's session). Time and From date are global.
//
//    Differences from rs7-chess: rows drawn with plain views (recharts is web-only); the games count
//    is always shown (there: on hover); no Player filter (the player on the Games screen).
//
//  3) CHANGE HISTORY
//    2026-12-31 — new, from rs7-chess (PLAN_games-analysis-app W3)
//==============================================================================================

import { useEffect, useState } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'

import ColorSelect from '@/components/filters/ColorSelect'
import FilterActionButton from '@/components/filters/FilterActionButton'
import FilterDateInput, { isValidDate } from '@/components/filters/FilterDateInput'
import FilterSelect from '@/components/filters/FilterSelect'
import FilterTimeClassSelect from '@/components/filters/FilterTimeClassSelect'
import {
  APP_FONTS,
  DEFAULT_DATE_FROM_Player,
  DEFAULT_MIN_GAMES_Player,
  DEFAULT_OPENINGS_SHOW,
  DEFAULT_OPENINGS_SORT_FROM,
  GLOBAL_FILTER_BORDER_COLOR,
  GRAPH_FILTER_WIDTH,
  OPENING_ROW_HEIGHT,
  OPENING_SCORE_COLORS,
  OPENING_SCORE_LIMITS,
  OPTIONS_MIN_GAMES,
  OPTIONS_OPENINGS_SHOW,
  OPTIONS_OPENINGS_SORT_FROM
} from '@/constants'
import { getOpeningScores } from '@/games'
import { useGlobalFilter } from '@/globalFilterContext'
import type { OpeningScore } from '@/types'

type OwnFilters = {
  color: string
  minGames: string
  from: string
  resultsCount: string
}

export type AppliedOpeningFilters = OwnFilters & {
  timeClass: string
  dateFrom: string
}

type Props = {
  onSelectOpening: (opening: OpeningScore, applied: AppliedOpeningFilters) => void
}

//
//  This chart's own filters as last left, for the next time the screen is opened
//
let savedOwnFilters: OwnFilters = {
  color: '',
  minGames: DEFAULT_MIN_GAMES_Player,
  from: DEFAULT_OPENINGS_SORT_FROM,
  resultsCount: DEFAULT_OPENINGS_SHOW
}

export default function OpeningScoreChart(props: Props) {
  const { onSelectOpening } = props

  const [playerFilter] = useGlobalFilter('player')
  const [timeClassFilter] = useGlobalFilter('timeClass')
  const [rawDateFromFilter, setDateFromFilter] = useGlobalFilter('dateFrom')
  const dateFromFilter = rawDateFromFilter || DEFAULT_DATE_FROM_Player

  const [ownFilters, setOwnFilters] = useState<OwnFilters>(savedOwnFilters)
  const [draftDateFrom, setDraftDateFrom] = useState(dateFromFilter)
  const [applied, setApplied] = useState<AppliedOpeningFilters>({ ...savedOwnFilters, timeClass: timeClassFilter, dateFrom: dateFromFilter })
  const [openingScores, setOpeningScores] = useState<OpeningScore[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false

    async function load() {
      setLoading(true)
      const queryPlayers = playerFilter ? [playerFilter] : []
      const sortDir = applied.from === 'Best' ? 'DESC' : 'ASC'
      const rows = await getOpeningScores(
        queryPlayers,
        applied.color,
        Number(applied.minGames),
        Number(applied.resultsCount),
        sortDir,
        applied.dateFrom,
        applied.timeClass
      )
      if (cancelled) return
      setOpeningScores(rows)
      setLoading(false)
    }
    load()
    return () => {
      cancelled = true
    }
  }, [playerFilter, applied])

  //----------------------------------------------------------------------------------------------
  //  updateOwnFilter — changes one of this chart's own filters, and remembers it
  //  Params:  changes — the filter and its new value
  //----------------------------------------------------------------------------------------------
  function updateOwnFilter(changes: Partial<OwnFilters>): void {
    const changed = { ...ownFilters, ...changes }
    savedOwnFilters = changed
    setOwnFilters(changed)
  }

  //----------------------------------------------------------------------------------------------
  //  handleRefresh — applies every filter and reads the games again
  //----------------------------------------------------------------------------------------------
  function handleRefresh(): void {
    setDateFromFilter(draftDateFrom)
    setApplied({ ...ownFilters, timeClass: timeClassFilter, dateFrom: draftDateFrom })
  }

  const { color, minGames, from, resultsCount } = ownFilters
  const filtersPending =
    color !== applied.color ||
    minGames !== applied.minGames ||
    from !== applied.from ||
    resultsCount !== applied.resultsCount ||
    timeClassFilter !== applied.timeClass ||
    draftDateFrom !== applied.dateFrom
  const refreshVariant = filtersPending ? 'pending' : 'primary'
  const refreshLabel = loading ? 'Fetching...' : 'Refresh'
  const isRefreshDisabled = loading || !isValidDate(draftDateFrom)
  const rows = openingScores.map(openingRow)
  const showNoData = !loading && rows.length === 0
  const showRows = rows.length > 0
  const noDataText = `No openings with ${applied.minGames}+ games.`

  return (
    <View style={styles.box}>
      <View style={styles.filters}>
        <View style={styles.select}>
          <ColorSelect value={color} onChange={value => updateOwnFilter({ color: value })} />
        </View>
        <View style={styles.select}>
          <FilterTimeClassSelect />
        </View>
        <View style={styles.select}>
          <FilterSelect label='Min games' options={OPTIONS_MIN_GAMES} value={minGames} onChange={value => updateOwnFilter({ minGames: value })} />
        </View>
        <View style={styles.select}>
          <FilterSelect label='From' options={OPTIONS_OPENINGS_SORT_FROM} value={from} onChange={value => updateOwnFilter({ from: value })} />
        </View>
        <View style={styles.select}>
          <FilterSelect label='Show' options={OPTIONS_OPENINGS_SHOW} value={resultsCount} onChange={value => updateOwnFilter({ resultsCount: value })} />
        </View>
        <View style={styles.select}>
          <FilterDateInput label='From date' value={draftDateFrom} onChange={setDraftDateFrom} borderColor={GLOBAL_FILTER_BORDER_COLOR} />
        </View>
        <FilterActionButton onPress={handleRefresh} variant={refreshVariant} disabled={isRefreshDisabled}>
          {refreshLabel}
        </FilterActionButton>
      </View>

      {showNoData && <Text style={styles.note}>{noDataText}</Text>}
      {showRows && <Text style={styles.note}>Tap an opening to see its games</Text>}
      {rows.map(row => (
        <Pressable key={row.key} onPress={() => onSelectOpening(row.opening, applied)} accessibilityRole='button' style={styles.row}>
          <Text style={styles.label} numberOfLines={1}>
            {row.label}
          </Text>
          <View style={styles.track}>
            <View style={row.barStyle} />
          </View>
          <Text style={styles.score}>{row.scoreText}</Text>
          <Text style={styles.games}>{row.gamesText}</Text>
        </Pressable>
      ))}
    </View>
  )
}

//----------------------------------------------------------------------------------
//  openingRow — one opening, ready to show
//  Params:  opening — the opening
//  Returns: its key, texts and bar
//----------------------------------------------------------------------------------
function openingRow(opening: OpeningScore) {
  const { gd_eco_code, gd_opening_name, games, score_pct } = opening
  const row = {
    opening,
    key: `${gd_eco_code} ${gd_opening_name}`,
    label: `${gd_eco_code} ${gd_opening_name || 'Unknown'}`,
    scoreText: `${score_pct}%`,
    gamesText: `${games} games`,
    barStyle: [styles.bar, { width: `${score_pct}%` as const, backgroundColor: barColor(score_pct) }]
  }
  return row
}

//----------------------------------------------------------------------------------
//  barColor — a bar's colour by score percentage
//  Params:  score — the opening's score percentage
//  Returns: green from 60, grey from 40, else red
//----------------------------------------------------------------------------------
export function barColor(score: number): string {
  if (score >= OPENING_SCORE_LIMITS.good) return OPENING_SCORE_COLORS.good
  if (score >= OPENING_SCORE_LIMITS.middling) return OPENING_SCORE_COLORS.middling
  return OPENING_SCORE_COLORS.poor
}

const styles = StyleSheet.create({
  box: { backgroundColor: '#ffffff', borderRadius: 8, padding: 12, gap: 4 },
  filters: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', gap: 12, marginBottom: 8 },
  select: { width: GRAPH_FILTER_WIDTH },
  note: { fontFamily: APP_FONTS.regular, fontSize: 12, color: '#6b7280' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, height: OPENING_ROW_HEIGHT },
  label: { flex: 5, fontFamily: APP_FONTS.regular, fontSize: 13, color: '#000000' },
  track: { flex: 4, height: 16, borderRadius: 3, backgroundColor: '#f3f4f6' },
  bar: { height: 16, borderRadius: 3 },
  score: { width: 44, textAlign: 'right', fontFamily: APP_FONTS.bold, fontSize: 13, color: '#374151' },
  games: { width: 84, textAlign: 'right', fontFamily: APP_FONTS.regular, fontSize: 12, color: '#6b7280' }
})
