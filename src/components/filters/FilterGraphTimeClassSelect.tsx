//==============================================================================================
//  1) DESCRIPTION
//    FilterGraphTimeClassSelect — the Rating Graph's own time-class picker, as rs7-chess's: one
//    class with no "All", so the chart always plots one line per player for one class. Writes the
//    same global timeClass filter as FilterTimeClassSelect.
//
//    Parameters:
//      players — the players; their classes are combined when the Player filter is "All"
//      label   — filter label text (default 'Time')
//
//  2) NOTES
//    The effect forces a class the player has: covers an unset filter and one carried in from
//    another screen. Prefers DEFAULT_GRAPH_TIME_CLASS, else the first class offered.
//
//  3) CHANGE HISTORY
//    2026-12-30 — new, from rs7-chess (PLAN_games-analysis-app T4)
//==============================================================================================

import { useEffect } from 'react'

import FilterSelect from '@/components/filters/FilterSelect'
import { DEFAULT_GRAPH_TIME_CLASS, getPlayerTimeClasses } from '@/constants'
import { useGlobalFilter } from '@/globalFilterContext'

type Props = {
  players: string[]
  label?: string
}

export default function FilterGraphTimeClassSelect(props: Props) {
  const { players, label = 'Time' } = props

  const [playerFilter] = useGlobalFilter('player')
  const [value, setValue] = useGlobalFilter('timeClass')

  const shownPlayers = playerFilter ? [playerFilter] : players
  const options = [...new Set(shownPlayers.flatMap(getPlayerTimeClasses))]
  const isValueOffered = options.length === 0 || options.includes(value)
  const fallback = options.includes(DEFAULT_GRAPH_TIME_CLASS) ? DEFAULT_GRAPH_TIME_CLASS : (options[0] ?? '')

  useEffect(() => {
    if (!isValueOffered) setValue(fallback)
  }, [isValueOffered, fallback])

  return <FilterSelect label={label} options={options} value={value} onChange={setValue} />
}
