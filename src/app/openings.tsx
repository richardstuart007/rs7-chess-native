//==============================================================================================
//  1) DESCRIPTION
//    OpeningsScreen — "Openings", as rs7-chess's /openings page: OpeningScoreChart for the player on
//    the Games screen. Opened from there. Tapping an opening shows its games in the games list.
//
//  2) NOTES
//    The games list is opened over this screen, so Back returns to the openings. It is given every
//    filter the bar was counted with, and the exact opening name, so it holds the same games.
//
//  3) CHANGE HISTORY
//    2026-12-31 — new, from rs7-chess (PLAN_games-analysis-app W4)
//==============================================================================================

import { router } from 'expo-router'
import { StyleSheet, Text } from 'react-native'
import MyScreenScroll from 'rs7-shared-native/MyScreenScroll'

import OpeningScoreChart, { type AppliedOpeningFilters } from '@/components/charts/OpeningScoreChart'
import { APP_FONTS } from '@/constants'
import { useGlobalFilters } from '@/globalFilterContext'
import type { OpeningScore } from '@/types'

export default function OpeningsScreen() {
  const setGlobalFilters = useGlobalFilters()

  //----------------------------------------------------------------------------------------------
  //  handleSelectOpening — an opening tapped: its games, in the games list
  //  Params:  opening — the opening
  //           applied — the filters it was counted with
  //----------------------------------------------------------------------------------------------
  function handleSelectOpening({ gd_eco_code, gd_opening_name }: OpeningScore, applied: AppliedOpeningFilters): void {
    setGlobalFilters({
      eco: gd_eco_code,
      opening: gd_opening_name,
      openingNameExact: gd_opening_name,
      color: applied.color,
      timeClass: applied.timeClass,
      dateFrom: applied.dateFrom
    })
    router.push('/')
  }

  return (
    <MyScreenScroll keyboardShouldPersistTaps='handled'>
      <Text style={styles.title}>Openings</Text>
      <OpeningScoreChart onSelectOpening={handleSelectOpening} />
    </MyScreenScroll>
  )
}

const styles = StyleSheet.create({
  title: { fontFamily: APP_FONTS.bold, fontSize: 24, color: '#000000' }
})
