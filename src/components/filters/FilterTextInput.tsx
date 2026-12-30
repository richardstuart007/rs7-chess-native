//==============================================================================================
//  1) DESCRIPTION
//    FilterTextInput — labeled compact text filter, as rs7-chess's.
//
//    Parameters:
//      label       — filter label text
//      value       — current text value
//      onChange    — called with the new value on change
//      placeholder — input placeholder text
//      borderColor — the outline (default MyInput's)
//
//  3) CHANGE HISTORY
//    2026-12-30 — new, from rs7-chess (PLAN_games-analysis-app T4)
//==============================================================================================

import { MyInput } from 'rs7-shared-native/MyInput'

import FilterLabel from '@/components/filters/FilterLabel'

type Props = {
  label?: string
  value: string
  onChange: (value: string) => void
  placeholder?: string
  borderColor?: string
}

export default function FilterTextInput(props: Props) {
  const { label, value, onChange, placeholder, borderColor } = props

  return (
    <FilterLabel label={label}>
      <MyInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        borderColor={borderColor}
        autoCapitalize='none'
        autoCorrect={false}
      />
    </FilterLabel>
  )
}
