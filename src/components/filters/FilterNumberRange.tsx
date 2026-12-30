//==============================================================================================
//  1) DESCRIPTION
//    FilterNumberRange — labeled min/max numeric pair (e.g. Opp. rating), as rs7-chess's.
//
//    Parameters:
//      label       — filter label text
//      min         — current min value ('' when none)
//      max         — current max value ('' when none)
//      onMinChange — called with the new min value (null when emptied)
//      onMaxChange — called with the new max value (null when emptied)
//
//  2) NOTES
//    Both boxes are outlined red while min is above max; that range is then not applied.
//
//  3) CHANGE HISTORY
//    2026-12-30 — new, from rs7-chess (PLAN_games-analysis-app T4)
//==============================================================================================

import { StyleSheet, View } from 'react-native'
import { MyInputNumeric } from 'rs7-shared-native/MyInputNumeric'

import FilterLabel from '@/components/filters/FilterLabel'
import { FILTER_PENDING_COLOR } from '@/constants'

type Props = {
  label?: string
  min: number | ''
  max: number | ''
  onMinChange: (value: number | null) => void
  onMaxChange: (value: number | null) => void
}

export default function FilterNumberRange(props: Props) {
  const { label, min, max, onMinChange, onMaxChange } = props

  const isOverlap = min !== '' && max !== '' && min > max
  const borderColor = isOverlap ? FILTER_PENDING_COLOR : undefined

  return (
    <FilterLabel label={label}>
      <View style={styles.pair}>
        <View style={styles.box}>
          <MyInputNumeric value={min} onChange={onMinChange} placeholder='Min' borderColor={borderColor} />
        </View>
        <View style={styles.box}>
          <MyInputNumeric value={max} onChange={onMaxChange} placeholder='Max' borderColor={borderColor} />
        </View>
      </View>
    </FilterLabel>
  )
}

const styles = StyleSheet.create({
  pair: { flexDirection: 'row', gap: 4 },
  box: { flex: 1 }
})
