//==============================================================================================
//  1) DESCRIPTION
//    FilterPlayerSelect — player picker shared by every screen (the global player filter), with
//    an "All" option alongside each player, as rs7-chess's.
//
//    Parameters:
//      players — the players to list
//      label   — filter label text (default 'Player')
//
//  2) NOTES
//    Renders nothing when there's only one player, since there's nothing to choose between.
//
//  3) CHANGE HISTORY
//    2026-12-30 — new, from rs7-chess (PLAN_games-analysis-app T4)
//==============================================================================================

import FilterSelect from '@/components/filters/FilterSelect'
import { useGlobalFilter } from '@/globalFilterContext'

const ALL = ''

type Props = {
  players: string[]
  label?: string
}

export default function FilterPlayerSelect(props: Props) {
  const { players, label = 'Player' } = props

  const [value, setValue] = useGlobalFilter('player')

  if (players.length <= 1) return null

  const playerOptions = [{ value: ALL, label: 'All' }, ...players.map(player => ({ value: player, label: player }))]

  return <FilterSelect label={label} options={playerOptions} value={value} onChange={setValue} />
}
