//==============================================================================================
//  1) DESCRIPTION
//    CompareScreen — "Engine compare" (PLAN_engine-compare P7): the rs7-chess game built into the
//    app (src/data/compareGame.json) analysed again on the phone with native Stockfish, and every
//    move compared with rs7-chess's saved analysis. Top: the game, depth, Start / Stop / Start
//    again and progress. Then the summary (same best move in N of M, average and largest cp
//    difference, total phone time), then one row per move.
//
//  2) NOTES
//    A move's row, as rs7-chess built it: its cp is the position after the move (phone result
//    n + 1 for gev_ply n), its best move is the best move in the position before it (phone
//    result n). A row counts in the summary only once both phone results exist. cp values are
//    from White's side, mates as ±(MATE_CP − n). No pass / fail threshold (P8). Results are kept
//    on the phone as each position finishes (resultStore), so leaving the screen or Stop keeps
//    them and Start carries on.
//
//  3) CHANGE HISTORY
//    2026-12-24 — new: engine compare (PLAN_engine-compare)
//    2026-12-25 — results read through resultStore ('compare' folder) (PLAN_game-review step 2)
//==============================================================================================

import { useEffect, useRef, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import MyScreenScroll from 'rs7-shared-native/MyScreenScroll'
import { write_logging } from 'rs7-shared-native/write_logging'

import AppButton from '@/components/AppButton'
import { comparePositionFens, runCompare, startCompareAgain } from '@/compareRun'
import { APP_FONTS, SCORE_COLOR_GOOD } from '@/constants'
import compareGameJson from '@/data/compareGame.json'
import { readNativeResults } from '@/resultStore'
import type { CompareGameFile, NativeResults, table_GameEvals } from '@/types'

const compareGame: CompareGameFile = compareGameJson

type CompareRowView = {
  key: string
  ply: string
  san: string
  rs7Cp: string
  nativeCp: string
  cpDiff: string
  rs7Best: string
  nativeBest: string
  mark: string
}

type CompareSummary = {
  rowsDone: number
  sameBest: number
  averageDiff: number | null
  largestDiff: number | null
  largestDiffPly: number | null
  totalTimeMs: number
}

export default function CompareScreen() {
  const [nativeResults, setNativeResults] = useState<NativeResults>({})
  const [isRunning, setIsRunning] = useState(false)
  const [statusText, setStatusText] = useState('')
  const [message, setMessage] = useState('')
  const stopRef = useRef(false)

  useEffect(() => {
    async function load() {
      const held = await readNativeResults('compare', compareGame.tgd_gamesdecon.gd_gdid)
      setNativeResults(held)
    }
    load()
  }, [])

  //----------------------------------------------------------------------------------------------
  //  handleStart — runs (or carries on) the compare until every position is done or Stop
  //----------------------------------------------------------------------------------------------
  async function handleStart(): Promise<void> {
    if (compareDepth === null) return
    stopRef.current = false
    setIsRunning(true)
    setMessage('')
    try {
      const ending = await runCompare({
        game: compareGame,
        depth: compareDepth,
        onResult: setNativeResults,
        onStatus: setStatusText,
        shouldStop: () => stopRef.current
      })
      setStatusText(ending === 'done' ? 'Done' : 'Stopped')
    } catch (error) {
      const text = (error as Error).message
      write_logging({
        lg_caller: 'compare',
        lg_functionname: 'handleStart',
        lg_msg: 'Engine compare failed: ' + text,
        lg_severity: 'E'
      })
      setMessage(text)
      setStatusText('Stopped by an error')
    } finally {
      setIsRunning(false)
    }
  }

  //----------------------------------------------------------------------------------------------
  //  handleStop — ends the run after the position being searched
  //----------------------------------------------------------------------------------------------
  function handleStop(): void {
    stopRef.current = true
    setStatusText('Stopping after this position…')
  }

  //----------------------------------------------------------------------------------------------
  //  handleStartAgain — clears the held results (the next Start begins from the first position)
  //----------------------------------------------------------------------------------------------
  function handleStartAgain(): void {
    startCompareAgain(compareGame.tgd_gamesdecon.gd_gdid)
    setNativeResults({})
    setStatusText('')
    setMessage('')
  }

  const game = compareGame.tgd_gamesdecon
  const evalRows = compareGame.tgev_game_evals
  const compareDepth = evalRows[0]?.gev_depth ?? null
  const positionCount = comparePositionFens(compareGame).length
  const positionsDone = Object.keys(nativeResults).length
  const gameDate = new Date(game.gd_end_time * 1000).toLocaleDateString('en-NZ', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  })
  const gameTitle = `${game.gd_white_username} v ${game.gd_black_username}`
  const gameDetail = `${gameDate} · ${game.gd_opening_name ?? ''} · game ${game.gd_gdid}`
  const depthText = compareDepth === null ? 'No saved depth' : `Depth ${compareDepth} (as rs7-chess)`
  const progressText = `${positionsDone} / ${positionCount} positions`
  const summary = compareSummary(evalRows, nativeResults)
  const summaryLines = summaryTexts(summary, evalRows.length)
  const compareRows = evalRows.map(row => compareRow(row, nativeResults))
  const isStartDisabled = isRunning || compareDepth === null || positionsDone >= positionCount
  const isStopDisabled = !isRunning
  const isStartAgainDisabled = isRunning || positionsDone === 0
  const showStatus = statusText !== ''
  const showMessage = message !== ''

  return (
    <MyScreenScroll>
      <Text style={styles.title}>{gameTitle}</Text>
      <Text style={styles.note}>{gameDetail}</Text>
      <Text style={styles.note}>{depthText}</Text>

      <View style={styles.buttons}>
        <AppButton label='Start' onPress={handleStart} disabled={isStartDisabled} />
        <AppButton label='Stop' onPress={handleStop} disabled={isStopDisabled} />
        <AppButton label='Start again' onPress={handleStartAgain} disabled={isStartAgainDisabled} />
      </View>
      <Text style={styles.bold}>{progressText}</Text>
      {showStatus && <Text style={styles.note}>{statusText}</Text>}
      {showMessage && <Text style={styles.error}>{message}</Text>}

      <View style={styles.summary}>
        {summaryLines.map(line => (
          <Text key={line} style={styles.note}>
            {line}
          </Text>
        ))}
      </View>

      <View style={styles.tableRow}>
        <Text style={styles.plyHead}>Ply</Text>
        <Text style={styles.moveHead}>Move</Text>
        <Text style={styles.cpHead}>rs7</Text>
        <Text style={styles.cpHead}>Phone</Text>
        <Text style={styles.cpHead}>Diff</Text>
        <Text style={styles.bestHead}>rs7 best</Text>
        <Text style={styles.bestHead}>Phone best</Text>
        <Text style={styles.markHead}>=</Text>
      </View>
      {compareRows.map(row => (
        <View key={row.key} style={styles.tableRow}>
          <Text style={styles.plyCell}>{row.ply}</Text>
          <Text style={styles.moveCell}>{row.san}</Text>
          <Text style={styles.cpCell}>{row.rs7Cp}</Text>
          <Text style={styles.cpCell}>{row.nativeCp}</Text>
          <Text style={styles.cpCell}>{row.cpDiff}</Text>
          <Text style={styles.bestCell}>{row.rs7Best}</Text>
          <Text style={styles.bestCell}>{row.nativeBest}</Text>
          <Text style={styles.markCell}>{row.mark}</Text>
        </View>
      ))}
    </MyScreenScroll>
  )
}

