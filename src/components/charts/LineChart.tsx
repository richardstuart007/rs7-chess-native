//==============================================================================================
//  1) DESCRIPTION
//    LineChart — a line chart over time drawn with react-native-svg: the part of rs7-chess's
//    RatingChart that recharts draws there. Grid, axes, one line per series, a legend, and the
//    values at the point tapped.
//
//    Parameters:
//      series         — the lines: key, label and colour
//      chartData      — the points, oldest first: ts (ms) and a value per series key
//      fromMs / toMs  — the ends of the time axis
//      xTicks         — the times labelled on it
//      tickFormatter  — a tick's label ('' for none)
//      labelFormatter — the heading over the tapped point's values
//      showDots       — true: a dot on every point
//
//  2) NOTES
//    A series with no value at a point is joined across it, as recharts' connectNulls. Points are
//    joined by straight lines (rs7-chess's are slightly curved). A tap picks the nearest time.
//
//  3) CHANGE HISTORY
//    2026-12-30 — new (PLAN_games-analysis-app T7)
//==============================================================================================

import { useState } from 'react'
import { StyleSheet, Text, View, type GestureResponderEvent, type LayoutChangeEvent } from 'react-native'
import Svg, { Circle, Line, Path, Text as SvgText } from 'react-native-svg'

import { APP_FONTS, GRAPH_GRID_COLOR, GRAPH_HEIGHT } from '@/constants'

const MARGIN = { top: 8, right: 16, bottom: 30, left: 45 }
const Y_TICK_COUNT = 5
const AXIS_COLOR = '#666666'
const TOOLTIP_WIDTH = 190

export type ChartSeries = {
  key: string
  label: string
  stroke: string
}

export type ChartPoint = Record<string, number>

type Props = {
  series: ChartSeries[]
  chartData: ChartPoint[]
  fromMs: number
  toMs: number
  xTicks: number[]
  tickFormatter: (ts: number) => string
  labelFormatter: (ts: number) => string
  showDots: boolean
}

export default function LineChart(props: Props) {
  const { series, chartData, fromMs, toMs, xTicks, tickFormatter, labelFormatter, showDots } = props

  const [width, setWidth] = useState(0)
  const [tappedTs, setTappedTs] = useState<number | null>(null)

  //----------------------------------------------------------------------------------------------
  //  handleLayout — keeps the width the chart has been given
  //  Params:  event — the layout
  //----------------------------------------------------------------------------------------------
  function handleLayout(event: LayoutChangeEvent): void {
    setWidth(event.nativeEvent.layout.width)
  }

  //----------------------------------------------------------------------------------------------
  //  handleTap — shows the values of the point nearest the tap
  //  Params:  event — the tap
  //----------------------------------------------------------------------------------------------
  function handleTap(event: GestureResponderEvent): void {
    const ts = fromMs + ((event.nativeEvent.locationX - MARGIN.left) / plotWidth) * (toMs - fromMs)
    const nearest = nearestPoint(chartData, ts)
    setTappedTs(nearest?.ts ?? null)
  }

  const plotWidth = Math.max(1, width - MARGIN.left - MARGIN.right)
  const plotHeight = GRAPH_HEIGHT - MARGIN.top - MARGIN.bottom
  const plotBottom = MARGIN.top + plotHeight
  const plotRight = MARGIN.left + plotWidth
  const values = chartData.flatMap(point => series.map(({ key }) => point[key]).filter(value => value !== undefined))
  const yTicks = niceTicks(Math.min(...values), Math.max(...values), Y_TICK_COUNT)
  const yLow = yTicks[0]
  const yHigh = yTicks[yTicks.length - 1]

  //----------------------------------------------------------------------------------------------
  //  xOf / yOf — where a time / a value is drawn
  //  Params:  ts — the time (ms); value — the value
  //  Returns: the position in the drawing
  //----------------------------------------------------------------------------------------------
  function xOf(ts: number): number {
    const x = MARGIN.left + ((ts - fromMs) / (toMs - fromMs)) * plotWidth
    return x
  }
  function yOf(value: number): number {
    const y = MARGIN.top + ((yHigh - value) / (yHigh - yLow)) * plotHeight
    return y
  }

  const yLines = yTicks.map(value => ({ value, y: yOf(value), textY: yOf(value) + 3, label: String(value) }))
  const xLines = xTicks.map(ts => ({ ts, x: xOf(ts), label: tickFormatter(ts) }))
  const lines = series.map(({ key, label, stroke }) => {
    const points = chartData.filter(point => point[key] !== undefined).map(point => ({ ts: point.ts, x: xOf(point.ts), y: yOf(point[key]) }))
    const path = points.map((point, index) => `${index === 0 ? 'M' : 'L'}${point.x.toFixed(1)},${point.y.toFixed(1)}`).join('')
    //
    //  A single point has no line to draw, so it always gets its dot
    //
    const dots = showDots || points.length === 1 ? points : []
    return { key, label, stroke, path, dots }
  })
  const tappedPoint = chartData.find(point => point.ts === tappedTs)
  const tooltip = tappedPoint === undefined ? null : tooltipView(tappedPoint, series, labelFormatter)
  const tappedX = xOf(tappedPoint?.ts ?? fromMs)
  const isTooltipLeft = tappedX + TOOLTIP_WIDTH > plotRight
  const tooltipLeft = isTooltipLeft ? Math.max(0, tappedX - TOOLTIP_WIDTH - 8) : tappedX + 8
  const showChart = width > 0

  return (
    <View onLayout={handleLayout}>
      {showChart && (
        <Svg width={width} height={GRAPH_HEIGHT}>
          {yLines.map(line => (
            <Line key={line.value} x1={MARGIN.left} x2={plotRight} y1={line.y} y2={line.y} stroke={GRAPH_GRID_COLOR} strokeDasharray='3 3' />
          ))}
          {xLines.map(line => (
            <Line key={line.ts} x1={line.x} x2={line.x} y1={MARGIN.top} y2={plotBottom} stroke={GRAPH_GRID_COLOR} strokeDasharray='3 3' />
          ))}
          <Line x1={MARGIN.left} x2={MARGIN.left} y1={MARGIN.top} y2={plotBottom} stroke={AXIS_COLOR} />
          <Line x1={MARGIN.left} x2={plotRight} y1={plotBottom} y2={plotBottom} stroke={AXIS_COLOR} />
          {yLines.map(line => (
            <SvgText key={line.value} x={MARGIN.left - 6} y={line.textY} fontSize={10} fill={AXIS_COLOR} textAnchor='end'>
              {line.label}
            </SvgText>
          ))}
          {xLines.map(line => (
            <SvgText key={line.ts} x={line.x} y={plotBottom + 14} fontSize={9} fill={AXIS_COLOR} textAnchor='middle'>
              {line.label}
            </SvgText>
          ))}
          {lines.map(line => (
            <Path key={line.key} d={line.path} stroke={line.stroke} strokeWidth={2} fill='none' />
          ))}
          {lines.map(line =>
            line.dots.map(dot => <Circle key={`${line.key}${dot.ts}`} cx={dot.x} cy={dot.y} r={2} stroke={line.stroke} fill='#ffffff' />)
          )}
          {tooltip !== null && <Line x1={tappedX} x2={tappedX} y1={MARGIN.top} y2={plotBottom} stroke='#cccccc' />}
        </Svg>
      )}
      {tooltip !== null && (
        <View style={[styles.tooltip, { left: tooltipLeft }]}>
          <Text style={styles.tooltipHeading}>{tooltip.heading}</Text>
          {tooltip.rows.map(row => (
            <Text key={row.key} style={[styles.tooltipText, { color: row.stroke }]}>
              {row.text}
            </Text>
          ))}
        </View>
      )}
      <View style={styles.touch} onStartShouldSetResponder={() => true} onResponderRelease={handleTap} />
      <View style={styles.legend}>
        {lines.map(line => (
          <Text key={line.key} style={[styles.legendText, { color: line.stroke }]}>
            {`● ${line.label}`}
          </Text>
        ))}
      </View>
    </View>
  )
}

