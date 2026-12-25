//==============================================================================================
//  1) DESCRIPTION
//    ChoiceButtons — a row of AppButtons, one per choice, the chosen one shown grey
//    (PLAN_analysis-start-move L2). Used by DepthButtons and the Game review tabs.
//
//    Parameters:
//      label    — optional bold text before the buttons ('Depth')
//      choices  — the choices: value and button text
//      chosen   — the value chosen
//      onChoose — called with the value tapped
//
//  2) NOTES
//    The chosen button is AppButton's disabled (grey) look, so tapping it again does nothing.
//
//  3) CHANGE HISTORY
//    2026-12-26 — new: the button row from DepthButtons, shared with the tabs
//==============================================================================================

import { StyleSheet, Text, View } from 'react-native'

import AppButton from '@/components/AppButton'
import { APP_FONTS } from '@/constants'

export type Choice<T> = {
  value: T
  text: string
}

type Props<T> = {
  label?: string
  choices: readonly Choice<T>[]
  chosen: T
  onChoose: (value: T) => void
}

export default function ChoiceButtons<T extends string | number>(props: Props<T>) {
  const { label, choices, chosen, onChoose } = props

  const showLabel = label !== undefined
  const buttons = choices.map(choice => ({ key: String(choice.value), choice, isChosen: choice.value === chosen }))

  return (
    <View style={styles.row}>
      {showLabel && <Text style={styles.label}>{label}</Text>}
      {buttons.map(button => (
        <AppButton key={button.key} label={button.choice.text} onPress={() => onChoose(button.choice.value)} disabled={button.isChosen} />
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  label: { fontFamily: APP_FONTS.bold, fontSize: 14, color: '#000000' }
})
