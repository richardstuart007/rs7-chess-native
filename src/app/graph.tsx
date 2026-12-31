//==============================================================================================
//  1) DESCRIPTION
//    GraphScreen — "Rating Graph", as rs7-chess's /graph page: RatingChart behind the Player,
//    From, Time and Records filters. Opened from the Games screen.
//
//  2) NOTES
//    Player and Time apply at once (shared with every screen). From (also shared) and Records are
//    drafts, applied by Refresh. The graph covers the months on the tablet; older ones are
//    downloaded from the Games screen.
//
//  3) CHANGE HISTORY
//    2026-12-30 — new, from rs7-chess (PLAN_games-analysis-app T7)
//    2026-12-31 — the dropdowns have a set width; buttons work on the first tap while the keyboard
//                 is open (PLAN_games-analysis-app U3, U4)
//==============================================================================================

import { useEffect, useMemo, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import MyScreenScroll from 'rs7-shared-native/MyScreenScroll'

import RatingChart from '@/components/charts/RatingChart'
import FilterActionButton from '@/components/filters/FilterActionButton'
import FilterDateInput, { isValidDate } from '@/components/filters/FilterDateInput'
import FilterGraphTimeClassSelect from '@/components/filters/FilterGraphTimeClassSelect'
import FilterPlayerSelect from '@/components/filters/FilterPlayerSelect'
import FilterSelect from '@/components/filters/FilterSelect'
import {
  APP_FONTS,
  DEFAULT_DATE_FROM_Player,
  DEFAULT_GRAPH_LIMIT,
  GLOBAL_FILTER_BORDER_COLOR,
  GRAPH_FILTER_WIDTH,
  GRAPH_LIMIT_OPTIONS,
  GRAPH_PLAYER_FILTER_WIDTH
} from '@/constants'
import type { GameFilters } from '@/games'
import { useGlobalFilter } from '@/globalFilterContext'
import { usePlayers } from '@/playerContext'

export default function GraphScreen() {
  const [limit, setLimit] = useState<number>(DEFAULT_GRAPH_LIMIT)
  const [appliedLimit, setAppliedLimit] = useState<number>(DEFAULT_GRAPH_LIMIT)
  const [loading, setLoading] = useState(false)
  const [refreshNonce, setRefreshNonce] = useState(0)

  const { players } = usePlayers()
  const [playerFilter] = useGlobalFilter('player')
  const [timeClassFilter] = useGlobalFilter('timeClass')
  const [rawDateFromFilter, setDateFromFilter] = useGlobalFilter('dateFrom')
  const dateFromFilter = rawDateFromFilter || DEFAULT_DATE_FROM_Player
  const [draftDateFrom, setDraftDateFrom] = useState(dateFromFilter)

  useEffect(() => {
    setDraftDateFrom(dateFromFilter)
  }, [dateFromFilter])

  const effectiveFilters: GameFilters = useMemo(
    () => ({ dateFrom: dateFromFilter, timeClass: timeClassFilter }),
    [dateFromFilter, timeClassFilter]
  )

  //----------------------------------------------------------------------------------------------
  //  handleRefresh — applies the draft date and Records, and reads the games again
  //----------------------------------------------------------------------------------------------
  function handleRefresh(): void {
    setDateFromFilter(draftDateFrom)
    setAppliedLimit(limit)
    setRefreshNonce(nonce => nonce + 1)
  }

  const usernames = players.map(player => player.username)
  const limitValue = String(limit)
  const filtersPending = draftDateFrom !== dateFromFilter || limit !== appliedLimit
  const refreshVariant = filtersPending ? 'pending' : 'primary'
  const refreshLabel = loading ? 'Fetching...' : 'Refresh'
  const isRefreshDisabled = loading || !isValidDate(draftDateFrom)
  //
  //  The Time filter is given a class on the first draw (FilterGraphTimeClassSelect); until then
  //  every class would be read
  //
  const showChart = timeClassFilter !== ''

  //
  //  FilterPlayerSelect draws nothing for one player, so its box is left out too
  //
  const showPlayerFilter = usernames.length > 1

  return (
    <MyScreenScroll keyboardShouldPersistTaps='handled'>
      <View style={styles.bar}>
        <Text style={styles.title}>Rating Graph</Text>
        <View style={styles.filters}>
          {showPlayerFilter && (
            <View style={styles.playerSelect}>
              <FilterPlayerSelect players={usernames} />
            </View>
          )}
          <View style={styles.date}>
            <FilterDateInput label='From' value={draftDateFrom} onChange={setDraftDateFrom} borderColor={GLOBAL_FILTER_BORDER_COLOR} />
          </View>
          <View style={styles.select}>
            <FilterGraphTimeClassSelect players={usernames} />
          </View>
          <View style={styles.select}>
            <FilterSelect label='Records' options={GRAPH_LIMIT_OPTIONS} value={limitValue} onChange={value => setLimit(Number(value))} />
          </View>
          <FilterActionButton onPress={handleRefresh} variant={refreshVariant} disabled={isRefreshDisabled}>
            {refreshLabel}
          </FilterActionButton>
        </View>
      </View>
      {showChart && (
        <RatingChart
          playerFilter={playerFilter}
          filters={effectiveFilters}
          limit={appliedLimit}
          onLoadingChange={setLoading}
          refreshNonce={refreshNonce}
        />
      )}
    </MyScreenScroll>
  )
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  title: { fontFamily: APP_FONTS.bold, fontSize: 24, color: '#000000' },
  filters: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-end', gap: 12 },
  date: { width: 110 },
  select: { width: GRAPH_FILTER_WIDTH },
  playerSelect: { width: GRAPH_PLAYER_FILTER_WIDTH }
})
