//==============================================================================================
//  1) DESCRIPTION
//    ListRow — one tappable row of a list (on the Games screen, one game): a butter-yellow card
//    with a name on one line and a detail line below it, optionally ending in a result badge at
//    the right. Shown inside a ListBox.
//
//    Parameters:
//      title   — the name, e.g. 'v 1guyk (1520)'; kept to one line, ending in "…" when it
//                doesn't fit
//      detail  — the line below, e.g. '23 Dec · White · blitz 3+0'
//      result  — optional badge at the right-hand end of the detail line, e.g.
//                { text: 'Win', color } — white with the text in its result colour
//      onPress — tap on the row
//
//  3) CHANGE HISTORY
//    2026-10-25 — was SubjectRow (subject + sb_title); now one row per video (rf_desc), so
//                 Lebensohl's 5 parts are separate quizzes
//    2026-12-18 — props reference + questionCount → quiz (a quiz may be a whole subject)
//    2026-12-19 — renamed ReferenceRow → QuizRow
//    2026-12-19 — renamed QuizRow → ListRow, used for subjects and quizzes: props quiz →
//                 title, detail, icon; the name stays on one line ("…" when too long)
//    2026-12-20 — new prop result (last-result badge)
//    2026-12-20 — butter-yellow card with black text (was a QUIZ_COLOR row); larger text; icon prop
//                 and ROW_ICON_* removed (no › or ▶)
//    2026-12-20 — name bold italic, size 14 (was bold, 18)
//    2026-12-20 — text in the app's own font (APP_FONTS)
//    2026-12-21 — result badge after the detail, at the right (was before it)
//    2026-12-24 — copied from rs7-bridgequiz-native unchanged
//==============================================================================================

import { Pressable, StyleSheet, Text, View } from 'react-native'

import { APP_FONTS, ROW_COLOR } from '@/constants'

export type ListRowResult = {
  text: string
  color: string
}

type Props = {
  title: string
  detail: string
  result?: ListRowResult
  onPress: () => void
}

export default function ListRow(props: Props) {
  const { title, detail, result, onPress } = props

  const showResult = result !== undefined
  const resultText = result?.text ?? ''
  const resultTextStyle = [styles.resultText, { color: result?.color ?? '#000000' }]

  return (
    <Pressable onPress={onPress} accessibilityRole='button' style={styles.row}>
      <View style={styles.textBlock}>
        <Text style={styles.name} numberOfLines={1} ellipsizeMode='tail'>
          {title}
        </Text>
        <View style={styles.detailRow}>
          <Text style={styles.status}>{detail}</Text>
          {showResult && (
            <View style={styles.resultBadge}>
              <Text style={resultTextStyle}>{resultText}</Text>
            </View>
          )}
        </View>
      </View>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: ROW_COLOR,
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 14,
    gap: 12
  },
  textBlock: { flex: 1, gap: 4 },
  name: { color: '#000000', fontFamily: APP_FONTS.boldItalic, fontSize: 14 },
  detailRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  resultBadge: { backgroundColor: '#ffffff', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 1 },
  resultText: { fontFamily: APP_FONTS.bold, fontSize: 13 },
  status: { color: '#000000', fontFamily: APP_FONTS.regular, fontSize: 14, flex: 1 }
})
