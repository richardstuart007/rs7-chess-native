//==============================================================================================
//  1) DESCRIPTION
//    ColorSelect — gd_player_color single-select filter (GameList), as rs7-chess's.
//
//    Parameters:
//      value    — current selected value
//      onChange — called with the new value on selection
//      label    — filter label text (default 'Colour')
//
//  3) CHANGE HISTORY
//    2026-12-30 — new, from rs7-chess (PLAN_games-analysis-app T4)
//==============================================================================================

import FilterSelect from '@/components/filters/FilterSelect'
import { OPTIONS_COLOR } from '@/constants'

type Props = {
  value: string
  onChange: (value: string) => void
  label?: string
}

export default function ColorSelect(props: Props) {
  const { value, onChange, label = 'Colour' } = props

  return <FilterSelect label={label} options={OPTIONS_COLOR} value={value} onChange={onChange} />
}