//----------------------------------------------------------------------------------------------
//  compareRow — one move's row: rs7-chess's saved values next to the phone's
//  Params:  row           — the move's tgev_game_evals row
//           nativeResults — the phone results held
//  Returns: the row's display texts ('…' where the phone has no result yet)
//----------------------------------------------------------------------------------------------
function compareRow(row: table_GameEvals, nativeResults: NativeResults): CompareRowView {
  const before = nativeResults[String(row.gev_ply)]
  const after = nativeResults[String(row.gev_ply + 1)]
  const hasCp = after !== undefined && row.gev_cp !== null
  const hasBest = before !== undefined
  const isSameBest = hasBest && before.best_move === row.gev_best_move
  const view: CompareRowView = {
    key: String(row.gev_ply),
    ply: String(row.gev_ply),
    san: row.gev_san,
    rs7Cp: row.gev_cp === null ? '-' : String(row.gev_cp),
    nativeCp: after === undefined ? '…' : String(after.cp),
    cpDiff: hasCp ? String(after.cp - (row.gev_cp ?? 0)) : '',
    rs7Best: row.gev_best_move ?? '-',
    nativeBest: before === undefined ? '…' : (before.best_move ?? '-'),
    mark: isSameBest ? '✓' : ''
  }
  return view
}

