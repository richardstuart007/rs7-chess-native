//==============================================================================================
//  1) DESCRIPTION
//    GamesListTable — the table of games that reached a position, as rs7-chess's
//    src/ui/board/GamesListTable.tsx: Move, White, Black, Date, Result, Termination.
//
//    Parameters:
//      rows       — the games, ready to show
//      onRowClick — called with the key of the game tapped
//      currentKey — the open game's key (a blue left edge), or null
//
//  2) NOTES
//    Result is the game's own (1-0 / 0-1 / ½-½), not the player's. The player's name is bold.
//
//    Differences from rs7-chess: no Final Eval column and no pink / green rows (gd_final_eval is not
//    stored here), and no Game column (the whole row is tapped).
//
//  3) CHANGE HISTORY
//    2026-12-31 — new, from rs7-chess (PLAN_games-analysis-app X5)
//==============================================================================================

import { Pressable, StyleSheet, Text, View } from 'react-native'

import { APP_FONTS, CURRENT_GAME_COLOR } from '@/constants'

export type GamesListRow = {
  key: string
  move: string
  white: string
  whiteRating: number
  whiteIsTracked: boolean
  black: string
  blackRating: number
  blackIsTracked: boolean
  date: string
  result: string
  termination: string | null
}

type Props = {
  rows: GamesListRow[]
  onRowClick: (key: string) => void
  currentKey: string | null
}

export default function GamesListTable(props: Props) {
  const { rows, onRowClick, currentKey } = props

  const shownRows = rows.map(row => ({
    ...row,
    rowStyle: row.key === currentKey ? [styles.row, styles.currentRow] : styles.row,
    whiteStyle: row.whiteIsTracked ? [styles.name, styles.tracked] : styles.name,
    blackStyle: row.blackIsTracked ? [styles.name, styles.tracked] : styles.name,
    whiteRatingText: ` (${row.whiteRating})`,
    blackRatingText: ` (${row.blackRating})`,
    terminationText: row.termination ?? '—'
  }))

  return (
    <View>
      <View style={styles.row}>
        <Text style={[styles.move, styles.heading]}>Move</Text>
        <Text style={[styles.name, styles.heading]}>White</Text>
        <Text style={[styles.name, styles.heading]}>Black</Text>
        <Text style={[styles.date, styles.heading]}>Date</Text>
        <Text style={[styles.result, styles.heading]}>Result</Text>
        <Text style={[styles.termination, styles.heading]}>Termination</Text>
      </View>
      {shownRows.map(row => (
        <Pressable key={row.key} onPress={() => onRowClick(row.key)} accessibilityRole='button' style={row.rowStyle}>
          <Text style={styles.move}>{row.move}</Text>
          <Text style={row.whiteStyle}>
            {row.white}
            <Text style={styles.rating}>{row.whiteRatingText}</Text>
          </Text>
          <Text style={row.blackStyle}>
            {row.black}
            <Text style={styles.rating}>{row.blackRatingText}</Text>
          </Text>
          <Text style={styles.date}>{row.date}</Text>
          <Text style={styles.result}>{row.result}</Text>
          <Text style={styles.termination}>{row.terminationText}</Text>
        </Pressable>
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingVertical: 6,
    paddingLeft: 4,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e7eb',
    borderLeftWidth: 4,
    borderLeftColor: 'transparent'
  },
  currentRow: { borderLeftColor: CURRENT_GAME_COLOR },
  heading: { fontFamily: APP_FONTS.regular, color: '#6b7280' },
  move: { flex: 0.8, fontFamily: APP_FONTS.bold, fontSize: 13, color: '#000000' },
  name: { flex: 1.8, fontFamily: APP_FONTS.regular, fontSize: 13, color: '#000000' },
  tracked: { fontFamily: APP_FONTS.bold },
  rating: { fontFamily: APP_FONTS.regular, color: '#9ca3af' },
  date: { flex: 1.2, textAlign: 'right', fontFamily: APP_FONTS.regular, fontSize: 13, color: '#6b7280' },
  result: { flex: 0.8, textAlign: 'center', fontFamily: APP_FONTS.regular, fontSize: 13, color: '#000000' },
  termination: { flex: 1.3, fontFamily: APP_FONTS.regular, fontSize: 13, color: '#6b7280' }
})
