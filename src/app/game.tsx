//==============================================================================================
//  1) DESCRIPTION
//    GameReviewScreen — "Game review", proof of concept (PLAN_game-review step 7, cut down
//    2026-12-25): one game from the Games list on the react-native-chessboardjs board, stepped
//    through with first / back / forward / last, and Flip. Top: the opponent and result, then
//    date, colour, time class and control; under the board the move on show ('12. Nf3').
//
//    Parameters (route params, from the Games list):
//      username — the active player (lower case)
//      month    — the month file the game is in ('YYYY-MM')
//      url      — the game's chess.com url (its key in that file)
//
//  2) NOTES
//    The board is display only (no dragging, no hand-drawn arrows). It starts on the start
//    position, turned so the player's own side is at the bottom; Flip turns it round. The move
//    just played has its from / to squares coloured LAST_MOVE_SQUARE_COLOR. Analysis, eval bar,
//    badges, best-move arrow and the move list come later (deferred, user 2026-12-25).
//
//  3) CHANGE HISTORY
//    2026-12-25 — new: game review proof of concept (PLAN_game-review)
//==============================================================================================

import { useLocalSearchParams } from 'expo-router'
import { useEffect, useState } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { Chessboard, type ChessboardOptions } from 'react-native-chessboardjs'

import AppButton from '@/components/AppButton'
import ScreenScroll from '@/components/ScreenScroll'
import { APP_FONTS, LAST_MOVE_SQUARE_COLOR } from '@/constants'
import { gamePositionFens, readGamePlies, type GamePlies } from '@/gamePositions'
import { readMonth } from '@/gameStore'
import { resultBadge, timeControlText } from '@/gameText'
import type { ChesscomGame } from '@/types'

type RouteParams = {
  username: string
  month: string
  url: string
}

export default function GameReviewScreen() {
  const [game, setGame] = useState<ChesscomGame | null>(null)
  const [gamePlies, setGamePlies] = useState<GamePlies | null>(null)
  const [positionIndex, setPositionIndex] = useState(0)
  const [isFlipped, setIsFlipped] = useState(false)
  const [message, setMessage] = useState('')

  const { username, month, url } = useLocalSearchParams<RouteParams>()

  useEffect(() => {
    async function load() {
      const monthGames = await readMonth(username, month)
      const found = monthGames?.find(monthGame => monthGame.url === url) ?? null
      if (found === null) {
        setMessage('This game is no longer on the phone.')
        return
      }
      const plies = readGamePlies(found.pgn)
      if (plies === null) setMessage("This game's moves could not be read.")
      setGame(found)
      setGamePlies(plies)
      setPositionIndex(0)
    }
    load()
  }, [username, month, url])

  //----------------------------------------------------------------------------------------------
  //  goTo — shows one position, kept within the game
  //  Params:  index — the position index wanted (0 = start, n = after the n-th move)
  //----------------------------------------------------------------------------------------------
  function goTo(index: number): void {
    const lastIndex = gamePlies === null ? 0 : gamePlies.plies.length
    const kept = Math.max(0, Math.min(lastIndex, index))
    setPositionIndex(kept)
  }

  //----------------------------------------------------------------------------------------------
  //  handleFlip — turns the board round
  //----------------------------------------------------------------------------------------------
  function handleFlip(): void {
    setIsFlipped(!isFlipped)
  }

  const positionFens = gamePlies === null ? [] : gamePositionFens(gamePlies)
  const lastIndex = positionFens.length - 1
  const fen = positionFens[positionIndex] ?? null
  const currentPly = gamePlies === null || positionIndex === 0 ? null : (gamePlies.plies[positionIndex - 1] ?? null)
  const isWhite = game !== null && game.white.username.toLowerCase() === username
  const ownOrientation = isWhite ? 'white' : 'black'
  const flippedOrientation = isWhite ? 'black' : 'white'
  const boardOrientation = isFlipped ? flippedOrientation : ownOrientation
  const squareStyles = currentPly === null ? {} : lastMoveSquareStyles(currentPly.from, currentPly.to)
  const boardOptions: ChessboardOptions = {
    position: fen ?? 'start',
    boardOrientation,
    allowDragging: false,
    allowDrawingArrows: false,
    squareStyles
  }
  const headerTexts = game === null ? null : gameHeaderTexts(game, isWhite)
  const titleText = headerTexts?.title ?? ''
  const detailText = headerTexts?.detail ?? ''
  const moveText = currentPly === null ? 'Start position' : plyLabel(currentPly.gev_ply, currentPly.gev_san)
  const countText = `Move ${positionIndex} of ${lastIndex < 0 ? 0 : lastIndex}`
  const isBackDisabled = positionIndex <= 0
  const isForwardDisabled = positionIndex >= lastIndex
  const showHeader = headerTexts !== null
  const showBoard = fen !== null
  const showMessage = message !== ''

  return (
    <ScreenScroll>
      {showHeader && (
        <View>
          <Text style={styles.title}>{titleText}</Text>
          <Text style={styles.note}>{detailText}</Text>
        </View>
      )}
      {showMessage && <Text style={styles.message}>{message}</Text>}

      {showBoard && (
        <View style={styles.board}>
          <Chessboard options={boardOptions} />
        </View>
      )}

      {showBoard && (
        <View>
          <View style={styles.buttons}>
            <AppButton label='⏮' onPress={() => goTo(0)} disabled={isBackDisabled} />
            <AppButton label='◀' onPress={() => goTo(positionIndex - 1)} disabled={isBackDisabled} />
            <AppButton label='▶' onPress={() => goTo(positionIndex + 1)} disabled={isForwardDisabled} />
            <AppButton label='⏭' onPress={() => goTo(lastIndex)} disabled={isForwardDisabled} />
            <AppButton label='Flip' onPress={handleFlip} />
          </View>
          <Text style={styles.move}>{moveText}</Text>
          <Text style={styles.note}>{countText}</Text>
        </View>
      )}
    </ScreenScroll>
  )
}

