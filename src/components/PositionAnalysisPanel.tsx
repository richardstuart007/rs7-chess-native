//==============================================================================================
//  1) DESCRIPTION
//    PositionAnalysisPanel — the Position tab: rs7-chess's "Position Analysis" heading and FEN,
//    and its Stockfish box (PLAN_analysis-board C2–C4): Depth and Lines, Analyze Position / a red
//    Stop, the live nodes / nps / time, the save message, and the Engine Lines.
//
//    Parameters:
//      moveLabel     — the position on the board ('12. Nf3', 'Starting position')
//      fen           — its FEN
//      positionPly   — moves played to reach it (0 = start), for the lines' move numbers
//      depth         — the Depth chosen
//      onDepthChange — called with a new Depth
//      numLines      — the Lines chosen
//      onLinesChange — called with a new Lines
//      isAnalyzing   — a Position Analysis is running (Stop shown)
//      isGameRunning — the game analysis is running (Analyze Position disabled, as rs7-chess)
//      update        — the live / last result, or null
//      saveMessage   — 'Updated 1 of 1 positions' after a run, or ''
//      errorText     — the last run's error, or ''
//      onAnalyze     — Analyze Position
//      onStop        — Stop
//      onSelectLine  — called with the engine line tapped
//
//  2) NOTES
//    No Copy FEN (D4: no clipboard install). Depth uses DepthButtons' 12 / 16 / 20 / 24; Lines 1–5.
//
//  3) CHANGE HISTORY
//    2026-12-26 — new: Position Analysis (PLAN_analysis-board C2)
//    2026-12-30 — onSelectLine (PLAN_move-pieces-analyse-variations A6)
//==============================================================================================

import { StyleSheet, Text, View } from 'react-native'

import AlternativeLines from '@/components/AlternativeLines'
import AppButton from '@/components/AppButton'
import ChoiceButtons, { type Choice } from '@/components/ChoiceButtons'
import DepthButtons from '@/components/DepthButtons'
import { ANALYZE_POSITION_BUTTON_COLOR, APP_FONTS, STOCKFISH_DEEP_ANALYSIS_LINES_CHOICES, STOP_BUTTON_COLOR } from '@/constants'
import type { InfiniteAnalysisUpdate, MultiPvResult } from '@/types'

type Props = {
  moveLabel: string
  fen: string
  positionPly: number
  depth: number
  onDepthChange: (depth: number) => void
  numLines: number
  onLinesChange: (numLines: number) => void
  isAnalyzing: boolean
  isGameRunning: boolean
  update: InfiniteAnalysisUpdate | null
  saveMessage: string
  errorText: string
  onAnalyze: () => void
  onStop: () => void
  onSelectLine: (line: MultiPvResult) => void
}

//
//  The Lines buttons (rs7-chess's Lines list 1–5)
//
const LINES_CHOICES: Choice<number>[] = STOCKFISH_DEEP_ANALYSIS_LINES_CHOICES.map(choice => ({ value: choice, text: String(choice) }))

export default function PositionAnalysisPanel(props: Props) {
  const {
    moveLabel,
    fen,
    positionPly,
    depth,
    onDepthChange,
    numLines,
    onLinesChange,
    isAnalyzing,
    isGameRunning,
    update,
    saveMessage,
    errorText,
    onAnalyze,
    onStop,
    onSelectLine
  } = props

  const headingText = `Position Analysis ${moveLabel}`
  const showAnalyze = !isAnalyzing
  const analyzeLabel = isGameRunning ? 'Game analysis running...' : 'Analyze Position'
  const showStats = update !== null
  const statsText = update === null ? '' : statsLine(update)
  const showSaveMessage = saveMessage !== '' && !isAnalyzing
  const hasError = errorText !== ''
  const errorLine = `Analysis failed: ${errorText}`
  const lines = update?.lines ?? []
  const isLoading = isAnalyzing && update === null

  return (
    <View style={styles.box}>
      <Text style={styles.title}>{headingText}</Text>
      <Text style={styles.fen}>{fen}</Text>

      <Text style={styles.subtitle}>Stockfish</Text>
      <DepthButtons depth={depth} onDepthChange={onDepthChange} />
      <ChoiceButtons label='Lines' choices={LINES_CHOICES} chosen={numLines} onChoose={onLinesChange} />

      {isAnalyzing && <AppButton label='Stop' onPress={onStop} color={STOP_BUTTON_COLOR} />}
      {showAnalyze && <AppButton label={analyzeLabel} onPress={onAnalyze} disabled={isGameRunning} color={ANALYZE_POSITION_BUTTON_COLOR} />}

      {showStats && <Text style={styles.note}>{statsText}</Text>}
      {showSaveMessage && <Text style={styles.result}>{saveMessage}</Text>}
      {hasError && <Text style={styles.error}>{errorLine}</Text>}

      <AlternativeLines results={lines} loading={isLoading} positionPly={positionPly} onSelectLine={onSelectLine} />
    </View>
  )
}

//----------------------------------------------------------------------------------------------
//  statsLine — rs7-chess's '1.2M nodes · 850k nps · 3.4s'
//  Params:  update — the live result
//  Returns: the line
//----------------------------------------------------------------------------------------------
function statsLine(update: InfiniteAnalysisUpdate): string {
  const nodesText = (update.nodes / 1000000).toFixed(1)
  const npsText = (update.nps / 1000).toFixed(0)
  const timeText = (update.timeMs / 1000).toFixed(1)
  const line = `${nodesText}M nodes · ${npsText}k nps · ${timeText}s`
  return line
}

const styles = StyleSheet.create({
  box: { borderWidth: 1, borderColor: '#d1d5db', borderRadius: 8, padding: 12, gap: 10, marginTop: 12 },
  title: { fontFamily: APP_FONTS.bold, fontSize: 16, color: '#000000' },
  subtitle: { fontFamily: APP_FONTS.bold, fontSize: 14, color: '#000000' },
  fen: { fontFamily: 'monospace', fontSize: 11, color: '#6b7280' },
  note: { fontFamily: APP_FONTS.regular, fontSize: 13, color: '#6b7280' },
  result: { fontFamily: APP_FONTS.bold, fontSize: 14, color: '#16a34a' },
  error: { fontFamily: APP_FONTS.bold, fontSize: 14, color: '#b91c1c' }
})
