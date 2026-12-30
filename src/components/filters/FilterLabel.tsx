//==============================================================================================
//  1) DESCRIPTION
//    FilterLabel — a filter with its small grey label above it, the frame every Filter* component
//    is drawn in.
//
//    Parameters:
//      label    — the text; nothing is shown for it when it is absent or ''
//      children — the filter's control
//
//  3) CHANGE HISTORY
//    2026-12-30 — new (PLAN_games-analysis-app T4)
//==============================================================================================

import type { ReactNode } from 'react'
import { StyleSheet, Text, View } from 'react-native'

import { APP_FONTS } from '@/constants'

type Props = {
  label?: string
  children: ReactNode
}

export default function FilterLabel(props: Props) {
  const { label = '', children } = props

  const showLabel = label !== ''

  return (
    <View style={styles.block}>
      {showLabel && <Text style={styles.label}>{label}</Text>}
      {children}
    </View>
  )
}

const styles = StyleSheet.create({
  block: { gap: 2 },
  label: { fontFamily: APP_FONTS.regular, fontSize: 12, color: '#6b7280' }
})
