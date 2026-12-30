//==============================================================================================
//  1) DESCRIPTION
//    TerminationMultiSelect — gd_termination multi-select filter (GameList), as rs7-chess's.
//
//    Parameters:
//      selected — currently chosen termination values
//      onChange — called with the new selection
//      label    — filter label text (default 'Termination')
//      options  — override option list (default OPTIONS_TERMINATION)
//
//  3) CHANGE HISTORY
//    2026-12-30 — new, from rs7-chess (PLAN_games-analysis-app T4)
//==============================================================================================

import FilterMultiCheckbox from '@/components/filters/FilterMultiCheckbox'
import { OPTIONS_TERMINATION } from '@/constants'

type Props = {
  selected: string[]
  onChange: (values: string[]) => void
  label?: string
  options?: string[]
}

export default function TerminationMultiSelect(props: Props) {
  const { selected, onChange, label = 'Termination', options = OPTIONS_TERMINATION } = props

  return <FilterMultiCheckbox label={label} options={options} selected={selected} onChange={onChange} />
}
