//==============================================================================================
//  1) DESCRIPTION
//    FilterMultiCheckbox — labeled filter for choosing several options, as rs7-chess's:
//    rs7-shared-native's MySelectMulti under the filters' small grey label.
//
//    Parameters:
//      label    — filter label text
//      options  — plain strings or { value, label } pairs
//      selected — currently chosen values
//      onChange — called with the new selection
//
//  2) NOTES
//    Nothing chosen and everything chosen both show All and mean no filter: decide with the
//    shared isSelectionFiltering, as games.ts does. It fills the width it is given.
//
//  3) CHANGE HISTORY
//    2026-12-30 — new, from rs7-chess (PLAN_games-analysis-app T4)
//    2026-12-31 — draws the shared MySelectMulti, was MyTab + MyPopup
//                 (PLAN_games-analysis-app U2)
//==============================================================================================

import type { MySelectOption } from 'rs7-shared-native/MySelect'
import MySelectMulti from 'rs7-shared-native/MySelectMulti'

import FilterLabel from '@/components/filters/FilterLabel'

type Props = {
  label?: string
  options: MySelectOption[]
  selected: string[]
  onChange: (values: string[]) => void
}

export default function FilterMultiCheckbox(props: Props) {
  const { label, options, selected, onChange } = props

  return (
    <FilterLabel label={label}>
      <MySelectMulti options={options} selected={selected} onChange={onChange} />
    </FilterLabel>
  )
}
