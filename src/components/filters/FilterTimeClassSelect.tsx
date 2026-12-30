//==============================================================================================
//  1) DESCRIPTION
//    FilterTimeClassSelect — time-class picker shared by every screen with a Time filter (the
//    global timeClass filter), as rs7-chess's. Applies at once.
//
//    Parameters:
//      label — filter label text (default 'Time')
//
//  3) CHANGE HISTORY
//    2026-12-30 — new, from rs7-chess (PLAN_games-analysis-app T4)
//==============================================================================================

import FilterSelect from '@/components/filters/FilterSelect'
import { OPTIONS_TIME_CLASS } from '@/constants'
import { useGlobalFilter } from '@/globalFilterContext'

type Props = {
  label?: string
}

export default function FilterTimeClassSelect(props: Props) {
  const { label = 'Time' } = props

  const [value, setValue] = useGlobalFilter('timeClass')

  return <FilterSelect label={label} options={OPTIONS_TIME_CLASS} value={value} onChange={setValue} />
}