//----------------------------------------------------------------------------------------------
//  lastMoveSquareStyles — the colour on the move just played's from / to squares
//  Params:  from — the square moved from
//           to   — the square moved to
//  Returns: the board's squareStyles
//----------------------------------------------------------------------------------------------
function lastMoveSquareStyles(from: string, to: string): Record<string, { backgroundColor: string }> {
  const squareStyles = {
    [from]: { backgroundColor: LAST_MOVE_SQUARE_COLOR },
    [to]: { backgroundColor: LAST_MOVE_SQUARE_COLOR }
  }
  return squareStyles
}

//----------------------------------------------------------------------------------------------
//  gameHeaderTexts — the two header lines, seen from the player's side (as the Games list row)
//  Params:  game    — the game
//           isWhite — whether the player had White
//  Returns: 'v <opponent> (<rating>) · <Win/Draw/Loss>' and '<date> · <colour> · <time class>
//           <control>'
//----------------------------------------------------------------------------------------------
function gameHeaderTexts(game: ChesscomGame, isWhite: boolean): { title: string; detail: string } {
  const own = isWhite ? game.white : game.black
  const opponent = isWhite ? game.black : game.white
  const colourText = isWhite ? 'White' : 'Black'
  const dateText = new Date(game.end_time * 1000).toLocaleDateString('en-NZ', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  })
  const texts = {
    title: `v ${opponent.username} (${opponent.rating}) · ${resultBadge(own.result).text}`,
    detail: `${dateText} · ${colourText} · ${game.time_class} ${timeControlText(game.time_control)}`
  }
  return texts
}

//----------------------------------------------------------------------------------------------
//  plyLabel — a move with its move number
//  Params:  gev_ply — 0 = White's first move
//           gev_san — the move in SAN
//  Returns: '12. Nf3' for White, '12… Nf6' for Black
//----------------------------------------------------------------------------------------------
function plyLabel(gev_ply: number, gev_san: string): string {
  const moveNumber = Math.floor(gev_ply / 2) + 1
  const isWhiteMove = gev_ply % 2 === 0
  const label = isWhiteMove ? `${moveNumber}. ${gev_san}` : `${moveNumber}… ${gev_san}`
  return label
}

const styles = StyleSheet.create({
  title: { fontFamily: APP_FONTS.bold, fontSize: 18, color: '#000000' },
  note: { fontFamily: APP_FONTS.regular, fontSize: 14, color: '#000000' },
  message: { fontFamily: APP_FONTS.bold, fontSize: 14, color: '#b91c1c' },
  move: { fontFamily: APP_FONTS.bold, fontSize: 18, color: '#000000', marginTop: 8 },
  board: { width: '100%', aspectRatio: 1 },
  buttons: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' }
})
