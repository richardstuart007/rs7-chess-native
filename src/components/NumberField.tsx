//==============================================================================================
//  1) DESCRIPTION
//    NumberField — a label and a small whole-number input (Depth, Threads on the test screen).
//    Keeps the typed text as it is; the screen reads the number when a search starts, so a
//    half-typed value is never clamped while typing.
//
//    Parameters:
//      label        — the text before the input
//      value        — the current text
//      onChangeText — called with the new text
//
//  3) CHANGE HISTORY
//    2026-12-23 — new: engine test
//==============================================================================================

import { StyleSheet, Text, TextInput, View } from 'react-native'

export default function NumberField({
  label,
  value,
  onChangeText
}: {
  label: string
  value: string
  onChangeText: (text: string) => void
}) {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <TextInput style={styles.input} value={value} onChangeText={onChangeText} keyboardType='number-pad' />
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  label: { fontSize: 15, width: 70 },
  input: {
    borderWidth: 1,
    borderColor: '#9ca3af',
    borderRadius: 4,
    paddingVertical: 4,
    paddingHorizontal: 8,
    width: 64,
    fontSize: 15
  }
})
