//==============================================================================================
//  1) DESCRIPTION
//    PlayerBar — one of the two player bars beside the board, as rs7-chess's board column
//    (PLAN_analysis-board B2): name, (rating) and the score 1 / 0 / 1/2.
//
//    Parameters:
//      username — the player's name
//      rating   — their rating
//      score    — '1', '0' or '1/2'
//      place    — 'top' (rs7-chess's grey bar) or 'bottom' (its pale green bar)
//
//  3) CHANGE HISTORY
//    2026-12-26 — new: player bars (PLAN_analysis-board B2)
//==============================================================================================

import { StyleSheet, Text, View } from 'react-native'

import { APP_FONTS, PLAYER_BAR_BOTTOM_COLORS, PLAYER_BAR_TOP_COLORS } from '@/constants'

type Props = {
  username: string
  rating: number
  score: string
  place: 'top' | 'bottom'
}

export default function PlayerBar(props: Props) {
  const { username, rating, score, place } = props

  const isTop = place === 'top'
  const barStyle = [styles.bar, isTop ? styles.topBar : styles.bottomBar]
  const nameStyle = isTop ? styles.topName : styles.bottomName
  const scoreStyle = isTop ? styles.topScore : styles.bottomScore
  const ratingText = ` (${rating})`

  return (
    <View style={barStyle}>
      <Text style={nameStyle}>
        {username}
        <Text style={styles.rating}>{ratingText}</Text>
      </Text>
      <Text style={scoreStyle}>{score}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', borderRadius: 4, paddingHorizontal: 10, paddingVertical: 3 },
  topBar: { backgroundColor: PLAYER_BAR_TOP_COLORS.background },
  bottomBar: { backgroundColor: PLAYER_BAR_BOTTOM_COLORS.background, borderWidth: 1, borderColor: PLAYER_BAR_BOTTOM_COLORS.border },
  topName: { fontFamily: APP_FONTS.bold, fontSize: 13, color: PLAYER_BAR_TOP_COLORS.text },
  bottomName: { fontFamily: APP_FONTS.bold, fontSize: 13, color: PLAYER_BAR_BOTTOM_COLORS.text },
  rating: { fontFamily: APP_FONTS.regular, color: PLAYER_BAR_TOP_COLORS.rating },
  topScore: { fontFamily: APP_FONTS.bold, fontSize: 13, color: PLAYER_BAR_TOP_COLORS.score },
  bottomScore: { fontFamily: APP_FONTS.bold, fontSize: 13, color: PLAYER_BAR_BOTTOM_COLORS.score }
})
