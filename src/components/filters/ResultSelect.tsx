//==============================================================================================
//  1) DESCRIPTION
//    ResultSelect — gd_player_result single-select filter (GameList), as rs7-chess's.
//
//    Parameters:
//      value    — current selected value
//      onChange — called with the new value on selection
//      label    — filter label text (default 'Result')
//
//  3) CHANGE HISTORY
//    2026-12-30 — new, from rs7-chess (PLAN_games-analysis-app T4)
//==============================================================================================

import FilterSelect from '@/components/filters/FilterSelect'
import { OPTIONS_RESULT } from '@/constants'

type Props = {
  value: string
  onChange: (value: string) => void
  label?: string
}

export default function ResultSelect(props: Props) {
  const { value, onChange, label = 'Result' } = props

  return <FilterSelect label={label} options={OPTIONS_RESULT} value={value} onChange={onChange} />
}
