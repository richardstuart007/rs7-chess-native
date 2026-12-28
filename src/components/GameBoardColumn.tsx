//==============================================================================================
//  1) DESCRIPTION
//    GameBoardColumn — Game review's board column: the top player bar, the board, the bottom
//    player bar and, on a tablet, rs7-chess's opening line, game info line, ⏮ ◀ ▶ ⏭ Flip and
//    the move line. Used by all three layouts (phone, tablet upright, tablet sideways).
//
//    Parameters:
//      boardOptions      — the board's options (position, orientation, square colours)
//      topSide / bottomSide — the two player bars' name, rating and score
//      showBars          — false until the game is read
//      maxSide           — the board's largest side (dp)
//      fitHeight         — true: the column may give way when space is short, and the board
//                          shrinks to the height it is given (tablet layouts); false: the board
//                          is always maxSide (phone)
//      isFull            — true (tablet): also the opening / info lines, controls and move line
//      openingText / infoText / moveText / countText — the tablet's text lines
//      evalText / evalColor — the tablet's eval line under the board: the board position's eval
//                          ('' for none) and its colour
//      isBackDisabled / isForwardDisabled — the controls' disabled states
//      onFirst / onBack / onForward / onLast / onFlip — the controls
//
//  2) NOTES
//    With fitHeight the board area starts at maxSide and is the only part that shrinks; its
//    height is measured (onLayout) and the board is a square of the smaller of the two. The bars
//    and lines take the board's width, centred.
//
//  3) CHANGE HISTORY
//    2026-12-28 — new: split out of game.tsx for the phone / tablet layouts
//                 (PLAN_phone-test-1-0-11)
//    2026-12-29 — eval line under the board on a tablet (PLAN_phone-test-1-0-12 R10)
//==============================================================================================

import { useState } from 'react'
import { StyleSheet, Text, View, type LayoutChangeEvent } from 'react-native'
import { Chessboard, type ChessboardOptions } from 'react-native-chessboardjs'

import AppButton from '@/components/AppButton'
import PlayerBar from '@/components/PlayerBar'
import { APP_FONTS } from '@/constants'

export type BarSide = { username: string; rating: number; score: string }

type Props = {
  boardOptions: ChessboardOptions
  topSide: BarSide
  bottomSide: BarSide
  showBars: boolean
  maxSide: number
  fitHeight: boolean
  isFull: boolean
  openingText: string
  infoText: string
  moveText: string
  countText: string
  evalText: string
  evalColor: string
  isBackDisabled: boolean
  isForwardDisabled: boolean
  onFirst: () => void
  onBack: () => void
  onForward: () => void
  onLast: () => void
  onFlip: () => void
}

export default function GameBoardColumn(props: Props) {
  const {
    boardOptions,
    topSide,
    bottomSide,
    showBars,
    maxSide,
    fitHeight,
    isFull,
    openingText,
    infoText,
    moveText,
    countText,
    evalText,
    evalColor,
    isBackDisabled,
    isForwardDisabled,
    onFirst,
    onBack,
    onForward,
    onLast,
    onFlip
  } = props
  const [boardAreaHeight, setBoardAreaHeight] = useState<number | null>(null)

  //----------------------------------------------------------------------------------------------
  //  handleBoardAreaLayout — keeps the height the board area was given, so the board can be
  //  sized to fit it (fitHeight only)
  //  Params:  event — the board area's layout
  //----------------------------------------------------------------------------------------------
  function handleBoardAreaLayout(event: LayoutChangeEvent): void {
    setBoardAreaHeight(Math.floor(event.nativeEvent.layout.height))
  }

  const fittedSide = boardAreaHeight === null ? maxSide : Math.min(maxSide, boardAreaHeight)
  const boardSide = fitHeight ? fittedSide : maxSide
  const columnStyle = fitHeight ? [styles.column, styles.fitColumn] : styles.column
  const boardAreaStyle = fitHeight ? [styles.boardArea, styles.fitBoardArea, { flexBasis: maxSide }] : styles.boardArea
  const boardAreaLayout = fitHeight ? handleBoardAreaLayout : undefined
  const boardSquareStyle = { width: boardSide, height: boardSide }
  const boardWidthStyle = [styles.boardWidth, { width: boardSide }]
  const openingStyle = [styles.opening, styles.boardWidth, { width: boardSide }]
  const infoStyle = [styles.info, styles.boardWidth, { width: boardSide }]
  const controlsStyle = [styles.controls, styles.boardWidth, { width: boardSide }]
  const showOpening = isFull && openingText !== ''
  const showInfo = isFull && infoText !== ''
  const showEval = isFull && evalText !== ''
  const evalStyle = [styles.eval, styles.boardWidth, { width: boardSide, color: evalColor }]

  return (
    <View style={columnStyle}>
      {showOpening && <Text style={openingStyle}>{openingText}</Text>}
      {showBars && (
        <View style={boardWidthStyle}>
          <PlayerBar username={topSide.username} rating={topSide.rating} score={topSide.score} place='top' />
        </View>
      )}
      <View style={boardAreaStyle} onLayout={boardAreaLayout}>
        <View style={boardSquareStyle}>
          <Chessboard options={boardOptions} />
        </View>
      </View>
      {showBars && (
        <View style={boardWidthStyle}>
          <PlayerBar username={bottomSide.username} rating={bottomSide.rating} score={bottomSide.score} place='bottom' />
        </View>
      )}
      {showEval && <Text style={evalStyle}>{evalText}</Text>}
      {showInfo && <Text style={infoStyle}>{infoText}</Text>}
      {isFull && (
        <View style={controlsStyle}>
          <View style={styles.buttons}>
            <AppButton label='⏮' onPress={onFirst} disabled={isBackDisabled} />
            <AppButton label='◀' onPress={onBack} disabled={isBackDisabled} />
            <AppButton label='▶' onPress={onForward} disabled={isForwardDisabled} />
            <AppButton label='⏭' onPress={onLast} disabled={isForwardDisabled} />
            <AppButton label='Flip' onPress={onFlip} />
          </View>
          <Text style={styles.move}>
            {moveText}
            <Text style={styles.note}>{countText}</Text>
          </Text>
        </View>
      )}
    </View>
  )
}

const styles = StyleSheet.create({
  column: { gap: 6 },
  fitColumn: { flexGrow: 0, flexShrink: 1, minHeight: 0 },
  boardArea: { alignItems: 'center' },
  fitBoardArea: { flexGrow: 0, flexShrink: 1, minHeight: 0 },
  boardWidth: { alignSelf: 'center' },
  opening: { fontFamily: APP_FONTS.regular, fontSize: 13, color: '#6b7280' },
  info: { fontFamily: APP_FONTS.regular, fontSize: 12, color: '#6b7280' },
  eval: { fontFamily: APP_FONTS.bold, fontSize: 16 },
  controls: { gap: 8 },
  buttons: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  move: { fontFamily: APP_FONTS.bold, fontSize: 18, color: '#000000' },
  note: { fontFamily: APP_FONTS.regular, fontSize: 14, color: '#000000' }
})
