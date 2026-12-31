//==============================================================================================
//  1) DESCRIPTION
//    FilterSelect — labeled compact dropdown filter, as rs7-chess's FilterSelect:
//    rs7-shared-native's MySelect under the filters' small grey label.
//
//    Parameters:
//      label    — filter label text
//      options  — plain strings or { value, label } pairs
//      value    — current selected value
//      onChange — called with the new value on selection
//
//  2) NOTES
//    It fills the width it is given: in a row of filters, put it in a View with a width.
//
//  3) CHANGE HISTORY
//    2026-12-30 — new, from rs7-chess (PLAN_games-analysis-app T4)
//    2026-12-31 — draws the shared MySelect, was MyTab + MyPopup; toFilterOptions and FilterOption
//                 removed (PLAN_games-analysis-app U1)
//==============================================================================================

import MySelect, { type MySelectOption } from 'rs7-shared-native/MySelect'

import FilterLabel from '@/components/filters/FilterLabel'

type Props = {
  label?: string
  options: MySelectOption[]
  value: string
  onChange: (value: string) => void
}

export default function FilterSelect(props: Props) {
  const { label, options, value, onChange } = props

  return (
    <FilterLabel label={label}>
      <MySelect options={options} value={value} onChange={onChange} />
    </FilterLabel>
  )
}
