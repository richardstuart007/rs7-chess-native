//==============================================================================================
//  1) DESCRIPTION
//    TestButton — the engine test's one button style: a rounded box with a label; shown
//    highlighted when selected and greyed out when disabled.
//
//    Parameters:
//      label    — the button text
//      onPress  — called when tapped (not called while disabled)
//      selected — optional; draws it highlighted (e.g. the chosen test position)
//      disabled — optional; greys it out and ignores taps
//
//  3) CHANGE HISTORY
//    2026-12-23 — new: engine test
//==============================================================================================

import { Pressable, StyleSheet, Text } from 'react-native'

export default function TestButton({
  label,
  onPress,
  selected = false,
  disabled = false
}: {
  label: string
  onPress: () => void
  selected?: boolean
  disabled?: boolean
}) {
  const boxStyle = [styles.box, selected && styles.selected, disabled && styles.disabled]
  const textStyle = [styles.text, selected && styles.selectedText]

  return (
    <Pressable style={boxStyle} onPress={onPress} disabled={disabled}>
      <Text style={textStyle}>{label}</Text>
    </Pressable>
  )
}

const styles = StyleSheet.create({
  box: {
    borderWidth: 1,
    borderColor: '#1d4ed8',
    borderRadius: 6,
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: '#ffffff'
  },
  selected: { backgroundColor: '#1d4ed8' },
  disabled: { opacity: 0.4 },
  text: { color: '#1d4ed8', fontSize: 15 },
  selectedText: { color: '#ffffff' }
})
