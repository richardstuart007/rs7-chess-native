//==============================================================================================
//  1) DESCRIPTION
//    AlternativeLines — the "Engine Lines" box of Position Analysis, copied from rs7-chess
//    AlternativeLines_shared (PLAN_analysis-board C3): one row per line — rank, score, the best
//    move ("(played)" when it is the game's move) and the continuation with move numbers.
//
//    Parameters:
//      results     — ranked engine lines to display
//      loading     — true while the first lines are being calculated
//      positionPly — moves played to reach the position (0 = start), for move numbering
//      onSelectLine — called with the line tapped
//
//  2) NOTES
//    Tapping a line adds it to the game as a variation and shows its first move, as rs7-chess
//    ("Click a line …" there, "Tap a line …" here). Shows nothing when there are no lines and it
//    isn't loading, as rs7-chess.
//
//  3) CHANGE HISTORY
//    2026-12-26 — new: copied from rs7-chess (PLAN_analysis-board C3)
//    2026-12-30 — lines tappable: onSelectLine (PLAN_move-pieces-analyse-variations A6)
//==============================================================================================

import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native'

import { ANALYSIS_PROGRESS_COLOR, APP_FONTS, ENGINE_LINE_PLAYED_COLORS, EVAL_NEGATIVE_COLOR, EVAL_POSITIVE_COLOR } from '@/constants'
import { formatCp } from '@/formatCp'
import type { MultiPvResult } from '@/types'

type Props = {
  results: MultiPvResult[]
  loading: boolean
  positionPly: number
  onSelectLine: (line: MultiPvResult) => void
}

export default function AlternativeLines(props: Props) {
  const { results, loading, positionPly, onSelectLine } = props

  const showLines = !loading && results.length > 0
  const rows = results.map(line => ({
    key: String(line.rank),
    line,
    rowStyle: line.isActualMove ? [styles.line, styles.playedLine] : styles.line,
    rankText: `${line.rank}.`,
    cpText: formatCp(line.cp),
    cpStyle: [styles.cp, { color: line.cp < 0 ? EVAL_NEGATIVE_COLOR : EVAL_POSITIVE_COLOR }],
    bestMoveSan: line.bestMoveSan,
    showPlayed: line.isActualMove,
    showContinuation: line.lineSans.length > 1,
    continuationText: ` ${formatLine(line.lineSans.slice(1), positionPly + 1)}`
  }))

  return (
    <View style={styles.box}>
      <Text style={styles.title}>Engine Lines</Text>
      {loading && (
        <View style={styles.loading}>
          <ActivityIndicator size='small' color={ANALYSIS_PROGRESS_COLOR} />
          <Text style={styles.note}>Calculating alternatives...</Text>
        </View>
      )}
      {showLines && <Text style={styles.note}>Tap a line to explore it on the board</Text>}
      {showLines &&
        rows.map(row => (
          <Pressable key={row.key} style={row.rowStyle} onPress={() => onSelectLine(row.line)} accessibilityRole='button'>
            <Text style={styles.rank}>{row.rankText}</Text>
            <Text style={row.cpStyle}>{row.cpText}</Text>
            <Text style={styles.lineText}>
              <Text style={styles.bestMove}>{row.bestMoveSan}</Text>
              {row.showPlayed && <Text style={styles.played}> (played)</Text>}
              {row.showContinuation && <Text style={styles.continuation}>{row.continuationText}</Text>}
            </Text>
          </Pressable>
        ))}
    </View>
  )
}

//----------------------------------------------------------------------------------
//  formatLine — formats a continuation's SAN moves with move numbers, starting from ply
//  Params:  lineSans — the line's moves, in SAN
//           ply      — the ply the line starts at (0 = White's first move)
//  Returns: the line as text, with move numbers (e.g. '5. Nf3 Nc6 6. Bb5'; '5... Nc6' when it
//           starts on Black's move)
//----------------------------------------------------------------------------------
function formatLine(lineSans: string[], ply: number): string {
  const parts: string[] = []
  for (let i = 0; i < lineSans.length; i++) {
    const p = ply + i
    const moveNum = Math.floor(p / 2) + 1
    if (p % 2 === 0) {
      parts.push(`${moveNum}. ${lineSans[i]}`)
    } else {
      if (i === 0) parts.push(`${moveNum}... ${lineSans[i]}`)
      else parts.push(lineSans[i])
    }
  }
  const result = parts.join(' ')
  return result
}

const styles = StyleSheet.create({
  box: { borderWidth: 1, borderColor: '#d1d5db', borderRadius: 8, padding: 10, gap: 4 },
  title: { fontFamily: APP_FONTS.bold, fontSize: 14, color: '#000000' },
  loading: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingVertical: 4 },
  note: { fontFamily: APP_FONTS.regular, fontSize: 13, color: '#6b7280' },
  line: { flexDirection: 'row', alignItems: 'flex-start', gap: 6, borderRadius: 4, paddingHorizontal: 6, paddingVertical: 4 },
  playedLine: { backgroundColor: ENGINE_LINE_PLAYED_COLORS.background, borderWidth: 1, borderColor: ENGINE_LINE_PLAYED_COLORS.border },
  rank: { width: 18, fontFamily: APP_FONTS.regular, fontSize: 13, color: '#9ca3af' },
  cp: { width: 48, fontFamily: APP_FONTS.bold, fontSize: 13 },
  lineText: { flex: 1, fontFamily: APP_FONTS.regular, fontSize: 13 },
  bestMove: { fontFamily: APP_FONTS.bold, color: '#000000' },
  played: { fontFamily: APP_FONTS.regular, fontSize: 11, color: '#3b82f6' },
  continuation: { fontFamily: APP_FONTS.regular, color: '#6b7280' }
})