//----------------------------------------------------------------------------------
//  niceTicks — round values that cover a range, for the value axis
//  Params:  low   — the lowest value
//           high  — the highest value
//           count — roughly how many steps
//  Returns: the ticks, lowest first (always two or more)
//----------------------------------------------------------------------------------
export function niceTicks(low: number, high: number, count: number): number[] {
  const span = Math.max(high - low, 1)
  const roughStep = span / count
  const magnitude = Math.pow(10, Math.floor(Math.log10(roughStep)))
  const step = Math.max(1, [1, 2, 5, 10].map(factor => factor * magnitude).find(candidate => candidate >= roughStep) ?? roughStep)
  const firstTick = Math.floor(low / step) * step
  const ticks = [firstTick, firstTick + step]
  while (ticks[ticks.length - 1] < high) ticks.push(ticks[ticks.length - 1] + step)
  return ticks
}

//----------------------------------------------------------------------------------
//  nearestPoint — the point nearest a time
//  Params:  chartData — the points
//           ts        — the time (ms)
//  Returns: the point, or undefined when there are none
//----------------------------------------------------------------------------------
export function nearestPoint(chartData: ChartPoint[], ts: number): ChartPoint | undefined {
  let nearest: ChartPoint | undefined
  for (const point of chartData) {
    if (nearest === undefined || Math.abs(point.ts - ts) < Math.abs(nearest.ts - ts)) nearest = point
  }
  return nearest
}

//----------------------------------------------------------------------------------
//  tooltipView — the text shown for the tapped point
//  Params:  point          — the point
//           series         — the lines
//           labelFormatter — makes the heading
//  Returns: the heading and a row for each line with a value there
//----------------------------------------------------------------------------------
function tooltipView(
  point: ChartPoint,
  series: ChartSeries[],
  labelFormatter: (ts: number) => string
): { heading: string; rows: { key: string; stroke: string; text: string }[] } {
  const rows = series
    .filter(({ key }) => point[key] !== undefined)
    .map(({ key, label, stroke }) => ({ key, stroke, text: `${label} : ${point[key]}` }))
  const view = { heading: labelFormatter(point.ts), rows }
  return view
}

const styles = StyleSheet.create({
  touch: { position: 'absolute', top: 0, left: 0, right: 0, height: GRAPH_HEIGHT },
  tooltip: {
    position: 'absolute',
    top: MARGIN.top,
    width: TOOLTIP_WIDTH,
    padding: 8,
    borderWidth: 1,
    borderColor: '#cccccc',
    backgroundColor: '#ffffff'
  },
  tooltipHeading: { fontFamily: APP_FONTS.regular, fontSize: 12, color: '#000000' },
  tooltipText: { fontFamily: APP_FONTS.regular, fontSize: 12 },
  legend: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', gap: 16 },
  legendText: { fontFamily: APP_FONTS.regular, fontSize: 12 }
})
