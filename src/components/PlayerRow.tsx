//==============================================================================================
//  1) DESCRIPTION
//    PlayerRow — one player on the Player screen: the username, a detail line and a row of
//    action buttons.
//
//    Parameters:
//      username — the chess.com username (lower case)
//      detail   — a line under the name, e.g. '3 months on this phone'
//      isActive — true for the active player (light blue, as the Games screen's player box)
//      actions  — the buttons, left to right: label, onPress, disabled (greyed, not tappable)
//
//  2) NOTES
//    Copied from rs7-bridgequiz-native's QuestionSetRow.tsx: texp_set (title, levels, export
//    date) replaced by username; look unchanged.
//
//  3) CHANGE HISTORY
//    2026-12-24 — new: chess.com download (PLAN_chesscom-download)
//==============================================================================================

import { Pressable, StyleSheet, Text, View } from 'react-native'

import { APP_FONTS, SET_BOX_COLOR, SET_BUTTON_COLOR } from '@/constants'

export type PlayerAction = {
  label: string
  onPress: () => void
  disabled?: boolean
}

type Props = {
  username: string
  detail: string
  isActive: boolean
  actions: PlayerAction[]
}

export default function PlayerRow(props: Props) {
  const { username, detail, isActive, actions } = props

  const rowStyle = isActive ? [styles.row, styles.activeRow] : styles.row
  const buttons = actions.map(action => ({
    ...action,
    style: action.disabled ? [styles.button, styles.disabledButton] : styles.button
  }))

  return (
    <View style={rowStyle}>
      <Text style={styles.title}>{username}</Text>
      <Text style={styles.detail}>{detail}</Text>
      <View style={styles.buttons}>
        {buttons.map(button => (
          <Pressable key={button.label} onPress={button.onPress} disabled={button.disabled} style={button.style}>
            <Text style={styles.buttonText}>{button.label}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  row: {
    borderRadius: 8,
    borderWidth: 2,
    borderColor: SET_BUTTON_COLOR,
    backgroundColor: '#ffffff',
    padding: 12,
    gap: 3
  },
  activeRow: { backgroundColor: SET_BOX_COLOR },
  title: { fontFamily: APP_FONTS.bold, fontSize: 20, color: '#000000' },
  detail: { fontFamily: APP_FONTS.regular, fontSize: 14, color: '#000000' },
  buttons: { flexDirection: 'row', gap: 8, marginTop: 8 },
  button: { backgroundColor: SET_BUTTON_COLOR, borderRadius: 6, paddingVertical: 8, paddingHorizontal: 14 },
  disabledButton: { backgroundColor: '#6b7280' },
  buttonText: { color: '#ffffff', fontFamily: APP_FONTS.bold, fontSize: 14 }
})
