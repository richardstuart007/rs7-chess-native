//==============================================================================================
//  1) DESCRIPTION
//    RatingChart — rating-over-time line chart, one line per (player, time class) pair, as
//    rs7-chess's src/ui/charts/RatingChart.tsx: starts at Weekly Avg, else a granularity that
//    suits the games' date span, changed with the Granularity dropdown.
//
//    Parameters:
//      playerFilter    — the player to chart, or '' for every player
//      filters         — only dateFrom / dateTo / timeClass are applied (see NOTES)
//      limit           — max games to read; 0 for all
//      onLoadingChange — called with the current loading state
//      refreshNonce    — changed on every Refresh, to read the games again
//
//  2) NOTES
//    A rating point reflects the player's true rating, shaped by their entire game history, so
//    colour, opponent, result, termination, opening and ECO are not applied here.
//
//    The helper functions are rs7-chess's, unchanged: a change to one belongs in both. Only the
//    drawing differs (LineChart.tsx here, recharts there).
//
//  3) CHANGE HISTORY
//    2026-12-30 — new, from rs7-chess (PLAN_games-analysis-app T7)
//    2026-12-31 — the Granularity dropdown has a set width (PLAN_games-analysis-app U3)
//==============================================================================================

import { useEffect, useMemo, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'

import LineChart, { type ChartPoint } from '@/components/charts/LineChart'
import FilterSelect from '@/components/filters/FilterSelect'
import { APP_FONTS, DEFAULT_GRAPH_GRANULARITY, GRAPH_FILTER_WIDTH, PLAYER_COLORS } from '@/constants'
import { fetchFilteredGames, type GameFilters } from '@/games'
import type { table_GamesDeconRow } from '@/types'

export type RatingGranularity = 'month' | 'week' | 'day' | 'game'

const GRAN_LABELS: Record<RatingGranularity, string> = {
  game: 'Per Game',
  day: 'Daily Avg',
  week: 'Weekly Avg',
  month: 'Monthly Avg'
}
const POINT_DESC: Record<RatingGranularity, string> = {
  game: 'each point = 1 game',
  day: 'each point = daily average',
  week: 'each point = weekly average',
  month: 'each point = monthly average'
}

type RatingSeries = {
  key: string
  label: string
  data: { date: string; avgRating: number }[]
}

type Props = {
  playerFilter: string
  filters: GameFilters
  limit: number
  onLoadingChange: (loading: boolean) => void
  refreshNonce: number
}

export default function RatingChart(props: Props) {
  const { playerFilter, filters, limit, onLoadingChange, refreshNonce } = props

  const [games, setGames] = useState<table_GamesDeconRow[]>([])
  const [loading, setLoading] = useState(true)
  const [granularityOverride, setGranularityOverride] = useState<RatingGranularity>(DEFAULT_GRAPH_GRANULARITY)

  const { dateFrom, dateTo, timeClass } = filters

  useEffect(() => {
    let cancelled = false

    async function load() {
      setLoading(true)
      onLoadingChange(true)
      const queryPlayers = playerFilter ? [playerFilter] : []
      const rows = await fetchFilteredGames(queryPlayers, { dateFrom, dateTo, timeClass }, 1, limit)
      if (cancelled) return
      setGames(rows)
      setLoading(false)
      onLoadingChange(false)
    }
    load()
    return () => {
      cancelled = true
    }
  }, [playerFilter, dateFrom, dateTo, timeClass, limit, refreshNonce])

  const spanDays = useMemo(() => gamesSpanDays(games), [games])
  const available = availableGrans(spanDays)
  const granularity = available.includes(granularityOverride) ? granularityOverride : defaultGran(spanDays)
  const series = useMemo(() => buildSeries(games, granularity), [games, granularity])
  const { chartData, xTicks, fromMs, toMs, chartSpanDays } = useMemo(() => buildChartData(series), [series])

  const granularityOptions = available.map(gran => ({ value: gran, label: GRAN_LABELS[gran] }))
  const pointText = POINT_DESC[granularity]
  const lineSeries = series.map(({ key, label }, index) => ({ key, label, stroke: PLAYER_COLORS[index % PLAYER_COLORS.length] }))
  const showNoData = !loading && chartData.length === 0
  const showChart = chartData.length > 0
  const showDots = granularity === 'game'

  return (
    <View style={styles.box}>
      <Text style={styles.title}>Rating Over Time</Text>
      <View style={styles.granularity}>
        <FilterSelect
          label='Granularity'
          options={granularityOptions}
          value={granularity}
          onChange={value => setGranularityOverride(value as RatingGranularity)}
        />
      </View>
      <Text style={styles.note}>{pointText}</Text>
      {showNoData && <Text style={styles.note}>No games found for the current filters.</Text>}
      {showChart && (
        <LineChart
          series={lineSeries}
          chartData={chartData}
          fromMs={fromMs}
          toMs={toMs}
          xTicks={xTicks}
          tickFormatter={ts => tickFormatter(ts, chartSpanDays)}
          labelFormatter={ts => labelFormatter(ts, chartSpanDays)}
          showDots={showDots}
        />
      )}
    </View>
  )
}

//----------------------------------------------------------------------------------
//  gamesSpanDays — the days between the first and the last game
//  Params:  games — the games, newest first
//  Returns: the days (0 when there are no games)
//----------------------------------------------------------------------------------
function gamesSpanDays(games: table_GamesDeconRow[]): number {
  if (games.length === 0) return 0
  const spanDays = Math.round((games[0].gd_end_time - games[games.length - 1].gd_end_time) / 86400)
  return spanDays
}

//----------------------------------------------------------------------------------
//  availableGrans — granularity options that make sense for a date span this wide
//  Params:  spanDays — the chart's date span, in days
//  Returns: the granularities that make sense for that span
//----------------------------------------------------------------------------------
export function availableGrans(spanDays: number): RatingGranularity[] {
  if (spanDays < 2) return ['game']
  if (spanDays < 14) return ['game', 'day']
  if (spanDays < 60) return ['game', 'day', 'week']
  return ['day', 'week', 'month']
}

//----------------------------------------------------------------------------------
//  defaultGran — the granularity auto-selected for a date span this wide, when the one chosen
//  isn't offered
//  Params:  spanDays — the chart's date span, in days
//  Returns: the granularity auto-selected for that span
//----------------------------------------------------------------------------------
export function defaultGran(spanDays: number): RatingGranularity {
  if (spanDays < 2) return 'game'
  if (spanDays < 14) return 'game'
  if (spanDays < 60) return 'day'
  if (spanDays < 365) return 'week'
  return 'month'
}

//----------------------------------------------------------------------------------
//  buildSeries — the games as one line per (player, time class) pair
//  Params:  games       — the games
//           granularity — how the points are averaged
//  Returns: the lines, in label order
//----------------------------------------------------------------------------------
export function buildSeries(games: table_GamesDeconRow[], granularity: RatingGranularity): RatingSeries[] {
  const groups = new Map<string, table_GamesDeconRow[]>()
  for (const game of games) {
    const key = `${game.gd_player}__${game.gd_time_class}`
    const group = groups.get(key)
    if (group === undefined) groups.set(key, [game])
    else group.push(game)
  }
  const series = [...groups].map(([key, rows]) => ({
    key,
    label: `${rows[0].gd_player} (${rows[0].gd_time_class})`,
    data: aggregateForPlayer(rows, granularity)
  }))
  series.sort((a, b) => a.label.localeCompare(b.label))
  return series
}

//----------------------------------------------------------------------------------
//  aggregateForPlayer — one player's rows reduced to one point per game, or averaged into
//  day/week/month buckets
//  Params:  rows        — one player's game rows
//           granularity — 'game', or the day/week/month bucket size to average into
//  Returns: date and avgRating for each point, oldest first
//----------------------------------------------------------------------------------
export function aggregateForPlayer(rows: table_GamesDeconRow[], granularity: RatingGranularity): { date: string; avgRating: number }[] {
  if (granularity === 'game') {
    const result = rows
      .map(row => ({
        date: new Date(row.gd_end_time * 1000).toISOString(),
        avgRating: row.gd_player_color === 'white' ? row.gd_white_rating : row.gd_black_rating
      }))
      .sort((a, b) => a.date.localeCompare(b.date))
    return result
  }

  const groups = new Map<string, number[]>()
  for (const row of rows) {
    const d = new Date(row.gd_end_time * 1000)
    let key: string
    if (granularity === 'day') {
      key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    } else if (granularity === 'week') {
      const day = d.getDay()
      const mon = new Date(d)
      mon.setDate(d.getDate() - day + (day === 0 ? -6 : 1))
      key = `${mon.getFullYear()}-${String(mon.getMonth() + 1).padStart(2, '0')}-${String(mon.getDate()).padStart(2, '0')}`
    } else {
      key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
    }
    const rating = row.gd_player_color === 'white' ? row.gd_white_rating : row.gd_black_rating
    const ratings = groups.get(key)
    if (ratings === undefined) groups.set(key, [rating])
    else ratings.push(rating)
  }

  const result = Array.from(groups.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, ratings]) => ({
      date: key,
      avgRating: Math.round(ratings.reduce((s, r) => s + r, 0) / ratings.length)
    }))
  return result
}