//----------------------------------------------------------------------------------------------
//  compareSummary — the figures over the moves whose two phone results both exist
//  Params:  evalRows      — the saved rows
//           nativeResults — the phone results held
//  Returns: rows done, same best moves, average / largest cp difference (and its ply), total
//           phone search time
//----------------------------------------------------------------------------------------------
function compareSummary(evalRows: table_GameEvals[], nativeResults: NativeResults): CompareSummary {
  let rowsDone = 0
  let sameBest = 0
  let diffTotal = 0
  let largestDiff: number | null = null
  let largestDiffPly: number | null = null
  for (const row of evalRows) {
    const before = nativeResults[String(row.gev_ply)]
    const after = nativeResults[String(row.gev_ply + 1)]
    if (before === undefined || after === undefined || row.gev_cp === null) continue
    rowsDone++
    if (before.best_move === row.gev_best_move) sameBest++
    const diff = Math.abs(after.cp - row.gev_cp)
    diffTotal += diff
    if (largestDiff === null || diff > largestDiff) {
      largestDiff = diff
      largestDiffPly = row.gev_ply
    }
  }
  const totalTimeMs = Object.values(nativeResults).reduce((total, result) => total + result.time_ms, 0)
  const summary: CompareSummary = {
    rowsDone,
    sameBest,
    averageDiff: rowsDone === 0 ? null : Math.round(diffTotal / rowsDone),
    largestDiff,
    largestDiffPly,
    totalTimeMs
  }
  return summary
}

//----------------------------------------------------------------------------------------------
//  summaryTexts — the summary's lines
//  Params:  summary  — the figures
//           rowCount — the number of moves in the game
//  Returns: the lines to show
//----------------------------------------------------------------------------------------------
function summaryTexts(summary: CompareSummary, rowCount: number): string[] {
  const percent = summary.rowsDone === 0 ? 0 : Math.round((summary.sameBest / summary.rowsDone) * 100)
  const lines = [
    `Moves compared: ${summary.rowsDone} of ${rowCount}`,
    `Same best move: ${summary.sameBest} of ${summary.rowsDone} (${percent}%)`,
    `Average cp difference: ${summary.averageDiff ?? '-'}`,
    `Largest cp difference: ${summary.largestDiff ?? '-'}${summary.largestDiffPly === null ? '' : ` (ply ${summary.largestDiffPly})`}`,
    `Phone search time: ${(summary.totalTimeMs / 1000).toFixed(1)} s`
  ]
  return lines
}

//
//  The table's text: every column is this plus its width
//
const CELL = { fontFamily: APP_FONTS.regular, fontSize: 12, color: '#000000' } as const
const CELL_HEAD = { ...CELL, fontFamily: APP_FONTS.bold } as const

const styles = StyleSheet.create({
  title: { fontFamily: APP_FONTS.bold, fontSize: 20, color: '#000000' },
  note: { fontFamily: APP_FONTS.regular, fontSize: 14, color: '#000000' },
  bold: { fontFamily: APP_FONTS.bold, fontSize: 14, color: '#000000' },
  error: { fontFamily: APP_FONTS.bold, fontSize: 14, color: '#b91c1c' },
  buttons: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  summary: { gap: 2 },
  tableRow: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: '#e5e7eb', paddingVertical: 2 },
  plyCell: { ...CELL, width: 26 },
  moveCell: { ...CELL, width: 46 },
  cpCell: { ...CELL, width: 40, textAlign: 'right', paddingRight: 4 },
  bestCell: { ...CELL, width: 50 },
  markCell: { ...CELL, width: 16, textAlign: 'center', fontFamily: APP_FONTS.bold, color: SCORE_COLOR_GOOD },
  plyHead: { ...CELL_HEAD, width: 26 },
  moveHead: { ...CELL_HEAD, width: 46 },
  cpHead: { ...CELL_HEAD, width: 40, textAlign: 'right', paddingRight: 4 },
  bestHead: { ...CELL_HEAD, width: 50 },
  markHead: { ...CELL_HEAD, width: 16, textAlign: 'center' }
})
