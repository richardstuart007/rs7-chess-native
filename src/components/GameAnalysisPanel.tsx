//==============================================================================================
//  1) DESCRIPTION
//    GameAnalysisPanel — Game review's "Game Analysis" panel, modelled on rs7-chess
//    GameAnalysisPanel_shared (PLAN_analysis-panel): the blunder / mistake / inaccuracy counts,
//    the depth buttons, "Saved at depth", the Analyse game / Re-analyse / Retry button, and while
//    running a progress bar, the status text and a red Stop.
//
//    Parameters:
//      counts         — the game's counts, or null when no move has been analysed yet
//      depth          — the depth chosen
//      onDepthChange  — called with a new depth
//      threads        — the engine Threads chosen
//      onThreadsChange — called with new Threads
//      savedDepthText — 'Saved at depth: 16–20' (and '(40 of 83 positions)' when part done), or null
//      hasResults     — whether any position is held (button "Re-analyse", else "Analyse game")
//      isRunning      — a run is in progress (progress and Stop shown, button hidden)
//      progress       — positions done at the chosen depth, and the total, for the bar
//      statusText     — runGameAnalysis's progress text ('Position 12 of 83')
//      resultMessage  — the last run's ending ('Analysed at depth 16'), or ''
//      errorText      — the last run's error, or '' (the button becomes "Retry")
//      onRun          — Analyse game / Re-analyse / Retry
//      onStop         — Stop
//      disableRun     — the run button disabled (a Position Analysis is running; rs7-chess's
//                       disableRun)
//
//  3) CHANGE HISTORY
//    2026-12-25 — new: Game review analysis panel (PLAN_analysis-panel)
//    2026-12-26 — Threads buttons; disableRun (PLAN_analysis-board)
//==============================================================================================

import { StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native'

import AppButton from '@/components/AppButton'
import DepthButtons from '@/components/DepthButtons'
import ThreadsButtons from '@/components/ThreadsButtons'
import { ANALYSIS_PROGRESS_COLOR, APP_FONTS, CLASSIFICATION_BADGE_COLORS, STOP_BUTTON_COLOR } from '@/constants'

export type ClassificationCounts = {
  blunder: number
  mistake: number
  inaccuracy: number
}

type CountBadge = {
  key: string
  text: string
  boxStyle: StyleProp<ViewStyle>
  textStyle: StyleProp<TextStyle>
}

type Props = {
  counts: ClassificationCounts | null
  depth: number
  onDepthChange: (depth: number) => void
  threads: number
  onThreadsChange: (threads: number) => void
  savedDepthText: string | null
  hasResults: boolean
  isRunning: boolean
  progress: { done: number; total: number }
  statusText: string
  resultMessage: string
  errorText: string
  onRun: () => void
  onStop: () => void
  disableRun: boolean
}

export default function GameAnalysisPanel(props: Props) {
  const {
    counts,
    depth,
    onDepthChange,
    threads,
    onThreadsChange,
    savedDepthText,
    hasResults,
    isRunning,
    progress,
    statusText,
    resultMessage,
    errorText,
    onRun,
    onStop,
    disableRun
  } = props

  const showCounts = counts !== null
  const showNoAnalysis = counts === null
  const badges = counts === null ? [] : countBadges(counts)
  const showSavedDepth = savedDepthText !== null
  const showRun = !isRunning
  const hasError = errorText !== ''
  const resultLabel = hasResults ? 'Re-analyse' : 'Analyse game'
  const runLabel = hasError ? 'Retry' : resultLabel
  const progressPercent = progress.total > 0 ? (progress.done / progress.total) * 100 : 0
  const progressWidth: `${number}%` = `${progressPercent}%`
  const progressFillStyle = { width: progressWidth, backgroundColor: ANALYSIS_PROGRESS_COLOR }
  const showResult = resultMessage !== '' && !isRunning
  const errorLine = `Analysis failed: ${errorText}`

  return (
    <View style={styles.box}>
      <Text style={styles.title}>Game Analysis</Text>

      {showCounts && (
        <View style={styles.badges}>
          {badges.map(badge => (
            <View key={badge.key} style={badge.boxStyle}>
              <Text style={badge.textStyle}>{badge.text}</Text>
            </View>
          ))}
        </View>
      )}
      {showNoAnalysis && <Text style={styles.note}>No analysis yet</Text>}

      <DepthButtons depth={depth} onDepthChange={onDepthChange} />
      <ThreadsButtons threads={threads} onThreadsChange={onThreadsChange} />
      {showSavedDepth && <Text style={styles.note}>{savedDepthText}</Text>}

      {showRun && <AppButton label={runLabel} onPress={onRun} disabled={disableRun} />}
      {showResult && <Text style={styles.result}>{resultMessage}</Text>}

      {isRunning && (
        <View style={styles.progressBox}>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFill, progressFillStyle]} />
          </View>
          <Text style={styles.note}>{statusText}</Text>
          <AppButton label='Stop' onPress={onStop} color={STOP_BUTTON_COLOR} />
        </View>
      )}

      {hasError && <Text style={styles.error}>{errorLine}</Text>}
    </View>
  )
}

//----------------------------------------------------------------------------------------------
//  countBadges — the three count badges, in rs7-chess's order and colours
//  Params:  counts — the game's counts
//  Returns: one entry per badge: key, text ('2 blunders') and its box / text styles
//----------------------------------------------------------------------------------------------
function countBadges(counts: ClassificationCounts): CountBadge[] {
  const parts = [
    { key: 'blunder', text: `${counts.blunder} blunders`, colors: CLASSIFICATION_BADGE_COLORS.blunder },
    { key: 'mistake', text: `${counts.mistake} mistakes`, colors: CLASSIFICATION_BADGE_COLORS.mistake },
    { key: 'inaccuracy', text: `${counts.inaccuracy} inaccuracies`, colors: CLASSIFICATION_BADGE_COLORS.inaccuracy }
  ]
  const badges: CountBadge[] = parts.map(part => ({
    key: part.key,
    text: part.text,
    boxStyle: [styles.badge, { backgroundColor: part.colors.background }],
    textStyle: [styles.badgeText, { color: part.colors.text }]
  }))
  return badges
}

const styles = StyleSheet.create({
  box: { borderWidth: 1, borderColor: '#d1d5db', borderRadius: 8, padding: 12, gap: 10, marginTop: 12 },
  title: { fontFamily: APP_FONTS.bold, fontSize: 16, color: '#000000' },
  note: { fontFamily: APP_FONTS.regular, fontSize: 14, color: '#4b5563' },
  result: { fontFamily: APP_FONTS.bold, fontSize: 14, color: '#16a34a' },
  error: { fontFamily: APP_FONTS.bold, fontSize: 14, color: '#b91c1c' },
  badges: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  badge: { borderRadius: 4, paddingHorizontal: 8, paddingVertical: 2 },
  badgeText: { fontFamily: APP_FONTS.bold, fontSize: 13 },
  progressBox: { gap: 8 },
  progressTrack: { height: 8, width: '100%', borderRadius: 4, overflow: 'hidden', backgroundColor: '#e5e7eb' },
  progressFill: { height: '100%' }
})