//----------------------------------------------------------------------------------
//  buildChartData — the lines' points by time, and the time axis
//  Params:  series — the lines
//  Returns: chartData — a point per date, with a value for each line that has one
//           xTicks, fromMs, toMs — the axis' labels and ends (4% wider than the data)
//           chartSpanDays — its width in days
//----------------------------------------------------------------------------------
export function buildChartData(series: RatingSeries[]): {
  chartData: ChartPoint[]
  xTicks: number[]
  fromMs: number
  toMs: number
  chartSpanDays: number
} {
  const allDates = Array.from(new Set(series.flatMap(s => s.data.map(d => d.date)))).sort()
  if (allDates.length === 0) return { chartData: [], xTicks: [], fromMs: 0, toMs: 1, chartSpanDays: 0 }

  const dataFromMs = parseDate(allDates[0]).getTime()
  const dataToMs = parseDate(allDates[allDates.length - 1]).getTime()
  const margin = Math.max((dataToMs - dataFromMs) * 0.04, 1800000) // 4% or min 30 min
  const fromMs = dataFromMs - margin
  const toMs = dataToMs + margin
  const chartSpanDays = Math.round((toMs - fromMs) / 86400000)

  const points = new Map<string, ChartPoint>(allDates.map(date => [date, { ts: parseDate(date).getTime() }]))
  for (const { key, data } of series) {
    for (const { date, avgRating } of data) points.get(date)![key] = avgRating
  }

  const tickCount = chartSpanDays <= 1 ? 12 : chartSpanDays <= 7 ? 7 : chartSpanDays <= 60 ? 10 : 12
  const innerTicks = generateDateTicks(dataFromMs, dataToMs, tickCount).slice(1, -1)
  const xTicks = [...new Set([dataFromMs, ...innerTicks, dataToMs])]
  const result = { chartData: [...points.values()], xTicks, fromMs, toMs, chartSpanDays }
  return result
}

