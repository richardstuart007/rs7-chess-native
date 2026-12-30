//==============================================================================================
//  1) DESCRIPTION
//    GlobalFilterProvider / useGlobalFilter / useGlobalFilters — the filters shared by every
//    screen: player, timeClass, dateFrom, opening and eco (rs7-chess's names).
//
//    GlobalFilterProvider parameters:
//      children — the app's navigator (inside PlayerProvider)
//
//    useGlobalFilter(key) returns [value, setValue]: the value ('' when unset) and a setter
//    useGlobalFilters() returns a setter taking { key: value } updates; '' clears that filter
//
//  2) NOTES
//    rs7-chess keeps these in the page's address (?player=…), which a native app doesn't have;
//    here they are held in memory until the app is closed. '' for player means every player.
//
//    The active player (the one remembered between starts) and the player filter go together:
//    making a player active filters on them, and filtering on a player makes them active.
//    Choosing All leaves the active player as it was.
//
//  3) CHANGE HISTORY
//    2026-12-30 — new, from rs7-chess's useGlobalFilter and useGlobalFilters
//                 (PLAN_games-analysis-app T4)
//==============================================================================================

import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'

import { usePlayers } from '@/playerContext'

export type GlobalFilterKey = 'player' | 'timeClass' | 'dateFrom' | 'opening' | 'eco'
type GlobalFilterValues = Record<GlobalFilterKey, string>

type GlobalFilterContextValue = {
  values: GlobalFilterValues
  setMultiple: (updates: Partial<GlobalFilterValues>) => void
}

const NO_FILTERS: GlobalFilterValues = { player: '', timeClass: '', dateFrom: '', opening: '', eco: '' }

const GlobalFilterContext = createContext<GlobalFilterContextValue | null>(null)

type Props = {
  children: ReactNode
}

export function GlobalFilterProvider(props: Props) {
  const { children } = props

  const [values, setValues] = useState<GlobalFilterValues>(NO_FILTERS)

  const { activeUsername, choosePlayer } = usePlayers()

  useEffect(() => {
    if (activeUsername !== null) setValues(prev => ({ ...prev, player: activeUsername }))
  }, [activeUsername])

  //----------------------------------------------------------------------------------------------
  //  setMultiple — sets several global filters at once
  //  Params:  updates — filter → new value ('' clears it)
  //----------------------------------------------------------------------------------------------
  function setMultiple(updates: Partial<GlobalFilterValues>): void {
    setValues(prev => ({ ...prev, ...updates }))
    if (updates.player) choosePlayer(updates.player)
  }

  const value: GlobalFilterContextValue = { values, setMultiple }

  return <GlobalFilterContext.Provider value={value}>{children}</GlobalFilterContext.Provider>
}

//----------------------------------------------------------------------------------
//  useGlobalFilter — reads/writes one global filter
//  Params:  key — the filter
//  Returns: [value, setValue] — the current value ('' if unset) and a setter
//----------------------------------------------------------------------------------
export function useGlobalFilter(key: GlobalFilterKey): [string, (next: string) => void] {
  const { values, setMultiple } = useGlobalFilterContext()

  //----------------------------------------------------------------------------------------------
  //  setValue — sets this hook's filter
  //  Params:  next — the new value
  //----------------------------------------------------------------------------------------------
  function setValue(next: string): void {
    setMultiple({ [key]: next })
  }

  return [values[key], setValue]
}

//----------------------------------------------------------------------------------
//  useGlobalFilters — sets several global filters at once
//  Returns: a setter taking { key: value } updates
//----------------------------------------------------------------------------------
export function useGlobalFilters(): (updates: Partial<GlobalFilterValues>) => void {
  const { setMultiple } = useGlobalFilterContext()
  return setMultiple
}

//----------------------------------------------------------------------------------
//  useGlobalFilterContext — the shared filters
//  Returns: the context value; throws if used outside GlobalFilterProvider
//----------------------------------------------------------------------------------
function useGlobalFilterContext(): GlobalFilterContextValue {
  const value = useContext(GlobalFilterContext)
  if (value === null) throw new Error('Global filters must be used inside GlobalFilterProvider')
  return value
}
