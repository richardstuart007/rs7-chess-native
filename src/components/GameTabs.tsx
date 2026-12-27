//==============================================================================================
//  1) DESCRIPTION
//    GameTabs — Game review's tabs: the Moves / Analysis / Position row and the open tab's
//    content (MoveTable, GameAnalysisPanel, PositionAnalysisPanel). Used by all three layouts
//    (phone, tablet upright, tablet sideways).
//
//    Parameters:
//      gameTab        — the open tab
//      onTabChange    — called with the tab tapped
//      minHeight      — the least height the tab area keeps (tablet upright), or null
//      showGameLines  — true (phone): the Analysis tab starts with the opening and game info
//                       lines, which are not by the board there
//      openingText / infoText — those lines
//      moveTableProps — MoveTable's props
//      analysisProps  — GameAnalysisPanel's props
//      positionProps  — PositionAnalysisPanel's props
//
//  2) NOTES
//    The tab area takes all the space left; MoveTable scrolls itself, the two panels scroll in a
//    ScrollView.
//
//  3) CHANGE HISTORY
//    2026-12-28 — new: split out of game.tsx for the phone / tablet layouts
//                 (PLAN_phone-test-1-0-11)
//==============================================================================================

import type { ComponentProps } from 'react'
import { ScrollView, StyleSheet, Text, View } from 'react-native'

import ChoiceButtons, { type Choice } from '@/components/ChoiceButtons'
import GameAnalysisPanel from '@/components/GameAnalysisPanel'
import MoveTable from '@/components/MoveTable'
import PositionAnalysisPanel from '@/components/PositionAnalysisPanel'
import { APP_FONTS } from '@/constants'

export type GameTab = 'moves' | 'analysis' | 'position'

//
//  The tabs (PLAN_analysis-start-move L1, PLAN_analysis-board C2); the first is open when the
//  screen opens
//
export const GAME_TABS: Choice<GameTab>[] = [
  { value: 'moves', text: 'Moves' },
  { value: 'analysis', text: 'Analysis' },
  { value: 'position', text: 'Position' }
]

type Props = {
  gameTab: GameTab
  onTabChange: (gameTab: GameTab) => void
  minHeight: number | null
  showGameLines: boolean
  openingText: string
  infoText: string
  moveTableProps: ComponentProps<typeof MoveTable>
  analysisProps: ComponentProps<typeof GameAnalysisPanel> | null
  positionProps: ComponentProps<typeof PositionAnalysisPanel>
}

export default function GameTabs(props: Props) {
  const { gameTab, onTabChange, minHeight, showGameLines, openingText, infoText, moveTableProps, analysisProps, positionProps } = props

  const tabAreaStyle = minHeight === null ? styles.tabArea : [styles.tabArea, { minHeight }]
  const showMovesTab = gameTab === 'moves'
  const showAnalysisTab = gameTab === 'analysis' && analysisProps !== null
  const showPositionTab = gameTab === 'position'
  const showOpening = showGameLines && openingText !== ''
  const showInfo = showGameLines && infoText !== ''

  return (
    <View style={tabAreaStyle}>
      <ChoiceButtons choices={GAME_TABS} chosen={gameTab} onChoose={onTabChange} />

      {showMovesTab && <MoveTable {...moveTableProps} />}

      {showAnalysisTab && analysisProps !== null && (
        <ScrollView style={styles.tabBox}>
          {showOpening && <Text style={styles.opening}>{openingText}</Text>}
          {showInfo && <Text style={styles.info}>{infoText}</Text>}
          <GameAnalysisPanel {...analysisProps} />
        </ScrollView>
      )}

      {showPositionTab && (
        <ScrollView style={styles.tabBox}>
          <PositionAnalysisPanel {...positionProps} />
        </ScrollView>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  tabArea: { flexGrow: 1, flexShrink: 0, flexBasis: 0, gap: 6 },
  tabBox: { flex: 1 },
  opening: { fontFamily: APP_FONTS.regular, fontSize: 13, color: '#6b7280' },
  info: { fontFamily: APP_FONTS.regular, fontSize: 12, color: '#6b7280', marginBottom: 6 }
})
