//==============================================================================================
//  1) DESCRIPTION
//    DepthButtons — the analysis depth choice: one AppButton per ANALYSIS_DEPTH_CHOICES value
//    (12 / 16 / 20 / 24), the chosen one shown grey (PLAN_analysis-panel A2).
//
//    Parameters:
//      depth         — the depth chosen
//      onDepthChange — called with the depth tapped
//      choices       — optional; the depths offered (default ANALYSIS_DEPTH_CHOICES)
//
//  2) NOTES
//    The chosen button is AppButton's disabled (grey) look, so tapping it again does nothing.
//
//  3) CHANGE HISTORY
//    2026-12-25 — new: Game review analysis panel (PLAN_analysis-panel)
//==============================================================================================

import { StyleSheet, Text, View } from 'react-native'

import AppButton from '@/components/AppButton'
import { ANALYSIS_DEPTH_CHOICES, APP_FONTS } from '@/constants'

type Props = {
  depth: number
  onDepthChange: (depth: number) => void
  choices?: readonly number[]
}

export default function DepthButtons(props: Props) {
  const { depth, onDepthChange, choices = ANALYSIS_DEPTH_CHOICES } = props

  const depthButtons = choices.map(choice => ({ choice, label: String(choice), isChosen: choice === depth }))

  return (
    <View style={styles.row}>
      <Text style={styles.label}>Depth</Text>
      {depthButtons.map(button => (
        <AppButton key={button.choice} label={button.label} onPress={() => onDepthChange(button.choice)} disabled={button.isChosen} />
      ))}
    </View>
  )
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' },
  label: { fontFamily: APP_FONTS.bold, fontSize: 14, color: '#000000' }
})
