//==============================================================================================
//  1) DESCRIPTION
//    MovesListTable — the table of moves played from a position, as rs7-chess's
//    src/ui/board/MovesListTable.tsx: Move, Times, White %, Draw %, Black %, Eval.
//
//    Parameters:
//      rows         — the moves, ready to show
//      selectedMove — the chosen move's key, or null
//      onSelectMove — called with the key of the move tapped, or null when it was the chosen one
//
//  2) NOTES
//    The percentages are results for White and Black, not the player's own. A move with no saved
//    score shows '—' for Eval.
//
//  3) CHANGE HISTORY
//    2026-12-31 — new, from rs7-chess (PLAN_games-analysis-app X5)
//==============================================================================================

import { Pressable, StyleSheet, Text, View } from 'react-native'

import { APP_FONTS, EVAL_NEGATIVE_COLOR, PERCENT_COLORS, SELECTED_ROW_COLOR } from '@/constants'
import { formatCp } from '@/formatCp'

export type MovesListRow = {
  key: string
  move: string
  times: number
  white: number
  draws: number
  black: number
  eval: number | null
}

type Props = {
  rows: MovesListRow[]
  selectedMove: string | null
  onSelectMove: (key: string | null) => void
}

export default function MovesListTable(props: Props) {
  const { rows, selectedMove, onSelectMove } = props

  const shownRows = rows.map(row => {
    const isSelected = row.key === selectedMove
    const evalColor = row.eval !== null && row.eval < 0 ? EVAL_NEGATIVE_COLOR : PERCENT_COLORS.white
    const shownRow = {
      key: row.key,
      move: row.move,
      nextSelected: isSelected ? null : row.key,
      rowStyle: isSelected ? [styles.row, styles.selectedRow] : styles.row,
      timesText: String(row.times),
      whiteText: `${pct(row.white, row.times)}%`,
      drawsText: `${pct(row.draws, row.times)}%`,
      blackText: `${pct(row.black, row.times)}%`,
      evalText: row.eval === null ? '—' : formatCp(row.eval),
      evalStyle: [styles.number, { color: evalColor }]
    }
    return shownRow
  })

  return (
    <View>
      <View style={styles.row}>
        <Text style={[styles.move, styles.heading]}>Move</Text>
        <Text style={[styles.number, styles.heading]}>Times</Text>
        <Text style={[styles.number, styles.heading]}>White%</Text>
        <Text style={[styles.number, styles.heading]}>Draw%</Text>
        <Text style={[styles.number, styles.heading]}>Black%</Text>
        <Text style={[styles.number, styles.heading]}>Eval</Text>
      </View>
      {shownRows.map(row => (
        <Pressable key={row.key} onPress={() => onSelectMove(row.nextSelected)} accessibilityRole='button' style={row.rowStyle}>
          <Text style={styles.move}>{row.move}</Text>
          <Text style={styles.number}>{row.timesText}</Text>
          <Text style={[styles.number, styles.white]}>{row.whiteText}</Text>
          <Text style={[styles.number, styles.draws]}>{row.drawsText}</Text>
          <Text style={[styles.number, styles.black]}>{row.blackText}</Text>
          <Text style={row.evalStyle}>{row.evalText}</Text>
        </Pressable>
      ))}
    </View>
  )
}

//----------------------------------------------------------------------------------
//  pct — a count as a percentage of a total
//  Params:  count — the part
//           total — the whole
//  Returns: the whole-number percentage; 0 when total is 0
//----------------------------------------------------------------------------------
function pct(count: number, total: number): number {
  const result = total > 0 ? Math.round((count / total) * 100) : 0
  return result
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6, borderBottomWidth: 1, borderBottomColor: '#e5e7eb' },
  selectedRow: { backgroundColor: SELECTED_ROW_COLOR },
  heading: { fontFamily: APP_FONTS.regular, color: '#6b7280' },
  move: { flex: 1.2, fontFamily: APP_FONTS.bold, fontSize: 13, color: '#000000' },
  number: { flex: 1, textAlign: 'right', fontFamily: APP_FONTS.regular, fontSize: 13, color: '#000000' },
  white: { color: PERCENT_COLORS.white },
  draws: { color: PERCENT_COLORS.draws },
  black: { color: PERCENT_COLORS.black }
})
