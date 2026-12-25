//==============================================================================================
//  1) DESCRIPTION
//    AppButton — the app's button: filled blue (SET_BUTTON_COLOR), white bold label, grey when
//    disabled. Used by the Player screen (Download) and the Games screen (Previous, Next,
//    Refresh), so its look is set once.
//
//    Parameters:
//      label    — the button text
//      onPress  — called when tapped (not called while disabled)
//      disabled — optional; greys it out and ignores taps
//      color    — optional; the button colour (default SET_BUTTON_COLOR), e.g. the red Stop
//
//  2) NOTES
//    The look is bridgequiz's "Show available sets" button (sets.tsx listButton) and its grey
//    disabled button (QuestionSetRow); agreed 2026-12-24 as one shared component.
//
//  3) CHANGE HISTORY
//    2026-12-24 — new: chess.com download (PLAN_chesscom-download)
//    2026-12-25 — optional color prop (default unchanged), for the analysis Stop button
//==============================================================================================

import { Pressable, StyleSheet, Text } from 'react-native'

import { APP_FONTS, SET_BUTTON_COLOR } from '@/constants'

type Props = {
  label: string
  onPress: () => void
  disabled?: boolean
  color?: string
}

export default function AppButton(props: Props) {
  const { label, onPress, disabled = false, color = SET_BUTTON_COLOR } = props

  const colorStyle = { backgroundColor: color }
  const buttonStyle = disabled ? [styles.button, colorStyle, styles.disabledButton] : [styles.button, colorStyle]

  return (
    <Pressable onPress={onPress} disabled={disabled} style={buttonStyle} accessibilityRole='button'>
      <Text style={styles.text}>{label}</Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  button: {
    borderRadius: 8,
    paddingVertical: 12,
    paddingHorizontal: 14,
    alignItems: 'center'
  },
  disabledButton: { backgroundColor: '#6b7280' },
  text: { color: '#ffffff', fontFamily: APP_FONTS.bold, fontSize: 16 }
})