//----------------------------------------------------------------------------------
//  parseDate — 'YYYY-MM-DD' or a full ISO string to a local Date
//  Params:  d — a date string
//  Returns: the parsed Date
//----------------------------------------------------------------------------------
function parseDate(d: string): Date {
  if (d.length > 10) {
    const result = new Date(d)
    return result
  }
  const [y, m, day] = d.split('-').map(Number)
  const result = new Date(y, m - 1, day ?? 1)
  return result
}

//----------------------------------------------------------------------------------
//  generateDateTicks — count evenly-spaced timestamps between fromMs and toMs, for the x-axis
//  Params:  fromMs — the start of the range, in ms
//           toMs   — the end of the range, in ms
//           count  — roughly how many ticks to produce
//  Returns: the tick timestamps, in ms
//----------------------------------------------------------------------------------
function generateDateTicks(fromMs: number, toMs: number, count: number): number[] {
  if (count <= 1) return [fromMs]
  const result = Array.from({ length: count }, (_, i) => Math.round(fromMs + (i / (count - 1)) * (toMs - fromMs)))
  return result
}

//----------------------------------------------------------------------------------
//  tickFormatter — formats an x-axis tick timestamp, with coarser labels as the chart span widens
//  Params:  ts            — tick timestamp, in ms
//           chartSpanDays — the axis' width in days
//  Returns: the tick label (time of day, day + month, month + year, or a bare year on January
//           ticks)
//----------------------------------------------------------------------------------
export function tickFormatter(ts: number, chartSpanDays: number): string {
  const d = new Date(ts)
  if (chartSpanDays <= 1) return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
  if (chartSpanDays <= 92) return `${d.getDate()} ${d.toLocaleString('default', { month: 'short' })}`
  if (chartSpanDays <= 400) return `${d.toLocaleString('default', { month: 'short' })} '${String(d.getFullYear()).slice(2)}`
  const result = d.getMonth() === 0 ? String(d.getFullYear()) : ''
  return result
}

//----------------------------------------------------------------------------------
//  labelFormatter — formats the heading over the tapped point
//  Params:  ts            — its timestamp, in ms
//           chartSpanDays — the axis' width in days
//  Returns: the full date (with time when the chart spans 92 days or fewer), or month + year
//           otherwise
//----------------------------------------------------------------------------------
function labelFormatter(ts: number, chartSpanDays: number): string {
  const d = new Date(ts)
  const result =
    chartSpanDays <= 92
      ? d.toLocaleString('default', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' })
      : d.toLocaleString('default', { month: 'long', year: 'numeric' })
  return result
}

const styles = StyleSheet.create({
  box: { backgroundColor: '#ffffff', borderRadius: 8, padding: 12, gap: 8 },
  title: { fontFamily: APP_FONTS.bold, fontSize: 16, color: '#000000' },
  granularity: { width: GRAPH_FILTER_WIDTH },
  note: { fontFamily: APP_FONTS.regular, fontSize: 12, color: '#6b7280' }
})
